// Spatial WebAudio soundscape: 78 BPM D minor pendulum tick, 65 Hz fog horn, bell tritone / D-major fifth, and footstep/interaction feedback
export function createFloor058Audio() {
  let ctx = null;
  let enabled = false;
  let tickTimer = null;
  let bellTimer = null;
  let beatCount = 0;
  let isCalibrated = false;
  let isFlood = false;
  let stepAccum = 0;
  let bellAtten = 1.0;

  function playTone(freq, dur, type = 'sine', gainVal = 0.06) {
    if (!ctx || !enabled) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function startLoops() {
    if (tickTimer) clearInterval(tickTimer);
    if (bellTimer) clearInterval(bellTimer);

    tickTimer = setInterval(() => {
      if (!enabled) return;
      beatCount = (beatCount + 1) % 32;
      if (beatCount === 31 && !isCalibrated) {
        playTone(190, 0.04, 'triangle', 0.03 * bellAtten);
        return;
      }
      playTone(beatCount % 4 === 0 ? 880 : 660, 0.05, 'triangle', 0.025 * bellAtten);
    }, 769);

    bellTimer = setInterval(() => {
      if (!enabled) return;
      if (isCalibrated) {
        playTone(293.66, 2.8, 'sine', 0.05 * bellAtten);
        playTone(440.0, 2.8, 'sine', 0.04 * bellAtten);
      } else {
        playTone(146.83, 2.4, 'sine', 0.055 * bellAtten);
        playTone(207.65, 2.4, 'sine', 0.045 * bellAtten);
      }
      if (isFlood) {
        playTone(65.0, 2.2, 'sawtooth', 0.025);
      }
    }, 15000);
  }

  return {
    toggle() {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      enabled = !enabled;
      if (enabled) startLoops();
      return enabled;
    },
    setState({ calibrated, flood }) {
      isCalibrated = calibrated;
      isFlood = flood;
    },
    playCalibrateChime() {
      if (!ctx || !enabled) return;
      playTone(587.33, 0.8, 'sine', 0.07);
      setTimeout(() => playTone(880.0, 1.2, 'sine', 0.06), 120);
    },
    updateSpatial(dt, playerPos, speedMag) {
      const dBell = Math.hypot(playerPos.x, playerPos.z + 20);
      bellAtten = Math.max(0.2, 1.0 - dBell / 120);
      if (!enabled || speedMag < 0.8) return;
      stepAccum += dt * speedMag;
      if (stepAccum > 2.2) {
        stepAccum = 0;
        if (isFlood) {
          playTone(320 + Math.random() * 140, 0.08, 'triangle', 0.022);
        } else {
          playTone(140 + Math.random() * 35, 0.045, 'sine', 0.025);
        }
      }
    },
  };
}
