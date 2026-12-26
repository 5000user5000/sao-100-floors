// 往外滾的震波：一圈光牆貼著地面撐開、石板被一塊一塊掀起來再落下、地面留下裂痕（層主 2026-12-25：要有面對 48 人團的規模）。
//
//   const wave = createShockwave({ root, phone, flash });
//   wave.roll({ x, z, reach, speed, color, tall, slabs });。從 from 公尺滾到 reach 公尺
//   wave.crater({ x, z, f, size, speed, color });。整片地裂，中間最密。bold：只裂成十幾大塊；long：往前拉長幾倍；stay：留幾秒
//   wave.arc({ x, z, f, reach, half, color });。斷想掃過之後，地上留下的一道弧
//
// 固定數量的網格輪流用。裂縫的形狀和畫面碎裂用同一份（crack-map.mjs）。
import * as THREE from 'three';
import { far, loadCracks, middle, seams } from './crack-map.mjs';
import { PI, cos, hypot, max, min, mix, sin } from '../../core/math.mjs';

const u = value => ({ value }),
  // 縫透出來的光，往兩側散多遠（公尺）
  HALO = 0.09,
  INK = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  },
  ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };

// late：裂縫的形狀比較晚下載完，到了之後交給它先在顯示卡上準備好（core/prime.mjs）
export function createShockwave({ root, phone, flash, late = () => {} }) {
  const made = [],
    pool = (n, geometry, material, name, order = 0) =>
      Array.from({ length: n }, () => {
        const m = new THREE.Mesh(geometry, material());
        Object.assign(m, { name, visible: false, frustumCulled: false, renderOrder: order });
        root.add(m);
        made.push(m);
        return { m, q: m.material.uniforms, t: 99, life: 0 };
      }),
    take = list => list.reduce((a, b) => (b.t > a.t ? b : a)),
    start = (s, x, z, f, life, values) => {
      s.t = 0;
      s.life = life;
      s.m.position.set(x, s.m.position.y, z);
      s.m.rotation.y = f;
      s.m.visible = true;
      for (const [k, v] of Object.entries(values))
        if (s.q[k].value?.isColor) s.q[k].value.set(v).convertLinearToSRGB();
        else s.q[k].value = v;
    };

  /* ---------- 光牆：貼著地面的一圈，往外撐開 ---------- */
  const wall = new THREE.CylinderGeometry(1, 1, 1, phone ? 40 : 64, 1, true).translate(0, 0.5, 0),
    walls = pool(
      4,
      wall,
      () =>
        new THREE.ShaderMaterial({
          ...ADD,
          uniforms: { uT: u(0), uFrom: u(1), uTo: u(20), uV: u(24), uTall: u(1.6), uA: u(1), uC: u(new THREE.Color()) },
          vertexShader: `uniform float uT, uFrom, uTo, uV, uTall; varying vec2 v; varying float vK, vNear; void main(){ v = uv; float r = min(uTo, uFrom + uT * uV); vK = (r - uFrom) / max(.01, uTo - uFrom); vec4 e = modelViewMatrix * vec4(position.x * r, position.y * uTall * (1. - .45 * vK), position.z * r, 1.); vNear = smoothstep(.8, 2.6, -e.z); gl_Position = projectionMatrix * e; }`,
          fragmentShader: `uniform float uT, uA; uniform vec3 uC; varying vec2 v; varying float vK, vNear; float h(float x){ return fract(sin(x * 91.7) * 43758.5); }
            void main(){ float n = mix(h(floor(v.x * 90.)), h(floor(v.x * 90.) + 1.), fract(v.x * 90.)), top = .35 + .65 * n, a = smoothstep(top, 0., v.y) * (.35 + .65 * n) + exp(-v.y * 16.) * 1.1; gl_FragColor = vec4(mix(uC, vec3(1.), exp(-v.y * 11.) * .6) * a * (1. - smoothstep(.55, 1., vK)) * vNear * uA, 1.); }`,
        }),
      'art-wall',
      4,
    );

  /* ---------- 碎石板：光牆滾到哪裡，那裡的石板就碎成一塊塊被掀起來 ---------- */
  const N = phone ? 60 : 120,
    box = new THREE.IcosahedronGeometry(0.62, 0),
    stones = new THREE.InstancedBufferGeometry();
  stones.setAttribute('position', box.attributes.position);
  stones.setAttribute('normal', box.attributes.normal);
  stones.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      // 角度照順序排開，每一圈才不會擠在同一側
      new Float32Array(N * 4).map((_, i) => (i % 4 ? Math.random() : ((i / 4) * 0.381966) % 1)),
      4,
    ),
  );
  stones.instanceCount = N;
  const slabs = pool(
    2,
    stones,
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: u(0), uFrom: u(1), uTo: u(20), uV: u(24), uUp: u(1), uC: u(new THREE.Color()) },
        vertexShader: `attribute vec4 aR; uniform float uT, uFrom, uTo, uV, uUp; varying vec3 vN; varying float vHot, vTop;
          void main(){ float a = aR.x * 6.2832 + aR.w * .3, r = uFrom + (uTo - uFrom) * pow(aR.y, .8), age = uT - (r - uFrom) / uV, k = clamp(age / mix(.5, .8, aR.z), 0., 1.), rise = sin(k * 3.1416), big = mix(.2, .72, aR.z * aR.z);
            vec3 p = position * vec3(big, big * mix(.24, .42, aR.x), big * mix(.55, .95, aR.w)); float t = k * mix(-2.4, 2.4, aR.w); p = vec3(p.x, p.y * cos(t) - p.z * sin(t), p.y * sin(t) + p.z * cos(t)); vec3 n = vec3(normal.x, normal.y * cos(t) - normal.z * sin(t), normal.y * sin(t) + normal.z * cos(t));
            float c = cos(a), s = sin(a); p = vec3(p.x * c + p.z * s, p.y - .13 + rise * uUp * mix(.35, 1.1, aR.z), -p.x * s + p.z * c); vN = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); p += vec3(s * r, 0., c * r);
            // 貼到鏡頭前的會變成一大塊黑影，縮到不見
            vec4 e = modelViewMatrix * vec4(p, 1.); vec4 mid = modelViewMatrix * vec4(s * r, rise * uUp * .6, c * r, 1.); e.xyz = mix(mid.xyz, e.xyz, smoothstep(1.8, 4.8, -mid.z));
            vHot = exp(-max(0., age) * 5.) * step(0., age); vTop = position.y; gl_Position = projectionMatrix * e; if (k <= 0. || k >= 1.) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader: `uniform vec3 uC; varying vec3 vN; varying float vHot, vTop; void main(){ vec3 n = normalize(vN); float l = .4 + .75 * max(0., n.y) + .25 * n.x; gl_FragColor = vec4(vec3(.15, .175, .24) * l + uC * vHot * (.62 - vTop) * .7, 1.); }`,
      }),
    'art-slabs',
  );

  /* ---------- 地裂：石板裂成一塊一塊，各自歪一點；縫先照著光牆亮起來，再冷卻成黑色 ---------- */
  // 每一塊石板與每一條縫都是真的多邊形，不是貼圖：縫兩頭粗細不同、收得成尖的，靠近看也不會糊（層主 2026-12-25：線條太粗，不夠銳利）
  // aLook：石板是 [-1, 朝不朝光, 0]；縫是 [1, 離縫中間幾公尺, 縫的一半多寬]。aN：由縫的中間往兩側推多遠（公尺）
  const fill = (ground, data) => {
    const at = [],
      push = [],
      look = [],
      index = [],
      dot = (x, y, n, l) => at.push((x - 0.5) * 2, 0, (y - 0.5) * 2) && push.push(...n) && look.push(...l);
    for (const loop of data.shards) {
      const from = look.length / 3,
        [cx, cy] = middle(loop),
        size = max(...loop.map(p => hypot(p[0] - cx, p[1] - cy))),
        turn = Math.random() * PI * 2,
        tone = Math.random() * 1.3 - 0.75;
      // 翹起來的那一側亮、另一側暗
      for (const [x, y] of loop) dot(x, y, [0, 0], [-1, tone + (0.55 * ((x - cx) * cos(turn) + (y - cy) * sin(turn))) / size, 0]);
      const flat = loop.map(p => new THREE.Vector2(p[0], p[1]));
      for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) index.push(...tri.map(i => i + from));
    }
    for (const [x0, y0, x1, y1, head, tail, first] of seams(data)) {
      const from = look.length / 3,
        n = hypot(x1 - x0, y1 - y0) || 1,
        [dx, dy] = [(x1 - x0) / n, (y1 - y0) / n],
        mid = [(x0 + x1) / 2 - 0.5, (y0 + y1) / 2 - 0.5],
        // 往外射的縫粗，繞圈的縫細
        along = Math.abs(dx * mid[0] + dy * mid[1]) / (hypot(...mid) || 1),
        k = (0.4 + 0.8 * along) * (0.7 + 0.6 * Math.random()) * (first ? 1 : 0.55),
        wide = (x, y, tip) => (tip ? 0 : mix(0.016, 0.004, min(1, far(x, y))) * k);
      for (const [x, y, w] of [
        [x0, y0, wide(x0, y0, head)],
        [x1, y1, wide(x1, y1, tail)],
      ])
        for (const s of [-1, 1]) dot(x, y, [-dy * s * (w + HALO), dx * s * (w + HALO)], [1, s * (w + HALO), w]);
      index.push(from, from + 1, from + 2, from + 2, from + 1, from + 3);
    }
    ground.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    ground.setAttribute('aN', new THREE.Float32BufferAttribute(push, 2));
    ground.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 3));
    ground.setIndex(index);
  };
  // 細的那份給終末：鋪開四十公尺寬。大塊的那份給其他招式：範圍小，線太多會糊成一片（層主 2026-12-25：線條太多了）
  const fine = new THREE.BufferGeometry(),
    bold = new THREE.BufferGeometry();
  loadCracks().then(({ glass, ground }) => {
    fill(fine, ground);
    fill(bold, { shards: glass, twigs: [] });
    for (const s of [craters[0], slates[0]]) late(s.m);
  });
  const slate = () =>
    new THREE.ShaderMaterial({
      ...INK,
      uniforms: { uT: u(0), uR: u(18), uV: u(24), uA: u(1), uW: u(1), uLong: u(1), uStay: u(5), uC: u(new THREE.Color()) },
      vertexShader:
        'attribute vec2 aN; attribute vec3 aLook; uniform float uR, uW, uLong; varying vec2 v; varying vec3 vLook; void main(){ v = position.xz; vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uR + aN.x * uW, 0., (position.z * uLong + (uLong - 1.) * .6) * uR + aN.y * uW, 1.); }',
      fragmentShader: `uniform float uT, uR, uV, uA, uStay; uniform vec3 uC; varying vec2 v; varying vec3 vLook;
          void main(){ float r = length(v); if (r > 1.) discard; float age = uT - r * uR / uV, on = smoothstep(0., .05, age) * smoothstep(1., .8, r), hot = exp(-max(0., age) * 1.7), left = 1. - smoothstep(uStay, uStay * 1.5, uT);
            if (vLook.x < 0.) { float up = max(0., vLook.y), low = max(0., -vLook.y), pit = smoothstep(.13, 0., r); gl_FragColor = vec4((vec3(.05, .06, .085) * up * left + uC * hot * (.08 + .2 * up + pit * .7)) * on * uA, (low * .4 + pit * .35) * on * left); return; }
            // 縫：中間是黑的，迎光的那一側有一道亮邊；剛裂開時從裡面透出光
            float d = abs(vLook.y), w = vLook.z, px = fwidth(vLook.y), core = clamp((w - d) / px + .5, 0., 1.) * min(1., 2. * w / px + .1), lip = clamp((vLook.y - w) / px + .5, 0., 1.) * clamp((w + .013 - vLook.y) / px + .5, 0., 1.) * min(1., w * 160.), glow = exp(-max(0., d - w) * 34.) * (1. - smoothstep(${(HALO * 0.6).toFixed(3)}, ${HALO.toFixed(3)}, d - w));
            gl_FragColor = vec4((mix(uC, vec3(1.), min(1., hot * 1.3)) * core * hot * 1.9 + uC * glow * hot * .7 + vec3(.2, .23, .31) * lip * (1. - hot) * left) * on * uA, core * .96 * on * left); }`,
    });
  const craters = pool(2, fine, slate, 'art-crater'),
    slates = pool(4, bold, slate, 'art-slate');
  [...slates, ...craters].forEach((s, i) => (s.m.position.y = 0.028 + i * 0.002));

  /* ---------- 弧形的刮痕：斷想與她每一記橫斬掃過的地方 ---------- */
  const ring = new THREE.RingGeometry(0.9, 1, phone ? 56 : 88, 1).rotateX(-PI / 2),
    arcs = pool(
      5,
      ring,
      () =>
        new THREE.ShaderMaterial({
          ...INK,
          uniforms: { uT: u(0), uR: u(12), uH: u(2), uA: u(1), uC: u(new THREE.Color()) },
          vertexShader:
            'uniform float uR; varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uR, 0., position.z * uR, 1.); }',
          fragmentShader: `uniform float uT, uH, uA; uniform vec3 uC; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
            void main(){ float r = length(v), a = atan(v.x, v.y), go = uT / .16, on = smoothstep(go * 2. * uH - uH + .1, go * 2. * uH - uH - .15, a) * smoothstep(uH, uH - .25, abs(a)), k = (r - .9) / .1, line = smoothstep(.12, 0., abs(k - .62 - .1 * (h(vec2(floor(a * 40.), 1.)) - .5))) + .5 * smoothstep(.05, 0., abs(k - .3)) * step(.4, h(vec2(floor(a * 26.), 3.))), hot = exp(-uT * 2.4), left = 1. - smoothstep(2.6, 4., uT);
              gl_FragColor = vec4((mix(uC, vec3(1.), hot * .6) * line * hot * 1.8 + uC * exp(-abs(k - .6) * 5.) * hot * .3) * on * uA, line * on * left * .85); }`,
        }),
      'art-arc',
    );
  arcs.forEach((s, i) => (s.m.position.y = 0.036 + i * 0.002));

  const soft = () => (flash.calm ? 0.55 : 1);
  return {
    roll({ x, z, from = 0.8, reach = 14, speed = 24, tall = 1.5, color = '#7fa8ff', power = 1, slabs: up = 0 }) {
      start(take(walls), x, z, 0, (reach - from) / speed, {
        uT: 0, uFrom: from, uTo: reach, uV: speed, uTall: tall, uC: color, uA: power * soft(),
      });
      if (up) {
        // 石塊離中間遠一點才掀起來，不然會擋住她的臉。晚一點開始，才跟得上光牆
        const first = max(from, 2.6),
          s = take(slabs);
        start(s, x, z, Math.random() * 6, (reach - first) / speed + 0.85, {
          uT: 0, uFrom: first, uTo: reach, uV: speed, uUp: up, uC: color,
        });
        s.t = (from - first) / speed;
      }
    },
    crater({
      x,
      z,
      f = Math.random() * 6,
      size = 16,
      speed = 24,
      color = '#5f86ff',
      power = 1,
      bold: big = false,
      long = 1,
      stay = 5,
    }) {
      start(take(big ? slates : craters), x, z, f, stay * 1.5, {
        uT: 0, uR: size, uV: speed, uC: color, uA: power * soft(), uLong: long, uStay: stay,
        // 小的地裂，縫也細一點
        uW: mix(0.6, 1, min(1, max(0, (size - 7) / 12))),
      });
    },
    arc({ x, z, f, reach, half, color = '#7df0e0', power = 1 }) {
      start(take(arcs), x, z, f, 4, { uT: 0, uR: reach, uH: Math.min(PI, half), uC: color, uA: power * soft() });
    },
    update(dt) {
      for (const s of [...walls, ...slabs, ...craters, ...slates, ...arcs]) {
        if (!s.m.visible) continue;
        s.t += dt;
        s.q.uT.value = max(0, s.t);
        s.m.visible = s.t < s.life;
      }
    },
    clear() {
      for (const s of [...walls, ...slabs, ...craters, ...slates, ...arcs]) {
        s.t = 99;
        s.m.visible = false;
      }
    },
    dispose() {
      for (const m of made) {
        m.removeFromParent();
        m.material.dispose();
      }
      for (const g of [wall, box, stones, fine, bold, ring]) g.dispose();
    },
  };
}
