// Floor 069 · MIT · AI-assisted · @luckystar7810
// 第 69 層的野外怪物：霜鬃狼、冰原熊、遊蕩兵鎧。數量和位置照 floors/floor-069/README.md 的「野外生態鏈」。
// 行為：在自己的地盤閒晃 → 看到玩家就追 → 靠近就攻擊 → 追太遠就回去。進不了鎮上（圍牆外 7 公尺就停）。目前只有動作，沒有傷害數值。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { SUN, HAZE, common } from './ice_burst.js';
import { R, PILLARS, groundH } from './f069_world.js';
import { WILD } from './f069_terrain.js';
import { gorgePush } from './f069_gorge.js';
import { lakePush } from './f069_lake.js';
import { MAZE, mazePush, sees } from './f069_maze.js';
const M = './models/f069_monster_', SAFE = 128, SHOW = 260, NEAR = 42, THINK = 420;
// walk／run：移動速度；wa／ra：動作本身對應的速度；see：多近會發現玩家；leash：離地盤多遠就放棄；reach：攻擊距離；r：身體半徑
const KIND = {
  wolf: { zh: '霜鬃狼', walk: 1.3, run: 8.9, wa: 1.1, ra: 7, see: 34, leash: 95, roam: 26, reach: 2.3, r: .55, rest: [.8, 2.2], h: 1.3, blob: [.55, 1.15] },
  bear: { zh: '冰原熊', walk: 1.2, run: 6.6, wa: 1.15, ra: 5.2, see: 24, leash: 60, roam: 20, reach: 3.1, r: 1.2, rest: [1.6, 3], h: 2.4, blob: [1.2, 2.0] },
  armor: { zh: '遊蕩兵鎧', walk: 1.05, run: 3.3, wa: 1.2, ra: 2.7, see: 22, leash: 55, roam: 24, reach: 2.4, r: .6, rest: [1.2, 2.4], h: 2.2, blob: [.8, .8] },
};
const ARMS = { blade: ['blade_04_nodachi', 'blade_07_zanbato', 'blade_01_crescent', 'blade_05_chokuto', 'blade_08_sawback'], spear: ['spear_01_diamond', 'spear_03_jumonji', 'spear_08_winged', 'spear_05_glaive', 'spear_06_trident'], sword: ['sword_01_great', 'sword_03_arming', 'sword_06_black', 'sword_07_flame', 'sword_10_relic'], axe: ['axe_01_crescent', 'axe_06_executioner', 'axe_02_double', 'axe_08_bardiche', 'axe_04_bearded'] };
const ZH = { blade: '刀鎧', spear: '槍鎧', sword: '劍鎧', axe: '斧鎧' };

