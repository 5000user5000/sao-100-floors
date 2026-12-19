// 第 028 層：溪上的三座橋（2026-12 試玩回饋「河的兩邊要有橋」）【本計畫原創】。
//  ・溪口石橋：碎石路過溪處，砌石單拱橋＋矮護牆（取代原本的涉水踏石）；
//  ・西段木橋（瞭望塔與狼穴之間）、林中木橋（森林裡往林間空地）：木板橋面、橋柱、扶手、水中的支柱。
// 橋的位置、方向與橋面高度在 terrain.js（bridges／bridgeDeckY），heightAt 與 surfaceAt 都認得橋面；
// 這裡只放網格與兩側護欄的碰撞圓。AI-assisted（Claude），human_curator: @clktease。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bridges, bridgeDeckY, groundHeight } from './world.js';
import { paintRock, woodTexture } from './paint.js';
import { ashlarTexture } from './town-paint.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
/** 一個方塊：中心 (u, y, v)、尺寸 (a 沿橋, b 高, c 橫向)、繞 v 軸傾斜 tilt（順著橋面坡度）。 */
function box(list, a, b, c, u, y, v, tilt = 0, yaw = 0) {
  const g = new THREE.BoxGeometry(a, b, c);
  g.applyMatrix4(M.compose(P.set(u, y, v), Q.setFromEuler(E.set(0, yaw, tilt)), S));
  list.push(g);
}
const slopeAt = (b, u) => Math.atan2(bridgeDeckY(b, u + 0.05) - bridgeDeckY(b, u - 0.05), 0.1);

/** 側面輪廓擠出：top(u) 到 bot(u) 之間的實心板，厚 depth，置中在 v＝v0。 */
function profile(b, u0, u1, top, bot, depth, v0, n = 40, hole = null) {
  const s = new THREE.Shape();
  s.moveTo(u0, bot(u0));
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; s.lineTo(u, top(u)); }
  s.lineTo(u1, bot(u1));
  if (hole) {                                    // 拱洞：從右下沿半橢圓繞回左下
    const [h0, h1, base, crown] = hole;
    s.lineTo(h1, base);
    for (let i = 1; i < 24; i++) { const a = Math.PI * i / 24, u = (h0 + h1) / 2 + Math.cos(a) * (h1 - h0) / 2; s.lineTo(u, base + Math.sin(a) * (crown - base)); }
    s.lineTo(h0, base);
  }
  s.lineTo(u0, bot(u0));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, v0 - depth / 2);
  return g;
}

