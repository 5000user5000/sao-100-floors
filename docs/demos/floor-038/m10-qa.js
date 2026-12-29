// AI-assisted（Claude Code）· 第 38 層 M10／M11 自測（m3.html?qa=10；加 &m8=1 連 M8 純世界回歸一起跑）。
// 純世界部分與 Node 的 m10-verify.mjs 共用 m10-check.js；本檔再加只有瀏覽器能驗的：實景網格射線（洞內不透天、樓板與碰撞地面對齊、量體頂高）、
// 遮罩與鳥瞰切換還原、飛行落地、快速視點、導覽啟動與效能。結果：✓ 通過、✗ 失敗、・純紀錄、？待驗（需人眼）。M8 原 80 項請另跑 ?qa=8，M3a 44 項另跑 ?qa=1。
import { runChecks } from './m10-check.js';

export async function runQa10(api, ex) {
  const { M8, M10, M11, W1, W2, THREE, renderer } = api, { fromC } = W2, C = W2.C;
  const box = document.getElementById('qa'), f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1);
  box.hidden = false;
  const say = async (t) => { box.textContent = `M10／M11 QA 執行中：${t}…`; await new Promise((r) => setTimeout(r, 30)); };
  await say('純世界檢查（逐格擴散與雙向實走，約 5–30 秒）');
  const t0 = performance.now(), rows = runChecks({ W1, W2, M8, M10, M11 }, { m8: api.query.get('m8') === '1' }), pureMs = performance.now() - t0;
  const add = (group, name, ok, detail, repro = '') => rows.push({ group, name, ok, detail, repro });

  // ---------------------------------------------------------------- 實景網格
  let g = 'M10-R　實景網格、遮罩、切換與落地';
  await say('實景網格射線');
  const town = ex.town, mesh = town.mesh, rc = new THREE.Raycaster();
  ex.goView('c-fore', true); ex.draw(true);
  mesh.updateMatrixWorld();
  const cast = (o, d, far = 600) => { rc.set(new THREE.Vector3(o[0], o[2], -o[1]), new THREE.Vector3(d[0], d[2], -d[1]).normalize()); rc.far = far; const h = rc.intersectObject(mesh, false); return h.length ? h[0] : null; };
  add(g, '實景顯示 v0.2 城鎮；舊街廓與封洞暗面隱藏；洞腹遮罩開啟', town.group.visible && !api.structures.atlasOnly.visible && api.caveOpen() && !!api.scene.getObjectByName('m10-town-mesh'), `m10-town ${town.group.visible ? '顯示' : '隱藏'}、鳥瞰專用網格 ${api.structures.atlasOnly.visible ? '顯示（不應發生）' : '隱藏'}、遮罩 ${api.caveOpen() ? '開' : '關'}｜量體 ${town.stat.buildings} 棟（洞內 ${town.stat.cave}）、合批 ${(town.stat.tris / 1e3).toFixed(1)}k 面（建築 ${(town.stat.bld / 1e3).toFixed(1)}k、樓板與階梯 ${(town.stat.floor / 1e3).toFixed(1)}k、洞頂內殼與外蓋 ${(town.stat.shell / 1e3).toFixed(1)}k）、2 個 draw call`, 'm3.html?view=walk&vp=c-fore');
  { let miss = 0, n = 0, first = null;
    const dirs = [[0, 0, 1], [C.ux * 0.5, C.un * 0.5, 0.866], [C.vx * 0.57, C.vn * 0.57, 0.82], [-C.vx * 0.57, -C.vn * 0.57, 0.82]];
    for (let k = -1; k < M10.TN; k++) for (const fr of [-0.6, 0, 0.6]) {
      const u = k < 0 ? 272 : M10.prom(k), v = fr * M10.LIM[k + 1], e = [...fromC(u, v), M10.tierY(k) + 1.62];
      for (const d of dirs) { n++; if (!cast(e, d)) { miss++; first ||= [u, v]; } }
    }
    add(g, '洞內不透天（網格射線：正上、朝內、兩側）', miss === 0, `${n} 條射線自各層中央與兩側射出，未打到洞頂內殼／量體的 ${miss} 條${first ? `（首條自 u ${f0(first[0])} v ${f0(first[1])}）` : ''}`, 'm3.html?view=walk&vp=c-old'); }
  { let worst = 0, at = null, n = 0, none = 0;
    const pts = [[240, 0], [240, 150], [258, -100], [272, 0], [285, 120]];
    for (let k = 0; k < M10.TN; k++) for (const fr of [-0.8, -0.4, 0, 0.4, 0.8]) pts.push([M10.prom(k), fr * M10.LIM[k + 1]], [M10.tierFront(k) + 26, fr * M10.LIM[k + 1]]);
    for (const r of M10.RAMPS) pts.push([(r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2], [(r.u0 + r.u1) / 2, r.v0 + 0.3 * (r.v1 - r.v0)]);
    for (const [u, v] of pts) {
      const p = fromC(u, v), s = M8.placeAt(p[0], p[1]);
      if (!s) continue; // 量體或梯側不可站立處不比
      n++;
      const h = cast([p[0], p[1], s.y + 1.62], [0, 0, -1], 30);
      if (!h) { none++; at ||= [u, v]; continue; }
      const dv = Math.abs(h.distance - 1.62);
      if (dv > worst) { worst = dv; if (dv > 0.4) at = [u, v]; }
    }
    add(g, '洞內樓板、階梯網格與步行地面對齊', none === 0 && worst <= 0.4, `${n} 個可站立取樣點（洞口前、前庭、七層前街與後巷、15 座階梯）自眼高垂直向下：打不到樓板 ${none} 點、與碰撞地面最大差 ${worst.toFixed(2)} m（階梯為 0.5 m 階狀輪廓，容許 0.4）${at ? `｜異常點 u ${f1(at[0])} v ${f1(at[1])}` : ''}`, at ? `m3.html?view=walk&pos=${fromC(at[0], at[1]).map(f1).join(',')}` : ''); }
  { const bad = [];
    let n = 0;
    M10.SOL.forEach((b, i) => {
      if (b.kind === 'tree' || b.kind === 'pier' || (b.kind !== 'named' && i % 8)) return;
      n++;
      const cu = (b.u0 + b.u1) / 2, cv = (b.v0 + b.v1) / 2, p = fromC(cu, cv), h = cast([p[0], p[1], b.y1 + 15], [0, 0, -1], 40), y = h ? b.y1 + 15 - h.distance : NaN;
      if (!h || y < b.g + b.h - 0.6 || y > b.y1 + 0.6 || !M8.solidAt(p[0], p[1])) bad.push(`${b.name}(${b.id}) 頂 ${h ? `+${f1(y)}` : '打不到'}／資料 +${f1(b.y1)}`);
    });
    add(g, '量體網格與碰撞同位（屋頂高、中心不可穿）', bad.length === 0, bad.length ? bad.slice(0, 8).join('；') : `抽測 ${n} 棟（全部指定建築＋每 8 棟取 1）：自上方垂直向下都打到該量體的屋頂，且中心有碰撞`); }
  { const a = { t: town.group.visible, o: api.caveOpen() };
    api.exitExplore(); const r1 = api.renderNow();
    const b = { t: town.group.visible, o: api.caveOpen(), ao: api.structures.atlasOnly.visible };
    await api.enterExplore('walk');
    ex.goView('c-fore', true); ex.draw(true);
    add(g, '鳥瞰切換還原（縮略封頂）再回實景', a.t && a.o && !b.t && !b.o && b.ao && town.group.visible && api.caveOpen() && !api.structures.atlasOnly.visible, `離開實景：城鎮量體 ${b.t ? '仍顯示（不應發生）' : '隱藏'}、遮罩 ${b.o ? '仍開（不應發生）' : '關（地表封頂）'}、舊街廓縮略 ${b.ao ? '顯示' : '未顯示'}，鳥瞰一幀 calls ${r1.calls}｜重新進入：城鎮 ${town.group.visible ? '顯示' : '隱藏'}、遮罩 ${api.caveOpen() ? '開' : '關'}；進出各重畫一次陰影圖`, 'm3.html?view=atlas'); }
  { const pin = fromC(M10.prom(3), 0), out = [];
    ex.setMode('fly'); ex.st.fx = pin[0]; ex.st.fn = pin[1]; ex.st.fy = 420;
    const r1 = ex.land(), y1 = ex.st.y, u1 = W2.toC(ex.st.x, ex.st.n)[0];
    ex.setMode('fly'); ex.st.fx = pin[0]; ex.st.fn = pin[1]; ex.st.fy = M10.tierY(3) + 14;
    const r2 = ex.land(), y2 = ex.st.y, rf = M10.roofUV(M10.prom(3), 0), c1 = M8.flyClamp(pin[0], pin[1], rf + 40, M10.tierY(3) + 14), c2 = M8.flyClamp(pin[0], pin[1], 390, 400), c3 = M8.flyClamp(pin[0], pin[1], M10.tierY(3) - 20, M10.tierY(3) + 5);
    out.push(`山頂上空（+420）落地：${r1 ? (r1.direct ? `直落 +${f1(y1)}（穿山，不應發生）` : `改落最近安全點「${r1.name}」（u ${f0(u1)}）`) : '失敗'}`, `洞內第 4 層上空 14 m 落地：${r2 && r2.direct ? `直落 +${f1(y2)}` : '未直落'}`, `洞內往上飛夾在 +${f1(c1)}（洞頂 +${f1(rf)}）、往下夾在 +${f1(c3)}（地面 +${M10.tierY(3)}）；山頂上空維持 +${f0(c2)}`);
    add(g, '飛行與落地一致：不穿山落入洞內、洞內不飛出洞頂或鑽進地面', !!r1 && !r1.direct && !!r2 && r2.direct && Math.abs(y2 - M10.tierY(3)) < 0.01 && c1 < rf && c3 >= M10.tierY(3) + 1.9 && c2 >= M8.sealedY(pin[0], pin[1]), out.join('｜'), 'm3.html?view=fly&vp=f-cave'); }
  { const bad = [], all = [...M10.VIEWS10, ...M11.VIEWS11];
    for (const v of all) {
      const ok = ex.goView(v.id, true);
      ex.draw(true);
      if (!ok || (v.mode === 'walk' ? Math.hypot(ex.st.x - v.p[0], ex.st.n - v.p[1]) > 0.01 : Math.hypot(ex.st.fx - v.pos[0], ex.st.fn - v.pos[1], ex.st.fy - v.pos[2]) > 0.01)) bad.push(v.name);
    }
    add(g, '新快速視點皆可重現（?vp=）', bad.length === 0, bad.length ? `落點不符或不可站立：${bad.join('、')}` : `${all.length} 個（M10 步行 ${M10.VIEWS10.filter((v) => v.mode === 'walk').length}、飛行 ${M10.VIEWS10.filter((v) => v.mode === 'fly').length}；M11 ${M11.VIEWS11.length}）：${all.map((v) => v.id).join('、')}`, 'm3.html?view=walk&vp=c-gate');
    const tb = [];
    for (const id of ['town-loop', 'town-loop~', 'town-top', 'town-top~', 'approach', 'approach~']) { if (!ex.startTour(id)) tb.push(id); ex.endTour(''); }
    add(g, '沿路導覽可啟動（環線、登頂線、林口→初見；含回程）', tb.length === 0, tb.length ? `無法啟動：${tb.join('、')}` : '6 條皆可自起點啟動；實走結果見 M10-C 與 M11 的雙向實走列', 'm3.html?view=walk&tour=town-loop'); }

  // ---------------------------------------------------------------- 效能
  g = 'M10-P　效能（預算 120 calls、120 萬面、45–60 FPS；基準 1920×1080）';
  const cv = renderer.domElement, perf = [];
  for (const id of ['c-gate', 'c-main', 'c-fore', 'c-t1', 'c-top', 'f-half', 'f-town', 'f-cave', 'a-eave', 'w-city']) {
    await say(`效能取樣 ${id}`);
    ex.goView(id, true); ex.draw(true);
    const s = await ex.sample(50, 8), v = M8.viewOf(id);
    perf.push({ id, ...s });
    add(g, `${v.mode === 'fly' ? '飛行' : '步行'}・${v.name}`, s.calls < api.BUDGET.calls && s.tris < api.BUDGET.tris, `${s.fps.toFixed(0)} FPS｜中位 ${s.median.toFixed(1)} ms、P95 ${s.p95.toFixed(1)} ms｜calls ${s.calls}、${(s.tris / 1e6).toFixed(2)} M 面`, `m3.html?view=${v.mode}&vp=${id}`);
  }
  { ex.goView('c-fore', true);
    const spin = setInterval(() => { ex.st.yaw += 0.06; }, 16), s = await ex.sample(60, 8);
    clearInterval(spin);
    perf.push({ id: '洞口前庭轉身', ...s });
    add(g, '步行・洞口前庭原地轉身', s.calls < api.BUDGET.calls && s.tris < api.BUDGET.tris, `${s.fps.toFixed(0)} FPS｜P95 ${s.p95.toFixed(1)} ms｜calls ${s.calls}、${(s.tris / 1e6).toFixed(2)} M 面`);
    ex.forceShadow();
    const sh = ex.draw(true);
    add(g, '更新陰影幀（含 M10 量體投影）', sh.calls < api.BUDGET.calls && sh.tris < api.BUDGET.tris, `calls ${sh.calls}、${(sh.tris / 1e6).toFixed(2)} M 面（只在進出實景、換光時發生）`);
    const minFps = Math.min(...perf.map((p) => p.fps)), low = perf.filter((p) => p.fps < 45).map((p) => `${p.id} ${p.fps.toFixed(0)}`);
    add(g, '最低 FPS ≥ 45', minFps >= 45, `最低 ${minFps.toFixed(0)} FPS${low.length ? `；低於 45：${low.join('、')}` : ''}｜畫布 ${cv.width}×${cv.height}（DPR ${renderer.getPixelRatio().toFixed(2)}）${cv.width === 1920 && cv.height === 1080 ? '' : '；基準為 1920×1080，請以該視窗大小重跑'}；分頁需在前景`);
    add(g, '峰值', ex.peak.calls < api.BUDGET.calls && ex.peak.tris < api.BUDGET.tris, `實景自載入以來峰值 calls ${ex.peak.calls}、${(ex.peak.tris / 1e6).toFixed(2)} M 面｜實景量體建置 ${f0(ex.buildMs)} ms｜純世界檢查 ${(pureMs / 1000).toFixed(1)} s`); }
  add(g, 'Console 錯誤', document.getElementById('errors').hidden, document.getElementById('errors').hidden ? '頁面錯誤面板無訊息（含著色器編譯）' : `錯誤面板：${document.getElementById('errors').textContent.slice(0, 300)}`);
  g = '待驗（需人眼或另一頁）';
  add(g, '洞口外觀：從初見點與洞口前庭看，岩額、拱洞、洞內階地的接縫與陰影', 'todo', '射線只驗洞內封閉與樓板對齊；洞口岩唇與內殼交界、山頂外蓋與 18 m 遠景地表的色差需審圖', 'm3.html?view=walk&vp=w-city');
  add(g, '林口見巨橋、過彎見兩半城的畫面感受', 'todo', '視線判準見 M11 各列；林帶是否擋到橋、岩簷的包覆感需審圖', 'm3.html?view=walk&tour=approach');
  add(g, '回歸｜M8 原 80 項與移動探針', 'todo', '請實跑 m3.html?qa=8。唯一更新的判準：「邊界：封閉區（洞內內城未施工）」改為「邊界：洞壁（M10 已開洞，主街直入洞內）」；其餘未動', 'm3.html?qa=8');
  add(g, '回歸｜M3a 44 項、M1／M2 特寫頁', 'todo', '請實跑 m3.html?qa=1；m1.html／m2.html 未載入 m8／m10／m11（未改 m1*／m2* 任何檔）', 'm3.html?qa=1');
  ex.goView('c-gate', true); ex.draw(true);

  // ---------------------------------------------------------------- 輸出
  const cnt = (v) => rows.filter((r) => r.ok === v).length, pass = cnt(true), fail = cnt(false), info = cnt(null), todo = cnt('todo');
  box.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const h = el('h2'), tg = el('button', '', '收合');
  tg.type = 'button'; tg.onclick = () => { box.classList.toggle('mini'); tg.textContent = box.classList.contains('mini') ? '展開' : '收合'; };
  h.append(el('span', fail ? 'bad' : 'ok', `M10／M11 QA｜通過 ${pass}／${pass + fail}${fail ? `，失敗 ${fail}` : ''}｜純紀錄 ${info}｜待驗 ${todo}`), tg); box.append(h);
  box.append(el('div', 'sum', `白盒・非正式美術。純世界列與 Node（node m10-verify.mjs）同一套判準；實景峰值 calls ${ex.peak.calls}、${(ex.peak.tris / 1e6).toFixed(2)} M 面（預算 ${api.BUDGET.calls}／${api.BUDGET.tris / 1e6} M）。`));
  if (fail) { box.append(el('h3', '', '失敗項（實測／地點／重現）')); const ol = el('ol'); for (const r of rows.filter((o) => o.ok === false)) ol.append(el('li', 'bad', `${r.group}｜${r.name}：${r.detail}${r.repro ? `　重現：${r.repro}` : ''}`)); box.append(ol); }
  let table = null, last = '';
  for (const r of rows) {
    if (r.group !== last) { last = r.group; box.append(el('h3', '', r.group)); table = el('table'); box.append(table); }
    const tr = el('tr'), c = r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'info', td = el('td', '', r.detail);
    if (r.repro) { const a = el('a', '', ` ↗${r.repro}`); a.href = r.repro.replace(/^m3\.html/, location.pathname.split('/').pop() || 'm3.html'); a.style.color = '#9fd0ff'; td.append(a); }
    tr.append(el('td', c, r.ok === true ? '✓' : r.ok === false ? '✗' : r.ok === 'todo' ? '？' : '・'), el('td', c, r.name), td);
    table.append(tr);
  }
  const list = (title, items) => { box.append(el('h3', '', title)); const ol = el('ol'); for (const s of items) ol.append(el('li', '', s)); box.append(ol); };
  list('M10 說明與已知取捨', M10.NOTES);
  list('M11 說明與已知取捨', M11.NOTES);
  window.__m10qa = { rows, pass, fail, info, todo, perf, done: true };
  document.title = `M10 QA ${fail ? `失敗 ${fail}` : '通過'} ${pass}/${pass + fail}｜第 38 層`;
  console.info('[M10 QA]', window.__m10qa);
}
