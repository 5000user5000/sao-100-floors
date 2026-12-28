/**
 * Floor 10 content — environment rules.
 * Runtime mapping of floors/floor-010/environment.yaml (climate, zones, mist_system,
 * gameplay_modifiers.bamboo_fog / wind_reading / sand_footprints, tactile friction).
 * Weather and zones genuinely change gameplay: player speed / stamina, monster detection
 * and damage, sound-hunter hearing, boss leaf density & wind cycle, visibility.
 *
 * Demo coordinate convention (docs/demos/floor-010/index.html zone()):
 *   z > 26 town · -12 < z <= 26 thousand-torii approach · -56 < z <= -12 bamboo labyrinth · z <= -56 arena
 *   north = -Z, Y up, metres.
 */

import { t } from './i18n.js';
import { createEmitter, playerPos, clamp } from './util.js';

export const ENV_SPEC = Object.freeze({
  source: 'floors/floor-010/environment.yaml',
  physics: { gravity: 9.81, pressureKpa: 101.3, airDensity: 1.225 },
  climate: {
    baseTempC: { day: 21.0, night: 13.0 },
    humidityPercent: 68,
    wind: { dominant: 'S', speedRange: [1.5, 5.0] },
  },
  weatherCycle: [
    { state: 'clear_morning_mist', probability: 0.45 },
    { state: 'overcast_bamboo_shade', probability: 0.30 },
    { state: 'light_rain', probability: 0.20 },
    { state: 'dense_fog', probability: 0.05 },
  ],
  mistSystem: {
    visibilityM: { clear_morning_mist: 120, overcast_bamboo_shade: 80, light_rain: 60, dense_fog: 25 },
  },
  zones: [
    { zoneId: 'floor-010-taketori-town', key: 'town', nameZh: '竹取町主城', tempC: [14, 24], safeZone: true },
    { zoneId: 'floor-010-takenoko-village', key: 'village', nameZh: '筍芽村（第二聚落）', tempC: [13, 23], safeZone: true },
    { zoneId: 'floor-010-bamboo-outskirts', key: 'outskirts', nameZh: '近郊竹林採集區', tempC: [13, 23] },
    { zoneId: 'floor-010-bamboo-sea-labyrinth', key: 'labyrinth', nameZh: '竹海迷宮（中圈）', tempC: [12, 21] },
    { zoneId: 'floor-010-torii-approach', key: 'approach', nameZh: '千本鳥居參道與演武場', tempC: [13, 22] },
  ],
  surfaces: {
    stone: { friction: 0.68 },
    humus: { friction: 0.55 },
    bambooNode: { friction: 0.42 },
    whiteSand: { friction: 0.6 },
  },
  soundAttenuationDbPer10m: 3.5,
  gameplayModifiers: {
    bamboo_fog: { detectionRangeModifier: -0.3, durationS: 0 },
    wind_reading: { periodS: 40, durationS: 40, forecastLeadS: 3 },
    sand_footprints: { retentionS: 60, durationS: 60 },
  },
});

export const WEATHER_STATES = Object.freeze(ENV_SPEC.weatherCycle.map(w => w.state));
const FOG_WEATHERS = new Set(['clear_morning_mist', 'dense_fog']);

/** Zone classification in demo coordinates. state.zone (content key) overrides when provided. */
export function zoneAt(x, z) {
  if (x <= -26 && z >= 2 && z <= 22) return 'village';
  if (x >= 26 && z <= -18 && z >= -44) return 'cliff';
  if (x <= -24 && z > -6 && z < 26) return 'stream';
  if (z > 26) return 'town';
  if (z > 14) return 'outskirts';
  if (z > -12) return 'approach';
  if (z > -56) return 'labyrinth';
  return 'arena';
}

export const SAFE_ZONES = Object.freeze(['town', 'village']);
export const NO_SPAWN_ZONES = Object.freeze(['town', 'village', 'approach', 'arena']);
/** Demo layout folds the outer grove into z ∈ (-12, 26]; the torii path itself is the central corridor |x| < 9. */
export function isNoSpawn(x, z) {
  const zone = zoneAt(x, z);
  if (zone === 'town' || zone === 'village' || zone === 'arena') return true;
  if (zone === 'approach') return Math.abs(x) < 9;
  return false;
}

