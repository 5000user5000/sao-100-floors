/**
 * Floor 27 field combat — combattable monsters across the free-roam 3D zones,
 * using ONLY shared monster models whose manifest floors_usable covers 027.
 *
 * Verified against docs/shared/models/manifest.json:
 *   monster_armored_cave_spider        001-099  → 霧棲蛙 Mist-Dwelling Frog (Lv.40)
 *   monster_reedshade_wolf (+_low LOD) 001-075  → 溪鱗蜥 Creek-Scale Lizard (Lv.41)
 *   monster_canyon_wyvern              020-100  → 針葉林梟 Pine Slope Owl (Lv.42)
 *   monster_ancient_gargoyle           001-100  → 黑岩採掘傀儡 / 霧源守衛構裝
 *   monster_living_heavy_knight        010-100  → 熱氣閥守衛構裝 (Lv.44)
 *   monster_labyrinth_skeleton_swordsman 001-099 → spare construct variant
 * Never used (Floor 24 exclusive, floors_usable ["024"]):
 *   monster_crab, monster_perch, monster_lockguard, monster_goblin.
 *
 * S43 ground attack telegraphing: every damaging attack shows a ground decal
 * (circle / sector / line) during its windup; the fill expands with progress and
 * damage resolves only when the windup ends, using the same area for the hit test.
 * If ctx provides the shared S43 module (createGroundWarn) it is used; otherwise
 * an equivalent built-in decal (border + expanding fill) is drawn.
 */

import { t } from "./i18n.js";
import { groundY, emitEvent, playSfx, readPosition } from "./breath-system.js";

export const FLOOR27_ALLOWED_MONSTER_MODELS = Object.freeze({
  monster_armored_cave_spider: { path: "../../shared/models/monsters/monster_armored_cave_spider.glb", floors: "001-099", height: 1.9 },
  monster_reedshade_wolf: { path: "../../shared/models/monsters/monster_reedshade_wolf.glb", lowPath: "../../shared/models/monsters/monster_reedshade_wolf_low.glb", floors: "001-075", height: 1.4 },
  monster_canyon_wyvern: { path: "../../shared/models/monsters/monster_canyon_wyvern.glb", floors: "020-100", height: 4.2 },
  monster_ancient_gargoyle: { path: "../../shared/models/monsters/monster_ancient_gargoyle.glb", floors: "001-100", height: 2.8 },
  monster_living_heavy_knight: { path: "../../shared/models/monsters/monster_living_heavy_knight.glb", floors: "010-100", height: 2.35 },
  monster_labyrinth_skeleton_swordsman: { path: "../../shared/models/monsters/monster_labyrinth_skeleton_swordsman.glb", floors: "001-099", height: 1.82 },
  monster_wasteland_dire_wolf: { path: "../../shared/models/monsters/monster_wasteland_dire_wolf.glb", floors: "001-090", height: 1.45 },
  monster_maneater_flytrap: { path: "../../shared/models/monsters/monster_maneater_flytrap.glb", floors: "001-075", height: 2.4 },
});

export const FLOOR24_EXCLUSIVE_MODELS = Object.freeze(["monster_crab", "monster_perch", "monster_lockguard", "monster_goblin", "hero_yuuki", "arms_yuuki"]);

export function isFloor27ModelAllowed(id) {
  return Object.prototype.hasOwnProperty.call(FLOOR27_ALLOWED_MONSTER_MODELS, id);
}

/** Lore species → shared model mapping (visual stand-ins from the shared library). */
export const MONSTER_SPECIES = Object.freeze({
  mistFrog: { id: "mistFrog", nameKey: "monster.mistFrog", level: 40, model: "monster_armored_cave_spider", hp: 2600, damage: 0.08, speed: 3.2, aggro: 11, sense: "heat", attack: "hop", shape: "circle", radius: 2.6, windup: 0.9, cooldown: 2.4, respawn: 180, scale: 0.9, color: 0x6f8f7a },
  creekLizard: { id: "creekLizard", nameKey: "monster.creekLizard", level: 41, model: "monster_reedshade_wolf", hp: 3100, damage: 0.1, speed: 4.0, aggro: 12, sense: "sight", attack: "bite", shape: "sector", radius: 3.0, halfAngle: 0.8, windup: 0.85, cooldown: 2.2, respawn: 210, scale: 1.1, color: 0x5f7f8a },
  pineOwl: { id: "pineOwl", nameKey: "monster.pineOwl", level: 42, model: "monster_canyon_wyvern", hp: 3400, damage: 0.11, speed: 4.6, aggro: 13, sense: "vibration", attack: "swoop", shape: "sector", radius: 4.2, halfAngle: 0.6, windup: 1.0, cooldown: 2.6, respawn: 240, scale: 0.55, color: 0x6a5a48 },
  miningGolem: { id: "miningGolem", nameKey: "monster.miningGolem", level: 43, model: "monster_ancient_gargoyle", hp: 5200, damage: 0.14, speed: 2.4, aggro: 10, sense: "vibration", attack: "slam", shape: "circle", radius: 3.8, windup: 1.2, cooldown: 3.0, respawn: 360, scale: 1.0, color: 0x3c3f46 },
  mistGuardian: { id: "mistGuardian", nameKey: "monster.mistGuardian", level: 44, model: "monster_ancient_gargoyle", hp: 9000, damage: 0.18, speed: 3.0, aggro: 30, sense: "vibration", attack: "slam", shape: "circle", radius: 4.6, windup: 1.2, cooldown: 2.8, respawn: 900, elite: true, scale: 1.25, color: 0x4a5060 },
  valveGuardian: { id: "valveGuardian", nameKey: "monster.valveGuardian", level: 44, model: "monster_living_heavy_knight", hp: 7600, damage: 0.16, speed: 2.8, aggro: 12, sense: "sight", attack: "thrust", shape: "line", length: 6.5, width: 1.8, windup: 1.0, cooldown: 2.6, respawn: 600, scale: 1.0, color: 0x5a5048 },
});

