// AI-assisted（Claude Code）· 第 38 層 M14–M16 美術：three 包裝層（只在 ?view=walk｜fly&m13=city&art=14｜15｜16 時由 m13-walk 載入；未帶 art 時本檔與 m14-geo.js 都不載入）。
// 介面：initArt(api, ex, { level, street }) → { group, update(x, y, z), attach(), drop(), stats, label, note }。
// 幾何與配置全部來自 m14-geo.js（純資料，Node 可驗）；本檔只做：沿用街景既有的 M13 PBR 材質（不另載貼圖）、建合批網格、
// 小物分區的距離開關、把追加碰撞接進 M8、登記對照視點、工坊街三棟的配色對照（w14）。全部是疊加件：白盒、M12／M13／M13.5 量體與原碰撞不動。
// 任何一步失敗都由 m13-walk 接住：只卸掉本層，M13.5 全城照常。
import { buildArt, hookSolids, LIMIT } from './m14-geo.js';
import { groundOf } from './m21-ground.js'; // 只在 road=21 使用
import { city23 } from './m23-flag.js';

const MAT = { stone: 'm13-castle_stone', plaster: 'm13-plaster', roof: 'm13-roof', wood: 'm13-oak_wood', iron: 'm13-dark_iron', cobble: 'm13-pave_cobble', flag: 'm13-pave_stone', paint: 'm13-paint' };
const DETAIL = { on: 250, off: 285 }; // 小物分區：離分區包圍球表面的距離（m，含遲滯）
// 工坊街配色對照（14A，可回退的暫定色）：三棟灰泥改為鼠尾草綠、淡藍、蜜黃；其餘九棟與門窗、屋瓦不動
const RECOLOR = [['h40', '#e9c98a', '#cfd8b4'], ['h52', '#f6efe2', '#d9e4ea'], ['h61', '#e8bd8c', '#f1d48a']];
export const W14 = ['0', 'color', 'life', 'both', 'dense'], N15 = ['all', 'rock', 'veg'];

