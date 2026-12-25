// Floor 068 · MIT · AI-assisted · human_reviewed: false
// The local mono Ogg contains the city's sounds with 42 ms of silence between cuts.
// Each pair gives a source offset and length in ms, independent of the device sample rate.
export const cuts = {
  swish: [[0, 319], [361, 360]],
  parry: [[763, 832], [1637, 801]],
  plate: [[2480, 470], [2992, 479]],
  impact: [[3513, 517], [4072, 625]],
  roll: [[4739, 619]],
  stone: [[5400, 346], [5788, 328], [6158, 408], [6608, 364]],
  snow: [[7014, 330], [7386, 340], [7768, 380], [8190, 340]],
  wood: [[8572, 400], [9014, 430], [9486, 430], [9958, 430]],
  wet: [[10430, 400], [10872, 440], [11354, 420], [11816, 380]],
  ash: [[12238, 340], [12620, 340], [13002, 340], [13384, 340]],
  chain: [[13766, 1590]],
  ratchet: [[15398, 350], [15790, 340], [16172, 350], [16564, 330]],
  creak: [[16936, 1500]],
  slide: [[18478, 1500], [20020, 1710]],
  slam: [[21772, 2500]],
  bell: [[24314, 9700]],
  fire: [[34056, 1510], [35608, 1390], [37040, 1300]],
  drip: [[38382, 300], [38724, 310], [39076, 300]],
  rubble: [[39418, 620], [40080, 570]],
  crack: [[40692, 500], [41234, 500], [41776, 590], [42408, 600]],
  splash: [[43050, 650], [43742, 650], [44434, 650], [45126, 660]],
  tags: [[45828, 610], [46480, 520], [47042, 520], [47604, 520]],
  rope: [[48166, 630], [48838, 700]],
};