export const DEFAULT_SPAWNS = Object.freeze([
  { species: "mistFrog", zone: "shoal", x: -10, z: -6 }, { species: "mistFrog", zone: "shoal", x: 8, z: -16 },
  { species: "mistFrog", zone: "shoal", x: 14, z: 0 }, { species: "mistFrog", zone: "shoal", x: -16, z: -22 },
  { species: "creekLizard", zone: "shoal", x: 4, z: -26 }, { species: "creekLizard", zone: "shoal", x: -4, z: 6 },
  { species: "creekLizard", zone: "silver", x: 50, z: -66 }, { species: "creekLizard", zone: "silver", x: 66, z: -80 },
  { species: "pineOwl", zone: "pine", x: -56, z: -54 }, { species: "pineOwl", zone: "pine", x: -70, z: -70 },
  { species: "pineOwl", zone: "pine", x: -50, z: -76 },
  { species: "miningGolem", zone: "blackrock", x: -34, z: -136 }, { species: "miningGolem", zone: "blackrock", x: -20, z: -150 },
  { species: "miningGolem", zone: "blackrock", x: -38, z: -152 },
  { species: "mistGuardian", zone: "corridor", x: -8, z: -238, dormant: false },
  { species: "valveGuardian", zone: "corridor", x: 6, z: -262 }, { species: "valveGuardian", zone: "corridor", x: -6, z: -270 },
]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------
// S43 telegraph
// ---------------------------------------------------------------------------

/** Pure hit test identical in extent to the drawn decal. facing: 0 → +z, π/2 → +x. */
export function coversArea(area, x, z) {
  const dx = x - area.x, dz = z - area.z;
  if (area.length != null) {
    const fx = Math.sin(area.facing || 0), fz = Math.cos(area.facing || 0);
    const along = dx * fx + dz * fz;
    const side = dx * fz - dz * fx;
    return along >= 0 && along <= area.length && Math.abs(side) <= area.width / 2;
  }
  const d = Math.hypot(dx, dz);
  if (d > area.radius) return false;
  if (area.halfAngle != null && area.halfAngle < Math.PI) {
    if (d < 1e-6) return true;
    const ang = Math.atan2(dx, dz);
    let diff = ang - (area.facing || 0);
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return Math.abs(diff) <= area.halfAngle;
  }
  return true;
}

class BuiltinTelegraph {
  constructor(T, scene, opts = {}) {
    this.T = T;
    this.scene = scene;
    this.color = opts.color ?? 0xff3b2f;
    this.lift = opts.lift ?? 0.05;
    this.group = null;
    this.fill = null;
    this.border = null;
    this.area = null;
    this.shape = null;
    this.p = 0;
    this.state = "hidden";
    this.fade = 0;
    if (T && scene) this.group = new T.Group();
    if (this.group) { this.group.name = "s43-telegraph"; this.group.visible = false; scene.add(this.group); }
  }

  _build(shape) {
    const T = this.T;
    if (!this.group) return;
    if (this.shape === shape) return;
    while (this.group.children.length) {
      const c = this.group.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    const side = T.DoubleSide;
    const borderMat = () => new T.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.98, depthWrite: false, side });
    const fillMat = () => new T.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.52, depthWrite: false, side });
    if (shape === "line") {
      const b = new T.Mesh(new T.PlaneGeometry(1, 1), borderMat());
      const f = new T.Mesh(new T.PlaneGeometry(1, 1), fillMat());
      b.rotation.x = -Math.PI / 2; f.rotation.x = -Math.PI / 2;
      b.position.z = 0.5; f.position.z = 0.5;
      f.position.y = 0.005;
      this.border = b; this.fill = f;
    } else {
      const theta = shape === "sector" ? 1 : Math.PI * 2;
      const b = new T.Mesh(new T.RingGeometry(0.94, 1.0, 48, 1, 0, theta), borderMat());
      const f = new T.Mesh(new T.CircleGeometry(1.0, 48, 0, theta), fillMat());
      b.rotation.x = -Math.PI / 2; f.rotation.x = -Math.PI / 2;
      f.position.y = 0.005;
      this.border = b; this.fill = f;
    }
    this.group.add(this.border, this.fill);
    this.shape = shape;
  }

  show(area) {
    this.area = Object.assign({}, area);
    const shape = area.length != null ? "line" : (area.halfAngle != null && area.halfAngle < Math.PI ? "sector" : "circle");
    this._build(shape);
    this.p = 0;
    this.state = "charging";
    this.fade = 0;
    this._place();
    if (this.group) this.group.visible = true;
    this._apply();
  }

  _place() {
    if (!this.group || !this.area) return;
    const a = this.area;
    this.group.position.set(a.x, (a.y || 0) + this.lift, a.z);
    const facing = a.facing || 0;
    if (this.shape === "line") this.group.rotation.y = facing;
    else if (this.shape === "sector") this.group.rotation.y = facing + this.area.halfAngle - Math.PI / 2 + Math.PI / 2 - this.area.halfAngle + 0, this.group.rotation.y = facing - Math.PI / 2 + this.area.halfAngle;
    else this.group.rotation.y = 0;
    if (this.shape === "line") {
      this.border.scale.set(a.width, a.length, 1);
    } else {
      this.border.scale.set(a.radius, a.radius, a.radius);
    }
  }

  follow(p) { if (this.area) { Object.assign(this.area, p); this._place(); } }

  progress(p) { this.p = clamp(p, 0, 1); this._apply(); }

  _apply() {
    if (!this.fill || !this.area) return;
    const a = this.area;
    const k = Math.max(0.02, this.p);
    if (this.shape === "line") {
      this.fill.scale.set(a.width * 0.96, a.length * k, 1);
      this.fill.position.z = (a.length * k) / 2;
    } else {
      this.fill.scale.set(a.radius * k, a.radius * k, a.radius * k);
    }
  }

  land() { this.state = "land"; this.fade = 0.25; this.progress(1); if (this.fill) this.fill.material.opacity = 0.8; }
  cancel() { this.state = "cancel"; this.fade = 0.2; }
  hide() { this.state = "hidden"; if (this.group) this.group.visible = false; }
  covers(x, z) { return this.area ? coversArea(this.area, x, z) : false; }

  update(dt) {
    if (this.state === "land" || this.state === "cancel") {
      this.fade -= dt;
      if (this.group) {
        const o = clamp(this.fade / 0.25, 0, 1);
        if (this.border) this.border.material.opacity = 0.9 * o;
        if (this.fill) this.fill.material.opacity = (this.state === "land" ? 0.8 : 0.38) * o;
      }
      if (this.fade <= 0) this.hide();
    } else if (this.state === "charging" && this.border) {
      this.border.material.opacity = 0.7 + 0.3 * Math.abs(Math.sin(this.p * Math.PI * 3));
    }
  }

  dispose() {
    if (this.group && this.scene) {
      this.scene.remove(this.group);
      this.group.traverse((c) => { c.geometry?.dispose?.(); c.material?.dispose?.(); });
    }
  }
}

