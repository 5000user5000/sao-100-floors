// 塔爾貢、槍騎和獵犬出招時的石刺、沙浪、裂紋和白汽，以及塔爾貢躍起多高。
// 規則在 warden.js 和 quarry-plan.js，塵土和弧光借用 embers.js。
import { T } from './kit.js';
import { onStage } from './foes.js';

const { sin, cos, min, max, abs, floor, exp, PI, random } = Math;
const F = (n) => n / 60,
  clamp = (v) => min(1, max(0, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)),
  UP = new T.Vector3(0, 1, 0),
  BONE = new T.Color(1.35, 1.2, 0.95),
  rubble = [[0.62, 0.5, 0.36], [0.4, 0.33, 0.25], [0.8, 0.68, 0.5]],
  jade = [[0.5, 1.5, 1.1], [0.3, 0.9, 0.7], [1.5, 1.4, 0.8]],
  kiln = [[1.7, 1.8, 1.9], [0.5, 0.8, 1.5], [1.2, 1.2, 1.2]];

// 躍起的高度。離地快，在最高處停一下，落下來更快。
export function lofty(q) {
  if (q.kind !== 'targon' || q.state !== 'attack' || q.move?.plan.id !== 'tomb') return 0;
  const t = q.t;
  if (t < F(100) || t > F(149)) return 0;
  return t < F(140) ? 7.4 * (1 - (1 - clamp((t - F(100)) / F(22))) ** 3) : 7.4 * (1 - clamp((t - F(140)) / F(9)) ** 1.8);
}

