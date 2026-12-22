export function createStrikeSound(line) {
  let context, noise, bus;
  function play(look, heavy, hit) {
    const ctx = line();
    if (!ctx) return;
    if (ctx !== context) {
      context = ctx;
      bus = ctx.createDynamicsCompressor();
      bus.connect(ctx.createGain()).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    }
    const t = ctx.currentTime, pitch = .94 + Math.random() * .12;
    function voice(type, start, end, duration, level, middle) {
      const filtered = type === 'bandpass' || type === 'highpass';
      const source = filtered ? ctx.createBufferSource() : ctx.createOscillator();
      const tone = filtered ? ctx.createBiquadFilter() : source;
      if (filtered) {
        source.buffer = noise;
        source.connect(tone);
      }
      tone.type = type;
      tone.frequency.setValueAtTime(start * pitch, t);
      if (middle) tone.frequency.exponentialRampToValueAtTime(middle * pitch, t + duration * .5);
      tone.frequency.exponentialRampToValueAtTime(end * pitch, t + duration);
      const gain = ctx.createGain();
      tone.connect(gain).connect(bus);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + (hit ? .002 : duration * .35));
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      source.start(t);
      source.stop(t + duration);
    }
    if (hit) {
      const amp = heavy ? 1.5 : 1;
      voice('sine', heavy ? 95 : 150, heavy ? 40 : 60, heavy ? .16 : .09, .16 * amp);
      voice('highpass', 1800, 1800, heavy ? .065 : .04, .04 * amp);
      voice('triangle', 2100, 2096, .18, .012 * amp);
      voice('triangle', 3170, 3176, .18, .008 * amp);
    } else {
      const narrow = look === 'asuna', scale = heavy ? .78 : 1;
      voice('bandpass', (narrow ? 1200 : 500) * scale, (narrow ? 1500 : 900) * scale,
        (narrow ? .10 : .16) * (heavy ? 1.35 : 1), .10, (narrow ? 4500 : 2400) * scale);
    }
  }
  // A short battle cry before a burst: a voiced buzz through two vowel formants ("ha!") over a rising swell of air,
  // pitched higher for the girls. No file: everything is made here.
  function shout(look) {
    const ctx = line();
    if (!ctx) return;
    play(look, true, false);
    const t = ctx.currentTime, high = look !== 'kirito', base = high ? 300 : 165, out = ctx.createGain();
    out.connect(bus ?? ctx.destination);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(.16, t + .04);
    out.gain.setValueAtTime(.16, t + .28);
    out.gain.exponentialRampToValueAtTime(.0001, t + .62);
    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(base * 1.15, t);
    voice.frequency.linearRampToValueAtTime(base * 1.35, t + .12);
    voice.frequency.exponentialRampToValueAtTime(base * .8, t + .6);
    for (const [f, q, level] of [[high ? 900 : 750, 6, 1], [high ? 1500 : 1200, 8, .6], [2600, 10, .25]]) {
      const band = ctx.createBiquadFilter(), g = ctx.createGain();
      band.type = 'bandpass';
      band.frequency.value = f;
      band.Q.value = q;
      g.gain.value = level;
      voice.connect(band).connect(g).connect(out);
    }
    voice.start(t);
    voice.stop(t + .65);
    if (noise) {
      const air = ctx.createBufferSource(), shape = ctx.createBiquadFilter(), g = ctx.createGain();
      air.buffer = noise;
      shape.type = 'bandpass';
      shape.frequency.setValueAtTime(400, t + .2);
      shape.frequency.exponentialRampToValueAtTime(3200, t + 1);
      g.gain.setValueAtTime(0, t + .2);
      g.gain.linearRampToValueAtTime(.06, t + .95);
      g.gain.linearRampToValueAtTime(0, t + 1.15);
      air.connect(shape).connect(g).connect(bus);
      air.start(t + .2);
      air.stop(t + 1.2);
    }
  }
  // A swing that met nothing: a soft, low rush of air.
  function whiff(look) {
    const ctx = line();
    // The swing itself has already been heard and has set up the line.
    if (!ctx || ctx !== context) return;
    const t = ctx.currentTime, air = ctx.createBufferSource(), shape = ctx.createBiquadFilter(), g = ctx.createGain();
    air.buffer = noise;
    shape.type = 'lowpass';
    shape.frequency.setValueAtTime(700, t);
    shape.frequency.exponentialRampToValueAtTime(260, t + .22);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.05, t + .05);
    g.gain.exponentialRampToValueAtTime(.0001, t + .24);
    air.connect(shape).connect(g).connect(bus);
    air.start(t);
    air.stop(t + .25);
  }
  // The last blow of a burst: a deep boom under the usual hit.
  function boom(look) {
    play(look, true, true);
    const ctx = line();
    if (!ctx) return;
    const t = ctx.currentTime, low = ctx.createOscillator(), g = ctx.createGain();
    low.type = 'sine';
    low.frequency.setValueAtTime(80, t);
    low.frequency.exponentialRampToValueAtTime(28, t + .6);
    g.gain.setValueAtTime(.3, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + .7);
    low.connect(g).connect(bus);
    low.start(t);
    low.stop(t + .72);
  }
  return {
    shout,
    boom,
    whiff,
    swing(look, heavy) { play(look, heavy, false); },
    hit(look, heavy) { play(look, heavy, true); }
  };
}
