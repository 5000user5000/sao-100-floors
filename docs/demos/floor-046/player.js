// 第 46 層｜玩家：共用黑衣劍士模型（floor-001 player_swordsman.glb，相對路徑引用＋共用載入器的 GPU 11 骨步態，不複製檔案）＋ 第三人稱移動、閃避、攻擊、舉盾
import * as THREE from 'three';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { PLATFORM, pushOutOfPond } from './config.js';

export const PLAYER_MODEL_URL = '../floor-001/models/player_swordsman.glb';
const SPEED = 6.4, SHIELD_SPEED = 2.6, DODGE_DIST = 5.6, DODGE_T = 0.45, DODGE_CD = 0.85, ATK_T = 0.42, ATK_HIT_T = 0.16, ATK_RANGE = 3.4;

export async function createPlayer({ scene }) {
  // 共用模型接不上就直接丟錯，不靜默降級（CONTRIBUTING 紅線 3）
  const rig = await loadModelFromUrl(PLAYER_MODEL_URL, { targetHeight: 1.74, role: 'player' });
  if (!rig) throw new Error('共用玩家模型載入失敗：' + PLAYER_MODEL_URL);
  const group = new THREE.Group(); group.name = 'player';
  const body = new THREE.Group(); body.add(rig.group); group.add(body);
  scene.add(group);

  // 手持：劍（掛在右手骨，找不到骨頭就掛在身側）
  const sword = new THREE.Group(); sword.name = 'player-sword';
  { const bm = new THREE.MeshStandardMaterial({ color: 0xc4c7c3, roughness: 0.28, metalness: 0.85 }), hm = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.7 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.85, 0.012), bm); blade.position.y = 0.52; sword.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), hm); guard.position.y = 0.09; sword.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), hm); sword.add(grip); }
  if (rig.rightHandBone) { rig.rightHandBone.add(sword); sword.position.set(0.01, -0.02, 0.02); sword.rotation.set(Math.PI * 0.44, 0, 0.10); }
  else { sword.position.set(0.35, 0.95, 0.15); body.add(sword); }
  sword.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // 盾：素木團牌（直徑 0.8 m 拼板圓牌、藤條包邊、背後皮把手；無紋章、無金屬面）。
  // 掛在 body 底下，每幀跟到左手骨的位置；朝向以身體為準（舉盾時正對前方），不跟手骨亂轉。
  const shield = new THREE.Group(); shield.name = 'player-shield';
  { const wood = new THREE.MeshStandardMaterial({ color: 0x8a6f52, roughness: 0.82, metalness: 0 });
    const wood2 = new THREE.MeshStandardMaterial({ color: 0x7a6047, roughness: 0.85, metalness: 0 });
    const rattan = new THREE.MeshStandardMaterial({ color: 0x5e4a34, roughness: 0.7, metalness: 0 });
    const R = 0.4, T = 0.045, boards = 5, bw = (2 * R) / boards;
    for (let i = 0; i < boards; i++) {           // 五片直拼木板，圓形外輪廓（每片按所在位置的弦長裁高）
      const cx = -R + bw * (i + 0.5), half = Math.sqrt(Math.max(0, R * R - (Math.abs(cx) + (Math.abs(cx) > bw * 0.6 ? bw * 0.35 : 0)) ** 2));
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.006, half * 2, T), i % 2 ? wood2 : wood); b.position.x = cx; shield.add(b);
    }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.005, R - 0.005, T * 0.9, 40), wood); disc.rotation.x = Math.PI / 2; shield.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.028, 8, 40), rattan); shield.add(rim);
    for (const y of [-0.17, 0.17]) { const bat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.03), wood2); bat.position.set(0, y, -T / 2 - 0.015); shield.add(bat); }   // 背後兩道橫檔
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.035), rattan); grip.position.set(0, 0, -T / 2 - 0.045); shield.add(grip); }
  body.add(shield);
  shield.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const handW = new THREE.Vector3(), SH_HOLD = new THREE.Euler(0.12, Math.PI / 2 - 0.18, 0), SH_RAISE = new THREE.Euler(0, 0, 0);

  // 劍氣弧（攻擊時一閃）
  const slashMat = new THREE.MeshBasicMaterial({ color: 0xe6e2d6, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const slash = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.4, 24, 1, -0.9, 1.8), slashMat); slash.rotation.x = -Math.PI / 2; slash.position.y = 1.1; group.add(slash);

  const P = {
    group, pos: new THREE.Vector3(0, 0, -26), yaw: 0, hp: 100, maxHp: 100, shield: false, dead: false,
    attackT: 0, attackHit: false, dodgeT: 0, dodgeCd: 0, dodgeDir: new THREE.Vector3(), down: 0, knock: new THREE.Vector3(),
    stun: 0, hitFlash: 0, walkT: 0, walkPhase: 0, animSpd: 0, animTime: 0, moving: false, lastResult: '', respawn: 0, hasNativeSkin: rig.hasSkin, nativeHand: !!rig.rightHandBone, tri: 0,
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
    if (world.clamp) world.clamp(p, R);                                    // 開戰前（院門外、推門、進院）由 main.js 提供的走動範圍
    else {
      p.x = THREE.MathUtils.clamp(p.x, -PLATFORM.halfW + R, PLATFORM.halfW - R);
      p.z = THREE.MathUtils.clamp(p.z, PLATFORM.zNorth + R, PLATFORM.zSouth - R);
    }
    pushOutOfPond(p, 0.7 + R);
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

    // 視覺：共用載入器的 11 骨步態（待機／走／跑）＋ 簡單攻擊、舉盾姿勢
    group.position.copy(this.pos); body.rotation.set(0, this.yaw, 0); body.position.set(0, 0, 0);
    rig.group.position.set(0, 0, 0); rig.group.rotation.set(0, 0, 0);
    const spdTarget = this.moving ? (this.shield ? 0.32 : (input.sprint ? 1 : 0.7)) : 0;
    this.animSpd += (spdTarget - this.animSpd) * Math.min(1, dt * 10);
    if (this.moving) this.walkPhase += dt * (this.shield ? 5.2 : (input.sprint ? 11.5 : 9.6));
    this.animTime += dt;
    if (rig.updatePose) {
      const atk = this.attackT > 0 && !this.shield;
      rig.updatePose({ speed: this.animSpd, walkPhase: this.walkPhase, time: this.animTime, combatReady: true, attackType: atk ? 'attack' : 'none', attackProg: atk ? 1 - this.attackT / ATK_T : 0 });
      const B = rig.bones;
      if (this.shield && B) { B.leftArm.rotation.set(-1.32, 0.42, -0.18); B.leftForeArm.rotation.set(-0.95, 0, 0.55); B.spine.rotation.x += 0.08; }
    } else {
      const bob = this.moving ? Math.abs(Math.sin(this.walkT)) * 0.06 : Math.sin(performance.now() / 900) * 0.01;
      rig.group.position.y = bob; rig.group.rotation.x = this.moving ? 0.09 : 0;
      if (!rig.rightHandBone) { const k = this.attackT > 0 ? 1 - this.attackT / ATK_T : 0; sword.rotation.set(0.4 - k * 2.2, 0, -0.2); sword.position.set(0.35, 0.95, 0.2 + k * 0.4); }
    }
    if (this.dodgeT > 0) { const k = 1 - this.dodgeT / DODGE_T; rig.group.rotation.x = k * Math.PI * 2; rig.group.position.y = 0.55 * Math.sin(k * Math.PI) + 0.45; rig.group.position.z = 0; }
    if (this.down > 0 || this.dead) { rig.group.rotation.x = -1.35; rig.group.position.y = 0.25; }
    // 盾：跟著左手骨；平時側掛在左手外側，舉盾時正對前方擋在胸前
    body.updateMatrixWorld(true);
    if (rig.leftHandBone) { rig.leftHandBone.getWorldPosition(handW); body.worldToLocal(handW); } else handW.set(0.3, 0.95, 0.1);
    if (this.shield) { shield.position.set(handW.x * 0.4, Math.max(handW.y, 1.0), Math.max(handW.z, 0.3) + 0.12); shield.rotation.copy(SH_RAISE); }
    else { shield.position.set(handW.x + 0.12, handW.y + 0.02, handW.z); shield.rotation.copy(SH_HOLD); }
    if (this.dodgeT > 0 || this.down > 0 || this.dead) { shield.position.applyEuler(rig.group.rotation); shield.position.y += rig.group.position.y; }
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
