// The gliding ferrets as one sees and hears them. Body: ferret-body.js, made on this floor. Behaviour: ferret-rules.js.
import * as THREE from 'three';
import { createFerretBody } from './ferret-body.js';
import { FERRET } from './ferret-rules.js';
import { mark } from './wolf-pack.js';

/** count: how many. ground(x, z): height. on(): AudioContext when sound is on, else null. */
export function createFerretPack({ scene, count, ground, on = () => null }) {
  const group = new THREE.Group(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion(), turn = new THREE.Quaternion(); scene.add(group);
  const all = Array.from({ length: count }, (_, i) => { const body = createFerretBody(i), root = new THREE.Group(), marks = [['alert', mark(['?', '#ffd873'])], ['crouch', mark(['!', '#ff6a55'])]]; for (const [, m] of marks) { m.position.y = 1.4; root.add(m); } root.add(body.root); group.add(root); return { root, body, marks }; });
  // Where it is about to glide the wind already presses the grass down: a pale streak, that one can step out of
  const N = 24, line = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3), tone = [], order = []; for (let i = 0; i <= N; i++) { for (const _ of [0, 1]) tone.push(1, 0.93, 0.72, 0.6 * (1 - i / N) ** 0.7); if (i < N) order.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); }
  line.setAttribute('position', at); line.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)); line.setIndex(order); const streak = new THREE.Mesh(line, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); streak.frustumCulled = false; streak.visible = false; group.add(streak);
  function aim(f) {
    streak.visible = !!f; if (!f) return; const k = Math.min(1, (f.t - FERRET.aim) / 0.18);
    for (let i = 0; i <= N; i++) { const s = 0.8 + i / N * (FERRET.glide - 0.8) * k, w = 0.42; for (const q of [0, 1]) { const x = f.x + f.dir.x * s + (q ? w : -w) * f.dir.z, z = f.z + f.dir.z * s - (q ? w : -w) * f.dir.x; at.setXYZ(2 * i + q, x, ground(x, z) + 0.12, z); } } at.needsUpdate = true;
  }
  /** Sounds made here: a chirr when it has noticed one, a hiss when it crouches, the flap of the membrane, a squeal when it bites. */
  function voice(kind, loud) {
    const c = on(); if (!c || loud < 0.02) return; const t = c.currentTime, g = c.createGain(), end = { alert: 0.42, crouch: 0.55, glide: 0.7, bite: 0.25 }[kind]; if (!end) return; g.connect(c.destination); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.03); g.gain.linearRampToValueAtTime(0, t + end);
    if (kind === 'alert' || kind === 'bite') { const o = c.createOscillator(), w = c.createOscillator(), d = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(kind === 'bite' ? 1500 : 900, t); o.frequency.linearRampToValueAtTime(kind === 'bite' ? 700 : 1250, t + end); w.type = 'square'; w.frequency.value = 24; d.gain.value = 220; w.connect(d).connect(o.frequency); o.connect(g); for (const n of [o, w]) { n.start(t); n.stop(t + end); } return; }
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * end), c.sampleRate), q = b.getChannelData(0), s = c.createBufferSource(), f = c.createBiquadFilter(); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (kind === 'glide' ? 0.6 + 0.4 * Math.sin(i / c.sampleRate * 160) : 1); s.buffer = b; f.type = 'bandpass'; f.frequency.value = kind === 'glide' ? 620 : 3800; f.Q.value = 0.8; s.connect(f).connect(g); s.start(t);
  }
  return {
    group, voice,
    /** ferrets: those of ferret-rules.js. player: {x, z}. */
    update(dt, ferrets, player) {
      aim(ferrets.find((f) => f.state === 'crouch' && f.t > FERRET.aim));
      all.forEach(({ root, body, marks }, i) => {
        const f = ferrets[i], d = Math.hypot(f.x - player.x, f.z - player.z), e = 0.5, y = ground(f.x, f.z);
        root.visible = d < 110; if (!root.visible) return; root.position.set(f.x, y + f.up, f.z);
        up.set(ground(f.x - e, f.z) - ground(f.x + e, f.z), 2 * e, ground(f.x, f.z - e) - ground(f.x, f.z + e)).normalize(); body.root.quaternion.slerp(tilt.setFromUnitVectors(Y, f.up > 0.1 ? Y : up).multiply(turn.setFromAxisAngle(Y, f.yaw)), Math.min(1, dt * 14));
        const far = Math.atan2(player.x - f.x, player.z - f.z) - f.yaw, now = body.now ??= { yaw: f.yaw, up: f.up, turn: 0, climb: 0 }; // how fast it turns and climbs
        if (dt > 0) { const k = Math.min(1, dt * 14), y0 = f.yaw - now.yaw; now.turn += (Math.atan2(Math.sin(y0), Math.cos(y0)) / dt - now.turn) * k; now.climb += ((f.up - now.up) / dt / FERRET.flight - now.climb) * k; now.yaw = f.yaw; now.up = f.up; }
        if (d < 70) body.update(dt, { state: f.state, t: f.t, hit: !!f.hit, speed: f.speed, turn: now.turn, climb: now.climb, look: f.state === 'graze' ? 0 : Math.atan2(Math.sin(far), Math.cos(far)) });
        for (const [state, m] of marks) m.visible = f.state === state;
      });
    }
  };
}
