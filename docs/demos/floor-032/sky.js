// AI-assisted · shared tower ephemeris, valley mist and local fill lights.
import * as T from 'three';
import { AincradClock, jstToMs } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData } from '../../shared/sky/sky-render.js';

const preset = {
  id: 'floor-032',
  floor: 32,
  name: { zh: '藏風谷晨市', en: 'Morning Market' },
  dome: { heightM: 380 },
  atmosphere: {
    exposure: 0.92,
    gradient: {
      mix: 0.28,
      day: { zenith: '#427cb2', horizon: '#cee0ec' },
      dusk: { zenith: '#455e8e', horizon: '#ffb379' },
      night: { zenith: '#0c1836', horizon: '#354d6a' },
    },
  },
  fog: { density: 0.0051, horizonHaze: 0.43 },
  clouds: { coverage: 0.31, density: 0.81, speed: 0.32, altitudeM: 1600, windDeg: 66 },
  stars: { brightness: 1.18, milkyWay: 1.12 },
  moon: { glow: 1.4 },
};

// Fix both the season and lunar phase for comparable previews, without altering the host clock.
const preview = {
  dawn: jstToMs(2026, 9, 26, 8, 15),
  day: jstToMs(2026, 9, 26, 12),
  dusk: jstToMs(2026, 9, 26, 17, 5),
  night: jstToMs(2026, 9, 26, 21),
};

export async function prepareStars() {
  if (!(await loadStarData())) throw Error('Shared Sky · bsc5.bin');
}

