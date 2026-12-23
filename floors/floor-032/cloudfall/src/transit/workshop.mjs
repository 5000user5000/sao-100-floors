// AI 協作，原版已由層主審閱。公尺 UV 的木紋、砌石、疊瓦。依材質併批，不逐塊送繪。
import * as T from 'three'

function covering(kind,rng){
  const n=256,bytes=new Uint8Array(n*n*4)
  const shifts=Array.from({length:256},()=>rng()-.5)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const at=4*(i+j*n),x=i/n,y=j/n
    let value=215+32*(rng()-.5)
    if(kind==='wood'){
      const t=100*y+1.2*Math.sin(6.283*x)+Math.sin(6.283*(2*x+y*3))
      value+=26*Math.sin(t*6.283)+12*Math.cos(t*18.85)+36*shifts[j]
    }else{
      const tile=kind==='tile',rows=tile?8:6,cols=tile?10:4
      const row=Math.floor(y*rows),p=x*cols+row%2*.5,u=p%1,v=y*rows-row
      const edge=tile?Math.min(v+.096*Math.cos(u*6.283)-.069,1-u):Math.min(u,1-u,v*.6,(1-v)*.6)
      value+=52*shifts[row*16+Math.floor(p)%cols]
      if(edge<.029)value*=.46
      else if(edge<.07)value*=1.24
      if(tile)value*=.68+.35*v
    }
    bytes[at]=bytes[at+1]=bytes[at+2]=Math.max(1,Math.min(255,value))
    bytes[at+3]=255
  }
  const tex=new T.DataTexture(bytes,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}

export function workshop(ctx){
  const rng=ctx.rng(320411)
  const mats={}
  const register=(name,options)=>mats[name]=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,...options})
  for(const name of ['wood','brick','tile']){
    const tex=covering(name,rng)
    register(name,{map:tex,bumpMap:tex,bumpScale:name==='wood'?.008:.043})
  }
  register('iron',{roughness:.47,metalness:.32})
  register('glass',{roughness:.15,transparent:true,opacity:.22,depthWrite:false})
  register('glow',{emissive:0xffa33c,emissiveIntensity:1.25})
  const batches=[]
  const cube=new T.BoxGeometry(),shaft=new T.CylinderGeometry(1,1,1,12)
  function artisan(name){
    const group=new T.Group()
    group.name=name
    const color=new T.Color(),point=new T.Vector3(),normal=new T.Vector3(),bins={}
    function add(shape,tint,mat,x,y,z,w,h,d,rot){
      const b=bins[mat]??={p:[],n:[],c:[],uv:[],i:[]}
      const {position,normal:n,uv}=shape.attributes,start=b.p.length/3
      color.set(tint).multiplyScalar(.945+.11*rng())
      const off=rng(),phase=rng()
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i)
        point.set(point.x*w,point.y*h,point.z*d)
        normal.fromBufferAttribute(n,i)
        let a=(Math.abs(normal.x)>.5?d:w),f=Math.abs(normal.y)>.5?d:h
        const u=uv.getX(i)*a,v=uv.getY(i)*f
        if(mat==='tile')b.uv.push(v/3.6,u/2.4)
        else if(mat==='wood')b.uv.push(off+(a>f?u:v)/3,phase+(a>f?v:u)/1.3)
        else b.uv.push(off+u/3.1,phase+v/2.3)
        if(rot){point.applyQuaternion(rot);normal.applyQuaternion(rot)}
        b.p.push(point.x+x,point.y+y,point.z+z)
        b.n.push(normal.x,normal.y,normal.z)
        b.c.push(color.r,color.g,color.b)
      }
      for(const i of shape.index.array)b.i.push(start+i)
    }
    function box(mat,tint,x,y,z,w,h,d,angle=0){
      add(cube,tint,mat,x,y,z,w,h,d,angle?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle):null)
    }
    function beam(mat,tint,a,b,w,depth=w,round=false){
      const v=new T.Vector3(...b).sub(new T.Vector3(...a)),h=v.length()
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
      add(round?shaft:cube,tint,mat,...a.map((q,i)=>(q+b[i])/2),w,h,depth,rot)
    }
    function rod(tint,a,b,r){beam('iron',tint,a,b,r,r,true)}
    function wheel(x,y,z,r){
      const ring=new T.TorusGeometry(r,.085*r,7,28)
      const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)
      for(const sign of [-1,1])add(ring,0xb48041,'iron',x+.077*r*sign,y,z,1,1,1,rot)
      ring.dispose()
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        rod(0x796147,[x,y,z],[x,y+r*Math.cos(a),z+r*Math.sin(a)],r*.05)
      }
      rod(0xc69758,[x-r*.21,y,z],[x+r*.21,y,z],r*.22)
    }
    function finish(){
      for(const [key,b] of Object.entries(bins)){
        const g=new T.BufferGeometry()
        for(const [name,array,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2]])
          g.setAttribute(name,new T.Float32BufferAttribute(array,size))
        g.setIndex(b.i)
        const mesh=new T.Mesh(g,mats[key])
        mesh.receiveShadow=mesh.castShadow=key!=='glass'
        group.add(mesh)
      }
      batches.push(group)
      return group
    }
    return {box,beam,rod,wheel,finish}
  }
  function dispose(){
    for(const group of batches){
      group.removeFromParent()
      for(const child of group.children)child.geometry.dispose()
    }
    for(const m of Object.values(mats)){m.map?.dispose();m.dispose()}
    cube.dispose();shaft.dispose()
  }
  return {artisan,dispose}
}

// 車站胸牌用本機繁中字型繪製，方向在鏡射站體時一併校正。
export function plaque(stop){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=216
  const g=canvas.getContext('2d')
  g.fillStyle=stop.dir>0?'#183e3d':'#633526'
  g.fillRect(0,0,768,216)
  g.strokeStyle='#c98c46';g.lineWidth=6;g.strokeRect(7,7,754,202)
  g.strokeStyle='#f7cd87';g.lineWidth=2;g.strokeRect(16,16,736,184)
  g.fillStyle='#ffe2b3'
  g.textAlign='center';g.textBaseline='middle'
  g.font='bold 132px "Songti TC","PingFang TC",serif'
  g.fillText(stop.name,384,116)
  for(const x of [75,693]){
    g.save();g.translate(x,108);g.rotate(Math.PI/4)
    g.strokeRect(-19,-19,38,38);g.fillRect(-9,-9,18,18);g.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(2.69,.755),new T.MeshStandardMaterial({map,roughness:.78}))
  mesh.position.set(-5.36,3.51,-3.5)
  mesh.rotation.y=-Math.PI/2
  mesh.scale.x=stop.dir
  return mesh
}
