/**
 * SAO 100 Floors — Signature Sword Art Online Optical VFX Engine
 *
 * 1. Polygon Shatter Click Burst: translucent crystal triangles erupt & drift upward on clicks
 *    (0% idle CPU/GPU — RAF only runs while shards are alive).
 * 2. Aincrad Double-Diamond Color Cursor: smooth emerald safe-zone diamond that snaps 45° into
 *    SAO Amber-Gold (#F5A623) on interactive hover or Imperial Ruby on Floor 100.
 * 3. Canon Horizontal Light-Beam System Announcement Toast.
 */

const PALETTES = {
  amber: ['#F5A623', '#FFD980', '#F8FAFC', '#C9A96E'],
  emerald: ['#34E0A1', '#7CEEFF', '#F8FAFC', '#A7F3D0'],
  ruby: ['#E13D52', '#FF8DA1', '#F8FAFC', '#F5A623']
};

export function initSaoVfx() {
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches;

  /* 1. Polygon Shatter Overlay Canvas */
  const canvas = document.createElement('canvas');
  canvas.id = 'sao-vfx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const shards = [];
  let rafId = 0;

  function renderShards() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.life += 0.018;
      if (s.life >= 1) {
        shards.splice(i, 1);
        continue;
      }
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.965;
      s.vy = s.vy * 0.96 - 0.06; // iconic SAO upward crystalline drift!
      s.rot += s.vrot;
      s.tilt += s.vtilt;

      const alpha = (1 - s.life) * (1 - s.life) * 0.92;
      const scaleX = Math.cos(s.tilt);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.scale(scaleX, 1);
      ctx.globalAlpha = alpha;

      // Translucent crystal glass fill + bright optical rim
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.82, s.size * 0.65);
      ctx.lineTo(-s.size * 0.68, s.size * 0.45);
      ctx.closePath();

      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.stroke();
      ctx.restore();
    }

    if (shards.length > 0) {
      rafId = requestAnimationFrame(renderShards);
    } else {
      rafId = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function spawnPolygonShatter(x, y, theme = 'amber', count = 16) {
    if (prefersReduced) return;
    const cols = PALETTES[theme] || PALETTES.amber;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 1.6 + Math.random() * 4.2;
      shards.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        size: 3.5 + Math.random() * 5.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        tilt: Math.random() * Math.PI,
        vtilt: 0.08 + Math.random() * 0.14,
        color: cols[i % cols.length],
        life: 0
      });
    }
    if (!rafId) rafId = requestAnimationFrame(renderShards);
  }

  // Trigger elegant SAO Polygon Shatter whenever clicking interactive UI elements!
  document.addEventListener('pointerdown', (e) => {
    const el = e.target && e.target.nodeType === 1 ? e.target : e.target?.parentElement;
    const target = el?.closest?.('a, button, .tier-bar, .castle-pin, summary');
    if (!target) return;
    let theme = 'amber';
    if (target.classList.contains('sao-cta-dive') || target.classList.contains('sao-spine-dive')) {
      theme = 'emerald';
    } else if (target.classList.contains('f100') || target.classList.contains('ruby')) {
      theme = 'ruby';
    }
    spawnPolygonShatter(e.clientX, e.clientY, theme, 16);
  }, { passive: true });

  /* 2. Aincrad Floating Double-Diamond Color Cursor (Desktop Only) */
  if (!prefersReduced && !isTouch) {
    const cursorEl = document.createElement('div');
    cursorEl.className = 'sao-cursor';
    cursorEl.setAttribute('aria-hidden', 'true');
    cursorEl.innerHTML = '<span class="sao-cursor-outer"></span><span class="sao-cursor-inner"></span>';
    document.body.appendChild(cursorEl);

    let tx = -100, ty = -100, cx = -100, cy = -100;
    let cursorVisible = false;

    window.addEventListener('pointermove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!cursorVisible) {
        cx = tx; cy = ty;
        cursorVisible = true;
        cursorEl.classList.add('visible');
      }
      const el = e.target && e.target.nodeType === 1 ? e.target : e.target?.parentElement;
      const interactive = el?.closest?.('a, button, input, summary, .tier-bar, .castle-pin');
      cursorEl.classList.toggle('hovering', !!interactive);
      const isRuby = !!el?.closest?.('.f100, .ruby, .ruby-mode');
      cursorEl.classList.toggle('ruby', isRuby);
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      cursorVisible = false;
      cursorEl.classList.remove('visible');
    });

    function animCursor() {
      if (cursorVisible) {
        cx += (tx - cx) * 0.24;
        cy += (ty - cy) * 0.24;
        cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      }
      requestAnimationFrame(animCursor);
    }
    requestAnimationFrame(animCursor);
  }

  /* 3. Canon SAO Horizontal Light-Beam System Announcement Toast */
  const toastEl = document.createElement('div');
  toastEl.className = 'sao-sys-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  toastEl.innerHTML = '<span class="toast-gem" aria-hidden="true"></span><span id="sao-toast-msg"></span>';
  document.body.appendChild(toastEl);
  const toastMsg = toastEl.querySelector('#sao-toast-msg');
  let toastTimer = null;

  function showSaoToast(text, ruby = false) {
    if (!toastMsg) return;
    toastMsg.textContent = text;
    toastEl.classList.toggle('ruby', !!ruby);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  return { spawnPolygonShatter, showSaoToast };
}
