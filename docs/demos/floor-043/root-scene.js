// 軸木林的樹瘤、藤牆、營火、寶箱和祭壇，以及蒼骨戰鬥時從地裡冒出來的東西。位置和規則在 root-plan.js，這裡只負責畫面。
import { T, random } from './kit.js';
import { coffer } from './coffer.js';
import { onStage } from './foes.js';
import { altar, burls, chests, hearth, hedges, homeward, spears } from './root-plan.js';

const { sin, cos, min, max, abs, hypot, atan2, exp, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const inks = { bark: [0.128, 0.083, 0.055], pale: [0.3, 0.215, 0.14], dead: [0.21, 0.19, 0.17], thorn: [0.42, 0.33, 0.23], moss: [0.12, 0.17, 0.075], leaf: [0.115, 0.17, 0.05] };

// 根和藤都是粗細不一的管子，合成一份幾何。glow 是脈光的強弱，rise 是離地多高，枯掉時照它塌下去。
function weaver() {
  const pos = [],
    tint = [],
    glow = [],
    rise = [],
    idx = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    n = new T.Vector3(),
    m = new T.Vector3();
  const vertex = (p, c, k, g, up) => (pos.push(p.x, p.y, p.z), tint.push(c[0] * k, c[1] * k, c[2] * k), glow.push(g), rise.push(up), pos.length / 3 - 1);
  return {
    // path(t) 傳回一點，size(t) 是粗細，floor(p) 是那裡的地面高度。
    tube(path, size, { steps = 24, sides = 7, ink = inks.bark, lit = 0, floor = () => 0, gnarl = 0.16, seed = 0 } = {}) {
      let last = 0;
      n.set(0, 1, 0.01).normalize();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps,
          p = path(t),
          r = size(t);
        a.copy(path(min(1, t + 0.01))).sub(path(max(0, t - 0.01))).normalize();
        // 沿路徑帶著同一個方向走，管子才不會扭。
        n.addScaledVector(a, -n.dot(a)).normalize();
        m.crossVectors(a, n);
        const first = pos.length / 3,
          low = floor(p);
        for (let j = 0; j < sides; j++) {
          const w = (j / sides) * 2 * PI,
            q = r * (1 + gnarl * sin(w * 3 + t * 21 + seed) + gnarl * 0.7 * sin(t * steps * 0.9 + seed * 3 + w));
          b.copy(p).addScaledVector(n, cos(w) * q).addScaledVector(m, sin(w) * q);
          vertex(b, ink, 0.72 + 0.4 * abs(sin(w * 2.5 + t * 13 + seed)), lit * (0.4 + 0.6 * abs(sin(t * 9 + seed))), max(0, b.y - low));
          if (i) {
            const k = (j + 1) % sides;
            idx.push(last + j, last + k, first + j, last + k, first + k, first + j);
          }
        }
        last = first;
      }
    },
    // 一根刺。at 是根部，to 是尖端。
    thorn(at, to, r, ink = inks.thorn, floor = 0) {
      a.copy(to).sub(at).normalize();
      n.set(a.y, a.z, a.x).cross(a).normalize();
      m.crossVectors(a, n);
      const up = max(0, at.y - floor),
        s = [0, 1, 2].map((k) => vertex(b.copy(at).addScaledVector(n, cos(k * 2.094) * r).addScaledVector(m, sin(k * 2.094) * r), ink, 0.6, 0, up)),
        e = vertex(to, ink, 1.35, 0, up);
      for (let k = 0; k < 3; k++) idx.push(s[k], s[(k + 1) % 3], e);
    },
    leaf(at, way, size, ink = inks.leaf, floor = 0) {
      a.copy(way).normalize();
      n.set(-a.z, 0.3, a.x).normalize();
      const up = max(0, at.y - floor),
        p = [[0, 0], [0.45, 0.24], [1, 0], [0.45, -0.24]].map(([u, v], k) => vertex(b.copy(at).addScaledVector(a, u * size).addScaledVector(n, v * size), ink, 0.8 + 0.25 * (k % 2), 0, up));
      idx.push(p[0], p[1], p[2], p[0], p[2], p[3]);
    },
    // 長滿瘤節的一團。
    lump(c, size, { ink = inks.bark, lit = 0, detail = 14, seed = 1, floor = 0, squash = 1 } = {}) {
      const g = new T.IcosahedronGeometry(1, detail),
        p = g.attributes.position,
        // 相同位置共用一個頂點，表面才會圓順。
        seen = new Map();
      for (let i = 0; i < p.count; i++) {
        a.fromBufferAttribute(p, i);
        const key = [a.x, a.y, a.z].map((v) => Math.round(v * 1e4)).join();
        if (seen.has(key)) {
          idx.push(seen.get(key));
          continue;
        }
        const bump = 0.5 * sin(a.x * 3.1 + seed) * sin(a.y * 2.7 + seed * 2) + 0.35 * sin(a.z * 4.3 - seed) * cos(a.x * 5.1),
          crack = abs(sin(a.x * 4.4 + 2 * sin(a.y * 3 + seed) + a.z * 3.1)),
          fold = 1 - (1 - crack) ** 4 * 0.2,
          wart = 0.05 * sin(a.x * 13 + seed) * sin(a.y * 11) * sin(a.z * 12 + seed);
        b.copy(a).multiplyScalar(size * (1 + 0.2 * bump + wart) * fold);
        b.y *= squash;
        b.add(c);
        // 光從裂縫裡透出來。
        seen.set(key, vertex(b, ink, 0.45 + 0.75 * crack, lit * (0.25 + 1.4 * (1 - crack) ** 3), max(0, b.y - floor)));
        idx.push(seen.get(key));
      }
      g.dispose();
    },
    build() {
      let g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
      g.setAttribute('glow', new T.Float32BufferAttribute(glow, 1));
      g.setAttribute('rise', new T.Float32BufferAttribute(rise, 1));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    },
  };
}
// 樹皮：直紋、青苔和從裂縫透出的脈光。wilt 由零到一是枯死塌下的過程，sprout 由零到一是從地裡長出來。
function bark({ glowing = 0x2e5a44, split = 0 } = {}) {
  const u = { clockAt: { value: 0 }, wilt: { value: 0 }, sprout: { value: 1 }, vein: { value: new T.Color(glowing) }, heat: { value: 0 }, split: { value: split } },
    m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute float glow,rise;uniform float wilt,sprout,split;varying float shineAt;varying vec3 grain;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
grain=position;shineAt=glow;
// 藤牆由中間往兩側垮。
float down=split>0.?smoothstep(0.,1.,wilt*2.2-abs(position.x)/split*1.2):wilt*.62;
transformed.y-=rise*(1.-(1.-down*.97)*sprout);
transformed.xz*=1.+.08*down*(1.-step(.001,split));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform float clockAt,wilt,heat;uniform vec3 vein;varying float shineAt;varying vec3 grain;\nfloat hash3(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}\nfloat soft(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+1.),f.x),f.y),f.z);}\nvoid main() {')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float ridge=soft(grain*vec3(19.,5.,19.)),fine=soft(grain*47.);
diffuseColor.rgb*=.62+.62*ridge*(.7+.6*fine);
float mossy=smoothstep(.45,.8,soft(grain*1.9))*smoothstep(.25,.8,normalize(vNormal).y);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.15,.06)*(.7+.6*fine),mossy*.62*(1.-wilt));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4)))*vec3(1.25,1.18,1.1)+.03,wilt*.8);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// 一下一下往外泵，像心跳。
float beat=pow(.5+.5*sin(clockAt*3.1-length(grain.xz)*.9),6.)+.35*pow(.5+.5*sin(clockAt*3.1+.9-length(grain.xz)*.9),10.);
// 只從樹皮的裂縫透出來。
float seam=pow(1.-abs(2.*soft(grain*vec3(7.,2.6,7.))-1.),9.)+.5*pow(1.-abs(2.*soft(grain*vec3(15.,6.,15.)+7.)-1.),12.);
totalEmissiveRadiance+=vein*shineAt*seam*(.5+5.*beat)*(1.-wilt)+vec3(.9,.16,.1)*heat;`,
      );
  };
  m.customProgramCacheKey = () => 'floor43-bark';
  return Object.assign(m, { u });
}

export const flame = {
  vertexShader: 'varying vec2 at;uniform float clockAt,turn;void main(){at=uv;vec3 p=(modelMatrix*vec4(0,0,0,1)).xyz;float s=length(modelMatrix[0].xyz);vec3 side=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));p+=side*s*position.x*(1.+.08*sin(clockAt*7.+turn))+vec3(0,s*position.y*(1.+.1*sin(clockAt*9.+turn*2.)),0);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader: `varying vec2 at;uniform float clockAt,turn;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(at.x*2.-1.,at.y);float w=n(vec2(p.x*2.6+turn,p.y*3.-clockAt*2.6))*.65+n(vec2(p.x*6.,p.y*7.-clockAt*4.4))*.35;
