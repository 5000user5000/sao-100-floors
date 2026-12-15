// Explorable world engine: aincrad-lighting pipeline + PBR/HDRI + controls + NPC/quest/monster systems.
// Original compact engine for this floor demo; shared modules reused, no duplicate binaries.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
import { buildGround, buildTown, buildNature, makeFigure, makeMonster, loadSharedModel, PBR_BASE } from './world-assets.js';
import { WorldAudio } from './world-audio.js';
import { loadState, saveState } from './world-data.js';

export function kelvinColor(k) {
  const t = k / 100; let r, g, b;
  r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  b = t >= 66 ? 255 : (t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307);
  const c = v => Math.max(0, Math.min(255, v)) / 255;
  return new THREE.Color(c(r), c(g), c(b));
}
export function createRenderer(canvas, quality) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = quality !== 'eco';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const pr = quality === 'cinema' ? Math.min(devicePixelRatio, 2) : quality === 'balanced' ? Math.min(devicePixelRatio, 1.5) : 1;
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  return renderer;
}
export function setupLighting(scene, renderer, camera, data, mood = 'afternoon') {
  scene.background = new THREE.Color(data.palette.sky);
  scene.fog = new THREE.Fog(data.palette.fog, 90, 340);
  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x4a4238, 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight(kelvinColor(data.kelvinNoon), 2.4);
  sun.position.set(-70, 110, 45); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 340 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(kelvinColor(data.kelvinSunset), 0.5);
  fill.position.set(80, 30, -60); scene.add(fill);
  // Red line: shared lighting must really run — no silent try/catch downgrade.
  const pipeline = createAincradCinemaPipeline(renderer, camera);
  if (pipeline) { pipeline.setMood(mood); console.info('[F030] aincrad-lighting pipeline active, mood =', mood); }
  else console.warn('[F030] aincrad-lighting unavailable (WebGL2 required); direct renderer fallback');
  if (typeof window !== 'undefined') window.__F030_LIGHTING__ = { pipeline: !!pipeline, mood };
  new RGBELoader().load(`${PBR_BASE}aincrad_sky_1k.hdr`, hdr => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      scene.environmentIntensity = 0.6; hdr.dispose(); pmrem.dispose();
    } catch { hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = hdr; }
  }, undefined, () => {});
  return { pipeline, sun, hemi };
}

