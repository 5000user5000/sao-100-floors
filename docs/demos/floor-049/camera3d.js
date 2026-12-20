// The ONE place that knows how the view is controlled. Scenes only write `cam.pos` (feet position) and `cam.heading`
// (radians from +x toward +z, the way the body faces); everything specific to the view mode lives here, so changing mode
// means changing this file, not the loop or the scenes. Third person: the shared spring-arm camera (shared/camera/follow-camera.js)
// sits behind the avatar and a little to the right of it; dragging turns the body and the camera follows (heading stays the one direction
// that walking, the minimap arrow and the sword swing all read); vertical drag tilts the arm.
import {createFollowCamera} from '../../shared/camera/follow-camera.js';

const ARM = 3.6, PIVOT_HEIGHT = 1.5, SHOULDER = 0.55, PITCH_REST = 0.2, PITCH_MIN = 0.02, PITCH_MAX = 1.1;   // metres / radians

export function createCamera(THREE, camera, canvas, mode = 'third'){
  if (mode !== 'third') throw new Error('camera mode not implemented: ' + mode);
  const follow = createFollowCamera({distance: ARM, height: PIVOT_HEIGHT, follow: 0, probeRadius: 0.15});
  const cam = {mode, camera, pos: new THREE.Vector3(), heading: 0, look: {pitch: 0}, manual: false, cast: null, hideBody: () => {}};
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (!drag){ drag = {x: e.clientX, y: e.clientY, id: e.pointerId}; canvas.setPointerCapture(e.pointerId); } });   // one finger looks; a second finger is ignored
  const end = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    cam.heading += (e.clientX - drag.x) * 0.005;
    cam.look.pitch = Math.max(-0.9, Math.min(0.9, cam.look.pitch - (e.clientY - drag.y) * 0.005));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  /** Once per frame, after the scene's update (dt = 0 for an extra call inside a frame). `manual` lets a scene (cutscene, arena) place the camera itself. */
  cam.apply = (dt = 0) => {
    if (cam.manual) return;
    const h = cam.heading, st = follow.state;
    follow.options.cast = cam.cast;
    // follow-camera: yaw 0 puts the camera on +z of the player, pitch > 0 looks down; the camera goes opposite to the facing
    follow.update(cam.pos, Math.atan2(-Math.cos(h), -Math.sin(h)), Math.max(PITCH_MIN, Math.min(PITCH_MAX, PITCH_REST - cam.look.pitch)), dt);
    const rx = -Math.sin(h) * SHOULDER, rz = Math.cos(h) * SHOULDER;   // the shoulder offset keeps the avatar off the middle of the screen
    camera.position.set(st.position.x + rx, st.position.y, st.position.z + rz);
    camera.lookAt(st.lookAt.x + rx, st.lookAt.y, st.lookAt.z + rz);
    cam.hideBody(st.opacity > 0.02);
  };
  /** Portrait phones need a wider vertical FOV to keep the same horizontal view. */
  cam.fovFor = aspect => aspect < 1 ? 70 : 62;
  cam.reset = () => follow.reset();
  return cam;
}
