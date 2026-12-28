import {cliffStone} from './cliff-stone.js'
// Floor 049 terrain. The height functions are pure (no THREE) so selftest can run them headless.
//
// Coordinates, one unit = one metre:
//   x  metres WEST of stone 1 (the east end, cargo ramp side). Stone n sits at x = (n-1) * stoneGapM,
//      the last stone at x = spec.stoneGapM * (spec.stones - 1) = the west gate. This equals player.metres.
//   z  north is -z, south is +z.
//   y  up; valley floor is 0, ridge crest is depth (480 m, environment.yaml "ridge_crest").
//
// Layout (README "暗夜交易道本身", "白燈窪", "夜梁下"):
//   the 11 m rammed-earth road runs along the NORTH wall foot; the wide floor south of it is scree and open ground.
//   Four 46 m pillars stand at the corners of a rectangle inside stones 4-5 and ring the Whitelamp Hollow settlement.
//
// Why the terrain does not take the noise texture: its detail comes from the pure hash noise below, so the
// mesh vertices and valleyHeight()/surfaceY()/blocked() agree exactly. The texture only dresses the surface in
// the material's shader, which is made separately by makeValleyMaterial.
//
// Fields read from spec: stoneGapM, stones. Optional: depthM (480), seed (49), walkSlope (1.0),
// layby [x...] (centres of the three passing bays), platforms [{x0,x1,z0,z1,y, y1?}] (walkable decks;
// y1 makes a ramp along x), blockers [{x0,x1,z0,z1}], pillars [{x,z,radius?}].

import {trailMap} from "./wilds.js"
import {lowlandHeight,deepWater,crossingHeight,grotto,grottoPath,grottoFloor} from './lowlands.js'
import {court} from './north.js'
import {lake,basinHeight,onJetty,basinBlock} from './basin.js'
import {training, LAYOUT, ridgeZ, crossing} from '../scenes/hollow-layout.js'
const DEPTH_M = 480 // environment.yaml vertical_bands: ridge_crest elevation_m_above_valley
const MID_SLOPE_M = 190 // vertical_bands: mid_slope (north-side shelf, lamp-register station)
import {bed,channel,fade,hitsGrove,stepHeight,canopyShade,bankOffset,roadBends,roadBend} from './ravine.js'
const FLOOR_N = 42 // z of the north wall foot is -FLOOR_N
const FLOOR_S = 290 // z of the south wall foot (open scree floor between)
const ROAD_W = 11 // README: road is 11 m wide
const ROAD_GAP = 3 // road edge to wall foot
const RAMP_LEN = 900 // east cargo ramp, rises from stone 1 outwards to ridge height
const GATE_W = 140 // README: valley is only 140 m wide at the west end
const GATE_C = 28 // gate centre z: spans -42..98, so the north-wall road runs through it
const NORTH_RUN = 430
const SOUTH_RUN = 330
const STONE_OFFSET = ROAD_W / 2 + 1.5 // stones stand on the road's south shoulder

/** Structure heights from README, for the valley-floor builder: do not re-invent these downstream. */
export const STRUCTURE = {
  nightBeamY: 300, // 夜梁 lower edge above the floor
  nightBeamWidth: 28,
  lowBraceY: 40, // 低層斜撐: spider nest where it meets the pillar foot
  ladderCutY: 6, // 檢修梯 sawn off this high above the ground
  pillarDiameter: 46,
  rivetDiameter: 1.9,
}

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t)
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Deterministic lattice value noise, 0..1.
function hash(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function vnoise(x, z, seed) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const u = fx * fx * (3 - 2 * fx)
  const v = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz, seed)
  const b = hash(ix + 1, iz, seed)
  const c = hash(ix, iz + 1, seed)
  const d = hash(ix + 1, iz + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x, z, seed, octaves = 4) {
  let sum = 0
  let amp = 0.5
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x, z, seed + i)
    norm += amp
    x *= 2.03
    z *= 2.03
    amp *= 0.5
  }
  return sum / norm
}

const seedOf = (spec) => spec.seed ?? 49
const depthOf = (spec) => spec.depthM ?? DEPTH_M

/** Length of the road between stone 1 and the last stone: stoneGapM x (stones - 1) = 2800 m for the repo values. */
export const valleyLength = (spec) => spec.stoneGapM * (spec.stones - 1)

const PASS_GAP = 260 // from the last stone to the pass tower's front face: the valley closes up to it
const TOWER_D = 50 // the tower's depth along the road
const TOWER_STOP = 12 // the walkable road ends this far short of the front face

/** The pass tower across the west gate: x of its front face and of its centre, and its depth. The road past the last stone runs up to it. */
export function towerSite(spec) {
  const face = valleyLength(spec) + PASS_GAP
  return { face, gx: face + TOWER_D / 2, gd: TOWER_D }
}

/** Furthest x anyone can stand on: just short of the tower's front face (the caravans' route ends here too). */
export const walkEnd = (spec) => towerSite(spec).face - TOWER_STOP

/** x where the east cargo ramp has climbed to ridge height. README "東端接脊上貨運坡道（貨從轉移門下來的地方）":
 *  Myujen's transfer gate stands here, at the east end of the ridge street (scenes/hollow-layout.js ridgeLots). */
export const rampHeadX = () => -RAMP_LEN