export async function initArt(api, ex, o) {
  const T = api.THREE, { M8, M10, W2 } = api, q = api.query, level = o.level, street = o.street, t0 = performance.now();
  const w14 = W14.includes(q.get('w14')) ? q.get('w14') : 'both', n15 = N15.includes(q.get('n15')) ? q.get('n15') : 'all', note = [];
  const src = {};
  street.group.traverse((ob) => { for (const m of [].concat(ob.material || [])) if (m && m.name && !src[m.name]) src[m.name] = m; });
  // &art=17：M16 累積版＋石門→林口自然樣段（m17-art.js／m17-geo.js，只在這裡動態載入）。樣段先建；失敗時只退掉樣段，改出完整的 M16（含原林道），並在狀態列註明。
  let s17 = null;
  if (level >= 17) {
    try { const mod = await import('./m17-art.js'); s17 = await mod.initSample(api, ex); }
    catch (e) { s17 = null; note.push(`M17 樣段未啟用，退回 M16 完整版：${e && e.message ? e.message : e}`); console.warn('[M17] 樣段建立失敗，退回 M16', e); document.body.dataset.m17 = 'fail'; }
  }
  const art = buildArt({ W1: api.W1, W2, M8, M10, M11: api.M11 }, Math.min(level, 16), { w14, n15, m17: !!s17, r21: q.get('road') === '21', ground21: api.M21 && api.M21.ON ? groundOf(api) : null, kit21: !!(api.M21 && api.M21.KIT), c23: city23(q), out22: !!api.M22, streetBlocked: (u, v) => { try { return !!street.blocked(u, v); } catch (e) { return false; } } });
  if (art.stats.tris > LIMIT.tris || art.stats.meshes > LIMIT.meshes) throw new Error(`M14–M16 疊加件超過上限（${art.stats.tris} 面／${art.stats.meshes} 網格）`);

  // ---------------------------------------------------------------- 材質：沿用街景具名材質；缺的以頂點色標準材質代替並註明
  const mats = {}, missing = [];
  for (const [k, name] of Object.entries(MAT)) {
    if (src[name]) mats[k] = src[name];
    else { missing.push(name); mats[k] = new T.MeshStandardMaterial({ name: `m14-fallback-${k}`, vertexColors: true, roughness: 0.92, metalness: 0 }); }
  }
  if (src['m13-paint']) { mats.paint = src['m13-paint'].clone(); mats.paint.name = 'm14-paint'; mats.paint.side = T.FrontSide; } // 薄片已在幾何端出雙面，材質固定單面
  mats.glow = new T.MeshBasicMaterial({ name: 'm14-glow', vertexColors: true, toneMapped: false }); // 燈、燈籠、火盆：自發光色塊（不加光源、不逐窗開燈）
  mats.water = new T.MeshStandardMaterial({ name: 'm14-water', vertexColors: true, roughness: 0.16, metalness: 0, side: T.DoubleSide });
  if (missing.length) note.push(`缺少街景材質 ${missing.join('、')}，改用無貼圖替代`);

  // ---------------------------------------------------------------- 合批網格（每個「分區×材質×是否投影」一個）
  const group = new T.Group(), detail = [], own = [mats.glow, mats.water, ...(mats.paint.name === 'm14-paint' ? [mats.paint] : []), ...Object.values(mats).filter((m) => m.name.startsWith('m14-fallback'))];
  group.name = 'm14-art';
  let castTris = 0;
  for (const b of art.buckets) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.BufferAttribute(b.n, 3)); g.setAttribute('color', new T.BufferAttribute(b.c, 3));
    if (b.uv) g.setAttribute('uv', new T.BufferAttribute(b.uv, 2));
    g.setIndex(new T.BufferAttribute(b.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    if (!Number.isFinite(g.boundingSphere.radius)) throw new Error(`M14–M16 分區 ${b.zone} 的幾何含無效座標`);
    const m = new T.Mesh(g, mats[b.mat] || mats.paint);
    m.name = `m14-${b.zone}-${b.mat}${b.cast ? '-cast' : ''}`; m.castShadow = !!b.cast; m.receiveShadow = b.mat !== 'glow'; m.matrixAutoUpdate = false; m.updateMatrix();
    group.add(m); if (b.tree) m.userData.tree = b.tree; // M26：平原的樹，逐棵的索引範圍（m26-build 用來挑選與減面）
    if (b.cast) castTris += b.tris;
    if (b.cls === 'detail') detail.push({ m, c: g.boundingSphere.center, r: g.boundingSphere.radius, on: true });
  }

  // ---------------------------------------------------------------- 14A 工坊街配色對照：只改三棟灰泥牆的頂點色（比例換色，深淺變化保留）
  const recolor = { on: w14 === 'color' || w14 === 'both' || w14 === 'dense', n: 0, per: [] }, undo = [];
  if (recolor.on) {
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), hex = (h) => { const v = parseInt(h.slice(1), 16); return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; };
    const tgt = hex('#eadfc8'), v3 = new T.Vector3();
    const lots = RECOLOR.map(([id, a, b]) => { const s = M10.SOL.find((x) => x.id === id), A = hex(a), B = hex(b); return s ? { id, r: [s.u0 - 2.2, s.u1 + 2.2, s.v0 - 2.2, s.v1 + 2.2], old: A.map((v, i) => v / tgt[i]), k: B.map((v, i) => v / A[i]), n: 0 } : null; }).filter(Boolean);
    street.group.traverse((ob) => {
      if (!ob.isMesh || ob.isInstancedMesh || !ob.material || ob.material.name !== 'm13-plaster') return;
      const P = ob.geometry.attributes.position, C = ob.geometry.attributes.color;
      if (!P || !C || C.itemSize < 3) return;
      ob.updateWorldMatrix(true, false);
      const keep = C.array.slice();
      let hit = 0;
      for (let i = 0; i < P.count; i++) {
        v3.fromBufferAttribute(P, i).applyMatrix4(ob.matrixWorld);
        const [u, v] = W2.toC(v3.x, -v3.z);
        for (const L of lots) {
          if (u < L.r[0] || u > L.r[1] || v < L.r[2] || v > L.r[3]) continue;
          const c = [C.getX(i), C.getY(i), C.getZ(i)], r = c.map((x, j) => x / L.old[j]), k = (r[0] + r[1] + r[2]) / 3;
          if (k < 0.5 || k > 1.35 || Math.max(Math.abs(r[0] - k), Math.abs(r[1] - k), Math.abs(r[2] - k)) > 0.045 * k) continue; // 只換與原牆色成比例的頂點（白灰外梯、線腳等其他色不動）
          C.setXYZ(i, c[0] * L.k[0], c[1] * L.k[1], c[2] * L.k[2]); L.n++; hit++;
          break;
        }
      }
      if (hit) { C.needsUpdate = true; undo.push(() => { C.array.set(keep); C.needsUpdate = true; }); }
    });
    recolor.per = lots.map((L) => `${L.id} ${L.n}`); recolor.n = lots.reduce((a, L) => a + L.n, 0);
    if (!recolor.n) note.push('工坊街配色對照沒有找到符合原牆色的頂點（街景近景未變色）');
  }

  // ---------------------------------------------------------------- 每幀：小物分區依距離開關（大件交給視錐裁切）
  function update(x, y, z) {
    for (const d of detail) { const dd = Math.hypot(x - d.c.x, y - d.c.y, z - d.c.z) - d.r; d.on = d.on ? dd < DETAIL.off : dd < DETAIL.on; d.m.visible = d.on; }
    if (s17) s17.update(x, y, z);
  }
  if (s17) { group.add(s17.group); for (const n of s17.note) note.push(n); }

  // ---------------------------------------------------------------- 掛接／卸除：追加碰撞與對照視點（視點若已由 m8-explore 預先登記，改以本檔數值為準）
  let unhook = null, dead = false, bridgeUndo = null;
  function attach() {
    if (dead || unhook) return;
    unhook = hookSolids(M8, art.solids);
    if (s17) s17.attach();
    for (const v of art.views) { const old = M8.EXTRA.views.find((w) => w.id === v.id); if (old) Object.assign(old, v); else M8.EXTRA.views.push(v); }
    if (level >= 16 && !bridgeUndo) { // 只在 art=16：巨橋橋身換成帶淡冷白自發光的同款材質（背光面不再沉成深灰）；不動曝光、燈光與其他量體，卸除時還原
      try {
        let root = group; while (root.parent) root = root.parent;
        const br = root.getObjectByName('m3-bridge');
        if (br && br.material && br.material.emissive) { const old = br.material, m = old.clone(); m.name = 'm14-bridge'; m.emissive.setRGB(0.19, 0.2, 0.215); br.material = m; own.push(m); bridgeUndo = () => { br.material = old; }; }
        else note.push('找不到巨橋量體（m3-bridge），橋身未提亮');
      } catch (e) { note.push('巨橋提亮失敗，維持原樣'); }
    }
  }
  const inside = (x, n) => art.solids.some((c) => Math.hypot(x - c[0], n - c[1]) < c[2]) || !!(s17 && s17.inside(x, n)); // 目前位置是否落在追加碰撞內（重載位置被新物件占用時用）
  function drop() {
    if (dead) return;
    dead = true;
    if (s17) { try { s17.drop(); } catch (e) { console.warn('[M17] 卸除樣段失敗', e); } }
    if (unhook) { unhook(); unhook = null; }
    for (const f of undo) f();
    if (bridgeUndo) { bridgeUndo(); bridgeUndo = null; }
    group.removeFromParent();
    group.traverse((ob) => { if (ob.isMesh) ob.geometry.dispose(); });
    for (const m of own) m.dispose();
  }
  const S = art.stats, det = art.buckets.filter((b) => b.cls === 'detail').reduce((a, b) => a + b.tris, 0);
  const stats = { level, w14, n15, tris: S.tris, meshes: S.meshes, detailTris: det, detailMeshes: detail.length, castTris, solids: S.solids, byZone: S.byZone, recolor: recolor.n, recolorPer: recolor.per, missing, ms: performance.now() - t0, m17: s17 ? s17.stats : null, visible: () => { let n = 0, t = 0; for (const ob of group.children) if (ob.isMesh && ob.visible) { n++; t += ob.geometry.index.count / 3; } if (s17) { const v = s17.stats.visible(); n += v.meshes; t += v.tris; } return { meshes: n, tris: t }; } };
  if (s17) { stats.meshes += s17.stats.meshes; stats.tris += s17.stats.tris; } // 總數含樣段（「目前提交 a/b 網格」的分母）
  const label = `M${level} 美術疊加（累積）：${S.meshes} 個合批網格／${(S.tris / 1e3).toFixed(1)}k 面（小物 ${(det / 1e3).toFixed(1)}k 面，超過約 ${DETAIL.on} m 不畫）｜追加碰撞 ${S.solids} 個｜工坊街對照 w14=${w14}${recolor.on ? `（換色 ${recolor.n} 頂點）` : ''}${level >= 15 ? `｜n15=${n15}` : ''}${s17 ? `\n${s17.label}` : level >= 17 ? '\nM17 樣段未啟用（已退回 M16 完整版）' : ''}`;
  return { group, update, attach, drop, inside, stats, label, note, src, mats, lamps: art.lamps, views: s17 ? [...art.views, ...s17.views] : art.views, m17: s17 };
}
