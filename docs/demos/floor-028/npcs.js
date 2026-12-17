// 第 028 層五位 NPC【本計畫原創，照 floors/floor-028/npcs/*.md 的外貌、口頭禪與對話鉤子】：
// 凜（布告欄右半邊）、赫爾嘉（狼燈亭門口擦燈）、索爾維（風旗塔門口拿記錄簿看旗）、托爾格（鍛冶場打鐵）、葛雷（公會聯絡所桌邊畫陣形）。
// 每人各有雕塑身體（npc-body.js）、站位、待機動作；走近出現提示，按 E 對話、再按 E 下一句、走開就結束。
// AI-assisted（Claude），human_curator: @clktease。
import * as THREE from 'three';
import { Sculpt, K, assemble } from './npc-body.js';

const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const mixHex = (c, hex, t) => c.lerp(new THREE.Color(hex), Math.max(0, Math.min(1, t)));

// ---------------- 通用部件 ----------------
function body(o) {
  const b = new Sculpt();
  const bw = o.bw || 1, sw = o.sw || 1;
  for (const s of [-1, 1]) {
    b.cap([s * 0.092 * bw, 0.93, 0], [s * 0.1, 0.5, 0.012], 0.078 * bw, 0.058, o.pants, K.CLOTH, 0.03);
    b.cap([s * 0.1, 0.5, 0.012], [s * 0.1, 0.15, -0.01], 0.056, 0.045, o.pants, K.CLOTH, 0.02);
    b.ell([s * 0.1, 0.5, 0.04], [0.045, 0.05, 0.03], o.pants, K.CLOTH, 0.03);
    b.cap([s * 0.1, 0.12, -0.016], [s * 0.1, o.bootTop || 0.34, -0.006], 0.062, 0.058, o.boots, K.LEATHER, 0.02);
    b.ell([s * 0.1, 0.058, 0.045], [0.058, 0.056, 0.125], o.boots, K.LEATHER, 0.03);
    b.box([s * 0.1, 0.014, 0.045], [0.06, 0.014, 0.13], 0.012, 0x2a2018, K.LEATHER, 0.008);
    b.ell([s * 0.1, (o.bootTop || 0.34) - 0.01, -0.006], [0.068, 0.02, 0.066], o.boots, K.LEATHER, 0.008);   // 靴口反摺
  }
  b.ell([0, 0.96, 0], [0.165 * bw, 0.12, 0.115], o.pants, K.CLOTH, 0.05);
  b.ell([0, 1.1, 0.0], [0.15 * bw, 0.13, 0.105], o.tunic, K.CLOTH, 0.06);
  b.ell([0, 1.28, 0.008], [0.185 * bw, 0.17, 0.12], o.tunic, K.CLOTH, 0.06);
  for (const s of [-1, 1]) b.cap([s * 0.05, 1.395, 0], [s * 0.19 * sw, 1.41, -0.006], 0.068 * Math.sqrt(bw), 0.064, o.tunic, K.CLOTH, 0.05);
  b.cap([0, 1.38, 0], [0, 1.55, 0.014], 0.052 * Math.sqrt(bw), 0.046, o.skin, K.SKIN, 0.03);
  if (o.belt) {
    b.ell([0, 1.0, 0], [0.168 * bw, 0.032, 0.122], o.belt, K.LEATHER, 0.004);
    b.box([0, 1.0, 0.118], [0.03, 0.026, 0.01], 0.004, 0x8d7a52, K.METAL, 0.003);
  }
  return b;
}
function head(o) {
  const h = new Sculpt();
  const skinPaint = (x, y, z, c) => {
    const m = Math.hypot(x / 1.6, y - 0.036, z - 0.1);
    if (m < 0.018) mixHex(c, o.lips || 0xa05a50, (0.018 - m) / 0.01);
    if (o.paint) o.paint(x, y, z, c);
  };
  if (o.hair) o.hair(h);                                       // 頭髮先放（之後的臉會從挖開的窗口露出來）
  h.setLayer(1);
  h.ell([0, 0.11, 0.008], [0.094 * (o.hw || 1), 0.112, 0.1], o.skin, K.SKIN, 0, undefined, skinPaint);
  h.ell([0, 0.047, 0.03], [0.074 * (o.jw || 1), 0.07, 0.08], o.skin, K.SKIN, 0.04, undefined, skinPaint);
  h.ell([0, 0.004, 0.05], [0.04 * (o.jw || 1), 0.03, 0.046], o.skin, K.SKIN, 0.03, undefined, skinPaint);
  h.ell([0, 0.086, 0.1], [0.015, 0.03, 0.022], o.skin, K.SKIN, 0.016, [-0.25, 0, 0], skinPaint);
  h.ell([0, 0.062, 0.114], [0.013 * (o.nose || 1), 0.011, 0.012], o.skin, K.SKIN, 0.01, undefined, skinPaint);
  for (const s of [-1, 1]) {
    h.ell([s * 0.093, 0.088, 0.0], [0.014, 0.03, 0.022], o.skin, K.SKIN, 0.012, undefined, skinPaint);
    h.ell([s * 0.038, 0.074, 0.086], [0.026, 0.018, 0.02], o.skin, K.SKIN, 0.02, undefined, skinPaint);
    h.cutSph([s * 0.034, 0.099, 0.1], 0.0185, 0.012);
    h.ell([s * 0.036, 0.124, 0.097], [0.026, 0.0075, 0.011], o.brow, K.HAIR, 0.006, [0, 0, s * (o.browTilt || 0.12)]);
  }
  h.cutEll([0, 0.036, 0.106], [0.024, 0.0035, 0.014], 0.004);
  if (o.beard) { h.setLayer(2); o.beard(h); }
  return h;
}
function upper(o, s) {
  const u = new Sculpt(), aw = o.aw || 1;
  u.sph([0, 0, 0], 0.064 * aw, o.sleeve, K.CLOTH, 0);
  u.cap([0, 0, 0], [0, -0.29, 0], 0.056 * aw, 0.046 * aw, o.sleeve, K.CLOTH, 0.03);
  if (o.upperExtra) o.upperExtra(u, s);
  return u;
}
function fore(o, s) {
  const f = new Sculpt(), aw = o.aw || 1, foreCol = o.bareFore ? o.skin : o.sleeve, foreKind = o.bareFore ? K.SKIN : K.CLOTH;
  f.sph([0, 0, 0], 0.049 * aw, foreCol, foreKind, 0);
  f.cap([0, 0, 0], [0, -0.21, -0.004], 0.048 * aw, 0.036 * aw, foreCol, foreKind, 0.03);
  if (o.cuff) f.ell([0, -0.19, -0.004], [0.044 * aw, 0.028, 0.044 * aw], o.cuff, o.cuffKind ?? K.CLOTH, 0.01);
  const hand = o.glove || o.skin, hk = o.glove ? K.LEATHER : K.SKIN;
  f.cap([0, -0.2, -0.004], [0, -0.235, -0.004], 0.03 * aw, 0.033 * aw, hand, hk, 0.015);
  f.ell([0, -0.27, -0.006], [0.022 * aw, 0.048, 0.04 * aw], hand, hk, 0.02);
  for (let k = 0; k < 4; k++) f.ell([0, -0.305, -0.03 + k * 0.019], [0.018 * aw, 0.022, 0.011], hand, hk, 0.008);
  f.cap([s ? -0.008 : 0.008, -0.245, -0.035], [s ? -0.006 : 0.006, -0.285, -0.05], 0.012 * aw, 0.01, hand, hk, 0.01);
  if (o.foreExtra) o.foreExtra(f, s);
  return f;
}
function rig(o, extraBody) {
  const b = body(o);
  if (extraBody) extraBody(b);
  return assemble({
    body: b, head: head(o), upper: [upper(o, 0), upper(o, 1)], fore: [fore(o, 0), fore(o, 1)],
    shoulder: [0.2 * (o.sw || 1), 1.415, -0.004], neck: [0, 1.53, 0.012], a: 0.29, b: 0.275,
    eyes: [[-0.034, 0.1, 0.09], [0.034, 0.1, 0.09]], eyeR: 0.0135, iris: o.iris, props: o.props, step: 0.0125
  });
}

