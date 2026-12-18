const generated=/^(?:MONUMENT_OF_BUILDERS\.md|docs\/(?:cards\/.*|builders\.json|floors-data\.json|sitemap\.xml|llms(?:-full)?\.txt|media\/.*)|.*(?:^|\/)(?:node_modules|dist|vendor|__pycache__)\/.*|(?:.*\/)?(?:package-lock\.json|.*\.min\.(?:js|css)))$/i
function area(p) {
  if(generated.test(p)) return ''
  if(p.startsWith('systems/integration/')) return '测试与工具'
  if(/(?:^|\/)(?:test[s_-]|validate_|check_)|^(scripts|tools|\.github\/workflows)\//i.test(p)) return '测试与工具'
  if(/^(assets|audio)\/|^docs\/shared\/(models|audio)\/|\/(?:art|audio)\.md$|\.(glb|gltf|blend|fbx|ogg|mp3|wav|flac|mid|png|jpe?g|webp|avif|hdr|ktx2|svg)$/i.test(p)) return '美术与音频'
  if(/^docs\/shared\/.*\.(m?js|ts|css)|^systems\/.*\.(m?js|ts|py|yaml|yml|json)$/i.test(p)) return '共用系统'
  if(/^(docs\/demos|prototypes)\/.*\.(html|m?js|ts|css|vue|jsx|tsx|gd|glsl|wgsl)$/i.test(p)) return '可玩楼层'
  if(/^(floors\/floor-\d+|lore|rfcs|systems|docs\/demos)\//.test(p)) return '世界与叙事'
  return '站点与文档'
}
export function classify(paths,rules) {
  const tags=[...new Set(paths.map(area).filter(Boolean))].sort((a,b)=>rules.weights[b]-rules.weights[a]||a.localeCompare(b,'en'))
  const floors=[...new Set(paths.filter(p=>!generated.test(p)).map(p=>p.match(/^(?:floors|docs\/demos)\/floor-(\d{3})\//)?.[1]).filter(Boolean))].sort()
  return {tags,floors,category:tags[0]||'自动产物'}
}
const lower=s=>s?.toLowerCase()
const unique=list=>[...new Map(list.filter(Boolean).map(v=>[lower(v),v])).values()]
export function score(data,rules) {
  const {pulls,issues,discussions,trunk,branch,repo,head,asOf,total,merges}=data
  const {weights,utcOffset,commentMin,overrides}=rules
  const day=iso=>new Date(Date.parse(iso)+utcOffset*3600000).toISOString().slice(0,10)
  const skip=s=>!s||s.endsWith('[bot]')||rules.excludeAccounts.includes(lower(s))||/^(?:claude(?:\s|$)|gemini(?:\s|$)|chatgpt$)/i.test(s)
  const who=a=>a?.__typename==='User'&&!skip(a.login)?a.login:null
  const events=[],warnings=[],ids=new Set()
  function add(id,at,people,source,lane,category,item,note='',extra={}) {
    if(ids.has(id)) throw Error('重複事件 '+id)
    ids.add(id)
    const change=Object.hasOwn(overrides,id)?overrides[id]:null
    const names=unique(change?.people??people)
    if(change && Object.hasOwn(change,'shares') && (lane!=='交付'||!extra.sha||names.length<2||(!id.startsWith('pr:')&&!id.startsWith('git:')))) {
      throw Error('只有共同交付可以設定比例 '+id)
    }
    const base=change?.points??weights[category]??0
    if(!Number.isFinite(base)||base<0||base>10||names.some(s=>skip(s)||!/^[\da-z-]{1,39}$/i.test(s))||(change&&!change.reason?.trim())) throw Error('規則無效 '+id)
    const record={id,at,date:day(at),source,lane,category,title:item.title,url:item.url,manual:!!change,...extra}
    if(change) note='复核 · '+change.reason
    if(!names.length) warnings.push(id+' 没有可确认的账号')
    for(const name of names.length?names:[null]) events.push({...record,name,base:name?base:0,share:names.length,note})
  }
  const merged=pulls.filter(p=>p.mergedAt&&p.baseRefName===branch)
  const landed=new Map(),member=new Set()
  for(const p of merged) {
    const sha=p.mergeCommit?.oid
    if(!sha||landed.has(sha)) throw Error('合併 SHA 缺失或重複 #'+p.number)
    landed.set(sha,p)
    for(const c of p.commits) member.add(c.sha)
  }
  const seen=new Set(),teams=new Map()
  let direct=0,folded=0,mergePR=0
  for(const t of trunk) {
    const p=landed.get(t.sha)
    if(!p&&member.has(t.sha)){folded++;continue}
    const actors=p?[who(p.author)]:[]
    const id=p?'pr:'+p.number:'git:'+t.sha
    const raw=p?p.commits.filter(c=>!c.merge).flatMap(c=>c.authors).concat((t.authors||[]).slice(1)):t.authors||[]
    for(const a of raw) {
      if(skip(a.name)||a.login&&skip(a.login)) continue
      if(a.login) actors.push(a.login)
      else warnings.push(id+' 存在未关联的 Git 署名，请核对原提交')
    }
    const people=unique(actors)
    const details=classify(t.paths,rules)
    if(p) {
      seen.add(p.number)
      if(t.merge) mergePR++
      teams.set(p.number,(overrides[id]?.people||people).map(lower))
    } else direct++
    const item=p||{title:t.title,url:'https://github.com/'+repo+'/commit/'+t.sha}
    if(!p&&t.merge) warnings.push(id+' 找不到对应 PR，待复核')
    add(id,p?.mergedAt||t.time,people,p?'已合并 PR':'主线提交','交付',!p&&t.merge?'待核对':details.category,item,
        details.tags.length?'':'仅生成文件或空变更',{sha:t.sha,tags:details.tags,floors:details.floors,
          paths:t.paths,commits:p?p.commits.map(c=>c.sha):[t.sha]})
  }
  const helpers=[]
  for(const p of [...pulls,...issues,...discussions]) {
    const pr=!!p.reviews,issue=!!p.labels
    const origin=pr?'pr':issue?'issue':'discussion'
    const key=origin+':'+p.number
    const author=who(p.author)
    const team=new Set([lower(author),...teams.get(p.number)||[]])
    if(pr) {
      if(!seen.has(p.number)) {
        const status=p.mergedAt?'待核对':p.isDraft&&p.state==='OPEN'?'草稿':p.state==='OPEN'?'待合并':'未合并'
        if(p.mergedAt) warnings.push(key+' 合并未匹配主线')
        if(author) add(key,p.createdAt,[author],'PR','交付',status,p,'未计入主线交付',{commits:p.commits.map(c=>c.sha)})
      }
      const merger=who(p.mergedBy)
      if(seen.has(p.number)&&merger&&!team.has(lower(merger))) add('merge:'+p.number,p.mergedAt,[merger],'合并','维护','合并维护',p)
      for(const r of p.reviews) {
        const u=who(r.author)
        if(!u||!r.submittedAt) continue
        const valid=!team.has(lower(u))&&['APPROVED','CHANGES_REQUESTED','COMMENTED'].includes(r.state)
        const category=!valid?'不计评审':r.comments.totalCount||r.length>=commentMin?'正式评审':r.state==='COMMENTED'?'简短意见':'简短评审'
        helpers.push({u,key,id:'review:'+r.id,at:r.submittedAt,source:'Review',lane:'评审',category,item:{...p,url:r.url},note:r.state,fp:r.length?r.fingerprint:null,length:r.length,inline:r.comments.totalCount})
      }
    } else if(author) {
      const claim=issue&&(p.labels.includes('floor-claim')||/^\[floor claim\]/i.test(p.title))
      const closer=who(p.closedBy?.nodes[0]?.actor)
      const resolved=issue&&!claim&&!p.labels.some(l=>['duplicate','invalid','wontfix'].includes(l))&&p.state==='CLOSED'&&p.stateReason==='COMPLETED'&&closer&&lower(closer)!==lower(author)
      const bug=resolved&&p.labels.includes('bug')
      if(resolved) add('close:'+p.number,p.closedAt,[closer],'Issue 结案','维护','结案维护',p)
      add(key,bug?p.closedAt:p.createdAt,[author],issue?'Issue':'Discussion','互助',bug?'问题报告':claim?'楼层认领':resolved?'已结案待复核':issue?'提案与问题':'发起讨论',p,bug?'标记 bug 且由他人完成关闭':'留档，可人工复核',issue?{labels:p.labels,state:p.state}:{})
    }
    for(const c of p.comments) {
      const u=who(c.author)
      if(!u) continue
      const category=c.isMinimized||team.has(lower(u))?'作者回复或折叠':p.answer?.id===c.id?'采纳解答':c.length>=commentMin?'协作留言':'简短留言'
      helpers.push({u,key,id:'comment:'+c.id,at:c.createdAt,source:pr?'PR 留言':issue?'Issue 留言':'讨论回复',lane:'互助',category,item:{...p,url:c.url},fp:c.fingerprint,length:c.length})
    }
  }
  // 同一人、同一議題取最高一筆。跨議題的相同文字只給一次。
  const priority=h=>overrides[h.id]?.points??weights[h.category]??0
  const used=new Set(),repeated=new Set()
  for(const h of helpers.sort((a,b)=>priority(b)-priority(a)||a.at.localeCompare(b.at)||a.id.localeCompare(b.id))) {
    const thread=lower(h.u)+'/'+h.key, fp=lower(h.u)+'/'+h.fp
    let reason=''
    if(priority(h)>0) {
      if(used.has(thread)) reason='同一主题已计分'
      else if(h.fp&&repeated.has(fp)) reason='相同文字已计分'
      else {used.add(thread); if(h.fp) repeated.add(fp)}
    }
    add(h.id,h.at,[h.u],h.source,h.lane,h.category,h.item,reason||h.note,{blocked:reason,length:h.length,inline:h.inline})
  }
  for(const id of Object.keys(overrides)) if(!ids.has(id)) warnings.push(id+' 未找到复核对象')
  settle(events,rules)
  const stats={total,merges,main:trunk.length,merged:seen.size,mergePR,direct,folded,authors:unique(merged.map(p=>who(p.author))).length,
    pulls:pulls.length,open:pulls.filter(p=>p.state==='OPEN').length,issues:issues.length,claims:issues.filter(i=>i.labels.includes('floor-claim')).length,
    discussions:discussions.length,reviews:pulls.reduce((s,p)=>s+p.reviews.length,0),comments:[...pulls,...issues,...discussions].reduce((s,p)=>s+p.comments.length,0)}
  return {repo,head,asOf,today:day(asOf),branch,stats,warnings:[...new Set(warnings)],rules,events}
}

// 看板沿用同一個函數，試算時不覆寫原始紀錄。
export function settle(events,{dailyCaps,repeatFactors,overrides={},version='1.0'},equal=false,mode=version) {
  const lower=s=>s?.toLowerCase()
  if(!['1.0','1.1'].includes(mode)) throw Error('未知計分版本 '+mode)
  if(equal) for(const e of events) if(!e.manual&&e.lane==='交付'&&e.base>0) e.base=8
  // v1.1 先按完整作者組合結算一份交付，個人和每個團隊互不佔用額度。
  const work=[],joint=new Map()
  for(const e of events) {
    delete e.team
    if(mode==='1.0'||e.lane!=='交付'||e.share<2||!e.sha) {
      work.push(e)
      continue
    }
    if(!joint.has(e.id)) joint.set(e.id,[])
    joint.get(e.id).push(e)
  }
  const teams=[]
  for(const [id,rows] of joint) {
    const members=rows.map(e=>lower(e.name)).sort()
    if(new Set(members).size!==members.length||rows.some(e=>e.share!==members.length||e.base!==rows[0].base)) {
      throw Error('共同交付署名不完整 '+id)
    }
    const unit={...rows[0],share:1,name:'team:'+members.join('+')}
    work.push(unit)
    teams.push({id,unit,rows,members})
  }
  // 先算高分交付，避免小修耗掉大項的額度。
  const counts=new Map(),groups=new Map()
  const value=e=>e.blocked||!e.name?0:e.base/e.share
  for(const e of work.sort((a,b)=>value(b)-value(a)||a.at.localeCompare(b.at)||a.id.localeCompare(b.id))) {
    const k=[lower(e.name),e.date,e.lane].join('/')
    const n=k+'/'+e.category+'/'+(e.floors?.length===1?e.floors[0]:'*')
    const count=counts.get(n)||0
    const factor=e.lane==='交付'&&value(e)?repeatFactors[Math.min(count,repeatFactors.length-1)]:1
    if(value(e)>0) counts.set(n,count+1)
    e.factor=factor
    if(!groups.has(k)) groups.set(k,[])
    groups.get(k).push(e)
  }
  // 超過上限時整天按比例折算，保留晚些時候的交付，累計取整避免超限。
  for(const rows of groups.values()) {
    const total=rows.reduce((sum,e)=>sum+value(e)*e.factor,0)
    const ratio=total?Math.min(1,dailyCaps[rows[0].lane]/total):1
    let running=0,cents=0
    for(const e of rows) {
      running+=value(e)*e.factor*ratio
      const next=Math.round(running*100)
      e.points=(next-cents)/100
      if(!Number.isFinite(e.points)||e.points<0) throw Error('無效分數 '+e.id)
      cents=next
      e.ratio=ratio
    }
  }
  // 以 0.01 分為單位按最大餘數法分配，避免三人平分時多發或少發。
  for(const {id,unit,rows,members} of teams) {
    const change=overrides[id]
    const custom=change && Object.hasOwn(change,'shares')
    const weights=new Map(members.map(name=>[name,1]))
    if(custom) {
      const shares=change.shares
      if(!change.reason?.trim()||!shares||typeof shares!=='object'||Array.isArray(shares)) throw Error('無效分工比例 '+id)
      const keys=Object.keys(shares).map(lower).sort()
      if(keys.length!==members.length||keys.some((k,i)=>k!==members[i])) throw Error('分工名單與共同作者不符 '+id)
      for(const [name,v] of Object.entries(shares)) {
        if(!Number.isSafeInteger(v)||v<1||v>10000) throw Error('分工權重須為 1 到 10000 的整數 '+id)
        weights.set(lower(name),v)
      }
    }
    const total=[...weights.values()].reduce((a,b)=>a+b,0)
    const cents=Math.round(unit.points*100)
    const parts=rows.map(e=>{
      const weight=weights.get(lower(e.name))
      const portion=cents*weight
      e.factor=unit.factor
      e.ratio=unit.ratio
      e.team={points:unit.points,weight,total}
      return {e,cents:Math.floor(portion/total),remainder:portion%total}
    })
    parts.sort((a,b)=>b.remainder-a.remainder||lower(a.e.name).localeCompare(lower(b.e.name),'en'))
    const extra=cents-parts.reduce((s,p)=>s+p.cents,0)
    parts.forEach((p,i)=>{p.e.points=(p.cents+(i<extra?1:0))/100})
  }
  events.sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id))
  return events
}
