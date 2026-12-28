// Floor 059 on the tower's shared sky (docs/shared/sky, S04): the dome, sun, moon, stars and clouds every floor sees.
// The floor adds only its own look. If the shared sky cannot be loaded, danac-world.js keeps its own simple gradient.
import * as THREE from 'three';

// environment.yaml: dome at 310 m, wind from WSW, steel visibility 50 % (the projector panels show).
const look = (id, zh, en, over) => ({
  id: `floor-059-${id}`, floor: 59, name: { zh, en },
  // The dome reaches on past the rim, so that its edge lies behind the hills: held at one hour, it would else end in a band of
  // the open sky at another hour, black at night.
  dome: { heightM: 310, seams: 0.4, edgeFeatherM: 1100, areas: [{ shape: 'disk', show: 'projection', radiusM: 14000 }] },
  stars: { brightness: 1.1, milkyWay: 1.0 },
  ...over
});

// 'live' follows the tower clock (JST). The other three hold the dome at one hour of the story of April 2024;
// the open sky past the rim keeps the tower clock on every floor.
export const SKY_LOOKS = {
  live: look('live', '第 59 層・現在時刻', 'Floor 59 · Tower time', {
    atmosphere: { turbidity: 1.3, exposure: 1.0 },
    clouds: { coverage: 0.38, density: 0.85, speed: 1.2, altitudeM: 1500, windDeg: 247 },
    fog: { density: 0.0021, horizonHaze: 0.4 }
  }),
  spring: look('spring', '第 59 層・四月晴風', 'Floor 59 · April breeze', {
    time: { lock: 12.5 },
    atmosphere: { turbidity: 1.2, exposure: 1.0 },
    clouds: { coverage: 0.38, density: 0.85, speed: 1.0, altitudeM: 1500, windDeg: 247 },
    fog: { density: 0.0021, horizonHaze: 0.4 }
  }),
  dusk: look('dusk', '第 59 層・黃金逆光', 'Floor 59 · Backlit sunset', {
    time: { lock: 17 }, // replaced by the hour of low sun, see lowSunHour()
    atmosphere: {
      turbidity: 2.6, exposure: 1.1,
      gradient: { mix: 0.6, day: { zenith: '#34466e', horizon: '#f0a264' }, dusk: { zenith: '#2b3a60', horizon: '#ec965a' }, night: { zenith: '#0c1428', horizon: '#3a3440' } }
    },
    sun: { tint: '#ffb066', intensity: 1.3 },
    clouds: { coverage: 0.45, density: 0.8, speed: 1.2, altitudeM: 1800, windDeg: 247 },
    fog: { density: 0.0026, horizonHaze: 0.55 }
  }),
  gust: look('gust', '第 59 層・鉛灰陣風', 'Floor 59 · Lead-grey gusts', {
    time: { lock: 15 },
    atmosphere: {
      turbidity: 3.2, exposure: 0.9, tint: '#e4eaf1',
      gradient: { mix: 0.5, day: { zenith: '#7f8b98', horizon: '#b4bfc9' }, dusk: { zenith: '#4b5059', horizon: '#857f80' }, night: { zenith: '#0c1016', horizon: '#1b2129' } }
    },
    clouds: { coverage: 0.9, density: 1.35, speed: 2.4, altitudeM: 900, windDeg: 247, color: '#d6dce3' },
    fog: { density: 0.0036, horizonHaze: 0.8 }
  }),
  // environment.yaml high_altitude_squall, the rarest of the four: driving rain at the top of the wind range
  squall: look('squall', '第 59 層・高空颮風', 'Floor 59 · High-altitude squall', {
    time: { lock: 15 },
    atmosphere: {
      turbidity: 4, exposure: 0.8, tint: '#d6dee8',
      gradient: { mix: 0.65, day: { zenith: '#56616e', horizon: '#8d99a5' }, dusk: { zenith: '#3b424c', horizon: '#6b6b72' }, night: { zenith: '#0a0e14', horizon: '#161c24' } }
    },
    clouds: { coverage: 1, density: 1.6, speed: 1.55, altitudeM: 700, windDeg: 247, color: '#aab3bd' },
    weather: { type: 'rain', intensity: 0.7 },
    fog: { density: 0.0042, horizonHaze: 0.9 }
  })
};

const MOONLIT = new THREE.Color(0x5f78a8);

// The dome's sun follows the real season, so a fixed hour would be night in December and full day in June.
function lowSunHour({ sunState, jstMidnight }, now, elevation = 6) {
  const start = jstMidnight(now);
  let hour = 19.5;
  while (hour > 14 && sunState(start + hour * 3600e3).el < elevation) hour -= 0.1;
  return Math.round(hour * 10) / 10;
}

/** Resolves when the whole sky is ready to draw. Rejects if a module or a shader fails: the caller keeps its own sky. */
export async function createDanacSky({ renderer, scene, camera, sun, hemi, look: first, quality = 'auto' }) {
  const [core, { AincradSky, loadSkyData }] = await Promise.all([
    import('../../shared/sky/sky-core.js'),
    import('../../shared/sky/sky-render.js')
  ]);
  const { AincradClock, validatePreset } = core;
  SKY_LOOKS.dusk.time.lock = lowSunHour(core, Date.now());
  for (const preset of Object.values(SKY_LOOKS)) {
    const wrong = validatePreset(preset);
    if (wrong.length) console.warn(preset.id, wrong);
  }
  loadSkyData().catch((error) => console.warn('共用星表未載入，使用替代星空', error));
  const clock = new AincradClock();
  let look = first;
  const sky = new AincradSky({ renderer, scene, camera, preset: SKY_LOOKS[first], quality, autoQuality: quality === 'auto' });
  sky.envIntensity = 1.35;
  sky.envHemiShare = 0.6;
  return {
    sky,
    /** Hour of the day in the sky one sees (a look may hold it still). */
    hours: () => SKY_LOOKS[look].time?.lock ?? clock.time.hours,
    setLook(name) { if (SKY_LOOKS[name]) { look = name; sky.setPreset(SKY_LOOKS[name]); sky.update(clock.tick(0), 0); sky.refreshLighting(); } },
    /** Returns how bright the day is (1 = noon, 0 = night) for what the scene lights do not reach. */
    update(dt) {
      sky.update(clock.tick(dt), dt);
      sky.applyLighting({ sun, hemi, fog: scene.fog, scene, distance: 190 });
      const { night } = sky.lighting;
      // The town must stay walkable at night: a floor under the fill light, and the eye opens a little.
      hemi.intensity = Math.max(hemi.intensity, 2.6 * night);
      hemi.color.lerp(MOONLIT, 0.7 * night);
      hemi.groundColor.lerp(MOONLIT, 0.35 * night);
      renderer.toneMappingExposure = 1.15 + 0.3 * night;
      return THREE.MathUtils.clamp((sun.intensity + 1.4 * (1 - night)) / 3.4, 0.16, 1);
    }
  };
}
