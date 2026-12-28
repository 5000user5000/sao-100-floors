// Still water and thin ice: one flat reflection at a time, small and cheap · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { air } from './surface.js';

export function createMirror({ scale = 0.4 } = {}) {
  const target = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 0 }), eye = new T.PerspectiveCamera(), size = new T.Vector2();
  const view = new T.Vector3(), at = new T.Vector3(), turn = new T.Matrix4(), look = new T.Vector3(), plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4(), up = new T.Vector3(0, 1, 0);
  // A picture may not be read while it is being painted, so the water looks at a blank one until it is done.
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true; air.uMirror.value = blank;
  const mirror = {
    height: null, target,
    draw(renderer, scene, camera, hide = []) {
      air.uMirrorOn.value = 0;
      if (mirror.height == null) return;
      const y = mirror.height; at.setFromMatrixPosition(camera.matrixWorld);
      if (at.y < y + 0.05) return;
      renderer.getDrawingBufferSize(size); const w = Math.max(2, Math.round(size.x * scale)), h = Math.max(2, Math.round(size.y * scale));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      turn.extractRotation(camera.matrixWorld);
      view.set(at.x, 2 * y - at.y, at.z); look.set(0, 0, -1).applyMatrix4(turn); look.y *= -1;
      eye.position.copy(view);
      eye.up.set(0, 1, 0).applyMatrix4(turn).reflect(up); eye.lookAt(look.add(view)); eye.near = camera.near; eye.far = camera.far; eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
      air.uMirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Nothing under the surface may show, so the near plane is laid along it.
      plane.setFromNormalAndCoplanarPoint(up, look.set(0, y - 0.02, 0)).applyMatrix4(eye.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = eye.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
      const shadow = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
      air.uMirror.value = blank; renderer.setRenderTarget(target); const auto = renderer.autoClear; renderer.autoClear = true; renderer.render(scene, eye); renderer.autoClear = auto; renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = shadow; renderer.shadowMap.needsUpdate = need; hide.forEach((o, i) => { o.visible = was[i]; });
      air.uMirror.value = target.texture; air.uMirrorOn.value = 1; air.uMirrorY.value = y;
    },
    dispose() { target.dispose(); blank.dispose(); },
  };
  return mirror;
}