const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** 固定的配置表：每一筆是一隻，pack 相同的會一起行動。 */
export function roster() {
  const rnd = seeded(69), out = [], add = (kind, x, z, pack, extra) => out.push({ kind, hx: x, hz: z, pack, ...extra }), ring = (x, z, r, a) => [x + Math.cos(a) * r, z + Math.sin(a) * r]; let pack = 0;
  for (const [x, z, n] of [[330, 60, 6], [-800, 575, 7], [40, 470, 5], [-60, -560, 6], [860, 40, 7], [-560, 380, 5]]) { pack++; for (let i = 0; i < n; i++) { const [a, b] = ring(x, z, 3 + rnd() * 9, i / n * 6.28 + rnd()); add('wolf', a, b, pack, { lead: i === 0, size: i === 0 ? 1.12 : .88 + rnd() * .14 }); } }
  // 每根柱子：面向鎮中心那側有五具同類兵鎧巡邏，背面有一頭熊
  for (const p of PILLARS) { const to = Math.atan2(-p.z, -p.x); const pit = p.kind === 'spear'; for (let i = 0; i < 5; i++) add('armor', ...ring(p.x, p.z, pit ? 100 + rnd() * 12 : 112 + rnd() * 22, to + (i - 2) * .42 + rnd() * .15), ++pack, { arm: p.kind, item: i }); add('bear', ...ring(p.x, p.z, pit ? 108 : 118, to + Math.PI * .72), ++pack, { size: .94 + rnd() * .12 }); }
  // 狼洞裡：兩隻成狼守著窩，不會離開洞穴
  { const D = WILD.den, c = Math.cos(D.yaw), s = Math.sin(D.yaw), cave = [D.x - 2 * c - 21.5 * s, D.z + 2 * s - 21.5 * c]; pack++; for (const [a, b] of [[-3, 1], [2.5, -2]]) add('wolf', cave[0] + a, cave[1] + b, pack, { cave, size: 1.05 }); }
  // 冰裂谷裡：三具槍鎧堵在窄路上
  for (const [i, q] of [[1, [546, 575]], [3, [634, 634]], [0, [699, 712]]]) add('armor', ...q, ++pack, { arm: 'spear', item: i });
  // 白松林迷宮裡：刀鎧守在死路和沒有地標的岔路口
  { const pick = (l, n) => Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(i * l.length / Math.min(n, l.length))]); for (const [i, q] of [...pick(MAZE.dead, 7), ...pick(MAZE.forks, 3)].entries()) add('armor', ...q, ++pack, { arm: 'blade', item: i % 5, maze: true }); }
  // 冰晶座檯外圍：四型混合
  const types = Object.keys(ARMS); for (let i = 0; i < 8; i++) add('armor', ...ring(WILD.gate[0], WILD.gate[1], 52 + (i % 2) * 14, (i + .5) / 8 * 6.28), ++pack, { arm: types[i % 4], item: 1 + (i >> 2) });
  return out;
}