export function makeNameSprite(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,16,24,0.62)'; g.beginPath(); g.roundRect(18, 10, 220, 44, 12); g.fill();
  g.strokeStyle = 'rgba(127,212,193,0.85)'; g.stroke();
  g.fillStyle = '#eef6f2'; g.font = '600 25px "Noto Serif TC", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(2.6, 0.65, 1); sp.position.y = 2.65; return sp;
}
export class WorldEngine {
  constructor(canvas, data, ui) {
    this.data = data; this.ui = ui; this.quality = 'balanced';
    this.renderer = createRenderer(canvas, this.quality);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.3, 900);
    const { pipeline } = setupLighting(this.scene, this.renderer, this.camera, data);
    this.pipeline = pipeline;
    buildGround(this.scene, data); buildTown(this.scene, data); buildNature(this.scene, data);
    this.audio = new WorldAudio(data);
    const saved = loadState();
    this.state = Object.assign({ col: 5000, exp: 0, potions: 3, questStep: 0, flags: {}, hp: data.playerHp, bossCleared: false }, saved);
    this.player = makeFigure(0x22262e, 1); this.player.position.set(0, 0, 18); this.scene.add(this.player);
    loadSharedModel('player_swordsman.glb', 1.78).then(m => { if (m) { this.player.children.forEach(c => c.visible = false); this.player.add(m); } });
    // also connect shared glb-rig-loader manifest check (zero duplicate binaries)
    this.ally = makeFigure(0x8a3324, 1); this.ally.position.set(3, 0, 20); this.scene.add(this.ally);
    this.npcs = data.npcs.map(n => {
      const mesh = makeFigure(n.color, 1); mesh.position.set(n.pos[0], 0, n.pos[1]); this.scene.add(mesh);
      loadSharedModel(n.id === 'bruno' ? 'npc_blacksmith.glb' : 'npc_argo.glb', 1.72)
        .then(m => { if (m) { mesh.children.forEach(c => c.visible = false); mesh.add(m); } });
      mesh.add(makeNameSprite(n.name)); // flagship: floating NPC nameplate [Original]
      return { def: n, mesh, talkIdx: 0 };
    });
    this.monsters = data.monsters.map(m => {
      const mesh = makeMonster(m); mesh.position.set(m.pos[0], 0, m.pos[1]); this.scene.add(mesh);
      return { def: m, mesh, hp: m.hp, alive: true, atkCd: 0, respawn: 0 };
    });
    this.keys = {}; this.yaw = Math.PI; this.pitch = 0.32; this.overview = false;
    this.touchMove = { x: 0, y: 0 }; this.atkCd = 0; this.skillCd = 0; this.running = false;
    this.fps = 0; this.frames = 0; this.fpsT = performance.now(); this.last = performance.now();
    this.bindInput(canvas);
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; });
    if (data.weather === 'rain') this.makeRain();
    this.updateHud();
  }
  makeRain() {
    const N = 1600, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 120; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = (Math.random() - 0.5) * 120; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbfe0f2, size: 0.14, transparent: true, opacity: 0.65 }));
    this.scene.add(this.rain);
  }
  bindInput(canvas) {
    addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'KeyV') this.overview = !this.overview;
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'KeyJ') this.attack(false);
      if (e.code === 'KeyK') this.attack(true);
      if (e.code === 'KeyQ') this.switchAlly();
      if (e.code === 'KeyB') this.buyPotion();
      if (e.code === 'KeyR') this.usePotion();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; this.audio.ensure(); });
    addEventListener('pointermove', e => {
      if (!drag) return;
      this.yaw -= (e.clientX - drag.x) * 0.005;
      this.pitch = Math.max(0.05, Math.min(1.2, this.pitch + (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('dblclick', () => canvas.requestPointerLock?.());
    document.addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas) {
        this.yaw -= e.movementX * 0.003;
        this.pitch = Math.max(0.05, Math.min(1.2, this.pitch + e.movementY * 0.003));
      }
    });
  }
  setTouchMove(x, y) { this.touchMove = { x, y }; }
  setQuality(q) {
    this.quality = q;
    const pr = q === 'cinema' ? Math.min(devicePixelRatio, 2) : q === 'balanced' ? Math.min(devicePixelRatio, 1.5) : 1;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = q !== 'eco';
    this.scene.traverse(n => { if (n.material) n.material.needsUpdate = true; });
  }
  persist() { saveState(this.state); }
  zoneAt(p) {
    let best = this.data.zones[0], bd = 1e9;
    for (const z of this.data.zones) { const d = Math.hypot(p.x - z.pos[0], p.z - z.pos[1]); if (d < bd) { bd = d; best = z; } }
    return best;
  }
  questStep() { return this.data.quest.steps[this.state.questStep] || null; }
  advanceQuest() {
    const step = this.questStep(); if (!step) return;
    if (step.flag) this.state.flags[step.flag] = true;
    this.state.questStep++;
    this.audio.sfx('quest');
    if (!this.questStep()) { this.state.col += this.data.quest.rewardCol; this.ui.toast(`任務鏈完成 +${this.data.quest.rewardCol} Col【原創】`); }
    this.persist(); this.updateHud();
  }
  nearestNpc() {
    let best = null, bd = 6;
    for (const n of this.npcs) { const d = this.player.position.distanceTo(n.mesh.position); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  interact() {
    this.audio.ensure();
    const step = this.questStep();
    const npc = this.nearestNpc();
    if (npc) {
      const line = npc.def.lines[npc.talkIdx++ % npc.def.lines.length];
      this.ui.dialogue(`${npc.def.nameZh}（${npc.def.roleZh}）`, `${line}\n〔知識邊界〕${npc.def.boundary}`);
      this.audio.motif(false);
      if (step && step.type === 'npc' && step.target === npc.def.id) this.advanceQuest();
      return;
    }
    const zone = this.zoneAt(this.player.position);
    if (step && step.type === 'zone' && step.target === zone.id) { this.ui.toast(`抵達 ${zone.nameZh}`); this.advanceQuest(); return; }
    if (zone.id === this.data.zones[this.data.zones.length - 1].id) { location.href = 'boss.html'; return; }
    this.ui.toast(`${zone.nameZh} — ${zone.tag}`);
  }
  buyPotion() {
    const npc = this.nearestNpc();
    if (!npc) { this.ui.toast('靠近 NPC 才能購買藥水'); return; }
    if (this.state.col < this.data.potionCol) { this.ui.toast('Col 不足'); return; }
    this.state.col -= this.data.potionCol; this.state.potions++;
    this.ui.toast(`購買回復藥水 -${this.data.potionCol} Col（緩慢回復）`); this.persist(); this.updateHud();
  }
  usePotion() {
    if (this.state.potions <= 0) { this.ui.toast('藥水不足'); return; }
    this.state.potions--; this.state.hp = Math.min(this.data.playerHp, this.state.hp + this.data.playerHp * 0.35);
    this.audio.sfx('crystal'); this.persist(); this.updateHud();
  }
  switchAlly() {
    this.ally.position.copy(this.player.position).add(new THREE.Vector3(Math.sin(this.yaw) * 3, 0, Math.cos(this.yaw) * 3));
    this.ui.toast('Switch！隊友接替前線'); this.audio.sfx('skill');
  }
  attack(isSkill) {
    this.audio.ensure();
    const now = performance.now();
    if (isSkill ? now < this.skillCd : now < this.atkCd) return;
    const skill = this.data.skills[0];
    const totalMs = isSkill ? skill.preMs + skill.postMs : 420;
    if (isSkill) this.skillCd = now + totalMs + 900; else this.atkCd = now + 420;
    this.audio.sfx(isSkill ? 'skill' : 'swing');
    this.player.rotation.y = this.yaw + Math.PI;
    const hits = isSkill ? skill.hits : [1.0];
    hits.forEach((mult, i) => setTimeout(() => this.dealHit(mult, isSkill), (isSkill ? skill.preMs : 140) + i * 180));
    this.ui.toast(isSkill ? `${skill.nameZh}（前搖${skill.preMs}ms/硬直${skill.postMs}ms）` : '普通攻擊');
  }
  dealHit(mult, isSkill) {
    let best = null, bd = 5.2;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = this.player.position.distanceTo(m.mesh.position);
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) return;
    const dmg = Math.round((isSkill ? 1500 : 950) * mult * (0.9 + Math.random() * 0.2));
    best.hp -= dmg; this.audio.sfx('hit');
    this.ui.damage(best.mesh.position, dmg);
    best.mesh.position.x += Math.sin(this.yaw) * 0.4; best.mesh.position.z += Math.cos(this.yaw) * 0.4;
    if (best.hp <= 0) {
      best.alive = false; best.respawn = performance.now() + 20000; best.mesh.visible = false;
      this.state.exp += best.def.exp; this.state.col += best.def.col;
      this.audio.sfx('shatter');
      this.ui.toast(`擊破 ${best.def.nameZh} +${best.def.exp} EXP +${best.def.col} Col`);
      this.persist();
    }
    this.updateHud();
  }
  updateHud() {
    const step = this.questStep();
    this.ui.hud({
      hp: Math.max(0, Math.round(this.state.hp)), hpMax: this.data.playerHp,
      col: this.state.col, exp: this.state.exp, potions: this.state.potions,
      zone: this.zoneAt(this.player.position).nameZh,
      quest: step ? `${this.data.quest.titleZh}：${step.textZh}` : `${this.data.quest.titleZh}：完成`,
      flags: Object.keys(this.state.flags).filter(k => this.state.flags[k]),
      fps: this.fps,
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
    const speed = (this.keys.ShiftLeft || this.keys.ShiftRight) ? 17 : 8.5;
    const f = (this.keys.KeyW ? 1 : 0) - (this.keys.KeyS ? 1 : 0) - this.touchMove.y;
    const s = (this.keys.KeyD ? 1 : 0) - (this.keys.KeyA ? 1 : 0) + this.touchMove.x;
    if (f || s) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.player.position.x += (sin * f + cos * s) * speed * dt;
      this.player.position.z += (cos * f - sin * s) * speed * dt;
      this.player.rotation.y = Math.atan2(sin * f + cos * s, cos * f - sin * s);
      const d = Math.hypot(this.player.position.x, this.player.position.z);
      if (d > 215) { this.player.position.multiplyScalar(215 / d); this.player.position.y = 0; }
    }
    // ally follows
    const ap = this.ally.position, pp = this.player.position;
    const ad = ap.distanceTo(pp);
    if (ad > 4) { ap.lerp(new THREE.Vector3(pp.x - Math.sin(this.yaw) * 3, 0, pp.z - Math.cos(this.yaw) * 3), Math.min(1, dt * 2.2)); }
    this.ally.lookAt(pp.x, 0, pp.z);
    // NPC idle + face player
    for (const n of this.npcs) { n.mesh.position.y = Math.sin(now / 700 + n.mesh.position.x) * 0.04; n.mesh.lookAt(pp.x, 0, pp.z); }
    // monsters
    for (const m of this.monsters) {
      if (!m.alive) { if (now > m.respawn) { m.alive = true; m.hp = m.def.hp; m.mesh.visible = true; m.mesh.position.set(m.def.pos[0], 0, m.def.pos[1]); } continue; }
      const d = m.mesh.position.distanceTo(pp);
      m.mesh.lookAt(pp.x, 0, pp.z);
      if (d < 26 && d > 2.4) {
        const dir = pp.clone().sub(m.mesh.position).normalize();
        m.mesh.position.addScaledVector(dir, dt * 3.4);
      } else if (d <= 2.6 && now > m.atkCd) {
        m.atkCd = now + 1600;
        const dmg = Math.round(this.data.playerHp * m.def.atkPct);
        this.state.hp -= dmg; this.audio.sfx('hurt'); this.ui.damage(pp, -dmg);
        if (this.state.hp <= 0) {
          this.state.hp = this.data.playerHp; this.player.position.set(0, 0, 18);
          this.ui.toast('HP 歸零 — 在轉移門廣場醒來（demo 復活）');
        }
        this.persist(); this.updateHud();
      }
    }
    if (this.rain) {
      this.rain.position.set(pp.x, 0, pp.z);
      const pos = this.rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 22; if (y < 0) y = 40; pos.setY(i, y); }
      pos.needsUpdate = true;
    }
    // quest zone auto-check hint
    const step = this.questStep();
    if (step && step.type === 'zone' && this.zoneAt(pp).id === step.target) {
      const z = this.data.zones.find(z => z.id === step.target);
      if (Math.hypot(pp.x - z.pos[0], pp.z - z.pos[1]) < 12) this.advanceQuest();
    }
    // camera
    if (this.overview) {
      this.camera.position.set(pp.x, 120, pp.z + 60); this.camera.lookAt(pp.x, 0, pp.z);
    } else {
      const dist = 13, h = 3 + this.pitch * 12;
      this.camera.position.set(pp.x - Math.sin(this.yaw) * dist, h, pp.z - Math.cos(this.yaw) * dist);
      this.camera.lookAt(pp.x, 2.2, pp.z);
    }
  }
}
