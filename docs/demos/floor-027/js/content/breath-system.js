/**
 * Floor 27 breath system — 龍眠溪谷「呼吸四相位」 + 震動／熱量 dual meters.
 *
 * Spec sources: floors/floor-027/README.md §2, environment.yaml
 *   climate.breath_cycle / mist_system / gameplay_modifiers.
 *
 * Clock: 240 s cycle = inhale 60 / hold 60 / exhale 60 / stir 60.
 *        Boss Phase 3 shortens it to 180 s (45 s each) via setCycleScale(0.75).
 * Vibration (0–100, party shared): run / combat / metal / mining.
 *        inhale ×1.5, exhale ×0.5, boots ×0.85, LA bell ×0.9, floor 0.3.
 *        Decay starts 5 s after the last vibration: -2/s, stir -4/s.
 *        40 bell warning (30 with branch A in boss room, 50 at night in valley
 *        after flag_f027_vigil_bell_watch_kept), 70 mist dwellers aggro,
 *        100 disturbance → reset, 120 s cooldown with halved build.
 * Heat (0–100, personal): exhale on shoals / near valves / arena inner ring,
 *        silver-sand creek wading overtime. 60 slow + half heal, 100 scald 1% HP/s.
 *        Decay starts 10 s after leaving heat: -10/s.
 */

import { t } from "./i18n.js";

export const PHASE_IDS = Object.freeze(["inhale", "hold", "exhale", "stir"]);

export const PHASES = Object.freeze({
  inhale: Object.freeze({ id: "inhale", duration: 60, creekTemp: 18, vibrationMult: 1.5, visibility: 320, fogDensity: 0.0045, fogColor: 0x9fb8c8, tint: 0xbcd4e6, mistLevel: 0.18 }),
  hold: Object.freeze({ id: "hold", duration: 60, creekTemp: 24, vibrationMult: 1.0, visibility: 180, fogDensity: 0.0085, fogColor: 0xa9b7b8, tint: 0xd6dcd6, mistLevel: 0.45 }),
  exhale: Object.freeze({ id: "exhale", duration: 60, creekTemp: 34, vibrationMult: 0.5, visibility: 45, fogDensity: 0.024, fogColor: 0xd8b48c, tint: 0xffc48a, mistLevel: 0.92 }),
  stir: Object.freeze({ id: "stir", duration: 60, creekTemp: 26, vibrationMult: 1.0, visibility: 140, fogDensity: 0.011, fogColor: 0x8f9a96, tint: 0xc9c2b0, mistLevel: 0.55 }),
});

export const VIBRATION_SOURCES = Object.freeze(["run", "combat", "metal", "mining"]);
export const SOURCE_COLORS = Object.freeze({ run: 0x4cc3ff, combat: 0xff7a3c, metal: 0xffd27a, mining: 0xc792ff });

