// AI 協作，原版已由層主審閱。水位、碰撞與渲染一律取自原始 4 m 地形的同一條對角線。
import {step as s,size as n,extent as e} from '../../terrain/height.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
const key=(x,z)=>(x+e)/s+(z+e)/s*n
const adj=[-1,1,-n,n,1-n,n-1]

export function basin({water,height}){
  const field=new Map(),[X,top,Z]=water.falls[0].points[0]
  const lipZ=Math.round(Z/s)*s
  function mark(x,z,d,y,id,u=0,v=0){
    const k=key(x,z),old=field.get(k)
    if(old&&old.d<=d)return
    field.set(k,{x,z,d,y,id,u,v,bed:old?.bed??height(x,z)})
  }
  function range(x0,z0,x1,z1,f){
    for(let z=s*Math.floor(z0/s);z<=z1;z+=s)
      for(let x=s*Math.floor(x0/s);x<=x1;x+=s)f(x,z)
  }
  for(const {id,outline,x:X,y,z:Z,rx,rz} of water.lakes){
    const margin=1.45
    range(X-rx*margin-22,Z-rz*margin-22,X+rx*margin+22,Z+rz*margin+22,(x,z)=>{
      const dx=(x-X)/rx,dz=(z-Z)/rz,a=(Math.atan2(dz,dx)/(2*Math.PI)+1)*outline.length
      const i=Math.floor(a)%outline.length,t=a-Math.floor(a),p=outline[i],q=outline[(i+1)%outline.length]
      const r=Math.hypot((p[0]+(q[0]-p[0])*t-X)/rx,(p[2]+(q[2]-p[2])*t-Z)/rz)
      const d=(Math.hypot(dx,dz)-r)*Math.min(rx,rz)
      if(d<=50)mark(x,z,d,y,id)
    })
  }
  for(const {id,points} of water.channels){
    for(let i=1;i<points.length;i++){
      const [a,b,c,w]=points[i-1],[h,j,k,W]=points[i]
      const u=h-a,v=k-c,L=Math.hypot(u,v),r=Math.max(w,W)/2+45
      range(Math.min(a,h)-r,Math.min(c,k)-r,Math.max(a,h)+r,Math.max(c,k)+r,(x,z)=>{
        if(id==='head-lip'&&z>lipZ)return
        const t=clamp(((x-a)*u+(z-c)*v)/(L*L))
        const d=Math.hypot(x-a-u*t,z-c-v*t)-.5*(w+(W-w)*t)
        if(d<=42)mark(x,z,d,b+t*(j-b),id,u/L,v/L)
      })
    }
  }
  // 高原湖與溢流道相疊處水位銜接，消除跨單一格的高差。
  const source=Array.from(field).filter(([k,p])=>p.x>1460&&p.x<1670&&p.z> -2270&&p.z< -2060)
  for(let i=0;i<12;i++){
    for(const [k,p] of source)p.next=(2*p.y+adj.reduce((a,d)=>a+(field.get(k+d)?.y??p.y),0))/8
    for(const [,p] of source)p.y=p.next
  }
  for(const p of field.values())if(p.z===lipZ&&p.id==='head-lip')p.y=top
  // 補合被 L050/051 的臨時路基切開的西岸。保持原河床及晨市不動。
  const ridge=new Set()
  for(const [k,p] of field){
    const {x,z}=p
    if(z< -992||z>lipZ||p.id!=='head-lip')continue
    const d=Math.abs(x-(X-34-(z-lipZ)*.08+1.3*Math.sin(z*.16)))
    const width=10+1.5*Math.cos(z*.13)
    const crest=top+1.3+.018*(lipZ-z)+1.15*Math.sin(.088*z)**4
    const cut=crest-p.bed
    if(d>=width||cut<=0)continue
    const t=clamp((width-d)/(width-3))*clamp((z+992)/20)
    p.lift=cut*t
    p.bed+=p.lift
    ridge.add(k)
  }
  const queue=[]
  function include(k,p){
    if(p&&!p.wet&&p.y>p.bed){
      p.wet=true
      queue.push(k)
    }
  }
  for(const [k,p] of field)if(p.d<=0)include(k,p)
  for(let i=0;i<queue.length;i++){
    const k=queue[i],p=field.get(k)
    for(const off of adj){
      let q=field.get(k+off)
      if(!q&&p.y<0){
        const x=((k+off)%n)*s-e,z=Math.floor((k+off)/n)*s-e
        q={x,z,y:p.y,id:p.id,bed:height(x,z),u:0,v:0,d:p.d+s}
        field.set(k+off,q)
      }
      include(k+off,q)
    }
  }
  const cells=new Set()
  function cell(k){cells.add(k);cells.add(k-1);cells.add(k-n);cells.add(k-n-1)}
  queue.forEach(cell)
  ridge.forEach(cell)
  // 水道終點的遮罩不是岩脊邊界。補齊每個抬升點周圍六個共邊點，
  // 向南側接回未抬升的地形。新點只參與封邊及碰撞，不延長水面。
  for(const k of ridge)for(const off of adj){
    const j=k+off
    if(field.has(j))continue
    const x=j%n*s-e,z=Math.floor(j/n)*s-e
    field.set(j,{x,z,bed:height(x,z),id:'rim',y:top,rim:true})
  }
  const faces=[],wall=[]
  const singleLevel=(a,b,c)=>!a.rim&&!b.rim&&!c.rim&&Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)<2
  function face(a,b,c){
    if(!a||!b||!c)return
    if((a.wet||b.wet||c.wet)&&singleLevel(a,b,c))faces.push(a,b,c)
    if(a.lift||b.lift||c.lift)wall.push(a,b,c)
  }
  for(const k of cells){
    const a=field.get(k),b=field.get(k+1),c=field.get(k+n),d=field.get(k+n+1)
    face(a,c,b)
    face(b,c,d)
  }
  const plunge=water.falls[0].points
  function at(x,z){
    // 4 m 水網以整格結束，接續的瀑面以實際瀑口控制點插值。
    if(z>=lipZ&&z<plunge.at(-1)[2]&&Math.abs(x-plunge[0][0])<36){
      let i=1
      while(z>plunge[i][2])i++
      const [ax,ay,az,aw]=plunge[i-1],[bx,by,bz,bw]=plunge[i]
      const t=clamp((z-az)/(bz-az))
      if(Math.abs(x-ax-(bx-ax)*t)<=(aw+(bw-aw)*t)*.5+.00001){
        const rim=gridAt(x,z)
        const level=ay+(by-ay)*t,bed=rim?.bed??height(x,z)
        if(level>bed)return {id:'lip-pool',level,depth:level-bed,kind:'falls',bank:!!rim?.bank,steep:true,bed}
      }
    }
    return gridAt(x,z)
  }
  function gridAt(x,z){
    const X=(x+e)/s,Z=(z+e)/s,i=Math.floor(X),j=Math.floor(Z)
    let k=i+j*n,u=X-i,v=Z-j
    if(!cells.has(k)){
      if(v!==0||!cells.has(k-n))return null
      k-=n;v=1
    }
    const flip=u+v>1
    const a=field.get(flip?k+n+1:k),b=field.get(k+1),c=field.get(k+n)
    if(!a||!b||!c)return null
    let w=1-u-v
    if(flip){w=-w;const tmp=u;u=1-v;v=1-tmp}
    const level=w*a.y+u*b.y+v*c.y
    const bed=w*a.bed+u*b.bed+v*c.bed
    const wet=(a.wet||b.wet||c.wet)&&level>bed&&singleLevel(a,b,c)
    const bank=!!(a.lift||b.lift||c.lift)
    if(!wet&&!bank)return null
    const steep=bank&&((a.bed-b.bed)**2+(a.bed-c.bed)**2>11.26)
    const depth=wet?level-bed:0
    return {id:wet?(w>=u&&w>=v?a:u>v?b:c).id:'rim',level:wet?level:bed,depth,bed,bank,steep,
      kind:!wet?'bank':depth>.45?'deep':'shallow'}
  }
  return {queue,field,lipZ,faces,wall,at}
}