export function buildBridges(scene, { colliders = [] } = {}) {
  const stone = paintRock(new THREE.MeshStandardMaterial({ color: 0x8a857d, roughness: 0.92 }), { tex: ashlarTexture(), scale: 0.5, moss: 0.75, mossFrom: 0.35, wet: 0.45 });
  const cap = paintRock(new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.9 }), { scale: 0.4, moss: 0.5, mossFrom: 0.5, wet: 0.3 });
  const plank = new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x8a6a48, roughness: 0.88 });
  const beam = new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x5a4430, roughness: 0.92 });
  const root = new THREE.Group(); root.name = 'bridges';
  for (const b of bridges()) {
    const g = new THREE.Group();
    g.position.set(b.cx, 0, b.cz);
    g.rotation.y = Math.atan2(-b.uz, b.ux);      // 本地 x＝沿橋（u），本地 z＝橫向（v）
    const L = b.L, half = L / 2, w = b.w, deck = (u) => bridgeDeckY(b, u);
    const gAt = (u, v = 0) => groundHeight(b.cx + b.ux * u - b.uz * v, b.cz + b.uz * u + b.ux * v);
    const low = Math.min(b.water - 1.2, ...[-half, -3, 0, 3, half].map((u) => gAt(u) - 0.8));
    const parts = { stone: [], cap: [], plank: [], beam: [] };
    if (b.kind === 'stone') {
      // 橋身：側面輪廓（橋面頂 → 地下）擠出整個橋寬，中間開一個跨過水面的拱洞
      const span0 = b.w0 - 0.6, span1 = b.w1 + 0.6;
      const crown = Math.min(deck(0) - 0.55, b.water + 1.0);
      parts.stone.push(profile(b, -half, half, (u) => deck(u) - 0.05, () => low, w, 0, 48, [span0, span1, low, crown]));
      // 護牆：兩側矮牆，兩端收低；牆頂壓一條蓋石
      for (const sv of [-1, 1]) {
        const v0 = sv * (w / 2 - 0.18);
        const ht = (u) => 0.62 * Math.min(1, (half - Math.abs(u)) / 1.6 + 0.25);
        parts.stone.push(profile(b, -half + 0.3, half - 0.3, (u) => deck(u) + ht(u), (u) => deck(u) - 0.1, 0.36, v0, 36));
        parts.cap.push(profile(b, -half + 0.25, half - 0.25, (u) => deck(u) + ht(u) + 0.08, (u) => deck(u) + ht(u) - 0.01, 0.46, v0, 36));
        for (let u = -half + 0.6; u <= half - 0.6; u += 0.5) colliders.push(world(b, u, sv * (w / 2 - 0.18), 0.3));
      }
      // 拱腳下的護岸石塊
      for (const u of [span0 - 0.4, span1 + 0.4]) for (const sv of [-1, 1]) box(parts.cap, 1.1, 0.7, 0.9, u, b.water + 0.1, sv * (w / 2 + 0.3), 0, 0.3 * sv);
    } else {
      // 木板橋面：一片片橫向木板順著拱度排
      for (let u = -half + 0.2; u <= half - 0.2; u += 0.34) box(parts.plank, 0.3, 0.07, w, u, deck(u) - 0.035, 0, slopeAt(b, u), (Math.sin(u * 7.3) * 0.02));
      // 兩根縱樑（分段跟著拱度）
      for (const sv of [-1, 1]) for (let u = -half; u < half - 0.01; u += 1) {
        const um = u + 0.5; box(parts.beam, 1.02, 0.2, 0.18, um, deck(um) - 0.17, sv * (w / 2 - 0.25), slopeAt(b, um));
      }
      // 水中的支柱（每側兩根）＋橫撐
      for (const u of [b.w0 + 0.9, b.w1 - 0.9]) {
        for (const sv of [-1, 1]) { const top = deck(u) - 0.25, bot = gAt(u, sv * (w / 2 - 0.25)) - 0.4; box(parts.beam, 0.22, top - bot, 0.22, u, (top + bot) / 2, sv * (w / 2 - 0.25)); }
        box(parts.beam, 0.16, 0.16, w - 0.3, u, deck(u) - 0.45, 0);
      }
      // 扶手：每 1.75 m 一根柱子，柱頂架橫木
      for (const sv of [-1, 1]) {
        const v0 = sv * (w / 2 - 0.08);
        const posts = []; for (let u = -half + 0.4; u <= half - 0.39; u += (L - 0.8) / 8) posts.push(u);
        for (const u of posts) box(parts.beam, 0.14, 1.05, 0.14, u, deck(u) + 0.45, v0);
        for (let i = 0; i < posts.length - 1; i++) {
          const ua = posts[i], ub = posts[i + 1], ya = deck(ua) + 0.92, yb = deck(ub) + 0.92, um = (ua + ub) / 2;
          box(parts.plank, Math.hypot(ub - ua, yb - ya) + 0.06, 0.09, 0.12, um, (ya + yb) / 2, v0, Math.atan2(yb - ya, ub - ua));
          const yc = (ya + yb) / 2 - 0.42; box(parts.beam, Math.hypot(ub - ua, yb - ya), 0.06, 0.06, um, yc, v0, Math.atan2(yb - ya, ub - ua));
        }
        for (let u = -half + 0.5; u <= half - 0.5; u += 0.5) colliders.push(world(b, u, sv * (w / 2 - 0.05), 0.24));
      }
    }
    for (const [k, mat] of [['stone', stone], ['cap', cap], ['plank', plank], ['beam', beam]]) {
      if (!parts[k].length) continue;
      const geo = mergeGeometries(parts[k].map((x) => (x.index ? x.toNonIndexed() : x)), false);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
    }
    root.add(g);
  }
  scene.add(root);
  return { root, list: bridges() };
}
/** 本地 (u, v) → 世界座標的碰撞圓。 */
function world(b, u, v, r) { return { x: b.cx + b.ux * u - b.uz * v, z: b.cz + b.uz * u + b.ux * v, r, bridge: b.id }; }
