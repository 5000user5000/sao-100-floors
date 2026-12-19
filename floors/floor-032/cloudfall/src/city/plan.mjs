// AI 協作，原版已由層主審閱。以六座城峰為相對原點的支路控制點，最後一欄為半路寬。
import lots from '../../plans/lots.json' with {type:'json'}
const lanes=[
  [
    ['招募街',[-53,1],[-60,-45],[-44,-83],[-22,-97],2.95],
    ['修具巷',[-103,8],[-116,-30],[-103,-68],[-60,-91],[-44,-83],2.25],
    ['染布坂',[-116,-30],[-160,-33],[-181,-83],[-137,-112],[-103,-68],1.65],
    ['林場後街',[-181,-83],[-224,-60],[-259,-96],[-222,-128],[-137,-112],1.55],
    ['南麵街',[-94,8],[-82,44],[-50,75],[-19,79],2.45],
    ['梨酒坊',[1,68],[46,97],[53,152],[12,148],[-43,133],2.1],
    ['旅棧街',[30,-42],[49,-72],[92,-78],[107,-52],[55,-16],[72,-2],2.1],
    ['寄信巷',[28,-43],[30,-115],[65,-181],[84,-111],[58,-84],1.6],
    ['橋西巷',[-44,-83],[-77,-151],[-107,-183],[-160,-169],[-137,-112],1.8],
    ['蠟燭街',[-60,-45],[-103,-68],1.55],
    ['銅器行',[-53,1],[-32,-23],[-35,-63],[-44,-83],1.6],
    ['排梭街',[-82,44],[-44,29],[-19,79],1.9],
    ['染坊前街',[-116,-30],[-164,-4],[-224,-60],1.7],
    ['糧倉巷',[-107,-183],[-171,-210],[-218,-172],[-222,-128],1.45],
    ['南門內街',[-19,79],[1,68],[32,24],2.3]
  ],[
    ['長桌街',[0,0],[50,13],[104,-3],[123,-38],[83,-67],[42,-28],2.3],
    ['樹梢院',[104,-3],[143,35],[174,1],[152,-56],[123,-38],1.6],
    ['借籃巷',[42,-28],[25,-54],[79,-92],[134,-103],[152,-56],1.4],
    ['草檐',[0,0],[7,37],[55,42],[104,-3],1.6]
  ],[
    ['西根老街',[0,0],[-33,-43],[-93,-69],[-79,-120],[-25,-138],[16,-86],[0,0],2.4],
    ['林工街',[0,0],[60,-13],[94,-54],[90,-103],[16,-86],2.15],
    ['水腳巷',[60,-13],[123,0],[162,-48],[109,-83],[90,-103],1.55],
    ['釘木巷',[16,-86],[-33,-43],1.45],
    ['舊樹園',[-93,-69],[-137,-97],[-112,-140],[-79,-120],1.45],
    ['木屐坡',[0,0],[-2,45],[37,80],[70,35],1.55]
  ],[
    ['高街廣場',[0,0],[-57,-12],[-71,-45],[-28,-90],[36,-84],[43,-35],[29,0],3.2],
    ['織毯巷',[-28,-90],[11,-135],[80,-121],[107,-64],[43,-35],1.95],
    ['西看臺',[-57,-12],[-127,-43],[-134,12],[-91,59],[-49,41],[-57,-12],2.1],
    ['皮匠街',[-91,59],[-61,102],[-27,74],[-49,41],[9,45],1.55],
    ['茶坊巷',[0,0],[-18,-46],[-28,-90],1.6]
  ],[
    ['風鈴街',[0,0],[51,-21],[87,-75],[52,-129],[-14,-107],[-41,-49],[-31,-9],2.4],
    ['琉璃巷',[-41,-49],[-91,-70],[-74,-127],[-14,-107],1.75],
    ['竹骨街',[16,45],[73,39],[118,7],[122,-44],[87,-75],2.05],
    ['金鈴巷',[0,0],[4,-52],[41,-76],[87,-75],1.7],
    ['拂雨巷',[51,-21],[73,39],1.55],
    ['弦索巷',[-68,-19],[-91,39],[-39,53],[6,21],1.65],
    ['南剪巷',[-91,39],[-95,89],[-54,115],[-39,53],1.55]
  ],[
    ['托運街',[0,0],[-51,-12],[-109,-39],[-152,-13],[-136,24],[-73,24],[0,0],2.8],
    ['倉棧巷',[-109,-39],[-96,-67],[-113,-64],[-152,-13],2],
    ['行李街',[22,0],[73,-5],[131,9],[139,55],[91,73],[54,30],[22,0],2.2],
    ['晨星巷',[54,30],[67,89],[97,117],[122,65],1.6]
  ]
]
// #407 的八棵巨木，從 market/links.mjs 的局部樹幹另加板根和樹冠下方空間。
export const roots=[[-21,-11,3.7],[24.7,16.45,4.1],[-12,27,3.2],[11,26,2.3],[-9,123,2.1],[10,140,2.9],[13,114,2.3],[-13,152,3.7]]
  .map(([x,n,r])=>({x:6.97+x,z:961.82-n,r:r*3.3+1.5}))
