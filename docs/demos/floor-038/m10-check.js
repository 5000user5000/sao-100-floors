// AI-assisted（Claude Code）· 第 38 層 M10／M11 純世界驗證（不依賴 three／DOM；m3.html?qa=10 與 Node 的 m10-verify.mjs 共用）。
// 全部用 M8 的同一套步行碰撞（surfaceAt／tryMove／walkPath，0.5 m 步長）實走或逐格擴散，不用傳送代替；
// 每列回傳 { group, name, ok(true｜false｜null 純紀錄), detail, repro }，失敗列帶城軸座標與可重現網址。
import * as G14 from './m14-geo.js'; // M14–M16 疊加件的純幾何（不含 three）；只有 Node 或 opt.art 才會實際執行
import * as G17 from './m17-geo.js'; // M17 自然樣段的純幾何（不含 three）；同上，只在 Node 或 opt.art 執行
export function runChecks({ W1, W2, M8, M10, M11 }, opt = {}) {
  const rows = [], add = (group, name, ok, detail, repro = '') => rows.push({ group, name, ok, detail, repro });
  const { fromC, toC } = W2, f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), EYE = W1.EYE;
  const url = (u, v) => { const p = fromC(u, v); return `m3.html?view=walk&pos=${f1(p[0])},${f1(p[1])}`; };
  const urlX = (p) => `m3.html?view=walk&pos=${f1(p[0])},${f1(p[1])}`;
  const uvs = (a) => a.map(([u, v]) => fromC(u, v));
  const where = (r) => { const p = r.at || (r.end ? [r.end.x, r.end.n] : [0, 0]), c = toC(p[0], p[1]); return `u ${f1(c[0])}、v ${f1(c[1])}（+${f1(r.y ?? (r.end ? r.end.y : 0))}）：${r.why || ''}`; };
  const both = (pts) => { const a = M8.walkPath(pts), b = M8.walkPath(pts.slice().reverse()); return { a, b, ok: a.ok && b.ok }; };
  const bothRow = (g, name, pts, extra = '', want = null) => {
    const r = both(pts), yOk = !want || (r.ok && Math.abs(r.a.end.y - want[1]) < 0.4 && Math.abs(r.b.end.y - want[0]) < 0.4), bad = !r.a.ok ? r.a : r.b;
    add(g, name, r.ok && yOk, r.ok ? `去程 ${f0(r.a.len)} m（升 ${f0(r.a.up)}／降 ${f0(r.a.down)}）、回程 ${f0(r.b.len)} m；終點 +${f1(r.a.end.y)}、回到 +${f1(r.b.end.y)}${yOk ? '' : `（預期 +${want[1]}／+${want[0]}）`}${extra}` : `${!r.a.ok ? '去程' : '回程'}卡在 ${where(bad)}；已走 ${f0(bad.len)} m`, r.ok ? urlX(pts[0]) : urlX(bad.at));
    return r;
  };
  const push = (a, c) => { const s = M8.placeAt(a[0], a[1]); if (!s) return { start: false, ok: false, end: { x: a[0], n: a[1], y: 0 }, why: `起點不可站立（${M8.lastWhy()}）` }; const r = M8.walkPath([c], { from: s }); return { start: true, ok: r.ok, end: r.end || s, why: r.why || '' }; };

  // ================================================================ M10-A 配置資料
  let g = 'M10-A　配置資料';
  { const ys = Array.from({ length: M10.TN }, (_, k) => M10.tierY(k)), want = [44, 58, 72, 86, 100, 114, 128];
    add(g, '七層階地高度與雙梯位置', ys.every((y, i) => y === want[i]) && M10.STAIR.inL.pts[0][1] === -34 && M10.STAIR.inR.pts[0][1] === 46 && M10.TU === 292, `階地 +${ys.join('／')}；首層前緣 u ${M10.TU}；入洞雙梯中心 v ${M10.STAIR.inL.pts[0][1]}、+${M10.STAIR.inR.pts[0][1]}（u 265→292，+30→+44）；層間階梯 ${M10.STAIRS.length - 2} 座`);
    const over = [], named = [...M10.NAMED, ...M10.NAMED_C];
    for (const b of named) for (const o of [...M10.OPEN, ...M10.OPEN_C]) if (b.u0 < o[1] - 0.01 && b.u1 > o[0] + 0.01 && b.v0 < o[3] - 0.01 && b.v1 > o[2] + 0.01 && (b.tier === null) === (o[0] < M10.U0 || o[1] <= M10.U0) && !(b.id === 'stage' && o[4] === '劇場')) over.push(`${b.name}×${o[4]}`);
    add(g, '指定建築不壓公共空間', over.length === 0, over.length ? over.join('、') : `${named.length} 棟指定建築與 ${M10.OPEN.length + M10.OPEN_C.length} 處公共空間無重疊`);
    let pair = 0, first = '';
    const S = M10.SOL;
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], c = S[j]; if (a.u0 < c.u1 - 0.05 && a.u1 > c.u0 + 0.05 && a.v0 < c.v1 - 0.05 && a.v1 > c.v0 + 0.05) { pair++; first ||= `${a.name}(${a.id})×${c.name}(${c.id}) u ${f0(a.u0)} v ${f0(a.v0)}`; } }
    add(g, '量體互不重疊', pair === 0, pair ? `${pair} 對重疊，首對：${first}` : `${S.length} 個量體兩兩不重疊`);
    const badN = Object.entries(M10.NODES10).filter(([id]) => !M8.placeAt(...M8.NODES[id].p)).map(([, o]) => o[0]);
    add(g, '節點皆可站立（供回最近安全點）', badN.length === 0, badN.length ? `不可站立：${badN.join('、')}` : `${Object.keys(M10.NODES10).length} 個城內節點全部可站立`);
    const bl = M10.BLD, cave = bl.filter((s) => s.tier !== null), per = Array.from({ length: M10.TN + 1 }, (_, i) => cave.filter((s) => s.tier === i - 1).length);
    add(g, '量體統計（外城／洞內）', null, `建築與院落 ${bl.length} 棟：外城 ${bl.length - cave.length}、洞內 ${cave.length}（前庭區 ${per[0]}，一至七層 ${per.slice(1).join('／')}）；洞內占 ${f0((100 * cave.length) / bl.length)}%。城深 u 0–250 在平原、u 250–${f0(M10.tierFront(6) + 30)} 在洞內；樹 ${M10.TREES.length}、引水道墩 ${M10.PIERS.length}`);
    add(g, '各層可走半寬（淨高 ≥ 3.4 m）', M10.LIM.every((l) => l > 60), `前庭 ±${M10.LIM[0]} m；一至七層 ±${M10.LIM.slice(1).join('／')} m`); }

  // ================================================================ M10-B 逐格擴散（1.25 m 格，四向各走一步，全用 surfaceAt）
  g = 'M10-B　公共空間連通（自城門內逐格實走擴散）';
  const S = 1.25, UA = -5, VA = -250, NU = Math.ceil(533 / S) + 1, NV = 401, seen = new Uint8Array(NU * NV), Y = new Float32Array(NU * NV), queue = new Int32Array(NU * NV);
  const cell = (u, v) => Math.round((u - UA) / S) * NV + Math.round((v - VA) / S), cuv = (k) => [UA + Math.floor(k / NV) * S, VA + (k % NV) * S];
  { const k0 = cell(12.5, 0), p = fromC(12.5, 0), s = M8.placeAt(p[0], p[1]);
    let head = 0, tail = 0;
    if (s) { seen[k0] = 1; Y[k0] = s.y; queue[tail++] = k0; }
    while (head < tail) {
      const k = queue[head++], iu = Math.floor(k / NV), iv = k % NV;
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ju = iu + a, jv = iv + c;
        if (ju < 0 || jv < 0 || ju >= NU || jv >= NV) continue;
        const kk = ju * NV + jv;
        if (seen[kk]) continue;
        const q = fromC(UA + ju * S, VA + jv * S), r = M8.surfaceAt(q[0], q[1], Y[k], 'ground');
        if (r && r.layer === 'ground') { seen[kk] = 1; Y[kk] = r.y; queue[tail++] = kk; }
      }
    }
    add(g, '擴散起點與範圍', !!s && tail > 20000, `自城門內 u 12.5、v 0 起，${S} m 格四向逐步（每步都過 surfaceAt：量體、城牆、洞壁、淨高、坡度、高差），共到達 ${tail} 格（約 ${f0((tail * S * S) / 1e4)} 公頃）`, url(12.5, 0)); }
  const reached = (u, v) => { for (const a of [0, S]) for (const c of [0, S]) { const k = (Math.floor((u - UA) / S) + a / S) * NV + Math.floor((v - VA) / S) + c / S; if (k >= 0 && k < seen.length && seen[k]) return true; } return false; };
  { const bad = [], thin = [];
    let cellsAll = 0;
    for (const o of [...M10.OPEN, ...M10.OPEN_C]) {
      let stand = 0, got = 0, miss = null;
      for (let u = Math.ceil((o[0] + 0.6 - UA) / S) * S + UA; u <= o[1] - 0.6; u += S) for (let v = Math.ceil((o[2] + 0.6 - VA) / S) * S + VA; v <= o[3] - 0.6; v += S) {
        const p = fromC(u, v);
        if (M8.groundInfo(p[0], p[1]) === null) continue;
        stand++;
        if (seen[cell(u, v)]) got++; else miss ||= [u, v];
      }
      cellsAll += stand;
      if (!got) bad.push(`${o[4]}（u ${o[0]}–${o[1]}、v ${f0(o[2])}–${f0(o[3])}：可站立 ${stand} 格，到達 0）`);
      else if (got < stand * 0.97) thin.push(`${o[4]} ${got}/${stand}（首個未達 u ${f1(miss[0])} v ${f1(miss[1])}）`);
    }
    add(g, '所有公共道路、廣場、平台與階地皆可走到', bad.length === 0 && thin.length === 0, bad.length || thin.length ? `到不了：${bad.join('；') || '無'}｜部分到不了：${thin.join('；') || '無'}` : `${M10.OPEN.length + M10.OPEN_C.length} 處公共空間（共 ${cellsAll} 個可站立格）到達率皆 ≥ 97%`, bad.length ? url(12.5, 0) : '');
    const tiers = [];
    let tOk = true;
    for (let k = 0; k < M10.TN; k++) {
      let n = 0, v0 = 1e9, v1 = -1e9;
      const f = M10.tierFront(k), y = M10.tierY(k);
      for (let u = f + 1; u < f + 30; u += S) for (let v = -230; v <= 230; v += S) { const kk = cell(u, v); if (seen[kk] && Math.abs(Y[kk] - y) < 0.01) { n++; v0 = Math.min(v0, v); v1 = Math.max(v1, v); } }
      const L = M10.LIM[k + 1], ok = n > 200 && v0 < -0.75 * L && v1 > 0.75 * L;
      if (!ok) tOk = false;
      tiers.push(`第 ${k + 1} 層（+${y}）${n} 格、v ${f0(v0)}…${f0(v1)}${ok ? '' : ' ✗'}`);
    }
    add(g, '七層階地都到得了，且兩側走通', tOk, tiers.join('｜'), url(M10.prom(0), 0));
    const st = M10.RAMPS.filter((r) => r.kind === 'ramp').map((r) => [r.id, reached((r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2)]), miss = st.filter((o) => !o[1]).map((o) => o[0]);
    add(g, '15 座階梯的坡面中點都到得了', miss.length === 0, miss.length ? `未到達：${miss.join('、')}` : `入洞雙梯＋層間 ${st.length - 2} 座皆到達`);
    let pool = 0, wall = 0, inb = 0, head = 0, lift = 0, maxY = -1e9, minHead = 1e9, first = null;
    for (let k = 0; k < seen.length; k++) {
      if (!seen[k]) continue;
      const [u, v] = cuv(k);
      if (u < 0) continue;
      const bad = M10.inPool(u, v) ? (pool++, '水池') : Math.abs(v) > 246.4 && u < M10.U0 ? (wall++, '城牆外') : M10.solidUV(u, v, 0) ? (inb++, '量體內') : Math.abs(Y[k] - M10.groundUV(u, v)) > 0.01 ? (lift++, '離地') : '';
      if (u >= M10.U0) { const h = M10.roofUV(u, v) - Y[k]; minHead = Math.min(minHead, h); if (h < M10.HEAD - 0.01) { head++; first ||= ['淨高不足', u, v]; } }
      if (bad) first ||= [bad, u, v];
      maxY = Math.max(maxY, Y[k]);
    }
    add(g, '不穿水池、不穿屋、不出城牆、不升空、不鑽低矮洞壁', pool + wall + inb + head + lift === 0 && maxY <= 128.01, `到達格中：水池內 ${pool}、城牆外 ${wall}、量體內 ${inb}、離開設計地面 ${lift}、淨高不足 ${head}；最高到達 +${f1(maxY)}（最高階地 +128）；洞內最小淨高 ${f1(minHead)} m${first ? `｜首個異常：${first[0]} u ${f1(first[1])} v ${f1(first[2])}` : ''}`, first ? url(first[1], first[2]) : '');
    let pocket = 0;
    for (let u = 20; u < 524; u += S * 2) for (let v = -245; v <= 245; v += S * 2) { if (seen[cell(u, v)]) continue; const p = fromC(u, v); if (M8.groundInfo(p[0], p[1]) !== null) pocket++; }
    add(g, '街廓內未連通的空地（純紀錄）', null, `約 ${f0(pocket * S * S * 4)} m² 可站立但走不到（被量體圍住的內院與屋間縫，不屬公共空間）`); }

  // ================================================================ M10-C 實走（0.5 m 步長、雙向）
  g = 'M10-C　實走：環線、登頂、階梯、主街、城門（雙向）';
  { const loop = M10.TOURS10[0], top = M10.TOURS10[1];
    const a = M8.walkPath(loop.pts), b = M8.walkPath(loop.pts.slice().reverse());
    add(g, '城鎮環線（順向）', a.ok, a.ok ? `實走 ${f0(a.len)} m（建議值約 820 m）、升 ${f0(a.up)}／降 ${f0(a.down)} m；步行 5 m/s 約 ${f1(a.len / 300)} 分` : `卡在 ${where(a)}；已走 ${f0(a.len)} m`, a.ok ? 'm3.html?view=walk&tour=town-loop' : urlX(a.at));
    add(g, '城鎮環線（逆向）', b.ok, b.ok ? `實走 ${f0(b.len)} m` : `卡在 ${where(b)}；已走 ${f0(b.len)} m`, b.ok ? 'm3.html?view=walk&tour=town-loop~' : urlX(b.at));
    bothRow(g, '登頂線：洞口前庭→最高階地→回程', top.pts, '｜m3.html?view=walk&tour=town-top', [30, 128]);
    for (const s of M10.STAIRS) bothRow(g, `${s.name}`, uvs(s.pts), '', [s.y0, s.y1]);
    bothRow(g, '主街：城外→城門→中央廣場→洞口→洞內前庭', uvs([[-20, 0], [12, 0], [98, 0], [245, 0], [288, 0]]), '', [12, 30]);
    for (let k = 0; k < M10.TN; k++) { const L = M10.LIM[k + 1] - 4; bothRow(g, `第 ${k + 1} 層橫貫（v −${L}↔+${L}）`, uvs([[M10.prom(k), -L], [M10.prom(k), L]]), '', [M10.tierY(k), M10.tierY(k)]); }
    const w1 = push(fromC(-30, 60), fromC(30, 60)), w2 = push(fromC(100, 240), fromC(100, 270)), w3 = push(fromC(300, 150), fromC(300, 260)), c1 = toC(w1.end.x, w1.end.n), c2 = toC(w2.end.x, w2.end.n), c3 = toC(w3.end.x, w3.end.n);
    add(g, '城牆與洞壁擋得住（正面牆、側牆、洞壁）', w1.start && !w1.ok && c1[0] < -3 && w2.start && !w2.ok && c2[1] < 247 && w3.start && !w3.ok && c3[1] < W2.caveHW(300), `正面牆外朝內走：停在 u ${f1(c1[0])}｜右牆街朝牆外走：停在 v ${f1(c2[1])}（牆內緣 246.4）｜首層朝右洞壁走：停在 v ${f1(c3[1])}（拱腳 ${f1(W2.caveHW(300))}）`, url(100, 240)); }

  // ================================================================ M10-D 建築不通與邊界
  g = 'M10-D　建築不可進入、不攀崖';
  { let stand = 0, firstS = '', tested = 0, sides = 0, entered = [], noSide = [];
    M10.SOL.forEach((b, i) => {
      const cu = (b.u0 + b.u1) / 2, cv = (b.v0 + b.v1) / 2, c = fromC(cu, cv);
      if (M8.placeAt(c[0], c[1])) { stand++; firstS ||= `${b.name}(${b.id})`; }
      if (b.kind === 'tree' || b.kind === 'pier' || (b.kind !== 'named' && i % 4)) return; // 樹幹與墩太細（中心 0.9 m 內即算抵達），只驗上一列的中心碰撞
      tested++;
      let any = false;
      for (const [u, v] of [[b.u0 - 2.5, cv], [b.u1 + 2.5, cv], [cu, b.v0 - 2.5], [cu, b.v1 + 2.5]]) {
        const p = fromC(u, v), r = push(p, c);
        if (!r.start) continue;
        any = true; sides++;
        const e = toC(r.end.x, r.end.n);
        if (r.ok || (e[0] > b.u0 && e[0] < b.u1 && e[1] > b.v0 && e[1] < b.v1)) entered.push(`${b.name}(${b.id}) 自 u ${f1(u)} v ${f1(v)}`);
      }
      if (!any && b.kind === 'named') noSide.push(b.name);
    });
    add(g, '所有量體中心不可站立', stand === 0, stand ? `${stand} 個量體中心可站立，首個 ${firstS}` : `${M10.SOL.length} 個量體中心皆不可站立`);
    add(g, '自四周朝建築內實走都進不去（含公會）', entered.length === 0 && tested > 40, entered.length ? `走得進去：${entered.slice(0, 6).join('；')}` : `抽測 ${tested} 棟（全部指定建築＋每 4 棟取 1）共 ${sides} 個方向，全部被牆面擋下${noSide.length ? `｜四周無可站立起點（貼牆或被圍）：${noSide.join('、')}` : ''}`);
    const th = push(fromC(207, 112), fromC(224, 112)), po = push(fromC(36, -30), fromC(36, -60)), e1 = toC(th.end.x, th.end.n), e2 = toC(po.end.x, po.end.n);
    add(g, '劇場走得到樂池、上不了階座；水池走不進去', M8.placeAt(...fromC(207, 112)) !== null && reached(207, 112) && !th.ok && Math.hypot(e1[0] - 208, e1[1] - 112) < 10.5 && !po.ok && e2[1] > -36.5, `樂池（u 207、v 112）${reached(207, 112) ? '已連通' : '未連通'}；朝階座走停在距圓心 ${f1(Math.hypot(e1[0] - 208, e1[1] - 112))} m（階座內緣 10 m）｜朝水池走停在 v ${f1(e2[1])}（池緣 −36）`, url(207, 112));
    const d1 = push(fromC(M10.prom(1), 0), fromC(M10.tierFront(1) - 8, 0)), d2 = push(fromC(285, 100), fromC(300, 100)), d3 = push(fromC(M10.prom(6), 0), fromC(520, 0)), a1 = toC(d1.end.x, d1.end.n), a2 = toC(d2.end.x, d2.end.n), a3 = toC(d3.end.x, d3.end.n);
    add(g, '階地邊緣不墜落、擋牆不可攀、洞底不穿山', d1.start && !d1.ok && a1[0] >= M10.tierFront(1) && d2.start && !d2.ok && a2[0] < M10.TU && d2.end.y < 31 && d3.start && !d3.ok && a3[0] < 520, `第 2 層朝外緣走：停在 u ${f1(a1[0])}（前緣 ${M10.tierFront(1)}，落差 14 m）｜首層擋牆腳朝上走：停在 u ${f1(a2[0])}、+${f1(d2.end.y)}（牆 u ${M10.TU}）｜最高階地朝洞底走：停在 u ${f1(a3[0])}（${d3.why}）`, url(M10.prom(1), 0)); }

  // ================================================================ M10-E 視線、遮蔽與洞頂
  g = 'M10-E　主街視線、半城入洞、洞內不透天';
  const PLAIN_T = [['公會屋頂', 99, -55, 0], ['市政廳屋頂', 196, 34, 0], ['鐘塔頂', 215.5, -101.5, 0], ['中央廣場地面', 98, 0, 1.7]].map(([nm, u, v, e]) => { const s = M10.solidUV(u, v, 0); return [nm, [...fromC(u, v), (s ? s.y1 + 0.6 : M10.groundUV(u, v)) + e]]; });
  const CAVE_T = [['首層廣場', 307, 0, 1.7], ['洞內旅館屋頂', 338, 38, 0], ['老街', M10.prom(2), 0, 1.7], ['公會石室屋頂', 398, -37, 0], ['最高階地', M10.prom(6), 0, 1.7]].map(([nm, u, v, e]) => { const s = M10.solidUV(u, v, 0); return [nm, [...fromC(u, v), (s ? s.y1 + 0.6 : M10.groundUV(u, v)) + e]]; });
  const seen2 = (eye, list, step = 2) => list.filter(([, t]) => M10.los(eye, t, { skipEnd: 2, step })).map(([nm]) => nm);
  { let clear = 0, tot = 0, blockAt = null;
    for (let u = 8; u <= 286; u += 2) for (const v of [-5, 0, 5]) { tot++; if (!M10.solidUV(u, v) && !M10.inPool(u, v)) clear++; else blockAt ||= [u, v]; }
    const e = M10.eyeUV(12, 0), s1 = M10.los(e, [...fromC(256, 0), 34], { skipEnd: 1 }), s2 = M10.los(e, [...fromC(M10.TU + 2, 0), M10.tierY(0) + 3], { skipEnd: 1 }), s3 = M10.los(e, [...fromC(M10.prom(4), 0), M10.tierY(4) + 12], { skipEnd: 1 });
    add(g, '主街 v 0 保留洞口視線', clear === tot && s1 && s2 && s3, `主街 u 8–286、v ±5 取樣 ${tot} 點，無量體 ${clear} 點${blockAt ? `（首個受阻 u ${blockAt[0]} v ${blockAt[1]}）` : ''}；城門內眼位：洞口地面${s1 ? '可見' : '遮住'}、首層擋牆頂${s2 ? '可見' : '遮住'}、第 5 層上方${s3 ? '可見' : '遮住'}`, url(12, 0));
    const fh = M10.VIEWS10.find((v) => v.id === 'f-half'), sp = seen2(fh.pos, PLAIN_T), sc = seen2(fh.pos, CAVE_T);
    add(g, '洞外斜看：同時見外城與洞內城', sp.length >= 2 && sc.length >= 2, `飛行視點 f-half：外城可見 ${sp.join('、') || '無'}；洞內可見 ${sc.join('、') || '無'}（各需 ≥ 2）`, 'm3.html?view=fly&vp=f-half');
    let leak = 0, rays = 0, firstL = null;
    for (let k = -1; k < M10.TN; k++) for (const fr of [-0.6, 0, 0.6]) {
      const u = k < 0 ? 272 : M10.prom(k), v = fr * M10.LIM[k + 1], e2 = [...fromC(u, v), M10.tierY(k) + EYE];
      for (const [az, el] of [[0, 90], [315, 60], [45, 55], [225, 55], [315, 35]]) { // 方位為世界方位；315°＝朝洞內
        rays++;
        const c = Math.cos((el * Math.PI) / 180), t = [e2[0] + Math.sin((az * Math.PI) / 180) * c * 500, e2[1] + Math.cos((az * Math.PI) / 180) * c * 500, e2[2] + Math.sin((el * Math.PI) / 180) * 500];
        if (M10.los(e2, t, { solids: false, step: 3 })) { leak++; firstL ||= [u, v, az, el]; }
      }
    }
    const back = M10.los(M10.eyeUV(M10.TU + 3, 5), [...fromC(40, 5), 20], { skipEnd: 2 });
    add(g, '洞內朝上、朝內、朝兩側都被洞頂與山體封住（解析）；首層可回望外城', leak === 0 && back, `${rays} 條視線（各層中央與兩側 × 正上、朝內 60°／35°、兩側 55°）穿出山體 ${leak} 條${firstL ? `（首條 u ${f0(firstL[0])} v ${f0(firstL[1])} 方位 ${firstL[2]}° 仰角 ${firstL[3]}°）` : ''}；首層廣場回望入城廣場：${back ? '可見' : '遮住'}。網格是否有縫另由 ?qa=10 的射線檢查`, url(M10.prom(3), 0));
    const hr = []; for (let k = 0; k < M10.TN; k++) hr.push(f0(M10.roofUV(M10.prom(k), 0) - M10.tierY(k)));
    add(g, '洞頂淨高（各層中央）', hr.every((h) => +h >= 30), `一至七層中央淨高 ${hr.join('／')} m；洞口拱頂 +${f0(W2.caveApex(M10.U0))}、洞底端 +${f0(W2.caveApex(520))}（M2 CAVE 原值，未改）`); }

  // ================================================================ M11 林口→初見
  g = 'M11　林口→初見節奏（沿 M8 m2road 實走）';
  { const R = M8.ROUTE.m2road, S_RV = M11.S_RV, eyeD = (d) => { const p = M11.at(d).p, s = M8.placeAt(p[0], p[1]); return [p[0], p[1], (s ? s.y : M8.groundY(p[0], p[1])) + EYE]; };
    add(g, '里程：林口→初見', Math.abs(S_RV - 716) < 45, `圖上 ${f0(S_RV)} m（預期約 716 m）；全線 ${f0(R.poly.total)} m 到水池前廣場；路線與地形未改`);
    const tour = M11.TOURS11[0], w = bothRow(g, '全線實走：林口↔初見（穿過林帶、山肩、岩簷）', tour.pts, '｜m3.html?view=walk&tour=approach');
    const bridgeAt = (d) => { const e = eyeD(d); let k = 0; for (const b of W1.BRIDGE.pts) if (Math.hypot(b[0], b[1]) < W1.R + 500 && M8.sees(e, [b[0], b[1], 400], 0, 12)) k++; return k; };
    const bs = []; for (let d = 0; d <= 150; d += 15) bs.push(bridgeAt(d));
    const near = M11.massNear(0, 150, 20);
    add(g, '前 150 m：保留林口見巨橋', bs[0] > 0 && near === 0, `林口眼位可見橋中線點 ${bs[0]} 個；0–150 m 每 15 m 可見點數 ${bs.join('／')}（看得到橋的站位 ${bs.filter((k) => k > 0).length}/${bs.length}）；此段 20 m 內的 M11 占位量體 ${near} 個（預期 0）`, 'm3.html?view=walk&vp=w-mouth');
    let turn = 0; { let prev = null; for (let d = 150; d <= 350; d += 10) { const t = M11.at(d).t, a = Math.atan2(t[0], t[1]); if (prev !== null) turn += Math.abs(Math.atan2(Math.sin(a - prev), Math.cos(a - prev))); prev = a; } }
    const per = M11.BELTS.map(([a, b]) => M11.TREES.filter((t) => { const q = M11.lateral(t.x, t.n); return q && q.d >= a - 6 && q.d <= b + 6; }).length);
    let minD = 1e9; for (const t of M11.TREES) { const q = M8.nearRoute(t.x, t.n, 16); if (q) minD = Math.min(minD, q.d); }
    add(g, '150–350 m：三段短林帶、路面淨空', per.every((k) => k >= 5) && minD >= 4.6 && M11.BELTS.every(([a, b]) => a >= 150 && b <= 350), `三段（${M11.BELTS.map((b) => `${b[0]}–${b[1]} m`).join('、')}）各 ${per.join('／')} 棵；樹幹離路心最近 ${f1(minD)} m（路面半寬 3 m）；此段原路累計轉向 ${f0((turn * 180) / Math.PI)}°（借原路彎曲，未改線）`, 'm3.html?view=walk&vp=a-belt');
    const E = M11.EAVE, clr = M11.eaveClear(), mid = M11.at((E.d0 + E.d1) / 2), inW = push(mid.p, M11.off(mid, E.side * 8.5)), outW = push(mid.p, M11.off(mid, -E.side * 4.6)), li = M11.lateral(inW.end.x, inW.end.n), lo = M11.lateral(outW.end.x, outW.end.n);
    add(g, '350–550 m：約 30 m 岩簷，谷側敞開、靠山側有壁、淨空足夠', E.d1 - E.d0 === 30 && E.d0 >= 350 && E.d1 <= 550 && clr.min >= 3.5 && !inW.ok && li && li.o * E.side < E.wall0 + 0.2 && lo && lo.o * -E.side >= 3, `里程 ${E.d0}–${E.d1} m、靠山側＝${E.side > 0 ? '右' : '左'}手；板下可走範圍最小淨空 ${f1(clr.min)} m（≥ 3.5）；朝岩壁走停在側移 ${li ? f1(li.o * E.side) : '—'} m（壁面 ${E.wall0} m）；朝谷側可走出 ${lo ? f1(lo.o * -E.side) : '—'} m（板緣 ${E.out} m，敞開）`, 'm3.html?view=walk&vp=a-eave');
    const H = M11.SHOULDER, hm = M11.at((H.d0 + H.d1) / 2), hp = M11.off(hm, H.side * (H.o0 + H.o1) / 2);
    add(g, '350–550 m：山肩（谷側岩肩）有碰撞、不擋路', M8.solidAt(hp[0], hp[1]) && w.ok && H.d0 >= 350 && H.d1 <= E.d0, `里程 ${H.d0}–${H.d1} m、在${H.side > 0 ? '右' : '左'}手（谷側），離路心 ${H.o0}–${H.o1} m、高約 ${H.h} m；量體中心${M8.solidAt(hp[0], hp[1]) ? '不可穿' : '可穿（不應發生）'}，路面全寬通行見上列實走`, 'm3.html?view=walk&vp=a-shoulder');
    const all = [...PLAIN_T, ...CAVE_T], early = [];
    for (let d = 0; d <= S_RV - 95; d += 15) { const v = seen2(eyeD(d), all, 4); if (v.length) early.push(`${f0(d)} m：${v.join('、')}`); }
    add(g, '入場不露城：林口到山嘴前都看不到城', early.length === 0, early.length ? `提早露出：${early.slice(0, 6).join('｜')}${early.length > 6 ? `…共 ${early.length} 站` : ''}` : `0–${f0(S_RV - 95)} m 每 15 m 一站，外城 ${PLAIN_T.length} 個與洞內 ${CAVE_T.length} 個目標全部被山嘴／山體遮住（含量體遮擋）`, 'm3.html?view=walk&vp=a-bend');
    const eRV = eyeD(S_RV), vp = seen2(eRV, PLAIN_T), vc = seen2(eRV, CAVE_T), tail = M11.massNear(S_RV - 90, S_RV, 30);
    let first = null; for (let d = S_RV - 95; d <= S_RV && first === null; d += 5) { const e = eyeD(d); if (seen2(e, PLAIN_T).length && seen2(e, CAVE_T).length) first = d; }
    add(g, '過彎一次同見平原城與洞內城', vp.length >= 2 && vc.length >= 2 && tail === 0, `初見點（${f0(S_RV)} m）：外城可見 ${vp.join('、') || '無'}；洞內可見 ${vc.join('、') || '無'}（各需 ≥ 2）；兩半城首次同時可見於 ${first === null ? '—' : `${f0(first)} m`}；山嘴後 90 m 內的 M11 占位 ${tail} 個（預期 0）`, 'm3.html?view=walk&vp=w-city'); }

  // ================================================================ M8 回歸（純世界部分；opt.m8 才跑，約多 10–30 秒）
  if (opt.m8) {
    g = 'M8 回歸（純世界：導覽順逆實走、路線取樣、節點）';
    for (const t of M8.TOURS) {
      for (const tt of t.id.startsWith('loop') ? [t] : [t, M8.tourRev(t)]) { const r = M8.walkTour(tt), bad = r.segs.find((s) => !s.ok); add(g, tt.name, r.ok, r.ok ? `實走 ${f0(r.len)} m` : `「${bad.name}」卡在 x ${f0(bad.at[0])}、n ${f0(bad.at[1])}：${bad.why}`, r.ok ? '' : urlX(bad.at)); }
    }
    const thr = []; for (const r of M8.ROUTES) { let k = 0; for (const p of r.pts) if (!M8.placeAt(p[0], p[1], r.type === 'deck' ? p[2] : null)) k++; if (k) thr.push(`${r.name} ${k} 點`); }
    add(g, '路線取樣點全部可站立', thr.length === 0, thr.length ? thr.join('；') : `${M8.ROUTES.length} 條路線`);
    const bn = Object.values(M8.NODES).filter((o) => !M8.placeAt(o.p[0], o.p[1])).map((o) => o.name);
    add(g, '節點皆可站立（含 M10 追加）', bn.length === 0, bn.length ? bn.join('、') : `${Object.keys(M8.NODES).length} 個節點`);
    const cg = push(fromC(-30, 60), fromC(30, 60)), mouth = M8.placeAt(...M8.NODES.mouth.p);
    add(g, '外城正面牆、林口起點', !cg.ok && toC(cg.end.x, cg.end.n)[0] < -3 && !!mouth && Math.abs(mouth.y - 152) < 1, `牆外停在 u ${f1(toC(cg.end.x, cg.end.n)[0])}；林口地面 +${mouth ? f1(mouth.y) : '—'}`);
  }
  // M14–M16 美術疊加件（純幾何）：預設只在 Node 跑（m10-verify.mjs），瀏覽器 ?qa=10 的列數與原本相同；opt.art 可強制開關。
  if (opt.art === true || (opt.art === undefined && typeof document === 'undefined')) { const baseN = rows.filter((r) => r.ok !== null).length; artChecks({ W1, W2, M8, M10, M11 }, add, baseN); m17Checks({ W1, W2, M8, M10, M11 }, add, baseN); }
  return rows;
}

