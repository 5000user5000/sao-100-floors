// Dynamic Web Audio engine for Floor 058:
// 1. Crossfade-looping .ogg BGM tracks (D minor town / D major calibrated town / Boss Phase 1)
// 2. Real-time acoustic filters: Auction Hall indoor 60% high-freq attenuation + Flood-tide low-pass filter
// 3. Procedural ambient fallback/layer: 78 BPM pendulum tick (11:58 gear stutter), 65 Hz fog horn, bell tritone / pure fifth, footsteps
const TRACK_URLS = {
  town_minor: './audio/tides_beneath_the_white_pillars.ogg',
  town_major: './audio/where_the_tide_rests.ogg',
  boss: './audio/beneath_the_stone_gate.ogg',
};

const CROSSFADE_S = 2.6;

export function createFloor058Audio() {
  let ctx = null;
  let masterGain = null;
  let bgmFilter = null;
  let ambientGain = null;
  let bgmGain = null;
  let enabled = false;
  let tickTimer = null;
  let bellTimer = null;
  let beatCount = 0;
  let isCalibrated = false;
  let isFlood = false;
  let isIndoor = false;
  let forceBoss = false;
  let inBossZone = false;
  let stepAccum = 0;
  let bellAtten = 1.0;

  const buffers = new Map();
  const loading = new Map();
  let activeTrackKey = null;
  let activeSlot = null; // { key, source, gain, loopTimer }

  async function loadBuffer(key) {
    if (buffers.has(key)) return buffers.get(key);
    if (loading.has(key)) return loading.get(key);
    const p = fetch(TRACK_URLS[key])
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => (arr && ctx ? ctx.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) buffers.set(key, buf);
        return buf;
      })
      .catch(() => null);
    loading.set(key, p);
    return p;
  }

  function updateFilters() {
    if (!ctx || !bgmFilter || !ambientGain) return;
    const now = ctx.currentTime;
    // Flood-tide advection fog low-pass filter (2.0m strong cut -> 1.1m milder -> clear open)
    const targetCutoff = isFlood ? (isCalibrated ? 4200 : 1100) : 19000;
    bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.45);
    // Auction Hall indoor: attenuate high-freq sea wind / ambient bed by 60%
    const targetAmb = isIndoor ? 0.4 : 1.0;
    ambientGain.gain.setTargetAtTime(targetAmb, now, 0.35);
  }

  function startLoopInstance(key, buf, fadeInDur = CROSSFADE_S) {
    if (!ctx || !bgmGain || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.72, now + fadeInDur);
    src.connect(g).connect(bgmGain);
    src.start(now);

    const scheduleMs = Math.max(1000, (buf.duration - CROSSFADE_S) * 1000);
    const loopTimer = setTimeout(() => {
      if (!enabled || activeTrackKey !== key) return;
      // Seamless self-crossfade before track ends
      const oldG = g;
      const t = ctx.currentTime;
      oldG.gain.cancelScheduledValues(t);
      oldG.gain.setValueAtTime(Math.max(0.0001, oldG.gain.value), t);
      oldG.gain.linearRampToValueAtTime(0.0001, t + CROSSFADE_S);
      setTimeout(() => {
        try { src.stop(); } catch {}
      }, (CROSSFADE_S + 0.15) * 1000);
      activeSlot = startLoopInstance(key, buf, CROSSFADE_S);
    }, scheduleMs);

    return { key, source: src, gain: g, loopTimer };
  }

  async function switchTrack(desiredKey) {
    if (!enabled || !ctx) return;
    if (desiredKey === activeTrackKey && activeSlot) return;
    activeTrackKey = desiredKey;
    const buf = await loadBuffer(desiredKey);
    if (!enabled || activeTrackKey !== desiredKey || !buf) return;

    const now = ctx.currentTime;
    if (activeSlot) {
      const old = activeSlot;
      clearTimeout(old.loopTimer);
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), now);
      old.gain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_S);
      setTimeout(() => {
        try { old.source.stop(); } catch {}
      }, (CROSSFADE_S + 0.15) * 1000);
    }
    activeSlot = startLoopInstance(desiredKey, buf, 1.8);
  }

  function desiredTrackKey() {
    if (forceBoss || inBossZone) return 'boss';
    return isCalibrated ? 'town_major' : 'town_minor';
  }

  function playTone(freq, dur, type = 'sine', gainVal = 0.05) {
    if (!ctx || !enabled || !ambientGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ambientGain);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function startAmbientLoops() {
    if (tickTimer) clearInterval(tickTimer);
    if (bellTimer) clearInterval(bellTimer);

    tickTimer = setInterval(() => {
      if (!enabled) return;
      beatCount = (beatCount + 1) % 32;
      if (beatCount === 31 && !isCalibrated) {
        playTone(190, 0.04, 'triangle', 0.025 * bellAtten);
        return;
      }
      playTone(beatCount % 4 === 0 ? 880 : 660, 0.045, 'triangle', 0.014 * bellAtten);
    }, 769);

    bellTimer = setInterval(() => {
      if (!enabled || forceBoss || inBossZone) return;
      if (isCalibrated) {
        playTone(293.66, 2.8, 'sine', 0.032 * bellAtten);
        playTone(440.0, 2.8, 'sine', 0.026 * bellAtten);
      } else {
        playTone(146.83, 2.4, 'sine', 0.038 * bellAtten);
        playTone(207.65, 2.4, 'sine', 0.03 * bellAtten);
      }
      if (isFlood) {
        playTone(65.0, 2.2, 'sawtooth', 0.018);
      }
    }, 15000);
  }

  function ensureContext() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      bgmFilter = ctx.createBiquadFilter();
      bgmFilter.type = 'lowpass';
      bgmFilter.frequency.value = 19000;
      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.9;
      ambientGain = ctx.createGain();
      ambientGain.gain.value = 1.0;

      bgmGain.connect(bgmFilter).connect(masterGain);
      ambientGain.connect(masterGain);
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  return {
    toggle() {
      ensureContext();
      enabled = !enabled;
      if (enabled) {
        updateFilters();
        startAmbientLoops();
        switchTrack(desiredTrackKey());
      } else {
        if (tickTimer) clearInterval(tickTimer);
        if (bellTimer) clearInterval(bellTimer);
        if (activeSlot) {
          clearTimeout(activeSlot.loopTimer);
          try { activeSlot.source.stop(); } catch {}
          activeSlot = null;
          activeTrackKey = null;
        }
      }
      return enabled;
    },
    setState({ calibrated, flood }) {
      isCalibrated = Boolean(calibrated);
      isFlood = Boolean(flood);
      updateFilters();
      if (enabled) switchTrack(desiredTrackKey());
    },
    toggleBossPreview() {
      forceBoss = !forceBoss;
      if (enabled) switchTrack(desiredTrackKey());
      return forceBoss;
    },
    playCalibrateChime() {
      if (!ctx || !enabled) return;
      playTone(587.33, 0.8, 'sine', 0.06);
      setTimeout(() => playTone(880.0, 1.2, 'sine', 0.05), 120);
    },
    updateSpatial(dt, playerPos, speedMag) {
      const dBell = Math.hypot(playerPos.x, playerPos.z + 32);
      bellAtten = Math.max(0.2, 1.0 - dBell / 120);

      // Auction Hall interior check: X [26.2..37.8], Z [-3.8..7.8]
      const nowIndoor = playerPos.x >= 26.2 && playerPos.x <= 37.8 && playerPos.z >= -3.8 && playerPos.z <= 7.8;
      if (nowIndoor !== isIndoor) {
        isIndoor = nowIndoor;
        updateFilters();
      }
      // Sunken Mirror Hall boss approach check (Z >= 28)
      const nowBossZone = playerPos.z >= 28.0 && Math.abs(playerPos.x) < 20.0;
      if (nowBossZone !== inBossZone) {
        inBossZone = nowBossZone;
        if (enabled) switchTrack(desiredTrackKey());
      }

      if (!enabled || speedMag < 0.8) return;
      stepAccum += dt * speedMag;
      if (stepAccum > 2.2) {
        stepAccum = 0;
        if (isFlood) {
          playTone(320 + Math.random() * 140, 0.07, 'triangle', 0.018);
        } else {
          playTone(140 + Math.random() * 35, 0.04, 'sine', 0.02);
        }
      }
    },
  };
}
