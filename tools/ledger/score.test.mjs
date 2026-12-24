import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {score,classify,settle} from './score.mjs'
const R=JSON.parse(readFileSync(new URL('rules.json',import.meta.url)))
const at='2026-12-18T01:00:00Z'
const user=login=>({login,__typename:'User'})
const main={time:at,sha:'abc',paths:['docs/demos/floor-010/main.js','audio/bgm.ogg']}
const pr={number:1,baseRefName:'main',mergedAt:at,mergeCommit:{oid:'abc'},author:user('Ann'),mergedBy:user('Bob'),commits:[],reviews:[],comments:[],createdAt:at}
const db={repo:'a/b',asOf:at,branch:'main',trunk:[main],pulls:[pr],issues:[],discussions:[]}
const run=(patch={},r=R)=>score({...db,...patch},r).events
test('PR 一次、跨類不疊加、合併另記，重跑一致',()=>{
  assert.deepEqual(run(),run())
  assert.deepEqual(run().map(e=>e.points).sort((a,b)=>a-b),[1,10])
  assert.deepEqual(run().find(e=>e.name==='Ann').floors,['010'])
  assert.equal(run({pulls:[{...pr,mergedBy:pr.author}]}).length,1)
})
test('共同作者去重，排除機器人與合併節點',()=>{
  const authors=['ann','C','claude','x[bot]'].map(login=>({login,name:login}))
  const commits=[{authors},{authors},{merge:true,authors:[{login:'Bob',name:'Bob'}]}]
  const e=run({pulls:[{...pr,commits}]}).filter(e=>e.lane==='交付')
  assert.equal(e.length,2)
  assert(e.every(x=>x.points===5))
})
test('直接提交依 SHA，不用標題編號；生成物不加分',()=>{
  const t={...main,title:'fix (#252)',authors:[{login:'Alice',name:'Alice'}]}
  assert.equal(run({pulls:[],trunk:[t]})[0].points,10)
  assert.equal(classify(['docs/cards/a.svg','docs/builders.json','MONUMENT_OF_BUILDERS.md'],R).category,'自动产物')
  assert.equal(classify(['systems/integration/README.md'],R).category,'测试与工具')
  assert.equal(classify(['floors/floor-042/boss.md'],R).category,'世界与叙事')
})
test('同主題最高一筆，跨主題重複文字、自評和機器人不加分',()=>{
  const msg={id:'m',createdAt:at,author:user('C'),length:60,fingerprint:'hello'}
  const r={...msg,submittedAt:at,comments:{totalCount:0},state:'APPROVED'}
  const e=run({pulls:[{...pr,reviews:[r,{...r,id:'self',author:pr.author}],comments:[msg,{...msg,id:'bot',author:{__typename:'Bot',login:'foo'}}]}],
    discussions:[{number:2,createdAt:at,author:user('A'),comments:[{...msg,id:'d'}]}]})
  assert.equal(e.filter(e=>e.name==='C').reduce((a,v)=>a+v.points,0),5)
  assert(!e.some(e=>e.name==='foo'))
  assert.equal(e.find(e=>e.id==='review:self').points,0)
})
test('認領、已解決 bug、待審 PR 和採納解答',()=>{
  const issue={number:2,state:'CLOSED',stateReason:'COMPLETED',createdAt:at,author:user('C'),closedAt:at,closedBy:{nodes:[{actor:user('Bob')}]},labels:['bug'],comments:[]}
  const e=run({issues:[issue,{...issue,number:3,title:'[Floor Claim] abc'}],trunk:[],pulls:[{...pr,mergedAt:null,state:'OPEN'}],
    discussions:[{number:4,createdAt:at,author:user('A'),answer:{id:'x'},comments:[{id:'x',author:user('D'),createdAt:at}]}]})
  for(const [id,points] of Object.entries({'issue:2':3,'close:2':1,'pr:1':0,'issue:3':0,'comment:x':4}))assert.equal(e.find(v=>v.id===id).points,points)
  assert(!e.some(v=>v.id==='close:3'))
})
test('同日遞減與日限按比例，模擬不改原分',()=>{
  const items=Array.from({length:5},(_,i)=>({...main,sha:String(i),authors:[{name:'C',login:'C'}]}))
  const e=run({trunk:items,pulls:[]},{...R,dailyCaps:{...R.dailyCaps,'交付':10}})
  assert.equal(e.reduce((n,v)=>n+v.points,0),10)
  assert(e.every(v=>v.points>0))
  const eq=settle(structuredClone(e),R,true)
  assert.equal(eq[0].base,8)
  assert.equal(e[0].base,10)
})
test('人工覆核要求理由，未關聯者不猜帳號',()=>{
  const opts={...R,overrides:{'pr:1':{points:3,people:['Z'],reason:'review'}}}
  assert.equal(run({},opts).find(e=>e.name==='Z').points,3)
  assert.throws(()=>run({},{...R,overrides:{'pr:1':{points:2}}}))
  const e=run({pulls:[],trunk:[{...main,authors:[{name:'unverified'}]}]})
  assert.equal(e[0].points,0)
  assert.equal(e[0].name,null)
})
test('重複合併 SHA 必須停下核查',()=>{
  assert.throws(()=>run({pulls:[pr,{...pr,number:2}]}))
})