/** Road centre line shared by the caravans, signs and painted wheel tracks. */
// Smooth bends of the freight approach. Keep the flume, span and
// first stone fixed. Generate the wheel marks from the same control points.
const turns=[[-555,95,31],[-432,72,19],[-356,86,42],[-153,74,33],[-84,57,13]]
const baseRoadZ=x=>-(FLOOR_N-ROAD_GAP-ROAD_W/2)+1.4*Math.sin(x/90)
export function roadZ(x) {
  let z=baseRoadZ(x)
  if(x<0)for(const [cx,w,h] of turns)z-=h*(1-smoothstep(0,w,Math.abs(x-cx)))
  return z-roadBend(x)
}
const roadGLSL=roadZ(0).toFixed(3)+' + 1.4*sin(vWorld.x/90.)'+[...turns,...roadBends].map(([cx,w,h])=>
  ' - ('+h+'.)*(1.-smoothstep(0.,'+w+'.,abs(vWorld.x-('+cx+'.))))').join('')

/** Three passing bays (避讓台): road widened on its south side. Positions are mine, README only says "three". */
export function laybySites(spec) {
  const xs = spec.layby ?? [700, 1850, 2500]
  return xs.map((x) => ({ x, length: 40, extra: 7 }))
}
function laybyExtra(x, spec) {
  let e = 0
  for (const l of laybySites(spec)) e = Math.max(e, l.extra * (1 - smoothstep(l.length / 2 - 6, l.length / 2 + 6, Math.abs(x - l.x))))
  return e
}
// Distance-based road mask 0..1 at (x, z): full on the road and its bays, fading over `fade` metres.
function roadMask(x, z, spec, fade) {
  const d = z - roadZ(x)
  const out = d < 0 ? -d - ROAD_W / 2 : d - ROAD_W / 2 - laybyExtra(x, spec)
  return 1 - smoothstep(0, fade, out)
}

/** World rectangle the terrain mesh covers. */
export function terrainBounds(spec) {
  return { x0: -RAMP_LEN - 100, x1: valleyLength(spec) + 450, z0: -(FLOOR_N + NORTH_RUN + 260), z1: FLOOR_S + SOUTH_RUN + 260 }
}

// Wall height as a fraction of depth. North has a shelf at the mid-slope band; south is one steep face
// (the west-cliff scree slope, friction 0.34, is on this side).
// Stagger the two skylines. A wide basin opens beyond the bridge, then
// alternating buttresses lead into the narrow approach to the tower.
function wallProfile(x,z,length) {
  if (z >= -FLOOR_N && z <= 126) return 0
  const lobe=(centre,radius)=>1-smoothstep(0,radius,Math.abs(x-centre))
  const neck=Number.isFinite(length)?smoothstep(length-970,length+45,x):0
  if (z < 0) {
    // Carry the north slope back with the road, tapering into the crest.
    z+=Math.max(0,roadBend(x))*(1-smoothstep(94,264,-z))
    if(z>=-FLOOR_N)return 0
    // The foot and the spring stay put. Beyond them, shorten and lengthen
    // the upper climb to make headlands with deep saddles in between.
    const bend = 64*Math.sin(x/235)+39*Math.sin(x/103+.6)+18*Math.cos(x/48)
    const spur=94*lobe(485,205)-104*lobe(920,318)+71*lobe(1380,160)
      -68*lobe(1750,230)+113*lobe(2140,225)+74*neck
    const run=Math.max(172,NORTH_RUN-1.36*spur-72*Math.tanh(bend/85)
      +35*Math.sin(x/53)+18*Math.cos(x/23))
    const u=(-z-FLOOR_N)/NORTH_RUN*(1+(NORTH_RUN/run-1)*smoothstep(42,196,-z))
    return smoothstep(0, 0.4, u) * (MID_SLOPE_M / DEPTH_M) + smoothstep(0.55, 1, u) * (1 - MID_SLOPE_M / DEPTH_M)
  }
  const bend=51*Math.cos(x/166)+31*Math.sin(x/84)+14*Math.cos(x/38)
  const bay=62*lobe(340,280)-76*lobe(735,185)+106*lobe(1240,365)
    -88*lobe(1670,240)+39*lobe(2000,170)-55*lobe(2410,175)
  // The buttress beyond the settlement must clear the southern steel footing.
  const foot=Math.max(126+154*lobe(1550,118),FLOOR_S+1.4*bay-154*neck)
  if(z<=foot)return 0
  const fold=29*Math.sin(x/47)+16*Math.cos(x/22)+9*Math.sin(x/12)
  const run=Math.max(148,SOUTH_RUN-132*neck-105*lobe(735,190)-84*lobe(1670,210)
    -bend*.8+fold-.35*Math.max(0,bay))
  const u=(z-foot)/run
  return Math.pow(smoothstep(0,1,u),.85)
}

// Pillar centres: x at 1/8 inside stones 4 and 5, z from just off the road side to near the south wall foot.
function pillarCorners(spec) {
  if (spec.pillars) return spec.pillars
  const xe = 3.125 * spec.stoneGapM
  const xw = 3.875 * spec.stoneGapM
  return [{ x: xe, z: 8 }, { x: xw, z: 8 }, { x: xw, z: 248 }, { x: xe, z: 248 }]
}

/**
 * The four 46 m pillars at the corners of a rectangle inside stones 4-5 (x 1200..1600 for the repo values):
 * the settlement sits between them. Order: east-north, west-north, west-south, east-south.
 * footY is the ground height at the foot; heights of the beam, brace and ladder cut are in STRUCTURE.
 * Pillar edges stay at least 9 m clear of the road. spec.pillars overrides the whole list.
 */