/** Create an S43 telegraph. Uses ctx.createGroundWarn / ctx.groundWarnFactory when supplied. */
export function createTelegraph(ctx, opts = {}) {
  const T = ctx && ctx.THREE;
  const factory = ctx && (ctx.createGroundWarn || ctx.groundWarnFactory);
  if (typeof factory === "function" && T && ctx.scene) {
    try {
      const w = factory({ THREE: T, scene: ctx.scene, color: opts.color, calm: !!ctx.reducedMotion });
      if (w && typeof w.show === "function") {
        if (typeof w.covers !== "function") w.covers = (x, z) => false;
        w.s43 = "shared";
        const origCovers = w.covers.bind(w);
        let lastArea = null;
        const origShow = w.show.bind(w);
        w.show = (area) => { lastArea = Object.assign({}, area); return origShow(area); };
        w.covers = (x, z) => (lastArea ? coversArea(lastArea, x, z) : origCovers(x, z));
        return w;
      }
    } catch (e) { console.error("[floor027] shared S43 telegraph unavailable, using built-in", e); }
  }
  const b = new BuiltinTelegraph(T, ctx && ctx.scene, opts);
  b.s43 = "builtin";
  return b;
}

// ---------------------------------------------------------------------------
// Combat system
// ---------------------------------------------------------------------------

