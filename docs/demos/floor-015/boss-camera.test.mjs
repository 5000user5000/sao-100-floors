// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { computeBossCameraTarget, createBossCameraState, bossShellHeight } from './boss-camera.js';
import { BOSS_SIZE, BOSS_MOVES, GROWN, HALL, crouch } from './boss-moves.js';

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

// Highest vertex of boss_crassus.glb around a few points, read from the running arena (yaw 0, stalking pose): [x, z, height].
// The first version of this test assumed a 5.2 m shell of 3.6 m radius, so it passed while the hero stood hidden under it.
const MEASURED = [[0, -0.57, 6.18], [0, -2.57, 4.79], [0, 0.93, 6.21], [2.5, -0.57, 4.65], [-2.5, -0.57, 4.64], [3, -1.57, 4.14], [-3, 1.43, 4.38], [1.5, -3.07, 3.95], [-3.5, 2.93, 3.47], [2.5, 4.43, 2.43], [-3, 4.93, 2.88], [0, 1.93, 5.69], [2, 2.43, 4.8]];

/** Checks whether the camera sits inside the measured body. */
const isInsideBossBody = (p, boss) => p.y < boss.y + bossShellHeight(boss, p.x, p.z) + 0.3 && bossShellHeight(boss, p.x, p.z) > 0;

/** Checks whether the shell covers the straight line from the camera to the player's chest. */
function isBlockedByCarapace(cam, player, boss) {
  const chest = { x: player.x, y: player.y + 1.1, z: player.z };
  for (let t = 0; t < 1; t += 0.02) {
    const x = chest.x + (cam.x - chest.x) * t, y = chest.y + (cam.y - chest.y) * t, z = chest.z + (cam.z - chest.z) * t;
    if (y < boss.y + bossShellHeight(boss, x, z)) return true;
  }
  return false;
}

test('the camera shell matches the real model within 0.9 m and never sits far below it', () => {
  for (const [x, z, h] of MEASURED) {
    const got = bossShellHeight({ x: 0, y: 0, z: 0, yaw: 0 }, x, z);
    assert.ok(got > h - 0.5 && got < h + 0.9, `at ${x},${z}: model ${h} m, camera assumes ${got.toFixed(2)} m`);
    // Turning the Boss turns the shell with it
    const turned = bossShellHeight({ x: 3, y: 0, z: -2, yaw: Math.PI / 2 }, 3 + z, -2 - x);
    assert.ok(Math.abs(turned - got) < 1e-6);
  }
});

test('the hero is drawn through a nearby Boss while unlocked', () => {
  const src = fs.readFileSync(new URL('./game.js', import.meta.url), 'utf8');
  assert.match(src, /_showHeroThrough\(!this\.lockOn && bossAlive && bossNear\)/);
  assert.match(src, /depthFunc: THREE\.GreaterDepth/);
});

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

