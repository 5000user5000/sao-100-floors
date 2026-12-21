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
  return {
    swing(look, heavy) { play(look, heavy, false); },
    hit(look, heavy) { play(look, heavy, true); }
  };
}
