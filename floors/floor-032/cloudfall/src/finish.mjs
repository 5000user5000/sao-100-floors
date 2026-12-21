// AI 協助，原版已由層主審閱。勘查山脊的固定攀索。只允許從安全端點握索。
// 攀登途中沿實際弧長移動，角色、鏡頭、分區仍跟隨每一步。離索前保留原進入點存檔。
import network from '../design/ridges.json'
import {planRidges,shoulder} from './ridge-track.mjs'
const mix=(a,b,k)=>a+(b-a)*k
const clamp=(x,m,n)=>Math.max(m,Math.min(n,x))
export function install(ctx){
 const {player,features}=ctx,play=features.get('play'),ground=play.walkable
 const routes=network.routes,tracks=planRidges(ctx,routes)
 const paths=new Map(routes.map(r=>[r.id,r]))
 const hedge=new Map()
 for(const line of tracks){
   const [x,,z]=line.a,[a,,b]=line.b
   line.shoulder=shoulder(ctx.height,line)
   line.span=Math.hypot(x-a,z-b)
   for(let i=Math.floor((Math.min(x,a)-2.4)/16);i<=Math.floor((Math.max(x,a)+2.4)/16);i++)
   for(let j=Math.floor((Math.min(z,b)-2.4)/16);j<=Math.floor((Math.max(z,b)+2.4)/16);j++){
     const k=i+j*1024
     if(!hedge.has(k))hedge.set(k,[])
     hedge.get(k).push(line)
   }
 }
 function trim(i,j,points){
   const lines=hedge.get(i+1024*j)
   if(!lines)return points
   return points.filter(p=>!lines.some(({a:[x,,z],ux,uz,span})=>{
     const t=clamp((p.x-x)*ux+(p.z-z)*uz,0,span)
     const gap=p.type==='bush'?2.23:p.type==='fern'||p.h>.92?1.35:.71
     return (p.x-x-ux*t)**2+(p.z-z-uz*t)**2<gap*gap
   }))
 }
 const ends=tracks.flatMap(line=>[[line.a,1],[line.b,-1]].map(([p,sign])=>({p,line,sign})))
 const metrics={mounts:0,completed:0,returned:0,cancelled:0,travel:0}
 let active=null
 function near(){
   if(ctx.mode!=='walk'||ctx.layer!=='surface'||features.get('transit')?.riding||play.jumpHeight()>.005)return null
   const {x,y,z}=player
   let best=1.65,result=null
   for(const q of ends){
     const [a,b,c]=q.p
     if(Math.abs(a-x)>best||Math.abs(c-z)>best)continue
     const d=Math.hypot(a-x,c-z,b-y)
     if(d>=best)continue
     // 有效落腳點間仍可能隔著樹幹或斷崖，逐小步複查。
     const n=Math.max(1,Math.ceil(d/.065))
     let h=y,ok=true
     for(let j=1;j<=n;j++){
       const next=ground(mix(x,a,j/n),mix(z,c,j/n),h,'surface')
       if(next==null||Math.abs(h-next)>.26){ok=false;break}
       h=next
     }
     if(ok){result=q;best=d}
   }
   return result
 }
 function hint(){
   if(active){
     const {s,line,sign}=active
     const step=active.speed?Math.sign(active.speed):sign
     const remaining=step>0?line.length-s:s
     return '攀索　W 前進　S 折返　'+(step===sign?'至對端 ':'折返至起點 ')+Math.ceil(remaining)+' m'
   }
   const end=near()
   return end?'E　握索'+(end.sign>0?'上攀':'下行')+'　'+end.line.peaks.join(' / ')+'　'+Math.round(end.line.length)+' m':''
 }
 function interact(){
   if(active){ctx.notice('按住 W 走到另一端，或用 S 返回。');return true}
   const entry=near()
   if(!entry)return false
   const {line,sign,p}=entry
   play.save();play.reset()
   const s=sign>0?0:line.length
   const d=Math.hypot(player.x-p[0],player.y-p[1],player.z-p[2])
   active={line,sign,p,s,start:{...player},d,progress:0,speed:0,grip:0,angle:0}
   // 讓相機從坡外看向攀登面，下降時也能回頭看落腳處。
   ctx.cam.yaw=line.yaw+line.shoulder;ctx.cam.pitch=line.shoulder?.13:sign>0?-.08:.31
   ctx.force=true;metrics.mounts++
   return true
 }
 function cancel(){
   if(active)metrics.cancelled++
   active=null
 }
 function move(dt){
   const t=active
   if(!t)return
   const {line,sign,p,start}=t
   const held=play.keys.held
   const dir=held('forward')-held('backward')
   if(t.progress<t.d){
     t.progress=Math.min(t.d,t.progress+dt*1.55)
     const f=t.progress/t.d
     player.x=mix(start.x,p[0],f);player.z=mix(start.z,p[2],f)
     player.y=ctx.ground(player.x,player.z,player.y,'surface')
     return
   }
   const speed=held('sprint')?2.1:held('walk')?.54:1.07
   t.speed=dir*sign*speed
   const last=t.s
   t.s=clamp(last+t.speed*dt,0,line.length)
   metrics.travel+=Math.abs(t.s-last)
   const {s}=t
   const gain=clamp(Math.min(s,line.length-s)/.9,0,1),[x,y,z]=line.at(s)
   const grade=line.angle(s)
   const grip=gain*clamp((Math.abs(grade)-.24)/.69,0,1)
   t.grip=grip;t.angle=grade
   // 上身在岩面外側，兩腳上階。進出攀段的最後一公尺與地面步態平滑接合。
   const out=Math.sin(grade)*.225*gain
   player.x=x-line.ux*out;player.z=z-line.uz*out
   player.y=Math.max(ctx.height(player.x,player.z),mix(ctx.height(x,z),y,gain))
   if(t.speed>0&&s>=line.length||t.speed<0&&s<=0){
     const [u,v,w]=s===0?line.a:line.b
     const y=ground(u,w,v,'surface')
     if(y==null||Math.abs(y-v)>.12){ctx.notice('落腳處受阻，請沿索折返。');return}
     player.x=u;player.y=y;player.z=w
     if(t.speed*sign>0)metrics.completed++
     else metrics.returned++
     active=null;play.reset()
     ctx.force=true
     play.save()
     ctx.notice('已抵達落腳處')
   }
 }
 function stats(){
   return {...metrics,paths:routes.length,lines:tracks.length,current:active?.line.id??null,s:active?.s}
 }
 return {routes,tracks,paths,trim,near,interact,hint,cancel,move,stats,get active(){return active}}
}
