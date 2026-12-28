import test from 'node:test'
import assert from 'node:assert/strict'
import {claims, reviews, published, hfIndexAlerts, engine, weekly, reconcile, send, payload} from './notify.mjs'

const issue = {number:467, title:'[Floor Claim] 第 046 層', state:'open', user:{login:'A'}, labels:[{name:'floor-claim'}]}
const pr = {number:470, title:'第 046 層', author:{login:'A'}, headRefOid:'sha',
  createdAt:'2026-12-17T01:00:00Z', reviews:{nodes:[]}}
const run = {head_sha:'sha', conclusion:'action_required', id:7}
const now = new Date('2026-12-18T08:00:00Z')

test('關閉不代表核准，重新開放以維護者標籤為準', () => {
  assert.match(claims([issue])[0].embed.title, /申請/)
  const closed = {...issue,state:'closed'}
  assert.deepEqual(claims([closed]), [])
  for (const [label, pattern] of [['claim-approved',/核准/],['claim-released',/開放/]]) {
    const result = claims([{...closed,labels:issue.labels.concat({name:label})}])
    assert.equal(result.length,1)
    assert.match(result[0].embed.title,pattern)
  }
  assert.deepEqual(claims([{...issue,labels:[],title:'Bug'}]),[])
})

test('只採用正式 PR 最新提交的驗證，Fork 沒有 pull_requests 也能比對', () => {
  assert.deepEqual(reviews([{...pr,isDraft:true}],[run],now),[])
  assert.match(reviews([pr],[run],now)[0].embed.title,/人工/)
  assert.match(reviews([pr],[{...run,conclusion:'success'},run],now)[0].embed.title,/待審/)
  assert.match(reviews([pr],[{...run,head_sha:'old'}],now)[0].embed.title,/待審/)
  assert.match(reviews([pr],[{...run,conclusion:'failure'}],now)[0].embed.title,/失敗/)
  assert.match(reviews([{...pr,mergeable:'CONFLICTING'}],[],now)[0].embed.title,/衝突/)
  assert.match(reviews([pr],[],new Date('2026-12-20'))[0].embed.title,/48/)
  assert.deepEqual(reviews([{...pr,reviews:{nodes:[{author:{login:'B'}}]}}],[],now),[])
})

test('上線資料辨識首次登碑、樓層升級、實機與共用模型，忽略文件', () => {
  const floors = [{floor:10, name:'竹林',status:'beta3d',has_demo:true}]
  const tree = [{path:'docs/demos/floor-010/index.html',sha:'a'},
    {path:'docs/shared/models/npcs/shop.glb',sha:'b'}, {path:'docs/shared/models/README.md',sha:'c'}]
  const result = published(floors,[{handle:'Alice'},{handle:'robot[bot]'}],tree)
  assert.equal(result.monument.length,2)
  assert.equal(result.assets.length,1)
  assert.match(result.demo[0].embed.url,/floor-010\/$/)
  assert.equal(published(floors,[],[]).demo.length,0)
  assert.equal(published([{...floors[0],has_demo:false}],[],tree).demo.length,0)
  assert.equal(published(floors,[],tree.slice(2)).assets.length,0)
})

test('HF 資產倉索引缺漏告警：排除 floor-000 與 shared，僅對缺漏樓層發出提醒', () => {
  const tree = [
    {type:'directory', path:'floor-000', oid:'0000000000000000000000000000000000000000'},
    {type:'directory', path:'shared', oid:'1111111111111111111111111111111111111111'},
    {type:'directory', path:'floor-015', oid:'2222222222222222222222222222222222222222'},
    {type:'directory', path:'floor-069', oid:'abcdef0123456789abcdef0123456789abcdef01'},
    {type:'file', path:'README.md', oid:'3333333333333333333333333333333333333333'},
  ]
  const readmeWithMarkers = '## 樓層索引\n<!-- FLOOR_INDEX:START -->\n| 樓層 | 主題 |\n|---|---|\n| 015 | 鹽峽 |\n<!-- FLOOR_INDEX:END -->\n'
  const alerts = hfIndexAlerts(tree, readmeWithMarkers)
  assert.equal(alerts.length, 1)
  assert.equal(alerts[0].id, 'hf-index-missing:069:abcdef012345')
  assert.match(alerts[0].embed.title, /第 069 層/)
  assert.match(alerts[0].embed.url, /tree\/main\/floor-069$/)

  const readmeWithoutMarkers = '## 樓層索引\n| 015 | 鹽峽 |\n| 069 | 敗兵殿 |\n## 維護注意\n'
  assert.deepEqual(hfIndexAlerts(tree, readmeWithoutMarkers), [])
})

