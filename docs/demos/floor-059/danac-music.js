// The music of floor 59 (floors/floor-059/audio.md): scores in music/, written by floors/floor-059/tools/build_music.mjs, played
// by the shared score player (docs/shared/audio/synth). This module only picks the piece, sets its loudness and adds a little room.
import { unlockOnTap } from '../../shared/phone/sound.js';
import { createScorePlayer } from '../../shared/audio/synth/score-player.mjs';

// layers: scores that run together; volume: levels them to about −20 LUFS; room: share of reverberation
export const PIECES = {
  town: { layers: ['danac-town'], volume: 1.25, room: 0.16 },
  plateau: { layers: ['danac-plateau'], volume: 1.6, room: 0.34 },
  canyon: { layers: ['danac-canyon'], volume: 1.35, room: 0.3 },
  spire: { layers: ['spire-low', 'spire-bell'], volume: 1.05, room: 0.45 },
  boss: { layers: ['gale-boss'], volume: 0.84, room: 0.12 }
};

function echo(context, seconds = 2.6) { // a hall made of fading noise
  let seed = 59; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; // the same hall every time
  const n = Math.floor(context.sampleRate * seconds), buffer = context.createBuffer(2, n, context.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buffer.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += 0.35 * (random() * 2 - 1 - low); d[i] = low * (1 - i / n) ** 3; } }
  const node = context.createConvolver(); node.buffer = buffer; return node;
}

/** names: the pieces this page needs. context: only for tests; else one is made at the first click or key. */
export function createMusic(names, { context = null } = {}) {
  const scores = {}, wanted = names.flatMap((n) => PIECES[n].layers);
  const ready = Promise.all(wanted.map(async (id) => { try { const r = await fetch(new URL(`./music/${id}.json`, import.meta.url)); if (!r.ok) throw new Error(r.status); scores[id] = await r.json(); } catch (error) { console.warn(`樂譜 ${id} 未載入，這首不播放`, error); } })).then(() => sync());
  let ctx = context, master = null, buses = null, active = null, playing = null, muted = false, level = 1, wind = 0;
  const players = [0, 1].map((layer) => createScorePlayer(() => ctx, scores, { out: () => buses[playing][layer] }));
  const glide = (param, to, s) => { param.cancelScheduledValues(ctx.currentTime); param.setTargetAtTime(to, ctx.currentTime, s); };
  function build() {
    master = ctx.createGain(); master.gain.value = muted ? 0 : level; const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -8; guard.ratio.value = 8; master.connect(guard).connect(ctx.destination);
    const hall = echo(ctx), clear = ctx.createBiquadFilter(); clear.type = 'highpass'; clear.frequency.value = 220; clear.connect(hall).connect(master); // no echo on the bass
    buses = Object.fromEntries(names.map((n) => [n, PIECES[n].layers.map(() => { const g = ctx.createGain(), send = ctx.createGain(); g.gain.value = PIECES[n].volume; send.gain.value = PIECES[n].room; g.connect(master); g.connect(send).connect(clear); return g; })]));
  }
  function sync() { // starts what is wanted as soon as there are both a context and the scores
    if (!ctx || !active || active === playing || !PIECES[active].layers.every((id) => scores[id])) return;
    if (!master) build();
    playing = active; players.forEach((p, i) => { const id = PIECES[active].layers[i]; if (id) p.play(id, { fade: 2, out: 1.6 }); else p.stop(1.6); }); mix(wind, true);
  }
  function mix(w, now) { // the spire: in the wind the bell is lost and the hum swells
    if (!now && Math.abs(w - wind) < 0.03) return; wind = w; if (playing !== 'spire') return;
    const v = PIECES.spire.volume; glide(buses.spire[0].gain, v * (0.7 + 0.5 * w), 0.4); glide(buses.spire[1].gain, v * (1 - 0.8 * w), 0.25);
  }
  const tick = () => players.forEach((p) => p.update());
  function unlock() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); } catch { return; } sync(); tick(); }
  if (!context) {
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, { once: true, capture: true });
    unlockOnTap(unlock); // iPhones start sound only when the finger is lifted
    document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
    setInterval(tick, 150);
  }
  return {
    ready, unlock, tick, mix: (w) => mix(w), get activeId() { return active; }, get playing() { return players.map((p) => p.playing); }, get context() { return ctx; },
    play(id) { active = id; sync(); },
    setMuted(on) { muted = on; if (master) glide(master.gain, on ? 0 : level, 0.08); }, setIntensity(v) { level = v; if (master && !muted) glide(master.gain, v, 0.3); }
  };
}
