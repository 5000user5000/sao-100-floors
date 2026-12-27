// ai_assisted: true · human_reviewed: false
// Hands-on work of this floor: S24 minigames (ore veins, shore fishing, the smokehouse, the anvil) and
// S20 weapon enhancement at Klaus's smithy, up to +8 as items/item-f015-tide-cleaver-falchion.md sets it.
import { createForge } from '../../shared/forge/forge.js';
import { createMinigame } from '../../shared/minigames/index.js';
import { mountMinigamePanel } from '../../shared/minigames/panel.js';
import { createMinigameSfx } from '../../shared/minigames/sfx.js';
import { fileUrl, knownUrl } from './disc/files.js';
import { isEn, say, CRAFT_FISH_EN, CRAFT_JOB_EN } from './i18n-en.js';

const ART = new URL('../../shared/minigames/assets/', import.meta.url);
const SHORE = new URL('./textures/fishing_shore.webp', import.meta.url).href; // the real view from this bay

/* ---------------------------------------------------------------- weapon enhancement (S20) */
export const MAX_ENHANCE = 8, GAIN_PER_LEVEL = 0.03;
const RATES = [1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4];
const FORGED = ['hammer', 'sword', 'rapier', 'falchion'];
/** Working the steel yourself steadies the result: added to the success rate. */
export const HAND_BONUS = { poor: 0, normal: 0.03, good: 0.08, perfect: 0.15 };
const enhanceCost = (level) => ({
  inputs: { weathered_steel_ore: Math.ceil(level / 3), ...(level > 3 ? { salt_shell_shard: Math.ceil((level - 3) / 2) } : {}), ...(level > 6 ? { sluice_gear_core: 1 } : {}) },
  fee: 120 * level
});

/** Level of a weapon in a saved `state.forge`; also used by the boss arena, which has no smithy. */
export function enhanceLevel(saved, weaponId) {
  const g = Object.values(saved?.gear || {}).find((x) => x?.base === weaponId && !x.shattered);
  return Number.isInteger(g?.level) ? Math.min(MAX_ENHANCE, Math.max(0, g.level)) : 0;
}
export const enhanceMult = (level) => 1 + GAIN_PER_LEVEL * level;

export function createSmithy(state) {
  let bonus = 0;
  const purse = {
    count: (id) => (id === 'col' ? state.col : state.materials[id] || 0),
    add(id, n) { if (id === 'col') state.col += n; else state.materials[id] = (state.materials[id] || 0) + n; return true; },
    remove(id, n) { if (purse.count(id) < n) return false; purse.add(id, -n); return true; }
  };
  const forge = createForge({
    workshopId: 'f015-klaus',
    inventory: purse,
    rng: () => Math.max(0, Math.random() - bonus),
    recipes: FORGED.map((id) => ({ id: `bring:${id}`, inputs: {}, output: { equipment: { base: id, maxDurability: 100 } } })),
    enhance: { rates: RATES, cost: enhanceCost, onFail: 'keep', failWear: 0 } // wear stays with S16 (state.durability)
  });
  if (state.forge) forge.load(state.forge);
  const piece = (id) => {
    const found = forge.list().find((g) => g.base === id);
    if (found) return found;
    const made = forge.craft(`bring:${id}`, { opId: `bring:${id}`, maker: 'klaus' }); // the weapon the player already carries
    return made.ok ? forge.list().find((g) => g.base === id) : null;
  };
  return {
    level: (id) => enhanceLevel(forge.toJSON(), id),
    next(id) {
      const level = this.level(id);
      if (level >= MAX_ENHANCE) return null;
      const cost = enhanceCost(level + 1);
      return { to: level + 1, rate: RATES[level], ...cost, ready: state.col >= cost.fee && Object.entries(cost.inputs).every(([k, n]) => purse.count(k) >= n) };
    },
    /** One press of the button is one `opId`, so a repeated press never pays twice. */
    enhance(id, { quality, opId }) {
      const g = piece(id);
      if (!g) return { ok: false, reason: 'unknown' };
      bonus = HAND_BONUS[quality] || 0;
      const res = forge.enhance(g.uid, { opId });
      bonus = 0;
      if (res.ok) state.forge = forge.toJSON();
      return res;
    }
  };
}