export class CombatSystem {
  constructor(ctx = {}, breath, hooks = {}) {
    this.ctx = ctx;
    this.breath = breath;
    this.hooks = hooks;
    this.THREE = ctx.THREE || null;
    this.scene = ctx.scene || null;
    this.root = null;
    this.monsters = [];
    this.floaters = [];
    this.events = [];
    this.nextId = 1;
    this.player = {
      hp: Number(ctx.playerMaxHp) || 7630,
      maxHp: Number(ctx.playerMaxHp) || 7630,
      attackCd: 0, skillCd: 0, dodgeCd: 0, iframe: 0, recovery: 0, parry: 0, parryCd: 0,
      attack: Number(ctx.playerAttack) || 420, down: false,
    };
    this.hitstop = 0;
    this.hitstopCount = 0;
    this.kills = {};
    this.time = 0;
    this.enabled = ctx.fieldCombat !== false;
    this.loadedModels = {};
  }

  async init() {
    if (this.THREE && this.scene) {
      this.root = new this.THREE.Group();
      this.root.name = "floor27-content-monsters";
      this.scene.add(this.root);
    }
    const spawns = Array.isArray(this.ctx.monsterSpawns) ? this.ctx.monsterSpawns : DEFAULT_SPAWNS;
    for (const s of spawns) this.spawn(s.species, s);
    return this;
  }

  _push(type, payload) {
    const e = Object.assign({ type }, payload || {});
    this.events.push(e);
    emitEvent(this.ctx, "combat:" + type, e);
  }

  spawn(speciesId, at = {}) {
    const sp = MONSTER_SPECIES[speciesId];
    if (!sp) return null;
    if (!isFloor27ModelAllowed(sp.model)) throw new Error("Model not allowed on Floor 27: " + sp.model);
    const m = {
      uid: "m" + this.nextId++,
      species: speciesId,
      def: sp,
      model: sp.model,
      name: t(sp.nameKey),
      level: sp.level,
      zone: at.zone || null,
      home: { x: at.x || 0, z: at.z || 0 },
      pos: { x: at.x || 0, y: 0, z: at.z || 0 },
      yaw: Math.random() * Math.PI * 2,
      hp: sp.hp, maxHp: sp.hp,
      state: at.dormant ? "dormant" : "patrol",
      timer: 0, cd: 0, respawn: 0, stagger: 0,
      patrolT: Math.random() * 5,
      temporary: !!at.temporary,
      telegraph: null,
      attackArea: null,
      group: null, body: null, hpBar: null,
      hitFlash: 0,
      summoned: !!at.summoned,
    };
    this.monsters.push(m);
    if (this.root) this._buildMonster(m);
    this._loadModel(m);
    return m;
  }

