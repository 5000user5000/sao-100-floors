// 劍技留在空中的光（層主 2026-12-25：更像原作）。劍真正走過的路留下一道細光，整招打完才一起擴散、碎掉：
//   斜斬是一撇，音速衝擊是一道由高往低的弧，垂直弧形斬兩道連成 V，水平四方斬的四擊圍成一個相連的方形，最後轉開。
// 起手時沿著劍身亮起一層光暈，看得出劍技正在發動。全部畫在一個網格、一次繪製裡；固定數量，打的時候不新增東西。
// 只看玩家的狀態，不影響判定。外觀自己設計，不使用官方素材。
import * as THREE from 'three';
import { PI, cos, max, min, sin, smooth } from './math.mjs';

const STROKES = 4,
  POINTS = 20, // 一道光畫成幾個點
  RAW = 14, // 最多記幾格的劍尖
  HALO = 1, // 最後一道固定留給劍身的光暈
  N = (STROKES + HALO) * POINTS,
  LEAD = { slant: 0.085, sonic_leap: 0.035, vertical_arc: 0.085 }, // 命中前幾秒開始記。音速衝擊人在往前飛，太早記會把舉劍的那一段也畫進去
  TAIL = 0.075, // 命中後幾秒停止
  BREAK = 0.42, // 碎開要幾秒
  SIDE = 1.28; // 方形的邊離中心多遠

