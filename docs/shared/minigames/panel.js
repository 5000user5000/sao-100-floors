// 小遊戲面板（可選）：canvas 畫面 + 大按鈕，單手可玩。
// 按住畫面（或空白鍵）= 按住；需要點位置的階段（找草藥、敲礦、揮網）改為點擊。
// mountMinigamePanel(parent, game, {onDone, onEvent, art, reducedMotion, colorBlind, labels}) → {el, destroy()}
// art: 圖檔資料夾 URL（例如 new URL('./assets/', import.meta.url)），省略時只畫向量圖形。

const CSS = `
.mg-panel{--mg-bg:rgba(10,16,28,.94);--mg-fg:#eef4ff;--mg-accent:#f2b84b;--mg-ok:#3d9df2;--mg-bad:#f28c28;--mg-tap:52px;
background:var(--mg-bg);color:var(--mg-fg);padding:10px;border-radius:12px;font:15px/1.4 system-ui,sans-serif;max-width:var(--mg-max,960px);width:100%;box-sizing:border-box;user-select:none}
.mg-panel canvas{width:100%;aspect-ratio:16/9;display:block;border-radius:8px;touch-action:none;background:#16222e}
.mg-panel .mg-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.mg-panel button{min-width:var(--mg-tap);min-height:var(--mg-tap);padding:0 12px;font-size:16px;border-radius:10px;
border:2px solid var(--mg-accent);background:transparent;color:var(--mg-fg);touch-action:manipulation}
.mg-panel button.mg-hold{flex:1;background:rgba(242,184,75,.15)}
.mg-panel button.mg-hold.on{background:var(--mg-accent);color:#000}
.mg-panel .mg-msg{min-height:2.8em;margin-top:6px}
@media (prefers-reduced-motion: reduce){.mg-panel *{transition:none!important}}`;

const BG = { fishing: 'fishing', mining: 'mining', smithing: 'forging', cooking: 'cooking', herbs: 'herbalism', alchemy: 'alchemy', bugs: 'bug-catching' };
const PROPS = ['bobber', 'fish-shadow', 'pickaxe', 'hammer', 'pot', 'mortar', 'net', 'butterfly-blue', 'butterfly-orange'];
// 色盲友善：藍＝安全、橙＝危險，並同時用斜線紋與文字標示
const OK = '#3d9df2', BAD = '#f28c28', FG = '#eef4ff', DIM = 'rgba(238,244,255,.35)';
const PHASE = { cast: '拋竿', wait: '等待', bite: '咬鉤！', fight: '拉扯', find: '辨認', clear: '撥土', tool: '選工具', extract: '取出',
  grind: '研磨', brew: '熬煮', survey: '探紋', strike: '下鎬', heat: '加熱', hammer: '鍛打', quench: '淬火', approach: '靠近', swing: '揮網',
  chop: '切塊', read: '看傾向', notch: '砍缺口', back: '鋸背面', fall: '倒下', add: '加料', flip: '翻面', cover: '加蓋', serve: '起鍋', done: '完成', ready: '準備' };
const QUALITY = { poor: '粗糙', normal: '普通', good: '良好', perfect: '完美' };

