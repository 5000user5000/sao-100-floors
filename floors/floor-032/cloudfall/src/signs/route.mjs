// AI 協作，尚原版已由層主審閱。路程採用道路模組校正後的平面里程，包含上坡、彎道及橋頭。
export function protection(atlas) {
  const circles = atlas.peaks.filter(p=>/^P0[1-6]$/.test(p.id))
    .map(({xyz,terraceRadius:r})=>({xyz,r,name:'藏風谷',layer:'surface'}))
  for(const {id,xyz,name,kind} of atlas.settlements){
    if(kind!=='主城')circles.push({xyz,name,r:kind==='村落'?100:30,layer:id==='world:lab'?'cave':'surface'})
  }
  return function zone(x,z,layer='surface'){
    for(const c of circles){
      if(layer===c.layer&&(x-c.xyz[0])**2+(z-c.xyz[2])**2<=c.r**2)return c.name
    }
    return null
  }
}
function stations({points,...road}){
  let D=0
  const spans=[]
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i-1],[X,Y,Z]=points[i]
    const len=Math.hypot(X-x,Z-z)
    if(!len)continue
    spans.push({x,y,z,dx:(X-x)/len,dz:(Z-z)/len,dy:(Y-y)/len,d:D})
    D+=len
  }
  // 道路模組的共用瀑口段在 L050 只鋪一次。
  const start=road.id==='L051'?spans.findLast(s=>s.x>=2118)?.d??0:0
  function at(d){
    const s=spans.findLast(s=>s.d<=d)
    const t=d-s.d
    return {d,x:s.x+s.dx*t,y:s.y+s.dy*t,z:s.z+s.dz*t,dx:s.dx,dz:s.dz}
  }
  return {...road,at,start,D}
}
const themes=[
  ['東橋', [1,2,3,4],0xa04328],
  ['北路', [7,8,9,10,11,12,13,14],0x2e6079],
  ['下層', [17,18,19],0x327567],
  ['環谷', [29,30,31],0x317676],
  ['瀑道', [47,48,49,50,51],0x31567b],
  ['城內', [33,34,35,36,37],0x744933]
]
export function survey(ctx,zone){
  const roads=ctx.features.get('roads'),water=ctx.features.get('water'),stationsBuilt=ctx.features.get('transit')
  const names=Object.fromEntries(ctx.atlas.nodes.map(n=>[n.id.slice(6),n.name]))
  Object.assign(names,{market:'藏風谷晨市',station:'主城索道站',saddle:'南鞍索道站',shaft:'公共礦道口',camp:'獵人營地'})
  const routes=ctx.roads.filter(r=>r.mode!=='tunnel'&&!['L006','L032'].includes(r.id)).map(stations)
  const points=[],missing=[],rand=ctx.rng(321804)
  const hub=key=>['market','gate','inn','view','yard','station','saddle','pine','ridge','pass','mine','look','wheel','creek','shaft','bridge'].includes(key)
  function place(line,d,kind,extra={},exact=false){
    const {id,width,D,a,b}=line
    const n=Number(id.slice(1)),[route,,color]=themes.find(t=>t[1].includes(n))??['村道',null,0x966128]
    const seat=kind==='seat',marker=kind==='border',guide=kind==='guide'
    const radius=seat?1.7:guide?1.19:marker?.93:kind==='mile'?.69:.38
    const prefer=rand()<.5?1:-1
    for(let j=0;j<(exact?1:seat?60:22);j++){
      const along=d+(j%2?1:-1)*Math.ceil(j/2)*(seat?2.5:1.9)
      if(along<4||along>D-4||along<line.start)continue
      const p=line.at(along),{dx,dz}=p
      for(const deck of [false,true])for(const side of [prefer,-prefer]){
        if(deck&&seat)continue
        const offset=(width/2+(deck?-.66:seat?2.1:guide?1.23:.94))*side
        const x=p.x-dz*offset,z=p.z+dx*offset
        if(Math.abs(x-6.97)<22&&z>792&&z<1007)continue
        if(['station','saddle'].some(k=>{
          const [u,,v]=ctx.nodes.get(k)
          return Math.hypot(u-x,v-z)<11
        }))continue
        // 禁止把歇腳點排到連續護欄外側。
        if(!deck&&roads.blocked(p.x-dz*side*(width/2-.15),p.y+.11,p.z+dx*side*(width/2-.15),.14,'surface','player'))continue
        const h=ctx.height(x,z)
        const y=deck?roads.floor(x,z,p.y+.1,'surface'):h
        if(y==null||Math.abs(p.y-y)>(deck?.24:seat?.48:.65))continue
        // 索道保留帶依月台、柱腳與車廂下緣分層；只准低於行車淨空的路標通過。
        if(stationsBuilt?.occupied?.(x,z,radius,y+(marker?2.46:guide?3.25:3.52)))continue
        const nearby=roads.nearest(x,z)
        if(nearby.id!==id||nearby.distance<width/2-(deck?.75:0))continue
        if(roads.blocked(x,y+.02,z,deck?.25:.34,'surface','player')||
           water?.blocked(x,y+.05,z,.34,'surface','player'))continue
        if(!deck){
          const spread=seat?1.5:.35
          const uneven=[[-1,0],[1,0],[0,1],[0,-1]].some(([u,v])=>Math.abs(h-ctx.height(x+spread*u,z+spread*v))>(seat?.17:.22))
          if(uneven||water?.sample(x,z)?.bank)continue
        }else if(roads.blocked(x,y+1.87,z,.35,'surface','camera'))continue
        if(points.some(q=>(x-q.x)**2+(z-q.z)**2<(marker?3.5:seat?8:guide?6:12)**2))continue
        const q={id,kind,x,y,z,dx,dz,d:along,D,side,deck,radius,route,color,...extra}
        if(guide||kind==='mile'){
          q.next=names[b];q.previous=names[a]
          q.forward=Math.round(D-along);q.reverse=Math.round(along)
        }
        points.push(q)
        return true
      }
    }
    if(guide||marker)missing.push({kind,id,d,...extra})
    return false
  }
  // 在中心線過界處二分定位，以雙面碑明示行進前方的區域，重疊平台不重複立碑。
  for(const r of routes){
    const sample=d=>{const {x,z}=r.at(d);return zone(x,z)}
    let before=sample(r.start)
    for(let d=r.start+1;d<=r.D;d++){
      const after=sample(d)
      if(after===before)continue
      let lo=d-1,hi=d
      for(let i=0;i<14;i++){
        const mid=(lo+hi)*.5
        if(sample(mid)===before)lo=mid
        else hi=mid
      }
      place(r,(lo+hi)*.5,'border',{before,after},true)
      before=after
    }
  }
  const shared=routes.find(t=>t.id==='L051').start
  for(const r of routes){
    const {id,a,b,D,start}=r
    const entry=({L001:44,L007:19,L017:36,L029:40,L033:39})[id]??(start?start+16:14)
    // 每一臂獨立面向來客；僅短路以中段一座雙面牌共用。
    if(D<90)place(r,id==='L037'?25:entry,'guide',{from:a})
    else {
      place(r,entry,'guide',{from:a})
      if(id==='L050')place(r,D-shared+15,'guide',{from:'fork'})
      if(hub(b)||id==='L050')place(r,D-(id==='L035'?50:id==='L050'?shared+18:14),'guide',{from:b})
    }
  }
  for(const r of routes){
    for(let d=250;d<r.D-115;d+=250)place(r,d,'mile')
    for(let d=145+rand()*145;d<r.D-75;d+=340+rand()*175)place(r,d,'seat')
    for(let d=42+rand()*22;d<r.D-32;d+=55+rand()*48)place(r,d,'lamp')
  }
  return {points,missing}
}
