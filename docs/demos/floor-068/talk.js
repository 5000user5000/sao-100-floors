// One sheet of paper and a few answers: conversations, a shop counter, the list beside a fire · MIT · AI-assisted · @5000user5000
import { t } from './words.js';

const { sin, cos } = Math;

// A page is { title, text, choices: [{ label, sub, main, off, run }], leave, long, frame, panel, focus }.
// `run` returns the next page, `true` to stay on a fresh copy of this one, or nothing to put the paper away.
// It may also open another page by itself.
export function createTalk({ eye, audio, stop, walk }) {
  const box = document.getElementById('talk'), [head, words, row] = ['talk-title', 'talk-text', 'choices'].map(id => document.getElementById(id));
  let now = null, over = null, make = null, held = null;

  // The HUD opens a dialogue on pointerup. The same tap can then send a click
  // to the newly opened backdrop or even the first answer. Only a click made with a key has
  // no pointer behind it, and a key can never click the backdrop. Touch may report detail 0.
  let pressedHere = false;
  box.addEventListener('pointerdown', () => { pressedHere = true; });
  box.addEventListener('pointercancel', () => { pressedHere = false; });
  box.addEventListener('click', e => {
    if (!pressedHere && (e.detail || e.pointerType || e.target === box)) { e.preventDefault(); e.stopImmediatePropagation(); }
    pressedHere = false;
  }, true);

  function show(page) {
    pressedHere = false;
    make = typeof page === 'function' ? page : null; now = make ? make() : page;
    head.textContent = now.title; words.textContent = now.text; row.className = now.long ? 'long' : '';
    const answers = [...(now.choices ?? []), ...(now.leave === null ? [] : [{ label: now.leave ?? t('離開', 'Leave') }])];
    row.replaceChildren(...answers.map(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c.label; if (c.main) b.className = 'main'; b.disabled = !!c.off;
      if (c.sub) { const s = document.createElement('small'); s.textContent = c.sub; b.append(s); }
      b.addEventListener('click', () => { audio.tone?.(c.run ? 420 : 330, 0.035, 0.25); const page = now, next = c.run?.(); if (now !== page) return; if (next === true) show(make ?? now); else if (next) show(next); else box.close(); });
      return b;
    }));
    held?.remove(); held = now.panel ?? null; if (held) row.before(held);
    if (now.frame) eye.photo = now.frame;
    if (!box.open) { stop(); box.showModal(); }
    words.parentElement.scrollTop = 0; (now.focus ?? row.querySelector('.main:not(:disabled)') ?? row.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  box.addEventListener('close', () => { const page = now; now = make = null; held?.remove(); held = null; eye.photo = null; eye.reset(); page?.done?.(); over?.(); over = null; });
  // Outside the paper is as good as saying goodbye.
  box.addEventListener('click', e => { if (e.target === box && now?.leave !== null) box.close(); });
  box.addEventListener('cancel', e => { if (now?.leave === null) e.preventDefault(); });

  return {
    reframe() {
      if (box.open && now?.frame?.reframe) eye.photo = now.frame.reframe();
    },
    get open() { return box.open; }, get page() { return now; },
    say(page) { return new Promise(resolve => { over = resolve; show(page); }); },
    show, close: () => box.close(), tell(text) { words.textContent = text; }, // New words on the same page.
    // Somebody to the left of the paper, seen from a step in front of them. `up` is where their eyes are.
    frame(p, yaw, { up = 1.5, back = 1.9, aside = 0.62, fov = 40, high = 0.06 } = {}) {
      const narrow = innerWidth <= innerHeight * 1.12, fx = -sin(yaw), fz = -cos(yaw), rx = cos(yaw), rz = -sin(yaw), reach = narrow ? back * 1.25 : back, turn = 0.34;
      const dx = fx * cos(turn) - rx * sin(turn), dz = fz * cos(turn) - rz * sin(turn), y = p.y + up + high, k = walk ? walk.ray(p.x + dx * 0.5, y, p.z + dz * 0.5, p.x + dx * (reach + 0.2), y, p.z + dz * (reach + 0.2)) : 1, far = Math.max(1, 0.5 + (reach - 0.3) * k);
      const at = [p.x + dx * far, y, p.z + dz * far], side = narrow ? 0 : aside * far / 1.9 * Math.min(1.35, innerWidth / innerHeight / 1.78);
      // Aim toward screen right to keep the speaker left of the paper.
      return { alone: true, at, reframe: () => this.frame(p, yaw, { up, back, aside, fov, high }), look: [p.x + dz * side, p.y + up - (narrow ? far * 0.18 : 0.14), p.z - dx * side], fov };
    },
  };
}
