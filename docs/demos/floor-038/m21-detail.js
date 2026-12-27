// AI-assisted（Claude Code）· 第 38 層 M21 第九步：細部後處理（road=21 且帶 art 時，由 m8-explore 於 m21-art 完成後呼叫）。human_reviewed: false
// 1 岩體外皮（m21-skin）改掛近景地表的材質：同一套世界座標岩層、草與碎石判定，洞口、山肩、岩簷與山坡之間沒有色差。材質跟著 m8-near-terrain 走（M20 換材質時下一幀跟上）。
// 2 洞內天光節奏：依岩窗開口與洞口的實際位置，算每個頂點看得到多少天空，調整地板、岩壁、柱、矮欄的頂點明暗；壁燈附近加一點暖色。
//   只是天光遮蔽的近似值，沒有畫任何陽光光斑，也不加光源（本層日照為正午高角度，直射光進不了岩廊；日照未改）。
import * as M21 from './m21-world.js';

export async function dress(api, group) {
  const { M8, W1 } = api, { clamp, ss } = W1, { Z, HW } = M21, info = { state: 'ok', skin: 0, lit: 0 }, by = (n) => group.children.find((m) => m.name === n);
  // ---- 1 岩體外皮
  const skin = by('m21-skin'), near = () => api.scene.getObjectByName('m8-near-terrain');
  if (skin && near()) {
    const pa = skin.geometry.attributes.position.array, ca = skin.geometry.attributes.color.array, na = skin.geometry.attributes.normal.array, memo = new Map(); // 配色用岩皮自己的坡度（至少 1.0＝岩），不用底下地形的：洞口腳下的地形是平草地，照它上色會在岩面上留一條草色帶
    for (let i = 0; i < pa.length; i += 3) {
      const x = pa[i], n = -pa[i + 2], ny = Math.max(0.25, Math.abs(na[i + 1])), g0 = [-na[i] / ny, na[i + 2] / ny], gl = Math.hypot(...g0) || 1e-3, gk = Math.max(1, 1 / gl), k = `${x.toFixed(2)},${n.toFixed(2)},${pa[i + 1].toFixed(2)},${g0[0].toFixed(1)},${g0[1].toFixed(1)}`; let c = memo.get(k);
      if (!c) { memo.set(k, c = api.colorAt(x, n, pa[i + 1], gl > 0.05 ? g0[0] * gk : 1, gl > 0.05 ? g0[1] * gk : 0)); }
      ca[i] = c[0]; ca[i + 1] = c[1]; ca[i + 2] = c[2];
    }
    skin.geometry.attributes.color.needsUpdate = true;
    const cache = new Map(), nocut = (src) => { // 不受觀景台細格片的地表挖空影響（與 m21-vista-build 同一種複本，共用著色器程式）
      let m = cache.get(src); if (m) return m;
      m = src.clone(); m.name = `${src.name || 'm8-near'}-m21`; const f = src.onBeforeCompile, ck = src.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => { if (typeof f === 'function') f.call(src, sh, r); sh.fragmentShader = sh.fragmentShader.replace('rockW = smoothstep(0.17, 0.31, rk);', 'rockW = max(0.94, smoothstep(0.17, 0.31, rk));'); }; // 岩皮一律是岩：M20 依坡度把緩面畫成草地，洞口腳與岩階會變成岩面上的一條草色帶（岩面本身仍有苔色）
      m.defines = Object.assign({}, src.defines, { M21_NOCUT: '' }); m.customProgramCacheKey = () => `${ck ? ck.call(src) : ''}|m21-skin`;
      cache.set(src, m); return m;
    };
    const sync = () => { const p = near(); if (p && p.material) { const w = nocut(p.material); if (skin.material !== w) skin.material = w; } };
    sync(); skin.onBeforeRender = sync; info.skin = pa.length / 9;
  }
  // ---- 2 洞內天光
  const gaps = (window.__m21 && window.__m21.gaps) || [], lampAt = (window.__m21 && window.__m21.lampAt) || [], wall = -HW.galL;
  const sky = (d, o, y) => { // 0–約 1.2：岩窗（每個開口對該點張的水平角＋窗光帶，隨離窗距離與高度衰減）＋兩端洞口
    const D = Math.max(0.35, o - wall), w = 0.3 + 0.2 * D, ds = d - 0.3 * D; let e = 0, q = 0;
    for (const [a, c] of gaps) { e += (Math.atan((c - d) / D) - Math.atan((a - d) / D)) / Math.PI; q += ss((ds - a) / w + 0.5) * ss((c - ds) / w + 0.5); } // q：偏向下游的窗光帶，邊緣隨距離變糊
    e = (0.4 * e + 0.62 * q) * Math.exp(-Math.max(0, D - 1) * 0.1) * (1 - 0.5 * ss((y - 2.0) / 3));
    return Math.min(1.25, 1.25 * e + 0.9 * Math.exp(-Math.max(0, d - Z.t1[0]) / 5) + 0.9 * Math.exp(-Math.max(0, Z.t2[1] - d) / 5));
  };
  for (const name of ['floor', 'rock', 'ashlar', 'stone']) {
    const m = by(`m21-art-${name}`); if (!m) continue;
    const pa = m.geometry.attributes.position.array, ca = m.geometry.attributes.color.array, na = m.geometry.attributes.normal.array;
    for (let i = 0; i < pa.length; i += 3) {
      const x = pa[i], n = -pa[i + 2]; if (x < -2130 || x > -1940 || n < 200 || n > 400) continue;
      const L = M21.lat(x, n, 8); if (!L || L.d < Z.t1[0] || L.d > Z.t2[1] || L.o > 5 || L.o < -5.4) continue;
      const y = pa[i + 1] - M21.roadD(L.d); if (y > 6.4 || y < -0.9) continue;
      if (L.o < wall + 0.35 && na[i] * M21.at(L.d).r[0] - na[i + 2] * M21.at(L.d).r[1] < -0.35) continue; // 柱與欄的谷側面本來就受光
      const e = sky(L.d, L.o, y), k = name === 'floor' ? 0.3 + 0.76 * e : 0.58 + 0.72 * e; let g = 0;
      for (const q of lampAt) { const r2 = (q - L.d) ** 2 + (L.o - 3.1) ** 2 + (y - 2.7) ** 2; if (r2 < 40) g += Math.exp(-r2 / 5); }
      g = clamp(g, 0, 1); ca[i] *= k + 0.8 * g; ca[i + 1] *= k + 0.55 * g; ca[i + 2] *= k * 0.98 + 0.28 * g; info.lit++;
    }
    m.geometry.attributes.color.needsUpdate = true;
  }
  return info;
}
