// 關總減壓銅閥和撬三號青銅楔：各要三次，每次在指針走進亮區時出手。時機條的規則用共用解謎核心（S18），畫面在這裡。
import { createTimingBar } from '../../shared/puzzles/puzzles.js';
import { heave } from './quarry-plan.js';

// 每一轉的指針快慢和亮區寬窄。連續失手三次，亮區放寬一些，不會卡在這裡。
export const turns = [
  { speed: 0.42, zone: 0.1 },
  { speed: 0.52, zone: 0.085 },
  { speed: 0.62, zone: 0.072 },
];
// 撬楔子每一下更重，指針更快，亮區也寬一些。
export const heaves = Array.from({ length: heave.times }, (_, k) => ({ speed: heave.speed * (0.72 + 0.14 * k), zone: heave.zone * (0.66 - 0.08 * k) }));
const EASE = 1.35,
  mercy = 3;
export function createTurning({ list = turns, rng = Math.random, now = () => performance.now() } = {}) {
  let step = 0,
    missed = 0,
    bar = null;
  const lay = () => {
    const { speed, zone } = list[step];
    bar = createTimingBar({ speed, zone: Math.min(0.2, zone * EASE ** Math.floor(missed / mercy)), attempts: 1e9, rng, now });
  };
  lay();
  return {
    get step() {
      return step;
    },
    get done() {
      return step === list.length;
    },
    // 亮區的中心和半寬，都以整條的長度為一。
    get zone() {
      return { at: bar.state.target, half: bar.opts.zone };
    },
    pointer: () => bar.pointer(),
    press() {
      if (step === list.length) return { ok: false };
      const r = bar.input();
      if (!r.solved) {
        missed++;
        if (missed % mercy === 0) lay();
        return { ok: false, near: r.distance < bar.opts.zone * 2 };
      }
      step++;
      missed = 0;
      if (step < list.length) lay();
      return { ok: true, quality: r.quality };
    },
  };
}

// 兩件活各自的說法。
const jobs = {
  valve: {
    list: turns,
    title: ['古窯總減壓銅閥', 'Main Relief Valve'],
    press: ['出手', 'Turn'],
    how: ['指針走進亮區時按 F，或點一下壓力條', 'Press F, or tap the gauge, when the needle is in the bright band'],
    good: ['手輪轉動了，再來', 'The wheel turns. Again'],
    over: ['閥門關緊了', 'The valve is shut'],
    miss: ['壓力頂回來了，手輪沒有動', 'The pressure pushed back. The wheel did not move'],
  },
  wedge: {
    list: heaves,
    title: ['地脈制震楔 #03', 'Seismic Wedge #03'],
    press: ['使勁', 'Heave'],
    how: ['撬棍吃住力的那一刻按 F，或點一下力道條', 'Press F, or tap the gauge, when the bar bites'],
    good: ['楔子鬆了一截，再來', 'The wedge has shifted. Again'],
    over: ['三號楔撬開了', 'Wedge #03 is loose'],
    miss: ['撬棍滑開了，楔子沒有動', 'The bar slipped. The wedge did not move'],
  },
};
// host：en、turn(job, k, good)、sound(name, o)、done(job)、close()。
export function createValve(host) {
  const say = (zh, en) => (host.en ? en : zh),
    box = Object.assign(document.createElement('dialog'), {
      id: 'valve',
      innerHTML: '<header><h2></h2><p class="pips"><i></i><i></i><i></i></p></header><button type="button" class="bar"><span class="zone"></span><span class="ptr"></span></button><footer><p role="status"></p><button type="button"></button></footer>',
    }),
    part = (q) => box.querySelector(q);
  document.body.append(box);
  let game = null,
    job = 'valve',
    raf = 0,
    ending = 0;
  function lay() {
    const { at, half } = game.zone,
      zone = part('.zone');
    zone.style.left = (at - half) * 100 + '%';
    zone.style.width = half * 200 + '%';
    [...part('.pips').children].forEach((n, i) => n.classList.toggle('on', i < game.step));
  }
  const again = (cls) => {
    box.classList.remove('good', 'miss');
    void box.offsetWidth;
    box.classList.add(cls);
  };
  function loop() {
    if (!box.open || game.done) return;
    part('.ptr').style.left = game.pointer() * 100 + '%';
    raf = requestAnimationFrame(loop);
  }
  function press() {
    if (!game || game.done) return;
    const r = game.press();
    again(r.ok ? 'good' : 'miss');
    lay();
    if (r.ok) {
      host.turn(job, game.step, true);
      host.sound('crack', { pitch: 1.5 + game.step * 0.12, gain: 0.8 });
      part('footer p').textContent = say(...(game.done ? jobs[job].over : jobs[job].good));
    } else {
      host.sound('denied');
      if (job === 'wedge') host.turn(job, game.step, false);
      part('footer p').textContent = r.near ? say('差一點。等指針進亮區再按', 'Close. Wait for the needle to enter the bright band') : say('壓力頂回來了，手輪沒有動', 'The pressure pushes back. The wheel holds');
    }
    if (!game.done) return;
    box.classList.add('shut');
    ending = setTimeout(() => {
      box.close();
      host.done(job);
    }, 700);
  }
  part('.bar').onpointerdown = (e) => (e.preventDefault(), press());
  part('footer button').onclick = () => !game.done && box.close();
  // 關緊的那一下不能用 Esc 跳掉。
  box.addEventListener('cancel', (e) => game.done && e.preventDefault());
  box.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (!['f', ' ', 'enter'].includes(k) || (k === 'enter' && document.activeElement === part('footer button'))) return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  box.addEventListener('close', () => {
    cancelAnimationFrame(raf);
    host.close();
  });
  return {
    get open() {
      return box.open;
    },
    show(what = 'valve') {
      job = what;
      box.dataset.job = job;
      clearTimeout(ending);
      game = createTurning({ list: jobs[job].list });
      box.classList.remove('good', 'miss', 'shut');
      part('h2').textContent = say(...jobs[job].title);
      part('.bar').ariaLabel = say(...jobs[job].press);
      part('footer p').textContent = say(...jobs[job].how);
      part('footer button').textContent = say('放手', 'Let go');
      lay();
      box.showModal();
      part('.bar').focus({ preventScroll: true });
      loop();
    },
    shut: () => box.open && box.close(),
  };
}
