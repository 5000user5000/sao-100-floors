// AI-assisted · CC BY-SA 4.0 music from Floor 001, see docs/shared/audio/README.md.
import { BgmCrossfader } from '../../shared/audio/bgm-player.js';

const tracks = {
  town: new URL('../floor-001/audio/floor-001-town-beginnings.ogg', import.meta.url).href,
  plains: new URL('../floor-001/audio/floor-001-emerald-plains.ogg', import.meta.url).href,
};

// Procedural valley sounds. Can also run entirely in OfflineAudioContext.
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
  function band(hz, offset) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = 0.73;
    const level = context.createGain();
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(out);
    source.start(0, offset);
    return { source, frequency: filter.frequency, gain: level.gain };
  }
  const air = band(470, 0);
  const falls = band(1800, 2.71);
  const gust = context.createOscillator();
  gust.frequency.value = 0.081;
  const drift = context.createGain();
  drift.gain.value = 130;
  gust.connect(drift).connect(air.frequency);
  gust.start();

  const cues = context.createGain();
  cues.gain.value = 0;
  cues.connect(out);
  let chime = false, lastRing = -1;
  return {
    adjust({ muted, ambient, effects }, north = -33, night = false) {
      const now = context.currentTime;
      // The lookout at 69 m faces the cascade. The canopy softens the wind beyond the bridge.
      const water = 1 / (1 + ((north - 69) / 21) ** 2);
      const canopy = Math.max(0, Math.min(1, (north - 102) / 20));
      air.frequency.setTargetAtTime(470 - 145 * canopy, now, 0.35);
      air.gain.setTargetAtTime(ambient * (night ? 0.0011 : 0.0015) * (1 - 0.3 * canopy), now, 0.2);
      falls.gain.setTargetAtTime(ambient * 0.00145 * water, now, 0.24);
      chime = !muted && effects > 0;
      cues.gain.setTargetAtTime(effects * 0.00065, now, 0.015);
      out.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
    },
    ring() {
      if (!chime || context.currentTime - lastRing < 0.18) return;
      lastRing = context.currentTime;
      for (const [pitch, delay, level] of [
        [659.25, 0, 1],
        [987.77, 0.09, 0.65],
      ]) {
        const note = context.createOscillator();
        note.frequency.value = pitch;
        const start = context.currentTime + delay;
        const env = context.createGain();
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(level, start + 0.012);
        env.gain.exponentialRampToValueAtTime(0.000001, start + 0.65);
        note.connect(env).connect(cues);
        note.onended = () => {
          note.disconnect();
          env.disconnect();
        };
        note.start(start);
        note.stop(start + 0.68);
      }
    },
    stop() {
      air.source.stop();
      falls.source.stop();
      gust.stop();
      out.disconnect();
    },
  };
}

// Guard the shared player's asynchronous play step. Older completions must
// neither steal the current zone's gesture retry nor re-arm sound after mute.
class MarketMusic extends BgmCrossfader {
  _resumeElement(id, fadeInMs) {
    this.pending = null;
    this._unbindGestureUnlock();
    const el = this._ensureElement(id);
    if (!el) {
      this.onFallback(id);
      return false;
    }
    const token = Symbol();
    this.request = token;
    const current = () =>
      this.request === token && this.activeId === id && this.elements.get(id) === el;
    const rejected = (error) => {
      if (!current()) return;
      if (error?.name === 'NotAllowedError') {
        this.pending = { id, opts: { fadeInMs } };
        this._bindGestureUnlock();
      } else this.onFallback(id, error);
    };
    try {
      Promise.resolve(el.play()).then(() => {
        if (current()) this._fadeElement(id, el, this._targetGain(id), fadeInMs);
      }, rejected);
      return true;
    } catch (error) {
      rejected(error);
      return false;
    }
  }

  suspend() {
    this.stop({ fadeMs: 0 });
    this._unbindGestureUnlock();
  }
}

// Saves never authorize playback. No AudioContext or OGG request before a local gesture.
export function marketAudio(onUnavailable, onClosed) {
  let context, graph, bgm, levels, track, failed, paused = false;
  let north = -33, night = false;

  function close() {
    bgm?.destroy();
    graph?.stop();
    void context?.close().catch(() => {});
    context = graph = bgm = levels = failed = null;
  }

  function missing(id) {
    if (id !== track || failed === id) return;
    failed = id;
    onUnavailable?.();
  }

  function music() {
    if (!levels || paused || document.hidden) return;
    const volume = (levels.music ?? 35) * (night ? 0.0065 : 0.01);
    if (!volume) {
      bgm?.suspend();
      return;
    }
    if (!bgm) {
      // Keep headroom for overlapping fades, stream peaks and the procedural mix.
      const player = new MarketMusic({
        tracks,
        defaultVolume: 0.27,
        fadeInMs: 2000,
        fadeOutMs: 2000,
        pauseWhenHidden: false,
        onFallback(id) {
          if (bgm === player) missing(id);
        },
      });
      bgm = player;
    }
    // setMasterVolume only affects the incoming stream. End a louder outgoing
    // fade within the same 180 ms slider ramp, retaining the requested track.
    if (volume < bgm.masterVolume) bgm.stop({ fadeMs: 180, keepDesired: true });
    if (volume !== bgm.masterVolume) bgm.setMasterVolume(volume);
    if (track !== bgm.activeId) {
      failed = null;
      bgm.play(track);
    }
  }

  return {
    get unavailable() {
      return Boolean(failed);
    },
    locate(y, dark) {
      // Two metres of hysteresis on each side of the southern bridge threshold.
      const next = y >= (track === 'plains' ? 30 : track === 'town' ? 34 : 32) ? 'plains' : 'town';
      const change = track !== next || night !== dark;
      if (!change && Math.abs(y - north) < 0.2) return;
      north = y;
      night = dark;
      track = next;
      if (levels) graph.adjust(levels, north, night);
      if (change) music();
    },
    async enable(prefs) {
      if (document.hidden) return false;
      let active;
      try {
        context ??= new AudioContext();
        active = context;
        graph ??= soundscape(active);
        await active.resume();
        if (context !== active) return false;
        if (document.hidden) {
          close();
          return false;
        }
        paused = false;
        levels = { ...prefs, muted: false };
        graph.adjust(levels, north, night);
        graph.ring();
        track ??= north >= 32 ? 'plains' : 'town';
        music();
        return true;
      } catch {
        if (context === active) close();
        return false;
      }
    },
    adjust(prefs) {
      if (!levels) return;
      if (prefs.muted) return close();
      levels = prefs;
      graph.adjust(levels, north, night);
      music();
    },
    ring: () => graph?.ring(),
    async pause(hidden) {
      if (!context || paused === hidden) return;
      paused = hidden;
      const active = context;
      try {
        if (hidden) {
          // Background pages may not get another animation frame.
          bgm?.suspend();
          await active.suspend();
        } else {
          await active.resume();
          if (active === context && !paused) music();
        }
      } catch {
        if (active === context && paused === hidden) {
          close();
          onClosed?.();
        }
      }
    },
    close,
  };
}
