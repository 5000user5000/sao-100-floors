// SAO 100 Floors — Floor 005 Procedural WebAudio SFX Library (MIT)
// Original procedural synthesis using WebAudio primitives only (Oscillator,
// shared white-noise AudioBuffer, Gain, BiquadFilter, Delay, DynamicsCompressor).
// Zero external audio samples, zero network fetches, zero dependencies.

const MAX_CONCURRENT_VOICES = 6;
const MAX_VOICE_GAIN = 0.22;
const EPS = 0.0001;

const SURFACE_TO_SOUND = Object.freeze({
  stone: 'footstepStone',
  soil: 'footstepSoil',
  mycelium: 'footstepMycelium',
});

const SOUND_SPECS = Object.freeze({
  footstepStone: Object.freeze({ minIntervalMs: 90, duckMs: 0, gain: 0.18 }),
  footstepSoil: Object.freeze({ minIntervalMs: 90, duckMs: 0, gain: 0.19 }),
  footstepMycelium: Object.freeze({ minIntervalMs: 90, duckMs: 0, gain: 0.18 }),
  uiClick: Object.freeze({ minIntervalMs: 45, duckMs: 0, gain: 0.16 }),
  uiOpen: Object.freeze({ minIntervalMs: 60, duckMs: 0, gain: 0.16 }),
  uiClose: Object.freeze({ minIntervalMs: 60, duckMs: 0, gain: 0.15 }),
  dialogueNext: Object.freeze({ minIntervalMs: 55, duckMs: 0, gain: 0.13 }),
  gather: Object.freeze({ minIntervalMs: 80, duckMs: 650, gain: 0.19 }),
  cultureReady: Object.freeze({ minIntervalMs: 110, duckMs: 1050, gain: 0.19 }),
  cultureClaim: Object.freeze({ minIntervalMs: 110, duckMs: 1250, gain: 0.20 }),
  questFlag: Object.freeze({ minIntervalMs: 100, duckMs: 750, gain: 0.19 }),
  teleportCharge: Object.freeze({ minIntervalMs: 120, duckMs: 1150, gain: 0.20 }),
  bossHit: Object.freeze({ minIntervalMs: 75, duckMs: 800, gain: 0.21 }),
  bossHurt: Object.freeze({ minIntervalMs: 100, duckMs: 1000, gain: 0.21 }),
  bossBreath: Object.freeze({ minIntervalMs: 120, duckMs: 1450, gain: 0.21 }),
  bossDown: Object.freeze({ minIntervalMs: 120, duckMs: 1600, gain: 0.22 }),
  shieldClaim: Object.freeze({ minIntervalMs: 95, duckMs: 850, gain: 0.20 }),
});

export const SOUND_NAMES = Object.freeze(Object.keys(SOUND_SPECS));

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function safePitch(opts) {
  const p = opts && typeof opts.pitch === 'number' ? opts.pitch : 1;
  return Number.isFinite(p) && p > 0 ? clamp(p, 0.25, 4.0) : 1;
}

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function safeDisconnect(node) {
  if (!node || typeof node.disconnect !== 'function') return;
  try {
    node.disconnect();
  } catch {
    // Ignore already-disconnected nodes
  }
}

// Lazily-created shared 1s white-noise buffer per AudioContext
const noiseBufferCache = new WeakMap();