/* ---------------------------------------------------------------- minigames (S24) */
/** Fish of the salt fjord. `hours` and `weather` follow the floor's own clock and sky. */
const FISH = [
  { id: 'f015-herring', name: '鹽峽鯡', item: 'fjord_fish', rarity: 'common', size: [18, 32], strength: 0.6, wait: [2, 5], nibbles: [0, 2], biteWindow: 0.8, pattern: ['swim', 'rest', 'swim', 'dart'] },
  { id: 'f015-cod', name: '潮痕鱈', item: 'fjord_fish', rarity: 'common', size: [35, 70], strength: 0.85, wait: [3, 6], nibbles: [1, 2], biteWindow: 0.7, pattern: ['swim', 'run', 'rest'] },
  { id: 'f015-bass', name: '鋼柱鱸', item: 'fjord_fish', rarity: 'uncommon', size: [40, 65], strength: 1, wait: [4, 7], nibbles: [1, 3], biteWindow: 0.6, pattern: ['run', 'rest', 'dart', 'rest'], minCast: 8 },
  { id: 'f015-eel', name: '霧沼銀鰻', item: 'fjord_fish', rarity: 'rare', size: [60, 105], strength: 1.1, wait: [5, 9], nibbles: [2, 4], biteWindow: 0.5, pattern: ['dart', 'rest', 'dart', 'run'], hours: [18, 6] },
  { id: 'f015-wolffish', name: '深閘狼魚', item: 'fjord_fish', rarity: 'legendary', size: [90, 150], strength: 1.35, wait: [7, 12], nibbles: [2, 4], biteWindow: 0.42, pattern: ['run', 'dart', 'rest', 'run', 'dart'], minCast: 13 }
];
const JOBS = {
  ore: {
    type: 'mining',
    title: () => say('敲採風蝕精鋼礦脈', CRAFT_JOB_EN.ore.title),
    opts: () => ({ ore: { id: 'f015-steel', name: say('風蝕精鋼', CRAFT_JOB_EN.ore.itemName), item: 'weathered_steel_ore', hardness: 0.55, cracks: 3, drift: 28, hits: 2 } })
  },
  fish: {
    type: 'fishing',
    title: () => say('鯡魚灣・岸邊垂釣', CRAFT_JOB_EN.fish.title),
    opts: ({ hour, weather }) => ({ species: isEn() ? FISH.map((f) => ({ ...f, name: CRAFT_FISH_EN[f.id] || f.name })) : FISH, hour, weather })
  },
  smoke: {
    type: 'cooking',
    title: () => say('煙燻屋・燻製峽灣魚排', CRAFT_JOB_EN.smoke.title),
    opts: () => ({ dish: { id: 'f015-fillet', name: say('煙燻峽灣魚排', CRAFT_JOB_EN.smoke.itemName), item: 'item-f015-smoked-fjord-fillet', vessel: 'pan', steps: [{ do: 'chop', count: 4 }, { do: 'heat', band: 'mid', secs: 3 }, { do: 'flip', at: 0.45 }, { do: 'heat', band: 'low', secs: 2 }, { do: 'serve', at: 0.85 }] } })
  },
  anvil: {
    type: 'smithing',
    title: () => say('克勞斯工坊・親手鍛打', CRAFT_JOB_EN.anvil.title),
    opts: () => {
      const sp = isEn() ? CRAFT_JOB_EN.anvil.spots : ['刃口', '刃脊'];
      return { recipe: { id: 'f015-temper', name: say('兵刃強化', CRAFT_JOB_EN.anvil.itemName), item: 'temper', glow: say('橙紅', CRAFT_JOB_EN.anvil.glow), spots: sp, strikes: [{ spot: sp[1], force: 'heavy' }, { spot: sp[0], force: 'light' }, { spot: sp[0], force: 'light' }] } };
    }
  }
};

