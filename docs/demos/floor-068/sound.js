// Dolvarren soundscape · MIT · AI-assisted · @5000user5000
import { createScorePlayer } from '../../shared/audio/synth/score-player.mjs';
import { loadFoley } from './foley.js';

const titles = ['hearth', 'lullaby', 'waltz', 'deep', 'heights', 'duel', 'mourner-1', 'mourner-2', 'mourner-3', 'dawn'];
// What is playing where nobody is fighting. The nursery and the moon share one tune.
// Across the bridge the drowned chapel's voices return. The deserted hall keeps its dance.
const themes = { court: 'deep', hearth: 'hearth', foundling: 'lullaby', moon: 'lullaby', wardens: 'waltz', chapel: 'deep', names: 'deep', registry: 'deep', leads: 'heights', hand: 'heights', crown: 'heights' };
const soft = { hearth: 0.55, lullaby: 0.42, waltz: 0.4, deep: 0.6, heights: 0.6 };
const { random, sin, min, max, hypot } = Math;

export function soundscape({ sampled = true } = {}) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let activated = false;
  let context, wind, air, score, filter, buffer, master, room, songs, out, side;
  let level = { effects: 1, ambient: 1 }, muted = false, wanted = null, playing = null, theme = null, held = 0;
  let nextDrop = 0, nextCrackle = 0, nextCall = 20, nextTick = 0, nextGust = 6, nextLife = 9, beat = 0;
  const scores = {}, ear = { x: 0, y: 0, z: 0, yaw: 0 };
  const loaded = Promise.all(titles.map(id => fetch(new URL('./music/' + id + '.json', import.meta.url), { signal }).then(r => r.json()).then(s => { scores[id] = s; })))
    .catch(error => { if (!signal.aborted) console.warn('Floor 068: music unavailable', error); });

  function focus() {
    if (!activated || signal.aborted) return;
    if (muted || document.hidden) context?.suspend();
    else start();
  }
  document.addEventListener('visibilitychange', focus, { signal });

  function start() {
    activated = true;
    if (signal.aborted || muted || document.hidden || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext(); const { sampleRate } = context;
      buffer = context.createBuffer(1, sampleRate * 4, sampleRate); const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
      const limit = context.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; limit.connect(context.destination);
      master = context.createGain(); score = context.createGain(); air = context.createGain(); master.connect(limit); out = master;
      // Stone all round: a long dark tail, made from the same noise.
      const tail = context.createBuffer(2, sampleRate * 3.8, sampleRate);
      for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { low += (random() * 2 - 1 - low) * 0.24; d[i] = low * (1 - i / d.length) ** 3.2; } }
      const hall = context.createConvolver(); hall.buffer = tail; room = context.createGain(); room.gain.value = 0.2;
      master.connect(room).connect(hall).connect(limit); score.connect(room); score.connect(limit); air.connect(limit); balance();
      const noise = context.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      wind = context.createGain(); wind.gain.value = 0.06; filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 490; side = context.createStereoPanner();
      noise.connect(filter).connect(wind).connect(side).connect(air); noise.start();
      loaded.then(() => { if (!signal.aborted) songs = createScorePlayer(() => muted ? null : context, scores, { out: () => score }); });
      // Keep cues synchronous even on a cold cache. Only switch once the entire bank decodes.
      if (sampled) loadFoley(context, ambient => ready() ? (ambient ? air : out) : null, signal)
        .then(effects => { if (!signal.aborted) Object.assign(sounds, effects); })
        .catch(error => { if (!signal.aborted) console.warn('Floor 068: using synthesized effects', error); });
    }
    if (context.state === 'suspended') context.resume();
  }
  const ready = () => context && !muted && !document.hidden && !signal.aborted;
  function balance() { if (context) for (const [node, k] of [[master, level.effects], [score, level.ambient], [air, level.ambient]]) node.gain.setTargetAtTime(0.95 * k, context.currentTime, 0.05); }
  function tone(hz, volume, tail, delay = 0, type = 'sine', to = 0) {
    if (!ready() || volume < 0.0005) return;
    const at = context.currentTime + delay, osc = context.createOscillator(), gain = context.createGain();
    osc.type = type; osc.frequency.setValueAtTime(hz, at); if (to) osc.frequency.exponentialRampToValueAtTime(to, at + tail);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(volume, at + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    osc.connect(gain).connect(out); osc.start(at); osc.stop(at + tail + 0.02);
  }
  function rustle(hz, volume, tail, delay = 0, to = hz * 0.32, q = 1, attack = 0.03) {
    if (!ready() || volume < 0.0005) return;
    const at = context.currentTime + delay, noise = context.createBufferSource(), band = context.createBiquadFilter(), gain = context.createGain();
    noise.buffer = buffer; noise.loop = true; band.type = 'bandpass'; band.Q.value = q; band.frequency.setValueAtTime(hz, at); band.frequency.exponentialRampToValueAtTime(to, at + tail);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(volume, at + attack); gain.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    noise.connect(band).connect(gain).connect(out); noise.start(at, random() * 2); noise.stop(at + tail + 0.02);
  }
  // A held voice with a wobble in it: something small, crying behind a wall.
  function voice(from, to, volume, tail, delay = 0) {
    if (!ready() || volume < 0.0005) return;
    const at = context.currentTime + delay, osc = context.createOscillator(), wob = context.createOscillator(), deep = context.createGain(), gain = context.createGain(), mouth = context.createBiquadFilter();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(from, at); osc.frequency.linearRampToValueAtTime(from * 1.09, at + tail * 0.25); osc.frequency.exponentialRampToValueAtTime(to, at + tail);
    wob.frequency.value = 6.3; deep.gain.value = from * 0.022; wob.connect(deep).connect(osc.frequency); mouth.type = 'bandpass'; mouth.frequency.value = 1150; mouth.Q.value = 0.9;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(volume, at + tail * 0.2); gain.gain.linearRampToValueAtTime(0.0001, at + tail);
    osc.connect(mouth).connect(gain).connect(out); osc.start(at); wob.start(at); osc.stop(at + tail + 0.03); wob.stop(at + tail + 0.03);
  }
  // A man's voice through a hood, reading a list he knows by heart.
  function murmur(hz, volume, tail, delay = 0) {
    if (!ready() || volume < 0.0005) return;
    const at = context.currentTime + delay, osc = context.createOscillator(), gain = context.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(hz * 1.06, at); osc.frequency.linearRampToValueAtTime(hz, at + tail * 0.4); osc.frequency.linearRampToValueAtTime(hz * 0.9, at + tail);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(volume, at + 0.05); gain.gain.linearRampToValueAtTime(volume * 0.7, at + tail * 0.6); gain.gain.linearRampToValueAtTime(0.0001, at + tail);
    for (const [f, q, v] of [[430, 5, 1], [880, 8, 0.5], [2300, 9, 0.12]]) { const mouth = context.createBiquadFilter(), k = context.createGain(); mouth.type = 'bandpass'; mouth.frequency.value = f; mouth.Q.value = q; k.gain.value = v; osc.connect(mouth).connect(k).connect(gain); }
    gain.connect(out); osc.start(at); osc.stop(at + tail + 0.02);
  }
  const partials = [0.5, 1, 1.197, 1.5, 2, 2.756, 4.07, 5.43];
  function strike(pitch, volume, tail) { partials.forEach((ratio, i) => { tone(pitch * ratio, volume / (i + 1), tail / (1 + i * 0.19)); tone(pitch * ratio * 1.004, volume * 0.36 / (i + 1), tail / (1 + i * 0.19), 0.09); }); }
  const metal = (volume, base = 1) => { for (const [hz, tail] of [[1870, 0.5], [2790, 0.42], [4130, 0.3], [5480, 0.2]]) tone(hz * base * (0.97 + random() * 0.06), volume, tail); };
  const thud = (k = 1) => { tone(92, 0.34 * k, 0.42, 0, 'sine', 34); rustle(340, 0.3 * k, 0.32, 0, 80, 0.8, 0.005); };

  const fallback = {
    tone, rustle, thud,
    // The three great bells, and the small one in your hand.
    bell(which, k = 1) { strike({ birth: 220, rest: 146.83, hour: 98 }[which] ?? 146.83, 0.13 * k, { birth: 6, rest: 9, hour: 11 }[which] ?? 6); },
    handbell(k = 1) { for (const [i, d] of [0, 0.17, 0.33].entries()) for (const [r, v] of [[1, 0.05], [2.4, 0.026], [3.9, 0.014], [5.2, 0.008]]) tone(1174.66 * r * (1 + i * 0.002), v * k * (1 - i * 0.2), 1.7 / r ** 0.4, d); },
    // Whatever was hiding could not help itself.
    reply(k = 1) { rustle(260, 0.2 * k, 0.7, 0, 520, 2.4, 0.3); voice(196, 174, 0.07 * k, 1.1, 0.05); tone(587, 0.012 * k, 1.6, 0.1); },
    chant(k = 1, words = 3) { for (let i = 0; i < words; i++) murmur([87.3, 98, 82.4, 73.4][i % 4], 0.5 * k, 0.42, i * 0.36); murmur(65.4, 0.42 * k, 1.1, words * 0.36 + 0.1); },
    hollow(k = 1) { tone(110, 0.16 * k, 0.7, 0, 'triangle', 92); tone(166, 0.06 * k, 0.6, 0.03, 'triangle', 150); rustle(420, 0.12 * k, 0.4, 0, 200, 3, 0.01); },
    ratchet(teeth, k = 1) { for (let i = 0; i < teeth; i++) { tone(74, 0.09 * k, 0.19, i * 0.19); tone(281, 0.028 * k, 0.24, i * 0.19 + 0.024); rustle(2100, 0.05 * k, 0.07, i * 0.19 + 0.03, 900, 3, 0.004); } },
    rung() { tone(210 + random() * 30, 0.05, 0.08, 0, 'triangle', 150); rustle(900, 0.03, 0.06, 0, 500, 2, 0.004); },
    // The clock leans on its pin, and the pin holds.
    jolt(k = 1) { if (k <= 0) return; tone(44, 0.4 * k, 1.1, 0, 'sine', 31); tone(82, 0.16 * k, 0.6, 0.04, 'triangle', 60); metal(0.03 * k, 0.32); rustle(240, 0.3 * k, 0.8, 0, 90, 1, 0.01); for (let i = 0; i < 6; i++) tone(320 + random() * 900, 0.018 * k, 0.5, 0.1 + i * 0.09); },
    growl(duration) { for (let i = 0; i < 15; i++) { const f = i / 15; tone(88 + 26 * f, 0.04 + 0.044 * f, 0.11, duration * f, 'triangle'); rustle(440 + f * 110, 0.14, 0.16, duration * f); } },
    whine() { voice(620, 410, 0.05, 0.9); }, burrow() { rustle(190, 0.2, 0.32, 0, 110, 1.3, 0.12); }, howl() { voice(330, 392, 0.12, 1.8); voice(334, 300, 0.07, 1.6, 0.3); },
    cry(k = 1) { voice(523, 440, 0.075 * k, 0.9); voice(494, 392, 0.06 * k, 0.8, 1.05); rustle(1800, 0.012 * k, 0.2, 1.9, 2400, 3, 0.1); }, shriek(k = 1) { voice(880, 330, 0.2 * k, 1.2); voice(932, 311, 0.14 * k, 1.3, 0.04); rustle(2400, 0.16 * k, 0.9, 0, 900, 1.2, 0.02); },
    creep(k = 1) { rustle(1400, 0.05 * k, 0.09, 0, 900, 4, 0.004); tone(520, 0.02 * k, 0.05, 0.02, 'square', 340); },
    swing(heavy, vast) { rustle(vast ? 420 : heavy ? 900 : 1500, vast ? 0.5 : heavy ? 0.26 : 0.17, vast ? 0.46 : 0.24, vast ? 0.02 : 0.05, vast ? 120 : 380, 0.9, vast ? 0.12 : 0.06); },
    roll() { rustle(520, 0.16, 0.34, 0.03, 180, 0.7); rustle(260, 0.2, 0.18, 0.2, 90, 0.8); }, raise() { rustle(3100, 0.05, 0.1, 0, 2300, 3, 0.01); },
    parry() { metal(0.09); tone(620, 0.08, 0.5, 0, 'triangle'); thud(0.4); }, wound(damage) { thud(0.5 + damage / 70); rustle(900, 0.24, 0.22, 0, 260, 0.8, 0.005); },
    fall() { tone(98, 0.16, 2.6, 0.1, 'triangle', 49); tone(103.8, 0.1, 2.4, 0.4, 'triangle', 52); thud(0.7); },
    bite() { rustle(1900, 0.09, 0.08, 0, 1200, 2, 0.005); rustle(1500, 0.07, 0.08, 0.16, 900, 2, 0.005); tone(392, 0.03, 0.8, 0.2); tone(587, 0.02, 0.9, 0.3); },
    snap() { rustle(2600, 0.3, 0.07, 0, 900, 1.4, 0.003); tone(140, 0.2, 0.16, 0, 'square', 60); },
    hit(heavy, material) {
      const k = heavy ? 1.35 : 1;
      if (material === 'bronze' || material === 'steel') { metal(0.03 * k, material === 'steel' ? 0.8 : 0.55); tone(196, 0.1 * k, 0.5, 0, 'triangle'); rustle(1300, 0.16 * k, 0.12, 0, 500, 1, 0.003); }
      else if (material === 'stone') { rustle(1700, 0.3 * k, 0.1, 0, 420, 1.2, 0.003); tone(240, 0.16 * k, 0.14, 0, 'square', 110); thud(0.25); }
      else if (material === 'bone') { for (let i = 0; i < 4; i++) tone(700 + random() * 900, 0.05 * k, 0.07, i * 0.025, 'triangle', 420); rustle(1500, 0.2 * k, 0.12, 0, 500, 1, 0.003); }
      else { rustle(material === 'ash' ? 700 : 1100, 0.32 * k, 0.17, 0, 210, 0.7, 0.004); tone(150, 0.2 * k, 0.17, 0, 'sine', 62); }
      if (heavy) thud(0.45);
    },
    crumble(all) { for (let i = 0; i < (all ? 9 : 5); i++) rustle(900 + random() * 900, 0.07, 0.14, i * 0.06 + random() * 0.05, 340, 1.5, 0.006); if (all) thud(0.4); },
    grind(k = 1) { rustle(170, 0.3 * k, 0.9, 0, 120, 2, 0.12); rustle(640, 0.08 * k, 0.7, 0.05, 420, 3, 0.1); }, plate() { metal(0.012, 0.7); tone(140, 0.05, 0.1, 0, 'triangle', 90); },
    breath(duration) { rustle(330, 0.1, duration, 0, 760, 2.4, duration * 0.8); }, toll(k = 1) { strike(110, 0.1 * k, 6); }, hush(duration) { tone(55, 0.12, duration, 0, 'sine', 62); },
    creak(duration = 1, k = 1) { for (let i = 0; i < 6; i++) tone(130 + i * 13, 0.018 * k, 0.12, i * duration / 7, 'sawtooth'); },
    draw() { for (let i = 0; i < 8; i++) tone(210 + i * 16, 0.014, 0.08, i * 0.07, 'sawtooth'); }, loose() { tone(190, 0.1, 0.18, 0, 'triangle', 70); rustle(2800, 0.12, 0.16, 0, 900, 1.5, 0.004); },
    charge() { for (let i = 0; i < 5; i++) { tone(80, 0.12, 0.24, i * 0.2, 'sine', 38); tone(2100 + random() * 900, 0.012, 0.22, i * 0.2); } rustle(300, 0.24, 1.1, 0, 520, 0.7, 0.5); },
    plates(n) { for (let i = 0; i < min(12, n * 3); i++) tone(2300 + random() * 2600, 0.014, 0.3, i * 0.055 + random() * 0.03); },
    knock() { tone(180, 0.22, 0.12, 0, 'square', 90); metal(0.02, 0.4); }, slide() { rustle(210, 0.42, 1, 0, 130, 1.4, 0.12); for (let i = 0; i < 9; i++) tone(68, 0.08, 0.12, i * 0.09, 'triangle'); },
    knee() { tone(980, 0.1, 0.09, 0, 'square', 420); rustle(2600, 0.09, 0.06, 0, 1300, 4, 0.003); }, defeat() { tone(587, 0.04, 0.85); tone(880, 0.028, 1.26, 0.19); },
    crack() { for (let i = 0; i < 9; i++) tone(1900 + random() * 3200, 0.028, 0.16, i * 0.035 + random() * 0.04); rustle(4200, 0.12, 0.2, 0, 1600, 1, 0.003); }, breeze() { rustle(380, 0.3, 1.9, 0, 240, 0.8, 0.8); },
    ignite() { rustle(420, 0.36, 1.2, 0.2, 900, 0.7, 0.25); tone(146.83, 0.07, 3.4, 0.3, 'triangle'); tone(220, 0.06, 3.4, 0.45, 'triangle'); tone(293.66, 0.05, 3.6, 0.65); },
    snuff() { rustle(900, 0.12, 0.5, 0, 200, 1, 0.02); tone(220, 0.05, 1.2, 0, 'sine', 110); }, lampOn() { tone(660, 0.02, 0.1); rustle(1600, 0.06, 0.2, 0.04, 800, 2, 0.01); }, hammer() { metal(0.06, 0.9); tone(420, 0.09, 0.25, 0, 'triangle'); },
    chime() { tone(293.66, 0.07, 1.4); tone(440, 0.06, 1.6, 0.34); }, take() { tone(440, 0.05, 0.7); tone(659, 0.035, 0.9, 0.09); }, note(i) { tone([293.66, 369.99, 440, 587.33][i] ?? 440, 0.09, 1.6, 0, 'triangle'); tone(([293.66, 369.99, 440, 587.33][i] ?? 440) * 2, 0.02, 1.2); },
    shatter() { for (let i = 0; i < 26; i++) tone(1500 * 2 ** (random() * 2), 0.018, 0.9, random() * 0.9); rustle(5200, 0.09, 1.2, 0, 2600, 0.8, 0.02); }, burst() { for (let i = 0; i < 34; i++) tone(1300 * 2 ** (random() * 2.3), 0.03, 0.7, random() * 0.4); rustle(4300, 0.34, 0.7, 0, 1700, 0.7, 0.004); thud(1.1); },
    clock() { for (let i = 0; i < 12; i++) { tone(1200, 0.05, 0.05, i * 0.5, 'square', 700); tone(84, 0.12, 0.16, i * 0.5); } }, chain() { for (let i = 0; i < 14; i++) tone(900 + random() * 1500, 0.02, 0.12, i * 0.05 + random() * 0.03, 'triangle'); thud(1); },
    shutters() { rustle(90, 0.6, 7, 0, 60, 1.2, 2.4); for (let i = 0; i < 18; i++) tone(58 + random() * 14, 0.1, 0.5, i * 0.34, 'triangle'); },
    victory() { [293.66, 369.99, 440, 587.33].forEach((hz, i) => { tone(hz, 0.07, 3.4, i * 0.13, 'triangle'); tone(hz * 2, 0.02, 2.8, i * 0.13); }); },
    step(kind, quick) {
      if (kind === 'snow' || kind === 'ash') rustle(kind === 'ash' ? 900 : 1900 + random() * 500, quick ? 0.055 : 0.042, 0.1, 0, kind === 'ash' ? 420 : 900, 0.8, 0.012);
      else if (kind === 'wood') { tone(126 + random() * 16, 0.09, 0.1, 0, 'triangle', 80); rustle(620, 0.02, 0.06, 0, 300, 1, 0.004); }
      else if (kind === 'metal') { tone(310 + random() * 40, 0.04, 0.16, 0, 'triangle', 220); tone(1240, 0.008, 0.2); }
      else if (kind === 'water') { rustle(1150 + random() * 500, 0.07, 0.14, 0, 480, 1.2, 0.01); tone(420 + random() * 160, 0.018, 0.12, 0.03, 'sine', 260); }
      else { tone(150 + random() * 30, 0.04, 0.07, 0, 'triangle', 80); rustle(1500, 0.026, 0.06, 0, 600, 1, 0.004); }
    },
    embers(k) { rustle(1300, 0.05 * k, 0.21); rustle(2700, 0.026 * k, 0.09, 0.093); },
    drop(k) { const pitch = 620 + random() * 160; tone(pitch, 0.022 * k, 0.23); tone(pitch * 1.46, 0.01 * k, 0.32, 0.04); },
    tick(beat) { tone(beat ? 940 : 760, 0.03, 0.05, 0, 'square', 500); tone(70, 0.06, 0.12); },
    table() { for (let i = 0; i < 2 + random() * 3; i++) tone(2900 + random() * 1400, 0.012, 0.3, i * 0.14 + random() * 0.1); },
    distant(near) { strike(near ? 110 : 73.4, near ? 0.05 : 0.02, 7); },
    rope() {},
  };
  const sounds = { ...fallback };
  const wetness = { chapel: 1, conduit: 1, names: 0.7, registry: 0.4, watch: 0.3, edge: 0.5 };

  return Object.assign(sounds, {
    start,
    // Say something from a place in the world. Too far, and nobody hears it.
    at(p, name, ...args) {
      if (!ready()) return; const dx = p.x - ear.x, dy = (p.y - ear.y) * 1.6, dz = p.z - ear.z, far = hypot(dx, dy, dz), reach = name === 'handbell' || name === 'howl' || name === 'bell' ? 64 : 30, k = max(0, 1 - far / reach) ** 1.4; if (k < 0.02) return;
      const gain = context.createGain(), pan = context.createStereoPanner(); gain.gain.value = min(1, k * 1.15); pan.pan.value = far < 0.8 ? 0 : max(-0.85, min(0.85, (dx * Math.cos(ear.yaw) - dz * sin(ear.yaw)) / far)); gain.connect(pan).connect(master);
      out = gain; try { sounds[name]?.(...args); } finally { out = master; }
    },
    music(id, fade = 1.5) { wanted = { id: id ?? null, fade }; held = id ? 1 : 0; theme = null; },
    get theme() { return playing; },
    update(time, { pos, yaw, quarter, air: weather, echo, danger, engaged, boss, dawn, talking, fire = 99, height = 0 }) {
      Object.assign(ear, { x: pos.x, y: pos.y, z: pos.z, yaw });
      if (!ready()) return;
      const want = boss || held ? null : dawn ? null : engaged ? null : themes[quarter] ?? null;
      if (!held && !boss && want !== theme) { theme = want; wanted = { id: want, fade: 3 }; }
      if (songs) {
        if (wanted) { if (wanted.id) { if (wanted.id !== playing) songs.play(wanted.id, { fade: wanted.fade, volume: soft[wanted.id] ?? 1 }); } else songs.stop(wanted.fade); playing = wanted.id; wanted = null; }
        songs.update();
      }
      const indoors = weather !== 'open' && weather !== 'high' && weather !== 'old', high = weather === 'high', now = context.currentTime;
      filter.frequency.setTargetAtTime(danger ? 136 : (indoors ? 230 : high ? 760 : 460 + min(20, max(-8, height)) * 14) + sin(time * 0.31) * 120 + sin(time * 0.87) * 60, now, 0.4);
      wind.gain.setTargetAtTime((dawn ? 0.03 : boss ? 0.025 : indoors ? 0.04 : high ? 0.15 : 0.075) * (1 + 0.45 * sin(time * 0.23)), now, 0.6); side.pan.setTargetAtTime(sin(time * 0.17) * 0.4, now, 1);
      room.gain.setTargetAtTime(echo ?? 0.13, now, 0.5);
      if (fire < 13 && time >= nextCrackle) { sounds.embers(1 - fire / 13); nextCrackle = time + 0.86 + random() * 0.65; }
      const wet = wetness[quarter]; if (wet && !boss && time >= nextDrop) { sounds.drop(wet); nextDrop = time + 1.9 + random() * 3.6; }
      // Everything in the clock room keeps time but the clock.
      if ((quarter === 'works' || quarter === 'crown') && time >= nextTick) { beat ^= 1; sounds.tick(beat); nextTick = time + 1; }
      if (high && time >= nextGust) { rustle(300, 0.24, 2.6, 0, 520, 0.7, 1.2); nextGust = time + 5 + random() * 8; }
      // Somebody in the next room is laying a table.
      if (quarter === 'wardens' && !engaged && time >= nextLife) { sounds.table(); nextLife = time + 7 + random() * 10; }
      // Far to the north, somebody is still counting.
      if (time >= nextCall && !boss && !talking) {
        if (dawn) { for (let i = 0; i < 3; i++) tone(2300 + random() * 900, 0.012, 0.12, i * 0.14, 'sine', 3300); nextCall = time + 5 + random() * 9; }
        else { sounds.distant(quarter === 'watch'); nextCall = time + 26 + random() * 16; }
      }
    },
    // The shared settings give 0 to 100. Eighty is how the floor was mixed.
    levels({ muted: off, effects, ambient }) { level = { effects: effects / 80, ambient: ambient / 80 }; balance(); if (off === muted) return; muted = off; focus(); },
    dispose() { lifetime.abort(); Object.assign(sounds, fallback); context?.close(); },
  });
}
