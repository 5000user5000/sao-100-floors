// 第 10 層共用 BGM + WebAudio HRTF 空間音效（PannerNode）
import { BgmCrossfader } from '../../../../shared/audio/bgm-player.js';

const SFX_URLS = {
  swing: './audio/swing.ogg',
  hit: './audio/hit.ogg',
  parry: './audio/parry.ogg',
  dodge: './audio/dodge.ogg',
  burst: './audio/burst.ogg',
  taiko: './audio/taiko.ogg',
  boss: './audio/boss.ogg',
  ui: './audio/ui.ogg',
  amb_bamboo: './audio/amb_bamboo.ogg',
};

export function createFloorAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  let ctx = null;
  let master = null;
  let muted = false;
  let effectsVol = 0.8;
  let ambientVol = 0.7;
  let activeTrack = null;
  let unlocked = false;
  const sources = [];

  const bgm = new BgmCrossfader({
    tracks: {
      town: '../floor-001/audio/floor-001-town-beginnings.ogg',
      plains: '../floor-001/audio/floor-001-emerald-plains.ogg',
      combat: '../floor-001/audio/floor-001-field-combat.ogg',
      boss: '../floor-001/audio/floor-001-boss-illfang.ogg',
    },
    baseVolumes: { town: 0.42, plains: 0.46, combat: 0.5, boss: 0.56 },
  });

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : effectsVol;
      master.connect(ctx.destination);
    }
    return ctx;
  }

  async function loadBuffer(url) {
    const c = ensure();
    if (!c) return null;
    if (buffers.has(url)) return buffers.get(url);
    const res = await fetch(url);
    if (!res.ok) throw new Error('audio HTTP ' + res.status + ' ' + url);
    const buf = await c.decodeAudioData(await res.arrayBuffer());
    buffers.set(url, buf);
    return buf;
  }

  async function playAt(urlOrName, position, { loop = false, gain = 0.55, refDistance = 3, maxDistance = 60 } = {}) {
    const c = ensure();
    if (!c || muted) return null;
    const url = SFX_URLS[urlOrName] || urlOrName;
    const buf = await loadBuffer(url);
    if (!buf) return null;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const panner = c.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.1;
    if (panner.positionX) {
      panner.positionX.value = position[0];
      panner.positionY.value = position[1];
      panner.positionZ.value = position[2];
    } else {
      panner.setPosition(position[0], position[1], position[2]);
    }
    const g = c.createGain();
    g.gain.value = gain * (loop ? ambientVol : effectsVol);
    src.connect(panner).connect(g).connect(master);
    src.start();
    const handle = { src, panner, gain: g, loop, position: [...position] };
    sources.push(handle);
    src.onended = () => {
      const idx = sources.indexOf(handle);
      if (idx >= 0) sources.splice(idx, 1);
    };
    return handle;
  }

  function play(name, pos) {
    if (muted || !unlocked) return;
    const p = pos || [0, 1.6, 0];
    playAt(name, p, { loop: false, gain: 0.55 }).catch((err) => {
      console.error('[floor-010] spatial sfx play failed:', name, err);
    });
  }

  function update(playerPos, yaw, zoneKey) {
    if (ctx) {
      const l = ctx.listener;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (l.positionX) {
        l.positionX.value = playerPos.x; l.positionY.value = 1.6; l.positionZ.value = playerPos.z;
        l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      } else {
        l.setPosition(playerPos.x, 1.6, playerPos.z);
        l.setOrientation(fx, 0, fz, 0, 1, 0);
      }
    }
    if (unlocked && zoneKey) {
      const want = zoneKey === 'boss_arena' ? 'boss' : zoneKey === 'labyrinth' ? 'combat' : zoneKey === 'approach' ? 'plains' : 'town';
      if (want !== activeTrack) {
        activeTrack = want;
        bgm.play(want);
      }
    }
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : effectsVol;
    bgm.setMuted?.(muted);
  }

  function setVolume(kind, val0to100) {
    const v = Math.max(0, Math.min(1, val0to100 / 100));
    if (kind === 'effects') {
      effectsVol = v;
      if (master && !muted) master.gain.value = v;
    } else if (kind === 'ambient') {
      ambientVol = v;
      bgm.setMasterVolume?.(v);
    }
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
    bgm.unlock?.();
    playAt('amb_bamboo', [6, 1.5, 10], { loop: true, gain: 0.42, refDistance: 5 }).catch((err) => {
      console.error('[floor-010] spatial bamboo ambient failed', err);
    });
    playAt('taiko', [18, 1.2, 36], { loop: true, gain: 0.32, refDistance: 4 }).catch((err) => {
      console.error('[floor-010] spatial taiko ambient failed', err);
    });
  }

  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', unlock);
  addEventListener('touchstart', unlock, { passive: true });

  return { play, playAt, update, setMuted, setVolume, bgm, get sources() { return sources; } };
}