/**
 * One dialog for all of them. `lock()` is the page's own pause; `sound()` gives {volume, muted}.
 * `open` resolves with the result, or null when the player closed it.
 */
export function createCraftDialog({ lock, sound, still = () => false }) {
  let dialog = null, panel = null, settle = null, sfx = null, detach = null, current = null;
  const build = () => {
    const d = document.createElement('dialog');
    d.id = 'f15-craft-dialog';
    d.setAttribute('aria-labelledby', 'f15-craft-title');
    d.innerHTML = `<div class="f15-puzzle-shell"><div class="f15-puzzle-head"><div><small>LIFE SKILL</small><h2 id="f15-craft-title"></h2></div>
      <button type="button" class="f15-puzzle-close" aria-label="離開">✕</button></div><div class="f15-craft-mount"></div>
      <p class="f15-puzzle-tip">按住畫面或空白鍵操作 · 「自動完成」以普通品質結束</p></div>`;
    document.body.append(d);
    d.querySelector('.f15-puzzle-close').addEventListener('click', () => d.close());
    d.addEventListener('close', () => {
      detach?.(); panel?.destroy();
      panel = detach = null;
      const done = settle;
      settle = null;
      lock();
      done?.(null);
    });
    return d;
  };
  return {
    get open() { return !!dialog?.open; },
    async play(job, context = {}) {
      dialog ??= build();
      if (dialog.open) return null;
      const { type, title, opts } = JOBS[job];
      // The painted shore is optional: after a short wait the game opens with its own background.
      if (type === 'fishing' && !knownUrl(SHORE)) { await Promise.race([fileUrl(SHORE).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]); if (dialog.open) return null; }
      const game = createMinigame(type, { ...opts(context), seed: Math.floor(Math.random() * 1e9), assist: true });
      current = game;
      const { volume, muted } = sound();
      sfx ??= createMinigameSfx({ volume });
      sfx.setVolume(volume); sfx.setEnabled(!muted);
      detach = sfx.attach(game);
      dialog.querySelector('.f15-puzzle-close').setAttribute('aria-label', say('離開', 'Close'));
      dialog.querySelector('.f15-puzzle-tip').textContent = say('按住畫面或空白鍵操作 · 「自動完成」以普通品質結束', 'Hold screen or Space to act · Auto-finish completes at Normal quality');
      dialog.querySelector('#f15-craft-title').textContent = typeof title === 'function' ? title() : title;
      const mount = dialog.querySelector('.f15-craft-mount');
      mount.textContent = '';
      return new Promise((resolve) => {
        settle = resolve;
        panel = mountMinigamePanel(mount, game, {
          art: type === 'fishing' ? { base: ART, background: knownUrl(SHORE) || undefined } : ART, icons: false, reducedMotion: still() || undefined,
          onDone(result) {
            const done = settle;
            settle = null;
            setTimeout(() => { if (dialog.open && current === game) dialog.close(); done?.(result); }, 1100); // time to see the result
          }
        });
        dialog.showModal();
        lock();
      });
    }
  };
}

/** How many pieces a finished game is worth; 0 when it failed or was left. */
export const yieldOf = (r) => (!r || (r.status !== 'success' && r.status !== 'skipped') ? 0 : { poor: 1, normal: 1, good: 2, perfect: 3 }[r.quality] ?? 1);

/** The fishing shore below the drying racks of Herring Bay. */
export const FISHING_SPOT = Object.freeze({ id: 'fish_herring', type: 'fishing', x: -246, y: 19.6, z: 2430, radius: 9, label: '[E] 在岸邊垂釣' });
