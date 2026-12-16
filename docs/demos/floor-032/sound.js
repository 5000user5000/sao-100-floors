// AI-assisted · Procedural mountain wind and a two-tone market chime.
// This graph also runs in an OfflineAudioContext, without any playback device.
export function soundscape(context) {
  const out = context.createGain();
  out.gain.value = 0;
  out.connect(context.destination);

  const noise = context.createBuffer(1, 7 * context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  let seed = 32;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  const air = context.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const breeze = context.createBiquadFilter();
  breeze.type = 'bandpass';
  breeze.frequency.value = 470;
  breeze.Q.value = 0.73;
  const wind = context.createGain();
  wind.gain.value = 0;
  air.connect(breeze).connect(wind).connect(out);

  const gust = context.createOscillator();
  gust.frequency.value = 0.081;
  const drift = context.createGain();
  drift.gain.value = 130;
  gust.connect(drift).connect(breeze.frequency);
  air.start();
  gust.start();

  let chime = 0;
  return {
    adjust({ muted, ambient, effects }) {
      const now = context.currentTime;
      wind.gain.setTargetAtTime(ambient * 0.0017, now, 0.12);
      chime = muted ? 0 : effects * 0.00065;
      out.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
    },
    ring() {
      if (!chime) return;
      for (const [pitch, delay, level] of [
        [659.25, 0, 1],
        [987.77, 0.09, 0.65],
      ]) {
        const note = context.createOscillator();
        note.frequency.value = pitch;
        const start = context.currentTime + delay;
        const env = context.createGain();
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(chime * level, start + 0.012);
        env.gain.exponentialRampToValueAtTime(0.000001, start + 0.65);
        note.connect(env).connect(out);
        note.onended = () => {
          note.disconnect();
          env.disconnect();
        };
        note.start(start);
        note.stop(start + 0.68);
      }
    },
    stop() {
      air.stop();
      gust.stop();
      out.disconnect();
    },
  };
}

// Start only in response to the local mute switch. Saves never authorize playback.
export function marketAudio() {
  let context, graph;
  function close() {
    graph?.stop();
    void context?.close().catch(() => {});
    context = graph = null;
  }
  return {
    async enable(prefs) {
      if (document.hidden) return false;
      try {
        context ??= new AudioContext();
        graph ??= soundscape(context);
        await context.resume();
        if (!context || document.hidden) return false;
        graph.adjust({ ...prefs, muted: false });
        graph.ring();
        return true;
      } catch {
        close();
        return false;
      }
    },
    adjust: (prefs) => graph?.adjust(prefs),
    ring: () => graph?.ring(),
    pause(hidden) {
      if (context) void (hidden ? context.suspend() : context.resume()).catch(close);
    },
    close,
  };
}
