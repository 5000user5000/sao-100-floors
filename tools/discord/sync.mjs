import {existsSync,readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {repo,hfAssetsRepo,seed,site,claims,reviews,published,hfIndexAlerts,engine,weekly,reconcile,payload,send} from './notify.mjs'

const channels = {
  claims:'樓層認領與組隊', review:'開發心得與 PR 審核', monument:'生命之碑動態',
  demo:'3D 實機與截圖展示', assets:'3D 技術與資產交流', seed:'The Seed 引擎區', weekly:'攻略組週報'
}
const secret = key=>'DISCORD_'+key.toUpperCase()+'_WEBHOOK'

async function get(url,options={}) {
  const response=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(30000)})
  if (!response.ok) throw Error('讀取 '+new URL(url).pathname+' 失敗 HTTP '+response.status)
  return response.json()
}

async function getText(url,options={}) {
  const response=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(30000)})
  if (!response.ok) throw Error('讀取 '+new URL(url).pathname+' 失敗 HTTP '+response.status)
  return response.text()
}

function api(path,body) {
  const headers={Accept:'application/vnd.github+json'}
  if (process.env.GH_TOKEN) headers.Authorization='Bearer '+process.env.GH_TOKEN
  return get('https://api.github.com/'+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})})
}

async function pullRequests() {
  const query=`query($cursor:String) {
    repository(owner:"waterdolphinkiller",name:"sao-100-floors") {
      pullRequests(first:100,after:$cursor,states:OPEN,baseRefName:"main") {
        pageInfo { hasNextPage endCursor }
        nodes { number title isDraft createdAt mergeable headRefOid author { login __typename }
          reviews(last:30, states:[APPROVED,CHANGES_REQUESTED,COMMENTED]) {
            nodes { author { login __typename } }
          }
        }
      }
    }
  }`
  const pulls=[]
  let cursor=null
  do {
    const result=await api('graphql',{query,variables:{cursor}})
    if (result.errors) throw Error('GitHub 無法讀取 PR 審核資料')
    const batch=result.data.repository.pullRequests
    pulls.push(...batch.nodes)
    cursor=batch.pageInfo.hasNextPage ? batch.pageInfo.endCursor : null
  } while (cursor)
  return pulls
}

async function online() {
  // 使用最新成功部署的版本，避免把正在建置或失敗的 main 當成已上線。
  const path='repos/'+repo
  const runs=await api(path+'/actions/workflows/pages.yml/runs?branch=main&status=success&per_page=1')
  const sha=runs.workflow_runs[0]?.head_sha
  if (!sha) throw Error('找不到已成功部署的 Pages 版本')
  const [floors,builders,tree]=await Promise.all([
    get(site+'/floors-data.json'),get(site+'/builders.json'),api(path+'/git/trees/'+sha+'?recursive=1')
  ])
  if (tree.truncated || floors.length!==100 || !builders.length) throw Error('上線資料不完整')
  return published(floors,builders,tree.tree)
}

export function sources(now) {
  let snapshot
  return async key=>{
    switch (key) {
      case 'claims':
        return claims(await api('repos/'+repo+'/issues?state=all&labels=floor-claim&sort=updated&per_page=100'))
      case 'review': {
        const [pulls,runs]=await Promise.all([pullRequests(),
          api('repos/'+repo+'/actions/workflows/validate.yml/runs?event=pull_request&per_page=100')])
        return reviews(pulls,runs.workflow_runs,now)
      }
      case 'seed': {
        const [commits,releases]=await Promise.all([api('repos/'+seed+'/commits?sha=main&per_page=30'),
          api('repos/'+seed+'/releases?per_page=20')])
        return engine(commits,releases)
      }
      case 'weekly': {
        const ledger=await get(site+'/leaderboard/ledger.json')
        if (!Array.isArray(ledger.events) || !Date.parse(ledger.asOf)) throw Error('帳本格式錯誤')
        return weekly(ledger,now)
      }
      case 'assets': {
        snapshot ??= online()
        const [data, hfTree, hfReadme] = await Promise.all([
          snapshot,
          get(`https://huggingface.co/api/datasets/${hfAssetsRepo}/tree/main`),
          getText(`https://huggingface.co/datasets/${hfAssetsRepo}/raw/main/README.md`),
        ])
        return [...data.assets, ...hfIndexAlerts(hfTree, hfReadme)]
      }
      default:
        snapshot ??= online()
        return (await snapshot)[key]
    }
  }
}

export async function sync(mode,channel,hooks,state,load,post) {
  if (!['preview','test','sync'].includes(mode) || (channel!=='all' && !Object.hasOwn(channels,channel))) {
    throw Error('未知的模式或頻道')
  }
  const errors=[]
  let selected=0
  for (const [key,label] of Object.entries(channels)) {
    if (channel!=='all' && key!==channel) continue
    if (!hooks[key] && mode!=='preview') {
      if (mode==='test' && channel===key) throw Error('請設定 '+secret(key))
      continue
    }
    selected++
    try {
      const items=await load(key)
      if (mode==='preview') {
        console.log(`${key} · ${label} · ${items.length} 筆候選 · ${hooks[key]?'已設定':'未設定'} · 未傳送`)
        continue
      }
      if (mode==='test') {
        await post(hooks[key],payload({title:'✅ Cardinal System · 連線測試',description:label+' · 通知已連線',color:0x2ecc71}))
        if (!state[key]) state[key]=await reconcile(undefined,items)
        console.log(key+' · 測試成功')
        continue
      }
      const previous=state[key]
      let count=0
      state[key]=await reconcile(previous,items,async embed=>{
        await post(hooks[key],payload(embed))
        count++
      }, ids=>{state[key]=ids})
      console.log(key+(previous?` · 已傳送 ${count} 筆`:' · 已建立基準，未補發歷史'))
    } catch (error) {
      errors.push(key+' · '+error.message)
    }
  }
  if (!selected && mode==='test') throw Error('尚未設定任何 Discord Webhook')
  if (!selected) console.log('尚未設定 Discord Webhook，略過同步。')
  if (errors.length) throw Error(errors.join('\n'))
}

async function main() {
  const mode=process.env.MODE || 'preview'
  const file='.discord-state/seen.json'
  const before=existsSync(file)?readFileSync(file,'utf8'):'{}'
  const state=JSON.parse(before)
  const hooks=Object.fromEntries(Object.keys(channels).map(k=>[k,process.env[secret(k)]?.trim()]))
  try {
    await sync(mode,process.env.CHANNEL||'all',hooks,state,sources(new Date()),send)
  } finally {
    const after=JSON.stringify(state)
    if (mode!=='preview' && after!==before) {
      mkdirSync('.discord-state',{recursive:true})
      writeFileSync(file,after)
      if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT,'changed=true\n')
    }
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{console.error(error.message);process.exitCode=1})
}
