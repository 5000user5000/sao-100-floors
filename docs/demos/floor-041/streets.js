import { lampGlass } from './assets/materials/palette.js'
import { streetFurniture } from './assets/street/courts.js'
import { outlineYards, paveYards } from './yards.js'

// Keep front doors, stoops, shortcuts and the collision raster in the same
// local frame as the house kit. A positive local Z points out to the street.
export function layStreets({kit,ctx,boxes,random,free,streetAt,reserved,elevation,
  mask,streets,size,shade,batch,stops,layout}) {
  const {sin, cos, abs, hypot, PI} = Math
  const {cyl,ball,leaf,cluster} = batch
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
  function parcel(x,z,w,d,a,main,kind) {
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
    // Rows sit deeper in the slope so their steps stay out of the lane.
    const row=kind&4
    const y=Math.max(sill,high-(row?2.55:1.85))+.07
    blockLot(x,z,w,d,a)
    parcels.push({x,z,w,d,a,door,y,low,main,annex:kind===2,...(row && {row:kind})})
  }
  // The plan records every final footprint. Width faces the street and the
  // SVG rotation is the facade angle. Boxes without a kind are the old town.
  function plan() {
    const lots=layout.compose ? layout.compose({boxes,free,streetAt,reserved,occupied,elevation}) : boxes
    for(const [x,z,w,d,degrees,main,kind] of lots)
      if(kind) parcel(x,z,w,d,-degrees*PI/180,main,kind)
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
    layout.regrade(parcels)
    // Foundations only need to reach the levelled plot.
    for (const lot of parcels) {
      const {p}=kit.frame(lot.x,0,lot.z,lot.a)
      lot.low=Math.min(...[-1,0,1].flatMap(u=>[-1,0,1].map(v=>{
        const [X,,Z]=p(u*lot.w/2,0,v*lot.d/2)
        return elevation(X,Z)
      })))
    }
    if (layout.capture) Object.assign(layout.capture,{parcels:parcels.slice(),seed:layout.seed()})
  }
  layout.parcels=parcels.slice()
  // Courtyards and paths belong to the ground itself, so they follow every
  // grade. An offline build outlines them here for the baked ground lines.
  const courts=layout.capture ? layout.capture.courts=document.createElement('canvas').getContext('2d') : null
  if (courts) {
    courts.canvas.width=courts.canvas.height=2*size
    courts.setTransform(8,0,0,8,1920,1760)
    courts.lineCap='round'
    outlineYards(courts,parcels)
  }
  paveYards({ctx,size,...layout})
  for(const {x,z,w,d,a,door} of parcels) {
    const {p}=kit.frame(x,0,z,a)
    courts?.save()
    courts?.translate(x,z);courts?.rotate(-a)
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
      courts?.fillRect(side*width+(side<0?-gap:0),-depth-.22,gap,d+fore+.22)
      raster(X,Z,gap,d,a,k=>{streets[k]=1})
    }
    courts?.fillRect(-width-.75,-depth-.6,w+1.5,d+fore+.6)
    if(access) {
      const {u,v}=access
      if (courts) {
        courts.lineWidth=1.8
        courts.beginPath();courts.moveTo(door,depth);courts.lineTo(u,depth+v);courts.stroke()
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
    courts?.restore()
    shade(x,z,w,d,-a)
    const [mx,,mz]=p(0,0,fore/2)
    raster(mx,mz,w+1.4,d+fore+.8,a,k=>{streets[k]=1})
  }
  const bucket=({x,z})=>Math.floor(x/44)+16*Math.floor(z/44)
  kit.flush()
  kit.facades(layout.saved,layout.capture)
  // The random stream chooses the floors and colours of every house in turn.
  // Start it at one fixed point and draw the island hamlets last, so new lots
  // there leave the finished districts as they are.
  for(let i=0;i<535;i++) random()
  const island=lot=>lot.row && lot.z>76 ? 1 : 0
  let previous
  for(const lot of parcels.sort((a,b)=>island(a)-island(b) || bucket(a)-bucket(b))) {
    if(previous!==undefined && bucket(lot)!==previous)kit.flush()
    previous=bucket(lot)
    const {x,z,w,d,a,y,door,low,main,annex,row}=lot
    const floors=main?3:island(lot)?1+Number(random()<.55):row?(z>-50?1:2)+Number(random()<(z>-50?.78:.45))+Number(random()<.16):annex?(random()<.48?1:2):w<4.5?1:2+Number(random()<.34)
    const {p,block}=kit.frame(x,y,z,a)
    block(stone,0,(low-y)/2-.22,0,w+.02,y-low+.6,d+.02)
    kit.house(x,y,z,w,d,floors,a,true,row)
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
        ball(lampGlass(0xffedac),X,y+2.91,Z,.176,.27,.176)
        cyl(X,y+3.17,Z,.21,.09,iron)
      }
    }
  }
  return {signs,houses:parcels.length, infill:parcels.filter(lot=>lot.annex).length, rows:parcels.filter(lot=>lot.row).length, courts:gardens.length, lamps}
}