p.x+=(w-.5)*.75*p.y;float body=1.-abs(p.x)/max(.02,(.62*(1.-p.y)*(.35+1.5*pow(p.y+.04,.45))));
float f=smoothstep(0.,.5,body)*(1.-smoothstep(.45,1.05,p.y+w*.3))*smoothstep(0.,.05,at.y);if(f<.01)discard;
gl_FragColor=vec4(mix(vec3(1.5,.32,.04),vec3(2.6,1.7,.7),smoothstep(.35,1.,f*(1.25-p.y)))*f,f);}`,
};

// host：scene、ground、admit、shards、sound(name, options)。
export function createGrove({ scene, ground, admit, shards }) {
  const root = new T.Group(),
    clock = { value: 0 };
  root.name = 'floor43_grove';
  scene.add(root);
  const heightAt = (p) => ground.heightAt(p) ?? 0;
  let made = false,
    ready = false;
  const knots = new Map(),
    boxes = new Map(),
    fires = [],
    rising = [],
    props = new Map();
  let bonds = null,
    lances = null;
  const put = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (mat.u) mat.u.clockAt = clock;
    return m;
  };

  // ---- 樹瘤 ----
  function burl(o, k) {
    const y = heightAt(o),
      w = weaver(),
      rng = random(311 + k * 17),
      to = atan2(altar.x - o.x, altar.z - o.z),
      floor = (p) => heightAt({ x: o.x + p.x, z: o.z + p.z }) - y,
      v = new T.Vector3();
    w.lump(new T.Vector3(0, 1.3, 0), 1.12, { lit: 1, seed: k + 1, squash: 1.16, detail: 20 });
    w.lump(new T.Vector3(0.8 * cos(k), 0.72, 0.8 * sin(k)), 0.74, { lit: 0.8, seed: k + 5 });
    w.lump(new T.Vector3(-0.85 * cos(k + 0.6), 0.6, -0.8 * sin(k + 0.6)), 0.66, { lit: 0.8, seed: k + 9 });
    w.lump(new T.Vector3(0.35 * sin(k), 2.25, 0.3 * cos(k)), 0.5, { lit: 0.7, seed: k + 13 });
    // 板根四面抓進地裡，從瘤頂一路攀下來。
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 2 * PI + rng() * 0.3,
        far = 2.9 + rng() * 3.4,
        bend = (rng() - 0.5) * 1.3,
        top = 1.15 + rng() * 1.35;
      w.tube(
        (t) => {
          const d = 0.5 + far * t ** 1.15,
            b = a + bend * t * t;
          v.set(sin(b) * d, 0, cos(b) * d);
          v.y = floor(v) + top * (1 - t) ** 2.6 * 1.25 + 0.07 * sin(t * 9 + i) * (1 - t) - 0.13 * t;
          return v.clone();
        },
        (t) => 0.27 * (1 - t * 0.88) + 0.015,
        { steps: 22, floor, seed: i, lit: i % 2 ? 0.5 : 0.12, gnarl: 0.2 },
      );
    }
    // 供血的主根，貼著地面往祭壇去。
    for (const s of [0, 1, 2]) {
      const run = 21 - 5 * s;
      w.tube(
        (t) => {
          const d = 0.4 + run * t,
            side = 0.7 * (s - 1) + 1.5 * sin(t * 4.2 + s * 2 + k) * t + 0.35 * sin(t * 17 + s);
          v.set(sin(to) * d + cos(to) * side, 0, cos(to) * d - sin(to) * side);
          v.y = floor(v) + 0.12 + 0.2 * sin(t * 13 + s * 2) * (1 - t * 0.6) + 0.8 * exp(-d * 0.9) - 0.34 * t ** 3;
          return v.clone();
        },
        (t) => 0.26 * (1 - 0.6 * t),
        { steps: 66, floor, seed: s + 20, lit: 0.85, gnarl: 0.18 },
      );
    }
    // 破土翹起的刺和幾片枯葉。
    for (let i = 0; i < 26; i++) {
      const a = rng() * 2 * PI,
        up = rng(),
        r = 1.02 * Math.sqrt(1 - (up - 0.35) ** 2),
        at = new T.Vector3(sin(a) * r, 1 + up * 1.3, cos(a) * r);
      w.thorn(at, at.clone().add(new T.Vector3(sin(a) * 0.24, 0.05 + 0.16 * rng(), cos(a) * 0.24)), 0.045);
    }
    const mat = bark({ glowing: 0x3f9168 }),
      m = put(w.build(), mat, o.x, y, o.z);
    root.add(m);
    knots.set(o.id, { o, y, m, u: mat.u, heart: 1.25, tall: 3.2, cut: false, wilt: 0, jolt: 0 });
  }

  // ---- 藤牆 ----
  function hedge(o, k) {
    const y = heightAt(o),
      a = homeward,
      w = weaver(),
      rng = random(97 + k * 31),
      world = (x, z) => ({ x: o.x + x * cos(a) + z * sin(a), z: o.z - x * sin(a) + z * cos(a) }),
      floor = (p) => heightAt(world(p.x, p.z)) - y,
      v = new T.Vector3(),
      tall = (x) => 3.1 * (1 - 0.5 * smooth((abs(x) - 0.6 * o.half) / (0.4 * o.half)));
    // 橫著盤過去的粗藤，一根壓著一根。
    for (let i = 0; i < 17; i++) {
      const from = -o.half + rng() * o.half * 1.1,
        to = min(o.half, from + o.half * (0.75 + 0.6 * rng())),
        lift = 0.12 + 0.8 * rng(),
        deep = (rng() - 0.5) * 1.1,
        ph = rng() * 9,
        size = 0.075 + 0.085 * rng() ** 2;
      const path = (t) => {
        const x = from + (to - from) * t;
        v.set(x, 0, deep + 0.42 * sin(x * 0.72 + ph) + 0.12 * sin(x * 2.3 + ph));
        v.y = floor(v) + max(0.02, tall(x) * lift * (0.62 + 0.38 * sin(x * 0.52 + ph * 2)) * smooth(t * 7) * smooth((1 - t) * 7));
        return v.clone();
      };
      w.tube(path, (t) => size * (0.55 + 0.45 * sin(t * PI)), { steps: 72, sides: 6, floor, seed: i, lit: i % 3 ? 0 : 0.35, ink: i % 4 ? inks.bark : inks.pale, gnarl: 0.12 });
      for (let j = 0; j < 38; j++) {
        const at = path(rng()),
          b = rng() * 2 * PI,
          l = 0.13 + 0.2 * rng();
        w.thorn(at, new T.Vector3(at.x + (rng() - 0.5) * l, at.y + sin(b) * l, at.z + cos(b) * l * 1.3), 0.022 + 0.012 * rng(), inks.thorn, floor(at));
      }
      for (let j = 0; j < 16; j++) {
        const at = path(rng());
        w.leaf(at, new T.Vector3(rng() - 0.5, rng() * 0.6 - 0.35, rng() - 0.5), 0.14 + 0.16 * rng(), rng() < 0.4 ? inks.pale : inks.leaf, floor(at));
      }
    }
    // 拱起又插回地裡的主藤，撐出整道牆的骨架。
    for (let i = 0; i < 24; i++) {
      const x0 = ((i + 0.5) / 24) * 2 * o.half - o.half,
        reach = (1.4 + 2.2 * rng()) * (rng() < 0.5 ? -1 : 1),
        h = tall(x0) * (0.72 + 0.42 * rng()),
        z0 = (rng() - 0.5) * 1.2,
        z1 = (rng() - 0.5) * 1.6,
        size = 0.1 + 0.1 * rng();
      const path = (t) => {
        v.set(x0 + reach * t + 0.2 * sin(t * 8 + i), 0, z0 + (z1 - z0) * t + 0.25 * sin(t * 6 + i));
        v.y = floor(v) - 0.15 + h * sin(PI * t) ** 0.8;
        return v.clone();
      };
      w.tube(path, (t) => size * (1.15 - 0.5 * t), { steps: 26, sides: 7, floor, seed: i + 40, lit: i % 4 ? 0 : 0.4 });
      for (let j = 0; j < 14; j++) {
        const at = path(0.08 + 0.84 * rng()),
          b = rng() * 2 * PI,
          l = 0.18 + 0.24 * rng();
        w.thorn(at, new T.Vector3(at.x + (rng() - 0.5) * 0.2, at.y + sin(b) * l, at.z + cos(b) * l), 0.036, inks.thorn, floor(at));
      }
    }
    // 中間打結的一團，砍的就是這裡。
    w.lump(new T.Vector3(0, 1.15, 0), 0.62, { lit: 1, seed: k + 3 });
    for (let i = 0; i < 7; i++)
      w.tube(
        (t) => {
          const b = t * 7 + i * 0.9;
          return new T.Vector3(sin(b) * 0.68, 1.15 + 0.62 * sin(b * 0.62 + i * 1.7), cos(b) * 0.5);
        },
        () => 0.075,
        { steps: 34, sides: 6, seed: i, lit: 0.6 },
      );
    const mat = bark({ glowing: 0x3f9168, split: o.half }),
      m = put(w.build(), mat, o.x, y, o.z);
    m.rotation.y = a;
    root.add(m);
    // 牆擋住人也擋住鏡頭。枯掉以後把底抬高，等於拿走。
    const walls = [-1, 0, 1].map((s) => {
      const p = world((s * o.half * 2) / 3, 0);
      return { ...p, c: cos(a), s: sin(a), hw: o.half / 3, hd: 0.72, top: y + 3, base: 0, reach: hypot(o.half / 3, 0.72) };
    });
    ground.add(walls);
    knots.set(o.id, { o, y, m, u: mat.u, heart: 1.15, tall: 2.3, cut: false, wilt: 0, jolt: 0, walls });
  }

  // ---- 營火 ----
  function camp() {
    const y = heightAt(hearth),
      at = new T.Group(),
      rng = random(9),
      w = weaver(),
      rock = new T.MeshStandardMaterial({ color: 0x77736b, roughness: 0.95, flatShading: true }),
      v = new T.Vector3();
    at.position.set(hearth.x, y, hearth.z);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI,
        g = new T.DodecahedronGeometry(0.17 + 0.06 * rng(), 0),
        m = put(g, rock, sin(a) * 0.68, 0.07, cos(a) * 0.68);
      m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      m.scale.y = 0.75;
      at.add(m);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      w.tube((t) => v.set(sin(a) * 0.5 * (1 - t), 0.06 + 0.4 * t, cos(a) * 0.5 * (1 - t)).clone(), (t) => 0.06 - 0.02 * t, { steps: 6, ink: inks.dead, seed: i });
    }
    // 兩段當座位的倒木。
    for (const s of [-1, 1]) w.tube((t) => v.set(s * 1.75 + 0.1 * sin(t * 3), 0.2, (t - 0.5) * 1.9).clone(), () => 0.21, { steps: 12, sides: 10, ink: inks.pale, seed: s + 4, gnarl: 0.07 });
    at.add(put(w.build(), bark()));
    ground.add([{ x: hearth.x, z: hearth.z, r: 0.72, top: 0.5, base: 0, reach: 0.72 }]);
    const sheet = new T.PlaneGeometry(1, 1.35);
    sheet.translate(0, 0.62, 0);
    for (let i = 0; i < 2; i++) {
      const f = put(sheet, new T.ShaderMaterial({ ...flame, uniforms: { clockAt: clock, turn: { value: i * 4.3 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide }), 0, 0.06, 0);
      f.scale.setScalar(1.35 - 0.4 * i);
      f.renderOrder = 3 + i;
      at.add(f);
    }
    // 地面和倒木上映著的火光。
    const glow = put(new T.CircleGeometry(2.7, 28).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { clockAt: clock }, vertexShader: 'varying vec2 at;void main(){at=position.xz/2.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 at;uniform float clockAt;void main(){float d=length(at);gl_FragColor=vec4(vec3(1.,.42,.12)*pow(max(0.,1.-d),2.)*(.34+.05*sin(clockAt*11.)+.04*sin(clockAt*17.3)),1.);}', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), 0, 0.1, 0);
    glow.renderOrder = 1;
    at.add(glow);
    fires.push({ at, spark: 0 });
    root.add(at);
  }

  // ---- 鐵箱 ----
  function chest(o) {
    const { at, lid } = coffer();
    at.position.set(o.x, heightAt(o) - 0.02, o.z);
    at.rotation.y = homeward + (o.id === 'chest1' ? 0.7 : -0.5);
    ground.add([{ x: o.x, z: o.z, r: 0.5, top: 0.8, base: 0, reach: 0.5 }]);
    root.add(at);
    boxes.set(o.id, { o, at, lid, open: false, k: 0 });
  }

  // ---- 祭壇 ----
  // 把蒼骨鎖在原地的粗根。牠起身時全部崩斷。
  function seal() {
    const y = heightAt(altar),
      w = weaver(),
      v = new T.Vector3(),
      floor = (p) => heightAt({ x: altar.x + p.x, z: altar.z + p.z }) - y;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI + 0.2,
        over = 1.5 + 0.9 * sin(i * 2.3) ** 2,
        away = 3.4 + (i % 3) * 0.8;
      w.tube(
        (t) => {
          const d = away * (1 - t) + 0.62 * t,
            b = a + 1.5 * t * t;
          v.set(sin(b) * d, 0, cos(b) * d);
          v.y = floor(v) - 0.2 * (1 - t) + over * smooth(t * 1.15) + 0.35 * sin(t * PI);
          return v.clone();
        },
        (t) => 0.19 * (1 - 0.55 * t),
        { steps: 30, floor, seed: i, lit: 0.9, gnarl: 0.2 },
      );
    }
    const mat = bark({ glowing: 0x3f9168 });
    bonds = { m: put(w.build(), mat, altar.x, y, altar.z), u: mat.u };
    root.add(bonds.m);
  }
  // 四支行會斷矛，打完才看得清矛桿上的鋼印。
  function relics() {
    const y = heightAt(spears),
      at = new T.Group(),
      shaft = new T.CylinderGeometry(0.032, 0.036, 1.5, 8),
      band = new T.CylinderGeometry(0.041, 0.041, 0.16, 8),
      pole = new T.MeshStandardMaterial({ color: 0x6b4f34, roughness: 0.75 });
    [0xc9a24e, 0x6fa3c8, 0xc9543a, 0xa98d68].forEach((c, i) => {
      const s = new T.Group();
      s.add(put(shaft, pole, 0, 0.62, 0), put(band, new T.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.6 }), 0, 0.88, 0));
      const stub = put(new T.ConeGeometry(0.03, 0.2, 5), pole, 0.006, 1.46, 0);
      s.add(stub);
      s.position.set((i - 1.5) * 0.42, 0, 0.12 * sin(i * 3));
      s.rotation.set(0.16 * sin(i * 2 + 1), i, 0.2 * (i - 1.5) * 0.5);
      at.add(s);
    });
    at.position.set(spears.x, y, spears.z);
    at.rotation.y = homeward;
    at.visible = false;
    root.add(at);
    lances = at;
  }

  // ---- 戰鬥中冒出來的 ----
  // 地刺：一叢尖木樁，竄上來再縮回去。
  const spike = (() => {
    const w = weaver(),
      rng = random(5),
      v = new T.Vector3();
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 17) * 0.86,
        h = (1.25 - 0.6 * r) * (0.75 + 0.5 * rng());
      w.tube((t) => v.set(sin(a) * r * (1 + 0.35 * t), h * t - 0.08, cos(a) * r * (1 + 0.35 * t)).clone(), (t) => 0.1 * (1 - t) ** 0.8 + 0.004, { steps: 6, sides: 5, ink: i % 3 ? inks.pale : inks.bark, seed: i, gnarl: 0.1 });
    }
    return w.build();
  })();
  // 枯木劍：一截劈裂的樹幹，頂端是尖的。
  const trunk = (() => {
    const w = weaver(),
      rng = random(23),
      v = new T.Vector3();
    w.tube((t) => v.set(0.1 * sin(t * 4), 3.9 * t - 0.2, 0.08 * sin(t * 5 + 1)).clone(), (t) => 0.62 * (1 - t) ** 0.62 + 0.012, { steps: 22, sides: 11, ink: inks.dead, gnarl: 0.17, lit: 0.8 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        h = 0.7 + 0.28 * i;
      w.tube((t) => v.set(sin(a) * (0.35 + 0.55 * t), h + 0.75 * t, cos(a) * (0.35 + 0.55 * t)).clone(), (t) => 0.09 * (1 - t) + 0.005, { steps: 5, sides: 5, ink: inks.dead, seed: i });
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + rng() * 0.4;
      w.tube((t) => v.set(sin(a) * (0.4 + 0.75 * t), 0.5 * (1 - t) ** 2 - 0.05, cos(a) * (0.4 + 0.75 * t)).clone(), (t) => 0.15 * (1 - t) + 0.01, { steps: 6, sides: 5, seed: i });
    }
    return w.build();
  })();
  // 外圈的荊棘，內緣五公尺、外緣七公尺。
  const crown = (() => {
    const w = weaver(),
      rng = random(41),
      v = new T.Vector3();
    for (let i = 0; i < 15; i++) {
      const r0 = 5.2 + 1.6 * rng(),
        ph = rng() * 7,
        run = 1.6 + 1.4 * rng();
      const path = (t) => {
        const a = ph + run * t,
          r = r0 + 0.22 * sin(a * 9 + i);
        return v.set(sin(a) * r, 0.06 + 0.62 * abs(sin(a * 5 + i)) * smooth(t * 6) * smooth((1 - t) * 6), cos(a) * r).clone();
      };
      w.tube(path, (t) => 0.08 * sin(PI * (0.06 + 0.88 * t)) + 0.01, { steps: 46, sides: 5, seed: i, lit: i % 2 ? 0.7 : 0 });
      for (let j = 0; j < 26; j++) {
        const at = path(rng()),
          b = rng() * 6.28;
        w.thorn(at, new T.Vector3(at.x + (rng() - 0.5) * 0.24, at.y + 0.2 + 0.15 * rng(), at.z + 0.14 * sin(b)), 0.03);
      }
    }
    return w.build();
  })();
  const stock = [];
  function spare(geo) {
    let o = stock.find((s) => s.geo === geo && !s.busy);
    if (!o) {
      const mat = bark({ glowing: 0x3f9168 });
      o = { geo, m: onStage(put(geo, mat)), u: mat.u };
      root.add(o.m);
      stock.push(o);
    }
    o.busy = true;
    o.m.visible = true;
    o.u.wilt.value = o.u.heat.value = 0;
    o.u.sprout.value = 0.001;
    return o;
  }
  const free = (o) => ((o.busy = false), (o.m.visible = false));
  const chips = [inks.pale, inks.dead, [0.35, 0.3, 0.22]].map((c) => c.map((v) => v * 1.4)),
    ash = [[0.9, 1.5, 1.1], [0.35, 0.95, 0.62], [0.6, 0.5, 0.36]];

  // 存檔裡已經開過的箱子、打完的祭壇。場景還沒搭好時先記著。
  let past = {};
  const recall = (o) => {
    past = o;
    if (!made) return;
    for (const id of past.chests ?? []) (boxes.get(id).open = true), (boxes.get(id).k = 1);
    if (past.warden) {
      bonds.gone = true;
      bonds.m.visible = false;
      lances.visible = true;
    }
  };
  function build() {
    made = true;
    burls.forEach(burl);
    hedges.forEach(hedge);
    camp();
    chests.forEach(chest);
    seal();
    relics();
    recall(past);
    onStage(root);
    root.visible = false;
    admit(root, () => {
      ready = true;
      root.visible = true;
    });
  }
  const point = (k, up) => new T.Vector3(k.o.x, k.y + up, k.o.z);
  return {
    root,
    has: (id) => knots.has(id),
    heart: (id) => point(knots.get(id), knots.get(id).heart),
    top: (id, out) => (ready && knots.has(id) ? out.copy(point(knots.get(id), knots.get(id).tall)) : null),
    struck(id, from) {
      const k = knots.get(id);
      k.jolt = 1;
      const p = point(k, k.heart + 0.3 * (Math.random() - 0.5)),
        way = new T.Vector3(from.x - p.x, 0.35, from.z - p.z).normalize();
      shards.chips(p.addScaledVector(way, 0.75), way, 16, chips, 2.4);
    },
    // 斷了：碎屑噴開，脈光熄滅，整團塌下去。
    sever(id) {
      const k = knots.get(id);
      k.cut = true;
      k.walls?.forEach((o) => (o.base = 99));
      shards.chips(point(k, k.heart), new T.Vector3(0, 1, 0), 90, [...ash, ...chips], 3.2);
    },
    // 冒出一叢地刺。
    erupt({ x, z, radius }) {
      const o = spare(spike);
      o.m.position.set(x, heightAt({ x, z }), z);
      o.m.rotation.y = Math.random() * 6;
      o.m.scale.set(radius, 1 + 0.25 * radius, radius);
      rising.push({ o, t: 0, life: 0.75 });
      shards.chips(o.m.position.clone().add({ x: 0, y: 0.3, z: 0 }), new T.Vector3(0, 1, 0), 14, chips, 3);
    },
    trap(t) {
      const o = spare(t.kind === 'pillar' ? trunk : crown);
      o.m.position.set(t.x, heightAt(t), t.z);
      o.m.rotation.y = t.turn ?? Math.random() * 6;
      o.m.scale.setScalar(1);
      props.set(t.id, { t, o });
      if (t.kind === 'pillar') shards.chips(o.m.position.clone().add({ x: 0, y: 0.3, z: 0 }), new T.Vector3(0, 1, 0), 7, chips, 2.6);
    },
    chop(t) {
      const p = props.get(t.id);
      if (p) shards.chips(p.o.m.position.clone().add({ x: 0, y: 1.2, z: 0 }), new T.Vector3(0, 0.4, 0), 12, chips, 2.2);
    },
    holds: (t) => props.has(t.id),
    clear(t) {
      const p = props.get(t.id);
      if (!p) return;
      props.delete(t.id);
      if (t.kind === 'pillar') {
        for (const up of [0.7, 1.7, 2.7]) shards.chips(p.o.m.position.clone().add({ x: 0, y: up, z: 0 }), new T.Vector3(0, 0.5, 0), t.blown ? 9 : 5, t.blown ? [...ash, ...chips] : chips, t.blown ? 4.2 : 2);
        free(p.o);
      } else rising.push({ o: p.o, t: 9, life: 9.4 });
    },
    recall,
    // 蒼骨起身，鎖住牠的根全部崩斷。
    release() {
      if (!bonds || bonds.gone) return;
      bonds.gone = true;
      bonds.m.visible = false;
      const p = bonds.m.position;
      for (let k = 0; k < 9; k++) shards.chips(new T.Vector3(p.x + 1.6 * sin(k * 0.7), p.y + 1 + 0.12 * k, p.z + 1.6 * cos(k * 0.7)), new T.Vector3(sin(k * 0.7), 0.5, cos(k * 0.7)), 11, [...ash, ...chips], 3.6);
    },
    bind() {
      if (bonds && !past.warden) ((bonds.gone = false), (bonds.m.visible = true));
    },
    open(id) {
      const b = boxes.get(id);
      if (!b || b.open) return;
      b.open = true;
      shards.chips(b.at.position.clone().add({ x: 0, y: 0.6, z: 0 }), new T.Vector3(0, 1, 0), 26, [[2.4, 1.7, 0.6], [2.6, 2.2, 1.3]], 1.8);
    },
    lances(on) {
      if (lances) lances.visible = on;
    },
    // 樹瘤還活著時離最近一處多遠，地底的聲音照它變大變小。
    pulse(p) {
      let d = Infinity;
      for (const k of knots.values()) if (!k.walls && !k.cut) d = min(d, hypot(k.o.x - p.x, k.o.z - p.z));
      return d;
    },
    update(dt, eye, foes) {
      const away = min(...[...burls, altar].map((o) => hypot(o.x - eye.x, o.z - eye.z)));
      if (!made) {
        if (away < 240) build();
        return false;
      }
      root.visible = ready && away < 260;
      if (!root.visible) return false;
      clock.value = (clock.value + dt) % 1000;
      for (const q of foes) {
        const k = knots.get(q.id);
        if (k && q.state === 'dead' && !k.cut) {
          // 存檔裡早就斷了。
          k.cut = true;
          k.wilt = 1;
          k.walls?.forEach((o) => (o.base = 99));
        }
      }
      for (const k of knots.values()) {
        k.wilt = min(1, k.wilt + (k.cut ? dt / 1.5 : 0));
        k.jolt = max(0, k.jolt - dt * 5);
        k.u.wilt.value = smooth(k.wilt);
        k.u.heat.value = 0.32 * k.jolt * k.jolt;
        k.m.scale.setScalar(1 + 0.025 * k.jolt * sin(k.jolt * 20));
        k.m.visible = hypot(k.o.x - eye.x, k.o.z - eye.z) < 150;
      }
      for (const b of boxes.values()) {
        b.k = min(1, b.k + (b.open ? dt * 2.2 : 0));
        b.lid.rotation.x = -1.75 * (1 - (1 - b.k) ** 3);
      }
      for (const f of fires)
        if ((f.spark -= dt) < 0) {
          f.spark = 0.25 + Math.random() * 0.5;
          shards.chips(f.at.position.clone().add({ x: 0, y: 0.7, z: 0 }), new T.Vector3(0, 1, 0), 1, [[2.6, 1, 0.25]], 0.7);
        }
      for (let i = rising.length; i--; ) {
        const r = rising[i];
        r.t += dt;
        r.o.u.sprout.value = max(0.001, min(1 - (1 - min(1, r.t / 0.07)) ** 2, smooth((r.life - r.t) / 0.32)));
        if (r.t >= r.life) free(r.o), rising.splice(i, 1);
      }
      for (const { t, o } of props.values()) {
        o.u.sprout.value = max(0.001, 1 - (1 - min(1, t.t / 0.13)) ** 3);
        // 引爆前由裡往外燒紅。
        if (t.kind === 'pillar') o.u.heat.value = 0.5 * smooth((t.t - 0.15) / 0.75) * (0.75 + 0.25 * sin(t.t * 26));
      }
      return true;
    },
    reset() {
      for (const { o } of props.values()) free(o);
      props.clear();
      for (const r of rising.splice(0)) free(r.o);
    },
    dispose() {
      root.traverse((o) => o.isMesh && (o.geometry.dispose(), o.material.dispose()));
      root.removeFromParent();
    },
  };
}
