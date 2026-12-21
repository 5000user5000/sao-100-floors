import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'

function run(cmd,args) {
  return execFileSync(cmd,args,{encoding:'utf8',maxBuffer:128*1024*1024,timeout:120000,windowsHide:true}).trimEnd()
}
export const git = (...args) => run('git',args)
const info = 'pageInfo{hasNextPage endCursor}'
// 子連線也要翻頁，避免熱門討論或大型 PR 只取到第一頁。
async function graph(query) {
  for(let n=0;;n++) {
    try {
      const result=JSON.parse(run('gh',['api','graphql','-f','query=query{'+query+'}']))
      if(result.errors) throw Error(result.errors[0].message)
      return result.data
    } catch(e) {
      if(n>=2) throw Error('GitHub 讀取失敗，請檢查 gh 登入狀態、權限及配額。',{cause:e})
      await wait(1500*(n+1))
    }
  }
}
async function pages(parent,field,fields,size,initial,args='') {
  const rows=[]
  let page=initial, after=''
  for(;;) {
    if(!page) {
      const data=await graph('root:'+parent+'{items:'+field+'(first:'+size+after+args+'){'+info+' nodes{'+fields+'}}}')
      page=data.root.items
    }
    rows.push(...page.nodes)
    if(!page.pageInfo.hasNextPage) return rows
    after=',after:'+JSON.stringify(page.pageInfo.endCursor)
    page=null
  }
}
async function more(obj,type,field,fields) {
  if(!obj[field]) throw Error('缺少資料 '+type+'.'+field)
  if(!obj[field].pageInfo.hasNextPage) return obj[field].nodes
  const out=[...obj[field].nodes]
  let p=obj[field]
  while(p.pageInfo.hasNextPage) {
    const data=await graph('node(id:'+JSON.stringify(obj.id)+'){... on '+type+'{items:'+field+'(first:50,after:'+JSON.stringify(p.pageInfo.endCursor)+'){'+info+' nodes{'+fields+'}}}}')
    p=data.node.items
    out.push(...p.nodes)
  }
  return out
}
const actor='author{login __typename}'
const msg='id url createdAt '+actor+' bodyText isMinimized'
const review='id url submittedAt '+actor+' state bodyText comments{totalCount}'
const by='name user{login}'
const commit='id oid parents{totalCount} authors(first:8){'+info+' nodes{'+by+'}}'
const common='id number title url createdAt '+actor+' comments(first:12){'+info+' nodes{'+msg+'}}'
const prs=common+' baseRefName mergedAt state isDraft mergedBy{login __typename} mergeCommit{oid} reviews(first:8){'+info+' nodes{'+review+'}} commits(first:12){'+info+' nodes{commit{'+commit+'}}}'
const iss=common+' state stateReason closedAt closedBy:timelineItems(last:1,itemTypes:[CLOSED_EVENT]){nodes{... on ClosedEvent{actor{login __typename}}}} labels(first:30){'+info+' nodes{name}}'
const disc='id number title url createdAt '+actor+' answer{id} comments(first:15){'+info+' nodes{'+msg+' replies(first:10){'+info+' nodes{'+msg+'}}}}'
async function authors(c) {
  return (await more(c,'Commit','authors',by)).map(a=>({name:a.name,login:a.user?.login}))
}
function excerpt(c) {
  const {bodyText,...rest}=c
  const clean=(bodyText||'').replace(/https?:\/\/\S+|^>.*$|\s/gimu,'')
  return {...rest,length:[...clean].length,fingerprint:createHash('sha256').update(clean).digest('hex')}
}
export async function collect(repo,ref) {
  const [owner,name]=repo.split('/')
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('無效倉庫名')
  if(git('rev-parse','--is-shallow-repository')!=='false') throw Error('需要完整 Git 歷史，請設定 fetch-depth: 0')
  const base='repository(owner:"'+owner+'",name:"'+name+'")'
  const meta=(await graph(base+'{defaultBranchRef{name target{oid}} hasDiscussionsEnabled}')).repository
  const head=git('rev-parse','--verify',ref+'^{commit}')
  if(head!==meta.defaultBranchRef.target.oid) throw Error('請先同步預設分支，預期 '+meta.defaultBranchRef.target.oid)
  const log=git('-c','core.quotePath=false','log','--first-parent','--diff-merges=first-parent','--no-renames','--format=%x1e%H%x00%cI%x00%P%x00%s','--name-only','-z',head)
  const trunk=log.split('\x1e').slice(1).map(row=>{
    const [sha,time,parents,title,...paths]=row.split('\0')
    if(!/^[a-f0-9]{40}$/.test(sha)) throw Error('Git 格式異常')
    return {sha,time,merge:parents.includes(' '),title,paths:paths.map(p=>p.replace(/^\n/,'')).filter(Boolean)}
  })
  console.log('讀取 PR、評審與共同作者…')
  const pulls=await pages(base,'pullRequests',prs,20)
  const issues=await pages(base,'issues',iss,40)
  const discussions=meta.hasDiscussionsEnabled?await pages(base,'discussions',disc,10):[]
  for(const p of pulls) {
    p.reviews=(await more(p,'PullRequest','reviews',review)).map(excerpt)
    p.commits=await Promise.all((await more(p,'PullRequest','commits','commit{'+commit+'}')).map(async({commit:c})=>({
      sha:c.oid,merge:c.parents.totalCount>1,authors:await authors(c)
    })))
    p.comments=(await more(p,'PullRequest','comments',msg)).map(excerpt)
  }
  for(const i of issues) {
    i.comments=(await more(i,'Issue','comments',msg)).map(excerpt)
    i.labels=(await more(i,'Issue','labels','name')).map(x=>x.name)
  }
  for(const d of discussions) {
    const comments=await more(d,'Discussion','comments',msg+' replies(first:10){'+info+' nodes{'+msg+'}}')
    d.comments=[]
    for(const c of comments) {
      const replies=await more(c,'DiscussionComment','replies',msg)
      delete c.replies
      d.comments.push(excerpt(c),...replies.map(excerpt))
    }
  }
  console.log('核對主線作者…')
  const rest=trunk.filter(t=>!t.merge)
  for(let j=0;j<rest.length;j+=35) {
    const chunk=rest.slice(j,j+35)
    const data=await graph(base+'{'+chunk.map((t,i)=>'c'+i+':object(oid:"'+t.sha+'"){... on Commit{'+commit+'}}').join(' ')+'}')
    for(const [i,t] of chunk.entries()) t.authors=await authors(data.repository['c'+i])
  }
  if((await graph(base+'{defaultBranchRef{target{oid}}}')).repository.defaultBranchRef.target.oid!==head) throw Error('掃描期間主線已更新，請同步後重跑')
  return {repo,head,branch:meta.defaultBranchRef.name,asOf:new Date().toISOString(),total:Number(git('rev-list','--count',head)),merges:Number(git('rev-list','--count','--merges',head)),trunk,pulls,issues,discussions}
}