/** Default free-roam layout (metres, Y-up, valley runs from town at +Z toward the mist wall at -Z). */
export const DEFAULT_ZONES = Object.freeze([
  { id: "town", key: "zone.town", safe: true, shape: "circle", x: 0, z: 70, r: 62, heat: "none", vib: 1.0 },
  { id: "shoal", key: "zone.shoal", safe: false, shape: "circle", x: 0, z: -10, r: 40, heat: "shoal", vib: 1.0 },
  { id: "pine", key: "zone.pine", safe: false, shape: "circle", x: -62, z: -62, r: 42, heat: "none", vib: 1.25 },
  { id: "silver", key: "zone.silver", safe: false, shape: "circle", x: 58, z: -72, r: 36, heat: "creek", vib: 1.0 },
  { id: "blackrock", key: "zone.blackrock", safe: false, shape: "circle", x: -28, z: -142, r: 42, heat: "none", vib: 1.1 },
  { id: "mistwall", key: "zone.mistwall", safe: false, shape: "circle", x: 0, z: -196, r: 30, heat: "none", vib: 1.2 },
  { id: "hut", key: "zone.hut", safe: false, shape: "circle", x: 104, z: -104, r: 18, heat: "none", vib: 1.0 },
  { id: "corridor", key: "zone.corridor", safe: false, shape: "circle", x: 0, z: -252, r: 36, heat: "valve", vib: 1.0 },
  { id: "arena", key: "zone.arena", safe: false, shape: "circle", x: 0, z: -322, r: 23, heat: "arena", vib: 1.0 },
]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

export function readPosition(p) {
  if (!p) return null;
  const src = p.position || p.pos || p;
  const x = Number(src.x), z = Number(src.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x, y: Number.isFinite(Number(src.y)) ? Number(src.y) : 0, z };
}

export function groundY(ctx, x, z, fallback = 0) {
  const fn = ctx && (ctx.terrainHeight || ctx.getHeight || ctx.heightAt || (ctx.terrain && ctx.terrain.heightAt));
  if (typeof fn === "function") {
    try { const h = fn.call(ctx.terrain || ctx, x, z); if (Number.isFinite(h)) return h; } catch (e) { console.error("[floor027] terrain height failed", e); }
  }
  return fallback;
}

export function emitEvent(ctx, type, payload) {
  if (!ctx) return;
  const detail = Object.assign({ type }, payload || {});
  try {
    if (typeof ctx.onEvent === "function") ctx.onEvent(type, detail);
    const ev = ctx.events;
    if (ev && typeof ev.emit === "function") ev.emit(type, detail);
    else if (typeof ev === "function") ev(type, detail);
    if (typeof ctx.dispatchEvent === "function" && typeof CustomEvent === "function") {
      ctx.dispatchEvent(new CustomEvent("floor27:" + type, { detail }));
    }
  } catch (e) { console.error("[floor027] emitEvent listener failed", type, e); }
}

export function playSfx(ctx, name, opts) {
  if (!ctx) return;
  try {
    const a = ctx.audio || ctx.sfx || ctx.sound;
    if (!a) return;
    if (typeof a.play === "function") a.play(name, opts);
    else if (typeof a.playSfx === "function") a.playSfx(name, opts);
    else if (typeof a === "function") a(name, opts);
  } catch (e) { console.error("[floor027] playSfx failed", name, e); }
}

export class BreathSystem {
  constructor(ctx = {}) {
    this.ctx = ctx || {};
    this.zones = this._normalizeZones(this.ctx.zones) || DEFAULT_ZONES.map((z) => Object.assign({}, z));
    this.period = Number(this.ctx.breathPeriod) > 0 ? Number(this.ctx.breathPeriod) : 240;
    this.cycleScale = 1; // 0.75 during boss phase 3
    this.time = Number(this.ctx.breathStartTime) || 0;
    this.paused = false;

    this.vibration = 0;
    this.heat = 0;
    this.sources = { run: 0, combat: 0, metal: 0, mining: 0 };
    this.latestContributor = null;
    this.sinceVibration = 99;
    this.sinceHeat = 99;
    this.cooldown = 0;
    this.cooldownBase = 120;
    this.firstDisturbancePending = false;

    this.flags = {};
    this.night = !!this.ctx.night;
    this.inBossRoom = false;
    this.branch = null; // 'A' | 'B' | 'C'
    this.gear = { boots: false, laBell: false };
    this.gazeLocked = 0;
    this.bellChaos = 0;
    this.disturbanceRate = 1; // quest flags can raise disturbance frequency (info only)

    this.zoneId = "town";
    this.zone = this.zones[0];
    this.playerPos = { x: 0, y: 0, z: 70 };
    this.heatSources = []; // [{x,z,r,active:()=>bool, kind}]
    this.shelters = []; // [{x,z,r, cool:true}]
    this.wading = false;
    this.wadeTime = 0;
    this.innerRing = false;
    this.ventOpen = false;
    this.anomaly = 0; // hot-creek quest anomaly (+°C), cleared when quest resolves

    this.phase = "inhale";
    this.prevPhase = null;
    this.phaseWarned = false;
    this.crossed = { bell: false, aggro: false, heat60: false, heat100: false };
    this.laBellWarned = { 40: false, 70: false };
    this.events = [];
    this.atmosphere = { fogDensity: PHASES.inhale.fogDensity, fogColor: PHASES.inhale.fogColor, visibility: 320, mistLevel: 0.18, tint: PHASES.inhale.tint, shake: 0 };
    this._fogBase = null;
    this.stats = { disturbances: 0, bellWarnings: 0, scaldDamage: 0 };
    this.visuals = null;
  }

  _ensureVisuals() {
    const T = this.ctx.THREE;
    const scene = this.ctx.scene;
    if (this.visuals || !T || !scene) return;
    const root = new T.Group();
    root.name = "floor27-breath-visuals";
    const steamCount = this.ctx.isMobile ? 72 : 140;
    const pos = new Float32Array(steamCount * 3);
    const steamGeo = new T.BufferGeometry();
    steamGeo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const steamMat = new T.PointsMaterial({ color: 0xd8e6ef, size: 0.92, transparent: true, opacity: 0.42, depthWrite: false, sizeAttenuation: true });
    const steam = new T.Points(steamGeo, steamMat);
    steam.name = "breath-steam";
    steam.frustumCulled = false;
    root.add(steam);

    const crackMat = new T.MeshStandardMaterial({ color: 0x3a2a22, emissive: 0xff8a3c, emissiveIntensity: 0.15, roughness: 0.7, metalness: 0.1 });
    const cracks = [];
    const crackSpots = [
      { x: 50, z: -26 }, { x: 124, z: 3.6 }, { x: 136, z: -3.6 },
      { x: 118, z: 5.2 }, { x: 118, z: -5.2 }, { x: 142, z: 5.2 }, { x: 142, z: -5.2 },
    ];
    for (const s of crackSpots) {
      const m = new T.Mesh(new T.PlaneGeometry(2.4, 0.28), crackMat.clone());
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.x, groundY(this.ctx, s.x, s.z) + 0.04, s.z);
      m.name = "breath-crack";
      root.add(m);
      cracks.push(m);
    }
    scene.add(root);
    this.visuals = { root, steam, steamCount, cracks, crackMat, seeds: Array.from({ length: steamCount }, (_, i) => i * 1.37) };
  }

  _updateVisuals() {
    this._ensureVisuals();
    const v = this.visuals;
    if (!v) return;
    const phase = this.phase;
    const inhale = phase === "inhale";
    const hold = phase === "hold";
    const exhale = phase === "exhale";
    const stir = phase === "stir";
    const steamK = inhale ? 0.22 : hold ? 0.08 : exhale ? 0.92 : 0.48;
    v.steam.material.opacity = 0.22 + steamK * 0.5;
    v.steam.material.size = exhale ? 1.35 : inhale ? 0.72 : 0.95;
    v.steam.material.color.setHex(exhale ? 0xffd2a8 : inhale ? 0xb9d4e8 : 0xd8e6ef);
    const arr = v.steam.geometry.attributes.position;
    const anchors = [
      { x: 50, z: -26 }, { x: 46, z: -22 }, { x: 54, z: -28 },
      { x: 124, z: 3.6 }, { x: 136, z: -3.6 }, { x: 130, z: 0 },
    ];
    for (let i = 0; i < v.steamCount; i++) {
      const a = anchors[i % anchors.length];
      const seed = v.seeds[i];
      const rise = ((this.time * (exhale ? 0.55 : 0.28) + seed) % 1);
      const pull = inhale ? (1 - rise) : rise;
      arr.setXYZ(
        i,
        a.x + Math.sin(seed * 2.1 + this.time * 0.7) * (exhale ? 1.4 : 0.7),
        groundY(this.ctx, a.x, a.z) + 0.2 + pull * (exhale ? 3.4 : 1.8),
        a.z + Math.cos(seed * 1.7 + this.time * 0.5) * (exhale ? 1.2 : 0.6),
      );
    }
    arr.needsUpdate = true;
    const crackPulse = inhale ? 0.35 + 0.25 * Math.sin(this.time * 2.2)
      : hold ? 0.12
      : exhale ? 1.15 + 0.35 * Math.sin(this.time * 4.4)
      : 0.55 + 0.45 * Math.abs(Math.sin(this.time * 7.5));
    for (const c of v.cracks) {
      c.material.emissiveIntensity = crackPulse;
      c.material.emissive.setHex(stir ? 0xff5533 : exhale ? 0xff8a3c : 0x7eb6d8);
    }
    if (this.ctx.scene) {
      this.ctx.scene.traverse((o) => {
        if (!o.name || !String(o.name).startsWith("dragon-pillar-")) return;
        o.traverse((m) => {
          if (!m.isMesh || !m.material || !m.material.emissive) return;
          m.material.emissive.setHex(exhale ? 0xff7a3c : stir ? 0xff5533 : 0x6aa0c8);
          m.material.emissiveIntensity = crackPulse * 0.55;
        });
      });
    }
  }

  _normalizeZones(z) {
    if (!z) return null;
    const list = Array.isArray(z) ? z : Object.keys(z).map((k) => Object.assign({ id: k }, z[k]));
    if (!list.length) return null;
    return list.map((q) => {
      const base = DEFAULT_ZONES.find((d) => d.id === q.id) || {};
      return Object.assign({ safe: false, shape: "circle", heat: "none", vib: 1, key: "zone." + q.id }, base, q);
    });
  }

  getZone(id) { return this.zones.find((z) => z.id === id) || null; }

  zoneAt(x, z) {
    if (typeof this.ctx.zoneAt === "function") {
      try {
        const r = this.ctx.zoneAt(x, z);
        const id = typeof r === "string" ? r : r && r.id;
        const found = id && this.getZone(id);
        if (found) return found;
      } catch (e) { console.error("[floor027] zoneAt failed", e); }
    }
    let best = null, bestD = Infinity;
    for (const q of this.zones) {
      if (q.shape === "rect") {
        if (x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ) return q;
        continue;
      }
      const d = Math.hypot(x - q.x, z - q.z);
      if (d <= (q.r || 30)) return q;
      if (d < bestD) { bestD = d; best = q; }
    }
    return bestD < 80 ? best : (this.getZone("blackrock") || best);
  }

  // ---------- clock ----------
  get effectivePeriod() { return this.period * this.cycleScale; }
  get phaseDuration() { return this.effectivePeriod / 4; }

  phaseAt(time) {
    const p = this.effectivePeriod;
    const tt = ((time % p) + p) % p;
    return PHASE_IDS[Math.floor(tt / (p / 4)) % 4];
  }

  setCycleScale(scale) {
    if (!(scale > 0) || scale === this.cycleScale) return;
    // keep phase progress continuous when the period changes
    const prog = this.cycleProgress();
    this.cycleScale = scale;
    this.time = prog * this.effectivePeriod;
  }

  cycleProgress() {
    const p = this.effectivePeriod;
    return (((this.time % p) + p) % p) / p;
  }

  phaseProgress() {
    const d = this.phaseDuration;
    const p = this.effectivePeriod;
    const tt = ((this.time % p) + p) % p;
    return (tt % d) / d;
  }

  timeToNextPhase() { return this.phaseDuration * (1 - this.phaseProgress()); }
  nextPhase() { return PHASE_IDS[(PHASE_IDS.indexOf(this.phase) + 1) % 4]; }

  setPhase(id, progress = 0) {
    const i = PHASE_IDS.indexOf(id);
    if (i < 0) return;
    this.time = (i + clamp(progress, 0, 0.999)) * this.phaseDuration;
    this.phase = id;
  }

  advance(seconds) { this.time += Math.max(0, seconds); this.phase = this.phaseAt(this.time); }

  setNight(v) { this.night = !!v; }
  setFlag(flag, v = true) { this.flags[flag] = !!v; }
  setBranch(b) { this.branch = b || null; if (b === "A") this.firstDisturbancePending = true; }
  setGear(g) { Object.assign(this.gear, g || {}); }

  bellThreshold() {
    if (this.inBossRoom && this.branch === "A") return 30;
    const valley = this.zone && !this.zone.safe && this.zone.id !== "arena" && this.zone.id !== "corridor";
    if (!this.inBossRoom && this.night && valley && this.flags.flag_f027_vigil_bell_watch_kept) return 50;
    return 40;
  }

  // ---------- vibration ----------
  vibrationMultiplier(source) {
    let m = PHASES[this.phase].vibrationMult;
    if (this.zone && this.zone.vib) m *= this.zone.vib;
    if (this.gear.boots) m *= 0.85;
    if (this.gear.laBell) m *= 0.9;
    if (this.gazeLocked > 0) m *= 2;
    if (this.bellChaos > 0) m *= 1.5;
    if (this.cooldown > 0) m *= 0.5;
    m = Math.max(0.3, m);
    if (this.phase === "hold" && source === "metal") return m; // +5 flat handled separately
    return m;
  }

  /**
   * Add vibration. amount is the base value before phase/zone/gear modifiers.
   * Returns the actual amount applied.
   */
  addVibration(amount, source = "combat", contributor = null) {
    if (!(amount > 0)) return 0;
    if (this.zone && this.zone.safe) return 0; // town vibration not counted
    let applied = amount * this.vibrationMultiplier(source);
    if (this.phase === "hold" && source === "metal") applied += 5;
    const before = this.vibration;
    this.vibration = clamp(this.vibration + applied, 0, 100);
    const key = VIBRATION_SOURCES.includes(source) ? source : "combat";
    this.sources[key] += this.vibration - before;
    this.latestContributor = contributor || t("meter.contributor.player");
    this.sinceVibration = 0;
    this._checkVibrationThresholds(before);
    return applied;
  }

  _push(type, payload) {
    const e = Object.assign({ type }, payload || {});
    this.events.push(e);
    // emit immediately so threshold events raised outside update() (e.g. addVibration from combat) are not lost
    emitEvent(this.ctx, "breath:" + type, e);
  }

  _checkVibrationThresholds(before) {
    const th = this.bellThreshold();
    if (before < th && this.vibration >= th) {
      this.stats.bellWarnings++;
      this._push("bellWarning", { threshold: th, vibration: this.vibration });
      playSfx(this.ctx, "bell");
    }
    if (before < 70 && this.vibration >= 70) this._push("vibrationAggro", { vibration: this.vibration });
    if (this.vibration >= 100) this._disturbance();
    // LA bell personal early warning is evaluated in update()
  }

  _disturbance() {
    this.stats.disturbances++;
    this.vibration = 0;
    for (const k of VIBRATION_SOURCES) this.sources[k] = 0;
    let cd = this.cooldownBase;
    if (this.inBossRoom && this.branch === "A" && this.firstDisturbancePending) { cd = 180; }
    this.firstDisturbancePending = false;
    this.cooldown = cd;
    this._push("disturbance", { cooldown: cd, bossRoom: this.inBossRoom });
  }

  triggerDisturbance() { this._disturbance(); }

  // ---------- heat ----------
  addHeat(amount) {
    if (!(amount > 0)) return;
    const before = this.heat;
    this.heat = clamp(this.heat + amount, 0, 100);
    this.sinceHeat = 0;
    this._checkHeat(before);
  }

  _checkHeat(before) {
    if (before < 60 && this.heat >= 60) { this._push("heatSlow", { heat: this.heat }); playSfx(this.ctx, "amb_stream"); }
    if (before < 100 && this.heat >= 100) this._push("scald", { heat: this.heat });
  }

  addHeatSource(src) { this.heatSources.push(src); return src; }
  addShelter(s) { this.shelters.push(s); return s; }

  inShelter(pos = this.playerPos) {
    return this.shelters.some((s) => s.active !== false && Math.hypot(pos.x - s.x, pos.z - s.z) <= (s.r || 4));
  }

  /** Is the player currently exposed to a heat source? */
  isHot(pos = this.playerPos) {
    if (this.inShelter(pos)) return false;
    const z = this.zone || {};
    const exhale = this.phase === "exhale";
    if (z.heat === "shoal" && exhale) return true;
    if (z.heat === "creek" && this.wading && (exhale || this.wadeTime > 12 || this.anomaly > 0)) return true;
    if (z.heat === "shoal" && this.anomaly > 0 && this.phase !== "stir") return true;
    if (z.heat === "valve" && this.ventOpen) return true;
    if (z.id === "arena" && this.innerRing && (exhale || this.ventOpen)) return true;
    for (const s of this.heatSources) {
      const active = typeof s.active === "function" ? s.active(this) : s.active !== false;
      if (active && Math.hypot(pos.x - s.x, pos.z - s.z) <= (s.r || 5)) return true;
    }
    return false;
  }

  heatRate() {
    let r = 4; // per second (demo baseline)
    if (this.zone && this.zone.heat === "creek" && this.wading) r = 5;
    if (this.zone && this.zone.id === "arena" && this.innerRing) r = 5;
    if (this.anomaly > 0) r += this.anomaly * 0.4;
    return r;
  }

  // ---------- gameplay modifiers exposed to other modules ----------
  get moveSpeedMultiplier() {
    let m = 1;
    if (this.heat >= 60) m *= 0.55;
    if (this.phase === "stir" && this.zone && !this.zone.safe) m *= 0.9;
    return m;
  }
  get healMultiplier() { return this.heat >= 60 ? 0.5 : 1; }
  get mistDwellersAggro() { return this.vibration >= 70; }
  get stealthWindow() { return this.phase === "exhale"; }
  /** Detection radius multiplier for monsters that hunt by vibration / sight. */
  detectionMultiplier(sense = "vibration") {
    let m = 1;
    if (sense === "vibration") {
      if (this.phase === "inhale") m *= 1.35;
      if (this.phase === "exhale") m *= 0.6;
      if (this.phase === "stir") m *= 0.85;
      if (this.zone && this.zone.id === "pine") m *= 1.2;
    } else {
      if (this.phase === "exhale") m *= 0.55;
      if (this.phase === "inhale") m *= 1.15;
    }
    if (this.vibration >= 70) m *= 1.5;
    return m;
  }

  // ---------- main update ----------
  update(dt, state = {}) {
    dt = clamp(Number(dt) || 0, 0, 0.25);
    this.events.length = 0;
    if (state.paused || this.paused) return this.events;
    const timeScale = Number(state.timeScale) > 0 ? Number(state.timeScale) : 1;
    const sdt = dt * timeScale;

    if (typeof state.night === "boolean") this.night = state.night;
    const pos = readPosition(state.player) || readPosition(this.ctx.player) || this.playerPos;
    const moved = Math.hypot(pos.x - this.playerPos.x, pos.z - this.playerPos.z);
    this.playerPos = pos;
    const prevZone = this.zoneId;
    this.zone = this.zoneAt(pos.x, pos.z) || this.zone;
    this.zoneId = this.zone ? this.zone.id : prevZone;
    if (prevZone !== this.zoneId) this._push("zoneChanged", { from: prevZone, to: this.zoneId, safe: !!(this.zone && this.zone.safe) });
    if (typeof state.inBossRoom === "boolean") this.inBossRoom = state.inBossRoom;
    else this.inBossRoom = this.zoneId === "arena" && !!state.bossActive;
    if (typeof state.wading === "boolean") this.wading = state.wading;
    if (typeof state.innerRing === "boolean") this.innerRing = state.innerRing;
    else if (this.zoneId === "arena") {
      const a = this.getZone("arena");
      this.innerRing = Math.hypot(pos.x - a.x, pos.z - a.z) < (a.r || 23) * 0.5;
    }

    // clock
    const before = this.phase;
    this.time += sdt;
    this.phase = this.phaseAt(this.time);
    if (this.phase !== before) {
      this._push("phaseChanged", { from: before, to: this.phase, phase: this.phase });
      this.phaseWarned = false;
      playSfx(this.ctx, this.phase === "stir" ? "lock" : "bell", { soft: true });
    }
    // branch B: forecast 5 s ahead inside boss room
    if (this.inBossRoom && this.branch === "B" && !this.phaseWarned && this.timeToNextPhase() <= 5) {
      this.phaseWarned = true;
      this._push("phaseForecast", { next: this.nextPhase(), sec: Math.ceil(this.timeToNextPhase()) });
    }

    // timers
    this.cooldown = Math.max(0, this.cooldown - sdt);
    this.gazeLocked = Math.max(0, this.gazeLocked - sdt);
    this.bellChaos = Math.max(0, this.bellChaos - sdt);
    if (this.wading) this.wadeTime += sdt; else this.wadeTime = 0;

    // movement vibration
    const speed = moved / Math.max(sdt, 1e-4);
    const running = state.running ?? state.player?.running ?? (speed > 4.2);
    const moving = state.moving ?? (moved > 0.001 && speed > 0.3);
    if (moving && running && !(this.zone && this.zone.safe)) {
      this.addVibration(2.2 * sdt * clamp(speed / 6, 0.6, 1.6), "run", state.contributor);
    } else if (moving && this.phase === "hold" && speed > 2.2 && !(this.zone && this.zone.safe)) {
      this.addVibration(0.6 * sdt, "run", state.contributor);
    }
    if (Array.isArray(state.vibrations)) {
      for (const v of state.vibrations) this.addVibration(Number(v.amount) || 0, v.source || "combat", v.contributor);
    }

    // vibration decay
    this.sinceVibration += sdt;
    if (this.sinceVibration > 5 && this.vibration > 0) {
      const rate = this.phase === "stir" ? 4 : 2;
      const dec = Math.min(this.vibration, rate * sdt);
      this.vibration -= dec;
      const total = VIBRATION_SOURCES.reduce((a, k) => a + this.sources[k], 0);
      if (total > 0) for (const k of VIBRATION_SOURCES) this.sources[k] = Math.max(0, this.sources[k] - dec * (this.sources[k] / total));
      if (this.vibration <= 0.0001) { this.vibration = 0; for (const k of VIBRATION_SOURCES) this.sources[k] = 0; }
    }

    // LA bell personal early warning (fixed 40/70, independent of public threshold)
    if (this.gear.laBell) {
      const rate = this.phase === "stir" ? 0 : 0; // prediction based on rising trend is unnecessary; use proximity
      void rate;
      for (const th of [40, 70]) {
        const near = this.vibration >= th - 6 && this.vibration < th;
        if (near && !this.laBellWarned[th]) { this.laBellWarned[th] = true; this._push("laBellWarning", { threshold: th }); }
        if (this.vibration < th - 10 || this.vibration >= th) this.laBellWarned[th] = this.vibration >= th ? true : false;
      }
    }

    // heat
    const hot = this.isHot(pos);
    const beforeHeat = this.heat;
    if (hot) {
      this.heat = clamp(this.heat + this.heatRate() * sdt, 0, 100);
      this.sinceHeat = 0;
    } else {
      this.sinceHeat += sdt;
      const shelter = this.inShelter(pos);
      if ((this.sinceHeat >= 10 || shelter) && this.heat > 0) this.heat = Math.max(0, this.heat - (shelter ? 15 : 10) * sdt);
    }
    if (typeof state.heatDelta === "number" && state.heatDelta > 0) { this.heat = clamp(this.heat + state.heatDelta, 0, 100); this.sinceHeat = 0; }
    this._checkHeat(beforeHeat);

    // scald DOT
    if (this.heat >= 100) {
      const maxHp = Number(state.playerMaxHp) || Number(this.ctx.player?.maxHp) || 7630;
      const dmg = maxHp * 0.01 * sdt;
      this.stats.scaldDamage += dmg;
      this._push("scaldDamage", { damage: dmg });
    }

    this._updateAtmosphere(dt, state);
    this._updateVisuals();
    return this.events;
  }

  _updateAtmosphere(dt, state) {
    const cur = PHASES[this.phase];
    const nxt = PHASES[this.nextPhase()];
    const k = clamp((this.phaseProgress() - 0.75) / 0.25, 0, 1) * 0.5; // ease into next phase in last quarter
    const a = this.atmosphere;
    const targetDensity = lerp(cur.fogDensity, nxt.fogDensity, k);
    const targetVis = lerp(cur.visibility, nxt.visibility, k);
    const s = 1 - Math.exp(-dt / 0.8);
    a.fogDensity = lerp(a.fogDensity, targetDensity, s);
    a.visibility = lerp(a.visibility, targetVis, s);
    a.mistLevel = lerp(a.mistLevel, lerp(cur.mistLevel, nxt.mistLevel, k), s);
    a.fogColor = cur.fogColor;
    a.tint = cur.tint;
    let shake = 0;
    if (this.phase === "stir" && this.zone && !this.zone.safe) shake = 0.035 + 0.02 * Math.sin(this.time * 2.1);
    if (this.cooldown > this.cooldownBase - 3) shake = Math.max(shake, 0.12);
    a.shake = shake;

    const ctx = this.ctx;
    const scene = ctx.scene;
    if (scene && scene.fog && ctx.applyAtmosphere !== false) {
      try {
        if (scene.fog.isFogExp2 || "density" in scene.fog) scene.fog.density = a.fogDensity;
        else if ("far" in scene.fog) { scene.fog.far = a.visibility; scene.fog.near = Math.min(scene.fog.near, a.visibility * 0.25); }
        if (scene.fog.color && typeof scene.fog.color.setHex === "function" && ctx.tintFog !== false) scene.fog.color.setHex(a.fogColor);
      } catch (e) { console.error("[floor027] atmosphere fog update failed", e); }
    }
    if (typeof ctx.onAtmosphere === "function") { try { ctx.onAtmosphere(this.getAtmosphere()); } catch (e) { console.error("[floor027] onAtmosphere failed", e); } }
    if (shake > 0 && ctx.camera && ctx.cameraShake !== false && !state.reducedMotion) {
      const c = ctx.camera;
      if (c.position) c.position.y += Math.sin(this.time * 23) * shake * 0.3;
    }
  }

  getAtmosphere() {
    const a = this.atmosphere;
    return { phase: this.phase, fogDensity: a.fogDensity, fogColor: a.fogColor, visibility: a.visibility, mistLevel: a.mistLevel, tint: a.tint, shake: a.shake, creekTemp: PHASES[this.phase].creekTemp + this.anomaly, steam: this.phase === "exhale" };
  }

  getState() {
    const total = VIBRATION_SOURCES.reduce((a, k) => a + this.sources[k], 0);
    const breakdown = VIBRATION_SOURCES.map((k) => ({
      source: k, label: t("meter.source." + k), value: +this.sources[k].toFixed(2),
      share: total > 0 ? this.sources[k] / total : 0, color: SOURCE_COLORS[k],
    }));
    const th = this.bellThreshold();
    return {
      time: this.time,
      period: this.effectivePeriod,
      phase: this.phase,
      phaseName: t("breath." + this.phase + ".name"),
      phaseDesc: t("breath." + this.phase + ".desc"),
      phaseHint: t("breath." + this.phase + ".hint"),
      phaseWarning: t("breath." + this.phase + ".warning"),
      phaseProgress: this.phaseProgress(),
      cycleProgress: this.cycleProgress(),
      nextPhase: this.nextPhase(),
      nextPhaseName: t("breath." + this.nextPhase() + ".name"),
      timeToNextPhase: this.timeToNextPhase(),
      creekTemp: PHASES[this.phase].creekTemp + this.anomaly,
      visibility: PHASES[this.phase].visibility,
      vibration: +this.vibration.toFixed(2),
      vibrationLabel: t("meter.vibration"),
      vibrationMultiplier: this.vibrationMultiplier("combat"),
      bellThreshold: th,
      vibrationBreakdown: breakdown,
      latestContributor: this.latestContributor,
      vibrationDecayPerSec: this.sinceVibration > 5 ? (this.phase === "stir" ? 4 : 2) : 0,
      heat: +this.heat.toFixed(2),
      heatLabel: t("meter.heat"),
      heatSlow: this.heat >= 60,
      scalding: this.heat >= 100,
      hot: this.isHot(),
      cooldown: +this.cooldown.toFixed(2),
      zone: this.zoneId,
      zoneName: t((this.zone && this.zone.key) || "zone." + this.zoneId),
      safeZone: !!(this.zone && this.zone.safe),
      night: this.night,
      moveSpeedMultiplier: this.moveSpeedMultiplier,
      healMultiplier: this.healMultiplier,
      mistDwellersAggro: this.mistDwellersAggro,
      stealthWindow: this.stealthWindow,
      atmosphere: this.getAtmosphere(),
      disturbances: this.stats.disturbances,
    };
  }

  drainEvents() { const e = this.events.slice(); this.events.length = 0; return e; }
}

export function createBreathSystem(ctx) { return new BreathSystem(ctx); }
export default BreathSystem;