export function pillarSites(spec) {
  const r = STRUCTURE.pillarDiameter / 2
  const list = pillarCorners(spec)
  return list.map((p) => ({ x: p.x, z: p.z, radius: p.radius ?? r, footY: valleyHeight(p.x, p.z, spec) }))
}

// 0..1, 1 inside the rectangle the four pillars ring (the settlement flat), used to level the floor there.
function settlementMask(x, z, spec) {
  const ps = pillarCorners(spec)
  const xs = ps.map((p) => p.x)
  const zs = ps.map((p) => p.z)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2
  const hx = (Math.max(...xs) - Math.min(...xs)) / 2
  const hz = (Math.max(...zs) - Math.min(...zs)) / 2
  return 1 - smoothstep(0, 30, Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz))
}

// The gallery, market and two hillside districts share the same paved mesh.
// These breaks are on the 8 x 4 m terrain lattice. Keep the hall frontage,
// gate mouth, market stalls, oil press and loading shed on level ground.
function townRise(x,z){
  const u=x-rampHeadX()-LAYOUT.townLen/2
  const apron=1-smoothstep(664,750,Math.abs(u))
  const gate=smoothstep(-620,-590,u)
  const square=6*gate*Math.min(1,Math.max(0,(z-660)/12))
  const wings=smoothstep(76,214,Math.abs(u))
  const bench=(15+4*Math.sin(u/63))*smoothstep(704,763,z)
    + (9+3*Math.cos(u/47))*smoothstep(762,798,z)
  const crest=16*smoothstep(800,848,z)
  const rise=apron*(square+bench*wings+crest)*(1-smoothstep(866,1010,z))
  const practice=(1-smoothstep(31,63,Math.abs(x-training.x)))*(1-smoothstep(24,46,Math.abs(z-training.z)))
  return rise+(34-rise)*practice
}

// Interpolate on the same diagonal as the renderer, including between terraces.
export function ridgeRise(x,z){
  if(z<=660) return 0
  const a=8*Math.floor(x/8), b=4*Math.floor(z/4)
  const u=(x-a)/8, v=(z-b)/4
  const left=townRise(a,b+4), right=townRise(a+8,b)
  return u+v<=1 ? (1-u-v)*townRise(a,b)+u*right+v*left
    : (u+v-1)*townRise(a+8,b+4)+(1-u)*left+(1-v)*right
}

export function terraceInset(x) {
  const u=x-rampHeadX()-LAYOUT.townLen/2
  return 11*Math.sin(u/77)+5*Math.sin(u/31)+2*Math.sin(u/16)
}

/**
 * Terrain height in metres at (x, z). Pure and deterministic.
 * detail=false leaves out the fbm noise (scree lumps, crag roughness, terrace steps), leaving only the
 * landform; blocked() takes its slope from that, so the walkable edge is a clean line, not a noisy band.
 */
