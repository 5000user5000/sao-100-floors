import { dressSquares, addCourts } from './courtyards.js'
import { plantYards, dressLawns } from './yards.js'
import { landscape } from './landscape.js'
import { layStreets } from './streets.js'
import { poolHeight, valleyHeight, valleyBlocked, pools, springView } from './valley.js'
import { railLot, railHeight, railBlocked, railWalkY, stations } from './rail.js'

import { landmarkLot, createLandmarkTerrain, buildLandmarks, landmarkStops } from './landmarks.js'
import { districtMaterial, addTerrainTiles } from './paving.js'
import { buildCrossings } from './crossings.js'
import { groundLines } from './ground-lines.js'
import { createRiver, riverWater, dressBanks, riverDistance } from './river.js'
import { createGrading } from './grading.js'
import { dressRoads } from './roadside.js'
import { dressIslands } from './fishing.js'

// Land as 0 to 255, averaged over a little more than a metre.
function softEdge(pixels, size) {
  const count = size * size, wide = new Uint16Array(count), out = new Uint8Array(count)
  const last = size - 1
  for (let j = 0; j < size; j++) {
    const row = j * size
    for (let i = 0; i < size; i++) {
      const a = Math.max(0, i - 2), b = Math.max(0, i - 1), c = Math.min(last, i + 1), d = Math.min(last, i + 2)
      wide[row + i] = pixels[4 * (row + a) + 3] + pixels[4 * (row + b) + 3] + pixels[4 * (row + i) + 3] +
        pixels[4 * (row + c) + 3] + pixels[4 * (row + d) + 3]
    }
  }
  for (let j = 0; j < size; j++) {
    const row = j * size, a = Math.max(0, j - 2) * size, b = Math.max(0, j - 1) * size
    const c = Math.min(last, j + 1) * size, d = Math.min(last, j + 2) * size
    for (let i = 0; i < size; i++)
      out[row + i] = (wide[a + i] + wide[b + i] + wide[row + i] + wide[c + i] + wide[d + i]) / 25
  }
  return out
}

