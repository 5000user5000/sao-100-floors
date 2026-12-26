// Where you look from: the shared follow camera against this floor's walls, lock-on, and staged shots · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { createFollowCamera } from '../../shared/camera/follow-camera.js';

const { damp, clamp, smoothstep } = T.MathUtils, { sin, cos, atan2, exp, max, min } = Math;
const wrap = a => atan2(sin(a), cos(a));
export const FOV = 52;

export function createEye({ camera, hero, walk, feel }) {
  const pos = hero.body.position, aim = new T.Vector3(), foeAt = new T.Vector3(), spot = new T.Vector3();
  const cast = (o, d, far) => { const k = walk.ray(o.x, o.y, o.z, o.x + d.x * far, o.y + d.y * far, o.z + d.z * far, { crest: true }); return k < 1 ? k * far : Infinity; };
  // The player's centre can come within .32 m of a wall. Leave the lens on this side even then.
  const follow = createFollowCamera({ distance: 4.4, height: 1.52, minDistance: 0.16, wallGap: 0.22, probeRadius: 0.17, easeOut: 3.4, follow: 15, fadeStart: 1.1, fadeEnd: 0.6, cast });
  let yaw = 0, pitch = 0.1, reach = 4.4, lean = 0, byFire = 0, film = null, photo = null;
  const V = a => a.isVector3 ? a.clone() : new T.Vector3(...a);
  const lens = fov => { if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } };

  return {
    follow,
    get yaw() { return yaw; }, set yaw(v) { yaw = v; }, get pitch() { return pitch; }, set pitch(v) { pitch = v; },
    get film() { return film; }, set photo(v) { photo = v; }, get photo() { return photo; },
    turn(dx, dy) { yaw -= dx * 0.0042; pitch = clamp(pitch + dy * 0.0034, -0.62, 1.25); },
    zoom(d) { reach = clamp(reach + d, 2.6, 8); },
    face(angle, p = 0.1) { yaw = angle; pitch = p; byFire = 0; follow.reset(); },
    reset() { follow.reset(); },

    // A shot is { at, to, look, lookTo, seconds, fov, run, each }. Positions ease from one to the other.
    play(shots, { passing = false } = {}) {
      film?.done(true);
      return new Promise(resolve => {
        film = { shots: shots.map(s => ({ ...s, at: V(s.at), to: V(s.to ?? s.at), look: V(s.look), lookTo: V(s.lookTo ?? s.look) })), i: 0, age: 0, passing, done(skipped) { film = null; follow.reset(); resolve(skipped); } };
        film.shots[0].run?.();
      });
    },
    roll(dt) {
      if (!film) return; film.age += dt; const shot = film.shots[film.i]; shot.each?.(dt, film.age, film.age / shot.seconds);
      if (!film || film.age < shot.seconds) return;
      film.i++; film.age = 0; if (film.i >= film.shots.length) film.done(false); else film.shots[film.i].run?.();
    },

    update(dt, { target = null, riding = false, climbing = false, tight = 1, sitting = false, hearth } = {}) {
      if (photo) { camera.position.set(...photo.at); camera.lookAt(...photo.look); lens(photo.fov ?? FOV); hero.show(!photo.alone); return; }
      if (film) {
        const s = film.shots[film.i], k = smoothstep(film.age / s.seconds, s.at.equals(s.to) ? 0 : -0.15, 1.15);
        camera.position.lerpVectors(s.at, s.to, k); camera.lookAt(aim.lerpVectors(s.look, s.lookTo, k)); lens(s.fov ?? FOV); hero.show(!!s.hero || film.passing); return;
      }
      if (target) {
        // Yaw leads a little, so a circling foe stays in front rather than under your arm.
        yaw += wrap(atan2(pos.x - target.pos.x, pos.z - target.pos.z) - yaw) * (1 - exp(-dt * 6.5));
        const rise = atan2(target.pos.y + (target.boss ? 1.4 : 0.4) - pos.y, max(2, Math.hypot(target.pos.x - pos.x, target.pos.z - pos.z)));
        pitch = damp(pitch, clamp((target.boss ? 0.06 : 0.17) - rise * 0.7, -0.5, 0.9), 4, dt);
      }
      const arm = riding ? 7.4 : climbing ? 4.6 : sitting ? 3.4 : target?.boss ? max(reach, 6) : reach * tight;
      follow.setOptions({ distance: damp(follow.options.distance, arm * (camera.aspect < 0.8 ? 1.25 : 1), 3, dt), height: damp(follow.options.height, sitting ? 0.95 : target?.boss ? 1.8 : riding ? 1.2 : 1.52, 4, dt) });
      const across = hearth && (hearth.x - pos.x) * cos(yaw) - (hearth.z - pos.z) * sin(yaw);
      const ahead = hearth && (pos.x - hearth.x) * sin(yaw) + (pos.z - hearth.z) * cos(yaw);
      const aligned = hearth && !target ? (1 - smoothstep(Math.abs(across), 0.16, 0.82)) * smoothstep(ahead, 0, 0.8) * (1 - smoothstep(ahead, 2.1, 3.2)) : 0;
      byFire = damp(byFire, aligned, 4, dt);
      follow.update(pos, yaw, pitch + byFire * max(0, 0.46 - pitch), dt); follow.apply(camera); hero.show(follow.state.opacity > 0.02);
      lean = damp(lean, target ? 1 : 0, 5, dt);
      if (lean > 0.01) {
        const { lookAt } = follow.state; if (target) foeAt.set(target.pos.x, target.pos.y + (target.boss ? 2.2 : (target.tall ?? 1.7) * 0.55), target.pos.z);
        aim.set(lookAt.x, lookAt.y, lookAt.z).lerp(foeAt, lean * (target?.boss ? 0.36 : 0.28)); camera.lookAt(aim);
      }
      const v = feel.step(dt, false);
      // Over the right shoulder in a duel, so the blow you are reading is never behind your own head.
      const want = (lean * (target?.boss ? 0.8 : 0.46) + byFire * 1.8) * min(1, follow.state.arm / 4), c = camera.position, k = want > 0.02 ? walk.ray(c.x, c.y, c.z, c.x + cos(yaw) * (want + 0.2), c.y, c.z - sin(yaw) * (want + 0.2)) : 1, shoulder = max(0, k * (want + 0.2) - 0.2);
      c.x += v.x + cos(yaw) * shoulder; c.y += v.y; c.z += v.z - sin(yaw) * shoulder;
      if (byFire > 0.01 && lean <= 0.01) {
        const { x, y, z } = follow.state.lookAt;
        camera.lookAt(x + cos(yaw) * shoulder * 0.17, y, z - sin(yaw) * shoulder * 0.17);
      }
      camera.rotateZ(v.roll); lens(FOV - v.fov + (riding ? 6 : 0));
    },
    // Where something stands in the picture, from 0 to 1. Nothing for what is behind you.
    project(at, up = 0) { spot.set(at.x, at.y + up, at.z).project(camera); return spot.z < 1 ? { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 } : null; },
  };
}
