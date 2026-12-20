// Life-skill spots of floor 24: fishing at the five waters and mining at the three veins, plus the one-at-a-time host that the herb spots and
// the two brewers (葛芸, 棠梨) use to run the shared minigames. Rules only; the panel is mounted by the caller (`ctx.mount`). No Three.js here.
// The shared module is imported only when minigame-flag.js is on, so a repo without docs/shared/minigames sends no request for it.
import { keys } from './store.js';
import { minigames as enabled } from './minigame-flag.js';
import { fishingSpots, fish, ores } from './life-data.js';

export const MG_URL = '../../shared/minigames/';
export const reach = 2.4;
let loading = null;
// The feature check: null when the flag is off (nothing is fetched) or the import fails.
export function loadMinigames(on = enabled, base = MG_URL) {
  if (!on) return Promise.resolve(null);
  loading ??= Promise.all([import(base+'index.js'),import(base+'panel.js')])
    .then(([core,panel]) => (core.createMinigame && panel.mountMinigamePanel ? {...core,mountMinigamePanel:panel.mountMinigamePanel} : null)).catch(() => null);
  return loading;
}

const two = n => String(n).padStart(2,'0');
const dayOf = d => d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
export const inHours = (h, w) => !w || (w[0] <= w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1]);
// The fish that can bite here now: hour, weather and season (冬夜 only in the winter event).
export const fishHere = (zone, {hour, weather, winter = false}) => fish.filter(f => f.zones.includes(zone) && inHours(hour,f.hours) && f.weather.includes(weather) && (f.season === '全年' || winter));
export const zoneNames = Object.fromEntries(fishingSpots.map(s => [s.zone,s.name]));