export async function loadFoley(context, output, signal) {
  async function decode(path) {
    const response = await fetch(new URL(path, import.meta.url), { signal });
    if (!response.ok) throw Error(path + ' HTTP ' + response.status);
    return context.decodeAudioData(await response.arrayBuffer());
  }
  const bank = await decode('./foley.ogg');
  const end = Math.max(...Object.values(cuts).flat().map(([offset, length]) => offset + length));
  if (bank.duration * 1000 < end) throw Error('Incomplete floor 068 Foley');
  const ice = [];
  // The thin crust underfoot uses the tower's shared snow variations.
  for (const id of ['01', '02', '03']) {
    decode('../floor-001/audio/sfx/global/footstep-snow-ice-' + id + '.ogg')
      .then(buffer => ice.push(buffer))
      .catch(error => { if (!signal.aborted) console.warn('Floor 068: ice layer unavailable', error); });
  }

  // Resolve the bus at the moment of the action so audio.at keeps its own pan and distance.
  const next = {};
  function play(name, volume, rate = 1, delay = 0, tail = Infinity, ambient = false) {
    const destination = output(ambient);
    if (!destination || volume < 0.0005) return;
    const shared = name === 'ice', variants = shared ? ice : cuts[name];
    if (!variants.length) return;
    const i = next[name] ?? 0;
    next[name] = (i + 1) % variants.length;
    const buffer = shared ? ice[i] : bank;
    const [offset, length] = shared ? [0, buffer.duration * 1000] : variants[i];
    const when = context.currentTime + delay, seconds = length / (rate * 1000);
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    if (tail < seconds) {
      gain.gain.setValueAtTime(volume, when + tail * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + tail);
    }
    source.connect(gain).connect(destination);
    source.start(when, offset / 1000);
    source.stop(when + Math.min(tail, seconds));
  }

  const ambience = (name, volume, rate = 1, tail = Infinity) => play(name, volume, rate, 0, tail, true);

  return {
    step(kind = 'stone', quick = false) {
      const k = quick ? 1.23 : 1, rate = quick ? 1.06 : 0.97;
      if (kind === 'snow') {
        play('snow', 0.15 * k, rate);
        play('ice', 0.046 * k, 0.72 * rate, 0.018);
      } else if (kind === 'water') {
        play('wet', 0.15 * k, rate);
        play('splash', 0.092 * k, 1.26 * rate, 0.024);
      } else if (kind === 'wood') play('wood', 0.11 * k, rate);
      else if (kind === 'ash') play('ash', 0.097 * k, rate);
      else {
        play('stone', 0.16 * k, rate);
        if (kind === 'metal') play('plate', 0.07 * k, 0.86, 0.012);
        // The roof answers a moment after the boot lands above the chapel.
        if (kind === 'glass') play('wood', 0.10 * k, 0.54, 0.084);
      }
    },

    swing(heavy, vast) { play('swish', vast ? 0.38 : heavy ? 0.29 : 0.19, vast ? 0.49 : heavy ? 0.73 : 1); },
    roll() { play('roll', 0.33, 1.07); },
    raise() { play('tags', 0.115, 1.45, 0, 0.17); },
    parry() {
      play('parry', 0.62);
      play('impact', 0.19, 1.12, 0.012);
    },
    hit(heavy, material) {
      const k = heavy ? 1.23 : 1, rate = heavy ? 0.84 : 1;
      const armour = material === 'steel' || material === 'bronze';
      play('impact', (armour ? 0.23 : 0.37) * k, rate);
      if (armour) play('plate', 0.38 * k, rate * (material === 'bronze' ? 0.73 : 1.06));
      else if (material === 'stone') play('rubble', 0.46 * k, rate);
      else if (material === 'bone') play('crack', 0.4 * k, 1.25 * rate);
      else play(material === 'ash' ? 'ash' : 'roll', 0.15 * k, 1.42 * rate, 0.025);
    },
    wound(damage) {
      play('impact', Math.min(0.55, 0.24 + damage / 150), 0.79);
      play('roll', 0.16, 1.36, 0.04);
    },
    knee() { play('plate', 0.18, 0.69, 0.09); },
    defeat() {
      play('roll', 0.24, 0.8);
      play('impact', 0.23, 0.87, 0.31);
    },
    fall() {
      play('roll', 0.32, 0.67);
      play('impact', 0.41, 0.57, 0.38);
      play('tags', 0.18, 0.73, 0.46);
    },
    thud(k = 1) { play('impact', 0.36 * k, 0.83); },
    hollow(k = 1) { play('wood', 0.24 * k, 0.56); },
    plates(n) { play('tags', Math.min(0.31, 0.14 + n * 0.04), 1.08); },
    plate(k = 1) { play('plate', 0.19 * k, 0.87); },
    take() { play('tags', 0.22, 1.25); },
    hammer() { play('parry', 0.34, 0.76); },
    draw() { play('rope', 0.21, 1.04); },
    loose() { play('swish', 0.2, 1.42); },
    snap() { play('crack', 0.4, 1.1); },
    crumble(all) { play('rubble', all ? 0.4 : 0.26, 0.78); },

    // Length and pitch change together on the two towers and the clock.
    bell(which, k = 1) { play('bell', 0.39 * k, { birth: 1.5, rest: 1, hour: 2 / 3 }[which] ?? 1); },
    toll(k = 1) { play('bell', 0.28 * k, 0.75, 0, 4.8); },
    handbell(k = 1) {
      for (let i = 0; i < 3; i++) play('bell', (0.17 - 0.03 * i) * k, 2.36 + i * 0.018, i * 0.165, 0.94);
    },
    ratchet(teeth, k = 1) {
      if (teeth >= 3) play('chain', 0.21 * k, 0.88);
      for (let i = 0; i < teeth; i++) play('ratchet', 0.19 * k, 1.1, i * 0.19);
    },
    rung() { play('ratchet', 0.105, 1.55); },
    creak(duration = 1, k = 1) { play('creak', 0.13 * k, Math.max(0.65, Math.min(1.45, 1.45 / duration))); },
    grind(k = 1) { play('slide', 0.17 * k, 1.25); },
    knock() { play('wood', 0.28, 1.19); },
    chain() { play('chain', 0.37); },
    ignite() {
      play('swish', 0.13, 0.52);
      play('fire', 0.32, 1.08, 0.1);
    },
    slide(kind) {
      if (kind === 'bridge') {
        play('slam', 0.48);
        play('rubble', 0.19, 0.76, 0.26);
      } else play('slide', 0.24, 0.86);
    },
    jolt(k = 1) {
      play('slam', 0.32 * k, 0.8);
      play('chain', 0.22 * k, 0.9, 0.12);
    },
    clock() {
      for (let i = 0; i < 12; i++) play('ratchet', 0.22, i % 2 ? 1 : 0.82, i * 0.5);
    },
    rope() { play('rope', 0.14, 0.9); },
    embers(k) { ambience('fire', 0.18 * k); },
    drop(k) { ambience('drip', 0.083 * k, 0.89); },
    tick(beat) { ambience('ratchet', 0.054, beat ? 0.94 : 0.79); },
    distant(near) { ambience('bell', near ? 0.076 : 0.028, near ? 0.75 : 0.5, 7); },
    table() { ambience('tags', 0.07, 0.94); },
  };
}
