// What names are worth: giving them back, spending them, and what the cold and the blade do to you · MIT · AI-assisted · @5000user5000
import { createForge } from '../../shared/forge/forge.js';
import { createShop } from '../../shared/shop/shop.js';
import { createStatus } from '../../shared/status/status.js';
import { city } from './level/index.js';
import { goods } from './lore.js';
import { t, en } from './words.js';

const { max } = Math;
// Numbers in one place, so that the tests can read them too.
export const rates = {
  back: n => 5 + 3 * n, most: 10, hp: 12, sp: 10, arm: 0.06, edge: 0.09, oil: 0.28,
  frost: { limit: 4, thaw: 5, seconds: 30, damage: 1.25 },
  shelf: { oil: 5, warmstone: 4, thread: 6, chart: 9 }, whet: level => ({ inputs: { bronze: level < 3 ? 1 : 2 }, fee: 4 + level * 3 }), steps: 5,
};
export const bodyOf = s => ({ hp: 100 + rates.hp * s.vigour, sp: 100 + rates.sp * s.breath });

// Whoever takes a plate back reads it out first. There are more of these than anybody could read in a night.
const roll = en ? ['Mark, a ferryman', 'Hedda, who dyed cloth', 'Old Pell, and his dog', 'Two sisters. No surname', 'Anselm, a baker’s boy', 'Ruth, midwife', 'Corin, who owed everyone', 'Bram, bell-founder', 'Lise, sixteen', 'Osric, lamp-cleaner', 'Nan. Just Nan', 'Tobias, who could not swim']
  : ['馬克，擺渡的', '赫妲，染布的', '老裴，還有他的狗', '兩姊妹，沒有姓', '安森，麵包店學徒', '露絲，接生婆', '柯林，欠過每個人錢', '布拉姆，鑄鐘匠', '莉絲，十六歲', '奧斯里克，擦燈的', '奶奶。大家都只叫她奶奶', '托比，不會游泳'];

