// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBossCameraTarget, createBossCameraState } from './boss-camera.js';

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

/** Projects world point `p` into camera NDC (matching PerspectiveCamera(52, 16/9)). */
function projectPoint(camPos, lookAt, p, fovDeg = 52, aspect = 16 / 9) {
  const fwd = norm(sub(lookAt, camPos));
  const right = norm(cross(fwd, { x: 0, y: 1, z: 0 }));
  const up = cross(right, fwd);
  const rel = sub(p, camPos);
  const z = dot(rel, fwd);
  const x = dot(rel, right);
  const y = dot(rel, up);
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  return {
    inFront: z > 0.1,
    ndcX: (x * (f / aspect)) / z,
    ndcY: (y * f) / z,
    depth: z
  };
}

/** Checks whether camera is inside Crassus's carapace cylinder. */
function isInsideBossBody(camPos, boss) {
  const horiz = Math.hypot(camPos.x - boss.x, camPos.z - boss.z);
  return horiz < 4.2 && camPos.y >= boss.y - 0.5 && camPos.y < boss.y + 5.8;
}

/** Checks whether Crassus's carapace blocks the line of sight from camera to player's chest. */
function isBlockedByCarapace(camPos, player, boss) {
  const chest = { x: player.x, y: player.y + 1.1, z: player.z };
  const segX = camPos.x - chest.x;
  const segZ = camPos.z - chest.z;
  const lenSq = segX * segX + segZ * segZ;
  if (lenSq < 1e-6) return false;
  const t = Math.max(0, Math.min(1, ((boss.x - chest.x) * segX + (boss.z - chest.z) * segZ) / lenSq));
  const nearX = chest.x + segX * t;
  const nearZ = chest.z + segZ * t;
  const dHoriz = Math.hypot(nearX - boss.x, nearZ - boss.z);
  const rayY = chest.y + (camPos.y - chest.y) * t;
  return dHoriz < 3.6 && rayY < boss.y + 5.2;
}

const DIRS = [
  ['N', 0, -1],
  ['NE', Math.SQRT1_2, -Math.SQRT1_2],
  ['E', 1, 0],
  ['SE', Math.SQRT1_2, Math.SQRT1_2],
  ['S', 0, 1],
  ['SW', -Math.SQRT1_2, Math.SQRT1_2],
  ['W', -1, 0],
  ['NW', -Math.SQRT1_2, -Math.SQRT1_2]
];
const DISTANCES = [4.6, 6, 9, 14];
const PHASES = [
  { name: 'Phase 1 (low tide)', bossY: 0, playerY: 0 },
  { name: 'Phase 2 (knee water)', bossY: 0, playerY: 0 },
  { name: 'Phase 3 (elevated +5.5m platform)', bossY: 3.2, playerY: 5.5 }
];

test('unlocked camera keeps player in front, in frame, outside Boss body, and unoccluded across all 32 positions and 3 phases', () => {
  for (const ph of PHASES) {
    const boss = { x: 0, y: ph.bossY, z: 0, under: false };
    for (const [dirName, dx, dz] of DIRS) {
      for (const dist of DISTANCES) {
        const player = { x: dx * dist, y: ph.playerY, z: dz * dist };
        const cam = createBossCameraState();
        // Settle for 1.5s at 60 fps (reproducing the A1 1.3s check too)
        let st = null;
        for (let i = 0; i < 90; i++) {
          st = cam.step({ player, boss, lockOn: false, bossAlive: true, playerVisualY: player.y }, 1 / 60);
        }
        const label = `${ph.name} ${dirName} @ ${dist}m`;
        const proj = projectPoint(st.position, st.lookAt, { x: player.x, y: player.y + 1.0, z: player.z });
        assert.ok(proj.inFront, `${label}: player must be in front of camera`);
        assert.ok(Math.abs(proj.ndcX) < 0.85, `${label}: player ndcX=${proj.ndcX.toFixed(2)} out of frame`);
        assert.ok(Math.abs(proj.ndcY) < 0.85, `${label}: player ndcY=${proj.ndcY.toFixed(2)} out of frame`);
        assert.ok(!isInsideBossBody(st.position, boss), `${label}: camera clipped inside Boss body at y=${st.position.y.toFixed(2)}`);
        assert.ok(!isBlockedByCarapace(st.position, player, boss), `${label}: player occluded by Boss carapace`);
        assert.ok(st.position.z > player.z, `${label}: camera must stay south of player`);
        assert.ok(Math.abs(st.position.x - player.x) < 1e-3, `${label}: unlocked camera must not twist horizontally`);
      }
    }
  }
});

test('walking a full circle around Boss keeps per-frame camera movement <= 0.6 m at 60 fps', () => {
  const dt = 1 / 60;
  for (const ph of PHASES) {
    const boss = { x: 0, y: ph.bossY, z: 0, under: false };
    for (const r of [5.0, 9.0]) {
      const cam = createBossCameraState();
      const playerSpeed = 8.0;
      const totalSteps = Math.ceil((2 * Math.PI * r) / (playerSpeed * dt));
      let prev = null;
      let maxStep = 0;
      for (let i = 0; i <= totalSteps; i++) {
        const ang = (i / totalSteps) * Math.PI * 2;
        const player = { x: Math.sin(ang) * r, y: ph.playerY, z: Math.cos(ang) * r };
        const st = cam.step({ player, boss, lockOn: false, bossAlive: true, playerVisualY: player.y }, dt);
        if (prev) {
          const moved = Math.hypot(st.position.x - prev.x, st.position.y - prev.y, st.position.z - prev.z);
          if (moved > maxStep) maxStep = moved;
          assert.ok(moved <= 0.6, `${ph.name} r=${r} step ${i}: camera jumped ${moved.toFixed(3)}m > 0.6m`);
        }
        prev = st.position;
      }
      assert.ok(maxStep <= 0.6);
    }
  }
});

test('lock-on mode preserves existing framing', () => {
  const player = { x: 4, y: 0, z: 6 };
  const boss = { x: 0, y: 0, z: -2, under: false };
  const followPos = { x: 7.5, y: 4.1, z: 12.2 };
  const t = computeBossCameraTarget({ player, boss, lockOn: true, bossAlive: true, followPos, playerVisualY: 0 });
  assert.deepEqual(t.position, followPos);
  assert.ok(Math.abs(t.lookAt.x - (4 * 0.24)) < 1e-6);
  assert.ok(Math.abs(t.lookAt.y - 2.8) < 1e-6);
  assert.ok(Math.abs(t.lookAt.z - (6 * 0.24 + -2 * 0.76)) < 1e-6);
});