// ---------------------------------------------------------------- M17 石門→林口自然樣段（m17-geo.js）
// 只驗不需瀏覽器的部分：資料有效、面數、M16 累積版在樣段內確實讓位、地表格網恆在近景地表片之上、小徑淨空、岩與樹接地、
// 掛上碰撞後原判準與導覽重跑、四個視點可站立、林口開景的遮蔽幾何（主殿被樹梢擋住、橋身與河谷露出）、葉簾遮蔽率。
// 著色器、紋理、風動、撥開動態、FPS 與 draw call 一律要瀏覽器驗（tour=forest17 結束後的量測面板），這裡不代驗。
function m17Checks(D, add, baseN) {
  const { W1, W2, M8 } = D, g = 'M17　石門→林口自然樣段（純幾何；畫面、著色器與效能須瀏覽器驗）', f1 = (v) => v.toFixed(1), k1 = (v) => (v / 1000).toFixed(1);
  const hook0 = M8.HOOK.city, sol0 = M8.HOOK.solids.length, URL17 = 'm3.html?view=walk&m13=city&count=189&art=17';
  let A;
  try { A = G17.buildSample(D, {}); } catch (e) { add(g, 'art=17 樣段生成與資料有效', false, `丟出例外：${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e}`); return; }
  const NEED = { ground: [['n', 3], ['w', 2]], solid: [['n', 3], ['c', 3], ['k', 2]], leaf: [['n', 3], ['c', 3], ['uv', 2], ['w', 3]], under: [['n', 3], ['c', 3], ['uv', 2], ['w', 3]], drape: [['w', 1]] };
  const valid = (a) => { let bad = 0, nv = 0; const why = [];
    for (const b of a.buckets) { const n = b.p.length / 3; nv += n; let bb = 0;
      for (const [k, s] of NEED[b.mat] || [['?', 1]]) if (!b[k] || b[k].length !== n * s) bb++;
      for (const arr of [b.p, b.n || [], b.c || [], b.uv || [], b.w || [], b.k || []]) for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) { bb++; break; }
      for (let i = 0; i < b.i.length; i++) if (b.i[i] >= n) { bb++; break; }
      if (b.n) for (let i = 0; i < b.n.length; i += 3) if (Math.abs(Math.hypot(b.n[i], b.n[i + 1], b.n[i + 2]) - 1) > 0.02) { bb++; break; }
      if (b.uv) for (let i = 0; i < b.uv.length; i++) if (b.uv[i] < 0 || b.uv[i] > 1) { bb++; break; }
      if (bb) { bad += bb; why.push(`${b.zone}/${b.mat}`); } }
    return { bad, nv, why }; };
  const v = valid(A), S = A.stats, ls = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]).map(([k, t]) => `${k} ${k1(t)}k`).join('、');
  add(g, 'art=17 樣段生成與資料有效', v.bad === 0 && S.tris <= G17.LIMIT17.tris && S.meshes <= G17.LIMIT17.meshes, `${S.tris} 三角形（自訂上限 ${G17.LIMIT17.tris}）、${S.meshes} 個合批網格（上限 ${G17.LIMIT17.meshes}）、異常桶 ${v.bad}${v.why.length ? `：${v.why.join('、')}` : ''}`);
  add(g, 'art=17 樣段三角形統計', null, `共 ${S.tris}、${v.nv} 頂點｜材質：${ls(S.byMat)}｜分區：${ls(S.byZone)}｜樹 ${S.trees} 棵（近徑細模 ${S.treeKinds.near}、遠徑簡模 ${S.treeKinds.far}、幼樹 ${S.treeKinds.young}）、岩 ${S.rocks} 件、葉簾 ${S.strands} 條、追加碰撞 ${S.solids} 個、資料圖 ${A.map.w}×${A.map.h}`);
  for (const qv of ['mid', 'low']) { try { const a = G17.buildSample(D, { q: qv }), vv = valid(a); add(g, `品質檔 q17=${qv}`, vv.bad === 0 && a.stats.tris < S.tris, `${a.stats.tris} 三角形（high ${S.tris}，少 ${S.tris - a.stats.tris}）、${a.stats.meshes} 網格、樹 ${a.stats.trees}、碰撞 ${a.stats.solids}`); } catch (e) { add(g, `品質檔 q17=${qv}`, false, `丟出例外：${e && e.message}`); } }
  { const b = G17.buildSample(D, {}); let same = b.stats.tris === S.tris && b.solids.length === A.solids.length; for (let i = 0; same && i < A.map.data.length; i += 97) if (A.map.data[i] !== b.map.data[i]) same = false; add(g, '重複生成結果一致（無隨機、無殘留狀態）', same && M8.HOOK.city === hook0 && M8.HOOK.solids.length === sol0, `第二次 ${b.stats.tris} 三角形／${b.solids.length} 碰撞；資料圖抽樣相同；生成前後 HOOK 未變`); }
  // M16 累積版在樣段內讓位：林道樹（fm）、林下（fg）、路面（rd）不得落在樣段小徑 30 m 內；其餘分區面數與 art=16 完全相同
  let B16 = null;
  try {
    B16 = G14.buildArt(D, 16, { m17: true }); const full = G14.buildArt(D, 16, {}); let left = 0, first = '';
    for (const b of B16.buckets) { if (!/^(fm|fg|rd)$/.test(b.zone)) continue; for (let i = 0; i < b.p.length; i += 3) { const t = A.trail(b.p[i], -b.p[i + 2]); if (t.d < 30 && t.s < A.S_END - 0.5) { left++; first ||= `${b.zone} s ${f1(t.s)} d ${f1(t.d)}`; } } }
    const diff = Object.keys(full.stats.byZone).filter((z) => !/^(fm|fg|rd)$/.test(z) && full.stats.byZone[z] !== B16.stats.byZone[z]);
    add(g, 'art=17 的 M16 累積版：樣段內原林道樹、林下與石磚路面讓位，其餘分區不變', left === 0 && diff.length === 0 && B16.stats.tris < full.stats.tris, left || diff.length ? `殘留 ${left} 頂點（${first}）；面數不同的分區：${diff.join('、') || '無'}` : `M16 累積 ${full.stats.tris} → ${B16.stats.tris} 三角形（讓出 ${full.stats.tris - B16.stats.tris}）、碰撞 ${full.solids.length} → ${B16.solids.length}；加上樣段後 art=17 共 ${B16.stats.tris + S.tris} 三角形／${B16.stats.meshes + S.meshes} 網格`);
  } catch (e) { add(g, 'art=17 的 M16 累積版', false, `丟出例外：${e && e.message}`); }
  // 地表格網：每個三角形的三個頂點與重心都在 4 m 近景地表片內插之上 ≥ 4.5 cm（不閃面、不沉入）；小徑上玩家腳底與可見地表的落差
  { let low = 0, nT = 0, worst = 1e9, first = '';
    for (const b of A.buckets) { if (b.mat !== 'ground') continue; for (let i = 0; i < b.i.length; i += 3) { nT++; let cx = 0, cy = 0, cn = 0; for (let j = 0; j < 3; j++) { const k = b.i[i + j] * 3, x = b.p[k], y = b.p[k + 1], n = -b.p[k + 2], d = y - A.patchY(x, n); cx += x / 3; cy += y / 3; cn += n / 3; if (d < worst) worst = d; if (d < 0.045) { low++; first ||= `x ${f1(x)} n ${f1(n)} 差 ${d.toFixed(3)}`; } } const dc = cy - A.patchY(cx, cn); if (dc < worst) worst = dc; if (dc < 0.045) { low++; first ||= `重心 x ${f1(cx)} n ${f1(cn)} 差 ${dc.toFixed(3)}`; } } }
    let gap = 0; for (const p of A.tour.pts) gap = Math.max(gap, Math.abs(A.surf(p[0], p[1]) - M8.groundY(p[0], p[1])));
    const det = low ? `${low} 處低於 4.5 cm（${first}）；腳下落差 ${(gap * 100).toFixed(0)} cm` : `${nT} 個地表三角形最小淨距 ${(worst * 100).toFixed(1)} cm；小徑上可見地表與步行高度最大相差 ${(gap * 100).toFixed(0)} cm（眼高 1.62 m 不變）`;
    add(g, '地表格網恆在近景地表片之上（不閃面、不沉入），腳下落差小', low === 0 && gap < 0.3, det); add(g, 'M17 地表統計', null, det); }
  // 小徑淨空：實心件（岩、樹幹、根、倒木）離地 12 cm 以上的頂點不進中線 1 m；45 cm 以上的不進林道 2 m／山路 3 m。葉、草、蕨與葉簾沒有碰撞，不在此限
  { let hit = 0, lowN = 0, first = '';
    for (const b of A.buckets) { if (b.mat !== 'solid') continue; for (let i = 0; i < b.p.length; i += 3) { const x = b.p[i], n = -b.p[i + 2], h = b.p[i + 1] - A.surf(x, n); if (!(h > 0.12 && h < 2.3)) continue; lowN++; const t = A.trail(x, n); if (t.s > A.S_END + 2) continue; if (t.d < 1 || (h > 0.45 && t.d < (t.s > A.WL + 1 ? 3 : 2))) { hit++; first ||= `里程 ${f1(t.s)} 離中線 ${f1(t.d)} m、離地 ${f1(h)}（${URL17}&pos=${f1(x)},${f1(n)}）`; } } }
    add(g, '小徑淨空（實心件不擋路，路寬照走）', hit === 0, hit ? `${hit} 個頂點侵入｜首個：${first}` : `${lowN} 個低矮實心頂點都在淨空帶外（中線 ±1 m 全淨、林道 ±2 m 與山路 ±3 m 內只有 45 cm 以下的緣石與樹根）`); }
  { const fl = A.grounded.filter((o) => o[3] > o[4] - 0.03); add(g, '岩與樹接地（最低點埋入地表，不懸浮）', fl.length === 0, fl.length ? `${fl.length} 件懸空｜首個：${fl[0][0]} x ${f1(fl[0][1])} n ${f1(fl[0][2])} 高出 ${f1(fl[0][3] - fl[0][4])} m` : `${A.grounded.length} 件（岩 ${A.grounded.filter((o) => o[0] === '岩').length}、樹 ${A.grounded.filter((o) => o[0] === '樹').length}）最低點都在地表下 3 cm 以上`); }
  // 林口開景的遮蔽幾何：自林口眼位對目標連線，以樹冠橢球近似（遮蔽判定用 0.85 倍、露出判定用 1.1 倍，兩邊都取保守）
  { const E = A.hero.eye, ray = (T, k) => A.crowns.some((c) => { const ax = (E[0] - c.x) / (c.r * k), ay = (E[2] - c.y) / (c.ry * k), az = (-E[1] - c.z) / (c.r * k), dx = (T[0] - E[0]) / (c.r * k), dy = (T[2] - E[2]) / (c.ry * k), dz = (-T[1] + E[1]) / (c.r * k), qa = dx * dx + dy * dy + dz * dz, qb = 2 * (ax * dx + ay * dy + az * dz), qc = ax * ax + ay * ay + az * az - 1, ds = qb * qb - 4 * qa * qc; if (ds < 0) return false; const t = (-qb - Math.sqrt(ds)) / (2 * qa); return t > 0 && t < 1; });
    const brg = (p) => W2.bearingTo([E[0], E[1]], p), hall = [], mid = [], far = [], val = [];
    for (const d of [-150, -75, 0, 75, 150]) for (const y of [322, 360, 400, 440, 468]) hall.push([...W1.fromG(W1.G.L, d), y]);
    for (const p of W1.BRIDGE.pts) { const b = brg(p), dist = Math.hypot(p[0] - E[0], p[1] - E[1]); if (b > 57 && b < 75 && dist < 1500) mid.push([p[0], p[1], 400]); else if (b > 84.5 && b < 92 && dist > 1500 && dist < 2600) far.push([p[0], p[1], 455]); } // 2.6 km 以外的橋尾刻意沒入樹梢（不露出盡頭），不列入「須露出」
    for (const p of W1.RIVER.pts) { const b = brg(p), dist = Math.hypot(p[0] - E[0], p[1] - E[1]); if (b > 95 && b < 122 && dist < 1900) val.push([p[0], p[1], p[2]]); }
    const hb = hall.filter((t) => ray(t, 0.85)).length, mb = mid.filter((t) => ray(t, 1.1)).length, fb = far.filter((t) => ray(t, 1.1)).length, vb = val.filter((t) => ray(t, 1.1)).length;
    add(g, '林口開景：主殿（橋尾）被坡面樹梢擋住', hall.length > 0 && hb / hall.length >= 0.8, `主殿正面 ${hall.length} 個取樣點被擋 ${hb}（方位 ${f1(brg(W1.fromG(W1.G.L, 0)))}°）；坡面樹 ${A.hero.mask.length} 棵，樹梢仰角 ${A.hero.mask.map((m) => f1(m.elTop)).join('、')}°（${URL17}&vp=v17-c）`);
    add(g, '林口開景：橋身中段、遠段與右側河谷露出', mid.length > 2 && far.length > 0 && val.length > 2 && mb === 0 && fb === 0 && vb <= val.length * 0.2, `橋身方位 57°–75° ${mid.length} 點被擋 ${mb}；遠段 84.5°–92°（1.5–2.6 km）${far.length} 點被擋 ${fb}；河道方位 95°–122° ${val.length} 點被擋 ${vb}`);
    add(g, 'M17 開景構圖統計', null, `主殿取樣 ${hall.length} 點被擋 ${hb}；坡面樹梢仰角 ${A.hero.mask.map((m) => `${f1(m.elTop)}°（偏 ${m.th}°、${m.d} m）`).join('、')}；框景樹 ${A.hero.wing.length} 棵；橋中段 ${mid.length} 點／遠段 ${far.length} 點／河道 ${val.length} 點，被擋 ${mb}／${fb}／${vb}`); }
  // 葉簾：自「遮蔽前」視點朝前 ±10°、仰角 −4°…+10° 的視線被垂枝條帶攔到的比例（條帶以直立圓柱近似；葉片有鏤空，實際遮蔽率較低）
  { const V = A.views[0], ey = M8.groundY(V.p[0], V.p[1]) + W1.EYE; let hitN = 0, n = 0;
    for (let da = -10; da <= 10; da += 1) for (let el = -4; el <= 10; el += 2) { n++; const az = (V.az + da) * Math.PI / 180, dx = Math.sin(az), dn = Math.cos(az), sl = Math.tan(el * Math.PI / 180); if (A.curtain.rects.some((r) => { const t = (r[0] - V.p[0]) * dx + (r[1] - V.p[1]) * dn; if (t <= 0) return false; const y = ey + sl * t; return Math.hypot(V.p[0] + dx * t - r[0], V.p[1] + dn * t - r[1]) < r[4] / 2 && y > r[2] && y < r[3]; })) hitN++; }
    const mid = A.trail(A.curtain.p[0], A.curtain.p[1]), det = `${A.curtain.n} 條垂枝、里程 ${f1(A.curtain.s0)}–${f1(A.curtain.s1)} m（林口前 ${f1(A.WL - A.curtain.s1)}–${f1(A.WL - A.curtain.s0)} m）；${n} 條視線被攔 ${hitN}（${(100 * hitN / n).toFixed(0)}%）；簾心離小徑中線 ${mid.d.toFixed(2)} m（${URL17}&vp=v17-a）`;
    add(g, '葉簾橫在小徑上並遮住前方（撥開動態須瀏覽器驗）', A.curtain.n >= 60 && hitN / n >= 0.85 && mid.d < 0.6, det); add(g, 'M17 葉簾統計', null, det); }
  // 追加碰撞掛上後：原判準整套重跑、四個視點可站立、entry 與 forest17 實走
  const un = [];
  try {
    if (B16) un.push(G14.hookSolids(M8, B16.solids));
    un.push(G14.hookSolids(M8, A.solids));
    const r2 = runChecks(D, { m8: true, art: false }), fl = r2.filter((r) => r.ok === false), p2 = r2.filter((r) => r.ok === true).length;
    add(g, '掛上 art=17 全部追加碰撞後，M10／M11／M8 判準重跑', fl.length === 0 && p2 >= baseN, fl.length ? `失敗 ${fl.length}：${fl.slice(0, 4).map((r) => `${r.name}（${r.detail}）`).join('｜')}` : `通過 ${p2}／${p2}（未掛時 ${baseN} 項；M16 累積 ${B16 ? B16.solids.length : 0}＋樣段 ${A.solids.length} 個碰撞）`);
    const bad = A.views.filter((w) => !M8.placeAt(w.p[0], w.p[1])).map((w) => w.id);
    add(g, 'M17 四個對照視點皆可站立', bad.length === 0, bad.length ? `不可站立：${bad.join('、')}` : A.views.map((w) => `${w.id}（方位 ${f1(w.az)}°）`).join('、'));
    const entry = M8.TOURS.find((t) => t.id === 'entry'), re = entry ? M8.walkTour(entry) : null, bs = re && re.segs.find((s) => !s.ok);
    add(g, '石門→主城 entry 導覽實走（art=17 碰撞已掛）', !!re && re.ok, !re ? '找不到 entry 導覽' : re.ok ? `實走 ${re.len.toFixed(0)} m，無卡點；${URL17}&tour=entry` : `「${bs.name}」卡在 x ${f1(bs.at[0])}、n ${f1(bs.at[1])}：${bs.why}`);
    const rf = M8.walkPath(A.tour.pts);
    add(g, 'M17 掛碰撞後重跑統計', null, `原判準重跑通過 ${p2}、失敗 ${fl.length}；entry ${re ? `${re.ok ? '走完' : '受阻'} ${re.len.toFixed(0)} m` : '缺'}；forest17 ${rf.ok ? '走完' : '受阻'} ${rf.len.toFixed(0)} m／圖上 ${f1(A.S_END)} m`);
    add(g, '短導覽 forest17 實走（石門→林口→出林）', rf.ok && rf.len > A.S_END - 12, rf.ok ? `實走 ${rf.len.toFixed(0)} m（圖上 ${f1(A.S_END)} m：林道 ${f1(A.WL)}＋出林 ${G17.OUT17}），下降 ${f1(rf.down)} m；${URL17}&tour=forest17` : `卡在 x ${f1(rf.at[0])}、n ${f1(rf.at[1])}：${rf.why}`);
  } finally { for (const f of un.reverse()) f(); }
  add(g, 'M17 卸除後世界狀態還原', M8.HOOK.city === hook0 && M8.HOOK.solids.length === sol0, `HOOK.city 還原、HOOK.solids ${M8.HOOK.solids.length} 個（原 ${sol0}）`);
}

