// 第 028 層主城「黑岩關」【本計畫原創】（floors/floor-028/README.md §1）：黑岩城牆與四角塔、北側城門（鉚接鋼閘＋鋼索絞盤）、
// 城牆北角的風旗塔（鐵旗桿、三口鐘、風旗與黑旗）、轉移門廣場（中央鐵製風向旗桿）、公會聯絡所與左右兩半的布告欄、
// 黑岩鍛冶場（城南側的下風煙囪）、旅店「狼燈亭」（門口的暴風雨燈）、道具屋、民宅與街景小物。
// 全部程序化幾何；同材質的靜態零件合併成一個網格（每種材質一次 draw call）。AI-assisted（Claude），human_curator: @clktease。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintRock, weatherStone, woodTexture, barkTexture, clothTexture, noiseTexture, pebbleGeometry, flameMaterial } from './paint.js';
import {
  ashlarTexture, shingleTexture, plankTexture, cobbleTexture, windowTexture, noticeBoardTexture, signTexture,
  guildBannerTexture, formationTexture, portalMaterial, puffTexture
} from './town-paint.js';
import { makeFlag, ropeGeometry, ropeMaterial } from './camp.js';
import { buildDistricts } from './town-district.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), ONE = V(1, 1, 1);
const eul = new THREE.Euler(), quat = new THREE.Quaternion();
/** 平移＋旋轉（YXZ）＋縮放的矩陣。 */
function T(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(V(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz, 'YXZ')).clone(), V(sx, sy, sz));
}
const at = (F, ...a) => F.clone().multiply(T(...a));

/** 方塊，UV 依各面實際尺寸縮放（貼圖密度一致）。 */
function boxG(w, h, d, su = 1, sv = su) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] * su, uv.getY(i) * dims[f][1] * sv); }
  return g;
}
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups(); g.morphAttributes = {};
  return g;
}