// ---------------- 小道具 ----------------
const M = {
  wood: new THREE.MeshStandardMaterial({ color: 0x6e5038, roughness: 0.8 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.4, metalness: 0.85 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.95 }),
  cover: new THREE.MeshStandardMaterial({ color: 0x6a4e34, roughness: 0.7 }),
  logcover: new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.6 }),
  rag: new THREE.MeshStandardMaterial({ color: 0xcfc3a6, roughness: 1 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x8fa2ab, roughness: 1, side: THREE.DoubleSide }),
  hot: new THREE.MeshStandardMaterial({ color: 0x401008, emissive: 0xff6a1a, emissiveIntensity: 2.2, roughness: 0.6 })
};
function book(cover, w = 0.15, h = 0.2, t = 0.025, open = true) {
  const g = new THREE.Group();
  if (open) {
    for (const s of [-1, 1]) {
      const half = new THREE.Group(); half.rotation.y = s * 0.25; g.add(half);
      const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.006), cover); c.position.set(s * w / 2, 0, -0.003); half.add(c);
      const p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, h - 0.012, t * 0.5), M.paper); p.position.set(s * (w / 2 - 0.004), 0, t * 0.25); half.add(p);
      for (let k = 0; k < 6; k++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.003, 0.001), M.logcover); ln.position.set(s * w * 0.5, h * 0.35 - k * h * 0.12, t * 0.5 + 0.001); half.add(ln); }
    }
  } else g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, t), cover));
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function attach(obj, { y = -0.27, z = -0.0, rx = 0, ry = 0, rz = 0, x = 0 } = {}) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.add(obj); return g; }

