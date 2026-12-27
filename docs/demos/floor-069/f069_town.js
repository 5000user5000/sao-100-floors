// Floor 069 · MIT · AI-assisted · @luckystar7810
// 爐心鎮：熔爐塔、大廳、爐心石、圍牆、轉移門和 7 棟特色建築（遊戲版模型），加上廣場、道路和 17 棟民房（五種外形重複擺）。
// 配置來自 f069_town_layout.json（town_layout.py 產生）。模型原點是塔中心，也就是樓層中心。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { SUN, HAZE, OVER, common } from './ice_burst.js';
import { litByMap, flicker } from './hearth_lit.js';
import { addPaving } from './f069_ground.js';
import { addSeal, addSmoke, addFlame } from './f069_town_fx.js';
const H = './models/f069_', T = './models/f069_', FILES = [H + 'prop_hearth_heart', H + 'arch_hearth_tower', H + 'arch_hearth_hall', H + 'arch_hearth_tower_col', T + 'arch_tavern', T + 'arch_tavern_col', T + 'arch_town_wall', T + 'prop_transfer_gate', T + 'arch_depot', T + 'arch_depot_col', T + 'arch_houses'];
// 其他特色建築：[代號, 配置表裡名稱的開頭, 室內半寬, 室內半深, 名牌高度]
const SHOPS = [['inn', '旅館', 8.3, 5.8, 16.2], ['shop', '道具店', 5.8, 5.3, 13], ['guild', '攻略組會所', 8.3, 6.3, 22], ['memorial', '名牌堂', 5.3, 6.8, 20.6], ['tailor', '裁縫鋪', 5.8, 5.8, 13.2]];
// 民房：外形的原始寬、深，以及哪一棟用哪一種。空屋一律用 e。glow 是只有這幾家點著燈的那扇窗：u、下緣、上緣、寬
const FORM = { a: [10, 9, 1.8, 1.41, 2.29, 1.38], b: [9, 8, -2.6, 1.41, 2.29, 1.38], c: [9, 10.5, 1.1, 4.21, 5.19, .98], d: [12.5, 10, -4.6, 1.41, 2.34, 1.18], e: [9, 9.5] }, HOME = { 1: 'a', 2: 'c', 3: 'b', 4: 'a', 5: 'c', 6: 'a', 7: 'c', 8: 'd', 9: 'b', 10: 'b', 11: 'c', 12: 'a', 13: 'd' }, AWAKE = [3, 7, 12];
export const NEAR = 24, RADIUS = .38;  // 塔的碰撞半徑範圍、人的半徑
export const WALL = 121, GATE = [0, 29];  // 圍牆半徑；轉移門中心（網頁座標 x、z）
const SIDES = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 4), 0, Math.sin(i * Math.PI / 4))), DOWN = new THREE.Vector3(0, -1, 0);
// 一般材質加上和雪地相同的霧；大廳照不到陽光，把直射光和天光拿掉，只留烘好的燈光
const haze = { key: 'haze', edit(s) { s.uniforms.sun = { value: SUN }; s.uniforms.hz = HAZE; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + common).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = haze(gl_FragColor.rgb, length(vViewPosition), normalize((vec4(-vViewPosition, 0.)*viewMatrix).xyz));'); } };
const indoor = { key: 'indoor', edit(s) { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', 'reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); irradiance = vec3(0.);\n#include <lights_fragment_maps>'); } };

// 名牌：第一行英文店名（和招牌相同），第二行中文用途；沒有英文名的只有一行
const EN = { 夜間酒館: 'THE LAST LANTERN', 遺物寄存所: 'UNCLAIMED', 旅館: 'THE SPARE BED INN', 道具店: 'SAFE RETURN', 攻略組會所: 'VANGUARD HALL', 名牌堂: 'HALL OF NAMES', 裁縫鋪: 'THE MENDED CLOAK' };
function label(text, y) { const c = document.createElement('canvas'), g = c.getContext('2d'), en = EN[Object.keys(EN).find(k => text.startsWith(k))], rows = en ? [[en, '700 44px Georgia,serif', 36], [text, '400 27px "Microsoft JhengHei",sans-serif', 80]] : [[text, '600 44px "Microsoft JhengHei",sans-serif', 36]];
  c.width = Math.max(...rows.map(([t, f]) => (g.font = f, g.measureText(t).width))) + 44; c.height = en ? 104 : 68; g.fillStyle = '#0b2038c0'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 14); g.fill(); g.fillStyle = '#eef5fb'; g.textBaseline = 'middle'; g.textAlign = 'center'; for (const [t, f, h] of rows) { g.font = f; g.fillText(t, c.width / 2, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(c.width / 68 * 1.5, c.height / 68 * 1.5, 1); s.position.y = y; s.renderOrder = 200; return s; }

// 圍牆的排法：四座城門對準四條路，中間平均分成約 12 公尺一段。角度是東為 0、逆時針
export const outward = roads => Object.values(roads).filter(r => Math.hypot(...r.at(-1)) > 90);  // 通往鎮外的四條路；後巷只在鎮內
export function wallPlan(roads) {
  const G = Math.asin(6.8 / WALL), gates = outward(roads).map(r => { const [x, y] = r.at(-1); return Math.atan2(y, x); }).sort((a, b) => a - b), arcs = [], at = (a, r) => ({ x: Math.cos(a) * r, z: -Math.sin(a) * r, yaw: Math.atan2(Math.cos(a), -Math.sin(a)) });
  gates.forEach((g, i) => { const a0 = g + G, a1 = (gates[i + 1] ?? gates[0] + Math.PI * 2) - G, n = Math.round((a1 - a0) * WALL / 12), k = (a1 - a0) / n;
    arcs.push({ segments: Array.from({ length: n }, (_, j) => ({ ...at(a0 + k * (j + .5), WALL * Math.cos(k / 2)), sx: 2 * WALL * Math.sin(k / 2) / 12 })), posts: Array.from({ length: n - 1 }, (_, j) => at(a0 + k * (j + 1), WALL)) }); });
  return { arcs, gates: gates.map(g => at(g, WALL * Math.cos(G))) };
}

export async function addTown(renderer, scene) {
  const [plan, heart, tower, hall, towerCol, tavern, tavernCol, wall, dais, depot, depotCol, homes] = await Promise.all([fetch('./f069_town_layout.json').then(r => r.json()), ...FILES.map(f => glb(f + '.glb').then(g => g.scene))]), extra = await Promise.all(SHOPS.flatMap(([k]) => [k, k + '_col']).map(k => glb(`${T}arch_${k}.glb`).then(g => g.scene)));
  const env = c => { const s = new THREE.Scene(); s.background = new THREE.Color(...c); return new THREE.PMREMGenerator(renderer).fromScene(s).texture; }, day = env(OVER ? [.27, .31, .36] : [.34, .46, .62]), dusk = env([.10, .20, .25]);
  // 每個模型自己的材質：室內和室外用不同的改法，同一個材質兩邊都用時要複製。燈光圖的主要光源換成世界座標
  const dress = (g, inside) => { g.updateMatrixWorld(true); const made = new Map(); g.traverse(o => { if (!o.isMesh) return; const src = o.material; let m = made.get(src);
    if (!m) { m = src.clone(); made.set(src, m); if (m.userData.lightFrom) m.userData.lightFrom = new THREE.Vector3(...src.userData.lightFrom).applyMatrix4(rootOf(o).matrixWorld).toArray(); m.envMap = inside ? dusk : day; m.envMapIntensity = inside ? 1.6 : .9; litByMap(m, inside ? indoor : haze); if (m.transparent) m.depthWrite = false; for (const k of ['map', 'normalMap']) if (m[k]) m[k].anisotropy = 8; }
    o.material = m; o.castShadow = o.receiveShadow = !inside && !m.transparent; if (m.transparent) o.renderOrder = 100; }); }, rootOf = o => { while (o.parent && o.parent !== scene) o = o.parent; return o; };
  const shellOf = g => { const out = []; g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); out.push(o); } }); return out; };
  for (const g of [heart, tower, hall]) { scene.add(g); dress(g, g === hall); }
  tower.getObjectByName('door_far_cover').visible = false; const hallDim = []; hall.traverse(o => { if (o.isMesh && !/glow/.test(o.name + o.parent.name)) hallDim.push(o); });   // 大廳離遠了只留發光的部分

  // 走得進去的房子：夜間酒館、遺物寄存所。u 往右、v 往門外
  const open = (name, model, col, w, d) => { const b = plan.buildings.find(q => q.name.startsWith(name)), yaw = Math.atan2(Math.cos(b.face), -Math.sin(b.face)), c = Math.cos(yaw), s = Math.sin(yaw);
    for (const g of [model, col]) { g.position.set(b.x, 0, -b.y); g.rotation.y = yaw; } scene.add(model); for (const o of [...model.children]) dress(o, /_(in|echo\d)$/.test(o.name));
    return { b, x: b.x, z: -b.y, c, s, w, d, shells: shellOf(col), indoor: model.children.filter(o => /_in$/.test(o.name)), at: (u, v) => [b.x + u * c + v * s, -b.y - u * s + v * c] }; };
  const inn = open('夜間酒館', tavern, tavernCol, 7.3, 5.8), store = open('遺物寄存所', depot, depotCol, 6.8, 5.3), shops = Object.fromEntries(SHOPS.map(([k, n, w, d, y], i) => [k, Object.assign(open(n, extra[i * 2], extra[i * 2 + 1], w, d), { tag: y })])), rooms = [inn, store, ...Object.values(shops)]; inn.tag = 16.6; store.tag = 12.4;
  const smoke = addSmoke(new THREE.Vector3(.9, 14, -.9)), flame = addFlame(new THREE.Vector3(.9, .86, -.9)); tavern.add(smoke, flame);
  // 有碰撞殼的地方：塔和這幾棟。兩棟靠得近時，兩邊的殼都要算
  // 碰撞殼切成 2 公尺一塊，射線只需要檢查附近的三角形。沒切的話塔裡每格畫面要算 60 毫秒以上，跑步會卡
  const chunk = shells => shells.flatMap(m => { m.updateWorldMatrix(true, false); const g = m.geometry, P = g.attributes.position, I = g.index, cells = new Map(), v = new THREE.Vector3(), e = m.matrixWorld.elements, unit = Math.hypot(e[0], e[1], e[2]) || 1;
    for (let i = 0, end = I ? I.count : P.count; i < end; i += 3) { const t = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k), c = [0, 0, 0]; for (const q of t) { v.fromBufferAttribute(P, q); c[0] += v.x; c[1] += v.y; c[2] += v.z; } const key = c.map(q => Math.floor(q / 3 * unit / 2)).join(); const l = cells.get(key); if (l) l.push(...t); else cells.set(key, t); }
    return [...cells.values()].map(t => { const part = new THREE.BufferGeometry(); part.setAttribute('position', P); part.setIndex(t); part.boundingBox = new THREE.Box3(); for (const q of t) part.boundingBox.expandByPoint(v.fromBufferAttribute(P, q)); part.boundingSphere = part.boundingBox.getBoundingSphere(new THREE.Sphere());
      const s = new THREE.Mesh(part, m.material); s.matrixAutoUpdate = false; s.matrix.copy(m.matrixWorld); s.matrixWorld.copy(m.matrixWorld); return s; }); });
  const zones = [{ x: 0, z: 0, r: NEAR, shells: chunk(shellOf(towerCol)) }, ...rooms.map(q => ({ x: q.x, z: q.z, r: 12.4, shells: chunk(q.shells) }))], zoneAt = (x, z, pad = 0) => { const a = zones.filter(q => Math.hypot(x - q.x, z - q.z) < q.r + pad); return a.length > 1 ? { ...a[0], shells: a.flatMap(q => q.shells) } : a[0]; };
  const local = (b, x, z) => [(x - b.x) * b.c - (z - b.z) * b.s, (x - b.x) * b.s + (z - b.z) * b.c];

  // 圍牆和城門：牆段、牆墩用同一份模型重複擺；四段弧各自一組，看不到的那邊就不畫
  const ring = wallPlan(plan.roads), fixed = [], box = (p, lx, lz, w, d, top) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); fixed.push({ x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c, c, s, w: w + RADIUS, d: d + RADIUS, top }); };
  dress(wall, false); wall.updateMatrixWorld(true); const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), mat = p => new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), Q.setFromAxisAngle(UP, p.yaw), new THREE.Vector3(p.sx || 1, p.sy || 1, p.sz || 1));
  const flocks = [], repeat = (name, places, from = wall, to = scene) => from.getObjectByName(name).traverse(o => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, places.length), all = places.map(p => mat(p).multiply(o.matrixWorld)); all.forEach((a, i) => m.setMatrixAt(i, a)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m);
    o.geometry.computeBoundingSphere(); flocks.push({ m, all, balls: all.map(a => o.geometry.boundingSphere.clone().applyMatrix4(a)), seen: '' }); });
  // 重複擺的牆段和民房：每格只留鏡頭看得到的。影子載入時就畫好了，不受影響
  const view = new THREE.Frustum(), vp = new THREE.Matrix4(), thin = cam => { cam.updateMatrixWorld(); view.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const f of flocks) { const see = f.balls.map(b => view.intersectsSphere(b)), key = see.map(Number).join(''); if (key === f.seen) continue; f.seen = key; let n = 0; see.forEach((s, i) => { if (s) f.m.setMatrixAt(n++, f.all[i]); }); f.m.count = n; f.m.visible = n > 0; f.m.instanceMatrix.needsUpdate = true; } };
  for (const a of ring.arcs) { repeat('wall_segment', a.segments); repeat('wall_post', a.posts); for (const p of a.segments) box(p, 0, -.55, 6 * p.sx, 1.55, 6); for (const p of a.posts) box(p, 0, 0, 1.15, 1.5, 7.5); }
  repeat('wall_gate', ring.gates); repeat('wall_glow', ring.gates); for (const p of ring.gates) for (const s of [-1, 1]) { box(p, s * 5, 0, 1.8, 2.6, 15); box(p, s * 3.1, -3.2, .1, 1.55, 5); }
  // 路接到城門外
  for (const r of outward(plan.roads)) { const [x, y] = r.at(-1), l = Math.hypot(x, y); for (let d = l + 3; d < 127; d += 3) r.push([x / l * d, y / l * d]); }

  // 轉移門：石台在熔爐塔正門前方
  dais.position.set(GATE[0], 0, GATE[1]); scene.add(dais); dress(dais, false); const seal = addSeal(); seal.group.position.copy(dais.position); scene.add(seal.group);
  { const p = { x: GATE[0], z: GATE[1], yaw: 0 }; for (const a of [40, 140, 220, 320]) box(p, 8.4 * Math.cos(a / 57.2958), 8.4 * Math.sin(a / 57.2958), .28, .28, 4.7); for (const s of [-1, 1]) box(p, s * 9.2, 0, .28, 1.2, .52); }

  // 廣場和道路
  const std = (o, more = haze) => { const m = new THREE.MeshStandardMaterial({ roughness: .95, envMap: day, envMapIntensity: .6, ...o }); litByMap(m, more); return m; }; await addPaving(scene, plan, std, haze);
  // 地面陰影：雪地是自訂 shader，不收陰影，所以另外鋪一層只畫陰影的圓
  const shadow = new THREE.Mesh(new THREE.RingGeometry(17, 260, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x0a2140, opacity: OVER ? .2 : .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 })); shadow.position.y = .05; shadow.receiveShadow = true; shadow.renderOrder = -6; scene.add(shadow);

  // 民房：依配置表的寬深微調比例；名牌只給特色建築和空屋
  const houses = new THREE.Group(), boxes = [], lots = {}; dress(homes, false);
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .62, .16), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  for (const b of plan.buildings) { const room = rooms.find(q => q.b === b), name = (y, t) => { const l = label(b.name, t); l.position.x = b.x; l.position.z = -b.y; houses.add(l); }; if (room) { name(0, room.tag); continue; }
    const no = +b.name.replace(/\D/g, ''), kind = b.kind === '空屋' ? 'e' : HOME[no] || 'a', [w, d, u, z0, z1, gw] = FORM[kind], yaw = Math.atan2(Math.cos(b.face), -Math.sin(b.face)), p = { x: b.x, z: -b.y, yaw, sx: b.w / w, sz: b.d / d, sy: .96 + .09 * ((no * 7) % 5) / 4 }; (lots[kind] ??= []).push(p);
    if (AWAKE.includes(no)) { const g = new THREE.Mesh(new THREE.PlaneGeometry(gw, z1 - z0).translate(u, (z0 + z1) / 2, d / 2 - .13), warm); g.matrixAutoUpdate = false; g.matrix.copy(mat(p)); houses.add(g); }
    boxes.push({ x: b.x, z: -b.y, c: Math.cos(yaw), s: Math.sin(yaw), w: b.w / 2 + RADIUS + .05, d: b.d / 2 + RADIUS + .05, top: 8 }); if (kind === 'e') name(0, 10.6); }
  for (const [k, places] of Object.entries(lots)) repeat('house_' + k, places, homes, houses);
  scene.add(houses);

  const ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
  const hit = (from, dir, far, shells) => { ray.set(from, dir); ray.far = far; return ray.intersectObjects(shells, false)[0]; }, solid = () => houses.visible ? [...fixed, ...boxes] : fixed;
  return {
    zones, addZone(x, z, r, shells) { zones.push({ x, z, r, shells: chunk(shells) }); }, env: day, plan, ring, houses, tower, hall, heart, tavern, dais, near: (x, z) => !!zoneAt(x, z),
    /** 在屋裡嗎：塔的大廳或走得進去的房子。 */
    inside(x, z) { if (Math.hypot(x, z) < 17) return true; return rooms.some(q => { const [u, v] = local(q, x, z); return Math.abs(u) < q.w && Math.abs(v) < q.d; }); },
    /** 酒館、寄存所裡的位置換成世界座標；u 往右、v 往門外。 */
    tavernAt: inn.at, depotAt: store.at,
    /** 其他特色建築裡的位置：shopAt('inn'|'shop'|'guild'|'memorial'|'tailor', u, v)。 */
    shopAt: (k, u, v) => shops[k].at(u, v),
    /** 解開第 i 個 Echo 的心事後，那一格就空了。0 魁、1 梓、2 宵、3 凪。 */
    claim(i, taken = true) { depot.getObjectByName(`depot_echo${i + 1}`).visible = !taken; },
    inWell: (x, z) => Math.abs(x) < 2.25 && z > -6.35 && z < .05,
    /** 石台的高度；不在上面時是 null。 */
    dais(x, z) { const r = Math.hypot(x - GATE[0], z - GATE[1]); return r < 5.6 ? .27 : r < 6.6 ? .14 : null; },
    /** 腳下的地面高度；y 是目前的腳底高度，只找得到 0.55 m 以內踩得上去的面。 */
    floor(x, z, y) { const q = zoneAt(x, z); return q ? hit(o.set(x, y + .55, z), DOWN, 9, q.shells)?.point.y ?? null : null; },
    /** 推離牆壁和房屋。p 是新位置，ox、oz 是移動前的位置。 */
    collide(p, ox, oz) { const q = zoneAt(p.x, p.z, 1);
      if (q) { const dx = p.x - ox, dz = p.z - oz, l = Math.hypot(dx, dz);
        if (l > 1e-4 && l < 3) for (const h of [.65, 1.4]) { const a = hit(o.set(ox, p.y + h, oz), d.set(dx / l, 0, dz / l), l + .1, q.shells); if (a) { p.x = ox + dx / l * Math.max(0, a.distance - .1); p.z = oz + dz / l * Math.max(0, a.distance - .1); } }
        for (let k = 0; k < 2; k++) for (const h of [.65, 1.4]) for (const s of SIDES) { const a = hit(o.set(p.x, p.y + h, p.z), s, RADIUS, q.shells); if (!a) continue; n.copy(a.face.normal).transformDirection(a.object.matrixWorld); if (n.dot(s) > 0) n.negate(); n.y = 0; if (n.lengthSq() < .09) continue; n.normalize(); const push = Math.min(RADIUS - a.distance, .2) * Math.abs(n.dot(s)); p.x += n.x * push; p.z += n.z * push; } }
      if (Math.hypot(p.x, p.z) < WALL + 9) for (const b of solid()) { if ((p.x - b.x) ** 2 + (p.z - b.z) ** 2 > 200) continue; let [u, v] = local(b, p.x, p.z); if (Math.abs(u) >= b.w || Math.abs(v) >= b.d) continue; if (b.w - Math.abs(u) < b.d - Math.abs(v)) u = Math.sign(u || 1) * b.w; else v = Math.sign(v || 1) * b.d; p.x = b.x + u * b.c + v * b.s; p.z = b.z - u * b.s + v * b.c; } },
    /** 從人看向鏡頭，被牆擋住前有多遠（0～1）。 */
    clear(from, eye) { let free = 1;
      for (const b of solid()) { if (Math.hypot(from.x - b.x, from.z - b.z) > 34) continue; for (let i = 1; i <= 24 && i / 24 <= free; i++) { const k = i / 24, [u, v] = local(b, from.x + (eye.x - from.x) * k, from.z + (eye.z - from.z) * k); if (from.y + (eye.y - from.y) * k < b.top && Math.abs(u) < b.w + .2 && Math.abs(v) < b.d + .2) { free = (i - 1) / 24; break; } } }
      const l = d.subVectors(eye, from).length(); d.divideScalar(l); for (const q of zones) { if (Math.min(Math.hypot(from.x - q.x, from.z - q.z), Math.hypot(eye.x - q.x, eye.z - q.z)) > q.r + 2) continue; const a = hit(from, d, l, q.shells); if (a) free = Math.min(free, Math.max(0, a.distance - .25) / l); } return free; },
    /** 轉移抵達：光柱亮起後慢慢散掉，和第 1 層一樣。 */
    arrive: seal.flash,
    update(t, dt = .016, eye, cam) { if (cam) thin(cam); if (eye) { const far = Math.hypot(eye.x, eye.z) > 80; for (const m of hallDim) m.visible = !far; for (const q of rooms) { const near = Math.hypot(eye.x - q.x, eye.z - q.z) < 42; for (const m of q.indoor) m.visible = near; } }  // 離得遠看不到屋裡，就不畫
      flicker.value = 1 + .05 * Math.sin(t * 7.3) + .04 * Math.sin(t * 11.9 + 1.7) + .03 * Math.sin(t * 2.1); seal.update(t, dt); smoke.update(t); flame.update(t); },
  };
}

