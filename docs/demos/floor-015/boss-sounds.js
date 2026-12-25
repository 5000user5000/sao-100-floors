// ai_assisted: true · human_reviewed: false
// What the Boss fight sounds like: every move of Crassus gets a warning, a swing and a landing of its own.
// The recordings are the combat takes of floor 024 (its SoundForge renders, no third-party samples) and the S09 set of
// floor 001; both are played from where they are, nothing is copied.

const F24 = '../../../../floor-024/sfx/combat/';
const takes = (id, n, gain, pitch = 1) => ({ files: Array.from({ length: n }, (_, i) => `${F24}${id}-${i + 1}.mp3`), gain, pitch });

/** Entries for the shared player. Gains were set by measured peaks, so a slam is the loudest thing in the hall. */
export const BOSS_SOUND_MAP = {
  plate: takes('boss-tick-plate', 3, 0.5), metal: takes('boss-tick-metal', 2, 0.55), glint: takes('boss-glint', 1, 1.1),
  stamp: takes('boss-stamp', 2, 0.8), swing: takes('boss-swing', 2, 0.95, 0.86), sweep: takes('boss-sweep', 2, 1.1),
  slam: takes('boss-slam', 2, 1.6, 0.92), grind: takes('boss-grind', 2, 1.1, 0.9), groan: takes('boss-groan', 1, 0.95),
  fall: takes('boss-fall', 1, 1.4), reel: takes('boss-reel', 1, 1.05), swell: takes('water-swell', 2, 0.7),
  surge: takes('water-surge', 1, 1.0), splash: takes('water-splash', 2, 0.75), toll: takes('bell-toll', 2, 1.0, 0.8),
  shell: takes('hit-chitin', 3, 0.85), shell_heavy: takes('hit-chitin-heavy', 2, 1.15), deflect: takes('hit-armor', 3, 0.7),
  chain_hit: takes('hit-armor-heavy', 2, 1.0, 0.85), crit: takes('crit', 3, 0.8), hurt: takes('hurt', 3, 0.95),
  hero_swing: takes('swing-kirito', 4, 0.55), hero_heavy: takes('swing-kirito-heavy', 2, 0.65), hero_thrust: takes('thrust', 3, 0.6),
  hero_charge: takes('skill-charge', 2, 0.55),
  crack: { file: 'combat-guard-break.ogg', gain: 1.1 },
  slam_low: { file: '../boss_slam.ogg', gain: 0.75, pitch: 0.8 }
};