// ================= 五位 NPC =================
const CHARS = {
  // 凜：小個子、補了又補的斗篷（每塊補丁顏色不同、縫線）、腰間獵刀、畫滿碎石路的筆記
  rin: () => {
    const PATCH = [0x6b5a44, 0x4e5a48, 0x7a4a3a, 0x5a5466, 0x8a7a55, 0x46525a, 0x6e6250, 0x5b3f35, 0x77705a];
    const patch = (x, y, z, c) => {
      const a = Math.atan2(x, z), u = a * 2.4 + 9, v = y * 7.0 + Math.floor(u) * 0.41;
      const cu = Math.floor(u), cv = Math.floor(v), fu = u - cu, fv = v - cv;
      c.setHex(PATCH[hash(cu, cv) % PATCH.length]);
      const edge = Math.min(fu, 1 - fu, fv * 0.8, (1 - fv) * 0.8);
      if (edge < 0.035) c.multiplyScalar(0.5);
      else if (edge < 0.08 && Math.floor(y * 160 + a * 25) % 2 === 0) c.offsetHSL(0, -0.05, 0.12);
    };
    const notebook = book(M.cover, 0.12, 0.16);
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6), M.wood); pencil.rotation.x = 1.2;
    const o = {
      bw: 0.86, sw: 0.9, skin: 0xd7b59a, pants: 0x3e3a36, boots: 0x5a4330, tunic: 0x4a5058, belt: 0x3a2a1e, sleeve: 0x33402f, cuff: 0x5b3f35, iris: 0x3a2a20,
      brow: 0x1e1a18, lips: 0xa86a60, jw: 0.92,
      hair: (h) => {
        h.ell([0, 0.128, -0.006], [0.104, 0.112, 0.11], 0x1e1a18, K.HAIR, 0);
        h.ell([0, 0.155, 0.075], [0.088, 0.045, 0.045], 0x1e1a18, K.HAIR, 0.02, [0.3, 0, 0]);
        for (const s of [-1, 1]) h.ell([s * 0.078, 0.06, 0.005], [0.04, 0.075, 0.08], 0x1e1a18, K.HAIR, 0.03);
        h.cutBox([0, 0.06, 0.1], [0.072, 0.07, 0.06], 0.02, 0.02);
      },
      props: { L: attach(notebook, { y: -0.29, z: -0.05, rx: -0.4, ry: 0.5 }), R: attach(pencil, { y: -0.29, z: -0.03 }) }
    };
    const n = rig(o, (b) => {
      b.setLayer(1);
      b.cap([0, 1.4, -0.015], [0, 0.6, -0.03], 0.17, 0.29, 0x6b5a44, K.CLOTH, 0.04, patch);
      b.ell([0, 1.35, -0.015], [0.205, 0.085, 0.145], 0x6b5a44, K.CLOTH, 0.04, undefined, patch);
      b.cutBox([0, 0.98, 0.25], [0.075, 0.5, 0.16], 0.03, 0.03);
      b.cutBox([0, 0.55, 0], [0.4, 0.05, 0.4], 0.01, 0.01);
      for (let k = 0; k < 9; k++) { const a = -0.9 + k * 0.22; b.ell([Math.sin(a) * 0.27, 0.62, Math.cos(a) * 0.27 - 0.03], [0.05, 0.05, 0.04], 0x6b5a44, K.CLOTH, 0.04, undefined, patch); }
      b.ell([0, 1.42, -0.135], [0.14, 0.07, 0.075], 0x5a5466, K.CLOTH, 0.03, undefined, patch);       // 放下的兜帽
      b.setLayer(2);
      b.sph([0, 1.385, 0.12], 0.018, 0x8d7a52, K.METAL, 0.005);
      b.box([-0.05, 0.94, 0.12], [0.02, 0.11, 0.012], 0.008, 0x3a2a1e, K.LEATHER, 0.004, [0, 0, 0.35]);     // 獵刀刀鞘
      b.cap([-0.085, 1.04, 0.125], [-0.1, 1.1, 0.125], 0.013, 0.012, 0x2a2018, K.LEATHER, 0.003);
      b.box([0.06, 0.9, 0.125], [0.05, 0.065, 0.014], 0.006, 0x6a4e34, K.LEATHER, 0.003);                  // 腰間的另一本舊筆記
    });
    return { n, H: 1.55, idle: rinIdle };
  },
  // 赫爾嘉：約六十歲、頭髮盤得很緊、圍裙口袋裡一盒火柴；披肩、長裙
  helga: () => {
    const rag = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 1), M.rag); rag.scale.set(1.2, 0.8, 1);
    const o = {
      bw: 1.1, sw: 1.0, skin: 0xd9b8a0, pants: 0x34402f, boots: 0x3a2c22, tunic: 0x3d4a3a, sleeve: 0x3d4a3a, cuff: 0xcabfa4, iris: 0x4a5a5a,
      brow: 0x6e6a64, lips: 0x9a6058, bootTop: 0.2,
      paint: (x, y, z, c) => { if (Math.abs(Math.abs(x) - 0.055) < 0.01 && y > 0.085 && y < 0.105 && z > 0.07) c.multiplyScalar(0.85); },
      hair: (h) => {
        h.ell([0, 0.126, -0.012], [0.1, 0.106, 0.106], 0x8a8580, K.HAIR, 0);
        h.sph([0, 0.155, -0.112], 0.05, 0x7e7974, K.HAIR, 0.02);
        h.ell([0, 0.155, -0.112], [0.056, 0.016, 0.056], 0x6b4a36, K.CLOTH, 0.004, [0.5, 0, 0]);   // 髮髻上的布帶
        h.cutBox([0, 0.055, 0.1], [0.076, 0.072, 0.06], 0.02, 0.02);
      },
      props: { R: attach(rag, { y: -0.29, z: -0.03 }) }
    };
    const n = rig(o, (b) => {
      b.setLayer(1);
      b.cap([0, 1.06, 0], [0, 0.14, 0.0], 0.165, 0.3, 0x3d4a3a, K.CLOTH, 0.05);               // 長裙
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; b.ell([Math.sin(a) * 0.29, 0.2, Math.cos(a) * 0.29], [0.045, 0.08, 0.045], 0x3d4a3a, K.CLOTH, 0.05); }
      b.setLayer(2);
      b.box([0, 0.72, 0.15], [0.17, 0.36, 0.02], 0.02, 0xd4c9ae, K.CLOTH, 0.01, [-0.2, 0, 0]);   // 圍裙
      b.box([0, 1.17, 0.125], [0.11, 0.11, 0.015], 0.02, 0xd4c9ae, K.CLOTH, 0.01);
      b.ell([0, 1.04, 0.0], [0.17, 0.028, 0.128], 0xd4c9ae, K.CLOTH, 0.004);
      b.box([0.075, 0.67, 0.2], [0.058, 0.055, 0.012], 0.008, 0xb8ab8e, K.CLOTH, 0.004, [-0.2, 0, 0]);   // 口袋
      b.box([0.075, 0.735, 0.205], [0.028, 0.018, 0.011], 0.003, 0xa0281e, K.CLOTH, 0.002, [-0.2, 0, 0.1]); // 火柴盒
      b.box([0.075, 0.752, 0.206], [0.024, 0.004, 0.009], 0.002, 0xd8c8a0, K.CLOTH, 0.001, [-0.2, 0, 0.1]);
      b.ell([0, 1.37, -0.015], [0.215, 0.08, 0.145], 0x6b4a36, K.CLOTH, 0.04);                  // 披肩
      for (const s of [-1, 1]) b.cap([s * 0.13, 1.37, 0.08], [s * 0.035, 1.22, 0.128], 0.03, 0.022, 0x6b4a36, K.CLOTH, 0.03);
    });
    return { n, H: 1.6, idle: helgaIdle };
  },
  // 索爾維：約五十歲、臉被風吹得又乾又紅、短鬍子；左手腕纏著褪色的布條（全層第一面風標）；長外套、圍巾、記錄簿
  solvi: () => {
    const logbook = book(M.logcover, 0.17, 0.23, 0.03);
    const quill = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.005, 0.14, 6), M.paper); quill.rotation.x = 1.1;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.16, 1, 6), M.cloth); strip.geometry.translate(0, -0.08, 0);
    const o = {
      bw: 1.0, sw: 1.04, skin: 0xc99a82, pants: 0x3c3630, boots: 0x4a3626, tunic: 0x3a4352, sleeve: 0x3a4352, cuff: 0x2f3744, iris: 0x4a6070,
      brow: 0x6e6050, lips: 0x9a5a50, nose: 1.15, belt: 0x2e2218,
      paint: (x, y, z, c) => {
        const cheek = Math.min(Math.hypot(x - 0.042, y - 0.07, z - 0.088), Math.hypot(x + 0.042, y - 0.07, z - 0.088));
        mixHex(c, 0xb0584a, (0.035 - cheek) / 0.03 * 0.55);
        mixHex(c, 0xb0584a, (0.03 - Math.hypot(x, y - 0.065, z - 0.11)) / 0.03 * 0.6);
      },
      hair: (h) => { h.ell([0, 0.138, -0.022], [0.108, 0.104, 0.114], 0x4e463e, K.HAIR, 0); h.ell([0, 0.2, 0.02], [0.08, 0.04, 0.07], 0x4e463e, K.HAIR, 0.03); h.cutBox([0, 0.06, 0.11], [0.085, 0.08, 0.06], 0.02, 0.02); },
      beard: (h) => {
        h.ell([0, 0.022, 0.056], [0.084, 0.064, 0.074], 0x7a6c5a, K.HAIR, 0.012);
        h.ell([0, -0.03, 0.08], [0.045, 0.04, 0.04], 0x7a6c5a, K.HAIR, 0.02);
        h.ell([0, 0.05, 0.1], [0.03, 0.01, 0.014], 0x7a6c5a, K.HAIR, 0.006);
        h.cutEll([0, 0.036, 0.108], [0.022, 0.006, 0.02], 0.004);
      },
      foreExtra: (f, s) => { if (!s) { for (let k = 0; k < 3; k++) f.ell([0, -0.17 - k * 0.014, -0.004], [0.043, 0.008, 0.043], 0x8fa2ab, K.CLOTH, 0.004, [0.1 * k, 0, 0.1]); } },
      props: { L: attach(logbook, { y: -0.3, z: -0.06, rx: -0.5, ry: -0.4 }), R: attach(quill, { y: -0.29, z: -0.03 }) }
    };
    const n = rig(o, (b) => {
      b.setLayer(1);
      b.ell([0, 1.27, 0.005], [0.2, 0.19, 0.13], 0x3a4352, K.CLOTH, 0.02);
      b.cap([0, 1.08, -0.005], [0, 0.42, -0.015], 0.17, 0.25, 0x3a4352, K.CLOTH, 0.04);
      b.cutBox([0, 0.72, 0.21], [0.035, 0.32, 0.1], 0.02, 0.02);
      b.ell([0, 1.475, 0.0], [0.105, 0.065, 0.09], 0x3a4352, K.CLOTH, 0.02);                    // 立領
      for (let k = 0; k < 5; k++) b.sph([0.045, 1.33 - k * 0.09, 0.122 + (k < 2 ? 0.006 : 0)], 0.011, 0x8d7a52, K.METAL, 0.003);
      b.ell([0, 1.0, 0], [0.185, 0.03, 0.135], 0x2e2218, K.LEATHER, 0.004);
      b.box([0, 1.0, 0.134], [0.028, 0.024, 0.008], 0.004, 0x8d7a52, K.METAL, 0.002);
      b.setLayer(2);
      b.ell([0, 1.45, 0.03], [0.09, 0.042, 0.085], 0xa08a3a, K.CLOTH, 0.02);                    // 圍巾
      b.cap([0.03, 1.43, 0.1], [0.05, 1.2, 0.155], 0.03, 0.026, 0xa08a3a, K.CLOTH, 0.02);
      b.box([0.05, 1.17, 0.16], [0.028, 0.01, 0.006], 0.003, 0x6e5a24, K.CLOTH, 0.004);
    });
    n.windStrip = strip;
    n.arms[0].fo.add(strip); strip.position.set(0.04, -0.18, -0.01);
    return { n, H: 1.77, idle: solviIdle };
  },
  // 托爾格：約四十五歲、雙臂粗壯、臉上一層煤灰、狼皮圍裙；捲起的袖子、皮護腕、錘與火鉗
  torg: () => {
    const hammer = new THREE.Group();
    { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.38, 8), M.wood); h.rotation.x = Math.PI / 2; h.position.z = -0.12; hammer.add(h);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.15), M.iron); hd.rotation.y = Math.PI / 2; hd.position.z = -0.3; hammer.add(hd);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 10), M.iron); f.rotation.z = Math.PI / 2; f.position.set(0.075, 0, -0.3); hammer.add(f); }
    const tongs = new THREE.Group();
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.42), M.iron); t.position.set(s * 0.008, 0, -0.2); t.rotation.y = s * 0.03; tongs.add(t); }
    const hot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.16), M.hot); hot.position.z = -0.46; tongs.add(hot);
    hammer.traverse((m) => { if (m.isMesh) m.castShadow = true; }); tongs.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    const soot = (x, y, z, c) => {
      const s = Math.sin(x * 95 + y * 41) * Math.sin(z * 77 - y * 63) + 0.5 * Math.sin(x * 210 - z * 160);
      if (s > 0.25) c.multiplyScalar(0.55 + 0.25 * (1 - Math.min(1, (s - 0.25) * 2)));
      if (y > 0.05 && y < 0.09 && z > 0.07) c.multiplyScalar(0.85);
    };
    const o = {
      bw: 1.24, sw: 1.12, aw: 1.32, skin: 0xb98a6c, pants: 0x3a2e26, boots: 0x2e231b, tunic: 0x8d8070, sleeve: 0x8d8070, iris: 0x2a1d14,
      brow: 0x2a201a, lips: 0x8a5048, jw: 1.12, hw: 1.04, bareFore: true, cuff: 0x4a3426, cuffKind: K.LEATHER, glove: 0x4a3426, belt: 0x2e2218, paint: soot,
      hair: (h) => {
        h.ell([0, 0.14, -0.012], [0.098, 0.09, 0.103], 0x2a201a, K.HAIR, 0);
        h.ell([0, 0.165, 0.0], [0.105, 0.03, 0.108], 0x6a2c20, K.CLOTH, 0.01);                 // 頭巾
        h.cutBox([0, 0.07, 0.1], [0.08, 0.075, 0.06], 0.02, 0.02);
      },
      beard: (h) => { h.ell([0, 0.05, 0.1], [0.045, 0.014, 0.02], 0x2a201a, K.HAIR, 0.008); for (const s of [-1, 1]) h.ell([s * 0.04, 0.034, 0.096], [0.012, 0.022, 0.012], 0x2a201a, K.HAIR, 0.006); },
      upperExtra: (u) => { u.ell([0, -0.2, 0], [0.068, 0.035, 0.068], 0x8d8070, K.CLOTH, 0.012); u.ell([0, -0.24, 0], [0.054, 0.05, 0.054], 0xb98a6c, K.SKIN, 0.02); },
      props: { R: attach(hammer, { y: -0.28, z: -0.0 }), L: attach(tongs, { y: -0.28, z: 0 }) }
    };
    const n = rig(o, (b) => {
      b.setLayer(1);
      b.box([0, 0.88, 0.155], [0.215, 0.42, 0.035], 0.03, 0x6d6157, K.FUR, 0.02, [-0.12, 0, 0]);     // 狼皮圍裙
      b.box([0, 1.3, 0.15], [0.16, 0.15, 0.03], 0.03, 0x6d6157, K.FUR, 0.03);
      for (let k = 0; k < 9; k++) b.ell([-0.2 + k * 0.05, 0.46 + (k % 2) * 0.02, 0.2], [0.03, 0.05, 0.022], 0x5e534a, K.FUR, 0.02);   // 毛邊
      for (const s of [-1, 1]) b.ell([s * 0.21, 0.88, 0.12], [0.02, 0.3, 0.04], 0x6d6157, K.FUR, 0.02);
      b.setLayer(2);
      for (const s of [-1, 1]) { b.cap([s * 0.13, 1.43, 0.14], [s * 0.12, 1.47, -0.02], 0.018, 0.018, 0x3a2a1e, K.LEATHER, 0.005); b.cap([s * 0.12, 1.47, -0.02], [s * 0.1, 1.15, -0.13], 0.018, 0.018, 0x3a2a1e, K.LEATHER, 0.005); }
      b.ell([0, 1.0, 0], [0.21, 0.034, 0.145], 0x2e2218, K.LEATHER, 0.004);
      for (const s of [-1, 1]) b.sph([s * 0.12, 1.42, 0.165], 0.012, 0x8d7a52, K.METAL, 0.002);
    });
    n.hot = hot;
    return { n, H: 1.8, idle: torgIdle };
  },
  // 葛雷：三十出頭、身材厚實、右肩甲上一道修補過的爪痕；鐵爪聯隊的紅腰帶、胸甲、棉甲、長槍與塔盾
  gray: () => {
    const o = {
      bw: 1.26, sw: 1.12, aw: 1.18, skin: 0xcfa486, pants: 0x3a352f, boots: 0x2e2620, tunic: 0x6b5f4f, sleeve: 0x6b5f4f, iris: 0x3a4a40,
      brow: 0x3a2c22, lips: 0x9a6052, jw: 1.15, glove: 0x3a2a1e, cuff: 0x4a3426, cuffKind: K.LEATHER, belt: 0x2a2018,
      paint: (x, y, z, c) => { if (y < 0.065 && z > 0.02) mixHex(c, 0x6a5a50, 0.35); },
      hair: (h) => { h.ell([0, 0.148, -0.016], [0.097, 0.08, 0.1], 0x3a2c22, K.HAIR, 0); h.ell([0.02, 0.19, 0.05], [0.07, 0.025, 0.05], 0x3a2c22, K.HAIR, 0.02, [0, 0, -0.2]); h.cutBox([0, 0.075, 0.1], [0.08, 0.075, 0.06], 0.02, 0.02); },
      upperExtra: (u, s) => {
        if (s) {   // 右肩甲：圓頂鐵甲、三道爪痕、鉚上的補片
          u.ell([0, -0.02, 0], [0.098, 0.085, 0.095], 0x6e7378, K.METAL, 0.01);
          u.ell([0, -0.08, 0], [0.09, 0.05, 0.09], 0x6e7378, K.METAL, 0.01);
          for (let k = 0; k < 3; k++) u.cutCap([0.095, 0.04 - k * 0.03, -0.05 + k * 0.012], [0.1, -0.03 - k * 0.03, 0.06 + k * 0.012], 0.007, 0.005, 0.003);
          u.box([0.098, -0.04, 0.01], [0.012, 0.035, 0.04], 0.006, 0x9a8f80, K.METAL, 0.003, [0, 0, 0.15]);
          for (const [yy, zz] of [[-0.01, -0.02], [-0.01, 0.04], [-0.07, -0.02], [-0.07, 0.04]]) u.sph([0.108, yy, zz], 0.008, 0x5a5048, K.METAL, 0.002);
        } else u.ell([0, -0.03, 0], [0.085, 0.07, 0.085], 0x4a3426, K.LEATHER, 0.01);
        for (let k = 0; k < 4; k++) u.ell([0, -0.12 - k * 0.04, 0], [0.06, 0.008, 0.06], 0x5a4f40, K.CLOTH, 0.006);
      },
      foreExtra: (f) => f.cap([0, -0.06, -0.004], [0, -0.18, -0.004], 0.052, 0.044, 0x4a3426, K.LEATHER, 0.008)
    };
    const n = rig(o, (b) => {
      b.setLayer(1);
      b.box([0, 1.25, 0.03], [0.205, 0.17, 0.125], 0.085, 0x6e7378, K.METAL, 0.01);                // 胸甲
      b.ell([0, 1.3, 0.1], [0.16, 0.11, 0.07], 0x6e7378, K.METAL, 0.03);
      b.cap([0, 1.32, 0.15], [0, 1.12, 0.15], 0.012, 0.012, 0x969ba0, K.METAL, 0.006);
      for (let k = 0; k < 3; k++) b.ell([0, 1.05 - k * 0.06, 0.03], [0.2 + k * 0.012, 0.03, 0.14 + k * 0.01], 0x737880, K.METAL, 0.006);
      b.cap([0, 0.95, 0], [0, 0.66, 0], 0.18, 0.21, 0x6b5f4f, K.CLOTH, 0.03);                       // 棉甲下擺
      b.cutBox([0, 0.7, 0.2], [0.03, 0.2, 0.1], 0.01, 0.01);
      b.ell([0, 0.98, 0], [0.205, 0.04, 0.15], 0x7d1c16, K.CLOTH, 0.006);                          // 聯隊紅腰帶
      b.ell([0.12, 0.9, 0.12], [0.035, 0.09, 0.02], 0x7d1c16, K.CLOTH, 0.01, [0, 0, -0.3]);
      b.ell([0, 1.48, -0.02], [0.11, 0.05, 0.09], 0x6b5f4f, K.CLOTH, 0.02);
    });
    return { n, H: 1.82, idle: grayIdle };
  }
};

