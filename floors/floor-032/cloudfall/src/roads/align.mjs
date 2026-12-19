// AI 協作，原版已由層主審閱。平面距離為里程，用同一組斷面建模與查詢。
export const lerp=(a,b,t)=>a+(b-a)*t
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2])
const clips={L001:29.3,L007:10,L017:22,L029:26.6,L033:25.6}
export function align(ctx){
  const ways=ctx.roads.filter(r=>r.mode!=='tunnel')
  const get=id=>ways.find(r=>r.id===id)
  // 舊晨市切口有自己的鋪面和碰撞。東出口沿拱廊中心走完，再轉向環廊。
  const east=get('L001')
  east.points=[...east.points.slice(0,4),[29.97,0,955.32],east.points.at(-1)]
  // 瀑口兩條路原先相距 0–6 m，改為共用末 68 m 的觀瀑棧道。
  const head=get('L050'),lip=get('L051')
  // 從高處向兩側傳遞最大坡度，保留既有路權。瀑口分岔兩臂保持平坡。
  function approach(points,x0){
    for(let i=0;i<points.length;i++){
      const p=points[i]
      if(p[0]>x0)p[1]=Math.max(p[1],Math.min(114.65,112.5+.135*(2174.55-p[0])))
      if(i)p[1]=Math.max(p[1],points[i-1][1]-.255*dist(p,points[i-1]))
    }
  }
  approach([...head.points].reverse(),2108)
  const fork=head.points.findIndex(p=>p[0]>2123)
  const branch=lip.points.filter(p=>p[0]<2118)
  approach(branch,2100)
  lip.points=[...head.points.slice(fork).reverse().map(p=>p.slice()),...branch]
  for(const p of get('L048').points)p[1]=Math.max(p[1],-118.8)
  const result=[]
  for(const road of ways){
    const {id,width,points}=road,w=width/2
    let D=0
    const km=points.map((p,i)=>i?D+=dist(points[i-1],p):0)
    const start=id==='L051'?km[points.length-branch.length-1]:clips[id]??0
    const end=id==='L035'?D-35.7:D
    const inherited=id==='L006'||id==='L032'
    const sections=[]
    function add(i,d){
      const a=points[i],b=points[i+1],t=(d-km[i])/(km[i+1]-km[i])
      const x=lerp(a[0],b[0],t),z=lerp(a[2],b[2],t),y=lerp(a[1],b[1],t)+.034+Number(id.slice(1))*.00039
      if(sections.length&&d-sections.at(-1).d<.00001)return
      sections.push({x,y,z,d})
    }
    for(let i=0;i<km.length-1;i++){
      const a=Math.max(start,km[i]),b=Math.min(end,km[i+1])
      if(b<=a)continue
      const n=Math.ceil((b-a)/3.1)
      for(let j=0;j<=n;j++)add(i,lerp(a,b,j/n))
    }
    if(id==='L048'||id==='L050'){
      const p=sections.at(-1),a=sections.at(-2),scale=2.3/(p.d-a.d)
      sections.push({x:p.x+(p.x-a.x)*scale,z:p.z+(p.z-a.z)*scale,y:p.y,d:p.d+2.3})
    }
    const line={road,id,w,D,sections,inherited}
    result.push(line)
    for(let i=0;i<sections.length;i++){
      const p=sections[i],a=sections[i-1]??p,b=sections[i+1]??p
      const s=Math.hypot(b.x-a.x,b.z-a.z)
      p.nx=(a.z-b.z)/s;p.nz=(b.x-a.x)/s
      const e=w*Math.min(1,id in clips?.48+(p.d-start)*.048:1,id==='L035'?.42+(end-p.d)*.05:1)
      p.w=e
      const depth=id==='L035'?end-p.d:id in clips?p.d-start:100
      if(depth<4&&id!=='L007'){
        const maxH=Math.max(ctx.height(p.x,p.z),ctx.height(p.x-e*p.nx,p.z-e*p.nz),ctx.height(p.x+e*p.nx,p.z+e*p.nz))
        p.y=lerp(maxH+.021,p.y,depth/4)
      }

      p.left=p.y-ctx.height(p.x-e*p.nx,p.z-e*p.nz)
      p.right=p.y-ctx.height(p.x+e*p.nx,p.z+e*p.nz)
      p.drop=Math.max(p.left,p.right,p.y-ctx.height(p.x,p.z))
      p.viaduct=road.mode==='bridge'&&p.d>39&&D-p.d>40||p.drop>1.65
    }
    // 以相鄰斷面收束橋頭，避免針對單一凸岩反覆切換鋪面。
    sections.forEach((p,i)=>p.bridge=sections.slice(Math.max(0,i-2),i+3).some(q=>q.viaduct))
  }
  return result
}
export const at=(p,u=0,h=0,along=0)=>[p.x+p.nx*u+p.nz*along,p.y+h,p.z+p.nz*u-p.nx*along]
export function blend(a,b,t){
  const p={}
  for(const k of ['x','y','z','nx','nz','d','w','drop'])p[k]=lerp(a[k],b[k],t)
  return p
}
