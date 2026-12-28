// 摺鋼聖殿內部：初折門庭、承力迴廊、承力核心、雙脊試煉室，以及升降台連接的沉脊層與懸脊層。推開聖殿大門時才載入，和室外場景只畫其中一個。
// 這個檔負責主樓層、樓層切換與提示；升降台和上下兩層在 storeys.js，守衛在 foes.js，戰鬥在 combat.js，寶物在 loot.js。
// 格局與座標在 assets/ 的 labyrinth、low、high、lift 四個 json，模型在同名的 glb。由層主本機的 Blender 專案一起產生，請勿單獨手改。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { getSmartGltfLoader } from '../../../shared/models/rig-loader.js';
import { World } from './physics.js';
import { createRig, lightField } from './rig.js';
import { createBeam, createDecals, createGlows, createRibbon, createShatter } from './fx.js';
import { STOPS, createHigh, createLift, createLow } from './storeys.js';
import { createFoes } from './foes.js';
import { createCombat } from './combat.js';
import { createLoot, drawMap } from './loot.js';
import { COL, FOE_TEXT, HUD_TEXT, MAZE_TEXT } from './maze-text.js';

const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mod = (a, n) => ((a % n) + n) % n;

// 試煉室節奏（秒）：展開、站得住（含最後一秒警示）、收起。side：-1 西脊、1 東脊
const FOLD = { rise: .7, fall: .6, warn: 1.1 };
const BEAT = [
  { period: 8.8, hold: 5.7, at: (side) => (side < 0 ? 0 : 4.4) },                                  // 第一段：整道脊輪流
  { period: 8, hold: 6.2, at: (side, i) => ((side < 0) === (i % 2 === 0) ? 0 : 4) },            // 第二段：左右交錯
  { period: 7.4, hold: 5.3, at: (side, i) => i * 1.5 }                                         // 第三段：只剩一條之字路，依序展開
];

// 主樓層的守衛與寶箱：[環, 格（可帶小數）, 面向（1 往格號大的方向、-1 往小的方向）]
const POSTS = { sentinel: [[2, 13, -1], [0, 11.5, 1], [0, 3.6, 1]], crawler: [[2, 6.3, 1], [2, 16.4, -1], [0, 8.7, 1], [1, 1.5, 1]] };
const HOARD = [['main1', 2, 4.72, 1], ['main2', 2, 17.28, -1]];

/**
 * L：取目前語言的文字。warm：先把物件的著色器編好。enabled：現在能不能操作。
 * onNote(鍵, 毫秒)、onGain(清單)、onSpawn(落點, 訊息鍵, 畫面全黑時要做的事)、onExit(方向)
 */
