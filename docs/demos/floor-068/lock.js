// A lock with a clock inside it: turn the pick, listen for the beat · MIT · AI-assisted · @5000user5000
import { createLockpick } from '../../shared/puzzles/puzzles.js';
import { t } from './words.js';

const { max, min, PI, sin, cos, atan2, round } = Math;
const turnOf = a => (a % 360 + 360) % 360;

// Every miss narrows what is left. This only repeats what the lock has already told you.
export function createClues(lock) {
  const { tolerance, window } = lock.tier, { cycle } = lock.opts;
  let arc, band;
  const clear = () => { arc = null; band = [0, cycle]; };
  clear();
  function within(from, to) {
    if (!arc) { arc = [from, to]; return; }
    let best = arc, most = -1;
    for (const k of [-720, -360, 0, 360, 720]) { const lo = max(arc[0], from + k), hi = min(arc[1], to + k); if (hi - lo > most) { most = hi - lo; best = [lo, hi]; } }
    if (most >= 0) arc = best;
  }
  return {
    clear, get arc() { return arc; }, get band() { return band; },
    learn(angle, at, why) {
      if (why.includes('left')) within(angle, angle + 180); else if (why.includes('right')) within(angle - 180, angle); else within(angle - tolerance, angle + tolerance);
      const [from, to] = why.includes('early') ? [at, cycle] : why.includes('late') ? [0, at] : [at - window, at + window];
      if (max(band[0], from) < min(band[1], to)) band = [max(band[0], from), min(band[1], to)];
    },
  };
}

const says = {
  ready: t('鎖心裡有東西在走，三秒一圈。\n轉動鉤針，等指針走到對的地方，再推。', 'Something inside is keeping time, three seconds to the round.\nTurn the pick, wait for the hand to come round, then push.'),
  left: t('鉤針偏左，再順時針轉一點。', 'Too far left. Turn it clockwise.'), right: t('鉤針偏右，再逆時針轉一點。', 'Too far right. Turn it back.'),
  angle: t('角度對了。', 'The angle is right.'), early: t('推得太早。', 'You pushed too soon.'), late: t('推得太晚。', 'You pushed too late.'), beat: t('時機對了。', 'The moment is right.'),
  pass: t('喀。第一道簧片退開了。\n裡面還有一道。', 'Click. The first spring gives.\nThere is another behind it.'), open: t('鎖鬆開了。', 'The lock lets go.'),
};
const tell = why => (why.includes('left') ? says.left : why.includes('right') ? says.right : says.angle) + '\n' + (why.includes('early') ? says.early : why.includes('late') ? says.late : says.beat);

const at = (a, r) => [100 + sin(a * PI / 180) * r, 100 - cos(a * PI / 180) * r].map(v => v.toFixed(2)).join(' ');
const sector = (from, to, r) => `M ${at(from, r)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, r)}`;

