// 鏡堤：水門外走進海裡的濕階、三座藍蓮航標和升起的石台、回城的滑索，還有踏潮靴一步一塊的浮冰。
// 位置和規則在 tide-plan.js，這裡只負責畫面。
import { T, Batch, ball, group, iron, matte, metal, pi, post, random, ring, round, stone, tau } from './kit.js';
import { cable, hemp, wetSteps } from './harbor.js';
import { wornBlock } from './lane.js';
import { gate, step } from './layout.js';
import { scenery } from './cull.js';
import { onStage } from './foes.js';
import { coffer } from './coffer.js';
import { LEVEL, buoys, hoard, ice, isle, solids, spotOf, stair, stairEnd } from './tide-plan.js';

const { sin, cos, min, max, hypot, exp, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const BRASS = 0xb98a44,
  SLATE = 0x3f5564;
// 滑索掛在航標頂上的高度，和曬索亭簷下的那一頭。
export const HOOK = LEVEL + 4.35;
export const anchor = { ...spotOf(-7.6, gate - 10.6), y: 3.2 };

// ---- 浮冰 ----
const FLOES = ice.keep + 8;
const slab = (() => {
  // 六角的薄板，邊緣往下收，頂面多切幾圈，霜才有起伏。
  const p = [],
    id = [],
    rings = 5,
    many = 36,
    rim = (a) => 1 / max(0.5, cos((((a % (PI / 3)) + PI / 3) % (PI / 3)) - PI / 6)) * cos(PI / 6);
  p.push(0, 0, 0);
  for (let i = 1; i <= rings + 1; i++)
    for (let k = 0; k < many; k++) {
      const a = (k / many) * tau,
        r = rim(a) * (i > rings ? 0.86 : i / rings);
      p.push(sin(a) * r, i > rings ? -1 : 0, cos(a) * r);
    }
  for (let k = 0; k < many; k++) {
    const n = (k + 1) % many;
    id.push(0, 1 + k, 1 + n);
    for (let i = 0; i < rings; i++) {
      const a = 1 + i * many;
      id.push(a + k, a + many + k, a + n, a + n, a + many + k, a + many + n);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  return g;
})();
// how 是長成多少、裂開多少、粗不粗、花紋。
function frost() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0, transparent: true, depthWrite: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 how;varying vec4 vHow;varying vec3 own;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHow=how;own=position;');
    s.fragmentShader =
      `varying vec4 vHow;varying vec3 own;
float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec2 cell(vec2 p){vec2 b=floor(p),f=fract(p);float a=9.,c=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=vec2(hh(b+g),hh(b+g+37.));float d=length(g+o-f);if(d<a){c=a;a=d;}else c=min(c,d);}return vec2(a,c-a);}
` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec2 q=own.xz;float d=length(q),t=atan(q.x,q.y);vec2 z=q*3.1+vHow.w*17.;
   // 冰晶由中心往外長，邊緣是針狀的霜。
   float needle=nn(vec2(t*9.+vHow.w*5.,d*2.))*.5+nn(vec2(t*23.,d*5.+vHow.w))*.5;
   if(d>vHow.x*(1.06+.3*needle))discard;
   vec2 c=cell(z);float seam=smoothstep(.07,.0,c.y),star=pow(abs(cos(t*3.)),26.)*smoothstep(.95,.1,d);
   float grain=nn(q*22.+vHow.w*9.);
   vec3 deep=vec3(.2,.44,.56),pale=vec3(.82,.93,.98);
   float white=.34+.3*nn(q*2.4+vHow.w*3.)+.34*smoothstep(.62,1.,d)+.18*star+.12*grain;
   vec3 body=mix(deep,pale,clamp(white,0.,1.));
   // 粗霜：一道道隆起的白稜，看上去又乾又糙。
   float rime=smoothstep(.32,.62,nn(vec2(q.x*13.+q.y*4.,q.y*3.)+vHow.w*7.)*.6+grain*.45);
   body=mix(body,mix(vec3(.66,.75,.8),vec3(1.02),rime),vHow.z*.92);
   float gap=smoothstep(.02+.12*vHow.y,.0,c.y)*smoothstep(0.,.25,vHow.y);
   body=mix(body,vec3(.03,.16,.24),gap*.95);
   body+=seam*.1*(1.-vHow.y);
   diffuseColor.rgb=body;
   diffuseColor.a=mix(.8+.18*vHow.z,.0,smoothstep(.72,1.,vHow.y))*(own.y<-.3?.75:1.);`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.24+.3*nn(own.xz*15.),.92,vHow.z);');
  };
  m.customProgramCacheKey = () => 'f043-floe';
  return m;
}

// ---- 航標 ----
// 蓮瓣：一片往上收尖、兩側微微捲起的瓷瓣，根部在原點。
const petal = (() => {
  const p = [],
    hue = [],
    id = [],
    n = 9,
    w = 6,
    low = new T.Color(0x2f86b4),
    high = new T.Color(0xd4f0fb),
    c = new T.Color();
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= w; j++) {
      const v = i / n,
        u = (j / w) * 2 - 1,
        wide = 0.36 * sin(PI * min(1, v * 0.82 + 0.16)) ** 0.8 * (1 - 0.92 * smooth((v - 0.72) / 0.28));
      p.push(u * wide, v * 1.16, 0.3 * v * v - 0.16 * v + 0.16 * u * u * (1 - 0.5 * v));
      c.copy(low).lerp(high, smooth(v * 1.1) * 0.85 + 0.15 * (1 - u * u));
      hue.push(...c.toArray());
      if (i && j) {
        const a = i * (w + 1) + j;
        id.push(a - 1, a - w - 2, a, a, a - w - 2, a - w - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(hue, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  return g;
})();
const layers = [
  { many: 6, size: 0.82, shut: -0.1, open: 0.42, up: 0.1, turn: 0 },
  { many: 8, size: 1, shut: -0.02, open: 0.86, up: 0.02, turn: 0.4 },
  { many: 10, size: 1.08, shut: 0.06, open: 1.28, up: -0.06, turn: 0.1 },
];
// 遠遠看得見的燈暈。
const halo = {
  vertexShader: 'varying vec2 at;uniform float size;void main(){at=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*size;c.z+=.6;gl_Position=projectionMatrix*c;}',
  fragmentShader: 'varying vec2 at;uniform float power;uniform vec3 tint;void main(){float d=length(at);if(d>1.)discard;float f=pow(1.-d,3.)*.8+pow(1.-d,12.)*1.6;gl_FragColor=vec4(tint*f*power,1.);}',
};
// 燈在水面上拉長的倒影。
const glade = {
  vertexShader: 'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 at;uniform float power,now;uniform vec3 tint;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float d=length(at);float w=n(vec2(at.x*9.,at.y*34.-now*1.1))*.6+n(vec2(at.x*21.,at.y*70.+now*1.7))*.4;
gl_FragColor=vec4(tint*smoothstep(.42,.72,w)*pow(max(0.,1.-d),1.6)*power,1.);}`,
};

export function createTideScene({ scene, ground, admit, shards, embers, surf }) {
  const sea = group(scene, -step),
    root = new T.Group(),
    stage = new T.Group(),
    clock = { value: 0 },
    marks = new Map();
  sea.name = 'floor43_mirror';
  root.name = 'floor43_mirror_still';
  stage.name = 'floor43_mirror_stage';
  sea.add(root, stage);
  let state = 'away',
    past = {},
    ropes = null,
    crest = null,
    near = Infinity;

  // ---- 濕階 ----
  function stairs(b) {
    const rand = random(431),
      wet = wetSteps(),
      { half, count, rise, tread } = stair;
    // 只鋪水面上下看得到的幾級，再深就沒入水裡。
    for (let j = 0; j < count; j++) {
      const top = -rise * (j + 1) + 0.05,
        z = -(j + 0.5) * tread;
      if (top < LEVEL - 0.7) break;
      for (let i = -10; i <= 10; i++) {
        const x = clamp((i + (j % 2) * 0.5) * 1.01, -half + 0.4, half - 0.4);
        b.add(wornBlock, wet, [0xb19b75, 0xc6a784, 0x98846c, 0xbd9e7a][Math.floor(rand() * 4)], x, top - 0.159 + (rand() - 0.5) * 0.02, z, 0.995, 0.318, 0.673, 0, 0, (rand() - 0.5) * 0.0035);
      }
      b.b(wet, 0x71583c, 0, top - 0.42, z, half * 2, 0.5, tread * 0.98);
    }
    // 兩側的擋土牆，一層層的條石，頂上壓一道光滑的石條。
    const long = stairEnd - stair.from;
    for (const s of [-1, 1]) {
      const x = s * (half + 0.42);
      for (let k = 0; k < 9; k++)
        for (let y = 0; y < 6; y++) b.add(wornBlock, wet, [0x947a56, 0xae8864, 0x90704c][(k + y) % 3], x + (rand() - 0.5) * 0.04, 0.12 - y * 0.42, -0.55 - k * 1.12 - (y % 2) * 0.3, 0.84, 0.415, 1.1);
      for (let k = 0; k < 8; k++) b.add(wornBlock, wet, 0xd5b890, x, 0.43, -0.6 - k * 1.27, 0.98, 0.2, 1.25);
      // 牆端的繫船石樁，上頭一盞防風燈。
      const z = -long + 0.1;
      b.add(round, stone, 0xa8967a, x, 0.2, z, 0.62, 2.6, 0.62);
      b.add(round, stone, 0xc4b08c, x, 1.56, z, 0.72, 0.18, 0.72);
      b.add(ring, metal, BRASS, x, 1.2, z, 0.63, 0.63, 1.6, 0, pi / 2);
      for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) b.b(metal, iron, x + u, 1.95, z + v, 0.035, 0.62, 0.035);
      b.add(round, metal, SLATE, x, 2.3, z, 0.3, 0.09, 0.3);
      b.add(ball, metal, BRASS, x, 2.42, z, 0.08, 0.1, 0.08);
      b.add(round, lampglass, 0xffffff, x, 1.93, z, 0.12, 0.5, 0.12);
      // 牆身上一個繫纜的鐵環。
      b.add(ring, metal, iron, x - s * 0.46, -0.6, -4.2, 0.2, 0.2, 1.4, pi / 2);
    }
    // 潮位尺：紅白相間的一根木尺，釘在右側牆上。
    for (let k = 0; k < 9; k++) b.b(matte, k % 2 ? 0xe8e0d0 : 0xa8382e, half + 0.0, -0.2 - k * 0.28, -6.4, 0.05, 0.28, 0.26);
  }
  const lampglass = new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb050, emissiveIntensity: 1.3, roughness: 0.4 }),
    porcelain = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.15, side: T.DoubleSide });

  // 一座航標：石座、銅箍、花梗、三層蓮瓣。
  function beacon(o) {
    const [x, r] = o.sea,
      g = new T.Group(),
      body = new T.Group(),
      b = new Batch(),
      rand = random(500 + r);
    g.position.set(x, LEVEL, -r);
    // 浮筒：八角的烏木筒身，銅箍，水線上一圈綠鏽。
    b.add(round, stone, 0x7c8a90, 0, 0.1, 0, 0.92, 0.9, 0.92);
    b.add(round, metal, SLATE, 0, 0.6, 0, 0.8, 0.2, 0.8);
    for (const [y, s] of [[-0.12, 0.95], [0.34, 0.95], [0.72, 0.8]]) b.add(ring, metal, BRASS, 0, y, 0, s, s, 1.5, 0, pi / 2);
    for (let k = 0; k < 12; k++) b.add(ball, metal, BRASS, 0.93 * sin((k * tau) / 12), 0.12, 0.93 * cos((k * tau) / 12), 0.05, 0.05, 0.05);
    b.add(round, metal, 0x4e6a72, 0, 1.4, 0, 0.27, 1.5, 0.27);
    for (let k = 0; k < 8; k++) b.b(metal, BRASS, 0.27 * sin((k * tau) / 8), 1.4, 0.27 * cos((k * tau) / 8), 0.04, 1.5, 0.04, (k * tau) / 8);
    b.add(round, metal, BRASS, 0, 2.14, 0, 0.44, 0.1, 0.44);
    b.add(ball, metal, SLATE, 0, 2.2, 0, 0.4, 0.22, 0.4);
    // 花心的燈和掛滑索的吊臂。
    b.add(post, metal, 0x4e6a72, 0, 3.4, 0, 0.05, 2.1, 0.05);
    b.add(ring, metal, BRASS, 0, HOOK - LEVEL, 0, 0.17, 0.17, 2.2);
    b.add(round, metal, SLATE, 0, HOOK - LEVEL, 0, 0.12, 0.09, 0.12, 0, pi / 2);
    // 繫在浮筒上的舊纜和幾片藤壺。
    for (let k = 0; k < 16; k++) b.add(ball, matte, k % 3 ? 0xc9c2ae : 0x7d8c6a, 0.93 * sin(k * 2.4), -0.22 + 0.2 * rand(), 0.93 * cos(k * 2.4), 0.05 + 0.05 * rand(), 0.045, 0.05 + 0.04 * rand());
    b.finish(body);
    const flowers = layers.map((l) => {
        const m = new T.InstancedMesh(petal, porcelain.clone(), l.many);
        body.add(m);
        return m;
      }),
      core = new T.MeshStandardMaterial({ color: 0xcdefff, emissive: 0x6fd8ff, emissiveIntensity: 0.1, roughness: 0.3 }),
      bulb = new T.Mesh(new T.SphereGeometry(0.21, 18, 12), core),
      veil = (shader, geo, u) => new T.Mesh(geo, new T.ShaderMaterial({ ...shader, uniforms: { power: { value: 0 }, tint: { value: new T.Color(0.5, 1.15, 1.6) }, now: clock, ...u }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide })),
      light = veil(halo, new T.PlaneGeometry(1, 1), { size: { value: 5 } }),
      shine = veil(glade, new T.PlaneGeometry(9, 9).rotateX(-pi / 2));
    bulb.position.y = 2.62;
    light.position.y = 2.62;
    shine.position.y = 0.04;
    body.add(bulb);
    g.add(body, light, shine);
    // 石台：一圈圈的六角石板，邊上一道銅箍，靠城的一側放著防潮鹽盒。
    const rise = new T.Group(),
      s = new Batch(),
      top = isle.top - LEVEL;
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const px = (i + (j & 1) * 0.5) * 0.88,
          pz = j * 0.76;
        if (hypot(px, pz) > isle.radius - 0.28 || hypot(px, pz) < 0.6) continue;
        s.add(hexagon, stone, [0xb9c2c4, 0xa7b2b6, 0xc7cbc6, 0x98a6ac][Math.floor(rand() * 4)], px, top - 0.13 + rand() * 0.02, pz, 0.49, 0.3, 0.49, pi / 6);
      }
    s.add(round, stone, 0x66757c, 0, top - 0.42, 0, isle.radius - 0.1, 0.62, isle.radius - 0.1);
    s.add(ring, metal, BRASS, 0, top - 0.16, 0, isle.radius - 0.06, isle.radius - 0.06, 1.5, 0, pi / 2);
    s.b(metal, 0x37617a, 1.75, top + 0.24, 1.2, 0.78, 0.44, 0.5, -0.6);
    s.b(metal, BRASS, 1.75, top + 0.48, 1.2, 0.84, 0.06, 0.56, -0.6);
    s.b(matte, 0xe9eef0, 1.86, top + 0.27, 1.38, 0.3, 0.2, 0.05, -0.6);
    s.finish(rise);
    g.add(rise);
    stage.add(g);
    const m = { o, g, body, flowers, core, light, shine, rise, k: past.lit?.includes(o.id) ? 1 : 0, on: !!past.lit?.includes(o.id), drawn: -1, quirk: r };
    marks.set(o.id, m);
    bloom(m);
  }
  const pen = new T.Object3D(),
    hinge = new T.Matrix4();
  // 蓮瓣從合攏到張開。k 零到一。
  function bloom(m) {
    if (m.drawn === m.k) return;
    m.drawn = m.k;
    layers.forEach((l, n) => {
      const k = smooth((m.k * 1.5 - 0.18 * (2 - n)) / 1.1),
        f = m.flowers[n];
      for (let i = 0; i < l.many; i++) {
        pen.position.set(0, 2.2 + l.up, 0);
        pen.rotation.set(0, l.turn + (i * tau) / l.many, 0);
        pen.scale.setScalar(1);
        pen.updateMatrix();
        hinge.makeRotationX(l.shut + (l.open - l.shut) * k).setPosition(0, 0, 0.17 + 0.06 * n);
        pen.matrix.multiply(hinge).scale(new T.Vector3(l.size, l.size, l.size));
        f.setMatrixAt(i, pen.matrix);
      }
      f.instanceMatrix.needsUpdate = true;
      f.material.emissive.setHex(0x2aa0d8);
      f.material.emissiveIntensity = 0.55 * k;
    });
    m.core.emissiveIntensity = 0.12 + 2.6 * smooth(m.k * 1.4 - 0.3);
    m.rise.position.y = -1.5 * (1 - smooth(m.k));
    m.rise.visible = m.k > 0.01;
  }
  // 絞盤到航標的麻纜，中間微微下垂。
  function strings() {
    ropes = new Map();
    for (const o of buoys) {
      const pts = [];
      for (let i = 0; i <= 20; i++) pts.push(new T.Vector3().copy(along(o, i / 20)));
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.032, 6), hemp.clone());
      m.material.color.set(0xb79874);
      m.visible = false;
      scene.add(onStage(m));
      ropes.set(o.id, m);
    }
  }
  // 滑索上從絞盤（零）到航標（一）的一點。
  const along = (o, k, out = new T.Vector3()) => {
    const far = hypot(o.x - anchor.x, o.z - anchor.z);
    return out.set(anchor.x + (o.x - anchor.x) * k, anchor.y + (HOOK - anchor.y) * k - min(5, far * 0.012) * 4 * k * (1 - k) * 0.35, anchor.z + (o.z - anchor.z) * k);
  };

  // ---- 浮冰 ----
  const floes = new T.InstancedMesh(slab, frost(), FLOES),
    how = new T.InstancedBufferAttribute(new Float32Array(FLOES * 4), 4).setUsage(T.DynamicDrawUsage);
  floes.geometry = slab.clone();
  floes.geometry.setAttribute('how', how);
  floes.name = 'floor43_floes';
  onStage(floes);
  floes.receiveShadow = true;
  floes.count = 1;
  scene.add(floes);
  let icy = false;
  admit(floes, () => ((icy = true), (floes.count = 0)));
  function float(list) {
    let n = 0;
    for (const f of list) {
      if (n >= FLOES) break;
      const left = f.life - f.age,
        grown = 1 - (1 - clamp(f.age / 0.2)) ** 3,
        crack = clamp((f.age - f.life * (ice.crack / ice.life)) / (f.life * (1 - ice.crack / ice.life))),
        // 剩一秒時一塊塊歪斜著沉下去。
        sinking = smooth(1 - left / 0.9),
        wobble = 0.012 * sin(clock.value * 1.7 + f.id * 2.1) + 0.12 * sinking * sin(f.id * 5.3);
      pen.position.set(f.x + (f.lead?.x ?? 0), LEVEL + ice.thick - 0.05 + 0.012 * sin(clock.value * 1.3 + f.id) - 0.2 * sinking, f.z + (f.lead?.z ?? 0));
      pen.rotation.set(wobble, f.turn, 0.01 * cos(clock.value * 1.5 + f.id) + 0.1 * sinking * cos(f.id * 3.7));
      const s = (ice.size / 2) * f.size;
      pen.scale.set(s, 0.2, s);
      pen.updateMatrix();
      floes.setMatrixAt(n, pen.matrix);
      f.rime = (f.rime ?? 0) + ((f.coarse ? 1 : 0) - (f.rime ?? 0)) * 0.16;
      how.setXYZW(n, grown, max(crack, sinking), f.rime, (f.id * 0.618) % 1);
      n++;
    }
    floes.count = n;
    floes.visible = icy && n > 0;
    if (n) floes.instanceMatrix.needsUpdate = how.needsUpdate = true;
    return n > 0;
  }

  // 淺藍花海的鹽箱。
  let lure = null;
  function hideaway() {
    const m = coffer(),
      g = new T.Group(),
      y = ground.heightAt(hoard) ?? 0;
    m.at.position.set(hoard.x, y - 0.02, hoard.z);
    m.at.rotation.y = 2.1;
    g.add(m.at);
    ground.add([{ x: hoard.x, z: hoard.z, r: 0.5, top: y + 0.8, base: 0, reach: 0.5 }]);
    scene.add(onStage(g));
    g.visible = false;
    lure = { g, lid: m.lid, ready: false, open: !!past.chests?.includes(hoard.id), k: past.chests?.includes(hoard.id) ? 1 : 0 };
    admit(g, () => (lure.ready = true));
  }

  function build() {
    state = 'coming';
    const b = new Batch(),
      quay = group(root, 0, 0, 0, -gate);
    stairs(b);
    b.finish(quay);
    for (const o of buoys) beacon(o);
    onStage(stage);
    strings();
    root.visible = stage.visible = false;
    sea.updateMatrixWorld(true);
    admit(root, () => admit(stage, () => ((state = 'here'), recall(past))));
  }
  function recall(o) {
    past = o;
    for (const m of marks.values()) {
      const on = !!past.lit?.includes(m.o.id);
      if (on !== m.on) Object.assign(m, { on, k: +on });
      bloom(m);
    }
    if (lure && past.chests?.includes(hoard.id)) lure.open = true;
  }
  const at = new T.Vector3();
  return {
    recall,
    along,
    get here() {
      return state === 'here';
    },
    // 點亮一座：石台升起，蓮瓣張開，纜繩繃直。
    light(id) {
      const m = marks.get(id);
      if (!m || m.on) return;
      m.on = true;
      const { x, z } = m.o;
      surf.splash(x, z, 1.4);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * tau;
        surf.splash(x + sin(a) * isle.radius, z + cos(a) * isle.radius, 0.5);
      }
      shards.chips(at.set(x, LEVEL + 2.6, z).clone(), new T.Vector3(0, 1, 0), 60, [[0.6, 1.8, 2.5], [1.6, 2.3, 2.6], [0.3, 1.1, 2.2]], 3);
    },
    chest() {
      if (!lure || lure.open) return;
      lure.open = true;
      shards.chips(at.set(hoard.x, (ground.heightAt(hoard) ?? 0) + 0.6, hoard.z).clone(), new T.Vector3(0, 1, 0), 26, [[0.8, 1.7, 2.4], [2, 2.4, 2.6]], 1.8);
    },
    // 一塊浮冰結成。
    froze({ x, z }, curved) {
      surf.ripple(x, z, 1.6, 0.8);
      for (let k = 0; k < (curved ? 16 : 6); k++) {
        const a = Math.random() * tau;
        embers.puff(x + sin(a) * 0.8, LEVEL + 0.1, z + cos(a) * 0.8, 0.5, 0.5 + 0.3 * Math.random(), { vx: sin(a) * 0.7, vz: cos(a) * 0.7, vy: 0.25, grow: 1.3 });
      }
      if (curved) shards.chips(at.set(x, LEVEL + 0.2, z).clone(), new T.Vector3(0, 1, 0), 18, [[1.5, 2, 2.3], [2.2, 2.4, 2.5]], 1.6);
    },
    // 冰面炸成碎塊。
    shatter(list) {
      for (const f of list) {
        shards.chips(at.set(f.x, LEVEL + 0.15, f.z).clone(), new T.Vector3(0, 1, 0), 12, [[1.1, 1.7, 2], [1.9, 2.2, 2.4], [0.5, 1.1, 1.5]], 4.4);
        surf.splash(f.x, f.z, 0.4);
      }
    },
    // 每幀呼叫。list 是現在浮著的冰。
    update(dt, eye, list, moon) {
      clock.value = (clock.value + dt) % 1000;
      const ices = float(list);
      const away = hypot(hoard.x - eye.x, hoard.z - eye.z);
      if (!lure && away < 200) hideaway();
      if (lure) {
        lure.g.visible = lure.ready && away < 150;
        lure.k = min(1, lure.k + (lure.open ? dt * 2.2 : 0));
        lure.lid.rotation.x = -1.75 * (1 - (1 - lure.k) ** 3);
      }
      near = min(hypot(spotOf(0, gate).x - eye.x, spotOf(0, gate).z - eye.z), ...buoys.map((o) => hypot(o.x - eye.x, o.z - eye.z)));
      if (state === 'away') return near < 300 && build(), ices;
      if (state !== 'here') return ices;
      const show = near < 420;
      if (root.visible !== show) ((root.visible = stage.visible = show), scenery.revision++);
      for (const [id, m] of ropes) m.visible = show && marks.get(id).k > 0.6;
      if (!show) return ices;
      for (const m of marks.values()) {
        if (m.on && m.k < 1) m.k = min(1, m.k + dt / 1.8);
        bloom(m);
        // 沒點亮的隨浪搖晃，點亮以後石台托住，不再動。
        const loose = 1 - m.k,
          t = clock.value + m.quirk;
        m.body.position.y = 0.09 * loose * sin(t * 0.9);
        m.body.rotation.set(0.05 * loose * sin(t * 0.73), 0, 0.06 * loose * sin(t * 0.61 + 1));
        const on = smooth(m.k * 1.4 - 0.3),
          idle = 0.16 * max(0, sin(t * 1.3)) ** 6;
        m.light.material.uniforms.power.value = (on * (0.85 + 0.06 * sin(t * 2.1)) + (1 - on) * idle) * (0.6 + 0.4 * moon);
        m.light.material.uniforms.size.value = 3.2 + 4 * on;
        m.shine.material.uniforms.power.value = on * (0.5 + 0.5 * moon);
      }
      return near < 190 || ices;
    },
    hide() {
      root.visible = stage.visible = floes.visible = false;
      for (const m of ropes?.values() ?? []) m.visible = false;
      if (lure) lure.g.visible = false;
    },
    dispose() {
      sea.removeFromParent();
      floes.removeFromParent();
      for (const m of ropes?.values() ?? []) m.removeFromParent();
    },
  };
}
const hexagon = new T.CylinderGeometry(1, 1.04, 1, 6);