export async function createLabyrinth({ renderer, scene, world, audio, progress, calm, lite, coarse, L, warm, enabled, onNote, onGain, onSpawn, onExit }) {
  // 低畫質沒有光暈，亮度要壓低，燈色才不會過曝成白色
  const lum = (c, k) => (lite ? c.map((x) => x * k) : c), DARK = [.02, .025, .035];
  const AMBER = lum([8.5, 4.1, 1.15], .13), RED = lum([7.5, .95, .35], .14), WHITE = lum([2.1, 2.7, 3.4], .3), BLUE = lum([.02, .24, 1.5], .6);
  const json = (f) => fetch(`./assets/${f}.json`).then((r) => { if (!r.ok) throw new Error(`${f}.json ${r.status}`); return r.json(); }), glb = (f) => getSmartGltfLoader().loadAsync(`./assets/${f}.glb`);
  const [info, lowInfo, highInfo, liftInfo, rigInfo, gltf, lowG, lowM, highG, highM, liftG, foesG, propsG] = await Promise.all([
    ...['labyrinth', 'low', 'high', 'lift', 'rigs'].map(json), ...['labyrinth', 'low', 'low_move', 'high', 'high_move', 'lift', 'foes', 'props'].map(glb)
  ]);
  const F = info.floor, [CX, CY] = info.center, N = info.n, DT = Math.PI * 2 / N;
  const v3 = ([x, y, z = F]) => new THREE.Vector3(x, z, -y);
  const polar = (r, a, y = F) => new THREE.Vector3(CX + r * Math.cos(a), y, -(CY + r * Math.sin(a)));
  const yawTo = (a) => a - Math.PI / 2;                            // 平面方位角（東為 0、北為 90 度）-> 鏡頭 yaw
  const group = new THREE.Group();
  group.name = 'labyrinth';
  group.visible = false;
  scene.add(group);
  const main = new THREE.Group(), under = new THREE.Group();       // main：主樓層與懸脊層（挑空，彼此看得見）。under：沉脊層
  group.add(main, under);

  // ---- 模型：固定結構凍結矩陣；會動的零件保留轉軸節點
  const part = {};
  let solid = null, cap = null;
  for (const o of [...gltf.scene.children]) {
    if (o.name === 'collider') { solid = o.geometry; continue; }
    const mesh = o.isMesh ? o : o.children[0];
    mesh.material.dispose();
    mesh.material = world.material;
    (o.name === 'Lift_Rails' || o.name === 'Lift_Shaft' ? group : main).add(o);
    if (o.name === 'Lift_Cap') cap = o;                            // 井底的黑蓋：沉脊層沒畫的時候才需要
    if (o.isMesh) { o.updateMatrixWorld(true); o.matrixAutoUpdate = false; world.cells.add(o); } else {
      const e = new THREE.Euler().setFromQuaternion(o.quaternion, 'YXZ');
      o.rotation.order = 'YXZ';
      o.rotation.set(0, e.y, 0);
      part[o.name] = { o, yaw: e.y, at: o.position.clone() };
    }
  }

  // ---- 碰撞：固定結構一份；會動的零件每個姿勢一個方塊，用 off 開關
  const body = new World(solid);
  for (const [g, to] of [[lowG, under], [highG, main]]) for (const o of [...g.scene.children]) {
    if (o.name === 'collider') { body.add(o.geometry); continue; }
    o.material.dispose();
    o.material = world.material;
    to.add(o);
    o.updateMatrixWorld(true);
    o.matrixAutoUpdate = false;
    world.cells.add(o);
  }
  const field = lightField([main, under].flatMap((g) => g.children.filter((o) => o.isMesh && o.geometry.attributes.color)));
  const block = (w, h, d, x, y, z, yaw, cx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(cx, h / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)), b = body.add(g);
    b.off = true;
    return b;
  };

  // ---- 補間：機關動作
  const tweens = [];
  const run = (dur, fn, end, delay = 0) => tweens.push({ t: -delay, dur, fn, end });
  function tick(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i];
      const was = w.t;
      w.t += dt;
      if (w.t < 0) continue;
      if (was < 0 || w.first === undefined) { w.first = false; w.start?.(); }
      w.fn(smooth(w.t / w.dur));
      if (w.t >= w.dur) { tweens.splice(i, 1); w.end?.(); }
    }
  }

  // ---- 燈芯：折牆柱頂與承力桿柱頂；一個實例化網格，改顏色即可
  const lampList = [...info.swings.map((s) => s.lamp), ...info.levers.filter((l) => l.lamp).map((l) => l.lamp)];
  const lamps = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.19).scale(1, 1.5, 1), new THREE.MeshBasicMaterial(), lampList.length);
  lampList.forEach((p, i) => { lamps.setMatrixAt(i, new THREE.Matrix4().setPosition(v3(p))); });
  const tint = new THREE.Color();
  const paint = (im, i, c, k = 1) => { im.setColorAt(i, tint.setRGB(c[0] * k, c[1] * k, c[2] * k)); im.instanceColor.needsUpdate = true; };
  lamps.computeBoundingSphere();
  main.add(lamps);
  // 承力索上的燈：索由主柱沿穹頂拉到桿頂（索本身在 labyrinth.glb）。下一根該扳的桿，藍光會一盞接一盞往它跑
  const beads = [];                                                  // [第幾條索, 離主柱的距離 m, 全長 m, 位置]
  info.levers.filter((l) => l.cable).forEach((l, cord) => {
    const pts = l.cable.map(v3).reverse(), legs = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), len = legs.reduce((a, b) => a + b, 0), n = Math.round(len / 2.5);
    for (let i = 1; i < n; i++) {
      let at = len * i / n, k = 0;
      while (at > legs[k]) at -= legs[k++];
      beads.push([cord, len * i / n, len, pts[k].clone().lerp(pts[k + 1], at / legs[k])]);
    }
  });
  const string = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5).scale(1, 1.35, 1), new THREE.MeshBasicMaterial(), beads.length), bm = new THREE.Matrix4();
  beads.forEach((b, i) => string.setMatrixAt(i, bm.setPosition(b[3])));
  string.computeBoundingSphere();
  main.add(string);
  let flow = 0;
  function paintBeads() {
    beads.forEach(([cord, at, len, p], i) => {
      const st = progress.step - cord;                               // 小於 0：還沒輪到，不掛燈；0：接著該扳的那一條；大於 0：已經扳過
      // 減少動態效果時不跑，改成越靠近桿子越亮
      const k = calm() ? (at / len) ** 2 : (.5 + .5 * Math.cos((at - flow) * Math.PI * 2 / 10)) ** 3;
      const size = st < 0 ? 0 : st ? .45 : .7 + .3 * k;
      string.setMatrixAt(i, bm.makeScale(size, size, size).setPosition(p));
      if (st > 0) paint(string, i, AMBER, .16); else string.setColorAt(i, tint.setRGB(.02 + BLUE[0] * k, .035 + BLUE[1] * k, .10 + BLUE[2] * k));
    });
    string.instanceMatrix.needsUpdate = string.instanceColor.needsUpdate = true;
  }
  function paintLamps(pulse = 1) {
    paintBeads();
    info.swings.forEach((s, i) => paint(lamps, i, progress.step >= s.step ? AMBER : DARK));
    info.levers.slice(1).forEach((l, i) => paint(lamps, info.swings.length + i, progress.step > i ? AMBER : progress.step === i ? BLUE : DARK, progress.step > i ? .35 : progress.step === i ? 1 + pulse : 1));
  }

  // ---- 折牆
  const swings = info.swings.map((s) => {
    const p = part[s.id], at = v3(s.at), d = wrap(s.flat - s.radial);
    const box = (yaw) => block(info.leaf - .1, 5.2, .5, at.x, F, at.z, yaw, info.leaf / 2);
    const o = { ...s, p, d, radialBox: box(s.radial), flatBox: box(s.flat), k: s.start === 'flat' ? 1 : 0 };
    o.pose = (k) => { o.k = k; p.o.rotation.y = s.radial + d * k; };
    o.settle = () => { o.radialBox.off = o.k > .5; o.flatBox.off = o.k <= .5; };
    o.want = () => ((s.start === 'flat') !== (progress.step >= s.step) ? 1 : 0);
    return o;
  });

  // ---- 雙折門：0 門庭，1–4 北側通道
  const doors = info.doors.map((d) => {
    const at = v3(d.at), box = block(info.open, 4.15, .4, at.x, F, at.z, d.yaw), pw = info.open / 4;
    const leaves = d.leaves.map((l) => ({ a: part[l.a], b: part[l.b], sg: l.sg }));
    // 收起的門片貼在門框兩側，也要擋人
    const folded = leaves.map(({ a, sg }) => block(pw, 4.15, .24, a.at.x, F, a.at.z, a.yaw + 1.53 * sg, pw / 2));
    const o = { k: 0, box, at };
    o.pose = (k) => {
      o.k = k;
      for (const { a, b, sg } of leaves) {
        const f = k * 1.53 * sg;
        a.o.rotation.y = a.yaw + f;
        b.o.rotation.y = a.yaw - f;
        b.o.position.set(a.at.x + Math.cos(a.yaw + f) * pw, F, a.at.z - Math.sin(a.yaw + f) * pw);
      }
    };
    o.settle = () => { box.off = o.k > .5; folded.forEach((f) => { f.off = o.k <= .5; }); };
    return o;
  });
  const doorWant = (i) => ((i === 0 ? progress.gate : progress.step === 3) ? 1 : 0);

  // ---- 承力桿與承力核心折板
  const arm = (id, k) => { part[id].o.rotation.x = -.55 + 1.1 * k; };
  const levers = info.levers.map((l, i) => ({ ...l, i, pos: v3(l.at), k: 0 }));
  const blades = info.blades.map((b, i) => ({ ...b, i, pos: v3(b.at), k: 0 }));
  const lean = (b, k) => { b.k = k; part[b.id].o.rotation.z = -(.30 - .71 * k); };
  // 主柱上的承力線：受力時由下往上亮
  const prof = [[2.92, 8.9], [2.92, 9.7], [2.56, 9.9], [2.2, 16.9], [2.48, 16.95], [2.48, 17.7], [2.2, 17.8], [2.14, 23.9], [2.42, 23.95], [2.42, 24.7], [2.2, 24.8], [2.34, 31], [2.62, 31.02], [2.62, 31.7], [2.4, 31.8], [2.95, 37], [4.3, 43]];
  const strips = blades.map((b) => {
    const pts = [], idx = [], t = new THREE.Vector3(-Math.sin(b.az), 0, -Math.cos(b.az));
    const col = [[7.2, .46], [4.4, .40], ...prof];
    col.forEach(([r, z], i) => { const c = polar(r + .14, b.az, F + z), w = i < 2 ? .10 : .13; pts.push(c.clone().addScaledVector(t, w), c.clone().addScaledVector(t, -w)); if (i && i !== 2) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    main.add(m);
    return m;
  });

  // ---- 雙脊試煉室：折板依節拍展開與收起
  const plates = info.plates.map((p) => {
    const at = v3([p.x, p.y]), beat = BEAT[p.span];
    return { ...p, a: part[`${p.id}a`], b: part[`${p.id}b`], beat, off0: beat.at(p.side, p.i), box: block(4.2, .3, 5, at.x, F - .3, at.z, 0), at, k: -1, warn: 0 };
  });
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .05, 4.5), new THREE.MeshBasicMaterial(), plates.length);
  plates.forEach((p, i) => { bars.setMatrixAt(i, new THREE.Matrix4().setPosition(p.at.x + p.side * 2.26, F + .03, p.at.z)); paint(bars, i, DARK); });
  bars.computeBoundingSphere();
  main.add(bars);
  let beatT = 0, falls = 0, slow = 1, rest = 0;
  function posePlate(p, k, shake) {
    if (k === p.k && !shake && !p.shook) return;
    p.k = k;
    p.shook = !!shake;
    const s = shake ? Math.sin(beatT * 46 + p.i) * .012 : 0, a = -1.66 * k, b = a + 2.97 * k;
    p.a.o.rotation.z = a;
    p.b.o.rotation.z = b;
    p.a.o.position.y = p.a.at.y + s;
    const dir = p.side < 0 ? 1 : -1;
    p.b.o.position.set(p.a.at.x + dir * Math.cos(a) * 2.1, p.a.at.y + s + Math.sin(a) * 2.1, p.a.at.z);
  }
  function trialTick(dt, near) {
    beatT += dt * slow;
    plates.forEach((p, i) => {
      const { period, hold } = p.beat, u = mod(beatT - p.off0, period);
      const k = u < FOLD.rise ? 1 - smooth(u / FOLD.rise) : u < hold ? 0 : smooth((u - hold) / FOLD.fall);
      const warn = u > hold - FOLD.warn && u < hold;
      posePlate(p, k, warn && !calm());
      const on = u > FOLD.rise - .1 && u < hold + .06;
      if (p.box.off === on) {
        p.box.off = !on;
        if (near && p.at.distanceToSquared(near) < 260) audio.fx('plate', on ? .30 : .20, on ? 1.05 : .82);
      }
      const c = k > .5 ? 0 : warn ? 2 : on ? 1 : 0;
      if (c !== p.c || c === 2) { p.c = c; paint(bars, i, c === 2 ? RED : c ? WHITE : DARK, c === 2 ? .55 + .45 * Math.cos(beatT * 16) : 1); }
    });
  }

  // ---- 冷霧：試煉室谷底
  {
    const T = info.trial, w = T.x * 2, h = T.y1 - T.y0, g = new THREE.PlaneGeometry(w, h, 1, 1).rotateX(-Math.PI / 2);
    const mk = (alpha, speed) => new THREE.ShaderMaterial({
      uniforms: { tC: world.uniforms.tC, uTime: world.uniforms.uTime, a: { value: alpha }, s: { value: speed } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4( position, 1. ); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tC; uniform float uTime, a, s; varying vec3 w;
        void main(){ vec2 q = w.xz + 1.6 * sin( w.zx * .21 + uTime * .13 * s );
          float n = textureLod( tC, vec3( q / 95. + uTime * .004 * s, 6. ), 3.5 ).r * .6 + textureLod( tC, vec3( q.yx / 57. - uTime * .006 * s, 6. ), 3.5 ).g * .4;
          gl_FragColor = vec4( mix( vec3( .045, .066, .105 ), vec3( .12, .165, .25 ), smoothstep( .1, .8, n ) ), a * ( .72 + .28 * smoothstep( .15, .6, n ) ) );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    [[-4.6, .55, 1], [-7.2, .8, -1.4]].forEach(([y, a, s], i) => { const m = new THREE.Mesh(g, mk(a, s)); m.position.set(0, F + y, -(T.y0 + T.y1) / 2); m.renderOrder = 6 - i; main.add(m); });
  }
  // ---- 光束：穹頂天縫、試煉室脊縫、大門
  if (!lite) {
    const shaft = (top, bot, y0, y1, x, z, k, color, sz = 1) => {
      const n = 20, pos = [], h = [], idx = [], nor = [];
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(x + c * top, y1, z + s * top * sz, x + c * bot, y0, z + s * bot * sz); nor.push(c, 0, s / sz, c, 0, s / sz); h.push(1, 0); if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('h', new THREE.Float32BufferAttribute(h, 1));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Vector3(...color).multiplyScalar(k) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float h; varying float H; varying vec3 n, v; void main(){ H = h; n = normal; v = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }',
        fragmentShader: `uniform vec3 c; varying float H; varying vec3 n, v;
          void main(){ float e = abs( dot( normalize( n.xz ), normalize( v.xz ) ) ); gl_FragColor = vec4( c * pow( e, 2.2 ) * H * H * smoothstep( .0, 7., length( v.xz ) ), 1. ); }`
      }));
      m.frustumCulled = false;
      m.renderOrder = 8;
      main.add(m);
    };
    shaft(6.6, 9.4, F + 1, F + 42, CX, -CY, .085, [.62, .80, 1]);
    shaft(1.1, 4.6, F - 3, F + 23, 0, -191, .05, [.62, .80, 1], 9);
  }

  // ---- 承力線提示：走太久沒進展時，由腳下畫到下一個目標
  const ribbon = createRibbon(world.uniforms.uTime, lite);
  group.add(ribbon);
  const key = (c) => (c === 'A' ? 'A' : `${c[0]},${c[1]}`);
  const mid = (k) => (info.rings[k][0] + info.rings[k][1]) / 2;
  const holes = new Map(info.holes.map(([w, s, a]) => [`${w},${s}`, a]));
  const side = (s) => mod(s.side > 0 ? s.sep + 1 : s.sep, N);
  /** 目前走得通的相鄰格 */
  function graph() {
    const g = {}, link = (a, b) => { (g[key(a)] ??= []).push(b); (g[key(b)] ??= []).push(a); };
    info.edges.forEach(([a, b]) => link(a, b));
    for (const s of info.swings) {
      const c = [s.ring, side(s)], flat = (s.start === 'flat') !== (progress.step >= s.step);
      if (flat) link([s.ring, mod(s.sep, N)], [s.ring, mod(s.sep + 1, N)]); else link(c, s.ring === 0 && s.wall < 0 ? 'A' : [s.ring + s.wall, c[1]]);
    }
    if (progress.step === 3) info.avenue.forEach(([a, b]) => link(a, b));
    return g;
  }
  function route(from, to) {
    const g = graph(), prev = new Map([[key(from), null]]), dist = { [key(from)]: 0 }, todo = [from];
    while (todo.length) {
      todo.sort((a, b) => dist[key(a)] - dist[key(b)]);
      const a = todo.shift();
      if (key(a) === key(to)) break;
      for (const b of g[key(a)] ?? []) {
        const d = dist[key(a)] + (a === 'A' || b === 'A' ? 9 : a[0] === b[0] ? mid(a[0]) * DT : 7.4);
        if (d < (dist[key(b)] ?? 1e9) - 1e-9) { dist[key(b)] = d; prev.set(key(b), a); todo.push(b); }
      }
    }
    if (!prev.has(key(to))) return null;
    const p = [to];
    while (prev.get(key(p[0]))) p.unshift(prev.get(key(p[0])));
    return p;
  }
  const cellAt = (p) => {
    const x = p.x - CX, y = -p.z - CY, r = Math.hypot(x, y);
    if (r < 16.2) return 'A';
    if (r > 38.6) return null;
    return [r < 23.6 ? 0 : r < 31 ? 1 : 2, mod(Math.round((Math.atan2(y, x) - Math.PI / 2) / DT), N)];
  };
  const goal = () => (progress.step < 2 ? { cell: info.cranks[progress.step], at: levers[progress.step + 1].at } : progress.step === 2 ? { cell: 'A' } : { cell: [2, 0], at: [0, 151] });
  let ribT = 0;
  /** 主樓層的引導折線；沒有路時為 null。to：改以這個座標為終點 */
  function mainWay(p, to) {
    const c = cellAt(p), g = to ? { cell: cellAt(to), at: [to.x, -to.z] } : goal(), way = c && route(c, g.cell);
    if (!way) return null;
    const pts = [], arc = (r, a0, a1) => { const d = wrap(a1 - a0), n = Math.max(1, Math.ceil(Math.abs(d) * r / .8)); for (let i = 1; i <= n; i++) pts.push([r, a0 + d * i / n]); };
    let r = Math.hypot(p.x - CX, -p.z - CY), a = Math.atan2(-p.z - CY, p.x - CX);
    pts.push([r, a]);
    for (let i = 0; i + 1 < way.length; i++) {
      const u = way[i], w = way[i + 1];
      if (u !== 'A' && w !== 'A' && u[0] === w[0]) { const t = Math.PI / 2 + DT * w[1]; r = mid(u[0]); arc(r, a, t); a = t; continue; }
      const lo = u === 'A' || w === 'A' ? 0 : Math.max(u[0], w[0]), s = u === 'A' ? w[1] : u[1], h = holes.get(`${lo},${s}`) ?? a;
      if (u !== 'A') { r = mid(u[0]); arc(r, a, h); } else arc(15.2, a, h);                       // 承力核心裡沿外圈走，不穿過升降台和折板
      a = h;
      r = w === 'A' ? 11 : mid(w[0]);
      pts.push([r, a]);
    }
    const line = pts.map(([q, t]) => [CX + q * Math.cos(t), -(CY + q * Math.sin(t))]);
    if (g.at) line.push([g.at[0], -g.at[1]]);
    return line;
  }

  // ---- 狀態
  let idle = 0, coreIdle = 0, hint = -1, checkpoint = 0, reached = -1, listener = null, t = 0, yaw = 0, zoneNow = 'fore', punch = 0;            // reached：這一趟從南端依序站上的最後一個平台
  const near = (p) => (listener ? Math.min(1, 14 / (4 + (Array.isArray(p) ? Math.hypot(listener.x - p[0], listener.z + p[1]) : listener.distanceTo(p)))) : .5);
  function turnSwings() {
    for (const s of swings) {
      const a = s.k, b = s.want();
      if (a === b) continue;
      s.radialBox.off = s.flatBox.off = false;                      // 轉動期間兩個位置都擋住
      audio.fx('turn', .25 + .6 * near(s.p.at), .8);
      run(3.4, (k) => s.pose(a + (b - a) * k), () => { s.settle(); audio.fx('plate', .3 + .6 * near(s.p.at), .7); });
    }
  }
  function openDoor(i, delay = 0) {
    const d = doors[i];
    run(1.7, (k) => d.pose(k), () => d.settle(), delay);
    tweens.at(-1).start = () => audio.fx('door', .35 + .5 * near(d.at), .8);
  }
  function pull(l) {
    if (l.busy) return;
    l.busy = true;
    const want = l.k > .5 ? 0 : 1, from = l.k;
    audio.fx('lever', .6, 1.5);
    run(.55, (k) => { l.k = from + (want - from) * k; arm(l.id, l.k); }, () => { l.busy = false; });
  }
  /** 迴廊的承力桿要照順序扳，而且人要在同一格：隔著牆不能操作 */
  function leverReady(i) {
    if (levers[i].k > .5 || levers[i].busy || !listener) return false;
    if (i === 0) return !progress.gate && -listener.z < 71.4;
    const c = cellAt(listener), w = info.cranks[i - 1];
    return progress.gate && progress.step === i - 1 && !!c && c !== 'A' && c[0] === w[0] && c[1] === w[1];
  }
  function throwLever(i) {
    const l = levers[i];
    if (l.k > .5 || l.busy || !leverReady(i)) return;
    pull(l);
    idle = 0;
    if (i === 0) { progress.set({ gate: true }); openDoor(0, .4); onNote('gateOpen'); } else {
      progress.set({ step: i });
      turnSwings();
      onNote(i === 1 ? 'crank1' : 'crank2');
    }
    paintLamps();
    ribT = 0;
  }
  function throwBlade(i) {
    const l = blades[i];
    if (l.armBusy || progress.step !== 2) return;
    if (progress.seats < 2) { onNote('seatNeed'); audio.fx('plate', .3, 1.6); return; }
    l.armBusy = true;
    audio.fx('lever', .6, 1.6);
    run(.5, (k) => arm(l.lever, k < .5 ? k * 2 : 2 - k * 2), () => { l.armBusy = false; });
    const s = [...progress.blades];
    for (const j of [i, (i + 1) % 5, (i + 4) % 5]) s[j] = 1 - s[j];
    progress.set({ blades: s });
    hint = -1;
    coreIdle = Math.max(0, coreIdle - 25);
    if (s.every(Boolean)) {
      progress.set({ step: 3 });
      idle = 0;
      ribT = 0;
      onNote('coreDone');
      audio.fx('done', .5, .8);
      for (let d = 1; d <= 4; d++) openDoor(d, 1.4 + d * .9);
    }
  }
  /** 五片折板的最短解：按一片會連動左右兩片 */
  function solve(s) {
    let best = null;
    for (let m = 1; m < 32; m++) {
      const t = [...s];
      for (let i = 0; i < 5; i++) if (m >> i & 1) for (const j of [i, (i + 1) % 5, (i + 4) % 5]) t[j] ^= 1;
      const on = [0, 1, 2, 3, 4].filter((i) => m >> i & 1);
      if (t.every(Boolean) && (!best || on.length < best.length)) best = on;
    }
    return best ?? [];
  }
  /** 站上平台：失足時回到這裡；到新的平台，連續失足次數歸零 */
  function land(i) {
    checkpoint = i;
    if (i === 0) reached = Math.max(reached, 0);
    else if (i === reached + 1) { reached = i; falls = 0; }
  }
  function restore() {
    tweens.length = 0;
    swings.forEach((s) => { s.pose(s.want()); s.settle(); });
    doors.forEach((d, i) => { d.pose(doorWant(i)); d.settle(); });
    levers.forEach((l, i) => { l.busy = false; l.k = (i === 0 ? progress.gate : progress.step >= i) ? 1 : 0; arm(l.id, l.k); });
    blades.forEach((b, i) => { b.armBusy = false; arm(b.lever, 0); lean(b, progress.blades[i]); });
    paintLamps();
    ribT = 0;
  }
  restore();
  trialTick(0, null);

  // ---- 其他樓層、守衛、戰鬥與寶物共用的工具
  const beam = createBeam(world.uniforms.uTime, lite), glows = createGlows(lite), decals = createDecals(), shatter = createShatter(lite);
  group.add(beam, glows, decals, shatter);
  const [SX, SY] = info.socketAt, kit = {
    body, audio, progress, run, calm, lite, coarse, group, L, enabled, near, shatter, info, COL, graph,
    walker: null, liftYaw: info.lift.yaw, socketYaw: info.socketYaw, socketAt: [SX, F, -SY],
    get listener() { return listener; }, get level() { return lift.level; }, get riding() { return lift.riding; }, get rideTo() { return lift.ride?.to; }, get time() { return t; }, get yaw() { return yaw; }, get low() { return low; }, get high() { return high; },
    onNote(k, ms, delay = 0) { if (delay) setTimeout(() => onNote(k, ms), delay); else onNote(k, ms); }, onGain,
    /** 所在位置的烘焙光；y 給樓板高度，沒給就用自己的高度 */
    light(a, y = a.pos.y, ease = .15) { field(a.pos.x, y, a.pos.z, a.light, ease); },
    lightAt(a, [x, y], z) { field(x, z, -y, a.light, .15); },
    /** 這一層的東西現在要不要畫：懸脊層往下看得到主樓層 */
    shown: (l) => l === lift.level || (lift.riding && l === lift.ride.to) || (l === 1 && lift.level === 2),
    /** 有進展：引導線先收起來 */
    dirty() { idle = guided ? 55 : 0; ribT = 0; },
    shake(k) { combat?.feel.shake.add(k); }, stop: (n) => combat.stop(n), hurt: (o) => combat.hurt(o),
    elite: (id) => { const [x, y] = id === 'low' ? lowInfo.cells[lowInfo.elite].at : highInfo.nodes[highInfo.elite].at; return new THREE.Vector3(x, id === 'low' ? lowInfo.floor : highInfo.floor, -y); },
    onLevel, onDown() { const s = home(); onSpawn(s, s === spots.fore ? 'downFore' : s === spots.cloister || s === spots.trial ? 'downNear' : 'down', () => { foes.reset(lift.level); combat.revive(); }); },
    onSlain(f, col) {
      if (col) { progress.set({ col: progress.col + col }); onGain([[COL, col, true]]); }
      if (f.K.elite && !progress.wedges.includes(f.id.slice(7))) { const at = f.pos.clone(); at.y = f.base; run(.01, () => {}, () => { loot.drop(f.id.slice(7), at); audio.fx('plate', .6, 1.3); }, .9); kit.dirty(); }
    },
    onWake() { if (!told.fight) { told.fight = true; onNote(coarse ? 'fightTouch' : 'fight', 7000); } },
    onRed() { if (!told.red) { told.red = true; onNote('redArea', 5200); } },
    map: () => drawMap(kit, L),
    /** 畫面上的目標 */
    goal() {
      const p = progress;
      if (!p.gate) return L(HUD_TEXT.goalGate);
      if (p.step < 2) return `${L(HUD_TEXT.goalLever)} ${p.step}／2`;
      if (p.step === 3) return L(p.done ? HUD_TEXT.goalCourt : HUD_TEXT.goalTrial);
      if (p.wedges.length < 2) return `${L(HUD_TEXT.goalWedge)} ${p.wedges.length}／2`;
      return p.seats < 2 ? L(HUD_TEXT.goalSeat) : `${L(HUD_TEXT.goalCore)} ${p.blades.filter(Boolean).length}／5`;
    }
  }, told = {};
  let guided = false, combat = null;
  const rigOf = (gltf, info, max, node = null) => { const r = createRig({ gltf, info, world, max, node }); group.add(r.mesh); return r; };
  const lift = createLift(kit, rigOf(liftG, liftInfo, 1), info.lift), low = createLow(kit, rigOf(lowM, lowInfo.move, 1, 'low_move'), lowInfo, beam), high = createHigh(kit, rigOf(highM, highInfo.move, 1, 'high_move'), highInfo);

  // ---- 守衛與寶箱的位置
  const ring = (r, s, z = F) => polar(mid(r), Math.PI / 2 + DT * s, z).toArray(), along = (s, d) => { const a = Math.PI / 2 + DT * s; return Math.atan2(-Math.sin(a) * d, -Math.cos(a) * d); };       // 沿著環廊的朝向
  const to = ([x, y], [u, w]) => Math.atan2(u - x, -(w - y)), aim = (o, k) => { const e = o.edges.map((q) => (Array.isArray(q) ? q : [q.a, q.b])).find((q) => q.includes(k)); return e[0] === k ? e[1] : e[0]; };
  const guard = (kind, level, i, at, face, more = {}) => ({ kind, level, id: `${kind}-${level}${i}`, at, yaw: face, name: FOE_TEXT[kind], ...more });
  const cells = lowInfo.cells, nodes = highInfo.nodes, onCell = (kind, c, i) => guard(kind, 0, i, [cells[c].at[0], lowInfo.floor, -cells[c].at[1]], to(cells[c].at, cells[aim(lowInfo, c)].at));
  const keeper = (id, level, at, z, door, r) => ({ ...guard('keeper', level, 0, [at[0], z, -at[1]], to(at, door)), id: `keeper-${id}`, name: id === 'low' ? FOE_TEXT.keeperLow : FOE_TEXT.keeperHigh, room: r * .866 });
  const posts = [
    ...Object.entries(POSTS).flatMap(([kind, l]) => l.map(([r, s, d], i) => guard(kind, 1, i, ring(r, s), along(s, d)))),
    ...lowInfo.crawlers.map((c, i) => onCell('crawler', c, i)), ...lowInfo.sentinels.map((c, i) => onCell('sentinel', c, i)),
    // 鋼鶴停在平台邊上，不擋中間的路
    ...highInfo.cranes.map((n, i) => { const [x, y] = nodes[n].at, l = Math.hypot(x - CX, y - CY), k = 1.5 / l; return guard('crane', 2, i, [x + (x - CX) * k, highInfo.floor, -(y + (y - CY) * k)], to([x, y], [CX, CY])); }),
    keeper('low', 0, cells[lowInfo.elite].at, lowInfo.floor, cells['0,-2'].at, cells[lowInfo.elite].r), keeper('high', 2, nodes[highInfo.elite].at, highInfo.floor, nodes.B5.at, nodes[highInfo.elite].r)
  ];
  const count = (k) => posts.filter((q) => q.kind === k).length, rigs = Object.fromEntries(['sentinel', 'crawler', 'crane', 'keeper'].map((k) => [k, rigOf(foesG, rigInfo[k], count(k), k)]));
  const chests = [
    ...HOARD.map(([id, r, s, d]) => ({ id, level: 1, at: ring(r, s), yaw: along(s, d) })),
    { id: 'trial', level: 1, at: [5.6, F, -225], yaw: -Math.PI / 2 },
    ...lowInfo.chests.map((c) => ({ id: c.id, level: 0, at: [c.at[0], lowInfo.floor, -c.at[1]], yaw: c.yaw })), ...highInfo.chests.map((c) => ({ id: c.id, level: 2, at: [c.at[0], highInfo.floor, -c.at[1]], yaw: c.yaw }))
  ];
  const foes = await createFoes(kit, rigs, posts);
  kit.foes = foes;
  const loot = createLoot(kit, { chest: rigOf(propsG, rigInfo.chest, chests.length, 'chest'), wedge: rigOf(propsG, rigInfo.wedge, 2, 'wedge') }, rigInfo.chest.points, chests, info.sockets);
  combat = createCombat(kit, rigOf(propsG, rigInfo.hands, 1, 'hands'), rigInfo.hands.points);

  // ---- 出入口與落點
  const T = info.trial, spot = (x, y, a, pitch = 0) => ({ at: [x, F, -y], yaw: yawTo(a), pitch });
  const lands = info.lands.map((l, i) => spot(0, i === 0 ? T.s0 - 3 : i === 3 ? T.s1 + 4 : (l[2] + l[3]) / 2, Math.PI / 2, -.12));
  const deck = (l) => ({ ...spot(info.lift.at[0], info.lift.at[1], -Math.PI / 6), at: [info.lift.at[0], STOPS[l], -info.lift.at[1]] });      // 升降台上，面向主柱
  const spots = { fore: spot(0, 55.4, Math.PI / 2, .06), cloister: spot(0, 74.6, Math.PI / 2, .1), trial: spot(0, 155, Math.PI / 2, -.04), end: spot(0, 227.5, -Math.PI / 2, 0), core: deck(1), low: deck(0), high: deck(2) };
  const LEVEL = { low: 0, high: 2 }, text = MAZE_TEXT;
  /** 倒下後回到哪裡 */
  const home = () => (lift.level === 0 ? spots.low : lift.level === 2 ? spots.high : zoneNow === 'trial' ? spots.trial : progress.step >= 2 ? spots.core : zoneNow === 'fore' ? spots.fore : spots.cloister);
  const tablet = (q, l, z) => ({ id: `m-${q.id}`, level: l, at: [q.at[0], z, -q.at[1]], range: 2.5, ...text.tablet[q.id] });
  const things = [
    { id: 'm-out', at: [0, F, -49.8], range: 4.4, ...text.out, use: () => onExit('south') },
    { id: 'm-court', at: [0, F, -(T.y1 - 1)], range: 4.6, ...text.toCourt, use: () => onExit('north') },
    ...info.tablets.map((q) => tablet(q, 1, F)), ...lowInfo.tablets.map((q) => tablet(q, 0, lowInfo.floor)), ...highInfo.tablets.map((q) => tablet(q, 2, highInfo.floor)),
    ...levers.map((l, i) => ({ id: `m-${l.id}`, at: l.pos.toArray(), range: 2.6, ...text.lever, ready: () => leverReady(i), use: () => throwLever(i) })),
    ...blades.map((b, i) => ({ id: `m-${b.lever}`, at: b.pos.toArray(), range: 2.5, ...text.blade, ready: () => progress.step === 2 && !b.armBusy, use: () => throwBlade(i) })),
    ...lift.things, ...low.things, ...high.things, ...loot.things
  ];

  await warm(group);                                                // 著色器先在背景編好，接下來拍環境貼圖才不會卡住畫面

  // ---- 室內反射環境：主樓層由承力核心半空往外看，沉脊層由石室中央往外看
  const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), seen = group.visible, lo = renderer.toneMapping;
  group.visible = true;
  envScene.environment = scene.environment;
  envScene.add(group);
  renderer.toneMapping = THREE.NoToneMapping;
  const shoot = (up, at) => { main.visible = up; under.visible = !up; return pm.fromScene(envScene, .02, .2, 200, { position: at }); };
  for (const r of Object.values(rigs)) r.mesh.visible = false;
  const env = shoot(true, polar(12, .6, F + 7)), envLow = shoot(false, new THREE.Vector3(cells['1,-1'].at[0], lowInfo.floor + 2.6, -cells['1,-1'].at[1]));
  renderer.toneMapping = lo;
  scene.add(group);
  group.visible = seen;
  pm.dispose();

  /** 換層：只畫得到看得見的樓層。升降途中兩層都畫 */
  function show(a, b = a) {
    under.visible = a === 0 || b === 0;
    main.visible = a > 0 || b > 0;
    cap.visible = !under.visible;
    if (group.visible) scene.environment = main.visible ? env.texture : envLow.texture;
    if (!under.visible) low.hide();
  }
  function onLevel(from, to, riding) {
    show(riding ? from : to, to);
    ribbon.show(false, 0);
    idle = 0;
    if (riding) return;
    foes.reset(from);
    guided = false;
    high.home();
    if (to !== 1) progress.mark('seen', to ? 'high' : 'low');
  }
  function restoreAll() { restore(); low.restore(); high.restore(); loot.restore(); }
  show(1);

  return {
    group, body, things, spots, info, plates, ribbon, exposure: 1.45, combat, foes, loot, lift, low, high, kit, main, under, get env() { return main.visible ? env.texture : envLow.texture; }, get hint() { return hint; }, get time() { return beatT; }, get checkpoint() { return checkpoint; }, get level() { return lift.level; },
    zone(p) { if (lift.level === 0) return 'low'; if (lift.level === 2) return 'high'; const n = -p.z; return n < 71.4 ? 'fore' : n > 148.6 ? 'trial' : Math.hypot(p.x - CX, n - CY) < 16.4 ? 'core' : 'cloister'; },
    /** 由 p 到下一個目標的引導線 [[x, z]…]；沒有路時為 null */
    way: (p, to) => (lift.level === 0 ? low.way(p, to) : lift.level === 2 ? high.way(p, to) : mainWay(p, to)),
    /** 看得到、拿得到的東西：同一層、高度相近 */
    reach: (o, p) => (o.level === undefined || o.level === lift.level) && Math.abs(o.at[1] - p.y) < 2.6 && (!o.ready || o.ready()),
    /** 把機關擺到目前進度 */
    restore: restoreAll,
    /** 重新開始：連同試煉室的失足次數、平台與提示計時一起歸零 */
    reset() { idle = coreIdle = falls = rest = checkpoint = 0; slow = 1; hint = reached = -1; guided = false; told.fight = told.red = false; ribbon.show(false, 0); restoreAll(); foes.reset(null, true); },
    /** 包住 walker 的更新：升降途中改用台面座標 */
    move(dt, walker, step) { kit.walker = walker; listener = walker.pos; walker.bodies.length = 0; if (!lift.riding) foes.solids(walker.bodies); return lift.carry(dt, walker, step); },
    /** 台面正在動時不能從選單以外的方式離開 */
    get riding() { return lift.riding; },
    update(dt, walker, camera, opts) {
      const p = walker.pos, n = -p.z, zone = this.zone(p), real = dt;
      kit.walker = walker;
      listener = p;
      yaw = opts.yaw;
      zoneNow = zone;
      dt = combat.time(dt);                                         // 頓幀時守衛與手臂停一下；機關照走
      t += real;
      tick(real);
      // 折板傾角與主柱光帶慢慢跟上狀態
      if (main.visible) {
        blades.forEach((b, i) => {
          const want = progress.blades[i] ? 1 : 0;
          if (Math.abs(b.k - want) > .001) lean(b, b.k + Math.sign(want - b.k) * Math.min(Math.abs(want - b.k), real * 1.1));
          const lit = smooth((b.k - .7) / .3), hot = i === hint ? .5 + .5 * Math.sin(t * 5) : 0, m = strips[i].material.color;
          m.setRGB(.03 + AMBER[0] * .42 * lit + WHITE[0] * hot, .035 + AMBER[1] * .42 * lit + WHITE[1] * hot, .045 + AMBER[2] * .42 * lit + WHITE[2] * hot);
        });
        flow = t * 8 % 10;                                           // 每秒 8 公尺
        paintLamps(.5 + .5 * Math.sin(t * 3.2));
      }
      if (!lift.riding) audio.hum(progress.blades.reduce((a, b) => a + b, 0) / 5 * (zone === 'core' ? 1 : .5) + (zone === 'trial' || zone === 'low' ? .35 : 0));
      // 提示：迴廊裡 100 秒（還沒扳過桿時 60 秒）、上下兩層 75 秒、承力核心 60 秒沒有進展
      const inMaze = zone === 'cloister' || (zone === 'core' && progress.step === 3), away = zone === 'low' || zone === 'high', fight = combat.fighting;
      if ((inMaze || away) && !lift.riding && !fight) idle += real;
      const guide = !lift.riding && !fight && (inMaze ? idle > (progress.step ? 100 : 60) : away && idle > 75);       // 第一根桿最難找，早一點給提示
      if (guide && !ribbon.visible && !guided) { onNote(zone === 'low' ? 'lowHint' : zone === 'high' ? 'highHint' : 'hint'); guided = true; }
      if (guide && (ribT -= real) <= 0) { ribT = .4; ribbon.draw(this.way(p) ?? [], STOPS[lift.level]); }
      ribbon.show(guide, real);
      if (zone === 'core' && progress.step === 2 && progress.seats === 2) {
        coreIdle += real;
        if (coreIdle > 60 && hint < 0) { hint = solve(progress.blades)[0] ?? -1; onNote('coreHint'); }
      } else hint = -1;
      // 試煉室
      if (lift.level === 1 && n > 126) trialTick(real, p);
      if (zone === 'trial' && walker.grounded) {
        info.lands.forEach((l, i) => { if (p.x > l[0] && p.x < l[1] && n > l[2] + .4 && n < l[3] - .2 && p.y > F - .2) land(i); });
        if (reached === 3 && progress.step === 3 && !progress.done) { progress.set({ done: true }); onNote('trialDone'); audio.fx('done', .55, 1); }
      }
      rest = Math.max(0, rest - real);
      // 上下兩層、升降台、守衛與寶物
      high.track(walker);
      lift.update();
      low.update(real, under.visible);
      high.update(main.visible && n < 148);
      foes.update(dt, p, !combat.down && !opts.off && zone !== 'trial');               // 試煉室裡不能戰鬥，追來的守衛回原位
      loot.update(real);
      shatter.update(real);
      // 打擊的震動與視野收縮，加在這一幀的鏡頭上
      if (combat.feel.reducedMotion !== calm()) combat.feel.setReducedMotion(calm());
      const v = combat.feel.step(real);
      camera.position.x += v.x * Math.cos(yaw); camera.position.z -= v.x * Math.sin(yaw); camera.position.y += v.y;
      camera.rotation.z += v.roll;
      if (v.fov !== punch) { camera.fov += punch - v.fov; punch = v.fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      combat.update(dt, real, camera, { ...opts, on: opts.on && zone !== 'trial' });
      decals.begin(); foes.decals(decals); loot.decals(decals); decals.end();
      glows.begin(); if (under.visible) low.glows(glows); loot.glows(glows); glows.end();
    },
    /** 只更新鏡頭相關的東西（選單開著時） */
    look(dt, y, p, touch) { return combat.look(dt, y, p, touch); },
    /** 掉下去時回傳該回到哪裡；試煉室連續失足三次後放慢節奏 */
    fallen(p) {
      if (lift.riding || combat.down) return null;                  // 倒下時由倒下的流程送回，兩邊同時換場會卡住
      if (lift.level === 0) return p.y < STOPS[0] - 3 ? spots.low : null;
      if (lift.level === 2) { if (!high.fell(p)) return null; combat.lose(Math.min(combat.hp - 1, combat.max * .06)); return { ...high.spot(yaw), note: 'fall' }; }
      if (p.y > F - 2.2) return null;
      if (zoneNow !== 'trial') return { ...home(), note: null };
      let note = null;
      if (rest <= 0) { rest = 1.5; if (++falls >= 3 && slow === 1) { slow = .62; note = 'trialSlow'; } }
      return { ...lands[checkpoint], note };
    },
    /** 換到某個落點。在畫面全黑時呼叫 */
    enter(id) {
      lift.cancel();
      const from = lift.level, l = LEVEL[id] ?? 1;
      lift.set(l);
      checkpoint = id === 'end' ? 3 : 0;
      reached = -1; rest = 0; idle = 0; guided = false;
      high.home();
      restoreAll();
      foes.reset(null, from === l);
      combat.revive();
      show(l);
      if (l !== 1) progress.mark('seen', id);
    },
    /** 離開聖殿：停下升降台，收起戰鬥介面 */
    leave() { lift.cancel(); combat.calm(); combat.update(0, 0, null, { yaw: 0, pitch: 0, on: false }); },
    dispose() { combat.dispose(); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== world.material) o.material.dispose(); }); env.dispose(); envLow.dispose(); group.removeFromParent(); }
  };
}
