// Original procedural soundscape · MIT · AI-assisted · @5000user5000
export function soundscape() {
  let context, wind, filter;
  let muted = false;
  function start() {
    if (muted || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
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
  function update(time, height) {
    if (!context || muted) return;
    filter.frequency.setTargetAtTime(490 + height * 27 + Math.sin(time * 0.87) * 70, context.currentTime, 0.25);
  }
  function toggle() {
    muted = !muted;
    if (muted) context?.suspend();
    else start();
    return muted;
  }
  return { start, bell, update, tone, toggle, dispose: () => context?.close() };
}
