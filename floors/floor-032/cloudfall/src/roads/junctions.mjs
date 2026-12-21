// AI 協助，原版已由層主審閱。把多段路的矩形端頭改為一塊依各路口斷面生成的鋪地。
// 只取地表端點，晨市和橋板仍由原模組持有；塔門的交接面止於石檻。
import {at,lerp} from './align.mjs'
import {SLAB,ROCK,SETTS,EARTH} from './masonry.mjs'
const streets=new Set(['view','yard','home','hill','easttown','forge','garden','east'])
const crossings=new Set(['root','bridge','mine','wheel','look','fish','camp','woods','farm'])
const lanes=new Set(['pine','ridge','west','pass','bend'])
// 各聚落工法沿用附近支路色調。第二欄為邊石色，第三欄為敷設角度。
const local={
  east:[SLAB,0xb6b09d,0x637577,0],
  yard:[SLAB,0xc3ad8e,0x88735e,.24],
  bridge:[SETTS,0xae977c,0x79634b,0],
  look:[SLAB,0xb1a490,0x807767,0],
  mine:[SETTS,0xa29a8f,0x766b5b,0],
  camp:[EARTH,0xad9063,0x89765f,.2],
  farm:[EARTH,0xb49669,0x907459,0],
  woods:[SETTS,0xbea381,0x806951,.78],
  fish:[SETTS,0xa89d89,0x776f64,-.67],
  wheel:[SETTS,0xb3a48d,0x8d7962,.24],
}
const TAU=Math.PI*2
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
function hull(points){
  // 岔口很窄時，兩條路在同一側並肩進入。保留外側共用邊，避免內緣折返。
  const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
  const strip=q=>{
    const edge=[]
    for(const p of q){
      while(edge.length>=2&&cross(edge.at(-2),edge.at(-1),p)<1e-6)edge.pop()
      edge.push(p)
    }
    edge.pop()
    return edge
  }
  points.sort((a,b)=>a[0]-b[0]||a[2]-b[2])
  return [...strip(points),...strip(points.reverse())]
}
function entrances(lines){
  const nodes=new Map()
  for(const line of lines)for(const end of [false,true]){
    const key=end?line.road.b:line.road.a
    if(!streets.has(key)&&!crossings.has(key)&&!lanes.has(key))continue
    const list=line.sections,s=end?[...list].reverse():list
    const base=s[0]
    let n=0
    // 不越過橋頭、欄杆或通往晨市的原接縫。
    // 漁村兩臂夾角約 12°，直到約 32 m 外兩路內緣才分開。水車兩臂同樣收至分岔。
    const reach=key==='fish'?31.5:key==='wheel'&&line.id!=='L046'?7.5:0
    while((n<(key==='look'?3:2)||Math.abs(s[n].d-base.d)<reach)&&s[n+1]&&!s[n].bridge&&!s[n+1].bridge){
      const l=end?list.length-2-n:n
      list[l].join=key
      n++
    }
    if(!n)continue
    if(!nodes.has(key))nodes.set(key,[])
    nodes.get(key).push({line,base,mouth:s[n]})
  }
  return nodes
}
export function junctions(ctx,lines,index,geom){
  const nodes=entrances(lines)
  for(const [key,arms] of nodes){
    const {x,z}=arms[0].base
    const street=streets.has(key),rural=lanes.has(key),gate=key==='east'
    const y=Math.max(...arms.map(a=>a.base.y))+.022
    const core=[x,y,z]
    const width=Math.max(...arms.map(a=>a.base.w))
    const mouthPoints=[]
    for(const {mouth} of arms){
      for(const sign of [-1,1]){
        const p=at(mouth,mouth.w*sign,.012)
        // 接入口原有坡度。半公分以上的落差以敲邊石收口。
        p[1]=Math.max(p[1],ctx.height(p[0],p[2])+.042,y-.009)
        mouthPoints.push(p)
      }
    }
    const rnd=ctx.rng(3400+arms[0].line.id.charCodeAt(3)*89+key.length)
    const [material,shade,trim,angle]=local[key]??(street?[SLAB,0xb6a58e,0x96826a,0]:rural?[EARTH,0xb59a70,0xa28c65,0]:[SETTS,0xb59d80,0x8b735b,0])
    const basis=arms[0].mouth,turn=gate?0:Math.atan2(basis.z-z,basis.x-x)+angle
    const shiftX=(x*.913+z*.28)%511,shiftZ=(z*.621-x*.73)%511
    const ct=Math.cos(turn),st=Math.sin(turn)
    const uv=([X,,Z])=>[(Z-z)*ct-(X-x)*st+shiftX,(X-x)*ct+(Z-z)*st+shiftZ]
    if(gate){
      // tower/basin.mjs 東門門廊的外緣 x = 75 + 28.7 / 2。
      mouthPoints.push([89.35,.051,-4.96],[89.35,.051,4.96])
    }else{
      const radius=width+(rural?.16:key==='garden'?.07:street?.55:1.08)
      for(let i=0;i<24;i++){
        const t=TAU*i/24+turn,r=radius+.06*Math.sin(3*t)+.07*rnd()
        mouthPoints.push([x+Math.cos(t)*r,y-.008,z+Math.sin(t)*r])
      }
    }
    const outline=hull(mouthPoints)
    const border=gate?.32:rural?.165:street?.34:key==='farm'?.46:.31
    // 長形的漁村岔口沿邊線法向擴展，避免長邊中段的放坡被壓成直牆。
    function offset(p,size){
      if(key!=='fish')return mix(p,core,-size/Math.hypot(p[0]-x,p[2]-z))
      const i=outline.indexOf(p),n=outline.length
      function normal(a,b){
        const d=Math.hypot(b[0]-a[0],b[2]-a[2])
        return [(b[2]-a[2])/d,(a[0]-b[0])/d]
      }
      const a=normal(outline[(i+n-1)%n],p),b=normal(p,outline[(i+1)%n])
      const d=size/(1+a[0]*b[0]+a[1]*b[1])
      return [p[0]+d*(a[0]+b[0]),p[1],p[2]+d*(a[1]+b[1])]
    }
    const inset=p=>offset(p,-border)
    const apron=p=>{
      if(gate&&p[0]===89.35)return [p[0],-.09,p[2]]
      const v=offset(p,key==='fish'?.83:rural?.57:.37)
      v[1]=Math.min(p[1]-.08,ctx.height(v[0],v[2])-.086)
      return v
    }
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length]
      const c=inset(b),d=inset(a),e=apron(a),f=apron(b)
      geom.triangle(core,c,d,shade,material,uv)
      index.shoulder(core,c,d)
      const length=Math.hypot(b[0]-a[0],b[2]-a[2])
      geom.face(a,b,c,d,trim,rural?ROCK:SLAB,0,.23,.1,length*(street?1.52:2.16),.395)
      index.shoulder(a,b,c);index.shoulder(a,c,d)
      geom.face(a,b,f,e,rural?0x9e875f:0x897963,ROCK,0,0,0,length,.42,.68)
      index.shoulder(a,b,f);index.shoulder(a,f,e)
    }
  }
  return nodes.size
}
