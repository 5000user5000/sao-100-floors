// 前十二劍各自的記號：照層主選的名字（初雪、回眸……），一眼看得出是哪一劍。層主 2026-12-24：十三劍的特效再加強。
// 一劍一群小東西（雪、螢火、星、燈花的火星、浮起來的筆畫……），從劍走過的地方出來，一秒多就散。形狀在片段著色器裡畫，沒有貼圖。
// 前六劍是花眠的六人，顏色偏冷；後六劍是醒著的六人，顏色偏暖。規則在 finale.mjs，這裡只管畫面。
import * as THREE from 'three';

// 從哪裡出來、是什麼形狀
const FROM = { arc: 0, line: 1, wall: 2, body: 3, point: 4, floor: 5 },
  SHAPE = { petal: 0, snow: 1, glow: 2, star: 3, stroke: 4, powder: 5 };
// size：最小、最大幾公尺。life：幾秒。go 往劍的方向、out 往旁邊、up 往上各飄幾公尺；fall 往下掉多快；sway 左右晃多少；hold 停幾秒才散
// big：一個大的記號 [右, 上, 前, 幾公尺]。some：放幾成；dim：幾成亮。a、b：亮的與暗的顏色
export const MARKS = [
  /* 1 初雪 */ {
    from: 'line', shape: 'snow', size: [0.035, 0.095], life: 1.7, go: 0.7, out: 1.5, up: 0.75, fall: 0.45, sway: 0.22,
    a: '#ffffff', b: '#9cc4ff',
  },
  /* 2 回眸 */ {
    from: 'arc', shape: 'petal', size: [0.06, 0.12], life: 1.1, go: -1.6, out: 0.7, up: 0.25, fall: 0.5, sway: 0.1, a: '#f3e2ff',
    b: '#9b7bff',
  },
  /* 3 流螢 */ {
    from: 'line', shape: 'glow', size: [0.09, 0.2], life: 2.1, go: 0.5, out: 1.7, up: 0.9, fall: 0, sway: 0.5, a: '#f2ffd2',
    b: '#58e6b4',
  },
  /* 4 疊雪 */ {
    from: 'wall', shape: 'powder', size: [0.05, 0.2], life: 1.6, go: 2.6, out: 0.4, up: 1.3, fall: 1.2, sway: 0.12, a: '#ffffff',
    b: '#8fb0ff',
  },
  /* 5 曉星 */ {
    from: 'point', shape: 'star', size: [0.08, 0.2], life: 1.5, go: 0, out: 1.9, up: 0.5, fall: 1, sway: 0.08,
    big: [0.75, 2.1, 0.5, 1.35], a: '#fffaf0', b: '#ffc98a',
  },
  /* 6 空蟬 */ {
    from: 'body', shape: 'petal', size: [0.07, 0.13], life: 1.25, go: 0, out: 1.5, up: 0.7, fall: 0.6, sway: 0.2, hold: 0.24,
    a: '#eadcff', b: '#a48bff',
  },
  /* 7 燈花 */ {
    from: 'point', shape: 'glow', size: [0.05, 0.14], life: 1.8, go: 0.3, out: 1.2, up: 2.2, fall: -0.1, sway: 0.3,
    big: [0.6, 1.75, 0.4, 1.1], a: '#fff1cf', b: '#e88a9c',
  },
  /* 8 剪春 */ {
    from: 'arc', shape: 'petal', size: [0.08, 0.16], life: 1.3, go: 1.8, out: 1.3, up: 1.9, fall: 2.1, sway: 0.1, a: '#fff0f5',
    b: '#ff7ba6',
  },
  /* 9 長念 */ {
    from: 'arc', shape: 'glow', size: [0.05, 0.12], life: 2.3, go: 1.2, out: 0.5, up: 0.6, fall: -0.05, sway: 0.65, a: '#ffe9f3',
    b: '#d08bff',
  },
  /* 10 浮名 */ {
    from: 'arc', shape: 'stroke', size: [0.13, 0.34], life: 1.9, go: 0, out: 0.45, up: 1.5, fall: 0, sway: 0.1, hold: 0.1,
    some: 0.42, dim: 0.85, a: '#fff4f8', b: '#ff9fc0',
  },
  /* 11 搖籃曲 */ {
    from: 'floor', shape: 'petal', size: [0.08, 0.15], life: 2.2, go: 0, out: 0.8, up: 1.25, fall: 0.35, sway: 0.95, a: '#fff3f8',
    b: '#e59bff',
  },
  /* 12 聽風 */ {
    from: 'wall', shape: 'stroke', size: [0.14, 0.4], life: 1, go: 4.6, out: 0.2, up: 0.3, fall: 0, sway: 0.06, some: 0.45,
    dim: 0.7, a: '#ffeaf2', b: '#e8a2bc',
  },
];