const primary=['forge','home','root','hill','easttown','station']
const frontage=[['L017','L018','L007','L035','L033','L029'],['L037'],['L018','L019'],['L033','L034'],['L034','L035'],['L007','L008']]
const uses=[
  ['shop','inn','forge','shop','house','shop','diner'],
  ['house','house','house','house','shop','house','diner'],
  ['store','forge','house','house','store','shop'],
  ['shop','guild','shop','inn','house','diner'],
  ['house','shop','bell','house','bell','shop'],
  ['store','inn','store','shop','forge','shop']
]
const halls=[
  ['forge','forge','修具工坊'],['inn','inn','守橋旅店'],['forge','guild','公會招募所'],
  ['home','bakery','長桌麵包坊'],['root','store','西根木料行'],['hill','guild','高街會館'],
  ['easttown','bell','風鈴工房'],['station','diner','車站食堂'],['gate','shop','結晶鋪']
]
const dist=(x,z,b)=>Math.hypot(x-b.x,z-b.z)
const near=(line,x,z)=>{
  const t=Math.min(line.len,Math.max(0,(x-line.x)*line.u+(z-line.z)*line.v))
  return Math.hypot(x-line.x-t*line.u,z-line.z-t*line.v)
}
function road(peak,name,points,width,main=false){
  const segments=[]
  let length=0
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i],len=Math.hypot(X-x,Z-z)
    if(len<.01)continue
    segments.push({peak,name,x,z,u:(X-x)/len,v:(Z-z)/len,width,len,start:length})
    length+=len
  }
  return {peak,name,main,segments,length}
}
export function planCity(ctx){
  const rnd=ctx.rng(325001),pick=a=>a[Math.floor(rnd()*a.length)],range=(a,b)=>a+rnd()*(b-a)
  const streets=[],lanesFlat=[],buildings=[],peaks=ctx.atlas.peaks.slice(0,6)
  const reserve={view:25,garden:25,gate:25,wheel:25,forge:10,home:14,station:25,root:25,hill:25,easttown:25}
  const plazas=Object.entries(reserve).map(([key,r])=>{const [x,,z]=ctx.nodes.get(key);return {x,z,r}})
  const [roads,signs,transit,water]=['roads','signs','transit','water'].map(k=>ctx.features.get(k))
  for(const [i,{id,xyz:[x,,z]}] of peaks.entries()){
    for(const [name,...pts] of lanes[i]){
      const width=pts.pop(),l=road(id,name,pts.map(([u,v])=>[u+x,v+z]),width)
      streets.push(l);lanesFlat.push(...l.segments)
    }
    for(const name of frontage[i]){
      const {width,points}=ctx.roads.find(r=>r.id===name)
      streets.push(road(id,name,points.map(([x,,z])=>[x,z]),width/2,true))
    }
  }
  const candidates=[]
  function add(i,x,z,w,d,dx,dz,street,seed){
    const {id,xyz,terraceRadius}=peaks[i],r=Math.hypot(w,d)/2,D=Math.hypot(x-xyz[0],z-xyz[2])
    if(D+r>=terraceRadius||plazas.some(p=>dist(x,z,p)<p.r+r))return
    if(Math.abs(x-6.97)<(z>916?20:10)+r&&z+r>790&&z-r<1008)return
    if(roots.some(t=>dist(x,z,t)<t.r+r)||z>920-r&&z<955+r&&x>59&&x<225)return
    if(signs?.occupied(x,z,r+2)||transit?.occupied(x,z,r+1))return
    const route=roads.nearest(x,z)
    if(route.distance<route.width/2+r+1.2)return
    if(lanesFlat.some(l=>l.peak===id&&near(l,x,z)<r+l.width+.53))return
    const heights=[]
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const X=x+j*w*.5*dz+k*d*.5*dx,Z=z-j*w*.5*dx+k*d*.5*dz
      if(water?.sample(X,Z)?.depth>0)return
      heights.push(ctx.height(X,Z))
    }
    const top=Math.max(...heights),bot=Math.min(...heights)
    const front=ctx.height(x+dx*(d/2+1.8),z+dz*(d/2+1.8))
    if(top-bot>2.75||top-front>1.25||front-top>.2)return
    candidates.push({peak:id,street,x,z,w,d,r,dx,dz,top,bot,front,seed,i,D})
  }
  for(const [i,key] of primary.entries()){
    for(const p of lots[key].sites){
      // 自動放樣原向優先，在路肩不足處稍微向後退。
      for(const step of [0,1.8,3.6])add(i,p.x-step*p.dx,p.z-step*p.dz,p.w+1,p.d+1,p.dx,p.dz,key,p.id)
    }
  }
  for(const {peak,name,main,segments,length} of streets){
    const i=Number(peak.slice(-1))-1
    for(const side of [-1,1]){
      for(let t=range(4,12);t<length;t+=range(5.5,8.5)){
        const seg=segments.find(l=>l.start+l.len>=t)
        if(!seg)break
        const {x,z,u,v,width,start}=seg
        const a=range(-.115,.115),dx=(v*Math.cos(a)+u*Math.sin(a))*side,dz=(v*Math.sin(a)-u*Math.cos(a))*side
        const w=(i===0||i===3||i===5)&&rnd()<.25?range(13,18.2):range(6.5,11.5),d=range(6.4,10.4),gap=(i===1||i===2)?range(1.2,6.6):range(.7,3.1)
        const set=width+Math.hypot(w,d)/2+gap+(main?1:0)
        add(i,x+u*(t-start)-set*dx,z+v*(t-start)-set*dz,w,d,dx,dz,name)
      }
    }
  }
  function vacant(b){
    return buildings.every(p=>{
      const distance=dist(b.x,b.z,p)
      if(distance>p.r+b.r+2)return true
      if(b.i!==0&&b.i!==3&&b.i!==5||p.open||b.open)return false
      // 商街以定向屋簷留縫，讓並列街屋共用路肩。
      const du=Math.abs(b.dx*p.dx+b.dz*p.dz),dv=Math.abs(b.dx*p.dz-b.dz*p.dx)
      return Math.abs((p.x-b.x)*b.dz-(p.z-b.z)*b.dx)>(b.w+p.w*du+p.d*dv)/2+2.27
    })
  }
  function accept(b,role,name){
    const open=!!name
    const n=open?(role==='forge'||role==='store'?1:role==='inn'||role==='guild'?3:2):pick(b.i===1||b.D>119?[1,1,2,2]:b.i===0?[2,2,2,3,3,3]:[1,2,2,2,3])
    buildings.push({...b,role,name:name??'',open,n,h:(open?4.35:range(3.1,3.65))+(n-1)*2.95,
      id:b.seed??'city-'+(buildings.length+1),variant:Math.floor(100000*rnd())})
  }
  for(const [key,role,name] of halls){
    const [x,,z]=ctx.nodes.get(key)
    const ranked=candidates.filter(b=>b.w>=8.8&&b.w<=12.6&&b.d>=7.6&&b.top-b.bot<.54&&b.top-b.front<.42&&dist(x,z,b)<115&&vacant(b))
    ranked.sort((a,b)=>dist(x,z,a)-dist(x,z,b)-2*(a.w-b.w)+8*(a.top-a.bot-b.top+b.bot))
    if(!ranked.length)throw Error('主城公共空間缺址 '+name)
    accept(ranked[0],role,name)
  }
  const usedSeeds=new Set()
  for(const b of candidates){
    if(b.seed&&usedSeeds.has(b.seed)||!vacant(b))continue
    if(!b.seed&&rnd()<(b.i===1?.38:b.D>115?.19:b.i===0?.02:.065))continue
    if(b.seed)usedSeeds.add(b.seed)
    accept(b,b.D>143&&rnd()<.6?'house':pick(uses[b.i]))
  }
  // 保留舊路標所在位置。最後幾公尺改成偏斜喇叭口，支街屋列不隨路燈移動。
  for(const [name,shift] of [['南麵街',3.61],['南門內街',4.36]]){
    const i=lanesFlat.findLastIndex(l=>l.name===name),old=lanesFlat[i]
    const {x,z,u,v,len,width}=old
    const route=road(old.peak,name,[
      [x,z],[x+u*(len-19),z+v*(len-19)],
      [x+u*(len-9)+shift*v,z+v*(len-9)-shift*u],
      [x+u*len+shift*v,z+v*len-shift*u]
    ],width)
    lanesFlat.splice(i,1,...route.segments)
  }
  // 門前接回實際支路或幹道邊緣。保留主路及住宅橋的高度優先。
  for(const b of buildings){
    const {dx:u,dz:v}=b
    let len=0
    for(let d=b.d/2+.5;d<b.d/2+13;d+=.32){
      const x=b.x+u*d,z=b.z+v*d
      if(buildings.some(p=>p!==b&&dist(x,z,p)<p.r+.35))break
      const path=roads.nearest(x,z)
      if(path.distance<=path.width/2+.07||lanesFlat.some(l=>l.peak===b.peak&&near(l,x,z)<l.width)){
        len=d-b.d/2
        break
      }
    }
    if(len>0)b.apron={x:b.x+u*b.d/2,z:b.z+v*b.d/2,u,v,width:b.open?2.2:b.role==='house'?.77:1.23,len,name:b.street,peak:b.peak,apron:true}
  }
  return {buildings,lanes:lanesFlat}
}
