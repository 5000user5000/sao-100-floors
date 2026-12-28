// 水境的招式畫面：貼著海面推過來的水刃、脫手飛旋的弦月戟和它帶起的漩流、朔月、水幕，還有判罪鴉羽的黑羽、焦油煙和鐵籠。
// 規則在 warden.js 和 duel.js，水花在 spray.js，這裡只照事件把東西擺出來。
import { T } from './kit.js';
import { onStage } from './foes.js';
import { LEVEL, court } from './tide-plan.js';

const { sin, cos, min, max, hypot, random, PI } = Math;
const F = (n) => n / 60,
  tau = 2 * PI,
  clamp = (v) => min(1, max(0, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)),
  UP = new T.Vector3(0, 1, 0),
  FOAM = new T.Color(1.5, 2, 2.3),
  DEEPS = new T.Color(0.35, 1.05, 1.9),
  PALE = new T.Color(1.2, 1.25, 1.35),
  frosty = [[1.3, 1.9, 2.3], [2.1, 2.4, 2.6], [0.5, 1.2, 1.9]],
  iron = [[1.1, 1.1, 1.2], [0.5, 0.5, 0.56], [1.9, 1.7, 1.4]],
  fiery = [[2.6, 0.7, 0.16], [2.2, 0.2, 0.08], [2.6, 1.7, 0.6]];

// 塞壬提斯從海面下升起來，朔月裁決墜時浮在半空；鴉羽唱葬歌時離地。b 上記著起跳的位置。
export function buoyant(q, b, spot) {
  const t = q.t;
  if (q.kind === 'gallows') {
    if (q.state !== 'attack' || q.move?.plan.id !== 'dirge') return 0;
    return 4.4 * smooth((t - F(23)) / F(12)) * (1 - clamp((t - F(110)) / F(8)) ** 2) + 0.18 * sin(b.age * 3) * smooth((t - F(30)) / 0.3) * (1 - clamp((t - F(104)) / F(6)));
  }
  if (q.kind !== 'serentis') return 0;
  if (q.state === 'rise') return -4.4 * (1 - smooth((t - 0.35) / 1.55)) + 0.7 * smooth((t - 1.2) / 0.8) * (1 - smooth((t - 3.35) / 0.3));
  if (q.state !== 'attack' || q.move?.plan.id !== 'moonfall') return 0;
  if (t < F(47)) b.hover = { x: q.x, z: q.z };
  if (t < F(4)) return 0;
  const k = clamp((t - F(48)) / F(6));
  if (t >= F(47) && b.hover) {
    // 規則裡人已經在落點，畫面上從半空斜斜劈下來。
    spot.x = b.hover.x + (q.x - b.hover.x) * k;
    spot.z = b.hover.z + (q.z - b.hover.z) * k;
  }
  return 12.5 * smooth((t - F(4)) / F(18)) * (1 - k ** 1.5) + 0.2 * sin(b.age * 2.4) * (1 - k);
}
// 還沒從海裡出來。
export const sunken = (q) => q.plan.wakes === 'buoys' && q.state === 'bound';