// ---------------- 待機動作（目標都在身體座標） ----------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpW = new THREE.Vector3();
function toLocal(npc, w) { return npc.n.group.worldToLocal(tmpW.copy(w)).clone(); }
function rinIdle(npc, t, dt, near) {
  const { n } = npc, [L, R] = n.arms;
  L.target.set(-0.02, 1.07, 0.27); L.pole.set(-1, -0.6, -0.4);
  R.target.set(0.03 + 0.025 * Math.sin(t * 6.5), 1.09 + 0.008 * Math.sin(t * 13), 0.26); R.pole.set(1, -0.6, -0.4);
  const up = (t % 9) < 2.6;
  if (near) n.lookAt(near); else if (up) n.lookAt(V(0.3 * Math.sin(t * 0.6), 1.75, 1.0)); else n.lookAt(V(0, 1.05, 0.3), 0.02);
  if (up && !near) { R.target.set(0.06, 1.2, 0.32); }
}
function helgaIdle(npc, t, dt, near) {
  const { n } = npc, [L, R] = n.arms, lamp = npc.lampLocal;
  if (npc.talk) {                                               // 有人搭話：放下抹布、轉過來
    R.target.set(0.06, 0.98, 0.2); R.pole.set(1, -0.6, -0.4); L.target.set(-0.06, 0.97, 0.2); L.pole.set(-1, -0.6, -0.4);
    if (near) n.lookAt(near); return;
  }
  const a = t * 4.2;
  if (npc.sp.wipe) {                                            // 站在櫃檯後擦檯面：右手畫圈、左手撐在檯邊
    R.target.set(lamp.x + 0.1 + 0.11 * Math.cos(a * 0.7), lamp.y + 0.02, lamp.z + 0.06 * Math.sin(a * 0.7)); R.pole.set(1, -0.4, -0.6);
    L.target.set(lamp.x - 0.26, lamp.y + 0.01, lamp.z - 0.05); L.pole.set(-1, -0.4, -0.6);
    if (near && (t % 11) > 5) n.lookAt(near); else n.lookAt(V(lamp.x + 0.1, lamp.y, lamp.z));
    return;
  }
  R.target.set(lamp.x + 0.07 * Math.cos(a), lamp.y + 0.055 * Math.sin(a), lamp.z - 0.1); R.pole.set(1, -1, -0.2);
  L.target.set(lamp.x - 0.04, lamp.y - 0.24, lamp.z - 0.06); L.pole.set(-1, -1, -0.2);
  if ((t % 11) > 8.5) { L.target.set(-0.19, 0.98, 0.05); L.pole.set(-1, 0, -0.5); }
  if (near && (t % 11) > 6) n.lookAt(near); else n.lookAt(lamp);
}
function solviIdle(npc, t, dt, near, ctx) {
  const { n } = npc, [L, R] = n.arms;
  const point = (t % 12) > 8.5;
  L.target.set(-0.03, 1.12, 0.28); L.pole.set(-1, -0.7, -0.3);
  if (point) { R.target.set(0.22, 1.95, 0.42); R.pole.set(1, 0, -0.6); n.lookAt(V(0.6, 3.5, 2.5)); }
  else { R.target.set(0.04 + 0.02 * Math.sin(t * 5), 1.14, 0.27); R.pole.set(1, -0.7, -0.3); if (near) n.lookAt(near); else n.lookAt(V(0, 1.1, 0.3), 0.2); }
  // 腕上的布條順著風飄
  if (n.windStrip && ctx.windFrom) { n.windStrip.rotation.set(0.6 + 0.25 * Math.sin(t * 9), 0, 0.3 * Math.sin(t * 6.3)); }
}
function torgIdle(npc, t, dt, near, ctx, fx) {
  const { n } = npc, [L, R] = n.arms, anv = npc.anvilLocal;
  const T = 1.15, cyc = Math.floor(t / T), u = (t % T) / T, rest = cyc % 5 === 4;
  const strike = V(anv.x + 0.03, anv.y + 0.13, anv.z - 0.02), top = V(anv.x + 0.14, anv.y + 0.62, anv.z - 0.28);
  let k;
  if (rest) k = 0.15; else if (u < 0.5) k = Math.sin(u / 0.5 * Math.PI / 2); else if (u < 0.62) k = 1 - (u - 0.5) / 0.12; else k = 0;
  R.target.copy(strike).lerp(top, k); R.pole.set(1, -0.3, -1);
  L.target.set(anv.x - 0.22, anv.y + 0.12, anv.z - 0.12); L.pole.set(-1, -0.5, -0.6);
  n.root.rotation.x = 0.1 + 0.06 * (1 - k);
  if (!rest && npc.lastU < 0.62 && u >= 0.62 && fx) fx(npc.anvilWorld);
  npc.lastU = u;
  if (near && rest) n.lookAt(near); else n.lookAt(V(anv.x, anv.y, anv.z), 0.1);
  n.hot && (n.hot.material.emissiveIntensity = 1.8 + 0.5 * Math.sin(t * 3));
}
function grayIdle(npc, t, dt, near) {
  const { n } = npc, [L, R] = n.arms, tb = npc.tableLocal;
  const ph = t % 10;
  if (ph < 6) { const a = t * 1.6; R.target.set(tb.x - 0.05 + 0.13 * Math.cos(a), tb.y + 0.03, tb.z + 0.02 + 0.1 * Math.sin(a)); }
  else { const k = (ph - 6) / 4; R.target.set(tb.x + 0.1 - k * 0.2, tb.y + 0.03, tb.z - 0.08 + Math.abs(k - 0.5) * 0.3); }
  R.pole.set(1, 0.2, -1);
  L.target.copy(npc.spearLocal); L.pole.set(-1, -0.4, -0.4);
  n.root.rotation.x = 0.14;
  if (near && ph > 7) n.lookAt(near); else n.lookAt(V(tb.x, tb.y, tb.z), 0.15);
}

