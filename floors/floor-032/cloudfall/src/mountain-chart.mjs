// AI 協作。山徑疊在同一份量測地形。實測接近點、山頂和攀登段各自有不同圖例。
const px=1240,unit=px/7370
const clip=(val,lo,hi)=>Math.max(lo,Math.min(hi,val))
export function routeBox(r){
 let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
 for(const [x,y,z] of r.points){a=Math.min(x,a);c=Math.max(x,c);b=Math.min(z,b);d=Math.max(z,d)}
 const level=clip(7370/(Math.max(c-a,d-b)*1.48+90),1,32),l=3685*(1-1/level)
 return {level,x:clip((a+c)/2,-l,l),z:clip((b+d)/2,-l,l)}
}
export function trailChart(ctx,c,pt,scale,chosen){
 const f=ctx.features.get('finish'),k=ctx.ink,selected=f.paths.get(chosen)
 const copper='#ffd39a',jade='#82ffde',red='#ff9468',night='#132d32'
 c.save()
 const label=(s,x,y,col)=>{
   c.textAlign='center';c.font='600 31px "PingFang TC", sans-serif'
   c.lineWidth=7;c.strokeStyle=night;c.strokeText(s,x,y)
   c.fillStyle=col;c.fillText(s,x,y)
 }
 const stroke=(pts,width,col,dash=[])=>{
   c.setLineDash(dash);c.beginPath()
   for(const [x,,z] of pts)c.lineTo(...pt(x,z))
   c.lineJoin=c.lineCap='round';c.lineWidth=width;c.strokeStyle=col;c.stroke();c.setLineDash([])
 }
 const road=(r,focus)=>{
   const w=focus?9:3
   stroke(r.points,w+5,night)
   stroke(r.points,w,focus?jade:copper,focus?[]:[10,8])
   for(const t of r.climbs){
     const seg=r.points.slice(t.from,t.to+1)
     stroke(seg,w+6,night)
     stroke(seg,w+2,red)
   }
 }
 const head=(r,focus)=>{
   const [x,,z]=r.points.at(-1),[u,v]=pt(x,z)
   if(u<-50||u>1290||v<-50||v>1290)return
   const w=focus?24:13,color=focus?jade:k.bagged(r.id)?'#fff5cc':copper
   c.beginPath();c.moveTo(u,v-w);c.lineTo(u+w,v+w*.72);c.lineTo(u-w,v+w*.72);c.closePath()
   c.strokeStyle=night;c.lineWidth=6;c.stroke();c.fillStyle=color;c.fill()
   if(focus||scale>5.8)label(r.id,u,v-w-10,color)
   if(focus){
     const [a,,b]=r.points[0],[l,m]=pt(a,b)
     c.beginPath();c.arc(l,m,16,0,2*Math.PI)
     c.strokeStyle=night;c.lineWidth=7;c.stroke();c.fillStyle=jade;c.fill()
     if(Math.hypot(l-u,m-v)>95)label('登山口',l,m+55,jade)
   }
 }
 const visible=f.routes.filter(r=>k.known(r.id))
 c.globalAlpha=.8
 for(const r of visible)if(r!==selected)road(r,false)
 c.globalAlpha=1
 for(const r of visible)if(r!==selected)head(r,false)
 if(selected&&k.known(chosen)){road(selected,true);head(selected,true)}
 if(ctx.layer==='surface'){
   const {x,z,yaw}=ctx.player
   c.save();c.translate(...pt(x,z));c.rotate(yaw)
   c.beginPath();c.moveTo(0,-24);c.lineTo(-15,14);c.lineTo(0,8);c.lineTo(15,14);c.closePath()
   c.lineWidth=5;c.strokeStyle=night;c.stroke();c.fillStyle='#f9fcff';c.fill();c.restore()
 }
 const len=[1000,500,200,100,50,25].find(n=>n*unit*scale<270)
 label(len===1000?'1 km':len+' m',91,px-51,copper)
 c.beginPath();c.moveTo(34,px-35);c.lineTo(34+len*unit*scale,px-35)
 c.lineWidth=10;c.strokeStyle=night;c.stroke();c.lineWidth=5;c.strokeStyle=copper;c.stroke()
 c.restore()
}
export function findTrail(ctx,x,z){
 let key,d=Infinity
 for(const r of ctx.features.get('finish').routes){
   if(!ctx.ink.known(r.id))continue
   const [u,,v]=r.points.at(-1),diff=Math.hypot(x-u,z-v)
   if(diff<d){key=r.id;d=diff}
 }
 return key
}
// 標記由登山口沿曲線前進。越過陡段依靠攀索，不在岔路顯示直穿山壁的方向。
export function followTrail(ctx,id){
 const r=ctx.features.get('finish')?.paths.get(id)
 if(!r||ctx.mode!=='walk'||ctx.layer!=='surface')return null
 const p=ctx.player,last=r.points.at(-1)
 const dist=([x,y,z])=>Math.hypot(x-p.x,y-p.y,z-p.z)
 const active=ctx.features.get('finish').active
 // 曲線的實際里程與兩端的水平距離不同。攀行中只看握住的這一段，落地後才可算到達。
 if(active?.line.peaks.includes(id)){
   const {s,line,sign}=active,step=active.speed?Math.sign(active.speed):sign
   return {origin:line.at(s),point:line.at(clip(s+3*step,0,line.length)),caption:'攀索',back:step!==sign,ropeEnd:Math.ceil(step>0?line.length-s:s)}
 }
 if(!active&&dist(last)<5)return {point:last,caption:'已抵達'}
 let goal=r.points[0],best=23,caption='登山口'
 for(let i=1;i<r.points.length;i++){
   const [a,h,b]=r.points[i-1],[x,y,z]=r.points[i],u=x-a,v=z-b
   const t=clip(((p.x-a)*u+(p.z-b)*v)/(u*u+v*v||1),0,1)
   const d=Math.hypot(p.x-a-u*t,p.z-b-v*t,(p.y-h-(y-h)*t)*.34)
   if(d>best+.01)continue
   best=d
   const onRope=r.climbs.some(o=>o.from===i-1)
   const s=Math.min(1,t+9/Math.max(1,Math.hypot(u,v)))
   goal=onRope&&!ctx.features.get('finish').active&&dist(r.points[i-1])<2.5?r.points[i-1]:[a+u*s,h+(y-h)*s,b+v*s]
   caption=onRope?'攀索':'循徑'
 }
 return {point:goal,caption}
}