const VERT = `attribute vec4 aA, aB; uniform int uFrom, uShape; uniform float uR, uRoll, uY, uA0, uA1, uTall, uT, uLife, uGo, uOut, uUp, uFall, uSway, uHold; uniform vec2 uSize; uniform vec4 uBig; varying vec2 vP; varying float vA, vS;
  void main(){ float u = aA.x, v = 1. - aA.y * aA.y * .6, g = uA1 > uA0 ? 1. : -1., wait = uFrom == ${FROM.wall} || uFrom >= ${FROM.body} ? .03 * aB.x : u * .1, k = uT - wait, life = uLife * (.62 + .38 * aB.w), big = step(aA.w, -.5); if (big > .5) { k = uT - .05; life = uLife * .5; }
    vP = position.xy * 2.; vS = aB.y; vA = k < 0. ? 0. : smoothstep(0., .05, k) * smoothstep(life, life * .45, k); if (vA < .004 || (big > .5 && uBig.w <= 0.)) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p, d, o;
    if (uFrom == ${FROM.arc}) { float w = pow(max(0., sin(3.1416 * u)), .62), a = mix(uA0, uA1, u), C = cos(uRoll), S = sin(uRoll); o = vec3(sin(a) * C, sin(a) * S, cos(a)); p = o * uR * mix(1. - .6 * w, 1., v); d = vec3(cos(a) * C, cos(a) * S, -sin(a)) * g; p.y += uY; }
    else if (uFrom == ${FROM.line}) { p = vec3((aA.y - .5) * .5, uY + (aA.z - .5) * .5, .4 + u * uR); d = vec3(0., 0., 1.); o = vec3(aA.y - .5, (aA.z - .4) * .8, 0.) * 2.; }
    else if (uFrom == ${FROM.wall}) { float a = mix(-1.25, 1.25, u); o = vec3(sin(a), .1, cos(a)); d = o; p = o * uR * .34; p.y = aA.y * uTall; }
    else if (uFrom == ${FROM.body}) { float a = u * 6.283185, y = aA.y * 1.72, r = y > 1.5 ? .11 : y > 1.42 ? .07 : y > 1.2 ? .23 : y > .95 ? .15 : mix(.3, .16, y / .95); o = vec3(sin(a), 0., cos(a)); p = o * r; p.y = y; d = o; }
    else if (uFrom == ${FROM.point}) { float a = u * 6.283185, e = aA.y * 2. - 1., c = sqrt(max(0., 1. - e * e)); o = vec3(sin(a) * c, e * .7, cos(a) * c); p = uBig.xyz + o * .16; d = vec3(0., 0., 1.); }
    else { float a = u * 6.283185; o = vec3(sin(a), 0., cos(a)); p = o * uR * .72 * sqrt(aA.y) + vec3(0., .05, 1.5); d = o; }
    float s = max(0., k - uHold), q = 1. - exp(-s * 3.2); p += d * q * uGo * (.4 + .8 * aB.x) + o * q * uOut * (.35 + .9 * aB.z); p.y += q * uUp * (.3 + .9 * aB.w) - uFall * .5 * s * s; p.x += sin(k * (uShape == ${SHAPE.petal} ? 3.4 : 2.1) + aB.z * 6.2832) * uSway * min(1., s * 1.6); p.y = max(p.y, .05); if (big > .5) p = uBig.xyz;
    float size = big > .5 ? uBig.w * (.55 + .45 * smoothstep(0., .12, k)) : mix(uSize.x, uSize.y, aB.w * aB.w), r = big > .5 ? 0. : aB.y * 6.2832 + k * mix(-2.2, 2.2, aB.x); if (uShape == ${SHAPE.stroke}) r = (aB.y - .5) * .7; if (uShape == ${SHAPE.star} || uShape == ${SHAPE.glow} || uShape == ${SHAPE.powder}) r = 0.;
    vec4 c = modelViewMatrix * vec4(p, 1.); float near = -c.z; if (uShape == ${SHAPE.glow} && big < .5) vA *= .45 + .55 * sin(k * 4.5 + aB.x * 6.2832) * sin(k * 4.5 + aB.x * 6.2832); vA *= smoothstep(.9, 3., near); vec2 e = position.xy * size * (uShape == ${SHAPE.stroke} ? vec2(1.9, 1.) : vec2(1.)); c.xy += vec2(e.x * cos(r) - e.y * sin(r), e.x * sin(r) + e.y * cos(r)); gl_Position = projectionMatrix * c; }`;
