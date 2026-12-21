// AI 協作，原版已由層主審閱。只檢查鏡眼與鏡臂，不參與角色通行。
// 塔和外殼使用世界座標的靜態網格。依 4 m 三維小格索引三角形，沿用 GPU 網格的索引與頂點。
// 將三角形外框先擴至鏡眼取樣半徑，常態每次只查一格。
import * as T from 'three'

const cell=n=>Math.floor(n*.25)
const key=(i,j,k)=>i+128*(k+128*j)
const pad=.32
export function cameraIndex(...roots){
  const bins=new Map(),meshes=[]
  const point=new T.Vector3(),hit=new T.Vector3(),tri=new T.Triangle()
  const {a,b,c}=tri
  let count=0
  for(const root of roots)root?.traverse(m=>{
    if(!m.isMesh||m.name.endsWith('/film'))return
    const g=m.geometry,p=g.attributes.position.array,index=g.index.array
    const meshId=meshes.length
    if(meshId>=4096||index.length>0x100000)throw Error('塔區鏡頭索引超出容量')
    meshes.push({p,index})
    for(let f=0;f<index.length;f+=3){
      a.fromArray(p,3*index[f]);b.fromArray(p,3*index[f+1]);c.fromArray(p,3*index[f+2])
      const i0=cell(Math.min(a.x,b.x,c.x)-pad),i1=cell(Math.max(a.x,b.x,c.x)+pad)
      const j0=cell(Math.min(a.y,b.y,c.y)-pad),j1=cell(Math.max(a.y,b.y,c.y)+pad)
      const k0=cell(Math.min(a.z,b.z,c.z)-pad),k1=cell(Math.max(a.z,b.z,c.z)+pad)
      const id=meshId*0x100000+f
      for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){
        const hash=key(i,j,k)
        let entries=bins.get(hash)
        if(!entries)bins.set(hash,entries=[])
        entries.push(id)
      }
      count++
    }
  })
  function intersects(list,low,high,r2){
    if(!list)return false
    for(let i=0;i<list.length;i++){
      const id=list[i],f=id&0xfffff,{p,index}=meshes[id>>>20]
      const u=3*index[f],v=3*index[f+1],w=3*index[f+2]
      if((p[u+1]>high.y&&p[v+1]>high.y&&p[w+1]>high.y)||(p[u+1]<low.y&&p[v+1]<low.y&&p[w+1]<low.y))continue
      if((p[u]>high.x&&p[v]>high.x&&p[w]>high.x)||(p[u]<low.x&&p[v]<low.x&&p[w]<low.x))continue
      if((p[u+2]>high.z&&p[v+2]>high.z&&p[w+2]>high.z)||(p[u+2]<low.z&&p[v+2]<low.z&&p[w+2]<low.z))continue
      a.fromArray(p,u);b.fromArray(p,v);c.fromArray(p,w)
      tri.closestPointToPoint(point,hit)
      if(hit.distanceToSquared(point)<=r2)return true
    }
    return false
  }
  const low=new T.Vector3(),high=new T.Vector3()
  function obstructed(x,y,z,r){
    // 鏡臂每 9.5 cm 水平取樣。俯角 1.32 時相鄰樣點相距最多 38.3 cm。
    // 球形包絡避免越過薄吊牌，另留近裁切面空間；不更動角色膠囊半徑。
    const radius=Math.hypot(r,.192)
    point.set(x,y,z)
    low.copy(point).addScalar(-radius);high.copy(point).addScalar(radius)
    const d=Math.max(0,radius-pad)
    if(!d)return intersects(bins.get(key(cell(x),cell(y),cell(z))),low,high,radius*radius)
    for(let j=cell(y-d);j<=cell(y+d);j++)for(let k=cell(z-d);k<=cell(z+d);k++)for(let i=cell(x-d);i<=cell(x+d);i++)
      if(intersects(bins.get(key(i,j,k)),low,high,radius*radius))return true
    return false
  }
  return {obstructed,count,dispose(){meshes.length=0;bins.clear()}}
}
