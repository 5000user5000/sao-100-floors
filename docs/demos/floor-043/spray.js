// 水面上的動靜：漣漪、白沫、飛濺的水珠。全部浮在海平面上，何時擴散何時消失由著色器算，用完的位置輪流再用。
import { T } from './kit.js';
import { onStage } from './foes.js';
import { LEVEL } from './tide-plan.js';

const { sin, cos, min, max, PI, random } = Math;
const grain = `float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
`;
// seat 是位置和大小，span 是開始時刻、長短、花紋、樣式：0 是一圈圈盪開的漣漪，1 是一片碎白沫，2 是水柱落下以後的大浪圈。
const film = {
  vertexShader: `attribute vec4 seat,span;uniform float now;varying vec2 at;varying float k,turn,kind,size;
void main(){k=(now-span.x)/span.y;turn=span.z;kind=span.w;at=position.xz*2.;size=seat.w;
if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
float s=seat.w*(kind>.5&&kind<1.5?.72+.28*k:1.);
gl_Position=projectionMatrix*viewMatrix*vec4(seat.xyz+vec3(position.x,0.,position.z)*2.*s,1.);}`,
  fragmentShader: `varying vec2 at;varying float k,turn,kind,size;uniform vec3 air;
${grain}
void main(){float d=length(at);if(d>1.)discard;float a=atan(at.x,at.y);
vec2 q=at*size;float w=n(q*2.6+turn*9.)*.6+n(q*6.3-turn*5.)*.4,o=0.;vec3 c=vec3(.78,.92,1.);
if(kind<.5){float r=.12+.86*(1.-pow(1.-k,1.7)),wide=.05+.05*k;
 float one=smoothstep(wide,0.,abs(d-r)),two=smoothstep(wide*.8,0.,abs(d-r*.66))*.6;
 o=(one+two)*(.35+.65*smoothstep(.3,.7,w))*(1.-k)*(1.-k)*.62;}
else if(kind<1.5){float edge=.5+.45*n(vec2(cos(a),sin(a))*1.7+turn);
 float lace=smoothstep(.16,.0,abs(w-.5)-.03-.1*(1.-k))*smoothstep(edge,edge*.35,d);
 o=lace*smoothstep(0.,.08,k)*(1.-k)*(1.-.4*k)*.8;}
else{float r=.1+.88*(1.-pow(1.-k,2.2)),in_=smoothstep(r+.03,r-.02,d),f=smoothstep(.2,0.,abs(d-r+.06));
 o=(f*(.4+.8*smoothstep(.35,.65,w))+in_*smoothstep(.12,0.,abs(w-.5))*.7*(1.-k))*(1.-k)*(1.-k)*1.1;c=vec3(.9,.97,1.);}
if(o<.004)discard;gl_FragColor=vec4(c*air,min(.92,o));}`,
};
// 水珠：拋出去再落回海面，落得快的拉長成一條。
const drop = {
  vertexShader: `attribute vec4 seat,span,drift;uniform float now;varying vec2 at;varying float k,tone;
void main(){float t=now-span.x;k=t/span.y;tone=span.w;at=uv*2.-1.;
if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 v=drift.xyz-vec3(0.,drift.w*t,0.),p=seat.xyz+drift.xyz*t-vec3(0.,.5*drift.w*t*t,0.);
if(p.y<${(LEVEL - 0.05).toFixed(2)}){gl_Position=vec4(2.,2.,2.,1.);return;}
vec4 c=viewMatrix*vec4(p,1.);vec2 way=(viewMatrix*vec4(v,0.)).xy;float fast=length(way);way=fast>.01?way/fast:vec2(0.,1.);
float s=seat.w*(1.-.5*k);vec2 o=uv-.5;c.xy+=way*o.y*s*(1.+min(5.,fast*.42))+vec2(-way.y,way.x)*o.x*s;
gl_Position=projectionMatrix*c;}`,
  fragmentShader: `varying vec2 at;varying float k,tone;uniform vec3 air;void main(){float d=length(at),f=smoothstep(1.,.25,d);if(f<.02)discard;
vec3 c=mix(vec3(.55,.78,.92),vec3(1.),smoothstep(.65,.0,length(at-vec2(-.2,.35))))+tone*vec3(-.42,-.6,-.7);gl_FragColor=vec4(c*air,f*.82*(1.-smoothstep(.75,1.,k)));}`,
};
function pool(count, shader, geo, names, air) {
  const g = new T.InstancedBufferGeometry(),
    set = {};
  g.index = geo.index;
  for (const k of ['position', 'uv']) g.attributes[k] = geo.attributes[k];
  for (const k of names) g.setAttribute(k, (set[k] = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)));
  for (let i = 0; i < count; i++) set.span.setXYZW(i, -99, 1, 0, 0);
  g.instanceCount = count;
  const m = onStage(new T.Mesh(g, new T.ShaderMaterial({ ...shader, uniforms: { now: { value: 0 }, air }, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  let next = 0,
    last = 0;
  return {
    m,
    tick: (now) => ((m.material.uniforms.now.value = now), (m.visible = now < last)),
    put(now, life, seat, span, drift) {
      const i = next;
      next = (next + 1) % count;
      set.seat.setXYZW(i, ...seat);
      set.span.setXYZW(i, ...span);
      if (drift) set.drift.setXYZW(i, ...drift);
      for (const k of names) set[k].needsUpdate = true;
      last = max(last, span[0] + life);
    },
    clear() {
      for (let i = 0; i < count; i++) set.span.setX(i, -99);
      set.span.needsUpdate = true;
      last = 0;
    },
  };
}

export function createSurf({ scene, admit }) {
  const root = new T.Group(),
    air = { value: new T.Color(1, 1, 1) },
    flat = new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
    films = pool(220, film, flat, ['seat', 'span'], air),
    drops = pool(700, drop, new T.PlaneGeometry(1, 1), ['seat', 'span', 'drift'], air);
  root.name = 'floor43_surf';
  films.m.renderOrder = 1;
  drops.m.renderOrder = 4;
  root.add(films.m, drops.m);
  scene.add(root);
  let ready = false,
    now = 0;
  admit(root, () => (ready = true));
  const lay = (x, z, size, life, kind, delay = 0, up = 0.02) => ready && films.put(now, life, [x, LEVEL + up + random() * 0.012, z, size], [now + delay, life, random() * 7, kind]),
    toss = (x, y, z, vx, vy, vz, { size = 0.06, life = 1.1, delay = 0, fall = 9.4, tone = 0 } = {}) => ready && drops.put(now, life, [x, y, z, size], [now + delay, life, 0, tone], [vx, vy, vz, fall]);
  const api = {
    root,
    ripple: (x, z, size = 1, life = 1.3, delay = 0) => lay(x, z, size, life, 0, delay),
    foam: (x, z, size = 1, life = 1.6, delay = 0) => lay(x, z, size, life, 1, delay),
    toss,
    // 落水或重物砸進水裡。power 零到一以上都行。
    splash(x, z, power = 1, tone = 0) {
      const many = Math.round(16 + 34 * power);
      lay(x, z, 1.3 + 2.4 * power, 1 + 0.8 * power, 2);
      lay(x, z, 2 + 3.2 * power, 1.5 + 0.8 * power, 0, 0.12);
      lay(x, z, 0.9 + 1.4 * power, 1.7 + power, 1, 0.05);
      for (let i = 0; i < many; i++) {
        const a = random() * 2 * PI,
          out = (0.5 + 1.9 * random()) * (0.6 + power),
          up = (1.6 + 3.4 * random()) * (0.45 + 0.75 * power);
        toss(x + sin(a) * 0.3 * power, LEVEL, z + cos(a) * 0.3 * power, sin(a) * out, up, cos(a) * out, { size: 0.035 + 0.08 * random() * (0.6 + 0.5 * power), life: 1.6, delay: random() * 0.05, tone });
      }
    },
    // 一根往上衝的水柱。
    column(x, z, wide, high, many = 70) {
      lay(x, z, wide * 2.4, 1.5, 2);
      lay(x, z, wide * 3.4, 2, 0, 0.15);
      for (let i = 0; i < many; i++) {
        const a = random() * 2 * PI,
          r = Math.sqrt(random()) * wide,
          up = Math.sqrt(2 * 9.4 * high) * (0.5 + 0.5 * random());
        toss(x + sin(a) * r, LEVEL, z + cos(a) * r, sin(a) * (0.3 + random()), up, cos(a) * (0.3 + random()), { size: 0.06 + 0.12 * random(), life: 2, delay: random() * 0.14 });
      }
    },
    // 一條線上炸起水花。
    burst(area, { high = 2, many = 60 } = {}) {
      const s = sin(area.facing),
        c = cos(area.facing);
      for (let i = 0; i < many; i++) {
        const d = random() * area.length,
          o = (random() - 0.5) * area.width,
          x = area.x + s * d + c * o,
          z = area.z + c * d - s * o;
        toss(x, LEVEL, z, (random() - 0.5) * 2.4, Math.sqrt(2 * 9.4 * high) * (0.4 + 0.6 * random()), (random() - 0.5) * 2.4, { size: 0.05 + 0.12 * random(), life: 1.7, delay: random() * 0.08 });
        if (i % 6 === 0) lay(x, z, 0.8 + random(), 1.3, 1);
        if (i % 14 === 0) lay(x, z, 1.4 + random(), 1.4, 2);
      }
    },
    // 雨：從高處斜斜落下，打在水面上一圈圈漣漪。
    rain(x, z, radius, many) {
      for (let i = 0; i < many; i++) {
        const a = random() * 2 * PI,
          r = Math.sqrt(random()) * radius,
          px = x + sin(a) * r,
          pz = z + cos(a) * r;
        toss(px + 0.6, LEVEL + 9, pz, -0.7, -11, 0, { size: 0.03, life: 0.8, fall: 2 });
        if (i % 3 === 0) lay(px, pz, 0.28 + 0.25 * random(), 0.6, 0, 0.75);
      }
    },
    update(dt, tone) {
      now += dt;
      if (tone) air.value.copy(tone);
      const a = films.tick(now),
        b = drops.tick(now);
      films.m.visible = ready && a;
      drops.m.visible = ready && b;
      return a || b;
    },
    clear: () => (films.clear(), drops.clear()),
    dispose: () => root.removeFromParent(),
  };
  return api;
}

// 主角在水裡時沿途留下的痕跡。water 是 trek.js 給的狀態。
export function createWake(surf, tell) {
  let wait = 0,
    rest = 0,
    was = 0,
    kick = 0;
  const hand = new T.Vector3();
  return (dt, water) => {
    const { mode, x, z, speed, facing, splash, climbing, stroke } = water;
    if (splash) {
      surf.splash(x, z, 0.35 + 0.75 * splash);
      tell('plunge', splash);
    }
    if (climbing && random() < dt * 26) surf.toss(x + (random() - 0.5) * 0.4, water.y + 0.3 + random() * 0.8, z + (random() - 0.5) * 0.4, 0, -0.4, 0, { size: 0.03, life: 0.9 });
    if (mode === 'wade' && speed > 0.3 && (wait -= dt) <= 0) {
      wait = 0.34;
      surf.ripple(x, z, 0.75, 1);
      surf.foam(x, z, 0.4, 0.8);
      for (let i = 0; i < 4; i++) surf.toss(x, LEVEL, z, sin(facing) * speed * 0.5 + random() - 0.5, 0.7 + random(), cos(facing) * speed * 0.5 + random() - 0.5, { size: 0.035, life: 0.8 });
      return tell('wade', 0.4);
    }
    if (mode !== 'swim') return;
    const s = sin(facing),
      c = cos(facing);
    if ((rest -= dt) <= 0) {
      rest = speed > 0.4 ? 0.42 : 0.85;
      surf.ripple(x + s * 0.2, z + c * 0.2, speed > 0.4 ? 1.5 : 1.15, 1.7);
    }
    if (speed > 0.4 && (wait -= dt) <= 0) {
      // 身後兩道往外散開的白沫。
      wait = 0.16;
      for (const k of [-1, 1]) surf.foam(x - s * 0.7 + c * k * (0.3 + 0.1 * random()), z - c * 0.7 - s * k * (0.3 + 0.1 * random()), 0.42 + 0.3 * stroke.fast, 1.5);
    }
    // 捷泳兩手輪流入水，蛙泳一次划到底才濺一下。
    const p = stroke.phase,
      crawl = stroke.go > 0.5 && stroke.fast > 0.5,
      over = (m) => (was <= m && p > m) || (was > p && (m >= was || m < p));
    if (speed > 0.4)
      for (const [m, side] of crawl ? [[0.02, 'L'], [0.52, 'R']] : [[0.56, null]]) {
        if (!over(m)) continue;
        if (side) water.hand(side, hand);
        else hand.set(x + s * 0.5, 0, z + c * 0.5);
        surf.ripple(hand.x, hand.z, side ? 0.6 : 0.95, 0.9);
        for (let i = 0; i < (side ? 9 : 5); i++) surf.toss(hand.x, LEVEL, hand.z, s * 0.7 + random() - 0.5, 0.8 + 1.1 * random(), c * 0.7 + random() - 0.5, { size: 0.03 + 0.03 * random(), life: 0.8 });
        tell('stroke', side ? 0.8 : 0.5);
      }
    was = p;
    // 打水的腳踢出來的水花。
    if (crawl && (kick -= dt) <= 0) {
      kick = 0.09;
      for (let i = 0; i < 3; i++) surf.toss(x - s * 0.95 + (random() - 0.5) * 0.4, LEVEL, z - c * 0.95 + (random() - 0.5) * 0.4, -s * 0.6 + random() - 0.5, 0.9 + 1.2 * random(), -c * 0.6 + random() - 0.5, { size: 0.03 + 0.03 * random(), life: 0.8 });
    }
  };
}
