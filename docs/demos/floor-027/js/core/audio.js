// Audio: shared BgmCrossfader for zone music + WebAudio PannerNode spatial emitters.
import * as THREE from 'three';
import { BgmCrossfader } from '../../../../shared/audio/bgm-player.js';

const url = p => new URL(p, import.meta.url).href;

export const BGM_TRACKS = Object.freeze({
  town: url('../../../floor-001/audio/floor-001-town-beginnings.ogg'),
  field: url('../../../floor-001/audio/floor-001-emerald-plains.ogg'),
  corridor: url('../../../floor-001/audio/bgm-guild-hall.ogg'),
  boss: url('../../../floor-001/audio/floor-001-boss-illfang.ogg'),
});

export const SFX = Object.freeze({
  stream: url('../../audio/amb_stream.ogg'),
  bell: url('../../audio/bell.ogg'),
  boss: url('../../audio/boss.ogg'),
  dodge: url('../../audio/dodge.ogg'),
  hit: url('../../audio/hit.ogg'),
  lock: url('../../audio/lock.ogg'),
  parry: url('../../audio/parry.ogg'),
  swing: url('../../audio/swing.ogg'),
  ui: url('../../audio/ui.ogg'),
});

export function createAudio() {
  const bgm = new BgmCrossfader({
    tracks: { ...BGM_TRACKS },
    baseVolumes: { town: 0.42, field: 0.44, corridor: 0.4, boss: 0.52 },
    fadeInMs: 1800,
    fadeOutMs: 1500,
  });
  let ctx = null, master = null, sfxBus = null;
  const buffers = new Map();
  const emitters = new Map();
  let unlocked = false;
  let muted = false, ambient = 0.5, effects = 0.7;
  let currentTrack = null;

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = effects;
    sfxBus.connect(master);
    return ctx;
  }

  async function buffer(name) {
    const c = ensureContext();
    if (!c || !SFX[name]) return null;
    if (!buffers.has(name)) {
      buffers.set(name, fetch(SFX[name]).then(r => {
        if (!r.ok) throw new Error('sfx ' + name + ' HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(b => c.decodeAudioData(b)));
    }
    return buffers.get(name);
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    bgm.unlock();
    const c = ensureContext();
    if (c && c.state === 'suspended') c.resume();
    if (currentTrack) bgm.play(currentTrack);
    for (const e of emitters.values()) startEmitter(e);
  }

  function playBgm(track) {
    if (!BGM_TRACKS[track] || track === currentTrack) return;
    currentTrack = track;
    if (unlocked) bgm.play(track);
  }

  /** Non-positional one-shot. */
  async function playSfx(name, { volume = 1, rate = 1 } = {}) {
    const c = ensureContext();
    if (!c) return false;
    const buf = await buffer(name);
    if (!buf) return false;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(g).connect(sfxBus);
    src.start();
    return true;
  }

  /** Positional one-shot through a PannerNode. */
  async function playAt(name, position, { volume = 1, refDistance = 4 } = {}) {
    const c = ensureContext();
    if (!c) return false;
    const buf = await buffer(name);
    if (!buf) return false;
    const src = c.createBufferSource();
    src.buffer = buf;
    const panner = makePanner(c, position, refDistance);
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(panner).connect(g).connect(sfxBus);
    src.start();
    src.onended = () => { panner.disconnect(); g.disconnect(); };
    return true;
  }

  function makePanner(c, position, refDistance = 6, maxDistance = 90) {
    const p = c.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = refDistance;
    p.maxDistance = maxDistance;
    p.rolloffFactor = 1.1;
    setPannerPosition(p, position);
    return p;
  }

  function setPannerPosition(p, v) {
    if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; }
    else p.setPosition(v.x, v.y, v.z);
  }

  async function startEmitter(e) {
    if (!ctx || e.node || !unlocked) return;
    const buf = await buffer(e.sound);
    if (!buf || e.removed) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = e.loop;
    const panner = makePanner(ctx, e.position, e.refDistance, e.maxDistance);
    const gain = ctx.createGain();
    gain.gain.value = e.volume * ambient * 2;
    src.connect(panner).connect(gain).connect(master);
    if (e.loop) src.start();
    else {
      const tick = () => {
        if (e.removed) return;
        playAt(e.sound, e.position, { volume: e.volume, refDistance: e.refDistance });
        e.timer = setTimeout(tick, e.interval * 1000);
      };
      e.timer = setTimeout(tick, e.interval * 1000 * Math.random());
    }
    e.node = { src, panner, gain };
  }

  /**
   * Register a spatial emitter. loop=true streams the buffer; otherwise it retriggers
   * every `interval` seconds. Returns a handle { setPosition, setVolume, remove }.
   */
  function addEmitter(id, { sound, position, loop = true, volume = 0.6, refDistance = 6, maxDistance = 90, interval = 9 }) {
    removeEmitter(id);
    const e = { id, sound, position: { x: position.x, y: position.y, z: position.z }, loop, volume, refDistance, maxDistance, interval, node: null, timer: null, removed: false };
    emitters.set(id, e);
    if (unlocked) startEmitter(e);
    return {
      id,
      setPosition(p) { e.position = { x: p.x, y: p.y, z: p.z }; if (e.node) setPannerPosition(e.node.panner, e.position); },
      setVolume(v) { e.volume = v; if (e.node) e.node.gain.gain.value = v * ambient * 2; },
      remove() { removeEmitter(id); },
    };
  }

  function removeEmitter(id) {
    const e = emitters.get(id);
    if (!e) return;
    e.removed = true;
    clearTimeout(e.timer);
    if (e.node) {
      try { e.node.src.stop(); } catch (err) { console.warn('[floor027] audio emitter already stopped', e.id, err); }
      e.node.panner.disconnect();
    }
    emitters.delete(id);
  }

  /** Update the listener from the camera each frame. */
  function updateListener(camera) {
    if (!ctx) return;
    const l = ctx.listener;
    const p = camera.position;
    const fwd = camera.getWorldDirection(TMP_F);
    const up = TMP_U.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }
  const TMP_F = new THREE.Vector3();
  const TMP_U = new THREE.Vector3();

  function setMuted(v) {
    muted = !!v;
    bgm.setMuted(muted);
    if (master) master.gain.value = muted ? 0 : 1;
  }
  function setVolumes({ ambient: a, effects: f } = {}) {
    if (a != null) {
      ambient = Math.max(0, Math.min(1, a));
      bgm.setMasterVolume(ambient);
      for (const e of emitters.values()) if (e.node) e.node.gain.gain.value = e.volume * ambient * 2;
    }
    if (f != null) { effects = Math.max(0, Math.min(1, f)); if (sfxBus) sfxBus.gain.value = effects; }
  }

  return {
    bgm, unlock, playBgm, playSfx, playAt, addEmitter, removeEmitter, updateListener, setMuted, setVolumes,
    get unlocked() { return unlocked; },
    get track() { return currentTrack; },
    emitters,
    context: () => ctx,
  };
}
