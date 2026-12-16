/* 築夢鎮 • 手繪地籍。數字只用於原型遊戲平衡，可在 PLAN 調整。 */
(() => {
  'use strict'
  const community = [
    {name:'核心住宅',min:1,max:3},
    {name:'沿街建築',min:2,max:5},
    {name:'外圍集合住宅',min:4,max:8}
  ]
  const PLAN = {
    community,
    // 原點轉移廣場，東、北為正。圖上 u,v 為手繪示意位置，與遊戲公尺分開。
    center:[0,0], home:[-65,47], kiosk:[-18,15], plots:4,
    // 附加地形適應、配送點數，隨分區調整。軌道或馬車可降低沿線配送負擔。
    terrain:[0,0,1,2,2,1,2], hauling:[0,0,0,1,2,2,2],
    zones:[
      {name:'西街住宅',band:0,limit:community[0].max, open:0, xy:[-109,36], uv:[161,206], kind:'背風坪・住宅'},
      {name:'東倉集散',limit:15, open:0, xy:[156,14], uv:[517,211], kind:'河港・商住'},
      {name:'南岸公園',limit:2, open:0, xy:[24,-157], uv:[379,361], kind:'湖岸・共居'},
      {name:'北哨街口',limit:5, open:1, xy:[22,273], uv:[369,58], kind:'高台・商住'},
      {name:'鋼拱上街',limit:6, open:2, xy:[195,160], uv:[553,97], kind:'高架・商住'},
      {name:'石階下街',limit:2, open:3, xy:[-177,-155], uv:[137,320], kind:'地下・工房'},
      {name:'瀑布台地',limit:4, open:4, xy:[-310,307], uv:[142,73], kind:'上游・共居'}
    ],
    // [居民，建設，直徑，工具，每站耗時，全線可往的街區編號]
    transit:[
      [16,0,500,'步行',12,[0,1,2,3,4,5,6]],
      [18,1,650,'馬車',8,[0,1,2,3]],
      [20,2,800,'軌道',6,[0,1,3,4]],
      [22,3,950,'升降',4,[0,1,4,5]],
      [24,4,1100,'纜車',3,[0,2,3,4,6]]
    ]
  }
  const {zones,transit} = PLAN
  const services=['結構','供水','排水','能源','地形','物流']
  const styles=['坡頂','平頂','圓拱','現代']
  const skins=['杉木','石材','金屬','玻璃']
  const kinds=['小屋','共居樓','倉庫','修車棚']
  const offers=[
    ['學徒','雨天，誰願意留一把傘？','街口雨棚','共用長椅'],
    ['車伕','半夜車輪壞了，哪裡能歇腳？','公共車棚','河港候車亭'],
    ['園丁','薄荷長得太快，想分給剛搬來的人。','育苗園','種子圖書室'],
    ['木匠','我想把手藝教給孩子。','木工學堂','開放工坊']
  ]
  const fresh = () => ({mode:0,h:1,shape:0,material:0,hue:178,kind:0,svc:services.map(()=>1)})
  const capacity=()=>1+Math.max(...zones.map(z=>z.limit))+Math.max(...PLAN.terrain,...PLAN.hauling)
  function need(p) {
    const h=p.draft.h
    const discount=p.mode&&transit[p.mode][5].includes(p.z)?1:0
    return [h,h,h,h,h+PLAN.terrain[p.z],h+Math.max(0,PLAN.hauling[p.z]-discount)]
  }
  const lot = (x=1,size=PLAN.plots) => ({x,size,own:'',build:null})
  function census(c) {
    const works = c.lots.flat().filter(s=>s.build)
    const n = works.length + c.works.length
    const pop = transit[0][0] + 2*c.works.length + works.reduce((t,s)=>{
      const {kind,h}=s.build
      return t+(kind===1 ? 2+h : kind===0 ? 2 : 1)
    },0)
    return {n,pop:Math.min(pop,100),demand:pop}
  }
  function expand(c) {
    const {n,pop}=census(c)
    const level=transit.findLastIndex(([people,total])=>pop>=people&&n>=total)
    if(level<=c.stage)return ''
    c.stage=level
    return ' 城鎮擴至 '+transit[level][2]+' 公尺，開通'+transit[level][3]+'。'
  }
  function state({world,player,id}) {
    const c = world.city ??= {roads:[],lots:zones.map(()=>[lot()]),works:[],poll:null,stage:0}
    const p = player.city ??= {z:0,x:0,tab:'land',draft:fresh(),house:fresh(),mode:0,minutes:0,work:0}
    const {n,pop:residents}=census(c)
    const pop=window.Townfolk&&world.history?Townfolk.forWorld(world).here.length:residents
    const level=c.stage
    const zone = zones[p.z]
    const sitesHere = c.lots[p.z]
    const spot = sitesHere.find(s=>s.x===p.x)
    const allowed = spot && (spot.own===id || (spot.own==='guild' && player.guild===true))
    const road = !!c.roads[p.z]
    const home = p.x===0 && p.z===0
    return {c,p,sitesHere,spot,allowed,road,home,zone,pop,n,level}
  }
  const modes = ctx => transit.slice(0,state(ctx).level+1).map(a=>a[3])
  function check(st) {
    const {zone,home,road,allowed,p:{draft:d}} = st
    const wanted=need(st.p)
    const lack = services.filter((_,i)=>d.svc[i] < wanted[i])
    const cost = d.h+(d.kind>1?1:0)
    const issues=[]
    if(!home && !allowed) issues.push('未取得使用權')
    if(!home && !road) issues.push('未接公路')
    if(d.h>zone.limit) issues.push('分區超高')
    if(home && d.kind!==0) issues.push('保留基本住宅')
    if(lack.length) issues.push(lack.join('、')+'不足')
    return {issues,cost}
  }
  function act(ctx,action,value='') {
    const {id,player} = ctx
    const st=state(ctx)
    const {c,p,sitesHere,spot:s,allowed,road,home,zone,level}=st
    const d=p.draft, v=Number(value), idx=sitesHere.indexOf(s)
    const int=n=>Number.isInteger(v)&&v>=0&&v<n
    const reject='這項動作目前不可用，請重新選擇。'
    switch(action){
      case 'tab':
        if(!['land','design','vote','travel'].includes(value))return reject
        p.tab=value
        return {land:'地籍簿已攤開。',design:'設計桌已備妥。',vote:'聽聽街坊的心聲。',travel:'選擇交通，再點地圖移動。'}[value]
      case 'mode':
        if(!int(level+1))return '人口或建設尚未達標。'
        if(!transit[v][5].includes(p.z))return '本站沒有這條線，請先步行轉乘。'
        p.mode=v
        return '已選'+transit[v][3]+'，點地圖前往。'
      case 'move': {
        if(!int(zones.length)||level<zones[v].open)return '街區尚未開放。'
        if(v===p.z)return '已在'+zone.name+'。'
        const [, , ,name,time,line]=transit[p.mode]
        if(!line.includes(v)||!line.includes(p.z))return '此線不通，請到「交通」改搭其他路線或步行。'
        p.z=v
        p.minutes+=time
        p.x=1
        if(p.tab!=='travel')p.tab='land'
        return name+'抵達'+zones[v].name+'，用了 '+time+' 分鐘。'
      }
      case 'choose':
        if(!((v===0&&p.z===0)||sitesHere.some(o=>o.x===v)))return reject
        p.x=v
        p.tab='land'
        return v?'查看第 '+v+' 地。':'家門鑰匙只在你身上。'
      case 'visit':
        if(p.z!==0)return '請先回西街住宅。'
        if(value==='blue')return '窗台飄來薄荷香。這是小琉璃的私宅，訪客請留在門外。'
        if(value!=='public')return reject
        p.tab='vote'
        return '隔壁公用備料間敞著門，街坊把新提案貼在牆上。'
      case 'road':
        if(road)return '道路已保留。'
        c.roads[p.z]=true
        p.work++
        return '工匠公會預留公路，已接上'+zone.name+'。'
      case 'split':
        if(!road||!s||s.build||s.size<2||(s.own&&!allowed)||!int(s.size)||!v)return '請選有路、可分割的空地。'
        sitesHere.splice(idx+1,0,{...lot(s.x+v,s.size-v),own:s.own})
        s.size=v
        return '沿街分成兩筆，兩邊都有出入口。'
      case 'join': {
        const r=sitesHere[idx+1]
        if(!road||!s||!r||r.own!==s.own||s.build||r.build||(s.own&&!allowed))return '右側須為相同權屬的相鄰空地。'
        s.size+=r.size
        sitesHere.splice(idx+1,1)
        return '兩筆空地已合併，公路保持暢通。'
      }
      case 'buy':
      case 'clear': {
        if(!road||!s||s.own)return '先接道路，再選未認領的空地。'
        const buy=action==='buy', type=buy?'coin':'wood', cost=s.size*(buy?2:1)
        if(player[type]<cost)return buy?'錢幣不足。':'木料不足。'
        player[type]-=cost
        s.own=id
        return (buy?'購置':'開墾')+'完成，這塊地歸你使用。'
      }
      case 'guild':
        if(!s||s.own!==id||player.guild!==true||s.build)return '需為公會成員並持有私人空地。'
        s.own='guild'
        return '已交公會共同開發。全體會員都可建造或改建。'
      case 'design':
        if(!(home||allowed))return '沒有這戶的設計權。'
        p.draft=structuredClone((home?p.house:s.build)||fresh())
        if(!p.draft.mode)p.draft.svc=need(p)
        p.tab='design'
        return '已把現況描入圖紙。'
      case 'preset':
        if(!int(3))return reject
        p.draft={...fresh(),mode:v}
        if(v!==2)p.draft.svc=need(p)
        if(v===1)Object.assign(p.draft,{shape:2,hue:204,material:1})
        if(v===2)Object.assign(p.draft,{shape:1,hue:32,material:2})
        return ['預製小屋，可直接落成。','挑選外觀與樓高，系統會搭好管線。','設計各項容量，或使用輔助校正。'][v]
      case 'pick': {
        const [key,num]=String(value).split('.')
        const max={shape:styles.length,material:skins.length,hue:360,kind:kinds.length}[key]
        const i=Number(num)
        if(!d.mode||!Number.isInteger(i)||i<0||i>=max||typeof max!=='number'||(home&&key==='kind'&&i!==0))return reject
        d[key]=i
        return '外觀樣板已更新。'
      }
      case 'tune': {
        const [key,step]=String(value).split('.')
        if(!d.mode||!['1','-1'].includes(step))return reject
        const next = x=>Math.max(1,Math.min(capacity(),x+Number(step)))
        if(key==='h'){
          d.h=Math.min(next(d.h),Math.max(...zones.map(z=>z.limit))+1)
          if(d.mode===1)d.svc=need(p)
        }else if(d.mode===2&&/^[0-5]$/.test(key)) d.svc[key]=next(d.svc[key])
        else return reject
        return '圖紙已更新，尚未扣料。'
      }
      case 'aid':
        d.h=Math.min(zone.limit,d.h)
        d.svc=need(p)
        if(home)d.kind=0
        return '輔助已按分區配平容量。'
      case 'build': {
        const {issues,cost}=check(st)
        if(issues.length)return issues.join('、')+'，請先修正。'
        const old=home?p.house:s.build
        if(old&&JSON.stringify(d)===JSON.stringify(old))return '已是這份圖紙，沒有重複扣料。'
        if(player.wood<cost)return '木料不足，請先採集或交易。'
        player.wood-=cost
        p.work++
        if(home)p.house=structuredClone(d)
        else { s.build=structuredClone(d);s.author=id }
        p.tab='land'
        if(window.Townfolk&&ctx.world.history)Townfolk.forWorld(ctx.world)
        return (old?'改建':'建成')+d.h+' 層'+kinds[d.kind]+'，用了 '+cost+' 木。'+expand(c)
      }
      case 'propose':
        if(c.poll||!int(2))return '已有議案待決。'
        c.poll={choice:v,yes:[],no:[],resident:false}
        return '街坊已貼出議案。每人一票，可請居民代表表態。'
      case 'consult':
        if(!c.poll||c.poll.resident)return '請先發起新議案。'
        c.poll.resident=true
        return settle(ctx,c,'居民代表投下贊成票。')
      case 'vote':
        if(!c.poll||!['yes','no'].includes(value))return reject
        if(c.poll.yes.includes(id)||c.poll.no.includes(id))return '你已經投過票了。'
        c.poll[value].push(id)
        return settle(ctx,c,'你的票已封存。')
      case 'dismiss':
        if(!c.poll||c.poll.yes.length || !c.poll.no.length)return reject
        c.poll=null
        return '尚無贊成票，退回重議。'
      default:return reject
    }
  }
  function settle(ctx,c,msg) {
    const q=c.poll
    if(q.no.length>=2){ c.poll=null;return '兩票反對，退回重議。' }
    if(q.yes.length+Number(q.resident)<2)return msg
    const name=offers[c.works.length%offers.length][2+q.choice]
    for(const member of q.yes) {
      const voter=member===ctx.id?ctx.player:ctx.players?.[member]
      if(voter?.city)voter.city.work++
    }
    c.works.push(name)
    c.poll=null
    const waiting=window.Townfolk&&ctx.world.history&&Townfolk.forWorld(ctx.world).wait.some(r=>r.id<=100)
    return name+'通過，居民出資落成。'+(waiting?'入住名額不足，依序等候。':'兩名工匠搬來了。')+expand(c)
  }

  function house(d,x,y,k=1) {
    const gap=Math.min(7,60/d.h)
    const h=d.h*gap+12
    const roof=['M-24 0L0 -16L24 0Z','M-22 0v-7h44v7Z','M-22 0C-20 -23 19 -23 22 0Z','M-20 0v-7h7v-5h27v6h7v6Z'][d.shape]
    const facade=['#ffe9b1','#ffefda','#b9c4ce','#6fb9ce'][d.material]
    const col=`hsl(${d.hue} 45% 42%)`
    return `<g transform="translate(${x} ${y}) scale(${k})" stroke="#284e5b" stroke-width="1.2" stroke-linejoin="round">
      <ellipse cx="4" cy="1" rx="25" ry="4" fill="#0e5659" opacity=".24" stroke="none"/>
      <path d="M-18 0v-${h}h36V0Z" fill="${facade}"/>
      <path d="M7 0v-${h}h11V0Z" fill="#976552" opacity=".24" stroke="none"/>
      <g fill="${col}"><path d="${roof}" transform="translate(0 -${h})"/>
      <path d="M-4 0v-9a4 4 0 0 1 8 0v9Z"/></g>
      ${Array.from({length:d.h},(_,i)=>d.shape===3||d.material===3?
        `<path d="M-18 -${11+i*gap}h36" stroke="#ecf9ff" stroke-width=".9"/>`:
        `<path d="M-13 -${7+i*gap}v-3h5v3Zm21 0v-3h5v3Z" fill="#79baca"/>`).join('')}
      ${d.material===3?`<path d="M-11 -${h}V0M11 0V-${h}M0 -${h}V-14" stroke="#ddffff" opacity=".78"/>`:''}
    </g>`
  }
  function paintedMap({c,p,level}) {
    const points=zones.map(z=>z.uv)
    const ridge='M-30 41Q129 -28 268 62T475 24T720 8V132Q647 99 551 126T299 144T27 126Z'
    const brook='M224 -20C170 52 300 78 279 128S238 201 369 242S555 279 576 339S650 423 730 403'
    const pin=(label,x,y,more)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="#245466" font-size="${more||16}" font-weight="700" paint-order="stroke" stroke="#fffbec" stroke-width="4" stroke-linejoin="round">${label}</text>`
    const road=(line,col,w,attr='')=>`<path d="${line}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round" ${attr}/>`
    const boards=line=>road(line,'#976e50',12)+road(line,'#ead1a1',8)+road(line,'#ad8568',8,'stroke-dasharray="1 6"')
    const pathTo=([x,y])=>`M334 210 Q${x} 210 ${x} ${y}`
    const pine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" opacity=".93">
      <ellipse cy="3" rx="9" ry="3" fill="#589387"/><path d="M0 1v-14" stroke="#70553e" stroke-width="3"/>
      <path d="M0 -36L-8 -22H-5L-11 -10H-7L-14 -2H14L7 -10H11L5 -22H8Z" fill="#35766d"/>
      <path d="M0 -36L-8 -22H-5L-11 -10H-7L-14 -2L0 -6Z" fill="#67a883"/></g>`
    const trees=[[26,131],[70,160],[300,94],[416,130],[608,160],[640,266],[75,282],[201,374],[292,410],[516,386],[437,293],[22,378],[282,291],[104,34],[473,57]]
    const links=transit[p.mode][5]
    return `<div class="city-atlas"><svg viewBox="0 0 680 438" aria-hidden="true">
      <defs>
        <linearGradient id="city-ground" x2=".2" y2="1"><stop stop-color="#d4edf1"/><stop offset=".52" stop-color="#e2f1dc"/><stop offset="1" stop-color="#fff3cd"/></linearGradient>
        <linearGradient id="city-lake" x2=".8" y2="1"><stop stop-color="#93dfed"/><stop offset="1" stop-color="#489bc9"/></linearGradient>
        <radialGradient id="city-vignette" r=".66"><stop offset=".56" stop-color="#fffcf6" stop-opacity="0"/><stop offset=".89" stop-color="#fffcf6" stop-opacity=".3"/><stop offset="1" stop-color="#fffaf4" stop-opacity=".8"/></radialGradient>
        <filter id="city-paper" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".41" numOctaves="2" seed="17"/>
          <feColorMatrix type="saturate" values="0"/>
        </filter>
        <filter id="city-ink" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="24" result="m"/>
          <feDisplacementMap in="SourceGraphic" in2="m" scale="11" xChannelSelector="R" yChannelSelector="B"/>
        </filter>
        <pattern id="city-grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" stroke="#438575" opacity=".19" fill="none"/></pattern>
      </defs>
      <path d="M0 0H680V438H0Z" fill="url(#city-ground)"/>
      <g filter="url(#city-ink)" opacity=".86">
      <path d="${ridge}" transform="translate(0 18)" fill="#94bdb4" stroke="#719894" stroke-width="2"/>
      <path d="${ridge}" transform="translate(0 8)" fill="#bbdbd3" stroke="#7ea68e" stroke-width="2"/>
      <path d="${ridge}" fill="#ace1c8" stroke="#fffdec" stroke-width="3"/>
      ${trees.map(([x,y],i)=>`<ellipse cx="${x}" cy="${y}" rx="${46+13*(i%3)}" ry="${21+11*(i%4)}" fill="${['#8fcde4','#5dbb9e','#f8c396'][i%3]}" opacity=".19"/>`).join('')}
      <path d="M0 0H680V438H0Z" fill="url(#city-grid)"/>
      <path d="M-15 282Q65 221 160 267T251 452H-15Z" fill="#b5c9ba" stroke="#8eb6ab" stroke-width="2"/>
      <path d="M192 274Q230 311 242 381M172 278Q216 310 231 384M155 281Q202 316 218 390" fill="none" stroke="#719887" stroke-width="2" opacity=".55"/>
      ${road(brook,'#fff9df',38)+road(brook,'#88cfe0',32)+road(brook,'#63abc5',19)+road(brook,'#caf7f5',2,'stroke-dasharray="13 9 36 24"')}
      <path d="M581 288C612 286 664 319 655 372S622 439 569 407S489 361 497 330S548 290 581 288Z" fill="url(#city-lake)" stroke="#dcf2ea" stroke-width="4"/>
      <path d="M516 329Q547 271 611 307M556 403Q608 433 642 404M514 353Q515 322 547 318M265 169Q249 204 300 212" stroke="#f6fdff" fill="none" opacity=".65" stroke-width="3"/>
      </g>
      ${Array.from({length:60},(_,i)=>`<circle cx="${(i*97)%679}" cy="${(i*57+22)%431}" r="${i%4+1}" opacity=".23" fill="${['#4c9bc7','#77cf9c','#f0b482'][i%3]}"/>`).join('')}
      <path d="M549 321h35m15 6h14m-72 42h19m46 -12h22m-55 12h26M260 118v31m6 -37v34m6 -29v34m6 -26v24" stroke="white" opacity=".84" stroke-width="3" stroke-linecap="round"/>
      <g fill="#fff" opacity=".72"><circle cx="265" cy="147" r="7"/><circle cx="274" cy="150" r="6"/><circle cx="283" cy="149" r="5"/></g>
      <path d="M49 124L196 33 507 65 633 183 622 354 470 414 130 399 38 296Z" fill="none" stroke="#628c7f" stroke-width="1.5" stroke-dasharray="3 6"/>
      ${points.map((xy,i)=>{
        if(level<zones[i].open)return ''
        const line=pathTo(xy)
        return road(line,'#a99b77',10)+road(line,'#fff4cd',7)+(c.roads[i]?road(line,'#b39760',2,'stroke-dasharray="5 6"'):'')
      }).join('')}
      ${p.mode===0?'':links.map(i=>level>=zones[i].open?road(pathTo(points[i]),'#ae6732',3,'stroke-dasharray="7 6"'):'').join('')}
      ${boards('M334 214L347 253')+boards('M482 297L497 252')}
      <path d="M401 162v23M454 138v35M514 110v33" stroke="#6b7a7c" stroke-width="5"/>
      ${boards('M360 181Q435 150 560 88')}
      <ellipse cx="229" cy="267" rx="23" ry="10" fill="#4f6465" stroke="#baa981" stroke-width="5"/>
      ${road('M235 269L199 299','#ede0bc',13)+road('M235 269L199 299','#97755c',13,'stroke-dasharray="1 4"')}
      <g opacity=".87">${trees.map(([x,y],i)=>pine(x,y,.7+i%4*.11)+pine(x+14,y+8,.53)).join('')}</g>
      <rect width="680" height="438" fill="url(#city-vignette)"/>
      <rect width="680" height="438" filter="url(#city-paper)" opacity=".27" style="mix-blend-mode:multiply"/>
      <g fill="#edd8a5" stroke="#8c805d" stroke-width="2"><circle cx="334" cy="210" r="22"/><circle cx="334" cy="210" r="13" fill="#fffbdd"/></g>
      <path d="M334 196L338 210 334 224 330 210Z" fill="#5fa6b8"/>
      ${pin('轉移廣場',354,253)}
      ${house({...fresh(),hue:207},232,171,1)+house({...fresh(),shape:2,hue:175},293,208,.7)}
      ${pin('藍窗',224,130)+pin('圖冊亭',279,232,14)+pin('瀑布',277,97,14)+pin('鏡灣',575,355)}
      <g transform="translate(588,387)"><path d="M-17 0h35l-8 6h-21Z" fill="#986b49"/><path d="M0 -25V0" stroke="#648493" stroke-width="1.5"/><path d="M-2 -24V-3H-16ZM2 -20V-3H13Z" fill="#fffbed"/></g>
      ${zones.map(({uv:[x,y]},i)=>c.lots[i].filter(s=>s.build).map((s,j)=>house(s.build,x-25+j*17,y+49,.65)).join('')).join('')}
      ${c.works.slice(-5).map((_,i)=>house({...fresh(),shape:2,hue:164},382+i*22,313,.58)).join('')}
      ${house(p.house,171,162,.8)}
      <g transform="translate(644 35)" fill="#26556a" text-anchor="middle"><text y="-8" font-size="15">北</text><path d="M0 -3L-9 24 0 18 9 24Z"/></g>
    </svg>${zones.map(({name,uv:[u,v],open},i)=>`<button type="button" data-city="move" data-value="${i}" aria-pressed="${p.z===i}" style="left:${u/6.8}%;top:${v/4.38}%" ${open>level?'disabled':''}>${open>level?'◇ ':p.z===i?'◆ ':''}${name}</button>`).join('')}</div>`
  }

  const btn=(label,action='',value='',selected,disabled=false,css='')=>
    `<button type="button" class="${css}" data-city="${action}" data-value="${value}"${selected===undefined?'':' aria-pressed="'+selected+'"'}${disabled?' disabled':''}>${label}</button>`
  const row=(...parts)=>`<div class="city-row">${parts.join('')}</div>`
  const where=([x,y])=>`${x<0?'西':'東'}${Math.abs(x)}　${y<0?'南':'北'}${Math.abs(y)}`
  const owner=(s,id)=>!s.own?'待認領':s.own===id?'我的地':s.own==='guild'?'公會':'鄰居'
  const tag=(s)=>s.size===1?String(s.x):s.x+'–'+(s.x+s.size-1)
  function land({p,zone,home,sitesHere,road,spot:s,allowed},{id,player}) {
    let next=''
    const index=sitesHere.indexOf(s)
    if(home) next=`<h3>住宅保障 · 自己的家</h3>
      <p>每位住戶都有永久小屋，鄰居無法改動。另闢工房或共建，請選街地。</p>
      ${row(btn('改造我的家','design'),btn('查看第 1 地','choose',1))}`
    else if(!s)next=`<p>地籍剛更新，請重新選一筆地。</p>`
    else if(!road)next=`<h3>先留一條公共路</h3>
      <p>公會出地，把街口接到廣場。公路不計入地界，之後怎麼分地都能出入。</p>
      ${row(btn('保留公共道路','road','',undefined,false,'city-main'))}`
    else {
      const right=sitesHere[index+1]
      next=`<h3>第 ${tag(s)} 地 · ${owner(s,id)}${s.build?' · '+kinds[s.build.kind]:''}</h3>`
      if(s.build)next+=`<p>${s.build.h} 層 ${skins[s.build.material]} · ${styles[s.build.shape]}　供水、排水與能源已接通</p>`
      if(!s.own)next+=`<p>空地 ${s.size} 格。可先分割再取得小地塊。</p>`+
        row(btn('購置 −'+s.size*2+' 幣','buy'),btn('開墾 −'+s.size+' 木','clear'))
      if(allowed)next+=row(btn(s.build?'設計改建':'開始設計','design','',undefined,false,'city-main'),
        s.own===id&&!s.build&&player.guild?btn('交公會共建','guild'):'')
      if(!allowed&&s.own)next+=`<p>${s.own==='guild'?'這筆地由會員共建，請先加入公會。':'鄰居的私人地，只有本人能改建。'}</p>`
      if(!s.build&&(allowed||!s.own)){
        const options=Array.from({length:s.size-1},(_,i)=>btn('分 '+(i+1)+'＋'+(s.size-i-1),'split',i+1))
        if(right&&!right.build&&s.own===right.own)options.push(btn('與右地合併','join'))
        if(options.length)next+=row(...options)
        if(allowed&&s.own===id)next+=`<p class="city-muted">${player.guild?'交公會後土地成為共有，所有會員皆能改建。':'加入公會後可將私人空地轉為共建。'}</p>`
      }
    }
    return `<div class="city-hint">${zone.kind}　·　限 ${zone.limit} 層　·　${where(zone.xy)}</div>
      ${zone.band!==undefined?`<details class="city-muted"><summary>小琉璃社區　·　這裡是${community[zone.band].name}</summary>
        ${community.map(b=>b.name+' '+b.min+'～'+b.max+' 層').join('　／　')}<br>其餘兩帶的地界未定。各區的建蔽率、容積率和退縮距離另訂。</details>`:''}
      ${p.z===0?row(btn('我的家','choose',0,home),btn('藍窗家門','visit','blue'),btn('公用備料間','visit','public')):''}
      <div class="city-parcels">${sitesHere.map(o=>btn('第 '+tag(o)+' 地<br><small>'+owner(o,id)+'</small>','choose',o.x,o===s,false,'city-span-'+o.size)).join('')}</div>
      <div class="city-street${road?' city-paved':''}">${road?'已接廣場　／　公用道路':'道路尚未接通'}</div>${next}`
  }
  function design(st) {
    const {home,p:{draft:d},zone,spot,allowed,road}=st
    const {issues,cost}=check(st)
    const picks=(labels,key)=>row(...labels.map((name,i)=>btn(name,'pick',key+'.'+i,d[key]===i)))
    const knob=(name,key,v)=>`<div class="city-knob" role="group" aria-label="${name}"><span>${name}</span>${btn('−','tune',key+'.-1',undefined,v<=1)}<b>${v}</b>${btn('＋','tune',key+'.1',undefined,v>=capacity())}</div>`
    if(!home&&!allowed)return `<h3>選擇設計用地</h3><p>先在地籍選自家、公會用地或取得新地。</p>${btn('返回地籍','tab','land')}`
    return `<div class="city-plan">
      <svg viewBox="0 0 99 111" aria-label="設計預覽">${house(d,49,100,1.08)}</svg>
      <div><h3>${home?'我的家':'第 '+tag(spot)+' 地'} · ${kinds[d.kind]}</h3>
      ${d.h} 層 ${skins[d.material]} · ${styles[d.shape]}　限 ${zone.limit} 層<br>
      <small>${(road||home)?'臨路':'未接道路'}　容量／需要<br>${services.map((s,i)=>s+d.svc[i]+'/'+need(st.p)[i]).join(' ')}</small></div></div>
      ${row(...['預製','模組','進階'].map((m,i)=>btn(m,'preset',i,d.mode===i)))}
      ${d.mode?
        (!home?picks(kinds,'kind'):'')+picks(skins,'material')+picks(styles,'shape')+
        row(...[[204,'藍'],[155,'綠'],[42,'金'],[18,'橘'],[335,'粉'],[266,'紫']].map(([i,name])=>
        btn(`<i style="background:hsl(${i} 45% 42%)"></i>${name}`,'pick','hue.'+i,d.hue===i, false,'city-tint')))+
        knob('樓層','h',d.h)+(d.mode===2?
        `<div class="city-grid">${services.map((name,i)=>knob(name,i,d.svc[i])).join('')}</div>
        ${row(btn('色相 −1','pick','hue.'+((d.hue+359)%360)),'色相 '+d.hue+'°',btn('色相 ＋1','pick','hue.'+((d.hue+1)%360)))}`:'')
        :'<p>一層小屋已備妥。選「模組」換外觀，或在「進階」調整每種容量。</p>'}
      <p class="city-muted">遊戲值，依樓層、地形與交通估算。換模式會重置草圖。${home?'家門永久保留。':'此案可容納 '+(d.kind===1?2+d.h:d.kind===0?2:1)+' 人。'}</p>
      ${issues.length?`<p class="city-warn">${issues.join('、')}</p>`:''}
      ${row(btn('輔助校正','aid'),btn('確認落成 −'+cost+' 木','build','',undefined,!!issues.length,'city-main'))}`
  }
  function vote({c},{id}) {
    const [npc,note,a,b]=offers[c.works.length%offers.length]
    const q=c.poll, voted=q&&(q.no.includes(id)||q.yes.includes(id))
    return `<h3>${npc}的願望</h3>
      <blockquote>「${note}」</blockquote>
      ${q?`<p><b>${[a,b][q.choice]}</b>　贊成 ${q.yes.length+Number(q.resident)} · 反對 ${q.no.length}</p>
        ${row(btn('贊成','vote','yes',undefined,voted),btn('反對','vote','no',undefined,voted),
        btn('請居民代表投票','consult','',undefined,q.resident),
        !q.yes.length&&q.no.length?btn('退回重議','dismiss'):'')}`:
        row(btn('提案 · '+a,'propose',0),btn('提案 · '+b,'propose',1))}
      <p>兩票贊成就由街坊出資，兩票反對退回。獨遊可請居民代表支持，或換玩家共議。</p>
      <div class="city-hint">公共設施與私宅分開。通過後新增兩位居民。</div>
      ${c.works.length?`<p>最近落成　${c.works.slice(-4).join('、')}</p>`:''}`
  }
  function travel({p,level}) {
    const [,,,name,time,line]=transit[p.mode]
    return `<h3>${name} · 每趟 ${time} 分</h3>
      <p>點地圖換站，街區間已走了 ${p.minutes} 分鐘。</p>
      <p class="city-hint">${line.map(i=>zones[i].name).join(' · ')}</p>
      <div class="city-lines">${transit.map(([people,n,size,mode,cost],i)=>btn(
        `<b>${mode}</b> ${cost} 分　${i>level?people+' 人 ＋ '+n+' 項解鎖':size+' 公尺起'}`,
        'mode',i,p.mode===i,i>level)).join('')}</div>
      <p>完成建築或公共設施都能擴展城鎮。◇ 是待開發區，圖上標示為提案示意。</p>`
  }
  function render(ctx) {
    const st=state(ctx)
    const {p,pop,n,level,zone}=st
    const {wood,coin}=ctx.player
    const next=transit[level+1]
    return `<section class="city">
      <div class="city-board">
        <div class="city-band"><strong>築夢鎮</strong><span>直徑 ${transit[level][2]} 公尺　·　${pop} 人　·　建設 ${n} 項</span></div>
        ${paintedMap(st)}
        <div class="city-band city-legend"><span>◆ ${zone.name}　／　${transit[p.mode][3]}</span><span>${next?'下階　'+next[0]+' 人・'+next[1]+' 項 → '+next[3]:'全線開放'}</span></div>
        <p class="city-caption">點選街區移動。藍窗私宅 ${where(PLAN.home)}，圖冊亭 ${where(PLAN.kiosk)}。距離、分區及門檻皆為遊戲示意。</p>
      </div>
      <div class="city-desk">
        <div class="city-band"><strong>${zone.name}</strong><span>木料 ${wood}　銀幣 ${coin}</span></div>
        <div class="city-tabs">${Object.entries({land:'地籍',design:'建造',vote:'議事',travel:'交通'}).map(([key,name])=>btn(name,'tab',key,p.tab===key)).join('')}</div>
        ${({land,design,vote,travel})[p.tab](st,ctx)}
      </div></section>`
  }
  // 地籍、投票、設計的內容都會顯示於畫面，讀檔先核對形狀與可用值。
  function valid(world,players) {
    if(!players&&world?.world)({world,players}=world)
    const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
    const within=(x,length=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<length
    if(!obj(world)||!obj(players))return false
    const member=id=>typeof id==='string'&&Object.hasOwn(players,id)&&obj(players[id])
    const max=capacity()
    const draft=(d,limit=0)=> obj(d) && within(d.mode,3) && within(d.hue,360) &&
      within(d.shape,styles.length) && within(d.material,skins.length) && within(d.kind,kinds.length) &&
      within(d.h-1,limit||max) && typeof d.h==='number' &&
      Array.isArray(d.svc)&&d.svc.length===services.length&&d.svc.every(n=>
        within(n-1,max)&&typeof n==='number'&&(!limit||n>=d.h))
    const c=world.city
    if(c!==undefined) {
      if(!obj(c)||!within(c.stage,transit.length)||
        !Array.isArray(c.works)||!c.works.every((name,i)=>offers[i%offers.length].slice(2).includes(name))||
        !Array.isArray(c.roads)||c.roads.length>zones.length||
        !c.roads.every((value,i)=>value===null||(value===true&&zones[i].open<=c.stage))||
        !Array.isArray(c.lots)||c.lots.length!==zones.length)return false
      const q=c.poll
      if(q!==null) {
        if(!obj(q)||!within(q.choice,2)||typeof q.resident!=='boolean'||
          !Array.isArray(q.yes)||!Array.isArray(q.no)||q.yes.length+Number(q.resident)>1||q.no.length>1)return false
        const votes=[...q.yes,...q.no]
        if(!votes.every(member)||new Set(votes).size!==votes.length)return false
      }
      for(const [i,strip] of c.lots.entries()) {
        if(!Array.isArray(strip)||strip.length>PLAN.plots||(!c.roads[i]&&strip.length!==1))return false
        let next=1
        for(const s of strip) {
          if(!obj(s)||s.x!==next||!within(s.size,PLAN.plots+1)||!s.size||
            (s.own!==''&&(!c.roads[i]||(s.own!=='guild'&&!member(s.own))))||
            (s.build!==null&&(!s.own||!member(s.author)||!draft(s.build,zones[i].limit))))return false
          next+=s.size
        }
        if(next!==PLAN.plots+1)return false
      }
      if(census(c).n<transit[c.stage][1])return false
    }
    return Object.values(players).every(person=>{
      const p=person?.city
      return p===undefined||(obj(c)&&obj(p)&&within(p.z,zones.length)&&zones[p.z].open<=c.stage&&
        within(p.x,PLAN.plots+1)&&(p.z===0||p.x!==0)&&within(p.mode,c.stage+1)&&
        within(p.minutes)&&within(p.work)&&['land','design','vote','travel'].includes(p.tab)&&
        draft(p.draft)&&draft(p.house,zones[0].limit)&&p.house.kind===0)
    })
  }
  window.City = {render,act,modes,PLAN,valid,demand:c=>c?census(c).demand:transit[0][0]}
})()