// `ctx`: mg (the loaded module or null), store, bag, sfx, hours(), weather(), winter(), bossDown(), fighting(), busy(), hurt(), say(text),
// names(id), mount(game,{title,names,onDone}) -> {destroy()}, caught(item,info), now() -> Date, seed() -> number.
export function createLife(ctx) {
  const {store,bag,sfx} = ctx, now = ctx.now ?? (() => new Date()), say = t => ctx.say?.(t);
  let game = null, panel = null, kind = null, onDone = null, lastHp = null, settled = false;
  const load = (key, fallback) => {
    try { const d = JSON.parse(store?.getItem(key) ?? 'null'); return d?.version === 1 ? d : fallback(); } catch { return fallback(); }
  };
  const fishing = load(keys.fishing,() => ({version:1,kit:1,caught:{},best:{}}));
  for (const id of Object.keys(fishing.caught ?? {})) if (!fish.some(f => f.item === id)) delete fishing.caught[id];
  const mining = load(keys.mining,() => ({version:1,day:'',used:{},next:{}}));
  const put = (key, data) => { try { store?.setItem(key,JSON.stringify(data)); } catch { /* the record is lost, play goes on */ } };
  const today = () => { const d = dayOf(now()); if (mining.day !== d) { mining.day = d; mining.used = {}; } };
  const veinState = o => { today(); return (mining.used[o.id] ?? 0) >= o.dailyLimit ? 'spent' : (mining.next[o.id] ?? 0) > now().getTime() ? 'respawning' : 'ready'; };

  // Runs one minigame. `done(result)` is called once: success, skipped, fail or aborted.
  function play(type, opts, title, done) {
    if (!ctx.mg || game) return null;
    const g = ctx.mg.createMinigame(type,{...opts,seed:opts.seed ?? ctx.seed?.() ?? (Date.now() & 0x7fffffff)});
    if (!g) return null;
    game = g; kind = type; onDone = done; settled = false; lastHp = ctx.hurt?.() ?? null;
    g.on('success',() => settle(g.result())); g.on('fail',() => settle(g.result())); // abort ends in 'fail' too
    panel = ctx.mount?.(g,{title,names:opts.names}) ?? null;
    sfx?.play('quest-page');
    return {game:g,abort:() => close()};
  }
  function settle(r) {
    if (settled) return;
    settled = true;
    const f = onDone;
    panel?.destroy?.(); panel = null; game = null; kind = null; onDone = null;
    f?.(r);
  }
  // Leaving midway: the game is aborted and its owner refunds what it took.
  function close() {
    if (!game) return false;
    const g = game;
    if (g.result().status === 'playing') g.abort();
    settle(g.result());
    return true;
  }

  function cast(spot) {
    if (spot.postBoss && (!ctx.bossDown?.() || ctx.fighting?.())) return say('閘室還不能釣魚'),true;
    const hour = ctx.hours(), weather = ctx.weather?.() ?? 'clear', species = fishHere(spot.zone,{hour,weather,winter:Boolean(ctx.winter?.())});
    if (!species.length) return say('這個時段與天氣，'+spot.name+'沒有魚上鉤'),true;
    if (bag.count('bait') < 1) return say('要先買蟹肉餌（繫舟雜貨店）才能下竿'),true;
    bag.remove('bait',1); // the bait goes with the cast; a snapped line does not give it back
    const at = {zone:spot.zone,hours:hour,weather};
    play('fishing',{species,zone:spot.zone,hour,weather,bait:true},'釣魚｜'+spot.name,r => {
      if ((r.status === 'success' || r.status === 'skipped') && r.item && bag.add(r.item,1)) {
        fishing.caught[r.item] = (fishing.caught[r.item] ?? 0)+1;
        if (r.size) fishing.best[r.item] = Math.max(fishing.best[r.item] ?? 0,r.size);
        put(keys.fishing,fishing); sfx?.play('pickup-common');
        say('釣到'+ctx.names(r.item)+(r.size ? '（'+r.size+' cm）' : ''));
        ctx.caught?.(r.item,{...at,quality:r.quality});
      } else say(r.status === 'aborted' ? '收竿了，餌沒有拿回來' : '魚跑了');
    });
    return true;
  }
  function dig(o) {
    const s = veinState(o);
    if (s === 'spent') return say(o.site+'今天已經挖了 '+o.dailyLimit+' 次'),true;
    if (s === 'respawning') return say(o.site+'的礦面還沒鬆開，晚點再來'),true;
    play('mining',{ore:o},'採礦｜'+o.site,r => {
      if (r.status === 'aborted') return say('放下了礦鎬');
      today(); mining.used[o.id] = (mining.used[o.id] ?? 0)+1; mining.next[o.id] = now().getTime()+o.respawn*60e3; put(keys.mining,mining);
      if ((r.status === 'success' || r.status === 'skipped') && bag.add(o.item,1)) { sfx?.play('pickup-common'); say('採到'+o.name+' ×1'); }
      else say('礦塊崩碎了，什麼也沒拿到');
    });
    return true;
  }

  return {
    get on() { return Boolean(ctx.mg); },
    get opened() { return Boolean(game); },
    get playing() { return kind; },
    get current() { return game; },
    get record() { return {fishing,mining}; },
    play,veinState,
    attach(m) { ctx.mg = m; },
    spots() {
      if (!ctx.mg) return [];
      return [
        ...fishingSpots.filter(s => !s.postBoss || ctx.bossDown?.()).map(s => ({name:'life:fish:'+s.zone,center:[s.x,s.y],reach,label:'釣魚（'+s.name+'）'})),
        ...ores.map(o => ({name:'life:ore:'+o.id,center:[o.x,o.y],reach,label:'採礦：'+o.name+(veinState(o) === 'ready' ? '' : '（'+(veinState(o) === 'spent' ? '今天挖完了' : '還沒鬆開')+'）')}))
      ];
    },
    // Marks for the map: one per fishing spot and vein.
    marks() {
      if (!ctx.mg) return [];
      return [...fishingSpots.filter(s => !s.postBoss || ctx.bossDown?.()).map(s => ({key:'life:fish:'+s.zone,kind:'fish',center:[s.x,s.y],name:s.name}))
        ,...ores.map(o => ({key:'life:ore:'+o.id,kind:'ore',center:[o.x,o.y],name:o.site}))];
    },
    use(name) {
      if (!ctx.mg || game || ctx.busy?.()) return false;
      const [,what,id] = name.split(':');
      if (what === 'fish') { const s = fishingSpots.find(x => x.zone === id); return s ? cast(s) : false; }
      if (what === 'ore') { const o = ores.find(x => x.id === id); return o ? dig(o) : false; }
      return false;
    },
    // A hit while playing gives up the game.
    update() {
      if (!game) return;
      const hp = ctx.hurt?.() ?? null;
      if (hp !== null && lastHp !== null && hp < lastHp-.01) { close(); say('被打斷了'); }
      lastHp = hp;
    },
    view:() => null,
    advance:() => false,
    choose:() => false,
    skip:() => close(),
    close
  };
}