const FRAG = `uniform int uShape; uniform float uA; uniform vec3 uCa, uCb; varying vec2 vP; varying float vA, vS;
  void main(){ vec2 p = vP; float r = length(p), a = 0., hot = 0.; if (r > 1.) discard;
    if (uShape == ${SHAPE.petal}) { float x = abs(p.x) * 1.7 / max(.05, 1. - pow(abs(p.y), 1.7)); a = smoothstep(1., .72, x) * smoothstep(.9, .8, p.y - .16 * smoothstep(.0, .3, abs(p.x))); hot = .35 + .5 * p.y; }
    else if (uShape == ${SHAPE.snow}) { float t = atan(p.x, p.y), s = 1.0471976, k = mod(t + s * .5, s) - s * .5; vec2 q = r * vec2(cos(k), abs(sin(k))); a = smoothstep(.09, .02, q.y) * smoothstep(.98, .8, q.x); a = max(a, smoothstep(.075, .01, abs(q.y - (q.x - .46) * .95)) * step(.46, q.x) * smoothstep(.78, .7, q.x)); a = max(a * .95, exp(-r * r * 7.) * .55); hot = 1. - r * .7; }
    else if (uShape == ${SHAPE.glow}) { a = exp(-r * r * 5.) * smoothstep(1., .5, r) * .8 + exp(-r * r * 60.); hot = exp(-r * r * 26.); }
    else if (uShape == ${SHAPE.star}) { float c = exp(-abs(p.x * p.y) * 95.) * exp(-r * 3.4) * smoothstep(1., .6, r); a = c * 1.2 + exp(-r * r * 9.) * .4 + exp(-r * r * 90.); hot = exp(-r * 5.); }
    else if (uShape == ${SHAPE.powder}) { a = exp(-r * r * 4.) * smoothstep(1., .4, r) * .55; hot = exp(-r * r * 3.) * .8 + .2; }
    else { float y = p.y + .1 * sin(p.x * 3. + vS * 9.), w = .13 * (1. - .85 * pow(abs(p.x + .1), 1.4)); a = smoothstep(w, w * .35, abs(y)) * smoothstep(1., .55, abs(p.x)); hot = .5; }
    gl_FragColor = vec4(mix(uCb, uCa, clamp(hot, 0., 1.)) * a * vA * uA, 1.); }`;

export function createSwordMarks({ root, phone = false, flash }) {
  const N = phone ? 70 : 130,
    quad = new THREE.PlaneGeometry(1, 1),
    u = value => ({ value });
  let next = 0;
  const pool = Array.from({ length: 4 }, (_, i) => {
    const g = new THREE.InstancedBufferGeometry(),
      A = new Float32Array(N * 4).map(() => Math.random());
    A[3] = -1; // 第一個是大的記號
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    g.setAttribute(
      'aB',
      new THREE.InstancedBufferAttribute(
        new Float32Array(N * 4).map(() => Math.random()),
        4,
      ),
    );
    g.instanceCount = N;
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uFrom: u(0), uShape: u(0), uR: u(1), uRoll: u(0), uY: u(1), uA0: u(0), uA1: u(1), uTall: u(2), uT: u(9), uLife: u(1),
          uGo: u(0), uOut: u(0), uUp: u(0), uFall: u(0), uSway: u(0), uHold: u(0), uSize: u(new THREE.Vector2()),
          uBig: u(new THREE.Vector4()), uA: u(1), uCa: u(new THREE.Color()), uCb: u(new THREE.Color()),
        },
      }),
    );
    Object.assign(m, { name: 'xiii-mark' + i, visible: false, frustumCulled: false, renderOrder: 4 });
    root.add(m);
    return m;
  });
  return {
    // 第 n 劍。L：劍壓的形狀（thirteen-fx.mjs 的 LOOK）；was：她剛才站的地方，空蟬的殼留在那裡
    sword(n, L, x, z, f, was) {
      const K = MARKS[n - 1],
        m = pool[(next = (next + 1) % pool.length)],
        q = m.material.uniforms;
      if (!K) return;
      K.from === 'body' && was ? m.position.set(was.x, 0, was.z) : m.position.set(x, 0, z);
      m.rotation.y = f;
      q.uFrom.value = FROM[K.from];
      q.uShape.value = SHAPE[K.shape];
      q.uR.value = L.r;
      q.uRoll.value = L.roll ?? 0;
      q.uY.value = L.y;
      [q.uA0.value, q.uA1.value] = L.a ?? [0, 1];
      q.uTall.value = L.h ?? 2;
      q.uLife.value = K.life;
      q.uGo.value = K.go;
      q.uOut.value = K.out;
      q.uUp.value = K.up;
      q.uFall.value = K.fall;
      q.uSway.value = K.sway;
      q.uHold.value = K.hold ?? 0;
      q.uSize.value.set(...K.size);
      q.uBig.value.set(...(K.big ?? [0, 0, 0, 0]));
      q.uCa.value.set(K.a);
      q.uCb.value.set(K.b);
      q.uA.value = (K.dim ?? 1) * (flash.calm ? 0.55 : 1.1);
      m.geometry.instanceCount = Math.ceil(N * (K.some ?? 1));
      q.uT.value = 0;
      m.visible = true;
    },
    update(dt) {
      for (const m of pool)
        if (m.visible) {
          const q = m.material.uniforms;
          q.uT.value += dt;
          m.visible = q.uT.value < q.uLife.value + 0.15;
        }
    },
    clear() {
      for (const m of pool) m.visible = false;
    },
    dispose() {
      for (const m of pool) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
      quad.dispose();
    },
  };
}