const grain = `float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
`;
// 水做的薄片：下面深藍透光，紋路往上捲，頂緣是破碎的白沫。ends 是兩側收尖還是接成一圈。
const water = {
  vertexShader: 'varying vec2 at;varying vec3 up,v;void main(){at=uv;vec4 p=modelViewMatrix*vec4(position,1.);up=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec2 at;varying vec3 up,v;uniform float now,power,ends,wide;uniform vec3 air;
${grain}
void main(){float side=abs(at.x*2.-1.),y=at.y;vec2 q=vec2(at.x*wide,y*1.6-now*2.4);
float w=n(q*vec2(1.6,1.3))*.6+n(q*vec2(4.2,2.7)+3.)*.4,streak=smoothstep(.52,.78,n(vec2(at.x*wide*5.,y*1.1-now*3.4)));
float lip=y+.3*(w-.5),foam=smoothstep(.6,.96,lip)+.55*streak*(.3+.7*y)+smoothstep(.13,0.,y)*.8;
float edge=smoothstep(1.,.86,lip)*mix(1.,smoothstep(1.,.7,side+.12*(w-.5)),ends),rim=pow(1.-abs(dot(up,v)),2.);
vec3 c=mix(vec3(.03,.2,.42),vec3(.16,.62,.86),y*.8+.3*w)+rim*vec3(.1,.3,.4);c=mix(c,vec3(.9,.98,1.),clamp(foam,0.,1.));
gl_FragColor=vec4(c*air,edge*power*mix(.72,.97,clamp(foam+rim,0.,1.)));if(gl_FragColor.a<.01)discard;}`,
};
// 海面上的漩渦：往中心捲的沫線，中間凹下去發黑。
const whirl = {
  vertexShader: 'varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 at;uniform float now,power;uniform vec3 air;
${grain}
void main(){float d=length(at);if(d>1.)discard;float a=atan(at.x,at.y),s=a+5.5*log(d+.06)+now*5.;
float arm=pow(.5+.5*sin(s*3.),5.),w=n(vec2(cos(s),sin(s))*2.6+d*7.)*.6+n(at*9.+now)*.4;
float foam=arm*smoothstep(.3,.7,w)*smoothstep(1.,.55,d)+smoothstep(.24,.12,abs(d-.17))*.5*w;
vec3 c=mix(vec3(.01,.07,.16),vec3(.1,.42,.62),d);c=mix(c,vec3(.88,.97,1.),clamp(foam,0.,1.));
gl_FragColor=vec4(c*air,power*smoothstep(1.,.62,d)*mix(.5,.95,clamp(foam+(1.-smoothstep(0.,.35,d)),0.,1.)));}`,
};
// 朔月：黑圓盤外面一圈細細的光。
const eclipse = {
  vertexShader: 'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 at;uniform float now,power;
${grain}
void main(){float d=length(at),a=atan(at.x,at.y);float disc=smoothstep(.615,.6,d);
float ray=n(vec2(a*5.,now*.6))*.6+n(vec2(a*13.,now*.9+4.))*.4,rim=smoothstep(.035,0.,abs(d-.62))*(.75+.6*sin(a*2.+1.)*.5),halo=exp(-max(0.,d-.62)*9.)*step(.6,d)*(.35+.5*ray)*smoothstep(1.,.8,d);
vec3 c=vec3(.004,.012,.03)*disc+vec3(1.3,1.9,2.4)*rim+vec3(.25,.75,1.4)*halo;gl_FragColor=vec4(c,clamp(disc*.93+rim+halo,0.,1.)*power);}`,
};
const make = (geo, shader, uniforms = {}) => new T.Mesh(geo, new T.ShaderMaterial({ ...shader, uniforms: { now: { value: 0 }, power: { value: 0 }, air: { value: new T.Color(1, 1, 1) }, ...uniforms }, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
// 一片往前傾的彎浪。兩端往後掠。
const breaker = (() => {
  const g = new T.PlaneGeometry(2, 1, 36, 9),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i) + 0.5;
    p.setXYZ(i, u, v * (1 - 0.72 * u * u) - 0.06, -0.62 * u * u + 0.34 * v * v);
  }
  g.computeVertexNormals();
  return g;
})();
const hoop = (() => {
  const g = new T.CylinderGeometry(1, 1, 1, 110, 7, true).translate(0, 0.5, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.045 * p.getY(i) ** 2;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  return g;
})();
// 漩流中間豎起來的水柱，腰細、上下寬。
const funnel = new T.LatheGeometry(Array.from({ length: 14 }, (_, i) => new T.Vector2(0.5 + 0.55 * (i / 13 - 0.42) ** 2 * 2.4 + 0.34 * (1 - i / 13) ** 5, i / 13)), 40);
const plate = new T.CircleGeometry(1, 64).rotateX(-PI / 2);
// 凍住以後的冰柱：一叢斜向四面的冰晶。
const icicles = (() => {
  const one = new T.LatheGeometry([[0.8, 0], [1, 0.16], [0.74, 0.76], [0, 1]].map(([x, y]) => new T.Vector2(x, y)), 6).toNonIndexed(),
    out = [],
    o = new T.Object3D(),
    v = new T.Vector3();
  for (let k = 0; k < 15; k++) {
    const a = k * 2.399,
      core = k < 4;
    o.position.set(sin(a) * (core ? 0.2 : 0.62), -0.2, cos(a) * (core ? 0.2 : 0.62));
    o.rotation.set(0, a, 0);
    o.rotateX(core ? 0.06 : 0.28 + 0.03 * (k % 5));
    const s = core ? 0.4 : 0.26 + 0.03 * (k % 4);
    o.scale.set(s, core ? 2.9 - 0.25 * k : 1.15 + 0.22 * (k % 5), s);
    o.updateMatrix();
    for (let i = 0; i < one.attributes.position.count; i++) out.push(...v.fromBufferAttribute(one.attributes.position, i).applyMatrix4(o.matrix).toArray());
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
})();
// 鐵籠：一圈鐵條在頂上收攏，兩道橫箍。
const cage = (() => {
  const geos = [],
    n = 14;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * tau,
      at = (r, y) => new T.Vector3(sin(a) * r, y, cos(a) * r);
    geos.push(new T.TubeGeometry(new T.CatmullRomCurve3([at(1.02, -0.3), at(1, 0.9), at(0.98, 1.9), at(0.72, 2.55), at(0.06, 2.95)]), 18, 0.034, 5));
  }
  for (const [y, r, w] of [[0.12, 1.02, 0.06], [1.05, 1, 0.045], [1.92, 0.98, 0.045]]) geos.push(new T.TorusGeometry(r, w, 6, 40).rotateX(PI / 2).translate(0, y, 0));
  geos.push(new T.TorusGeometry(0.13, 0.03, 6, 14).translate(0, 3.1, 0));
  const p = [],
    nm = [];
  for (const g of geos) {
    const o = g.toNonIndexed();
    p.push(...o.attributes.position.array);
    nm.push(...o.attributes.normal.array);
    g.dispose();
    o.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nm, 3));
  return g;
})();
// 一根黑羽：細長的葉形，沿著羽軸折一道，尖端朝下。
const plume = (() => {
  const p = [],
    id = [],
    many = 7;
  for (let i = 0; i <= many; i++) {
    const v = i / many,
      w = 0.13 * sin(PI * min(1, 0.08 + v * 0.95)) ** 0.7;
    p.push(-w, v, 0.05 * v * v - 0.03, 0, v, 0.05 * v * v, w, v, 0.05 * v * v - 0.03);
    if (i < many) for (const k of [0, 1]) id.push(3 * i + k, 3 * i + k + 1, 3 * i + k + 3, 3 * i + k + 1, 3 * i + k + 4, 3 * i + k + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  return g;
})();
const PLUMES = 110;

// body(id) 是胸口，rigOf(id) 是整副身體。
export function createTideMoves({ scene, embers, shards, surf, heightAt, admit, body, rigOf }) {
  const root = new T.Group(),
    kept = new T.Group(),
    ice = new T.MeshStandardMaterial({ color: 0x9fd4ea, emissive: 0x1d5f86, emissiveIntensity: 0.5, roughness: 0.16, metalness: 0.05, flatShading: true, transparent: true, opacity: 0.88 }),
    bars = new T.MeshStandardMaterial({ color: 0x5a5a60, roughness: 0.42, metalness: 0.85 }),
    down = new T.MeshStandardMaterial({ color: 0x14161c, roughness: 0.45, metalness: 0.25, side: T.DoubleSide }),
    pearl = new T.MeshStandardMaterial({ color: 0xbfe6f4, emissive: 0x3fa9d8, emissiveIntensity: 0.9, roughness: 0.18 }),
    ball = new T.SphereGeometry(1, 20, 14),
    feathers = new T.InstancedMesh(plume, down, PLUMES),
    bits = Array.from({ length: PLUMES }, () => ({ t: 9, life: 1, fall: 1, delay: 0, from: new T.Vector3(), to: new T.Vector3(), q: new T.Quaternion(), roll: 0, size: 1 })),
    pen = new T.Object3D(),
    tilt = new T.Vector3(1, 0, 0),
    air = new T.Color(1, 1, 1),
    shared = new Set([breaker, hoop, funnel, plate, icicles, cage, plume, ball, ice, bars, down, pearl]);
  root.name = 'floor43_tide_moves';
  scene.add(root);
  kept.add(make(breaker, water, { ends: { value: 1 }, wide: { value: 6 } }), make(plate, whirl), make(new T.PlaneGeometry(1, 1), eclipse), new T.Mesh(icicles, ice), new T.Mesh(cage, bars), new T.Mesh(ball, pearl));
  kept.scale.setScalar(1e-3);
  root.add(kept, feathers);
  onStage(root);
  admit?.(root, () => (kept.visible = feathers.visible = false));
  let now = 0,
    next = 0,
    moon = null,
    trapped = null;
  const live = new Set(),
    held = new Map(),
    ground = (x, z, up = 0) => new T.Vector3(x, heightAt({ x, z }) + up, z);
  function hold(m, step) {
    onStage(m).renderOrder = 2;
    root.add(m);
    const o = { m, t: 0, step };
    live.add(o);
    step(0, 0);
    return o;
  }
  function drop(o) {
    if (!live.delete(o)) return;
    o.m.removeFromParent();
    o.m.traverse((m) => {
      if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose();
      if (m.material && !shared.has(m.material)) m.material.dispose();
    });
  }
  const feed = (m, power) => {
    const u = m.material.uniforms;
    u.now.value = now;
    u.power.value = power;
    u.air?.value.copy(air);
  };
  // 一道往前推的水刃。high 是浪頭多高。
  function crest(t) {
    const high = t.look === 'probe' ? 0.95 : t.tall ? 3.6 : 1.45,
      m = make(breaker, water, { ends: { value: 1 }, wide: { value: t.wide * 3.4 } }),
      s = sin(t.facing),
      c = cos(t.facing);
    m.rotation.y = t.facing;
    let laid = 0;
    held.set(
      t.id,
      hold(m, (_, dt) => {
        const k = clamp(t.t / t.life),
          far = t.near + (t.far - t.near) * k,
          x = t.x + s * far,
          z = t.z + c * far,
          // 試探的水刃先在遠處鼓起來，再衝過來。
          swell = t.t < 0 ? 0.55 * smooth(1 + t.t / 0.95) : 0.55 + 0.45 * smooth(t.t / 0.08),
          fade = smooth((1 - k) / 0.16);
        m.position.set(x, LEVEL - 0.1, z);
        m.scale.set(t.wide * 1.16, high * swell * (0.55 + 0.45 * fade), t.wide * 1.05);
        feed(m, min(1, swell * 1.3) * fade);
        if (dt && (laid += dt) > 0.022) {
          laid = 0;
          for (let i = 0; i < (t.t < 0 ? 1 : t.tall ? 9 : 5); i++) {
            const u = (random() * 2 - 1) * t.wide;
            surf.toss(x + c * u, LEVEL + high * swell * random() * 0.9, z - s * u, s * 5 * random() + random() - 0.5, 1.4 + 2.6 * random() * high * 0.5, c * 5 * random() + random() - 0.5, { size: 0.05 + 0.08 * random(), life: 1.1 });
          }
          if (t.t > 0) surf.foam(x - s * 0.5 + c * (random() - 0.5) * t.wide * 1.5, z - c * 0.5 - s * (random() - 0.5) * t.wide * 1.5, 0.8 + random(), 1.3);
          else surf.ripple(x, z, t.wide, 0.7);
        }
        return t.t < t.life;
      }),
    );
  }
  // 從怪物身上取下兵器的那幾片面，成為可以自己飛的一件。
  const blades = new Map();
  function blade(id) {
    const rig = rigOf(id);
    if (!rig) return null;
    if (!blades.has(id)) {
      const { geometry: g, material, skeleton } = rig.skins[0],
        bone = skeleton.bones.indexOf(rig.bone.sword),
        own = g.attributes.skinIndex,
        ix = [];
      for (let i = 0; i < g.index.count; i += 3) if (own.getX(g.index.getX(i)) === bone) for (let k = 0; k < 3; k++) ix.push(g.index.getX(i + k));
      const o = g.clone();
      o.deleteAttribute('skinIndex');
      o.deleteAttribute('skinWeight');
      o.setIndex(ix);
      const [x, y, z] = rig.rest.sword;
      // 以握把上方為軸心，旋轉時戟刃在外圈。
      o.translate(-x, -y - 0.32, -z);
      shared.add(o);
      blades.set(id, { g: o, material });
    }
    const m = new T.Mesh(blades.get(id).g, blades.get(id).material);
    shared.add(m.material);
    m.scale.setScalar(rig.tall);
    return m;
  }
  function wheel(id, t) {
    const g = new T.Group(),
      pool = make(plate, whirl),
      spout = make(funnel, water, { ends: { value: 0 }, wide: { value: 11 } }),
      disc = new T.Group(),
      glaive = blade(id),
      berg = new T.Mesh(icicles, ice);
    pool.position.y = 0.05;
    pool.scale.set(t.reach, 1, t.reach);
    spout.scale.set(1.15, 2.7, 1.15);
    berg.scale.setScalar(1e-3);
    if (glaive) disc.add(glaive), (glaive.rotation.x = PI / 2);
    disc.position.y = 1.35;
    g.add(pool, spout, disc, berg);
    let laid = 0,
      cold = 0,
      spin = 0;
    held.set(
      t.id,
      hold(g, (s, dt) => {
        cold = t.frozen ? min(1, cold + dt * 5) : 0;
        const k = smooth(s / 0.16) * (t.gone ? 0 : 1),
          wet = k * (1 - cold);
        g.position.set(t.x, LEVEL, t.z);
        spin += dt * 24 * (1 - cold);
        disc.rotation.set(0.1 * sin(spin * 0.3) + 0.3 * cold, spin, 0.08 * cos(spin * 0.27));
        disc.position.y = 1.35 + 0.35 * cold;
        spout.rotation.y = spin * 0.45;
        spout.scale.y = 2.7 * k;
        feed(pool, wet);
        feed(spout, wet * 0.9);
        berg.scale.setScalar(max(1e-3, 1 - (1 - cold) ** 3));
        if (dt && !t.frozen && (laid += dt) > 0.03) {
          laid = 0;
          const a = random() * tau;
          surf.toss(t.x + sin(a) * 1.5, LEVEL + 0.4 + random() * 1.6, t.z + cos(a) * 1.5, cos(a) * 5, 1 + 2 * random(), -sin(a) * 5, { size: 0.05 + 0.07 * random(), life: 1 });
          surf.foam(t.x + sin(a) * t.reach * 0.8 * random(), t.z + cos(a) * t.reach * 0.8 * random(), 0.9, 0.8);
        }
        return !t.gone;
      }),
    );
  }
  function pluck(id, area, many, high, spread = 0.95) {
    const from = body(id);
    for (let k = 0; k < many; k++) {
      const b = bits[next],
        a = random() * tau,
        r = Math.sqrt(random()) * area.radius * spread;
      next = (next + 1) % PLUMES;
      b.to.copy(ground(area.x + sin(a) * r, area.z + cos(a) * r, 0.02));
      b.from.copy(from).add({ x: (random() - 0.5) * 3, y: high + random() * 1.4, z: (random() - 0.5) * 3 });
      Object.assign(b, { t: -random() * 0.1, fall: 0.16 + random() * 0.08, life: 2.4 + random() * 1.4, roll: random() * tau, size: 0.62 + 0.4 * random() });
      b.q.setFromUnitVectors(UP, b.from.clone().sub(b.to).normalize());
    }
  }
  // 白霜往四周滾開。
  const chill = (x, y, z, many, speed) => {
    for (let k = 0; k < many; k++) {
      const a = (k / many) * tau + random() * 0.3;
      embers.puff(x + sin(a) * 0.3, y + 0.15 * random(), z + cos(a) * 0.3, 0.8 + 0.7 * random(), 0.7 + 0.5 * random(), { vx: sin(a) * speed, vz: cos(a) * speed, vy: 0.25 + 0.4 * random(), grow: 1.7 });
    }
  };
  const ahead = (area) => new T.Vector3(sin(area.facing), 0, cos(area.facing));
  const lady = {
    leap({ id }) {
      const p = body(id);
      surf.splash(p.x, p.z, 0.7);
    },
    slip({ x, z, facing, far, time }) {
      const p = ground(x, z, 1.5),
        q = ground(x + sin(facing) * far, z + cos(facing) * far, 1.5);
      embers.fly(p, q, facing, { size: 2.8, time, tint: DEEPS });
      surf.burst({ x, z, facing, length: far, width: 1 }, { high: 1.5, many: 90 });
    },
    charge({ id, move }) {
      const p = body(id);
      if (move !== 'moonfall') {
        // 四周的水往戟上捲。
        for (let k = 0; k < 40; k++) {
          const a = random() * tau,
            r = 1.6 + random() * 1.6;
          surf.toss(p.x + sin(a) * r, LEVEL, p.z + cos(a) * r, -sin(a) * r * 1.4 + cos(a) * 2, 3 + 2.4 * random(), -cos(a) * r * 1.4 - sin(a) * 2, { size: 0.06 + 0.05 * random(), life: 1, delay: random() * 0.35 });
        }
        return surf.ripple(p.x, p.z, 4, 0.9);
      }
      if (moon) drop(moon);
      const m = make(new T.PlaneGeometry(2, 2), eclipse),
        far = new T.Vector3(p.x, p.y + 3.4, p.z);
      moon = hold(m, (s) => {
        m.position.copy(far);
        m.scale.setScalar(5.6 * smooth(s / 0.3) * (1 + 0.5 * smooth((s - 0.42) / 0.2)));
        feed(m, smooth(s / 0.22) * (1 - smooth((s - 0.42) / 0.16)));
        return s < 0.62;
      });
      m.onBeforeRender = (_r, _s, cam) => (m.quaternion.copy(cam.quaternion), m.updateMatrixWorld(), m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld));
    },
    soar({ id }) {
      const p = body(id);
      surf.column(p.x, p.z, 1.3, 6, 110);
      surf.splash(p.x, p.z, 1.3);
    },
    chakram({ id, trap }) {
      surf.splash(trap.x, trap.z, 0.8);
      wheel(id, trap);
    },
    mirage({ x, z }) {
      surf.column(x, z, 1.1, 3.6, 130);
      surf.splash(x, z, 1);
    },
    appear({ x, z }) {
      surf.column(x, z, 1.2, 4.2, 120);
      surf.splash(x, z, 1.1);
    },
    implode({ lines, pillar }) {
      for (const a of lines) {
        surf.burst(a, { high: 3.4, many: Math.round(a.length * 11) });
        embers.line(a, (t) => 1.1 - t * 3.4, { tint: FOAM, lift: 0.1 });
      }
      if (!pillar) return;
      for (let k = 0; k < 4; k++) shards.chips(new T.Vector3(pillar.x, LEVEL + 0.4 + k * 0.6, pillar.z), UP, 16, frosty, 4.4);
      chill(pillar.x, LEVEL + 0.4, pillar.z, 14, 3.4);
    },
    dive({ id }) {
      const p = body(id);
      for (let k = 0; k < 26; k++) surf.toss(p.x + random() - 0.5, p.y + 1 - k * 0.2, p.z + random() - 0.5, 0, -10, 0, { size: 0.09, life: 0.7, delay: k * 0.003 });
    },
    drizzle({ time }) {
      for (let k = 0; k < 7; k++) setTimeout(() => surf.rain(court.x, court.z, court.radius, 60), (k * time * 1000) / 7);
    },
    skid({ id }) {
      const p = body(id);
      shards.chips(new T.Vector3(p.x, LEVEL + 0.3, p.z), UP, 30, frosty, 4);
      surf.splash(p.x, p.z, 0.9);
    },
    smash({ id, key, area }) {
      const p = body(id),
        away = ahead(area),
        reach = (d, y = 0) => p.clone().addScaledVector(away, d).add({ x: 0, y, z: 0 });
      if (key === 'one' || key === 'two') {
        const s = key === 'one' ? 1 : -1;
        embers.fly(reach(0.6, -0.2), reach(2, -0.3), area.facing, { size: 3.4, time: 0.12, tilt: s * 0.24, tint: DEEPS });
        embers.fly(reach(0.7, -0.1), reach(2.1, -0.2), area.facing, { size: 2.9, time: 0.1, tilt: s * 0.24, tint: FOAM });
        for (let k = 0; k < 26; k++) {
          const a = area.facing + (random() - 0.5) * 2 * area.halfAngle,
            r = 1.6 + random() * (area.radius - 1.6);
          surf.toss(area.x + sin(a) * r, LEVEL + 0.2 + random(), area.z + cos(a) * r, sin(a) * 4 + s * cos(a) * 3, 1.4 + 2 * random(), cos(a) * 4 - s * sin(a) * 3, { size: 0.05 + 0.06 * random(), life: 1 });
        }
      } else if (key === 'thrust') {
        embers.fly(reach(1), reach(4), area.facing, { size: 1.6, time: 0.1, tilt: PI / 2, tint: FOAM });
        shards.chips(reach(3), away, 14, frosty, 5);
      } else if (key === 'hook') {
        embers.fly(reach(6, -0.4), reach(1, -0.2), area.facing + PI, { size: 3, time: 0.13, tilt: 0.5, tint: DEEPS });
        surf.burst(area, { high: 1.4, many: 50 });
      } else if (key === 'moon') {
        surf.column(area.x, area.z, 2.2, 8.5, 190);
        surf.splash(area.x, area.z, 2.6);
        for (let k = 0; k < 9; k++) surf.splash(area.x + sin((k / 9) * tau) * 3.4, area.z + cos((k / 9) * tau) * 3.4, 0.9);
        for (let k = 0; k < 6; k++) shards.chips(new T.Vector3(area.x + 4 * (random() - 0.5), LEVEL + 0.4, area.z + 4 * (random() - 0.5)), UP, 11, frosty, 6.5);
        chill(area.x, LEVEL + 0.3, area.z, 26, 6.5);
        for (const a of [0, PI / 2]) embers.fly(p.clone().setY(LEVEL + 3), p.clone().setY(LEVEL + 1), area.facing ?? 0, { size: 6, time: 0.12, tilt: PI / 2 + a, tint: FOAM });
      } else if (key === 'lift') {
        embers.fly(reach(1.2, -0.8), reach(3.4, 1.4), area.facing, { size: 4.6, time: 0.14, tilt: PI / 2, tint: FOAM });
        surf.burst({ ...area, length: 7 }, { high: 4, many: 110 });
      }
    },
  };
  const crow = {
    charge({ id }) {
      const p = body(id);
      shards.chips(p, UP, 10, iron, 1.6);
      for (let k = 0; k < 10; k++) embers.puff(p.x + random() - 0.5, p.y + 0.8 + random(), p.z + random() - 0.5, 0.6, 0.8, { vy: 0.8, grow: 1.7, tone: 1 });
    },
    soar({ id }) {
      const p = body(id);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * tau;
        embers.puff(p.x + sin(a), heightAt(p) + 0.3, p.z + cos(a), 1.1, 0.8, { vx: sin(a) * 5, vz: cos(a) * 5, vy: 0.5, grow: 1.6, tone: 0.4 });
      }
      pluck(id, { x: p.x, z: p.z, radius: 3 }, 12, 1);
    },
    smash({ id, key, area }) {
      const p = body(id),
        away = area.facing === undefined ? new T.Vector3(0, 0, 1) : ahead(area);
      if (key === 'left' || key === 'right') {
        const s = key === 'left' ? -1 : 1;
        embers.fly(p.clone().addScaledVector(away, 1), p.clone().addScaledVector(away, 2.6), area.facing, { size: 3.8, time: 0.13, tilt: s * 0.1, tint: PALE });
        shards.chips(p.clone().addScaledVector(away, 3.6), away, 18, iron, 4);
      } else if (key === 'slam') {
        embers.slam(area.x, area.z, area.radius * 1.2, false);
        shards.chips(ground(area.x, area.z, 0.4), UP, 26, iron, 5);
        for (let k = 0; k < 8; k++) embers.flame(area.x + (random() - 0.5) * 2, heightAt(area), area.z + (random() - 0.5) * 2, 1, 0.4, { tone: 0.5 });
      } else if (key === 'rain') pluck(id, area, 26, 1.2);
      else if (key === 'cage') {
        embers.slam(area.x, area.z, 2.4, false);
        shards.chips(ground(area.x, area.z, 0.5), UP, 26, iron, 4);
        const m = new T.Mesh(cage, bars),
          y = heightAt(area);
        if (trapped) drop(trapped);
        m.position.set(area.x, y - 3.2, area.z);
        m.rotation.y = random() * tau;
        const o = (trapped = hold(m, (s) => {
          const life = o0.shut ? 3.05 : 0.65,
            up = min(1, s / 0.09),
            gone = smooth((s - life) / 0.3);
          m.position.y = y - 3.2 * (1 - up ** 0.6) - 3.3 * gone;
          m.scale.set(1.15, 1, 1.15);
          m.rotation.z = up < 1 ? 0 : 0.05 * Math.exp(-(s - 0.09) * 8) * sin(s * 60);
          // 關著的時候每一次絞緊都震一下。
          if (o0.shut && s < life) m.scale.setX(1.15 - 0.06 * max(0, sin(s * 8.2)) ** 8), m.scale.setZ(m.scale.x);
          return s < life + 0.3;
        }));
        o.guard = o0;
      }
    },
    seize: () => trapped && (trapped.guard.shut = true),
    overload({ id }) {
      const p = body(id);
      shards.chips(p, UP, 50, fiery, 4);
      for (let k = 0; k < 16; k++) embers.flame(p.x + random() - 0.5, p.y - 0.9 + random(), p.z + random() - 0.5, 1.2, 0.5, { delay: random() * 0.3, tone: 0.6 });
    },
    quench({ id }) {
      const p = body(id);
      shards.chips(p, UP, 60, frosty, 4);
      chill(p.x, p.y - 0.7, p.z, 18, 2.6);
    },
  };
  const o0 = { shut: false };
  // 滾出來的冷晶囊。沒人接走就鼓脹、裂開；pure 是小鈴穩住的那一顆，光是安靜的。
  function orb(t) {
    const m = new T.Mesh(ball, pearl.clone()),
      y0 = heightAt(t) + 0.55;
    let laid = 0;
    held.set(
      t.id,
      hold(m, (s, dt) => {
        const k = clamp(t.t / t.fuse),
          target = t.lord ? body(t.lord) : null;
        if (target) m.position.set(t.x, y0 + (target.y - 0.4 - y0) * k ** 2 + 1.5 * sin(k * PI), t.z);
        else m.position.set(t.x + 0.5 * (1 - (1 - min(1, s * 2)) ** 2), heightAt(t) + 0.17 + 0.35 * Math.abs(cos(min(1, s * 1.6) * PI * 1.5)) * (1 - min(1, s * 1.6)), t.z);
        const beat = t.pure ? 0.5 + 0.2 * sin(s * 3) : 0.5 + 0.5 * sin(s * (10 + 34 * k)) ** 2;
        m.scale.setScalar(0.17 * (1 + (target || t.pure ? 0 : 0.7 * k ** 3 + 0.12 * beat * k)));
        m.material.emissiveIntensity = 0.9 + 2.6 * beat * (0.3 + 0.7 * k);
        if (dt && (laid += dt) > 0.05) {
          laid = 0;
          embers.puff(m.position.x, m.position.y, m.position.z, 0.45, 0.6, { vy: 0.3, vx: (random() - 0.5) * 0.8, vz: (random() - 0.5) * 0.8, grow: 1.6 });
        }
        return !t.gone;
      }),
    );
  }
  const loose = {
    rupture({ trap: t }) {
      const p = ground(t.x, t.z, 0.3);
      shards.chips(p, UP, 56, frosty, 5);
      chill(p.x, p.y, p.z, 20, 5);
    },
    // 圈狀的浪，跟規則裡往外推的距離一致。
    wave({ trap: t }) {
      const m = make(hoop, water, { ends: { value: 0 }, wide: { value: 70 } });
      let laid = 0;
      hold(m, (s, dt) => {
        const k = clamp(s / t.life),
          r = t.near + (t.far - t.near) * k;
        m.position.set(t.x, LEVEL - 0.1, t.z);
        m.scale.set(r, 1.9 * (1 - 0.35 * k) * smooth(s / 0.05), r);
        feed(m, 1 - smooth((k - 0.82) / 0.18));
        if (dt && (laid += dt) > 0.03) {
          laid = 0;
          for (let i = 0; i < 12; i++) {
            const a = random() * tau;
            surf.toss(t.x + sin(a) * r, LEVEL + 0.8 + random(), t.z + cos(a) * r, sin(a) * 5, 1 + 2 * random(), cos(a) * 5, { size: 0.06 + 0.07 * random(), life: 1 });
            if (i % 3 === 0) surf.foam(t.x + sin(a) * r, t.z + cos(a) * r, 1.4, 1.4);
          }
        }
        return s < t.life;
      });
    },
    crest: ({ trap }) => crest(trap),
    orb: ({ trap }) => orb(trap),
    blaze({ trap: t }) {
      const { x, z, radius } = t.area;
      t.beds = Array.from({ length: 16 }, () => {
        const a = random() * tau,
          r = Math.sqrt(random()) * radius * 0.9;
        return ground(x + sin(a) * r, z + cos(a) * r, 0.25);
      });
      t.fed = 0;
    },
    frozen({ trap: t }) {
      shards.chips(new T.Vector3(t.x, LEVEL + 1.2, t.z), UP, 44, frosty, 3);
      chill(t.x, LEVEL + 0.4, t.z, 16, 2.8);
    },
  };
  const find = (e) => (e.id === 'serentis' ? lady[e.type] : e.id === 'gallows' ? crow[e.type] : null) ?? loose[e.type];
  const takes = (t) => t.kind === 'crest' || t.kind === 'chakram' || t.kind === 'orb' || t.look === 'water' || t.look === 'smoke';
  const flying = new T.Quaternion(),
    twirl = new T.Quaternion();
  function flutter(dt) {
    let n = 0;
    bits.forEach((b, i) => {
      b.t += dt;
      const on = b.t > 0 && b.t < b.life;
      if (on) {
        n = i + 1;
        const k = min(1, b.t / b.fall);
        pen.position.lerpVectors(b.from, b.to, k);
        pen.quaternion.copy(b.q).multiply(twirl.setFromAxisAngle(UP, b.roll + (k < 1 ? b.t * 20 : 0)));
        if (k === 1) {
          const s = b.t - b.fall;
          pen.quaternion.premultiply(flying.setFromAxisAngle(tilt, 0.16 * Math.exp(-s * 7) * sin(s * 45)));
        }
        pen.scale.setScalar(b.size * smooth((b.life - b.t) / 0.4));
      } else pen.scale.setScalar(0);
      pen.updateMatrix();
      feathers.setMatrixAt(i, pen.matrix);
    });
    feathers.count = n;
    feathers.visible = n > 0;
    if (n) feathers.instanceMatrix.needsUpdate = true;
    return n > 0;
  }
  return {
    owns: (e) => (e.type === 'wave' || e.type === 'blaze' ? takes(e.trap) : !!find(e)),
    cast: (e) => (e.type === 'smash' && e.key === 'cage' && (o0.shut = false), find(e)?.(e)),
    takes,
    trap: (t) => (t.kind === 'chakram' ? undefined : loose[t.kind]({ trap: t })),
    clear(t) {
      const o = held.get(t.id);
      held.delete(t.id);
      if (o && live.has(o) && t.kind !== 'crest') drop(o);
    },
    // 焦油煙要一直添，散掉以前才慢慢變薄。
    feed(traps) {
      for (const t of traps) {
        if (t.look !== 'smoke' || !t.beds || t.gone || t.life - t.t < 0.5) continue;
        const due = Math.floor(t.t / 0.3) + 1;
        if (t.fed >= due) continue;
        t.fed = due;
        for (const p of t.beds) if (random() < 0.75) embers.puff(p.x + random() - 0.5, p.y + random() * 1.3, p.z + random() - 0.5, 1.9 + 1.5 * random(), 1.3 + 0.6 * random(), { delay: random() * 0.3, vx: (random() - 0.5) * 0.7, vz: (random() - 0.5) * 0.7, vy: 0.25 + 0.3 * random(), grow: 1.4, tone: 1 });
      }
    },
    update(dt, tone) {
      now = (now + dt) % 1000;
      air.copy(tone);
      for (const o of [...live]) if (!o.step((o.t += dt), dt)) drop(o);
      return flutter(dt) || live.size > 0;
    },
    reset() {
      for (const o of [...live]) drop(o);
      held.clear();
      for (const b of bits) b.t = 99;
      moon = trapped = null;
    },
    dispose() {
      this.reset();
      root.removeFromParent();
    },
  };
}
