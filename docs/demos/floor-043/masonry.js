import { T, tau, pi } from './kit.js';
import { dusk } from './sky.js';
import { limestone } from './artisan.js';

// 街具共用一份材質。金屬、粗糙、發光與紋理寫在頂點裡，整件擺設合成一次繪製。
export const STONE = [0, 0.9, 0, 1],
  TIMBER = [0, 0.78, 0, 2],
  IRON = [0.62, 0.46, 0, 0.35],
  BRASS = [0.92, 0.3, 0, 0.2],
  CLOTH = [0, 0.95, 0, 0],
  GLAZE = [0.04, 0.22, 0, 0],
  FLAME = [0, 0.5, 1, 0];

export const masonry = new T.MeshStandardMaterial({ name: 'masonry', vertexColors: true });
masonry.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: limestone.bumpMap };
  s.uniforms.nightfall = dusk;
  s.vertexShader = s.vertexShader
    .replace('void main() {', 'attribute vec4 finish;varying vec4 vFinish;varying vec3 vGrain;varying vec3 vFacet;\nvoid main() {')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vFinish=finish;vFacet=abs(normal);vGrain=position;
      #ifdef USE_INSTANCING
        vGrain+=fract(instanceMatrix[3].xyz*.137)*7.;
      #endif`,
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      'void main() {',
      'uniform sampler2D grain;uniform float nightfall;varying vec4 vFinish;varying vec3 vGrain;varying vec3 vFacet;\nvoid main() {',
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 grainUV=vFacet.y>max(vFacet.x,vFacet.z)?vGrain.xz:vFacet.x>vFacet.z?vGrain.zy:vGrain.xy;
      float timber=smoothstep(1.4,1.6,vFinish.w);
      float weathered=texture2D(grain,grainUV*mix(vec2(.31),vec2(1.9,.12),timber)).r;
      float fine=texture2D(grain,grainUV*mix(vec2(1.3),vec2(6.1,.43),timber)).r;
      float relief=weathered*.62+fine*.38;
      diffuseColor.rgb*=mix(1.,.56+.92*relief,min(vFinish.w,1.));
      // 石座與木腳貼地處積灰。
      diffuseColor.rgb*=mix(1.,.72+.28*smoothstep(0.,.5,vGrain.y),step(.9,vFinish.w)*.6);`,
    )
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vFinish.y+(relief-.5)*.3*vFinish.w,.08,1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFinish.x;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFinish.z*mix(.55,3.4,nightfall);',
    );
};
masonry.customProgramCacheKey = () => 'floor43-masonry';

const memo = new Map();
const shape = (key, make) => {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
};
const block = new T.BoxGeometry(),
  dummy = new T.Object3D(),
  v = new T.Vector3(),
  n = new T.Vector3(),
  normalMatrix = new T.Matrix3(),
  hue = new T.Color(),
  Y = new T.Vector3(0, 1, 0);
export class Mason {
  position = [];
  normal = [];
  color = [];
  finish = [];
  index = [];
  // 細節倍率。遠景用較少的邊數。
  constructor(fine = 1) {
    this.fine = fine;
  }
  get empty() {
    return !this.index.length;
  }
  sides(k) {
    return Math.max(4, Math.round(k * this.fine));
  }
  put(geo, color, finish, matrix) {
    const { position, normal } = geo.attributes,
      start = this.position.length / 3;
    normalMatrix.getNormalMatrix(matrix);
    hue.set(color);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.position.push(v.x, v.y, v.z);
      this.normal.push(n.x, n.y, n.z);
      this.color.push(hue.r, hue.g, hue.b);
      this.finish.push(...finish);
    }
    if (geo.index) for (const k of geo.index.array) this.index.push(start + k);
    else for (let i = 0; i < position.count; i++) this.index.push(start + i);
  }
  pose(x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.updateMatrix();
    return dummy.matrix;
  }
  box(color, finish, ...at) {
    this.put(block, color, finish, this.pose(...at));
  }
  // y 是底面高度。r 為下緣半徑，top 為上緣與下緣之比。
  drum(color, finish, x, y, z, r, h, { top = 1, sides = 12, ry = 0, rx = 0, rz = 0, d = r } = {}) {
    const k = this.sides(sides),
      geo = shape(`drum${k}/${top}`, () => new T.CylinderGeometry(top, 1, 1, k).translate(0, 0.5, 0));
    this.put(geo, color, finish, this.pose(x, y, z, r, h, d, ry, rx, rz));
  }
  orb(color, finish, x, y, z, w, h = w, d = w) {
    const k = this.sides(12);
    this.put(shape('orb' + k, () => new T.SphereGeometry(1, k, Math.max(4, k >> 1))), color, finish, this.pose(x, y, z, w, h, d));
  }
  hoop(color, finish, x, y, z, r, thick, { ry = 0, rx = 0, rz = 0, arc = tau, sides = 28 } = {}) {
    const k = this.sides(sides),
      t = Math.round((thick / r) * 500) / 500;
    const geo = shape(`hoop${k}/${t}/${arc}`, () => new T.TorusGeometry(1, t, this.fine < 0.7 ? 3 : 6, k, arc));
    this.put(geo, color, finish, this.pose(x, y, z, r, r, r, ry, rx, rz));
  }
  turned(key, points, color, finish, x, y, z, w, h = w, sides = 18) {
    const k = this.sides(sides);
    const geo = shape(`turned${key}/${k}`, () => new T.LatheGeometry(points.map((p) => new T.Vector2(...p)), k));
    this.put(geo, color, finish, this.pose(x, y, z, w, h, w));
  }
  rod(color, finish, a, b, r, end = r, sides = 7) {
    const from = new T.Vector3(...a),
      way = new T.Vector3(...b).sub(from),
      k = this.sides(sides),
      top = Math.round((end / r) * 20) / 20;
    const geo = shape(`drum${k}/${top}`, () => new T.CylinderGeometry(top, 1, 1, k).translate(0, 0.5, 0));
    dummy.position.copy(from);
    dummy.quaternion.setFromUnitVectors(Y, n.copy(way).normalize());
    dummy.scale.set(r, way.length(), r);
    dummy.updateMatrix();
    this.put(geo, color, finish, dummy.matrix);
  }
  // 沿折線的漸細管子，用在樹幹與纜繩。
  tube(color, finish, points, r, end = r, sides = 7) {
    for (let i = 1; i < points.length; i++) {
      const f = (k) => r + ((end - r) * k) / (points.length - 1);
      this.rod(color, finish, points[i - 1], points[i], f(i - 1), f(i), sides);
    }
  }
  // 任意平面多邊形，兩面都看得到。
  flag(color, finish, corners) {
    const p = corners.map((q) => new T.Vector3(...q));
    n.crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0])).normalize();
    hue.set(color);
    for (const s of [1, -1]) {
      const start = this.position.length / 3;
      for (const q of p) {
        this.position.push(q.x + n.x * s * 0.004, q.y, q.z + n.z * s * 0.004);
        this.normal.push(n.x * s, n.y * s, n.z * s);
        this.color.push(hue.r, hue.g, hue.b);
        this.finish.push(...finish);
      }
      for (let i = 2; i < p.length; i++) this.index.push(start, start + (s > 0 ? i - 1 : i), start + (s > 0 ? i : i - 1));
    }
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3));
    g.setAttribute('finish', new T.Float32BufferAttribute(this.finish, 4));
    g.setIndex(this.index);
    return g;
  }
}
export const quarter = pi / 2;
