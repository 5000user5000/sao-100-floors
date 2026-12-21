// AI 協助，原版已由層主審閱。把每格攀索的不同截面、木料、綁帶合併為一件網格。
import * as T from 'three'
const shapes=new Map()
function profile(sides){
  if(!shapes.has(sides))shapes.set(sides,Array.from({length:sides+1},(_,i)=>{
    const a=i*2*Math.PI/sides
    return [Math.cos(a),Math.sin(a),i/sides]
  }))
  return shapes.get(sides)
}
export const vec=(x,y,z)=>new T.Vector3(x,y,z)
export const offset=(p,axis,d)=>p.clone().addScaledVector(axis,d)
export function lathe(){
  const position=[],normal=[],color=[],uv=[],index=[],rgb=new T.Color()
  // 截面基底 u × v 須指向下一圈。支援橢圓木條與彎曲的雙繩。
  function ring(p,u,v,a,b,sides,tex,tint,length,join){
    const shape=profile(sides),start=position.length/3
    rgb.setHex(tint)
    for(const [c,s,t] of shape){
      const x=c*a,y=s*b
      position.push(p.x+u.x*x+v.x*y,p.y+u.y*x+v.y*y,p.z+u.z*x+v.z*y)
      const n=1/Math.sqrt((c*b)**2+(s*a)**2),du=c*b*n,dv=s*a*n
      normal.push(u.x*du+v.x*dv,u.y*du+v.y*dv,u.z*du+v.z*dv)
      uv.push((tex+.013+.974*t)*.25,length)
      color.push(rgb.r,rgb.g,rgb.b)
    }
    if(join)for(let j=start;j<start+sides;j++){
      const k=j-shape.length
      index.push(k,k+1,j,j,k+1,j+1)
    }
    return start
  }
  function cap(start,sides,n,dir,tint,tex){
    const k=position.length/3
    rgb.setHex(tint)
    for(let i=0;i<sides;i++){
      const a=(start+i)*3
      position.push(position[a],position[a+1],position[a+2])
      normal.push(dir*n.x,dir*n.y,dir*n.z)
      color.push(rgb.r*.75,rgb.g*.75,rgb.b*.75)
      uv.push((tex+.5)*.25,.5)
    }
    for(let j=1;j<sides-1;j++){
      if(dir<0)index.push(k,k+j+1,k+j)
      else index.push(k,k+j,k+j+1)
    }
  }
  function bar(p,axis,u,v,start,end,a,b,sides,tex,tint,len=1,sealed=true,tip=1){
    const f=ring(offset(p,axis,start),u,v,a,b,sides,tex,tint,0,false)
    const l=ring(offset(p,axis,end),u,v,a*tip,b*tip,sides,tex,tint,len,true)
    if(sealed){
      cap(f,sides,axis,-1,tint,tex)
      cap(l,sides,axis,1,tint,tex)
    }
  }
  function finish(){
    const geometry=new T.BufferGeometry()
    for(const [key,values] of Object.entries({position,normal,color,uv}))
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:3))
    geometry.setIndex(index)
    geometry.computeBoundingSphere()
    return geometry
  }
  return {ring,bar,finish}
}