// Locks keep their place while the page is open: a spring that has given stays given.
export function createLocks({ talk, audio, rng = Math.random, now = () => performance.now() }) {
  const locks = new Map();
  let busy = null;
  function pick(id, { tier = 2, title, frame, opened }) {
    if (busy) return;
    if (!locks.has(id)) { const lock = createLockpick({ tier, rng, now }); locks.set(id, { lock, clues: createClues(lock), angle: 0 }); }
    const own = locks.get(id), { lock, clues } = own, { cycle } = lock.opts, keys = new Set();
    let drag = false, frameId = 0, last = now(), words = says.ready;

    const panel = document.createElement('div'); panel.className = 'lock';
    panel.innerHTML = `<svg viewBox="0 0 200 200" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="359">
      <circle class="rim" cx="100" cy="100" r="92"/><circle class="face" cx="100" cy="100" r="66"/><path class="left"/>
      ${Array.from({ length: 24 }, (_, i) => `<path class="notch" d="M ${at(i * 15, 86)} L ${at(i * 15, i % 6 ? 81 : 75)}"/>`).join('')}
      <g class="pick"><path d="M 100 112 L 97 100 L 98.6 34 L 100 28 L 106 33 L 101.6 38 L 103 100 Z"/><circle cx="100" cy="100" r="8"/></g></svg>
      <div class="beat"><b></b><i></i></div><div class="springs"></div><button type="button" class="main"></button>`;
    const dial = panel.querySelector('svg'), needle = panel.querySelector('.pick'), left = panel.querySelector('.left'), band = panel.querySelector('.beat b'), hand = panel.querySelector('.beat i'), springs = panel.querySelector('.springs'), push = panel.querySelector('button');
    dial.setAttribute('aria-label', t('鉤針角度', 'Angle of the pick')); push.textContent = t('推', 'Push');

    function draw() {
      const a = round(turnOf(own.angle)) % 360;
      needle.setAttribute('transform', `rotate(${own.angle.toFixed(1)} 100 100)`); dial.setAttribute('aria-valuenow', a); dial.setAttribute('aria-valuetext', a + '°');
      left.setAttribute('d', clues.arc ? sector(clues.arc[0], clues.arc[1], 92) : '');
      band.style.left = clues.band[0] / cycle * 100 + '%'; band.style.width = (clues.band[1] - clues.band[0]) / cycle * 100 + '%';
      springs.textContent = lock.state.slots.map((_, i) => i < lock.state.stage ? '◆' : '◇').join(' '); springs.ariaLabel = t(`已退開 ${lock.state.stage}／${lock.tier.stages} 道`, `${lock.state.stage} of ${lock.tier.stages} springs`);
    }
    function turn(by) { const old = round(own.angle / 15); own.angle += by; if (round(own.angle / 15) !== old) audio.rung?.(); draw(); }
    function attempt() {
      const beat = lock.beat(), r = lock.attempt(turnOf(own.angle), beat); if (!r.ok) return;
      if (r.result === 'miss') { clues.learn(own.angle, beat, r.why); words = tell(r.why); audio.knock?.(); }
      else {
        clues.clear(); words = r.result === 'open' ? says.open : says.pass; audio.ratchet?.(r.result === 'open' ? 3 : 1);
        if (r.result === 'open') { push.disabled = true; opened(); setTimeout(() => { if (busy === page) talk.close(); }, 700); }
      }
      draw(); talk.tell(words);
    }
    function spin() {
      const time = now(), dt = min(0.05, (time - last) / 1000), way = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA')); last = time;
      if (way && lock.state.status === 'playing') turn(way * dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 30 : 100));
      hand.style.left = lock.beat() / cycle * 100 + '%'; frameId = requestAnimationFrame(spin);
    }
    const aim = e => { const r = dial.getBoundingClientRect(), want = atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / PI; if (lock.state.status === 'playing') turn(turnOf(want - own.angle + 180) - 180); };
    dial.addEventListener('pointerdown', e => { if (e.button) return; drag = true; dial.setPointerCapture(e.pointerId); aim(e); });
    dial.addEventListener('pointermove', e => { if (drag) aim(e); });
    for (const kind of ['pointerup', 'pointercancel']) dial.addEventListener(kind, () => { drag = false; });
    push.addEventListener('click', attempt);
    const down = e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      // Space and Enter belong to whichever button has the focus. From the dial, they push.
      const go = e.code === 'KeyE' || ['Space', 'Enter'].includes(e.code) && e.target === dial;
      if (go || e.code.startsWith('Arrow')) e.preventDefault();
      if (go) { if (!e.repeat) attempt(); } else keys.add(e.code);
    }, up = e => keys.delete(e.code), loose = () => { keys.clear(); drag = false; };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', loose);

    const page = busy = { lock, title, text: words, frame, panel, focus: dial, leave: t('收手', 'Leave it'),
      done() { busy = null; cancelAnimationFrame(frameId); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', loose); } };
    draw(); spin(); return talk.say(page);
  }
  return { pick, get open() { return !!busy; }, get lock() { return busy?.lock; }, close() { if (busy) talk.close(); } };
}