// ---------------------------------------------------------------- M14–M16 美術疊加件（m14-geo.js）
// 只驗不需瀏覽器的部分：資料有效、三角形上限、路面與動線淨空、追加碰撞掛上後整套判準重跑、未帶 art 時世界狀態不變。
// 畫面、材質、陰影、FPS 與 draw call 一律要瀏覽器驗（bench=city／1／load），這裡不代驗。
function artChecks(D, add, baseN) {
  const { W2, M8, M10 } = D, G = G14, g = 'M14–M16　美術疊加件（純幾何；畫面與效能須瀏覽器驗）', f1 = (v) => v.toFixed(1);
  const hook0 = M8.HOOK.city, sol0 = M8.HOOK.solids.length;
  const valid = (a) => { // 數值有效、索引在界內、法線為單位長、頂點色在合理範圍
    let bad = 0, nv = 0;
    for (const b of a.buckets) {
      const n = b.p.length / 3; nv += n;
      if (b.n.length !== b.p.length || b.c.length !== b.p.length || (b.uv && b.uv.length !== n * 2) || b.i.length % 3) bad++;
      for (const arr of [b.p, b.n, b.c, b.uv || []]) for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) { bad++; break; }
      for (let i = 0; i < b.i.length; i++) if (b.i[i] >= n) { bad++; break; }
      for (let i = 0; i < b.n.length; i += 3) if (Math.abs(Math.hypot(b.n[i], b.n[i + 1], b.n[i + 2]) - 1) > 0.02) { bad++; break; }
      for (let i = 0; i < b.c.length; i++) if (b.c[i] < 0 || b.c[i] > 4) { bad++; break; }
    }
    return { bad, nv };
  };
  const zones = (a) => Object.entries(a.stats.byZone).sort((x, y) => y[1] - x[1]).map(([z, t]) => `${z} ${(t / 1000).toFixed(1)}k`).join('、');
  const arts = {};
  for (const lv of G.LEVELS) {
    try {
      const a = (arts[lv] = G.buildArt(D, lv, {})), v = valid(a), det = a.buckets.filter((b) => b.cls === 'detail').reduce((s, b) => s + b.tris, 0);
      add(g, `art=${lv} 生成與資料有效`, v.bad === 0 && a.stats.tris <= G.LIMIT.tris && a.stats.meshes <= G.LIMIT.meshes, `${a.stats.tris} 三角形（上限 ${G.LIMIT.tris}）、${a.stats.meshes} 個合批網格（上限 ${G.LIMIT.meshes}）、異常桶 ${v.bad}`);
      add(g, `art=${lv} 三角形統計`, null, `共 ${a.stats.tris}（小物分區 ${det}，離開約 260 m 不畫；投影桶 ${a.stats.cast}）、${a.stats.meshes} 網格、${v.nv} 頂點、追加碰撞 ${a.stats.solids} 個｜分區：${zones(a)}`);
    } catch (e) { add(g, `art=${lv} 生成與資料有效`, false, `丟出例外：${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e}`); }
  }
  for (const [lv, o, nm] of [[14, { w14: '0' }, 'w14=0'], [14, { w14: 'color' }, 'w14=color'], [14, { w14: 'life' }, 'w14=life'], [14, { w14: 'dense' }, 'w14=dense'], [15, { n15: 'rock' }, 'n15=rock'], [15, { n15: 'veg' }, 'n15=veg']]) {
    try { const a = G.buildArt(D, lv, o), v = valid(a), base = arts[lv] ? arts[lv].stats.tris : 0; add(g, `對照變體 art=${lv}&${nm}`, v.bad === 0 && a.stats.tris <= G.LIMIT.tris, `${a.stats.tris} 三角形（與預設差 ${a.stats.tris - base}）、${a.stats.meshes} 網格${nm.startsWith('w14') ? `；工坊街分區 ws ${a.stats.byZone.ws || 0}` : ''}`); } catch (e) { add(g, `對照變體 art=${lv}&${nm}`, false, `丟出例外：${e && e.message}`); }
  }
  const A = arts[16];
  if (!A) return;
  { const b = G.buildArt(D, 16, {}); add(g, '重複生成結果一致（無隨機、無殘留狀態）', b.stats.tris === A.stats.tris && b.solids.length === A.solids.length && M8.HOOK.city === hook0 && M8.HOOK.solids.length === sol0, `第二次 ${b.stats.tris} 三角形／${b.solids.length} 碰撞；生成前後 HOOK.city 與 HOOK.solids（${sol0} 個）未變`); }
  // 路面與動線淨空：離地 2.3 m 以下的疊加件頂點不得落在主街、城門甬道、工坊街車道、階梯坡面、導覽線 ±1.5 m、下山道 ±3 m、林道 ±2 m 之內
  const segs = [], addLine = (pts, w, nm) => { for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, nm]); };
  addLine(M8.ROUTE.m2road.pts, 3.0, '下山道'); addLine(M8.ROUTE.west.pts, 2.0, '石門林道'); addLine(M10.TOURS10[0].pts, 1.5, '城鎮環線'); addLine(M10.TOURS10[1].pts, 1.5, '登頂線');
  for (let k = 0; k < M10.TN; k++) { const L = M10.LIM[k + 1] - 4; addLine([W2.fromC(M10.prom(k), -L), W2.fromC(M10.prom(k), L)], 1.5, `第 ${k + 1} 層步道`); }
  const CELL = 24, grid = new Map(), gk = (a, b) => a * 8192 + b;
  segs.forEach((s, si) => { const pad = s[4] + 0.1, a0 = Math.floor((Math.min(s[0], s[2]) - pad) / CELL), a1 = Math.floor((Math.max(s[0], s[2]) + pad) / CELL), b0 = Math.floor((Math.min(s[1], s[3]) - pad) / CELL), b1 = Math.floor((Math.max(s[1], s[3]) + pad) / CELL); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = gk(a, b); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(si); } });
  const main = M10.OPEN.find((o) => o[4] === '主街'), rects = [[-20, 7, -5, 5, '城門甬道'], [161, 232, 172, 179, '工坊街車道'], [196, 200, 175, 196, '工坊街支巷'], ...M10.RAMPS.map((r) => [r.u0 + 0.05, r.u1 - (r.ax === 'v' ? 0.36 : 0.05), r.v0 + 0.05, r.v1 - 0.05, `階梯 ${r.id}`])]; // 橫向梯靠擋牆的 0.36 m 是擋牆砌石貼面（厚 0.3 m）
  if (main) rects.push([Math.max(61, main[0]), main[1], main[2] + 0.2, main[3] - 0.2, '主街']);
  const hits = {}, free = {}; let lowN = 0, first = '', firstF = '';
  const inSolid = (x, n) => { for (const c of A.solids) if (Math.hypot(x - c[0], n - c[1]) < c[2] + 0.35) return true; return false; };
  for (const b of A.buckets) {
    if (/^(pv|cp|rd|br|cs)$/.test(b.zone)) continue; // 鋪面、路面、巨橋與洞內岩殼不在動線淨空判準內
    for (let i = 0; i < b.p.length; i += 3) {
      const x = b.p[i], y = b.p[i + 1], n = -b.p[i + 2], h = y - M8.groundY(x, n);
      if (!(h < 2.3 && h > 0.05)) continue; // 地面以下的基腳不算
      lowN++;
      const [u, v] = W2.toC(x, n);
      let why = '';
      for (const r of rects) if (u > r[0] && u < r[1] && v > r[2] && v < r[3]) { why = r[4]; break; }
      if (!why) { const l = grid.get(gk(Math.floor(x / CELL), Math.floor(n / CELL))); if (l) for (const si of l) { const s = segs[si], dx = s[2] - s[0], dn = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (n - s[1]) * dn) / (dx * dx + dn * dn || 1))); if (Math.hypot(x - s[0] - dx * t, n - s[1] - dn * t) < s[4]) { why = s[5]; break; } } }
      if (why) { const k = `${b.zone}→${why}`; hits[k] = (hits[k] || 0) + 1; first ||= `${k} u ${f1(u)} v ${f1(v)} 離地 ${f1(h)}（m3.html?view=walk&m13=city&count=189&art=16&pos=${f1(x)},${f1(n)}）`; continue; }
      // 城內公共空間中的低矮物：要嘛貼著量體（0.95 m 內）或在水池內、要嘛有碰撞、要嘛在公共空間邊緣 1.3 m 內（四向 1.3 m 都還是公共空間才算深入）
      if (h > 0.12 && u > -20 && u < 522 && Math.abs(v) < 247) {
        const list = u < M10.U0 ? M10.OPEN : M10.OPEN_C, inO = (a, c) => list.some((o) => a > o[0] && a < o[1] && c > o[2] && c < o[3]), deep = inO(u - 1.3, v) && inO(u + 1.3, v) && inO(u, v - 1.3) && inO(u, v + 1.3);
        const pool = [[0, 0], [-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.4], [-0.4, -0.4], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4]].some(([a, c]) => M10.inPool(u + a, v + c));
        const clad = /^(rt|mo|wl|aq)$/.test(b.zone); // 貼在既有擋牆、岩面、城牆與引水道上的包覆件（厚 0.3 m 內），碰撞沿用原量體
        if (deep && !pool && !clad && !M10.solidUV(u, v, 0.95) && !inSolid(x, n)) { free[b.zone] = (free[b.zone] || 0) + 1; firstF ||= `${b.zone} u ${f1(u)} v ${f1(v)} 離地 ${f1(h)}`; }
      }
    }
  }
  const hk = Object.entries(hits), fk = Object.entries(free);
  add(g, '路面與動線淨空（離地 2.3 m 以下的疊加件頂點）', hk.length === 0, hk.length ? `侵入：${hk.map(([k, c]) => `${k} ${c} 點`).join('；')}｜首個：${first}` : `${lowN} 個低矮頂點全部在主街、城門甬道、工坊街車道、${M10.RAMPS.length} 段階梯坡面、兩條導覽線與七層步道 ±1.5 m、下山道 ±3 m、石門林道 ±2 m 之外`);
  add(g, '公共空間內沒有無碰撞的低矮物（深入邊緣 1.3 m 以上且不貼量體者）', fk.length === 0, fk.length ? `${fk.map(([k, c]) => `${k} ${c} 點`).join('；')}｜首個：${firstF}` : '無（噴泉、紀念石、貨堆、涼亭皆有碰撞；其餘貼牆或在邊緣）');
  // 追加碰撞：掛上後，整套 M10／M11／M8 判準重跑一次（含全部導覽順逆實走、公共空間擴散、入場節奏）
  const un = G.hookSolids(M8, A.solids);
  try {
    const r2 = runChecks(D, { m8: true, art: false }), f2 = r2.filter((r) => r.ok === false), p2 = r2.filter((r) => r.ok === true).length;
    add(g, '掛上 art=16 全部追加碰撞後，M10／M11／M8 判準重跑', f2.length === 0 && p2 >= baseN, f2.length ? `失敗 ${f2.length}：${f2.slice(0, 4).map((r) => `${r.name}（${r.detail}）`).join('｜')}` : `通過 ${p2}／${p2}（本次未掛時為 ${baseN} 項；${A.solids.length} 個追加碰撞）`);
    const bad = A.views.filter((v) => !M8.placeAt(v.p[0], v.p[1])).map((v) => v.id);
    add(g, '新增視點皆可站立', bad.length === 0, bad.length ? `不可站立：${bad.join('、')}` : A.views.map((v) => v.id).join('、'));
    const entry = M8.TOURS.find((t) => t.id === 'entry');
    if (entry) { const r = M8.walkTour(entry), bs = r.segs.find((s) => !s.ok);
      add(g, '石門→主城 實走統計', null, `導覽 entry「${entry.name}」：${r.segs.map((s) => s.name).join(' → ')}；實走 ${r.len.toFixed(0)} m（步行 5 m/s 約 ${(r.len / 300).toFixed(1)} 分）；其中石門→林口 ${M8.ROUTE.west.pts[M8.ROUTE.west.pts.length - 1][3].toFixed(0)} m；新增視點 ${A.views.map((v) => `${v.id}（${v.name}）`).join('、')}`); add(g, '石門→林口→下山道→主城 連續實走（追加碰撞已掛）', r.ok, r.ok ? `實走 ${r.len.toFixed(0)} m，無卡點；m3.html?view=walk&m13=city&count=189&art=16&tour=entry` : `「${bs.name}」卡在 x ${f1(bs.at[0])}、n ${f1(bs.at[1])}：${bs.why}`); } else add(g, '石門→林口→下山道→主城 連續實走', false, '找不到 entry 導覽');
  } finally { un(); }
  add(g, '卸除後世界狀態還原', M8.HOOK.city === hook0 && M8.HOOK.solids.length === sol0, `HOOK.city 還原、HOOK.solids ${M8.HOOK.solids.length} 個（原 ${sol0}）`);
}
