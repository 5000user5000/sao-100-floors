// The ONE place that knows how the view is controlled. Scenes only write `cam.pos` (feet position) and `cam.heading`
// (radians from +x toward +z, the way the body faces; mouse drag turns it); everything first-person specific lives here, so swapping to
// another mode later means changing this file, not the loop or the scenes.
export const EYE_HEIGHT = 1.62;   // as floor 041

export function createCamera(THREE, camera, canvas, mode = 'first'){
  if (mode !== 'first') throw new Error('camera mode not implemented: ' + mode);
  const cam = {mode, camera, pos: new THREE.Vector3(), heading: 0, eye: EYE_HEIGHT, look: {pitch: 0}, manual: false};
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (!drag){ drag = {x: e.clientX, y: e.clientY, id: e.pointerId}; canvas.setPointerCapture(e.pointerId); } });   // one finger looks; a second finger is ignored
  const end = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    cam.heading += (e.clientX - drag.x) * 0.005;
    cam.look.pitch = Math.max(-1.2, Math.min(1.2, cam.look.pitch - (e.clientY - drag.y) * 0.005));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  /** Once per frame, after the scene's update. `manual` lets a scene (cutscene, arena) place the camera itself. */
  cam.apply = () => {
    if (cam.manual) return;
    camera.position.set(cam.pos.x, cam.pos.y + cam.eye, cam.pos.z);
    camera.rotation.set(cam.look.pitch, -Math.PI / 2 - cam.heading, 0, 'YXZ');
  };
  /** Portrait phones need a wider vertical FOV to keep the same horizontal view. */
  cam.fovFor = aspect => aspect < 1 ? 70 : 62;
  return cam;
}