test('引擎只推送正式版本與重要提交', () => {
  const commits = ['docs: typo','feat(sdk): 新增 SDK','fix: 載入器'].map((message,i)=>({sha:String(i),commit:{message}}))
  const releases = [{id:5,tag_name:'v1'},{id:6,prerelease:true},{id:7,draft:true}]
  assert.equal(engine(commits,releases).length,3)
})

test('審核中與規格完備使用網站實際狀態，首次登碑合併稱號，後續新稱號另行通知',async()=>{
  const floor={floor:22,status:'review',name:'湖畔',status_label:'🔵 審核中'}
  const initial=published([floor],[],[]).monument
  assert.match(initial[0].embed.title,/審核中/)
  const messages=[]
  const deliver=async embed=>messages.push(embed)
  const first=published([floor],[{handle:'Alice',titles:['Beater']}],[]).monument
  const seen=await reconcile([initial[0].id],first,deliver)
  assert.equal(messages.length,1)
  assert.match(messages[0].description,/Beater/)
  const next=published([{...floor,status_label:'🔵 規格完備'}],[{handle:'Alice',titles:['Beater','Bard']}],[]).monument
  await reconcile(seen,next,deliver)
  assert.equal(messages.length,3)
  assert.match(messages[1].description,/Bard/)
  assert.match(messages[2].title,/規格完備/)
})

test('週報按 UTC+8 的週日 21 時發佈，依帳本實得分、並列及 PR 編號去重', () => {
  const row = {date:'2026-12-20',name:'Amy',lane:'交付',points:3.5,id:'pr:2',source:'已合并 PR'}
  const ledger = {asOf:'2026-12-20T12:30:00Z',events:[row,{...row,name:'Ben'},
    {...row,date:'2026-12-13',name:'Old',points:20}]}
  assert.deepEqual(weekly(ledger,new Date('2026-12-20T12:59:59Z')),[])
  const [report] = weekly(ledger,new Date('2026-12-20T13:00:00Z'))
  assert.match(report.embed.description,/Amy.*Ben/)
  assert.match(report.embed.description,/3\.5/)
  assert.doesNotMatch(report.embed.description,/Old/)
  assert.match(report.embed.description,/PR.*1/)
  assert.equal(weekly(ledger,new Date('2026-12-21T03:00:00Z'))[0].id,report.id)
})

test('首次靜默，新事件只發一次，失敗事件保留重試機會', async () => {
  const sent = []
  const deliver = async card => sent.push(card)
  const first = claims([issue])
  const base = await reconcile(undefined,first,deliver)
  assert.equal(sent.length,0)
  const approved = claims([{...issue, labels:issue.labels.concat({name:'claim-approved'})}])
  await assert.rejects(reconcile(base,approved,async()=>{throw Error('offline')}))
  const next = await reconcile(base,approved,deliver)
  await reconcile(next,approved,deliver)
  assert.equal(sent.length,1)
  assert.match(sent[0].title,/核准/)
})

test('相同 PR 異常不洗版，恢復後不補發舊待審通知', async () => {
  const sent = []
  const deliver = async card=>sent.push(card)
  const first = await reconcile([],reviews([pr],[],now),deliver)
  const second = await reconcile(first,reviews([pr],[run],now),deliver)
  const third = await reconcile(second,reviews([pr],[{...run,id:99}],now),deliver)
  await reconcile(third,reviews([pr],[],now),deliver)
  assert.equal(sent.length,2)
})

test('不允許 @everyone、外來連結、錯誤網域或 GitHub 相容端點', async () => {
  const body = payload(claims([{...issue,title:'@everyone [click](https://example.org)'}])[0].embed)
  assert.deepEqual(body.allowed_mentions.parse,[])
  assert.doesNotMatch(body.embeds[0].description,/https:\/\/example.org/)
  for (const url of ['https://bad.example/api/webhooks/1/secret','https://discord.com/api/webhooks/1/secret/github']) {
    await assert.rejects(send(url,body),/Webhook/)
  }
})

test('使用原生 Webhook，等待 Discord 確認並處理限流，不洩漏 token', async () => {
  const url='https://discord.com/api/webhooks/123/secret'
  let calls=0
  await send(url,{content:'ok'},async (endpoint,init)=>{
    assert.equal(endpoint,url+'?wait=true')
    assert.equal(init.redirect,'error')
    assert.equal(init.headers.Authorization,undefined)
    return ++calls===1 ? Response.json({retry_after:0},{status:429}) : Response.json({id:'123'})
  })
  assert.equal(calls,2)
  await assert.rejects(send(url,{},async()=>{throw Error(url)}),e=>!e.message.includes('secret'))
})
