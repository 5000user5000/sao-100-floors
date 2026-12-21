// 第 46 層｜玩家：共用桐人模型（相對路徑 import 共用載入器，不複製檔案）＋ 第三人稱移動、閃避、攻擊、舉盾
import * as THREE from 'three';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { POND, PLATFORM, PAL } from './config.js';

export const PLAYER_MODEL_URL = '../../shared/models/players/hero_kirito.glb';
const SPEED = 6.4, SHIELD_SPEED = 2.6, DODGE_DIST = 5.6, DODGE_T = 0.45, DODGE_CD = 0.85, ATK_T = 0.42, ATK_HIT_T = 0.16, ATK_RANGE = 3.4;

export async function createPlayer({ scene }) {
  // 共用模型接不上就直接丟錯，不靜默降級（CONTRIBUTING 紅線 3）
  const rig = await loadModelFromUrl(PLAYER_MODEL_URL, { targetHeight: 1.74, role: 'player' });
  if (!rig) throw new Error('共用玩家模型載入失敗：' + PLAYER_MODEL_URL);
  const group = new THREE.Group(); group.name = 'player';
  const body = new THREE.Group(); body.add(rig.group); group.add(body);
  scene.add(group);

  // 手持：劍（掛在右手骨，找不到骨頭就掛在身側）與圓盾（韶華團牌造型：天青色圓盾）
  const sword = new THREE.Group();
  { const bm = new THREE.MeshStandardMaterial({ color: 0xc4c7c3, roughness: 0.28, metalness: 0.85 }), hm = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.7 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.85, 0.012), bm); blade.position.y = 0.52; sword.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), hm); guard.position.y = 0.09; sword.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), hm); sword.add(grip); }
  if (rig.rightHandBone) rig.rightHandBone.add(sword); else { sword.position.set(0.35, 0.95, 0.15); body.add(sword); }
  const shield = new THREE.Group();
  { const m = new THREE.MeshStandardMaterial({ color: PAL.celadon, roughness: 0.38, metalness: 0.2 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 36), m); disc.rotation.x = Math.PI / 2; shield.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 36), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.5, metalness: 0.6 })); shield.add(rim);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.5, metalness: 0.6 })); knob.position.z = 0.05; shield.add(knob); }
  body.add(shield);
  shield.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // 劍氣弧（攻擊時一閃）
  const slashMat = new THREE.MeshBasicMaterial({ color: 0xe6e2d6, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const slash = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.4, 24, 1, -0.9, 1.8), slashMat); slash.rotation.x = -Math.PI / 2; slash.position.y = 1.1; group.add(slash);

  const P = {
    group, pos: new THREE.Vector3(0, 0, -26), yaw: 0, hp: 100, maxHp: 100, shield: false, dead: false,
    attackT: 0, attackHit: false, dodgeT: 0, dodgeCd: 0, dodgeDir: new THREE.Vector3(), down: 0, knock: new THREE.Vector3(),
    stun: 0, hitFlash: 0, walkT: 0, moving: false, lastResult: '', respawn: 0, hasNativeSkin: rig.hasSkin, nativeHand: !!rig.rightHandBone, tri: 0,
    forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); },
    invuln() { return this.dodgeT > 0.08 && this.dodgeT < DODGE_T - 0.06; },
    get busy() { return this.down > 0 || this.stun > 0 || this.dead; },
    attackReady() { return this.attackT <= 0 && !this.busy && this.dodgeT <= 0 && !this.shield; },
    tryAttack() { if (!this.attackReady()) return false; this.attackT = ATK_T; this.attackHit = false; return true; },
    tryDodge(dir) {
      if (this.busy || this.dodgeCd > 0 || this.dodgeT > 0) return false;
      this.dodgeT = DODGE_T; this.dodgeCd = DODGE_CD; this.dodgeDir.copy(dir.lengthSq() > 0.01 ? dir.clone().normalize() : this.forward()); this.attackT = 0; return true;
    },
    // 受擊：src = 攻擊來源位置；回傳 'dodged' | 'blocked' | 'hit'
    takeHit({ dmg, block = null, src, knock = 0, down = 0 }) {
      if (this.dead || this.respawn > 0) return 'dodged';
      if (this.invuln()) return 'dodged';
      const to = new THREE.Vector3().subVectors(src, this.pos).setY(0); const dist = to.length(); to.normalize();
      const guarded = this.shield && !this.busy && this.forward().dot(to) > 0.38;
      const away = to.clone().multiplyScalar(-1);
      if (guarded) {
        this.hp -= block ?? dmg * 0.3; this.knock.copy(away).multiplyScalar(Math.min(knock, 3) + 0.5); this.hitFlash = 0.15; this.lastResult = 'blocked';
      } else {
        this.hp -= dmg; this.knock.copy(away).multiplyScalar(knock); this.down = Math.max(this.down, down); this.hitFlash = 0.35; this.attackT = 0; this.lastResult = 'hit';
      }
      void dist; if (this.hp <= 0) { this.hp = 0; this.dead = true; this.respawn = 3.2; }
      return this.lastResult;
    },
    reset(x = 0, z = -26) { this.pos.set(x, 0, z); this.hp = this.maxHp; this.dead = false; this.down = 0; this.stun = 0; this.respawn = 0; this.knock.set(0, 0, 0); this.attackT = 0; this.dodgeT = 0; },
  };

  // 碰撞：池、平台邊界、燈籠、殿、贔屓（由呼叫端提供）
  function collide(world, extra) {
    const p = P.pos; const R = 0.45;
    p.x = THREE.MathUtils.clamp(p.x, -PLATFORM.halfW + R, PLATFORM.halfW - R);
    p.z = THREE.MathUtils.clamp(p.z, PLATFORM.zNorth + R, PLATFORM.zSouth - R);
    const dx = p.x - POND.x, dz = p.z - POND.z, r = Math.hypot(dx, dz), rr = POND.r + 0.7 + R;
    if (r < rr) { const k = rr / Math.max(r, 1e-4); p.x = POND.x + dx * k; p.z = POND.z + dz * k; }
    for (const c of world.circles) { const ox = p.x - c.x, oz = p.z - c.z, d = Math.hypot(ox, oz), m = c.r + R; if (d < m) { const k = m / Math.max(d, 1e-4); p.x = c.x + ox * k; p.z = c.z + oz * k; } }
    const h = world.hallRect;
    if (p.x > h.x0 - R && p.x < h.x1 + R && p.z > h.z0 - R && p.z < h.z1 + R) {
      const dl = p.x - (h.x0 - R), dr = (h.x1 + R) - p.x, db = (h.z1 + R) - p.z, dt = p.z - (h.z0 - R), m = Math.min(dl, dr, db, dt);
      if (m === dl) p.x = h.x0 - R; else if (m === dr) p.x = h.x1 + R; else if (m === db) p.z = h.z1 + R; else p.z = h.z0 - R;
    }
    for (const c of extra) { const ox = p.x - c.x, oz = p.z - c.z, d = Math.hypot(ox, oz), m = c.r + R; if (d < m) { const k = m / Math.max(d, 1e-4); p.x = c.x + ox * k; p.z = c.z + oz * k; } }
  }

  const tmp = new THREE.Vector3();
  // input: { mx, mz }（右/前 為正）, camYaw, shield
  P.update = function (dt, input, world, extraColliders) {
    this.dodgeCd = Math.max(0, this.dodgeCd - dt); this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.attackT = Math.max(0, this.attackT - dt); this.stun = Math.max(0, this.stun - dt);
    if (this.dead) { this.respawn -= dt; if (this.respawn <= 0) { this.reset(); return 'respawn'; } }
    this.down = Math.max(0, this.down - dt);
    this.shield = input.shield && !this.dead && this.down <= 0 && this.dodgeT <= 0 && this.stun <= 0;
    const fwd = tmp.set(-Math.sin(input.camYaw), 0, -Math.cos(input.camYaw)); const right = new THREE.Vector3(Math.cos(input.camYaw), 0, -Math.sin(input.camYaw));
    const wish = new THREE.Vector3().addScaledVector(fwd, input.mz).addScaledVector(right, input.mx);
    this.moving = false;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt; const sp = DODGE_DIST / DODGE_T; this.pos.addScaledVector(this.dodgeDir, sp * dt);
      if (this.dodgeT <= 0) this.dodgeT = 0;
    } else if (!this.busy) {
      if (this.shield) { this.yaw = Math.atan2(-fwd.x, -fwd.z) + Math.PI; this.yaw = Math.atan2(-Math.sin(input.camYaw), -Math.cos(input.camYaw)); }
      if (wish.lengthSq() > 0.01) {
        wish.normalize(); const sp = this.shield ? SHIELD_SPEED : (this.attackT > 0 ? SPEED * 0.45 : SPEED * (input.sprint ? 1.2 : 1));
        this.pos.addScaledVector(wish, sp * dt); this.moving = true; this.walkT += dt * (this.shield ? 5 : 9);
        if (!this.shield && this.attackT <= 0) { const target = Math.atan2(wish.x, wish.z); this.yaw = lerpAngle(this.yaw, target, 1 - Math.exp(-16 * dt)); }
      }
      if (this.attackT > 0 && !this.shield) { /* 攻擊中面向鏡頭前方 */ }
    }
    if (this.knock.lengthSq() > 1e-4) { const k = Math.min(1, dt * 7); this.pos.addScaledVector(this.knock, k); this.knock.multiplyScalar(1 - k); }
    collide(world, extraColliders);

    // 視覺
    group.position.copy(this.pos); body.rotation.set(0, this.yaw, 0); body.position.set(0, 0, 0);
    const bob = this.moving ? Math.abs(Math.sin(this.walkT)) * 0.06 : Math.sin(performance.now() / 900) * 0.01;
    rig.group.position.y = bob; rig.group.rotation.set(this.moving ? 0.09 : 0, 0, 0);
    if (this.dodgeT > 0) { const k = 1 - this.dodgeT / DODGE_T; rig.group.rotation.x = k * Math.PI * 2; rig.group.position.y = 0.55 * Math.sin(k * Math.PI) + 0.45; rig.group.position.z = 0; }
    if (this.down > 0 || this.dead) { rig.group.rotation.x = -1.35; rig.group.position.y = 0.25; }
    // 劍
    if (!rig.rightHandBone) { const k = this.attackT > 0 ? 1 - this.attackT / ATK_T : 0; sword.rotation.set(0.4 - k * 2.2, 0, -0.2); sword.position.set(0.35, 0.95, 0.2 + k * 0.4); }
    else if (this.attackT > 0) sword.rotation.x = -(1 - this.attackT / ATK_T) * 2.0; else sword.rotation.x = 0;
    // 盾：舉盾時在身前；平時背在左側
    if (this.shield) shield.position.set(0, 1.15, 0.62), shield.rotation.set(0, 0, 0); else shield.position.set(-0.32, 1.0, -0.22), shield.rotation.set(0, 1.2, 0.2);
    // 劍氣
    if (this.attackT > 0) { const k = 1 - this.attackT / ATK_T; slash.position.set(Math.sin(this.yaw) * 0.6, 1.1, Math.cos(this.yaw) * 0.6); slash.rotation.set(-Math.PI / 2, 0, -this.yaw + Math.PI / 2 - (k * 1.6 - 0.8)); slashMat.opacity = 0.55 * Math.sin(k * Math.PI); } else slashMat.opacity = 0;
    // 受擊閃白
    rig.group.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setRGB(this.hitFlash * 1.2, this.hitFlash * 0.4, this.hitFlash * 0.3); });
    // 攻擊判定時機
    if (this.attackT > 0 && !this.attackHit && ATK_T - this.attackT >= ATK_HIT_T) { this.attackHit = true; return 'swing'; }
    return this.dead ? 'dead' : '';
  };
  P.ATK_RANGE = ATK_RANGE;
  P.dispose = function () {
    scene.remove(group);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
  };
  return P;
}

function lerpAngle(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; }