export function valleyHeight(x, z, spec, detail = true) {
  const seed = seedOf(spec)
  const depth = depthOf(spec)
  const prof = wallProfile(x,z,valleyLength(spec))
  const road = roadMask(x, z, spec, 6)
  const flat = Math.max(road, settlementMask(x, z, spec))

  // Floor: gentle swell; the road and the settlement are levelled; scree lumps grow toward the south wall.
  const swell = 2.2 * Math.sin(x / 260) + 1.4 * Math.sin(x / 71 + 2)
  const scree = detail ? (1.6 + 2.6 * smoothstep(60, FLOOR_S, z)) * (fbm(x / 6, z / 6, seed) - 0.5) : 0
  let h = (swell + scree) * (1 - flat) * (1 - prof)

  // Walls: broken crag, rougher mid-face than at foot or crest.
  const rough = prof * (1 - prof) * 4
  h += depth * prof + (detail ? 26 * rough * (fbm(x / 55, z / 55, seed + 7) - 0.5) : 0) + (detail ? 6 * rough * (fbm(x / 13, z / 13, seed + 11) - 0.5) : 0)
  if(detail && rough>0){
    const flank=z<0?smoothstep(145,244,-z):smoothstep(345,438,z)
    const seam=fbm((x+.23*z)/138,z/151,seed+21)
    const ridge=1-Math.abs(2*seam-1)
    h+=flank*rough*(142*(ridge-.68)+55*Math.sin(x/106+z/79))
  }

  // Ridge: terraced flax fields.
  const crest = smoothstep(0.9, 1, prof)
  const t = fbm(x / 140, z / 140, seed + 3) * 5
  const step = Math.floor(t)
  if (detail) h += crest * (4 * (step + smoothstep(0.7, 1, t - step)) - 10)

  // East end: cargo ramp climbs to the ridge. West end: the valley narrows to the 140 m gate, then closes.
  const side=Math.abs(z-baseRoadZ(x))
  const spur=smoothstep(45,365,side)*(98*Math.sin(z/95)+58*Math.cos(x/106+z/71))
  h = Math.max(h, depth * smoothstep(0, RAMP_LEN, -x+spur))
  if(x< -25 && x> -660){
    const verge=Math.abs(z-roadZ(x))
    const grade=depth*smoothstep(0,RAMP_LEN,-x)
    h+=(grade-h)*(1-smoothstep(10,32,verge))
  }
  const L = valleyLength(spec)
  // Round the rear wall around the tower while keeping its 140 m opening.
  if(x>L-580){
    const face=towerSite(spec).face
    const sweep=smoothstep(0,660,face-x)
    const axis=GATE_C+sweep*(31*Math.sin(x/88)+14*Math.sin(x/37))
    const side=z-axis
    // Allow for the sloping toe at the 10 m pass contour.
    const radius=GATE_W/2-6+sweep*(side>0?119:66)
    const distance=Math.hypot(side,Math.max(0,x-face-24)*1.65)
    const fold=21*Math.sin(x/41+z/53)+12*Math.cos(z/26-x/32)+6*Math.sin(z/14)
    const closure=smoothstep(radius,radius+92+fold+95*sweep,distance)*smoothstep(L-580,L-72,x)
    h=Math.max(h,depth*closure+closure*(1-closure)*fold*3)
  }
  if(z>50 && z<290 && x>0 && x<L){
    const bank=smoothstep(50,170,z)*(1-smoothstep(198,290,z))
    const glade=(1-flat)*smoothstep(0,180,x)*(1-smoothstep(L-275,L,x))
    h+=bank*glade*(17+11*Math.sin(x/123+z/99)+7*Math.cos(x/71-z/97))
  }
  // The town sits on a wide shoulder. Blend both ends into the natural
  // contour, keeping the gallery, apron and all existing building lots level.
  const east=rampHeadX(), west=east+LAYOUT.townLen
  const town=smoothstep(east-172,east-32,x)*(1-smoothstep(west+32,west+204,x))
    *smoothstep(374,463,z)*(1-smoothstep(ridgeZ.deckEnd+20,ridgeZ.deckEnd+148,z))
  if(town){
    // Keep the cargo climb, then cut a consistent face for the nineteen benches.
    const inset=terraceInset(x)*(1-smoothstep(574,ridgeZ.edge-8,z))
    const cove=72*Math.sin(x/103)+32*Math.sin(x/46)+16*Math.cos(x/19)
    const shoulder=depth*smoothstep(308,ridgeZ.edge-8,z-inset
      +cove*smoothstep(317,408,z)*(1-smoothstep(408,486,z)))
    const ramp=depth*smoothstep(0,RAMP_LEN,-x)
    h+=(Math.max(shoulder,ramp)-h)*town
  }
  // A single north headland faces the town across the gorge.
  const dx=Math.abs(x-crossing.west)
  if(dx<122 && z<crossing.z+57){
    const dz=crossing.z-z
    const mass=(1-smoothstep(13,115,dx))*Math.min(1,smoothstep(-57,8,dz)/smoothstep(-57,8,0))*(1-smoothstep(86,169,dz))
    h=Math.max(h,mass*(crossing.y-1+38*smoothstep(9,115,dz)))
    const pad=1-smoothstep(1,1.66,Math.hypot(dx/59,(dz-26)/44))
    h+=(crossing.y-.5-h)*pad
  }
  // Broken ridges beyond the playable route. Their bases fade out before
  // reaching the cultivated shelf, the north station or the wall foot.
  const edge=Math.max(-z-508,z-700,-x-980,x-L-420)
  if(edge>0){
    const rim=smoothstep(0,300,edge)*(1-town)
    const peak=1-Math.abs(fbm(x/286,z/243,seed+101)-.5)*2
    const mass=vnoise(x/418,z/356,seed+73)
    h+=rim*(mass*204+peak*peak*167-156)
  }
  // The north road runs along the shoulder from the station to Mirror Pine Lake.
  if(z< -155 && x<335){
    const point=(cx,w)=>1-smoothstep(0,w,Math.abs(x-cx))
    const projection=(117*point(-557,119)+64*point(-373,84)+108*point(-92,139)
      +39*point(174,90)+14*(1+Math.sin(x/24)))*(1-point(-680,75))
    const lip=-320+projection
    const plateau=smoothstep(-820,-720,x)*(1-smoothstep(240,335,x))
      *smoothstep(-720,-642,z)*(1-smoothstep(-369+projection*.68,lip,z))
    const upland=smoothstep(-175,120,x)*(11+8*Math.sin(x/55+z/32)+4*Math.cos(z/23))
    const ground=lake.base+5+2.1*Math.sin(x/42)*Math.sin(z/37)+upland
    const outsideStation=smoothstep(24,64,Math.hypot(dx,z-crossing.z+26))
    h+=(ground-h)*plateau*outsideStation
    const pad=(1-smoothstep(41,79,dx))*smoothstep(-427,-390,z)*(1-smoothstep(-338,-318,z))
    h+=(crossing.y-.5-h)*pad
    const radius=Math.hypot(x-court.x,z-court.z)
    h+=(court.y-.2-h)*(1-smoothstep(39,73,radius))
  }
  return bed(x,z,lowlandHeight(x,z,basinHeight(x,z,h)))
}

// Between the stream and the south wall, the 8 m grid spans several
// noise samples. Resolve feet on its actual triangles instead of that noise.
const meadowStart=zLines(terrainBounds({}).z0,FLOOR_S).find(z=>z>54)
function meadowHeight(x,z,spec){
  const a=8*Math.floor(x/8), b=meadowStart+8*Math.floor((z-meadowStart)/8)
  const u=(x-a)/8, v=(z-b)/8
  const left=valleyHeight(a,b+8,spec), right=valleyHeight(a+8,b,spec)
  return u+v<=1 ? (1-u-v)*valleyHeight(a,b,spec)+u*right+v*left
    : (u+v-1)*valleyHeight(a+8,b+8,spec)+(1-u)*left+(1-v)*right
}

// Both scenes share the same lowland grid. Follow its rendered triangles
// below the ridge, then apply the ford, timber decks and scene platforms.
const lowlandGrid = new WeakMap()