// The planned neighbourhoods around the playable coast. Keep the original
// quay, stairs, ferry, lighthouse, cats and their collision code intact.
export async function addDistricts(T, scene, kit, plant, options) {
  const {stage, pause, capture} = options
  const { ground, boxes, trees, bridges, streetStart } = await options.districtData ?? await (await fetch(new URL('./blockout.json', import.meta.url))).json()
  const saved = await options.prebuilt
  const lines = await groundLines()
  stage('district data')
  const size = 1920
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = size
  const ctx = sheet.getContext('2d')
  ctx.setTransform(4, 0, 0, 4, 960, 880)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.fillStyle = '#a9dce7'
  ctx.fillRect(-240, -220, 480, 480)
  let base
  for(const [index, [d,fill,stroke,width]] of ground.entries()){
    if(index === streetStart) base = ctx.getImageData(0,0,size,size).data
    // Cartographic foam marks must not punch walkable strips into the lake.
    if (stroke === '#f2fffc' || stroke === '#d3f1ec') continue
    if(typeof d==='number'){
      ctx.beginPath();ctx.arc(d,fill,stroke,0,Math.PI*2);ctx.fillStyle=width;ctx.fill()
      continue
    }
    const path=new Path2D(d)
    if(fill!=='none'){ctx.fillStyle=fill;ctx.fill(path)}
    if(stroke!=='none' && width){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path)}
  }

  // Cut out the detailed scene. Three short landings splice the plan onto
  // the upper stair, middle lemon terrace and east side of the lookout.
  // World metres. Follow the orchard terraces down to the fishing inlet,
  // then turn both headlands back into the SVG coast below the waterline.
  // Keep the five landing thresholds fixed while varying the bank width.
  const inlets = new Path2D(`
    M-61 -54 V-18 L-65 -16 V-13 Q-61 -11 -61 -6
    C-61 0 -55 1 -57 6 S-64 12 -62 17
    C-60 22 -64 23 -61 28 S-60 34 -65 38
    Q-67 41 -73 42 L-73 55 H76 V35
    Q74 33 76 31 V28 Q72 26 76 24
    V14 Q76 11 72 10 C65 8 73 3 67 0
    Q62 -3 64 -9 Q66 -14 61 -18 V-54 Z
    M-31 65 H48.5 V94.6 H-31 Z`)
  ctx.save()
  ctx.clip(inlets)
  ctx.clearRect(-74,-54,158,150)
  ctx.restore()
  ctx.fillStyle = '#f6d595'
  ctx.fillRect(-3.2, -65, 6.4, 17)
  ctx.fillRect(-3.1, -48, 1.4, 1.6)
  ctx.fillRect(-89, -15.8, 27, 1.95)
  ctx.fillRect(72.5, 28.15, 16.5, 3.55)
  ctx.fillRect(-34, 91, 3.4, 3)
  ctx.fillRect(48.1, 91, 4, 3)

  // Retain the simulated sea between the new islands. Keep lake and stream
  // surfaces inland, but exclude them from the pedestrian mask.
  const image = ctx.getImageData(0, 0, size, size)
  const pixels = image.data
  // Restore channels under the three-dimensional spans. Roads in the
  // master drawing continue through the bridges for cartographic clarity.
  for(const [x,z,u,v] of bridges) {
    const dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
    for(let a=.6;a<len-.6;a+=.16) for(let b=-3.6;b<3.6;b+=.16) {
      const i=Math.floor((240+x+(a*dx-b*dz)/len)*4)
      const j=Math.floor((220+z+(a*dz+b*dx)/len)*4)
      const k=4*(i+size*j)
      if(z<37 || base[k+2]-base[k]>=42) pixels.set(base.subarray(k,k+4),k)
    }
  }
  const roadEdge = lines.raster(0, size)
  const mask = new Uint8Array(size * size)
  const streets = new Uint8Array(size * size)
  // Keep collision independent of the painted road and field colours.
  let seed = 41
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const crops = new Uint8Array(size * size)
  const clamp = t => Math.min(1, Math.max(0, t))
  for (let i = 0; i < mask.length; i++) {
    const k = 4 * i
    const water = pixels[k + 2] - pixels[k] >= 42
    if (water && i >= 4 * 209 * size) pixels[k + 3] = 0
    mask[i] = !water && pixels[k + 3] > 128
    if (!mask[i]) continue
    const r = pixels[k], g = pixels[k + 1], b = pixels[k + 2]
    const u = i % size, v = Math.floor(i / size)
    const road = roadEdge[i]
    streets[i] = road < 0 || r > 248 && g > 220 && !(r === 255 && g === 237 && b === 180)
    // The kerb in paving.js covers the seam, so carry the stone just past it.
    if (road < .3) {
      const tone = .97 + (random() - .5) * .05
      pixels[k] = 214 * tone
      pixels[k + 1] = 197 * tone
      pixels[k + 2] = 170 * tone
      continue
    }
    const grass = g > r && g > b
    // Lay the planned golden roads in warm grey stone. Keep the beach sand.
    if (r > g && g > b && r-b > 50 && !(u < 4*99 && v > 4*288) && !(r===255 && g===237 && b===180)) {
      const light = .3*r + .6*g + .1*b
      pixels[k] = light*.95
      pixels[k + 1] = light*.89
      pixels[k + 2] = light*.86
    }
    const lavender = b > g && b > r && r > 180
    if (r===255 && g===237 && b===180) crops[i] = 4
    if (r===203 && b===223) crops[i] = 1
    if (r===200 && g===217 && b===140) crops[i] = 2
    if (r===163 && g===202 && b===129) crops[i] = 3
    const rows = lavender || crops[i]===2
    let shade = .92 + (random() - .5) * .065
    if (rows) shade *= .81 + .11 * Math.cos((u*.25 + v*.12)*2.51)
    if (grass) shade *= .78 + .06 * Math.sin(u * .11) * Math.sin(v * .07)
    // Sun-bleached drifts vary the wide lawns without changing their road mask.
    const dry = grass ? clamp(.5*(Math.sin(u*.017+1.8*Math.sin(v*.013))+Math.sin(v*.023+u*.007))) : 0
    pixels[k] *= shade * (grass ? .82 + .06*dry : 1)
    pixels[k + 1] *= shade
    pixels[k + 2] *= shade * (grass ? .69 - .14*dry : .91)
  }
  // Round the cells of the shoreline. The ground is cut along the middle of
  // this soft edge and the bank below follows the same line.
  const coast = softEdge(pixels, size)
  const surface = new ImageData(new Uint8ClampedArray(pixels), size, size)
  for (let i = 0; i < coast.length; i++) {
    if (coast[i] === 255) continue
    const k = 4 * i, data = surface.data
    if (!pixels[k+3]) { data[k] = 176; data[k+1] = 158; data[k+2] = 124 }
    data[k+3] = coast[i]
  }
  ctx.putImageData(surface, 0, 0)
  // The uphill verge behind the upper row is visible but not walkable.
  ctx.fillStyle = '#b6c99d'
  ctx.fillRect(-65, -54, 61.8, 6)
  ctx.fillRect(3.2, -54, 56.8, 6)
  const tex = new T.CanvasTexture(sheet)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  // Sample the actual sand-to-sea transition once per raster row. The
  // illustrated margin between the two outlines belongs to the wet sand.
  const shore = new Float32Array(size)
  for(let j=4*(220+74);j<4*(220+179);j++) {
    const row=j*size
    for(let i=4*24;i<4*99;i++){
      if(crops[row+i]!==4)continue
      let end=i
      while(end<4*102 && mask[row+end])end++
      if(end>=4*102 || end-i>4*25)break
      shore[j]=end/4-240
      for(let k=i;k<end;k++)if(!streets[row+k])crops[row+k]=4
      break
    }
  }
  function naturalHeight(x, z) {
    // Match original landing heights in metres, easing into the new hills.
    const north = Math.max(0, -z - 48)
    const ridge = 15.2 * clamp((-z - 10) / 38) + north * .20
    const west = 7.68 * clamp((z + 45) / 29) * clamp((4 - z) / 18)
    const westBlend = clamp((-x - 48) / 14) * clamp((102 + x) / 22)
    const south = 8.2 * clamp(1 - Math.abs(z - 92.5) / 31) * clamp((84 - Math.abs(x)) / 24)
    const island = 7 * clamp(1 - ((x - 171) / 46)**2 - ((z - 132) / 28)**2)
    const east = 1.62 * clamp((x - 67.5) / 5) * clamp((101 - x) / 17) * clamp(1 - Math.max(0, Math.abs(z - 30) - 3) / 12)
    if (x < -141 && z>77 && z<177) {
      // Soft landing for the beach. The low-tide edge follows the cove.
      const j=Math.floor(4*(z+220))
      const edge=shore[j]
      if(!edge || x>edge+2) return 0
      const distance=clamp((x-edge+4.6)/4.6)
      return -1.11*distance*distance*clamp((z-77)/12)*clamp((177-z)/15)
    }
    const cape = 10.8*clamp((x-105)/68)*clamp((z+24)/63)*clamp((90-z)/26)
    const hills = clamp((-z-60)/60)*clamp((86-x)/52)
    const folds = hills*(2.7*Math.sin(x*.046+z*.052)+2.1*Math.cos(z*.084-x*.025))
    const y = Math.max(ridge+folds, west * westBlend, south, island, east, cape)
    return x > 82 && z < -50 ? valleyHeight(x, z, y) : y
  }
  const graded = createLandmarkTerrain(naturalHeight)
  const river = createRiver((x,z) => poolHeight(x,z,railHeight(x,z,graded(x,z))))
  // Each house gets a level plot once its place is known.
  let grade = (x,z,y) => y
  const elevation = (x,z) => grade(x,z,river.height(x,z))
  stage('ground raster')
  await pause()
  const landmarks = buildLandmarks({T,scene,kit,plant,elevation,...options})
  const crossing = buildCrossings(bridges,elevation,kit,options.batch)
  stage('landmarks')
  await pause()
  const terrain = new T.PlaneGeometry(480, 480, 480, 480).rotateX(-Math.PI/2).translate(0, 0, 20)
  const pos = terrain.attributes.position
  const sand = new Uint8Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const x=pos.getX(i), z=pos.getZ(i)
    pos.setY(i,saved ? saved.heights[i] : elevation(x,z))
    if(x<-141 && z>68 && z<184) {
      const row=(z+220)*4, k=row*size+(x+240)*4
      if(crops[k]===4 || (shore[row] && x>=shore[row] && x<=shore[row]+1.5)) sand[i]=1
    }
  }
  terrain.setAttribute('beach',new T.BufferAttribute(sand,1))
  // An offline build learns the plots later and then lays the ground again.
  function regrade(parcels) {
    grade = createGrading(parcels,lines.road,riverDistance)
    if (saved) return
    for (let i = 0; i < pos.count; i++) pos.setY(i,elevation(pos.getX(i),pos.getZ(i)))
    pos.needsUpdate = true
    if (capture) capture.heights = Float32Array.from(sand, (_,i)=>pos.getY(i))
    terrain.computeVertexNormals()
  }
  if (saved) regrade(saved.parcels)
  terrain.computeVertexNormals()
  addTerrainTiles(T,scene,terrain,districtMaterial(T,tex,options.clock,options.noise,options.cityLight,options.twilight,lines.texture))
  riverWater({T,scene,river,clock:options.clock,noise:options.noise,twilight:options.twilight,cityLight:options.cityLight})

  stage('terrain mesh')
  await pause()
  // A narrow, non-playable bluff beyond the map keeps the high plateau
  // from ending in a straight vertical cut below the outer arcade.
  const bank = [], tones = []
  // Draw both southern ends back into the coast instead of cutting them square.
  const taper = z => clamp((bankEnd-z)/18)
  let bankEnd = 200
  function bluff(x,z,nx,nz) {
    const profile = (u, v) => {
      const h = elevation(u,v)
      const reach = 16 + 4*Math.sin(u*.2+v*.17) + 5*Math.cos(u*.08-v*.07)
      // Meadow rolls over the brow, then breaks into ledges down to the sea.
      const crag = k => Math.sin(u*.61+v*.53+k*2.1)+.6*Math.sin(u*1.37-v*1.19+k*3.7)
      return [[0,h-.05],[3,h+.7],[7,h+1.6+.5*crag(0)],[reach*.72,h*.93+.5*crag(1)],
        [reach+.8*crag(2),h*.72+.7*crag(2)],[reach+1.6+.7*crag(3),h*.4+.6*crag(3)],
        [reach+4.6+.9*crag(4),h*.17+.5*crag(4)],[reach+7,-1.7]].map(([out,y])=>[u+nx*out*taper(v),y,v+nz*out*taper(v)])
    }
    const a = profile(x,z), b = profile(x+3*Math.abs(nz),z+3*Math.abs(nx))
    for (let j=0;j<7;j++) {
      bank.push(...a[j],...b[j],...b[j+1],...a[j],...b[j+1],...a[j+1])
      const tint = new T.Color([0x4c6b34,0x4c6b34,0x5a7038,0x77794a,0x9c8d74,0x8b7c68,0x7a6d5e][j]).multiplyScalar(.84+.2*random())
      for (let i=0;i<6;i++) tones.push(tint.r,tint.g,tint.b)
    }
  }
  for (let x=-240; x<240; x+=3) bluff(x,-220,0,-1)
  for (let z=-220; z<200; z+=3) {
    bankEnd = 200
    bluff(-240,z,-1,0)
    bankEnd = 59
    if (z<59) bluff(240,z,1,0)
  }
  // Loose woodland crosses the map edge and hides the change of mesh.
  function brow(x,z,nx,nz) {
    if (random()<.45 || Math.sin(x*.05+z*.071)<-.45) return
    const out=.8+random()*6
    const y=elevation(x,z)+(out<3 ? .23*out : .7+.2*(out-3))
    plant(random()<.72?'oak':random()<.6?'cypress':'cherry',x+nx*out,y-.25,z+nz*out,.5+random()*.5)
  }
  for (let x=-236;x<236;x+=3.1) brow(x,-220,0,-1)
  for (let z=-216;z<172;z+=3.1) {
    brow(-240,z,-1,0)
    if (z<34) brow(240,z,1,0)
  }
  // Close exposed sides of elevated coastlines, including the cut edges of
  // the planning area. Short segments follow the same heights as the surface.
  const sides = bank, colors = tones
  const edge = (x, z, u, v) => {
    const a = [x,elevation(x,z)+.02,z], b = [u,elevation(u,v)+.02,v]
    const c = [u,-1.6,v], d = [x,-1.6,z]
    sides.push(...a,...b,...c,...a,...c,...d)
    const tone = .85 + .15 * random()
    for (const brightness of [1,1,.52,1,.52,.52]) {
      const f = brightness * tone
      colors.push(.54*f,.41*f,.27*f)
    }
  }
  const land = (u,v) => u>=0 && v>=0 && u<size && v<size && pixels[(v*size+u)*4+3] > 128
  const soft = (u,v) => u<0 || v<0 || u>=size || v>=size ? 0 : coast[v*size+u]
  for (let v=-3; v<size; v+=3) for (let u=-3; u<size; u+=3) {
    const corners = [soft(u,v),soft(u+3,v),soft(u+3,v+3),soft(u,v+3)], cuts = []
    if (corners.every(a=>a>127) || corners.every(a=>a<=127)) continue
    for (let k=0;k<4;k++) {
      const a = corners[k], b = corners[(k+1)%4]
      if (a>127 === b>127) continue
      const t = (127.5-a)/(b-a)
      cuts.push([[t,0],[1,t],[1-t,1],[0,1-t]][k].map((w,j)=>((j ? v : u)+.5+3*w)/4-(j ? 220 : 240)))
    }
    for (let k=0;k+1<cuts.length;k+=2) edge(...cuts[k],...cuts[k+1])
  }
  const cliffs = new T.BufferGeometry()
  cliffs.setAttribute('position',new T.Float32BufferAttribute(sides,3))
  cliffs.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cliffs.computeVertexNormals()
  scene.add(new T.Mesh(cliffs,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))

  function free(x, z) {
    if (crossing(x,z) !== null) return true
    if (railBlocked(x,z) || landmarks.blocked(x,z)) return false
    if (x > 100 && z < -50 && valleyBlocked(x, z)) return false
    if (x < -240 || x >= 240 || z < -220 || z >= 260) return false
    return !!mask[Math.floor((z + 220) * 4) * size + Math.floor((x + 240) * 4)]
  }
  function reserved(x,z,r) {
    return (Math.abs(x)<3.4+r && z>-66-r && z<-47+r) || railLot(x,z,r) || landmarkLot(x,z,r) || crossing(x,z,r) !== null ||
      (x>150-r && x<168+r && z>186-r) || Math.hypot(x-116,z-218)<14+r ||
      (Math.abs(x+14)<7+r && z>157-r && z<174+r) ||
      (Math.abs(x-122)<6+r && Math.abs(z+75)<5+r)
  }
  // Back the old retaining walls and close the open sides of the landings.
  options.batch.box(0xc7b89c, 0, 6.5, -49.55, 122, 17.34, 9.9)
  // Carry the two upper terraces out to the hillside. The old rows stopped
  // short of it and left open water between the houses and the retaining wall.
  for (const s of [-1,1]) {
    for (const [inner,z,depth,top] of [[53.9,-39.4,11.2,10.36],[46.9,-28.35,11.1,5.16]]) {
      const width=61-inner, x=s*(61+inner)/2
      options.batch.box(0xcab496,x,(top-3)/2,z,width,top+3,depth)
      options.batch.box(0xf3dfbe,x,top-.08,z,width,.2,depth)
    }
    plant('cypress',s*58.6,10.4,-41.5,.95)
    plant('cherry',s*57.4,10.4,-37.2,.8)
    // A stepped parapet makes the grade change read as the town wall.
    const wallX=s*61.05, gates=[]
    for(let z=-53;z<-18;z+=2) {
      if(s<0 && z>-30.5 && z<-20.5) continue
      const top=elevation(wallX,z-1)+.72
      options.batch.box(0xcab496,wallX,top/2-1.5,z,.62,top+3,2)
      options.batch.box(0xf3dfbe,wallX,top+.05,z,.82,.16,2.04)
      // A lane that meets the wall ends at a garden gate, not a blank face.
      const lane=q=>streetAt(s*62.2,q)
      if(lane(z) && !(lane(z-2) && lane(z+2)) && !gates.some(q=>Math.abs(q-z)<7)) {
        gates.push(z)
        const x=wallX+s*.36, foot=elevation(s*61.8,z)
        for(const side of [-1,1]) {
          options.batch.box(0xcab496,x,foot+.95,z+side*.86,.5,3.1,.42)
          options.batch.box(0xf3dfbe,x,foot+2.56,z+side*.86,.64,.16,.56)
        }
        options.batch.box(0xf3dfbe,x,foot+2.36,z,.46,.3,1.5)
        options.batch.box(0x1b6470,x,foot+1.02,z,.16,2.4,1.34)
        for(const h of [.42,1.82]) options.batch.box(0x243f51,x+s*.1,foot+h,z,.04,.09,1.26)
        options.batch.box(0xe2a448,x+s*.12,foot+1.1,z+.46,.07,.18,.07)
      }
      for(let j=(z+219)*4;j<(z+221)*4;j++) for(let i=-3;i<3;i++)
        mask[j*size+Math.round((wallX+240)*4)+i]=0
    }
  }
  // The rear citrus house stands on a plinth set into the orchard slope.
  for(let j=(220-29.5)*4;j<(220-21.25)*4;j++)
    mask.fill(0,j*size+(240-64.25)*4,j*size+(240-60.5)*4)
  options.batch.box(0xd9c39f, -63.5, 3.1, -14.8, 3, 9.08, 1.95)
  function streetAt(x, z) {
    if (x < -240 || x >= 240 || z < -220 || z >= 260) return false
    return streets[Math.floor((z+220)*4)*size+Math.floor((x+240)*4)]
  }
  function shade(x,z,w,d,angle) {
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.translate(x,z)
    ctx.rotate(angle)
    ctx.fillStyle = 'rgba(61,43,44,.095)'
    for (const r of [.25,.5,.9,1.5]) ctx.fillRect(-w/2-r,-d/2-r,w+2*r,d+2*r)
    ctx.restore()
  }
  const stops = [
      ['山城出口', -2.4, -46], ['千階山城', -4, -98, 2.71, .03], ['檸香田園', -148, -142, .45, .41],
      ['霧泉山谷', 159, -84, -1.83, -.13], ['漁人港', -188, 5, -2.32, .02], ['白岩東岬', 167, 10, 2.95, .19],
      ['月牙海灣', -202, 124, -1.28, .025], ['南岸群島', -14, 92.5], ['白貓島', 136, 145, -.99, .26],
      ...stations,
      ['水車磨坊', 137, -70, 1.24, 0.14], ['翡翠瀑布', 140, -165, -0.83, 0.24], ['霧泉里', ...springView],
      ...landmarkStops,
      ['潮汐眺台',64,37,0,-.12], ['三環燈塔',126.9,213,1.998,.34],
      ['水上別墅',-14,177,0,.02], ['巨魚釣場',-114,73,-.72,0],
      ['白貓橋',82,122,-2.25,.02], ['月牙橋',-136,180,1.78,.02],
    ]
  stage('cliffs')
  await pause()
  seed=4107
  dressSquares(ctx)
  const layout={saved,capture,crops,pixels,lines,regrade,
    compose:options.compose && (tools=>options.compose({...tools,ground,streetStart,crops})),
    seed:()=>seed,resume:value=>{seed=value}}
  const stats=layStreets({kit,ctx,boxes,random,free,streetAt,reserved,elevation,
    mask,streets,size,shade,batch:options.batch,stops,
    layout})
  stage('street buildings')
  await pause()
  stats.yards=plantYards({kit,batch:options.batch,plant,parcels:layout.parcels,
    free,streetAt,reserved,elevation,mask,size,stops,shade})
  function tree(kind,x,z,scale) {
    if (crops[Math.floor((z+220)*4)*size+Math.floor((x+240)*4)]===4) return
    if (x > 100 && z < -50) {
      if (pools.some(([a,b,r]) => Math.hypot(x-a,z-b) < r+3)) return
      if (Math.abs(x-120)<9 && Math.abs(z+75)<10) return
      if (Math.abs(x-154)<11 && Math.abs(z+178)<6) return
    }
    if (stops.some(([,a,b])=>Math.hypot(a-x,b-z)<1.3) || !free(x,z) || streetAt(x,z) || reserved(x,z,2.4*scale)) return
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      if (!free(x+dx,z+dz) || streetAt(x+dx,z+dz)) return
    }
    plant(kind,x,elevation(x,z)-.12,z,scale)
    shade(x,z,scale,scale,0)
    const u = Math.floor((x+240)*4), v = Math.floor((z+220)*4)
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) mask[(v+i)*size+u+j]=0
  }
  for (const [x,z,scale] of trees) {
    const kind = x > 75 && z < -60 ? 'oak' : random() < .4 ? 'cypress' : 'cherry'
    tree(kind,x,z,.78*scale)
  }
  landscape({kit,batch:options.batch,crops,size,pixels,tree,free,mask,
    random,elevation,streetAt,reserved,stops,shade,stats})
  addCourts({kit,batch:options.batch,free,streetAt,elevation,reserved,crops,size,ctx,mask,stops,shade,stats,pixels})
  const plots=new Map(), plot=(x,z)=>Math.floor(x/8)*512+Math.floor(z/8)
  for (const lot of layout.parcels) {
    const r=Math.hypot(lot.w,lot.d)/2+5
    for (let x=Math.floor((lot.x-r)/8);x<=(lot.x+r)/8;x++) for (let z=Math.floor((lot.z-r)/8);z<=(lot.z+r)/8;z++) {
      if (!plots.has(x*512+z)) plots.set(x*512+z,[])
      plots.get(x*512+z).push(lot)
    }
  }
  const nearHouse=(x,z,r)=>!!plots.get(plot(x,z))?.some(lot=>{
    const dx=x-lot.x, dz=z-lot.z, c=Math.cos(lot.a), s=Math.sin(lot.a)
    return Math.abs(dx*c-dz*s)<lot.w/2+r && Math.abs(dx*s+dz*c)<lot.d/2+r
  })
  const roadside=dressRoads({kit,batch:options.batch,ground,streetStart,lines,free,streetAt,reserved,elevation,nearHouse,mask,size,stops,crops})
  Object.assign(stats,roadside)
  Object.assign(stats,dressIslands({kit,batch:options.batch,free,streetAt,reserved,elevation,nearHouse,mask,size,shade}))
  stats.bankRocks=dressBanks({kit,batch:options.batch,river,elevation,plant,
    clear:(x,z,r)=>crossing(x,z,r+.4)===null && lines.road(x,z)>r && !reserved(x,z,r) && !nearHouse(x,z,r+.3)})
  stats.thickets=dressLawns({tree,batch:options.batch,pixels,crops,free,streetAt,reserved,elevation,size,stops})
  // The outer shore scatter skips the harbour to protect its piers.
  // Trace the actual exposed raster here, including the tips of the coves.
  function inletBank(x0,x1,z0,z1,dir) {
    for(let z=z0;z<z1;z+=.85+random()*.75) {
      const v=Math.floor((z+220)*4)
      for(let x=x0;dir*(x1-x)>0;x+=dir*.25) {
        const u=(x+240)*4
        if(!land(u,v) || land(u+dir,v)) continue
        const r=.72+random()*random()*1.05
        const h=elevation(x,z)
        const X=x+dir*r*.69
        if(streetAt(x,z) || reserved(X,z,r)) break
        kit.rock(X,-1.35,z,r,(h+1.45+random()*.45)/r,random()*Math.PI)
        // Loose scree at the waterline gives the bank a human scale.
        for(let n=0;n<2;n++) {
          const small=.2+random()*.34
          kit.rock(X-dir*(r*.8+random()*.9),-.22,z+(random()-.5)*1.5,small,.8+random()*.4,random()*Math.PI)
        }
        for(let i=-Math.ceil(r*4);i<=r*4;i++) for(let j=-Math.ceil(r*4);j<=r*4;j++)
          if(i*i+j*j<16*r*r) mask[(v+j)*size+Math.floor((X+240)*4)+i]=0
        break
      }
    }
  }
  inletBank(-74,-54,-11,42,1)
  inletBank(81,60,-9,14,-1)
  inletBank(80,71,23,27,-1)
  inletBank(80,71,33,40,-1)
  kit.flush()
  stage('landscape')
  return {
    free,
    animate: landmarks.animate,
    texture: tex,
    height(x,z) {
      const deck=crossing(x,z)
      if (deck!==null) return deck
      if (x < -240 || x>=240 || z < -220 || z>=260 ||
          !pixels[4*(Math.floor((z+220)*4)*size+Math.floor((x+240)*4))+3]) return 0
      return landmarks.ground(x,z) ?? railWalkY(x,z,elevation(x,z))
    },
    stops, stats,
  }
}