  _buildMonster(m) {
    const T = this.THREE;
    const g = new T.Group();
    g.name = "monster-" + m.uid + "-" + m.model;
    const body = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: m.def.color, roughness: 0.75, metalness: m.def.elite ? 0.35 : 0.1 });
    const s = m.def.scale;
    if (m.species === "mistFrog") {
      const b = new T.Mesh(new T.SphereGeometry(0.7 * s, 12, 8), mat); b.scale.y = 0.65; b.position.y = 0.45 * s;
      body.add(b);
    } else if (m.species === "pineOwl") {
      const b = new T.Mesh(new T.SphereGeometry(0.6 * s * 1.6, 12, 8), mat); b.position.y = 1.6;
      const wingL = new T.Mesh(new T.BoxGeometry(2.2, 0.08, 0.7), mat); wingL.position.set(-1.2, 1.7, 0);
      const wingR = wingL.clone(); wingR.position.x = 1.2;
      body.add(b, wingL, wingR);
      m.wings = [wingL, wingR];
    } else {
      const b = new T.Mesh(new T.CapsuleGeometry(0.45 * s, 0.9 * s, 4, 8), mat); b.position.y = 0.9 * s;
      const head = new T.Mesh(new T.BoxGeometry(0.5 * s, 0.45 * s, 0.6 * s), mat); head.position.set(0, 1.6 * s, 0.25 * s);
      body.add(b, head);
    }
    body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(body);
    m.body = body;
    const barBg = new T.Mesh(new T.PlaneGeometry(1.4, 0.12), new T.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.7, depthWrite: false }));
    const bar = new T.Mesh(new T.PlaneGeometry(1.36, 0.08), new T.MeshBasicMaterial({ color: m.def.elite ? 0xffae52 : 0xff4747, depthWrite: false }));
    bar.position.z = 0.001;
    barBg.add(bar);
    barBg.position.y = 2.6 * s + (m.species === "pineOwl" ? 0.6 : 0);
    g.add(barBg);
    m.hpBar = bar;
    m.hpBarBg = barBg;
    g.position.set(m.pos.x, groundY(this.ctx, m.pos.x, m.pos.z), m.pos.z);
    this.root.add(g);
    m.group = g;
    m.telegraph = createTelegraph(this.ctx, { color: m.def.elite ? 0xff8a2a : 0xff3b2f });
  }

  async _loadModel(m) {
    const loader = this.ctx.loadModel || this.ctx.modelLoader?.load || this.ctx.loadGLB;
    if (typeof loader !== "function" || !m.group) return;
    const info = FLOOR27_ALLOWED_MONSTER_MODELS[m.model];
    try {
      const res = await loader.call(this.ctx.modelLoader || this.ctx, m.model, info.path);
      const obj = res && (res.scene || res.object || res);
      if (obj && obj.isObject3D) {
        if (m.body) m.body.visible = false;
        obj.name = "model-" + m.model;
        obj.updateWorldMatrix(true, true);
        const box = new this.THREE.Box3().setFromObject(obj);
        if (!box.isEmpty()) obj.position.y -= box.min.y;
        m.group.add(obj);
        m.modelLoaded = m.model;
        this.loadedModels[m.model] = (this.loadedModels[m.model] || 0) + 1;
      }
    } catch (e) { console.error("[floor027] monster model load failed", m.model, e); }
  }

  playerPos() {
    const p = (this.hooks.getPlayer && this.hooks.getPlayer()) || this.ctx.player;
    return readPosition(p) || this.breath.playerPos;
  }

  // -------------------------------------------------------------- disturbance
  onDisturbance() {
    const wall = this.breath.getZone("mistwall") || { x: 0, z: -196 };
    const live = this.monsters.filter((m) => m.species === "mistGuardian" && m.summoned && m.state !== "dead").length;
    for (let i = live; i < 2; i++) {
      this.spawn("mistGuardian", { x: wall.x + (i === 0 ? -6 : 6), z: wall.z + 4, zone: "mistwall", summoned: true, temporary: true });
    }
    this._push("disturbanceSpawn", { text: t("combat.disturbanceSpawn") });
    playSfx(this.ctx, "boss");
  }

  spawnAggro(zone) {
    const z = this.breath.getZone(zone);
    if (!z) return;
    const sp = zone === "pine" ? "pineOwl" : "mistFrog";
    const m = this.spawn(sp, { x: z.x + 6, z: z.z + 6, zone, temporary: true });
    if (m) m.state = "chase";
  }

  // -------------------------------------------------------------- player actions
  _candidates(range, arc = Math.PI) {
    const p = this.playerPos();
    const facing = this.hooks.getFacing ? this.hooks.getFacing() : null;
    return this.monsters.filter((m) => {
      if (m.state === "dead" || m.state === "dormant") return false;
      const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
      if (d > range) return false;
      if (facing != null && d > 0.5) {
        let diff = Math.atan2(m.pos.x - p.x, m.pos.z - p.z) - facing;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (Math.abs(diff) > arc) return false;
      }
      return true;
    }).sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z));
  }

  _inSafeZone() { return !!(this.breath.zone && this.breath.zone.safe); }

  playerAttack(opts = {}) {
    const P = this.player;
    if (P.down || P.attackCd > 0 || P.recovery > 0 || this._inSafeZone()) return { hit: false, reason: this._inSafeZone() ? "safe" : "cooldown" };
    P.attackCd = 0.5;
    playSfx(this.ctx, "swing");
    const targets = opts.targetId ? this.monsters.filter((m) => m.uid === opts.targetId && m.state !== "dead") : this._candidates(opts.range || 3.2, Math.PI * 0.6);
    const m = targets[0];
    this.breath.addVibration(3, "combat");
    if (!m) return { hit: false };
    const dmg = Math.round(P.attack * (opts.mult || 1) * (0.9 + Math.random() * 0.2));
    this.damageMonster(m, dmg, "player");
    return { hit: true, target: m.uid, damage: dmg };
  }

  playerSkill(opts = {}) {
    const P = this.player;
    if (P.down || P.skillCd > 0 || P.recovery > 0 || this._inSafeZone()) return { hit: false };
    P.skillCd = 3.0;
    P.recovery = Math.max(0.4, Number(opts.recovery) || 0.6); // sword skill post-motion ≥ 0.4 s
    playSfx(this.ctx, "swing");
    this.breath.addVibration(6, "combat");
    const targets = this._candidates(opts.range || 4.5, Math.PI * 0.75).slice(0, 3);
    let total = 0;
    for (const m of targets) {
      const dmg = Math.round(P.attack * 1.75);
      total += dmg;
      this.damageMonster(m, dmg, "player", true);
    }
    return { hit: targets.length > 0, targets: targets.map((m) => m.uid), damage: total };
  }

  playerDodge() {
    const P = this.player;
    if (P.dodgeCd > 0 || P.down) return false;
    P.iframe = 0.3;
    P.dodgeCd = 0.8;
    playSfx(this.ctx, "dodge");
    return true;
  }

  playerParry() {
    const P = this.player;
    if (P.parryCd > 0 || P.down) return false;
    P.parry = 0.18;
    P.parryCd = 0.6;
    return true;
  }

  damageMonster(m, dmg, source = "player", skill = false) {
    if (!m || m.state === "dead") return 0;
    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlash = 0.12;
    if (m.state === "patrol" || m.state === "idle") m.state = "chase";
    this.hitstop = skill ? 0.065 : 0.06;
    this.hitstopCount++;
    this._float(m.pos, String(dmg), skill ? 0xffd27a : 0xffffff);
    playSfx(this.ctx, "hit");
    this._push("hit", { target: m.uid, species: m.species, damage: dmg, source, heavy: !!skill, position: { x: m.pos.x, y: (m.pos.y || 0) + 1.2, z: m.pos.z }, text: t("combat.hit", { monster: t(m.def.nameKey), dmg }) });
    if (skill && m.state !== "windup") { m.stagger = 0.8; m.state = "stagger"; }
    if (m.hp <= 0) this._kill(m, source);
    return dmg;
  }

  _kill(m, source) {
    m.state = "dead";
    m.respawn = m.def.respawn;
    if (m.telegraph) m.telegraph.cancel();
    this.kills[m.species] = (this.kills[m.species] || 0) + 1;
    this._push("kill", { target: m.uid, species: m.species, source, position: { x: m.pos.x, y: (m.pos.y || 0) + 1.1, z: m.pos.z }, exp: 180 + m.level * 12, col: 40 + m.level * 3, text: t("combat.defeated", { monster: t(m.def.nameKey) }) });
    if (this.hooks.onKill) this.hooks.onKill(m.species, m);
    if (m.group) m.group.visible = false;
  }

  _float(pos, text, color) {
    this.floaters.push({ x: pos.x, y: 2.2, z: pos.z, text, color, life: 0.9 });
    if (typeof this.ctx.onFloatingText === "function") {
      try { this.ctx.onFloatingText({ position: { x: pos.x, y: 2.2, z: pos.z }, text, color }); } catch (e) { console.error("[floor027] onFloatingText failed", e); }
    }
  }

  hurtPlayer(dmg, source) {
    const P = this.player;
    if (P.down) return 0;
    if (P.iframe > 0) { this._push("dodged", { text: t("combat.dodged") }); return 0; }
    if (P.parry > 0) {
      P.parry = 0;
      playSfx(this.ctx, "parry");
      if (source && source.stagger !== undefined) { source.stagger = 1.5; source.state = "stagger"; if (source.telegraph) source.telegraph.cancel(); }
      this._push("parried", { text: t("combat.parried") });
      return 0;
    }
    P.hp = Math.max(0, P.hp - dmg);
    this._float(this.playerPos(), "-" + Math.round(dmg), 0xff4747);
    this._push("playerHurt", { damage: Math.round(dmg), source: source && source.uid, text: t("combat.playerHurt", { dmg: Math.round(dmg) }) });
    if (typeof this.ctx.onPlayerDamage === "function") { try { this.ctx.onPlayerDamage(dmg, source && source.species); } catch (e) { console.error("[floor027] onPlayerDamage failed", e); } }
    if (P.hp <= 0) {
      P.down = true;
      this._push("playerDown", { text: t("combat.playerDown") });
      if (this.hooks.onPlayerDown) this.hooks.onPlayerDown();
    }
    return dmg;
  }

  revivePlayer(at) {
    const P = this.player;
    P.hp = P.maxHp;
    P.down = false;
    if (at && this.ctx.player && this.ctx.player.position) Object.assign(this.ctx.player.position, at);
  }

  // -------------------------------------------------------------- AI
  _detectRadius(m) {
    const b = this.breath;
    let r = m.def.aggro * b.detectionMultiplier(m.def.sense);
    if (b.mistDwellersAggro && !m.def.elite) r *= 1.3;
    if (m.species === "mistFrog" && b.phase === "exhale") r *= 1.2; // frogs use hot mist as cover and roam farther
    return r;
  }

  _beginWindup(m, target) {
    const d = m.def;
    m.state = "windup";
    m.timer = Math.max(0.8, d.windup); // damaging windups never shorter than 0.8 s
    m.windupTotal = m.timer;
    const facing = Math.atan2(target.x - m.pos.x, target.z - m.pos.z);
    m.yaw = facing;
    const y = groundY(this.ctx, m.pos.x, m.pos.z);
    let area;
    if (d.shape === "line") area = { x: m.pos.x, y, z: m.pos.z, facing, length: d.length, width: d.width };
    else if (d.shape === "sector") area = { x: m.pos.x, y, z: m.pos.z, facing, radius: d.radius, halfAngle: d.halfAngle };
    else if (d.attack === "hop") area = { x: target.x, y: groundY(this.ctx, target.x, target.z), z: target.z, radius: d.radius };
    else area = { x: m.pos.x, y, z: m.pos.z, radius: d.radius };
    m.attackArea = area;
    if (!m.telegraph) m.telegraph = createTelegraph(this.ctx);
    m.telegraph.show(area);
    this._push("telegraph", { target: m.uid, species: m.species, shape: d.shape, area: Object.assign({}, area), windup: m.timer, s43: m.telegraph.s43, text: t("combat.telegraph", { monster: t(d.nameKey) }) });
    playSfx(this.ctx, "lock");
  }

  _resolveAttack(m, player) {
    const d = m.def;
    const area = m.attackArea;
    if (m.telegraph) m.telegraph.land();
    if (d.attack === "hop" && area) { m.pos.x = area.x; m.pos.z = area.z; }
    const hit = area && coversArea(area, player.x, player.z);
    if (hit) this.hurtPlayer(Math.round(this.player.maxHp * d.damage), m);
    this.breath.addVibration(d.elite ? 5 : 3, "combat", t(d.nameKey));
    m.state = "recover";
    m.timer = 0.6;
    m.cd = d.cooldown;
  }

  update(dt, state = {}) {
    dt = clamp(Number(dt) || 0, 0, 0.1);
    this.time += dt;
    const P = this.player;
    P.attackCd = Math.max(0, P.attackCd - dt);
    P.skillCd = Math.max(0, P.skillCd - dt);
    P.dodgeCd = Math.max(0, P.dodgeCd - dt);
    P.iframe = Math.max(0, P.iframe - dt);
    P.recovery = Math.max(0, P.recovery - dt);
    P.parry = Math.max(0, P.parry - dt);
    P.parryCd = Math.max(0, P.parryCd - dt);
    this.hitstop = Math.max(0, this.hitstop - dt);
    for (const f of this.floaters) { f.life -= dt; f.y += dt * 1.2; }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    const player = this.playerPos();
    const b = this.breath;
    const safe = this._inSafeZone();
    const suspended = !!state.bossActive;

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      if (m.telegraph) m.telegraph.update(dt);
      if (m.state === "dead") {
        if (m.temporary || m.summoned) {
          m.respawn -= dt;
          if (m.respawn <= 0) { this._removeMonster(m); this.monsters.splice(i, 1); }
          continue;
        }
        m.respawn -= dt;
        if (m.respawn <= 0) {
          m.hp = m.maxHp; m.state = "patrol"; m.pos.x = m.home.x; m.pos.z = m.home.z;
          if (m.group) m.group.visible = true;
        }
        continue;
      }
      if (!this.enabled || suspended || P.down) { this._syncVisual(m, dt); continue; }
      const dx = player.x - m.pos.x, dz = player.z - m.pos.z;
      const dist = Math.hypot(dx, dz);
      m.cd = Math.max(0, m.cd - dt);
      m.hitFlash = Math.max(0, m.hitFlash - dt);

      switch (m.state) {
        case "dormant": break;
        case "patrol":
        case "idle": {
          m.patrolT -= dt;
          if (m.patrolT <= 0) { m.patrolT = 3 + Math.random() * 3; m.yaw += (Math.random() - 0.5) * 2; m.state = m.state === "patrol" ? "idle" : "patrol"; }
          if (m.state === "patrol") {
            const nx = m.pos.x + Math.sin(m.yaw) * m.def.speed * 0.3 * dt;
            const nz = m.pos.z + Math.cos(m.yaw) * m.def.speed * 0.3 * dt;
            if (Math.hypot(nx - m.home.x, nz - m.home.z) < 8) { m.pos.x = nx; m.pos.z = nz; } else m.yaw += Math.PI;
          }
          if (!safe && dist < this._detectRadius(m)) {
            m.state = "chase";
            this._push("aggro", { target: m.uid, species: m.species, text: t("combat.aggro", { monster: t(m.def.nameKey) }) });
          }
          break;
        }
        case "chase": {
          if (safe || dist > this._detectRadius(m) * 2.2 || Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z) > 40) {
            m.state = "return";
            break;
          }
          m.yaw = Math.atan2(dx, dz);
          const reach = m.def.shape === "line" ? m.def.length * 0.8 : (m.def.radius || 3) * 0.8;
          if (dist <= reach && m.cd <= 0) { this._beginWindup(m, player); break; }
          const sp = m.def.speed * (b.phase === "stir" ? 0.9 : 1);
          if (dist > 0.1) { m.pos.x += (dx / dist) * sp * dt; m.pos.z += (dz / dist) * sp * dt; }
          break;
        }
        case "return": {
          const hx = m.home.x - m.pos.x, hz = m.home.z - m.pos.z;
          const hd = Math.hypot(hx, hz);
          if (hd < 0.5) { m.state = "patrol"; m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1); break; }
          m.yaw = Math.atan2(hx, hz);
          m.pos.x += (hx / hd) * m.def.speed * dt; m.pos.z += (hz / hd) * m.def.speed * dt;
          break;
        }
        case "windup": {
          m.timer -= dt;
          if (m.telegraph) {
            m.telegraph.progress(1 - Math.max(0, m.timer) / m.windupTotal);
            // line/sector attacks keep tracking until 60% of the windup
            if (m.def.shape !== "circle" || m.def.attack !== "hop") {
              if (m.timer > m.windupTotal * 0.4) {
                const f = Math.atan2(player.x - m.pos.x, player.z - m.pos.z);
                m.yaw = f;
                m.attackArea.facing = f;
                m.telegraph.follow({ facing: f });
              }
            }
          }
          if (m.timer <= 0) this._resolveAttack(m, player);
          break;
        }
        case "recover": {
          m.timer -= dt;
          if (m.timer <= 0) m.state = "chase";
          break;
        }
        case "stagger": {
          m.stagger -= dt;
          if (m.stagger <= 0) m.state = "chase";
          break;
        }
        default: break;
      }
      this._syncVisual(m, dt);
    }
  }

  _syncVisual(m, dt) {
    if (!m.group) return;
    m.pos.y = groundY(this.ctx, m.pos.x, m.pos.z);
    m.group.position.set(m.pos.x, m.pos.y, m.pos.z);
    m.group.rotation.y = m.yaw;
    m.group.visible = m.state !== "dead";
    if (m.hpBar) {
      const k = clamp(m.hp / m.maxHp, 0, 1);
      m.hpBar.scale.x = Math.max(0.001, k);
      m.hpBar.position.x = -(1 - k) * 0.68;
      if (m.hpBarBg && this.ctx.camera) m.hpBarBg.quaternion.copy(this.ctx.camera.quaternion);
      m.hpBarBg.visible = m.hp < m.maxHp;
    }
    if (m.body) {
      const windupLean = m.state === "windup" ? -0.15 : 0;
      m.body.rotation.x += (windupLean - m.body.rotation.x) * Math.min(1, dt * 8);
      m.body.position.y = m.species === "pineOwl" ? Math.sin(this.time * 3 + m.home.x) * 0.2 : Math.sin(this.time * 2 + m.home.z) * 0.03;
    }
    if (m.wings) { const f = Math.sin(this.time * 8) * 0.5; m.wings[0].rotation.z = f; m.wings[1].rotation.z = -f; }
  }

  _removeMonster(m) {
    if (m.telegraph) m.telegraph.dispose();
    if (m.group && this.root) {
      this.root.remove(m.group);
      m.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) o.material.dispose?.(); });
    }
  }

  getState() {
    const P = this.player;
    return {
      player: { hp: Math.round(P.hp), maxHp: P.maxHp, down: P.down, iframe: P.iframe > 0, recovery: +P.recovery.toFixed(2), attackCd: +P.attackCd.toFixed(2) },
      hitstop: +this.hitstop.toFixed(3),
      hitstopCount: this.hitstopCount,
      kills: Object.assign({}, this.kills),
      monsters: this.monsters.map((m) => ({
        uid: m.uid, species: m.species, name: t(m.def.nameKey), level: m.level, model: m.model,
        modelPath: FLOOR27_ALLOWED_MONSTER_MODELS[m.model].path, modelLoaded: m.modelLoaded || null,
        zone: m.zone, position: { x: +m.pos.x.toFixed(2), y: +m.pos.y.toFixed(2), z: +m.pos.z.toFixed(2) },
        hp: Math.round(m.hp), maxHp: m.maxHp, state: m.state, elite: !!m.def.elite,
        telegraph: m.state === "windup" && m.attackArea ? { shape: m.def.shape, area: Object.assign({}, m.attackArea), progress: +(1 - Math.max(0, m.timer) / m.windupTotal).toFixed(3) } : null,
      })),
      floaters: this.floaters.map((f) => Object.assign({}, f)),
      allowedModels: Object.keys(FLOOR27_ALLOWED_MONSTER_MODELS),
    };
  }

  dispose() {
    for (const m of this.monsters) this._removeMonster(m);
    this.monsters.length = 0;
    if (this.root && this.scene) this.scene.remove(this.root);
  }
}

export function createCombatSystem(ctx, breath, hooks) { return new CombatSystem(ctx, breath, hooks); }
export default CombatSystem;
