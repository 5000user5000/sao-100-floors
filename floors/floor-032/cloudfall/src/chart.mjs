// AI 協助。根據實際量高生成分層浮雕圖，地點由 atlas 取得。
import {depthChart,localPoints,onSheet} from './depth-map.mjs'
import {towerMap,towerPick} from './tower-map.mjs'
import {findTrail,trailChart} from './mountain-chart.mjs'
export const areas=[
  ['藏風谷',['gate','market','view','forge','inn','home','garden','station','hill','easttown','root','wheel']],
  ['三村與五據點',['woods','farm','fish','saddle','camp','mine','look','lab']],
  ['天瀑與高地',['head','lip','pool','creek','bend','yard','bridge','west','pine','ridge','pass']],
  ['洞區',['dock','bed','hall','lake','ledge','slope','shaft']],
  ['迷宮塔',['east','north','water','hub','foyer','tower']]
]
const px=1240,unit=px/7370
const palette=[[-210,20,54,68],[-126,39,84,87],[-65,53,100,87],[5,91,125,101],[55,142,150,107],[111,176,154,112],[159,158,132,103],[205,178,166,142],[246,236,233,208]]
const rgb=h=>{
  let k=1;while(h>palette[k][0]&&k<palette.length-1)k++
  const a=palette[k-1],b=palette[k],u=(h-a[0])/(b[0]-a[0])
  return a.slice(1).map((v,i)=>v+(b[i+1]-v)*u)
}
const lut=Array.from({length:451},(_,i)=>rgb(i-210))
function baseChart(ctx){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=px
  const c=canvas.getContext('2d'),image=c.createImageData(px,px),d=image.data
  const h=ctx.raw,n=1793
  for(let j=0;j<px;j++){
    const z=(j-px/2)/unit
    for(let i=0;i<px;i++){
      const x=(i-px/2)/unit
      if(x*x+z*z>3450**2)continue
      const k=Math.round((z+3584)/4)*n+Math.round((x+3584)/4)
      const a=h[k]*.01,dx=(h[k+1]-h[k-1])/800,dz=(h[k+n]-h[k-n])/800
      const dif=(dx*.64+dz*.5+.65)/Math.hypot(1,dx,dz)
      const isWater=(ctx.landRaw[k]&16)&&ctx.stage>=3,base=isWater?[65,148,174]:lut[210+Math.round(a)]
      const shade=isWater?1:(.64+.58*dif)*(Math.abs(a/25-Math.round(a/25))<.027&&Math.abs(dx)+Math.abs(dz)>.07?.85:1)
      const b=4*(i+j*px)
      for(let r=0;r<3;r++)d[b+r]=base[r]*shade
      d[b+3]=255
    }
  }
  c.putImageData(image,0,0)
  c.save();c.translate(px/2,px/2)
  c.strokeStyle='#ebd0a3'; c.lineWidth=2
  for(const r of [3450,3498]){c.beginPath();c.arc(0,0,r*unit,0,Math.PI*2);c.stroke()}
  for(let i=0;i<120;i++){
    c.beginPath();c.moveTo(0,unit*3498);c.lineTo(0,unit*(i%5?3523:3562));c.stroke()
    c.rotate(Math.PI/60)
  }
  c.fillStyle='#f5ddac';c.textAlign='center';c.font='bold 23px Georgia'
  for(const label of ['N','E','S','W']){c.fillText(label,0,-unit*3570);c.rotate(Math.PI/2)}
  c.restore()
  return canvas
}
function ways(ctx,c,pt,scale){
  c.lineJoin=c.lineCap='round'
  for(const road of ctx.roads){
    if(ctx.stage>=8&&(ctx.mapLayer==='cave')!==(road.mode==='tunnel'))continue
    c.beginPath()
    const path=ctx.features.get('caves')?.waypoints?.(road.id)??road.points
    for(const [x,y,z] of path)c.lineTo(...pt(x,z))
    c.setLineDash(road.mode==='tunnel'?[6,7]:[])
    const wi=ctx.stage<5?2.5:Math.max(2.5,unit*scale*(road.width||4))
    c.strokeStyle='#202728af';c.lineWidth=wi+2.5;c.stroke()
    c.lineWidth=wi;c.strokeStyle=road.mode==='tunnel'?'#9de1eb':road.mode==='bridge'?'#ffcd80':'#ffe4b5';c.stroke()
  }
  c.setLineDash([])
}
const fresh=()=>({x:0,z:0,level:1})
const clamp=(u,a,b)=>Math.max(a,Math.min(b,u))
function limit(view){
  const extent=3685*(1-1/view.level)
  view.x=clamp(view.x,-extent,extent);view.z=clamp(view.z,-extent,extent)
}
function screen(dom,e){
  const bb=dom.getBoundingClientRect(),v=dom.view
  return [v.x+((e.clientX-bb.left)/bb.width-.5)*7370/v.level,v.z+((e.clientY-bb.top)/bb.height-.5)*7370/v.level]
}
export function setView(ctx,dom,key,level){
  const [x,,z]=ctx.mapPoint(key)
  dom.view={x,z,level};limit(dom.view)
  drawChart(ctx,dom,key)
}
export function controlMap(ctx,dom,current,select){
  dom.view=fresh()
  let hold
  dom.onpointerdown=e=>{
    if(e.button!==0)return
    if(ctx.mapLayer==='tower'){select(towerPick(dom,e),true);return}
    dom.setPointerCapture(e.pointerId)
    hold={i:e.pointerId,view:{...dom.view},x:e.clientX,z:e.clientY,drag:false}
  }
  dom.onpointermove=e=>{
    if(hold?.i!==e.pointerId)return
    const dx=e.clientX-hold.x,dz=e.clientY-hold.z
    if(Math.hypot(dx,dz)>4)hold.drag=true
    if(!hold.drag)return
    const d=7370/dom.getBoundingClientRect().width/hold.view.level
    dom.view.x=hold.view.x-dx*d;dom.view.z=hold.view.z-dz*d
    limit(dom.view);drawChart(ctx,dom,current())
  }
  dom.onpointerup=e=>{
    if(hold?.i===e.pointerId&&!hold.drag)select(pick(ctx,e),true)
    hold=null
  }
  dom.onlostpointercapture=()=>{hold=null}
  dom.onwheel=e=>{
    e.preventDefault()
    if(ctx.mapLayer==='tower')return
    const v=dom.view,a=screen(dom,e)
    v.level=clamp(v.level*Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-160,160)*.0044),1,32)
    const b=screen(dom,e)
    v.x+=a[0]-b[0];v.z+=a[1]-b[1];limit(v)
    drawChart(ctx,dom,current())
  }
}