export async function addMonsters(scene, { env } = {}) {
  const all = Object.keys(KIND), [arms, blades, ...got] = await Promise.all([glb('./models/weapons_lod.glb'), glb('./models/f069_prop_weapons.glb'), ...all.map(k => glb(`${M}${k}.glb`).catch(e => (console.warn(`怪物 ${k} 沒有載入`, e), null)))]), names = all.filter((k, i) => got[i]), models = got.filter(Boolean);   // 還沒做好的怪物先略過
  const dress = m => { m.envMap = env ?? null; m.envMapIntensity = .9; m.onBeforeCompile = s => { s.uniforms.sun = { value: SUN }; s.uniforms.hz = HAZE; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + common).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = haze(gl_FragColor.rgb, length(vViewPosition), normalize((vec4(-vViewPosition, 0.)*viewMatrix).xyz));'); }; m.customProgramCacheKey = () => 'monster'; return m; };
  const src = Object.fromEntries(names.map((k, i) => { models[i].scene.traverse(o => { if (o.isMesh) { dress(o.material); o.frustumCulled = false; } }); return [k, models[i]]; }));
  let steel; blades.scene.traverse(o => { if (o.isMesh) steel ??= dress(o.material.clone()); }); steel.color.set(0xc4d6e6); steel.roughness = Math.min(1, steel.roughness * 1.1);

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), basis = new THREE.Matrix4();
  // 兵器接到右手：在待機姿勢下決定朝向，刀劍斧斜舉，槍平端
  function equip(m) { const hand = m.body.getObjectByName('hand_R'), g = arms.scene.getObjectByName(ARMS[m.arm][m.item] + '_0').geometry, w = new THREE.Mesh(g, steel); m.body.updateMatrixWorld(true); hand.getWorldQuaternion(q0); m.body.getWorldQuaternion(q1); Y.set(...(m.arm === 'spear' ? [-.08, .10, 1] : [-.12, .93, .42])).normalize(); X.set(0, -.42, .93).addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); q1.multiply(new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(X, Y, Z)));
    w.quaternion.copy(q0.invert().multiply(q1)); w.position.set(0, .085, -.02); hand.getWorldScale(X); w.scale.setScalar(1.12 / X.x); w.frustumCulled = false; hand.add(w); }

  const rnd = seeded(6900), list = roster().filter(o => src[o.kind]).map((o, i) => { const K = KIND[o.kind], root = new THREE.Group(), body = clone(src[o.kind].scene); body.scale.multiplyScalar(o.size || 1); root.add(body); root.visible = false; scene.add(root);
    const mixer = new THREE.AnimationMixer(body), act = Object.fromEntries(src[o.kind].animations.map(a => [a.name, mixer.clipAction(a)])); for (const k of ['attack', 'thrust', 'howl']) if (act[k]) { act[k].setLoop(THREE.LoopOnce); act[k].clampWhenFinished = true; }
    const m = { ...o, K, i, root, body, mixer, act, x: o.hx, z: o.hz, y: groundH(o.hx, o.hz), yaw: rnd() * 6.28, v: 0, state: 'idle', wait: rnd() * 6, tx: o.hx, tz: o.hz, cool: 0, busy: 0, lag: 0, now: null, near: body.getObjectByName(o.kind + '_near'), far: body.getObjectByName(o.kind + '_far'), slot: rnd() * 6.28, name: o.arm ? ZH[o.arm] : K.zh };
    act.idle.play(); act.idle.time = rnd() * 3; mixer.update(0); m.now = 'idle'; if (o.arm) { act.idle.time = 0; mixer.update(0); equip(m); act.idle.time = rnd() * 4; } return m; });
  const play = (m, name, fade = .22) => { if (m.now === name) return; const a = m.act[name], b = m.act[m.now]; a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(fade).play(); b.fadeOut(fade); m.now = name; if (['attack', 'thrust', 'howl'].includes(name)) m.busy = a.getClip().duration; };   // busy 自己計時：在畫面外不播動作，不能靠播完來判斷

  // 腳下的影子
  const blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; vec4 v = viewMatrix*instanceMatrix*vec4(position,1.); v.xyz *= 1. - .45/max(1., length(v.xyz)); gl_Position = projectionMatrix*v; }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor = vec4(.04,.10,.22, .5*pow(max(0.,1.-length(u)),1.2)); }' }), list.length); blobs.frustumCulled = false; blobs.renderOrder = -5; scene.add(blobs);
  const view = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

  // 不能去的地方：鎮上、冰柱、狼洞裡、樓層邊緣
  const api = {};   // block：頁面可以再加擋路的東西（松樹）
  const lair = [WILD.den.x - Math.sin(WILD.den.yaw) * 20, WILD.den.z - Math.cos(WILD.den.yaw) * 20];
  function keepOut(m) { if (m.cave) { const dx = m.x - m.cave[0], dz = m.z - m.cave[1], d = Math.hypot(dx, dz); if (d > 5.5) { m.x = m.cave[0] + dx / d * 5.5; m.z = m.cave[1] + dz / d * 5.5; } return; } { const dx = m.x - lair[0], dz = m.z - lair[1], d = Math.hypot(dx, dz), lim = 32 + m.K.r; if (d < lim) { m.x = lair[0] + dx / d * lim; m.z = lair[1] + dz / d * lim; } } let r = Math.hypot(m.x, m.z); if (r < SAFE + m.K.r) { const k = (SAFE + m.K.r) / Math.max(r, .01); m.x *= k; m.z *= k; } if (r > R - 40) { const k = (R - 40) / r; m.x *= k; m.z *= k; } for (const p of PILLARS) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz), lim = 97 + m.K.r; if (d < lim) { m.x = p.x + dx / d * lim; m.z = p.z + dz / d * lim; } } gorgePush(m, m.K.r); lakePush(m, m.K.r + .3); mazePush(m, m.K.r + .3); api.block?.(m); }
  function think(m, p, dt, calm) { const K = m.K, dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), home = Math.hypot(m.x - m.hx, m.z - m.hz), safe = calm || Math.hypot(p.x, p.z) < SAFE - 4; m.cool -= dt; m.wait -= dt; m.busy -= dt; let want = 0, tx = m.tx, tz = m.tz;
    if (m.busy > 0) { if (m.now !== 'howl' && m.busy > m.act[m.now].getClip().duration * .65) turn(m, Math.atan2(dx, dz), dt, 3); m.v *= Math.exp(-dt * 8); return; }
    // 迷宮裡：隔著樹牆就看不到人，追到最後看見的地方；跟丟 5 秒就沿原路走回去
    const eye = d > K.see * 2.2 || sees(m.x, m.z, p.x, p.z); if (m.state === 'chase') { if (eye) { m.lost = 0; m.last = [p.x, p.z]; } else m.lost = (m.lost || 0) + dt; if (m.maze) { m.crumbs ??= [[m.hx, m.hz]]; const c = m.crumbs.at(-1); if (!c || Math.hypot(c[0] - m.x, c[1] - m.z) > 3) m.crumbs.push([m.x, m.z]); } }
    if (m.state === 'chase') { if (safe || home > K.leash || d > K.see * 2 || m.lost > 5) { m.state = 'back'; m.tx = m.hx; m.tz = m.hz; } }
    else if (!safe && d < K.see && eye && home < K.leash * .7) for (const o of list) if (o.pack === m.pack) o.state = 'chase';   // 一隻發現，整群一起追
    if (m.state === 'chase' && !eye && m.last) { [tx, tz] = m.last; want = Math.hypot(tx - m.x, tz - m.z) < 1 ? 0 : K.run; }
    else if (m.state === 'chase') { const gap = K.reach + K.r * .4; if (d < gap && m.cool <= 0) { m.cool = K.rest[0] + rnd() * (K.rest[1] - K.rest[0]) + 1; play(m, m.arm === 'spear' ? 'thrust' : 'attack', .12); return; }
      const wolf = m.kind === 'wolf', ringR = m.cool > 0 && wolf ? 4.6 : gap * .8; if (wolf) m.slot += dt * .35 * (m.i % 2 ? 1 : -1); const a = wolf ? m.slot : Math.atan2(m.z - p.z, m.x - p.x); tx = p.x + Math.cos(a) * ringR; tz = p.z + Math.sin(a) * ringR; const go = Math.hypot(tx - m.x, tz - m.z); want = go < .5 ? 0 : d > gap * 1.6 ? K.run : go < 1.5 ? K.walk : Math.min(K.run, K.walk * 2.2); if (!want) turn(m, Math.atan2(dx, dz), dt, 5); }
    else { if (m.state === 'back' && m.crumbs?.length) { let c = m.crumbs.at(-1); if (Math.hypot(c[0] - m.x, c[1] - m.z) < 2) { m.crumbs.pop(); c = m.crumbs.at(-1) ?? [m.hx, m.hz]; } [m.tx, m.tz] = c; }
      const go = Math.hypot(m.tx - m.x, m.tz - m.z); if (m.state === 'back') { want = go > 30 ? K.run * .6 : K.walk; if (go < 6 && !m.crumbs?.length) m.state = 'idle'; }
      else if (go > 1.2 && m.wait <= 0) { want = K.walk; if (m.wait < -40) { m.tx = m.x; m.tz = m.z; } } else if (go <= 1.2 || m.wait > 0) { if (m.wait <= 0 && rnd() < dt * .6) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * K.roam; m.tx = m.hx + Math.cos(a) * r; m.tz = m.hz + Math.sin(a) * r; m.wait = 0; if (m.maze && !sees(m.x, m.z, m.tx, m.tz)) { m.tx = m.x; m.tz = m.z; } } else if (m.lead && m.wait <= 0 && rnd() < dt * .05) { m.wait = 6; play(m, 'howl', .4); return; } }
      if (go <= 1.2 && m.v > .3) m.wait = 2 + rnd() * 7; tx = m.tx; tz = m.tz; }
    if (want) { let sx = tx - m.x, sz = tz - m.z; const l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l; for (const o of list) { if (o === m || Math.abs(o.x - m.x) > 4 || Math.abs(o.z - m.z) > 4) continue; const ex = m.x - o.x, ez = m.z - o.z, e = Math.hypot(ex, ez), lim = (K.r + o.K.r) * 1.7; if (e < lim && e > .01) { sx += ex / e * (lim - e) * 1.6; sz += ez / e * (lim - e) * 1.6; } } turn(m, Math.atan2(sx, sz), dt, m.kind === 'armor' ? 2.4 : 5); }
    m.v += (want - m.v) * -Math.expm1(-dt * 4); m.x += Math.sin(m.yaw) * m.v * dt; m.z += Math.cos(m.yaw) * m.v * dt; keepOut(m);
    const mid = (K.walk * 1.6 + K.run * .4) / 2 + K.walk * .3, name = m.v < .18 ? 'idle' : m.v < mid ? 'walk' : 'run'; play(m, name); if (name !== 'idle') m.act[name].setEffectiveTimeScale(THREE.MathUtils.clamp(m.v / (name === 'walk' ? K.wa : K.ra), .5, 1.7)); }
  const turn = (m, to, dt, k) => { let d = to - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += THREE.MathUtils.clamp(d * -Math.expm1(-dt * k), -dt * 4.5, dt * 4.5); };

  const drawn = { shown: 0, near: 0 };
  return Object.assign(api, { list, drawn,
    /** p：玩家位置；calm：不要攻擊（俯瞰時）。 */
    update(p, cam, dt, calm) { cam.updateMatrixWorld(); view.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0; drawn.shown = drawn.near = 0;
      for (const m of list) { const far = Math.hypot(m.x - p.x, m.z - p.z); if (far < THINK) think(m, p, dt, calm); m.lag = Math.min(m.lag + dt, 3); const e = Math.hypot(m.x - cam.position.x, m.z - cam.position.z); if (e > SHOW) { m.root.visible = false; continue; }
        const y = groundH(m.x, m.z); m.y += (y - m.y) * -Math.expm1(-dt * 14); if (Math.abs(y - m.y) > 1.5) m.y = y; const s = m.size || 1; ball.center.set(m.x, m.y + m.K.h * .5, m.z); ball.radius = m.K.h * 1.5 * s; m.root.visible = view.intersectsSphere(ball); if (!m.root.visible) continue;
        const h = m.kind === 'armor' ? .6 : 1; N.set(groundH(m.x - h, m.z) - groundH(m.x + h, m.z), 2 * h, groundH(m.x, m.z - h) - groundH(m.x, m.z + h)).normalize(); qa.setFromAxisAngle(UP, m.yaw); qb.setFromUnitVectors(UP, N); m.root.position.set(m.x, m.y, m.z); m.root.quaternion.copy(m.kind === 'armor' ? qa : qb.clone().multiply(qa));
        const near = e < NEAR; m.near.visible = near; m.far.visible = !near; drawn.shown++; if (near) drawn.near++; if (e < 90 || (m.lag > .06)) { m.mixer.update(m.lag); m.lag = 0; }
        blobs.setMatrixAt(n++, vp.compose(P.set(m.x, y + .06, m.z), qb.multiply(qa), S.set(m.K.blob[0] * s, 1, m.K.blob[1] * s))); }
      blobs.count = n; blobs.visible = n > 0; blobs.instanceMatrix.needsUpdate = true; },
    /** 玩家穿不過怪物。 */
    push(p) { for (const m of list) { const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), lim = m.K.r + .35; if (d < lim && d > .001) { p.x = m.x + dx / d * lim; p.z = m.z + dz / d * lim; } } },
    /** 離玩家最近的一隻，給快速鍵用。 */
    nearest(kind, p) { return list.filter(m => m.kind === kind).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; } });
}
