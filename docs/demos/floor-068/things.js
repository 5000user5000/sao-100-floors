// Everything within arm's reach: doors, rungs, bells, fires, writing, and what other people left behind · MIT · AI-assisted · @5000user5000
import { city } from './level/index.js';
import { fogGate } from './level/nave.js';
import { crowd, nook } from './level/south.js';
import { fires } from './areas.js';
import { notes, goods, registryLine, diaryPages } from './lore.js';
import { both, lit } from './progress.js';
import { createLocks } from './lock.js';
import { t } from './words.js';

const { hypot, max, min } = Math;
// The lamp that hangs on the old well. Nobody knows whose it is.
export const wellLamp = [-51.7, -5.3, 3.4];

export function createThings(game) {
  const { state, mech, audio, hud, pos, fx, save, record } = game;
  const list = [], site = id => city.sites[id].slice(0, 3);
  // `label` gives the words of the prompt, or nothing when there is nothing to do.
  const add = (id, at, label, use, { range = 2.2 } = {}) => list.push({ id, at, label, use, range });
  let reading = null;

  // ── Writing ────────────────────────────────────────────────────────────────
  function read(id, text, title = notes[id]?.title) {
    const words = text ?? notes[id].body(state); if (!words) return;
    hud.notice(title + '\n' + words, max(6, min(26, words.length / (document.documentElement.lang === 'en' ? 15 : 6)))); reading = { x: pos.x, z: pos.z, y: pos.y };
  }
  function note(id) {
    const { flag } = notes[id];
    if (flag && !state[flag]) { state[flag] = true; audio.note?.(1); save(); record(); }
    if (id === 'watch') return game.scenes.spyglass(); if (id === 'terrace') return game.scenes.lookout().then(() => read(id));
    audio.rustle?.(1500, 0.05, 0.3); read(id);
  }
  const places = { barefoot: [crowd[0].x, crowd[0].y ?? 0, crowd[0].z], mason: site('stele') };
  const special = new Set(['child', 'barefoot', 'mason', 'falseWall', 'lastRoster', 'crown', 'gapSouth', 'edge']);
  add('note:edge', site('edge'), () => state.f068_mourner_defeated ? t('望向雲海', 'Look out over the clouds') : notes.edge.ask, () => game.scenes.crack());
  add('note:gapSouth', site('gapSouth'), () => both(state) ? '' : notes.gapSouth.ask, () => note('gapSouth'));
  for (const [id, n] of Object.entries(notes)) if (!special.has(id)) add('note:' + id, places[id] ?? site(id), () => n.ask, () => note(id));
  add('note:falseWall', site('falseWall'), () => state.f068_door_falseWall ? '' : notes.falseWall.ask, () => note('falseWall'));
  add('note:lastRoster', site('lastRoster'), () => state.f068_mourner_defeated ? notes.lastRoster.ask : '', () => note('lastRoster'));
  add('note:crown', site('crown'), () => notes.crown.ask, () => note('crown'), { range: 1.7 });
  add('note:child', nook.child, () => notes.child.ask, () => note('child'), { range: 1.9 });
  add('note:barefoot', places.barefoot, () => state.f068_food && !state.f068_shoes ? t('把小木鞋放到他面前', 'Set the small shoes before him') : notes.barefoot.ask, () => {
    if (state.f068_food && !state.f068_shoes) { state.f068_shoes = true; audio.knock?.(); save(); record(); read('barefoot', t('你把那雙磨平的小木鞋，放在新的那雙旁邊。\n\n他的手停了一下，然後慢慢伸過來，把兩雙鞋的鞋尖對齊。', 'You set the worn little shoes down beside the new ones.\n\nHis hands go still. Then, slowly, he reaches out and lines up all four toes.')); }
    else note('barefoot');
  }, { range: 2.4 });
  add('mason', places.mason, () => state.f068_paper && !state.f068_rubbing ? t('拓下井旁的碑文', 'Take a rubbing of the tablet') : notes.mason.ask, () => state.f068_paper && !state.f068_rubbing ? game.folk.speak('mason') : note('mason'));

  // ── Doors, rungs, plates that rise ─────────────────────────────────────────
  for (const d of city.doors) if (d.id !== 'ascent' && !['fog', 'bones'].includes(d.style) && !d.trap) add('door:' + d.id, d.at, () => mech.doors.get(d.id).goal ? '' : t('推門', 'Push the door'), () => mech.tryDoor(d.id, pos), { range: d.style === 'great' ? 3.2 : 1.9 });
  const ascent = mech.doors.get('ascent');
  add('door:ascent', ascent.at, () => {
    if (!state.f068_mourner_defeated) return '';
    return ascent.goal ? t('再看一次通關紀錄', 'Review floor results') : t('推開往上的門', 'Open the way up');
  }, () => {
    if (!state.f068_mourner_defeated || game.talk.open) return;
    if (!ascent.goal) mech.open('ascent');
    const hours = Math.floor(state.seconds / 3600);
    const mm = n => String(Math.floor(n) % 60).padStart(2, '0');
    const ending = state.f068_morning ? t('天亮之前', 'Before the Morning')
      : state.f068_relieved ? t('交班', 'The Watch Relieved') : t('無人應聲', 'No Answer');
    const found = city.finds.filter(f => state.taken.includes(f.id)).length;
    const [x, , z] = ascent.at;
    const narrow = game.camera.aspect <= 1.12;
    game.talk.say({
      title: t('第 68 層通關', 'Floor 68 cleared') + '　·　' + ending,
      text: [
        t('在城裡的時間', 'Time in the city') + '　' + hours + ':' + mm(state.seconds / 60) + ':' + mm(state.seconds),
        t('倒下次數', 'Deaths') + '　' + state.falls,
        t('歸還銘牌次數', 'Nameplate returns') + '　' + state.returned + ' / 30',
        t('找到的物品', 'Items found') + '　' + found + ' / ' + city.finds.length,
        t('\n第 69 層尚未開放。', '\nFloor 69 is not yet available.'),
      ].join('\n'),
      frame: { alone: true, at: [x - 1.3, 1.65, z + 7], look: [x + (narrow ? 0 : 2.7), narrow ? 0.8 : 2.7, z], fov: 52 },
      leave: t('留在鐸瓦倫', 'Stay in Dolvarren'),
    });
  }, { range: 3 });
  for (const l of mech.ladders) {
    add('foot:' + l.id, [l.foot[0], l.y0, l.foot[1]], () => t('往上爬', 'Climb up'), () => mech.mount(l.id, 0), { range: 1.5 });
    add('head:' + l.id, [l.head[0], l.y1, l.head[1]], () => t('往下爬', 'Climb down'), () => mech.mount(l.id, 1), { range: 1.6 });
  }
  add('lever', site('liftLever'), () => state.f068_lift_ready ? '' : t('把閂推開', 'Throw the bar'), () => {
    state.f068_lift_ready = true; audio.ratchet?.(4); audio.thud?.(0.6); save(); record(); hud.say(t('頭頂很高的地方，有鏈條鬆開的聲音。', 'High overhead, a chain comes free.'), 4);
  });
  const { cableTop, cableFoot } = city.sites;
  for (const [end, at] of [[0, cableTop], [1, cableFoot]]) add('car:' + end, at.slice(0, 3), () => end && !state.f068_cable ? t('看看吊架', 'Look at the gantry') : t('坐上油桶車', 'Get into the oil car'), () => mech.board(end, game.hero.mass), { range: 1.9 });

  // ── Bells and the clock ────────────────────────────────────────────────────
  for (const [id, name] of [['birth', 'bellBirth'], ['rest', 'bellRest']]) add('bell:' + id, site(name), () => state['f068_bell_' + id] ? t('再敲一次', 'Ring it again') : id === 'birth' ? t('敲響初誕之鐘', 'Ring the bell of Birth') : t('敲響長眠之鐘', 'Ring the bell of Rest'), () => game.scenes.ring(id), { range: 2.6 });
  add('escapement', site('escapement'), () => state.f068_pin && !state.f068_pin_back ? t('把銷軸裝回去', 'Put the pin back') : state.f068_pin_back ? '' : t('看看停住的擒縱輪', 'Look at the escapement'), () => {
    if (!state.f068_pin) { read('escapement', t('整座鐘都繃著，隔一陣子就抖一下，又停住。\n軸承上有個空孔，一根銷子的位置。邊緣沒有磨損，是被人好好地抽出來的。\n\n輪座下另有一條鋼索，銅牌上刻著「安息廳」。', 'The whole clock is straining. Every so often it shudders, and stops again.\nThere is an empty socket in the bearing, the size of one pin. The edges are clean. Somebody drew it out with care.\n\nA separate cable runs beneath the wheel. Its brass tag reads “Hall of Rest.”'), t('大鐘', 'The great clock')); return; }
    game.scenes.pin();
  });
  add('diary', site('diary'), () => t('讀桌上的日誌', 'Read the journal on the desk'), () => {
    let page = 0; audio.rustle?.(1600, 0.09, 0.46);
    const leaf = () => ({ title: t('守鐘長日誌', 'Journal of the Head Warden'), text: diaryPages[page].replace(/^(守鐘長日誌|Journal of the Head Warden)\s*/, ''), leave: page < diaryPages.length - 1 ? undefined : t('闔上', 'Close it'),
      choices: page < diaryPages.length - 1 ? [{ label: t('翻頁', 'Turn the page'), main: true, run: () => {
        page++; audio.rustle?.(1500, 0.08, 0.4);
        // The inventory copy contains the final page and the pin. Don't reveal them on opening.
        if (page === diaryPages.length - 1 && !state.f068_diary) { state.f068_diary = true; save(); record(); }
        return true;
      } }] : state.f068_pin ? [] : [{ label: t('收下銷軸', 'Take the pin'), main: true, run: () => { state.f068_pin = true; audio.take?.(); save(); record(); } }] });
    game.talk.say(leaf);
  });
  add('roster', site('roster'), () => state.f068_registry ? t('名冊台', 'The register') : t('翻開名冊', 'Open the register'), () => {
    if (!state.f068_registry) { state.f068_registry = true; audio.rustle?.(1600, 0.09, 0.46); save(); record(); read('registry', registryLine, t('名冊', 'The register')); }
    else game.trade.returning('registry');
  });
  add('line', site('line'), () => pos.z > fogGate.z && both(state) && !state.f068_mourner_defeated && !state.f068_waiting && !game.boss?.awake
    ? t('穿過灰幕', 'Pass through the veil') : '', () => game.scenes.through(), { range: fogGate.w / 2 });

  // ── Fires ──────────────────────────────────────────────────────────────────
  for (const [id, f] of Object.entries(fires)) add('fire:' + id, f.at, () => f.flag && !state[f.flag] ? t('把火點起來', 'Kindle the fire') : t('在火旁歇一會', 'Rest by the fire'), () => game.rest(id), { range: 2.3 });

  // ── What can be picked up ──────────────────────────────────────────────────
  add('lamp', wellLamp, () => state.f068_lamp ? '' : t('取下提燈', 'Take the lamp'), () => {
    state.f068_lamp = true; audio.take?.(); save(); record(); game.lamp(true);
    read('lamp', t('掛在老井上，沒有主人，油卻是滿的。\n\n按 G 點燈或熄燈。', 'It hung on the old well. It belongs to no one, and yet it is full of oil.\n\nPress G to light it or put it out.'), t('井邊的提燈', 'The lamp from the well'));
  });
  function take(f) {
    if (state.taken.includes(f.id)) return;
    state.taken.push(f.id); audio.take?.();
    if (f.plates) { state.plates += f.plates; hud.notice(t(`銘牌 × ${f.plates}`, `Plates × ${f.plates}`), 3); }
    if (f.item) game.give(f.item, f.n ?? 1);
    glint(); save();
  }
  // A box that somebody did lock. Nobody stands picking at it with a blade at their back.
  const locks = createLocks(game);
  async function lift(f) {
    const closed = game.built.props.children.find(m => m.userData.name === 'chest' && m.userData.places.some(p => p.id === f.id)); if (!closed) return;
    const i = closed.userData.places.findIndex(p => p.id === f.id), place = closed.userData.places[i];
    const { placeProps } = await import('./props.js');
    await placeProps([{ ...place, tag: closed.userData.tag, name: 'chest_open' }], game.built.props);
    closed.setMatrixAt(i, new game.T.Matrix4().makeScale(0, 0, 0));
    closed.instanceMatrix.needsUpdate = true; game.stage.touchShadows();
  }
  for (const f of city.finds.filter(f => f.lock)) {
    if (state.taken.includes(f.id)) lift(f);
    const [x, y, z] = f.at;
    add('lock:' + f.id, f.at, () => state.taken.includes(f.id) ? '' : f.ask, () => locks.pick(f.id, { tier: f.tier, title: t('上鎖的箱子', 'A locked box'),
      frame: game.talk.frame({ x, y, z }, f.yaw, { up: 0.5, back: 1.7, high: 0.75, aside: 0.5 }), opened: () => { take(f); lift(f); } }), { range: 1.8 });
  }
  for (const f of city.finds) if (!f.lock) add('find:' + f.id, f.at, () => state.taken.includes(f.id) || f.needs && !state[f.needs] ? '' : f.ask ?? t('撿起發亮的東西', 'Pick it up'), () => f.trap && game.foes.spring?.(f) ? undefined : take(f), { range: 1.8 });
  const fallen = { id: 'lost', range: 2.2, get at() { return state.lost?.at ?? [0, -999, 0]; }, label: () => state.lost ? t(`撿回掉落的銘牌（${state.lost.n}）`, `Recover your plates (${state.lost.n})`) : '',
    use() { const { n } = state.lost; state.plates += n; state.lost = null; audio.plates?.(3); hud.notice(t(`撿回 ${n} 塊銘牌`, `${n} plates recovered`), 3); glint(); save(); } };
  list.push(fallen);
  // What catches the light from the other end of a room.
  function glint() {
    const shown = city.finds.filter(f => !state.taken.includes(f.id) && (!f.needs || state[f.needs])).map(f => ({ x: f.at[0], y: f.at[1] + (f.up ?? 0.18), z: f.at[2], size: f.item === 'bronze' ? 0.7 : 0.55, tone: f.item === 'bronze' ? 0xffc07a : 0xe6e0ff }));
    if (state.lost) shown.unshift({ x: state.lost.at[0], y: state.lost.at[1] + 0.35, z: state.lost.at[2], size: 1.5, tone: 0xffa24a });
    if (!state.f068_lamp) shown.push({ x: wellLamp[0], y: wellLamp[1] + 0.5, z: wellLamp[2], size: 0.7, tone: 0xffd08a });
    fx.glints(shown);
  }
  glint();

  return {
    list, read, glint, take,
    // Nearest first. What stands on another storey does not count.
    near() {
      const out = [];
      for (const q of list) {
        const [x, y, z] = q.at; if (Math.abs(y - pos.y) > 1.5) continue;
        const distance = hypot(x - pos.x, (y - pos.y) * 0.6, z - pos.z); if (distance > q.range) continue;
        const prompt = q.label(); if (prompt) out.push({ id: q.id, distance, range: q.range, prompt, use: q.use });
      }
      const c = mech.call(pos); if (c && c.l.k === 1) out.push({ id: 'call:' + c.l.id, distance: 1.4, range: 2, prompt: t('拉鏈子，把它叫過來', 'Pull the chain and call it'), use: () => { mech.send(c.l, c.stop); } });
      return out;
    },
    // Walk away and the page closes.
    update() { if (locks.open && (game.fight.engaged() || game.player.hp <= 0)) locks.close(); if (reading && hypot(pos.x - reading.x, pos.z - reading.z) + Math.abs(pos.y - reading.y) > 3.2) { hud.notice(''); reading = null; } },
    get reading() { return !!reading && !!hud.told; }, close() { hud.notice(''); reading = null; },
    // Where a flame may take you. Not until both bells have rung: before that, the way back is part of the way.
    open: () => both(state) ? lit(state) : [], goods, locks,
  };
}