export function buildTown(scene, { town, colliders, boxes, anim, rand, uTime }) {
  const Y = town.y;
  const out = { spots: {}, windFlags: [], blackFlags: [], bells: [], smoke: [], doors: [], pads: [], levels: [] };   // levels：多樓層建築（鐵爪聯隊本部）的地板高度   // pads：走得上去的階梯石台（world.js 的 heightAt 讀）
  const buckets = new Map();
  const put = (mat, geo, m) => { let l = buckets.get(mat); if (!l) buckets.set(mat, (l = [])); l.push(prep(geo).applyMatrix4(m)); };

  // ---------------- 材質 ----------------
  const ash = ashlarTexture();
  const M = {
    wall: weatherStone(paintRock(new THREE.MeshStandardMaterial({ color: 0x8e8982, roughness: 0.93 }), { tex: ash, scale: 0.5, moss: 0.8, mossFrom: 0.5, wet: 0.4 }), { base: Y }),
    quoin: weatherStone(paintRock(new THREE.MeshStandardMaterial({ color: 0xb2aa9a, roughness: 0.9 }), { tex: ash, scale: 0.9, moss: 0.55, mossFrom: 0.6, wet: 0.3 }), { base: Y, warmCool: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ map: shingleTexture(), roughness: 0.95 }),
    plank: new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.95 }),
    beam: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x5e4c3e, roughness: 0.9 }),
    door: new THREE.MeshStandardMaterial({ map: plankTexture(), color: 0x9a7656, roughness: 0.85 }),
    bark: new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 1 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.42, metalness: 0.85 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.6, metalness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ map: windowTexture(), emissiveMap: windowTexture(), emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.35 }),
    glassDim: new THREE.MeshStandardMaterial({ map: windowTexture(), emissiveMap: windowTexture(), emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.35, color: 0x777777 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x5a3a20, emissive: 0xff9a40, emissiveIntensity: 1.1, roughness: 0.3 }),
    kerb: weatherStone(paintRock(new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.9 }), { tex: ash, scale: 1.2, moss: 0.12, mossFrom: 0.8, wet: 0.2 }), { base: Y, streak: 0 }),
    slit: new THREE.MeshBasicMaterial({ color: 0x0c0b0b }),
    cobble: new THREE.MeshStandardMaterial({ map: cobbleTexture(), roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    cloth: new THREE.MeshStandardMaterial({ map: clothTexture(), color: 0xb07a5a, roughness: 0.95, side: THREE.DoubleSide }),
    paper: new THREE.MeshStandardMaterial({ color: 0xd9ceb2, roughness: 0.95, side: THREE.DoubleSide }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 0.38, metalness: 0.9 }),
    pelt: new THREE.MeshStandardMaterial({ map: noiseTexture(), color: 0x6d6157, roughness: 1, side: THREE.DoubleSide }),
    water: new THREE.MeshStandardMaterial({ color: 0x1a2326, roughness: 0.1, metalness: 0.2 }),
    board: new THREE.MeshStandardMaterial({ map: noticeBoardTexture(), roughness: 0.95 }),
    formation: new THREE.MeshStandardMaterial({ map: formationTexture(), roughness: 0.95 }),
    pane: new THREE.MeshStandardMaterial({ color: 0xb8c8d4, emissive: 0x9fb2c0, emissiveIntensity: 0.4, roughness: 0.3 })
  };
  M.roof.map.repeat.set(1, 1);
  const signMat = (k) => new THREE.MeshStandardMaterial({ map: signTexture(k), roughness: 0.9 });

  // ---------------- 小工具 ----------------
  const beam = (F, mat, a, b, t1 = 0.2, t2 = t1) => {
    const dir = b.clone().sub(a), len = dir.length(); dir.divideScalar(len);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, dir), ONE);
    put(mat, boxG(t1, len, t2, 1.6, 0.4), F.clone().multiply(m));
  };
  const toWorld = (F, x, y, z) => V(x, y, z).applyMatrix4(F);
  const boxCollider = (F, w, d, cx = 0, cz = 0, pad = 0.25) => {
    const a = toWorld(F, cx - w / 2, 0, cz - d / 2), b = toWorld(F, cx + w / 2, 0, cz + d / 2);
    boxes.push({ x0: Math.min(a.x, b.x) - pad, x1: Math.max(a.x, b.x) + pad, z0: Math.min(a.z, b.z) - pad, z1: Math.max(a.z, b.z) + pad });
  };
  const spot = (name, F, x, z, ry) => { const p = toWorld(F, x, 0, z); const fw = V(Math.sin(ry), 0, Math.cos(ry)).transformDirection(F); out.spots[name] = { x: p.x, y: p.y, z: p.z, ry: Math.atan2(fw.x, fw.z) }; };

  function windowAt(F, x, y, z, ry, lit = true, shutters = true) {
    const G = at(F, x, y, z, ry);
    put(M.beam, boxG(1.04, 0.14, 0.16), at(G, 0, 0.62, 0));
    put(M.beam, boxG(1.04, 0.14, 0.16), at(G, 0, -0.62, 0));
    for (const s of [-1, 1]) put(M.beam, boxG(0.14, 1.3, 0.16), at(G, s * 0.5, 0, 0));
    put(M.beam, boxG(0.06, 1.1, 0.06), at(G, 0, 0, 0.03));
    put(lit ? M.glass : M.glassDim, new THREE.PlaneGeometry(0.86, 1.1), at(G, 0, 0, 0.02));
    put(M.quoin, boxG(1.24, 0.1, 0.3), at(G, 0, -0.73, 0.08));
    if (shutters) for (const s of [-1, 1]) put(M.door, boxG(0.46, 1.22, 0.05, 0.77, 0.38), at(G, s * 0.8, 0, 0.12, s * 0.35));
  }
  function wallLantern(F, x, y, z, ry = 0) {
    const G = at(F, x, y, z, ry);
    beam(G, M.iron, V(0, 0.25, -0.05), V(0, 0.25, 0.42), 0.04);
    beam(G, M.iron, V(0, -0.1, -0.05), V(0, 0.25, 0.3), 0.03);
    put(M.lamp, boxG(0.18, 0.26, 0.18), at(G, 0, 0.02, 0.42));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(M.iron, boxG(0.025, 0.3, 0.025), at(G, sx * 0.095, 0.02, 0.42 + sz * 0.095));
    put(M.iron, new THREE.ConeGeometry(0.16, 0.14, 4).rotateY(Math.PI / 4), at(G, 0, 0.22, 0.42));
    put(M.iron, boxG(0.22, 0.03, 0.22), at(G, 0, -0.12, 0.42));
  }
  function door(F, x, zf, y0 = 0.35, w = 1.2, h = 2.3) {
    for (const s of [-1, 1]) put(M.beam, boxG(0.22, h + 0.15, 0.24, 1.6, 0.4), at(F, x + s * (w / 2 + 0.11), y0 + (h + 0.15) / 2, zf + 0.06));
    put(M.beam, boxG(w + 0.66, 0.28, 0.28, 1.6, 0.4), at(F, x, y0 + h + 0.2, zf + 0.07));
    put(M.door, boxG(w, h, 0.1, 0.77, 0.38), at(F, x, y0 + h / 2, zf - 0.01));
    for (const yy of [0.5, h - 0.45]) put(M.iron, boxG(w * 0.86, 0.07, 0.03), at(F, x - 0.04, y0 + yy, zf + 0.055));
    put(M.iron, new THREE.TorusGeometry(0.07, 0.014, 6, 12), at(F, x + w * 0.32, y0 + h * 0.48, zf + 0.07));
    put(M.quoin, boxG(w + 0.7, 0.24, 0.8), at(F, x, 0.12, zf + 0.4));
  }
  function roof(F, w, d, top, pitch = 0.72, ov = 0.55) {
    const half = d / 2 + 0.2, rise = half * Math.tan(pitch), ridgeY = top + rise;
    const ez = half + ov, eaveY = top - ov * Math.tan(pitch);
    const len = Math.hypot(ez, ridgeY - eaveY), W = w + 2 * ov;
    for (const s of [-1, 1]) put(M.roof, boxG(W, 0.16, len + 0.12, 0.5, 0.5), at(F, 0, (eaveY + ridgeY) / 2 + 0.1, s * ez / 2, 0, s * pitch, 0));
    const sh = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
    const gable = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }); gable.rotateY(Math.PI / 2);
    { const uv = gable.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.77, uv.getY(i) * 0.38); }
    put(M.plank, gable, at(F, -w / 2 - 0.05, top, 0)); put(M.plank, gable, at(F, w / 2 - 0.15, top, 0));
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - 0.06);
      for (const s of [-1, 1]) {
        const a = V(x, eaveY + 0.2, s * ez), b = V(x, ridgeY + 0.2, 0);
        beam(F, M.beam, a, b, 0.1, 0.3);
        const dir = b.clone().sub(a).normalize();   // 交叉的山牆角板（越過屋脊向上）
        beam(F, M.beam, b.clone().addScaledVector(dir, -0.3), b.clone().addScaledVector(dir, 0.85), 0.1, 0.26);
      }
    }
    put(M.beam, boxG(W, 0.2, 0.36, 0.4, 1.6), at(F, 0, ridgeY + 0.16, 0));
    return ridgeY;
  }
  function chimney(F, x, z, topY, s = 1, y0 = 0) {
    put(M.wall, boxG(1.0 * s, topY - y0, 1.0 * s), at(F, x, (topY + y0) / 2, z));
    put(M.quoin, boxG(1.24 * s, 0.18, 1.24 * s), at(F, x, topY + 0.09, z));
    put(M.slit, boxG(0.5 * s, 0.05, 0.5 * s), at(F, x, topY + 0.2, z));
    for (const sx of [-1, 1]) put(M.quoin, boxG(0.16, 0.3, 0.16), at(F, x + sx * 0.4 * s, topY + 0.32, z));
    out.smoke.push({ p: toWorld(F, x, topY + 0.4, z), rate: 0.6 });
  }
  function timberUpper(F, W, D, y0, h) {
    put(M.plank, boxG(W, h, D, 0.77, 0.38), at(F, 0, y0 + h / 2, 0));
    const faces = [[0, D / 2, 1, 0, W], [0, -D / 2, 1, 0, W], [W / 2, 0, 0, 1, D], [-W / 2, 0, 0, 1, D]];
    for (const [cx, cz, tx, tz, L] of faces) {
      const nx = Math.sign(cx), nz = Math.sign(cz), o = 0.07;
      const P = (s, y) => V(cx + tx * s + nx * o, y, cz + tz * s + nz * o);
      const n = Math.max(2, Math.round(L / 1.8));
      const sAt = (i) => -L / 2 + 0.1 + (L - 0.2) * i / n;
      for (let i = 0; i <= n; i++) beam(F, M.beam, P(sAt(i), y0), P(sAt(i), y0 + h), 0.2, 0.2);
      beam(F, M.beam, P(-L / 2, y0 + 0.1), P(L / 2, y0 + 0.1), 0.22, 0.22);
      beam(F, M.beam, P(-L / 2, y0 + h - 0.1), P(L / 2, y0 + h - 0.1), 0.22, 0.22);
      beam(F, M.beam, P(sAt(0), y0 + 0.2), P(sAt(1), y0 + h - 0.2), 0.16, 0.16);
      beam(F, M.beam, P(sAt(n), y0 + 0.2), P(sAt(n - 1), y0 + h - 0.2), 0.16, 0.16);
    }
    // 樓板外凸的托樑頭
    for (let s = -W / 2 + 0.5; s < W / 2; s += 0.9) put(M.beam, boxG(0.18, 0.18, 0.5), at(F, s, y0 - 0.05, D / 2 - 0.12));
  }
  /** 民宅／店舖：石砌底層（角石、腰線）＋可選木構上層（外凸、斜撐）＋木瓦人字屋頂（交叉角板）＋窗、門、煙囪。 */
  function house(F, o) {
    const { w, d, h1 = 3.2, h2 = 0, pitch = 0.72, ov = 0.55, doorX = 0, chim = [], sign = null, lit = 0.7, upperStone = false, skip = null, hollow = false } = o;
    // 可進入的屋子（hollow）：牆改成四面 0.45 m 厚的殼、正面留門洞，室內有木地板與天花；碰撞改成每面牆各一個方塊
    const TW = 0.45, GAP = 1.6, ix = w / 2 - TW, iz = d / 2 - TW;
    const seg = (mat, x0, x1, z0, z1, y0, y1, su = 1) => put(mat, boxG(x1 - x0, y1 - y0, z1 - z0, su), at(F, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    const segCol = (x0, x1, z0, z1, pad = 0.2) => boxCollider(F, x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, pad);
    if (!hollow) {
      put(M.wall, boxG(w + 0.5, 0.7, d + 0.5), at(F, 0, 0, 0));
      put(M.wall, boxG(w, h1, d), at(F, 0, 0.35 + h1 / 2, 0));
    } else {
      const X = w / 2 + 0.25, Z = d / 2 + 0.25, g0 = doorX - GAP / 2, g1 = doorX + GAP / 2, yT = 0.35 + h1, DH = 2.62;
      for (const [x0, x1, z0, z1, y0, y1] of [
        [-X, X, -Z, -iz, -0.35, 0.35], [-X, -ix, -iz, iz, -0.35, 0.35], [ix, X, -iz, iz, -0.35, 0.35], [-X, g0, iz, Z, -0.35, 0.35], [g1, X, iz, Z, -0.35, 0.35],
        [-w / 2, w / 2, -d / 2, -iz, 0.35, yT], [-w / 2, -ix, -iz, iz, 0.35, yT], [ix, w / 2, -iz, iz, 0.35, yT],
        [-w / 2, g0, iz, d / 2, 0.35, yT], [g1, w / 2, iz, d / 2, 0.35, yT], [g0, g1, iz, d / 2, DH, yT]
      ]) seg(M.wall, x0, x1, z0, z1, y0, y1);
      seg(M.plank, -ix, ix, -iz, iz, -0.05, 0.05);                       // 木地板（頂面 5 cm）
      seg(M.plank, g0, g1, iz, Z, -0.05, 0.05);
      seg(M.plank, -ix, ix, -iz, iz, yT - 0.12, yT - 0.08);               // 天花板與橫樑
      for (let x = -ix + 0.9; x < ix; x += 1.7) seg(M.beam, x - 0.11, x + 0.11, -iz, iz, yT - 0.36, yT - 0.12);
      seg(M.beam, -ix, ix, -0.12, 0.12, yT - 0.42, yT - 0.2);
      // 內牆下半的護牆板
      for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.04], [-ix, -ix + 0.04, -iz, iz], [ix - 0.04, ix, -iz, iz], [-ix, g0, iz - 0.04, iz], [g1, ix, iz - 0.04, iz]]) seg(M.plank, x0, x1, z0, z1, 0.05, 1.05, 1);
      for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.07], [-ix, -ix + 0.07, -iz, iz], [ix - 0.07, ix, -iz, iz], [-ix, g0, iz - 0.07, iz], [g1, ix, iz - 0.07, iz]]) seg(M.beam, x0, x1, z0, z1, 1.03, 1.11);
      // 碰撞：四面牆（門洞另由可開關的門板方塊擋住）
      segCol(-X, X, -Z, -iz); segCol(-X, -ix, -iz, iz); segCol(ix, X, -iz, iz); segCol(-X, g0, iz, Z); segCol(g1, X, iz, Z);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0.6; y < 0.35 + h1 - 0.2; y += 0.44, k++) {
      const a = k % 2 ? 0.42 : 0.66, b = k % 2 ? 0.66 : 0.42;
      put(M.quoin, boxG(a, 0.4, b), at(F, sx * (w / 2 - a / 2 + 0.04), y, sz * (d / 2 - b / 2 + 0.04)));
    }
    put(M.quoin, boxG(w + 0.24, 0.2, d + 0.24), at(F, 0, 0.35 + h1, 0));
    let top = 0.35 + h1 + 0.1;
    const W2 = w + 0.3, D2 = d + 0.3;
    if (h2 > 0) {
      if (upperStone) put(M.wall, boxG(w, h2, d), at(F, 0, top + h2 / 2, 0));
      else timberUpper(F, W2, D2, top, h2);
      top += h2;
    }
    const ridgeY = roof(F, h2 > 0 && !upperStone ? W2 : w, h2 > 0 && !upperStone ? D2 : d, top, pitch, ov);
    // 門與窗
    let doorInfo = null;
    if (!hollow) door(F, doorX, d / 2);
    else {
      // 門框（外側）＋可開關的門板（鉸鏈在左側、向內開）
      const zf = d / 2, DH = 2.62;
      for (const s of [-1, 1]) put(M.beam, boxG(0.22, DH + 0.1, 0.26, 1.6, 0.4), at(F, doorX + s * (GAP / 2 + 0.1), (DH + 0.1) / 2, zf + 0.06));
      put(M.beam, boxG(GAP + 0.66, 0.28, 0.3), at(F, doorX, DH + 0.12, zf + 0.07));
      put(M.quoin, boxG(GAP + 0.6, 0.08, 0.8), at(F, doorX, 0.04, zf + 0.4));
      const hinge = new THREE.Group(); at(F, doorX - GAP / 2 + 0.03, 0.05, iz + TW * 0.45).decompose(hinge.position, hinge.quaternion, hinge.scale);
      const leaf = new THREE.Group(); hinge.add(leaf);
      const LW = GAP - 0.06, LH = DH - 0.08;
      const slab = new THREE.Mesh(boxG(LW, LH, 0.08, 0.77, 0.38), M.door); slab.position.set(LW / 2, LH / 2, 0); leaf.add(slab);
      for (const yy of [0.45, LH - 0.45, LH / 2]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(boxG(LW * 0.86, 0.07, 0.02), M.iron); b.position.set(LW * 0.45, yy, sz * 0.05); leaf.add(b); }
      for (const sz of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12), M.iron); r.position.set(LW - 0.22, LH * 0.47, sz * 0.07); leaf.add(r); }
      leaf.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      scene.add(hinge);
      const a = toWorld(F, doorX - GAP / 2, 0, iz - 0.05), b = toWorld(F, doorX + GAP / 2, 0, d / 2 + 0.05);
      const col = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z) - 0.15, z1: Math.max(a.z, b.z) + 0.15, off: false };
      boxes.push(col);
      doorInfo = { leaf, col, pos: toWorld(F, doorX, 1.2, zf), outside: toWorld(F, doorX, 0, zf + 1.2), inside: toWorld(F, doorX, 0, iz - 1.2) };
    }
    wallLantern(F, doorX + 1.15, 2.35, d / 2);
    const yG = 0.35 + h1 * 0.55;
    for (let x = -w / 2 + 1.3; x <= w / 2 - 1.2; x += 2.3) if (Math.abs(x - doorX) > 1.6 && !(skip && x > skip[0] && x < skip[1])) windowAt(F, x, yG, d / 2 + 0.02, 0, rand() < lit);
    for (const s of [-1, 1]) windowAt(F, s * (w / 2 + 0.02), yG, 0, s * Math.PI / 2, rand() < lit * 0.6, false);
    if (hollow) {                                             // 室內那一側的窗：透白天光的窗格＋木框
      const inWin = (x, z, ry) => {
        const G = at(F, x, yG, z, ry);
        put(M.pane, new THREE.PlaneGeometry(0.86, 1.1), G);
        for (const s of [-1, 1]) { put(M.beam, boxG(1.04, 0.12, 0.1), at(G, 0, s * 0.6, 0.03)); put(M.beam, boxG(0.12, 1.3, 0.1), at(G, s * 0.49, 0, 0.03)); }
        put(M.beam, boxG(0.05, 1.1, 0.04), at(G, 0, 0, 0.02)); put(M.beam, boxG(0.86, 0.05, 0.04), at(G, 0, 0.05, 0.02));
        put(M.beam, boxG(1.1, 0.06, 0.22), at(G, 0, -0.62, 0.1));
      };
      for (let x = -w / 2 + 1.3; x <= w / 2 - 1.2; x += 2.3) if (Math.abs(x - doorX) > 1.6 && !(skip && x > skip[0] && x < skip[1])) inWin(x, iz - 0.01, Math.PI);
      for (const s of [-1, 1]) inWin(s * (ix - 0.01), 0, -s * Math.PI / 2);
    }
    if (h2 > 0) {
      const zf = (upperStone ? d / 2 : D2 / 2) + 0.1, yU = top - h2 * 0.5;
      const n = Math.max(1, Math.floor(w / 2.6));
      for (let i = 0; i < n; i++) windowAt(F, -w / 2 + (w / n) * (i + 0.5), yU, zf, 0, rand() < lit, rand() < 0.5);
      windowAt(F, 0, yU, -zf, Math.PI, rand() < lit * 0.5, false);
    }
    for (const c of chim) chimney(F, c * (w / 2 - 0.9), -d / 4, ridgeY + 1.3);
    if (sign) {
      const sx = doorX - 1.6, zf = d / 2;
      beam(F, M.iron, V(sx, 3.0, zf - 0.05), V(sx, 3.0, zf + 1.35), 0.06);
      beam(F, M.iron, V(sx, 2.4, zf), V(sx, 3.0, zf + 0.9), 0.04);
      const G = at(F, sx, 2.5, zf + 0.95, Math.PI / 2);
      put(signMat(sign), boxG(1.3, 0.62, 0.06), G);
      for (const s of [-1, 1]) beam(F, M.iron, V(sx, 2.81, zf + 0.95 + s * 0.5), V(sx, 3.0, zf + 0.95 + s * 0.5), 0.02);
    }
    if (!hollow) boxCollider(F, w + 0.5, d + 0.5);
    // 門外一步的位置：NPC 夜裡回家、暴風雨時躲雨就走到這裡、進門（消失）
    if (!hollow) { const p = toWorld(F, doorX, 0, d / 2 + 1.1), q = toWorld(F, doorX, 0, d / 2 + 3); out.doors.push({ x: p.x, z: p.z, ry: Math.atan2(p.x - q.x, p.z - q.z), sign }); }
    return { top, ridgeY, door: doorInfo, ix, iz, ceil: 0.35 + h1 - 0.42 };
  }
  function barrel(x, z, s = 1, lying = false) {
    const g = new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.9 * s, 14, 4, false);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.12 * Math.cos(p.getY(i) / (0.45 * s) * Math.PI / 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 0.5); }
    const F = lying ? T(x, Y + 0.37 * s, z, rand() * 6, 0, Math.PI / 2) : T(x, Y + 0.45 * s, z, rand() * 6);
    put(M.beam, g, F);
    for (const yy of [-0.3, 0.3]) put(M.iron, new THREE.TorusGeometry(0.37 * s, 0.018, 5, 20).rotateX(Math.PI / 2), at(F, 0, yy * s, 0));
    colliders.push({ x, z, r: 0.5 * s });
  }
  function crate(x, z, s = 0.7, ry = 0, y0 = 0) {
    const F = T(x, Y + y0 + s / 2, z, ry);
    put(M.door, boxG(s, s, s, 0.77, 0.38), F);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      put(M.beam, boxG(0.07, s + 0.02, 0.07), at(F, a * s / 2, 0, b * s / 2));
      put(M.beam, boxG(s + 0.02, 0.07, 0.07), at(F, 0, a * s / 2, b * s / 2));
      put(M.beam, boxG(0.07, 0.07, s + 0.02), at(F, a * s / 2, b * s / 2, 0));
    }
    if (y0 === 0) colliders.push({ x, z, r: s * 0.75 });
  }
  function woodpile(F, n = 14) {
    const log = new THREE.CylinderGeometry(0.11, 0.11, 0.9, 7).rotateX(Math.PI / 2);
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 5), k = i % 5; put(M.bark, log, at(F, (k - 2) * 0.23 + (row % 2) * 0.11, 0.12 + row * 0.2, (rand() - 0.5) * 0.1)); }
  }

  // ================= 城牆（黑岩砌石、外側扶壁、雉堞、射口） =================
  const { x0, x1, z0, z1 } = town;
  const ZC = 200;   // 擴建前的南牆線：舊城核心（狼燈亭、南側民宅）以它定位，擴建後原地不動
  const WH = 5.8, WT = 1.8;
  function wallSeg(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const F = T(mx, Y, mz, ry);
    const lz = V(Math.sin(ry), 0, Math.cos(ry));
    const os = lz.x * (mx - (x0 + x1) / 2) + lz.z * (mz - (z0 + z1) / 2) > 0 ? 1 : -1;     // 外側
    put(M.wall, boxG(L, WH, WT), at(F, 0, WH / 2 - 0.4, 0));
    put(M.wall, boxG(L, 1.0, WT + 0.7), at(F, 0, 0.1, os * 0.2));
    put(M.quoin, boxG(L, 0.24, WT + 0.2), at(F, 0, WH - 0.4 + 0.12, 0));
    for (let x = -L / 2 + 0.7; x < L / 2 - 0.5; x += 1.5) put(M.quoin, boxG(0.85, 0.95, 0.5), at(F, x, WH - 0.4 + 0.24 + 0.47, os * (WT / 2 - 0.25)));
    for (let x = -L / 2 + 0.6; x < L / 2 - 0.3; x += 0.9) put(M.wall, boxG(0.9, 0.5, 0.35), at(F, x + 0.45, WH - 0.4 + 0.24 + 0.25, -os * (WT / 2 - 0.18)));
    for (let x = -L / 2 + 4; x < L / 2 - 2; x += 8) {
      put(M.wall, boxG(1.1, 4.4, 1.0), at(F, x, 1.8, os * (WT / 2 + 0.45)));
      put(M.quoin, boxG(1.2, 0.3, 1.35), at(F, x, 4.05, os * (WT / 2 + 0.35), 0, os * 0.55, 0));
    }
    for (let x = -L / 2 + 2; x < L / 2 - 1; x += 4) put(M.slit, boxG(0.14, 0.85, 0.06), at(F, x, 3.6, os * (WT / 2 + 0.01)));
    boxes.push({ x0: Math.min(ax, bx) - (dz ? WT / 2 + 0.3 : 0), x1: Math.max(ax, bx) + (dz ? WT / 2 + 0.3 : 0), z0: Math.min(az, bz) - (dx ? WT / 2 + 0.3 : 0), z1: Math.max(az, bz) + (dx ? WT / 2 + 0.3 : 0) });
  }
  const gx = 2.9;
  wallSeg(x0, z0, -gx - 3.4, z0); wallSeg(gx + 3.4, z0, x1 - 3.4, z0);
  wallSeg(x0, z1, x1, z1); wallSeg(x0, z0, x0, z1); wallSeg(x1, z0 + 3.4, x1, z1);

  // ---- 三座圓角塔（西北、西南、東南） ----
  function roundTower(x, z) {
    const F = T(x, Y, z);
    const body = new THREE.CylinderGeometry(3.1, 3.4, 9.4, 18, 1);
    put(M.wall, body, at(F, 0, 4.3, 0));
    put(M.quoin, new THREE.CylinderGeometry(3.45, 3.3, 0.5, 18), at(F, 0, 8.9, 0));
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; put(M.quoin, boxG(0.9, 0.9, 0.5), at(F, Math.cos(a) * 3.2, 9.55, Math.sin(a) * 3.2, -a + Math.PI / 2)); }
    const cone = new THREE.ConeGeometry(4.1, 4.6, 18, 3, true); { const uv = cone.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 2.6); }
    put(M.roof, cone, at(F, 0, 9.9 + 2.3, 0));
    put(M.iron, new THREE.ConeGeometry(0.08, 1.2, 6), at(F, 0, 9.9 + 4.6 + 0.5, 0));
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; put(M.slit, boxG(0.16, 0.9, 0.08), at(F, Math.cos(a) * 3.28, 5.5, Math.sin(a) * 3.28, -a + Math.PI / 2)); }
    colliders.push({ x, z, r: 3.9 });
  }
  roundTower(x0, z0); roundTower(x0, z1); roundTower(x1, z1);

  // ================= 城門：雙塔、門樓、拱石框、鉚接鋼閘（升起）、鋼索絞盤 =================
  {
    const F = T(0, Y, z0);
    for (const s of [-1, 1]) {
      const cx = s * (gx + 1.8);
      put(M.wall, boxG(3.6, 10.4, 4.6), at(F, cx, 4.8, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0.6; y < 9.6; y += 0.46, k++) { const a = k % 2 ? 0.4 : 0.64, b = k % 2 ? 0.64 : 0.4; put(M.quoin, boxG(a, 0.42, b), at(F, cx + sx * (1.8 - a / 2 + 0.04), y, sz * (2.3 - b / 2 + 0.04))); }
      put(M.quoin, boxG(4.0, 0.4, 5.0), at(F, cx, 10.0, 0));
      for (const [mx, mz] of [[-1.5, -2.2], [0, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2], [-1.7, 0], [1.7, 0]]) put(M.quoin, boxG(0.8, 0.9, 0.55), at(F, cx + mx, 10.65, mz, Math.abs(mz) < 0.1 ? Math.PI / 2 : 0));
      put(M.slit, boxG(0.16, 1.0, 0.06), at(F, cx, 6.5, -2.32));
      put(M.slit, boxG(0.16, 1.0, 0.06), at(F, cx, 3.2, -2.32));
      boxes.push({ x0: cx - 2.1, x1: cx + 2.1, z0: z0 - 2.6, z1: z0 + 2.6 });
      wallLantern(F, s * (gx + 0.15), 3.4, -2.3, Math.PI + s * 0.0);
    }
    // 門樓
    put(M.wall, boxG(2 * gx + 0.2, 3.9, 3.4), at(F, 0, 5.4 + 1.95, 0));
    for (let x = -gx + 0.4; x < gx; x += 1.45) put(M.quoin, boxG(0.8, 0.85, 0.5), at(F, x + 0.3, 9.75, -1.5));
    // 拱石框（外側）：左右門框石塊交錯、上方楔石
    for (const s of [-1, 1]) for (let k = 0, y = 0.4; y < 5.2; y += 0.55, k++) put(M.quoin, boxG(k % 2 ? 0.5 : 0.8, 0.5, 0.5), at(F, s * (gx + (k % 2 ? 0.05 : 0.2)), y, -2.4));
    for (let k = -4; k <= 4; k++) put(M.quoin, boxG(0.62, 0.9 + (k === 0 ? 0.35 : 0), 0.55), at(F, k * 0.66, 5.75 + (k === 0 ? 0.17 : 0), -2.4, 0, 0, k * 0.04));
    put(M.beam, boxG(2 * gx, 0.4, 2.0, 0.4, 1.6), at(F, 0, 5.35, 0.4));
    // 鋼閘：鉚接鋼條格柵，升起約 4 m，底部鐵刺露在門洞上緣
    const gy = 3.6;
    for (let x = -2.4; x <= 2.41; x += 0.6) { put(M.iron, boxG(0.12, 4.6, 0.12), at(F, x, gy + 2.3, -0.6)); put(M.iron, new THREE.ConeGeometry(0.075, 0.34, 4).rotateX(Math.PI), at(F, x, gy - 0.17, -0.6)); }
    for (const yy of [0.3, 1.3, 2.3, 3.3]) {
      put(M.iron, boxG(5.0, 0.16, 0.2), at(F, 0, gy + yy, -0.6));
      for (let x = -2.4; x <= 2.41; x += 0.6) for (const s of [-1, 1]) put(M.rust, new THREE.CylinderGeometry(0.035, 0.04, 0.05, 6).rotateX(Math.PI / 2), at(F, x, gy + yy, -0.6 + s * 0.12));
    }
    // 絞盤（城內西側）：A 字木架、捲著鋼索的鼓輪、大轉輪、棘輪；鋼索拉到塔壁滑輪再進門樓
    const W = T(-8.2, Y, z0 + 4.2, 0.0);
    for (const s of [-1, 1]) { beam(W, M.beam, V(s * 0.95, 0, -0.6), V(s * 0.95, 1.55, 0), 0.2); beam(W, M.beam, V(s * 0.95, 0, 0.6), V(s * 0.95, 1.55, 0), 0.2); beam(W, M.beam, V(s * 0.95, 0.1, -0.7), V(s * 0.95, 0.1, 0.7), 0.18); }
    put(M.beam, new THREE.CylinderGeometry(0.3, 0.3, 1.7, 16).rotateZ(Math.PI / 2), at(W, 0, 1.3, 0));
    for (let k = 0; k < 9; k++) put(M.iron, new THREE.TorusGeometry(0.33, 0.028, 5, 18).rotateY(Math.PI / 2), at(W, -0.66 + k * 0.165, 1.3, 0));
    const wheel = at(W, -1.25, 1.3, 0);
    put(M.beam, new THREE.TorusGeometry(0.95, 0.06, 6, 24).rotateY(Math.PI / 2), wheel);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; beam(wheel, M.beam, V(0, 0, 0), V(0, Math.sin(a) * 0.93, Math.cos(a) * 0.93), 0.07); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; beam(wheel, M.beam, V(0, Math.sin(a) * 0.95, Math.cos(a) * 0.95), V(-0.35, Math.sin(a) * 1.05, Math.cos(a) * 1.05), 0.05); }
    put(M.iron, new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12).rotateZ(Math.PI / 2), at(W, 1.0, 1.3, 0));
    beam(W, M.iron, V(1.05, 1.3, 0.25), V(1.05, 0.9, 0.55), 0.05);
    const pul = V(-gx - 0.6, 6.6, z0 + 2.35);
    const cable = [V(-8.2, Y + 1.62, z0 + 4.2), V(-gx - 0.6, Y + 6.3, z0 + 2.4)];
    const cg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([cable[0], cable[0].clone().lerp(cable[1], 0.5).add(V(0, -0.25, 0)), cable[1]]), 16, 0.03, 5);
    put(M.iron, cg, new THREE.Matrix4());
    put(M.iron, new THREE.TorusGeometry(0.22, 0.05, 6, 16), T(pul.x, Y + pul.y, pul.z, Math.PI / 2 - 0.5));
    beam(new THREE.Matrix4(), M.iron, V(pul.x, Y + pul.y + 0.22, pul.z), V(pul.x + 3.5, Y + 6.0, z0 + 1.0), 0.03);
    colliders.push({ x: -8.2, z: z0 + 4.2, r: 1.5 });
  }

  // ================= 風旗塔（城牆東北角）：方塔、托臂、木造鐘樓、三口鐘、塔頂鐵旗桿（風旗＋黑旗） =================
  {
    const tx = x1 - 2.0, tz = z0 + 2.0;
    const F = T(tx, Y, tz);
    const S = 7.2, H = 15;
    put(M.wall, boxG(S + 0.8, 1.0, S + 0.8), at(F, 0, 0.1, 0));
    put(M.wall, boxG(S, H, S), at(F, 0, H / 2 - 0.4, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0.7; y < H - 0.8; y += 0.46, k++) { const a = k % 2 ? 0.44 : 0.7, b = k % 2 ? 0.7 : 0.44; put(M.quoin, boxG(a, 0.42, b), at(F, sx * (S / 2 - a / 2 + 0.05), y, sz * (S / 2 - b / 2 + 0.05))); }
    for (const yy of [5.2, 10.2]) put(M.quoin, boxG(S + 0.3, 0.24, S + 0.3), at(F, 0, yy, 0));
    // 托臂與外挑的石台
    for (let k = -3; k <= 3; k++) for (const [rx, rz, ry] of [[k * 1.0, S / 2 + 0.25, 0], [k * 1.0, -S / 2 - 0.25, 0], [S / 2 + 0.25, k * 1.0, Math.PI / 2], [-S / 2 - 0.25, k * 1.0, Math.PI / 2]]) put(M.quoin, boxG(0.4, 0.6, 0.5), at(F, rx, H - 0.9, rz, ry));
    put(M.quoin, boxG(S + 1.2, 0.45, S + 1.2), at(F, 0, H - 0.4, 0));
    for (const [sx, sz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (const yy of [3.5, 7.5, 12]) put(M.slit, boxG(sz ? 0.16 : 0.07, 1.0, sz ? 0.07 : 0.16), at(F, sx * (S / 2 + 0.01), yy, sz * (S / 2 + 0.01)));
    // 門（西面）與門邊燈
    const D = at(F, -S / 2, 0, 0, -Math.PI / 2);
    door(D, 0, 0, 0.6, 1.3, 2.5);
    wallLantern(D, 1.3, 2.9, 0);
    // 鐘樓：四角柱、欄杆、斜撐
    const by = H - 0.17, ph = 3.6, P = S / 2 + 0.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      beam(F, M.beam, V(sx * P, by, sz * P), V(sx * P, by + ph, sz * P), 0.38);
      beam(F, M.beam, V(sx * P, by + ph - 0.9, sz * P), V(sx * (P - 1.0), by + ph - 0.05, sz * P), 0.18);
      beam(F, M.beam, V(sx * P, by + ph - 0.9, sz * P), V(sx * P, by + ph - 0.05, sz * (P - 1.0)), 0.18);
    }
    for (const yy of [by + 1.0, by + ph]) for (const [a, b] of [[V(-P, yy, -P), V(P, yy, -P)], [V(P, yy, -P), V(P, yy, P)], [V(P, yy, P), V(-P, yy, P)], [V(-P, yy, P), V(-P, yy, -P)]]) beam(F, M.beam, a, b, 0.22);
    for (let k = -3; k <= 3; k++) for (const [a, b] of [[V(k, by, -P), V(k, by + 1.0, -P)], [V(k, by, P), V(k, by + 1.0, P)], [V(-P, by, k), V(-P, by + 1.0, k)], [V(P, by, k), V(P, by + 1.0, k)]]) beam(F, M.beam, a, b, 0.09);
    beam(F, M.beam, V(-P, by + ph - 0.55, 0), V(P, by + ph - 0.55, 0), 0.32);
    // 金字塔屋頂
    const pr = new THREE.ConeGeometry(P * Math.SQRT2 + 1.0, 3.4, 4, 2, true); pr.rotateY(Math.PI / 4);
    { const uv = pr.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 2.6); }
    put(M.roof, pr, at(F, 0, by + ph + 1.55, 0));
    const roofTop = by + ph + 3.25;
    // 三口鐘（各自擺動）
    const bellGeo = new THREE.LatheGeometry([[0.0, 0.7], [0.12, 0.69], [0.2, 0.64], [0.24, 0.5], [0.26, 0.32], [0.3, 0.16], [0.38, 0.05], [0.46, -0.02], [0.44, -0.06], [0.34, -0.02], [0.26, 0.1], [0.2, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    bellGeo.computeVertexNormals();
    [-1.7, 0, 1.7].forEach((bx, i) => {
      const s = i === 1 ? 1.25 : 0.95;
      const g = new THREE.Group(); g.position.copy(toWorld(F, bx, by + ph - 0.75, 0)); scene.add(g);
      const bell = new THREE.Mesh(bellGeo, M.bronze); bell.scale.setScalar(s); bell.position.y = -0.72 * s; bell.castShadow = true; g.add(bell);
      const yoke = new THREE.Mesh(boxG(0.5 * s, 0.16, 0.22), M.iron); yoke.position.y = -0.05; g.add(yoke);
      const clap = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 8, 6), M.iron); clap.position.y = -0.62 * s; g.add(clap);
      out.bells.push({ g, clap, phase: i * 0.9, amp: 0 });
    });
    // 塔頂鐵旗桿
    const pole = { x: tx, y: Y + roofTop - 0.4, z: tz, h: 7.2 };
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, pole.h, 10), M.iron); pm.position.set(tx, pole.y + pole.h / 2, tz); pm.castShadow = true; scene.add(pm);
    for (let k = 0.4; k < pole.h - 0.3; k += 1.1) put(M.iron, new THREE.TorusGeometry(0.11 - k * 0.006, 0.022, 6, 14).rotateX(Math.PI / 2), T(tx, pole.y + k, tz));
    put(M.iron, new THREE.SphereGeometry(0.13, 10, 8), T(tx, pole.y + pole.h + 0.05, tz));
    put(M.iron, new THREE.ConeGeometry(0.05, 0.5, 6), T(tx, pole.y + pole.h + 0.4, tz));
    out.windFlags.push(makeFlag(scene, pole, pole.h - 0.15, 'wind', 2.4, 1.35));
    out.blackFlags.push({ flag: makeFlag(scene, pole, 1.2, 'black', 2.0, 1.25), pole, lo: 1.2, hi: pole.h - 1.7, hoist: 0 });
    put(M.iron, new THREE.TorusGeometry(0.1, 0.03, 6, 12), T(tx + 0.12, pole.y + pole.h - 0.1, tz, Math.PI / 2));
    boxes.push({ x0: tx - S / 2 - 0.7, x1: tx + S / 2 + 0.7, z0: tz - S / 2 - 0.7, z1: tz + S / 2 + 0.7 });
    spot('solvi', D, 0.9, 1.5, Math.PI);
    out.spots.solvi.ry = -Math.PI / 2 - 0.4;
    out.solviBook = toWorld(D, 0.9, 1.1, 1.5);
  }

  // ================= 街道與轉移門廣場 =================
  const PZ = town.plaza;
  {
    const disc = new THREE.CircleGeometry(13, 56); disc.rotateX(-Math.PI / 2);
    { const uv = disc.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 11, uv.getY(i) * 11); }
    put(M.cobble, disc, T(PZ[0], Y + 0.03, PZ[1]));
    const strip = (cx, cz, w, l, ry) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.4, uv.getY(i) * l / 2.4); put(M.cobble, g, T(cx, Y + 0.025, cz, ry)); };
    strip(0, (z0 + PZ[1] - 12) / 2 - 0.5, 5.4, PZ[1] - 12 - z0 + 2, 0);
    strip(0, PZ[1] + 15.5, 4.2, 7, 0);
    strip(-17.5, PZ[1] + 2, 3.6, 10, Math.PI / 2);
    strip(17.5, PZ[1] + 2, 3.6, 10, Math.PI / 2);
    for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2; put(M.kerb, boxG(1.05, 0.22, 0.32), T(PZ[0] + Math.cos(a) * 13.1, Y + 0.05, PZ[1] + Math.sin(a) * 13.1, -a + Math.PI / 2)); }
  }
  // 廣場中央的鐵製風向旗桿（旗面方向＝全層風向）
  {
    const cx = PZ[0], cz = PZ[1] - 4;
    [[1.9, 2.0, 0.32], [1.45, 1.55, 0.32], [1.0, 1.1, 0.34]].reduce((y, [r1, r2, h]) => { put(M.quoin, new THREE.CylinderGeometry(r1, r2, h, 8), T(cx, Y + y + h / 2, cz, Math.PI / 8)); return y + h; }, 0);
    const base = 0.98;
    const pole = { x: cx, y: Y + base, z: cz, h: 11.5 };
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, pole.h, 12), M.iron); pm.position.set(cx, pole.y + pole.h / 2, cz); pm.castShadow = true; scene.add(pm);
    for (let k = 0.3; k < pole.h - 0.4; k += 1.4) put(M.iron, new THREE.TorusGeometry(0.15 - k * 0.006, 0.026, 6, 16).rotateX(Math.PI / 2), T(cx, pole.y + k, cz));
    put(M.rust, new THREE.CylinderGeometry(0.25, 0.3, 0.5, 8), T(cx, pole.y + 0.25, cz));
    const vane = new THREE.Group(); vane.position.set(cx, pole.y + pole.h + 0.1, cz); scene.add(vane);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 5).rotateZ(Math.PI / 2), M.iron); vane.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4).rotateZ(-Math.PI / 2), M.iron); head.position.x = 0.85; vane.add(head);
    const tail = new THREE.Mesh(boxG(0.42, 0.3, 0.015), M.iron); tail.position.x = -0.62; vane.add(tail);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.iron); ball.position.y = -0.06; vane.add(ball);
    // 四向指標
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; put(M.iron, boxG(0.9, 0.03, 0.03), T(cx + Math.cos(a) * 0.45, pole.y + pole.h - 0.3, cz + Math.sin(a) * 0.45, -a)); }
    out.windFlags.push(makeFlag(scene, pole, pole.h - 0.5, 'wind', 2.6, 1.5));
    anim.push((t, ctx) => { if (!ctx.windFrom) return; const target = Math.atan2(-ctx.windFrom[1], ctx.windFrom[0]); let d = target - vane.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); vane.rotation.y += d * Math.min(1, (ctx.dt || 0.016) * 2); });
    colliders.push({ x: cx, z: cz, r: 0.45 });                 // 只擋旗桿；三層石台走得上去
    out.pads.push({ x: cx, z: cz, y: Y, tiers: [[2.0 * 0.95, 0.32], [1.55 * 0.95, 0.64], [1.1 * 0.95, 0.98]] });   // 八角形取略小的半徑
  }
  // 轉移門：三層石台、石環、鐵內環與鉚釘、漩渦光面、頂端的藍色水晶與符文石
  {
    const cx = PZ[0], cz = PZ[1] + 6.5;
    const F = T(cx, Y, cz);
    [[3.7, 3.9, 0.3], [3.15, 3.3, 0.3], [2.6, 2.75, 0.32]].reduce((y, [r1, r2, h]) => { put(M.quoin, new THREE.CylinderGeometry(r1, r2, h, 12), at(F, 0, y + h / 2, 0, Math.PI / 12)); return y + h; }, 0);
    const R = 2.35, ry0 = 0.92 + R + 0.15;
    put(M.quoin, new THREE.TorusGeometry(R, 0.36, 6, 40), at(F, 0, ry0, 0));
    put(M.iron, new THREE.TorusGeometry(R - 0.34, 0.07, 6, 48), at(F, 0, ry0, 0));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (const s of [-1, 1]) put(M.rust, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 6).rotateX(Math.PI / 2), at(F, Math.cos(a) * (R - 0.34), ry0 + Math.sin(a) * (R - 0.34), s * 0.07)); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; put(M.wall, boxG(0.5, 0.9, 0.95), at(F, Math.cos(a) * R, ry0 + Math.sin(a) * R, 0, 0, 0, a + Math.PI / 2)); }
    for (const s of [-1, 1]) put(M.wall, boxG(0.8, 1.4, 1.0), at(F, s * 1.6, 1.4, 0, 0, 0, s * 0.5));
    const portal = new THREE.Mesh(new THREE.CircleGeometry(R - 0.36, 48), portalMaterial(uTime));
    portal.position.copy(toWorld(F, 0, ry0, 0)); scene.add(portal);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x4aa8ff, emissiveIntensity: 2.4, roughness: 0.2 }));
    crystal.position.copy(toWorld(F, 0, ry0 + R + 0.65, 0)); crystal.scale.set(1, 1.6, 1); scene.add(crystal);
    anim.push((t) => { crystal.rotation.y = t * 0.8; crystal.position.y = Y + ry0 + R + 0.65 + Math.sin(t * 1.7) * 0.06; });
    // 三層石台走得上去；石環與兩側石塊那一線擋住（從前後兩邊上台）
    for (let x = -2.75; x <= 2.76; x += 0.5) colliders.push({ x: cx + x, z: cz, r: 0.42 });
    out.pads.push({ x: cx, z: cz, y: Y, tiers: [[3.85, 0.3], [3.25, 0.6], [2.7, 0.92]] });
  }
  // 水井（廣場東北緣）
  {
    const F = T(PZ[0] + 9.5, Y, PZ[1] - 8.5);
    const ring = new THREE.CylinderGeometry(1.05, 1.1, 0.95, 16, 1, true);
    put(M.wall, ring, at(F, 0, 0.47, 0)); put(M.wall, new THREE.CylinderGeometry(0.85, 0.85, 0.95, 16, 1, true).scale(-1, 1, 1), at(F, 0, 0.47, 0));
    put(M.quoin, new THREE.TorusGeometry(0.95, 0.15, 5, 18).rotateX(Math.PI / 2), at(F, 0, 0.96, 0));
    put(M.water, new THREE.CircleGeometry(0.85, 16).rotateX(-Math.PI / 2), at(F, 0, 0.55, 0));
    for (const s of [-1, 1]) beam(F, M.beam, V(s * 1.05, 0.5, 0), V(s * 1.05, 2.5, 0), 0.16);
    beam(F, M.beam, V(-1.25, 2.2, 0), V(1.25, 2.2, 0), 0.12);
    roof(at(F, 0, 0, 0, Math.PI / 2), 1.6, 2.1, 2.45, 0.8, 0.25);
    put(M.beam, new THREE.CylinderGeometry(0.16, 0.13, 0.28, 10), at(F, 0.1, 1.55, 0));
    put(M.iron, new THREE.TorusGeometry(0.16, 0.015, 5, 12).rotateX(Math.PI / 2), at(F, 0.1, 1.66, 0));
    beam(F, M.beam, V(0.1, 1.7, 0), V(0.1, 2.2, 0), 0.02);
    colliders.push({ x: PZ[0] + 9.5, z: PZ[1] - 8.5, r: 1.5 });
  }
  // 街燈
  for (const [lx, lz] of [[-3.4, z0 + 5], [3.4, z0 + 5], [-3.4, z0 + 11], [3.4, z0 + 11], [-9.5, PZ[1] + 9], [9.5, PZ[1] + 9]]) {
    const F = T(lx, Y, lz, lx < 0 ? Math.PI / 2 : -Math.PI / 2);
    put(M.quoin, new THREE.CylinderGeometry(0.22, 0.28, 0.4, 8), at(F, 0, 0.2, 0));
    put(M.iron, new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8), at(F, 0, 1.9, 0));
    wallLantern(F, 0, 3.1, -0.05);
    colliders.push({ x: lx, z: lz, r: 0.4 });
  }

  // ================= 公會聯絡所與獨行者布告欄（城門內西側，正面朝街） =================
  {
    const F = T(-15.5, Y, z0 + 10.5, Math.PI / 2);
    const w = 12, d = 8;
    house(F, { w, d, h1: 3.6, h2: 2.8, doorX: 3.9, chim: [1], sign: 'guild', lit: 0.9, skip: [-5.6, 1.2] });
    // 布告欄：左半＝聯隊、右半＝獨行者；木框、中央分隔柱、小遮雨棚
    const bx = -2.2, bw = 5.2, bh = 2.25, by = 0.35 + 1.75, zf = d / 2 + 0.16;
    put(M.board, new THREE.PlaneGeometry(bw, bh), at(F, bx, by, zf));
    for (const s of [-1, 1]) put(M.beam, boxG(0.2, bh + 0.9, 0.22, 1.6, 0.4), at(F, bx + s * (bw / 2 + 0.1), by - 0.35, zf - 0.02));
    put(M.beam, boxG(bw + 0.5, 0.18, 0.22), at(F, bx, by + bh / 2 + 0.09, zf - 0.02));
    put(M.beam, boxG(bw + 0.4, 0.16, 0.2), at(F, bx, by - bh / 2 - 0.08, zf - 0.02));
    put(M.beam, boxG(0.16, bh + 0.1, 0.12), at(F, bx, by, zf + 0.04));
    put(M.roof, boxG(bw + 0.9, 0.1, 0.9, 0.5, 0.5), at(F, bx, by + bh / 2 + 0.45, zf + 0.3, 0, 0.45, 0));
    for (const s of [-1, 0, 1]) beam(F, M.beam, V(bx + s * 2.4, by + bh / 2 + 0.05, zf - 0.05), V(bx + s * 2.4, by + bh / 2 + 0.4, zf + 0.55), 0.1);
    // 鐵爪聯隊垂旗（左半上方）
    const bm = new THREE.MeshStandardMaterial({ map: guildBannerTexture(), alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.95, 1.9, 1, 6);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.04 * Math.sin(p.getY(i) * 3 + s));
      g.computeVertexNormals();
      put(bm, g, at(F, bx + s * 0.0 - 3.6 + (s > 0 ? 7.3 : 0), 0.35 + 3.6 + 0.1 + 1.25, d / 2 + 0.3 + 0.08));
      beam(F, M.iron, V(bx - 3.6 + (s > 0 ? 7.3 : 0) - 0.6, 0.35 + 3.6 + 2.25, d / 2 + 0.4), V(bx - 3.6 + (s > 0 ? 7.3 : 0) + 0.6, 0.35 + 3.6 + 2.25, d / 2 + 0.4), 0.04);
    }
    // 葛雷的桌子（左半前）：陣形圖、棋子、提燈
    const tb = at(F, bx - 1.4, 0, zf + 1.9);
    put(M.beam, boxG(2.0, 0.09, 1.05, 1.0, 1.0), at(tb, 0, 0.92, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(M.beam, boxG(0.1, 0.9, 0.1), at(tb, sx * 0.88, 0.45, sz * 0.42));
    beam(tb, M.beam, V(-0.88, 0.25, 0), V(0.88, 0.25, 0), 0.07);
    put(M.formation, new THREE.PlaneGeometry(1.45, 0.88).rotateX(-Math.PI / 2), at(tb, 0, 0.97, 0, 0.05));
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; put(k % 2 ? M.iron : M.rust, new THREE.CylinderGeometry(0.03, 0.035, 0.06, 8), at(tb, -0.28 + Math.cos(a) * 0.2, 1.0, Math.sin(a) * 0.2)); }
    put(M.lamp, boxG(0.14, 0.2, 0.14), at(tb, 0.75, 1.07, -0.3));
    put(M.iron, new THREE.ConeGeometry(0.12, 0.1, 4).rotateY(Math.PI / 4), at(tb, 0.75, 1.22, -0.3));
    const tw = toWorld(tb, 0, 0, 0); colliders.push({ x: tw.x, z: tw.z, r: 1.1 });
    spot('gray', tb, 0, -0.8, 0);
    out.grayTable = toWorld(tb, 0, 0.97, 0);
    spot('rin', F, bx + 1.3, zf + 1.1, Math.PI);
    out.board = { center: toWorld(F, bx, by, zf), rightHalf: toWorld(F, bx + 1.3, by, zf) };
    barrel(...(() => { const p = toWorld(F, 5.4, 0, d / 2 + 0.7); return [p.x, p.z]; })(), 0.95);
    crate(...(() => { const p = toWorld(F, -5.4, 0, d / 2 + 0.8); return [p.x, p.z]; })(), 0.75, 0.3);
  }

  // ================= 黑岩鍛冶場（城西，正面朝東開放）：爐、風箱、砧、淬火槽、工具架、標價掛鉤、城南側的下風煙囪 =================
  {
    const F = T(-25.5, Y, PZ[1] + 3, Math.PI / 2);
    const w = 10, d = 7.2, h = 3.8;
    put(M.quoin, boxG(w + 0.4, 0.36, d + 0.4), at(F, 0, 0.18, 0));
    put(M.wall, boxG(w, h, 0.7), at(F, 0, 0.36 + h / 2, -d / 2 + 0.35));
    for (const s of [-1, 1]) put(M.wall, boxG(0.7, h, d), at(F, s * (w / 2 - 0.35), 0.36 + h / 2, 0));
    for (const s of [-1, 1]) for (let k = 0, y = 0.6; y < h; y += 0.44, k++) { const a = k % 2 ? 0.4 : 0.64; put(M.quoin, boxG(0.74, 0.4, a), at(F, s * (w / 2 - 0.35), y, d / 2 - a / 2 + 0.04)); }
    for (const x of [-w / 2 + 0.35, -1.6, 1.6, w / 2 - 0.35]) beam(F, M.beam, V(x, 0.36, d / 2 - 0.2), V(x, 0.36 + h, d / 2 - 0.2), 0.3);
    beam(F, M.beam, V(-w / 2, 0.36 + h - 0.15, d / 2 - 0.2), V(w / 2, 0.36 + h - 0.15, d / 2 - 0.2), 0.32);
    for (const x of [-1.6, 1.6]) { beam(F, M.beam, V(x - 0.9, 0.36 + h - 0.15, d / 2 - 0.2), V(x, 0.36 + h - 1.0, d / 2 - 0.2), 0.16); beam(F, M.beam, V(x + 0.9, 0.36 + h - 0.15, d / 2 - 0.2), V(x, 0.36 + h - 1.0, d / 2 - 0.2), 0.16); }
    roof(F, w, d, 0.36 + h, 0.62, 0.7);
    // 爐（靠南側）＋炭床＋爐罩＋通往南側煙囪的煙道
    const hx = -2.7, hz = -2.1;
    put(M.wall, boxG(2.7, 1.05, 1.9), at(F, hx, 0.36 + 0.52, hz));
    put(M.quoin, boxG(2.9, 0.14, 2.1), at(F, hx, 0.36 + 1.08, hz));
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x1a0c06, map: noiseTexture(), emissive: 0xff5a14, emissiveMap: noiseTexture(), emissiveIntensity: 2.4, roughness: 1 });
    const coal = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.25).rotateX(-Math.PI / 2), coalMat); coal.position.copy(toWorld(F, hx, 0.36 + 1.16, hz)); scene.add(coal);
    for (let k = 0; k < 18; k++) put(M.slit, pebbleGeometry(1, k, 0.3, 0.6).scale(0.12, 0.08, 0.12), at(F, hx + (rand() - 0.5) * 1.7, 0.36 + 1.18, hz + (rand() - 0.5) * 1.0));
    put(M.wall, new THREE.CylinderGeometry(0.5, 1.45, 1.5, 4, 1).rotateY(Math.PI / 4), at(F, hx, 0.36 + 2.35, hz));
    put(M.wall, boxG(3.4, 0.75, 0.8), at(F, hx - 1.6, 0.36 + 3.0, hz));
    const sx = -w / 2 - 0.75, stackH = 10.5;
    put(M.wall, boxG(1.4, stackH, 1.4), at(F, sx, stackH / 2, hz));
    for (let k = 0, y = 0.6; y < stackH; y += 0.44, k++) for (const s of [-1, 1]) put(M.quoin, boxG(0.44, 0.4, k % 2 ? 0.4 : 0.6), at(F, sx - 0.5, y, hz + s * (0.7 - (k % 2 ? 0.2 : 0.3) + 0.04)));
    put(M.quoin, boxG(1.7, 0.22, 1.7), at(F, sx, stackH + 0.11, hz)); put(M.slit, boxG(0.8, 0.05, 0.8), at(F, sx, stackH + 0.24, hz));
    out.smoke.push({ p: toWorld(F, sx, stackH + 0.4, hz), rate: 1.4, big: true });
    const forgeLight = new THREE.PointLight(0xff7a30, 10, 11, 2); forgeLight.position.copy(toWorld(F, hx, 0.36 + 1.9, hz + 0.6)); scene.add(forgeLight);
    anim.push((t) => { const f = 1 + 0.18 * Math.sin(t * 7.3) + 0.12 * Math.sin(t * 13.1); forgeLight.intensity = 10 * f; coalMat.emissiveIntensity = 2.2 * f; coal.material.emissiveMap.offset.set(t * 0.01, t * 0.013); });
    // 風箱
    const B = at(F, hx + 2.05, 0.36, hz - 0.1, -0.4);
    put(M.beam, boxG(0.65, 0.06, 1.3), at(B, 0, 0.75, 0, 0, 0.12, 0)); put(M.beam, boxG(0.65, 0.06, 1.3), at(B, 0, 0.45, 0, 0, -0.08, 0));
    put(M.pelt, boxG(0.6, 0.26, 1.15), at(B, 0, 0.6, -0.05));
    beam(B, M.beam, V(0, 0.8, 0.6), V(0, 1.3, 1.1), 0.06); put(M.iron, new THREE.CylinderGeometry(0.05, 0.03, 0.6, 8).rotateX(Math.PI / 2), at(B, 0, 0.6, -0.9));
    for (const s of [-1, 1]) put(M.beam, boxG(0.08, 0.45, 0.08), at(B, s * 0.25, 0.22, 0.4));
    // 砧（樹墩上）
    const A = at(F, 0.9, 0.36, 1.5);
    put(M.bark, new THREE.CylinderGeometry(0.42, 0.48, 0.45, 12), at(A, 0, 0.225, 0));
    put(M.iron, boxG(0.42, 0.18, 0.34), at(A, 0, 0.54, 0)); put(M.iron, boxG(0.24, 0.16, 0.2), at(A, 0, 0.7, 0));
    put(M.iron, boxG(0.66, 0.2, 0.3), at(A, 0, 0.86, 0));
    put(M.iron, new THREE.ConeGeometry(0.13, 0.45, 10).rotateZ(-Math.PI / 2), at(A, 0.55, 0.89, 0, 0, 0, 0.08));
    put(M.iron, boxG(0.16, 0.12, 0.26), at(A, -0.4, 0.9, 0));
    out.anvil = toWorld(A, 0, 0.96, 0);
    colliders.push({ ...(() => { const p = toWorld(A, 0, 0, 0); return { x: p.x, z: p.z }; })(), r: 0.6 });
    spot('torg', A, 0, -0.85, 0);
    // 淬火槽
    const Q = at(F, 2.9, 0.36, 1.3);
    put(M.door, boxG(0.7, 0.62, 1.7, 0.77, 0.38), at(Q, 0, 0.31, 0));
    put(M.water, new THREE.PlaneGeometry(0.58, 1.58).rotateX(-Math.PI / 2), at(Q, 0, 0.56, 0));
    for (const s of [-1, 1]) put(M.iron, boxG(0.74, 0.05, 0.05), at(Q, 0, 0.5, s * 0.8));
    const qw = toWorld(Q, 0, 0, 0); colliders.push({ x: qw.x, z: qw.z, r: 0.7 });
    // 工具架（後牆）：鉗、錘、銼；標價掛鉤與紙牌；長槍架與獵刀（右側牆）
    beam(F, M.beam, V(-0.6, 2.45, -d / 2 + 0.75), V(4.3, 2.45, -d / 2 + 0.75), 0.12);
    for (let k = 0; k < 9; k++) {
      const x = -0.3 + k * 0.55, kind = k % 3;
      put(M.iron, boxG(0.03, 0.12, 0.03), at(F, x, 2.37, -d / 2 + 0.8));
      if (kind === 0) { beam(F, M.iron, V(x - 0.05, 2.32, -d / 2 + 0.82), V(x - 0.1, 1.5, -d / 2 + 0.83), 0.03); beam(F, M.iron, V(x + 0.05, 2.32, -d / 2 + 0.82), V(x + 0.1, 1.5, -d / 2 + 0.83), 0.03); }
      else if (kind === 1) { beam(F, M.beam, V(x, 2.32, -d / 2 + 0.82), V(x, 1.75, -d / 2 + 0.82), 0.045); put(M.iron, boxG(0.22, 0.09, 0.09), at(F, x, 1.72, -d / 2 + 0.82)); }
      else beam(F, M.iron, V(x, 2.32, -d / 2 + 0.82), V(x, 1.6, -d / 2 + 0.82), 0.04);
      put(M.paper, new THREE.PlaneGeometry(0.16, 0.1), at(F, x + 0.12, 2.2, -d / 2 + 0.84, 0, 0, (rand() - 0.5) * 0.3));
    }
    for (let k = 0; k < 4; k++) {
      const z = -2.4 + k * 0.5;
      beam(F, M.beam, V(w / 2 - 0.82, 0.4, z), V(w / 2 - 0.75, 3.0, z + 0.12), 0.045);
      put(M.iron, new THREE.ConeGeometry(0.05, 0.32, 4).rotateZ(0.03), at(F, w / 2 - 0.75, 3.15, z + 0.13, 0, 0, -0.03));
    }
    beam(F, M.beam, V(w / 2 - 0.8, 2.6, -2.7), V(w / 2 - 0.8, 2.6, -0.6), 0.08);
    for (let k = 0; k < 4; k++) {
      const z = 0.1 + k * 0.55;
      put(M.beam, boxG(0.12, 0.05, 0.05), at(F, w / 2 - 0.76, 1.9, z));
      put(M.iron, boxG(0.02, 0.42, 0.06), at(F, w / 2 - 0.8, 1.63, z)); put(M.beam, boxG(0.04, 0.16, 0.05), at(F, w / 2 - 0.8, 1.95, z));
      put(M.paper, new THREE.PlaneGeometry(0.14, 0.09).rotateY(-Math.PI / 2), at(F, w / 2 - 0.73, 1.72, z + 0.18, 0, 0, 0.15));
    }
    // 狼皮晾架（門口北側）與煤堆、柴堆
    const R = at(F, 3.6, 0.36, d / 2 + 1.1, 0.25);
    for (const s of [-1, 1]) beam(R, M.beam, V(s * 0.75, 0, 0), V(s * 0.75, 1.9, 0), 0.09);
    beam(R, M.beam, V(-0.85, 1.75, 0), V(0.85, 1.75, 0), 0.08);
    const pelt = new THREE.PlaneGeometry(1.25, 1.35, 4, 4); { const p = pelt.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setX(i, x * (1 - 0.25 * Math.abs(y))); p.setZ(i, 0.04 * Math.sin(x * 4 + y * 3)); } pelt.computeVertexNormals(); }
    put(M.pelt, pelt, at(R, 0, 1.05, 0.02));
    for (let k = 0; k < 12; k++) put(M.slit, pebbleGeometry(1, k + 30, 0.35, 0.7).scale(0.16, 0.13, 0.16), at(F, hx + 1.2 + rand() * 0.6, 0.4 + rand() * 0.15, hz + 1.2 + rand() * 0.4));
    woodpile(at(F, -w / 2 - 0.9, 0.0, 1.6, Math.PI / 2), 15);
    boxCollider(F, w, 0.9, 0, -d / 2 + 0.35); boxCollider(F, 0.9, d, -w / 2 + 0.35, 0); boxCollider(F, 0.9, d, w / 2 - 0.35, 0);
    boxCollider(F, 2.9, 2.2, hx, hz);
    const st = toWorld(F, sx, 0, hz); colliders.push({ x: st.x, z: st.z, r: 1.2 });
  }

  // ================= 道具屋（城東，正面朝西）：帆布遮棚、櫃台與三色結晶 =================
  {
    const F = T(24.5, Y, PZ[1] + 2, -Math.PI / 2);
    const w = 9, d = 7;
    house(F, { w, d, h1: 3.2, h2: 2.5, doorX: 2.6, chim: [-1], sign: 'shop', lit: 0.8 });
    const aw = new THREE.PlaneGeometry(4.6, 2.3, 8, 4); { const p = aw.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.06 * Math.cos(p.getX(i) * 1.4) * (p.getY(i) + 1.15)); aw.computeVertexNormals(); }
    put(M.cloth, aw, at(F, -1.4, 2.95, d / 2 + 1.05, 0, -Math.PI / 2 + 0.38, 0));
    for (const s of [-1, 1]) beam(F, M.beam, V(-1.4 + s * 2.1, 0, d / 2 + 2.0), V(-1.4 + s * 2.1, 2.55, d / 2 + 2.0), 0.12);
    beam(F, M.beam, V(-3.6, 2.55, d / 2 + 2.0), V(0.8, 2.55, d / 2 + 2.0), 0.1);
    put(M.door, boxG(3.4, 0.95, 0.7, 0.77, 0.38), at(F, -1.4, 0.48, d / 2 + 0.95));
    put(M.beam, boxG(3.6, 0.08, 0.85), at(F, -1.4, 0.99, d / 2 + 0.95));
    const cm = [0x6cf0a8, 0xf0d860, 0x6cb8ff].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1 }));
    for (let k = 0; k < 9; k++) {
      const x = -2.7 + k * 0.32, m = cm[k % 3];
      put(M.beam, boxG(0.22, 0.04, 0.22), at(F, x, 1.05, d / 2 + 0.9));
      put(m, new THREE.OctahedronGeometry(0.09, 0), at(F, x, 1.18, d / 2 + 0.9, k, 0, 0, 1, 1.7, 1));
    }
    for (const [x, z] of [[3.8, d / 2 + 0.8], [4.3, d / 2 + 1.6]]) { const p = toWorld(F, x, 0, z); barrel(p.x, p.z, 0.9); }
    { const p = toWorld(F, -4.0, 0, d / 2 + 0.7); crate(p.x, p.z, 0.8, 0.2); crate(p.x, p.z, 0.6, 0.6, 0.8); }
    boxCollider(F, 3.6, 0.9, -1.4, d / 2 + 0.95, 0.1);
  }

  // ================= 狼燈亭室內：壁爐、櫃檯、床、寄物箱、布告板、桌椅、吊燈（B1：可進入的旅店） =================
  function innBoardTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = '#6b5236'; g.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40},${28 + Math.random() * 25},15,${0.25 + Math.random() * 0.3})`; g.fillRect(Math.random() * 512, Math.random() * 320, 2 + Math.random() * 3, 2); }
    const notes = [[30, 26, 150, 120, '#e8dfc4'], [200, 18, 120, 150, '#ddd2b0'], [345, 34, 140, 104, '#efe6cf'], [44, 168, 130, 128, '#e2d6b6'], [214, 190, 150, 110, '#ebe1c6'], [384, 160, 104, 136, '#d9cba6']];
    for (const [x, y, w, h, col] of notes) {
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((Math.random() - 0.5) * 0.12);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = '#4a3a2a'; for (let k = 0; k < 6; k++) g.fillRect(-w / 2 + 12, -h / 2 + 18 + k * (h - 30) / 6, (w - 24) * (0.5 + Math.random() * 0.5), 3);
      g.fillStyle = '#7a2a1c'; g.beginPath(); g.arc(0, -h / 2 + 7, 4, 0, 7); g.fill();
      g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  /** 攤開的狼皮輪廓（身體、四條腿、頭、尾），寬 w、長 h；UV 依外框正規化。 */
  function peltGeo(w, h) {
    const P = [[0, 0.5], [0.09, 0.42], [0.13, 0.46], [0.16, 0.36], [0.3, 0.33], [0.42, 0.38], [0.48, 0.22], [0.38, 0.1], [0.36, -0.05], [0.44, -0.2], [0.5, -0.38],
      [0.36, -0.34], [0.22, -0.3], [0.08, -0.38], [0.04, -0.5]];
    const pts = P.map(([x, y]) => new THREE.Vector2(x * w, y * h));
    const full = [...pts, ...pts.slice().reverse().map((v) => new THREE.Vector2(-v.x, v.y))];
    const g = new THREE.ShapeGeometry(new THREE.Shape(full));
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return g;
  }
  function buildInnInterior(F, H) {
    const { ix, iz, ridgeY } = H;
    const seg = (mat, x0, x1, z0, z1, y0, y1) => put(mat, boxG(x1 - x0, y1 - y0, z1 - z0), at(F, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    const col = (x0, x1, z0, z1, pad = 0.22) => boxCollider(F, x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, pad);
    const circ = (x, z, r) => { const p = toWorld(F, x, 0, z); colliders.push({ x: p.x, z: p.z, r }); };
    const object = (o, x, y, z, ry = 0) => { at(F, x, y, z, ry).decompose(o.position, o.quaternion, o.scale); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); scene.add(o); return o; };
    const lights = [];
    const bottle = new THREE.MeshStandardMaterial({ color: 0x2c4630, roughness: 0.18, metalness: 0.1 });

    // ---- 壁爐（西牆）：石砌爐台、爐口、木樑爐架、柴架、火焰與一盞會閃的火光；爐架上掛一張狼皮 ----
    const fz = 1.7, f0 = -ix, f1 = -ix + 0.75;
    seg(M.quoin, f0, f0 + 1.2, fz - 1.3, fz + 1.3, 0, 0.1);
    for (const s of [-1, 1]) seg(M.wall, f0, f1, fz + s * 0.72 - (s < 0 ? 0.38 : 0), fz + s * 0.72 + (s > 0 ? 0.38 : 0), 0.1, 1.32);
    seg(M.wall, f0, f1 - 0.1, fz - 1.0, fz + 1.0, 1.44, 3.73);
    seg(M.beam, f0, f1 + 0.14, fz - 1.28, fz + 1.28, 1.3, 1.46);
    seg(M.slit, f0, f0 + 0.12, fz - 0.72, fz + 0.72, 0.1, 1.3);
    seg(M.slit, f0, f1 - 0.12, fz - 0.72, fz + 0.72, 1.24, 1.3);
    for (const s of [-1, 1]) seg(M.slit, f0, f1 - 0.05, fz + s * 0.7 - 0.02, fz + s * 0.7 + 0.02, 0.1, 1.24);
    const log = new THREE.CylinderGeometry(0.075, 0.085, 0.8, 7).rotateX(Math.PI / 2);
    put(M.bark, log, at(F, f0 + 0.32, 0.2, fz, 0.25)); put(M.bark, log, at(F, f0 + 0.48, 0.2, fz, -0.3)); put(M.bark, log, at(F, f0 + 0.4, 0.33, fz, 0.05, 0, 0.15));
    for (const s of [-1, 1]) { seg(M.iron, f0 + 0.12, f0 + 0.66, fz + s * 0.42 - 0.025, fz + s * 0.42 + 0.025, 0.1, 0.15); seg(M.iron, f0 + 0.62, f0 + 0.67, fz + s * 0.42 - 0.025, fz + s * 0.42 + 0.025, 0.1, 0.42); }
    chimney(F, -ix + 0.05, fz, ridgeY + 1.3, 1, 3.7);
    put(M.pelt, peltGeo(1.25, 1.0).rotateZ(Math.PI / 2), at(F, f1 - 0.09, 2.42, fz, Math.PI / 2));
    woodpile(at(F, -ix + 0.45, 0.05, fz + 1.75, 0), 10);
    put(M.cloth, new THREE.PlaneGeometry(2.0, 1.4), at(F, -4.3, 0.065, fz, 0, -Math.PI / 2));
    const fireMat = flameMaterial(uTime);
    for (let k = 0; k < 3; k++) for (const r of [0, Math.PI / 2]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 - Math.abs(k - 1) * 0.1, 0.62 - Math.abs(k - 1) * 0.16), fireMat);
      at(F, f0 + 0.4, 0.5 - Math.abs(k - 1) * 0.08, fz + (k - 1) * 0.2, r + k * 0.4).decompose(m.position, m.quaternion, m.scale);
      m.renderOrder = 2; scene.add(m);
    }
    const fire = new THREE.PointLight(0xff7a30, 0, 11, 1.7); fire.position.copy(toWorld(F, f0 + 1.0, 0.75, fz)); scene.add(fire);
    lights.push({ light: fire, base: 7, flicker: 1 });

    // ---- 櫃檯（東側 L 形）＋背牆酒架與酒桶：赫爾嘉站在後面擦桌子 ----
    const c0 = 2.5;
    seg(M.plank, c0, ix, -0.95, -0.35, 0.05, 0.92); seg(M.beam, c0 - 0.08, ix, -1.02, -0.28, 0.92, 1.0);
    seg(M.plank, c0, c0 + 0.6, -2.3, -0.95, 0.05, 0.92); seg(M.beam, c0 - 0.08, c0 + 0.68, -2.38, -1.02, 0.92, 1.0);
    for (let x = c0 + 0.2; x < ix; x += 0.72) seg(M.beam, x - 0.05, x + 0.05, -0.35, -0.3, 0.05, 0.92);
    seg(M.beam, c0, ix, -0.36, -0.3, 0.05, 0.14);
    col(c0, ix, -0.95, -0.35); col(c0, c0 + 0.6, -2.3, -0.95);
    const mug = new THREE.CylinderGeometry(0.045, 0.04, 0.11, 10);
    for (const [x, z] of [[3.0, -0.6], [3.16, -0.72], [5.5, -0.58]]) put(M.bronze, mug, at(F, x, 1.055, z));
    put(M.paper, boxG(0.32, 0.03, 0.24), at(F, 5.0, 1.015, -0.66, 0.2));
    put(M.lamp, boxG(0.05, 0.12, 0.05), at(F, 3.7, 1.06, -0.55));
    for (const x of [3.3, 4.6, 5.95]) seg(M.beam, x - 0.05, x + 0.05, -iz, -iz + 0.36, 0.05, 2.45);
    for (const y of [1.2, 1.7, 2.2]) {
      seg(M.plank, 3.25, ix, -iz, -iz + 0.36, y, y + 0.05);
      for (let x = 3.45; x < 5.85; x += 0.17 + rand() * 0.12) if (rand() < 0.75) {
        const h = 0.18 + rand() * 0.12;
        put(rand() < 0.75 ? bottle : M.bronze, new THREE.CylinderGeometry(0.04, 0.045, h, 8), at(F, x, y + 0.05 + h / 2, -iz + 0.18 + (rand() - 0.5) * 0.08));
      }
    }
    for (const [x, z] of [[5.5, -3.35], [4.7, -3.4]]) { const p = toWorld(F, x, 0, z); barrel(p.x, p.z, 0.85); }
    spot('helga', F, 4.25, -1.7, 0);
    out.spots.helga.lamp = toWorld(F, 4.25, 1.02, -0.66); out.spots.helga.wipe = true;

    // ---- 床（西北角）：床架、床單、毯子、枕頭，半拉的布簾，床邊一張狼皮 ----
    const b0 = -ix, b1 = -4.85, bz0 = -iz, bz1 = -1.95;
    seg(M.beam, b0, b1, bz0 + 0.05, bz1, 0.22, 0.36);
    for (const x of [b0 + 0.06, b1 - 0.06]) for (const z of [bz0 + 0.1, bz1 - 0.06]) seg(M.beam, x - 0.06, x + 0.06, z - 0.06, z + 0.06, 0.05, 0.3);
    seg(M.beam, b0, b1, bz0, bz0 + 0.1, 0.05, 1.12); seg(M.beam, b0, b1, bz1 - 0.08, bz1, 0.05, 0.72);
    seg(M.paper, b0 + 0.06, b1 - 0.06, bz0 + 0.12, bz1 - 0.1, 0.36, 0.54);
    seg(M.cloth, b0 + 0.02, b1 - 0.02, bz0 + 0.78, bz1 - 0.09, 0.47, 0.6);
    seg(M.paper, b0 + 0.18, b1 - 0.18, bz0 + 0.16, bz0 + 0.56, 0.54, 0.67);
    put(M.pelt, peltGeo(1.0, 1.6), at(F, -4.3, 0.066, -3.0, 0.25, -Math.PI / 2));
    beam(F, M.iron, V(-4.62, 2.55, -iz), V(-4.62, 2.55, -2.3), 0.03);
    put(M.cloth, new THREE.PlaneGeometry(1.05, 2.45), at(F, -4.62, 1.3, -iz + 0.55, Math.PI / 2));
    col(b0, b1, bz0, bz1, 0.15);

    // ---- 寄物箱（床尾）：木箱、鐵條、鎖扣；箱蓋可以打開 ----
    const chest = new THREE.Group(), lid = new THREE.Group();
    { const base = new THREE.Mesh(boxG(0.9, 0.42, 0.52, 0.77, 0.38), M.door); base.position.y = 0.21; chest.add(base);
      const inner = new THREE.Mesh(boxG(0.84, 0.02, 0.46), M.slit); inner.position.y = 0.405; chest.add(inner);
      for (const x of [-0.3, 0.3]) { const b = new THREE.Mesh(boxG(0.05, 0.44, 0.54), M.iron); b.position.set(x, 0.21, 0); chest.add(b); }
      lid.position.set(0, 0.42, -0.26); chest.add(lid);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.9, 12, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.45, 1), M.door); top.position.set(0, 0, 0.26); lid.add(top);
      for (const x of [-0.3, 0.3]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.45, 1), M.iron); b.position.set(x, 0, 0.26); lid.add(b); }
      const lock = new THREE.Mesh(boxG(0.1, 0.13, 0.03), M.bronze); lock.position.set(0, -0.02, 0.535); lid.add(lock); }
    object(chest, -5.5, 0.05, -1.42);
    col(-5.95, -5.05, -1.68, -1.16, 0.15);

    // ---- 布告板（北牆正中、面向門口） ----
    const nb = 0.6, nbz = -iz + 0.07;
    put(new THREE.MeshStandardMaterial({ map: innBoardTexture(), roughness: 0.95 }), new THREE.PlaneGeometry(1.7, 1.06), at(F, nb, 1.75, nbz));
    seg(M.beam, nb - 0.95, nb + 0.95, -iz, nbz + 0.04, 2.28, 2.4); seg(M.beam, nb - 0.95, nb + 0.95, -iz, nbz + 0.04, 1.1, 1.22);
    for (const s of [-1, 1]) seg(M.beam, nb + s * 0.9 - 0.06, nb + s * 0.9 + 0.06, -iz, nbz + 0.04, 0.05, 2.4);
    seg(M.plank, nb - 1.05, nb + 1.05, -iz, nbz + 0.28, 2.4, 2.46);

    // ---- 桌椅與燭台 ----
    const tableAt = (x, z) => {
      put(M.door, new THREE.CylinderGeometry(0.58, 0.56, 0.06, 18), at(F, x, 0.78, z));
      put(M.beam, new THREE.CylinderGeometry(0.07, 0.09, 0.72, 8), at(F, x, 0.41, z));
      for (const r of [0, Math.PI / 2]) put(M.beam, boxG(0.8, 0.06, 0.1), at(F, x, 0.08, z, r));
      put(M.lamp, new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), at(F, x + 0.12, 0.86, z - 0.05));
      put(M.bronze, mug, at(F, x - 0.2, 0.865, z + 0.15));
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2 + x, sx = x + Math.cos(a) * 0.85, sz = z + Math.sin(a) * 0.85;
        put(M.door, new THREE.CylinderGeometry(0.19, 0.18, 0.05, 12), at(F, sx, 0.47, sz));
        for (let l = 0; l < 3; l++) { const b = l / 3 * Math.PI * 2; beam(F, M.beam, V(sx + Math.cos(b) * 0.12, 0.45, sz + Math.sin(b) * 0.12), V(sx + Math.cos(b) * 0.17, 0.05, sz + Math.sin(b) * 0.17), 0.04); }
      }
      circ(x, z, 0.95);
    };
    tableAt(-2.7, 1.9); tableAt(-2.1, -1.7); tableAt(3.7, 2.3);

    // ---- 吊燈（天花板正中）：鐵鍊、燈籠、一盞暖光 ----
    const hx = 0.4, hz = 0.7;
    beam(F, M.iron, V(hx, 3.72, hz), V(hx, 3.0, hz), 0.025);
    put(M.lamp, boxG(0.24, 0.32, 0.24), at(F, hx, 2.84, hz));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(M.iron, boxG(0.03, 0.36, 0.03), at(F, hx + sx * 0.125, 2.84, hz + sz * 0.125));
    put(M.iron, new THREE.ConeGeometry(0.22, 0.16, 4).rotateY(Math.PI / 4), at(F, hx, 3.08, hz));
    const hang = new THREE.PointLight(0xffb468, 0, 13, 1.5); hang.position.copy(toWorld(F, hx, 2.6, hz)); scene.add(hang);
    lights.push({ light: hang, base: 6.5, flicker: 0.25 });

    const inv = F.clone().invert();
    out.inn = {
      ix, iz, y: Y, ceil: Y + H.ceil, door: H.door, lights, fireMat, chestLid: lid, paneMat: M.pane,
      toLocal: (x, z) => { const p = V(x, Y, z).applyMatrix4(inv); return [p.x, p.z]; },
      centre: toWorld(F, 0, 0, 0),
      points: {
        bed: { p: toWorld(F, -5.45, 0, -3.0), reach: 1.75 },
        chest: { p: toWorld(F, -5.5, 0, -1.42), reach: 1.45 },
        board: { p: toWorld(F, nb, 0, -iz), reach: 2.0 },
        door: { p: toWorld(F, 0, 0, iz + 0.225), reach: 2.1 }
      },
      wake: { p: toWorld(F, -3.9, 0, -0.5), ry: 0 }
    };
    // NPC 在旅店裡的站位（晚上喝一杯、暴風雨躲雨、在爐邊烤火）：位置＋面向的點
    const npcAt = (x, z, lx, lz) => { const p = toWorld(F, x, 0, z), q = toWorld(F, lx, 0, lz); return { x: p.x, y: Y + 0.05, z: p.z, ry: Math.atan2(q.x - p.x, q.z - p.z) }; };
    out.inn.npcSpots = {
      fire: npcAt(-ix + 1.75, fz + 0.5, -ix, fz),
      tableA: npcAt(-2.7 + 1.3, 1.9 + 0.3, -2.7, 1.9),
      tableA2: npcAt(-2.7, 1.9 - 1.3, -2.7, 1.9),
      tableB: npcAt(-2.1 + 1.3, -1.7 + 0.2, -2.1, -1.7),
      tableC: npcAt(3.7 - 1.3, 2.3 - 0.2, 3.7, 2.3),
      doorIn: npcAt(0, iz - 1.4, 0, 0)
    };
    { const w = out.inn.wake.p, b = toWorld(F, 4.25, 0, -1.0); out.inn.wake.ry = Math.atan2(b.x - w.x, b.z - w.z); }
  }

  // ================= 旅店「狼燈亭」（廣場南側，正面朝北）：門廊、店招、門口的暴風雨燈 =================
  {
    const F = T(0, Y, ZC - 7.5, Math.PI);
    const w = 13, d = 9;
    const H = house(F, { w, d, h1: 3.5, h2: 3.0, doorX: 0, chim: [], sign: 'inn', lit: 1, hollow: true });
    buildInnInterior(F, H);
    // 門廊
    const zf = d / 2;
    for (const s of [-1, 1]) { beam(F, M.beam, V(s * 1.7, 0.35, zf + 1.7), V(s * 1.7, 3.05, zf + 1.7), 0.24); beam(F, M.beam, V(s * 1.7, 2.6, zf + 1.7), V(s * 1.7, 3.05, zf + 1.2), 0.12); }
    beam(F, M.beam, V(-2.0, 3.05, zf + 1.7), V(2.0, 3.05, zf + 1.7), 0.2);
    put(M.roof, boxG(4.6, 0.14, 2.25, 0.5, 0.5), at(F, 0, 3.4, zf + 1.0, 0, 0.36, 0));
    // 長凳、酒桶、柴堆、窗台花箱
    for (const s of [-1, 1]) { put(M.door, boxG(1.8, 0.08, 0.42, 0.77, 0.38), at(F, s * 3.6, 0.5, zf + 0.45)); for (const k of [-1, 1]) put(M.beam, boxG(0.08, 0.45, 0.36), at(F, s * 3.6 + k * 0.75, 0.25, zf + 0.45)); }
    for (const [x, z] of [[-5.6, zf + 0.7], [-6.2, zf + 1.4], [5.9, zf + 0.9]]) { const p = toWorld(F, x, 0, z); barrel(p.x, p.z, 0.95); }
    woodpile(at(F, w / 2 + 0.6, 0, 0, Math.PI / 2), 15);
    // 暴風雨燈：鐵臂、鐵框玻璃燈、頂蓋；三聲鐘之後點亮（README「鐘響了，燈就亮」）
    const lx = 2.0, ly = 1.66, lz = zf + 0.62;
    beam(F, M.iron, V(lx, 2.75, zf), V(lx, 2.75, lz + 0.05), 0.06);
    beam(F, M.iron, V(lx, 2.25, zf), V(lx, 2.75, lz - 0.25), 0.04);
    beam(F, M.iron, V(lx, 2.75, lz), V(lx, ly + 0.3, lz), 0.015);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xd8c8a8, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.15, transparent: true, opacity: 0.85 });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.36, 6), glassMat); glass.position.copy(toWorld(F, lx, ly, lz)); scene.add(glass);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; put(M.iron, boxG(0.025, 0.42, 0.025), at(F, lx + Math.cos(a) * 0.15, ly, lz + Math.sin(a) * 0.15)); }
    put(M.iron, new THREE.ConeGeometry(0.22, 0.2, 6), at(F, lx, ly + 0.3, lz));
    put(M.iron, new THREE.CylinderGeometry(0.17, 0.12, 0.06, 6), at(F, lx, ly - 0.21, lz));
    put(M.iron, new THREE.TorusGeometry(0.06, 0.012, 5, 10), at(F, lx, ly + 0.45, lz));
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0 });
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.8, 1), flameMat); flame.position.copy(glass.position); scene.add(flame);
    const lampLight = new THREE.PointLight(0xffa850, 0, 12, 2); lampLight.position.copy(toWorld(F, lx, ly, lz + 0.3)); scene.add(lampLight);
    out.stormLamp = { pos: glass.position.clone(), lit: 0 };
    anim.push((t, ctx) => {
      const want = ctx.stormPhase && ctx.stormPhase !== 'clear' ? 1 : 0;
      out.stormLamp.lit += (want - out.stormLamp.lit) * Math.min(1, (ctx.dt || 0.016) * 1.5);
      const k = out.stormLamp.lit * (0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 5.3));
      glassMat.emissiveIntensity = 3.2 * k; flameMat.opacity = k; lampLight.intensity = 9 * k;
    });
  }

  // ================= 民宅（填滿城內，屋頂高低錯落） =================
  const homes = [
    [-29, z0 + 21, Math.PI / 2, 6.5, 7, 0, 2.6, [-1]],
    [-27.5, ZC - 10, Math.PI / 2, 8, 7, 0, 2.4, [1]],
    [-14, ZC - 6, Math.PI, 7, 6, 0, 0, [1]],
    [14, ZC - 6, Math.PI, 7.5, 6, 0, 2.6, [-1]],
    [28.5, ZC - 10, -Math.PI / 2, 8, 6.5, 0, 0, [1]],
    [27.5, z0 + 19, -Math.PI / 2, 6.5, 7, 0, 2.5, []],
    [13.5, z0 + 9.5, -Math.PI / 2, 7, 6, 0, 2.2, [1]]
  ];
  for (const [x, z, ry, w, d, , h2, chim] of homes) {
    const F = T(x, Y, z, ry);
    house(F, { w, d, h1: 3.0 + rand() * 0.4, h2, pitch: 0.66 + rand() * 0.18, doorX: (rand() - 0.5) * (w - 3), chim, lit: 0.6, upperStone: h2 > 0 && rand() < 0.3 });
    const p = toWorld(F, w / 2 - 0.6, 0, d / 2 + 0.8); if (rand() < 0.7) barrel(p.x, p.z, 0.85);
    if (rand() < 0.6) { const q = toWorld(F, -w / 2 + 0.7, 0, d / 2 + 0.8); crate(q.x, q.z, 0.7, rand()); }
  }

  // ================= 擴建街區（town-district.js）：西側工匠街、東側市場街、南側公會廣場與住宅區 =================
  buildDistricts({ THREE, scene, town, Y, M, put, uTime, T, at, V, boxG, beam, toWorld, boxCollider, spot, house, roof, chimney, windowAt, wallLantern, door, barrel, crate, woodpile, signMat, makeFlag, guildBannerTexture, colliders, boxes, anim, rand, out });

  // ---------------- 合併網格 ----------------
  const noShadow = new Set([M.cobble, M.glass, M.glassDim, M.lamp, M.paper, M.board, M.formation, M.pane]);
  for (const [mat, list] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = !noShadow.has(mat); mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ---------------- 煙（爐與煙囪，順著風往下風飄） ----------------
  {
    const smokeTex = puffTexture();
    const sprites = [];
    for (const s of out.smoke) for (let k = 0; k < (s.big ? 9 : 5); k++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: s.big ? 0x585450 : 0x8a8580, transparent: true, depthWrite: false, opacity: 0 }));
      m.userData = { s, t: k / (s.big ? 9 : 5) * 5, life: 5 }; scene.add(m); sprites.push(m);
    }
    anim.push((t, ctx) => {
      const dt = ctx.dt || 0.016, [wx, wz] = ctx.windFrom || [0, -1], ws = 0.4 + (ctx.windSpeed || 5) * 0.12;
      for (const m of sprites) {
        const u = m.userData; u.t = (u.t + dt) % u.life; const k = u.t / u.life;
        m.position.set(u.s.p.x - wx * ws * k * 9, u.s.p.y + k * (u.s.big ? 5 : 3.2), u.s.p.z - wz * ws * k * 9);
        const sc = (u.s.big ? 1.1 : 0.6) + k * (u.s.big ? 3.6 : 2.2); m.scale.set(sc, sc, 1);
        m.material.opacity = Math.sin(Math.PI * k) * (u.s.big ? 0.5 : 0.32) * (1 - (ctx.stormAmt || 0) * 0.7);
      }
    });
  }

  // ---------------- 鐘：預警時連敲（擺動＋鐘舌延遲） ----------------
  anim.push((t, ctx) => {
    const want = ctx.stormPhase === 'warning' ? 1 : 0, dt = ctx.dt || 0.016;
    for (const b of out.bells) {
      b.amp += (want * 0.42 - b.amp) * Math.min(1, dt * (want ? 2 : 0.6));
      const a = b.amp * Math.sin(t * 3.1 + b.phase);
      b.g.rotation.z = a;
      b.clap.position.x = -Math.sin(a * 1.6) * 0.12;
    }
  });

  return out;
}

// 狼王大廳（boss-hall.js）也用同一套小工具
export { T, at, boxG, prep };
