// 噴泉邊的五管銅鐘：照五道門的順序敲完一遍，拿到五聲校音叉。順序的規則用共用解謎核心（S18），音高和塔鐘相同。
import { createSequence } from '../../shared/puzzles/puzzles.js';
import { bells } from './carillon.js';

// 街上看得到的笛子只吹前四聲。最後一聲要自己想。
export const known = 4;
export const gates = { metal: ['金門', 'Metal'], water: ['水門', 'Water'], wood: ['木門', 'Wood'], fire: ['火門', 'Fire'], earth: ['土門', 'Earth'] };
// 架上由長到短，和敲的順序不同。
export const rack = [...bells].sort((a, b) => a.hz - b.hz).map((o) => o.id);
export function createMelody() {
  const order = bells.map((o) => o.id);
  let k = 0;
  // 共用核心每次隨機出題，這裡的順序是固定的，照著給它。
  return createSequence({ length: order.length, symbols: order, maxFails: 0, rng: () => (k++ % order.length) / order.length + 0.1 / order.length });
}
const hzOf = (id) => bells.find((o) => o.id === id).hz;

// host：en、bell(hz)、done()、close()。
export function createChimes(host) {
  const say = (zh, en) => (host.en ? en : zh),
    box = Object.assign(document.createElement('dialog'), {
      id: 'chimes',
      innerHTML: `<header><h2></h2><p class="pips">${'<i></i>'.repeat(bells.length)}</p></header><div class="rack">${rack.map((id, i) => `<button type="button" data-id="${id}"><i style="height:${96 - i * 13}px"></i><span></span><kbd>${i + 1}</kbd></button>`).join('')}</div><footer><p role="status"></p><button type="button" data-do="listen"></button><button type="button" data-do="leave"></button></footer>`,
    }),
    part = (q) => box.querySelector(q),
    tubes = Object.fromEntries([...box.querySelectorAll('.rack button')].map((b) => [b.dataset.id, b]));
  document.body.append(box);
  let game = null,
    timers = [];
  const status = (zh, en) => (part('footer p').textContent = say(zh, en));
  const pips = () => [...part('.pips').children].forEach((n, i) => n.classList.toggle('on', i < game.state.step));
  function ring(id) {
    host.bell(hzOf(id));
    const b = tubes[id];
    b.classList.remove('rung');
    void b.offsetWidth;
    b.classList.add('rung');
  }
  const hush = () => (timers.forEach(clearTimeout), (timers = []));
  // 笛子吹到第四聲就停。
  function listen() {
    if (game.state.status === 'solved') return;
    hush();
    game = createMelody();
    pips();
    bells.slice(0, known).forEach((o, i) => timers.push(setTimeout(() => ring(o.id), 260 + i * 620)));
    timers.push(setTimeout(() => status('笛子停在第四聲。最後一聲要你自己找', 'The flute stops at the fourth note. The last one is yours to find'), 260 + known * 620));
  }
  function strike(id) {
    if (!game || game.state.status === 'solved') return;
    hush();
    ring(id);
    const r = game.input(id);
    // 敲錯的那一下如果正好是第一聲，就從它接著算。
    if (!r.correct) game.input(id);
    pips();
    box.classList.toggle('off', !r.correct);
    if (r.solved) {
      box.classList.add('whole');
      status('五聲都齊了', 'All five notes');
      timers.push(setTimeout(() => (box.close(), host.done()), 1500));
    } else if (!r.correct) status('順序不對，從頭再來', 'Wrong order. Start again from the first note');
    else status(`第 ${game.state.step} 聲`, `Note ${game.state.step}`);
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) strike(b.dataset.id);
    else if (b.dataset.do === 'listen') listen();
    else if (game.state.status !== 'solved') box.close();
  });
  box.addEventListener('cancel', (e) => game.state.status === 'solved' && e.preventDefault());
  box.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    const n = +e.key;
    if (n >= 1 && n <= rack.length) (e.preventDefault(), strike(rack[n - 1]));
  });
  box.addEventListener('close', () => (hush(), host.close()));
  return {
    get open() {
      return box.open;
    },
    show() {
      game = createMelody();
      box.classList.remove('off', 'whole');
      part('h2').textContent = say('五門的早市', 'The Five-Gate Market Tune');
      for (const id of rack) tubes[id].children[1].textContent = say(...gates[id]);
      part('[data-do=listen]').textContent = say('聽笛子', 'Hear the flute');
      part('[data-do=leave]').textContent = say('放下', 'Leave');
      status('照五道門的順序敲完一遍', 'Play the five gates in order');
      pips();
      box.showModal();
      tubes[rack[0]].focus({ preventScroll: true });
    },
    shut: () => box.open && box.close(),
  };
}
