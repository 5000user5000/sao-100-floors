// The ONE place that knows how the view is controlled. Scenes only write `cam.pos` (feet position) and `cam.heading`
// (radians from +x toward +z, the way the body faces); everything specific to the view mode lives here, so changing mode
// means changing this file, not the loop or the scenes. Third person: the shared spring-arm camera (shared/camera/follow-camera.js)
// sits behind the avatar and a little to the right of it; dragging turns the body and the camera follows (heading stays the one direction
// that walking, the minimap arrow and the sword swing all read); vertical drag tilts the arm.
import {createFollowCamera} from '../../shared/camera/follow-camera.js';

const ARM = 3.6, PIVOT_HEIGHT = 1.5, SHOULDER = 0.55, PITCH_REST = 0.2, PITCH_MIN = 0.02, PITCH_MAX = 1.1;   // metres / radians
const LOOK_UP = 1.15, LOOK_DOWN = 0.9;   // look.pitch limits; view pitch = PITCH_REST - look.pitch, so up to ~-0.95 rad (54 deg up): the 840 m pillars sit ~34 deg up from the floor
// Leaning over a brink. Looking down hard swings the spring arm UP and BACK, which is the wrong way at a cliff edge: the deck you stand on
// then fills the screen. Past LEAN_FROM the eye slides to your own head and out over the lip instead, which is what leaning on a rail does.
// Only the camera moves, never the player, and only where the scene sets cam.brink (hollow3d does it on the gallery): elsewhere it is 0 and nothing changes.
const LEAN_FROM = 0.45, LEAN_FULL = 0.9, LEAN_DROP = 0.3;   // 0.45 rad is ~14 deg below level, so resting and talking are untouched; by 0.9 (~40 deg down) the eye is all the way out, because a half-lean still leaves the deck across the bottom of the frame
export const LEAN_OUT = 3.2;   // metres, measured: at the rail you stand 1.8 m back from the lip, so at full lean the eye is 1.4 m past it and clear of the hung trusses
// God view (G): a free overhead camera for looking at the town's layout. It never touches cam.heading or cam.look, so
// leaving it puts the third person back exactly as it was. Myujen's street is 1.3 km, so the top of the range frames all of it.
const GOD = {min: 70, max: 1700, rest: 380, tilt: 1.15, zoom: 1.13, keyPan: 55, dragPan: 0.95};   // tilt ~66 deg: steep enough to read as a plan, tilted enough to keep the ridge's height legible
// keyPan: a key sweeps about half the visible width a second at any height. dragPan: a drag moves the ground
// roughly one-for-one under the cursor (the view is about 1.2x the height across), so the map follows the hand.

/** The arm keeps its own limits (it must stay out of the ground); looking up past them swings only the view, not the arm. pitch > 0 = looking down. */
export function viewAngles(lookPitch){
  const view = PITCH_REST - lookPitch;
  return {view, arm: Math.max(PITCH_MIN, Math.min(PITCH_MAX, view))};
}

/** How far the eye has leaned out over a brink: 0 is the usual over-the-shoulder arm, 1 is at your own head and out past the lip.
    `brink` is the scene's own number (hollow3d ramps it up as you reach the rail); everywhere else it is 0 and this returns 0. */
export const leanAt = (lookPitch, brink) => brink > 0
  ? brink * Math.max(0, Math.min(1, (viewAngles(lookPitch).view - LEAN_FROM) / (LEAN_FULL - LEAN_FROM)))
  : 0;

