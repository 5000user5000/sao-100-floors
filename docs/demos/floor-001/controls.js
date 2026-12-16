// 城鎮和決戰廳共用觸控搖桿。使用指標 ID，避免第二根手指接管移動。
export function bindField(canvas, game, enabled, menu) {
  const points = new Map();
  const base = document.createElement('div');
  base.id = 'stick';
  base.hidden = true;
  const knob = document.createElement('i');
  base.append(knob);
  document.body.append(base);
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  let pair;
  function stop() {
    base.hidden = true;
    game.isDragging = false;
    game.stickX = game.stickZ = 0;
  }
  function reset() {
    stop();
    points.clear();
    pair = null;
  }
  function metrics() {
    const [a, b] = [...points.values()];
    return { x:(a.x+b.x)/2, y:(a.y+b.y)/2, gap:Math.hypot(a.x-b.x,a.y-b.y) };
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (!enabled() || points.size >= (menu ? 2 : 1)) return;
    const touch = e.pointerType !== 'mouse';
    if (!touch && e.button !== 0 && e.button !== 2) return;
    if (!menu && (!touch || e.clientX > innerWidth * 0.48)) return;
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX, y = e.clientY;
    const role = touch && x < innerWidth * 0.48 ? 'move' : e.button === 2 ? 'pull' : 'look';
    points.set(e.pointerId, { x,y,x0:x,y0:y,role });
    if (points.size === 2) {
      stop();
      pair = { ...metrics(), distance:game.camDist };
    } else if (role === 'move') {
      base.hidden = false;
      base.style.transform = `translate3d(${x}px,${y}px,0)`;
      knob.style.transform = '';
    } else if (role === 'look') game.isDragging = true;
  });
  canvas.addEventListener('pointermove', e => {
    const p = points.get(e.pointerId);
    if (!p || !enabled()) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    let x = p.x - p.x0, y = p.y - p.y0;
    if (pair || p.role === 'pull') {
      if (pair) {
        const m = metrics();
        x = m.x - pair.x;
        y = m.y - pair.y;
        // 等兩指的移動方向明確後再辨識，避免先抵達的單指事件誤觸縮放。
        const [a,b] = [...points.values()];
        const down = Math.min(a.y-a.y0,b.y-b.y0);
        const spread = Math.abs(pair.gap - m.gap);
        if (spread > 22 && spread > Math.hypot(x,y)*1.35) pair.zoom = true;
        if (pair.zoom) {
          game.camDist = clamp(pair.distance + (pair.gap - m.gap) * 0.035, 4.2, 16.5);
          return;
        }
        if (down < 38) return;
      }
      if (y > 60 && y > Math.abs(x) * 1.5) {
        reset();
        menu();
      }
    } else if (p.role === 'move') {
      const d = Math.hypot(x,y);
      const scale = Math.max(d, 48);
      game.stickX = d > 6 ? x/scale : 0;
      game.stickZ = d > 6 ? -y/scale : 0;
      knob.style.transform = `translate3d(${x/scale*34}px,${y/scale*34}px,0)`;
    } else {
      game.camYaw -= dx * 0.0055;
      game.camPitch = clamp(game.camPitch + dy * 0.004, -0.46, 0.65);
    }
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type, e => { if (points.has(e.pointerId)) reset(); });
  }
  window.addEventListener('blur', reset);
  return reset;
}

const SFX_CHIME_MAP = {
  hover: { key: 'ui_hover', gain: 0.24, rateJitter: 0.04, minIntervalMs: 52, noFallback: true },
  select: { key: 'ui_select', gain: 0.44, rateJitter: 0.03, minIntervalMs: 28 },
  open: { key: 'ui_open', gain: 0.52, rateJitter: 0.025 },
  back: { key: 'ui_close', gain: 0.48, rateJitter: 0.025 },
  close: { key: 'ui_close', gain: 0.48, rateJitter: 0.025 },
  confirm: { key: 'ui_confirm', gain: 0.58, rateJitter: 0.02 },
  discover: { key: 'ui_discover', gain: 0.62, rateJitter: 0.015 },
  alert: { key: 'ui_alert', gain: 0.54, rateJitter: 0.02 },
  npc: { key: 'npc_chime', gain: 0.52, rateJitter: 0.03 },
  equip: { key: 'equip_weapon', gain: 0.60, rateJitter: 0.025 },
  gate: { key: 'boss_gate_open', gain: 0.72, rateJitter: 0.015 },
  teleport: { key: 'teleport_seal', gain: 0.56, rateJitter: 0.02 },
  note0: { key: 'skill_slash_1', gain: 0.52, rateJitter: 0.03 },
  note1: { key: 'skill_slash_2', gain: 0.52, rateJitter: 0.03 },
  note2: { key: 'skill_slash_3', gain: 0.54, rateJitter: 0.03 },
};

export function chime(audio, kind) {
  if (!audio || audio.muted) return;
  const ctx = audio.ctx;
  if (!ctx || ctx.state !== 'running') return;

  const spec = SFX_CHIME_MAP[kind];
  if (spec) {
    const played = audio.sfx?.play(spec.key, spec);
    if (played || spec.noFallback) return;
  }

  const notes = {
    note0:[587,880,1175], note1:[740,1109,1480], note2:[1175,880,587,1175],
    open:[660,990,1320], back:[880,660], select:[1046], confirm:[784,1175],
    alert:[740,554], discover:[587,880,1175,1479], npc:[880,1318], equip:[740,1109]
  };
  (notes[kind] || notes.select).forEach((frequency, i) => {
    const t = ctx.currentTime + i * 0.045;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = frequency;
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(0.042,t+0.008);
    env.gain.exponentialRampToValueAtTime(0.0001,t+0.21);
    osc.connect(env).connect(audio.effects || ctx.destination);
    osc.start(t);
    osc.stop(t+0.22);
  });
}
