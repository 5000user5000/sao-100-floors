// AI 協作，原版已由層主審閱。地底根系與人文地景。靜態足跡支援遠端查詢，幾何分區建立及釋放。
import * as T from 'three'
import seeds from '../../plans/cavern.json' with {type:'json'}
import groves from '../../plans/groves.json' with {type:'json'}
import {finish,workshop,tau} from './workshop.mjs'
import {root,trunk,colony,canopy} from './roots.mjs'
import {labMarkers} from './lab.mjs'
import {roadsides} from './roadsides.mjs'
import {entrances} from './mouths.mjs'
import {relics} from './relics.mjs'
const {floor:cell,cos,sin,hypot,abs}=Math
const key=(x,z)=>cell(x/16)+cell(z/16)*1024
export function install(ctx){
 const caves=ctx.features.get('caves')
 const {sample}=caves
 const materials=finish(ctx.rng),rng=ctx.rng(324984)
 const layers=new Map(),live=new Map(),solids=new Map(),beds=new Map(),steps=[],sites=[],trunks=[],grove=[]
 const census={structures:0,colony:0,roots:0,seeded:0}
 const scene=new T.Group()
 scene.name='根鬚、蕈光與遷徙舊跡'
 ctx.scene.add(scene)
 const mouths=entrances(ctx,scene,materials)
 function draw(id,x,z,build){
   const u=cell(x/96),v=cell(z/96),k=u+1024*v
   if(!layers.has(k))layers.set(k,{x:u*96+48,z:v*96+48,queue:[]})
   layers.get(k).queue.push(build)
 }
 function record(p,r){
   for(let i=cell((p.x-r-1)/16);i<=cell((p.x+r+1)/16);i++)
   for(let j=cell((p.z-r-1)/16);j<=cell((p.z+r+1)/16);j++){
     const k=i+1024*j
     if(!solids.has(k))solids.set(k,[])
     solids.get(k).push(p)
   }
 }
 function space(p,w,d,h,a=0,offset=0,roadside=false){
   const data={roadside,x:p.x,z:p.z,y:p.y+offset,top:p.y+offset+h,w:w/2,d:d/2,u:cos(a),v:sin(a)}
   sites.push(data)
   record(data,hypot(w,d)*.5)
   census.structures++
 }
 function box(id,p,w,d,h,c,a=0){
   draw(id,p.x,p.z,m=>m.block(p,w,d,h,c,a,.12))
   space(p,w,d,h,a)
 }
 function stair(x,z,w,d,y){steps.push({x,z,w,d,y})}
 relics({sample,space,box,draw,stair})
 const lab=labMarkers(ctx,scene,(p,w,d,h,a)=>space(p,w,d,h,a,0,true))
 function floor(x,z,y,layer){
   if(layer!=='cave'||abs(z+504)>1||abs(x+632)>3.5)return null
   for(let i of steps)if(abs(x-i.x)<=i.w/2+1e-7&&abs(z-i.z)<=i.d/2)return i.y
   return null
 }
 function intersects(b,x,z,r){
   const dx=x-b.x,dz=z-b.z
   const u=Math.max(0,abs(dx*b.u+dz*b.v)-b.w),v=Math.max(0,abs(dz*b.u-dx*b.v)-b.d)
   return u*u+v*v<=r*r
 }
 function blocked(x,y,z,r,layer,kind){
   if(layer!=='cave')return false
   const nearby=solids.get(key(x,z))
   if(!nearby)return false
   const hi=y+(kind==='camera'?r:1.78),lo=y-r
   for(let b of nearby){
     if(b.y>hi||b.top<lo)continue
     if(b.radius){
       if((x-b.x)**2+(z-b.z)**2<(b.radius+r)**2)return true
     }else if(intersects(b,x,z,r))return true
   }
   return false
 }
 const [lx,,lz]=ctx.nodes.get('lab')
 const hubs=['hall','dock','bed','ledge','slope','lake'].map(id=>caves.arrival(id))
 function clear(x,z,r){
   if((x-lx)**2+(z-lz)**2<(31+r)**2||caves.occupied(x,z,r))return
   const m=sample(x,z)
   if(!m||!Number.isFinite(m.ceiling)||m.water!=null||m.clearance<=r||m.grade>.5||m.ceiling-m.y<5.5)return
   if(hubs.some(([a,,b])=>(a-x)**2+(b-z)**2<(9+r)**2))return
   if(sites.some(b=>intersects(b,x,z,r+.3)))return
   if(abs(x+632)<r+3.4&&abs(z+504)<r+1.3)return
   return m
 }
 const canopyRoots=[],plantings=[]
 function tree(x,z,r,hero=false){
   const m=clear(x,z,r*1.42)
   if(!m||m.ceiling-m.y<9+r*3||m.grade>.42)return
   if(trunks.some(t=>(x-t.x)**2+(z-t.z)**2<(1.5*(t.r+r))**2))return
   const seed=rng()*1e8,turn=rng(),chain=trunk(x,m.y,z,m.ceiling-m.y,r,hero&&x===-1071?.12:turn)
   for(const [p,d] of chain){
     const t=sample(p.x,p.z)
     if(!t||t.clearance<d*1.37||t.ceiling< p.y-.37||caves.occupied(p.x,p.z,d*1.29))return
   }
   // 上部沿交織主根逐段碰撞，細鬚在行人與肩鏡高度以上。
   for(let i=1;i<chain.length;i++){
     const [a,ra]=chain[i-1],[b,rb]=chain[i]
     record({x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,y:a.y,top:b.y,
        radius:1.21*Math.max(ra,rb)+.5*hypot(a.x-b.x,a.z-b.z)},3*r)
   }
   draw('root',x,z,w=>root(w,ctx.rng(seed),chain,r,hero))
   trunks.push({x,z,r});census.roots++
   if(hero&&(x===-1057||x===-1071))canopyRoots.push(chain)
 }
 function bed(x,z,r,rich=false,tint=0){
   const m=clear(x,z,r)
   if(!m||solids.get(key(x,z))?.some(b=>b.radius&&b.y<=m.y+.6&&(x-b.x)**2+(z-b.z)**2<(b.radius+r*.65)**2))return false
   const k=key(x,z)
   if(beds.get(k)?.some(b=>(x-b.x)**2+(z-b.z)**2<((r+b.r)*.76)**2))return false
   const spot={x,z,r}
   for(let i=cell((x-4)/16);i<=cell((x+4)/16);i++)for(let j=cell((z-4)/16);j<=cell((z+4)/16);j++){
     const tile=i+j*1024
     if(!beds.has(tile))beds.set(tile,[])
     beds.get(tile).push(spot)
   }
   const seed=rng()*1e8
   if(hypot(x+1699.55,z-303.08)<3.6+r*1.86)return false
   plantings.push({spot,seed,rich,tint})
   return true
 }
 for(const [x,z,r] of [[-1057,-63,3.02],[-1044,-69,1.99],[-1043,-26,2.32],[-1030,-45,1.84],[-1071,-61,2.19],
    [-1281,-512,1.65],[-1295,-515,2.06],[-1707,293,1.78],[-1375,83,2.35],[-666,-464,1.52],[-550,23,1.94]])tree(x,z,r,true)
 if(canopyRoots.length===2)draw('hall',-1064,-62,w=>canopy(w,ctx.rng(353),...canopyRoots))
 // 沿地底實際線位分群，避讓路權和跨層洞口，次級廳室減少散點。
 const ids=['L015','L020','L021','L022','L023','L024','L026','L027','L028','L042','L043',...caves.chart().lines.filter(l=>l.kind!=='stream').map(l=>l.id)]
 const verge=[]
 for(const id of ids){
   const pts=caves.waypoints(id)
   let f=8+rng()*23
   for(let i=1;i<pts.length;i++){
     const [x,,z]=pts[i-1],[a,,b]=pts[i],d=hypot(a-x,b-z)
     if(!d)continue
     const u=(a-x)/d,v=(b-z)/d
     while(f<=d){
       const off=(rng()<.5?1:-1)*(8.5+rng()**2*10)
       const px=x+f*u-off*v,pz=z+f*v+off*u
       if(rng()<.06)tree(px-v*off,pz+u*off,1+rng()*1.62)
       verge.push([px,pz])
       f+=12+rng()*24
     }
     f-=d
   }
 }
 for(let i=0;i<207;i++)tree(-1052+(rng()-.5)*540,-49+(rng()-.5)*594,.86+rng()*2.24)
 for(let i=0;i<1080;i++)tree(-2730+rng()*3180,-1700+rng()*2910,.7+rng()*1.88)
 const patches=[...seeds,...groves.filter(g=>g.key==='hollow')]
 for(const [x,z,h] of patches.flatMap(g=>g.trees)){
   const a=rng()*tau,d=h*.71
   if(bed(x+sin(a)*d,z+cos(a)*d,.57+rng()*.72))plantings.at(-1).planted=true
 }
 for(const [x,z] of [...hubs.map(([x,,z])=>[x,z]),[-632,-505]]){
   for(let j=0;j<98;j++){
     const a=rng()*tau,d=10+21*rng()
     bed(x+sin(a)*d,z+cos(a)*d,.78+rng()*1.21,j%3===0)
   }
 }
 for(let t of trunks)if(t.r>1.55){
    let n=t.r>2.25?5:1
    for(let i=0;i<n;i++){
       const a=rng()*tau,d=t.r*1.22+1.34
       bed(t.x+sin(a)*d,t.z+cos(a)*d,.68+rng()*.91,i===3)
    }
 }
 for(const [x,z] of verge){
   const c=rng()<.22?0xffc474:0x9eecdc
   for(let j=0;j<4;j++)bed(x+6*(rng()-.5),z+6*(rng()-.5),.69+rng()*1.14,j===0,c)
 }
 for(let i=0;i<5100;i++)bed(-2780+rng()*3360,-1750+rng()*3070,.57+rng()*1.07)
 const trails=roadsides(ctx,ids,{draw,sites,trunks,space:(p,w,d,h,a)=>space(p,w,d,h,a,0,true)})
 for(const {spot,seed,rich,tint,planted} of plantings){
   const {x,z,r}=spot
   if(trails.posts.some(p=>(x-p.x)**2+(z-p.z)**2<(p.r+r*1.13)**2))continue
   draw('bed',x,z,w=>colony(w,ctx.rng(seed),x,z,r,rich,tint))
   grove.push(spot);census.colony++
   if(planted)census.seeded++
 }
 let created=0,disposed=0,lastX=1e8,lastZ=1e8
 function release(k,group){
   group.removeFromParent()
   for(const mesh of group.children)mesh.geometry.dispose()
   live.delete(k);disposed++
 }
 function update(frame){
   const {focus,mode,layer,force}=frame
   const cave=(mode==='walk'?layer:ctx.viewLayer)==='cave'
   lab.update(frame,cave)
   mouths.update(frame)
   if(!cave){
     if(live.size)for(let [k,g] of live)release(k,g)
     lastX=1e8;return
   }
   const {x,z}=focus
   if(!force&&(lastX-x)**2+(lastZ-z)**2<36)return
   lastX=x;lastZ=z
   for(let [k,g] of live){
     const d=layers.get(k)
     if((x-d.x)**2+(z-d.z)**2>190**2)release(k,g)
   }
   for(let [k,d] of layers){
     if(live.has(k)||(x-d.x)**2+(z-d.z)**2>168**2)continue
     const w=workshop(materials,sample)
     for(let build of d.queue)build(w)
     const group=w.assemble()
     live.set(k,group);scene.add(group);created++
   }
 }
 function stats(){return {...census,waymarks:trails.posts.length,created,disposed,tiles:live.size}}
 function dispose(){
   for(let [k,g] of live)release(k,g)
   mouths.dispose();lab.dispose();scene.removeFromParent();materials.dispose()
 }
 return {stats,update,dispose,floor,blocked,borders:lab.borders,guides:lab.guides,bypass:lab.bypass,inspect:ctx.test?()=>({sites,trunks,steps,grove,trails,entrances:mouths.records}):undefined}
}