function getSharedNoiseBuffer(ctx) {
  let buf = noiseBufferCache.get(ctx);
  if (buf) return buf;
  const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
  buf = ctx.createBuffer(1, sampleRate, sampleRate);
  const data = buf.getChannelData(0);
  // Deterministic PRNG white noise in [-1, 1] so synthesis stays reproducible and click-free
  let seed = 0x5f005a17;
  for (let i = 0; i < sampleRate; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  noiseBufferCache.set(ctx, buf);
  return buf;
}

// Per-instance limiter cache helper (WeakMap passed in by each factory instance)
function getLimiterInput(limiterCache, ctx, master) {
  let entry = limiterCache.get(ctx);
  if (!entry) {
    let node;
    if (typeof ctx.createDynamicsCompressor === 'function') {
      node = ctx.createDynamicsCompressor();
      node.threshold.value = -10;
      node.knee.value = 12;
      node.ratio.value = 8;
      node.attack.value = 0.003;
      node.release.value = 0.14;
    } else {
      node = ctx.createGain();
      node.gain.value = 1.0;
    }
    entry = { node, master: null };
    limiterCache.set(ctx, entry);
  }
  if (entry.master !== master) {
    safeDisconnect(entry.node);
    entry.node.connect(master);
    entry.master = master;
  }
  return entry.node;
}

function createNoiseSource(ctx, durSec) {
  const src = ctx.createBufferSource();
  src.buffer = getSharedNoiseBuffer(ctx);
  const needLoop = durSec >= 0.92;
  src.loop = needLoop;
  const maxOffset = needLoop ? 0.5 : Math.max(0, 0.96 - durSec);
  const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
  return { src, offset };
}

function createEchoSend(ctx, outNode, delaySec, wetGain) {
  if (typeof ctx.createDelay !== 'function') return null;
  const delay = ctx.createDelay(Math.max(0.5, delaySec + 0.1));
  delay.delayTime.value = delaySec;
  const wet = ctx.createGain();
  wet.gain.value = wetGain;
  delay.connect(wet).connect(outNode);
  return delay;
}

function scheduleCleanup(lastSource, cleanupNodes) {
  if (!lastSource) return;
  lastSource.onended = () => {
    for (let i = 0; i < cleanupNodes.length; i++) {
      safeDisconnect(cleanupNodes[i]);
    }
  };
}

// ─── Procedural Voice Synthesizers ──────────────────────────────────────────
// Each returns the effective voice duration in seconds for voice-cap tracking.
// All layers target a normalized sum <= 1.0 into `bus` (capped <= MAX_VOICE_GAIN).

const SYNTHS = {
  footstepStone(ctx, bus, t, opts) {
    const running = Boolean(opts?.running);
    const pitch = safePitch(opts) * (running ? 1.08 : 1.0) * (0.94 + Math.random() * 0.12);
    const dur = running ? 0.085 : 0.098;

    // Filtered noise burst (stone tap grit)
    const { src: noise, offset } = createNoiseSource(ctx, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(1250 * pitch, t + 0.048);
    bp.Q.value = 2.1;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.58, t + 0.0025);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.052);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.06);

    // Short resonant stone blip
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(205 * pitch, t + 0.036);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(EPS, t);
    oGain.gain.linearRampToValueAtTime(0.38, t + 0.002);
    oGain.gain.exponentialRampToValueAtTime(EPS, t + 0.042);
    osc.connect(oGain).connect(bus);
    osc.start(t);
    osc.stop(t + dur);

    scheduleCleanup(osc, [bus]);
    return dur;
  },

  footstepSoil(ctx, bus, t, opts) {
    const running = Boolean(opts?.running);
    const pitch = safePitch(opts) * (running ? 1.06 : 1.0) * (0.93 + Math.random() * 0.14);
    const dur = running ? 0.105 : 0.125;

    // Lowpassed earth crunch noise
    const { src: noise, offset } = createNoiseSource(ctx, 0.095);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480 * pitch, t);
    lp.frequency.exponentialRampToValueAtTime(185 * pitch, t + 0.085);
    lp.Q.value = 0.9;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.52, t + 0.005);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.088);
    noise.connect(lp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.095);

    // Low sine thud drop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(46 * pitch, t + 0.088);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(EPS, t);
    oGain.gain.linearRampToValueAtTime(0.46, t + 0.004);
    oGain.gain.exponentialRampToValueAtTime(EPS, t + 0.102);
    osc.connect(oGain).connect(bus);
    osc.start(t);
    osc.stop(t + dur);

    scheduleCleanup(osc, [bus]);
    return dur;
  },

  footstepMycelium(ctx, bus, t, opts) {
    const running = Boolean(opts?.running);
    const pitch = safePitch(opts) * (running ? 1.07 : 1.0) * (0.94 + Math.random() * 0.12);
    const dur = running ? 0.14 : 0.165;

    // Bandpassed damp squelch noise swell
    const { src: noise, offset } = createNoiseSource(ctx, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(1320 * pitch, t + 0.042);
    bp.frequency.exponentialRampToValueAtTime(740 * pitch, t + dur - 0.02);
    bp.Q.value = 4.0;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.48, t + 0.026);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + dur - 0.015);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, dur);

    // Elastic sine pitch bend
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(245 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(415 * pitch, t + 0.045);
    osc.frequency.exponentialRampToValueAtTime(185 * pitch, t + dur - 0.02);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(EPS, t);
    oGain.gain.linearRampToValueAtTime(0.42, t + 0.014);
    oGain.gain.exponentialRampToValueAtTime(EPS, t + dur - 0.015);
    osc.connect(oGain).connect(bus);
    osc.start(t);
    osc.stop(t + dur);

    scheduleCleanup(osc, [bus]);
    return dur;
  },

  uiClick(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.055;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(860 * pitch, t + 0.035);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(EPS, t);
    oGain.gain.linearRampToValueAtTime(0.68, t + 0.002);
    oGain.gain.exponentialRampToValueAtTime(EPS, t + 0.042);
    osc.connect(oGain).connect(bus);
    osc.start(t);
    osc.stop(t + dur);

    // Subtle highpass glass tick
    const { src: noise, offset } = createNoiseSource(ctx, 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.24, t + 0.0015);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.015);
    noise.connect(hp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.02);

    scheduleCleanup(osc, [bus]);
    return dur;
  },

  uiOpen(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.12;
    const notes = [
      { freq: 660 * pitch, delay: 0, len: 0.05, amp: 0.48 },
      { freq: 990 * pitch, delay: 0.032, len: 0.075, amp: 0.56 },
    ];
    let lastOsc = null;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, t + n.delay);
      osc.frequency.exponentialRampToValueAtTime(n.freq * 1.04, t + n.delay + n.len);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, t + n.delay);
      g.gain.linearRampToValueAtTime(n.amp, t + n.delay + 0.004);
      g.gain.exponentialRampToValueAtTime(EPS, t + n.delay + n.len);
      osc.connect(g).connect(bus);
      osc.start(t + n.delay);
      osc.stop(t + n.delay + n.len + 0.01);
      lastOsc = osc;
    }

    const { src: noise, offset } = createNoiseSource(ctx, 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.18, t + 0.002);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.016);
    noise.connect(hp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.02);

    scheduleCleanup(lastOsc, [bus]);
    return dur;
  },

  uiClose(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.11;
    const notes = [
      { freq: 880 * pitch, delay: 0, len: 0.045, amp: 0.48 },
      { freq: 554.37 * pitch, delay: 0.028, len: 0.07, amp: 0.52 },
    ];
    let lastOsc = null;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, t + n.delay);
      osc.frequency.exponentialRampToValueAtTime(n.freq * 0.96, t + n.delay + n.len);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, t + n.delay);
      g.gain.linearRampToValueAtTime(n.amp, t + n.delay + 0.004);
      g.gain.exponentialRampToValueAtTime(EPS, t + n.delay + n.len);
      osc.connect(g).connect(bus);
      osc.start(t + n.delay);
      osc.stop(t + n.delay + n.len + 0.01);
      lastOsc = osc;
    }
    scheduleCleanup(lastOsc, [bus]);
    return dur;
  },

  dialogueNext(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.068;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    lp.connect(bus);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(830 * pitch, t + 0.048);

    const g = ctx.createGain();
    g.gain.setValueAtTime(EPS, t);
    g.gain.linearRampToValueAtTime(0.72, t + 0.005);
    g.gain.exponentialRampToValueAtTime(EPS, t + 0.058);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(t + dur);

    scheduleCleanup(osc, [lp, bus]);
    return dur;
  },

  gather(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.39;

    // Organic pluck/pop
    const pop = ctx.createOscillator();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(240 * pitch, t);
    pop.frequency.exponentialRampToValueAtTime(640 * pitch, t + 0.055);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(EPS, t);
    popGain.gain.linearRampToValueAtTime(0.58, t + 0.006);
    popGain.gain.exponentialRampToValueAtTime(EPS, t + 0.085);
    pop.connect(popGain).connect(bus);
    pop.start(t);
    pop.stop(t + 0.095);

    // Sparkle harmonics
    const sparkles = [
      { freq: 1174.66 * pitch, delay: 0.04, len: 0.17, amp: 0.30 },
      { freq: 1567.98 * pitch, delay: 0.095, len: 0.19, amp: 0.28 },
      { freq: 2093.0 * pitch, delay: 0.15, len: 0.22, amp: 0.24 },
    ];
    let lastOsc = pop;
    for (const s of sparkles) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(s.freq, t + s.delay);
      osc.frequency.exponentialRampToValueAtTime(s.freq * 1.03, t + s.delay + s.len);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, t + s.delay);
      g.gain.linearRampToValueAtTime(s.amp, t + s.delay + 0.008);
      g.gain.exponentialRampToValueAtTime(EPS, t + s.delay + s.len);
      osc.connect(g).connect(bus);
      osc.start(t + s.delay);
      osc.stop(t + s.delay + s.len + 0.01);
      lastOsc = osc;
    }

    // Brief airy sparkle shimmer
    const { src: noise, offset } = createNoiseSource(ctx, 0.12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, t + 0.05);
    bp.Q.value = 3.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t + 0.05);
    nGain.gain.linearRampToValueAtTime(0.14, t + 0.075);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.165);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t + 0.05, offset, 0.12);

    scheduleCleanup(lastOsc, [bus]);
    return dur;
  },

  cultureReady(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const echoDelay = 0.13;
    const dur = 0.86;
    const echo = createEchoSend(ctx, bus, echoDelay, 0.22);
    const notes = [
      { freq: 523.25 * pitch, delay: 0.0, len: 0.34, amp: 0.34 },
      { freq: 659.25 * pitch, delay: 0.11, len: 0.38, amp: 0.36 },
      { freq: 783.99 * pitch, delay: 0.22, len: 0.48, amp: 0.38 },
    ];
    let lastOsc = null;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const isLast = i === notes.length - 1;
      const start = t + n.delay;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, start);

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(n.freq * 2, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, start);
      g.gain.linearRampToValueAtTime(n.amp, start + 0.012);
      g.gain.exponentialRampToValueAtTime(EPS, start + n.len);

      const og = ctx.createGain();
      og.gain.setValueAtTime(EPS, start);
      og.gain.linearRampToValueAtTime(n.amp * 0.26, start + 0.01);
      og.gain.exponentialRampToValueAtTime(EPS, start + n.len * 0.65);

      osc.connect(g).connect(bus);
      overtone.connect(og).connect(bus);
      if (echo) g.connect(echo);

      osc.start(start);
      osc.stop(start + n.len + (isLast && echo ? echoDelay + 0.03 : 0.02));
      overtone.start(start);
      overtone.stop(start + n.len * 0.72);
      lastOsc = osc;
    }
    scheduleCleanup(lastOsc, echo ? [echo, bus] : [bus]);
    return dur;
  },

  cultureClaim(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const echoDelay = 0.11;
    const dur = 0.96;
    const echo = createEchoSend(ctx, bus, echoDelay, 0.24);
    const notes = [
      { freq: 587.33 * pitch, delay: 0.0, len: 0.28, amp: 0.30 },
      { freq: 739.99 * pitch, delay: 0.085, len: 0.30, amp: 0.32 },
      { freq: 880.0 * pitch, delay: 0.17, len: 0.34, amp: 0.34 },
      { freq: 1174.66 * pitch, delay: 0.26, len: 0.54, amp: 0.36 },
    ];
    let lastOsc = null;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const isLast = i === notes.length - 1;
      const start = t + n.delay;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, start);

      const shimmer = ctx.createOscillator();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(n.freq * 1.5, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, start);
      g.gain.linearRampToValueAtTime(n.amp, start + 0.01);
      g.gain.exponentialRampToValueAtTime(EPS, start + n.len);

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(EPS, start);
      sg.gain.linearRampToValueAtTime(n.amp * 0.22, start + 0.012);
      sg.gain.exponentialRampToValueAtTime(EPS, start + n.len * 0.62);

      osc.connect(g).connect(bus);
      shimmer.connect(sg).connect(bus);
      if (echo) g.connect(echo);

      osc.start(start);
      osc.stop(start + n.len + (isLast && echo ? echoDelay + 0.03 : 0.02));
      shimmer.start(start);
      shimmer.stop(start + n.len * 0.68);
      lastOsc = osc;
    }
    scheduleCleanup(lastOsc, echo ? [echo, bus] : [bus]);
    return dur;
  },

  questFlag(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.48;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;
    lp.connect(bus);

    const notes = [
      { freq: 587.33 * pitch, delay: 0.0, len: 0.18, amp: 0.48 },
      { freq: 880.0 * pitch, delay: 0.105, len: 0.34, amp: 0.56 },
    ];
    let lastOsc = null;
    for (const n of notes) {
      const start = t + n.delay;
      const sine = ctx.createOscillator();
      sine.type = 'sine';
      sine.frequency.setValueAtTime(n.freq, start);

      const tri = ctx.createOscillator();
      tri.type = 'triangle';
      tri.frequency.setValueAtTime(n.freq * 2, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, start);
      g.gain.linearRampToValueAtTime(n.amp, start + 0.008);
      g.gain.exponentialRampToValueAtTime(EPS, start + n.len);

      const tg = ctx.createGain();
      tg.gain.setValueAtTime(EPS, start);
      tg.gain.linearRampToValueAtTime(n.amp * 0.24, start + 0.008);
      tg.gain.exponentialRampToValueAtTime(EPS, start + n.len * 0.6);

      sine.connect(g).connect(lp);
      tri.connect(tg).connect(lp);
      sine.start(start);
      sine.stop(start + n.len + 0.02);
      tri.start(start);
      tri.stop(start + n.len * 0.65);
      lastOsc = sine;
    }
    scheduleCleanup(lastOsc, [lp, bus]);
    return dur;
  },

  // Rising charge sweep (~0.9s) designed to complement existing playTeleportSfx
  teleportCharge(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.96;

    // 1) Resonant rising noise swoosh
    const { src: noise, offset } = createNoiseSource(ctx, 0.92);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(2550 * pitch, t + 0.88);
    bp.Q.value = 4.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.exponentialRampToValueAtTime(0.32, t + 0.78);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.92);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.92);

    // 2) Detuned rising harmonic sweep through rising lowpass
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280 * pitch, t);
    lp.frequency.exponentialRampToValueAtTime(2200 * pitch, t + 0.88);
    lp.Q.value = 2.4;
    lp.connect(bus);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(EPS, t);
    sGain.gain.exponentialRampToValueAtTime(0.26, t + 0.76);
    sGain.gain.exponentialRampToValueAtTime(EPS, t + 0.92);
    sGain.connect(lp);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(146.83 * pitch, t);
    oscA.frequency.exponentialRampToValueAtTime(440.0 * pitch, t + 0.88);
    oscA.connect(sGain);
    oscA.start(t);
    oscA.stop(t + 0.93);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(220.0 * pitch, t);
    oscB.frequency.exponentialRampToValueAtTime(659.25 * pitch, t + 0.88);
    oscB.connect(sGain);
    oscB.start(t);
    oscB.stop(t + 0.93);

    // 3) Brief crystalline lock-in ping near apex
    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1760 * pitch, t + 0.82);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(EPS, t + 0.82);
    pGain.gain.linearRampToValueAtTime(0.24, t + 0.835);
    pGain.gain.exponentialRampToValueAtTime(EPS, t + 0.95);
    ping.connect(pGain).connect(bus);
    ping.start(t + 0.82);
    ping.stop(t + dur);

    scheduleCleanup(ping, [lp, bus]);
    return dur;
  },

  bossHit(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.36;

    // Hiss burst bandpass sweep down
    const { src: noise, offset } = createNoiseSource(ctx, 0.28);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(480 * pitch, t + 0.25);
    bp.Q.value = 1.9;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.46, t + 0.005);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.27);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.28);

    // Heavy low thump
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(170 * pitch, t);
    thump.frequency.exponentialRampToValueAtTime(42 * pitch, t + 0.20);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(EPS, t);
    tGain.gain.linearRampToValueAtTime(0.48, t + 0.003);
    tGain.gain.exponentialRampToValueAtTime(EPS, t + 0.32);
    thump.connect(tGain).connect(bus);
    thump.start(t);
    thump.stop(t + dur);

    scheduleCleanup(thump, [bus]);
    return dur;
  },

  bossHurt(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 0.68;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520 * pitch, t);
    lp.frequency.exponentialRampToValueAtTime(190 * pitch, t + 0.62);
    lp.Q.value = 2.8;
    lp.connect(bus);

    const env = ctx.createGain();
    env.gain.setValueAtTime(EPS, t);
    env.gain.linearRampToValueAtTime(0.30, t + 0.045);
    env.gain.linearRampToValueAtTime(0.24, t + 0.32);
    env.gain.exponentialRampToValueAtTime(EPS, t + 0.65);
    env.connect(lp);

    // Detuned low oscillators with downward pitch sag
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(118 * pitch, t);
    osc1.frequency.exponentialRampToValueAtTime(72 * pitch, t + 0.62);
    osc1.connect(env);
    osc1.start(t);
    osc1.stop(t + dur);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(122.4 * pitch, t);
    osc2.frequency.exponentialRampToValueAtTime(74.8 * pitch, t + 0.62);
    osc2.connect(env);
    osc2.start(t);
    osc2.stop(t + dur);

    // Sub groan reinforcement
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(61 * pitch, t);
    sub.frequency.exponentialRampToValueAtTime(40 * pitch, t + 0.62);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(EPS, t);
    subGain.gain.linearRampToValueAtTime(0.28, t + 0.05);
    subGain.gain.exponentialRampToValueAtTime(EPS, t + 0.64);
    sub.connect(subGain).connect(bus);
    sub.start(t);
    sub.stop(t + dur);

    scheduleCleanup(sub, [lp, bus]);
    return dur;
  },

  bossBreath(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 1.28;

    // Lowpassed wind pressure noise swell (~1.2s)
    const { src: noise, offset } = createNoiseSource(ctx, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(185 * pitch, t);
    lp.frequency.exponentialRampToValueAtTime(980 * pitch, t + 0.44);
    lp.frequency.exponentialRampToValueAtTime(220 * pitch, t + 1.22);
    lp.Q.value = 1.8;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.56, t + 0.36);
    nGain.gain.linearRampToValueAtTime(0.46, t + 0.72);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 1.24);
    noise.connect(lp).connect(nGain).connect(bus);
    noise.start(t, offset, dur);

    // Sub-bass pressure sine swell
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(46 * pitch, t);
    sub.frequency.exponentialRampToValueAtTime(68 * pitch, t + 0.42);
    sub.frequency.exponentialRampToValueAtTime(41 * pitch, t + 1.22);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(EPS, t);
    sGain.gain.linearRampToValueAtTime(0.40, t + 0.34);
    sGain.gain.exponentialRampToValueAtTime(EPS, t + 1.24);
    sub.connect(sGain).connect(bus);
    sub.start(t);
    sub.stop(t + dur);

    scheduleCleanup(sub, [bus]);
    return dur;
  },

  bossDown(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const dur = 1.46;

    // 1) Heavy descending collapse tone
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(720 * pitch, t);
    lp.frequency.exponentialRampToValueAtTime(135 * pitch, t + 1.25);
    lp.Q.value = 1.6;
    lp.connect(bus);

    const toneGain = ctx.createGain();
    toneGain.gain.setValueAtTime(EPS, t);
    toneGain.gain.linearRampToValueAtTime(0.26, t + 0.03);
    toneGain.gain.linearRampToValueAtTime(0.20, t + 0.45);
    toneGain.gain.exponentialRampToValueAtTime(EPS, t + 1.28);
    toneGain.connect(lp);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(155 * pitch, t);
    oscA.frequency.exponentialRampToValueAtTime(36 * pitch, t + 1.22);
    oscA.connect(toneGain);
    oscA.start(t);
    oscA.stop(t + 1.32);

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(110 * pitch, t);
    oscB.frequency.exponentialRampToValueAtTime(32 * pitch, t + 1.25);
    oscB.connect(toneGain);
    oscB.start(t);
    oscB.stop(t + 1.32);

    // 2) Noise crumble with secondary debris bursts
    const { src: noise, offset } = createNoiseSource(ctx, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(260 * pitch, t + 1.38);
    bp.Q.value = 1.05;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.42, t + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.16, t + 0.24);
    nGain.gain.linearRampToValueAtTime(0.34, t + 0.30);
    nGain.gain.exponentialRampToValueAtTime(0.12, t + 0.56);
    nGain.gain.linearRampToValueAtTime(0.24, t + 0.62);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 1.42);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, dur);

    scheduleCleanup(noise, [lp, bus]);
    return dur;
  },

  shieldClaim(ctx, bus, t, opts) {
    const pitch = safePitch(opts);
    const echoDelay = 0.075;
    const dur = 0.74;
    const echo = createEchoSend(ctx, bus, echoDelay, 0.20);

    // Two resonant metallic inharmonic partials
    const partials = [
      { freq: 820 * pitch, endFreq: 814 * pitch, type: 'triangle', len: 0.62, amp: 0.32 },
      { freq: 1312 * pitch, endFreq: 1304 * pitch, type: 'sine', len: 0.54, amp: 0.26 },
    ];
    let lastOsc = null;
    for (let i = 0; i < partials.length; i++) {
      const p = partials[i];
      const isLongest = i === 0;
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, t);
      osc.frequency.exponentialRampToValueAtTime(p.endFreq, t + p.len);

      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.value = p.freq;
      bp.Q.value = 4.5;
      bp.gain.value = 4.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(EPS, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(EPS, t + p.len);

      osc.connect(bp).connect(g).connect(bus);
      if (echo) g.connect(echo);

      osc.start(t);
      osc.stop(t + p.len + (isLongest && echo ? echoDelay + 0.03 : 0.02));
      if (isLongest) lastOsc = osc;
    }

    // Crisp metallic strike transient
    const { src: noise, offset } = createNoiseSource(ctx, 0.032);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400 * pitch;
    bp.Q.value = 3.5;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(EPS, t);
    nGain.gain.linearRampToValueAtTime(0.18, t + 0.002);
    nGain.gain.exponentialRampToValueAtTime(EPS, t + 0.026);
    noise.connect(bp).connect(nGain).connect(bus);
    noise.start(t, offset, 0.032);

    scheduleCleanup(lastOsc, echo ? [echo, bus] : [bus]);
    return dur;
  },
};