/** Height a player stands at: terrain, or a platform from spec.platforms when (x, z) is on one. */
export function surfaceY(x, z, spec) {
  if(grottoPath(x,z))return grottoFloor(z)
  if(onJetty(x,z))return lake.base+6
  const radius=Math.hypot(x-court.x,z-court.z)
  if(radius<=32)return court.y+(radius<8?.22:radius<18?.16:radius<25?.1:0)
  let y = stepHeight(x,z,valleyHeight(x, z, spec))
  if(z>meadowStart && z<FLOOR_S){
    const mix=smoothstep(meadowStart,meadowStart+12,z)*(1-smoothstep(FLOOR_S-8,FLOOR_S,z))
    y+=mix*(meadowHeight(x,z,spec)-y)
  }
  const grid=lowlandGrid.get(spec)
  if(grid && ((x>=-650 && x<=20 && z>=-40 && z<=320) || (x>=1024 && z>=-10 && z<=115)))
    y=stepHeight(x,z,grid(x,z))
  if(x<0)y=Math.max(y,crossingHeight(x,z))
  for (const p of spec.platforms ?? []) {
    if(p.viaduct && p.disabled)continue
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue
    const py = p.heightAt ? p.heightAt(x,z) : p.y1 === undefined ? p.y : p.y + (p.y1 - p.y) * ((x - p.x0) / (p.x1 - p.x0))
    if (py > y) y = py
  }
  return y
}

/** The numbered distance stones, one per stoneGapM, on the road's south shoulder. */
export function stoneSites(spec) {
  return Array.from({ length: spec.stones }, (_, i) => {
    const x = i * spec.stoneGapM
    return { n: i + 1, x, z: roadZ(x) + STONE_OFFSET }
  })
}

