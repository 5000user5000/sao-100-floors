import { cedar, oak, navy, rope } from '../materials/palette.js'
import { boards, turned, sceneProfiles } from '../profiles.js'
import { Curve, TubeGeometry, SphereGeometry, TorusGeometry, Vector3 } from '../../three.module.min.js'

const citrus = turned([[0,-.9],[.39,-.86],[.74,-.68],[.94,-.39],[1,-.03],
  [.96,.32],[.79,.64],[.5,.82],[.26,.88],[.11,.83],[0,.8]],15)
const nail = new SphereGeometry(1,8,4)
sceneProfiles.set(nail,new SphereGeometry(1,6,3))
const leaf = new SphereGeometry(1,8,4)
const blade = leaf.attributes.position
for (let i=0; i<blade.count; i++) {
  const x = blade.getX(i)
  blade.setY(i,blade.getY(i)+1.8*(1-x*x))
  blade.setZ(i,blade.getZ(i)*(1-.55*Math.abs(x)))
}
leaf.computeVertexNormals()

// One bent length per rib, with the same minor bow at the lashing points.
class Rib extends Curve {
  getPoint(t, p = new Vector3()) {
    const a = t*Math.PI
    return p.set(.486*Math.cos(a),.07+.518*Math.sin(a),.006*Math.sin(6*a))
  }
}
const bend = new Rib()
function ribProfile(steps,radius,sides) {
  const rib = new TubeGeometry(bend,steps,radius,sides)
  // Tube UVs span one circumference, much shorter than the length of the cord.
  const uv = rib.attributes.uv
  for (let i=0; i<uv.count; i++) uv.setXY(i,uv.getX(i)*1.58,uv.getY(i)*2*Math.PI*radius)
  return rib
}
const woodRib = ribProfile(32,.026,8)
const cordRib = ribProfile(24,.012,6)
sceneProfiles.set(woodRib,ribProfile(24,.026,6))
sceneProfiles.set(cordRib,ribProfile(18,.012,5))
const wrap = new TorusGeometry(1,.245,4,10)
sceneProfiles.set(wrap,new TorusGeometry(1,.245,3,7))

export function fishingGear({frame, obj, rod, rim, rand}) {
  const signs = [-1,1], {sin, cos, PI:pi} = Math
  const pick = a => a[Math.floor(rand()*a.length)]
  function crate(x, y, z, a, full) {
    const { p, block } = frame(x, y, z, a)
    block(0x5a3823, 0, 0.065, 0, 1.15, 0.13, 0.88)
    const phase = x*2.7 + z*1.9 + y
    const pin = (u,h,v) => obj(nail,navy,...p(u,h,v),.016,.016,.009,0,a)
    for (let s of signs) {
      for (let t of signs) block(oak, 0.516 * s, 0.34, 0.376 * t, 0.093, 0.68, 0.093)
      for (let i = 0; i < 4; i++) {
        const h = .15+i*.152, tilt = .009*sin(i*4.8+s+phase)
        const tint = [0xbd7544,0xd89754,0xc7834e,0xdba168]
        obj(boards[i%3],tint[i],...p(0,h,s*.455),1.183+tilt,.131,.054,0,a,tilt)
        obj(boards[(i+1)%3],tint[(i+2)%4],...p(.575*s,h,0),.898,.13,.056,0,a+s*pi/2,-tilt)
        for (let k of signs) {
          pin(.51*k+.012*sin(h*41+s),h+.014*cos(i+s*k),s*.484)
          obj(nail,navy,...p(.604*s,h+.012*sin(i+k),.372*k),.009,.016,.016,0,a)
        }
      }
      const slant = .44+.022*sin(phase+s)
      obj(boards[2],0xe8c487,...p(0,.368,s*.502),1.215,.098,.044,0,a,slant)
      for (const k of signs) pin(k*.553*cos(slant),.368+k*.553*sin(slant),s*.526)
    }
    if (full) {
      block(0x995122, 0, 0.51, 0, 1.04, 0.14, 0.75)
      obj(nail,0xce6d16,...p(0,.56,0),.54,.16,.409,0,a)
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          // Preserve the town's random stream when changing fine details.
          const b = i*17+j*4.93+phase, r = .099+.009*cos(b)
          const u = (i-2)*.191+.023*sin(b), v = (j-1.5)*.184+.018*cos(3*b)
          const h = .65+rand()*.072+.08*(1-Math.abs(i-2)/2)*(1-Math.abs(j-1.5)/1.5)
          obj(citrus,pick([0xe98419,0xffaa18,0xffbd11]),...p(u,h,v),r,r*1.07,r*.98,0,a,.22*sin(b))
          if (rand()<.6) {
            const stem = [u-.019*sin(b), h+r*.9, v]
            rod(p(...stem),p(stem[0],stem[1]+.023,v),.006,oak)
            obj(leaf,j%2 ? 0x518435 : 0x729534,
              ...p(stem[0]+.055*cos(b),stem[1]+.026,v-.055*sin(b)),
              .062,.007,.029,0,a+b,.28+.35*cos(b*2))
          }
        }
    }
  }
  function lobsterPot(x, y, z, angle) {
    const { p } = frame(x, y, z, angle)
    const hoop = (i,k) => {
      const v = bend.getPoint(i/12)
      return p(v.x,v.y,v.z+k*.137)
    }
    for (let i=0; i<6; i++)
      obj(boards[i%3],i%2 ? oak : 0xa46842,...p(0,.047,(i-2.5)*.193),1.01,.094,.188,0,angle)
    for (let j = -4; j <= 4; j++) {
      const timber = j%4===0
      obj(timber ? woodRib : cordRib,timber ? cedar : rope,...p(0,0,j*.137),1,1+.013*sin(4*j),1,0,angle)
      if (timber) for (const i of [2,4,6,8,10]) {
        const v = bend.getPoint(i/12)
        // Two close wraps around the longitudinal spar at each joint.
        const r = i%4 ? .021 : .029
        for (const offset of j===0 ? [-.03,.03] : [-.031*Math.sign(j),-.045*Math.sign(j)])
          obj(wrap,rope,...p(v.x,v.y,v.z+j*.137+offset),r,r,r,0,angle)
      }
    }
    for (let j = 0; j <= 12; j++) rod(hoop(j, -4), hoop(j, 4), j % 4 ? 0.014 : 0.024, oak)
    for (let k of signs) {
      rim(...p(0, 0.216, 0.555 * k), 0.139, 0.014, rope, 0, angle)
      for (let i = 1; i < 12; i++) {
        rod(
          hoop(i, 4 * k),
          p(0.137 * cos((i * pi) / 12), 0.214 + 0.136 * sin((i * pi) / 12), 0.559 * k),
          0.009,
          rope,
        )
      }
    }
  }
  return {crate,lobsterPot}
}
