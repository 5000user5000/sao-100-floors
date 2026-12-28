import { writeRing } from './interaction.js';
import { T, random } from './kit.js';
import { species } from './field-plan.js';
import { clock, weather, showers, revision } from './field-events.js';
import { soil } from './wild.js';
import { underMoon } from './sky.js';

import { breeze, flow, currentGLSL, gusts } from './field-wind.js';
import { createFlight } from './petal-flight.js';
import { swift } from './temporal.js';
export { breeze, flow, currentGLSL };
export { swellGLSL, bands, gusts, vec, tide } from './field-wind.js';
// 64 米見方的高度圖用 RG 存高低位，在紋理硬體做雙線性內插。
const data = new Uint8Array(64 * 64 * 2),
  elevation = new T.DataTexture(data, 64, 64, T.RGFormat);
elevation.minFilter = elevation.magFilter = T.LinearFilter;
const origin = new T.Vector2(),
  land = new Float32Array(64 * 64);
// 和著色器同樣的內插，超出範圍時取邊緣。
function heightOf(x, z) {
  const u = Math.min(62.999, Math.max(0, x - origin.x + 31.5)),
    v = Math.min(62.999, Math.max(0, z - origin.y + 31.5)),
    k = Math.floor(u) + 64 * Math.floor(v),
    a = u % 1,
    b = v % 1;
  return (land[k] * (1 - a) + land[k + 1] * a) * (1 - b) + (land[k + 64] * (1 - a) + land[k + 65] * a) * b;
}
function relief(i, x, r) {
  origin.set(Math.round(x), -Math.round(r));
  for (let j = 0; j < 64; j++)
    for (let k = 0; k < 64; k++) {
      const height = soil(i, origin.x + k - 31.5, -origin.y - j + 31.5),
        y = Math.max(0, Math.min(65535, Math.round(1024 * (4 + height))));
      land[k + j * 64] = height;
      const at = 2 * (k + j * 64);
      data[at] = y >> 8;
      data[at + 1] = y & 255;
    }
  elevation.needsUpdate = true;
}
// 一個批次涵蓋空中花雨，另一個是循環利用的受擊碎瓣。
function drifting(capacity, flight = null) {
  const impact = !flight;
  const g = new T.InstancedBufferGeometry();
  // 一枚花瓣：基部收窄，瓣尖微凹，中間像淺匙一樣下陷。
  const pos = [0, -0.17, 0.08],
    idx = [];
  for (const [x, y, z] of [[0, 0.03, -1], [0.33, 0.02, -0.52], [0.64, 0.11, 0.16], [0.47, 0.2, 0.78], [0, 0.12, 0.72], [-0.47, 0.17, 0.8], [-0.64, 0.13, 0.14], [-0.33, 0.01, -0.54]]) {
    const j = pos.length / 3 - 1;
    pos.push(x, y, z);
    idx.push(0, 1 + j, 1 + ((j + 1) % 8));
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const row = (size, fill, usage = T.DynamicDrawUsage) =>
    new T.InstancedBufferAttribute(fill ?? new Float32Array(capacity * size), size).setUsage(usage);
  const lanes = impact ? { hit: row(4), launch: row(2) } : { spot: row(4, flight.spot), pose: row(4, flight.pose) };
  if (impact) {
    const seed = row(4, null, T.StaticDrawUsage),
      rng = random(36018);
    for (let j = 0; j < capacity; j++) seed.setXYZW(j, rng(), rng(), rng(), rng());
    g.setAttribute('seed', seed);
  }
  for (const [name, lane] of Object.entries(lanes)) g.setAttribute(name, lane);
  g.instanceCount = 0;
  const mat = underMoon({
    side: T.DoubleSide,
    uniforms: {
      origin: { value: origin },
      terrain: { value: elevation },
      gardenTime: clock,
      breeze,
      flow,
      swift,
      tint: { value: new T.Color() },
      alt: { value: new T.Color() },
      size: { value: 1 },
      night: { value: 0 },
    },
    vertexShader:
      currentGLSL +
      `
 uniform vec3 tint,alt;
 uniform sampler2D terrain;uniform vec2 origin;
 float altitude(vec2 pos){
 vec2 h=texture2D(terrain,(pos-origin)/64.+.5).rg;
 return dot(h,vec2(256.,1.))*(255./1024.)-4.;
 }
 uniform float size,night;
 varying vec3 tone;
 ${impact ? 'attribute vec4 seed,hit;attribute vec2 launch;' : 'attribute vec4 spot,pose;'}
 void main(){
 float t=gardenTime;
 vec3 base;
 float girth,pitch,bank,roll,blend;
 ${
   impact
     ? `
 float dt=t-hit.w;
 float life=2.7+seed.z*2.;
 if(dt<0.||dt>life){gl_Position=vec4(2.,2.,2.,1.);return;}
 // 花瓣很輕，被打散後零點三秒就失去衝勁，接著隨風飄落。
 float a=launch.x+1.86*(seed.x-.5);
 float lift=(2.4+seed.y*4.6)*launch.y;
 float sink=.62+.38*seed.z;
 float fly=.3+(.55+lift*.3)/sink;
 float u=min(dt,fly);
 float burst=.3*(1.-exp(-u/.3));
 base=hit.xyz;
 base.xz+=vec2(cos(a),sin(a))*(1.1+seed.w*4.2)*launch.y*burst+vec2(.89,-.456)*.42*(u-burst);
 float floorY=altitude(base.xz)+.021;
 float air=1.-smoothstep(fly*.8,fly,dt);
 base.y=mix(hit.y,floorY,smoothstep(0.,fly,u))+max(0.,.55+lift*burst-sink*(u-burst));
 girth=(1.-smoothstep(life-.83,life,dt))*(.03+.022*seed.y);
 float rock=u*(5.4+3.6*seed.y)+seed.x*6.283;
 pitch=((.5+.6*seed.w)*sin(rock)+step(.6,seed.x)*rock)*air;
 bank=.45*sin(rock*.61+seed.z*6.)*air;
 blend=seed.z;
 roll=seed.w*6.283+u*(seed.z-.5)*3.2;
 `
     : `
 // 位置和姿態由 petal-flight.js 算好。
 base=spot.xyz;
 girth=spot.w;
 pitch=pose.x;
 bank=pose.y;
 roll=pose.z;
 blend=pose.w;
 `
 }
 vec3 p=position;
 vec3 up=vec3(0.,1.,0.);
 mat2 A=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch));
 mat2 B=mat2(cos(bank),sin(bank),-sin(bank),cos(bank));
 mat2 C=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
 p.yz=A*p.yz;up.yz=A*up.yz;
 p.xy=B*p.xy;up.xy=B*up.xy;
 p.xz=C*p.xz;
 vec3 color=mix(tint,alt,blend);
 // 正反面都透光，翻動時明暗只輕輕變化，不閃爍。
 tone=(color*(.72+.3*abs(up.y)+.12*position.z)+vec3(.09,.07,.04)*max(0.,position.z))*(1.-.35*night);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(base+p*girth*size,1.);
 }`,
    fragmentShader: `varying vec3 tone;uniform float swift;
 void main(){gl_FragColor=vec4(tone,swift);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  return { mesh, g, ...lanes, uniforms: mat.uniforms, capacity };
}
export function currents(parent) {
  // 花瓣順著看得見的風浪走，和花田用同一道浪、同一個方向。
  let field = 0;
  const { sin, hypot, min } = Math;
  const crest = (x, z) => {
    const [a, b, , pace] = gusts[field],
      s = x * a + z * b - flow.value * pace + 0.8 * sin(z * 0.043 + x * 0.021) + 0.45 * sin(0.052 * z - 0.071 * x);
    return (0.5 + 0.5 * sin(s)) ** 3;
  };
  const most = 1500,
    flight = createFlight({ capacity: most, random: random(36018), ground: heightOf, crest }),
    wind = { x: 0, z: 0, speed: 0, canopy: 0 },
    air = drifting(most, flight),
    bits = drifting(768);
  parent.add(air.mesh, bits.mesh);
  let last = -1,
    cursor = 0,
    until = 0,
    stamp = -1,
    clockWas = 0;
  const seat = new T.Vector3(Infinity);
  return (i, x, y, r, budget, night, view) => {
    breeze.value = weather();
    const newField = last !== i || stamp !== revision;
    if (newField || Math.abs(x - origin.x) > 4 || Math.abs(-r - origin.y) > 4) relief(i, x, r);
    if (newField) {
      for (const m of [air, bits]) {
        m.uniforms.tint.value.set(species[i][1]);
        m.uniforms.alt.value.set(species[i][2]);
        m.uniforms.size.value = species[i][6];
      }
      bits.g.instanceCount = cursor = until = 0;
      last = i;
      stamp = revision;
    }
    for (const m of [air, bits]) m.uniforms.night.value = +night;
    const [a, b] = gusts[i],
      long = hypot(a, b);
    field = i;
    Object.assign(wind, { x: a / long, z: b / long, speed: 1.7 * breeze.value ** 0.75, canopy: 0.62 * species[i][5], lookX: view?.dx, lookZ: view ? -view.dr : 0 });
    const spent = clock.value - clockWas;
    clockWas = clock.value;
    // 剛到一個地方，先讓風吹幾秒，畫面一亮就有花瓣在飄。
    const arrived = newField || hypot(x - seat.x, -r - seat.z) > 9;
    if (arrived) flight.clear();
    seat.set(x, y, -r);
    if (arrived || spent > 0) {
      flight.step(arrived ? 4 : min(spent, 0.25), seat, wind, budget);
      for (const lane of [air.spot, air.pose]) {
        lane.clearUpdateRanges();
        if (flight.count) lane.addUpdateRange(0, flight.count * 4);
        lane.needsUpdate = true;
      }
    }
    air.g.instanceCount = flight.count;
    const from = cursor;
    for (const h of showers) {
      if (h.i !== i || Math.abs(x - h.x) > 24 || Math.abs(r - h.r) > 24 || clock.value > h.start + 3)
        continue;
      const count = h.kind === 'step' ? 1 : h.kind === 'blast' ? 3 : 2;
      const height = soil(i, h.x, h.r);
      for (let k = 0; k < count; k++) {
        const j = cursor++ % bits.capacity;
        bits.launch.setXY(j, h.angle, h.kind === 'step' ? 0.32 : h.kind === 'blast' ? 1.18 : 0.82);
        bits.hit.setXYZW(j, h.x, height, -h.r, h.start + 0.031 * k);
        bits.g.instanceCount = Math.min(cursor, bits.capacity);
        until = Math.max(until, h.start + 4.8);
      }
    }
    showers.length = 0;
    if (clock.value > until) bits.g.instanceCount = cursor = 0;
    writeRing(bits.hit, from, cursor);
    writeRing(bits.launch, from, cursor);
    return { petals: air.g.instanceCount, burstSlots: bits.g.instanceCount };
  };
}
