// AI 協助，原版已由層主審閱。路肩使用渲染三角面。橋下以梁端截面和拱腹三角面建立凸柱。
// 查詢分格後先看三軸範圍，再檢查各柱面法向及投影到地面後的邊界法向。
const cell=v=>Math.floor(v/8)
const key=(x,z)=>cell(x)+cell(z)*1024
const empty=[]
function put(grid,points,pad,data){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [x,,z] of points){
    x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z)
  }
  Object.assign(data,{x0,z0,x1,z1})
  for(let i=cell(x0-pad);i<=cell(x1+pad);i++)for(let j=cell(z0-pad);j<=cell(z1+pad);j++){
    const k=i+j*1024
    if(!grid.has(k))grid.set(k,[])
    grid.get(k).push(data)
  }
}
export function profile(ctx,counts){
  const banks=new Map(),supports=new Map()
  counts.shoulders=counts.members=0
  function shoulder(a,b,c){
    const u=b[0]-a[0],v=b[2]-a[2],s=c[0]-a[0],t=c[2]-a[2]
    const det=u*t-s*v
    if(Math.abs(det)<1e-7)return
    put(banks,[a,b,c],0,{x:a[0],y:a[1],z:a[2],u:u/det,v:v/det,s:s/det,t:t/det,dy:b[1]-a[1],dz:c[1]-a[1]})
    counts.shoulders++
  }
  function floor(x,z,lastY,best){
    for(const p of banks.get(key(x,z))??empty){
      if(x<p.x0||x>p.x1||z<p.z0||z>p.z1)continue
      const X=x-p.x,Z=z-p.z,i=p.t*X-p.s*Z,j=p.u*Z-p.v*X
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      const h=p.y+i*p.dy+j*p.dz
      // 外側埋入地表的部分保持地形／水岸原有高度與坡限。
      if(best!==null&&best>=h)continue
      const ground=ctx.height(x,z)
      if(h<=ground||h>lastY+.34&&h>ground+.28)continue
      const bank=ctx.features?.get('water')?.floor?.(x,z,lastY,'surface')
      if(bank!=null&&h<=bank)continue
      best=h
    }
    return best
  }
  function support(a,b){
    const points=[...a,...b],axes=[]
    const lo=Math.min(...points.map(p=>p[1])),hi=Math.max(...points.map(p=>p[1]))
    function axis(x,y,z){
      const len=Math.hypot(x,y,z)
      if(len<1e-9)return
      x/=len;y/=len;z/=len
      for(let k=0;k<axes.length;k+=6)
        if(Math.abs(x*axes[k]+y*axes[k+1]+z*axes[k+2])>1-1e-10)return
      let min=Infinity,max=-Infinity
      for(const p of points){
        const d=x*p[0]+y*p[1]+z*p[2]
        min=Math.min(min,d);max=Math.max(max,d)
      }
      axes.push(x,y,z,min,max,Math.hypot(x,z))
    }
    function face(p,q,r){
      const u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2]
      const i=r[0]-p[0],j=r[1]-p[1],k=r[2]-p[2]
      axis(v*k-w*j,w*i-u*k,u*j-v*i)
    }
    face(a[0],a[1],a[2]);face(b[0],b[1],b[2])
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face(a[i],a[j],b[i])
      axis(a[j][2]-a[i][2],0,a[i][0]-a[j][0])
      axis(b[i][2]-a[i][2],0,a[i][0]-b[i][0])
    }
    put(supports,points,1,{lo,hi,axes})
    counts.members++
  }
  function blocked(x,z,r,bottom,top){
    check:for(const p of supports.get(key(x,z))??empty){
      if(p.hi<bottom||p.lo>top||x+r<p.x0||x-r>p.x1||z+r<p.z0||z-r>p.z1)continue
      const v=p.axes
      for(let i=0;i<v.length;i+=6){
        const d=x*v[i]+z*v[i+2],a=d+bottom*v[i+1],b=d+top*v[i+1],extra=r*v[i+5]
        if(Math.min(a,b)-extra>v[i+4]||Math.max(a,b)+extra<v[i+3])continue check
      }
      return true
    }
    return false
  }
  return {support,shoulder,floor,blocked}
}