// ─── Public Factory ─────────────────────────────────────────────────────────

export function createFloor005Sfx({
  getContext,
  getMaster,
  isEnabled,
  onSceneEvent,
} = {}) {
  let sceneDuckFn = null;
  let lastEvent = null;
  let totalPlayed = 0;
  const limiterCache = new WeakMap();

  const counts = {};
  const lastPlayedMs = {};
  for (const name of SOUND_NAMES) {
    counts[name] = { played: 0, muted: 0, blocked: 0 };
    lastPlayedMs[name] = -Infinity;
  }

  // Track active voices as { ctx, endTimeSec, endTimeMs }
  const activeVoices = [];

  function pruneVoices(ctx, now) {
    const t = ctx && typeof ctx.currentTime === 'number' ? ctx.currentTime : null;
    for (let i = activeVoices.length - 1; i >= 0; i--) {
      const v = activeVoices[i];
      if (now >= v.endTimeMs || (t !== null && v.ctx === ctx && t >= v.endTimeSec)) {
        activeVoices.splice(i, 1);
      }
    }
  }

  function record(name, status, reason, now, duckMs = 0) {
    const c = counts[name];
    if (c) c[status] += 1;
    if (status === 'played') totalPlayed += 1;
    lastEvent = { name, status, reason, at: now, duckMs };
  }

  function safeCall(fn, fallback) {
    if (typeof fn !== 'function') return fallback;
    try {
      return fn();
    } catch {
      return fallback;
    }
  }

  function notifyDuck(name, duckMs, now) {
    if (!(duckMs > 0)) return;
    const meta = { name, durationMs: duckMs, at: now };
    if (typeof sceneDuckFn === 'function') {
      try {
        sceneDuckFn(duckMs, meta);
      } catch {
        // Never allow user callback error to break playback
      }
    }
    if (typeof onSceneEvent === 'function') {
      try {
        onSceneEvent(duckMs, meta);
      } catch {
        // Never allow user callback error to break playback
      }
    }
  }

  function play(name, options) {
    const spec = SOUND_SPECS[name];
    const synth = SYNTHS[name];
    if (!spec || !synth) return false;

    const now = nowMs();

    // 1) Mute / enabled gate
    const enabled = typeof isEnabled === 'function' ? Boolean(safeCall(isEnabled, false)) : true;
    if (!enabled) {
      record(name, 'muted', 'disabled', now);
      return false;
    }

    // 2) AudioContext & running state gate
    const ctx = safeCall(getContext, null);
    if (!ctx) {
      record(name, 'blocked', 'no-context', now);
      return false;
    }
    if (ctx.state !== 'running') {
      record(name, 'blocked', 'context-not-running', now);
      return false;
    }

    // 3) Master GainNode gate
    const master = safeCall(getMaster, null);
    if (!master) {
      record(name, 'blocked', 'no-master', now);
      return false;
    }

    // 4) Per-sound throttle gate
    if (now - lastPlayedMs[name] < spec.minIntervalMs) {
      record(name, 'blocked', 'throttled', now);
      return false;
    }

    // 5) Global concurrent voice cap gate
    pruneVoices(ctx, now);
    if (activeVoices.length >= MAX_CONCURRENT_VOICES) {
      record(name, 'blocked', 'voice-cap', now);
      return false;
    }

    // 6) Synthesize into per-voice gain -> internal limiter -> master
    let voiceGain = null;
    try {
      const limiterIn = getLimiterInput(limiterCache, ctx, master);
      voiceGain = ctx.createGain();
      const runningBoost = options && options.running ? 1.15 : 1.0;
      const optGain = options && typeof options.gain === 'number' && Number.isFinite(options.gain)
        ? clamp(options.gain, 0, 1.0)
        : 1.0;
      const peak = clamp(spec.gain * runningBoost * optGain, 0, MAX_VOICE_GAIN);
      voiceGain.gain.value = peak;
      voiceGain.connect(limiterIn);

      const startSec = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      const durSec = synth(ctx, voiceGain, startSec, options);

      lastPlayedMs[name] = now;
      activeVoices.push({
        ctx,
        endTimeSec: startSec + durSec,
        endTimeMs: now + durSec * 1000,
      });

      const duckMs = spec.duckMs > 0
        ? (options && typeof options.duckMs === 'number' && Number.isFinite(options.duckMs)
          ? clamp(options.duckMs, 0, 3000)
          : spec.duckMs)
        : 0;

      record(name, 'played', 'ok', now, duckMs);
      if (duckMs > 0) notifyDuck(name, duckMs, now);
      return true;
    } catch {
      safeDisconnect(voiceGain);
      record(name, 'blocked', 'error', now);
      return false;
    }
  }

  function footstep(surface, opts = {}) {
    const key = typeof surface === 'string' ? surface.trim().toLowerCase() : '';
    const soundName = SURFACE_TO_SOUND[key];
    if (!soundName) return false;
    const safeOpts = opts && typeof opts === 'object' ? opts : {};
    const running = Boolean(safeOpts.running);
    return play(soundName, { ...safeOpts, running });
  }

  function setSceneDuck(fn) {
    sceneDuckFn = typeof fn === 'function' ? fn : null;
  }

  function stats() {
    const countsCopy = {};
    for (const name of SOUND_NAMES) {
      countsCopy[name] = { ...counts[name] };
    }
    return {
      lastEvent: lastEvent ? { ...lastEvent } : null,
      counts: countsCopy,
      totalPlayed,
    };
  }

  return {
    play,
    footstep,
    setSceneDuck,
    stats,
    SOUND_NAMES,
  };
}
