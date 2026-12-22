import { streetFurniture } from './assets/street/courts.js'

// Keep front doors, stoops, shortcuts and the collision raster in the same
// local frame as the house kit. A positive local Z points out to the street.
export function layStreets({kit,ctx,boxes,random,free,streetAt,reserved,elevation,
  mask,streets,size,shade,batch,stops,layout}) {
  const {sin, cos, abs, hypot, PI} = Math
  const {box,cyl,ball,leaf,cluster,rod} = batch
  const chalk=0xffefd7, stone=0xd3b391, teal=0x1b5662, iron=0x243f51, gold=0xe2a448
  const {sign}=streetFurniture(kit,batch)
  const parcels = [], gardens = []
  let signs=0
  const cell = (x,z) => Math.floor((z+220)*4)*size+Math.floor((x+240)*4)
  const nearStop = (x,z,r) => stops.some(([,u,v]) => (x-u)**2+(z-v)**2 < (r+.72)**2)
  function occupied(x,z,r) {
    return reserved(x,z,r) || nearStop(x,z,r) ||
      (x>-65-r && x<76+r && z>-54-r && z<55+r) ||
      (z>60-r && z<102+r && x>-40-r && x<59+r) ||
      (abs(x+75)<15+r && abs(z+14.8)<r+1) ||
      abs(x)+r>239.5 || z-r < -219 || z+r > 259
  }
  function raster(x,z,w,d,a,paint) {
    const s=sin(a), c=cos(a), r=hypot(w,d)*.5+.26
    for(let j=Math.floor((z+220-r)*4);j<(z+220+r)*4;j++) {
      for(let i=Math.floor((x+240-r)*4);i<(x+240+r)*4;i++) {
        const u=(i+.5)/4-240-x, v=(j+.5)/4-220-z
        if(abs(u*c-v*s)<w/2 && abs(v*c+u*s)<d/2) paint(j*size+i)
      }
    }
  }
  function blockLot(x,z,w,d,a) {
    raster(x,z,w+.37,d+.37,a,k=>{mask[k]=0})
  }
  // A few plots touch an oblique road. Test the complete front and corners
  // so moving a house closer will not close a passage on its other side.
  function fits(x,z,w,d,a,clear) {
    const s=sin(a), c=cos(a), r=hypot(w,d)/2
    if(occupied(x,z,r+.24) || !free(x,z)) return false
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const u=i*(w/4+clear*.5), v=j*(d/4+clear*.5)
      const X=x+u*c+v*s, Z=z+v*c-u*s
      if (!free(X,Z) || streetAt(X,Z)) return false
    }
    return true
  }
  function frontage(x,z,w,d,rotation) {
    let best
    for(let side=0;side<4;side++) {
      const a=side*PI/2-rotation, W=side%2?d:w, D=side%2?w:d
      const s=sin(a), c=cos(a)
      for(const offset of [0,-.35,.35,-.75,.75]) {
        for(let t=.25; t<24 && t<(best?.score??25); t+=.5) {
          const u=offset*t, v=D/2+t
          const X=x+u*c+v*s, Z=z+v*c-u*s
          if (streetAt(X,Z)) {
            const score=t*(1+abs(offset))+.45*abs(elevation(x,z)-elevation(X,Z))
            if(!best || score<best.score) best={a,w:W,d:D,t,offset,score}
            break
          }
          if (!free(X,Z)) break
        }
      }
    }
    return best
  }
  function parcel(x,z,w,d,a,main,annex) {
    const e=kit.frame(x,0,z,a)
    const bays=Math.max(2,Math.floor(w/2.26))
    const door=bays%2?0:w/(2*bays)
    const [fx,,fz]=e.p(door,0,d/2+.42)
    const sill=elevation(fx,fz)
    let low=sill,high=sill
    for(const u of [-w/2,w/2]) for(const v of [-d/2,d/2]) {
      const [X,,Z]=e.p(u,0,v), h=elevation(X,Z)
      low=Math.min(low,h);high=Math.max(high,h)
    }
    if(high-low>4.4 || high-sill>2.8) return
    const y=Math.max(sill,high-1.85)+.07
    blockLot(x,z,w,d,a)
    parcels.push({x,z,w,d,a,door,y,low,main,annex})
    return true
  }
  function plan() {
    // Give named buildings first choice, then close gaps in established blocks.
    for(const [X,Z,W,D,ang,main] of boxes.sort((a,b)=>Number(b[5])-Number(a[5]))) {
      if (occupied(X,Z,.75) || !free(X,Z)) continue
      const facing=frontage(X,Z,W,D,ang*PI/180)
      if(!facing) continue
      const {a,w,d,t,offset}=facing
      const setBack=main?2.4:1.05+random()*1.65
      for(let shift=Math.max(0,Math.min(main?1.2:6.5,t-setBack));shift>=0;shift=Math.max(0,shift-.5)) {
        const x=X+sin(a)*shift+cos(a)*shift*offset, z=Z+cos(a)*shift-sin(a)*shift*offset
        if(fits(x,z,w,d,a,.45) && parcel(x,z,w,d,a,main,false)) break
        if(!shift) break
      }
    }
    const anchors=parcels.slice()
    for(const lot of anchors) {
      const {x,z,w,d,a}=lot
      if(z>152 || z < -165 || x < -200 || x < -96 && z < -42) continue
      const gap=random()<.56?1.22:2.9
      for(const side of [1,-1]) {
        const width=4.15+random()*1.5,depth=Math.max(3.9,Math.min(5.6,d))
        const u=side*((w+width)/2+gap), v=(d-depth)/2-random()*1.15
        const X=x+cos(a)*u+sin(a)*v,Z=z-sin(a)*u+cos(a)*v
        if(!fits(X,Z,width,depth,a,.74)) continue
        let front=false
        for(let i=depth/2+.5;i<depth/2+6;i+=.5) {
          const U=X+sin(a)*i,V=Z+cos(a)*i
          if(streetAt(U,V)){front=true;break}
          if(!free(U,V))break
        }
        if(front && parcel(X,Z,width,depth,a,false,true)) break
      }
    }
  }
  // Restore the same collision footprints and random sequence as the planner.
  if (layout.saved) {
    for (const lot of layout.saved.parcels) {
      parcels.push(lot)
      blockLot(lot.x,lot.z,lot.w,lot.d,lot.a)
    }
    layout.resume(layout.saved.seed)
  } else {
    plan()
    if (layout.capture) Object.assign(layout.capture,{parcels:parcels.slice(),seed:layout.seed()})
  }
  // Courtyards and paths are painted into the ground itself to follow grades.
  // Only the last few centimetres of each threshold need a physical step.
  ctx.save()
  ctx.globalCompositeOperation='source-atop'
  for(const {x,z,w,d,a,door} of parcels) {
    const {p}=kit.frame(x,0,z,a)
    ctx.save()
    ctx.translate(x,z);ctx.rotate(-a)
    const depth=d/2, width=w/2
    let access
    for(const skew of [0,.35,-.35,.74,-.74,1.4,-1.4]) {
      for(let v=.25;v<18;v+=.4) {
        const u=door+v*skew
        const [X,,Z]=p(u,0,depth+v)
        if(streetAt(X,Z)){
          const length=hypot(u-door,v)
          if(!access||length<access.length) access={u,v,length}
          break
        }
        if (!free(X,Z)) break
      }
    }
    const fore=Math.min(access?.v??2.3,4.6)
    // Continue the paving between adjacent side façades. Test the opposite
    // door-side edge too, so an open field never gets a dead-end strip.
    for (const side of [-1,1]) {
      const sideLot=parcels.find(other=>{
        const dx=other.x-x,dz=other.z-z
        const along=(dx*cos(a)-dz*sin(a))*side, offset=dx*sin(a)+dz*cos(a)
        const gap=along-width-other.w/2
        return gap>.4 && gap<4.3 && abs(offset)<depth && abs(sin(other.a-a))<.19
      })
      if(!sideLot)continue
      const gap=hypot(x-sideLot.x,z-sideLot.z)-width-sideLot.w/2
      const [X,,Z]=p(side*(width+gap/2),0,0)
      if(!free(X,Z)||reserved(X,Z,.7))continue
      ctx.fillStyle='#d4c4aa'
      ctx.fillRect(side*width+(side<0?-gap:0),-depth-.22,gap,d+fore+.22)
      raster(X,Z,gap,d,a,k=>{streets[k]=1})
    }
    ctx.fillStyle='#bda68b'
    ctx.fillRect(-width-.82,-depth-.64,w+1.64,d+fore+.74)
    ctx.fillStyle=random()<.55?'#ead7b8':'#e8ddcb'
    ctx.fillRect(-width-.68,-depth-.5,w+1.36,d+fore+.42)
    if(access) {
      const {u,v}=access
      for(const [tone,width] of [['#c1ab90',2.03],['#f0e2ca',1.73]]) {
        ctx.strokeStyle=tone;ctx.lineWidth=width
        ctx.beginPath();ctx.moveTo(door,depth);ctx.lineTo(u,depth+v);ctx.stroke()
      }
      for(let t=0;t<1;t+=.25/access.length) {
        const [X,,Z]=p(door+(u-door)*t,0,depth+v*t)
        streets[cell(X,Z)]=1
      }
    }
    // Reserve space around the approach for pedestrians and small plantings.
    const [gx,,gz]=p(-width+.45,0,depth+1)
    if (fore>1.35 && !streetAt(gx,gz) && free(gx,gz) && !nearStop(gx,gz,1)) {
      gardens.push({gx,gz,a,width:Math.min(2.55,width+door-1.25),fore})
    }
    ctx.restore()
    shade(x,z,w,d,-a)
    const [mx,,mz]=p(0,0,fore/2)
    raster(mx,mz,w+1.4,d+fore+.8,a,k=>{streets[k]=1})
  }
  ctx.restore()
  const bucket=({x,z})=>Math.floor(x/44)+16*Math.floor(z/44)
  kit.flush()
  kit.facades(layout.saved,layout.capture)
  let previous
  for(const lot of parcels.sort((a,b)=>bucket(a)-bucket(b))) {
    if(previous!==undefined && bucket(lot)!==previous)kit.flush()
    previous=bucket(lot)
    const {x,z,w,d,a,y,door,low,main,annex}=lot
    const floors=main?3:annex?(random()<.48?1:2):w<4.5?1:2+Number(random()<.34)
    const {p,block}=kit.frame(x,y,z,a)
    block(stone,0,(low-y)/2-.22,0,w+.02,y-low+.6,d+.02)
    kit.house(x,y,z,w,d,floors,a,true)
    for(let i=0;i<6;i++) {
      const v=d/2+.52+i*.32
      const [X,,Z]=p(door,0,v)
      if(elevation(X,Z)>=y-i*.16-.01)break
      block(i%2?stone:chalk,door,-.1-i*.16,v,1.9,.22,.38)
    }
    if(!annex && random()<.48) {
      const u=-w/2+.28
      const [X,,Z]=p(u,0,d/2+.64)
      if(free(X,Z) && !nearStop(X,Z,1)) {
        const style=x<-85 && z>-35 ? 0 : z<-72 && x<0 ? 2 : x>93 ? 1 : signs%3
        sign(...p(u,2.31,d/2+.07),a,style)
        signs++
      }
    }
  }
  kit.flush()
  kit.facades()
  let lamps=0
  for(const {gx,gz,a,width,fore} of gardens) {
    if(width<.65 || !free(gx,gz))continue
    const length=Math.min(fore-1,2.3)
    const X=gx+sin(a)*(length-.36), Z=gz+cos(a)*(length-.36)
    if(nearStop(X,Z,1) || !free(X,Z) || reserved(X,Z,.7))continue
    const y=elevation(X,Z)
    if(abs(y-elevation(gx,gz))>.65)continue
    const {block,p}=kit.frame(X,y,Z,a)
    if(random()<.35) {
      cyl(X,y+.25,Z,.32,.75,0xb45433)
      cyl(X,y+.58,Z,.36,.11,0xe59456)
      leaf(0x35804a,X,y+.78,Z,.51,.46,.47)
      cluster('pink',X,y+.94,Z,1.22,.89,a)
      blockLot(X,Z,.58,.58,a)
    } else {
      const [u,,v]=p(width/2,0,0)
      if(!free(u,v) || nearStop(u,v,1)) continue
      block(stone,width/2,0,0,width+.15,1,.42)
      block(chalk,width/2,.51,0,width+.23,.14,.49)
      block(0x56894a,width/2,.69,0,width,.29,.52)
      cluster('rose',...p(width/2,.89,.16),width+.33,.76,a)
      blockLot(u,v,width,.45,a)
      if(random()<.39) {
        lamps++
        if(batch.obj.detail){batch.obj.detail.post(X,y,Z,3.24);continue}
        cyl(X,y+1.56,Z,.063,3.08,iron)
        cyl(X,y+.65,Z,.12,1.05,teal)
        for(const h of [1.21,2.64,3.14])cyl(X,y+h,Z,.14,.07,gold)
        ball(0xffedac,X,y+2.91,Z,.176,.27,.176)
        cyl(X,y+3.17,Z,.21,.09,iron)
      }
    }
  }
  return {signs,houses:parcels.length, infill:parcels.filter(lot=>lot.annex).length, courts:gardens.length, lamps}
}