export function isSafeZone(zone) { return SAFE_ZONES.includes(zone); }

function pickWeather(rng = Math.random) {
  const r = rng();
  let acc = 0;
  for (const w of ENV_SPEC.weatherCycle) { acc += w.probability; if (r < acc) return w.state; }
  return ENV_SPEC.weatherCycle[0].state;
}

const WIND_DIRS = { south: { x: 0, z: 1 }, north: { x: 0, z: -1 }, east: { x: 1, z: 0 }, west: { x: -1, z: 0 }, calm: { x: 0, z: 0 } };
const BOSS_WIND_CYCLE = ['south', 'north', 'calm'];
const FIELD_WINDS = ['south', 'south', 'west', 'east', 'north'];

/**
 * createEnvController(ctx)
 * ctx.env (optional): { weather, hour, forcedBreakthrough, disciplined }
 */
export function createEnvController(ctx = {}, deps = {}) {
  const events = createEmitter();
  const cfg = ctx.env || {};
  const env = {
    weather: WEATHER_STATES.includes(cfg.weather) ? cfg.weather : (cfg.rollWeather ? pickWeather(cfg.rng) : 'clear_morning_mist'),
    hour: Number.isFinite(cfg.hour) ? cfg.hour : 7.5,
    weatherTimer: 0,
    weatherHoldS: cfg.weatherHoldS ?? 180,
    autoWeather: !!cfg.autoWeather,
    zone: 'town',
    prevZone: null,
    wind: 'south',
    windTimer: 0,
    windForecast: false,
    bossCycleIndex: 0,
    bossCycleStarted: false,
    skipCalmOnce: false,
    leafDensity: 1, // 1 normal, 2 phase-2 density, 3 max
    inBossRoom: false,
    footprints: [], // {x, z, age, heading}
    sandTimer: 0,
    flags: {},
    rng: cfg.rng || Math.random,
  };

  function setWeather(w) {
    if (!WEATHER_STATES.includes(w) || w === env.weather) return env.weather;
    const prev = env.weather;
    env.weather = w;
    events.emit('weather', { weather: w, prev, visibilityM: visibility() });
    try { ctx.onWeatherChange?.(w, prev); } catch (err) { console.error('[floor10 env] onWeatherChange failed', err); }
    return env.weather;
  }

  function visibility() {
    return ENV_SPEC.mistSystem.visibilityM[env.weather] ?? 120;
  }

  function isNight() { return env.hour < 5.5 || env.hour >= 18.5; }

  function timeOfDay() {
    const h = env.hour;
    if (h < 5.5 || h >= 19.5) return 'night';
    if (h < 9) return 'morning';
    if (h < 16.5) return 'day';
    return 'evening';
  }

  function setZone(zone) {
    if (!zone || zone === env.zone) return;
    env.prevZone = env.zone;
    env.zone = zone;
    events.emit('zone', { zone, prev: env.prevZone });
  }

  function setBossRoom(on, opts = {}) {
    env.inBossRoom = !!on;
    if (on && !env.bossCycleStarted) {
      env.bossCycleStarted = true;
      env.bossCycleIndex = 0;
      env.windTimer = 0;
      env.skipCalmOnce = !!(opts.forcedBreakthrough ?? env.flags.flag_f010_main_forced_breakthrough);
      env.wind = 'south';
    }
    if (!on) env.bossCycleStarted = false;
  }

  function setFlags(flags = {}) { Object.assign(env.flags, flags); }

  function nextBossWind() {
    let idx = (env.bossCycleIndex + 1) % BOSS_WIND_CYCLE.length;
    if (env.skipCalmOnce && BOSS_WIND_CYCLE[idx] === 'calm') idx = (idx + 1) % BOSS_WIND_CYCLE.length;
    env.bossCycleIndex = idx;
    return BOSS_WIND_CYCLE[idx];
  }

  function updateWind(dt) {
    const period = ENV_SPEC.gameplayModifiers.wind_reading.periodS;
    env.windTimer += dt;
    const lead = ENV_SPEC.gameplayModifiers.wind_reading.forecastLeadS;
    const forecast = env.windTimer >= period - lead;
    if (forecast !== env.windForecast) {
      env.windForecast = forecast;
      if (forecast) events.emit('windForecast', { next: env.inBossRoom ? BOSS_WIND_CYCLE[(env.bossCycleIndex + 1) % 3] : null });
    }
    if (env.windTimer >= period) {
      env.windTimer -= period;
      const prev = env.wind;
      if (env.inBossRoom) env.wind = nextBossWind();
      else env.wind = FIELD_WINDS[Math.floor(env.rng() * FIELD_WINDS.length)];
      if (env.wind !== prev) events.emit('wind', { wind: env.wind, prev, vector: WIND_DIRS[env.wind] });
    }
  }

  /** Record player movement on the arena white sand (sand_footprints). */
  let lastFoot = null;
  function recordFootprint(p, dt) {
    if (env.zone !== 'arena') return;
    if (!lastFoot) { lastFoot = { x: p.x, z: p.z }; return; }
    const d = Math.hypot(p.x - lastFoot.x, p.z - lastFoot.z);
    if (d > 0.6) {
      env.footprints.push({ x: p.x, z: p.z, age: 0, heading: Math.atan2(p.x - lastFoot.x, p.z - lastFoot.z) });
      lastFoot = { x: p.x, z: p.z };
      if (env.footprints.length > 400) env.footprints.shift();
    }
  }

  function updateFootprints(dt) {
    const keep = ENV_SPEC.gameplayModifiers.sand_footprints.retentionS;
    for (const f of env.footprints) f.age += dt;
    env.footprints = env.footprints.filter(f => f.age < keep);
    env.sandTimer += dt;
    if (env.sandTimer >= keep) { // wind smooths the sand every 60 s
      env.sandTimer -= keep;
      if (env.footprints.length) { env.footprints = []; events.emit('sandReset', {}); }
    }
  }

  /**
   * How many recent approaches share a heading (boss "reads the sand" from Phase 2).
   * Returns the count of consecutive similar headings among the latest samples.
   */
  function repeatedRouteCount(toleranceRad = 0.35) {
    const fp = env.footprints;
    if (fp.length < 2) return 0;
    const last = fp[fp.length - 1].heading;
    let n = 0;
    for (let i = fp.length - 1; i >= 0; i--) {
      const d = Math.atan2(Math.sin(fp[i].heading - last), Math.cos(fp[i].heading - last));
      if (Math.abs(d) <= toleranceRad) n++; else break;
    }
    return n;
  }

  function getActiveModifiers(state = {}) {
    const p = state.position || (state.player ? playerPos(null, state) : null);
    const zone = state.zone || (p ? zoneAt(p.x, p.z) : env.zone);
    const weather = state.weather && WEATHER_STATES.includes(state.weather) ? state.weather : env.weather;
    const vis = ENV_SPEC.mistSystem.visibilityM[weather] ?? 120;
    const foggy = FOG_WEATHERS.has(weather) || weather === 'overcast_bamboo_shade';
    const inMiddleRing = zone === 'labyrinth';
    const bambooFog = inMiddleRing && foggy;
    const night = isNight();

    let detection = 1;
    if (bambooFog) detection += ENV_SPEC.gameplayModifiers.bamboo_fog.detectionRangeModifier; // -0.3
    if (weather === 'dense_fog') detection -= 0.15;
    else if (weather === 'light_rain') detection -= 0.1;
    if (night) detection -= 0.1;
    detection *= clamp(vis / 120, 0.35, 1) * 0.5 + 0.5; // visibility softly scales sight
    detection = clamp(detection, 0.3, 1.1);

    let speed = 1;
    if (weather === 'light_rain' && (zone === 'town' || zone === 'approach' || zone === 'village')) speed -= 0.06; // wet stone
    if (zone === 'outskirts' || zone === 'labyrinth' || zone === 'cliff') speed -= 0.04; // humus sinks ~2 cm
    if (weather === 'dense_fog') speed -= 0.05;
    if (state.carrying) speed -= 0.2; // carrying Xiaoman (quest branch A)

    let staminaRegen = 1;
    if (weather === 'light_rain') staminaRegen -= 0.1;
    if (weather === 'dense_fog') staminaRegen -= 0.05;
    if (night) staminaRegen -= 0.05;

    // Sound hunters (霧行者) hear farther in still, quiet weather; rain masks footsteps.
    let hearing = 1;
    if (weather === 'light_rain') hearing -= 0.25;
    if (env.wind === 'calm') hearing += 0.15;
    if (bambooFog) hearing += 0.1;

    const leafDensity = env.leafDensity;
    const navigationAidValue = bambooFog || weather === 'dense_fog' ? 1.5 : 1; // 竹節刻痕與風向情報價值上升

    const statusKeys = [];
    if (bambooFog) statusKeys.push('env.bambooFog');
    if (weather === 'light_rain') statusKeys.push('env.rainSlip');
    if (weather === 'dense_fog') statusKeys.push('env.denseFog');
    if (night && zone === 'stream') statusKeys.push('env.night');
    if (isSafeZone(zone)) statusKeys.push('env.safeZone');

    return {
      zone,
      zoneLabel: t('zone.' + zone),
      weather,
      weatherLabel: t('weather.' + weather),
      timeOfDay: timeOfDay(),
      night,
      visibilityM: vis,
      visibilityLabel: t('env.visibility', { m: vis }),
      bambooFog,
      safeZone: isSafeZone(zone),
      noMonsterSpawn: NO_SPAWN_ZONES.includes(zone),
      detectionRangeMul: +detection.toFixed(3),
      hearingRangeMul: +hearing.toFixed(3),
      playerSpeedMul: +clamp(speed, 0.5, 1.1).toFixed(3),
      staminaRegenMul: +clamp(staminaRegen, 0.5, 1.2).toFixed(3),
      navigationAidValue,
      wind: env.wind,
      windLabel: t('env.wind.' + env.wind),
      windVector: { ...WIND_DIRS[env.wind] },
      windForecast: env.windForecast,
      leafDensity,
      leafDensityLabel: t('env.leafDensity', { level: leafDensity }),
      footprints: env.footprints.length,
      status: statusKeys.map(k => t(k)),
      statusKeys,
    };
  }

  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (state.weather) setWeather(state.weather);
    if (Number.isFinite(state.hour)) env.hour = state.hour;
    else if (Number.isFinite(state.timeOfDay)) env.hour = state.timeOfDay;
    const p = playerPos(ctx, state);
    setZone(state.zone || zoneAt(p.x, p.z));
    if (env.autoWeather) {
      env.weatherTimer += dt;
      if (env.weatherTimer >= env.weatherHoldS) { env.weatherTimer = 0; setWeather(pickWeather(env.rng)); }
    }
    updateWind(dt);
    recordFootprint(p, dt);
    updateFootprints(dt);
    return getActiveModifiers({ ...state, position: p });
  }

  function setLeafDensity(level) { env.leafDensity = clamp(Math.round(level), 1, 3); }

  function snapshot() {
    return {
      weather: env.weather, hour: +env.hour.toFixed(2), zone: env.zone, wind: env.wind,
      windTimer: +env.windTimer.toFixed(2), leafDensity: env.leafDensity, inBossRoom: env.inBossRoom,
      footprints: env.footprints.length, visibilityM: visibility(),
    };
  }

  return {
    spec: ENV_SPEC,
    state: env,
    events,
    on: events.on,
    update,
    getActiveModifiers,
    setWeather,
    getWeather: () => env.weather,
    setHour: h => { if (Number.isFinite(h)) env.hour = ((h % 24) + 24) % 24; },
    setZone,
    setBossRoom,
    setFlags,
    setLeafDensity,
    getWind: () => env.wind,
    repeatedRouteCount,
    clearFootprints: () => { env.footprints = []; },
    zoneAt,
    snapshot,
    dispose() { events.clear(); },
  };
}

export const update = (controller, dt, state) => controller?.update?.(dt, state);
export const getActiveModifiers = (controller, state) => controller?.getActiveModifiers?.(state);