test('unlocked camera keeps player in front, in frame, outside Boss body, and unoccluded or flagged hidden across all 32 positions and 3 phases', () => {
  for (const facing of ['away', 'player']) for (const ph of PHASES) {
    for (const [dirName, dx, dz] of DIRS) {
      for (const dist of DISTANCES) {
        const player = { x: dx * dist, y: ph.playerY, z: dz * dist };
        const boss = { x: 0, y: ph.bossY, z: 0, under: false, yaw: facing === 'player' ? Math.atan2(dx, dz) : 0 };
        const cam = createBossCameraState();
        // Settle for 1.5s at 60 fps (reproducing the A1 1.3s check too)
        let st = null;
        for (let i = 0; i < 90; i++) {
          st = cam.step({ player, boss, lockOn: false, bossAlive: true, playerVisualY: player.y }, 1 / 60);
        }
        const label = `${ph.name} ${dirName} @ ${dist}m facing ${facing}`;
        const proj = projectPoint(st.position, st.lookAt, { x: player.x, y: player.y + 1.0, z: player.z });
        assert.ok(proj.inFront, `${label}: player must be in front of camera`);
        assert.ok(Math.abs(proj.ndcX) < 0.85, `${label}: player ndcX=${proj.ndcX.toFixed(2)} out of frame`);
        assert.ok(Math.abs(proj.ndcY) < 0.85, `${label}: player ndcY=${proj.ndcY.toFixed(2)} out of frame`);
        assert.ok(!isInsideBossBody(st.position, boss), `${label}: camera clipped inside Boss body at y=${st.position.y.toFixed(2)}`);
        // Close behind or under the shell no angle works: the solver must say so, and the silhouette takes over
        if (dist >= 9 || !st.target.hidden) assert.ok(!isBlockedByCarapace(st.position, player, boss), `${label}: player occluded by Boss carapace`);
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

test('lock-on keeps the hero in frame with the Boss right in front of him and a wall behind', () => {
  for (const turn of [0, 1.1, 2.6, -2]) for (const [r, room] of [[4, 7.4], [12, 7.4], [19.2, 3.3], [21, 1.7]]) for (const gap of [2.4, 4, 8, 16]) {
    const at = (d) => ({ x: Math.sin(turn) * d, y: 0, z: Math.cos(turn) * d });
    const player = at(r), boss = { ...at(r - gap), yaw: turn, under: false }, followPos = { ...at(r + room), y: 3.8 };
    const st = createBossCameraState();
    let shown;
    for (let i = 0; i < 90; i++) shown = st.step({ player, boss, lockOn: true, bossAlive: true, followPos, playerVisualY: 0 }, 1 / 60);
    const c = projectPoint(shown.position, shown.lookAt, { x: player.x, y: 1.1, z: player.z });
    assert.ok(c.inFront && Math.abs(c.ndcX) < 0.05 && c.ndcY > -0.7 && c.ndcY < 0.5, `r ${r} gap ${gap}: chest at ${c.ndcY.toFixed(2)}`);
    assert.ok(!isInsideBossBody(shown.position, boss), `r ${r} gap ${gap}: camera inside the Boss`);
  }
});

test('the picture never loses the hero while a shell slide passes over him', () => {
  const st = createBossCameraState(), player = { x: 0, y: 0, z: 4 };
  for (let i = 0; i < 120; i++) {
    const boss = { x: 0, y: 0, z: -4.5 + Math.min(12, Math.max(0, i - 30) * 18.5 / 60), yaw: 0, under: false };
    player.z = Math.max(player.z, boss.z + 2.4 > player.z && boss.z < player.z ? boss.z + 2.4 : player.z);
    const { position, lookAt } = st.step({ player, boss, lockOn: true, bossAlive: true, followPos: { x: 0, y: 3.8, z: player.z + 7.4 }, playerVisualY: 0 }, 1 / 60);
    const c = projectPoint(position, lookAt, { x: 0, y: 1.1, z: player.z });
    assert.ok(c.inFront && Math.abs(c.ndcY) < 0.75, `frame ${i}: chest at ${c.ndcY.toFixed(2)}`);
  }
});

test('the hero stays in frame with his back to the south wall, on the floor and on the stairs', () => {
  const boss = { x: 0, y: 0, z: -6, yaw: 0, under: false };
  for (const y of [0, 2.8, 5.5]) for (let a = -1; a <= 1; a += 0.1) for (const r of [17, 19, 22]) {
    const player = { x: Math.sin(a) * r, y, z: Math.cos(a) * r };
    const { position: p, lookAt: l } = computeBossCameraTarget({ player, boss, lockOn: false, bossAlive: true, playerVisualY: y });
    const down = (q) => Math.atan2(p.y - q.y, Math.hypot(p.x - q.x, p.z - q.z));
    const off = (down({ x: player.x, y: y + 1.1, z: player.z }) - down(l)) * 180 / Math.PI;
    assert.ok(off < 24, `a ${a.toFixed(1)} r ${r} y ${y}: chest ${off.toFixed(1)} deg below centre, frame edge is 26`);
  }
});

test('fighting face to face from the south keeps the ordinary view', () => {
  for (const dist of [4.6, 6, 9]) {
    const st = computeBossCameraTarget({ player: { x: 0, y: 0, z: dist }, boss: { x: 0, y: 0, z: 0, yaw: 0 }, playerVisualY: 0 });
    assert.ok(st.liftWeight < 0.05 && !st.hidden, `lifted ${st.liftWeight.toFixed(2)} at ${dist} m`);
  }
});

/* The hall and the Boss as the fight uses them. The tests above check the solver against the model file, at size 1. */
const REAL = { arenaRadius: HALL.walk, maxCamY: HALL.height - 4.5, lockDist: 8.6, liftDist: 12.5 };

test('an enlarged Boss has an enlarged shell', () => {
  for (const [x, z] of MEASURED) {
    const one = bossShellHeight({ x: 0, y: 0, z: 0, yaw: 0 }, x, z), big = bossShellHeight({ x: 0, y: 0, z: 0, yaw: 0, size: BOSS_SIZE }, x * BOSS_SIZE, z * BOSS_SIZE);
    assert.ok(Math.abs(big - one * BOSS_SIZE) < 1e-9);
  }
});

test('in the large hall the hero stays in frame and the camera out of the Boss, locked and unlocked', () => {
  for (const lockOn of [true, false]) for (let turn = -3; turn < 3.2; turn += 0.5) for (const r of [6, 14, 22, 27, 30.5]) for (const gap of [4.8, 7, 12, 20]) for (const y of [0, 5.5]) {
    if (y && r < HALL.deckIn) continue;
    const at = (d) => ({ x: Math.sin(turn) * d, z: Math.cos(turn) * d }), player = { ...at(r), y };
    const boss = { ...at(r - gap), y: y ? 1.95 : 0, yaw: turn, size: BOSS_SIZE, under: false };
    if (Math.hypot(boss.x, boss.z) > HALL.bossHigh) continue;
    const room = Math.max(1.2, Math.min(8.3, HALL.walk - 0.8 - r)), followPos = { ...at(r + room), y: y + 4 };
    const st = createBossCameraState(REAL);
    let shown;
    for (let i = 0; i < 90; i++) shown = st.step({ player, boss, lockOn, bossAlive: true, followPos, playerVisualY: y }, 1 / 60);
    const c = projectPoint(shown.position, shown.lookAt, { x: player.x, y: y + 1.1, z: player.z }), label = `${lockOn ? 'locked' : 'free'} turn ${turn} r ${r} gap ${gap} y ${y}`;
    assert.ok(c.inFront && Math.abs(c.ndcX) < 0.1 && Math.abs(c.ndcY) < 0.85, `${label}: chest at ${c.ndcY.toFixed(2)}`);
    assert.ok(!isInsideBossBody(shown.position, boss), `${label}: camera inside the Boss`);
    assert.ok(shown.position.y < HALL.height, `${label}: camera above the ceiling`);
  }
});

test('nobody is out of reach under the deck, and Crassus crouches there', () => {
  assert.ok(HALL.bossLow + 7.4 + GROWN >= HALL.walk - 0.75, 'a slam at the edge reaches the wall');
  assert.equal(crouch(10), 0);
  assert.equal(crouch(HALL.bossLow), 1);
  assert.ok(HALL.pillars + 2.4 < HALL.deckIn && HALL.deckOut <= HALL.radius);
});

test('stepping clear of a blow is still possible at a walk', () => {
  // From the edge of his shell, after 0.3 s to notice, in the heavy plate that is slowed most by knee-deep water
  const radius = { slam: 7.4, leg_stomp: 5, submerged_sweep: 7.8, slide_charge: 6.2 }, rim = 3.7 * BOSS_SIZE;
  for (const [id, r] of Object.entries(radius)) {
    const time = BOSS_MOVES[id].windup + (BOSS_MOVES[id].strike ?? 0.42) * 0.38 - 0.3;
    assert.ok(rim + 8.2 * 0.75 * time > r + GROWN, id);
  }
});
