// What is behind the shutters: the sky every floor of the tower shares, and the hour it keeps · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { AincradClock, deepMerge, resolvePreset, skyState, jstMidnight } from '../../shared/sky/sky-core.js';
import { AincradSky, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';

const HOUR = 3600000, { asin, max, min, PI } = Math, { lerp, smoothstep } = T.MathUtils;
// Whoever hung the lamp chose the place with care: seen from the square, the morning sun comes to stand exactly behind it.
const SEAT = 25;
// Nothing of the shared night is left once the shutters are down. The sky is the tower's own again, a little warmer.
const OPEN = {
  dome: { seams: 0, areas: [{ shape: 'disk', center: [0, 0], radiusM: 6e6, show: 'projection' }] },
  time: { lock: null }, sun: { scale: 3, tint: '#ffe9cc' }, moon: { tint: '#ffffff', scale: 1.6, glow: 1.2, forcePhase: null },
  atmosphere: { turbidity: 2.6, tint: '#fff6ee', gradient: { mix: 0.16, day: { zenith: '#4c7fb4', horizon: '#d8dde0' }, dusk: { zenith: '#35477a', horizon: '#f2ab7c' }, night: { zenith: '#0a1122', horizon: '#1f2c48' } } },
  fog: { color: null }, clouds: { color: '#ffffff', coverage: 0.52, density: 0.8, speed: 1, altitudeM: 1400 }, stars: { brightness: 1, milkyWay: 1 },
};
// How the city is lit when the sun stands so many degrees up: colour and strength of the sun, of the sky, of what the ground throws back, and of the air.
const hours = [
  { el: -14, key: [0.6, 0.77, 1], power: 0, sky: [0.07, 0.11, 0.21], ground: [0.024, 0.028, 0.04], horizon: [0.05, 0.08, 0.15], tint: [0.03, 0.05, 0.1], haze: 0, exposure: 1.36, sat: 1.05 },
  { el: -5, key: [1, 0.4, 0.2], power: 0, sky: [0.13, 0.17, 0.32], ground: [0.045, 0.044, 0.055], horizon: [0.36, 0.2, 0.17], tint: [0.08, 0.085, 0.14], haze: 0.25, exposure: 1.34, sat: 1.08 },
  { el: 0.5, key: [1, 0.37, 0.13], power: 4.4, sky: [0.23, 0.26, 0.42], ground: [0.1, 0.07, 0.062], horizon: [0.92, 0.46, 0.27], tint: [0.19, 0.155, 0.18], haze: 1.5, exposure: 1.18, sat: 1.12 },
  { el: 7, key: [1, 0.55, 0.26], power: 8.4, sky: [0.32, 0.38, 0.55], ground: [0.15, 0.115, 0.09], horizon: [0.92, 0.62, 0.4], tint: [0.24, 0.21, 0.215], haze: 1.5, exposure: 1.02, sat: 1.12 },
  { el: 25, key: [1, 0.74, 0.48], power: 10, sky: [0.4, 0.49, 0.68], ground: [0.2, 0.165, 0.13], horizon: [0.78, 0.7, 0.6], tint: [0.25, 0.27, 0.31], haze: 0.66, exposure: 0.92, sat: 1.18 },
  { el: 60, key: [1, 0.92, 0.8], power: 10.6, sky: [0.46, 0.57, 0.78], ground: [0.24, 0.215, 0.18], horizon: [0.7, 0.74, 0.78], tint: [0.27, 0.32, 0.38], haze: 0.5, exposure: 0.86, sat: 1.06 },
];

// Outside the shutters it has always been the same late, clear hour, straight ahead of whoever steps out.
const OUTSIDE = { el: 8, bearing: 86 };

export function createDaybreak({ renderer, scene, camera, still = false, touch = false } = {}) {
  let sky = null, clock = null, preset = null, making = null, until = null, broken = false, disposed = false;
  const light = { el: -90, day: 0, way: new T.Vector3(0, 0.42, -0.9), key: new T.Color(), power: 0, sky: new T.Color(), ground: new T.Color(), horizon: new T.Color(), far: new T.Color(0.6, 0.62, 0.7), tint: new T.Vector3(), haze: 0, exposure: 1, sat: 1, moon: false }, mix = new T.Color();

  const sunAt = ms => skyState(ms, preset).dome.sun;
  // The minute before noon at which the sun has climbed so far. In the depth of winter it may never quite get there.
  function climbs(ms, el) { const day = jstMidnight(ms); let a = day + 3 * HOUR, b = day + 11.8 * HOUR; for (let i = 0; i < 18; i++) { const mid = (a + b) / 2; if (sunAt(mid).el < el) a = mid; else b = mid; } return b; }
  function sinks(ms, el) { const day = jstMidnight(ms); let a = day + 12 * HOUR, b = day + 19.5 * HOUR; for (let i = 0; i < 18; i++) { const mid = (a + b) / 2; if (sunAt(mid).el > el) a = mid; else b = mid; } return b; }
  function face(ms) { sky.setNorth(-sunAt(climbs(ms, SEAT)).az); }

  // Built while the player is busy elsewhere, so that the shutters do not stick when they are asked to open.
  function prepare(target) {
    return making ??= (async () => {
      try {
        const [shared] = await Promise.all([loadPreset(new URL('../../shared/sky/presets/floor-068.json', import.meta.url).href), loadSkyData().catch(() => {})]), open = deepMerge(shared, OPEN);
        if (disposed) return false;
        preset = resolvePreset(open); clock = new AincradClock();
        sky = new AincradSky({ renderer, scene, camera, preset: open, quality: touch ? 'mobile' : 'auto', reduceFlicker: still ? true : 'auto', twinkle: still ? 0 : 1 });
        sky.setEnvironment(false); face(clock.tick(0)); sky.update(clock.tick(0), 0); await sky.precompile({ renderTarget: target });
        if (disposed) return false;
        sky.group.visible = false; return true;
      } catch (error) { console.warn('Floor 068: the shared sky did not open', error); broken = true; sky?.group && (sky.group.visible = false); return false; }
    })();
  }
  function read() {
    // Without the shared sky there is still a morning, only a plainer one.
    const L = sky && !broken ? sky.lighting : null, y = L ? L.sunDir.y : 0.42; light.el = asin(max(-1, min(1, y))) * 180 / PI; light.moon = !!L?.isMoon;
    if (L) { light.way.copy(L.keyDir); light.far.copy(L.fogColor); } light.way.y = max(light.way.y, 0.035); light.way.normalize();
    let i = 1; while (i < hours.length - 1 && hours[i].el < light.el) i++; const a = hours[i - 1], b = hours[i], k = max(0, min(1, (light.el - a.el) / (b.el - a.el)));
    for (const n of ['key', 'sky', 'ground', 'horizon']) light[n].setRGB(...a[n]).lerp(mix.setRGB(...b[n]), k); for (let q = 0; q < 3; q++) light.tint.setComponent(q, lerp(a.tint[q], b.tint[q], k));
    for (const n of ['power', 'haze', 'exposure', 'sat']) light[n] = lerp(a[n], b[n], k);
    if (light.moon && light.el < -3) { light.key.setRGB(0.6, 0.77, 1); light.power = max(light.power, 7 * (L.keyIntensity ?? 0)); light.haze = 0.1; }
    light.day = smoothstep(light.el, -9, 6); return light;
  }
  return {
    light, prepare, read,
    get sky() { return sky; }, get clock() { return clock; }, get ready() { return !!sky?.ready && !broken; }, get running() { return until != null; },
    show(on) { if (sky) sky.group.visible = on && !broken; },
    // A hundred years of mornings come in at once: the sun is brought from under the edge of the world to where the lamp was, in so many seconds.
    begin(seconds) { if (!sky || broken) return; const now = clock.sync(), from = climbs(now, -4), to = climbs(now, SEAT); face(now); clock.setMs(from); clock.setSpeed((to - from) / 1000 / seconds); until = to; sky.update(from, 0, { previewSpeed: clock.speed }); sky.refreshLighting({ environment: false }); },
    // For somebody who has found the way out before it was day in there.
    outlook() { if (!sky || broken) return false; const ms = sinks(clock.tick(0), OUTSIDE.el); sky.setNorth(OUTSIDE.bearing - sunAt(ms).az); clock.setMs(ms); clock.setSpeed(1); sky.update(ms, 0); sky.refreshLighting({ environment: false }); return true; },
    // From then on it goes by the clock of the tower, like everybody else.
    arrive() { if (until == null) return; clock.setMs(until); clock.setSpeed(1); until = null; sky.update(clock.ms, 0); sky.refreshLighting({ environment: false }); },
    update(dt) { if (!sky || broken) return; const ms = clock.tick(dt); if (until != null && ms >= until) this.arrive(); else sky.update(ms, dt, { previewSpeed: clock.speed ?? 1 }); },
    dispose() {
      disposed = true;
      // The current shared sky owns a separate offscreen LUT scene. Its
      // fullscreen quad isn't under sky.group, which sky.dispose traverses.
      sky?.lutScene?.traverse(o => o.geometry?.dispose());
      sky?.dispose();
    },
  };
}
