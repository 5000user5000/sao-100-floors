// 移動與相機：WASD、Shift 跑、Space 跳、坡度限制（> 55° 爬不上去，可往下走或跳下）、
// 第三人稱／第一人稱、飛行檢視模式、快速移動。
import * as THREE from 'three';
import { v3, clamp } from './terrain.js';

const MAX_CLIMB = Math.tan((55 * Math.PI) / 180);

export function createControls({ camera, dom, hf, radius, avatar }) {
  const s = {
    pos: new THREE.Vector3(), vy: 0, onGround: true, yaw: 0,
    camYaw: 0, camPitch: -0.12, dist: 7, firstPerson: false, fly: false, fast: false, speed: 0,
  };
  const keys = new Set();
  const ground = (p) => hf.heightAt(p.x, -p.z);

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  dom.addEventListener('click', () => { if (document.pointerLockElement !== dom) dom.requestPointerLock?.(); });
  let dragging = false, lx = 0, ly = 0;
  dom.addEventListener('mousedown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
  addEventListener('mouseup', () => { dragging = false; });
  addEventListener('mousemove', (e) => {
    let dx, dy;
    if (document.pointerLockElement === dom) { dx = e.movementX; dy = e.movementY; }
    else if (dragging) { dx = e.clientX - lx; dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; }
    else return;
    s.camYaw -= dx * 0.0022;
    s.camPitch = clamp(s.camPitch - dy * 0.0022, -1.35, 1.25);
  });
  dom.addEventListener('wheel', (e) => {
    s.dist = clamp(s.dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12), 1.8, 80);
    e.preventDefault();
  }, { passive: false });

  function canStep(from, to) {
    if (s.fly) return true;
    if (Math.hypot(to.x, to.z) > radius - 6) return false;
    const rise = ground(to) - from.y;
    const run = Math.hypot(to.x - from.x, to.z - from.z);
    return rise <= run * MAX_CLIMB + (s.onGround ? 0.05 : 0.3);
  }

  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), tmp = new THREE.Vector3();
  function update(dt) {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    fwd.set(-Math.sin(s.camYaw), 0, -Math.cos(s.camYaw));
    right.set(Math.cos(s.camYaw), 0, -Math.sin(s.camYaw));
    move.set(0, 0, 0).addScaledVector(fwd, f).addScaledVector(right, r);
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = s.fly ? (s.fast ? 1000 : 250) : s.fast ? 54 : running ? 9 : 4.5;
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed * dt);

    let moved = 0;
    if (s.fly) {
      s.pos.add(move);
      const up = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') || keys.has('ControlLeft') ? 1 : 0);
      s.pos.y += up * speed * dt;
      s.pos.y = Math.max(s.pos.y, ground(s.pos) + 0.5);
      const rr = Math.hypot(s.pos.x, s.pos.z);
      if (rr > radius + 1500) s.pos.multiplyScalar((radius + 1500) / rr);
      moved = move.length();
      s.vy = 0;
      s.onGround = false;
    } else {
      // 先試整段移動，被坡擋住時沿單軸滑動
      for (const cand of [move, tmp.set(move.x, 0, 0), new THREE.Vector3(0, 0, move.z)]) {
        if (cand.lengthSq() === 0) continue;
        const to = s.pos.clone().add(cand);
        if (canStep(s.pos, to)) { s.pos.copy(to); moved = cand.length(); break; }
      }
      if (keys.has('Space') && s.onGround) { s.vy = 5.2; s.onGround = false; }
      s.vy -= 9.81 * 1.6 * dt;
      s.pos.y += s.vy * dt;
      const g = ground(s.pos);
      if (s.pos.y <= g) { s.pos.y = g; s.vy = 0; s.onGround = true; }
      else if (s.onGround && s.vy <= 0 && s.pos.y - g < 1.0) { s.pos.y = g; s.vy = 0; } // 下坡貼地
      else s.onGround = false;
    }
    s.speed = dt > 0 ? moved / dt : 0;

    if (move.lengthSq() > 0) {
      const target = Math.atan2(move.x, move.z);
      let d = target - s.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      s.yaw += d * Math.min(1, dt * 10);
    }
    avatar.group.position.copy(s.pos);
    avatar.group.rotation.y = s.yaw;
    avatar.group.visible = !s.firstPerson;
    avatar.animate(dt, s.fly ? 0 : s.speed, s.onGround || s.fly, performance.now() / 1000);

    if (s.firstPerson) {
      camera.position.set(s.pos.x, s.pos.y + 1.58, s.pos.z);
      camera.rotation.set(s.camPitch, s.camYaw, 0, 'YXZ');
    } else {
      const target = new THREE.Vector3(s.pos.x, s.pos.y + 1.45, s.pos.z);
      const look = new THREE.Vector3(-Math.sin(s.camYaw) * Math.cos(s.camPitch), Math.sin(s.camPitch), -Math.cos(s.camYaw) * Math.cos(s.camPitch));
      camera.position.copy(target).addScaledVector(look, -s.dist);
      camera.position.y = Math.max(camera.position.y, ground(camera.position) + 0.6);
      camera.lookAt(target);
    }
  }

  // 傳送到 map.yaml 座標（x 東, y 北），並把視線轉向 lookAt
  function teleport(eye, lookAt, firstPerson = s.firstPerson) {
    s.pos.copy(v3(eye.x, eye.y, 0));
    s.pos.y = hf.heightAt(eye.x, eye.y);
    s.vy = 0; s.onGround = true;
    if (lookAt) {
      const t = v3(lookAt.x, lookAt.y, lookAt.z ?? s.pos.y + 1.58);
      const dx = t.x - s.pos.x, dz = t.z - s.pos.z, dy = t.y - (s.pos.y + 1.58);
      s.camYaw = Math.atan2(-dx, -dz);
      s.camPitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.3, 1.2);
      s.yaw = Math.atan2(dx, dz);
    }
    s.firstPerson = firstPerson;
  }

  return { state: s, update, teleport };
}
