// AI 協作，原版已由層主審閱。公尺。極角自南向東為正，上坡行進方向為負。
export const TAU=2*Math.PI, step=TAU/32, turnHeight=77.5, rise=turnHeight/32
export const base=.026, roof=310, court=310
export const flights=[
  {id:'canal',a:4*step,r:54,w:3.9,stairs:false},
  {id:'ladder',a:-12*step,r:44,w:3.38,stairs:true}
]
export const at=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
export const phase=(a,k)=>k.a-a-TAU*Math.round((k.a-a)/TAU)
export const treads=14
// 轉身平台與每八段一次的休息坪。踏面高依同一函式取樣，分段內無隱形斜坡。
export function flightProfile(i){
  const y0=i===0?base:rise*i, y1=rise*(i+1)
  const start=i===0?.32:i%8===0?.18:0
  const end=i===127?.66:i%8===7?.82:1
  return {y0,y1,start,end}
}
export function elevation(k,u){
  if(u<=0)return base
  if(u>=128)return roof
  const i=Math.floor(u),{y0,y1,start,end}=flightProfile(i)
  const t=Math.max(0,Math.min(1,(u-i-start)/(end-start)))
  return y0+(y1-y0)*(k.stairs?Math.round(treads*t)/treads:t)
}
export function sectionSamples(k){
  const sections=[]
  for(let i=0;i<128;i++){
    const {y0,y1,start,end}=flightProfile(i), rows=[]
    const add=(u,v,b,h)=>{if(v>u)rows.push({u:i+u,v:i+v,b,h})}
    const n=k.stairs?treads:7, f=t=>start+(end-start)*t/n
    const y=t=>y0+(y1-y0)*t/n
    add(0,start,y0,y0)
    if(k.stairs){
      for(let j=0;j<=n;j++)add(f(Math.max(0,j-.5)),f(Math.min(n,j+.5)),y(j),y(j))
    }else for(let j=0;j<n;j++)add(f(j),f(j+1),y(j),y(j+1))
    add(end,1,y1,y1)
    sections.push(rows)
  }
  return sections
}
export const fork=4*step, branch=3*step
export const gateAngles=[Math.PI/2,Math.PI,-Math.PI/2]
export const pools=[[-2*step,44,2.9],[2*step,37,2.6],[-6*step,44,3.5],[6*step,44,3.5],[10*step,44,3.5],[14*step,44,3.5]]
export const pylons=[]
for(let j=0;j<16;j++){
  const a=(2*j+1)*step
  if(j>2&&j<12)pylons.push([a,48.93,.83])
}
export function survey(ctx){
  const traces=new Map()
  for(const e of ctx.atlas.edges)if(e.layer==='塔內')traces.set(e.id,e.points)
  if(traces.size!==264)throw Error('迷宮塔折線資料來源已改變')
  const e=traces.get('L312')
  traces.set('L312',[e[0],...Array.from({length:13},(_,i)=>at((i-12)*step,37.65,roof)),e[1]])
  const loop=[[0,base,0],at(fork,33,base),at(branch,37,base),at(branch,43,base),
    ...Array.from({length:10},(_,i)=>at((3-i)*step,48.55,base)),at(-7*step,48,base),at(-7*step,37,base),at(-8*step,35,base),at(-9.8*step,34,base),at(-12*step,33.35,base),at(-12*step,36,base),at(-12*step,44,base)]
  const paths=[{id:'settle',kind:'link',name:'濾池巡道',points:loop},
    {id:'drain',kind:'link',name:'回流廊',points:[loop[10],at(-4*step,34,base),[0,base,0]]},
    {id:'lock',kind:'link',name:'水閘橋',points:[[0,court,0],[0,court,-30.8]]}]
  const places=[['settling','下層濾池',loop[7]],['lockgate','封閉水閘',[0,court,-30.8]]]
  for(const k of flights)for(let i=1;i<=4;i++){
    places.push([k.id+i*32,(k.stairs?'檢修梯':'寬水渠')+'・'+i,ctx.nodes.get(k.id+i*32)])
  }
  const arrivals=new Map(places.map(([id,,p])=>[id,[...p,'tower',0]]))
  for(const k of flights)for(let i=0;i<=128;i++){
    const key=k.id+i
    arrivals.set(key,[...ctx.nodes.get(key),'tower',i*step-k.a-Math.PI/2])
  }
  for(const [key,a] of [['hub',Math.PI-fork],['foyer',0],['tower',0]])arrivals.set(key,[...ctx.nodes.get(key),'tower',a])
  const views={
    hub:{eye:[-7,3,-9],aim:[28,4.7,34]},
    foyer:{eye:[4,314,48],aim:[0,317,21]},
    tower:{eye:[-8,316,21],aim:[1,316,-10]}
  }
  return {
    waypoints:id=>traces.get(id)??null,
    chart:()=>({lines:paths,places:places.map(([id,name,xyz])=>({id,name,xyz,kind:'room'}))}),
    view:id=>views[id]??null,arrival:id=>arrivals.get(id)??null
  }
}
