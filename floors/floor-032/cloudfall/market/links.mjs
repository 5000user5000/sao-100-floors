// AI 協作，原版已由層主審閱。以原市集東北座標建立通道。長軸沿道路，正交寬度以公尺計。
import * as T from 'three'
import {furnish} from './facades.mjs'
import {canTraverse as original} from '../../../../docs/demos/floor-032/state.js'
export const E=6.97,S=961.82
// 拱廊實際縱向範圍不同於建物切口與接坡，L033 是無頂橋岔。
const arches={L001:[8.15,17.3],L017:[6.7,17.3],L029:[8.3,21.2],L035:[12.55,28.4]}
const outer=.13,jamb=.20,jambDepth=.19,shoulder=1.4
function lane(id,x,n,bx,bn,w,start,end,roof=4.12){
 const len=Math.hypot(bx-x,bn-n),u=(bx-x)/len,v=(bn-n)/len
 return {id,x,n,u,v,w,start,end,roof,arch:arches[id],
  inside(e,y,r=0){
   const a=(e-x)*u+(y-n)*v,b=(y-n)*u-(e-x)*v
   return a>=start-.1&&a<end+.1&&Math.abs(b)<w-r-.21
  },
  planes:[
   [u,v,0,-x*u-n*v-start],[ -u,-v,0,x*u+n*v+end],
   [-v,u,0,x*v-n*u+w],[v,-u,0,-x*v+n*u+w],
   [0,0,-1,roof],[0,0,1,-.0225]
  ]}
}
export const lanes=[
 lane('L001',0,6.5,8,6.5,1.94,3,19),
 lane('L017',0,0,-8,0,1.93,2.8,18.6),
 lane('L029',0,0,6.39079,-4.66625,1.53,3.1,23),
 lane('L035',0,0,3.24225,4.65399,1.53,3.1,32),
 lane('L033',0,48.79,-3.46502,56.09721,1.48,3.5,22,4.62)
]
// 三角形和凸形出口相減。剖面同步內插頂點色、風動權重與法線。
// 舖面與接頭以 .0225 m 為界，保留街道的低矮石材。
function clip(g,indices,boxes){
 const attrs=Object.entries(g.attributes)
 const xyz=g.attributes.position.array
 const planes=boxes.map(l=>l.planes)
 const sourceCount=g.attributes.position.count, add=[],out=[]
 function component(i,k){return i<sourceCount?xyz[i*3+k]:add[i-sourceCount][k]}
 function dist(i,[a,b,c,d]){return a*component(i,0)-b*component(i,2)+c*component(i,1)+d}
 function intersection(i,j,f){
  let k=0;const vert=[]
  for(const [,a] of attrs)for(let q=0;q<a.itemSize;q++){
   const p=i<sourceCount?a.array[i*a.itemSize+q]:add[i-sourceCount][k]
   const r=j<sourceCount?a.array[j*a.itemSize+q]:add[j-sourceCount][k]
   vert.push(p+(r-p)*f);k++
  }
  return sourceCount+add.push(vert)-1
 }
 function subtract(poly,boxNo){
  if(poly.length<3)return
  if(boxNo===planes.length){
   for(let j=2;j<poly.length;j++)out.push(poly[0],poly[j-1],poly[j])
   return
  }
  const box=planes[boxNo]
  // 整片在某一側時避免多餘切分。
  for(const plane of box)if(poly.every(i=>dist(i,plane)<=0))return subtract(poly,boxNo+1)
  for(const plane of box){
   const kept=[],cut=[]
   let i=poly.at(-1),di=dist(i,plane)
   for(const j of poly){
    const dj=dist(j,plane)
    if(di*dj<0){
     const vertex=intersection(i,j,di/(di-dj))
     kept.push(vertex);cut.push(vertex)
    }
    if(dj<=0)kept.push(j)
    if(dj>=0)cut.push(j)
    i=j;di=dj
   }
   if(kept.length>2)subtract(kept,boxNo+1)
   if(cut.length<3)return
   poly=cut
  }
 }
 for(let i=0;i<indices.length;i+=3)subtract([indices[i],indices[i+1],indices[i+2]],0)
 let k=0
 for(const [key,a] of attrs){
  const arr=new Float32Array((sourceCount+add.length)*a.itemSize)
  arr.set(a.array)
  let cursor=a.array.length
  for(const v of add)for(let j=0;j<a.itemSize;j++)arr[cursor++]=v[k+j]
  g.setAttribute(key,new T.BufferAttribute(arr,a.itemSize));k+=a.itemSize
 }
 return new Uint32Array(out)
}
export const include=part=>(part>=3&&part<=6)||part===8||(part>=10&&part<=67)||(part>=70&&part<=72)
export function trim(part,pos,indices,g){
 if(part===6){
  // 讓東口巨木連根避開 L001。樹冠以高度漸進回原位。
  for(let i=0;i<pos.length;i+=3){
   const x=pos[i],h=pos[i+1],n=-pos[i+2]
   if(x>7&&n<17&&n>-13){
    const weight=1-T.MathUtils.smoothstep(h,10,35)
    pos[i]+=6.7*weight;pos[i+2]-=10.45*weight;pos[i+1]-=1.4*weight
   }
  }
 }
 if(part===3||part===4||part===5){
  const kept=[]
  for(let i=0;i<indices.length;i+=3){
   const j=indices[i]*3,x=pos[j],y=pos[j+1],n=-pos[j+2]
   if(part===3&&Math.abs(x)>21) continue // 移除外圍取景用第二排，不擴大主街。
   if(part===5&&x<0&&n>-2.5&&n<4.7&&y<2.3)continue // 保留北側旗串，讓出工坊通道。
   kept.push(indices[i],indices[i+1],indices[i+2])
  }
  return clip(g,kept,part===4?lanes:lanes.slice(0,4).map(l=>({planes:l.planes.slice(0,-1)})))
 }
 return indices
}
const trunks=[[-21,-11,3.7],[24.7,16.45,4.1],[-12,27,3.2],[11,26,2.3],[-9,123,2.1],[10,140,2.9],[13,114,2.3],[-13,152,3.7]]
// 在拱廊本身的軸向檢測，包含伸出原街區的斜牆。角色與鏡頭均按圓半徑
// 對牆身、門墩各自取最近點，門口轉角不以整條道路或街區的外包盒封死。
function hitsArch(e,n,r,y){
 for(const {x,n:z,u,v,w,arch} of lanes){
  if(!arch)continue
  const [lo,hi]=arch,a=(e-x)*u+(n-z)*v,b=Math.abs((n-z)*u-(e-x)*v)
  if(a<lo-.14-r||a>hi+.14+r||b>w+.16+r)continue
  const edge=Math.min(a-lo,hi-a)
  const side=Math.max(0,b-w-outer)
  if(Math.max(0,-edge)**2+Math.max(side,w-.09-b)**2<=r*r)return true
  if(Math.max(0,-edge,edge-jambDepth)**2+Math.max(0,b-w-.15,w-jamb-b)**2<=r*r)return true
  if(y!==undefined&&y+r>=2.4&&y-r<=4.19){
   if(y+r>=3.53)return true
   if(edge>=-r&&y+r>=3.38)return true
   if(edge>=-.02-r&&edge<=jambDepth+r&&y+r>=2.41+.77*Math.sqrt(Math.max(0,1-((b+r)/(w-jamb))**2)))return true
  }
 }
 return false
}
export function approach(e,n,r=.32,y){
 if(n< -46.25||n>170||Math.abs(e)>32)return null
 for(const [x,y,radius] of trunks)if((e-x)**2+(n-y)**2<(radius+r)**2)return false
 if(hitsArch(e,n,r,y))return false
 if(lanes.some(l=>l.inside(e,n,r)))return true
 if(n< -38.3&&Math.abs(e)<7-r)return true
 if(n>157&&Math.abs(e)<2.18-r)return true
 const a=Math.abs(e)
 if(n>=-39&&n<34.7&&a<17.35){
  if(e< -2.5&&e> -5.15&&n> -2.5&&n<4.3)return true
  return original(e,n,r)
 }
 if(n>30&&n<=106&&a<4.65+(Math.abs(n-69)<5.25?2.9:0))return original(e,n,r)
 if(n>106&&n<159&&a<3.3)return original(e,n,r)
 if(Math.abs(n+34.85)<.8+r&&a<13.62)return original(e,n,r)
 return null
}
export function cameraClear(x,y,z,r=.13){
 const e=x-E,n=S-z
 if(n< -46.25||n>170||Math.abs(e)>32)return true
 if(Math.abs(n+34.85)<1.02+r&&y+r>5.95-.2*e*e&&Math.abs(e)<5.3)return false
 if(Math.abs(n-69)<4.4+r&&Math.abs(e)>3.53-r&&Math.abs(e)<7.5&&y+r>2.43)return false
 return approach(e,n,r,y)!==false
}
// 替切口補厚度、券拱、木肋與踏面。共用 V5 的石木細節，不另建燈光與天空。
const paving={L001:.007,L017:.008,L029:.011,L035:.005,L033:.003}
function ramp(l,a,b,height){
 const t=T.MathUtils.smoothstep(a,l.end,l.end+4)
 const h=height(E+l.x+l.u*a-l.v*b,S-l.n-l.v*a-l.u*b)
 return T.MathUtils.lerp(paving[l.id],Number.isFinite(h)?h+.003:0,t)
}
// 沿著石路補排水緣石和向外下斜的石板肩，接回未變更的舊地形。
function verge(l,a,b,height){
 const d=Math.abs(b)-l.w,s=Math.sign(b)
 const rim=ramp(l,a,s*l.w,height)+.013
 if(d<=.22)return rim
 const edge=s*(l.w+shoulder)
 const h=height(E+l.x+l.u*a-l.v*edge,S-l.n-l.v*a-l.u*edge)
 const ground=height(E+l.x+l.u*a-l.v*b,S-l.n-l.v*a-l.u*b)
 return Math.max(ground+.012,T.MathUtils.lerp(rim,h+.012,(d-.22)/(shoulder-.22)))
}
export function extension(e,n,height){
 if(Math.abs(e)>32||Math.abs(n)>78)return null
 for(const l of lanes){
  const a=(e-l.x)*l.u+(n-l.n)*l.v,b=(n-l.n)*l.u-(e-l.x)*l.v
  if(a<4.7||a>l.end+4)continue
  if(Math.abs(b)<=l.w)return ramp(l,a,b,height)
  if(l.arch&&a>=l.arch[1]-3&&Math.abs(b)<=l.w+shoulder)return verge(l,a,b,height)
 }
 return null
}
// 沿用 signs/route.mjs 的東橋、下層、環谷和城內色票。裝飾不佔通行淨空。
// 側牆內緣是 w-.03，既有木柱及碰撞到 w-.09；橫梁嵌入 3.38 m 以上的頂棚。
const cloth={L001:0xa04328,L017:0x327567,L029:0x317676,L035:0x744933}
function dressLane(l,at,face){
 const {id,w,arch:[start,finish]}=l
 const turn=id==='L001'||id==='L035'?1:-1
 const dark=0x372820,brass=0xb18a52,cream=0xffdb8e,ink=cloth[id]
 // 窄拱梁及立柱共用原木材質。木拱貼牆，與橫梁之間以角撐銜接。
 const bays=Math.round((finish-start)/2.25),span=(finish-start)/bays
 for(let i=1;i<bays;i++){
  const a=start+i*span
  const across=(d,h)=>[-1,1].map(sign=>at(a+d,sign*(w-.03),h))
  const [p,q]=across(-.1,3.381),[r,s]=across(.1,3.381)
  face(1,0x573725,[p,r,s,q])
  for(const sign of [-1,1]){
   const edge=(x,y,d)=>at(a+x,sign*(w-d),y)
   for(const x of [-.07,.07])
    face(1,0x563522,[edge(x,.01,.03),edge(x,.01,.09),edge(x,3.39,.09),edge(x,3.39,.03)])
   face(1,0x674a37,[edge(-.07,.01,.09),edge(.07,.01,.09),edge(.07,3.39,.09),edge(-.07,3.39,.09)])
   for(const dir of [-1,1]){
    const brace=(x,h)=>edge(x*dir,h,.08)
    face(1,0x77503a,[brace(.06,2.27),brace(.56,2.73),brace(.38,2.73),brace(.06,2.45)])
   }
   for(const h of [.56,2.68]){
    face(1,0x805130,[edge(-.108,h,.087),edge(.108,h,.087),edge(.108,h+.09,.087),edge(-.108,h+.09,.087)])
   }
  }
 }
 for(let i=0;i<bays;i++){
  // 錯開兩側壁燈。長廊中段留白，僅在兩頭配對設旗。
  const end=i===0||i===bays-1
  if(!end&&i%2!==0)continue
  const a=start+(i+.5)*span,sign=turn*(i===bays-1||i%4===2?-1:1)
  const mount=(side,x,y,d)=>at(a+x,side*(w-d),y)
  const pane=(shade,h,k,b,t,d,e=d)=>face(2,shade,[
   mount(sign,-b,h,d),mount(sign,b,h,d),mount(sign,t,k,e),mount(sign,-t,k,e)])
  // 內嵌燈箱的古銅斜邊、琥珀燈片、鎮角和束帶；只用一批頂點色，無額外點光源。
  pane(dark,1.72,2.39,.052,.11,.036)
  pane(brass,1.77,1.86,.042,.17,.065,.077)
  pane(dark,1.85,1.9,.18,.18,.08)
  for(const side of [-1,1]){
   const point=(x,y,d)=>mount(sign,x*side,y,d)
   face(2,0x684832,[point(.14,1.88,.079),point(.17,1.88,.032),point(.205,2.31,.032),point(.18,2.31,.079)])
   face(2,0xe9a85b,[point(.086,1.9,.083),point(.128,1.9,.077),point(.164,2.29,.077),point(.112,2.29,.083)])
  }
  pane(0x784a2a,1.88,2.32,.14,.18,.075)
  pane([0xf5ae55,0xf5ae55,0xffe6a2,0xffe6a2],1.9,2.01,.078,.085,.086)
  pane([0xffe6a2,0xffe6a2,0xfff4ce,0xfff4ce],2.01,2.2,.085,.098,.086)
  pane([0xfff4ce,0xfff4ce,0xffca71,0xffca71],2.2,2.29,.098,.104,.086)
  pane(0x65452e,2.20,2.214,.177,.177,.088)
  pane(dark,2.29,2.34,.205,.205,.089)
  pane(brass,2.34,2.366,.198,.185,.087)
  pane(dark,2.366,2.51,.186,.047,.085,.047)
  pane(brass,2.51,2.55,.028,.022,.043)
  if(!end&&!(bays>5&&i===2))continue
  const flag=(x,y,d=.05)=>mount(-sign,x,y,d)
  const strip=(c,h,k,width,d)=>face(2,c,[flag(-width,h,d),flag(width,h,d),flag(width,k,d),flag(-width,k,d)])
  const dye=(factor)=>new T.Color(ink).multiplyScalar(factor)
  strip(dark,2.64,2.69,.37,.085)
  strip(brass,1.94,2.65,.28,.05)
  const folds=[.62,.94,.7,.95,.79,.61]
  for(let j=0;j<5;j++){
   const a=-.256+j*.1024,b=a+.1024
   face(2,[dye(folds[j]*.84),dye(folds[j+1]*.84),dye(folds[j+1]),dye(folds[j])],
    [flag(a,1.94,.055),flag(b,1.94,.055),flag(b,2.65,.055),flag(a,2.65,.055)])
  }
  for(const side of [-1,1]){
   const tip=(x,h,d)=>flag(side*x,h,d)
   for(const [color,depth,rise] of [[brass,.05,0],[dye(side<0?.67:.72),.055,.034]])
    face(2,color,[tip(0,1.94,depth),tip(.28-rise,1.94,depth),tip(.28-rise,1.88+rise,depth),tip(0,1.72+rise,depth)])
  }
  strip(brass,2.55,2.572,.256,.06)
  strip(brass,1.96,1.975,.256,.06)
  // 觀景峰、工坊、輪輻和城門，各用一道簡單的象牙色線繡。
  function stitch(x,y,X,Y,width=.025){
   const t=width/(2*Math.hypot(X-x,Y-y)),u=(Y-y)*t,v=(x-X)*t
   face(2,cream,[flag(x-u,2.264+y-v,.07),flag(x+u,2.264+y+v,.07),flag(X+u,2.264+Y+v,.07),flag(X-u,2.264+Y-v,.07)])
  }
  if(id==='L029'){
   const p=i=>[.157*Math.sin(i*Math.PI/8),.157*Math.cos(i*Math.PI/8)]
   for(let j=0;j<16;j++){
    const end=(i,r)=>{const [x,y]=p(i);return flag(r*x,2.264+r*y,.07)}
    face(2,cream,[end(j,.88),end(j+1,.88),end(j+1,1.12),end(j,1.12)])
   }
   for(let j=0;j<8;j++)stitch(0,0,...p(2*j))
  }else if(id==='L001'){
   stitch(-.19,-.107,.012,.158);stitch(.18,-.107,-.01,.158);stitch(-.18,-.1,.17,-.1)
   stitch(-.05,.02,.05,.02)
  }else if(id==='L017'){
   stitch(-.187,.093,.184,.093,.049)
   face(2,cream,[flag(-.196,2.34,.07),flag(.171,2.34,.07),flag(.068,2.248,.07),flag(-.038,2.248,.07)])
   stitch(.017,0,.017,-.11,.105);stitch(-.106,-.12,.14,-.12,.04)
  }else{
   for(const s of [-1,1]){stitch(s*.127,-.139,s*.127,.1,.05);stitch(s*.156,.056,0,.16,.042)}
   stitch(-.128,-.125,.128,-.125,.03)
  }
 }
}
export function arcade(root,surfaces,height){
 const groups=[[],[],[]]
 function face(bucket,col,points){
  const [a,b,c,d]=points
  const normal=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
  const u=a.distanceTo(b)*.34,v=a.distanceTo(d)*.34
  const rgb=Array.isArray(col)?col.map(c=>new T.Color(c)):new T.Color(col)
  for(const k of [0,1,2,0,2,3]){
   groups[bucket].push(...points[k].toArray(),...normal.toArray(),...(rgb[k]??rgb).toArray(),k===1||k===2?u:0,k>1?v:0)
  }
 }
 function base(a,b,c,d,h,color){
  const p=(e,n)=>new T.Vector3(e,h,-n)
  face(0,color,[p(a,c),p(b,c),p(b,d),p(a,d)])
 }
 base(-9.5,9.5,-46,32,-.025,0x998473)
 base(-9.5,9.5,32,106,-.095,0x737665)
 base(-9.5,9.5,106,162,-.12,0x6b644c)
 base(-2.5,2.5,157,165,-.046,0x918577)
 for(const l of lanes){
  const {id,x,n,u,v,w,end}=l
  const at=(a,b,y)=>new T.Vector3(x+u*a-v*b,y,-(n+v*a+u*b))
  const h=paving[id]
  face(0,0xb6a28b,[at(4.7,-w,h),at(end,-w,h),at(end,w,h),at(4.7,w,h)])
  const foot=(a,b)=>at(a,b,ramp(l,a,b,height))
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
   const a=end+i*.5,b=(j/3-1)*w
   face(0,0xb6a28b,[foot(a,b),foot(a+.5,b),foot(a+.5,b+w/3),foot(a,b+w/3)])
  }
  for(const sign of [-1,1]){
   const b=w*sign
   for(let a=4.7;a<end+4;a+=1){
    const next=Math.min(end+4,a+1)
    face(0,0x887765,[foot(a,b),foot(next,b),at(next,b,-.58),at(a,b,-.58)])
   }
  }
  if(!l.arch)continue
  const [start,finish]=l.arch
  for(const sign of [-1,1]){
   const edge=(a,d)=>at(a,sign*(w+d),verge(l,a,sign*(w+d),height))
   // 只在出口外側延展路肩，讓交會街道保有自己的路面和地高。
   for(let a=finish-3;a<end+4;a+=.25){
    const next=Math.min(end+4,a+.25)
    face(0,0x89765f,[foot(a,w*sign),foot(next,w*sign),edge(next,0),edge(a,0)])
    face(0,0x988571,[edge(a,0),edge(next,0),edge(next,.22),edge(a,.22)])
    for(let i=0;i<5;i++){
     const d=.22+(shoulder-.22)*i/5,f=.22+(shoulder-.22)*(i+1)/5
     face(0,0xaa9884,[edge(a,d),edge(next,d),edge(next,f),edge(a,f)])
    }
    face(0,0x887765,[edge(a,shoulder),edge(next,shoulder),at(next,sign*(w+shoulder),-.58),at(a,sign*(w+shoulder),-.58)])
   }
   for(const a of [finish-3,end+4])for(const [d,f] of [[0,.22],[.22,shoulder]])
    face(0,0x887765,[edge(a,d),edge(a,f),at(a,sign*(w+f),-.58),at(a,sign*(w+d),-.58)])
  }
  for(const sign of [-1,1]){
   const b=(w-.03)*sign
   const wall=(a0,a1,b,h0,h1,color,material=0)=>face(material,color,[at(a0,b,h0),at(a1,b,h0),at(a1,b,h1),at(a0,b,h1)])
   wall(start,finish,b,-.04,3.38,0xc8b599)
   wall(start,finish,b-sign*.02,.01,.56,0x948472)
   wall(start,finish,b-sign*.03,2.72,2.94,0x805438,1)
  }
  dressLane(l,at,face)
  face(1,0x7a5336,[at(start,w,3.39),at(finish,w,3.39),at(finish,-w,3.39),at(start,-w,3.39)])
  for(const sign of [-1,1]){
   const b=(w+outer)*sign
   face(0,0xaa9277,[at(start,b,-.58),at(finish,b,-.58),at(finish,b,4.12),at(start,b,4.12)])
  }
  face(1,0x654531,[at(start,w+outer,4.12),at(finish,w+outer,4.12),at(finish,-w-outer,4.12),at(start,-w-outer,4.12)])
  // 對稱拱額及入口立柱。側邊接回切口的抹灰牆。
  for(const [a,sgn] of [[start,-1],[finish,1]]){
   // 兩道凸出的橫楣，填實拱額與上層樓板間的側縫。
   for(const [level,rise,shade] of [[3.53,.105,0x725038],[4.05,.14,0x8b6947]]){
    const e=a+sgn*.14
    face(1,shade,[at(e,-w-.16,level),at(e,w+.16,level),at(e,w+.16,level+rise),at(e,-w-.16,level+rise)])
    for(const y of [level,level+rise])face(1,shade,[at(e,-w-.16,y),at(e,w+.16,y),at(a,w+.16,y),at(a,-w-.16,y)])
   }
   const back=a-sgn*jambDepth
   for(let j=0;j<16;j++){
    const angle=t=>Math.PI*t/16
    const atArch=(i,depth,pos=a+sgn*.02)=>at(pos,(w-depth)*Math.cos(angle(i)),2.42+(.97-depth)*Math.sin(angle(i)))
    const top=i=>at(a+sgn*.02,w*Math.cos(angle(i)),4.13)
    face(0,j%2?0xbfa589:0xb29b80,[top(j),top(j+1),atArch(j+1,0),atArch(j,0)])
    face(0,j===7||j===8?0xddc290:0x9e896e,[atArch(j,0),atArch(j+1,0),atArch(j+1,jamb),atArch(j,jamb)])
    face(0,0xb09a82,[atArch(j,jamb),atArch(j+1,jamb),atArch(j+1,jamb,back),atArch(j,jamb,back)])
    face(0,0xbda58c,[atArch(j,jamb,back),atArch(j+1,jamb,back),atArch(j+1,0,back),atArch(j,0,back)])
   }
   for(const sign of [-1,1]){
    // 門墩、楣端與牆腳封邊，防止透視背後的草地。
    const inner=sign*(w-jamb),out=sign*(w+.15)
    const panel=(b,c,lo,hi)=>face(0,0x887665,[at(a,b,lo),at(a,c,lo),at(a,c,hi),at(a,b,hi)])
    panel(sign*w,out,2.42,4.12)
    panel(inner,out,-.58,0)
    face(0,0xa48d74,[at(back,inner,-.04),at(a+sgn*.02,inner,-.04),at(a+sgn*.02,inner,2.42),at(back,inner,2.42)])
    face(0,0x9a8873,[at(back,inner,-.04),at(back,sign*w,-.04),at(back,sign*w,2.42),at(back,inner,2.42)])
    face(0,0x8f7968,[at(back,out,-.58),at(a,out,-.58),at(a,out,4.12),at(back,out,4.12)])
    for(let j=0;j<6;j++){
     const lo=j*.405,hi=lo+.405
     face(0,j%2?0xb8a189:0x99836c,[at(a,inner,lo),at(a,out,lo),at(a,out,hi),at(a,inner,hi)])
    }
   }
  }
 }
 furnish(root,lanes,face)
 for(const [i,list] of groups.entries()){
  const {map,normalMap,orm}=i?surfaces.timber:surfaces.stone
  const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(list),11)
  for(const [name,n,off] of [['position',3,0],['normal',3,3],['color',3,6],['uv',2,9]])g.setAttribute(name,new T.InterleavedBufferAttribute(buf,n,off))
  const m=i===2?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}):new T.MeshStandardMaterial({map,normalMap,roughnessMap:orm,roughness:.85,side:T.DoubleSide,vertexColors:true})
  const mesh=new T.Mesh(g,m)
  mesh.castShadow=i!==2;mesh.receiveShadow=i!==2;mesh.name='arcade-'+i
  root.add(mesh)
 }
}
