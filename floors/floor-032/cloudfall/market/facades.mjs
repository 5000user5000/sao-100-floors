// AI 協作，原版已由層主審閱。僅裝修 M10 匯入的街屋，取 #407 山牆網格，保留原正面。
// e 東、n 北。沿山牆底邊配對內外兩面，原攤位後的特殊店屋另有不同簷高與屋深。
import * as T from 'three'
function houses(root){
 const pairs=new Map()
 for(const o of root.children){
  if(![3,43,55].includes(o.userData.part))continue
  const {index,attributes:{position:p}}=o.geometry
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(Math.abs(p.getZ(a)-p.getZ(b))<8||p.getX(a)!==p.getX(b)||p.getX(a)!==p.getX(c))continue
   const eave=p.getY(a)
   if(eave<6||eave!==p.getY(b)||p.getY(c)<eave+3)continue
   const n=-p.getZ(c),x=p.getX(c),id=Math.sign(x)+'/'+n.toFixed(2)
   if(!pairs.has(id))pairs.set(id,{n,eave,ridge:p.getY(c),walls:[]})
   pairs.get(id).walls.push(x)
  }
 }
 const result=[]
 for(const {n,eave,ridge,walls} of pairs.values()){
  if(walls.length!==2)throw Error('晨市山牆配對異常 '+n)
  const [front,back]=walls.sort((a,b)=>Math.abs(a)-Math.abs(b))
  result.push({n,eave,ridge,front,back,side:Math.sign(back)})
 }
 if(result.length!==14)throw Error('晨市街屋網格版本變更')
 return result
}
// 將參數直線截在有向平面的範圍內。
function interval(lo,hi,p,d,min,max){
 if(Math.abs(d)<1e-7)return p<min||p>max?[1,0]:[lo,hi]
 const a=(min-p)/d,b=(max-p)/d
 return [Math.max(lo,Math.min(a,b)),Math.min(hi,Math.max(a,b))]
}
const stone=0x9c8972,oak=0x603923,frame=0x754628,shutters=[0x854931,0x36605a,0x924b36,0x406471]
const panes=[[0x35434b,0x78959b],[0x785338,0xe8b766],[0x414447,0x99aeb0],[0x3d4e52,0x709297]]
export function furnish(root,lanes,face){
 const homes=houses(root)
 let windows=0,boxes=0,returns=0
 for(const [i,home] of homes.entries()){
  const {n,eave,ridge,front,back,side}=home
  const half=Math.abs(front-back)/2
  // 一面後山牆和兩道側牆，前沿不回摺到原攤位。
  wall(back,n,side,0,4.1,true,i)
  for(const s of [-1,1])wall((front+back)/2,n+4.1*s,0,s,half,false,i+3*s+4)
  function wall(x,z,dx,dz,w,gable,seed){
   const point=(u,y,d)=>new T.Vector3(x+u*dz+d*dx,y,-z+u*dx-d*dz)
   // 分段避開實際切口，依突出厚度分別計算，避免斜牆一側懸空。
   function spans(depth){
    let spans=[[-w,w]]
    for(const l of lanes)if(l.arch){
     const u=(x-l.x)*l.u+(z-l.n)*l.v,v=(z-l.n)*l.u-(x-l.x)*l.v
     const du=dz*l.u-dx*l.v,dv=-dx*l.u-dz*l.v
     const shift=depth*(dz*l.u-dx*l.v),along=depth*(dx*l.u+dz*l.v)
     const ends=interval(-w,w,u,du,l.start-Math.max(along,0),l.end-Math.min(0,along))
     const [a,b]=interval(...ends,v,dv,-l.w-.06-Math.max(shift,0),l.w+.06-Math.min(0,shift))
     if(a>=b)continue
     spans=spans.flatMap(([p,q])=>[[p,Math.min(a,q)],[Math.max(p,b),q]]).filter(([p,q])=>q-p>.15)
    }
    return spans
   }
   function rect(a,b,h,k,d,c,mat=1){
    face(mat,c,[point(a,h,d),point(b,h,d),point(b,k,d),point(a,k,d)])
   }
   // 窗框、石腳與木骨有實際厚度，隱藏靠牆底面。
   function trim(a,b,h,k,d,c,mat=1,base=0){
    rect(a,b,h,k,d,c,mat)
    for(const u of [a,b])face(mat,c,[point(u,h,d),point(u,h,base),point(u,k,base),point(u,k,d)])
    for(const y of [h,k])face(mat,c,[point(a,y,d),point(b,y,d),point(b,y,base),point(a,y,base)])
   }
   function brace(a,h,b,k,r=.075,d=.125){
    const t=r/Math.hypot(b-a,k-h),u=(k-h)*t,v=(a-b)*t
    const p=(x,y,side)=>point(x+u*side,y+v*side,d)
    face(1,oak,[p(a,h,1),p(b,k,1),p(b,k,-1),p(a,h,-1)])
    for(const s of [-1,1])face(1,oak,[p(a,h,s),p(b,k,s),point(b+s*u,k+s*v,0),point(a+s*u,h+s*v,0)])
   }
   function window(center,h,r,k,style,space){
    windows++
    const [lo,hi]=panes[style%4],c=shutters[(i+Math.floor(i/3))%4]
    const a=center-r,b=center+r
    rect(a-.12,b+.12,h-.1,k+.1,.045,0x37291e)
    rect(a,b,h,k,.058,[lo,lo,hi,hi],2)
    for(const x of [a-.04,b+.04])trim(x-.052,x+.052,h-.07,k+.11,.156,frame)
    trim(a-.156,b+.156,k,k+.107,.18,oak)
    trim(a-.162,b+.162,h-.14,h,.235,0x947252,0)
    const mullions=r>.58?[-r/3,r/3]:[0]
    for(const j of mullions)rect(center+j-.021,center+j+.021,h,k,.098,oak)
    for(const t of [.36,.72])rect(a,b,h+(k-h)*t-.021,h+(k-h)*t+.021,.1,oak)
    if(space>r+.72&&style%3!==1)for(const s of [-1,1]){
     const x=center+s*(r+.35)
     trim(x-.18,x+.18,h,k,.101,c)
     for(const dy of [.18,k-h-.23])rect(x-.18,x+.18,h+dy,h+dy+.066,.13,frame)
     for(const offset of [-.06,.06])rect(x+offset-.007,x+offset+.007,h,k,.112,oak)
    }
    if(gable&&style%5===1){
     boxes++
     trim(a-.032,b+.032,h-.29,h-.1,.395,0x9b5c38)
     trim(a-.057,b+.057,h-.14,h-.077,.407,frame)
     for(const sign of [-1,1])trim(center+sign*.36-.05,center+sign*.36+.05,h-.43,h-.29,.323,oak)
     const blooms=[0xd2855f,0xe3b658,0xeab9bb]
     for(let j=0;j<11;j++){
      const u=a+(b-a)*(j+.5)/11,y=h+.045+.07*Math.sin(2.4*j+style)
      const d=.28+.05*Math.cos(j)
      face(2,j%2?0x44643a:0x62743d,[point(u-.04,h-.095,d),point(u+.04,h-.095,d),point(u+.12,y,d+.07),point(u-.103,y-.04,d+.07)])
      if(j%2)face(2,blooms[(j+style)%3],[point(u-.049,y,d+.08),point(u,y-.049,d+.08),point(u+.048,y,d+.08),point(u,y+.058,d+.08)])
     }
    }
   }
   const openings=spans(.28)
   for(const [a,b] of openings){
    const left=gable&&a===-w?a-.25:a-.012,right=gable&&b===w?b+.25:b+.012
    trim(left,right,-.61,.72,.251,stone,0)
    trim(left,right,.69,.79,.275,0xb6a085,0)
    trim(a,b,3.53,3.772,.222,oak)
   }
   // 補上跨越洞口的承重梁，讓截斷的橫材收進門柱。
   if(openings.length!==1||openings[0][0]>-w||openings[0][1]<w)trim(-w,w,4.16,4.34,.136,oak)
   for(const h of eave>8?[6.95,eave]:[eave])trim(-w,w,h-.12,h+.11,.219,oak)
   const rows=[[.79,3.54,spans(.41)],[3.77,6.83,[[-w,w]]]]
   if(eave>8)rows.push([7.06,eave-.13,[[-w,w]]])
   for(const [j,[bottom,top,bounds]] of rows.entries()){
    for(const [a,b] of bounds){
     const len=b-a
     if(len<.27)continue
     const count=Math.max(1,Math.round(len/(seed%3===0?3.6:2.73))),width=len/count
     const lintel=j===1&&openings.some(([a,b])=>b-a<w*2-.1)
     const low=lintel?4.34:bottom
     if(!gable){
      // #407 的側面舊立柱位於牆心及左右各 3 公尺，讓窗格落在兩柱之間。
      for(const s of [a+.09,b-.09])trim(s-.081,s+.081,low,top,.173,oak)
      for(const s of [-3,0,3])if(s>a+.24&&s<b-.24)trim(s-.116,s+.116,low,top,.148,oak)
      for(const s of [-1,1]){
       const p=Math.max(a,s<0?-3:0),q=Math.min(b,s<0?0:3)
       const width=q-p,style=seed*3+j*7+s
       if(width>1.88)window((p+q)/2,low+.57,Math.min(.67,width/2-.32),top-.64,style,width/2)
       else if(width>.87)brace(p+.15,low+.08,q-.15,top-.1)
       if(j>0&&s*3>a&&s*3<b&&s*3.8>a&&s*3.8<b)
        brace(s*3.05,top-.95,s*3.78,top-.08,.062)
      }
      continue
     }
     for(let k=0;k<=count;k++){
      const s=a+.092+(len-.184)*k/count
      trim(s-.087,s+.087,low,top,.167,oak)
     }
     for(let k=0;k<count;k++){
      const center=a+(k+.5)*width,style=seed*7+j*3+k+1
      if(width<1.65){
       if(width>1.08)brace(center-width*.5+.11,low+.06,center+width*.5-.11,top-.06)
       continue
      }
      const radius=Math.min(width*.5-.3,count===2?.77:.565)
      const h=low+(lintel?.47:.54)
      window(center,h,radius,top-.59,style,width/2)
     }
    }
   }
   if(gable){
    const peak=ridge-.145,foot=eave+.095
    trim(-.09,.09,foot,peak,.157,oak)
    if(seed%3===1)trim(-1.82,1.82,foot+1.48,foot+1.6,.119,oak)
    for(const sign of [-1,1]){
     brace(sign*4.02,foot,0,peak,.092)
     brace(sign*2.65,foot,sign*.02,peak-.48,.07,.105)
     if(seed%2===0)trim(sign*1.29-.056,sign*1.29+.056,foot,eave+1.5,.14,frame)
    }
   }
  }
  // 斜向洞口可能在拱券外才離開最後一面側牆。補其剖開的短端，並讓
  // 木柱、石腳與原梁端實際相交。距軸保持在原切口的可通行半寬之外。
  for(const l of lanes)if(l.arch)for(const sign of [-1,1]){
   const b=sign*(l.w-.022)
   const line=interval(l.arch[1]-.018,l.end,l.x-b*l.v,l.u,Math.min(front,back)-.217,Math.max(front,back)+.217)
   const [a,c]=interval(...line,l.n+b*l.u,l.v,n-4.311,n+4.311)
   if(c-a<.02)continue
   returns++
   const p=(s,y,d)=>new T.Vector3(l.x+s*l.u-(b-sign*d)*l.v,y,-l.n-s*l.v-(b-sign*d)*l.u)
   const seal=(start,end,h,k,d,mat,color)=>face(mat,color,[p(start,h,d),p(end,h,d),p(end,k,d),p(start,k,d)])
   seal(a,c,-.57,4.121,0,0,0xd0b897)
   seal(a,c,-.57,.79,.02,0,stone)
   seal(a,c,3.53,3.77,.034,1,oak)
   seal(Math.max(a,c-.16),c,.78,4.12,.05,1,oak)
  }
 }
 root.userData.facades={houses:homes.length,windows,boxes,returns}
}
