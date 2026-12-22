// Original procedural soundscape · MIT · AI-assisted · @5000user5000
import { createScorePlayer } from '../../shared/audio/synth/score-player.mjs';

const titles = ['hearth', 'mourner-1', 'mourner-2', 'mourner-3', 'dawn'];

export function soundscape() {
  let context, wind, air, score, filter, buffer, master, room, songs;
  let level = { effects: 1, ambient: 1 };
  let muted = false, wanted = null, playing = null;
  let nextDrop = 0, nextCrackle = 0, nextCall = 20;
  const scores = {};
  const loaded = Promise.all(titles.map(id => fetch(new URL('./music/' + id + '.json', import.meta.url)).then(r => r.json()).then(s => { scores[id] = s; })))
    .catch(error => console.warn('Floor 068: music unavailable', error));

  function start() {
    if (muted || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      const { sampleRate } = context;
      buffer = context.createBuffer(1, sampleRate * 4, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const limit = context.createDynamicsCompressor();
      limit.threshold.value = -14;
      limit.ratio.value = 5;
      limit.connect(context.destination);
      master = context.createGain();
      score = context.createGain();
      air = context.createGain();
      master.connect(limit);
      // Stone all round: a long dark tail, made from the same noise.
      const tail = context.createBuffer(2, sampleRate * 3.4, sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = tail.getChannelData(c);
        let low = 0;
        for (let i = 0; i < d.length; i++) {
          low += (Math.random() * 2 - 1 - low) * 0.24;
          d[i] = low * (1 - i / d.length) ** 3.2;
        }
      }
      const hall = context.createConvolver();
      hall.buffer = tail;
      room = context.createGain();
      room.gain.value = 0.2;
      master.connect(room).connect(hall).connect(limit);
      score.connect(room);
      score.connect(limit);
      air.connect(limit);
      balance();
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      wind = context.createGain();
      wind.gain.value = 0.06;
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 490;
      noise.connect(filter).connect(wind).connect(air);
      noise.start();
      loaded.then(() => { songs = createScorePlayer(() => muted ? null : context, scores, { out: () => score }); });
    }
    if (context.state === 'suspended') context.resume();
  }
  const ready = () => context && !muted;
  function balance() {
    if (!context) return;
    for (const [node, k] of [[master, level.effects], [score, level.ambient], [air, level.ambient]]) node.gain.setTargetAtTime(0.95 * k, context.currentTime, 0.05);
  }
  function tone(hz, volume, tail, delay = 0, type = 'sine', to = 0) {
    if (!ready()) return;
    const at = context.currentTime + delay, osc = context.createOscillator(), gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + tail);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + tail + 0.02);
  }
  function rustle(hz, volume, tail, delay = 0, to = hz * 0.32, q = 1, attack = 0.03) {
    if (!ready()) return;
    const at = context.currentTime + delay, noise = context.createBufferSource(), band = context.createBiquadFilter(), gain = context.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.setValueAtTime(hz, at);
    band.frequency.exponentialRampToValueAtTime(to, at + tail);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    noise.connect(band).connect(gain).connect(master);
    noise.start(at, Math.random() * 2);
    noise.stop(at + tail + 0.02);
  }
  const partials = [0.5, 1, 1.197, 1.5, 2, 2.756, 4.07, 5.43];
  function strike(pitch, volume, tail) {
    partials.forEach((ratio, i) => {
      tone(pitch * ratio, volume / (i + 1), tail / (1 + i * 0.19));
      tone(pitch * ratio * 1.004, volume * 0.36 / (i + 1), tail / (1 + i * 0.19), 0.09);
    });
  }
  const bell = high => strike(high ? 220 : 146.83, 0.13, high ? 6 : 9);
  function ratchet(teeth) {
    for (let i = 0; i < teeth; i++) {
      tone(74, 0.09, 0.19, i * 0.19);
      tone(281, 0.028, 0.24, i * 0.19 + 0.024);
      rustle(2100, 0.05, 0.07, i * 0.19 + 0.03, 900, 3, 0.004);
    }
  }
  const metal = (volume, base = 1) => { for (const [hz, tail] of [[1870, 0.5], [2790, 0.42], [4130, 0.3], [5480, 0.2]]) tone(hz * base * (0.97 + Math.random() * 0.06), volume, tail); };
  const thud = (k = 1) => { tone(92, 0.34 * k, 0.42, 0, 'sine', 34); rustle(340, 0.3 * k, 0.32, 0, 80, 0.8, 0.005); };

  const sounds = {
    bell, ratchet, thud, tone, rustle,
    growl(duration) {
      for (let i = 0; i < 15; i++) {
        const f = i / 15;
        tone(88 + 26 * f, 0.04 + 0.044 * f, 0.11, duration * f, 'triangle');
        rustle(440 + f * 110, 0.14, 0.16, duration * f);
      }
    },
    swing(heavy, vast) { rustle(vast ? 420 : heavy ? 900 : 1500, vast ? 0.5 : heavy ? 0.26 : 0.17, vast ? 0.46 : 0.24, vast ? 0.02 : 0.05, vast ? 120 : 380, 0.9, vast ? 0.12 : 0.06); },
    roll() { rustle(520, 0.16, 0.34, 0.03, 180, 0.7); rustle(260, 0.2, 0.18, 0.2, 90, 0.8); },
    raise() { rustle(3100, 0.05, 0.1, 0, 2300, 3, 0.01); },
    parry() { metal(0.09); tone(620, 0.08, 0.5, 0, 'triangle'); thud(0.4); },
    wound(damage) { thud(0.5 + damage / 70); rustle(900, 0.24, 0.22, 0, 260, 0.8, 0.005); },
    fall() { tone(98, 0.16, 2.6, 0.1, 'triangle', 49); tone(103.8, 0.1, 2.4, 0.4, 'triangle', 52); thud(0.7); },
    bite() { rustle(1900, 0.09, 0.08, 0, 1200, 2, 0.005); rustle(1500, 0.07, 0.08, 0.16, 900, 2, 0.005); tone(392, 0.03, 0.8, 0.2); tone(587, 0.02, 0.9, 0.3); },
    hit(heavy, material) {
      const k = heavy ? 1.35 : 1;
      if (material === 'bronze') { metal(0.03 * k, 0.55); tone(196, 0.1 * k, 0.5, 0, 'triangle'); rustle(1300, 0.16 * k, 0.12, 0, 500, 1, 0.003); }
      else { rustle(material === 'ash' ? 700 : 1100, 0.32 * k, 0.17, 0, 210, 0.7, 0.004); tone(150, 0.2 * k, 0.17, 0, 'sine', 62); }
      if (heavy) thud(0.45);
    },
    crumble(all) { for (let i = 0; i < (all ? 9 : 5); i++) rustle(900 + Math.random() * 900, 0.07, 0.14, i * 0.06 + Math.random() * 0.05, 340, 1.5, 0.006); if (all) thud(0.4); },
    breath(duration) { rustle(330, 0.1, duration, 0, 760, 2.4, duration * 0.8); },
    toll(k = 1) { strike(110, 0.1 * k, 6); },
    hush(duration) { tone(55, 0.12, duration, 0, 'sine', 62); },
    creak(duration) { for (let i = 0; i < 6; i++) tone(130 + i * 13, 0.018, 0.12, i * duration / 7, 'sawtooth'); },
    charge() { for (let i = 0; i < 5; i++) thud2(0.36, i * 0.2); rustle(300, 0.24, 1.1, 0, 520, 0.7, 0.5); },
    plates(n) { for (let i = 0; i < Math.min(12, n * 3); i++) tone(2300 + Math.random() * 2600, 0.014, 0.3, i * 0.055 + Math.random() * 0.03); },
    knock() { tone(180, 0.22, 0.12, 0, 'square', 90); metal(0.02, 0.4); },
    slide() { rustle(210, 0.42, 1, 0, 130, 1.4, 0.12); for (let i = 0; i < 9; i++) tone(68, 0.08, 0.12, i * 0.09, 'triangle'); setTimeout(() => thud(1.1), 800); },
    knee() { tone(980, 0.1, 0.09, 0, 'square', 420); rustle(2600, 0.09, 0.06, 0, 1300, 4, 0.003); },
    defeat() { tone(587, 0.04, 0.85); tone(880, 0.028, 1.26, 0.19); },
    crack() { for (let i = 0; i < 9; i++) tone(1900 + Math.random() * 3200, 0.028, 0.16, i * 0.035 + Math.random() * 0.04); rustle(4200, 0.12, 0.2, 0, 1600, 1, 0.003); },
    breeze() { rustle(380, 0.3, 1.9, 0, 240, 0.8, 0.8); },
    ignite() { rustle(420, 0.36, 1.2, 0.9, 900, 0.7, 0.25); tone(146.83, 0.07, 3.4, 1, 'triangle'); tone(220, 0.06, 3.4, 1.15, 'triangle'); tone(293.66, 0.05, 3.6, 1.35); },
    chime() { tone(293.66, 0.07, 1.4); tone(440, 0.06, 1.6, 0.34); },
    shatter() { for (let i = 0; i < 26; i++) tone(1500 * 2 ** (Math.random() * 2), 0.018, 0.9, Math.random() * 0.9); rustle(5200, 0.09, 1.2, 0, 2600, 0.8, 0.02); },
    clock() { for (let i = 0; i < 12; i++) { tone(1200, 0.05, 0.05, i * 0.5, 'square', 700); tone(84, 0.12, 0.16, i * 0.5); } setTimeout(() => strike(98, 0.16, 11), 2600); setTimeout(() => strike(98, 0.14, 11), 6400); },
    shutters() { rustle(90, 0.6, 7, 0, 60, 1.2, 2.4); for (let i = 0; i < 18; i++) tone(58 + Math.random() * 14, 0.1, 0.5, i * 0.34, 'triangle'); },
    victory() { [293.66, 369.99, 440, 587.33].forEach((hz, i) => { tone(hz, 0.07, 3.4, i * 0.13, 'triangle'); tone(hz * 2, 0.02, 2.8, i * 0.13); }); },
    step(area, height) {
      const wood = area === 'bridge', wet = area === 'nave' || area === 'vault', snow = height >= 0 && !wood && area !== 'hall' && area !== 'sanctum';
      if (snow) rustle(1900 + Math.random() * 500, 0.045, 0.1, 0, 900, 0.8, 0.012);
      else if (wood) tone(126 + Math.random() * 16, 0.09, 0.1, 0, 'triangle', 80);
      else { tone(150 + Math.random() * 30, 0.04, 0.07, 0, 'triangle', 80); rustle(1500, wet ? 0.045 : 0.026, 0.06, 0, 600, 1, 0.004); }
    },
  };
  function thud2(k, delay) { tone(80, 0.34 * k, 0.24, delay, 'sine', 38); metalLater(delay); }
  function metalLater(delay) { tone(2100 + Math.random() * 900, 0.012, 0.22, delay); }

  return Object.assign(sounds, {
    start,
    music(id, fade = 1.5) { wanted = id ? { id, fade } : { id: null, fade }; },
    update(time, { height, area, danger, boss, dawn, talking }) {
      if (!ready()) return;
      if (!wanted && !boss) {
        const want = area === 'hearth' && !dawn ? 'hearth' : null;
        if ((playing === 'hearth' || want) && want !== playing) wanted = { id: want, fade: 2.5 };
      }
      if (songs) {
        if (wanted) {
          if (wanted.id) songs.play(wanted.id, { fade: wanted.fade, volume: wanted.id === 'hearth' ? 0.55 : 1 });
          else songs.stop(wanted.fade);
          playing = wanted.id;
          wanted = null;
        }
        songs.update();
      }
      const inside = area === 'nave' || area === 'archive' || area === 'vault' || area === 'sanctum' || area === 'hall';
      const now = context.currentTime;
      filter.frequency.setTargetAtTime(danger ? 136 : (inside ? 240 : 520 + height * 24) + Math.sin(time * 0.31) * 120 + Math.sin(time * 0.87) * 60, now, 0.4);
      wind.gain.setTargetAtTime((dawn ? 0.03 : boss ? 0.025 : inside ? 0.05 : 0.075) * (1 + 0.4 * Math.sin(time * 0.23)), now, 0.6);
      room.gain.setTargetAtTime(area === 'sanctum' || area === 'nave' ? 0.62 : inside ? 0.44 : 0.13, now, 0.5);
      if (area === 'hearth' && time >= nextCrackle) {
        rustle(1300, 0.05, 0.21);
        rustle(2700, 0.026, 0.09, 0.093);
        nextCrackle = time + 0.35 + Math.random() * 1.4;
      }
      if (time >= nextDrop && inside && !boss) {
        const pitch = 620 + Math.random() * 160;
        tone(pitch, 0.02, 0.23);
        tone(pitch * 1.46, 0.009, 0.32, 0.04);
        nextDrop = time + 2.7 + Math.random() * 3;
      }
      // Far to the north, somebody is still counting.
      if (time >= nextCall && !boss && !talking) {
        if (dawn) { for (let i = 0; i < 3; i++) tone(2300 + Math.random() * 900, 0.012, 0.12, i * 0.14, 'sine', 3300); nextCall = time + 5 + Math.random() * 9; }
        else { strike(area === 'hall' ? 110 : 73.4, area === 'hall' ? 0.05 : 0.022, 7); nextCall = time + 24 + Math.random() * 14; }
      }
    },
    // The shared settings give 0 to 100. Eighty is how the floor was mixed.
    levels({ muted: off, effects, ambient }) {
      level = { effects: effects / 80, ambient: ambient / 80 };
      balance();
      if (off === muted) return;
      muted = off;
      if (muted) context?.suspend();
      else if (context) start();
    },
    dispose() { context?.close(); },
  });
}