/** True when the 2D point cannot be walked: outside the map, on a stone, pillar or blocker, or on a cliff face. */
export function blocked(x, z, spec) {
  if(spec.platforms?.some(p=>p.viaduct && !p.disabled && x>=p.x0 && x<=p.x1 && z>=p.z0 && z<=p.z1))
    return spec.blockers?.some(r=>x>=r.x0 && x<=r.x1 && z>=r.z0 && z<=r.z1) ?? false
  if (deepWater(x,z) || basinBlock(x,z) || hitsGrove(x,z)) return true
  const b = terrainBounds(spec)
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return true
  for (const s of stoneSites(spec)) if (Math.abs(x - s.x) < 0.7 && Math.abs(z - s.z) < 0.7) return true
  for (const p of pillarSites(spec)) if (Math.hypot(x - p.x, z - p.z) < p.radius) return true
  for (const r of spec.blockers ?? []) if (!r.disabled && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true
  if(grottoPath(x,z))return false
  if(Math.abs(x-grotto.x)<15 && z>83 && z<=grotto.mouth+3)return true
  const e = 2
  const gx = (valleyHeight(x + e, z, spec, false) - valleyHeight(x - e, z, spec, false)) / (2 * e)
  const gz = (valleyHeight(x, z + e, spec, false) - valleyHeight(x, z - e, spec, false)) / (2 * e)
  return Math.hypot(gx, gz) > (spec.walkSlope ?? 1)
}

// The pillar's steel foot plate (scenes/pillars.js: a 3 m tall box ring out to apothem + 2.2, corners ~ +2.3) sticks out past the shaft radius; blocked() keeps the bare radius (the shaft, the minimap and the Hollow layout use it).
export const PILLAR_FOOT = 2.6

/** What the free walker must obey: blocked(), plus the pillars' foot plates and everything past walkEnd (the pass tower's body). The camera arm obeys this too (app3d.js terrainCast); the minimap, the Hollow layout and every other reader keep blocked(). */
export function walkBlocked(x, z, spec) {
  if (x > walkEnd(spec) + 1e-6 || blocked(x, z, spec)) return true
  for (const p of pillarSites(spec)) if (Math.hypot(x - p.x, z - p.z) < p.radius + PILLAR_FOOT) return true
  return false
}

// Grid lines along z: tight over the road, medium on the open floor, coarser up the walls.
function zLines(z0, z1) {
  const out = [z0]
  for (let z = z0; z < z1; ) {
    const step = z < -80 ? Math.min(26, 4 + (-80 - z) * 0.06) : z < 40 ? 4 : z < FLOOR_S ? 8 : Math.min(26, 8 + (z - FLOOR_S) * 0.06)
    out.push((z += step))
  }
  return out
}

/**
 * The terrain mesh. `material` is cloned with vertex colours switched on (the instanced props use
 * instance colours, which a vertex-coloured material cannot share); the clone keeps the shared uniforms.
 */
export function buildTerrain(THREE, spec, material, opts = {}) {
  const seed=seedOf(spec)
  const b = terrainBounds(spec)
  const depth = depthOf(spec)
  const xs = []
  for (let x = b.x0; x < b.x1 + 8; x += 8) xs.push(x)
  const zs = zLines(b.z0, b.z1).filter(z=>z< -14 || z>54)
  for(let z=lake.z-128;z<=lake.z+168;z+=8) if(!zs.includes(z))zs.push(z)
  zs.push(crossing.z,crossing.z-7,crossing.z+6,ridgeZ.edge-8,ridgeZ.deckEnd+12)
  if(opts.ridgeLift){
    for(let i=zs.length-1;i>=0;i--) if(zs[i]>=ridgeZ.edge && zs[i]<=ridgeZ.deckEnd) zs.splice(i,1)
    for(let z=ridgeZ.edge;z<=ridgeZ.deckEnd;z+=4) zs.push(z)
  }
  zs.sort((a,b)=>a-b)
  // Follow each bend with explicit rows at the bed, waterline and bank.
  const banks=[-20,-15,-10,-7,-5.5,-4,-2,0,2,4,5.5,7,10,15,20]
  const first=zs.findIndex(z=>z>54)
  zs.splice(first,0,...banks.map(d=>20+d*1.5))
  const nx = xs.length
  const nz = zs.length
  const pos = new Float32Array(nx * nz * 3)
  const col = new Float32Array(nx * nz * 3)
  const c = new THREE.Color(), cliffTone=new THREE.Color()
  const slate = new THREE.Color(0.24, 0.24, 0.29)
  const earth = new THREE.Color(0.22, 0.23, 0.18)
  const scree = new THREE.Color(0.24, 0.24, 0.26)
  const packed = new THREE.Color(0.17, 0.15, 0.15)
  const grass = new THREE.Color('#829450'), gravel = new THREE.Color('#415f5b')
  const pine = new THREE.Color('#365b47'), meadow = new THREE.Color('#a19f60')
  const granite = new THREE.Color('#858491'), snow = new THREE.Color('#e3ebf2')
  function cover(x,z,y){
    const wood=fbm(x/135,z/103,seed+48)
    const rock=fbm(x/83,z/62,seed+93)
    const light=smoothstep(.24,.71,wood)
    c.copy(pine).lerp(grass,light).lerp(meadow,smoothstep(.53,.79,wood))
    c.lerp(granite,smoothstep(.55,.74,rock)*.76)
    c.lerp(snow,smoothstep(579,684,y+(rock-.5)*104))
    c.multiplyScalar(.82+rock*.36)
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = xs[i]
      const offset=banks[j-first]
      // The river swings past the pillars. Move the adjoining meadow rows
      // too, so the last bank row never folds back over the terrain.
      const center=channel(x)
      const push=Math.max(0,center-31)*fade(x)
      const z=offset===undefined?zs[j]+(zs[j]>54?push*Math.max(0,(115-zs[j])/61):0)
        :zs[j]+fade(x)*(center+bankOffset(x,offset)-zs[j])
      const y = valleyHeight(x, z, spec)
      const k = (j * nx + i) * 3
      pos[k] = x
      // In the town scene, carry the turf up to the walkable platform.
      // Taper outside the last lot so the plateau has no rectangular seam.
      const dx=Math.abs(x-rampHeadX()-LAYOUT.townLen/2)-LAYOUT.townLen/2
      const apron=opts.ridgeLift && z>=ridgeZ.edge-8
        ? (1-smoothstep(18,64,dx))*(1-smoothstep(ridgeZ.deckEnd+12,ridgeZ.deckEnd+32,z)) : 0
      pos[k + 1] = y + (opts.ridgeLift ? opts.ridgeLift*apron+townRise(x,z) : 0)
      pos[k + 2] = z
      const road = roadMask(x, z, spec, 3)
      const floor = 1 - smoothstep(0, 1, Math.abs(y) / 30)
      // cold slate on the walls, flax-tinged dark earth on the ridge, pale scree on the open floor, packed earth on the road
      c.copy(slate).lerp(earth, smoothstep(depth * 0.88, depth, y)).lerp(scree, floor * 0.7).lerp(packed, road)
      const layer=cliffTone.copy(c)
      cover(x,z,y)
      const slope=Math.abs(valleyHeight(x,z+4,spec,false)-valleyHeight(x,z-4,spec,false))/8
      const cliff=smoothstep(.3,1.45,slope+.72*(fbm(x/74,z/64,seed+382)-.5))
      const shoulder=smoothstep(6,15+31*smoothstep(230,415,x),Math.abs(z-roadZ(x)))
      c.lerp(layer,Math.max(cliff*.78,1-shoulder,road))
      const wet=fade(x)*(1-smoothstep(4,18,Math.abs(z-channel(x))))
      if(wet) c.lerp(grass,.42*wet).lerp(gravel,wet*(1-smoothstep(3,5,Math.abs(z-channel(x)))))
      col.set([c.r, c.g, c.b], k)
    }
  }
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let n = 0
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i
      const bb = a + 1
      const cc = a + nx
      const dd = cc + 1
      // wound so the upward face is the front
      index.set([a, cc, bb, bb, cc, dd], n)
      n += 6
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(new THREE.BufferAttribute(index, 1))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mat = material.clone()
  mat.onBeforeCompile = material.onBeforeCompile
  mat.customProgramCacheKey = material.customProgramCacheKey
  if (opts.roadMarks) {
    // Road marks drawn in the fragment shader (the mesh grid is too coarse for a 0.6 m kerb): wheel ruts, a rubble line along both edges, pebbles.
    // They only read vWorld, so no texture or asset is involved. The bays widen the south edge exactly like laybyExtra().
    const lay = laybySites(spec).slice(0, 3)
    while (lay.length < 3) lay.push({ x: -1e6, length: 40, extra: 0 })
    const lx = lay.map((l) => l.x.toFixed(1)).join(', ')
    const base = material.onBeforeCompile
    mat.onBeforeCompile = function (shader, r) {
      base.call(this, shader, r)
      shader.uniforms.uRunoff=opts.runoffTime ?? {value:0}
      shader.fragmentShader='uniform float uRunoff;\n'+shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace(
        'diffuseColor.rgb *= vec3(0.86, 0.93, 1.05) * (0.9 + 0.1 * uNoon);',
        `diffuseColor.rgb *= vec3(0.86, 0.93, 1.05) * (0.9 + 0.1 * uNoon);
        if (abs(vWorld.y) < 3.0) {
          float rd = vWorld.z - (${roadGLSL});
          float lx[3] = float[3](${lx});
          float ex = 0.0;
          for (int i = 0; i < 3; i++) ex = max(ex, ${lay[0].extra.toFixed(1)} * (1.0 - smoothstep(${(lay[0].length / 2 - 6).toFixed(1)}, ${(lay[0].length / 2 + 6).toFixed(1)}, abs(vWorld.x - lx[i]))));
          float lim = ${(ROAD_W / 2).toFixed(1)} + (rd > 0.0 ? ex : 0.0), ar = abs(rd);
          vec2 cell = floor(vWorld.xz * 2.2);
          float h1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          float onRoad = 1.0 - smoothstep(lim - 0.2, lim + 0.2, ar);
          float rut = (smoothstep(1.0, 1.35, ar) - smoothstep(1.75, 2.1, ar)) * onRoad;
          float kerb = smoothstep(lim - 0.9, lim - 0.5, ar) * (1.0 - smoothstep(lim + 0.5, lim + 0.9, ar));
          diffuseColor.rgb *= 1.0 - 0.38 * rut;
          diffuseColor.rgb *= mix(1.0, 0.8 + 0.5 * h1, onRoad * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.47) * (0.55 + 0.7 * h1), kerb * (0.55 + 0.45 * h1) * 0.8);
          // README 暗夜交易道 / 避讓台: scree pebbles off the road, stone flags in the three bays
          float dcam = length(vWorld - cameraPosition);
          float near = 1.0 - smoothstep(30.0, 110.0, dcam);
          if (near > 0.0) {
          vec2 pc = vWorld.xz * 1.35, pf = fract(pc) - 0.5, pi = floor(pc);
          float hp = fract(sin(dot(pi, vec2(127.1, 311.7))) * 43758.5453);
          float pebble = 1.0 - smoothstep(0.05 + 0.1 * fract(hp * 13.7) - 0.03, 0.05 + 0.1 * fract(hp * 13.7), length(pf - (vec2(fract(hp * 7.13), fract(hp * 3.71)) - 0.5) * 0.5));
          pebble *= step(0.3, hp) * (1.0 - 0.8 * onRoad) * near;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.33, 0.33) * (0.6 + 0.9 * fract(hp * 31.3)), pebble * 0.85);
          float inBay = step(0.001, ex) * step(0.0, rd) * step(5.5, ar) * (1.0 - step(lim - 0.3, ar));
          vec2 ff = abs(fract(vWorld.xz / 1.7) - 0.5);
          float joint = smoothstep(0.455, 0.49, max(ff.x, ff.y));
          float flag = fract(sin(dot(floor(vWorld.xz / 1.7), vec2(12.1, 74.7))) * 4375.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.45, 0.44) * (0.75 + 0.4 * flag) * (1.0 - 0.6 * joint), inBay * 0.9);
          }
        }
        // The upper rill sinks into the scree above the road. A second seep
        // emerges behind the ford. Paint on the actual slope to avoid a lip.
        if(vWorld.x>393. && vWorld.x<423.){
          float z=vWorld.z;
          bool upper=z<0.;
          float t=upper?(z+69.)/24.:(z-13.)/11.;
          if(t>0. && t<1.){
            float line=upper?400.+sin(8.*t)*t*3.:416.+sin(6.*t)*1.15;
            float w=upper?2.3-1.8*t:.35+1.35*t;
            float d=abs(vWorld.x-line+grain*.5)/w;
            float wet=smoothstep(0.,.12,t)*(1.-smoothstep(upper?.79:.97,1.,t));
            float current=texture2D(uNoise,vec2(vWorld.x*.93,z*.25-uRunoff*.46)).b;
            vec3 flow=mix(vec3(.038,.19,.21),vec3(.67,.86,.82),smoothstep(.40,.74,current+.07*grain));
            diffuseColor.rgb*=1.-.46*wet*(1.-smoothstep(1.,1.9,d));
            diffuseColor.rgb=mix(diffuseColor.rgb,flow,wet*(1.-smoothstep(.45,1.12,d)));
          }
        }
`,
      )
    }
    mat.customProgramCacheKey = () => 'valley049-terrain-roadmarks'
  }
  mat.userData = material.userData
  const shade=canopyShade(THREE)
  mat.addEventListener('dispose',()=>shade.dispose())
  const trails=trailMap(THREE)
  mat.addEventListener('dispose',()=>trails.dispose())
  const decorate=mat.onBeforeCompile, key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-highlands'
  mat.onBeforeCompile=function(shader,renderer){
    decorate.call(this,shader,renderer)
    shader.uniforms.uCanopyShade={value:shade}
    shader.uniforms.uTrails={value:trails}
    shader.fragmentShader='uniform sampler2D uCanopyShade; uniform sampler2D uTrails;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(vWorld.z>-40. && vWorld.z<319. && vWorld.x>-640. && vWorld.x<2799.){
        float wear=texture2D(uTrails,(vWorld.xz+vec2(640.5,40.5))/vec2(3440.,360.)).r;
        float grainPath=texture2D(uNoise,vWorld.xz*.127).r-.5;
        float fadePath=smoothstep(.12,.62,wear+grainPath*.22);
        vec3 dust=mix(vec3(.20,.129,.062),vec3(.43,.325,.19),wear);
        diffuseColor.rgb=mix(diffuseColor.rgb,dust*(.91+grainPath*.56+mid.r*.48),fadePath*.9);
      }
        float occlusion = texture2D(uCanopyShade,vec2(vWorld.x/3000.,(vWorld.z+32.)/320.)).r;
        diffuseColor.rgb *= mix(vec3(.88,.99,.82),vec3(1.),occlusion)*(.18+.82*occlusion);
      if(vWorld.x<385. && vWorld.z<0.){
        float distanceToRamp=abs(vWorld.z-(${roadGLSL}));
        float verge=texture2D(uNoise,vWorld.xz*.092).r-.5;
        float lane=(1.-smoothstep(4.1,7.3,distanceToRamp+verge*2.6))
          *(1.-smoothstep(90.,385.,vWorld.x))*(1.-smoothstep(-12.,0.,vWorld.z));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.223,.134)*(.88+verge*.55),lane*.89);
      }
    `)
    cliffStone(shader,'smoothstep(2.,11.,cliffPos.y)*(1.-smoothstep(.42,.84,abs(faceN.y)))',shader.uniforms.uNoise?.value)
  }
  mat.vertexColors = true
  const mesh = new THREE.Mesh(geo, mat)
  // Continue each boundary vertex out into coarser mountain belts. These
  // skirts are scenery only and do not enlarge the walker or minimap limits.
  // Progressively coarser rectangular rings. Join neighbouring rings by
  // advancing the shorter projected edge first, including all four corners.
  const outer=[], tint=[], faces=[]
  const x0=xs[0], x1=xs[nx-1], z0=zs[0], z1=zs[nz-1]
  const ringPoint=(x,z,k)=>{
    const id=outer.length/3
    if(k!==undefined){
      outer.push(x,pos[k+1],z)
      tint.push(col[k],col[k+1],col[k+2])
    }else{
      const y=valleyHeight(x,z,spec)
      cover(x,z,y)
      outer.push(x,y+(opts.ridgeLift ? townRise(x,z) : 0),z)
      tint.push(c.r,c.g,c.b)
    }
    return id
  }
  let prev=[
    xs.map((x,i)=>ringPoint(x,z0,i*3)),
    zs.map((z,j)=>ringPoint(x1,z,((j+1)*nx-1)*3)),
    xs.map((x,i)=>ringPoint(x,z1,((nz-1)*nx+i)*3)).reverse(),
    zs.map((z,j)=>ringPoint(x0,z,j*nx*3)).reverse()
  ]
  for(let d=0;d<4500;){
    const spacing=Math.min(186,21+d*.082)
    d+=spacing
    const corners=[[x0-d,z0-d],[x1+d,z0-d],[x1+d,z1+d],[x0-d,z1+d]]
    prev=prev.map((a,side)=>{
      const [x,z]=corners[side], [u,v]=corners[(side+1)%4]
      const n=Math.ceil(Math.hypot(u-x,v-z)/spacing), b=[]
      for(let k=0;k<=n;k++) b.push(ringPoint(x+(u-x)*k/n,z+(v-z)*k/n))
      let i=0,j=0
      const axis=side%2?2:0, dir=side<2?1:-1
      while(i<a.length-1||j<n){
        if(j===n || (i<a.length-1 && dir*(outer[a[i+1]*3+axis]-outer[b[j+1]*3+axis])<0)){
          faces.push(a[i],a[i+1],b[j]);i++
        }else{
          faces.push(a[i],b[j+1],b[j]);j++
        }
      }
      return b
    })
  }
  const surround=new THREE.BufferGeometry()
  surround.setAttribute('position',new THREE.Float32BufferAttribute(outer,3))
  surround.setAttribute('color',new THREE.Float32BufferAttribute(tint,3))
  surround.setIndex(faces)
  surround.computeVertexNormals()
  const horizon=new THREE.Mesh(surround,mat)
  horizon.name="Ridge horizon"
  mesh.add(horizon)
  // Ground small details exactly on the north apron. The collision function
  // samples continuous noise, while the visible slope interpolates triangles.
  mesh.userData.apronY=(x,z)=>{
    const i=Math.max(0,Math.min(nx-2,Math.floor((x-xs[0])/8)))
    // The bank rows bend with the river. Find the actual mesh cell, including
    // the -14..54 m strip previously skipped by the north-apron lookup.
    const a=clamp01((x-xs[i])/8), stride=nx*3
    let j=0, hi=nz-1
    while(hi-j>1){
      const m=(hi+j)>>1, p=m*stride+i*3+2
      if(pos[p]*(1-a)+pos[p+3]*a<=z) j=m
      else hi=m
    }
    const k=j*stride+i*3+1
    // Split along the same diagonal as the index buffer (cc to bb).
    const diagonal=(1-a)*pos[k+stride+1]+a*pos[k+4]
    if(z<=diagonal){
      const d=Math.max(0,Math.min(1-a,(z-pos[k+1]*(1-a)-pos[k+4]*a)/(pos[k+stride+1]-pos[k+1])))
      return pos[k]*(1-a-d)+pos[k+3]*a+pos[k+stride]*d
    }
    const d=Math.min(a,(z-diagonal)/(pos[k+stride+4]-pos[k+4]))
    return pos[k+3]*(a-d)+pos[k+stride]*(1-a)+pos[k+stride+3]*d
  }
  lowlandGrid.set(spec,mesh.userData.apronY)
  mesh.receiveShadow = true
  mesh.matrixAutoUpdate = false
  return mesh
}
