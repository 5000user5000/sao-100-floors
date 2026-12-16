import * as T from '../../three.module.min.js'
import { leafMaterial } from '../materials/leaves.js'

const {sin, cos} = Math
const V = T.Vector3
export const forms = ['圓冠', '高挑', '迎風', '開展']
export const species = {
  lemon: ['檸檬樹', 'Lemon tree', [0x387332, 0x74ac34, 0xb3d544]],
  cherry: ['櫻花樹', 'Flowering cherry', [0xbd3867, 0xfa7396, 0xffc1c3]],
  oak: ['海岸常綠樹', 'Coastal evergreen', [0x205946, 0x489349, 0x9bc646]],
  cypress: ['柏樹', 'Cypress', [0x123f37, 0x286340, 0x67a551]],
}

// Bake one indexed mesh per form and level, including the branches and fruit.
function treeGeometry(kind, form, lod) {
  const conifer = kind === 'cypress'
  const palette = species[kind][2].map(c => new T.Color(c))
  const width = [1, 0.8, 1, 1.13][form], height = [1, 1.12, 0.96, 0.93][form]
  const lean = [0.05, -0.06, conifer ? 0.36 : 0.74, -0.1][form]
  const xyz = [], colors = [], uv = [], indices = []
  function vertex(p, color, u = 0.03, v = 0.97) {
    xyz.push(p.x * width + lean * p.y / 4, p.y * height, p.z * width)
    colors.push(color.r, color.g, color.b)
    uv.push(u, v)
  }
  function solid(geometry, matrix, color) {
    const start = xyz.length / 3
    const position = geometry.attributes.position
    for (let j=0; j<position.count; j++)
      vertex(new V().fromBufferAttribute(position,j).applyMatrix4(matrix),color)
    for (const index of geometry.index.array) indices.push(start+index)
  }
  const wood = new T.CylinderGeometry(0.55,1,1,lod>=2 ? 3 : lod ? 4 : 7,1,true)
  const fruit = new T.SphereGeometry(1,lod ? 4 : 8,lod ? 3 : 6)
  function branch(p,q,r) {
    const rot = new T.Quaternion().setFromUnitVectors(new V(0,1,0),q.clone().sub(p).normalize())
    const mat = new T.Matrix4().compose(p.clone().lerp(q,0.5),rot,new V(r,p.distanceTo(q)*1.04,r))
    solid(wood,mat,new T.Color(0x845135))
  }
  function spray(center, a, size, tall, tilt, light) {
    const i = xyz.length / 3
    for (const y of [-1,1]) for (const x of [-1,1]) {
      const p = center.clone()
      p.x += size*x*cos(a) - tall*y*sin(a)*sin(tilt)
      p.z += size*x*sin(a) + tall*y*cos(a)*sin(tilt)
      p.y += tall*y*cos(tilt)
      const col = palette[y < 0 ? 0 : 1].clone().lerp(palette[y < 0 ? 1 : 2],light)
      vertex(p,col,x < 0 ? 0.063 : 0.99,y < 0 ? 0.01 : 0.99)
    }
    if (lod < 2) {
      const mid = center.clone().add(new V(-sin(a),0.25,cos(a)).multiplyScalar(size*0.36))
      vertex(mid,palette[1].clone().lerp(palette[2],light*0.35),0.53,0.5)
      indices.push(i,i+1,i+4,i+1,i+3,i+4,i+3,i+2,i+4,i+2,i,i+4)
    } else indices.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  const base = new V(0,-0.06,0), fork = new V(0.12,1.38,-0.07), top = new V(-0.05,3.81,0)
  if (lod >= 2) branch(base,top,0.19)
  else {
    branch(base,fork,0.21)
    branch(fork,top,0.15)
    if (!lod) for(let j=0;j<6;j++)
      branch(new V(0,0.25+0.12*cos(j*4),0),new V(0.36*cos(j),-0.06,0.34*sin(j)),0.1)
  }
  const count = conifer ? 9 : 12
  for (let i=0; i<count; i++) {
    const a = 2.4*i + 0.73*form
    const f = i/(count-1)
    const r = conifer ? 0.14*(1-f) : 1.22*Math.sqrt(1-f)*(0.93+0.14*cos(5*a))
    const y = conifer ? 1.26+f*4.24 : 2.53 + f*1.66 + 0.19*sin(4*a)
    const q = new V(cos(a)*r,y,sin(a)*r)
    const size = conifer ? 0.78-0.55*f : 1.02-0.16*f
    if (!conifer && lod < 2) {
      const elbow = new V(q.x*0.68, y-0.69, q.z*0.68)
      branch(fork,elbow,0.088)
      branch(elbow,q,0.054)
      if (!lod) for(const s of [-1,1])
        branch(elbow,new V(q.x+0.45*cos(a+s),y+0.1,q.z+0.45*sin(a+s)),0.04)
    }
    if (lod === 3 && i%3 && i!==count-1) continue
    for (let j=0;j<[6,3,2,2][lod];j++) {
      const t = a+j*2.4
      const pos = j>=3 ? q.clone().add(new V(0.54*size*cos(t),0.19*sin(3*t),0.54*size*sin(t))) : q
      const scale = j>=3 ? 0.54 : lod===3 ? 1.32 : 1
      spray(pos,t,size*scale,(conifer ? 1.02 : size*0.85)*scale,
        j===2 || (lod>=2 && i%3===0 && j===1) ? 1.34 : 0.36*sin(t), 0.14+0.58*f+0.1*cos(t))
    }
    if (kind==='lemon' && i<10 && lod<2) {
      for(let j=0;j<(lod ? 1 : 3);j++) {
        const t = a+(j-1)*0.69
        const p = new V(q.x+0.76*cos(t),y-0.44+sin(t*4)*0.21,q.z+0.76*sin(t))
        if (!lod) {
          const stem = p.clone().add(new V(0,0.2,0))
          branch(q,stem,0.014)
          branch(stem,p,0.011)
          for (const side of [-1,1]) {
            const k = xyz.length/3, leaf = new T.Color(side===1 ? 0x538731 : 0xa3c939)
            const angle = t+side*1.18
            const dir = new V(cos(angle),-0.17,sin(angle))
            const across = new V(-sin(angle),0.5,cos(angle))
            vertex(stem,leaf)
            for(const v of [-1,1])
              vertex(stem.clone().addScaledVector(dir,0.1).addScaledVector(across,0.055*v),leaf)
            vertex(stem.clone().addScaledVector(dir,0.24),leaf)
            indices.push(k,k+1,k+2,k+2,k+1,k+3)
          }
        }
        solid(fruit,new T.Matrix4().makeScale(0.111,0.147,0.111).setPosition(p),new T.Color(0xffc312))
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [key,data,stride] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,stride))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function treeLibrary() {
  const material = leafMaterial(), cache = new Map()
  return (kind, form, lod) => {
    const key = [kind,form,lod].join('/')
    if (!cache.has(key)) cache.set(key,treeGeometry(kind,form,lod))
    return {geometry:cache.get(key),material}
  }
}

const edges = [15,40,80]
export function levelAt(distance, previous = -1) {
  // Avoid toggling at a boundary while walking.
  if (previous >= 0 && distance >= (edges[previous-1] ?? 0)-1 && distance < (edges[previous] ?? Infinity)+1)
    return previous
  return edges.filter(edge => distance >= edge).length
}
