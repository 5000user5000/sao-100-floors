// Walking about in a room of boxes: keys, mouse, joystick, the swordsman's figure and the shared follow camera (S21).
// Used by the Windspine Spire, the road to it and the canyon. No combat here.
import * as THREE from 'three';
import { createFollowCamera } from '../../shared/camera/follow-camera.js';
import { joystick } from '../../shared/status-hud/frame.js';
import { loadPlayer } from './danac-assets.js';

const RADIUS = 0.42, clamp = THREE.MathUtils.clamp;
export const box = (x, y, z, w, h, d) => ({ min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 }, max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 } });

/** boxes: what one cannot walk or look through. floors: [{x0, x1, z0, z1, y, has?(x, z), at?(x, z)}], y may change; at: height of uneven ground. windAt(p): {x, z, power}. push: m/s of full wind. keep(p, x0, z0): moves p back to where one may be; x0, z0 is where it came from. */
export function createWalker({ canvas, camera, scene, stick, boxes, floors, windAt, push, drag: slow = 1, rope = null, onRope, keep = null, active, onUse }) {
  const p = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, wind: 0, phase: 0, speed: 0 }, body = new THREE.Group(), keys = {}, thumb = { x: 0, y: 0 };
  const follow = createFollowCamera({ distance: 6.4, height: 1.55, boxes });
  let haul = null; // drawn back by the rope: { from, to, k }
  let rig = null, yaw = 0, pitch = 0.12, drag = null, t = 0, lean = 0;
  scene.add(body);
  loadPlayer().then((r) => { rig = r; if (r) body.add(r.group); }).catch((error) => console.warn('玩家模型未載入', error));
  const locked = () => document.pointerLockElement === canvas, turn = (dx, dy) => { yaw -= dx * 0.0042; pitch = clamp(pitch + dy * 0.0034, -0.6, 1.1); };
  const drop = () => { for (const k in keys) keys[k] = false; thumb.x = thumb.y = 0; drag = null; };
  addEventListener('keydown', (e) => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code) && !e.target.closest?.('button, a')) e.preventDefault();
    if (e.code === 'KeyF' && !e.repeat) onUse();
    keys[e.code] = true;
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', drop);
  canvas.addEventListener('pointerdown', (e) => { if (active() && !locked() && !drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', (e) => { if (locked()) turn(e.movementX, e.movementY); else if (drag?.id === e.pointerId) { turn((e.clientX - drag.x) * 1.3, (e.clientY - drag.y) * 1.2); drag.x = e.clientX; drag.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (drag?.id === e.pointerId) drag = null; });
  canvas.addEventListener('wheel', (e) => follow.setOptions({ distance: clamp(follow.options.distance + e.deltaY * 0.008, 3, 14) }), { passive: true });
  joystick(stick, ({ id, phase, value }) => { const n = phase === 'start' ? value : 0, [axis, sign] = { 'move.right': ['x', 1], 'move.left': ['x', -1], 'move.forward': ['y', 1], 'move.back': ['y', -1] }[id]; if (n || thumb[axis] * sign > 0) thumb[axis] = n * sign; }, 36, active);

  /** Height of the floor below someone at that height. */
  const ground = (x, z, y) => { let h = -Infinity; for (const f of floors) if ((!f.has || f.has(x, z)) && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) { const level = f.at ? f.at(x, z) : f.y; if (level <= y + 0.55 && level > h) h = level; } return h; };
  function pushOut() {
    for (let pass = 0; pass < 2; pass++) for (const { min, max } of boxes) {
      if (max.y < p.y + 0.35 || min.y > p.y + 1.6) continue;
      const cx = clamp(p.x, min.x, max.x), cz = clamp(p.z, min.z, max.z), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= RADIUS) continue;
      if (d > 1e-4) { p.x = cx + dx / d * RADIUS; p.z = cz + dz / d * RADIUS; continue; }
      const out = [[min.x - RADIUS - p.x, 0], [max.x + RADIUS - p.x, 0], [0, min.z - RADIUS - p.z], [0, max.z + RADIUS - p.z]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0];
      p.x += out[0]; p.z += out[1];
    }
  }
  /** go: {x, z} in the world instead of the keys, for tests. */
  function step(dt, go) {
    t += dt;
    const r = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + thumb.x, -1, 1), f = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + thumb.y, -1, 1), s = Math.sin(yaw), c = Math.cos(yaw);
    let x = go?.x ?? -s * f + c * r, z = go?.z ?? -c * f - s * r; const len = Math.hypot(x, z), k = Math.min(1, dt * 11), run = go || keys.ShiftLeft || keys.ShiftRight || Math.hypot(thumb.x, thumb.y) > 0.8, pace = run ? 8.8 : 4.8;
    if (!active() || len < 0.05) x = z = 0; else { x /= Math.max(1, len); z /= Math.max(1, len); }
    const w = haul ? { x: 0, z: 0, power: 0 } : windAt(p), own = pace * (1 - (1 - slow) * w.power);
    p.vx += (x * own - p.vx) * k; p.vz += (z * own - p.vz) * k; if (haul) p.vx = p.vz = 0;
    const x0 = p.x, z0 = p.z; p.wind += (w.power - p.wind) * Math.min(1, dt * 6);
    const parts = Math.max(1, Math.ceil(dt * 20 / 0.3)); // no step is longer than a wall is thick
    for (let i = 0; i < parts; i++) { p.x += (p.vx + w.x * push * w.power) * dt / parts; p.z += (p.vz + w.z * push * w.power) * dt / parts; pushOut(); if (!haul) keep?.(p, x0, z0); }
    const back = haul ? null : rope?.update(dt, w.power, p.x, p.y, p.z);
    if (back) { haul = { from: { x: p.x, y: p.y, z: p.z }, to: back, k: 0, time: Math.max(0.55, Math.hypot(back.x - p.x, back.y - p.y, back.z - p.z) / 22) }; onRope?.(); }
    if (haul) { haul.k = Math.min(1, haul.k + dt / haul.time); const e = haul.k * haul.k * (3 - 2 * haul.k); p.x = haul.from.x + (haul.to.x - haul.from.x) * e; p.z = haul.from.z + (haul.to.z - haul.from.z) * e; p.y = haul.from.y + (haul.to.y - haul.from.y) * e; p.vy = 0; if (haul.k === 1) haul = null; }
    const h = ground(p.x, p.z, p.y); p.vy -= 20 * dt;
    if (h === -Infinity) { p.x = x0; p.z = z0; p.vy = 0; } else if (p.y + p.vy * dt <= h || Math.abs(p.y - h) < 0.4) { p.y = h; p.vy = 0; } else p.y += p.vy * dt;
    const v = Math.hypot(p.vx, p.vz);
    if (v > 0.3) { const d = Math.atan2(p.vx, p.vz) - p.yaw; p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 13); }
    p.phase += v * dt / THREE.MathUtils.lerp(2.05, 3.1, clamp((v - 4.2) / 4.2, 0, 1)) * Math.PI * 2; p.speed += (clamp(v / 8.2, 0, 1) - p.speed) * Math.min(1, dt * 12); lean += ((w.power > 0.3 ? 0.3 : 0) - lean) * Math.min(1, dt * 6);
    rig?.updatePose?.({ speed: p.speed, walkPhase: p.phase, time: t, combatReady: false, turnBank: 0 });
    body.position.set(p.x, p.y, p.z); body.rotation.set(w.z * lean, p.yaw, -w.x * lean, 'XYZ');
    follow.update(p, yaw, pitch, dt); follow.apply(camera, body);
  }
  return {
    p, keys, step, ground, drop, follow,
    get yaw() { return yaw; },
    put(x, y, z, look = 0) { Object.assign(p, { x, y, z, vx: 0, vz: 0, vy: 0, yaw: look + Math.PI }); yaw = look; haul = null; rope?.reset(); follow.reset(); }
  };
}