// 鎮上的小地圖：走近時取代整層地圖。上方是北
export function drawTown(cv, town, p, yaw) { const { plan, ring } = town, houses = town.houses.visible; const s = cv.width, c = cv.getContext('2d'), k = s / 270, X = x => s / 2 + x * k, Y = y => s / 2 - y * k, path = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); if (close) c.closePath(); }, text = (t, x, y, size, col) => { c.font = `600 ${size}px "Microsoft JhengHei",sans-serif`; c.lineWidth = 5; c.strokeStyle = '#e6eef6'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
  c.clearRect(0, 0, s, s); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 2, 0, 7); c.fillStyle = '#dbe7f2f0'; c.fill(); c.clip(); c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#4d5866'; c.lineWidth = 7; for (const a of ring.arcs) { path(a.segments.map(q => [q.x, -q.z])); c.stroke(); } c.fillStyle = c.strokeStyle = '#c9b9a6'; path(plan.plaza, true); c.fill(); c.lineWidth = plan.roadWidth * k; for (const r of Object.values(plan.roads)) { path(r); c.stroke(); }
  if (houses) for (const b of plan.buildings) { c.save(); c.translate(X(b.x), Y(b.y)); c.rotate(-b.face); c.fillStyle = { '店面與公共': '#b5532b', '住家': '#54708f', '空屋': '#a7b2bf' }[b.kind]; c.fillRect(-b.d / 2 * k, -b.w / 2 * k, b.d * k, b.w * k); c.restore(); }
  c.fillStyle = '#2b2d33'; for (const g of ring.gates) { c.save(); c.translate(X(g.x), Y(-g.z)); c.rotate(-g.yaw); for (const q of [-5, 5]) c.fillRect((q - 1.8) * k, -2.4 * k, 3.6 * k, 4.8 * k); c.restore(); } c.beginPath(); c.arc(X(GATE[0]), Y(-GATE[1]), 6.6 * k, 0, 7); c.fillStyle = '#3f6f92'; c.fill();
  path(Array.from({ length: 8 }, (_, i) => [21.5 * Math.cos(Math.PI / 8 + i * Math.PI / 4), 21.5 * Math.sin(Math.PI / 8 + i * Math.PI / 4)]), true); c.fillStyle = '#2b2d33'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#d8571e'; c.stroke(); text('熔爐塔', X(0), Y(33), 24, '#8c2f0c'); text('北', s / 2, 18, 20, '#12304f');
  c.translate(X(p.x), Y(-p.z)); c.rotate(-yaw); c.beginPath(); c.moveTo(0, -15); c.lineTo(9, 11); c.lineTo(0, 5); c.lineTo(-9, 11); c.closePath(); c.fillStyle = '#d8322a'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); c.restore(); }