const grain = `float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
`;
const onGround = 'varying vec2 at;varying vec3 seen;void main(){at=position.xz;vec4 p=modelViewMatrix*vec4(position,1.);seen=p.xyz;gl_Position=projectionMatrix*p;}';
// 裂開的地面：由中心往外的裂縫，中間一塊壓碎的坑。heat 是縫裡的琥珀光。
const crack = {
  vertexShader: onGround,
  fragmentShader: `varying vec2 at;varying vec3 seen;uniform float power,heat,seed,grow;
${grain}
void main(){float d=length(at),a=atan(at.x,at.y);if(d>1.)discard;
float o=0.,g=0.;
for(int i=0;i<3;i++){float k=float(i),w=(n(vec2(d*5.+k*3.,seed+k))-.5)*(.5+d*.7);
float s=abs(fract((a+w+k*.7)/(6.28318/(7.+k*4.))+h(vec2(seed,k)))-.5)*(6.28318/(7.+k*4.))*d;
float on=step(.35,h(vec2(floor((a+w+k*.7)/(6.28318/(7.+k*4.))+h(vec2(seed,k))),seed+k)))*smoothstep(grow*(.95-.24*k),grow*(.95-.24*k)-.35,d);
float wide=.026*(1.-d)*(1.-.25*k)+.004;o=max(o,on*smoothstep(wide*1.8,wide*.7,s));g=max(g,on*smoothstep(wide*4.,0.,s));}
float pit=smoothstep(.34,.1,d+.12*n(at*9.+seed));o=max(o,pit*.55*(.6+.6*n(at*24.)));
vec3 c=vec3(.09,.065,.045)+vec3(1.9,.85,.18)*g*heat;
gl_FragColor=vec4(c,clamp(o*.86+g*heat*.5,0.,.92)*power);}`,
};
// 往外推的沙浪：厚厚一道，頂上被風扯出沙霧。
const surge = {
  vertexShader: `varying vec2 at;varying vec3 seen;uniform float now;
void main(){at=uv;vec3 q=position;float w=sin(uv.x*150.+now*7.)*.5+sin(uv.x*67.-now*5.)*.5;q.y*=1.+.16*w;q.xz*=1.+.02*w*uv.y;vec4 p=modelViewMatrix*vec4(q,1.);seen=p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader: `varying vec2 at;varying vec3 seen;uniform float now,power;uniform vec3 air;
${grain}
void main(){float w=n(vec2(at.x*110.,at.y*2.6-now*3.2))*.55+n(vec2(at.x*260.,at.y*7.-now*6.))*.45;
float o=smoothstep(1.02,.18,at.y+(w-.5)*.75)*(.55+.6*w)*smoothstep(.9,3.4,-seen.z);
vec3 c=mix(vec3(.55,.36,.2),vec3(.93,.72,.47),w*.75+at.y*.35)*air;
gl_FragColor=vec4(c,clamp(o,0.,.88)*power);}`,
};
// 流沙往斧鉤那一頭淌。
const pull = {
  vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 at;uniform float now,power;uniform vec3 air;
${grain}
void main(){float w=n(vec2(at.x*9.+.6*sin(at.y*7.),at.y*5.+now*3.4)),f=n(vec2(at.x*34.,at.y*15.+now*7.));
float s=smoothstep(.42,.8,w*.65+f*.45),e=smoothstep(0.,.12,at.x)*smoothstep(1.,.88,at.x)*smoothstep(1.,.8,at.y)*smoothstep(0.,.08,at.y);
gl_FragColor=vec4(mix(vec3(.42,.26,.13),vec3(.98,.74,.46),s)*air,(.32+.5*s)*e*power);}`,
};
const make = (geo, shader, uniforms) =>
  new T.Mesh(geo, new T.ShaderMaterial({ ...shader, uniforms: { now: { value: 0 }, power: { value: 0 }, air: { value: new T.Color(1, 1, 1) }, ...uniforms }, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
// 石刺：一根歪斜的主刺，旁邊帶兩片短的裂岩，稜面參差。頂點自帶深淺。
const spike = (() => {
  const at = [];
  for (const [sides, wide, tall, dx, dz, lean] of [[5, 0.74, 1, 0, 0, 0.16], [4, 0.44, 0.56, 0.5, 0.2, 0.42], [4, 0.36, 0.42, -0.42, 0.34, -0.4]]) {
    const ringAt = (y, k) => Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * 2 * PI + k * 0.5,
        r = wide * k * (1 + 0.26 * sin(i * 2.7 + sides + y * 6));
      return [dx + lean * y + r * sin(a), y * tall + (y ? 0.05 * sin(i * 3.1 + sides) : 0), dz + r * cos(a)];
    }),
      rows = [ringAt(0, 1), ringAt(0.34, 0.86), ringAt(0.72, 0.48)],
      tip = [dx + lean * 1.1, tall, dz + 0.04];
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < sides; i++) {
        const [a, b] = [rows[j][i], rows[j][(i + 1) % sides]];
        if (j === rows.length - 1) at.push(a, b, tip);
        else {
          const [c, d] = [rows[j + 1][i], rows[j + 1][(i + 1) % sides]];
          at.push(a, b, d, a, d, c);
        }
      }
  }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at.flat(), 3)),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    hue = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // 每個稜面深淺差一點，像剛裂開的紅岩。
    hue.setHex(0x3d2016).lerp(new T.Color(0x9a5a37), min(1, 0.12 + 0.72 * y + 0.2 * abs(sin(floor(i / 3) * 12.9)))).toArray(c, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
})();
const MANY = 84;

