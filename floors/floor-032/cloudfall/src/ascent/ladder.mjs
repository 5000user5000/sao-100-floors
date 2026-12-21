// AI 協作，原版已由層主審閱。固定攀索不覆寫地形、相機或人物可走面。
import {lathe,offset,vec} from './lathe.mjs'
import {WOOD,HEMP,BRASS,LINEN} from './surface.mjs'

export const stride=.36,span=36*stride
const up=vec(0,1,0),timber=[0xc18a57,0xb0784d,0xbc814d,0xcc955f,0xbc8b60,0xb77e52]
const copper=0xd28a50,dark=0x665246,hemp=0xe6bc78
const point=(line,s,side=0)=>vec(...line.at(s,side))

// 沿局部索面法向打入岩面。陡壁上直接向下會產生數公尺長的懸空支柱。
export function pinDepth(p,normal,height){
  for(let d=.02;d<=.49;d+=.02){
    if(p.y-normal.y*d<=height(p.x-normal.x*d,p.z-normal.z*d))return d
  }
  return Infinity
}

// 側向接近時讓出路線。共線上任何一條山路通過時，這一側只留低錨。
export function approaches(routes){
  const paths=new Map()
  for(const {points,climbs} of routes)for(const {from,to,reverse,track} of climbs){
    if(!paths.has(track))paths.set(track,[[],[]])
    const ends=paths.get(track)
    if(from>0)ends[reverse?1:0].push(points[from-1])
    if(to+1<points.length)ends[reverse?0:1].push(points[to+1])
  }
  return paths
}
export function clearance(p,start,paths){
  let gap=Infinity
  for(const end of paths){
    const dx=end[0]-start[0],dz=end[2]-start[2],x=p.x-start[0],z=p.z-start[2]
    const f=Math.min(1,Math.max(0,(x*dx+z*dz)/Math.max(1e-9,dx*dx+dz*dz)))
    gap=Math.min(gap,Math.hypot(x-dx*f,z-dz*f))
  }
  return gap
}

// 高柱只保留可通行的一側或兩側。銅箍、繩結、矮錨不另設碰撞。
export function anchor(height,line,paths,lower,sign){
  const p=point(line,lower?0:line.length,.62*sign)
  if(clearance(p,lower?line.a:line.b,paths[lower?0:1])<.5)return null
  const ground=height(p.x,p.z),top=Math.max(ground,p.y)+(sign>0?.74:.57)
  return {id:'ascent-'+line.id+'-'+(lower?'low':'high')+'-'+(sign<0?'left':'right'),
    p,ground,top,radius:.093}
}

export function ladder(ctx,line,part,near,paths){
  const {height}=ctx,{bar,ring,finish}=lathe()
  const lo=part*span,hi=Math.min(line.length,(part+1)*span)
  const along=vec(line.ux,0,line.uz),right=vec(-line.uz,0,line.ux)
  function axes(s){
    const a=line.angle(s,.09),c=Math.cos(a),w=Math.sin(a)
    return [vec(line.ux*c,w,line.uz*c),vec(-line.ux*w,c,-line.uz*w)]
  }
  // 全長共用相位，接格之處由相同里程與方向產生完全相同的截面。
  const segments=Math.max(1,Math.ceil((hi-lo)/(near?.09:.18)-1e-7))
  for(const sign of [-1,1]){
    for(let i=0;i<=segments;i++){
      const s=lo+i*(hi-lo)/segments,[,n]=axes(s)
      const p=offset(point(line,s,.38*sign),n,.016)
      ring(p,n,right,.025,.025,8,HEMP,hemp,s/.185,i>0)
    }
  }
  for(let j=part*36;j<(part+1)*36;j++){
    const s=.18+stride*j
    if(s>line.length-.08)break
    const [t,n]=axes(s),center=point(line,s),p=offset(center,n,.009)
    const tint=timber[(j+Math.floor(line.length)+Math.floor(j/4))%timber.length]
    const a=.046+.002*Math.sin(j*3.17+line.length)
    bar(p,right,t,n,-.46,.46,a,.029,near?10:6,WOOD,tint,.94,true)
    const peg=j%10===5&&s<line.length-.85
    if(!near&&!peg)continue
    const depths=peg&&[-1,1].map(sign=>pinDepth(offset(p,right,.38*sign),n,height))
    for(const sign of [-1,1]){
      const q=offset(p,right,.38*sign)
      if(near){
        // 踏條肩部收束，攀索上的繩結留作抓點。
        const mark=offset(p,right,.322*sign)
        bar(mark,right,t,n,-.021,.021,a+.004,.033,8,HEMP,0x824f32,.48,false)
        bar(q,t,n,right,.032,.085,.034,.034,8,HEMP,peg?0xcb6033:0xb88552,.65)
        bar(q,t,n,right,-.07,-.035,.031,.031,8,HEMP,0x98603b,.42)
      }
      if(!peg)continue
      const depth=depths[sign>0?1:0]
      // 斜跨坡面時，長懸臂改為只固定貼岩一側。兩側銅扣仍將踏木鎖在繩上。
      if(Number.isFinite(depth)&&(depth<=.27||depth===Math.min(...depths))){
        bar(q,n,right,t,-depth-.11,.043,.029,.029,6,BRASS,dark)
        if(near)bar(q,n,right,t,-depth-.06,-depth+.039,.087,.087,8,BRASS,0x806453,1,true,.72)
      }
      bar(q,n,right,t,.023,.064,.044,.044,8,BRASS,copper,1,true,.72)
      if(near)bar(q,n,right,t,.058,.073,.018,.018,6,BRASS,dark)
    }
  }

  function end(s,lower){
    for(const sign of [-1,1]){
      const foot=point(line,s,.38*sign)
      const base=height(foot.x,foot.z)-foot.y
      bar(foot,up,right,along,base-.135,.019,.041,.041,8,BRASS,dark)
      bar(foot,up,right,along,-.022,.044,.052,.052,8,BRASS,copper,1,true,.82)
      if(near)bar(foot,up,right,along,.036,.054,.021,.021,6,BRASS,dark)
      const core=anchor(height,line,paths,lower,sign)
      if(!core)continue
      const {p,ground:h,top,radius}=core
      const pole=(from,to,r,tex,tint,len=1,tip=1)=>bar(p,up,right,along,from-p.y,to-p.y,r,r,near?12:8,tex,tint,len,true,tip)
      pole(h-.22,top,radius,WOOD,0x885136,1.34,.91)
      pole(h-.13,h+.11,.103,BRASS,dark)
      pole(top-.303,top-.094,.094,LINEN,0xffffff,lower?1:-1)
      pole(top-.088,top-.022,.098,BRASS,copper)
      pole(top-.023,top+.035,.099,BRASS,dark,1,.68)
      if(near) {
        pole(top+.034,top+.051,.061,BRASS,copper,1,.63)
        pole(top-.327,top-.297,.096,BRASS,copper)
      }
      const hand=offset(p,up,top-p.y-.412)
      const axis=hand.clone().sub(foot).normalize()
      bar(foot,axis,along,vec().crossVectors(axis,along),-.012,foot.distanceTo(hand),.025,.025,8,HEMP,hemp,2.75)
      pole(hand.y-.05,hand.y+.051,.101,HEMP,0xd6a462,1.5)
      if(near) {
        pole(hand.y-.012,hand.y+.009,.105,HEMP,0xa26038,.26)
        pole(hand.y-.061,hand.y-.041,.105,BRASS,dark)
      }
    }
  }
  if(!part)end(0,true)
  if(hi===line.length)end(hi,false)
  return finish()
}
