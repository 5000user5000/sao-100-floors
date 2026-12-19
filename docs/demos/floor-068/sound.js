// Original procedural soundscape · MIT · AI-assisted · @5000user5000
export function soundscape() {
  let context, wind, filter, buffer;
  let muted = false;
  let nextDrop = 0, nextHearth = 0, nextCrackle = 0;
  function start() {
    if (muted || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      wind = context.createGain();
      wind.gain.value = 0.07;
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 490;
      noise.connect(filter).connect(wind).connect(context.destination);
      noise.start();
    }
    if (context.state === 'suspended') context.resume();
  }
  function tone(hz, volume, tail, delay = 0) {
    if (!context || muted) return;
    const time = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + tail);
    osc.connect(gain).connect(context.destination);
    osc.start(time);
    osc.stop(time + tail);
  }
  function bell(high) {
    const pitch = high ? 220 : 146.83;
    [0.5, 1, 1.197, 1.5, 2, 2.756, 4.07, 5.43].forEach((ratio, i) => {
      const duration = (high ? 6 : 9) / (1 + i * 0.19);
      tone(pitch * ratio, 0.126 / (i + 1), duration);
      tone(pitch * ratio * 1.004, 0.046 / (i + 1), duration, 0.095);
    });
  }
  function ratchet(teeth) {
    for (let i = 0; i < teeth; i++) {
      const delay = i * 0.19;
      tone(74, 0.08, 0.19, delay);
      tone(281, 0.025, 0.24, delay + 0.024);
      tone(911, 0.013, 0.12, delay + 0.04);
    }
  }
  function rustle(hz, volume, tail, delay = 0) {
    if (!context || muted) return;
    const at = context.currentTime + delay;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(hz, at);
    band.frequency.exponentialRampToValueAtTime(hz * 0.32, at + tail);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    noise.connect(band).connect(gain).connect(context.destination);
    noise.start(at, Math.random() * 2, tail);
  }
  function growl(duration) {
    if (!context || muted) return;
    for (let i = 0; i < 15; i++) {
      const fraction = i / 15;
      tone(88 + 26 * fraction, 0.04 + 0.044 * fraction, 0.11, duration * fraction);
      rustle(440 + fraction * 110, 0.14, 0.16, duration * fraction);
    }
  }
  function update(time, height, area, danger) {
    if (!context || muted) return;
    const windHz = 490 + height * 27 + Math.sin(time * 0.87) * 70;
    filter.frequency.setTargetAtTime(danger ? 136 : windHz, context.currentTime, 0.25);
    if (area === 'hearth') {
      if (time >= nextCrackle) {
        rustle(1300, 0.048, 0.21);
        rustle(2700, 0.025, 0.09, 0.093);
        nextCrackle = time + 0.55 + Math.random() * 1.6;
      }
      if (time >= nextHearth) {
        // Two bars at 72 BPM. Leave space for the last note at the bridge.
        const beat = 60 / 72;
        for (const [at, hz] of [[0,146.83], [1.5,220], [3,293.66], [4,440], [4.5,293.66]]) {
          tone(hz, 0.042, 0.98, at * beat);
          tone(hz * 2, 0.012, 0.39, at * beat);
        }
        nextHearth = time + 18 * beat;
      }
    }
    if (time >= nextDrop && (area === 'nave' || area === 'well' || area === 'vault')) {
      const pitch = 620 + Math.random() * 160;
      tone(pitch, 0.019, 0.23);
      tone(pitch * 1.46, 0.009, 0.32, 0.04);
      tone(pitch, 0.005, 0.9, 0.27);
      nextDrop = time + 2.7 + Math.random() * 3;
    }
  }
  function toggle() {
    muted = !muted;
    if (muted) context?.suspend();
    else start();
    return muted;
  }
  return { start, bell, update, tone, ratchet, rustle, growl, toggle, dispose: () => context?.close() };
}
