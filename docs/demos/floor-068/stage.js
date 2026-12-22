// Light, sky, weather and camera glass · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { AincradClock, deepMerge, resolvePreset, skyState, jstMidnight } from '../../shared/sky/sky-core.js';
import { AincradSky, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';
import { createNearWeather } from '../../shared/near-weather/near-weather.mjs';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';

const HOUR = 3600000;
const { smoothstep, lerp } = T.MathUtils;

// The projection never reaches morning. Pick the minute when the full moon hangs at the
// height of the White Tower's bell, whatever the season, and turn the floor's north to match.
const MOON_HEIGHT = 25, MOON_BEARING = 43;
// Morning comes over the lower town, onto the face of the cathedral and everyone kneeling before it.
const SUNRISE = 138;
function longNight(preset, ms) {
  let best;
  for (let hour = 16.5; hour <= 24; hour += 0.1) {
    const { moon } = skyState(ms, resolvePreset(deepMerge(preset, { time: { lock: Math.min(24, hour) } }))).dome;
    if (!best || Math.abs(moon.el - MOON_HEIGHT) < Math.abs(best.el - MOON_HEIGHT)) best = { hour, el: moon.el, az: moon.az };
  }
  return { hour: Math.min(24, best.hour), north: MOON_BEARING - best.az };
}

// The first light of the day, used once when the night watch is finally relieved.
function daybreak(ms) {
  const day = jstMidnight(ms);
  const open = resolvePreset({ floor: 68, dome: { areas: [] } });
  for (let hour = 3; hour < 9; hour += 0.05) {
    const { sun } = skyState(day + hour * HOUR, open).real;
    if (sun.el > -2.5) return { ms: day + hour * HOUR, az: sun.az };
  }
  return { ms: day + 6 * HOUR, az: 100 };
}

const EMBER = new T.Color(0xffa586), SLATE = new T.Color(0x6d80a3), SOIL = new T.Color(0x3a2c27);
// Colour and density of the air in each quarter. Everything else comes from the shared sky.
const AIR = {
  open: { fog: 0.0088, fill: 1, key: 1, hue: 0x1d1a21 },
  under: { fog: 0.036, fill: 0.72, key: 0.12, hue: 0x12171f },
  sanctum: { fog: 0.011, fill: 0.62, key: 1.1, hue: 0x15151e },
};

export async function createStage({ canvas, scene, camera, touch, still, relieved }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const key = new T.DirectionalLight(0xffffff, 1);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  key.shadow.normalBias = 0.045;
  key.shadow.bias = -0.0003;
  const hemi = new T.HemisphereLight(0xffffff, 0x555555, 1);
  // A dim opposite light keeps silhouettes readable. Its colour is borrowed from the glass.
  const rim = new T.DirectionalLight(0x7fa6d8, 0.5);
  scene.add(key, key.target, hemi, rim, rim.target);
  scene.fog = new T.FogExp2(0x2a0c10, 0.01);

  const clock = new AincradClock();
  loadSkyData();
  const raw = await loadPreset('../../shared/sky/presets/floor-068.json');
  const night = longNight(raw, clock.tick(0));
  // Shared sample preset, with this floor's hour and a larger moon. No other field is replaced.
  const locked = deepMerge(raw, { time: { lock: night.hour }, moon: { scale: 6, glow: 4.5, tint: '#ff6038' }, dome: { seams: 0.6 },
    atmosphere: { tint: '#e6dcdf', gradient: { mix: 0.62, night: { zenith: '#0b0f17', horizon: '#3d2024' } } },
    fog: { color: '#1f1a20' }, clouds: { color: '#7d5a5c', coverage: 0.5 } });
  const freed = deepMerge(raw, {
    // With the shutters down the projection reaches the horizon, so the sun is seen to rise.
    dome: { seams: 0.12, areas: [{ shape: 'disk', center: [0, 0], radiusM: 40000, show: 'projection' }] },
    time: { lock: null }, sun: { scale: 3.4, tint: '#ffe6c4' }, moon: { tint: '#ffffff', scale: 1.4, glow: 1, forcePhase: null },
    atmosphere: { tint: '#fff4ec', gradient: { mix: 0.12, day: { zenith: '#4c7fb4', horizon: '#d8dde0' },
      dusk: { zenith: '#3a4a74', horizon: '#f0b48c' }, night: { zenith: '#0c1424', horizon: '#26324a' } } },
    fog: { color: '#b9b4ae' }, clouds: { color: '#ffffff' },
  });
  const sky = new AincradSky({ renderer, scene, camera, northDeg: night.north, reduceFlicker: still ? true : 'auto',
    preset: relieved ? freed : locked, quality: 'auto' });
  sky.envIntensity = 0.5;
  const near = createNearWeather({ scene, camera, renderer, type: 'snow', intensity: 0.5, windDeg: 318, windSpeed: 1.5,
    brightness: 0.34, quality: sky.qualityName, snowArt: 'fine', snowSize: 0.3, reduceMotion: still });
  const cinema = createAincradCinemaPipeline(renderer, camera);
  cinema?.setMood('dusk');

  let air = { ...AIR.open }, dawn = relieved ? 1 : 0, dawnTarget = dawn, shadowKey = '', shadowAge = 0;
  const hue = new T.Color(AIR.open.hue), tint = new T.Color();
  const focus = new T.Vector3(0, 0, 0);

  function quarter(area, y) {
    if (area === 'sanctum') return AIR.sanctum;
    return y < -7 || area === 'nave' ? AIR.under : AIR.open;
  }
  function fitShadow(area, player) {
    // One fitted frustum per quarter, so the shadow of a pillar never swims as you walk.
    const inside = area === 'sanctum';
    const id = inside ? 'sanctum' : [Math.round(player.x / 18), Math.round(player.z / 18)].join();
    if (id !== shadowKey) {
      shadowKey = id;
      if (inside) focus.set(0, 0, -62);
      else focus.set(Math.round(player.x / 18) * 18, player.y - 1, Math.round(player.z / 18) * 18);
      const r = inside ? 31 : 30;
      Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 190 });
      key.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
    key.target.position.copy(focus);
  }

  function update(dt, player, area, live) {
    if (rising > 0 && (rising -= dt) <= 0) clock.setSpeed(1);
    sky.update(clock.tick(dt), dt, { previewSpeed: clock.speed ?? 1 });
    fitShadow(area, player);
    sky.applyLighting({ sun: key, hemi, fog: scene.fog, scene, distance: 95 });
    const goal = quarter(area, player.y);
    const step = 1 - Math.exp(-dt * 1.7);
    for (const name of ['fog', 'fill', 'key']) air[name] = lerp(air[name], goal[name], step);
    hue.lerp(tint.set(goal.hue), step);
    dawn = T.MathUtils.damp(dawn, dawnTarget, 0.35, dt);
    const day = 1 - sky.lighting.night;
    scene.fog.color.lerp(hue, 0.85 * (1 - dawn));
    scene.fog.density = air.fog * (1 - 0.35 * dawn);
    // Ember light from the moon, slate light from everything else.
    const night = 1 - dawn;
    key.color.lerp(EMBER, night);
    key.intensity = lerp(Math.max(key.intensity, 0.2) * 1.35, 4.6, night) * air.key;
    hemi.color.lerp(SLATE, night);
    hemi.groundColor.lerp(SOIL, night);
    hemi.intensity = lerp(hemi.intensity * 1.7 + 2.1 * day, 2, night) * air.fill;
    renderer.toneMappingExposure = lerp(1.05 + 0.3 * day, 1.05, night);
    rim.intensity = lerp(0.62, 0.25, dawn) * lerp(1, 0.7, day);
    rim.target.position.copy(player);
    rim.position.copy(player).add(tint2.set(-14, 9, 20));
    near.setOptions({ intensity: area === 'nave' ? 0 : lerp(0.5, 0.16, dawn), brightness: lerp(0.34, 0.9, dawn) });
    near.update(dt);
    // Animated casters: refresh every other frame while something is moving.
    shadowAge += dt;
    if (live && shadowAge > (touch ? 0.09 : 0.03)) {
      shadowAge = 0;
      renderer.shadowMap.needsUpdate = true;
    }
  }
  const tint2 = new T.Vector3();

  function relieve() {
    // The long shift ends. The projection takes the hour from the tower again, starting at first light.
    const first = daybreak(clock.tick(0));
    clock.setMs(first.ms);
    clock.setSpeed(150);
    sky.setPreset(freed);
    sky.setNorth(SUNRISE - first.az);
    dawnTarget = 1;
    cinema?.setMood('dawn');
    shadowKey = '';
  }
  // Let the sun clear the rim before the tower's own clock takes over.
  let rising = 0;
  function settle() { rising = 50; clock.setSpeed(still ? 30 : 45); }
  if (relieved) cinema?.setMood('afternoon');

  return {
    renderer, sky, clock, near, key, rim, cinema, relieve, settle, update,
    get dawn() { return dawn; },
    touchShadows() { renderer.shadowMap.needsUpdate = true; },
    render() { cinema ? cinema.render(scene) : renderer.render(scene, camera); },
    dispose() {
      sky.dispose();
      near.dispose();
      cinema?.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
    smoothstep,
  };
}
