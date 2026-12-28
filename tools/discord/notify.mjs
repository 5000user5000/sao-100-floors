import {createHash} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'

export const repo = 'waterdolphinkiller/sao-100-floors'
export const hfAssetsRepo = 'sao-100-floors/sao-100-floors-assets'
export const seed = 'waterdolphinkiller/the-seed'
export const site = 'https://waterdolphinkiller.github.io/sao-100-floors'
const hub = 'https://github.com/' + repo

// 使用者提供的標題只顯示純文字，連結一律由程式建立。
const clean = text => String(text ?? '').replace(/https?:\S+|www\.\S+/gi,'…')
  .replace(/[\p{Cc}\p{Cf}<>@*_\x60~|[\]\\]/gu,' ').replace(/\s+/g,' ').trim().slice(0,190)
const card = (id,title,description,url,color=0x3498db) => ({
  id, embed:{title,description,url,color,footer:{text:'SAO 100 Floors · Cardinal System'}}
})
export const payload = embed => ({embeds:[embed],allowed_mentions:{parse:[]}})

export function claims(issues) {
  const list = []
  for (const item of issues) {
    const labels = new Set(item.labels.map(l=>l.name))
    if (item.pull_request || !labels.has('floor-claim')) continue
    let state = 'pending', title = '📜 樓層認領申請 · 等待審核'
    if (labels.has('claim-released')) {
      state = 'released'
      title = '🤝 樓層重新開放共創'
    } else if (labels.has('claim-approved')) {
      state = 'approved'
      title = '⚔️ 樓層認領已核准'
    } else if (item.state !== 'open') continue
    list.push(card(`claim:${item.number}:${state}`, title,
      `#${item.number} · ${clean(item.title)}\n申請人　${clean(item.user?.login)}`,
      `${hub}/issues/${item.number}`, state==='approved'?0x2ecc71:0xf1c40f))
  }
  return list
}

export function reviews(pulls, runs, now) {
  const list = []
  for (const p of pulls) {
    if (p.isDraft || p.author?.__typename==='Bot') continue
    // Fork 事件的 pull_requests 可能為空。只看目前 HEAD 最新一次驗證。
    const run = runs.find(r=>r.head_sha===p.headRefOid)
    const reviewed = p.reviews.nodes.some(r=>r.author && r.author.__typename!=='Bot' &&
      r.author.login!==p.author?.login)
    let status = 'ready', title = '💻 PR 待審核'
    if (run?.conclusion==='action_required') {
      status='approval'
      title='🔶 驗證需要人工處理'
    } else if (p.mergeable==='CONFLICTING') {
      status='conflict'
      title='⚠️ PR 出現合併衝突'
    } else if (['failure','timed_out','startup_failure'].includes(run?.conclusion)) {
      status='failed'
      title='🔴 PR 驗證失敗'
    } else if (reviewed) continue
    else if (now-Date.parse(p.createdAt)>=48*3600000) {
      status='waiting'
      title='⏳ PR 建立已滿 48 小時，仍待審核'
    }
    const link = ['approval','failed'].includes(status) ? `\n[檢查執行紀錄](${hub}/actions/runs/${run.id})` : ''
    list.push(card(`pr:${p.number}:${status}`, title,
      `#${p.number} · ${clean(p.title)}\n作者　${clean(p.author?.login)}${link}`,
      `${hub}/pull/${p.number}`, status==='ready'?0x3498db:0xe67e22))
  }
  return list
}

function fingerprint(files) {
  const hash = createHash('sha256')
  for (const f of files) hash.update(f.path+'\0'+f.sha+'\n')
  return hash.digest('hex').slice(0,20)
}