export function createCamera(THREE, camera, canvas, mode = 'third'){
  if (mode !== 'third') throw new Error('camera mode not implemented: ' + mode);
  const follow = createFollowCamera({distance: ARM, height: PIVOT_HEIGHT, follow: 0, probeRadius: 0.15});
  const cam = {mode, camera, pos: new THREE.Vector3(), heading: 0, look: {pitch: 0}, manual: false, cast: null, hideBody: () => {}, god: null, brink: 0};
  let drag = null;
  const godKeys = new Set(), GKEY = {KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r'};
  addEventListener('keydown', e => { if (GKEY[e.code] && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) godKeys.add(GKEY[e.code]); });
  addEventListener('keyup', e => godKeys.delete(GKEY[e.code]));
  addEventListener('blur', () => godKeys.clear());
  canvas.addEventListener('wheel', e => { if (!cam.god) return; e.preventDefault();
    cam.god.h = Math.max(GOD.min, Math.min(GOD.max, cam.god.h * (e.deltaY > 0 ? GOD.zoom : 1 / GOD.zoom))); }, {passive: false});

  /** Turn the god view on (centred on where you stand, facing the way you face) or off. Returns the new state. */
  cam.toggleGod = () => {
    cam.god = cam.god ? null : {x: cam.pos.x, y: cam.pos.y, z: cam.pos.z, h: GOD.rest, yaw: cam.heading};
    if (!cam.god) follow.reset();   // the spring arm starts again from the body, so coming back does not swing in from the sky
    return !!cam.god;
  };
  canvas.addEventListener('pointerdown', e => { if (!drag){ drag = {x: e.clientX, y: e.clientY, id: e.pointerId}; canvas.setPointerCapture(e.pointerId); } });   // one finger looks; a second finger is ignored
  const end = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (cam.god){   // dragging slides the map under you; the god view's own yaw and height are left alone
      const gd = cam.god, k = GOD.dragPan * gd.h / 1000, c = Math.cos(gd.yaw), sn = Math.sin(gd.yaw);
      gd.x -= (c * dy + sn * -dx) * k; gd.z -= (sn * dy + c * dx) * k;
    } else {
      cam.heading += dx * 0.005;
      cam.look.pitch = Math.max(-LOOK_DOWN, Math.min(LOOK_UP, cam.look.pitch - dy * 0.005));
    }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  /** Once per frame, after the scene's update (dt = 0 for an extra call inside a frame). `manual` lets a scene (cutscene, arena) place the camera itself. */
  cam.apply = (dt = 0) => {
    if (cam.manual) return;
    if (cam.god){
      const gd = cam.god, c = Math.cos(gd.yaw), sn = Math.sin(gd.yaw);
      const f = (godKeys.has('f') ? 1 : 0) - (godKeys.has('b') ? 1 : 0), r = (godKeys.has('r') ? 1 : 0) - (godKeys.has('l') ? 1 : 0);
      if (f || r){ const k = GOD.keyPan * gd.h * dt / 100;   // panning scales with height, so it feels the same zoomed in or out
        gd.x += (c * f - sn * r) * k; gd.z += (sn * f + c * r) * k; }
      const back = gd.h / Math.tan(GOD.tilt);
      camera.position.set(gd.x - c * back, gd.y + gd.h, gd.z - sn * back);
      camera.lookAt(gd.x, gd.y, gd.z);
      cam.hideBody(true);   // the avatar stays visible: it is how you tell where you are in the plan
      return;
    }
    const h = cam.heading, st = follow.state, va = viewAngles(cam.look.pitch);
    follow.options.cast = cam.cast;
    // follow-camera: yaw 0 puts the camera on +z of the player, pitch > 0 looks down; the camera goes opposite to the facing
    follow.update(cam.pos, Math.atan2(-Math.cos(h), -Math.sin(h)), va.arm, dt);
    const rx = -Math.sin(h) * SHOULDER, rz = Math.cos(h) * SHOULDER;   // the shoulder offset keeps the avatar off the middle of the screen
    camera.position.set(st.position.x + rx, st.position.y, st.position.z + rz);
    const lean = leanAt(cam.look.pitch, cam.brink);
    if (lean > 0){   // slide the eye to the head and out past the lip, so what is below the edge is what you see
      const P = camera.position;   // lerped by hand: this runs every frame, and a fresh Vector3 here would be garbage every frame
      P.x += (cam.pos.x + Math.cos(h) * LEAN_OUT - P.x) * lean;
      P.y += (cam.pos.y + PIVOT_HEIGHT - LEAN_DROP - P.y) * lean;
      P.z += (cam.pos.z + Math.sin(h) * LEAN_OUT - P.z) * lean;
    }
    if (va.view < PITCH_MIN || lean > 0){   // looking up, or leaning out: aim along the view direction, not at the pivot you are no longer behind
      const c = Math.cos(va.view), f = 50;
      camera.lookAt(camera.position.x + Math.cos(h) * c * f, camera.position.y - Math.sin(va.view) * f, camera.position.z + Math.sin(h) * c * f);
    } else camera.lookAt(st.lookAt.x + rx, st.lookAt.y, st.lookAt.z + rz);
    cam.hideBody(lean > 0.35 || st.opacity > 0.02);   // once the eye is most of the way to your own head the body would fill the screen
  };
  /** Portrait phones need a wider vertical FOV to keep the same horizontal view. */
  cam.fovFor = aspect => aspect < 1 ? 70 : 62;
  cam.reset = () => follow.reset();
  return cam;
}