export function createTrade(game) {
  const { state, player, hud, audio, hero, save, record, seen } = game;

  // ── The one purse, and the bag ─────────────────────────────────────────────
  const zones = city.zones.map(z => z.id);
  const inventory = {
    count: id => id === 'plates' ? state.plates : id === 'chart' ? Number(zones.every(z => seen.level(68, z) !== 'hidden')) : state.bag[id] ?? 0,
    canAdd(id, n) { return id === 'plates' || this.count(id) + n <= (id === 'chart' ? 1 : 99); },
    add(id, n) {
      if (!this.canAdd(id, n)) return false;
      if (id === 'plates') state.plates += n;
      else if (id !== 'chart') state.bag[id] = this.count(id) + n;
      return true;
    },
    remove(id, n) { if (this.count(id) < n || id === 'chart') return false; if (id === 'plates') state.plates -= n; else if (!(state.bag[id] -= n)) delete state.bag[id]; return true; },
  };
  // The sword is one piece in the shared forge's book. Only Holen works on it.
  const forge = createForge({ recipes: [{ id: 'own-sword', inputs: {}, output: { equipment: { base: 'travellers-sword', maxDurability: 100 } } }], inventory, workshopId: 'f68-holen', rng: Math.random, currency: 'plates', enhance: { rates: Array(rates.steps).fill(1), cost: rates.whet, onFail: 'keep' } });
  if (state.forge) forge.load(state.forge); if (!forge.list().length) forge.craft('own-sword', { maker: 'traveller', opId: 'own-sword' });
  const sword = () => forge.list()[0], keep = () => { state.forge = forge.toJSON(); };
  const shop = createShop({ id: 'f068-pedlar', shelf: { oil: { price: rates.shelf.oil }, warmstone: { price: rates.shelf.warmstone }, thread: { price: rates.shelf.thread }, chart: { price: rates.shelf.chart, stock: 1 } }, now: () => Date.now(),
    wallet: { col: () => state.plates, add: n => { state.plates += n; } }, inventory,
    persist(book) {
      const old = state.stock;
      state.stock = book;
      if (save()) return true;
      state.stock = old;
      return false; // The shared shop rolls back the purse, bag and transaction ID.
    },
  });
  if (state.stock) shop.load(state.stock);
  // The only map never restocks. Its receipt and the payment share one floor snapshot.
  // Reveal it only after payment is durable, and replay delivery if exploration storage failed.
  function deliverChart() {
    if (shop.stock('chart') !== 0 || inventory.count('chart')) return;
    seen.chart(68, zones);
    if (seen.warning) hud.warn(seen.warning);
  }
  deliverChart();

  // ── What clings to you ─────────────────────────────────────────────────────
  // One mark thaws every five game seconds. A fresh hit resets the thaw clock.
  // Only a full gauge starts the shared ailment timer. Never refresh it on hit.
  const frost = rates.frost;
  let thawLeft = 0;
  const marks = () => Math.ceil(thawLeft / frost.thaw);
  const incoming = () => status.has('chill') ? frost.damage : 1;
  const status = createStatus({
    vitals: { get now() { return player.hp; }, get max() { return player.max; }, hurt(n) { player.hp = max(1, player.hp - n * incoming()); player.flash = max(player.flash, 0.16); } },
    kinds: {
      chill: { name: t('凍傷', 'Frostbite'), glyph: t('凍傷', 'Frostbite'), text: t('受到傷害增加 25%。在火旁休息或使用暖石可解除。', 'Take 25% more damage. Rest at a fire or use a warm stone to recover.'), seconds: frost.seconds },
      bleed: { name: t('流血', 'Bleeding'), glyph: '血', text: t('慢慢失血。', 'Losing blood.'), seconds: 6, every: 1, percent: 0.025 },
    },
    buffs: { oil: { name: t('灰油', 'Ember oil'), glyph: '焰', text: t('劍上有火。', 'The blade is burning.') }, warm: { name: t('暖石', 'Warm stone'), glyph: '暖', text: t('不會累積凍傷值。', 'Prevents frost buildup.'), pace: true } },
    casts: { jagged: { bleed: 0.6 } },
  });
  let count = Date.now();
  const stamp = kind => `${kind}-${count++}`;

  // ── Giving names back ──────────────────────────────────────────────────────
  const gains = { vigour: [t('生命', 'Health'), s => `${bodyOf(s).hp} → ${bodyOf(s).hp + rates.hp}`], breath: [t('體力', 'Stamina'), s => `${bodyOf(s).sp} → ${bodyOf(s).sp + rates.sp}`], arm: [t('劍力', 'Sword'), s => `＋${Math.round(rates.arm * 100)}%`] };
  function giveBack(kind) {
    const cost = rates.back(state.returned); if (state.plates < cost || state[kind] >= rates.most) return false;
    state.plates -= cost; state.returned++; state[kind]++;
    if (!save()) { state.plates += cost; state.returned--; state[kind]--; return false; }
    game.fight.tune(api.body); player.hp = player.max; audio.plates?.(4); audio.chime?.(); record(); return true;
  }
  const unsaved = t('進度無法儲存。銘牌還在你身上。', 'Could not save. You still have your plates.');
  function returning(where, frame) {
    const oren = where === 'oren'; let said = '';
    return game.talk.say(() => {
      const cost = rates.back(state.returned), short = state.plates < cost;
      return { title: oren ? t('奧倫　·　歸還', 'Oren · Returning') : t('名冊台　·　歸還', 'The register · Returning'), frame, long: true, leave: t('好了', 'Done'),
        text: said || (oren ? t('「放在桌上就好。我念一個，你就放一塊。」', '“Set them on the table. I read one, you put one down.”') : t('名冊旁有一排空釘子。你把銘牌掛回去，照著上面的字念。', 'There is a row of empty nails beside the register. You hang the plates back up, and read what is on them.')) ,
        choices: Object.entries(gains).map(([kind, [name, change]]) => ({ label: `${name}　${change(state)}`, sub: state[kind] >= rates.most ? t('已經到頂了', 'It can go no higher') : t(`銘牌 ${cost} 塊（身上 ${state.plates}）`, `${cost} plates (you carry ${state.plates})`), off: short || state[kind] >= rates.most,
          run: () => { if (giveBack(kind)) { const i = state.returned * 3; said = [0, 1, 2].map(k => t(`「${roll[(i + k) % roll.length]}。」`, `“${roll[(i + k) % roll.length]}.”`)).join('\n') + '\n\n' + t('念完以後，胸口輕了一點。', 'When they have all been said, your chest feels lighter.'); } else said = unsaved; return true; } })) };
    });
  }
  // ── Holen's anvil ──────────────────────────────────────────────────────────
  function smith(frame, lead) {
    let said = lead;
    return game.talk.say(() => {
      const { level } = sword(), next = level + 1, done = level >= rates.steps, { inputs, fee } = rates.whet(next), poor = inventory.count('bronze') < inputs.bronze || state.plates < fee;
      return { title: t('霍倫　·　鐵砧', 'Holen · The Anvil'), text: said, frame, long: true, choices: done ? [] : [{ label: t(`補劍　＋${level} → ＋${next}`, `Mend the sword  +${level} → +${next}`), main: true, off: poor,
        sub: t(`鐘銅 ${inputs.bronze}（有 ${inventory.count('bronze')}）　銘牌 ${fee}（有 ${state.plates}）`, `Bell bronze ${inputs.bronze} (${inventory.count('bronze')})  Plates ${fee} (${state.plates})`),
        run: () => { const r = forge.enhance(sword().uid, { opId: stamp('whet') }); if (r.ok) { keep(); audio.hammer?.(); setTimeout(() => audio.hammer?.(), 340); setTimeout(() => audio.chime?.(), 760); save(); record(); said = r.level >= rates.steps ? t('他把劍舉到耳邊，彈了一下，聽到聲音完全停下來為止。\n\n「行了。再敲下去，它就要變回一口鐘了。」', 'He holds the sword to his ear, flicks it, and listens until the sound has quite gone.\n\n“That’ll do. Any more and it’ll want to be a bell again.”') : t('錘子落下去，整間棚子都跟著響。\n\n「聽見沒有？它記得自己是什麼。」', 'The hammer falls, and the whole shed rings with it.\n\n“Hear that? It remembers what it was.”'); } return true; } }] };
    });
  }
  // ── The pedlar's cart ──────────────────────────────────────────────────────
  const chart = { name: t('鐸瓦倫舊圖', 'An old plan of Dolvarren'), about: t('灰落以前畫的。', 'Drawn before the ash.') };
  const brief = { oil: t('抹在劍上，四十五秒', 'For the blade, forty-five seconds'), warmstone: t('解除凍傷，保暖兩分鐘', 'Cures frostbite and keeps you warm for two minutes'), thread: t('回到上一堆火', 'Back to the last fire') };
  function pedlar(frame, lead) {
    let said = lead;
    return game.talk.say(() => ({ title: t('行商　·　車上的東西', 'The pedlar · What is on the cart'), text: said + '\n\n' + t(`身上的銘牌：${state.plates}`, `Plates carried: ${state.plates}`), frame, long: true, leave: t('先這樣', 'That is all'),
      choices: Object.keys(rates.shelf).map(id => {
        const q = shop.quote(id), map = id === 'chart', count = inventory.count(id), full = !inventory.canAdd(id, 1);
        const sub = map ? full || q.buyReason ? t('收在地圖裡了', 'Already in your map') : chart.about
          : full ? t('行囊已滿（99）', 'Pack full (99)') : `${brief[id]}（${count}）`;
        return {
          label: `${map ? chart.name : goods[id].name}　${q.buy ?? '—'}`, sub,
          off: !!q.buyReason || full || state.plates < q.buy,
          run() {
            const r = shop.buy(id, 1, { txId: stamp('buy') });
            if (!r.ok) {
              said = r.reason === 'save_failed' ? unsaved : t('這次沒買成。', 'The sale fell through.');
              return true;
            }
            if (map) deliverChart(); else game.quick ??= id;
            audio.plates?.(1);
            const name = roll[(state.plates + state.returned) % roll.length];
            said = t(`他先把銘牌拿到燈下，念了一遍：「${name}。」\n念完才收進盒子。「拿去吧。」`, `He holds the plate up to the lamp and reads it aloud: “${name}.”\nOnly then does he put it in the box. “It’s yours.”`);
            return true;
          },
        };
      }) }));
  }

  const api = {
    get body() { return bodyOf(state); }, get edge() { return sword().level; }, status, forge, shop, inventory,
    get incoming() { return incoming(); },
    get power() { return (1 + rates.arm * state.arm + rates.edge * sword().level) * (1 + status.power('oil')); }, get pace() { return status.pace; },
    returning, smith, pedlar, giveBack,
    use(id) {
      if (id === 'oil') { status.boost('oil', rates.oil, 45); audio.ignite?.(); game.fx.spark(hero.blade.end, 'ember', 30); }
      else if (id === 'warmstone') { thawLeft = 0; status.clear(['chill']); status.boost('warm', 0.06, 120); audio.breath?.(1); }
      else if (id === 'thread') { if (game.fight.engaged() && game.boss?.awake) { hud.notice(t('火苗一亮就滅了。這裡的風不讓它走。', 'The wick flares and goes out. Something here will not let it leave.'), 4); return false; } setTimeout(() => game.rest(state.fire, { warp: true }), 250); }
      return true;
    },
    // A blow that landed on you, and who dealt it.
    struck(foe) {
      if (!foe || player.hp <= 0) return;
      if (foe.cold && !status.held('warm') && !status.has('chill')) {
        const count = marks() + 1;
        if (count < frost.limit) thawLeft = count * frost.thaw;
        else {
          thawLeft = 0;
          status.apply('chill');
          hud.notice(t('凍傷', 'Frostbite'), 3);
        }
      }
      if (foe.jagged) status.afflict('jagged');
    },
    update(dt) {
      thawLeft = player.hp > 0 ? max(0, thawLeft - dt) : 0;
      status.step(dt);
      hero.wear({ ash: status.has('chill') ? 0.34 : 0 });
      if (status.held('oil') && Math.random() < dt * 14) game.fx.spark(hero.blade.end, 'ember', 1);
    },
    reset() { thawLeft = 0; status.clear(); },
    view() {
      const effects = status.view();
      if (thawLeft > 0) {
        const count = marks(), value = count + '/' + frost.limit;
        effects.unshift({ id: 'frost-load', name: t('凍傷值', 'Frost buildup') + ' ' + value,
          glyph: t('凍傷值 ', 'Frost ') + value, left: Math.ceil(thawLeft), share: count / frost.limit,
          text: t('每五秒消退一格。累積滿時凍傷。', 'One mark fades every five seconds. A full bar causes frostbite.') });
      }
      return effects;
    },
  };
  return api;
}
