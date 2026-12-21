// AI 協作，原版已由層主審閱。瀑口破碎節理與沖蝕谷岩棚，立柱從實際崖面以下開始。
// 各岩層共用截面，按層位漸退，避免側看懸空。
import * as T from 'three'
export function crags(root,ctx,mat,rnd){
  const pos=[],colors=[],indices=[],bounds=[]
  // 保留各岩柱原有頂點高程及碰撞。只將最高一圈水平內縮，
  // 在原頂圈與下圈之間補上不等寬的侵蝕斜面，打散水邊岩冠的直稜。
  function crown(base,count,u,v,seed){
    const ring=[],steps=5
    const sample=(i,j,axis,t)=>T.MathUtils.lerp(pos[i*3+axis],pos[j*3+axis],t)
    const rand=ctx.rng(931+Math.floor(seed*1784))
    for(let i=0;i<count;i++){
      const a=base+i,b=base+(i+1)%count
      for(let j=0;j<steps;j++){
        const t=(j+.36*(j?rand()-.5:0))/steps
        const x=sample(a,b,0,t),z=sample(a,b,2,t),y=sample(a,b,1,t)
        const lower=sample(a-count,b-count,1,t)
        const phase=Math.sin((i+t)*4.4+seed)
        const wear=.12*phase+.09*(rand()-.5)
        const edge=pos.length/3
        ring.push(edge)
        const strata=[
          [.49+.11*phase+.05*rand(),.95+.05*rand(),.76],
          [.19+wear,.87+.08*rand(),.9],
          [.045+.06*rand(),.75+.085*rand(),1.04]
        ]
        for(const [drop,r,shade] of strata){
          const xx=T.MathUtils.lerp(x,sample(a-count,b-count,0,t),drop)
          const zz=T.MathUtils.lerp(z,sample(a-count,b-count,2,t),drop)
          pos.push(u+(xx-u)*r,T.MathUtils.lerp(y,lower,drop),v+(zz-v)*r)
          for(let q=0;q<3;q++)colors.push(colors[a*3+q]*shade)
        }
      }
    }
    for(let i=0;i<count;i++){
      const id=base+i,f=.56+rand()*.11
      pos[id*3]=u+(pos[id*3]-u)*f
      pos[id*3+2]=v+(pos[id*3+2]-v)*f
    }
    for(let k=0;k<ring.length;k++){
      const a=ring[k],b=ring[(k+1)%ring.length],i=Math.floor(k/steps)
      const top=base+i,next=base+(i+1)%count
      indices.push(top-count,a,b,top,b+2,a+2)
      if(k%steps===steps-1)indices.push(top-count,b,next-count,top,next,b+2)
      for(let q=0;q<2;q++)indices.push(a+q,a+q+1,b+q+1,a+q,b+q+1,b+q)
    }
  }
  function spine(x,z,top,rx,rz){
    if(top<ctx.height(x,z)+2)return
    // 岩層的最下環低於整座瀑潭，遠景細節切換不會露出開口。
    const foot=-152
    const length=top-foot
    if(length<4)return
    const count=10,seed=rnd()*12,steps=Math.ceil(length/8)
    const radial=Array.from({length:count},()=>.81+.26*rnd())
    const shade=.87+.31*rnd(),dark=.184+.09*rnd()
    let prev
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const y=foot+t*length
      const u=x+Math.sin(seed+t*5)*rx*.12+(1-t)*rx*.24
      const v=z
      const r=(1.72-.83*t)*(1+.05*Math.sin(y*.16+seed)+.035*Math.sin(y*2.35))*(j===steps?.86:1)
      const bevel=j===steps&&top>86
      const base=pos.length/3
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count+seed
        const m=r*radial[i]*(1+.13*Math.sin(a+seed+y*.137))
        const h=y+Math.sin(a+.33)*Math.min(3.9,rx*.34)+rnd()*.72
        pos.push(u+Math.cos(a)*rx*m,h,v+Math.sin(a)*rz*m)
        const tone=shade*dark*(.74+.46*rnd())*(.78+.22*t)
        colors.push(tone*1.08,tone,tone*.88)
        const k=base+i,n=base+(i+1)%count
        if(j&&!bevel)indices.push(k-count,k,n,k-count,n,n-count)
        if(j===steps&&i>0&&i<count-1)indices.push(base,n,k)
      }
      if(bevel)crown(base,count,u,v,seed)
      if(j)bounds.push({x:u,z:v,y0:prev.y-3,y1:y+3,rx:rx*r,rz:rz*r})
      prev={y}
    }
  }
  const group=[
    [2134,-867,110,15,15],[2124,-864,75,19,22],[2107,-856,9,17,29],
    [2140,-852,91,13,12],[2120,-844,34,19,18],[2136,-834,2,15,18],
    [2143,-848,75,10,11],[2147,-841,49,11,12],[2131,-819,-58,10,12],
    [2216,-845,89,11,13],[2232,-842,96,22,18],[2233,-822,32,15,14],
    [2227,-810,-54,13,15],[2254,-814,10,11,14],[2208,-827,35,9,11],
    [2216,-836,76,8,13],[2214,-805,-86,9,8],[2131,-800,-103,11,9]
  ]
  for(const [x,z,y,w,d] of group){
    spine(x,z,y,w,d)
    for(let i=0;i<4;i++){
      const a=rnd()*Math.PI*2,s=.33+rnd()*.5
      spine(x+Math.cos(a)*w*.79,z+Math.sin(a)*d*.77,y-rnd()*28,w*s,d*s)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const angular=g.toNonIndexed()
  // 岩面上的斷層邊緣只混合部分法線，減少遠景三角形反光。
  const smooth=angular.getAttribute('normal').clone()
  angular.computeVertexNormals()
  const hard=angular.getAttribute('normal')
  for(let i=0;i<hard.array.length;i++)hard.array[i]=.6*hard.array[i]+.4*smooth.array[i]
  angular.normalizeNormals()
  g.dispose()
  const mesh=new T.Mesh(angular,mat)
  mesh.name='天瀑 · 節理岩棚';mesh.receiveShadow=true
  root.add(mesh)
  return (x,y,z,r,kind)=>{
    if(x<2040||x>2320||z< -941||z> -732)return false
    return bounds.some(b=>y-r<b.y1&&y+r+(kind==='player'?1.7:0)>b.y0&&
      ((x-b.x)/(b.rx+r))**2+((z-b.z)/(b.rz+r))**2<=1.09)
  }
}
