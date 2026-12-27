// The ironwolves as one sees and hears them. Body: wolf-body.js, made on this floor. Gait: wolf-gait.js. Behaviour: wolf-rules.js.
import * as THREE from 'three';
import { createWolfBody } from './wolf-body.js';

const MARK = { listen: ['?', '#ffd873'], hunt: ['!', '#ff6a55'] };

export function mark([text, color]) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.font = '700 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#10151b'; g.strokeText(text, 32, 34); g.fillStyle = color; g.fillText(text, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.setScalar(0.75); s.position.y = 2.5; s.visible = false; return s;
}

/** count: how many. ground(x, z): height. on(): AudioContext when sound is on, else null. */
export async function createWolves({ scene, count, ground, on = () => null }) {
  const group = new THREE.Group();
  const bodies = Array.from({ length: count }, (_, id) => {
    const body = createWolfBody(id), root = new THREE.Group(); root.add(body.root); group.add(root);
    const marks = Object.fromEntries(Object.entries(MARK).map(([k, v]) => { const s = mark(v); root.add(s); return [k, s]; }));
    return { root, body, marks, said: 0 };
  });
  scene.add(group);

  /** A growl made here: a rough low tone; or a howl, that rises and falls. */
  function voice(kind, loud) {
    const c = on(); if (!c || loud < 0.02) return;
    const t = c.currentTime, long = kind === 'howl' ? 3.2 : 1.1, o = c.createOscillator(), rough = c.createOscillator(), depth = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = kind === 'howl' ? 3 : 1.2;
    if (kind === 'howl') { o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(430, t + 0.8); o.frequency.setValueAtTime(430, t + 1.9); o.frequency.exponentialRampToValueAtTime(240, t + long); f.frequency.value = 620; rough.frequency.value = 5.5; depth.gain.value = 6; } else { o.frequency.setValueAtTime(74, t); o.frequency.linearRampToValueAtTime(58, t + long); f.frequency.value = 260; rough.frequency.value = 27; depth.gain.value = 26; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.18); g.gain.setValueAtTime(loud, t + long * 0.6); g.gain.linearRampToValueAtTime(0, t + long);
    rough.connect(depth).connect(o.frequency); o.connect(f).connect(g).connect(c.destination); for (const n of [o, rough]) { n.start(t); n.stop(t + long); }
  }

  return {
    group, voice,
    /** wolves: those of the pack. player: {x, z}. leap: the one that has caught the player. */
    update(dt, wolves, player, leap = null) {
      bodies.forEach((b, i) => {
        const w = wolves[i]; b.root.visible = !!w; if (!w) return;
        b.root.position.set(w.x, ground(w.x, w.z), w.z); b.root.rotation.y = w.yaw;
        const snarl = w.state === 'listen' || w.state === 'hunt', d = Math.hypot(w.x - player.x, w.z - player.z), held = snarl && w.speed < 0.8;
        if (d < 90) b.body.update(dt, { speed: leap === w ? 0 : w.speed, snarl: held || leap === w ? 1 : 0, low: held ? 0.4 : 0, leap: leap === w ? 1 : 0 });
        for (const n in b.marks) b.marks[n].visible = w.state === n; b.said -= dt;
        if (snarl && b.said < 0 && d < 40) { b.said = 2.6; voice('growl', 0.5 * (1 - d / 40)); }
      });
    }
  };
}