// Lanterns in the original V5 street mesh repeat every 10 2/3 metres.
// Localized warm bounce on the facades and paving without eight extra point lights.
export function lampBounce(shader, lamps, night) {
  shader.uniforms.valeNight = night;
  shader.uniforms.marketLamps = lamps;
  shader.vertexShader = 'varying vec3 valeSite;\n' + shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\nvaleSite = position;',
  );
  shader.fragmentShader =
    'varying vec3 valeSite; uniform float marketLamps; uniform float valeNight;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (marketLamps > 0.0 && valeSite.z > -34. && valeSite.z < 13.) {
        vec3 d = vec3(abs(valeSite.x) - 5.7, valeSite.y - 3.48,
          valeSite.z - clamp(floor(valeSite.z * 3. / 32.), -3., 0.) * 32. / 3. - 16. / 3.);
        float r2 = dot(d,d);
        float glass = 1.0 - smoothstep(0.08, 0.125, r2);
        float halo = max(0., 1. - r2 / 39.);
        totalEmissiveRadiance += marketLamps * vec3(1., .52, .17) *
          diffuseColor.rgb * (8. * glass + halo * halo * 2.2 / (1. + .34 * r2));
      }
      // The two rows of bridge lamps are interrupted at the central pavilion.
      if (marketLamps > 0.0 && valeSite.z < -26. && valeSite.z > -110.) {
        float bay = floor((-valeSite.z - 26.) / 12.);
        if (bay != 3.) {
          vec3 d = vec3(abs(valeSite.x) - 4.16, valeSite.y - 3.45,
            valeSite.z + 32. + bay * 12.);
          vec3 glassBox = abs(d) - vec3(.231, .311, .231);
          float glass = 1. - smoothstep(0., .035, max(max(glassBox.x, glassBox.y), glassBox.z));
          float pool = max(0., 1. - dot(d,d) / 36.);
          totalEmissiveRadiance += marketLamps * vec3(1., .52, .17) *
            diffuseColor.rgb * (4. * glass + .48 * pool * pool);
        }
      }
      // A little cool skylight on the trail, fading in beyond the bridge abutment.
      float path = smoothstep(102., 114., -valeSite.z) * (1. - smoothstep(2., 4., abs(valeSite.x)));
      totalEmissiveRadiance += valeNight * path * diffuseColor.rgb * vec3(.033, .061, .106);
      `,
    );
}

const daySky = new T.Color(0xc3dfff), nightSky = new T.Color(0x779cd1);
const dayGround = new T.Color(0xcebbab), nightGround = new T.Color(0x465675);
const morningFog = new T.Color(0xbad0de), eveningFog = new T.Color(0xe5ac93);
const nightFog = new T.Color(0x324765);
const smooth = T.MathUtils.smoothstep;

export function marketSky(renderer, scene, camera, sun, lamps, night, refreshShadow) {
  const clock = new AincradClock();
  const sky = new AincradSky({ renderer, scene, camera, preset });
  const hemi = new T.HemisphereLight();
  const oven = new T.PointLight(0xffa557, 1, 5.4);
  const florist = new T.PointLight(0xffca86, 0, 5);
  oven.position.set(3.28, 1.68, 24);
  florist.position.set(-2.64, 1.96, 23.1);
  scene.add(hemi, oven, florist);
  const lastDir = new T.Vector3();
  let key, mood, previous = 0, lastStamp, lastRefresh;

  function update(t, force = false) {
    const dt = previous && t ? T.MathUtils.clamp(t - previous, 0, 0.05) : 0;
    previous = t;
    const ms = clock.tick(dt);
    // Quiet mode freezes the wind, not the real tower clock. Force a lighting refresh
    // on a time jump. When dt stays at zero, refresh the shared light every 10s
    // (solar drift below 0.05 degrees) without advancing the clouds or twinkle.
    if (force || (clock.following && (Math.abs(ms - lastStamp) > 1000 ||
        (!dt && Math.abs(ms - lastRefresh) > 10000)))) {
      sky.setPreset(preset);
      lastRefresh = ms;
    }
    lastStamp = ms;
    sky.update(ms, dt);
    const L = sky.lighting;
    sky.applyLighting({ sun, hemi, fog: scene.fog, distance: 240 });
    const east = L.sunDir.x > 0;
    const twilight = 1 - smooth(L.sunDir.y, 0.04, 0.36);
    const dark = L.night;
    night.value = dark;
    mood = key === 'sync'
      ? dark > 0.55 ? 'night' : L.sunDir.y > 0.36 ? 'day' : east ? 'dawn' : 'dusk'
      : key;
    lamps.value = Math.max(dark, twilight * (east ? 0.38 : 0.88));
    oven.intensity = 1.05 + lamps.value * 11;
    florist.intensity = lamps.value * 9;
    // Lift the shadow side for the narrow market. Keep the shared sun/moon colour
    // and intensity variation, including the low-light period around a new moon.
    hemi.color.lerp(daySky, 0.78).lerp(nightSky, dark);
    hemi.groundColor.lerp(dayGround, 0.82).lerp(nightGround, dark);
    scene.environmentIntensity = scene.environment ? 0.15 - dark * 0.105 : 0;
    scene.environmentRotation.y = Math.atan2(L.sunDir.z, L.sunDir.x);
    hemi.intensity = 1.32 - 0.21 * dark - scene.environmentIntensity;
    scene.fog.color.lerp(morningFog, 0.8).lerp(eveningFog, east ? 0 : twilight)
      .lerp(nightFog, dark);
    scene.fog.density += twilight * 0.0013 + dark * 0.0008;
    scene.background.copy(scene.fog.color);
    // Below the horizon the key can have zero intensity and a near-horizontal
    // direction. Fade out grazing direct light before the contact mask degenerates.
    sun.intensity *= smooth(L.keyDir.y, 0.035, 0.095);
    const dir = L.keyDir;
    if (sun.intensity === 0) {
      if (!lastDir.lengthSq()) {
        lastDir.set(0, 1, 0);
        refreshShadow(lastDir);
      }
      sun.position.copy(sun.target.position).addScaledVector(lastDir, 240);
    } else if (force || lastDir.distanceToSquared(dir) > 0.000001) {
      lastDir.copy(dir);
      refreshShadow(lastDir);
    } else {
      sun.position.copy(sun.target.position).addScaledVector(lastDir, 240);
    }
  }

  update.mood = () => mood;
  update.describe = () => sky.describe();
  update.setDaylight = (name) => {
    if (name !== 'sync' && (typeof name !== 'string' || !Object.hasOwn(preview, name))) return false;
    if (key === name) return true;
    key = name;
    if (key === 'sync') clock.sync();
    else {
      clock.setMs(preview[key]);
      clock.setSpeed(0);
    }
    update(previous, true);
    return true;
  };
  update.dispose = () => {
    // Shared Sky v0.2 disposes the LUT material and targets but not its off-scene quad.
    sky.lutScene.traverse((object) => object.geometry?.dispose());
    sky.dispose();
    scene.remove(hemi, oven, florist);
  };
  return update;
}
