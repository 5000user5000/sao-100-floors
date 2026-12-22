// 第 46 層｜玩家：共用黑衣劍士模型（floor-001 player_swordsman.glb，相對路徑引用＋共用載入器的 GPU 11 骨步態，不複製檔案）＋ 第三人稱移動、閃避、攻擊、舉盾
import * as THREE from 'three';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { PLATFORM, pushOutOfPond } from './config.js';

export const PLAYER_MODEL_URL = '../floor-001/models/player_swordsman.glb';
export const SWORD_MODEL_URL = '../floor-001/models/weapon_straight_sword.glb';
const SWORD_LEN = 1.0;
const SPEED = 6.4, SHIELD_SPEED = 2.6, DODGE_DIST = 5.6, DODGE_T = 0.45, DODGE_CD = 0.85, ATK_T = 0.42, ATK_HIT_T = 0.16, ATK_RANGE = 3.4;

export async function createPlayer({ scene }) {
  // 共用模型接不上就直接丟錯，不靜默降級（CONTRIBUTING 紅線 3）
  const rig = await loadModelFromUrl(PLAYER_MODEL_URL, { targetHeight: 1.74, role: 'player' });
  if (!rig) throw new Error('共用玩家模型載入失敗：' + PLAYER_MODEL_URL);
  const group = new THREE.Group(); group.name = 'player';
  const body = new THREE.Group(); body.add(rig.group); group.add(body);
  scene.add(group);

  // 手持：劍＝共用庫 floor-001 單手直劍 weapon_straight_sword.glb（相對路徑引用，不複製）。全長約 1.0 m，握把中心對齊右手骨。
  const sword = new THREE.Group(); sword.name = 'player-sword';
  const wRes = await loadModelFromUrl(SWORD_MODEL_URL, { targetHeight: SWORD_LEN, role: 'weapon_sword' });
  if (!wRes) throw new Error('共用武器模型載入失敗：' + SWORD_MODEL_URL);
  wRes.group.position.set(0, -0.12, 0); sword.add(wRes.group);
  if (rig.rightHandBone) { rig.rightHandBone.add(sword); sword.position.set(0.01, -0.02, 0.02); sword.rotation.set(Math.PI * 0.44, 0, 0.10); }
  else { sword.position.set(0.35, 0.95, 0.15); body.add(sword); }
  sword.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // 盾：素木團牌（直徑 0.8 m、五片直拼木板、藤條纏繞包邊、背後兩道橫檔＋藤纏把手；無紋章、無金屬面）。
  // 木面：Poly Haven fine_grained_wood（CC0，與院門同一組貼圖）寫實 PBR；藤條：程序生成的斜纏紋理（canvas，無外部檔）。
  // 盾掛在左手骨（rig.leftHandBone）底下：位置由手骨決定，翻滾、倒地時一起轉；朝向每幀用身體座標系重算（平時側掛、舉盾正對前方），把手對準手心。
  const shield = new THREE.Group(); shield.name = 'player-shield';
  const R = 0.4, T = 0.038, GRIP_Z = -T / 2 - 0.05;
  { const tl = new THREE.TextureLoader();
    const wt = (n, srgb) => { const t = tl.load(`./textures/door_wood_${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const wmap = wt('diff', true), wnor = wt('nor', false), wrough = wt('rough', false);
    const plank = (tint, off) => { const m = new THREE.MeshStandardMaterial({ map: wmap.clone(), normalMap: wnor.clone(), roughnessMap: wrough.clone(), color: tint, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5) });
      for (const k of ['map', 'normalMap', 'roughnessMap']) { m[k].offset.set(off, off * 0.37); m[k].needsUpdate = true; } return m; };
    const tints = [0xcdb397, 0xbfa283, 0xd3bb9e, 0xb89c7d, 0xc8ae90];
    const boards = 5, bw = (2 * R) / boards, gap = 0.009;
    for (let i = 0; i < boards; i++) {           // 每片板 = 圓與直條的交集，外緣是真的圓弧；板間留 9 mm 縫，縫後襯一片深色底板
      const x0 = -R + bw * i + gap / 2, x1 = -R + bw * (i + 1) - gap / 2, sh = new THREE.Shape(), N = 10;
      const yAt = (x) => Math.sqrt(Math.max(0, R * R - x * x));
      sh.moveTo(x0, -yAt(x0)); for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N; sh.lineTo(x, -yAt(x)); }
      for (let k = N; k >= 0; k--) { const x = x0 + (x1 - x0) * k / N; sh.lineTo(x, yAt(x)); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 4 });
      g.translate(0, 0, -T / 2);
      const b = new THREE.Mesh(g, plank(tints[i], i * 0.21)); b.name = 'shield-plank'; shield.add(b);
    }
    const backing = new THREE.Mesh(new THREE.CircleGeometry(R - 0.006, 48), new THREE.MeshStandardMaterial({ color: 0x2a2017, roughness: 0.95, side: THREE.DoubleSide })); backing.position.z = -T / 2 + 0.006; shield.add(backing);
    // 藤條包邊：canvas 斜纏紋
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const cx = cv.getContext('2d');
    cx.fillStyle = '#6b5233'; cx.fillRect(0, 0, 256, 32);
    for (let x = -32; x < 288; x += 8) { const gr = cx.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, '#4a3822'); gr.addColorStop(0.45, '#9a7c52'); gr.addColorStop(1, '#4a3822');
      cx.fillStyle = gr; cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x + 8, 0); cx.lineTo(x + 18, 32); cx.lineTo(x + 10, 32); cx.fill(); }
    const rt = new THREE.CanvasTexture(cv); rt.colorSpace = THREE.SRGBColorSpace; rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(16, 1); rt.anisotropy = 8;
    const rb = new THREE.CanvasTexture(cv); rb.wrapS = rb.wrapT = THREE.RepeatWrapping; rb.repeat.set(16, 1);
    const rattan = new THREE.MeshStandardMaterial({ map: rt, bumpMap: rb, bumpScale: 2.2, roughness: 0.78, metalness: 0 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.004, 0.026, 10, 72), rattan); rim.scale.z = 1.25; shield.add(rim);
    const batMat = plank(0x9e8163, 0.5);
    for (const y of [-0.16, 0.16]) { const bat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.022), batMat); bat.position.set(0, y, -T / 2 - 0.011); shield.add(bat); }   // 背後兩道橫檔
    // 把手：兩塊木座＋藤纏握桿（直立，左手直握）
    const rh = new THREE.CanvasTexture(cv); rh.colorSpace = THREE.SRGBColorSpace; rh.wrapS = rh.wrapT = THREE.RepeatWrapping; rh.repeat.set(4, 1); rh.rotation = Math.PI / 2;
    const gripMat = new THREE.MeshStandardMaterial({ map: rh, roughness: 0.8, metalness: 0 });
    for (const y of [-0.085, 0.085]) { const blk = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.05), batMat); blk.position.set(0, y, -T / 2 - 0.025); shield.add(blk); }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 12), gripMat); grip.position.set(0, 0, GRIP_Z); shield.add(grip); }
  const handBone = rig.leftHandBone || null;
  (handBone || body).add(shield);
  shield.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const SH_HOLD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, Math.PI / 2 - 0.18, 0)), SH_RAISE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, 0.1, 0));
  const GRIP_LOCAL = new THREE.Vector3(0, 0, GRIP_Z), GRIP_RAISED = new THREE.Vector3(0, 0, GRIP_Z - 0.03), _hw = new THREE.Vector3(), _q = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1), _off = new THREE.Vector3();
  const _bq = new THREE.Quaternion(), _rq = new THREE.Quaternion();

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
      if (this.shield && B) { const sp = P.SHIELD_POSE; B.leftArm.rotation.set(...sp.arm); B.leftForeArm.rotation.set(...sp.fore); B.spine.rotation.x += 0.08; }
    } else {
      const bob = this.moving ? Math.abs(Math.sin(this.walkT)) * 0.06 : Math.sin(performance.now() / 900) * 0.01;
      rig.group.position.y = bob; rig.group.rotation.x = this.moving ? 0.09 : 0;
      if (!rig.rightHandBone) { const k = this.attackT > 0 ? 1 - this.attackT / ATK_T : 0; sword.rotation.set(0.4 - k * 2.2, 0, -0.2); sword.position.set(0.35, 0.95, 0.2 + k * 0.4); }
    }
    if (this.dodgeT > 0) { const k = 1 - this.dodgeT / DODGE_T; rig.group.rotation.x = k * Math.PI * 2; rig.group.position.y = 0.55 * Math.sin(k * Math.PI) + 0.45; rig.group.position.z = 0; }
    if (this.down > 0 || this.dead) { rig.group.rotation.x = -1.35; rig.group.position.y = 0.25; }
    // 盾：綁在左手骨上。世界朝向 = 身體朝向 × 翻滾／倒地旋轉 × 握持姿勢；位置 = 手心（把手中心對準手骨）。
    group.updateMatrixWorld(true);
    body.getWorldQuaternion(_bq); _rq.setFromEuler(rig.group.rotation);
    _q.copy(_bq).multiply(_rq).multiply(this.shield ? SH_RAISE : SH_HOLD);
    if (handBone) {
      handBone.getWorldPosition(_hw);
      _off.copy(this.shield ? GRIP_RAISED : GRIP_LOCAL).applyQuaternion(_q);   // 舉盾時手指會往前伸，盾面再往前 3 cm 免得手指穿出盾面
      _hw.sub(_off);          // 盾心 = 手心 − 把手偏移
      _m.compose(_hw, _q, _one); _mi.copy(handBone.matrixWorld).invert(); _m.premultiply(_mi);
      _m.decompose(shield.position, shield.quaternion, shield.scale);
    } else { shield.position.set(0.3, 0.95, 0.1); shield.quaternion.copy(this.shield ? SH_RAISE : SH_HOLD); }
    // 劍氣
    if (this.attackT > 0) { const k = 1 - this.attackT / ATK_T; slash.position.set(Math.sin(this.yaw) * 0.6, 1.1, Math.cos(this.yaw) * 0.6); slash.rotation.set(-Math.PI / 2, 0, -this.yaw + Math.PI / 2 - (k * 1.6 - 0.8)); slashMat.opacity = 0.55 * Math.sin(k * Math.PI); } else slashMat.opacity = 0;
    // 受擊閃白
    rig.group.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setRGB(this.hitFlash * 1.2, this.hitFlash * 0.4, this.hitFlash * 0.3); });
    // 攻擊判定時機
    if (this.attackT > 0 && !this.attackHit && ATK_T - this.attackT >= ATK_HIT_T) { this.attackHit = true; return 'swing'; }
    return this.dead ? 'dead' : '';
  };
  P.ATK_RANGE = ATK_RANGE;
  P.SHIELD_POSE = { arm: [-1.6, 0.4, -0.6], fore: [0, 1.2, 1.4] };   // 舉盾時左上臂／前臂（手停在胸前偏左，盾心約在胸口高）
  P.dispose = function () {
    scene.remove(group);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
  };
  return P;
}

function lerpAngle(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; }