// ---------------- 對話（照人物卡口頭禪與對話鉤子） ----------------
const DIR8 = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
const dirName = (x, z) => DIR8[(Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8];
const LINES = {
  rin: { name: '凜', role: '獨行者・布告欄右半邊', lines: [
    '（她的眼睛一直看著路面）「人越多，味道越重。」',
    '「碎石不會說謊。」',
    '「西坡那條碎石路？今天早上剛走過。斷柱後面的樹線有人狼斥候，別在那裡停。」',
    '「為什麼不組隊？……你知道一支隊伍的味道有多重嗎？」',
    '「路線我都貼在右半邊了，免費的。一個人也能活，這種方法應該讓每個人都知道。」'
  ] },
  helga: { name: '赫爾嘉', role: '旅店「狼燈亭」老闆', lines: [
    '「湯是熱的，你先坐下。」',
    '「燈亮了，今晚誰都別出城。」',
    '「煙燻山羊肉？吃了味道會變重，你自己想清楚。」',
    '（你問她燈為什麼只在暴風雨夜點。她看向城門，沒有回答。）',
    '「鐘響了，燈就亮。我跟索爾維從沒對過時間，也從沒錯過。」',
    '「床在裡面那個角落，累了就去躺。箱子是給你寄東西的，鑰匙在我這，東西不會少。」',
    '「布告板上的單子自己看。懸賞是真的，路線是凜貼的，其他的……看看就好。」'
  ] },
  solvi: { name: '索爾維', role: '風旗塔關守', lines: [
    '「看旗子，不要看天。」',
    (ctx) => { const [fx, fz] = ctx.windFrom; return `（他指著塔頂的旗子）「風從${dirName(fx, fz)}邊來，往${dirName(-fx, -fz)}吹，風速 ${Math.max(4, Math.round(ctx.windSpeed - 1))}–${Math.min(9, Math.round(ctx.windSpeed + 1))} m/s。站在狼的下風，牠們就聞不到你。」`; },
    '「風不會騙人，騙人的是你鼻子。」',
    '「記錄簿最後一頁為什麼空白？……給下一個人。」',
    '「鐘響了就回城。我再說一次：鐘響了，就回城。」'
  ] },
  torg: { name: '托爾格', role: '黑岩鍛冶場鍛造師', lines: [
    '（錘聲）「好鋼——」（錘聲）「——要好牙。」',
    '「煙囪為什麼在南邊？煙往南走，狼就不會往北來。」',
    '（他停下錘子）「利齒的行情？上個月還算公道，這個月聯隊又壓了價。不收沒素材，收了等於認了這個價。」',
    '「索爾維的旗桿鉚釘是我打的，每年送他一把新的。」',
    '「狼燈亭那盞燈的燈罩框，也是我打的。」'
  ] },
  gray: { name: '葛雷', role: '鐵爪聯隊隊長', lines: [
    '「一個人會死，一群人才能活。」',
    '「先排隊形，再談別的。」',
    '（他用手指在桌上畫出圓陣）「一個人能做到的，一群人都能做得更好。」',
    '「第 25 層？……站在一起的人活下來了。」（他突然停下來）「你會用盾嗎？」',
    '「索爾維的預報很準。可是隊形比風向重要。」'
  ] }
};

/** 建立五位 NPC，放到 town.spots；回傳 { update, tryTalk, list }。 */
export function createNpcs(scene, { town, heightAt, onUI }) {
  const list = [];
  // 打鐵火星：每次錘落在砧上噴一小撮
  const SN = 60, sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN * 3), sLife = new Float32Array(SN);
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,200,120,0.8)'); g.addColorStop(1, 'rgba(255,100,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c; })());
  const sparkPts = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.06, map: sTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPts.frustumCulled = false; scene.add(sparkPts);
  for (let i = 0; i < SN; i++) sPos[i * 3 + 1] = -100;
  let sNext = 0;
  const sparks = (w) => { for (let k = 0; k < 14; k++) { const i = sNext++ % SN; sPos[i * 3] = w.x; sPos[i * 3 + 1] = w.y + 0.02; sPos[i * 3 + 2] = w.z; const a = Math.random() * 6.28, sp = 0.8 + Math.random() * 2.2; sVel[i * 3] = Math.cos(a) * sp; sVel[i * 3 + 1] = 1 + Math.random() * 2.2; sVel[i * 3 + 2] = Math.sin(a) * sp; sLife[i] = 0.35 + Math.random() * 0.4; } };
  const stepSparks = (dt) => { for (let i = 0; i < SN; i++) { if (sLife[i] <= 0) { sPos[i * 3 + 1] = -100; continue; } sLife[i] -= dt; sVel[i * 3 + 1] -= 9 * dt; sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt; } sGeo.attributes.position.needsUpdate = true; };
  for (const key of ['rin', 'helga', 'solvi', 'torg', 'gray']) {
    const sp = town.spots[key]; if (!sp) continue;
    const { n, H, idle } = CHARS[key]();
    n.group.scale.setScalar(H / 1.75);
    n.group.position.set(sp.x, sp.y ?? heightAt(sp.x, sp.z), sp.z);
    n.group.rotation.y = sp.ry;
    scene.add(n.group);
    n.group.updateMatrixWorld(true);
    const npc = { key, n, idle, sp, info: LINES[key], line: -1, lastU: 0, turn: 0, talk: false, turnable: key !== 'torg' && key !== 'gray' };
    if (key === 'helga') npc.lampLocal = toLocal(npc, sp.lamp);
    if (key === 'torg') { npc.anvilWorld = town.anvil.clone(); npc.anvilLocal = toLocal(npc, town.anvil); }
    if (key === 'gray') {
      npc.tableLocal = toLocal(npc, town.grayTable);
      // 長槍立在左手邊、塔盾靠著桌腳
      const spear = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 2.5, 8), M.wood); shaft.position.y = 1.25; spear.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 4), M.iron); tip.position.y = 2.65; tip.scale.set(1, 1, 0.35); spear.add(tip);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.06, 8), M.iron); ring.position.y = 2.48; spear.add(ring);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0x7d1c16, roughness: 1 })); tassel.position.y = 2.4; tassel.rotation.x = Math.PI; spear.add(tassel);
      const local = V(-0.42, 0, 0.12); spear.position.copy(local); spear.rotation.z = 0.05;
      n.group.add(spear); spear.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      npc.spearLocal = V(-0.4, 1.12, 0.12);
      const shield = buildShield(); shield.position.set(0.55, 0, 0.55); shield.rotation.set(-0.22, -0.5, 0); n.group.add(shield);
    }
    list.push(npc);
  }
  let talking = null;
  const tmp = new THREE.Vector3();
  function update(t, dt, ctx) {
    stepSparks(dt);
    let best = null, bd = 3.2;
    for (const npc of list) {
      const d = Math.hypot(ctx.px - npc.n.group.position.x, ctx.pz - npc.n.group.position.z);
      const near = d < 5 ? npc.n.group.worldToLocal(tmp.set(ctx.px, ctx.py + 1.55, ctx.pz)).clone() : null;
      // 對話中轉身面向玩家（鍛冶師與隊長在桌邊／砧邊，只轉頭）
      npc.talk = npc === talking;
      if (npc.turnable) {
        const want = npc.talk ? Math.atan2(ctx.px - npc.n.group.position.x, ctx.pz - npc.n.group.position.z) : npc.sp.ry;
        let dA = want - npc.n.group.rotation.y; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
        npc.n.group.rotation.y += dA * Math.min(1, dt * 3);
      }
      npc.idle(npc, t + npc.key.length * 1.7, dt, near, ctx, sparks);
      npc.n.body.scale.y = 1 + 0.006 * Math.sin(t * 1.7 + npc.key.length);
      npc.n.pose(dt);
      if (d < bd) { bd = d; best = npc; }
    }
    if (talking && talking !== best) { talking.line = -1; talking = null; }
    onUI(best, talking, talking ? lineOf(talking, ctx) : null);
  }
  const lineOf = (npc, ctx) => { const l = npc.info.lines[npc.line % npc.info.lines.length]; return typeof l === 'function' ? l(ctx) : l; };
  function tryTalk(px, pz) {
    let best = null, bd = 3.2;
    for (const npc of list) { const d = Math.hypot(px - npc.n.group.position.x, pz - npc.n.group.position.z); if (d < bd) { bd = d; best = npc; } }
    if (!best) return false;
    best.line += 1; talking = best;
    return true;
  }
  return { update, tryTalk, list };
}

function buildShield() {
  const g = new THREE.Group();
  const face = new THREE.CylinderGeometry(0.9, 0.9, 1.15, 24, 1, true, -0.38, 0.76);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x6a1c16, roughness: 0.7, side: THREE.DoubleSide });
  const m = new THREE.Mesh(face, faceMat); m.position.set(0, 0.6, -0.86); g.add(m);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x5a5e64, roughness: 0.4, metalness: 0.85 });
  for (const y of [0.03, 1.17]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.018, 5, 20, 0.76), rimMat); r.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.38); r.position.set(0, y, -0.86); g.add(r); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.15, 0.03), rimMat); e.position.set(Math.sin(0.38 * s) * 0.9, 0.6, Math.cos(0.38) * 0.9 - 0.86); g.add(e); }
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), rimMat); boss.rotation.x = Math.PI / 2; boss.position.set(0, 0.62, 0.05); g.add(boss);
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.5, metalness: 0.6 });
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.01), clawMat); c.position.set(-0.11 + k * 0.11, 0.85, 0.045); c.rotation.z = 0.12; g.add(c); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
