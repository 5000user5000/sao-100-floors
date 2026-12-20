// 面板的擬真場景（釣魚、採藥、煉金、採礦）：只負責畫面與粒子，不改規則。
// panel.js 內部使用；畫面座標固定 640×360。所有動態都以 reduced（減少動態）收斂成靜態。

const OK = '#3d9df2', BAD = '#f28c28', FG = '#eef4ff';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;

export function createScenes({ ctx, W, H, img, icon, reduced, o, game, bar, text, prop }) {
  let T = 0;
  const fx = [];
  const add = (p) => { if (!reduced || p.keep) fx.push({ vx: 0, vy: 0, g: 0, r: 3, c: FG, kind: 'dot', ...p, max: p.life }); };
  const burst = (x, y, n, c, sp = 120, kind = 'dot', g = 300, life = 0.6) => {
    for (let i = 0; i < n; i += 1) { const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.5, g, life: life * (0.6 + Math.random() * 0.6), c, kind, r: 1.5 + Math.random() * 2.5 }); }
  };
  const ring = (x, y, r0, c = 'rgba(255,255,255,.7)', life = 1.2, flat = 0.32) => add({ x, y, r: r0, grow: 40, life, c, kind: 'ring', flat });
  const pointer = { x: -1, y: -1, tap: null };
  const nameOf = (id) => o.names?.[id] || id;
  const hud = (h = 112) => { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(4,10,20,.62)'); g.addColorStop(1, 'rgba(4,10,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, h); };

  // ---------- 釣魚 ----------
  const F = { cast: null, lat: 0, side: 1, snapped: false, landed: false, ringIn: 0, wakeIn: 0, float: null, shown: 0 };
  const water = (d, lat = 0) => { const k = clamp(d / 22); return { x: 250 + k * 330 + lat * (1 - k * 0.45), y: 305 - k * 180, s: 1 - k * 0.5 }; };
  const BUTT = { x: 36, y: 352 };
  const rodTip = (phi) => ({ x: BUTT.x + Math.sin(phi) * 200, y: BUTT.y - Math.cos(phi) * 200 });

  function drawBank() {
    ctx.save();
    const g = ctx.createLinearGradient(0, 240, 0, H); g.addColorStop(0, '#3f5d2c'); g.addColorStop(1, '#2a2416');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 262); ctx.quadraticCurveTo(70, 238, 140, 280); ctx.quadraticCurveTo(190, 312, 236, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6f9a45'; ctx.lineWidth = 2;
    for (let i = 0; i < 16; i += 1) { const x = 6 + i * 12, y = 262 + Math.abs(Math.sin(i * 1.7)) * 26 + (i > 10 ? (i - 10) * 6 : 0); const sw = reduced ? 0 : Math.sin(T * 1.6 + i) * 3; ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.quadraticCurveTo(x + 2, y - 6, x + 4 + sw, y - 16 - (i % 3) * 5); ctx.stroke(); }
    ctx.restore();
  }
  function drawRod(phi, bend, toward) {
    const tip0 = rodTip(phi);
    const tip = { x: tip0.x + toward.x * bend * 55, y: tip0.y + toward.y * bend * 55 + bend * 25 };
    const mid = { x: lerp(BUTT.x, tip0.x, 0.55), y: lerp(BUTT.y, tip0.y, 0.55) };
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(BUTT.x, BUTT.y); ctx.lineTo(lerp(BUTT.x, tip0.x, 0.25), lerp(BUTT.y, tip0.y, 0.25)); ctx.stroke();
    ctx.strokeStyle = '#c99a5b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(BUTT.x, BUTT.y); ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y); ctx.stroke();
    ctx.fillStyle = '#d8d8d8'; ctx.beginPath(); ctx.arc(lerp(BUTT.x, tip0.x, 0.2) + 6, lerp(BUTT.y, tip0.y, 0.2), 6, 0, 7); ctx.fill(); // 捲線器
    ctx.restore();
    return tip;
  }
  function drawLine(a, b, sag, t, jitter) {
    ctx.save();
    ctx.strokeStyle = t > 0.85 ? BAD : t > 0.55 ? OK : 'rgba(238,244,255,.85)'; ctx.lineWidth = 1.2 + t * 2;
    if (t > 0.85) ctx.setLineDash([10, 3]); // 危險時線改虛線，色盲也看得出
    const jx = jitter ? (Math.random() - 0.5) * 3 : 0;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 + jx, Math.max(a.y, b.y) + sag, b.x, b.y); ctx.stroke(); ctx.restore();
  }
  function drawFloat(x, y, s, sink) {
    const sz = 34 * s;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - sz, y - sz * 2, sz * 2, sz * 2 + 2); ctx.clip(); // 水面以下不畫
    const yy = y - sz * 0.35 + sink * sz * 0.7;
    if (!prop('bobber', x, yy, sz)) { ctx.fillStyle = '#e0453a'; ctx.beginPath(); ctx.arc(x, yy, sz * 0.25, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, yy, sz * 0.25, 0, Math.PI); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 1, sz * 0.32, sz * 0.1, 0, 0, 7); ctx.stroke();
  }
  function fishing(st, dt) {
    const ph = game.phase;
    drawBank();
    const t = st.maxTension ? st.tension / st.maxTension : 0;
    // 魚往側邊拉：依動作決定偏移，猛衝與逃竄會換邊
    const latGoal = ph === 'fight' ? F.side * ({ rest: 15, swim: 55, run: 110, dart: 150 }[st.mode] ?? 40) + (reduced ? 0 : Math.sin(T * 1.3) * 18) : 0;
    F.lat += (latGoal - F.lat) * clamp(dt * (st.mode === 'dart' ? 3 : 1.2));
    let phi = 0.5, bend = 0;
    if (ph === 'cast') phi = 0.5 - st.power * 1.25;
    else if (ph !== 'ready') phi = 0.95;
    const fp = water(st.distance, F.lat);
    let floatPos = { x: fp.x, y: fp.y, s: fp.s };
    if (ph === 'fight') bend = clamp(t * 1.1);
    const toward = (() => { const tip = rodTip(phi); const dx = fp.x - tip.x, dy = fp.y - tip.y, L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L }; })();
    // 拋出動畫
    if (F.cast) {
      F.cast.t += dt; const k = clamp(F.cast.t / F.cast.dur);
      const a = F.cast.from, b = water(F.cast.d);
      floatPos = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 120, s: lerp(1, b.s, k) };
      if (k >= 1) { F.cast = null; ring(b.x, b.y, 4, 'rgba(255,255,255,.85)', 1.3); ring(b.x, b.y, 2, 'rgba(255,255,255,.6)', 1.8); burst(b.x, b.y, 10, 'rgba(220,240,255,.9)', 90); }
    }
    const tip = drawRod(phi, bend, toward);
    if (ph === 'cast' && st.arc) { // 預覽弧線與落點
      const land = water(st.aimDistance);
      ctx.save(); ctx.strokeStyle = 'rgba(238,244,255,.55)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 16; i += 1) { const k = i / 16; const x = lerp(tip.x, land.x, k), y = lerp(tip.y, land.y, k) - Math.sin(k * Math.PI) * 120 * Math.max(0.3, st.power); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = OK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(land.x, land.y, 18 * land.s, 6 * land.s, 0, 0, 7); ctx.stroke(); ctx.restore();
    }
    const inWater = ph !== 'ready' && ph !== 'cast' && !F.cast && !F.landed;
    if (ph === 'fight' || (game.done && F.shown)) { // 水下魚影，朝拉的方向
      const dir = Math.atan2(4, F.side * (st.mode === 'rest' ? 0.3 : 1));
      if (!F.landed && !F.snapped) {
        ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(fp.x + F.side * 10, fp.y + 16 * fp.s); ctx.rotate(dir - Math.PI / 2);
        if (!prop('fish-shadow', 0, 0, 90 * fp.s)) { ctx.fillStyle = '#0b2232'; ctx.beginPath(); ctx.ellipse(0, 0, 34 * fp.s, 12 * fp.s, 0, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      F.shown = 1;
    }
    if (F.snapped) { // 斷線：線從竿尖垂下，浮標漂走
      ctx.strokeStyle = 'rgba(238,244,255,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(tip.x + 30, tip.y + 60, tip.x + 10 + Math.sin(T * 2) * 6, tip.y + 110); ctx.stroke();
      drawFloat(fp.x + 30 + T * 2 % 40, fp.y, fp.s, 0);
    } else if (ph !== 'ready' && ph !== 'cast') {
      let sink = 0;
      if (inWater) {
        if (ph === 'bite') sink = 1;
        else if (ph === 'wait') sink = clamp(st.bobber * 2.5) * 0.6 + (reduced ? 0 : Math.sin(T * 2.3) * 0.08);
        else if (ph === 'fight') sink = 0.5 + t * 0.5;
        F.ringIn -= dt;
        if (F.ringIn <= 0 && ph === 'wait') { ring(fp.x, fp.y, 6 * fp.s, 'rgba(255,255,255,.45)', 1.6); F.ringIn = 1.8; }
        if (ph === 'fight') {
          F.wakeIn -= dt;
          if (F.wakeIn <= 0 && (st.mode === 'dart' || st.mode === 'run')) { burst(fp.x + F.side * 14, fp.y, 4, 'rgba(225,245,255,.9)', 70, 'dot', 260, 0.45); ring(fp.x, fp.y, 6, 'rgba(255,255,255,.5)', 0.8); F.wakeIn = 0.18; }
          else if (F.wakeIn <= 0) { ring(fp.x, fp.y, 5, 'rgba(255,255,255,.35)', 0.9); F.wakeIn = 0.6; }
        }
      }
      const sag = ph === 'fight' ? (1 - t) * 40 : F.cast ? 0 : 26;
      drawLine(tip, floatPos, sag, ph === 'fight' ? t : 0, ph === 'fight' && t > 0.8 && !reduced);
      if (!F.landed) drawFloat(floatPos.x, floatPos.y, floatPos.s, sink);
      if (ph === 'bite') text('！', floatPos.x - 6, floatPos.y - 34, 30, BAD);
    }
    hud(ph === 'fight' ? 120 : 76);
    if (ph === 'ready') text('按住蓄力，放手拋竿', 40, 52, 18);
    if (ph === 'cast') bar(40, 40, 240, 16, st.power, null, `拋竿距離 ${st.aimDistance.toFixed(1)} m`);
    if (ph === 'wait' || ph === 'bite') text(`浮標距離 ${st.distance.toFixed(1)} m`, 40, 40, 15);
    if (ph === 'fight') {
      bar(40, 40, 300, 18, st.tension / (st.maxTension * 1.15), [0.2, 0.74], `線張力 ${Math.round(t * 100)}%${t > 0.85 ? '　危險！放線' : ''}`, 0.74);
      bar(40, 92, 300, 10, st.stamina, null, `魚的體力 ${Math.round(st.stamina * 100)}%`);
      text(`${st.distance.toFixed(1)} m　${{ rest: '魚在休息 → 收線', swim: '游動中', dart: `猛衝向${F.side > 0 ? '右' : '左'}！`, run: `往${F.side > 0 ? '右' : '左'}逃竄` }[st.mode] || ''}`, 360, 54, 16, st.mode === 'dart' ? BAD : FG);
    }
  }

  // ---------- 採藥 ----------
  const Hb = { part: [], wrong: {}, clods: 0, base: { x: W / 2, y: H * 0.55 } };
  function grassTuft(X, Y, part, seed, n = 9) {
    ctx.save(); ctx.lineCap = 'round';
    for (let k = 0; k < n; k += 1) {
      const off = (k - (n - 1) / 2) * 7, h = 38 + ((seed * 31 + k * 17) % 18), side = off === 0 ? 1 : Math.sign(off);
      const sway = reduced ? 0 : Math.sin(T * 1.8 + seed + k) * 3;
      const lean = side * part * 30 + off * 0.3 + sway;
      ctx.strokeStyle = k % 2 ? '#5f8f3a' : '#7bab4a'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(X + off, Y + 26); ctx.quadraticCurveTo(X + off + lean * 0.4, Y + 26 - h * 0.6, X + off + lean + side * part * 12, Y + 26 - h); ctx.stroke();
    }
    ctx.restore();
  }
  function herbs(st, dt) {
    const ph = game.phase;
    if (st.plants) {
      st.plants.forEach((p, i) => {
        const X = p.x * W, Y = p.y * H;
        const near = pointer.x >= 0 ? clamp(1 - Math.hypot(pointer.x - p.x, (pointer.y - p.y) * H / W) / 0.09) : 0;
        Hb.part[i] = lerp(Hb.part[i] || 0, Math.max(near, pointer.tap === i ? 1 : 0), clamp(dt * 8));
        const part = Hb.part[i];
        const ic = p.variant === 2 ? null : icon(p.variant === 0 ? st.herb.id : `${st.herb.id}_lookalike`);
        ctx.fillStyle = 'rgba(40,25,10,.35)'; ctx.beginPath(); ctx.ellipse(X, Y + 26, 30, 8, 0, 0, 7); ctx.fill();
        if (ic) ctx.drawImage(ic, X - 32, Y - 40, 64, 64);
        else { // 雜草或無圖：向量葉形
          ctx.strokeStyle = p.variant === 2 ? '#7a9' : '#9d6'; ctx.lineWidth = 3;
          for (let k = -2; k <= 2; k += 1) { ctx.beginPath(); ctx.moveTo(X, Y + 20); const tx = X + k * 9, ty = Y - 18 + Math.abs(k) * 3; ctx.lineTo(tx, ty); if (p.variant === 0) ctx.lineTo(tx + 7, ty); else if (p.variant === 1) ctx.lineTo(tx + 3, ty + 7); ctx.stroke(); }
        }
        grassTuft(X, Y, part, i * 7 + 3, 9);
        if (Hb.wrong[i]) { ctx.strokeStyle = BAD; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X - 14, Y - 26); ctx.lineTo(X + 14, Y + 2); ctx.moveTo(X + 14, Y - 26); ctx.lineTo(X - 14, Y + 2); ctx.stroke(); }
      });
      // 圖鑑卡：對照葉形
      hud(60); text('撥開草叢，找出和圖鑑相同的葉形', 92, 30, 16);
      const cx = 6, cy = 44; ctx.fillStyle = 'rgba(244,233,200,.92)'; ctx.fillRect(cx, cy, 74, 98); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2; ctx.strokeRect(cx, cy, 74, 98);
      const ref = icon(st.herb.id); if (ref) ctx.drawImage(ref, cx + 7, cy + 18, 60, 60);
      text('圖鑑', cx + 5, cy + 15, 12, '#4a3518'); text(st.herb.name.slice(0, 5), cx + 5, cy + 92, 13, '#2a1d0c');
    } else {
      const B = Hb.base;
      if (ph === 'clear' || ph === 'tool') {
        const X = W / 2, Y = H * 0.5;
        ctx.fillStyle = 'rgba(40,25,10,.4)'; ctx.beginPath(); ctx.ellipse(X, Y + 40, 120, 34, 0, 0, 7); ctx.fill();
        // 根頭（土撥開後露出）
        ctx.fillStyle = '#d9c39a'; ctx.beginPath(); ctx.ellipse(X, Y + 36, 22, 12, 0, 0, 7); ctx.fill();
        for (let k = 0; k < Math.round(st.scuff * 10 || 0); k += 1) { ctx.strokeStyle = BAD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X - 14 + k * 3, Y + 30); ctx.lineTo(X - 10 + k * 3, Y + 42); ctx.stroke(); }
        // 覆土，隨撥土變薄
        ctx.fillStyle = `rgba(104,70,40,${0.15 + 0.85 * st.soil})`; ctx.beginPath(); ctx.ellipse(X, Y + 36, 40 + 70 * st.soil, 16 + 20 * st.soil, 0, 0, 7); ctx.fill();
        const ic = icon(st.herb.id); if (ic) ctx.drawImage(ic, X - 60, Y - 110, 120, 120); else grassTuft(X, Y - 20, 0, 1, 5);
        if (st.holding && ph === 'clear' && st.soil > 0) { Hb.clods -= dt; if (Hb.clods <= 0) { burst(X + (Math.random() - 0.5) * 60, Y + 36, 3, '#7a5230', 140, 'chip', 500, 0.7); Hb.clods = 0.06; } }
        hud(70);
        if (ph === 'clear') bar(40, 40, 260, 14, 1 - st.soil, [0.9, 1], `撥土 ${Math.round((1 - st.soil) * 100)}%　土清乾淨就放手`, 1);
        else text('根頭露出來了，選擇適合的工具', 40, 44, 17);
      } else {
        // 側面剖面：土層裡的根
        const g = ctx.createLinearGradient(0, B.y, 0, H); g.addColorStop(0, '#6b4628'); g.addColorStop(1, '#2f1e10');
        ctx.fillStyle = g; ctx.fillRect(0, B.y, W, H - B.y);
        ctx.fillStyle = '#4f7a2e'; ctx.fillRect(0, B.y - 6, W, 8);
        for (let k = 0; k < 18; k += 1) { ctx.fillStyle = 'rgba(160,140,120,.5)'; ctx.beginPath(); ctx.ellipse((k * 97) % W, B.y + 30 + (k * 53) % (H - B.y - 30), 5, 3, 0, 0, 7); ctx.fill(); }
        const ic = icon(st.herb.id); if (ic) ctx.drawImage(ic, B.x - 50, B.y - 98, 100, 100);
        st.branches.forEach((br, i) => {
          const a = br.angle * Math.PI / 180, L = 120 + i * 18; const dx = -Math.sin(a), dy = Math.cos(a);
          const cur = st.branch && i === st.branch.index;
          const strain = cur ? clamp((st.pressure - (st.band[1] - 0.12)) / 0.12) : 0;
          const wig = cur && !reduced ? Math.sin(T * 40) * strain * 3 : 0;
          const end = { x: B.x + dx * L, y: B.y + dy * L };
          // 已鬆開的部分：周圍土變暗（空隙）
          if (br.progress > 0 && !br.snapped) { ctx.strokeStyle = 'rgba(20,10,4,.55)'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x + dx * L * br.progress, B.y + dy * L * br.progress); ctx.stroke(); }
          ctx.lineCap = 'round';
          if (br.snapped) {
            ctx.strokeStyle = '#d9c39a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x + dx * L * 0.45, B.y + dy * L * 0.45); ctx.stroke();
            ctx.strokeStyle = 'rgba(217,195,154,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(B.x + dx * L * 0.55, B.y + dy * L * 0.55); ctx.lineTo(end.x, end.y); ctx.stroke();
            ctx.strokeStyle = BAD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(B.x + dx * L * 0.5 - 6, B.y + dy * L * 0.5 - 6); ctx.lineTo(B.x + dx * L * 0.5 + 6, B.y + dy * L * 0.5 + 6); ctx.stroke();
          } else {
            for (let s = 0; s < 3; s += 1) { // 由粗到細的主根
              const k0 = s / 3, k1 = (s + 1) / 3; ctx.strokeStyle = k1 <= br.progress + 0.01 ? '#f3e2bb' : '#cdb183'; ctx.lineWidth = 8 - s * 2.4;
              ctx.beginPath(); ctx.moveTo(B.x + dx * L * k0 + wig, B.y + dy * L * k0); ctx.lineTo(B.x + dx * L * k1 - wig, B.y + dy * L * k1); ctx.stroke();
            }
            ctx.strokeStyle = '#b89a6a'; ctx.lineWidth = 1.5; // 鬚根
            for (let s = 1; s <= 3; s += 1) { const px = B.x + dx * L * s / 4, py = B.y + dy * L * s / 4; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dy * 14 * (s % 2 ? 1 : -1), py - dx * 14 * (s % 2 ? 1 : -1) + 6); ctx.stroke(); }
            if (cur) { ctx.strokeStyle = strain > 0.3 ? BAD : FG; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(end.x, end.y, 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
          }
        });
        if (ph === 'extract' && st.branch) {
          const br = st.branches[st.branch.index]; const mis = Math.abs(st.pullAngle - br.angle);
          const a = st.pullAngle * Math.PI / 180, len = 50 + st.pressure * 90; const aligned = mis <= 20;
          ctx.strokeStyle = aligned ? OK : BAD; ctx.lineWidth = 5; ctx.lineCap = 'round';
          const ex = B.x + Math.sin(a) * len, ey = B.y - Math.cos(a) * len;
          ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.beginPath(); ctx.arc(ex, ey, 9, 0, 7); ctx.fillStyle = aligned ? OK : BAD; ctx.fill();
          text(aligned ? '順著根向' : '方向偏了，拖曳對準', ex + 12, ey, 14, aligned ? OK : BAD);
        }
        hud(80);
        if (ph === 'extract') bar(40, 40, 260, 18, st.pressure, st.band, `施力　根 ${st.branch ? st.branch.index + 1 : '-'} / ${st.branches.length}　完整 ${Math.round(st.intact * 100)}%`, st.band[1]);
      }
    }
    text(`${st.herb.name}　${st.herb.feature || ''}`, 20, H - 16, 15);
  }

  // ---------- 煉金 ----------
  const A = { pestle: 0, pestleGoal: 0, color: null, stir: 0, stirGoal: 0, drops: [], bubbleIn: 0 };
  function cauldron(X, Y, c, st) {
    // 火
    const heat = clamp((st.temp - 15) / 70);
    for (let k = 0; k < 7; k += 1) {
      const fl = reduced ? 1 : 0.75 + Math.random() * 0.5; const h = (14 + heat * 46 + (st.holding ? 14 : 0)) * fl;
      const x = X - 60 + k * 20; ctx.fillStyle = `rgba(255,${120 + k * 12},40,.85)`; ctx.beginPath(); ctx.moveTo(x - 9, Y + 92); ctx.quadraticCurveTo(x, Y + 92 - h * 1.3, x + 9, Y + 92); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,150,.8)'; ctx.beginPath(); ctx.moveTo(x - 4, Y + 92); ctx.quadraticCurveTo(x, Y + 92 - h * 0.7, x + 4, Y + 92); ctx.fill();
    }
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(X - 80, Y + 90, 160, 10);
    // 鍋身
    const g = ctx.createLinearGradient(X - 120, 0, X + 120, 0); g.addColorStop(0, '#1d1d22'); g.addColorStop(0.45, '#4a4a55'); g.addColorStop(1, '#16161a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - 118, Y - 10); ctx.bezierCurveTo(X - 125, Y + 95, X + 125, Y + 95, X + 118, Y - 10); ctx.closePath(); ctx.fill();
    // 液面
    ctx.fillStyle = rgb(c); ctx.beginPath(); ctx.ellipse(X, Y - 10, 108, 30, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(X, Y - 10, 108, 30, 0, 0, 7); ctx.clip();
    ctx.strokeStyle = rgb(c.map((v) => Math.min(255, v + 60)), 0.7); ctx.lineWidth = 3;
    for (let k = 0; k < 3; k += 1) { const r = 25 + k * 26; const a0 = A.stir * (1 + k * 0.2) + k * 2; ctx.beginPath(); ctx.ellipse(X, Y - 10, r, r * 0.28, 0, a0, a0 + 1.8); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#5a5a66'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(X, Y - 10, 114, 32, 0, 0, 7); ctx.stroke();
    // 攪拌棒
    const sx = X + Math.cos(A.stir) * 60, sy = Y - 10 + Math.sin(A.stir) * 16;
    ctx.strokeStyle = '#a77a4a'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 30, sy - 110); ctx.stroke();
    // 冒泡
    A.bubbleIn -= 1 / 60;
    if (A.bubbleIn <= 0 && st.bubbles > 0.05) { add({ x: X + (Math.random() - 0.5) * 170, y: Y - 10 + (Math.random() - 0.5) * 30, vy: -20, life: 0.6, c: rgb(c.map((v) => Math.min(255, v + 80)), 0.9), kind: 'bubble', r: 3 + st.bubbles * 5 }); A.bubbleIn = 0.35 / (0.3 + st.bubbles); }
    if (st.temp > st.band[1] + 8) { ctx.fillStyle = rgb([240, 230, 210], 0.6); for (let k = 0; k < 6; k += 1) { ctx.beginPath(); ctx.arc(X - 90 + k * 36, Y - 34 + Math.sin(T * 5 + k) * 3, 14, 0, 7); ctx.fill(); } }
  }
  function alchemy(st, dt) {
    const tgt = o.targetColor || null;
    hud(118);
    if (st.grinding) {
      A.pestle = lerp(A.pestle, A.pestleGoal, clamp(dt * 10));
      const X = W / 2, Y = H * 0.62, f = st.grinding.fineness;
      const jolt = reduced ? 0 : Math.sin((A.pestleGoal - A.pestle) * 6) * (A.pestleGoal - A.pestle) * 4; // 每研一下缽身晃動
      const hasArt = prop('mortar', X + jolt, Y, 230);
      if (!hasArt) { ctx.fillStyle = '#7a7a72'; ctx.beginPath(); ctx.ellipse(X, Y, 110, 60, 0, 0, Math.PI); ctx.fill(); }
      const ic = icon(st.grinding.id);
      ctx.fillStyle = 'rgba(190,200,140,.9)'; ctx.beginPath(); ctx.ellipse(X, Y - 18, 24 + f * 50, 6 + f * 12, 0, 0, 7); ctx.fill(); // 粉堆
      if (ic) { const s = 80 * (1 - f * 0.7); ctx.globalAlpha = 1 - f * 0.6; ctx.drawImage(ic, X - s / 2, Y - 30 - s / 2, s, s); ctx.globalAlpha = 1; }
      // 沒有缽的圖時才畫向量杵（圖裡已有杵）
      const a = A.pestle;
      if (!hasArt) { const px = X + Math.cos(a) * 34, py = Y - 22 + Math.sin(a) * 10;
      ctx.strokeStyle = '#8b8b84'; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 70, py - 110); ctx.stroke();
      ctx.strokeStyle = '#a9a9a1'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(px + 6, py - 8); ctx.lineTo(px + 66, py - 104); ctx.stroke();
      }
      bar(40, 40, 260, 16, f, [st.grinding.target - 0.08, st.grinding.target + 0.08], `研磨 ${nameOf(st.grinding.id)}　細度 ${Math.round(f * 100)}%（目標 ${Math.round(st.grinding.target * 100)}%）`);
    } else {
      const c = st.color; A.color = A.color ? A.color.map((v, i) => lerp(v, c[i], clamp(dt * 2.5))) : c.slice();
      A.stir = lerp(A.stir, A.stirGoal, clamp(dt * 4)); if (!reduced) A.stirGoal += (A.stirGoal > A.stir ? 0.004 : -0.004);
      const X = W / 2, Y = H * 0.6;
      cauldron(X, Y, A.color, st);
      for (const d of A.drops) { d.t += dt; const k = clamp(d.t / 0.5); const ic = icon(d.id); const y = lerp(130, Y - 14, k * k); if (ic && k < 1) ctx.drawImage(ic, X - 20 + d.dx, y - 20, 40, 40); if (k >= 1 && !d.splashed) { d.splashed = true; burst(X + d.dx, Y - 14, 12, rgb(A.color), 120); ring(X + d.dx, Y - 12, 6, rgb(A.color.map((v) => Math.min(255, v + 60))), 0.7); } }
      while (A.drops.length && A.drops[0].t > 1) A.drops.shift();
      // 溫度計
      const tx = W - 46, ty = 130, th = 170, lo = 10, hi = 90, f = (v) => clamp((v - lo) / (hi - lo));
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(tx - 10, ty - 6, 20, th + 12);
      ctx.fillStyle = rgb([61, 157, 242], 0.5); ctx.fillRect(tx - 8, ty + th * (1 - f(st.band[1])), 16, th * (f(st.band[1]) - f(st.band[0])));
      ctx.fillStyle = st.temp > st.band[1] ? BAD : '#e85a4f'; ctx.fillRect(tx - 3, ty + th * (1 - f(st.temp)), 6, th * f(st.temp));
      ctx.beginPath(); ctx.arc(tx, ty + th + 8, 9, 0, 7); ctx.fill();
      text(`${st.temp.toFixed(0)}°C`, tx - 22, ty - 12, 14);
      // 投料順序
      const names = st.recipe.orderNames || st.recipe.order.map(nameOf);
      st.recipe.order.forEach((id, i) => {
        const x = 30 + i * 70, y = 14; const done = st.added.includes(id); const ic = icon(id);
        ctx.globalAlpha = done ? 0.4 : 1; if (ic) ctx.drawImage(ic, x, y, 44, 44); else { ctx.fillStyle = '#556'; ctx.fillRect(x, y, 44, 44); }
        ctx.globalAlpha = 1; text(`${i + 1}`, x - 2, y + 12, 13, '#f2b84b'); text(names[i].slice(0, 4), x, y + 60, 12);
        if (done) text('✓', x + 28, y + 40, 20, OK);
      });
      // 顏色對照
      const sx = 30, sy = 92;
      ctx.fillStyle = rgb(A.color); ctx.fillRect(sx, sy, 46, 26); text('現在', sx, sy + 42, 12);
      if (tgt) {
        ctx.fillStyle = rgb(tgt); ctx.fillRect(sx + 56, sy, 46, 26); text('目標色', sx + 56, sy + 42, 12);
        const d = Math.hypot(...tgt.map((v, i) => v - st.color[i])); const near = clamp(1 - d / 160);
        bar(sx + 116, sy + 8, 120, 10, near, [0.85, 1], `接近 ${Math.round(near * 100)}%`);
      }
      text(`攪拌 ↻${st.stirs.cw} ↺${st.stirs.ccw}　目標 ${st.recipe.stir.dir === 'cw' ? '↻' : '↺'}${st.recipe.stir.turns}`, 30, 160, 14);
    }
  }

  // ---------- 採礦 ----------
  const M = { chips: [], raise: 0, swing: 0, split: 0, R: 110 };
  const rockR = (th) => M.R * (1 + 0.08 * Math.sin(3 * th + 1) + 0.05 * Math.sin(7 * th + 2) + 0.03 * Math.sin(13 * th));
  const crackPts = (deg, seed, R) => { const a = (deg - 90) * Math.PI / 180; const pts = []; for (let k = 0; k <= 6; k += 1) { const r = lerp(R * 1.02, R * 0.3, k / 6); const j = k && k < 6 ? Math.sin(seed * 9.1 + k * 2.3) * 0.12 : 0; pts.push([Math.cos(a + j) * r, Math.sin(a + j) * r]); } return pts; };
  function mining(st, dt) {
    const cx = W / 2, cy = H / 2 + 14, rot = st.rotation * Math.PI / 180;
    M.raise = lerp(M.raise, st.power, clamp(dt * 12)); M.swing = Math.max(0, M.swing - dt * 5);
    const split = game.result().status === 'success' ? (M.split = Math.min(1, M.split + dt * 2)) : 0;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + M.R + 6, M.R * 1.1, 16, 0, 0, 7); ctx.fill();
    for (const half of split ? [-1, 1] : [0]) {
      ctx.save(); ctx.translate(cx + half * split * 30, cy + split * 6); ctx.rotate(rot + half * split * 0.15);
      if (half) { ctx.beginPath(); ctx.rect(half < 0 ? -200 : 0, -200, 200, 400); ctx.clip(); }
      ctx.beginPath(); for (let k = 0; k <= 48; k += 1) { const th = k / 48 * Math.PI * 2, r = rockR(th); k ? ctx.lineTo(Math.cos(th) * r, Math.sin(th) * r) : ctx.moveTo(r, 0); } ctx.closePath();
      const g = ctx.createRadialGradient(-30, -40, 10, 0, 0, M.R * 1.1); g.addColorStop(0, '#8d8f99'); g.addColorStop(0.6, '#5d606c'); g.addColorStop(1, '#3a3c46');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#2a2b33'; ctx.lineWidth = 3; ctx.stroke();
      for (let k = 0; k < 14; k += 1) { const th = k * 2.39, r = M.R * (0.2 + (k * 0.37 % 0.7)); ctx.fillStyle = k % 3 ? 'rgba(210,150,90,.7)' : 'rgba(120,230,220,.7)'; ctx.beginPath(); ctx.arc(Math.cos(th) * r, Math.sin(th) * r, 2 + k % 3, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 2; for (let k = 0; k < 5; k += 1) { ctx.beginPath(); ctx.moveTo(Math.cos(k * 1.3) * 30, Math.sin(k * 1.3) * 30); ctx.lineTo(Math.cos(k * 1.3 + 0.4) * M.R * 0.9, Math.sin(k * 1.3 + 0.4) * M.R * 0.9); ctx.stroke(); }
      for (const ch of M.chips) { const r = rockR(ch.a); ctx.fillStyle = '#25262d'; ctx.beginPath(); ctx.moveTo(Math.cos(ch.a - 0.12) * r, Math.sin(ch.a - 0.12) * r); ctx.lineTo(Math.cos(ch.a) * r * 0.82, Math.sin(ch.a) * r * 0.82); ctx.lineTo(Math.cos(ch.a + 0.12) * r, Math.sin(ch.a + 0.12) * r); ctx.fill(); }
      ctx.restore();
    }
    // 已探出的礦脈裂縫（螢幕角度）
    st.cracks.forEach((c, i) => {
      if (!c.found || split) return;
      const pts = crackPts(c.angle, i + 1, M.R);
      const aligned = Math.abs(((c.angle % 360) + 540) % 360 - 180) >= 180 - st.tolerance;
      ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
      ctx.strokeStyle = aligned ? 'rgba(61,157,242,.45)' : 'rgba(120,230,220,.3)'; ctx.lineWidth = 12 + st.progress * 8; ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2 + st.progress * 5; ctx.stroke();
      ctx.strokeStyle = aligned ? OK : '#7fe6dc'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    });
    const onSeam = st.cracks.some((c) => c.found && Math.abs(((c.angle % 360) + 540) % 360 - 180) >= 180 - st.tolerance);
    // 下鎬點
    const topY = cy - rockR(-Math.PI / 2 - rot) - 4;
    ctx.fillStyle = onSeam ? OK : FG; ctx.beginPath(); ctx.moveTo(cx - 10, topY - 18); ctx.lineTo(cx + 10, topY - 18); ctx.lineTo(cx, topY); ctx.fill();
    if (onSeam && !game.done) text('對準裂縫', cx + 16, topY - 6, 15, OK);
    // 鎬：舉高 = 力道
    if (!split) {
      const ang = -0.35 - M.raise * 1.1 + M.swing * 1.2; const pv = { x: cx + 120, y: topY - 20 };
      ctx.save(); ctx.translate(pv.x, pv.y); ctx.rotate(ang);
      if (!prop('pickaxe', -60, -10, 110)) { ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-100, 0); ctx.stroke(); }
      ctx.restore();
    }
    hud(70); bar(40, 40, 240, 14, st.power, st.powerBand, `力道（硬度 ${Math.round(st.ore.hardness * 100)}）`, st.powerBand[1]);
    text(`純度 ${Math.round(st.purity * 100)}%　進度 ${Math.round(st.progress * 100)}%`, 320, 52, 16);
    if (game.phase === 'survey') text('點岩石邊緣輕敲，清脆聲 = 裂縫', 20, H - 16, 15);
  }

  function onEvent(e) {
    const st = game.state;
    if (game.type === 'fishing') {
      if (e.type === 'cast') { const ph = 0.95; F.cast = { t: 0, dur: reduced ? 0.01 : 0.55, from: rodTip(ph), d: e.distance }; }
      if (e.type === 'nibble') { const p = water(st.distance); ring(p.x, p.y, 4, 'rgba(255,255,255,.7)', 0.7); }
      if (e.type === 'bite') { const p = water(st.distance); ring(p.x, p.y, 4, 'rgba(255,255,255,.9)', 1); ring(p.x, p.y, 10, 'rgba(255,255,255,.6)', 1.4); burst(p.x, p.y, 8, 'rgba(220,240,255,.9)', 80); }
      if (e.type === 'hook') { const p = water(st.distance); burst(p.x, p.y, 16, 'rgba(220,240,255,.95)', 140); }
      if (e.type === 'fish-mode' && (e.mode === 'dart' || e.mode === 'run')) F.side = -F.side;
      if (e.type === 'snap') F.snapped = true;
      if (e.type === 'land') { F.landed = true; burst(water(0.5).x, water(0.5).y, 20, 'rgba(220,240,255,.95)', 160); }
    }
    if (game.type === 'herbs') {
      if (e.type === 'wrong-plant' && pointer.tap !== null) Hb.wrong[pointer.tap] = true;
      if (e.type === 'found' && pointer.tap !== null) { const p = st.plants?.[pointer.tap]; if (p) ring(p.x * W, p.y * H, 10, OK, 0.8, 1); }
      if (e.type === 'snap') { burst(Hb.base.x, Hb.base.y + 60, 14, '#e9d3a8', 160, 'chip'); }
      if (e.type === 'branch-free') burst(Hb.base.x, Hb.base.y, 10, '#7a5230', 150, 'chip', 500);
      if (e.type === 'scuff') burst(W / 2, H * 0.5 + 36, 4, BAD, 60);
    }
    if (game.type === 'alchemy') {
      if (e.type === 'grind') { A.pestleGoal += 1.4; burst(W / 2, H * 0.62 - 20, 6, 'rgba(210,215,170,.9)', 60, 'dot', 120, 0.5); }
      if (e.type === 'add') A.drops.push({ id: e.id, t: 0, dx: (Math.random() - 0.5) * 60 });
      if (e.type === 'stir') A.stirGoal += (e.dir === 'cw' ? 1 : -1) * Math.PI * 2;
      if (e.type === 'boil-over') burst(W / 2, H * 0.6 - 20, 30, 'rgba(240,230,210,.9)', 200);
      if (e.type === 'decant') { const c = st.color; for (let k = 0; k < 3; k += 1) ring(W / 2, H * 0.6 - 10, 20 + k * 20, rgb(c.map((v) => Math.min(255, v + 80))), 1 + k * 0.3); burst(W / 2, H * 0.6 - 10, 24, rgb(c.map((v) => Math.min(255, v + 90))), 180, 'spark', 60, 1); }
    }
    if (game.type === 'mining') {
      const cx = W / 2, cy = H / 2 + 14;
      if (e.type === 'tap' && pointer.tapAngle !== undefined) {
        const a = (pointer.tapAngle - 90) * Math.PI / 180, x = cx + Math.cos(a) * M.R, y = cy + Math.sin(a) * M.R;
        if (e.sound === 'ring') { burst(x, y, 12, '#bff6ff', 160, 'spark', 0, 0.4); ring(x, y, 6, '#bff6ff', 0.6, 1); }
        else burst(x, y, 8, 'rgba(150,130,110,.8)', 50, 'dot', -20, 0.8);
      }
      if (e.type === 'strike') {
        M.swing = 1; const y = cy - M.R;
        if (e.result === 'clean') burst(cx, y, 18, '#ffd27a', 220, 'spark', 200, 0.5);
        else if (e.result === 'too-soft') burst(cx, y, 6, 'rgba(150,130,110,.8)', 60);
        else { M.chips.push({ a: (-90 - st.rotation) * Math.PI / 180 + (Math.random() - 0.5) * 0.3 }); burst(cx, y, 10, '#5d606c', 200, 'chip', 600, 0.9); }
      }
      if (e.type === 'break-free') burst(cx, cy, 30, '#ffd27a', 240, 'spark', 200, 0.8);
      if (e.type === 'shatter') burst(cx, cy, 40, '#5d606c', 260, 'chip', 600, 1);
    }
  }

  function drawFx(dt) {
    for (let i = fx.length - 1; i >= 0; i -= 1) {
      const p = fx[i]; p.life -= dt; if (p.life <= 0) { fx.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const a = clamp(p.life / p.max);
      ctx.save(); ctx.globalAlpha = a;
      if (p.kind === 'ring') { p.r += p.grow * dt; ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * p.flat, 0, 0, 7); ctx.stroke(); }
      else if (p.kind === 'chip') { ctx.fillStyle = p.c; ctx.translate(p.x, p.y); ctx.rotate(p.life * 9); ctx.fillRect(-p.r, -p.r * 0.7, p.r * 2, p.r * 1.4); }
      else if (p.kind === 'spark') { ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
      else if (p.kind === 'bubble') { ctx.strokeStyle = p.c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.3 - a * 0.3), 0, 7); ctx.stroke(); }
      else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }

  const draw = { fishing, herbs, alchemy, mining };
  return {
    has: (type) => type in draw,
    draw(st, dt) { T += dt; draw[game.type](st, dt); drawFx(dt); },
    onEvent,
    pointer,
  };
}