export function createTremor({ scene, embers, shards, heightAt, admit, body, rigOf }) {
  const root = new T.Group(),
    kept = new T.Group(),
    stone = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, emissive: 0x000000 }),
    spikes = new T.InstancedMesh(spike, stone, MANY),
    bits = Array.from({ length: MANY }, () => ({ t: 9, stay: 0.6, tall: 1, thick: 0.3, p: new T.Vector3(), q: new T.Quaternion() })),
    pen = new T.Object3D(),
    now = { value: 0 },
    air = new T.Color(1, 1, 1);
  root.name = 'floor43_tremor';
  scene.add(root);
  // 背上那幾枚楔子各是一點銅綠的光。
  const glow = new T.Mesh(
    new T.SphereGeometry(1, 12, 8),
    new T.ShaderMaterial({
      uniforms: { power: { value: 0 }, tint: { value: new T.Color(0.35, 1.5, 1) } },
      vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float power;uniform vec3 tint;varying vec3 n,v;void main(){float f=pow(max(0.,dot(n,v)),2.6);gl_FragColor=vec4(tint*f*power+vec3(1.)*pow(f,5.)*power*.8,1.);}',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    }),
  );
  const lamps = Array.from({ length: 6 }, () => Object.assign(glow.clone(), { visible: false }));
  kept.add(make(new T.PlaneGeometry(0.01, 0.01), crack, { heat: { value: 0 }, seed: { value: 0 }, grow: { value: 1 } }), make(new T.PlaneGeometry(0.01, 0.01), surge), make(new T.PlaneGeometry(0.01, 0.01), pull), glow);
  root.add(spikes, kept, ...lamps);
  onStage(root);
  admit?.(root, () => ((kept.visible = false), (spikes.visible = false)));
  let next = 0,
    // 楔子還要亮多久，斧頭還在地上刮多久。
    hum = 0,
    grind = null;
  const live = new Set(),
    ground = (x, z, up = 0) => new T.Vector3(x, heightAt({ x, z }) + up, z);
  function hold(m, step) {
    onStage(m).renderOrder = 2;
    root.add(m);
    const o = { m, t: 0, step };
    live.add(o);
    step(0);
    return o;
  }
  function drop(o) {
    live.delete(o);
    o.m.removeFromParent();
    o.m.geometry.dispose();
    o.m.material.dispose();
  }
  function sprout(x, z, tall, lean, way, delay, stay = 0.7) {
    const b = bits[next];
    next = (next + 1) % MANY;
    Object.assign(b, { t: -delay, stay, tall, thick: 0.14 + 0.13 * tall * (0.7 + 0.6 * random()) });
    b.p.copy(ground(x, z, -0.2));
    pen.rotation.set(0, way, 0);
    pen.rotateX(lean);
    pen.rotateY(random() * 6);
    b.q.copy(pen.quaternion);
  }
  const chunks = (p, n, v) => shards.chips(p, UP, n, rubble, v);
  // 揚起的塵土壓低、往外散，不擋住人。
  function billow(x, z, size, speed, many, { tone = -1, big = 1.5 } = {}) {
    for (let i = 0; i < many; i++) {
      const a = (i / many) * 2 * PI + random() * 0.25,
        p = ground(x + sin(a) * size, z + cos(a) * size, 0.25);
      embers.puff(p.x, p.y, p.z, big * (0.7 + 0.6 * random()), 0.7 + 0.7 * random(), { vx: sin(a) * speed, vz: cos(a) * speed, vy: 0.3 + 0.6 * random(), grow: 1.7, tone });
    }
  }
  // 地上的裂紋，貼著地形，過一陣子淡掉。
  function scar(x, z, r, life, heat = 1) {
    const g = new T.PlaneGeometry(2, 2, 22, 22).rotateX(-PI / 2),
      q = g.attributes.position,
      y = heightAt({ x, z });
    for (let i = 0; i < q.count; i++) q.setY(i, heightAt({ x: x + q.getX(i) * r, z: z + q.getZ(i) * r }) - y + 0.1);
    const m = make(g, crack, { heat: { value: 0 }, seed: { value: 1 + random() * 40 }, grow: { value: 0.3 } });
    m.position.set(x, y, z);
    m.scale.set(r, 1, r);
    return hold(m, (t) => {
      const u = m.material.uniforms;
      u.grow.value = 0.35 + 0.8 * (1 - exp(-t * 14));
      u.heat.value = heat * exp(-t * 2.6);
      u.power.value = min(1, t * 30) * smooth((life - t) / 1.4);
      return t < life;
    });
  }
  const ahead = (p, a, d) => [p.x + sin(a) * d, p.z + cos(a) * d];
  const acts = {
    // 斧刃劈進地裡以後，石刺沿著一條線一段一段往前頂。
    ore({ area, near, far, tone }) {
      const { facing, width } = area,
        many = 11;
      for (let k = 0; k < many; k++) {
        const d = near + ((k + random()) / many) * (far - near),
          s = (random() - 0.5) * width * 0.86,
          [x, z] = ahead(area, facing, d);
        sprout(x + cos(facing) * s, z - sin(facing) * s, 1.1 + 1.7 * random() ** 1.5 * (1 - (0.8 * Math.abs(s)) / width), 0.2 + 0.4 * random(), facing + (random() - 0.5) * 0.9 + (s > 0 ? 0.35 : -0.35), 0.04 * random(), 0.85);
      }
      for (let k = 0; k < 5; k++) {
        const [x, z] = ahead(area, facing, near + (far - near) * random()),
          p = ground(x, z, 0.4);
        chunks(p, 7, 5);
        embers.puff(p.x, p.y, p.z, 1.5, 0.9, { vy: 1.4, vx: (random() - 0.5) * 3, vz: (random() - 0.5) * 3, grow: 1.6, tone: -1 });
      }
    },
    smash({ id, key, area }) {
      const p = body(id),
        { x, z, facing } = area;
      if (key === 'axe' || key === 'grave') {
        const big = key === 'grave';
        scar(x, z, big ? 7.6 : 5, big ? 4.6 : 3.4);
        billow(x, z, 1.2, big ? 11 : 7, big ? 34 : 20, { big: big ? 2 : 1.5 });
        for (let k = 0; k < (big ? 6 : 3); k++) chunks(ground(x + (random() - 0.5) * 4, z + (random() - 0.5) * 4, 0.4), 14, big ? 9 : 6.5);
        if (big)
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * 2 * PI + random() * 0.3;
            sprout(x + sin(a) * (4.2 + random()), z + cos(a) * (4.2 + random()), 1 + random() * 1.1, 0.75, a, 0.03 * random(), 1.3);
          }
        return;
      }
      if (key === 'reave') {
        grind = null;
        embers.fly(p.clone().setY(heightAt(p) + 1.5), p.clone().setY(heightAt(p) + 1.4), facing, { size: 6.2, time: 0.13, tilt: 0.05, tint: BONE });
        for (let k = 0; k < 15; k++) {
          const a = facing + (k / 14 - 0.5) * 3.6,
            q = ground(...ahead(area, a, 5.6), 0.3);
          embers.puff(q.x, q.y, q.z, 1.5, 0.8, { vx: sin(a) * 6, vz: cos(a) * 6, vy: 0.8, grow: 1.6, tone: -1 });
          if (k % 3 === 0) chunks(q, 8, 5);
        }
        return;
      }
      if (key === 'ring') {
        scar(x, z, 6, 2.8, 0.55);
        billow(x, z, 1.6, 12, 30);
        shards.chips(body(id).add({ x: 0, y: 1.6, z: 0 }), UP, 34, jade, 4);
        chunks(ground(x, z, 0.4), 26, 6);
        return;
      }
      // ---- 槍騎 ----
      const from = p.clone().setY(heightAt(p) + 1.25),
        to = from.clone().add({ x: sin(facing) * 2.4, y: 0, z: cos(facing) * 2.4 });
      if (key === 'thrust' || key === 'line' || key === 'tear') {
        embers.fly(from, to, facing, { size: key === 'thrust' ? 0.8 : 1.3, time: 0.08, tilt: key === 'tear' ? 0.9 : PI / 2, tint: BONE });
        if (key !== 'thrust')
          for (let k = 0; k < 7; k++) {
            const q = ground(...ahead(area, facing, 1 + k * 1.1), 0.2);
            embers.puff(q.x, q.y, q.z, 0.8, 0.6, { vy: 0.7, vx: sin(facing) * 4, vz: cos(facing) * 4, grow: 1.4, tone: -1 });
          }
        return;
      }
      if (key === 'sweep') return void embers.fly(from, from, facing, { size: 3.4, time: 0.12, tilt: -0.08, tint: BONE });
      if (key === 'butt' || key === 'push') {
        const q = ground(...ahead(area, facing, key === 'butt' ? 0 : 1.6), 0.3);
        billow(q.x, q.z, 0.5, 5, 12, { big: 0.9 });
        shards.chips(q, UP, 16, kiln, 4);
      }
    },
    scrape: ({ id, time }) => void (grind = { id, left: time, next: 0 }),
    resound: () => void (hum = F(18)),
    // 沙往回淌，中間捲起一道沙霧。
    sink({ area, time }) {
      const { x, z, facing, radius, halfAngle } = area,
        across = 18,
        deep = 22,
        at = [],
        uv = [],
        id = [],
        y = heightAt(area);
      for (let j = 0; j <= deep; j++)
        for (let i = 0; i <= across; i++) {
          const a = facing + (i / across - 0.5) * 2 * halfAngle,
            d = 1.2 + (j / deep) * (radius - 1.2),
            [u, v] = ahead(area, a, d);
          at.push(u - x, heightAt({ x: u, z: v }) - y + 0.12, v - z);
          uv.push(i / across, j / deep);
          if (i && j) {
            const o = j * (across + 1) + i;
            id.push(o, o - 1, o - across - 2, o, o - across - 2, o - across - 1);
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(id);
      const m = make(g, pull);
      m.position.set(x, y, z);
      hold(m, (t) => ((m.material.uniforms.now.value = t * 2.2), (m.material.uniforms.power.value = min(1, t * 9) * smooth((time + 0.5 - t) / 0.5)), t < time + 0.5));
      for (let k = 0; k < 30; k++) {
        const a = facing + (random() - 0.5) * 2 * halfAngle,
          d = 5 + random() * (radius - 5),
          p = ground(...ahead(area, a, d), 0.3);
        embers.puff(p.x, p.y, p.z, 1 + random(), 0.7, { delay: random() * time * 0.7, vx: -sin(a) * 12, vz: -cos(a) * 12, vy: 0.4, grow: 1.2, tone: -1 });
      }
    },
    soar({ id }) {
      const p = body(id);
      billow(p.x, p.z, 1.4, 8, 24, { big: 1.7 });
      chunks(ground(p.x, p.z, 0.4), 26, 7);
    },
    dive: () => {},
    steam({ id, time }) {
      // 背上的裂縫一股一股往外噴白汽。
      for (let k = 0; k < 40; k++) {
        const p = body(id),
          a = random() * 2 * PI;
        embers.puff(p.x + sin(a) * 0.8, p.y + 0.6 + random(), p.z + cos(a) * 0.8, 0.8 + 0.6 * random(), 0.9, { delay: random() * time, vx: sin(a) * 2, vz: cos(a) * 2, vy: 2.4 + 1.6 * random(), grow: 2 });
      }
    },
    wave({ trap: t }) {
      const g = new T.CylinderGeometry(1, 0.93, 1, 110, 5, true).translate(0, 0.5, 0),
        m = make(g, surge),
        q = g.attributes.position,
        rest = q.array.slice(),
        y = heightAt(t);
      m.position.set(t.x, y, t.z);
      hold(m, (s) => {
        const k = s / t.life,
          r = t.near + (t.far - t.near) * k,
          // 貼著地走：每一段的底都跟著腳下的地勢。
          tall = (t.low ? 1.15 : 1.9) * (1 - 0.35 * k);
        for (let i = 0; i < q.count; i++) {
          const x = rest[i * 3] * r,
            z = rest[i * 3 + 2] * r;
          q.setXYZ(i, x, (i % 111 === 110 ? q.getY(i - 110) - rest[(i - 110) * 3 + 1] * tall : i < 111 ? heightAt({ x: t.x + x, z: t.z + z }) - y - 0.25 : q.getY(i % 111) - rest[(i % 111) * 3 + 1] * tall) + rest[i * 3 + 1] * tall, z);
        }
        q.needsUpdate = true;
        m.material.uniforms.now.value = s * 1.6;
        m.material.uniforms.power.value = min(1, s * 14) * (1 - smooth((k - 0.8) / 0.25));
        if (k < 0.9 && random() < 0.7) {
          const a = random() * 2 * PI,
            p = ground(t.x + sin(a) * r, t.z + cos(a) * r, 0.4);
          embers.puff(p.x, p.y, p.z, 1.3, 0.6, { vx: sin(a) * 9, vz: cos(a) * 9, vy: 1, grow: 1.5, tone: -1 });
        }
        return k < 1.05;
      });
    },
    // 頭冠一亮，附近的瓷殼跟著響。
    rally({ id, pack }) {
      const p = body(id);
      shards.chips(p.clone().add({ x: 0, y: 0.7, z: 0 }), UP, 30, kiln, 3);
      for (const k of pack) shards.chips(body(k), UP, 14, kiln, 2);
      billow(p.x, p.z, 0.8, 9, 22, { tone: 0.15, big: 1.1 });
    },
    charge({ id, move }) {
      const p = body(id);
      if (move === 'cleave') return void billow(p.x, p.z, 1.8, 2.5, 12, { big: 1.2 });
      shards.chips(p, UP, 10, kiln, 1.3);
    },
    brace: ({ id }) => shards.chips(body(id), UP, 14, kiln, 1.6),
    riposte: ({ id }) => shards.chips(body(id), UP, 22, kiln, 3),
    trip({ id }) {
      const p = body(id);
      shards.chips(p, UP, 40, kiln, 4);
      billow(p.x, p.z, 0.6, 5, 14, { big: 1 });
    },
  };
  const mine = (id = '') => /^(targon|lancer)/.test(id);
  const spine = new T.Vector3();
  return {
    cast: (e) => acts[e.type]?.(e),
    owns: (e) => mine(e.id) && !!acts[e.type],
    takes: (t) => t.look === 'sand',
    trap: (t) => acts.wave({ trap: t }),
    clear() {},
    update(dt, light) {
      now.value += dt;
      air.copy(light);
      for (const o of live) {
        o.m.material.uniforms.air?.value.copy(air);
        if (o.step((o.t += dt)) === false) drop(o);
      }
      let n = 0;
      for (let k = 0; k < MANY; k++) {
        const b = bits[k];
        b.t += dt;
        const up = b.t < 0 ? 0 : (1 - (1 - clamp(b.t / 0.08)) ** 3) * (1 - smooth((b.t - b.stay) / 0.5));
        pen.position.copy(b.p);
        pen.quaternion.copy(b.q);
        pen.scale.set(b.thick, max(1e-4, b.tall * up), b.thick);
        if (up <= 0) pen.scale.setScalar(0);
        else n++;
        pen.updateMatrix();
        spikes.setMatrixAt(k, pen.matrix);
      }
      spikes.visible = n > 0;
      if (n) spikes.instanceMatrix.needsUpdate = true;
      const rig = rigOf('targon');
      // 斧刃刮過的地方一路冒火星和沙。
      if (grind && rig) {
        grind.left -= dt;
        if ((grind.next -= dt) <= 0) {
          grind.next = 0.035;
          const p = rig.bone.sword.localToWorld(spine.set(0, 0.46, 0)),
            y = heightAt(p);
          if (p.y - y < 1.6) {
            shards.chips(new T.Vector3(p.x, y + 0.1, p.z), UP, 2, [[2.6, 1.5, 0.5], [2.2, 1, 0.3]], 3.2);
            embers.puff(p.x, y + 0.2, p.z, 0.9, 0.8, { vy: 0.7, grow: 1.6, tone: -1 });
          }
        }
        if (grind.left <= 0) grind = null;
      }
      hum = max(0, hum - dt);
      const lit = hum > 0 ? min(1, hum * 12) * (0.75 + 0.25 * sin(now.value * 70)) : 0;
      lamps.forEach((m, k) => {
        m.visible = lit > 0 && !!rig;
        if (!m.visible) return;
        // 楔子在背上和兩肩，尺寸以身高為一。
        m.position.copy(rig.bone.torso.localToWorld(spine.set([-0.16, -0.08, 0.01, 0.09, 0.17, 0.05][k], [0.4, 0.45, 0.47, 0.45, 0.4, 0.4][k], [-0.06, -0.13, -0.15, -0.13, -0.06, -0.2][k])));
        m.scale.setScalar(0.42 + 0.1 * sin(now.value * 31 + k));
        m.material = glow.material;
      });
      glow.material.uniforms.power.value = 1.5 * lit;
      return n > 0 || live.size > 0 || hum > 0 || !!grind;
    },
    reset() {
      for (const o of [...live]) drop(o);
      for (const b of bits) b.t = 9;
      hum = 0;
      grind = null;
    },
    dispose() {
      for (const o of [...live]) drop(o);
      root.removeFromParent();
    },
  };
}
