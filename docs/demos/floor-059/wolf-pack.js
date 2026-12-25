// The ironwolves as one sees and hears them. Body and movements: the shared Reedshade Wolf (monster_reedshade_wolf, CC BY-SA 4.0,
// docs/shared/models/README.md), here without its reeds, larger, and with plates of cold steel grown into its back. Behaviour: wolf-rules.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const FILE = '../../shared/models/monsters/monster_reedshade_wolf.glb', SIZE = 1.22;
const MARK = { listen: ['?', '#ffd873'], hunt: ['!', '#ff6a55'] };

function mark([text, color]) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.font = '700 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#10151b'; g.strokeText(text, 32, 34); g.fillStyle = color; g.fillText(text, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.scale.setScalar(0.75); s.position.y = 2.5; s.visible = false; return s;
}

/** Plates along the spine and on the shoulders, fastened to the bones, so that they move with the body. */
function plate(model, steel) {
  const spike = new THREE.ConeGeometry(0.075, 0.34, 4, 1).scale(0.42, 1, 1.5), slab = new THREE.OctahedronGeometry(0.17, 0).scale(0.3, 0.75, 1.15);
  model.updateMatrixWorld(true);
  const put = (bone, geometry, x, y, z, rx = 0, rz = 0, k = 1) => { const b = model.getObjectByName(bone); if (!b) return; const m = new THREE.Mesh(geometry, steel); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.setScalar(k); m.castShadow = true; model.add(m); model.updateMatrixWorld(true); b.attach(m); };
  for (const [bone, z, y, k] of [['chest', 0.28, 1.12, 1.15], ['chest', 0.13, 1.1, 1.3], ['spine', -0.03, 1.06, 1.2], ['spine', -0.18, 1.03, 1.05], ['hips', -0.32, 1.02, 0.95], ['hips', -0.45, 0.99, 0.75]]) put(bone, spike, 0, y, z, -0.55, 0, k);
  for (const s of [-1, 1]) { put('chest', slab, s * 0.17, 0.95, 0.2, 0.2, s * 0.35, 1.15); put('hips', slab, s * 0.16, 0.9, -0.38, -0.2, s * 0.35, 0.95); }
}

/** count: how many. ground(x, z): height. on(): AudioContext when sound is on, else null. */
export async function createWolves({ scene, count, ground, on = () => null }) {
  const gltf = await new GLTFLoader().loadAsync(FILE), steel = new THREE.MeshStandardMaterial({ color: 0x8b98a5, metalness: 0.75, roughness: 0.42 }), group = new THREE.Group();
  const clips = Object.fromEntries(gltf.animations.map((a) => [a.name, a]));
  const bodies = Array.from({ length: count }, (_, id) => {
    const root = new THREE.Group(), model = clone(gltf.scene); root.add(model); group.add(root);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.material = o.material.clone(); o.material.color.set(0xaab6c4); o.material.roughness = 0.72; } if (/^reed[LR]$/.test(o.name)) o.scale.setScalar(0.001); });
    plate(model, steel); model.scale.multiplyScalar(SIZE);
    const mixer = new THREE.AnimationMixer(model), actions = Object.fromEntries(['idle', 'walk', 'run', 'growl', 'leap'].map((n) => { const a = mixer.clipAction(clips[n]); a.play(); a.setEffectiveWeight(n === 'idle' ? 1 : 0); return [n, a]; }));
    mixer.update(id * 0.7); const marks = Object.fromEntries(Object.entries(MARK).map(([k, v]) => { const s = mark(v); root.add(s); return [k, s]; }));
    return { root, mixer, actions, marks, said: 0 };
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
        const v = w.speed, run = THREE.MathUtils.clamp((v - 3) / 2.5, 0, 1), go = Math.min(1, v / 0.8), still = (1 - go), snarl = w.state === 'listen' || w.state === 'hunt';
        const want = leap === w ? { leap: 1 } : { idle: snarl ? 0 : still, growl: snarl ? still : 0, walk: go * (1 - run), run: go * run }, k = Math.min(1, dt * 9);
        for (const n in b.actions) { const a = b.actions[n]; a.setEffectiveWeight(a.getEffectiveWeight() + ((want[n] ?? 0) - a.getEffectiveWeight()) * k); }
        b.actions.walk.timeScale = Math.max(0.4, v / 1.9); b.actions.run.timeScale = Math.max(0.5, v / 7.4);
        const d = Math.hypot(w.x - player.x, w.z - player.z); if (d < 90) b.mixer.update(dt);
        for (const n in b.marks) b.marks[n].visible = w.state === n; b.said -= dt;
        if (snarl && b.said < 0 && d < 40) { b.said = 2.6; voice('growl', 0.5 * (1 - d / 40)); }
      });
    }
  };
}
