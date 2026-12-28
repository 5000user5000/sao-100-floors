// AI-assisted（Claude Code）· 第 38 層 M3b–M8 整合自測（m3.html?qa=8）。
// 以實景模組的同一套步行碰撞（m8-world tryMove／walkPath）實走每條導覽的順逆兩向，並抽測離路行走、邊界、樓板分離、飛行落地、
// 視線揭露、主殿雙進路與效能。結果分四類：✓ 通過、✗ 失敗、・純紀錄、？待驗（本頁無法自動驗證，留給人或 Codex）。
// 每個失敗列都帶實測、預期、地點與可重現網址。開發跳轉（視點、落地、回安全點）不列為步行成功。
export async function runQa8(api, ex) {
  const { M8, W1, W2, M3, THREE, renderer, camera } = api;
  const { R, G, fromG, toG, BRIDGE } = W1, { fromC, toC } = W2, N = M8.NODES, D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const rows = [], f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), pc = (v) => `${(v * 100).toFixed(0)}%`;
  const box = document.getElementById('qa');
  box.hidden = false;
  const say = async (t) => { box.textContent = `M8 QA 執行中：${t}…`; await new Promise((r) => setTimeout(r, 0)); };
  const add = (group, name, ok, detail, repro) => rows.push({ group, name, ok, detail, repro: repro || '' });
  const P = (id) => N[id].p, eye = M8.eyeAt, at = (p) => `x ${f0(p[0])}、n ${f0(p[1])}`;
  const url = (p, extra = '') => `m3.html?view=walk&pos=${f1(p[0])},${f1(p[1])}${extra}`;
  const push = (a, c) => { // 自 a 朝 c 實走：回傳是否抵達、終點與受阻原因
    const s = M8.placeAt(a[0], a[1]);
    if (!s) return { start: false, reached: false, end: a, y: 0, moved: 0, why: `起點不可站立（${M8.lastWhy()}）` };
    const r = M8.walkPath([c], { from: s }), e = r.end || s;
    return { start: true, reached: r.ok, end: [e.x, e.n], y: e.y, layer: e.layer, moved: Math.hypot(e.x - a[0], e.n - a[1]), why: r.why || '' };
  };
  const seesOpen = (a, c) => { // 洞內視線：用開口地表（洞壁會擋）
    const dx = c[0] - a[0], dn = c[1] - a[1], dy = c[2] - a[2], L = Math.hypot(dx, dn, dy), k = Math.ceil(L / 2);
    for (let i = 1; i < k; i++) { const t = i / k; if (L * (1 - t) < 4) break; if (M8.groundY(a[0] + dx * t, a[1] + dn * t) > a[2] + dy * t + 0.2) return false; }
    return true;
  };
  const start0 = { x: ex.st.x, n: ex.st.n, mode: ex.st.mode, fov: camera.fov };

  // ---------------------------------------------------------------- 先把所有導覽順逆實走一遍（後面各段引用）
  const tourRes = {};
  for (const t of M8.TOURS) {
    await say(`實走「${t.name}」`);
    tourRes[t.id] = M8.walkTour(t);
    if (!t.id.startsWith('loop')) { const r = M8.tourRev(t); await say(`實走「${r.name}」`); tourRes[r.id] = M8.walkTour(r); }
  }
  const tourRow = (g, id, label) => {
    const r = tourRes[id], bad = r.segs.find((s) => !s.ok);
    if (r.ok) {
      const up = r.segs.reduce((a, s) => a + s.up, 0), down = r.segs.reduce((a, s) => a + s.down, 0);
      add(g, label || r.name, true, `實走 ${f0(r.len)} m（${r.segs.length} 段，0.5 m 步長、與手動相同的碰撞，無跳轉）；累計上升 ${f0(up)} m、下降 ${f0(down)} m；步行 5 m/s 約 ${f1(r.len / 300)} 分、跑步 14 m/s 約 ${f1(r.len / 840)} 分`, `m3.html?view=walk&tour=${id}`);
    } else add(g, label || r.name, false, `實測：第 ${r.segs.length} 段「${bad.name}」${bad.rev ? '（反向）' : ''}走到 ${at(bad.at)}（+${f1(bad.y ?? 0)} m）被擋：${bad.why}；此前已走 ${f0(r.len)} m。預期：全線可走。`, url(bad.at));
    return r.ok;
  };
  const stats = Object.fromEntries(M8.ROUTES.map((r) => [r.id, M8.routeStats(r)]));

  // ---------------------------------------------------------------- 0 環境
  let g = '0　環境與基準';
  const cv = renderer.domElement;
  add(g, 'three 版本與單一 render loop', THREE.REVISION === '187' && api.loopStarts() === 1 && !window.__m1, `r${THREE.REVISION}；setAnimationLoop 啟動 ${api.loopStarts()} 次；實景與鳥瞰共用同一 renderer／scene／相機`);
  add(g, '畫布', null, `${cv.width}×${cv.height} 實際像素（CSS ${innerWidth}×${innerHeight}、DPR ${renderer.getPixelRatio().toFixed(2)}）${cv.width === 1920 && cv.height === 1080 ? '＝固定 1920×1080' : '；基準為 1920×1080，請以該視窗大小重跑'}｜${api.mobile ? '行動裝置設定' : '桌機設定'}`);
  add(g, '日照與陰影', null, `${api.light.source}：方位 ${f1(api.light.az)}°、仰角 ${f1(api.light.el)}°（${api.light.date}）｜全層靜態陰影圖 ${api.buildStats.shadowSize}（約 ${f1(7400 / api.buildStats.shadowSize)} m／texel，換光才重畫；步行沿用，未改跟人陰影）｜天空：${ex.skyOk() ? '共用天空 v0.2 已畫' : `未畫（${ex.skyErr() || api.light.note || '未啟用'}）`}${api.light.note ? `｜${api.light.note}` : ''}`);
  add(g, '步行預設起點＝林口、眼高 1.62 m、垂直視角 60°', Math.hypot(start0.x - P('mouth')[0], start0.n - P('mouth')[1]) < 0.01 && M8.WALK.eye === 1.62 && start0.fov === 60, `起點 ${at([start0.x, start0.n])}；眼高 ${M8.WALK.eye} m；相機 fov ${start0.fov}°`, 'm3.html?view=walk');

  // ---------------------------------------------------------------- M3b 飛行
  g = 'M3b　飛行檢視';
  await say('M3b 飛行');
  { const ver = api.terrain.mesh.geometry.attributes.position.version, probe = [[0, 0], [-1900, 500], [1250, -1500], [2000, 1300]], h0 = probe.map((p) => api.terrain.gridY(p[0], p[1])), kids = api.world.children.length;
    ex.toggleMode(); ex.draw(true); ex.toggleMode(); ex.draw(true);
    const h1 = probe.map((p) => api.terrain.gridY(p[0], p[1]));
    add(g, '切換模式不重建地圖、不改座標', api.terrain.mesh.geometry.attributes.position.version === ver && h0.every((v, i) => v === h1[i]) && api.world.children.length === kids, `步行↔飛行來回一次：全層地表頂點版本 ${ver}→${api.terrain.mesh.geometry.attributes.position.version}、4 個取樣高度差 ${Math.max(...h0.map((v, i) => Math.abs(v - h1[i])))}、world 子物件 ${kids}→${api.world.children.length}`); }
  { const a = P('poros');
    ex.placeWalk(a[0], a[1], null, true);
    ex.toggleMode(); ex.st.fx += 640; ex.st.fn -= 380; ex.st.fy += 300; ex.draw(true); ex.toggleMode();
    const d = Math.hypot(ex.st.x - a[0], ex.st.n - a[1]);
    add(g, '飛行切回步行落回最後安全路面', d < 0.01 && ex.st.mode === 'walk', `自波羅斯村起飛，平移 744 m、升高 300 m 後切回：落點距起飛點 ${d.toFixed(2)} m`); }
  { const bad = [], rec = [];
    for (const v of M8.VIEWS.filter((o) => o.mode === 'fly' && !o.dev)) {
      ex.goView(v.id, true);
      const r = ex.draw(true), c = camera.position;
      if (Math.hypot(c.x - v.pos[0], c.y - v.pos[2], c.z + v.pos[1]) > 0.01 || r.tris < 1000 || Math.abs(ex.bearing() - ((v.az % 360) + 360) % 360) > 0.01) bad.push(v.name);
      rec.push(`${v.name}（?view=fly&vp=${v.id}：x ${f0(v.pos[0])}、n ${f0(v.pos[1])}、高 +${f0(v.pos[2])}、方位 ${f0(v.az)}°、俯仰 ${v.el}°；calls ${r.calls}、${(r.tris / 1e6).toFixed(2)} M 面）`);
    }
    add(g, '四個可重現的飛行觀察位置', bad.length === 0 && rec.length === 4, bad.length ? `位置或方向不符：${bad.join('、')}` : rec.join('｜'), 'm3.html?view=fly&vp=f-bridge'); }
  { let maxEye = 0, who = '';
    for (const [, o] of Object.entries(N)) { const s = M8.placeAt(o.p[0], o.p[1]); if (s && s.y + 1.62 > maxEye) { maxEye = s.y + 1.62; who = o.name; } }
    const far = Math.hypot(9000 + R, 3000 + 900);
    add(g, '高空裁切：開發鏡頭與玩家範圍分列', camera.far >= far, `開發自由鏡頭：水平半徑 9,000 m、高度 −300～+3,000 m，最遠需看 ${f0(far)} m，相機 far ${camera.far}、near ${camera.near}｜玩家可見範圍：圓盤內半徑 ${R - M8.WALK.edge} m，節點最高眼位 +${f1(maxEye)} m（${who}）。天穹 +850 與全層霧（FogExp2 0.00016，同 M1）未為遮掩而調整`); }
  { const rp = api.riverPts;
    let gap = 0, rise = 0;
    for (let i = 1; i < rp.length; i++) { gap = Math.max(gap, Math.hypot(rp[i][0] - rp[i - 1][0], rp[i][1] - rp[i - 1][1])); rise = Math.max(rise, rp[i][2] - rp[i - 1][2]); }
    add(g, '河流無斷口、水面不逆坡', gap < 160 && rise < 0.3 && !!api.scene.getObjectByName('m8-water'), `圓盤內 ${rp.length} 個河心點，最大節距 ${f1(gap)} m、往下游最大回升 ${rise.toFixed(2)} m；實景另補兩側寬水面（同水位 +0.8）與湧泉池`, 'm3.html?view=fly&vp=f-river');
    let minC = 1e9, where = null;
    for (const b of BRIDGE.pts) { if (Math.hypot(b[0], b[1]) > R || toG(b[0], b[1])[0] > G.L - 250) continue; const c = W1.BRIDGE_Y0 - M8.sealedY(b[0], b[1]); if (c < minC) { minC = c; where = b; } }
    add(g, '橋底不貼山', minC > 40, `含 M4–M7 塑形後，圓盤內橋中線下方最小淨空 ${f1(minC)} m（${at(where)}）`, 'm3.html?view=fly&vp=f-under');
    add(g, '鎖鏈頂端', M8.CHAIN_TOP < 850, `鎖鏈為占位：${M8.CHAINS.length} 條，自橋面向上於 +${M8.CHAIN_TOP} 前完全淡出（天穹 +850），不建頂端固定點；是否會被看穿需人眼在高點與橋下確認`, 'm3.html?view=fly&vp=f-bridge'); }
  { let tested = 0, bad = [];
    for (let a = 0; a < 360; a += 30) {
      const dx = Math.sin(a * D2R), dn = Math.cos(a * D2R), p = [dx * (R - 90), dn * (R - 90)];
      if (!M8.placeAt(p[0], p[1])) continue;
      tested++;
      const r = push(p, [dx * (R + 30), dn * (R + 30)]), rr = Math.hypot(r.end[0], r.end[1]);
      if (r.reached || rr > R - M8.WALK.edge + 0.6) bad.push(`方位 ${a}° 走到半徑 ${f1(rr)}`);
    }
    add(g, '樓層外緣擋得住', tested > 0 && bad.length === 0 && M8.placeAt(0, R - 5) === null, bad.length ? `實測：${bad.join('、')}；預期：停在半徑 ${R - M8.WALK.edge} m 內` : `12 個方位中 ${tested} 處外緣可站，全部朝外實走都停在半徑 ${R - M8.WALK.edge} m 內；其餘為崖或水`); }
  { const zs = {};
    for (let x = -R; x <= R; x += 90) for (let n = -R; n <= R; n += 90) {
      if (x * x + n * n > (R - 30) * (R - 30)) continue;
      const z = M3.zoneOf(x, n), h = M8.sealedY(x, n), o = (zs[z] ||= { hi: -1e9, lo: 1e9 });
      if (h > o.hi) { o.hi = h; o.hp = [x, n]; }
      if (h < o.lo) { o.lo = h; o.lp = [x, n]; }
    }
    add(g, '各區最高點、代表谷底與相對高差', null, M3.ZONES.map((z) => { const o = zs[z.id]; return `${z.name}：最高 +${f0(o.hi)}（${at(o.hp)}）、最低 ${f0(o.lo)}（${at(o.lp)}）、高差 ${f0(o.hi - o.lo)} m`; }).join('｜') + '（90 m 取樣、封頂地表）');
    const range = (e) => { const d = []; for (let a = 0; a < 360; a += 5) { const sx = Math.sin(a * D2R), sn = Math.cos(a * D2R); let t = 30; for (; t < 6400; t += 30) { const x = e[0] + sx * t, n = e[1] + sn * t; if (x * x + n * n > R * R || M8.sealedY(x, n) > e[2] + 2) break; } d.push(t); } d.sort((a, c) => a - c); return `最遠 ${d[71]} m、中位 ${d[36]} m`; };
    add(g, '可視距離（人眼平視、72 個方位到地形或外緣）', null, [['林口', P('mouth')], ['波羅斯村', P('poros')], ['高原草甸', P('meadow')], ['古道側望', fromG(900, 300)]].map(([nm, p]) => `${nm}：${range(eye(p))}`).join('｜')); }
  { const o = [['林口', P('mouth'), 152, 1], ['初見洞城', fromC(-315.4, 160), W2.RV_Y, 1.5], ['古道側望', fromG(900, 300), 317.4, 1.5]], res = o.map(([nm, p, y, tol]) => { const s = M8.placeAt(p[0], p[1]); return [nm, s, y, tol]; });
    add(g, '原視點對照保留（林口、初見洞城、古道）', res.every(([, s, y, tol]) => s && Math.abs(s.y - y) <= tol), res.map(([nm, s, y]) => `${nm}：${s ? `可站立，地面 +${f1(s.y)}（M1／M2 值 +${y}）` : '不可站立'}`).join('｜') + '。臨崖低頭點 d 296.75 在本頁坡度邊界外 0.1 m，改由側望點前走到崖邊', 'm3.html?view=walk&vp=w-old'); }

  // ---------------------------------------------------------------- M3c 步行
  g = 'M3c　全層步行';
  await say('M3c 步行碰撞');
  { const out = [];
    let okAll = true;
    for (const id of ['meadow', 'j', 'jn', 'scarpFoot', 'fdN']) {
      let far = 0;
      for (let a = 0; a < 360; a += 45) { const p = P(id), r = push(p, [p[0] + Math.sin(a * D2R) * 70, p[1] + Math.cos(a * D2R) * 70]); if (r.moved >= 40) far++; }
      out.push(`${N[id].name} ${far}/8`);
      if (far < 5) okAll = false;
    }
    add(g, '平緩野地可離開道路（WASD 自由行走）', okAll, `自 5 個節點朝 8 個方位各直走 70 m，位移 ≥ 40 m 的方向數：${out.join('、')}（預期每處 ≥ 5）`, url(P('meadow'))); }
  { // 實際用實景狀態走一次（與鍵盤同一個 moveWalk）
    const a = fromG(900, 300), v = fromG(900, 250);
    ex.placeWalk(a[0], a[1], null, true);
    const moved = ex.moveWalk(v[0] - a[0], v[1] - a[1]), d = toG(ex.st.x, ex.st.n)[1];
    add(g, '陡崖邊界（實景狀態實走：古道朝谷側）', d > 295.5 && moved < 6, `自 d 300 朝峽谷走 50 m：實際位移 ${f1(moved)} m，停在 d ${f1(d)}（岩棚外緣 296.25），原因「${ex.st.block}」`, url(a));
    const tests = [];
    { const tn = [FUt()[0] * 25, FUt()[1] * 25], r = push([M8.FU.N[0] + tn[0], M8.FU.N[1] + tn[1]], [M8.FU.c[0] + tn[0], M8.FU.c[1] + tn[1]]);
      tests.push(['深水（上游渡口旁下水）', r.start && !r.reached && M8.waterDepth(r.end[0], r.end[1], r.y) <= M8.WALK.wade + 0.05, `走了 ${f1(r.moved)} m 停在水深 ${f1(Math.max(0, M8.waterDepth(r.end[0], r.end[1], r.y)))} m 處（涉水上限 ${M8.WALK.wade} m）：${r.why}`, r.end]); }
    { const h = M8.HOUSES.poros[0], r = push(P('poros'), [h.x, h.n]);
      tests.push(['建物（波羅斯村房屋）', r.start && !r.reached && !M8.solidAt(r.end[0], r.end[1]), `距屋心 ${f1(Math.hypot(r.end[0] - h.x, r.end[1] - h.n))} m 處停下：${r.why}`, r.end]); }
    { const r = push(fromC(-30, 60), fromC(30, 60));
      tests.push(['城牆（外城正面）', r.start && !r.reached && toC(r.end[0], r.end[1])[0] < -3, `停在城軸 u ${f1(toC(r.end[0], r.end[1])[0])}：${r.why}`, r.end]); }
    { // M10 開洞後更新（原為「封閉區：洞內內城未施工，走到洞口被擋」）：主街可直入洞內，邊界改驗洞內城側壁
      const r = push(fromC(200, -1.5), fromC(280, -1.5)), w = push(fromC(300, 150), fromC(300, 260)), wv = toC(w.end[0], w.end[1])[1];
      tests.push(['洞壁（科里基昂洞內城側壁；M10 已開洞，主街直入洞內）', r.start && r.reached && w.start && !w.reached && Math.abs(wv) < W2.caveHW(300), `沿城軸大街自 u 200 走到 u ${f1(toC(r.end[0], r.end[1])[0])}（洞口 u ${W2.CAVE.u0}）：${r.reached ? '通行' : `被擋（${r.why}）`}｜首層階地朝右側洞壁走：停在 v ${f1(wv)}（拱腳 v ${f1(W2.caveHW(300))}）：${w.why}`, w.end]); }
    { const r = push([M8.ARA.mx, 1080], [M8.ARA.mx + 40, 1080]);
      tests.push(['洞壁（阿拉克涅直廊東壁）', r.start && !r.reached && r.end[0] < -1489, `停在 x ${f1(r.end[0])}（洞壁 x −1491）：${r.why}`, r.end]); }
    { const r5 = M8.ROUTE.e5, m = r5.pts[r5.pts.length >> 1], s = M8.placeAt(m[0], m[1], m[2]), tn = FUt(), r = s ? M8.walkPath([[m[0] + tn[0] * 14, m[1] + tn[1] * 14]], { from: s }) : { ok: true, why: '橋中點不可站立' };
      tests.push(['橋面邊緣（簡橋中段朝側邊）', !!s && s.layer === 'e5' && !r.ok, `橋面 +${s ? f1(s.y) : '—'}、其下水面 +${f1(M8.FU.wl + 0.8)}：${r.why}`, m]); }
    for (const [nm, ok, detail, p] of tests) add(g, `邊界：${nm}`, ok, ok ? detail : `實測：${detail}；預期：被擋住且停在可站立處`, url(p));
  }
  function FUt() { const dx = M8.FU.S[0] - M8.FU.N[0], dn = M8.FU.S[1] - M8.FU.N[1], l = Math.hypot(dx, dn); return [dn / l, -dx / l]; } // 上游渡口處的河流切線
  { const hall = M8.placeAt(P('hall')[0], P('hall')[1]), f1p = M8.placeAt(P('floor1')[0], P('floor1')[1]), into = push(P('floor1'), fromG(G.L + 10, 0)), up = M8.walkPath([P('hall')], { from: f1p });
    add(g, '高度分離：主殿一樓門前／二樓前廊', !!hall && hall.layer === 'hall' && !!f1p && f1p.layer === 'ground' && hall.y - f1p.y > 70 && !into.reached && !up.ok, `二樓前廊樓板 +${hall ? f1(hall.y) : '—'}、其正下方天階頂 +${f1p ? f1(f1p.y) : '—'}；自一樓門前直走入殿：${into.reached ? '走進去了（不應發生）' : `被擋（${into.why}）`}；自一樓步行到二樓：${up.ok ? '走到了（不應發生）' : '不通（室內階梯未建）'}`, url(P('floor1')));
    const A = M8.ARA;
    let thin = 1e9;
    for (let x = -1506; x <= -1378; x += 6) for (let n = 1052; n <= 1134; n += 6) { let c = -1e9; for (const r of A.rects) c = Math.max(c, Math.min(x - r[0], r[1] - x, n - r[2], r[3] - n)); if (c > 2) thin = Math.min(thin, M8.sealedY(x, n) - M8.groundY(x, n)); }
    add(g, '高度分離：洞頂／洞底（阿拉克涅）', thin > 12 && !!api.scene.getObjectByName('m8-cave-cap'), `洞室地面 +${f1(A.y)}；洞室範圍內封頂地表高出洞底最少 ${f1(thin)} m（洞口線 4 m 後起算），封頂蓋量體已建；洞頂地表坡度過陡，本身不可走`, 'm3.html?view=walk&vp=w-ara'); }
  { const cases = [['巨橋橋面上空', [...fromG(700, 0), 620]], ['稜後湖心上空', [M3.LAKE.x + 60, M3.LAKE.n, 200]], ['主殿屋頂上空', [...fromG(G.L + 50, 0), 900]], ['科里基昂屋頂上空', [...fromC(100, 100), 160]], ['厄利達諾斯河心上空', [M8.FU.c[0], M8.FU.c[1], 80]], ['阿拉克涅洞室正上方', [-1410, 1108, 320]]], out = [];
    let okAll = true;
    for (const [nm, p] of cases) {
      ex.setMode('fly'); ex.st.fx = p[0]; ex.st.fn = p[1]; ex.st.fy = p[2];
      const r = ex.land(), s = ex.st, chk = r && M8.placeAt(s.x, s.n, s.y), depth = M8.waterDepth(s.x, s.n, s.y);
      const ok = !!r && !!chk && Math.abs(chk.y - s.y) < 0.01 && s.y < W1.BRIDGE_Y0 - 3 && depth <= M8.WALK.wade + 0.05 && !M8.solidAt(s.x, s.n) || (!!r && s.layer === 'hall');
      if (!ok) okAll = false;
      out.push(`${nm}→${r ? (r.direct ? '正下方' : `最近安全點「${r.name}」`) : '失敗'}（+${f1(s.y)}、${s.layer === 'ground' ? '地面' : `樓板 ${s.layer}`}${ok ? '' : '，不合格'}）`);
    }
    add(g, '飛行／快速視點後不落在橋面、屋頂或水下', okAll, out.join('｜'), 'm3.html?view=fly&vp=f-under');
    ex.setMode('fly'); ex.st.fx = 0; ex.st.fn = -400; ex.st.fy = 500;
    const ns = ex.safe();
    add(g, '回最近安全點', !!ns && !!M8.placeAt(ex.st.x, ex.st.n, ex.st.y) && ex.st.mode === 'walk', ns ? `自 (0, −400, +500) 回到「${ns.name}」（${f0(ns.d)} m）；列為開發跳轉` : '找不到安全節點'); }
  tourRow(g, 'entry', 'M1／M2 原路不斷：石門→林口→下山路→城門→水池廣場');
  tourRow(g, 'entry~', 'M1／M2 原路反向：水池廣場→林口→石門');
  { let hi = 0, bad = 0, n = 0;
    for (const b of BRIDGE.pts) { if (Math.hypot(b[0], b[1]) > R) continue; n++; const s = M8.placeAt(b[0], b[1], W1.BRIDGE_Y1); if (s && s.y > W1.BRIDGE_Y0 - 3) bad++; }
    for (let a = 0; a < 360; a += 22.5) { const p = P('hall'), r = push(p, [p[0] + Math.sin(a * D2R) * 200, p[1] + Math.cos(a * D2R) * 200]); hi = Math.max(hi, r.y); }
    add(g, '主殿三樓與巨橋不可達', bad === 0 && hi < 320, `橋中線圓盤內 ${n} 點：以橋面高 +${W1.BRIDGE_Y1} 放置，落在橋腹（+${W1.BRIDGE_Y0}）以上的有 ${bad} 處（預期 0；橋體不是可走面，只會落到橋下地面）；自二樓前廊朝 16 個方位各走 200 m，到過的最高地面 +${f1(hi)}（三樓 +470）`, 'm3.html?view=walk&vp=w-hall'); }
  { const bad = Object.entries(N).filter(([, o]) => !M8.placeAt(o.p[0], o.p[1])).map(([, o]) => o.name);
    add(g, '節點皆可站立（四區交界、渡口、高原、湖畔、坑緣）', bad.length === 0, bad.length ? `不可站立：${bad.join('、')}` : `${Object.keys(N).length} 個節點全部可站立`);
    const cnt = {}, whyCnt = {};
    for (let i = 0; i < 3000; i++) { const a = W1.rnd(i, 71) * 6.2832, r = Math.sqrt(W1.rnd(i, 13)) * (R - 20), x = Math.cos(a) * r, n = Math.sin(a) * r, z = M3.zoneOf(x, n), o = (cnt[z] ||= [0, 0]); o[1]++; if (M8.groundInfo(x, n) !== null) o[0]++; else whyCnt[M8.lastWhy()] = (whyCnt[M8.lastWhy()] || 0) + 1; }
    add(g, '實際可站立範圍（3,000 點抽樣；可站立不等於已連通）', null, M3.ZONES.map((z) => `${z.name} ${pc(cnt[z.id][0] / cnt[z.id][1])}`).join('｜') + `｜不可站立原因：${Object.entries(whyCnt).map(([k, v]) => `${k} ${v}`).join('、')}`); }

  // ---------------------------------------------------------------- M4 環線
  g = 'M4　城鎮環線';
  await say('M4 環線');
  tourRow(g, 'loop-half', '半圈：主城→波羅斯村→渡河→高原村');
  const loopOk = tourRow(g, 'loop', '閉環（順向）：…→草甸→西坡岔路→下游渡口→主城');
  tourRow(g, 'loop-rev', '閉環（逆向）');
  { const through = [];
    for (const r of M8.ROUTES) { let k = 0, first = null; for (const p of r.pts) if (!M8.placeAt(p[0], p[1], r.type === 'deck' ? p[2] : null)) { k++; first ||= p; } if (k) through.push(`${r.name} ${k} 點（首處 ${at(first)}：${M8.lastWhy()}）`); }
    add(g, '路線不穿房、不落水、不出界', through.length === 0, through.length ? `路線取樣點不可站立：${through.join('；')}` : `${M8.ROUTES.length} 條路線共 ${M8.ROUTES.reduce((a, r) => a + r.pts.length, 0)} 個取樣點（每 5 m）全部可站立`);
    const steep = M8.ROUTES.filter((r) => r.type === 'bench' && stats[r.id].maxG > r.G + 0.08).map((r) => `${r.name} 最大 ${pc(stats[r.id].maxG)}（上限 ${pc(r.G)}，${at(stats[r.id].maxAt)}）`);
    add(g, '山路縱坡不過陡（20 m 窗）', steep.length === 0, steep.length ? `實測：${steep.join('；')}；預期：不超過設計上限 +8%` : `削填山路 ${M8.ROUTES.filter((r) => r.type === 'bench').length} 條皆在設計上限內（一般 20%、湖徑 30%）；最陡 ${pc(Math.max(...M8.ROUTES.filter((r) => r.type === 'bench').map((r) => stats[r.id].maxG)))}`);
    const flat = M8.ROUTES.filter((r) => stats[r.id].flat).map((r) => `${r.name}（${f0(stats[r.id].len)} m、起伏僅 ${f0(stats[r.id].up + stats[r.id].down)} m）`);
    add(g, '過長且看不出變化的路段', null, flat.length ? flat.join('；') + '——建議加地標、彎道或林相變化' : '沒有超過 1.2 km 且起伏不到 30 m 的路段');
    const align = (hs) => { let c = 0, s = 0; for (const h of hs) { c += Math.cos(2 * h.hd); s += Math.sin(2 * h.hd); } return Math.hypot(c, s) / hs.length; }; // 屋脊方向一致度：1＝全部同向、0＝各朝各的
    const sp = align(M8.HOUSES.poros), sh = align(M8.HOUSES.highland);
    add(g, '兩村輪廓可辨（渡口街村／高原圍合聚落）', sp > 0.7 && sh < 0.6, `波羅斯村 ${M8.HOUSES.poros.length} 棟，屋脊方向一致度 ${sp.toFixed(2)}（沿渡口路兩側排開的線形街村＋岸邊一棟橫向長船屋）；高原村 ${M8.HOUSES.highland.length} 棟，一致度 ${sh.toFixed(2)}（背風圍成一圈、屋脊順著圓周、中央空場）。未加村名設定、NPC 或商店`, 'm3.html?view=walk&vp=w-poros');
    add(g, '渡河節點標為暫定', M8.ROUTE.e5.tentative && M8.ROUTE.e12.tentative, `上游簡橋 ${f0(stats.e5.len)} m、下游簡橋 ${f0(stats.e12.len)} m，皆為可替換的白盒通道；未決定渡河技術方案與渡湖玩法`, 'm3.html?view=walk&vp=w-ford');
    add(g, '四個方向的岔路已預留', ['s1', 's4', 's5', 'r1'].every((id) => M8.ROUTE[id]) && loopOk, `北方森林與湖：北岸岔口（${at(P('jn'))}）｜西南風蝕台地：西坡岔路（${at(P('fork'))}）｜東南採石場：高原村（${at(P('hv'))}）｜東側峽谷：波羅斯村（${at(P('poros'))}）；視點選單 M4 群組可重現`, 'm3.html?view=walk&vp=w-fork'); }

  // ---------------------------------------------------------------- M5 北側支線
  g = 'M5　阿拉克涅與納西瑟斯支線';
  await say('M5 支線與視線');
  tourRow(g, 'arachne'); tourRow(g, 'arachne~');
  tourRow(g, 'lake'); tourRow(g, 'lake~');
  { const A = M8.ARA, door = [A.temple[0] - 1, 1108, A.y + 6], e1 = [A.mx, A.mn - 30, M8.groundY(A.mx, A.mn - 30) + 1.62], e2 = [A.mx, 1075, A.y + 1.62], e3 = [A.mx + 2, 1107, A.y + 1.62];
    const v1 = M8.sees(e1, M8.TARGETS.arachne) || seesOpen(e1, door), v2 = seesOpen(e2, door), v3 = seesOpen(e3, door);
    add(g, '轉入岩腹後才發現洞內神殿', !v1 && !v2 && v3, `洞口外 30 m：${v1 ? '看得到' : '看不到'}｜直廊中段：${v2 ? '看得到' : '看不到'}｜轉角：${v3 ? '看得到' : '看不到'}殿門（預期 否／否／是）`, 'm3.html?view=walk&vp=w-ara');
    const TG = [['湖面', M8.TARGETS.lake], ['島殿頂', M8.TARGETS.isleRoof], ['櫻花樹冠', M8.TARGETS.sakura]], VP = [['林口', P('mouth'), false], ['入林前', P('fn'), false], ['稜上揭露點', P('lakeRidge'), true], ['湖北岸', P('lakeNorth'), true]];
    const tab = VP.map(([nm, p, want]) => { const e = eye(p), r = TG.map(([, t]) => M8.sees(e, t)); return { nm, want, r, ok: want ? r[0] && r[1] : r.every((v) => !v) }; });
    add(g, '四組視線 × 湖面／島殿／樹冠', tab.every((t) => t.ok) && tab[3].r.every((v) => v), tab.map((t) => `${t.nm}：${TG.map(([n2], i) => `${n2}${t.r[i] ? '可見' : '遮住'}`).join('、')}`).join('｜') + '（預期：林口與入林前全遮；稜上見湖面與島殿；湖岸三者皆見。只算地形，未計樹冠）', 'm3.html?view=walk&vp=w-ridge');
    const r3 = M8.ROUTE.s3;
    let first = null, ridgeS = 0, bd = 1e9;
    for (const p of r3.pts) { const d = Math.hypot(p[0] - P('lakeRidge')[0], p[1] - P('lakeRidge')[1]); if (d < bd) { bd = d; ridgeS = p[3]; } if (!first && M8.sees(eye(p), M8.TARGETS.lake)) first = p; }
    add(g, '首次見湖的位置', !!first && first[3] > ridgeS - 160, first ? `沿湖徑走到 ${f0(first[3])} m 處（${at(first)}，地面 +${f1(M8.groundY(first[0], first[1]))}，高出湖面 ${f1(M8.groundY(first[0], first[1]) + 1.62 - M3.LAKE.y)} m）第一次看到湖面；稜上揭露點在 ${f0(ridgeS)} m 處（預期：不早於揭露點前 160 m）` : '全程看不到湖面', first ? url(first) : url(P('lakeRidge')));
    const e = eye(P('lakeNorth'));
    let vis = 0, tot = 0;
    for (const b of BRIDGE.pts) { if (Math.hypot(b[0] - e[0], b[1] - e[1]) > 2200) continue; tot++; if (M8.sees(e, [b[0], b[1], W1.BRIDGE_Y0 + 20], 0, 12)) vis++; }
    add(g, '湖畔可見的橋段（先不決定是否遮橋）', null, `湖北岸 2.2 km 內 ${tot} 個橋中線點，橋腹可見 ${vis} 個（${tot ? pc(vis / tot) : '—'}）；北岸距橋邊緣約 60–70 m，橋在頭頂 +335 以上`, 'm3.html?view=walk&vp=w-shore');
    const s = M8.SAKURA, onIsle = s.length === 1 && Math.hypot(s[0].x - M3.LAKE.isle[0], s[0].n - M3.LAKE.isle[1]) < M3.LAKE.isleR;
    add(g, '全層唯一一棵櫻花', onIsle, `櫻花清單 ${s.length} 棵（${s.map((o) => at([o.x, o.n])).join('；')}），在湖心島上；其餘林相皆為綠色樹型。未加櫻花故事`, 'm3.html?view=fly&vp=f-isle');
    const r = push(P('lakeShore'), M3.LAKE.isle);
    add(g, '湖岸止步（不加渡湖）', r.start && !r.reached && M3.lakeRR(r.end[0], r.end[1]) > 176, `自湖東岸朝島走：停在等效半徑 ${f1(M3.lakeRR(r.end[0], r.end[1]))}（水面 < 180），${r.why}；島上只能用開發視點 f-isle 檢查`, url(P('lakeShore')));
    let nat = 0, tot2 = 0;
    for (let a = 150; a <= 330; a += 15) { tot2++; const x = M3.LAKE.x + Math.cos(a * D2R) * (M3.LAKE.a + 25), n = M3.LAKE.n + Math.sin(a * D2R) * (M3.LAKE.b + 25); if (!M8.nearRoute(x, n, 40)) nat++; }
    add(g, '保留無遺跡的自然岸段', nat === tot2, `湖西、南岸 ${tot2} 個岸點中 ${nat} 個 40 m 內沒有任何路面或量體`); }

  // ---------------------------------------------------------------- M6 高原支線
  g = 'M6　埃俄羅斯與赫菲斯托斯支線';
  await say('M6 高原');
  tourRow(g, 'mesa'); tourRow(g, 'mesa~'); tourRow(g, 'quarry'); tourRow(g, 'quarry~');
  { const T2 = M8.TARGETS, five = [['平原（西南岔口）', 'j'], ['草甸', 'meadow'], ['嶺線（高原北緣）', 'scarpTop'], ['坑緣', 'quarryRim'], ['坑底', 'quarryFloor']];
    add(g, '五個視點（平原、草甸、嶺線、坑緣、坑底）', five.every(([, id]) => M8.placeAt(P(id)[0], P(id)[1])), five.map(([nm, id]) => { const e = eye(P(id)); return `${nm} 眼高 +${f1(e[2])}：孤台殿${M8.sees(e, T2.aeolus) ? '可見' : '不可見'}、坑底殿${M8.sees(e, T2.hephaestus) ? '可見' : '不可見'}`; }).join('｜'), 'm3.html?view=walk&vp=w-meadow');
    const ef = eye(P('mesaFoot')), ang = Math.atan2(T2.aeolus[2] - ef[2], Math.hypot(T2.aeolus[0] - ef[0], T2.aeolus[1] - ef[1])) * R2D;
    add(g, '由下方仰看孤台', ang > 12 && M8.sees(ef, T2.aeolus), `孤台下眼高 +${f1(ef[2])}，台頂殿在仰角 ${f1(ang)}°、高出 ${f0(T2.aeolus[2] - ef[2])} m；台壁為崖，步行止於台下（折返位置）`, 'm3.html?view=walk&vp=w-mesa');
    const s5 = M8.ROUTE.s5, s6 = M8.ROUTE.s6, rp = M8.VIEW['w-rim'].p, rst = M8.placeAt(rp[0], rp[1]), er = rst ? [rp[0], rp[1], rst.y + 1.62] : eye(rp); // 實際 w-rim 觀景點的站立眼高
    let sR = 0, bd6 = 1e9;
    for (const p of s6.pts) { const d = Math.hypot(p[0] - rp[0], p[1] - rp[1]); if (d < bd6) { bd6 = d; sR = p[3]; } }
    const all56 = [...s5.pts.map((p) => [p[0], p[1], p[3]]), ...s6.pts.map((p) => [p[0], p[1], p[3] + s5.poly.total])], sB = s5.poly.total + sR - 160; // 沿 s5+s6 自觀景點回推 160 m
    const back = [...all56].reverse().find((p) => p[2] <= sB) || all56[0], eb = eye(back), dep = Math.atan2(er[2] - T2.hephaestus[2], Math.hypot(T2.hephaestus[0] - er[0], T2.hephaestus[1] - er[1])) * R2D;
    const eo = eye(P('quarryRim')), rimY = eo[2] - 1.62, drop = rimY - (er[2] - 1.62), depth = rimY - M3.QUARRY.floor, nearRim = !!rst && sR <= 160 && drop <= depth / 3; // 觀景點須在坑緣附近，不深入坑內
    add(g, '接近坑緣才看得見坑底神殿', !M8.sees(eb, T2.hephaestus) && M8.sees(er, T2.hephaestus) && nearRim, `觀景點前 160 m（${at(back)}）：${M8.sees(eb, T2.hephaestus) ? '已看到' : '看不到'}；坑緣觀景點（${at(rp)}）：${M8.sees(er, T2.hephaestus) ? '看到' : '看不到'}，俯角 ${f1(dep)}°、高出坑底 ${f0(er[2] - 1.62 - M3.QUARRY.floor)} m；距坑緣路口沿坑道 ${f0(sR)} m、低 ${f1(drop)} m（坑深 ${f0(depth)} m；預期 ≤160 m 且 ≤坑深 1/3）｜舊路口觀察：${M8.sees(eo, T2.hephaestus) ? '看到' : '看不到'}`, 'm3.html?view=walk&vp=w-rim');
    add(g, '兩殿一高一低', M3.MESA.top - M3.QUARRY.floor > 100, `孤台頂 +${M3.MESA.top}、坑底 +${M3.QUARRY.floor}，相差 ${M3.MESA.top - M3.QUARRY.floor} m；草甸 +${f0(M8.groundY(...P('meadow')))}、高原村 +${f0(M8.groundY(...P('hv')))}（皆為試值）`);
    const names = ['阿拉克涅', '納西瑟斯', '埃俄羅斯', '赫菲斯托斯'], tg = [T2.arachne, T2.isleRoof, T2.aeolus, T2.hephaestus], res = ['gate', 'j', 'poros', 'fdN', 'jn'].map((id) => { const e = eye(P(id)), v = tg.map((t) => M8.sees(e, t)); return [N[id].name, v]; });
    add(g, '平原不能一眼看完四殿', res.every(([, v]) => v.filter(Boolean).length < 4), res.map(([nm, v]) => `${nm}：${v.filter(Boolean).length} 座${v.some(Boolean) ? `（${names.filter((_, i) => v[i]).join('、')}）` : ''}`).join('｜'));
    add(g, '環線未被新崖壁截斷、兩支路互不解鎖', loopOk && tourRes.mesa.ok && tourRes.quarry.ok, `環線閉環${loopOk ? '可走' : '不通'}；孤台支路自西坡岔路出發、採石場支路自高原村出發，兩者各自直接接環線，沒有鎖或先後條件`);
    add(g, '兩支路實走高差與折返位置', null, `往孤台：${f0(stats.s4.len)} m、上升 ${f0(stats.s4.up)}／下降 ${f0(stats.s4.down)} m，折返於孤台下（${at(P('mesaFoot'))}）｜往採石場：到坑緣 ${f0(stats.s5.len)} m（上升 ${f0(stats.s5.up)}／下降 ${f0(stats.s5.down)} m），坑道 ${f0(stats.s6.len)} m 下降 ${f0(stats.s6.down)} m、最大坡 ${pc(stats.s6.maxG)}，折返於坑底殿前（${at(P('quarryFloor'))}）。滑落或卡坡：見本表各導覽結果`);
    add(g, '既有戰鬥預演', null, '本段只做進入地點與看見方式；floors/ 內的戰鬥預演與 Boss 設定未讀未改，未開發 Boss'); }

  // ---------------------------------------------------------------- M7 主殿雙進路
  g = 'M7　主殿雙進路';
  await say('M7 主殿');
  tourRow(g, 'river', '進路一：沿河強攻線到主殿一樓（未完成四殿）'); tourRow(g, 'river~');
  { const r3 = M8.ROUTE.r3, L = r3.poly.total, yAt = (s) => { const p = r3.pts.find((o) => o[3] >= s) || r3.pts[r3.pts.length - 1]; return M8.groundY(p[0], p[1]); };
    const segs = M8.STAIR.segs.map(([k, a, b, nm]) => `${k}（${nm}）${pc(a)}–${pc(b)}：${f0((b - a) * L)} m、爬升 ${f0(yAt(b * L) - yAt(a * L))} m`);
    const axis = r3.pts.filter((p) => p[3] >= 0.72 * L).every((p) => Math.abs(toG(p[0], p[1])[1]) < 1);
    add(g, '天階分段（沿實際路程）', axis && L > 250, `湧泉腳到一樓入口全長 ${f0(L)} m、爬升 ${f0(stats.r3.up)} m、平均坡 ${pc(stats.r3.avg)}｜${segs.join('｜')}｜A 段${axis ? '全在橋軸上' : '偏離橋軸'}，巨階量體 s ${M8.STAIR.aS0}–${M8.STAIR.aS1}、寬 ${M8.STAIR.aHalf * 2} m`, 'm3.html?view=walk&vp=w-spring');
    const pads = M8.PADS.map((pd) => M8.placeAt(pd.p[0], pd.p[1], pd.y)), rams = M8.MARKS.filter((m) => m.type === 'ram'), flank = M8.MARKS.filter((m) => m.type === 'flank');
    const aClean = rams.every((m) => m.pts.every((p) => toG(p[0], p[1])[0] < M8.STAIR.aS0 + 45));
    add(g, '活動帶、側向接近與可停留處（只標界線與落腳點）', pads.every((s) => s && s.layer.startsWith('pad')) && rams.length === 2 && flank.length >= 2 && aClean, `C・B 段裂岩角羊活動帶界線 ${rams.length} 條、側向接近位置 ${flank.length} 處、A 段無怪界線 1 條（開發圖層 M 顯示，占位）；可停留處 4 處：3 個白盒平台${pads.every(Boolean) ? '皆可站立' : '有不可站立者'}＋一樓階頂平台。未做 AI`, 'm3.html?view=walk&vp=w-spring&dev=1'); }
  tourRow(g, 'oldroad', '進路二：折返彎岔口→隱蔽古階→並橋古道→二樓前廊（未完成四殿）'); tourRow(g, 'oldroad~');
  { const lines = ['oldroad', 'm8', 'loop', 'spur', 'river'].flatMap((id) => api.layerObjs[id]), hidden0 = lines.every((o) => !o.visible) && !ex.devGroup.visible;
    ex.setDev(true);
    const shown = lines.every((o) => o.visible) && ex.devGroup.visible;
    ex.setDev(false);
    add(g, '古道線索不被路標揭露；開發地圖可切換', hidden0 && shown && lines.every((o) => !o.visible), `實景預設：路線示意線與開發標記${hidden0 ? '全部隱藏' : '有顯示（不應發生）'}；按 M 後${shown ? '顯示' : '未顯示'}，再按即收起。古道岔口在折返彎，無路標；NPC 提示預留 ${M8.MARKS.filter((m) => m.type === 'hint').length} 處（只在開發圖層）。入口的林木／岩肩遮蔽未做`, 'm3.html?view=walk&vp=w-oldfoot');
    const col = W1.COLS[2], r = push(P('hall'), col.c), gap = push(fromG(1372, 170), P('hall'));
    add(g, '自二樓柱間自由進前廊；柱體有碰撞', gap.reached && gap.layer === 'hall' && !r.reached && Math.hypot(r.end[0] - col.c[0], r.end[1] - col.c[1]) >= col.r, `前庭（d 170，位於 d 105 與 d 235 兩柱之間）走進前廊：${gap.reached ? `抵達，樓板 +${f1(gap.y)}` : `被擋（${gap.why}）`}；朝巨柱走：停在距柱心 ${f1(Math.hypot(r.end[0] - col.c[0], r.end[1] - col.c[1]))} m（柱半徑 ${col.r}）`, 'm3.html?view=walk&vp=w-hall');
    const d = M8.MARKS.filter((m) => m.type === 'door');
    add(g, '橋頭門、Boss 門與升層階梯分離；一二三樓通行分離', d.length === 3 && d[1].y - d[0].y > 100 && toG(d[2].p[0], d[2].p[1])[0] - toG(d[0].p[0], d[0].p[1])[0] > 40, `Boss 門：二樓 +${d[0].y}（前廊深 ${f0(M8.HALL.s1 - M8.HALL.s0)} m，進門前不觸發任何事）｜橋頭門：三樓 +${d[1].y}，在 Boss 門正上方 ${d[1].y - d[0].y} m，三樓樓板＝橋面延伸、不可達｜升層階梯：Boss 房後方再深入 ${f0(toG(d[2].p[0], d[2].p[1])[0] - toG(d[0].p[0], d[0].p[1])[0])} m（未建，只標位置）｜一樓 +233 只到門前`);
    const e = [...fromG(900, 300), 317.4 + 1.62], near = fromG(900, 60), up = Math.atan2(W1.BRIDGE_Y1 - e[2], 240) * R2D, lo = Math.atan2(W1.BRIDGE_Y0 - e[2], 240) * R2D;
    add(g, '橋側如牆、跟著橋不等於上橋', up - lo > 20 && Math.hypot(near[0] - e[0], near[1] - e[1]) > 200, `古道側望：近側橋緣水平距離 240 m，橋側自仰角 ${f1(lo)}° 到 ${f1(up)}°（張角 ${f1(up - lo)}°，60° 視角下需抬頭）；橋面 +470 高出路面 152 m，無任何可走面相連`, 'm3.html?view=walk&vp=w-old');
    if (api.skyRef) {
      const out = [];
      for (const key of ['0621', '1216']) {
        const s = api.setDate(key), el = s.el * D2R, az = s.az * D2R, dir = [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)], c = { bridge: 0, terrain: 0, lit: 0 };
        for (let sv = 660; sv <= 1080; sv += 20) { const p = fromG(sv, W1.rc(sv)); c[W1.shadeAt([p[0], p[1], W1.wlS(sv) + 0.5], dir)]++; }
        const tot = c.bridge + c.terrain + c.lit;
        out.push(`${key === '0621' ? '6/21' : '12/16'} 正午（方位 ${f1(s.az)}°、仰角 ${f1(s.el)}°）：橋影 ${pc(c.bridge / tot)}、山影 ${pc(c.terrain / tot)}、受光 ${pc(c.lit / tot)}`);
      }
      api.setDate('0621');
      ex.forceShadow();
      add(g, '夏冬橋影與谷底採光（s 660–1080 河面 22 點，解析地形）', null, out.join('｜') + '。M1 報告為夏 79% 橋影／21% 受光、冬全落山影');
    } else add(g, '夏冬橋影與谷底採光', 'todo', '共用天空未啟用（sky=0 或載入失敗），無法取得冬季太陽位置');
    add(g, '柱廊無透天', null, `二樓前廊（s ${G.L - 24}–${G.L + 34}）上方依序為三樓樓板（+440–470，中央 120 m）、橫楣（+640–668）與山牆，兩翼外即山壁；量體沿用 M3 鳥瞰白盒，未改建築外觀。是否有縫隙需人眼在前廊仰看確認`, 'm3.html?view=walk&vp=w-hall'); }

  // ---------------------------------------------------------------- M8 整合
  g = 'M8　整合驗收';
  await say('M8 整合');
  { const all = Object.values(tourRes), bad = all.filter((r) => !r.ok);
    add(g, '一般移動完成環線、四支路與雙進路（順逆）', bad.length === 0, bad.length ? `不通：${bad.map((r) => r.name).join('；')}` : `${all.length} 趟實走全部走完，合計 ${f1(all.reduce((a, r) => a + r.len, 0) / 1000)} km，未使用任何跳轉`);
    const e0 = eye(P('mouth'));
    let vis = 0, tot = 0;
    for (const b of BRIDGE.pts) { if (Math.hypot(b[0], b[1]) > R + 500) continue; tot++; if (M8.sees(e0, [b[0], b[1], 400], 0, 12)) vis++; }
    const ends = !M8.sees(e0, W1.HIDDEN[2].p) && !M8.sees(e0, W1.HIDDEN[3].p);
    add(g, '入場只見一段懸橋', vis > 0 && vis / tot < 0.6 && ends, `林口：橋中線 ${tot} 點中橋側可見 ${vis} 點（${pc(vis / tot)}）；橋東端與西端越界處${ends ? '皆被山擋住' : '有露出'}`, 'm3.html?view=walk&vp=w-mouth');
    const bend = W2.VPS.find((v) => v.id === 'bend'), city = W2.VPS.find((v) => v.id === 'city'), vb = M8.sees(eye([bend.x, bend.n]), M8.TARGETS.cityGate), vc = M8.sees(eye([city.x, city.n]), M8.TARGETS.cityGate);
    add(g, '轉彎才見城', !vb && vc, `山嘴轉角：城門${vb ? '已可見' : '被山嘴遮住'}；初見點：${vc ? '可見' : '不可見'}`, 'm3.html?view=walk&vp=w-city');
    add(g, '穿林見湖、仰看孤台、低頭見採石場、橋側如牆、二樓接路三樓接橋', rows.filter((r) => ['四組視線 × 湖面／島殿／樹冠', '由下方仰看孤台', '接近坑緣才看得見坑底神殿', '橋側如牆、跟著橋不等於上橋', '主殿三樓與巨橋不可達', '自二樓柱間自由進前廊；柱體有碰撞'].includes(r.name)).every((r) => r.ok === true), '彙總 M5–M7 與 M3c 的六列結果（任一未通過即未通過）；畫面感受仍需層主審圖');
    let bad2 = 0, steps = 0;
    for (const [k, id] of ['meadow', 'j', 'poros', 'hv', 'gorgeMouth', 'lakeShore'].entries()) {
      let s = M8.placeAt(P(id)[0], P(id)[1]);
      for (let i = 0; s && i < 700; i++) { const a = W1.rnd(i >> 4, k * 17 + 3) * 6.2832, r = M8.tryMove(s, Math.sin(a) * 0.5, Math.cos(a) * 0.5); if (r) s = r; steps++; if (!Number.isFinite(s.y) || Math.hypot(s.x, s.n) > R - M8.WALK.edge + 0.6 || M8.waterDepth(s.x, s.n, s.y) > M8.WALK.wade + 0.05) bad2++; }
    }
    add(g, '隨機亂走不掉出地圖、不沉水', bad2 === 0, `6 個起點各亂走 700 步（共 ${steps} 步）：出界、沉水或高度異常 ${bad2} 次`);
    ex.goView('w-old', true);
    ex.draw(true);
    const ps = ex.patch;
    let seam = 0;
    for (let i = -256; i <= 256; i += 32) for (const [x, n] of [[ps.cx + i, ps.cn + 232], [ps.cx + i, ps.cn - 232], [ps.cx + 232, ps.cn + i], [ps.cx - 232, ps.cn + i]]) if (x * x + n * n < R * R) seam = Math.max(seam, Math.abs(api.terrain.gridY(x, n) - M8.groundY(x, n)));
    add(g, '遠近切換與地形接縫', ps.ok && api.terrain.hole.value.z > 0 && api.scene.getObjectByName('m8-near-terrain').visible, `玩家周圍 512 m 改畫 4 m 解析地表（128² 格，重建 ${f0(ps.lastMs)} ms、已建 ${ps.builds} 次，分幀不阻塞），18 m 遠景地表在 ±${api.terrain.hole.value.z} m 內挖空、兩者重疊 24 m；古道處接縫上 18 m 地表與解析地表最大差 ${f1(seam)} m（峽谷崖壁處最大；屬遠景簡化，非破面）`, 'm3.html?view=walk&vp=w-old'); }

  // ---- 效能（先測改動區：實景；再回歸鳥瞰）
  await say('效能取樣');
  const perf = [], budget = (s) => s.calls < api.BUDGET.calls && s.tris < api.BUDGET.tris;
  const perfRow = (name, s, note = '') => { perf.push({ name, ...s }); add(g, `效能｜${name}`, budget(s), `${s.fps.toFixed(0)} FPS｜中位 ${s.median.toFixed(1)} ms、P95 ${s.p95.toFixed(1)} ms、最長 ${s.max.toFixed(1)} ms｜calls ${s.calls}、${(s.tris / 1e6).toFixed(2)} M 面（80 幀、一般幀${note}）`); };
  let heavy = null;
  for (const id of ['w-mouth', 'w-city', 'w-old', 'w-hall', 'w-shore', 'w-rim', 'w-spring']) { ex.goView(id, true); const r = ex.draw(true); if (!heavy || r.tris > heavy.tris) heavy = { id, ...r }; }
  for (const [nm, id] of [['步行・林口', 'w-mouth'], [`步行・最重視點（${M8.VIEW[heavy.id].name}）`, heavy.id], ['飛行・沿橋', 'f-bridge'], ['飛行・湖西支稜', 'f-lake']]) { ex.goView(id, true); ex.draw(true); perfRow(nm, await ex.sample(80, 10)); }
  { ex.goView(heavy.id, true);
    const spin = setInterval(() => { ex.st.yaw += 0.06; }, 16), s = await ex.sample(80, 10);
    clearInterval(spin);
    perfRow('步行・最重視點原地轉身', s, '，每幀轉 3.4°');
    ex.forceShadow();
    const sh = ex.draw(true);
    add(g, '效能｜更新陰影幀（實景）', sh.calls < api.BUDGET.calls && sh.tris < api.BUDGET.tris, `calls ${sh.calls}、${(sh.tris / 1e6).toFixed(2)} M 面（全層陰影圖重畫＋天空＋主畫面；只在進入實景、換光或換日期時發生）`);
    const cycle = async () => { // 一輪：卸載→鳥瞰完整畫一幀→重載→回同一視點畫到近景地表片建完
      api.exitExplore(); api.renderNow();
      await api.enterExplore('walk');
      ex.goView(heavy.id, true); ex.draw(true);
      for (let k = 0; k < 90 && !ex.patch.ok; k++) { await new Promise((r) => setTimeout(r, 16)); ex.draw(true); }
      return renderer.info.memory.geometries;
    };
    const gCold = renderer.info.memory.geometries, g0 = await cycle(), counts = [], times = []; // 第 0 輪只暖機（鳥瞰專用幾何第一次上傳），不計入比較
    for (let i = 0; i < 3; i++) { const t0 = performance.now(); counts.push(await cycle()); times.push(performance.now() - t0); }
    add(g, '連續卸載重載 3 次（實景↔鳥瞰）', counts.every((c) => c === g0) && ex.patch.ok && ex.active, `每次 ${times.map((t) => f0(t)).join('／')} ms；同一視點（${M8.VIEW[heavy.id].name}）暖機一輪後幾何數 ${g0}→${counts.join('／')}（暖機前 ${gCold}）、貼圖數 ${renderer.info.memory.textures}（三輪皆等於暖機值才算無洩漏）。整頁重新整理 3 次需人工執行`);
    api.exitExplore(); api.resetView('atlas', true);
    const sa = await api.sample(80, 10);
    perf.push({ name: '鳥瞰全圖', ...sa });
    add(g, '效能｜鳥瞰全圖（回歸；含 M8 量體與路線層）', sa.calls < api.BUDGET.calls && sa.tris < api.BUDGET.tris, `${sa.fps.toFixed(0)} FPS｜P95 ${sa.p95.toFixed(1)} ms｜calls ${sa.calls}、${(sa.tris / 1e6).toFixed(2)} M 面（M3a 基準：含陰影峰值 46 calls、0.46 M 面；樹型改為樹幹＋樹冠後面數增加）`, 'm3.html?view=atlas');
    await api.enterExplore('walk');
    ex.goView('w-mouth', true); ex.draw(true); }
  add(g, '建置與載入', null, `鳥瞰載入到可操作 ${(api.buildMs / 1000).toFixed(1)} s｜實景量體建置 ${f0(ex.buildMs)} ms（路面 ${ex.stat.roads}、全部量體 ${ex.stat.built}、洞頂蓋 ${ex.stat.cap}、寬水面 ${ex.stat.water} 面、鎖鏈 ${ex.stat.chains} 條）｜近景地表片 ${f0(ex.patch.lastMs)} ms／次｜峰值 calls ${ex.peak.calls}、${(ex.peak.tris / 1e6).toFixed(2)} M 面`);
  add(g, '紋理預算 180 MB', null, `貼圖物件 ${renderer.info.memory.textures} 個；陰影圖 ${api.buildStats.shadowSize}² 約 ${f0((api.buildStats.shadowSize ** 2 * 4) / 1048576)} MB；地表、量體全用頂點色，無影像貼圖。共用天空內部貼圖未逐一量測`);
  add(g, 'Console 錯誤', document.getElementById('errors').hidden, document.getElementById('errors').hidden ? '頁面錯誤面板無訊息（含著色器編譯與資源載入）' : `錯誤面板：${document.getElementById('errors').textContent.slice(0, 300)}`);
  add(g, '離線依賴', null, 'three r187 與 addons（Line2）取自 jsdelivr CDN；共用天空星表取自 docs/shared/sky；離線時頁面無法啟動（與 M1–M3a 相同）');
  add(g, '切分頁 5 秒後回來', 'todo', '需人工：切走分頁 5 秒再切回，確認畫面續畫、位置不跳、Console 無錯（頁面在 visibilitychange 只重設計時）');
  add(g, '手機實機', 'todo', '未實測（留空）：觸控拖曳轉頭＋左下搖桿已接，多指與效能未驗');
  add(g, '回歸｜M3a 鳥瞰 44 項', 'todo', '請實跑 m3.html?qa=1（1920×1080 與 390×844）。本輪改動可能影響：樹型面數、新增「已建可走路線」圖層 14 個 draw call、右上進入鈕納入標籤避讓、阿拉克涅標記下移 100 m', 'm3.html?qa=1');
  add(g, '回歸｜M1 49 項、M2 29 項', 'todo', '請實跑 m1.html?qa=1 與 m2.html?qa=1。本輪未改 m1*／m2* 任何檔案，m8-world 只在 m3.html 載入時註冊', 'm1.html?qa=1');

  // ---------------------------------------------------------------- 獨立記錄：移動中近景地表重建實測（只量測；不列入上面各項、不改任何判定）
  // 用實景本身的導覽（tourStep→tryMove 0.5 m 步）＋Shift 加速，在正常 rAF 迴圈、3.5 ms 分片下連續走過至少兩次 72 m 更新；?qa=8&mt=<導覽 id> 可換線
  await say('移動重建實測（約 8–15 秒，分頁請保持在前景）');
  const mv = await (async () => {
    const raf = () => new Promise((r) => requestAnimationFrame(r)), key = (type) => dispatchEvent(new KeyboardEvent(type, { code: 'ShiftLeft' }));
    const want = new URLSearchParams(location.search).get('mt') || '', id = M8.TOUR[want.replace(/~$/, '')] ? want : 'loop';
    const probe = { rows: [], step: 0, done: false, syncN: 0 }, pk = { ...ex.peak }, o = { id, lines: [], valid: false, rows: probe.rows };
    try {
      if (!ex.setProbe) throw new Error('m8-explore 沒有 setProbe（檔案版本不符，請強制重新整理）');
      await raf(); await raf();
      if (!ex.startTour(id)) throw new Error(`導覽「${id}」無法開始：${M8.lastWhy()}`);
      o.name = ex.tour().name; o.from = [ex.st.x, ex.st.n];
      ex.draw(true); // 起點先同步建好（與進入實景第一幀相同）；此後的重建全由實走觸發
      const b0 = ex.patch.builds, t0 = performance.now();
      ex.setProbe(probe);
      let el = 0;
      for (;;) {
        key('keydown'); // 每幀重按 Shift（視窗失焦會清鍵）：導覽 18 m/s × 3
        await raf();
        el = performance.now() - t0; o.hid ||= document.hidden;
        const U = ex.tour();
        if (!U) { o.end = `導覽自行結束（${document.getElementById('m8-toast').textContent}）`; break; }
        o.len = U.len;
        if ((ex.patch.builds - b0 >= 2 && el >= 8000) || el >= 15000) { o.end = '量測時間到，停止導覽'; break; }
      }
      o.sec = el / 1000; o.builds = ex.patch.builds - b0;
    } catch (e) { o.err = String(e && e.message ? e.message : e); } finally { // 恢復原狀：關探針、放開 Shift、停導覽、回林口、峰值統計還原
      ex.setProbe?.(null); key('keyup'); ex.endTour('');
      ex.goView('w-mouth', true); ex.draw(true); Object.assign(ex.peak, pk);
    }
    const all = probe.rows, rs = all.slice(2); // 略去起步 2 幀（第一個間隔含起點同步建置）
    if (o.err || rs.length < 10) { o.lines.push(`未完成量測：${o.err || `樣本不足（${rs.length} 幀）`}`); return o; }
    const srt = (a) => [...a].sort((x, y) => x - y), q95 = (a) => { const s = srt(a); return s.length ? s[Math.max(0, Math.ceil(0.95 * s.length) - 1)] : 0; }, med = (a) => { const s = srt(a); return s.length ? s[s.length >> 1] : 0; };
    const top = (a) => a.reduce((m, v) => Math.max(m, v), 0), over = (a) => a.filter((v) => v > 33).length, f2 = (v) => v.toFixed(2);
    let path = 0, hop = 0, px = o.from[0], pn = o.from[1];
    for (const r of all) { const d = Math.hypot(r.x - px, r.n - pn); path += d; hop = Math.max(hop, d); px = r.x; pn = r.n; }
    const builds = [];
    let cur = { frames: 0, cpu: 0 };
    for (const r of all) { if (r.step > 0) { cur.frames++; cur.cpu += r.step; } if (r.done) { builds.push({ ...cur, wall: r.wall, fin: r.fin, last: r.step, rest: r.draw - r.step }); cur = { frames: 0, cpu: 0 }; } }
    const ivs = rs.map((r) => r.iv), rel = rs.map((r, i) => r.step > 0 || (i > 0 && rs[i - 1].step > 0)), ivJ = ivs.filter((_, i) => rel[i]), ivN = ivs.filter((_, i) => !rel[i]);
    const slice = rs.filter((r) => r.step > 0 && !r.done).map((r) => r.step), iMax = ivs.indexOf(top(ivs)), pv = rs[iMax - 1] || all[1], fps = 1000 / (ivs.reduce((a, c) => a + c, 0) / ivs.length);
    Object.assign(o, { path, hop, samples: rs.length, buildList: builds, fps, median: med(ivs), p95: q95(ivs), max: top(ivs), over33: over(ivs), stepPeak: top(rs.map((r) => r.step)), finalStepPeak: top(builds.map((c) => c.last)), finPeak: top(builds.map((c) => c.fin)), wallMax: top(builds.map((c) => c.wall)) });
    o.valid = o.builds >= 2 && builds.length === o.builds && hop <= 3 && probe.syncN === 0 && !o.hid;
    o.lines.push(
      `路線「${o.name}」（${id}）：導覽＋Shift（18 m/s×3），與手動同一個 tryMove、0.5 m 步，正常 rAF、jobStep 3.5 ms 分片｜歷時 ${f1(o.sec)} s，實走 ${f0(o.len ?? path)} m（逐幀位移合計 ${f0(path)} m、起終點直線 ${f0(Math.hypot(px - o.from[0], pn - o.from[1]))} m、平均 ${f1(path / o.sec)} m/s）｜單幀最大位移 ${f2(hop)} m（上限 2.7 m＝54 m/s×0.05 s；超過即有跳轉）｜${o.end}`,
      `樣本 ${rs.length} 幀（已略去起步 2 幀）｜完成重建 ${o.builds} 次（每次由偏離片心 > 72 m 觸發；起點同步建置不計，量測中同步步進 ${probe.syncN} 次）`,
      `整片牆鐘（分幀起迄）：${builds.map((c) => f0(c.wall)).join('／') || '—'} ms，最長 ${f0(o.wallMax)} ms｜各次跨 ${builds.map((c) => c.frames).join('／') || '—'} 幀、jobStep CPU 合計 ${builds.map((c) => f1(c.cpu)).join('／') || '—'} ms`,
      `單幀 jobStep CPU 峰值 ${f2(o.stepPeak)} ms｜一般分片：中位 ${f2(med(slice))}、峰值 ${f2(top(slice))} ms（${slice.length} 幀）｜完成幀（剩餘列＋複製＋computeVertexNormals）：${builds.map((c) => f2(c.last)).join('／') || '—'} ms，其中收尾段 ${builds.map((c) => f2(c.fin)).join('／') || '—'} ms｜完成幀其餘 draw（含緩衝上傳提交）峰值 ${f2(top(builds.map((c) => c.rest)))} ms`,
      `移動 ${f1(fps)} FPS｜幀間隔中位 ${f1(o.median)}、P95 ${f1(o.p95)}、最慢 ${f1(o.max)} ms｜> 33 ms：${o.over33} 幀（${pc(o.over33 / ivs.length)}）｜重建相關 ${ivJ.length} 幀：P95 ${f1(q95(ivJ))}、最慢 ${f1(top(ivJ))} ms、> 33 ms ${over(ivJ)} 幀｜其餘 ${ivN.length} 幀：P95 ${f1(q95(ivN))}、最慢 ${f1(top(ivN))} ms、> 33 ms ${over(ivN)} 幀`,
      `最慢幀（第 ${iMax + 1} 個樣本，${rel[iMax] ? '重建相關' : '非重建幀'}）：前一幀 JS 為位移碰撞 ${f2(pv.move)}＋draw ${f2(pv.draw)} ms（其中 jobStep ${f2(pv.step)} ms${pv.done ? '、完成幀' : ''}）｜全程每幀 JS 峰值：位移碰撞 ${f2(top(rs.map((r) => r.move)))}、draw 不含 jobStep ${f2(top(rs.map((r) => r.draw - r.step)))} ms｜calls 峰值 ${top(rs.map((r) => r.calls))}、${(top(rs.map((r) => r.tris)) / 1e6).toFixed(2)} M 面`,
      `量測條件${o.valid ? '達成' : '未達成'}：連續實走、無跳轉、非同步重建 ≥ 2 次、分頁全程在前景${o.valid ? '' : `（重建 ${o.builds} 次、單幀最大位移 ${f2(hop)} m、同步步進 ${probe.syncN} 次${o.hid ? '、分頁曾被隱藏' : ''}）`}。只量測，不設通過門檻；測後已停導覽、放開 Shift、回林口。`,
    );
    return o;
  })();

  // ---------------------------------------------------------------- 輸出
  const cnt =(v) => rows.filter((r) => r.ok === v).length, pass = cnt(true), fail = cnt(false), info = cnt(null), todo = cnt('todo');
  box.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const h = el('h2'), ttl = el('span', fail ? 'bad' : 'ok', `M8 QA｜通過 ${pass}／${pass + fail}${fail ? `，失敗 ${fail}` : ''}｜純紀錄 ${info}｜待驗 ${todo}`), tg = el('button', '', '收合');
  tg.type = 'button'; tg.onclick = () => { box.classList.toggle('mini'); tg.textContent = box.classList.contains('mini') ? '展開' : '收合'; };
  h.append(ttl, tg); box.append(h);
  const worst = perf.reduce((a, c) => (c.p95 > a.p95 ? c : a), perf[0]);
  box.append(el('div', 'sum', `效能摘要：最低 ${Math.min(...perf.map((p) => p.fps)).toFixed(0)} FPS、最慢 P95 ${worst.p95.toFixed(1)} ms（${worst.name}）；實景峰值 calls ${ex.peak.calls}、${(ex.peak.tris / 1e6).toFixed(2)} M 面（預算 ${api.BUDGET.calls}／${api.BUDGET.tris / 1e6} M）。畫布 ${cv.width}×${cv.height}。本表由頁面自動產生；瀏覽器實跑結果以此為準。`));
  { box.append(el('h3', '', '獨立記錄｜移動中近景地表重建實測（不計入上列通過數）')); const ol = el('ol'); mv.lines.forEach((s, i) => ol.append(el('li', i === mv.lines.length - 1 ? (mv.valid ? 'ok' : 'bad') : '', s))); box.append(ol); }
  if (fail) { box.append(el('h3', '', '失敗項（實測／預期／地點／重現）')); const ol = el('ol'); for (const r of rows.filter((o) => o.ok === false)) ol.append(el('li', 'bad', `${r.group}｜${r.name}：${r.detail}${r.repro ? `　重現：${r.repro}` : ''}`)); box.append(ol); }
  let table = null, last = '';
  for (const r of rows) {
    if (r.group !== last) { last = r.group; box.append(el('h3', '', r.group)); table = el('table'); box.append(table); }
    const tr = el('tr'), c = r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'info', td = el('td', '', r.detail);
    if (r.repro) { const a = el('a', '', ` ↗${r.repro}`); a.href = r.repro.replace(/^m3\.html/, location.pathname.split('/').pop() || 'm3.html'); a.style.color = '#9fd0ff'; td.append(a); }
    tr.append(el('td', c, r.ok === true ? '✓' : r.ok === false ? '✗' : r.ok === 'todo' ? '？' : '・'), el('td', c, r.name), td);
    table.append(tr);
  }
  box.append(el('h3', '', '分區路線表（圖上長度、高差、坡度、耗時）'));
  { const t = el('table');
    for (const r of M8.ROUTES) { const s = stats[r.id], tr = el('tr'); tr.append(el('td', 'info', r.type === 'bench' ? '路' : r.type === 'deck' ? '橋' : '原'), el('td', '', `${r.name}${r.tentative ? '（暫定）' : ''}`), el('td', '', `${f0(s.len)} m｜+${f0(s.y0)}→+${f0(s.y1)}（升 ${f0(s.up)}／降 ${f0(s.down)}）｜平均 ${pc(Math.abs(s.avg))}、最大 ${pc(s.maxG)}｜步行 ${f1(s.tWalk / 60)} 分、跑步 ${f1(s.tRun / 60)} 分${s.flat ? '｜長平路段' : ''}${r.note ? `｜${r.note}` : ''}`)); t.append(tr); }
    box.append(t); }
  const list = (title, items) => { box.append(el('h3', '', title)); const ol = el('ol'); for (const s of items) ol.append(el('li', '', s)); box.append(ol); };
  list('這次採納的布局調整', M8.ADOPTED);
  list('影響多區的衝突（待層主取捨）', [
    '河面寬度：M1 地形的河槽在河心兩側「半寬＋約 60–90 m」內低於水位。實景補上寬水面後，平原河寬約 230 m、峽谷約 180 m，比鳥瞰的窄帶寬得多，兩處簡橋因此長 250–270 m。選項：A 接受寬河；B 之後在河槽函式收窄緩岸（需重驗 M1 林口河面命中）；C 只在渡口局部墊高。',
    '山區自由行走：西北山林、峽谷兩岸與高原斷崖坡度多超過 70%，離開山路幾乎不能走；自由探索主要落在平原、高原面與湖緣（見「實際可站立範圍」）。選項：A 維持，山區靠山路；B 在林中支線旁加緩坡林地。',
    '湖與橋：湖北岸距巨橋邊緣約 60–70 m，湖畔必然看到橋腹（沿用 M3 取捨 1，未決）。',
  ]);
  list('未決（不當作完成）', M8.PENDING.undecided);
  list('尚未施工', M8.PENDING.unbuilt);
  list('只可開發跳轉', M8.PENDING.devOnly);
  { const fails = rows.filter((r) => r.ok === false).slice(0, 3).map((r) => `${r.name}：${r.detail}`);
    list('最應先修的三處', fails.length ? fails : ['（自測無失敗時）古階入口的遮蔽與可發現性：目前自平原可能直接看見折返石階，需審圖。', '河面寬度與兩處簡橋長度（見衝突 1）。', '湖徑稜上揭露點與湖畔見橋的取捨（見衝突 3）。']); }
  window.__m8qa = { rows, pass, fail, info, todo, perf, tours: tourRes, routes: stats, move: mv, done: true };
  document.title = `M8 QA ${fail ? `失敗 ${fail}` : '通過'} ${pass}/${pass + fail}｜第 38 層`;
  console.info('[M8 QA]', window.__m8qa);
}
