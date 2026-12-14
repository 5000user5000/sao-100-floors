// Boss fight: HP bars/phases/telegraphs>=0.8s/Switch(Q)/LA per design-spec + boss.md. [Original demo values]
import * as THREE from 'three';
import { buildBossArena, makeFigure, makeMonster, loadSharedModel, mat } from './world-assets.js';
import { createRenderer, setupLighting } from './world-engine.js';
import { WorldAudio } from './world-audio.js';
import { loadState, saveState } from './world-data.js';

export class BossGame {
  constructor(canvas, data, ui) {
    this.data = data; this.ui = ui; this.quality = 'balanced';
    this.renderer = createRenderer(canvas, this.quality);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.3, 400);
    const { pipeline } = setupLighting(this.scene, this.renderer, this.camera, data, 'warning');
    this.pipeline = pipeline;
    this.scene.background = new THREE.Color(data.floor === 74 ? 0x101826 : 0x16222a);
    buildBossArena(this.scene, data);
    this.audio = new WorldAudio(data);
    const saved = loadState();
    this.state = Object.assign({ col: 5000, exp: 0, potions: 3, questStep: 0, flags: {}, hp: data.playerHp, bossCleared: false }, saved);
    this.playerHp = data.playerHp; this.allyHp = data.playerHp * 0.9;
    this.bossMax = data.boss.bars * data.boss.barHp; this.bossHp = this.bossMax;
    this.player = makeFigure(0x22262e, 1); this.player.position.set(0, 0, 20); this.scene.add(this.player);
    loadSharedModel('player_swordsman.glb', 1.78).then(m => { if (m) { this.player.children.forEach(c => c.visible = false); this.player.add(m); } });
    this.ally = makeFigure(0x8a3324, 1); this.ally.position.set(4, 0, 21); this.scene.add(this.ally);
    loadSharedModel('ally_rapier_fencer.glb', 1.72).then(m => { if (m) { this.ally.children.forEach(c => c.visible = false); this.ally.add(m); } });
    this.bossMesh = makeMonster({ color: data.floor === 74 ? 0x24365e : 0x3a4652, scale: data.floor === 74 ? 2.6 : 2.3 });
    this.bossMesh.position.set(0, 0, -12); this.scene.add(this.bossMesh);
    if (data.boss.mechanic === 'water-bells') this.buildBells();
    this.water = null;
    if (data.boss.mechanic === 'water-bells') {
      this.water = new THREE.Mesh(new THREE.CircleGeometry(29, 40),
        new THREE.MeshStandardMaterial({ color: 0x2e6b8a, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.1 }));
      this.water.rotation.x = -Math.PI / 2; this.water.position.y = 0.12; this.scene.add(this.water);
      this.waterLevel = 0.12;
    }
    this.keys = {}; this.yaw = Math.PI; this.pitch = 0.34; this.touchMove = { x: 0, y: 0 };
    this.target = 'player'; this.atkCd = 0; this.skillCd = 0; this.bossAtkAt = performance.now() + 2600;
    this.telegraph = null; this.over = false; this.running = false; this.fps = 0;
    this.frames = 0; this.fpsT = performance.now(); this.last = performance.now();
    this.bindInput(canvas);
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; });
    this.updateHud();
  }
  buildBells() {
    this.bells = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 12), mat(0xc9a24d, 0.35, 0.9));
      bell.position.set(Math.cos(a) * 22, 2.2, Math.sin(a) * 22); bell.castShadow = true;
      this.scene.add(bell); this.bells.push(bell);
    }
    this.bellSeq = [0, 2, 4]; this.bellIdx = 0;
  }
  bindInput(canvas) {
    addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'KeyJ') this.attack(false);
      if (e.code === 'KeyK') this.attack(true);
      if (e.code === 'KeyQ') this.switchTarget();
      if (e.code === 'KeyR') this.usePotion();
      if (e.code === 'KeyC') this.useCrystal();
      if (e.code === 'KeyE') this.interact();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; this.audio.ensure(); });
    addEventListener('pointermove', e => {
      if (!drag) return;
      this.yaw -= (e.clientX - drag.x) * 0.005;
      this.pitch = Math.max(0.05, Math.min(1.1, this.pitch + (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointerup', () => { drag = null; });
  }
  setTouchMove(x, y) { this.touchMove = { x, y }; }
  setQuality(q) {
    this.quality = q;
    this.renderer.setPixelRatio(q === 'cinema' ? Math.min(devicePixelRatio, 2) : q === 'balanced' ? Math.min(devicePixelRatio, 1.5) : 1);
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = q !== 'eco';
    this.scene.traverse(n => { if (n.material) n.material.needsUpdate = true; });
  }
  phase() { const p = this.bossHp / this.bossMax; return p > 0.6 ? 1 : p > 0.25 ? 2 : 3; }
  persist() { saveState(this.state); }
  switchTarget() {
    this.target = this.target === 'player' ? 'ally' : 'player';
    this.ally.position.copy(this.player.position).add(new THREE.Vector3(2.5, 0, -2.5));
    this.ui.toast(`Switch！Boss 仇恨轉向${this.target === 'ally' ? '隊友' : '玩家'}，趁窗口輸出/回復`);
    this.audio.sfx('skill');
  }
  usePotion() {
    if (this.state.potions <= 0) { this.ui.toast('藥水不足'); return; }
    this.state.potions--; this.playerHp = Math.min(this.data.playerHp, this.playerHp + this.data.playerHp * 0.35);
    this.audio.sfx('crystal'); this.persist(); this.updateHud();
  }
  useCrystal() {
    if (this.data.boss.antiCrystal) {
      this.audio.sfx('denied');
      this.ui.toast('結晶無效化區域！轉移/回復結晶無法使用（74層首見，正典）— 靠藥水、Switch 與走位');
      this.ui.dialogue('結晶的沉默', '道具欄裡的結晶圖示暗了下去。這不是故障——第 74 層 Boss 房是結晶無效化區域。退路只剩門口、盾衛與隊友。');
      return;
    }
    this.playerHp = Math.min(this.data.playerHp, this.playerHp + this.data.playerHp * 0.5);
    this.audio.sfx('crystal'); this.ui.toast('回復結晶生效（本層非抗水晶區）'); this.updateHud();
  }
  interact() {
    if (this.data.boss.mechanic !== 'water-bells') { this.ui.toast('門口可撤退，但 Boss 會堵門（不封門）'); return; }
    // drain lever near arena edge / bell sequence
    const p = this.player.position;
    if (Math.hypot(p.x - 24, p.z) < 5) {
      this.waterLevel = Math.max(0.08, this.waterLevel - 0.35);
      this.ui.toast('開啟排水閘門，水位下降'); this.audio.sfx('bell'); return;
    }
    for (let i = 0; i < this.bells.length; i++) {
      if (p.distanceTo(this.bells[i].position) < 4) {
        if (i === this.bellSeq[this.bellIdx]) {
          this.bellIdx++; this.audio.sfx('bell');
          this.ui.toast(`雨鐘回報 ${this.bellIdx}/${this.bellSeq.length}`);
          if (this.bellIdx >= this.bellSeq.length) {
            this.bellIdx = 0; this.bossHp -= this.data.boss.barHp * 0.25;
            this.ui.toast('鐘序正確！卡里翁露出破綻'); this.checkWin();
          }
        } else { this.bellIdx = 0; this.ui.toast('鐘序錯誤，重新聽鐘'); }
        this.updateHud(); return;
      }
    }
    this.ui.toast('靠近雨鐘按 E 敲鐘序；東側排水閘（24,0）按 E 排水');
  }
  attack(isSkill) {
    if (this.over) return;
    this.audio.ensure();
    const now = performance.now();
    if (isSkill ? now < this.skillCd : now < this.atkCd) return;
    const skill = this.data.skills[0];
    if (isSkill) this.skillCd = now + skill.preMs + skill.postMs + 800; else this.atkCd = now + 420;
    this.audio.sfx(isSkill ? 'skill' : 'swing');
    const hits = isSkill ? skill.hits : [1.0];
    hits.forEach((mult, i) => setTimeout(() => {
      if (this.over) return;
      const d = this.player.position.distanceTo(this.bossMesh.position);
      if (d > 9) { if (i === 0) this.ui.toast('距離太遠'); return; }
      const dmg = Math.round((isSkill ? 2600 : 1700) * mult * (0.9 + Math.random() * 0.2));
      this.bossHp -= dmg; this.audio.sfx('hit');
      this.ui.damage(this.bossMesh.position.clone().setY(4), dmg);
      this.checkWin(); this.updateHud();
    }, (isSkill ? skill.preMs : 140) + i * 180));
  }
  checkWin() {
    if (this.bossHp > 0 || this.over) return;
    this.over = true; this.bossHp = 0;
    this.audio.sfx('shatter'); this.audio.motif(this.data.floor === 74);
    this.shatter();
    this.state.bossCleared = true;
    this.state.flags[`flag_f${this.data.pad}_boss_cleared`] = true;
    this.persist();
    this.ui.victory(this.data.boss.laZh, this.data.boss.antiCrystal
      ? '結晶沉默之中，靠 Switch 與退路紀律擊破。LA 品名正典未公開，此為原創提案。'
      : '三十鐘逐一回報，最後一聲留給下一層。');
    this.updateHud();
  }
  shatter() {
    const N = 420, pos = new Float32Array(N * 3), vel = [];
    for (let i = 0; i < N; i++) {
      pos.set([this.bossMesh.position.x, 3 + Math.random() * 4, this.bossMesh.position.z], i * 3);
      vel.push([(Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.shards = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xa8d8ff, size: 0.22, transparent: true, opacity: 0.95 }));
    this.shardVel = vel; this.scene.add(this.shards);
    this.bossMesh.visible = false;
  }
  bossAttack(now) {
    const phase = this.phase();
    const pool = this.data.boss.attacks.slice(0, phase === 1 ? 2 : phase === 2 ? 3 : this.data.boss.attacks.length);
    const atk = pool[Math.floor(Math.random() * pool.length)];
    const targetPos = (this.target === 'ally' ? this.ally : this.player).position.clone();
    const ring = new THREE.Mesh(new THREE.RingGeometry(atk.radius - 0.5, atk.radius, 40),
      new THREE.MeshBasicMaterial({ color: 0xff4455, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(targetPos.x, 0.06, targetPos.z);
    this.scene.add(ring);
    this.telegraph = { atk, ring, at: now + atk.telegraphS * 1000, x: targetPos.x, z: targetPos.z };
    this.ui.toast(`⚠ ${atk.nameZh} 前搖 ${atk.telegraphS}s — 離開紅圈或 Switch`);
    this.audio.sfx('denied');
  }
  resolveTelegraph() {
    const { atk, ring, x, z } = this.telegraph;
    this.scene.remove(ring); this.telegraph = null;
    const hit = (pos, pct) => Math.hypot(pos.x - x, pos.z - z) < atk.radius ? Math.round(this.data.playerHp * pct) : 0;
    const pd = hit(this.player.position, this.target === 'player' ? atk.pctTank : atk.pctDps);
    const ad = hit(this.ally.position, this.target === 'ally' ? atk.pctTank : atk.pctDps);
    if (pd) { this.playerHp -= pd; this.audio.sfx('hurt'); this.ui.damage(this.player.position, -pd); }
    if (ad) { this.allyHp -= ad; this.ui.damage(this.ally.position, -ad); }
    if (!pd && !ad) this.ui.toast('閃避成功 — Switch 輸出窗口！');
    if (this.playerHp <= 0 && !this.over) {
      this.over = true;
      this.ui.victory('戰鬥不能', this.data.boss.antiCrystal
        ? '結晶無法救你。登記退路、分配門口組，再挑戰一次。'
        : '聽鐘序、看水位、分配排水組，再挑戰一次。');
    }
    if (this.allyHp <= 0) { this.allyHp = this.data.playerHp * 0.4; this.target = 'player'; this.ui.toast('隊友倒下又爬起，仇恨回到玩家'); }
    this.updateHud();
  }
  updateHud() {
    this.ui.hud({
      hp: Math.max(0, Math.round(this.playerHp)), hpMax: this.data.playerHp,
      allyHp: Math.max(0, Math.round(this.allyHp)),
      bossHp: Math.max(0, Math.round(this.bossHp)), bossMax: this.bossMax,
      bars: this.data.boss.bars, phase: this.phase(), potions: this.state.potions,
      target: this.target, fps: this.fps,
      water: this.water ? Math.round(this.waterLevel * 100) : null,
    });
  }
  start() { if (!this.running) { this.running = true; this.audio.ensure(); this.loop(); } }
  loop = () => {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.frames++; if (now - this.fpsT > 1000) { this.fps = this.frames; this.frames = 0; this.fpsT = now; this.updateHud(); }
    if (!this.paused) this.tick(dt, now);
    if (this.pipeline && this.quality !== 'eco') this.pipeline.render(this.scene);
    else this.renderer.render(this.scene, this.camera);
  };
  tick(dt, now) {
    const p = this.player.position;
    const slow = this.water && this.waterLevel > 0.3 ? 0.62 : 1;
    const speed = ((this.keys.ShiftLeft || this.keys.ShiftRight) ? 16 : 8.5) * slow;
    const f = (this.keys.KeyW ? 1 : 0) - (this.keys.KeyS ? 1 : 0) - this.touchMove.y;
    const s = (this.keys.KeyD ? 1 : 0) - (this.keys.KeyA ? 1 : 0) + this.touchMove.x;
    if ((f || s) && !this.over) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      p.x += (sin * f + cos * s) * speed * dt;
      p.z += (cos * f - sin * s) * speed * dt;
      this.player.rotation.y = Math.atan2(sin * f + cos * s, cos * f - sin * s);
      const d = Math.hypot(p.x, p.z); if (d > 27) { p.x *= 27 / d; p.z *= 27 / d; }
    }
    // ally AI: stays near boss flank, auto-attacks
    if (!this.over) {
      const bp = this.bossMesh.position;
      const flank = new THREE.Vector3(bp.x + 6, 0, bp.z + 5);
      this.ally.position.lerp(flank, Math.min(1, dt * 1.6));
      this.ally.lookAt(bp.x, 0, bp.z);
      if (now > (this.allyAtkAt || 0)) {
        this.allyAtkAt = now + 2400;
        this.bossHp -= 900; this.ui.damage(bp.clone().setY(4), 900);
        this.checkWin(); this.updateHud();
      }
      // boss faces target, drifts toward it in phase>=2
      const tp = (this.target === 'ally' ? this.ally : this.player).position;
      this.bossMesh.lookAt(tp.x, 0, tp.z);
      if (this.phase() >= 2) {
        const dir = tp.clone().sub(bp); dir.y = 0;
        if (dir.length() > 7) bp.addScaledVector(dir.normalize(), dt * (this.phase() === 3 ? 2.6 : 1.8));
      }
      if (!this.telegraph && now > this.bossAtkAt) {
        this.bossAttack(now);
        this.bossAtkAt = now + (this.phase() === 3 ? 3400 : this.phase() === 2 ? 4200 : 5200);
      }
      if (this.telegraph && now >= this.telegraph.at) this.resolveTelegraph();
      if (this.water) {
        if (this.phase() >= 2) this.waterLevel = Math.min(0.75, this.waterLevel + dt * 0.012);
        this.water.position.y = this.waterLevel;
      }
    }
    if (this.shards) {
      const pos = this.shards.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, pos.getX(i) + this.shardVel[i][0] * dt, pos.getY(i) + this.shardVel[i][1] * dt, pos.getZ(i) + this.shardVel[i][2] * dt);
        this.shardVel[i][1] -= dt * 4;
      }
      pos.needsUpdate = true;
      this.shards.material.opacity = Math.max(0, this.shards.material.opacity - dt * 0.25);
    }
    const dist = 15, h = 4 + this.pitch * 11;
    this.camera.position.set(p.x - Math.sin(this.yaw) * dist, h, p.z - Math.cos(this.yaw) * dist);
    this.camera.lookAt(p.x, 2.4, p.z);
  }
}