export function published(floors,builders,tree) {
  const monument=[], demo=[], assets=[]
  for (const {handle,titles=[]} of builders) {
    if (!/^[a-z0-9-]{1,39}$/i.test(handle)) continue
    const id='builder:'+handle.toLowerCase()
    const link=`[查看玩家卡](${site}/cards/${handle}.svg)`
    const awards=titles.map(clean).filter(Boolean)
    const honors=awards.map(name=>card(id+':'+name,'🏅 生命之碑 · 新稱號',
      `**${handle}** 獲得「${name}」\n${link}`,site+'/',0xf1c40f))
    const welcome=card(id,'🏛️ 生命之碑 · 新建造者',
      `歡迎 **${handle}**！你的名字已銘刻於黑鐵宮。\n${awards.join(' · ').slice(0,500)}\n${link}`,
      site+'/',0xf1c40f)
    welcome.includes=honors.map(h=>h.id)
    monument.push(welcome,...honors)
  }
  const stages={draft:'開始建設',review:'規格完備',beta3d:'3D 實機演進中',complete:'攻略級完工'}
  for (const f of floors) {
    if (!Number.isInteger(f.floor) || f.floor<1 || f.floor>100) continue
    const n=String(f.floor).padStart(3,'0')
    const title=`第 ${n} 層 · ${clean(f.name)}`
    if (Object.hasOwn(stages,f.status)) {
      const stage=clean(f.status_label)||stages[f.status]
      monument.push(card(`floor:${n}:${stage}`, '🏰 '+stage,title,
        `${hub}/tree/main/floors/floor-${n}`,0x9b59b6))
    }
    if (!f.has_demo) continue
    const dir=`demos/floor-${n}/`
    const files=tree.filter(t=>t.path.startsWith('docs/'+dir) && t.type!=='tree' && !/\.md$/i.test(t.path))
    if (files.some(t=>t.path==='docs/'+dir+'index.html')) {
      demo.push(card(`demo:${n}:${fingerprint(files)}`, '🎮 LINK START · 實機已上線或更新',
        title+'\n點擊標題進入遊戲，歡迎回報試玩體驗。',site+'/'+dir,0x1abc9c))
    }
  }
  const files = tree.filter(t=>/^docs\/shared\/(models|avatar|audio)\/.+\.(glb|gltf|fbx|ogg|mp3|m4a|wav|webp|png|ktx2)$/i.test(t.path))
  for (const group of ['models','avatar','audio']) {
    const subset = files.filter(f=>f.path.startsWith('docs/shared/'+group+'/'))
    if (!subset.length) continue
    const label = {models:'3D 模型',avatar:'角色與動畫',audio:'音訊'}[group]
    assets.push(card('assets:'+group+':'+fingerprint(subset),'📦 共用素材庫更新 · '+label,
      `已部署的素材目錄共有 ${subset.length} 個資產檔案。點擊查看內容與授權說明。`,
      `${hub}/tree/main/docs/shared/${group}`,0x16a085))
  }
  return {monument,demo,assets}
}

export function hfIndexAlerts(treeEntries, readmeText, datasetRepo = hfAssetsRepo) {
  const start = readmeText.indexOf('<!-- FLOOR_INDEX:START -->')
  const end = readmeText.indexOf('<!-- FLOOR_INDEX:END -->')
  const section = start !== -1 && end > start
    ? readmeText.slice(start, end)
    : (/(?:^|\n)##\s+樓層索引[^\n]*\n[\s\S]*?(?=\n##\s|$)/.exec(readmeText)?.[0] ?? '')
  const indexed = new Set()
  for (const match of section.matchAll(/^\|\s*(00[1-9]|0[1-9]\d|100)\s*\|/gm)) {
    indexed.add(match[1])
  }
  const alerts = []
  for (const entry of treeEntries) {
    if (entry.type !== 'directory') continue
    const match = /^floor-(00[1-9]|0[1-9]\d|100)$/.exec(entry.path)
    if (!match || indexed.has(match[1])) continue
    const num = match[1]
    const tag = /^[0-9a-f]{7,40}$/i.test(entry.oid ?? '') ? entry.oid.slice(0, 12) : 'missing'
    alerts.push(card(
      `hf-index-missing:${num}:${tag}`,
      `📋 HF 資產倉索引缺漏 · 第 ${num} 層`,
      `資產倉 \`${entry.path}/\` 已存在於 \`main\`，但 README.md「樓層索引」尚未列出。請確認自動同步工作流或補寫條目。`,
      `https://huggingface.co/datasets/${datasetRepo}/tree/main/${entry.path}`,
      0xe67e22,
    ))
  }
  return alerts
}

export function engine(commits,releases) {
  const base = 'https://github.com/'+seed
  const list = []
  for (const r of releases) {
    if (!r.draft && !r.prerelease) list.push(card('release:'+r.id,'🌱 The Seed · 正式發行',
      clean(r.tag_name),base+'/releases/tag/'+encodeURIComponent(r.tag_name),0x2ecc71))
  }
  for (const {sha,commit} of commits) {
    const title = commit.message.split('\n')[0]
    if (/^(feat|fix|perf|refactor)(\([^)]+\))?!?:/i.test(title) || /BREAKING CHANGE:/i.test(commit.message)) {
      list.push(card('seed:'+sha,'🌱 The Seed · 引擎更新',clean(title),base+'/commit/'+sha,0x27ae60))
    }
  }
  return list
}

