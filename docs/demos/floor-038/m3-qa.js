// AI-assisted（Claude Code）· 第 38 層 M3a 全層立體地形圖 QA（?qa=1）。
// 逐項檢查座標、地標清單、落點、越界例外、橋河連續、共用錨點差異與鏡頭，並量測效能；結果顯示在頁面右側。
// ok：true＝通過、false＝未通過、null＝純記錄（不計入通過數）。
export async function runQa(api) {
  const { THREE, W1, W2, M3, camera, renderer, terrain: T } = api;
  const { R, G, BRIDGE, RIVER, fromG, toG } = W1;
  const rows = [], f1 = (v) => v.toFixed(1), f0 = (v) => v.toFixed(0);
  const add = (group, name, ok, detail) => rows.push({ group, name, ok, detail });
  const box = document.getElementById('qa');
  box.hidden = false;
  box.textContent = 'QA 執行中…';
  const LM = M3.LANDMARKS, byId = Object.fromEntries(LM.map((l) => [l.id, l]));

  // ---- A 載入與座標
  let g = 'A　載入與座標';
  add(g, 'three 版本', THREE.REVISION === '187', `r${THREE.REVISION}`);
  add(g, '單一 render loop', api.loopStarts() === 1 && !window.__m1, `setAnimationLoop 啟動 ${api.loopStarts()} 次；m1.js 引擎${window.__m1 ? '被載入（不應發生）' : '未載入'}，BUILD_STEPS 未執行`);
  add(g, 'EXT 只包一層', W1.EXT.m3 === true && typeof W1.EXT.height === 'function', `EXT.m3=${W1.EXT.m3}；M2 的 EXT 欄位仍在（viewpoints ${W1.EXT.viewpoints ? W1.EXT.viewpoints.length : 0} 個，本頁不使用）`);
  { const a = byId.atlas, p = api.markerPos('atlas');
    add(g, 'three 座標 = (x, y, −n)', !!p && Math.abs(p[0] - a.x) < 1e-3 && Math.abs(p[1] - (a.y + api.pin)) < 1e-3 && Math.abs(p[2] + a.n) < 1e-3, `主殿標記 three (${p.map(f1).join(', ')})；世界 x ${f1(a.x)}、n ${f1(a.n)}、y ${f1(a.y)}＋標桿 ${api.pin}`); }
  add(g, '高度基準只換算一次', M3.CITY_DATUM === W2.PLAIN_Y && M3.LAKE.y === 77 && M3.QUARRY.floor === 87 && M3.MESA.top === 222 && M3.HAMLET.y === 142, `城區基準 +${M3.CITY_DATUM}：湖面 +${M3.LAKE.y}、坑底 +${M3.QUARRY.floor}、台頂 +${M3.MESA.top}、高原村 +${M3.HAMLET.y}`);

  // ---- B 地標清單
  g = 'B　地標清單';
  const ids = LM.map((l) => l.id), dup = ids.filter((id, i) => ids.indexOf(id) !== i), missing = M3.REQUIRED.filter((id) => !byId[id]);
  add(g, '地標數量', LM.length === 24 && missing.length === 0, `${LM.length} 個（預期 24）${missing.length ? `；缺 ${missing.join('、')}` : ''}`);
  add(g, '重複 id', dup.length === 0, dup.length ? dup.join('、') : '無');
  const perZone = {};
  for (const l of LM) perZone[l.zone] = (perZone[l.zone] || 0) + 1;
  add(g, '四區皆有地標', M3.ZONES.every((z) => perZone[z.id] >= 4), M3.ZONES.map((z) => `${z.name} ${perZone[z.id] || 0}`).join('｜'));
  const sat = LM.filter((l) => l.temple === 'sat'), main = LM.filter((l) => l.temple === 'main');
  add(g, '神殿五座', sat.length === 4 && main.length === 1, `衛星 ${sat.map((l) => l.name).join('、')}；主殿 ${main.map((l) => l.name).join('、')}`);
  const zoneBad = LM.filter((l) => M3.zoneOf(l.x, l.n) !== l.zone);
  add(g, '分區與座標一致', zoneBad.length === 0, zoneBad.length ? zoneBad.map((l) => `${l.name}→${M3.zoneOf(l.x, l.n)}`).join('、') : '24 個地標的宣告分區與 zoneOf(x, n) 相同');
  const ph = LM.filter((l) => l.status.startsWith('占位')).length;
  add(g, '現況分布', null, `已驗收 ${LM.filter((l) => l.status.startsWith('已驗收')).length}、既有幾何 ${LM.filter((l) => l.status.startsWith('既有')).length}、占位 ${ph}`);

  // ---- C 落點與越界
  g = 'C　落點與越界';
  { let worst = 0, wn = '', bad = [];
    for (const l of LM.filter((o) => o.kind === 'ground')) { const d = Math.abs(l.y - l.ground); if (d > worst) { worst = d; wn = l.name; } if (d > 2) bad.push(`${l.name} ${f1(d)}`); }
    add(g, '地面類落地', bad.length === 0, bad.length ? `基準高與解析地表差超過 2 m：${bad.join('、')}` : `基準高與解析地表最大差 ${f1(worst)} m（${wn}）`); }
  { const bad = [];
    for (const l of LM.filter((o) => o.kind === 'water')) {
      if (l.id === 'ridge-lake') { if (M3.lakeRR(l.x, l.n) >= 180 || l.y !== M3.LAKE.y) bad.push(l.name); continue; }
      const rq = RIVER.query(l.x, l.n, 80);
      if (!rq || rq.d > RIVER.at(rq, 3) || Math.abs(RIVER.at(rq, 2) - l.y) > 1) bad.push(`${l.name}${rq ? `（距河心 ${f1(rq.d)}、水位差 ${f1(RIVER.at(rq, 2) - l.y)}）` : '（不在河上）'}`);
    }
    add(g, '水面類落在水上', bad.length === 0, bad.length ? bad.join('、') : '河曲、兩處渡口、峽谷口、峽谷、湧泉都在河道內且水位相符；湖標在湖面'); }
  { const bad = [];
    for (const l of LM.filter((o) => o.kind === 'ground')) { const rq = RIVER.query(l.x, l.n, 120); if (rq && rq.d < RIVER.at(rq, 3) + 5) bad.push(l.name); }
    add(g, '地面類不落在河裡', bad.length === 0, bad.length ? bad.join('、') : '無'); }
  { const out = LM.filter((l) => Math.hypot(l.x, l.n) > R), flagged = LM.filter((l) => l.outside);
    add(g, '越界例外', out.length === flagged.length && out.every((l) => l.outside), `圓盤外 ${out.length} 個：${out.map((l) => `${l.name}（半徑 ${f0(Math.hypot(l.x, l.n))} m）`).join('、') || '無'}；其餘 ${LM.length - out.length} 個都在半徑 ${R} m 內`); }
  { let worst = 0, wn = '';
    for (const l of LM) { if (Math.hypot(l.x, l.n) > R) continue; const d = Math.abs(T.gridY(l.x, l.n) - l.ground); if (d > worst) { worst = d; wn = l.name; } }
    const dv = [];
    for (let i = 0; i < 800; i++) { const a = W1.rnd(i, 3) * 6.283, r = Math.sqrt(W1.rnd(i, 11)) * (R - 60), x = Math.cos(a) * r, n = Math.sin(a) * r; dv.push(Math.abs(T.gridY(x, n) - M3.atlasY(x, n))); }
    dv.sort((a, b) => a - b);
    add(g, '遠近差異（鳥瞰網格 vs 解析地形）', null, `格距 ${f1(T.cell)} m。地標處最大差 ${f1(worst)} m（${wn}）；全盤 800 點中位數 ${f1(dv[400])}、P95 ${f1(dv[759])}、最大 ${f1(dv[799])} m`); }

  // ---- D 橋與河
  g = 'D　橋與河連續';
  { const p = BRIDGE.pts; let gap = 0;
    for (let i = 1; i < p.length; i++) gap = Math.max(gap, Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const w = p[0], e = p[p.length - 1], ee = fromG(G.L + 70, 0), de = Math.hypot(e[0] - ee[0], e[1] - ee[1]);
    add(g, '巨橋中線連續', gap < 90 && Math.hypot(w[0], w[1]) > R && de < 1, `全長 ${f0(BRIDGE.total)} m、最大節距 ${f1(gap)} m；西端半徑 ${f0(Math.hypot(w[0], w[1]))} m（越界 ${f0(Math.hypot(w[0], w[1]) - R)} m），在 x ${f0(M3.BRIDGE_RIM.p[0])}、n ${f0(M3.BRIDGE_RIM.p[1])} 穿出圓盤；東端距 fromG(L+70, 0) ${f1(de)} m`);
    const top = W1.TIERS[0], q = BRIDGE.total - top.trim; let i = 0;
    while (i < p.length - 2 && BRIDGE.len[i + 1] < q) i++;
    const t = (q - BRIDGE.len[i]) / (BRIDGE.len[i + 1] - BRIDGE.len[i]), s = toG(p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t)[0];
    add(g, '橋面東端接殿', Math.abs(s - (G.L - 30)) < 6 && top.y1 === 470 && W1.BRIDGE_Y0 === 335, `頂層（+${top.y0}～+${top.y1}）止於 s ${f1(s)}，主殿正面在 s ${G.L - 24}；橋底 +${W1.BRIDGE_Y0}、橋面 +${W1.BRIDGE_Y1}`);
    let minC = 1e9, at = null;
    for (const b of p) { if (Math.hypot(b[0], b[1]) > R || toG(b[0], b[1])[0] > G.L - 250) continue; const c = W1.BRIDGE_Y0 - M3.atlasY(b[0], b[1]); if (c < minC) { minC = c; at = b; } }
    add(g, '橋下淨空', minC > 40, `圓盤內橋中線下方最小淨空 ${f1(minC)} m（x ${f0(at[0])}、n ${f0(at[1])}）`); }
  { const p = RIVER.pts; let gap = 0, rise = 0, inside = 0, above = 0;
    for (let i = 1; i < p.length; i++) { gap = Math.max(gap, Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); rise = Math.max(rise, p[i][2] - p[i - 1][2]); }
    const mono = rise < 0.3; // 既有水位以樣條內插，平段有公分級回彈，不視為逆流
    for (const b of api.riverPts) { if (Math.hypot(b[0], b[1]) > R - 30) continue; inside++; if (T.gridY(b[0], b[1]) > b[2] + 0.8) above++; }
    const last = p[p.length - 1];
    add(g, '河道連續且只降不升', gap < 160 && mono && Math.hypot(last[0], last[1]) > R, `${p.length} 點、最大節距 ${f1(gap)} m、相鄰點最大回升 ${rise.toFixed(2)} m；湧泉 +${f0(p[0][2])} → 圓盤邊界 ${f0(api.riverPts[api.riverPts.length - 1][2])} m；終點半徑 ${f0(Math.hypot(last[0], last[1]))} m（流出圓盤成落瀑）`);
    add(g, '水面不被鳥瞰地表蓋住', above === 0, `圓盤內 ${inside} 個河心點，${above} 個被網格地表高過水面`);
    let cross = 0, cp = null;
    for (const b of p) { const bq = BRIDGE.query(b[0], b[1], 60); if (bq) { cross++; cp = cp || b; } }
    add(g, '橋跨河谷', null, cross ? `${cross} 個河心點在橋身正下方（首個 x ${f0(cp[0])}、n ${f0(cp[1])}，橋腹高出水面 ${f0(W1.BRIDGE_Y0 - cp[2])} m）` : '河心未從橋身正下方穿過'); }

  // ---- E 共用錨點
  g = 'E　共用錨點（M1／M2）';
  for (const a of M3.ANCHORS) { const h = W1.height(a.p[0], a.p[1]); add(g, a.name, Math.abs(h - a.expect) <= a.tol, `地表 +${f1(h)}，預期 +${a.expect}（容許 ±${a.tol}）`); }
  { const pts = M3.sharedPoints(); let worst = 0, n = 0;
    for (const p of pts) { const d = Math.abs(W1.height(p[0], p[1]) - M3.baseHeight(p[0], p[1])); if (d > 0) n++; worst = Math.max(worst, d); }
    add(g, 'M3 塑形不動既有場景', worst === 0, `${pts.length} 個取樣點（視點、三條實走路、四柱、城區與洞腹、峽谷斷面）：${n} 個有差，最大差 ${worst.toFixed(3)} m`); }
  { const eye = [W1.W.x0, W1.W.n0, W1.W.y + W1.EYE], hit = W1.terrainBlocks(eye, [M3.LAKE.isle[0], M3.LAKE.isle[1], M3.LAKE.roof]);
    add(g, '林口看不到湖心島殿頂', hit >= 0, hit >= 0 ? `視線在 ${f0(hit)} m 處被山體擋住` : '視線未被擋住');
    const rq = BRIDGE.query(M3.LAKE.x, M3.LAKE.n + M3.LAKE.b, 900);
    add(g, '湖北岸到橋', null, `北岸距橋中線 ${f0(rq ? rq.d : NaN)} m（橋半寬 60 m）；湖畔看得到橋，見取捨 1`); }
  add(g, '光源', null, `${api.light.source}：方位 ${f1(api.light.az)}°、仰角 ${f1(api.light.el)}°${api.light.note ? `｜${api.light.note}` : ''}`);

  // ---- F 鏡頭
  g = 'F　鏡頭';
  const gl = renderer.getContext(), px = new Uint8Array(4), v = new THREE.Vector3(), peak = { calls: 0, tris: 0 };
  const note = (r) => { peak.calls = Math.max(peak.calls, r.calls); peak.tris = Math.max(peak.tris, r.tris); return r; };
  const rimIn = () => { let m = 0; for (const p of api.FITP) { v.copy(p).project(camera); if (v.z > 1 || v.z < -1) return 9; m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); } return m; };
  const alphaAt = (x, n) => {
    v.set(x, T.gridY(x, n), -n).project(camera);
    const sx = Math.round(((v.x + 1) / 2) * gl.drawingBufferWidth), sy = Math.round(((v.y + 1) / 2) * gl.drawingBufferHeight);
    if (sx < 0 || sy < 0 || sx >= gl.drawingBufferWidth || sy >= gl.drawingBufferHeight) return -1;
    gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px[3];
  };
  const PROBES = [[0, 0], [1500, 0], [-1500, 0], [0, 1500], [0, -1500], [2000, 1300], [-2500, 0], [-2000, -1800]];
  for (const name of ['atlas', 'top']) {
    api.resetView(name, true);
    const r = note(api.renderNow()), m = rimIn(), op = PROBES.map(([x, n]) => alphaAt(x, n));
    gl.readPixels(2, 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    add(g, `?view=${name} 初始鏡頭含完整圓盤`, m <= 1 && op.every((a) => a === 255), `圓盤邊緣、岩緣底與山峰共 ${api.FITP.length} 個邊界點最大 |NDC| ${m.toFixed(3)}；${op.filter((a) => a === 255).length}/${op.length} 個盤內取樣像素不透明；角落像素 alpha ${px[3]}；視距 ${f0(api.view.dist)} m；calls ${r.calls}、${(r.tris / 1e6).toFixed(2)} M 面`);
  }
  { const bad = []; let minTris = 1e12, n = 0;
    for (const tilt of [42, 68]) for (let az = 0; az < 360; az += 45) {
      api.setView({ tx: 0, tn: 0, az, tilt, dist: api.fitDist(az, tilt) }, true);
      const r = note(api.renderNow()), m = rimIn(), op = PROBES.map(([x, y]) => alphaAt(x, y));
      n++; minTris = Math.min(minTris, r.tris);
      if (m > 1 || r.tris < T.tris || op.some((a) => a !== 255 && a !== -1)) bad.push(`俯角 ${tilt}° 朝向 ${az}°（|NDC| ${m.toFixed(2)}、${r.tris} 面、alpha ${op.join('/')}）`);
    }
    add(g, '四方轉動無切邊或消失', bad.length === 0, bad.length ? bad.join('；') : `${n} 個方向（俯角 42°、68° × 每 45°）圓盤都完整在近遠裁切面與畫面內，每幀至少 ${(minTris / 1e6).toFixed(2)} M 面（地形 ${(T.tris / 1e6).toFixed(2)} M），取樣像素皆不透明`); }
  { const want = api.preset('atlas');
    api.setView({ tx: 900, tn: -700, dist: 400, az: 137, tilt: 70 }, true);
    const near = note(api.renderNow()), a0 = alphaAt(900, -700);
    api.resetView('atlas', true); note(api.renderNow());
    const d = Math.abs(api.view.dist - want.dist) + Math.abs(api.view.tx) + Math.abs(api.view.tn) + Math.abs(api.view.az - want.az) + Math.abs(api.view.tilt - want.tilt);
    add(g, '縮放平移後可還原', d < 1e-6 && a0 === 255, `拉近到視距 400 m（calls ${near.calls}、${(near.tris / 1e6).toFixed(2)} M 面、中心像素 alpha ${a0}）後按「全圖」：與預設鏡頭差 ${d.toExponential(1)}`); }
  // 標籤：以頁面實際排出的框檢查——字不疊字、別的圓點不壓字、字不進控制項、不出畫面、按鈕本體至少 24×24
  const hitR = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const labelCheck = () => {
    const st = api.labelState(), vis = st.items.filter((i) => i.vis), txt = vis.filter((i) => i.box);
    let tt = 0, dt = 0, ui = 0, out = 0, small = 0;
    for (let i = 0; i < txt.length; i++) {
      const a = txt[i].box;
      if (a[0] < 0 || a[1] < 0 || a[2] > innerWidth || a[3] > innerHeight) out++;
      if (st.ui.some((u) => hitR(u, a))) ui++;
      for (let j = i + 1; j < txt.length; j++) if (hitR(a, txt[j].box)) tt++;
      for (const d of vis) if (d.dot && d.id !== txt[i].id && hitR(a, d.dot)) dt++;
    }
    for (const i of vis) if (i.btn && (i.btn[0] < 24 || i.btn[1] < 24)) small++;
    return { vis, txt, tt, dt, ui, out, small, bad: tt + dt + ui + out + small, text: `字疊字 ${tt}、點壓字 ${dt}、字進控制項 ${ui}、出界 ${out}、按鈕小於 24 px ${small}` };
  };
  // 面板以一般開頁的預設狀態檢查（與 m3.js 相同：窄版 <720 收合、寬版展開）；等版面定下來後再讓頁面重讀控制項邊界
  const panelDefault = innerWidth < 720, panelName = (c) => (c ? '收合' : '展開');
  const settlePanel = async (c) => { api.setPanel(c); await new Promise((r) => setTimeout(r, 450)); api.setPanel(c); };
  await settlePanel(panelDefault);
  { api.resetView('atlas', true); note(api.renderNow());
    const c = labelCheck(), lms = c.vis.filter((i) => i.kind === 'lm'), extra = lms.filter((i) => !api.FAR.includes(i.id));
    const must = api.FAR.filter((id) => id !== 'bifrost'), noText = must.filter((id) => !lms.some((i) => i.id === id && i.box));
    add(g, '全圖標籤不重疊', c.bad === 0 && c.txt.length >= 8, `面板${panelName(panelDefault)}（${innerWidth}×${innerHeight} 開頁預設）；全圖顯示 ${c.txt.length} 個文字標籤（含分區名 ${c.txt.filter((i) => i.kind === 'zone').length} 個，其中 ${c.txt.filter((i) => i.lead).length} 個用引線）；${c.text}`);
    add(g, '遠景只留必要標記', extra.length === 0 && noText.length === 0, `遠景標記 ${lms.length} 個（清單 ${api.FAR.length} 個：主城、主殿、四衛星、兩村、石門、巨橋）；清單外 ${extra.length} 個${extra.length ? `（${extra.map((i) => i.id).join('、')}）` : ''}；主要地名未出字 ${noText.length ? noText.join('、') : '無'}；巨橋有字：${lms.some((i) => i.id === 'bifrost' && i.box) ? '是' : '否（只留點）'}`); }
  { const fit = api.fitDist(0, 42), views = [['俯視全圖', api.preset('top')]], bad = []; let most = 0;
    for (const az of [90, 180, 270]) views.push([`朝向 ${az}°`, { tx: 0, tn: 0, az, tilt: 42, dist: api.fitDist(az, 42) }]);
    for (const [nm, id] of [['東峽谷', 'old-road'], ['主殿', 'atlas'], ['主城', 'corycion'], ['湖區', 'narcissus'], ['高原', 'highland-village']]) for (const k of [0.6, 0.36, 0.16]) views.push([`${nm}×${k}`, { tx: byId[id].x, tn: byId[id].n, az: 0, tilt: 42, dist: fit * k }]);
    for (const [nm, vw] of views) { api.setView(vw, true); note(api.renderNow()); const c = labelCheck(); most = Math.max(most, c.txt.length); if (c.bad) bad.push(`${nm}（${c.text}）`); }
    add(g, '轉向與縮放時標籤不相撞', bad.length === 0, bad.length ? bad.join('；') : `${views.length} 個鏡頭（俯視、三個朝向、五處 × 三段縮放）皆無字疊字、點壓字、字進控制項或出界；單一畫面最多 ${most} 個文字標籤`); }
  // 獨立檢查：切到非預設的面板狀態，以面板的實際 DOM 外框比對，字與圓點都不得落在面板下，其餘標籤規則照舊
  { await settlePanel(!panelDefault);
    api.resetView('atlas', true); note(api.renderNow());
    const c = labelCheck(), pr = document.getElementById('panel').getBoundingClientRect(), pb = [pr.left, pr.top, pr.right, pr.bottom];
    const under = c.txt.filter((i) => hitR(pb, i.box)).length, dots = c.vis.filter((i) => i.dot && hitR(pb, i.dot)).length;
    add(g, '切換面板後 UI 不壓字', c.bad === 0 && under === 0 && dots === 0, `面板切為${panelName(!panelDefault)}（外框 ${f0(pr.width)}×${f0(pr.height)} px）：面板下的文字 ${under}、圓點 ${dots}；仍顯示 ${c.txt.length} 個文字標籤；${c.text}`); }
  await settlePanel(true);
  { const bad = [];
    for (const id of ['corycion', 'narcissus', 'hephaestus', 'atlas']) { const l = byId[id]; api.setView({ tx: l.x, tn: l.n, dist: l.zoom || 1500, az: 0, tilt: 50 }, true); const r = note(api.renderNow()); if (r.tris < 1000) bad.push(l.name); }
    add(g, '地標近看', bad.length === 0, bad.length ? `畫面異常：${bad.join('、')}` : '科里基昂、湖心島、採石場、主殿拉近後皆有畫面'); }
  // 選取後的鏡頭：自實際相機位置沿視線檢查鳥瞰地表（只算地形；橋與建物量體不列入）
  { const I = M3.LAKE.isle, c = camera.position;
    const los = (x, y, n) => { for (let i = 7; i < 200; i++) { const t = i / 200, qx = x + (c.x - x) * t, qn = n + (-c.z - n) * t; if (qx * qx + qn * qn < R * R && y + (c.y - y) * t < T.gridY(qx, qn) + 0.5) return false; } return true; };
    api.resetView('atlas', true);
    const v1 = api.focusView('narcissus');
    api.setView(v1, true); note(api.renderNow());
    const seen = [['島頂', I[0], M3.LAKE.isleTop + 2, I[1]], ['島殿屋頂', I[0] - 6, T.gridY(I[0] - 6, I[1] + 4) + 12, I[1] + 4], ['孤櫻樹冠', I[0] + 16, T.gridY(I[0] + 16, I[1] - 8) + 14, I[1] - 8]].map(([nm, x, y, n]) => [nm, los(x, y, n)]);
    v.set(I[0], M3.LAKE.isleTop, -I[1]).project(camera);
    const sx = ((v.x + 1) / 2) * innerWidth, sy = ((1 - v.y) / 2) * innerHeight, covered = api.labelState().ui.some((u) => sx > u[0] && sx < u[2] && sy > u[1] && sy < u[3]);
    add(g, '選湖心島看得到島與島殿', v1.tilt >= 75 && v1.tilt <= 90 && seen.every((s) => s[1]) && !covered && sx > 0 && sy > 0 && sx < innerWidth && sy < innerHeight, `自斜鳥瞰選取：俯角 ${v1.tilt}°、視距 ${f0(v1.dist)} m；${seen.map((s) => `${s[0]}${s[1] ? '可見' : '被地形擋住'}`).join('、')}；島在畫面 (${f0(sx)}, ${f0(sy)})${covered ? '，被控制項蓋住' : '，不在控制項下'}`);
    api.resetView('top', true);
    const v2 = api.focusView('narcissus');
    add(g, '從俯視選取維持俯視', v2.tilt === 90, `俯角 ${v2.tilt}°`);
    const blocked = [], raised = [];
    for (const m of LM) {
      api.resetView('atlas', true);
      const vw = api.focusView(m.id);
      api.setView(vw, true); note(api.renderNow());
      if (vw.tilt > 56 && m.id !== 'narcissus') raised.push(`${m.name} ${vw.tilt}°`);
      if (m.kind !== 'deck' && !los(m.x, m.y + 8, m.n)) blocked.push(`${m.name}（俯角 ${vw.tilt}°）`);
    }
    add(g, '選任一地點不被山擋住', blocked.length === 0, blocked.length ? `被地形擋住：${blocked.join('、')}` : `${LM.filter((m) => m.kind !== 'deck').length} 個地面／水面地標選取後視線皆通（結構樓板類 ${LM.filter((m) => m.kind === 'deck').length} 個不比對地形）；為避開山稜而加大俯角：${raised.join('、') || '無'}`); }

  // ---- G 效能
  g = 'G　效能';
  const perf = [];
  for (const [name, set] of [['全圖斜鳥瞰', () => api.resetView('atlas', true)], ['全圖俯視', () => api.resetView('top', true)], ['拉近科里基昂', () => api.setView({ tx: byId.corycion.x, tn: byId.corycion.n, dist: 1500, az: 320, tilt: 40 }, true)]]) {
    set();
    const s = note(await api.sample(80, 10));
    perf.push({ name, ...s });
    add(g, name, s.calls < api.BUDGET.calls && s.tris < api.BUDGET.tris, `${s.fps.toFixed(0)} FPS｜中位數 ${s.median.toFixed(1)} ms、P95 ${s.p95.toFixed(1)} ms、最長 ${s.max.toFixed(1)} ms｜calls ${s.calls}、${(s.tris / 1e6).toFixed(2)} M 面（80 幀連續重畫）`);
  }
  // 陰影重畫幀改在全圖鏡頭量：前一版是接在「拉近科里基昂」之後量的，部分量體被視錐剔除，所以低於剛開全圖的 HUD
  const ff = api.firstFrame;
  api.resetView(ff.view || 'atlas', true);
  api.setLight('relief'); const sh = note(api.renderNow()); api.setLight('shared'); const sh2 = note(api.renderNow());
  const shMax = { calls: Math.max(sh.calls, sh2.calls), tris: Math.max(sh.tris, sh2.tris) };
  add(g, '含陰影重畫的峰值幀（全圖）', shMax.calls < api.BUDGET.calls && shMax.tris < api.BUDGET.tris, `製圖斜光 calls ${sh.calls}、共用日照 calls ${sh2.calls}；最多 ${(shMax.tris / 1e6).toFixed(2)} M 面（預算 calls ${api.BUDGET.calls}、${api.BUDGET.tris / 1e6} M 面）`);
  add(g, '開頁第一幀已納入統計', ff.calls > 0 && ff.calls < api.BUDGET.calls && ff.tris < api.BUDGET.tris && ff.calls <= shMax.calls, `開頁第一幀（?view=${ff.view}，含陰影圖；即 HUD 剛開圖的數字）calls ${ff.calls}、${(ff.tris / 1e6).toFixed(2)} M 面；QA 全圖含陰影幀 calls ${shMax.calls}`);
  add(g, '統計涵蓋範圍', null, `每幀先手動 renderer.info.reset()，calls 與面數含陰影 pass（只在換光或開頁時重畫）＋主 pass（地形、岩緣、量體、水、樹、路線與色帶、分區界線、標桿）；HTML 標籤與 HUD 不是 WebGL，不計。摘要峰值取 QA 各幀與頁面自載入以來所有幀（api.peak：calls ${api.peak.calls}）的較大者`);
  add(g, '路線顯示方式', null, '路線為貼地投影示意：關閉深度測試、疊在地景（含山體與橋）之上，底層加對比色帶；ROUTES3 動線座標與路線長度未更動（見下列長度）');
  peak.calls = Math.max(peak.calls, api.peak.calls); peak.tris = Math.max(peak.tris, api.peak.tris);
  const bs = api.buildStats, cv = renderer.domElement;
  add(g, '建置', null, `載入到可操作 ${(api.buildMs / 1000).toFixed(1)} s｜地形 ${bs.grid}×${bs.grid} 格（${f1(bs.cell)} m）${bs.terrainVerts} 頂點、${(bs.terrain / 1e3).toFixed(0)}k 面｜橋 ${bs.bridge}、西北 ${bs.nw}、平原 ${bs.plain}、高原 ${bs.south}、峽谷 ${bs.east}、水 ${bs.water} 面｜樹 ${bs.trees} 棵｜陰影圖 ${bs.shadowSize}｜${bs.wideLines ? '寬線' : '細線（寬線模組未載入）'}`);
  add(g, '環境', null, `畫布 ${cv.width}×${cv.height}（DPR ${renderer.getPixelRatio().toFixed(2)}）｜${api.mobile ? '行動裝置設定' : '桌機設定'}｜${navigator.userAgent}`);
  add(g, '路線長度', null, `環線 ${f0(api.routeLen.loop)} m＋城門連接 ${f0(api.routeLen['loop-gate'])} m｜溯河 ${f0(api.routeLen['river-route'])} m｜古道 規劃 ${f0(api.routeLen['oldroad-plan'])}＋既有 ${f0(api.routeLen['oldroad-east'])} m｜實走 ${f0(api.routeLen['walk-west'] + api.routeLen['walk-m2'] + api.routeLen['walk-east'])} m`);
  api.resetView('atlas', true);

  // ---- 輸出
  const pass = rows.filter((r) => r.ok === true).length, fail = rows.filter((r) => r.ok === false).length, info = rows.filter((r) => r.ok === null).length;
  box.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const h = el('h2', '', ''), ttl = el('span', fail ? 'bad' : 'ok', `QA 完成｜通過 ${pass}／${pass + fail}${fail ? `，未通過 ${fail}` : ''}（另記錄 ${info} 項）`), tg = el('button', '', '收合');
  tg.type = 'button'; tg.onclick = () => { box.classList.toggle('mini'); tg.textContent = box.classList.contains('mini') ? '展開' : '收合'; };
  h.append(ttl, tg); box.append(h);
  const worst = perf.reduce((a, b) => (b.p95 > a.p95 ? b : a), perf[0]);
  box.append(el('div', 'sum', `效能摘要：最低 ${Math.min(...perf.map((p) => p.fps)).toFixed(0)} FPS，最慢 P95 ${worst.p95.toFixed(1)} ms（${worst.name}）；峰值 calls ${peak.calls}、${(peak.tris / 1e6).toFixed(2)} M 面（預算 ${api.BUDGET.calls}／${api.BUDGET.tris / 1e6} M）。地標 ${LM.length} 個（占位 ${ph}），神殿 4＋1，越界例外 ${LM.filter((l) => l.outside).length} 個。`));
  let table = null, last = '';
  for (const r of rows) {
    if (r.group !== last) { last = r.group; box.append(el('h3', '', r.group)); table = el('table'); box.append(table); }
    const tr = el('tr'), c = r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'info';
    tr.append(el('td', c, r.ok === true ? '✓' : r.ok === false ? '✗' : '・'), el('td', c, r.name), el('td', '', r.detail));
    table.append(tr);
  }
  box.append(el('h3', '', '待層主確認的三處布局取捨'));
  const ol = el('ol');
  for (const t of M3.TRADEOFFS) { const li = el('li'), b = el('b', '', `${t.title}　`); li.append(b, t.body); ol.append(li); }
  box.append(ol);
  window.__m3qa = { rows, pass, fail, info, perf, peak, done: true };
  document.title = `QA ${fail ? '未通過' : '完成'} ${pass}/${pass + fail}｜第 38 層 M3a`;
  console.info('[M3 QA]', window.__m3qa);
}
