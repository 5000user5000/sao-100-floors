// AI-assisted（Claude Code）· 第 38 層 M13.5 全城跨區壓測（只在 ?view=walk&m13=city&bench=city 時由 m135-walk 載入）。
// 介面：runCityBench(hook, ok)。全程掛在同一個 rAF 渲染循環（hook.onFrame），幀間隔＝實際 rAF 間隔；不固定 dt、不同步連畫。
// 七段：初見慢掃 → 城門／主街 → 洞口上左梯 → 老街往返 → 最高階地俯瞰 → 工坊街切換線進出 → 街口到小廣場。
// 段與段之間用原視點跳轉（準備時間與首幀另計、不入段內統計）；段內位移一律 ex.moveWalk（M8.tryMove 原碰撞），不逐點傳送。
// 結果寫在可選取的 #m135-bench-out；完成訊號：document.body.dataset.m135Bench＝running → done｜fail（另有 m135BenchPass、window.__m135Bench）。
const FPS_MIN = 45, SLOW = 33, SPIKE = 50, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export async function runCityBench(hook, ok) {
  const { api, ex, K } = hook, { M8, W2, renderer } = api, st = ex.st, C = ex.m13, BG = api.BUDGET || { calls: 120, tris: 1.2e6 };
  const nRes = K.res.length, nFac = K.swap.size - nRes, WALK = M8.WALK.walk, RUN = M8.WALK.run, cv = renderer.domElement;
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const btn = (text, title, fn) => { const b = el('button', { type: 'button', textContent: text, title }); b.onclick = () => { fn(); b.blur(); }; return b; };
  const msgOf = (e) => String(e && e.message ? e.message : e), f1 = (v) => v.toFixed(1), M = (v) => (v / 1e6).toFixed(3);
  const where = () => { const [u, v] = W2.toC(st.x, st.n); return `u ${u.toFixed(0)}、v ${v.toFixed(0)}`; };

  // ---------------------------------------------------------------- 面板
  document.head.append(el('style', { textContent: `
#m135-bench { position: fixed; right: 10px; bottom: 56px; z-index: 13; width: min(560px, calc(100vw - 20px)); max-height: calc(100vh - 76px); overflow: auto; padding: 8px 10px; font-size: 12px; }
#m135-bench .r { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-bottom: 4px; } #m135-bench .r span { color: var(--dim); }
#m135-bench button, #m135-bench a { height: 26px; line-height: 24px; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px; background: rgba(255, 255, 255, 0.06); cursor: pointer; font: inherit; color: var(--ink); text-decoration: none; }
#m135-bench a[aria-current="true"] { border-color: var(--gold); color: var(--gold); }
#m135-bench pre { margin: 0; font: 11.5px/1.55 ui-monospace, Consolas, "Noto Sans TC", monospace; white-space: pre-wrap; -webkit-user-select: text; user-select: text; }` }));
  const out = el('pre', { id: 'm135-bench-out' });
  const bRun = btn('重跑', '同一分頁再跑一輪（已暖機）', () => start()), bStop = btn('中止', '中止本輪（結果無效）', () => { if (running) finish('操作者中止'); });
  const box = el('section', { id: 'm135-bench', className: 'glass' },
    el('div', { className: 'r' }, bRun, bStop, btn('重置回街口', '中止（若在跑）並回工坊街街口自由行走', () => { if (running) finish('操作者中止'); hook.home(); }), btn('收合', '收起／展開結果文字', () => { out.hidden = !out.hidden; }),
      el('span', { textContent: '換檔位：' }), ...[36, 72, 189].map((n) => { const a = el('a', { href: `?view=walk&m13=city&count=${n}&bench=city`, textContent: String(n), title: `重新載入並自動壓測 ${n} 棟` }); a.setAttribute('aria-current', String(n === K.want)); return a; })),
    out);
  box.setAttribute('role', 'status');
  document.body.append(box);
  const head = () => `M13.5 全城跨區壓測（bench=city）｜檔位 ${K.want}：住宅 ${nRes}＋門面 ${nFac}｜第 ${runNo} 輪`;
  const say = (t) => { out.textContent = `${head()}\n${t}`; };

  // ---------------------------------------------------------------- 測例（座標取自原視點、town-top 折線與工坊街起點；切換線由 STREET 推得）
  const uv = (u, v) => W2.fromC(u, v), walk = (to, speed = WALK) => ({ t: 'walk', to, speed }), sweep = (secs, amp) => ({ t: 'sweep', secs, amp }), turn = (secs, deg) => ({ t: 'turn', secs, deg });
  const azTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * R2D;
  function buildSegs() {
    const top = M8.tourOf('town-top'), old = M8.viewOf('c-old');
    if (!top || top.pts.length < 5) throw new Error('找不到 town-top 折線');
    if (!old) throw new Error('找不到視點 c-old');
    const tp = top.pts, [ou, ov] = W2.toC(old.p[0], old.p[1]), SV = C.start[1], uA = 161 - hook.STREET.on + 5, uB = 161 - hook.STREET.off - 5; // 進 uA 內＝高細節開、退到 uB 外＝關
    return [
      { name: '① 初見慢掃（w-city）', view: 'w-city', ops: [sweep(5, 30)] },
      { name: '② 城門→主街（c-gate→c-main 跑步，續步行至 u 165）', view: 'c-gate', ops: [walk(uv(130, 0), RUN), walk(uv(165, 0))] },
      { name: '③ 洞口前庭→左梯→第一層回望（town-top 前 5 點；前庭跑步、階梯步行）', p: tp[0], az: azTo(tp[0], tp[1]), el: 4, ops: [walk(tp[1], RUN), walk(tp[2], RUN), walk(tp[3]), walk(tp[4]), turn(2, 180)] },
      { name: '④ 老街往返（c-old，沿老街 25 m 來回）', view: 'c-old', ops: [walk(uv(ou, ov + 25)), walk(uv(ou, ov))] },
      { name: '⑤ 最高階地俯瞰慢掃＋轉身（c-top）', view: 'c-top', ops: [sweep(5, 40), turn(3.5, 360)] },
      { name: `⑥ 工坊街切換線進出兩次（u ${uA}↔${uB}，跑步）`, p: uv(uA, SV), az: azTo(uv(uA, SV), uv(uB, SV)), el: 2, toggles: 4, ops: [walk(uv(uB, SV), RUN), walk(uv(uA, SV), RUN), walk(uv(uB, SV), RUN), walk(uv(uA, SV), RUN)] },
      { name: '⑦ 工坊街街口→小廣場＋環視', home: true, ops: [walk(uv(198, SV)), walk(uv(198, 186)), turn(2.5, 360)] },
    ];
  }
  function place(s) { // 跳到段起點；回傳錯誤字串（空＝成功）
    ex.endTour('');
    if (s.view) {
      const v = ex.viewOf(s.view); // 與 ex.goView 同一份解析（含全城模式的 c-top 覆寫），不直接取 M8 原視點
      if (!v || v.mode !== 'walk') return `找不到步行視點 ${s.view}`;
      ex.goView(s.view, true);
      if (Math.hypot(st.x - v.p[0], st.n - v.p[1]) > 0.5) return `視點 ${s.view} 不可站立，落在 ${where()}`;
    } else if (s.home) hook.home(true);
    else { if (!ex.placeWalk(s.p[0], s.p[1], null, true)) return `起點不可站立（${M8.lastWhy() || '原因不明'}），落在 ${where()}`; ex.setPose(s.az, s.el); ex.setMode('walk'); }
    st.eyeY = st.y;
    return '';
  }

  // ---------------------------------------------------------------- 執行狀態
  let running = false, runNo = 0, SEGS = [], recs = [], seg = null, R = null, O = null, si = 0, oi = 0, phase = '', still = 0, jf = 0, tJump = 0, tRun = 0, builds0 = 0, bg = false, manual = '', mine = [0, 0];
  const keep = () => { mine = [st.x, st.n]; };
  addEventListener('keydown', (e) => { if (running && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) manual ||= `按鍵 ${e.code}`; }, true);
  cv.addEventListener('pointerdown', () => { if (running) manual ||= '拖曳畫面'; });
  document.addEventListener('visibilitychange', () => { if (running) bg = true; });
  const newRec = (s) => ({ name: s.name, need: s.toggles || 0, done: false, iv: [], max: 0, maxAt: '', calls: 0, cAt: '', tris: 0, tAt: '', shN: 0, shCalls: 0, shTris: 0, nearMin: 1e9, nearMax: 0, cap: 0, visMax: 0, proxMax: 0, occMax: 0, on: null, onN: 0, toggles: 0, dist: 0, want: 0, walkT: 0, dev: 0, blocked: [], note: [], prep: 0, jump: 0, secs: 0 });

  function start() {
    if (running) return;
    runNo++;
    try { SEGS = buildSegs(); } catch (e) { return done('fail', `結果：✗ 無效——測例建立失敗：${msgOf(e)}`, {}); }
    if (!ok || hook.state() !== 'ok') return done('fail', `結果：✗ 無效——全城量體未載入（${hook.why() || '街景美術失敗或仍在載入'}）；白盒與移動保留，未量測。`, {});
    if (!ex.active) return done('fail', '結果：✗ 無效——尚未進入步行實景，未量測。', {});
    if (document.hidden) return done('fail', '結果：✗ 無效——分頁在背景（rAF 被節流）；請切到前景後按「重跑」。', {});
    running = true; recs = []; bg = false; manual = ''; tRun = performance.now(); builds0 = ex.patch.builds;
    document.body.dataset.m135Bench = 'running'; delete document.body.dataset.m135BenchPass;
    bRun.disabled = true; bStop.disabled = false;
    ex.stop();
    hook.onFrame(tick);
    begin(0);
  }
  function begin(i) {
    si = i; seg = SEGS[i]; R = null; O = null;
    if (!seg) return finish('');
    R = newRec(seg);
    const err = place(seg);
    keep();
    if (err) { R.blocked.push(err); recs.push(R); return begin(i + 1); }
    phase = 'settle'; still = 0; jf = 0; tJump = performance.now(); oi = 0;
    say(`進行中 ${i + 1}／${SEGS.length}：${seg.name}\n（請保持分頁在前景、不要操作；預計整輪約 ${Math.round(planSecs())} 秒）${recs.map((r) => `\n  ${r.done ? '✓' : '✗'} ${r.name}`).join('')}`);
  }
  const planSecs = () => SEGS.reduce((a, s) => a + 1 + s.ops.reduce((b, o, k) => b + (o.t === 'walk' ? Math.hypot(o.to[0] - (k && s.ops[k - 1].to ? s.ops[k - 1].to[0] : o.to[0]), o.to[1] - (k && s.ops[k - 1].to ? s.ops[k - 1].to[1] : o.to[1])) / o.speed : o.secs), 0), 0) + 12; // 粗估（各段首腿另計約 12 秒）
  function tick(iv, d, cs) { try { step(iv, d, cs); } catch (e) { console.warn('[M13.5] 壓測例外', e); finish(`壓測例外：${msgOf(e)}`); } }
  function step(iv, d, cs) {
    const now = performance.now();
    if (document.hidden) bg = true;
    if (!ex.active) return finish('已離開步行實景');
    if (hook.state() !== 'ok') return finish(`全城量體失效（${hook.why() || '未知'}）`);
    if (st.mode !== 'walk' || ex.tour() || Math.hypot(st.x - mine[0], st.n - mine[1]) > 0.02) manual ||= '位置／模式被外部改動（視點、導覽、飛行或按鈕）';
    if (manual) return finish(`手動介入（${manual}）`);
    if (phase === 'settle') { // 跳轉後：近景地表建完、無陰影重畫連續 30 幀才開始計；首 3 幀最長間隔另記
      if (++jf <= 3) R.jump = Math.max(R.jump, iv);
      still = ex.patch.job || !ex.patch.ok || d.shadow ? 0 : still + 1;
      const late = now - tJump > 12000;
      if (still < 30 && !late) return;
      if (late) R.note.push('跳轉後 12 秒內近景地表／陰影未穩定，直接開始');
      R.prep = now - tJump; R.t0 = now; phase = 'run'; startOp();
      return;
    }
    // 取樣：這一幀畫的是上一次回呼設定的位置與視角
    R.iv.push(iv);
    if (iv > R.max) { R.max = iv; R.maxAt = where(); }
    if (d.shadow) { R.shN++; R.shCalls = Math.max(R.shCalls, d.calls); R.shTris = Math.max(R.shTris, d.tris); } else {
      if (d.calls > R.calls) { R.calls = d.calls; R.cAt = where(); }
      if (d.tris > R.tris) { R.tris = d.tris; R.tAt = where(); }
    }
    const on = hook.streetOn();
    if (R.on !== null && on !== R.on) R.toggles++;
    R.on = on; if (on) R.onN++;
    if (cs) {
      R.nearMin = Math.min(R.nearMin, cs.near); R.nearMax = Math.max(R.nearMax, cs.near); R.cap = cs.cap;
      R.visMax = Math.max(R.visMax, cs.near + cs.mid + cs.low + cs.far + (on ? hook.ids.length : 0));
      if (cs.proxy) R.proxMax = Math.max(R.proxMax, cs.proxy[0] + cs.proxy[1] + cs.proxy[2]);
      if (cs.occ > R.occMax) R.occMax = cs.occ;
    }
    const r = runOp(iv, Math.min(iv / 1000, 0.05));
    keep();
    if (r === 'blocked') return endSeg(false);
    if (r && ++oi >= seg.ops.length) return endSeg(true);
    if (r) startOp();
  }
  function startOp() {
    const op = seg.ops[oi];
    O = { e: 0, az: -st.yaw * R2D, from: [st.x, st.n], stuck: 0, want: op.to ? Math.hypot(op.to[0] - st.x, op.to[1] - st.n) : 0 };
    R.want += O.want;
  }
  function runOp(iv, dt) { // 回傳 true＝本動作完成、'blocked'＝受阻
    const op = seg.ops[oi];
    O.e += iv / 1000;
    if (op.t !== 'walk') {
      const k = Math.min(1, O.e / op.secs);
      st.yaw = -(O.az + (op.t === 'sweep' ? op.amp * Math.sin(2 * Math.PI * k) : op.deg * k)) * D2R;
      return k >= 1;
    }
    const dx = op.to[0] - st.x, dn = op.to[1] - st.n, r = Math.hypot(dx, dn);
    if (r < 0.6) return true;
    R.walkT += iv / 1000;
    const stp = Math.min(op.speed * dt, r);
    if (stp > 0) {
      const mv = ex.moveWalk((dx / r) * stp, (dn / r) * stp), fx = op.to[0] - O.from[0], fn = op.to[1] - O.from[1], fl = Math.hypot(fx, fn) || 1;
      R.dist += mv;
      O.stuck = r - Math.hypot(op.to[0] - st.x, op.to[1] - st.n) < stp * 0.25 ? O.stuck + dt : 0;
      R.dev = Math.max(R.dev, Math.abs((st.x - O.from[0]) * fn - (st.n - O.from[1]) * fx) / fl);
      st.yaw += angDiff(st.yaw, -Math.atan2(dx, dn)) * (1 - Math.exp(-3 * dt));
    }
    if (O.stuck > 1.2 || O.e > (O.want / op.speed) * 2.5 + 8) {
      const [tu, tv] = W2.toC(op.to[0], op.to[1]);
      R.blocked.push(`停在 ${where()} → 目標 u ${tu.toFixed(0)}、v ${tv.toFixed(0)}（還差 ${f1(r)} m）：${O.stuck > 1.2 ? M8.lastWhy() || '碰撞（原因不明）' : '逾時'}`);
      return 'blocked';
    }
    return false;
  }
  function endSeg(fin) { R.done = fin; R.secs = (performance.now() - R.t0) / 1000; recs.push(R); begin(si + 1); }

  // ---------------------------------------------------------------- 統計與輸出
  const pct = (s, p) => (s.length ? s[Math.max(0, Math.ceil(p * s.length) - 1)] : 0);
  const sumOf = (iv) => { const s = [...iv].sort((a, c) => a - c), k = s.length, t = s.reduce((a, c) => a + c, 0); return { k, t, fps: t ? (1000 * k) / t : 0, med: pct(s, 0.5), p95: pct(s, 0.95), max: k ? s[k - 1] : 0, slow: s.filter((v) => v > SLOW).length, spike: s.filter((v) => v > SPIKE).length }; };
  const share = (n, k) => (k ? `${((100 * n) / k).toFixed(1)}%` : '—');
  function done(state, text, data) {
    running = false; hook.onFrame(null); bRun.disabled = false; bStop.disabled = true;
    say(text);
    document.body.dataset.m135Bench = state; box.dataset.state = state;
    if (data.pass !== undefined) document.body.dataset.m135BenchPass = data.pass ? '1' : '0';
    window.__m135Bench = { state, run: runNo, count: K.want, text: out.textContent, ...data };
  }
  function finish(reason) {
    if (R && !recs.includes(R)) { R.secs = R.t0 ? (performance.now() - R.t0) / 1000 : 0; R.note.push('本段中斷'); recs.push(R); }
    const wall = (performance.now() - tRun) / 1000, cs = hook.stats(), bad = [], miss = [], warn = [], note = [], rows = [];
    const all = sumOf(recs.flatMap((r) => r.iv)), pk = { max: 0, maxAt: '', calls: 0, cAt: '', tris: 0, tAt: '', shN: 0, shCalls: 0, shTris: 0, near: 0, nearSegs: 0, occ: 0 };
    if (reason) bad.push(reason);
    if (bg) bad.push('分頁曾在背景（rAF 被節流，幀時間不可信）');
    if (C.swap && C.swap.visible) bad.push('被替換的白盒未隱藏');
    if (cs && cs.res !== nRes) bad.push(`住宅數不符（選定 ${nRes}、實建 ${cs.res}）`);
    if (!(cv.width > 1 && cv.height > 1)) bad.push(`畫布大小異常（${cv.width}×${cv.height}）`);
    if (!reason && recs.length !== SEGS.length) bad.push(`只完成 ${recs.length}／${SEGS.length} 段`);
    for (const r of recs) {
      const s = sumOf(r.iv), tag = r.name.slice(0, 1);
      if (!r.done) bad.push(`${tag} 未完成`);
      if (r.blocked.length) bad.push(`${tag} 受阻 ${r.blocked.length} 處`);
      if (r.done && s.k < 30) bad.push(`${tag} 樣本不足（${s.k} 幀）`);
      if (r.done && r.need && r.toggles < r.need) bad.push(`${tag} 高細節切換 ${r.toggles} 次（預期 ≥ ${r.need}）`);
      if (r.visMax > nRes) bad.push(`${tag} 同幀可見住宅 ${r.visMax} 超過選定 ${nRes}`);
      if (r.want > 1 && r.done && Math.abs(r.dist - r.want) > Math.max(2, r.want * 0.05)) warn.push(`${tag} 實走距離偏離預期（${f1(r.dist)}／${f1(r.want)} m）`);
      if (s.k && s.fps < FPS_MIN) miss.push(`${tag} 平均 ${f1(s.fps)} FPS＜${FPS_MIN}`);
      if (r.calls > BG.calls) miss.push(`${tag} calls ${r.calls}＞${BG.calls}`);
      if (r.tris > BG.tris) miss.push(`${tag} 面 ${M(r.tris)} M＞${BG.tris / 1e6} M`);
      if (s.p95 > SLOW) warn.push(`${tag} P95 ${f1(s.p95)} ms＞${SLOW} ms`);
      if (s.spike) warn.push(`${tag} 尖峰（>${SPIKE} ms）${s.spike} 幀，最長 ${f1(s.max)} ms＠${r.maxAt}`);
      if (r.shN && (r.shCalls > BG.calls || r.shTris > BG.tris)) warn.push(`${tag} 陰影重畫幀超過穩態預算（另計）`);
      if (r.jump > SPIKE) note.push(`${tag} 跳轉首幀 ${f1(r.jump)} ms（不入段內統計）`);
      note.push(...r.note.map((t) => `${tag} ${t}`));
      if (r.max > pk.max) { pk.max = r.max; pk.maxAt = `${tag} ${r.maxAt}`; }
      if (r.calls > pk.calls) { pk.calls = r.calls; pk.cAt = `${tag} ${r.cAt}`; }
      if (r.tris > pk.tris) { pk.tris = r.tris; pk.tAt = `${tag} ${r.tAt}`; }
      pk.shN += r.shN; pk.shCalls = Math.max(pk.shCalls, r.shCalls); pk.shTris = Math.max(pk.shTris, r.shTris); pk.near = Math.max(pk.near, r.nearMax); pk.occ = Math.max(pk.occ, r.occMax); if (r.nearMax > 0) pk.nearSegs++;
      rows.push([
        `${r.name}｜${r.done ? '完成' : '✗ 未完成'}｜${f1(r.secs)} 秒、${s.k} 幀`,
        `   幀：平均 ${f1(s.fps)} FPS｜中位 ${f1(s.med)} ms｜P95 ${f1(s.p95)} ms｜最長 ${f1(s.max)} ms${s.k ? `＠${r.maxAt}` : ''}｜>${SLOW} ms ${s.slow} 幀（${share(s.slow, s.k)}）｜>${SPIKE} ms ${s.spike} 幀`,
        `   繪製（一般幀峰值）：calls ${r.calls}／${BG.calls}${r.calls ? `＠${r.cAt}` : ''}｜面 ${M(r.tris)} M／${BG.tris / 1e6} M${r.tris ? `＠${r.tAt}` : ''}`,
        `   陰影重畫幀（投影，另計）：${r.shN} 幀${r.shN ? `｜calls ${r.shCalls}｜面 ${M(r.shTris)} M` : ''}`,
        `   近景 GLB ${r.nearMin > r.nearMax ? '—' : `${r.nearMin}–${r.nearMax}`}／名額 ${r.cap}｜同幀可見（提交）住宅峰值 ${r.visMax}／${nRes}｜可見（提交）門面峰值 ${r.proxMax}｜洞口遮擋排除峰值 ${r.occMax} 棟｜工坊街高細節 ${share(r.onN, s.k)} 幀、切換 ${r.toggles} 次${r.need ? `（預期 ≥ ${r.need}）` : ''}`,
        r.want > 0 ? `   行走：實走 ${f1(r.dist)} m／預期 ${f1(r.want)} m｜均速 ${r.walkT ? (r.dist / r.walkT).toFixed(2) : '—'} m/s｜最大橫偏 ${r.dev.toFixed(2)} m｜受阻 ${r.blocked.length} 處` : `   行走：無（定點掃視）${r.blocked.length ? `｜受阻 ${r.blocked.length} 處` : ''}`,
        ...r.blocked.map((t) => `   ⛔ ${t}`),
        `   跳轉：準備 ${Math.round(r.prep)} ms｜首 3 幀最長 ${f1(r.jump)} ms`,
      ].join('\n'));
    }
    const builds = ex.patch.builds - builds0, dpr = renderer.getPixelRatio(), main = innerWidth === 1920 && innerHeight === 1080 && Math.abs(dpr - 1) < 0.001; // DPR 容差 0.001：1.0000000298 這類浮點值仍算主測條件
    if (cs && cs.glbOK > 0 && pk.near === 0) warn.push('整輪近景 GLB 從未啟用');
    if (cs && !cs.glbOK) warn.push('近景 GLB 不可用（glbOK＝0）');
    if (all.k && all.med > 200) warn.push(`中位幀間隔 ${f1(all.med)} ms，疑似被節流（請同條件比對 m13=base）`);
    if (!main) note.push('非主測條件（主測為視窗 1920×1080、繪製 DPR 1）');
    if (builds) note.push(`近景地表重建 ${builds} 次（含跳轉後；分幀進行）`);
    if (runNo === 1) note.push('本輪為載入後第一輪（含首次著色器／貼圖上傳尖峰）；按「重跑」可得暖機後對照');
    const valid = !bad.length, pass = valid && !miss.length;
    const verdict = !valid ? `✗ 無效——${bad.join('；')}` : pass ? `✓ 達標${warn.length ? '（有警示，見下）' : ''}` : `✗ 未達標（量測有效）——${miss.join('；')}`;
    const text = [
      `結果：${verdict}`,
      `達標條件：量測有效＋各段平均 ≥ ${FPS_MIN} FPS＋一般幀 calls ≤ ${BG.calls}、面 ≤ ${BG.tris / 1e6} M（P95、慢幀、尖峰、陰影幀列警示）`,
      `整輪：牆鐘 ${f1(wall)} 秒｜量測 ${f1(all.t / 1000)} 秒、${all.k} 幀｜平均 ${f1(all.fps)} FPS｜中位 ${f1(all.med)} ms｜P95 ${f1(all.p95)} ms｜>${SLOW} ms ${all.slow} 幀（${share(all.slow, all.k)}）｜>${SPIKE} ms ${all.spike} 幀`,
      `尖峰：最長幀 ${f1(pk.max)} ms＠${pk.maxAt || '—'}`,
      `一般幀峰值：calls ${pk.calls}／${BG.calls}＠${pk.cAt || '—'}｜面 ${M(pk.tris)} M／${BG.tris / 1e6} M＠${pk.tAt || '—'}`,
      `陰影重畫幀（投影，另計）：量測中 ${pk.shN} 幀${pk.shN ? `｜calls ${pk.shCalls}｜面 ${M(pk.shTris)} M` : ''}｜進場後最近一次 calls ${ex.shadowFrame.calls}、面 ${M(ex.shadowFrame.tris)} M（共 ${ex.shadowFrame.n} 次）`,
      `近景：GLB 峰值 ${pk.near}／名額 ${cs ? cs.cap : '—'}｜有啟用的段 ${pk.nearSegs}／${recs.length}｜近景可用 ${cs ? cs.glbOK : '—'} 棟`,
      `測試效力：${valid ? '有效' : '無效'}｜全城量體 ${hook.state()}｜白盒隱藏 ${C.swap && !C.swap.visible ? K.swap.size : 0}／${K.swap.size}｜前景 ${bg ? '否' : '是'}｜手動介入 ${manual ? '是' : '否'}｜完成 ${recs.filter((r) => r.done).length}／${SEGS.length} 段｜移動＝ex.moveWalk 原碰撞、計時＝rAF 實際間隔`,
      warn.length ? `警示：${warn.join('；')}` : '警示：無',
      note.length ? `備註：${note.join('；')}` : '',
      `可見數定義：「同幀可見住宅／門面」＝通過視錐與洞口遮擋後提交繪製的棟數（CPU 端保守剔除），不是像素可見；被階地、其他建築擋住的仍計入${cs && cs.mouth ? `｜洞口遮擋 ${cs.mouth === 'on' ? `啟用，整輪最多同時排除 ${pk.occ} 棟` : '停用（洞口資料不足）'}` : ''}`,
      `環境：視窗 ${innerWidth}×${innerHeight}｜畫布 ${cv.width}×${cv.height}｜繪製 DPR ${+dpr.toFixed(3)}（裝置 ${devicePixelRatio}）｜步行 ${WALK} m/s、跑步 ${RUN} m/s`,
      '── 分段 ──',
      ...rows,
      `結束：${reason && manual ? '保留目前位置' : '已回工坊街街口'}，可自由行走；「重跑」再測一輪、上方數字換檔位。`,
    ].filter(Boolean).join('\n');
    R = null; seg = null;
    if (!(reason && manual) && ex.active) try { hook.home(true); } catch (e) { console.warn('[M13.5] 壓測後回街口失敗', e); }
    done(valid ? 'done' : 'fail', text, { valid, pass, bad, miss, warn, note, wall, total: all, peak: pk, segs: recs.map((r) => ({ ...r, iv: undefined, stats: sumOf(r.iv) })), viewport: [innerWidth, innerHeight], canvas: [cv.width, cv.height], dpr });
  }

  bStop.disabled = true;
  window.__m135BenchRun = start; // 主控台重跑
  start();
}