const day=86400000
const dateKey = time=>new Date(time).toISOString().slice(0,10)

export function weekly(ledger,now) {
  const local = new Date(+now+8*3600000)
  // 週日 21:00 起發送，週一補送因排隊延誤的戰報。
  if (local.getUTCDay()>1 || (local.getUTCDay()===0 && local.getUTCHours()<21)) return []
  const sunday = +local-local.getUTCDay()*day
  const from=dateKey(sunday-6*day), to=dateKey(sunday)
  if (Date.parse(ledger.asOf)<Date.parse(to+'T00:00:00+08:00')) throw Error('排行榜快照尚未更新')
  const rows=ledger.events.filter(e=>e.date>=from && e.date<=to)
  const prs=new Set(rows.filter(e=>e.source==='已合并 PR').map(e=>e.id))
  const lines=[`${from} 至 ${to} · UTC+8`,`已合併 PR　${prs.size} 份`]
  for (const [lane,label] of Object.entries({'交付':'⚔️ 交付','评审':'🛡️ 評審','维护':'🔧 維護','互助':'🤝 互助'})) {
    const scores = new Map()
    for (const e of rows) if (e.lane===lane && e.name && e.points>0) {
      scores.set(e.name,(scores.get(e.name)||0)+Math.round(e.points*100))
    }
    const top=Math.max(0,...scores.values())
    const winners=[...scores].filter(([,n])=>n===top).map(([name])=>clean(name))
    lines.push(label+'　'+(top?`${winners.slice(0,5).join('、')}${winners.length>5?' 等':''} · ${top/100} 分`:'暫無計分'))
  }
  lines.push(`截至 <t:${Math.floor(Date.parse(ledger.asOf)/1000)}:f> 的公開帳本，點擊查看完整紀錄。`)
  return [card('week:'+to,'🏆 攻略組 · 本週戰報',lines.join('\n'),site+'/leaderboard/',0xf39c12)]
}

// 首次啟用只建基準。每筆確認後立即記錄，部分失敗時保留已成功項目。
export async function reconcile(previous,items,deliver,checkpoint=()=>{}) {
  const seen=new Set(previous)
  for (const item of items) {
    if (seen.has(item.id)) continue
    if (previous) await deliver(item.embed)
    seen.add(item.id)
    for (const id of item.includes || []) seen.add(id)
    if (previous) checkpoint([...seen].slice(-4000))
  }
  return [...seen].slice(-4000)
}

export async function send(url,body,request=fetch) {
  if (!/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w.-]+$/.test(url)) throw Error('Webhook 格式錯誤，請使用原始 Discord URL')
  for (let attempt=0;attempt<3;attempt++) {
    let response
    try {
      response=await request(url+'?wait=true',{method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(15000)})
    } catch {
      throw Error('Discord Webhook 連線失敗')
    }
    if (response.ok) return
    if (response.status!==429 || attempt===2) throw Error('Discord HTTP '+response.status)
    const seconds=Number((await response.json()).retry_after)
    if (!Number.isFinite(seconds) || seconds<0 || seconds>30) throw Error('Discord 限流，稍後重試')
    await sleep(Math.ceil(seconds*1000)+100)
  }
}
