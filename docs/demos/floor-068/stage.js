// Moon, shadows, air and weather for the whole floor · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { createNearWeather } from '../../shared/near-weather/near-weather.mjs';
import { createLens, airs } from './lens.js';
import { createFirmament } from './firmament.js';
import { createDaybreak } from './daybreak.js';
import { createMirror } from './mirror.js';
import { createFlock } from './flock.js';
import { air } from './surface.js';
import { moon } from './level/index.js';

const { damp, lerp, smoothstep } = T.MathUtils, { min, max, atan, round, sin } = Math;
const NIGHT = { moon: new T.Color(0.6, 0.77, 1), key: 2.5, sky: new T.Color(0.085, 0.135, 0.26), ground: new T.Color(0.026, 0.03, 0.042), horizon: new T.Color(0.05, 0.085, 0.17) };

export function createStage({ canvas, scene, camera, touch = false, still = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x151621, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false;

  // The moon is a lamp on a chain, so its rays spread. One narrow shadow map follows the traveller.
  const key = new T.SpotLight(NIGHT.moon, NIGHT.key, 0, 1.5, 0, 0);
  key.position.fromArray(moon.at); key.castShadow = true; key.shadow.mapSize.setScalar(touch ? 1024 : 2048); key.shadow.normalBias = 0.06; key.shadow.bias = -0.0004; key.shadow.radius = 2.2;
  scene.add(key, key.target);
  air.uMoonAt.value.fromArray(moon.at); air.uMoonColor.value.copy(NIGHT.moon); air.uSky.value.copy(NIGHT.sky); air.uGround.value.copy(NIGHT.ground); air.uHorizon.value.copy(NIGHT.horizon);

  const lens = createLens(renderer, { samples: touch ? 0 : 4, steps: touch ? 10 : 20 });
  lens.moonAt.value.fromArray(moon.at); lens.moonColor.value.copy(NIGHT.moon); lens.halo.value = 0.62;
  const heaven = createFirmament(scene, { still }), mirror = createMirror({ scale: touch ? 0.25 : 0.42 });
  const near = createNearWeather({ scene, camera, renderer, type: 'snow', intensity: 0.42, windDeg: 318, windSpeed: 1.2, brightness: 0.4, snowArt: 'fine', snowSize: 0.26, reduceMotion: still });

  const flock = createFlock(scene, touch ? 14 : 30), abroad = [82, -36, 12], near1 = [34, 5, 30], overhead = [6, 58, -70], broad = [74, 9, 62];
  const daybreak = createDaybreak({ renderer, scene, camera, still, touch }), sunny = daybreak.light, seat = new T.Vector3(...moon.at);
  const focus = new T.Vector3(1e9, 0, 0), goal = new T.Vector3(), aimed = new T.Vector3(), way = new T.Vector3(); let quarter = 'open', shadowAge = 1, time = 0, sway = 0, above = 1, dawn = 0, dawnGoal = 0, pace = 0.12, flame = 1, flameGoal = 1, lamps = 1, span = 0, frame = null, outside = 0, looked = false;
  const night = touch ? 24 : 34, bright = touch ? 30 : 56;
  function aim(player, sun) {
    // Move the map in steps, so that edges do not crawl while walking.
    const at = frame?.at ?? player, want = frame?.reach ?? (sun ? bright : night); goal.set(round(at.x / 6) * 6, round(at.y / 6) * 6, round(at.z / 6) * 6);
    // The lamp hung close by. The sun does not.
    if (sun) way.copy(goal).addScaledVector(sunny.way, 520); else way.copy(seat);
    if (goal.distanceToSquared(focus) < 1 && way.distanceToSquared(aimed) < 0.3 && span === want) return false;
    focus.copy(goal); aimed.copy(way); span = want; key.position.copy(way); key.updateMatrixWorld(); key.target.position.copy(focus); key.target.updateMatrixWorld();
    const far = way.distanceTo(focus), shot = key.shadow, deep = max(95, span * 1.9); shot.normalBias = 0.06 * max(1, span / 40);
    shot.focus = atan(span / far) / key.angle; shot.camera.near = max(6, far - deep); shot.camera.far = far + max(70, span * 1.4); key.distance = 0; shot.camera.updateProjectionMatrix();
    return true;
  }
  return {
    renderer, scene, key, lens, heaven, mirror, near, focus, daybreak,
    // A staged shot may want its shadows somewhere else than around the player: { at, reach }.
    get frame() { return frame; }, set frame(v) { frame = v; }, get flame() { return flame; },
    get time() { return time; }, get dawn() { return dawn; },
    enter(name) { if (quarter === name) return; quarter = name; heaven.shelter(name === 'under' || name === 'dark' || name === 'hall', name === 'rim'); looked = false; },
    // The lamp can keep a little flame without lighting the whole city.
    prepare: () => daybreak.prepare(lens.full),
    relieve(now = false, seconds = 24, lampOut = false) {
      dawnGoal = 1; flameGoal = lampOut ? 0 : 0.14; pace = 2.6 / seconds;
      if (now) { dawn = 1; flame = flameGoal; daybreak.arrive(); }
      else daybreak.begin(seconds);
    },
    set fade(value) { lens.finish.uFade.value = value; },
    // Somebody puts the lamp out. Until the shutters open there is only what the city keeps for itself.
    snuff() { flameGoal = 0; },
    // Every lamp and window at once, from 0 to 1. Only somebody who has charge of them should do this.
    lamps(k) { lamps = k; },
    // How far the moon has been set swinging, by a bell or by worse.
    shake(amount) { sway = amount; },
    touchShadows() { renderer.shadowMap.needsUpdate = true; },
    update(dt, player, live = true) {
      time += dt; air.uTime.value = time; air.uLamps.value = damp(air.uLamps.value, lamps, 2.6, dt);
      dawn = dawnGoal > dawn ? min(1, dawn + dt * pace) : dawn; flame = damp(flame, flameGoal, 1.6, dt);
      // Let the last shot fade back into the hall at the tower's current hour.
      if (dawn === 1 && !daybreak.running) lens.finish.uFade.value = max(0, lens.finish.uFade.value - dt / 0.7);
      // The sky beyond the shutter keeps its own hours, even before the watch ends.
      const rim = quarter === 'rim'; outside = rim ? damp(outside, 1, 2.6, dt) : 0; if (rim && !dawnGoal && !looked && daybreak.ready) looked = daybreak.outlook(); const early = rim && !dawnGoal && looked; if (dawnGoal || early) { daybreak.update(dt); daybreak.read(); }
      const open = early ? outside : smoothstep(dawn, 0, 0.55), day = open * sunny.day, sun = early || dawnGoal > 0 && flame - flameGoal < 0.06, own = 0.32 + 0.68 * flame, inside = quarter === 'under' || quarter === 'dark' || quarter === 'hall';
      // Nothing above ground is drawn from below, so nothing would stop the moon there.
      above = damp(above, quarter === 'under' || quarter === 'dark' || sun && quarter === 'hall' ? 0 : 1, 3, dt);
      if (sun) { key.color.copy(sunny.key); key.intensity = sunny.power * open * above; } else { key.color.copy(NIGHT.moon); key.intensity = NIGHT.key * flame * above; }
      air.uMoonColor.value.copy(NIGHT.moon).multiplyScalar(flame); lens.halo.value = sun ? 0 : 0.62; lens.moonColor.value.copy(key.color).multiplyScalar(sun ? open * min(1.6, sunny.power / 6) : flame);
      if (sun) lens.moonAt.value.copy(camera.position).addScaledVector(sunny.way, 4000); else lens.moonAt.value.copy(seat);
      for (const [u, from, to] of [[air.uSky, NIGHT.sky, sunny.sky], [air.uGround, NIGHT.ground, sunny.ground], [air.uHorizon, NIGHT.horizon, sunny.horizon]]) u.value.copy(from).multiplyScalar(own).lerp(to, open);
      lens.haze.value.copy(sunny.key).multiplyScalar(sunny.haze * open); air.uCold.value = rim ? 0.4 * (1 - day) : max(flame, dawn * (1 - sunny.day) * 0.58); air.uDay.value = day; air.uDayTint.value.copy(sunny.key).multiplyScalar(2.3).lerp(sunny.sky, 0.18); air.uSunWay.value.copy(sunny.way);
      air.uRim.value = rim ? 1 : 0; lens.slit.value = rim && sun ? smoothstep(sunny.way.x, 0.2, 0.6) * open : 0;
      // The baked moonlight serves for the sun as long as the sun is not far from where the moon hung.
      air.uBaked.value = rim ? 0 : sun ? smoothstep(sunny.way.y * 0.4226 - sunny.way.z * 0.9063, 0.9, 0.985) : 1;
      air.uBlinds.value = sun && !early ? max(0, min(1, dawn * 2.2 - max(sunny.way.y, 0) * 1.1)) : 1; air.uSunPane.value.copy(sunny.key).multiplyScalar(sun && inside ? sunny.power * open * 1.9 : 0);
      heaven.rimDay.value = dawnGoal || early ? sunny.day : daybreak.outsideDay;
      heaven.open.value = early ? 1 : dawn; heaven.glow.value = flame; heaven.day(sunny, open, camera.position); daybreak.show((dawn > 0 || early) && !inside);
      if (rim) flock.fly(abroad, near1, sun ? 0.45 : 0, sunny); else flock.fly(overhead, broad, inside ? 0 : smoothstep(dawn, 0.55, 1) * smoothstep(sunny.el, -4, 4), sunny);
      if (aim(player, sun) && key.intensity > 0.01) renderer.shadowMap.needsUpdate = true;
      shadowAge += dt; if (live && key.intensity > 0.01 && shadowAge > (touch ? 0.09 : 0.03)) { shadowAge = 0; renderer.shadowMap.needsUpdate = true; }
      sway = damp(sway, 0, 0.35, dt); heaven.update(time, sway * sin(time * 0.9));
      lens.breathe(quarter, dt, open, sunny, rim ? smoothstep(player.x, 45, 57) : 0); near.setOptions({ intensity: quarter === 'open' || quarter === 'high' || quarter === 'old' ? lerp(0.42, 0.1, open) : 0 }); near.update(dt);
    },
    render(hide) { renderer.info.reset(); lens.render(scene, camera, (r, s, c) => mirror.draw(r, s, c, hide)); },
    dispose() { daybreak.dispose(); near.dispose(); lens.dispose(); mirror.dispose(); key.shadow.dispose(); renderer.dispose(); },
    airs, lerp,
  };
}