export function drawChart(ctx,dom,chosen){
  const c=dom.getContext('2d')
  dom.width=dom.height=px
  if(ctx.mapLayer==='tower')return towerMap(ctx,c,chosen)
  if(!ctx.chart)ctx.chart=baseChart(ctx)
  const view=dom.view||fresh(),scale=view.level
  const pt=(x,z)=>[px/2+(x-view.x)*unit*scale,px/2+(z-view.z)*unit*scale]
  c.save()
  c.drawImage(ctx.chart,...pt(-3685,-3685),px*scale,px*scale)
  const depth=ctx.mapLayer==='cave'
  if(depth)depthChart(ctx,c,pt,unit*scale)
  else ctx.streets.draw(c,pt,unit*scale)
  ways(ctx,c,pt,scale)
  if(!ctx.ink.full)ctx.ink.shade(c,pt,unit*scale)
  c.restore()
  if(ctx.trailSheet&&ctx.mapLayer==='surface')return trailChart(ctx,c,pt,scale,chosen)
  const main=depth?['dock','hall','lake','lab','shaft','creek','water','north','slope','bed','ledge']:['mine','woods','farm','fish','market','camp','lip','creek','tower','saddle','lab','head','look','pass','yard','easttown','dock']
  if(ctx.stage>=9&&!depth)main.push('east','water','north')
  const visible=localPoints(ctx)
  if(scale>=6&&!depth)visible.push(...ctx.publicHalls.values())
  if(scale>1.95)for(const node of visible){
    const k=node.id.slice(6)
    if(!main.includes(k))main.push(k)
  }
  const dot=(x,z,r,color)=>{
    c.beginPath();c.arc(x,z,r,0,Math.PI*2)
    c.fillStyle=color;c.fill();c.lineWidth=2;c.strokeStyle='#122939';c.stroke()
  }
  for(const node of visible){
    const id=node.id.slice(6),[x,,z]=ctx.mapPoint(id),[u,v]=pt(x,z)
    if(!ctx.ink.known(id)||!onSheet(ctx,id))continue
    dot(u,v,main.includes(id)?7:4,ctx.publicHalls.has(id)?'#98ffed':'#ffe8af')
  }
  const text=(s,x,z)=>{
    c.lineWidth=6;c.strokeStyle='#122a32db';c.strokeText(s,x,z)
    c.fillStyle='#fff1d7';c.fillText(s,x,z)
  }
  c.font='600 29px "PingFang TC",sans-serif';c.lineJoin='round'
  const rects=[]
  for(const key of new Set([chosen,...main])){
    if(!ctx.ink.known(key)||!onSheet(ctx,key))continue
    const n=ctx.publicHalls.get(key)??ctx.atlas.nodes.find(n=>n.id==='world:'+key)
    const [x,,z]=ctx.mapPoint(key),[u,v]=pt(x,z)
    c.textAlign=['creek','camp','pass','tower','lab','woods','look','market','head'].includes(key)?'right':'left'
    const label=key==='market'&&scale<4?'藏風谷':key==='tower'&&scale<8?'迷宮塔':n.name
    const w=c.measureText(label).width
    const align=c.textAlign==='left'?1:-1
    if(u<-100||u>px+100||v<-100||v>px+100)continue
    for(const [side,dy] of [[align,-13],[-align,-13],[align,36],[-align,36]]){
      const x=u+side*(chosen===key?26:13),z=v+dy,l=x-(side>0?0:w)
      if(l<0||l+w>px||z<24||z>px-4||rects.some(r=>r[0]<l+w+12&&l<r[1]+12&&Math.abs(r[2]-z)<37))continue
      c.textAlign=side===1?'left':'right';text(label,x,z)
      rects.push([l,l+w,z]);break
    }
  }
  const {x,z}=ctx.player,[px1,pz1]=pt(x,z)
  if(ctx.stage>=2&&ctx.layer!=='tower'&&depth===(ctx.layer==='cave')){
    c.save();c.translate(px1,pz1);c.rotate(ctx.player.yaw)
    c.beginPath();c.moveTo(0,-21);c.lineTo(-12,12);c.lineTo(0,7);c.lineTo(12,12);c.closePath()
    c.fillStyle='#8effef';c.fill();c.lineWidth=2;c.strokeStyle='#113842';c.stroke();c.restore()
  }
  const [x1,,z1]=ctx.mapPoint(chosen),[u,v]=pt(x1,z1)
  if(onSheet(ctx,chosen)&&ctx.ink.known(chosen)){
    c.beginPath();c.arc(u,v,21,0,Math.PI*2);c.lineWidth=4;c.strokeStyle='#ffd58a';c.stroke()
    c.beginPath();c.arc(u,v,26,0,Math.PI*2);c.lineWidth=2;c.stroke()
  }
  const length=[1000,500,200,100,50,25].find(n=>n*unit*scale<=280)
  c.textAlign='left';text(length===1000?'1 km':length+' m',34,px-51)
  c.beginPath();c.moveTo(34,px-36);c.lineTo(34+length*unit*scale,px-36)
  c.strokeStyle='#132f3c';c.lineWidth=9;c.stroke()
  c.strokeStyle='#ffedc2';c.lineWidth=5;c.stroke()
}
export function pick(ctx,e){
  const [x,z]=screen(e.target,e)
  if(ctx.trailSheet)return findTrail(ctx,x,z)
  let d=Infinity,key
  const visible=localPoints(ctx)
  if(e.target.view.level>=6&&ctx.mapLayer!=='cave')visible.push(...ctx.publicHalls.values())
  for(const n of visible){
    if(!ctx.ink.known(n.id.slice(6))||!onSheet(ctx,n.id.slice(6)))continue
    const xyz=ctx.mapPoint(n.id.slice(6)),dist=Math.hypot(x-xyz[0],z-xyz[2])
    if(dist<d){key=n.id.slice(6);d=dist}
  }
  return key
}