export function createSkillTrace({ scene, CFG, colors, calm = () => false }) {
  const at = new Float32Array(N * 2 * 3),
    to = new Float32Array(N * 2 * 3),
    data = new Float32Array(N * 2 * 4),
    index = [];
  for (let s = 0; s < STROKES + HALO; s++)
    for (let i = 0; i < POINTS - 1; i++) {
      const a = (s * POINTS + i) * 2;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  const g = new THREE.BufferGeometry(),
    attr = (name, array, size) => {
      const a = new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    },
    aAt = attr('position', at, 3),
    aTo = attr('aTo', to, 3), // 這一點往前的方向，用來把線撐開成面向鏡頭的帶子
    aData = attr('aD', data, 4); // 帶子的哪一側、沿著這道光走到幾成、哪一道、這一點什麼時候畫的
  g.setIndex(index);
  const u = {
    uT: { value: 0 }, uC: { value: new THREE.Color() }, uA: { value: 0 }, uBreak: { value: 0 },
    uO: { value: new THREE.Vector3() }, uSpin: { value: 0 }, uGrow: { value: 0 }, uHalo: { value: 0 }, uWide: { value: 0.075 },
  };
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
      vertexShader: `attribute vec3 aTo; attribute vec4 aD; uniform float uT, uBreak, uSpin, uGrow, uHalo, uWide; uniform vec3 uO; varying vec2 vP; varying float vAge, vHalo;
      void main(){ vHalo = step(${(STROKES - 0.5).toFixed(1)}, aD.z); vP = aD.xy; vAge = uT - aD.w; vec3 p = position, d = aTo;
        if (vHalo < .5) { float a = uSpin * uBreak, c = cos(a), s = sin(a); p -= uO; p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) * vec3(1. + uGrow * uBreak, 1. + uGrow * uBreak * .25, 1. + uGrow * uBreak); p += uO; d = vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c); }
        vec3 v = cameraPosition - p; float l = length(v); vec3 w = normalize(cross(d, v / l) + vec3(1e-5));
        float fat = mix(uWide * (1. + uBreak * 1.6) * mix(.35, 1., smoothstep(0., .22, aD.y)) * mix(.5, 1., smoothstep(1., .86, aD.y)), .13 * uHalo, vHalo) * mix(1., 1.9, smoothstep(6., 16., l));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + w * aD.x * fat, 1.); }`,
      fragmentShader: `uniform float uT, uA, uBreak, uHalo; uniform vec3 uC; varying vec2 vP; varying float vAge, vHalo; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){ float x = abs(vP.x); if (vHalo > .5) { float e = exp(-x * x * 5.) * smoothstep(1., .75, x) * smoothstep(0., .1, vP.y) * smoothstep(1., .9, vP.y); gl_FragColor = vec4(mix(uC, vec3(1.), .25 * exp(-x * x * 30.)) * e * uHalo * (.62 + .1 * sin(uT * 70. + vP.y * 9.)), 1.); return; }
        if (vAge < 0. || uA <= 0.) discard;
        float core = smoothstep(.3, .08, x), soft = exp(-x * x * 5.5) * smoothstep(1., .7, x), hot = exp(-vAge * 9.);
        vec2 q = vec2(floor(vP.y * 46.), floor(vP.x * 3.)); float shard = step(uBreak * 1.15, h(q) * .9 + .1);
        gl_FragColor = vec4((mix(uC, vec3(1.), .55 + .4 * hot) * core * (.75 + .9 * hot) + uC * soft * (.42 + .5 * hot)) * shard * (1. - uBreak * uBreak) * uA, 1.); }`,
    }),
  );
  mesh.name = 'skill.trace';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const S = { skill: '', t: 0, count: Array(STROKES).fill(0), broke: -1, live: false, tilt: 0 },
    path = Array.from({ length: STROKES }, () => new Float32Array(RAW * 4)),
    dir = new THREE.Vector3();
  const vertex = (s, i, x, y, z, v, born) => {
    // 左右兩點疊在一起，由著色器往兩邊推開。一劍有幾十個點，直接寫數字，不配置陣列
    for (let j = 0; j < 2; j++) {
      const k = (s * POINTS + i) * 2 + j,
        a = k * 3,
        d = k * 4;
      at[a] = x;
      at[a + 1] = y;
      at[a + 2] = z;
      data[d] = j ? 1 : -1;
      data[d + 1] = v;
      data[d + 2] = s;
      data[d + 3] = born;
    }
  };
  // 每一點往前的方向
  const settle = s => {
    for (let i = 0; i < POINTS; i++) {
      const p = (s * POINTS + max(0, i - 1)) * 6,
        q = (s * POINTS + min(POINTS - 1, i + 1)) * 6;
      dir.set(at[q] - at[p], at[q + 1] - at[p + 1], at[q + 2] - at[p + 2]).normalize();
      const k = (s * POINTS + i) * 6;
      to[k] = to[k + 3] = dir.x;
      to[k + 1] = to[k + 4] = dir.y;
      to[k + 2] = to[k + 5] = dir.z;
    }
    aAt.needsUpdate = aTo.needsUpdate = aData.needsUpdate = true;
  };
  const wipe = () => {
    data.fill(0);
    for (let i = 0; i < N * 2; i++) data[i * 4 + 3] = 1e9;
    S.count.fill(0);
    S.broke = -1;
    u.uA.value = u.uBreak.value = 0;
    aData.needsUpdate = true;
  };
  // 把記下的幾個點沿著長度重新取樣（Catmull-Rom）：劍很快，一格就掃過一大段，直接連起來會有折角
  const long = new Float32Array(RAW);
  function bake(s) {
    const q = path[s],
      n = S.count[s];
    if (n < 2) return;
    for (let i = 1; i < n; i++)
      long[i] = long[i - 1] + Math.hypot(q[i * 4] - q[i * 4 - 4], q[i * 4 + 1] - q[i * 4 - 3], q[i * 4 + 2] - q[i * 4 - 2]);
    for (let i = 0, k = 0; i < POINTS; i++) {
      const want = (long[n - 1] * i) / (POINTS - 1);
      while (k < n - 2 && long[k + 1] < want) k++;
      const v = min(1, (want - long[k]) / (long[k + 1] - long[k] || 1)),
        c = o => {
          const a = q[max(0, k - 1) * 4 + o],
            b = q[k * 4 + o],
            d = q[(k + 1) * 4 + o],
            e = q[min(n - 1, k + 2) * 4 + o];
          return b + 0.5 * v * (d - a + v * (2 * a - 5 * b + 4 * d - e + v * (3 * (b - d) + e - a)));
        };
      vertex(s, i, c(0), c(1), c(2), i / (POINTS - 1), q[k * 4 + 3]);
    }
    settle(s);
  }
  // 四方斬：一擊一邊，順著劍的方向在一瞬間畫過去，四個角接在一起。center 是對手，或身前一步半
  function edge(n, o, f, y) {
    const t = f + PI / 4 + (n * PI) / 2,
      way = n % 2 ? -1 : 1;
    for (let i = 0; i < POINTS; i++) {
      const v = i / (POINTS - 1),
        x = (v * 2 - 1) * SIDE * way,
        h = y + 1.1 + 0.05 * sin((x / SIDE) * 1.4 + n);
      vertex(n, i, o.x + sin(t) * SIDE + cos(t) * x, h, o.z + cos(t) * SIDE - sin(t) * x, v, u.uT.value + v * 0.06);
    }
    settle(n);
  }
  wipe();
  for (let i = 0; i < POINTS; i++) vertex(STROKES, i, 0, -9, 0, i / (POINTS - 1), 0);

  return {
    mesh,
    // 每格呼叫：p 玩家的規則狀態、hilt 與 tip 劍身兩端、foe 對手（可能沒有）、ground 腳下多高
    update(dt, p, hilt, tip, foe, ground = 0) {
      u.uT.value += dt;
      const on = p.state === 'skill',
        k = on ? CFG.skills[p.skill] : null;
      if (on && (S.skill !== p.skill || p.t < S.t)) {
        wipe();
        S.skill = p.skill;
        u.uC.value.set(colors[p.skill].color);
        u.uSpin.value = p.skill === 'horizontal_square' ? 0.75 : 0;
        u.uGrow.value = p.skill === 'horizontal_square' ? 0.55 : 0.12;
        u.uWide.value = p.skill === 'horizontal_square' ? 0.085 : 0.075;
      }
      if (on) {
        const soft = calm() ? 0.55 : 1,
          first = k.hits[0][0],
          end = k.hits.at(-1)[0];
        u.uA.value = soft;
        // 光暈：起手時由弱變強，出劍後退到只剩一點，最後一擊完就收
        u.uHalo.value =
          (p.t < first ? smooth(p.t / (first * 0.6)) : p.t < end + 0.04 ? 0.7 : max(0, 1 - (p.t - end - 0.04) / 0.16) * 0.7) *
          soft;
        k.hits.forEach(([t], i) => {
          if (p.skill === 'horizontal_square') {
            if (S.t < t && p.t >= t) {
              const near = foe && Math.hypot(foe.x - p.x, foe.z - p.z) < 3.2,
                o = near ? foe : { x: p.x + sin(p.f) * 1.6, z: p.z + cos(p.f) * 1.6 };
              // 四邊同一個中心：打的途中人會往前走，方形不能跟著歪掉
              if (!i || !S.live) S.o = { x: o.x, z: o.z, f: p.f };
              u.uO.value.set(S.o.x, ground + 1.1, S.o.z);
              edge(i, S.o, S.o.f, ground);
            }
            return;
          }
          // 其他三招：記下劍尖每一格走到哪裡，再重新取樣成平順的曲線
          if (p.t < t - LEAD[p.skill] || p.t > t + TAIL || S.count[i] >= RAW) return;
          const n = S.count[i],
            q = path[i];
          if (n && Math.hypot(q[n * 4 - 4] - tip.x, q[n * 4 - 3] - tip.y, q[n * 4 - 2] - tip.z) < 0.05) return;
          q.set([tip.x, tip.y, tip.z, u.uT.value], n * 4);
          S.count[i]++;
          u.uO.value.set(p.x + sin(p.f), ground + 1.2, p.z + cos(p.f));
          bake(i);
        });
        // 最後一擊之後停一下再碎；斜斬與音速衝擊收得快，光也散得快
        if (S.broke < 0 && p.t > end + (k.hits.length > 1 ? 0.2 : 0.12)) S.broke = 0;
      } else if (S.live && S.broke < 0) S.broke = 0;
      S.t = on ? p.t : 0;
      if (!on) {
        S.skill = '';
        u.uHalo.value = max(0, u.uHalo.value - dt * 7);
      }
      S.live = on;
      if (S.broke >= 0) {
        S.broke += dt;
        u.uBreak.value = min(1, S.broke / BREAK);
        if (S.broke > BREAK) u.uA.value = 0;
      }
      mesh.visible = u.uA.value > 0 || u.uHalo.value > 0.01;
      if (!mesh.visible) return;
      if (u.uHalo.value > 0.01) {
        for (let i = 0; i < POINTS; i++) {
          const v = i / (POINTS - 1);
          vertex(STROKES, i, hilt.x + (tip.x - hilt.x) * v, hilt.y + (tip.y - hilt.y) * v, hilt.z + (tip.z - hilt.z) * v, v, 0);
        }
        settle(STROKES);
      }
    },
    clear() {
      wipe();
      S.skill = '';
      S.t = 0;
      S.live = false;
      u.uHalo.value = 0;
      mesh.visible = false;
    },
    dispose() {
      mesh.removeFromParent();
      g.dispose();
      mesh.material.dispose();
    },
  };
}