function delivery(id,users,base=8,floor='041') {
  return users.map(name=>({id:'pr:'+id,name,base,at,date:'2026-12-18',sha:'sha-'+id,
    share:users.length,lane:'交付',category:'测试与工具',floors:[floor]}))
}
test('共同交付不受個人遞減和日限影響，v1.0 能獨立重算',()=>{
  const solo=[1,2,3,4].flatMap(i=>delivery(i,['A'],10,String(i)))
  const e=settle([...solo,...delivery(424,['A','B'])],R)
  assert.deepEqual(e.filter(x=>x.team).map(x=>x.points),[4,4])
  assert.equal(solo.reduce((sum,x)=>sum+x.points,0),30)
  const old=settle(structuredClone(e),R,false,'1.0')
  assert(!old.some(x=>x.team))
  assert(old.find(x=>x.id==='pr:424'&&x.name==='A').points<4)
  assert.equal(old.filter(x=>x.name==='A').reduce((s,x)=>s+Math.round(x.points*100),0),3000)
  assert.deepEqual(settle(old,R),e)
})
test('同組帳號不分順序與大小寫，重複交付遞減，不擠占單人額度',()=>{
  const e=settle([...delivery(1,['A','B']),...delivery(2,['b','a']),...delivery(3,['A'])],R)
  assert.deepEqual(e.map(x=>x.points),[4,4,2,2,8])
})
test('同一組跨樓層每日最多 30 分，其他組獨立',()=>{
  const e=settle([...Array.from({length:4},(_,i)=>delivery(i,['A','B'],10,String(i))).flat(),...delivery(5,['A','C'],10)],R)
  assert.equal(e.reduce((s,x)=>s+x.points,0),40)
  assert.equal(e.find(x=>x.name==='C').points,5)
})
test('三人均分按最大餘數分配，總和等於整筆，署名順序不影響結果',()=>{
  for(const users of [['C','A','B'],['B','A','C']]){
    const e=settle(delivery(1,users,10),R)
    assert.deepEqual(Object.fromEntries(e.map(x=>[x.name,x.points])),{A:3.34,B:3.33,C:3.33})
  }
})
test('共同作者可按確認比例分配，忽略大小寫，舊規則仍均分',()=>{
  const r={...R,overrides:{'pr:1':{shares:{ann:7,BOB:3},reason:'雙方確認'}}}
  const e=run({trunk:[{...main,paths:['tools/a.js']}],pulls:[{...pr,commits:[{authors:[{login:'Bob',name:'B'}]}]}]},r)
  assert.deepEqual(e.map(x=>x.points),[5.6,2.4])
  assert.deepEqual(settle(e,r,false,'1.0').map(x=>x.points),[4,4])
})
test('拒絕漏人、額外帳號、重複帳號、非正整數及非共同交付的比例',()=>{
  for(const shares of [{A:1},{A:1,C:2},{A:2,a:1},{A:0,B:2},{A:1.5,B:1},{A:1,B:10001},null]){
    assert.throws(()=>settle(delivery(1,['A','B']),{...R,overrides:{'pr:1':{shares,reason:'test'}}}))
  }
  assert.throws(()=>run({},{...R,overrides:{'pr:1':{shares:{Ann:1},reason:'test'}}}))
})