export function mountMinigamePanel(parent, game, o = {}) {
  const doc = parent.ownerDocument; const win = doc.defaultView;
  if (!doc.getElementById('mg-style')) { const st = doc.createElement('style'); st.id = 'mg-style'; st.textContent = CSS; doc.head.appendChild(st); }
  const reduced = o.reducedMotion ?? win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const el = doc.createElement('div'); el.className = 'mg-panel';
  const cv = doc.createElement('canvas'); cv.width = 640; cv.height = 360;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', game.type);
  const msg = doc.createElement('div'); msg.className = 'mg-msg'; msg.setAttribute('aria-live', 'polite');
  const acts = doc.createElement('div'); acts.className = 'mg-row';
  const holdRow = doc.createElement('div'); holdRow.className = 'mg-row';
  el.append(cv, msg, acts, holdRow); parent.appendChild(el);
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;

  // 圖檔（可選）
  const img = {};
  const artBase = o.art ? String(o.art).replace(/\/?$/, '/') : null;
  const icon = (id) => { // 資料圖示 assets/icons/<id>.webp，載入失敗就不畫
    if (!artBase || o.icons === false || !id || id in img) return img[id] || null;
    img[id] = null; const im = new win.Image(); im.onload = () => { img[id] = im; }; im.src = `${artBase}icons/${id}.webp`; return null;
  };
  if (o.art) {
    const base = artBase;
    for (const n of [BG[game.type], ...PROPS].filter(Boolean)) { const im = new win.Image(); im.onload = () => { img[n] = im; }; im.src = `${base}${n}.webp`; }
  }

  let note = '', shake = 0, raf = 0, last = win.performance.now(), actKey = '';
  const unsub = game.on('*', (e) => {
    o.onEvent?.(e);
    const say = { nibble: '浮標輕點……', bite: '大幅下沉！', spooked: '太早了，魚跑了', miss: '錯過了', snap: '線斷了', escape: '魚跑掉了', hook: '上鉤！',
      'wrong-plant': `認錯了${e.difference ? `：${e.difference}` : ''}`, snap_herb: '', scuff: '刮到根了', 'branch-free': '一段根鬆開了', tool: e.correct ? '工具正確' : '工具不合適',
      tap: e.sound === 'ring' ? '清脆——有裂縫' : '悶聲', strike: e.result ? { clean: '漂亮的一擊', off: '打偏，崩了一角', 'too-hard': '太用力了', 'too-soft': '力道不夠' }[e.result] : (e.correct ? '好！' : '不對'),
      crack: '金屬太冷，裂了', add: e.inOrder === false ? '順序錯了' : '', flee: '被發現，飛走了', 'in-reach': '進入網的範圍', 'bug-land': '停下了', late: '慢了一步', 'tension-warn': '張力過高！' }[e.type];
    if (e.type === 'snap' && game.type === 'herbs') note = '根斷了';
    else if (say !== undefined && say !== '') note = say;
    if (!reduced && ['bite', 'snap', 'strike', 'crack', 'flee'].includes(e.type)) shake = 0.25;
    if (e.type === 'success' || e.type === 'fail') { renderActions(true); o.onDone?.(game.result(), game); }
  });

  const btn = (text, fn, host = acts) => { const b = doc.createElement('button'); b.textContent = text; b.onclick = () => { fn(); renderActions(true); }; host.appendChild(b); return b; };
  const hold = doc.createElement('button'); hold.className = 'mg-hold'; hold.textContent = o.labels?.hold || '按住';
  holdRow.appendChild(hold);
  btn(o.labels?.skip || '自動完成', () => game.autoComplete('normal'), holdRow).className = 'mg-skip';
  const down = (e) => { e.preventDefault(); if (!game.done) { game.press(); hold.classList.add('on'); } };
  const up = (e) => { e?.preventDefault?.(); if (!game.done && game.state.holding !== false) game.release(); hold.classList.remove('on'); };
  hold.addEventListener('pointerdown', down); hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up); hold.addEventListener('pointerleave', up);
  const onKey = (e) => { if (e.code !== 'Space' || e.repeat) return; if (e.type === 'keydown') down(e); else up(e); };
  win.addEventListener('keydown', onKey); win.addEventListener('keyup', onKey);

  // 畫面點擊：某些階段為選位置，其餘當作按住
  const tapMode = () => (game.type === 'herbs' && (game.phase === 'find' || game.phase === 'extract'))
    || (game.type === 'mining' && game.phase === 'survey') || (game.type === 'bugs' && game.phase === 'swing');
  const toLocal = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  cv.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    if (!tapMode()) return down(e);
    e.preventDefault();
    const st = game.state;
    if (game.type === 'herbs' && game.phase === 'find') {
      const best = st.plants.map((pl) => ({ pl, d: Math.hypot(pl.x - p.x, pl.y - p.y) })).sort((a, b) => a.d - b.d)[0];
      if (best && best.d < 0.12) game.choose({ plant: best.pl.i });
    } else if (game.type === 'herbs') {
      game.choose({ angle: Math.atan2(p.x - 0.5, 0.75 - p.y) * 180 / Math.PI }); game.press(); hold.classList.add('on');
    } else if (game.type === 'mining') {
      game.choose({ tap: (Math.atan2(p.x - 0.5, -(p.y - 0.5) * H / W) * 180 / Math.PI + 360) % 360 });
    } else game.choose({ x: p.x, y: p.y });
    renderActions(true);
  });
  cv.addEventListener('pointermove', (e) => { if (game.type === 'herbs' && game.phase === 'extract' && e.buttons) { const p = toLocal(e); game.choose({ angle: Math.atan2(p.x - 0.5, 0.75 - p.y) * 180 / Math.PI }); } });
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  function actionsFor(st) {
    const L = [];
    if (game.done) return L;
    if (game.type === 'herbs' && game.phase === 'tool') for (const [k, t] of [['dig', '挖根'], ['cut', '剪莖'], ['pinch', '摘花']]) L.push([t, () => game.choose({ tool: k })]);
    if (game.type === 'alchemy') {
      if (game.phase === 'grind') L.push(['研磨', () => { game.press(); game.release(); }], ['下一樣', () => game.choose({ next: true })]);
      if (game.phase === 'brew') {
        for (const id of st.recipe.order) if (!st.added.includes(id)) L.push([`投入 ${o.names?.[id] || id}`, () => game.choose({ add: id })]);
        if (st.added.length === st.recipe.order.length) L.push(['↻ 順時針', () => game.choose({ stir: 'cw' })], ['↺ 逆時針', () => game.choose({ stir: 'ccw' })]);
        L.push(['出鍋', () => game.choose({ decant: true })]);
      }
    }
    if (game.type === 'smithing') {
      if (game.phase === 'heat') L.push(['出爐', () => game.choose({ pull: true })]);
      if (game.phase === 'hammer') { for (const sp of st.spots) L.push([(sp === st.spot ? '● ' : '') + sp, () => game.choose({ spot: sp })]); L.push(['回爐', () => game.choose({ reheat: true })]); }
      if (game.phase === 'quench') L.push(['淬火', () => game.choose({ quench: true })]);
    }
    if (game.type === 'cooking' && st.step && ['add', 'flip', 'cover', 'serve'].includes(st.step.do)) {
      const t = { add: `加入${st.step.item || ''}`, flip: '翻面', cover: '加蓋', serve: '起鍋' }[st.step.do];
      L.push([t, () => game.choose({ [st.step.do]: st.step.do === 'add' ? (st.step.item || true) : true })]);
    }
    if (game.type === 'woodcutting') {
      if (game.phase === 'read') L.push(['← 倒向左', () => game.choose({ side: -1 })], ['倒向右 →', () => game.choose({ side: 1 })]);
      if (game.phase === 'notch') L.push(['缺口完成', () => game.choose({ next: true })]);
      if (game.phase === 'fall') L.push(['退開！', () => game.choose({ retreat: true })]);
    }
    if (game.type === 'mining' && game.phase === 'survey') L.push(['直接下鎬', () => game.choose({ strike: true })]);
    return L;
  }
  function renderActions(force) {
    const st = game.state; const L = actionsFor(st);
    const key = game.phase + '|' + L.map((x) => x[0]).join(',');
    if (!force && key === actKey) return; actKey = key;
    acts.textContent = '';
    for (const [t, fn] of L) btn(t, fn);
    hold.disabled = game.done; hold.textContent = holdLabel();
  }
  const holdLabel = () => ({ fishing: { ready: '按住蓄力', cast: '放開拋出', wait: '揚竿', bite: '揚竿！', fight: '按住收線' }[game.phase],
    herbs: { clear: '按住撥土', extract: '按住施力' }[game.phase], alchemy: { brew: '按住加火' }[game.phase], mining: '按住舉鎬，放開下鎬',
    smithing: { heat: '按住鼓風', hammer: '短按輕敲／長按重敲' }[game.phase], cooking: game.phase === 'chop' ? '切' : '按住加火', bugs: '按住靠近', woodcutting: { notch: '按住舉斧，放開砍', back: '按住鋸，放手停' }[game.phase] }[game.type] || '按住');

  // ---------- 繪圖 ----------
  const bar = (x, y, w, h, v, zone, label, danger) => {
    ctx.strokeStyle = FG; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    if (zone) { ctx.fillStyle = OK; ctx.globalAlpha = 0.45; ctx.fillRect(x + w * zone[0], y, w * (zone[1] - zone[0]), h); ctx.globalAlpha = 1; }
    if (danger !== undefined) { // 危險區畫斜線
      ctx.save(); ctx.beginPath(); ctx.rect(x + w * danger, y, w * (1 - danger), h); ctx.clip(); ctx.strokeStyle = BAD;
      for (let k = -h; k < w; k += 8) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); ctx.stroke(); } ctx.restore();
    }
    ctx.fillStyle = FG; ctx.fillRect(x + w * Math.min(1, Math.max(0, v)) - 2, y - 4, 4, h + 8);
    if (label) { ctx.font = '14px system-ui'; ctx.fillText(label, x, y - 6); }
  };
  const text = (t, x, y, size = 16, c = FG) => { ctx.fillStyle = c; ctx.font = `${size}px system-ui`; ctx.fillText(t, x, y); };
  const prop = (n, x, y, s) => { if (img[n]) ctx.drawImage(img[n], x - s / 2, y - s / 2, s, s); return !!img[n]; };

  const draw = {
    fishing(st) {
      ctx.fillStyle = 'rgba(30,70,110,.55)'; ctx.fillRect(0, H * 0.45, W, H * 0.55);
      if (st.arc) { ctx.strokeStyle = DIM; ctx.setLineDash([6, 6]); ctx.beginPath(); st.arc.forEach((p, i) => { const X = 40 + p.x * 26, Y = H * 0.45 - p.y * 12; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); ctx.setLineDash([]); bar(40, 40, 240, 16, st.power, null, `距離 ${st.aimDistance.toFixed(1)} m`); }
      const bx = 40 + Math.min(st.distance, 22) * 26, by = H * 0.47 + (reduced ? 0 : st.bobber * 18) + (st.biting ? 10 : 0);
      if (game.phase !== 'cast' && game.phase !== 'ready') {
        ctx.strokeStyle = DIM; ctx.beginPath(); ctx.moveTo(20, 40); ctx.lineTo(bx, by); ctx.stroke();
        if (!prop('bobber', bx, by, 40)) { ctx.fillStyle = st.biting ? BAD : OK; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill(); }
        if (st.biting) text('！咬鉤', bx - 20, by - 26, 20, BAD);
      }
      if (game.phase === 'fight') {
        prop('fish-shadow', bx, H * 0.75, 90);
        bar(40, 40, 300, 18, st.tension / (st.maxTension * 1.15), [0.2, 0.74], `張力 ${Math.round(st.tension * 100)}`, 0.74);
        bar(40, 90, 300, 10, st.stamina, null, `魚體力 ${Math.round(st.stamina * 100)}%`);
        text(`距離 ${st.distance.toFixed(1)} m　${{ rest: '休息', swim: '游動', dart: '猛衝', run: '逃竄' }[st.mode]}`, 360, 54);
      }
    },
    herbs(st) {
      if (st.plants) for (const p of st.plants) {
        const X = p.x * W, Y = p.y * H;
        const ic = p.variant === 2 ? null : icon(p.variant === 0 ? st.herb.id : `${st.herb.id}_lookalike`);
        if (ic) { ctx.drawImage(ic, X - 32, Y - 40, 64, 64); continue; }
        ctx.strokeStyle = p.variant === 2 ? '#7a9' : '#9d6'; ctx.lineWidth = 3;
        for (let k = -2; k <= 2; k += 1) { ctx.beginPath(); ctx.moveTo(X, Y + 20); const tipX = X + k * 9, tipY = Y - 18 + Math.abs(k) * 3; ctx.lineTo(tipX, tipY);
          if (p.variant === 0) ctx.lineTo(tipX + 7, tipY); else if (p.variant === 1) ctx.lineTo(tipX + 3, tipY + 7); ctx.stroke(); }
        if (p.variant !== 2) { ctx.fillStyle = p.variant === 0 ? '#f4e9c8' : '#e9e2d0'; ctx.beginPath(); ctx.arc(X, Y - 20, 4, 0, 7); ctx.fill(); }
      } else {
        ctx.fillStyle = '#5a3d25'; ctx.fillRect(0, H * 0.55, W, H * 0.45);
        ctx.fillStyle = `rgba(120,85,50,${st.soil})`; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.6, 110, 40, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#9d6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W / 2, H * 0.6); ctx.lineTo(W / 2, H * 0.25); ctx.stroke();
        st.branches.forEach((br, i) => { const a = br.angle * Math.PI / 180, L = 70 + i * 15; ctx.strokeStyle = br.snapped ? BAD : i === st.branch?.index ? FG : '#d9c39a';
          ctx.setLineDash(br.snapped ? [4, 4] : []); ctx.beginPath(); ctx.moveTo(W / 2, H * 0.6); ctx.lineTo(W / 2 - Math.sin(a) * L, H * 0.6 + Math.cos(a) * L); ctx.stroke(); ctx.setLineDash([]); });
        if (game.phase === 'extract') {
          const a = st.pullAngle * Math.PI / 180; ctx.strokeStyle = OK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, H * 0.6); ctx.lineTo(W / 2 + Math.sin(a) * 90, H * 0.6 - Math.cos(a) * 90); ctx.stroke();
          bar(40, 40, 260, 18, st.pressure, st.band, `施力（綠區）　根 ${st.branch ? st.branch.index + 1 : '-'} / ${st.branches.length}`, st.band[1]);
        }
        if (game.phase === 'clear') bar(40, 40, 260, 14, 1 - st.soil, null, '撥土');
      }
      text(`${st.herb.name}　${st.herb.feature || ''}`, 20, H - 16, 15);
    },
    alchemy(st) {
      const c = st.color; ctx.fillStyle = '#2b2b30'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.62, 120, 70, 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.58, 100, 34, 0, 0, 7); ctx.fill();
      const tgt = o.targetColor || null; if (tgt) { ctx.fillStyle = `rgb(${tgt.join(',')})`; ctx.fillRect(W - 70, 20, 50, 30); text('目標色', W - 72, 66, 13); }
      if (!reduced) for (let k = 0; k < st.bubbles * 8; k += 1) { ctx.strokeStyle = DIM; ctx.beginPath(); ctx.arc(W / 2 - 80 + ((k * 37 + game.state.time * 60) % 160), H * 0.56, 4, 0, 7); ctx.stroke(); }
      if (st.grinding) { prop('mortar', W / 2, H * 0.3, 90); bar(40, 40, 260, 16, st.grinding.fineness, [st.grinding.target - 0.08, st.grinding.target + 0.08], `研磨 ${o.names?.[st.grinding.id] || st.grinding.id} 細度`); }
      else { const lo = 10, hi = 90, f = (t) => (t - lo) / (hi - lo); bar(40, 40, 260, 16, f(st.temp), [f(st.band[0]), f(st.band[1])], `溫度 ${st.temp.toFixed(0)}°C`, f(st.band[1] + 8));
        text(`攪拌 ↻${st.stirs.cw} ↺${st.stirs.ccw}　已投入 ${st.added.length}/${st.recipe.order.length}`, 40, 90, 14); }
    },
    mining(st) {
      const cx = W / 2, cy = H / 2, R = 110; ctx.fillStyle = '#6d6a66'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      for (const c of st.cracks) if (c.found) { const a = (c.angle - 90) * Math.PI / 180; ctx.strokeStyle = OK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke(); }
      ctx.fillStyle = FG; ctx.beginPath(); ctx.moveTo(cx - 10, cy - R - 22); ctx.lineTo(cx + 10, cy - R - 22); ctx.lineTo(cx, cy - R - 4); ctx.fill();
      prop('pickaxe', cx + 140, cy - 80, 80);
      bar(40, H - 40, 240, 14, st.power, st.powerBand, '力道', st.powerBand[1]);
      text(`純度 ${Math.round(st.purity * 100)}%　進度 ${Math.round(st.progress * 100)}%`, 340, H - 30);
    },
    smithing(st) {
      const g = st.glowRgb; ctx.fillStyle = `rgb(${g.join(',')})`; ctx.fillRect(W / 2 - 120, H * 0.5, 240, 30);
      prop('hammer', W / 2 + 160, H * 0.4, 90);
      const f = (t) => t / 1400; bar(40, 40, 300, 16, f(st.temp), [f(st.work[0]), f(st.work[1])], `${st.temp}°C　${st.glow}（目標 ${st.recipe.glow}）`, f(st.work[1] + 250));
      if (st.next) text(`下一擊：${st.next.spot}・${st.next.force === 'heavy' ? '重' : '輕'}　(${st.done + 1}/${st.total})`, 40, 100, 18);
      if (game.phase === 'quench') text(`淬火區 ${st.quenchBand[0]}–${st.quenchBand[1]}°C`, 40, 100, 18);
      if (st.holding) bar(40, H - 40, 200, 10, st.charge, [0.5, 1], '舉錘（過綠線為重敲）');
    },
    cooking(st) {
      prop('pot', W / 2, H * 0.6, 160) || (ctx.fillStyle = '#333', ctx.fillRect(W / 2 - 90, H * 0.55, 180, 60));
      bar(40, 40, 260, 16, st.heat, st.band, `火力`, st.band[1] + 0.1);
      const at = st.step?.at; bar(40, 90, 260, 12, st.doneness / 1.2, at !== undefined ? [(at - st.window) / 1.2, (at + st.window) / 1.2] : null, `熟度 ${Math.round(st.doneness * 100)}%`, 1 / 1.2);
      if (st.step) text(`步驟 ${st.step.index + 1}/${st.steps}：${PHASE[st.step.do]}${st.step.do === 'heat' ? `（${{ low: '小火', mid: '中火', high: '大火' }[st.step.band]} ${st.inBand.toFixed(1)}/${st.step.secs}s）` : ''}${st.step.do === 'chop' ? `（${st.chops}/${st.step.count}）` : ''}`, 320, 54);
    },
    woodcutting(st) {
      ctx.fillStyle = '#3b5a2e'; ctx.fillRect(0, H * 0.82, W, H * 0.18);
      const ang = st.fall ? st.fall.dir * Math.min(90, st.fall.t * st.fall.t * 30) : st.sway;
      const bx = W / 2, by = H * 0.82, a = ang * Math.PI / 180;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
      ctx.fillStyle = '#7a5532'; ctx.fillRect(-14, -170, 28, 170);
      ctx.fillStyle = '#2f6b3a'; ctx.beginPath(); ctx.moveTo(0, -270); ctx.lineTo(-70, -120); ctx.lineTo(70, -120); ctx.fill();
      if (st.side) { ctx.fillStyle = '#e9d3a8'; ctx.beginPath(); ctx.moveTo(st.side * 14, -40); ctx.lineTo(st.side * (14 - 28 * st.notch), -30); ctx.lineTo(st.side * 14, -20); ctx.fill();
        if (st.back > 0) { ctx.strokeStyle = '#e9d3a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-st.side * 14, -34); ctx.lineTo(-st.side * (14 - 28 * st.back), -34); ctx.stroke(); } }
      ctx.restore();
      text(`傾向 ${st.lean > 0 ? '右' : '左'} ${Math.abs(st.lean)}°`, 30, 40);
      if (game.phase === 'notch') { bar(30, 60, 220, 14, st.power, st.powerBand, '力道', st.powerBand[1]); bar(30, 100, 220, 12, st.notch / 0.6, st.notchBand.map((x) => x / 0.6), '缺口深度', st.notchBand[1] / 0.6); }
      if (game.phase === 'back') bar(30, 60, 220, 14, 1 - st.hinge, [0.8, 0.95], `鉸鏈剩 ${Math.round(st.hinge * 100)}%`, 0.95);
    },
    bugs(st) {
      const X = st.pos.x * W, Y = st.pos.y * H;
      if (!prop('butterfly-orange', X, Y, st.resting ? 50 : 60)) { ctx.fillStyle = BAD; ctx.beginPath(); ctx.arc(X, Y, 10, 0, 7); ctx.fill(); }
      if (st.resting) text('停', X + 22, Y - 16, 14, OK);
      if (game.phase === 'swing') { ctx.strokeStyle = DIM; ctx.beginPath(); ctx.arc(X, Y, st.radius * W, 0, 7); ctx.stroke(); }
      bar(40, 30, 200, 12, 1 - st.distance, [0.75, 1], '距離');
      bar(300, 30, 200, 12, st.alert, null, '警覺', 0.7);
    },
  };

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    game.step(dt);
    const st = game.state;
    ctx.save();
    if (shake > 0) { shake -= dt; ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6); }
    ctx.clearRect(0, 0, W, H);
    if (img[BG[game.type]]) { ctx.globalAlpha = 0.55; ctx.drawImage(img[BG[game.type]], 0, 0, W, H); ctx.globalAlpha = 1; }
    draw[game.type]?.(st);
    const res = game.result();
    if (res.status === 'success' || res.status === 'skipped') { const ic = icon(res.item); if (ic) ctx.drawImage(ic, W / 2 - 64, H / 2 - 64, 128, 128); }
    text(PHASE[game.phase] || game.phase, W - 120, H - 16, 20, game.phase === 'bite' ? BAD : FG);
    ctx.restore();
    const r = game.result();
    const hint = game.hints()[0] || '';
    msg.textContent = r.status === 'playing' ? [note, hint].filter(Boolean).join('　／　')
      : `${r.status === 'success' || r.status === 'skipped' ? '成功' : '失敗'}　${r.name || ''}${r.size ? ` ${r.size}cm` : ''}${r.quality ? `　品質：${QUALITY[r.quality]}` : ''}${r.reason ? `（${r.reason}）` : ''}`;
    renderActions(false);
    raf = win.requestAnimationFrame(frame);
  }
  renderActions(true);
  raf = win.requestAnimationFrame(frame);
  return { el, destroy() { win.cancelAnimationFrame(raf); unsub(); win.removeEventListener('keydown', onKey); win.removeEventListener('keyup', onKey); el.remove(); } };
}