// Each cue: [sound, seconds after the moment, gain, pitch]
const slam = { tell: [['groan', 0, 0.7, 1.15], ['plate', 0.35], ['plate', 0.5]], swing: [['swing', 0]], land: [['slam', 0], ['slam_low', 0], ['splash', 0.07]] };
const sweep = { tell: [0, 0.12, 0.24, 0.36, 0.48].map((t, i) => ['plate', t, 1, 1.25 - i * 0.09]).concat([['glint', 0.62]]), swing: [['sweep', 0]], land: [] };
const chain = { tell: [0, 0.2, 0.38, 0.54, 0.68].map((t, i) => ['metal', t, 1, 0.8 + i * 0.07]), swing: [['swing', 0, 1, 0.75], ['sweep', 0.08, 0.8, 0.85]], land: [['chain_hit', 0], ['slam_low', 0, 0.7]] };
const wave = { tell: [['swell', 0, 1, 0.8], ['swell', 0.55, 1.2, 0.95]], swing: [['surge', 0], ['sweep', 0, 0.8, 0.8]], land: [['splash', 0], ['slam_low', 0, 0.8]] };
export const MOVE_SOUNDS = {
  slam, slam_left: { ...slam, tell: [['plate', 0], ['plate', 0.14], ['groan', 0.1, 0.5, 1.3]] },
  saw_sweep: sweep, platform_sweep: sweep, platform_back: sweep,
  slide_charge: { tell: [0, 0.34, 0.62, 0.84, 1.0].map((t, i) => ['stamp', t, 0.8 + i * 0.1, 0.85 + i * 0.05]), swing: [['grind', 0, 1.2, 0.8], ['surge', 0, 0.6, 1.3]], land: [['splash', 0], ['slam_low', 0]] },
  leg_stomp: { tell: [['stamp', 0], ['stamp', 0.3], ['groan', 0.2, 0.5, 1.2]], swing: [['swing', 0, 0.8]], land: [['stamp', 0, 1.3, 0.8], ['slam', 0, 0.8], ['stamp', 0.16, 1.1, 0.9]] },
  salt_fling: { tell: [['grind', 0], ['grind', 0.5, 1, 1.15]], swing: [['swing', 0]], land: [['crack', 0, 0.6, 1.2]] },
  wave_wall: wave, dying_tidal: { ...wave, land: [['fall', 0], ['slam', 0], ['splash', 0.1]] },
  submerged_sweep: { tell: [['swell', 0], ['glint', 0.7]], swing: [['sweep', 0, 1, 0.85]], land: [['splash', 0, 1.2]] },
  chain_spin: chain, chain_back: chain,
  claw_grab: { tell: [['groan', 0, 0.8], ['plate', 0.45], ['plate', 0.6, 1, 1.15], ['plate', 0.72, 1, 1.3]], swing: [['swing', 0, 1, 1.1]], land: [['shell_heavy', 0, 1, 0.8]] },
  pillar_smash: { tell: [['groan', 0], ['grind', 0.5], ['grind', 1.0, 1.2, 1.1]], swing: [['swing', 0]], land: [['slam', 0], ['crack', 0.03], ['fall', 0.05]] },
  cable_cut: { tell: [0, 0.3, 0.55, 0.75, 0.9, 1.02].map((t, i) => ['metal', t, 1, 0.9 + i * 0.08]), swing: [['swing', 0, 0.8, 1.2]], land: [['chain_hit', 0], ['crack', 0]] },
  dive_burst: { tell: [['splash', 0], ['swell', 0.35, 1, 0.75], ['swell', 1.0, 1.3, 0.95]], swing: [['surge', 0, 1.2]], land: [['slam', 0], ['splash', 0], ['slam_low', 0]] }
};
/** Moments outside a blow. */
export const EVENT_SOUNDS = {
  pillar_hit: [['slam', 0], ['crack', 0], ['fall', 0.06], ['reel', 0.45]],
  stuck: [['slam', 0], ['crack', 0], ['fall', 0.06], ['reel', 0.5]],
  armour_off: [['crack', 0], ['shell_heavy', 0], ['grind', 0.05], ['reel', 0.3]],
  flood: [['toll', 0], ['groan', 0.2, 1, 0.8], ['surge', 0.35], ['surge', 1.4, 0.8, 0.85]],
  salt: [['crack', 0, 0.8]], parried: [['reel', 0.12]], died: [['groan', 0, 1.2, 0.7], ['fall', 0.68], ['slam_low', 0.7]],
  bell: [['toll', 0]]
};

const WARNING_LEVEL = 0.5; // a warning is heard clearly, and still leaves the blow the louder of the two

/** `play(name, {gain, pitch})` answers false while a file is not there; `cue` then answers false too. */
export function createBossSounds(play, { later = (fn, sec) => setTimeout(fn, sec * 1000), cancel = clearTimeout, random = Math.random, now = () => performance.now() / 1000 } = {}) {
  let pending = [], lastStep = -1;
  const one = ([name, , gain = 1, pitch = 1], level = 1) => play(name, { gain: gain * level, pitch: pitch * (0.96 + random() * 0.08) });
  function cue(list, warning = false) {
    let ok = true;
    for (const c of list) {
      const level = warning ? WARNING_LEVEL : 1;
      if (c[1] <= 0) ok = one(c, level) && ok;
      else { const id = later(() => one(c, level), c[1]); if (warning) pending.push(id); }
    }
    return ok;
  }
  const hush = () => { pending.forEach(cancel); pending = []; };
  return {
    tell(move) { hush(); return cue(MOVE_SOUNDS[move]?.tell || [], true); },
    swing(move) { hush(); return cue(MOVE_SOUNDS[move]?.swing || []); },
    land: (move) => cue(MOVE_SOUNDS[move]?.land || []),
    event: (name) => cue(EVENT_SOUNDS[name] || []),
    /** Eight legs land more often than an ear can follow, so only some are heard, softer from afar. */
    step(distance, speed = 1) {
      const t = now();
      if (t - lastStep < 0.2) return;
      lastStep = t;
      play('stamp', { gain: Math.min(0.75, 0.3 + speed * 0.06) * Math.min(1, 7 / Math.max(3, distance)), pitch: 0.7 + random() * 0.12 });
    },
    hush
  };
}
