import { T } from './kit.js';

// 一批實例只要露出一個，渲染器就會整批送出。這裡逐個檢查，只留下畫面、
// 倒影或陰影用得到的。需要投影的排在前面，陰影只畫前段，主畫面畫整段。
const TURN = Math.cos((4 * Math.PI) / 180),
  STEP = 1.5,
  PIXELS = 0.3;

// 街坊或小動物換過網格時加一，下一幀重新挑選。
export const scenery = { revision: 0 };
export function instanceCulling(scene, light) {
  const books = new WeakMap(),
    active = new Set();
  const eye = new T.PerspectiveCamera(),
    view = new T.Frustum(),
    vp = new T.Matrix4(),
    m = new T.Matrix4(),
    ball = new T.Sphere();
  const at = new T.Vector3(1e9, 0, 0),
    way = new T.Vector3(),
    apex = new T.Vector3(),
    axis = new T.Vector3(),
    ray = new T.Vector3(),
    look = new T.Vector3(),
    sunAt = new T.Vector3();
  let lens = '',
    revision = -1;

  function book(mesh) {
    if (books.has(mesh)) return books.get(mesh);
    const { geometry: geo, instanceMatrix, instanceColor } = mesh;
    const usable =
      !mesh.userData.live && mesh.frustumCulled && !mesh.morphTexture && !geo.isInstancedBufferGeometry;
    if (!usable) {
      books.set(mesh, null);
      return null;
    }
    // 先以完整批次求外框。渲染器之後沿用它，不會按縮短的數量重算。
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    const total = mesh.count,
      spheres = new Float32Array(total * 4);
    for (let i = 0; i < total; i++) {
      m.fromArray(instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld);
      ball.copy(geo.boundingSphere).applyMatrix4(m);
      spheres.set([ball.center.x, ball.center.y, ball.center.z, ball.radius], i * 4);
    }
    const b = {
      total,
      spheres,
      matrix: instanceMatrix.array.slice(0, total * 16),
      color: instanceColor?.array.slice(0, total * 3),
      // 輕量網格平時不顯示，挑中才打開。
      mask: mesh.userData.span?.far ? 1 : mesh.layers.mask,
      shown: null,
      cast: total,
    };
    mesh.onBeforeShadow = () => {
      mesh.count = b.cast;
    };
    mesh.onAfterShadow = () => {
      mesh.count = b.shown ? b.shown.length : total;
    };
    books.set(mesh, b);
    return b;
  }
  function write(mesh, b, list) {
    const same = b.shown && b.shown.length === list.length && list.every((n, i) => n === b.shown[i]);
    mesh.layers.mask = list.length ? b.mask : 0;
    if (same) return;
    const { instanceMatrix, instanceColor } = mesh;
    list.forEach((n, i) => {
      for (let k = 0; k < 16; k++) instanceMatrix.array[i * 16 + k] = b.matrix[n * 16 + k];
      if (b.color) for (let k = 0; k < 3; k++) instanceColor.array[i * 3 + k] = b.color[n * 3 + k];
    });
    b.shown = list;
    mesh.count = list.length;
    for (const [attr, size] of [
      [instanceMatrix, 16],
      [instanceColor, 3],
    ]) {
      if (!attr || !list.length) continue;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, list.length * size);
      attr.needsUpdate = true;
    }
  }
  const placed = (o) => {
    while (o.parent) o = o.parent;
    return o === scene;
  };
  function restore() {
    if (!active.size) return;
    for (const mesh of active) {
      if (!placed(mesh)) continue;
      const b = books.get(mesh);
      b.cast = b.total;
      write(
        mesh,
        b,
        Array.from({ length: b.total }, (_, i) => i),
      );
      if (mesh.userData.span?.far) mesh.layers.mask = 0;
    }
    active.clear();
    at.x = 1e9;
  }
  // mirrorY 為反射面高度，沒有倒影時傳 null。
  function update(camera, height, mirrorY) {
    camera.getWorldDirection(look);
    const optic = [camera.fov, camera.aspect, camera.zoom, camera.far, height, mirrorY].join();
    const settled =
      lens === optic &&
      revision === scenery.revision &&
      sunAt.equals(light.position) &&
      at.distanceTo(camera.position) < STEP &&
      way.dot(look) > TURN;
    if (settled) return false;
    lens = optic;
    revision = scenery.revision;
    sunAt.copy(light.position);
    at.copy(camera.position);
    way.copy(look);

    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) / camera.zoom);
    eye.copy(camera, false);
    eye.clearViewOffset();
    eye.zoom = 1;
    eye.fov = Math.min(150, (half * 360) / Math.PI + 16);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    view.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    const sun = light.shadow.getFrustum();
    // 倒影只出現在圓台上。從水面下的倒影鏡頭看，穿不過圓台的物件不必畫。
    apex.copy(at);
    if (mirrorY !== null) apex.y = 2 * mirrorY - at.y;
    axis.set(0, mirrorY ?? 0, 0).sub(apex);
    const reach = axis.length(),
      open = reach > 4.6 + STEP ? Math.asin((4.6 + STEP) / reach) + 0.06 : Math.PI;
    axis.normalize();
    const smallest = (PIXELS * Math.tan(half)) / (height / 2);

    // 街坊重建後，換下來的網格不再留存。
    for (const mesh of active) if (!placed(mesh)) active.delete(mesh);
    scene.traverseVisible((mesh) => {
      // 白天不亮的燈光不清點。
      if (!mesh.isInstancedMesh || mesh.material.visible === false) return;
      const b = book(mesh);
      if (!b) return;
      active.add(mesh);
      const shade = [],
        rest = [],
        s = b.spheres,
        c = ball.center;
      const mirrored = mirrorY !== null && (b.mask & 4) > 0;
      let echo = false;
      const { near = Infinity, far = 0, casts } = mesh.userData.span ?? {};
      for (let i = 0; i < b.total; i++) {
        const y = s[i * 4 + 1],
          r = s[i * 4 + 3];
        c.set(s[i * 4], y, s[i * 4 + 2]);
        ball.radius = r;
        let seen = false;
        if (mirrored) {
          const far = ray.copy(c).sub(apex).length();
          seen = far <= r + STEP || Math.acos(ray.dot(axis) / far) < open + Math.asin((r + STEP) / far);
          echo ||= seen;
        }
        if ((mesh.castShadow || casts) && sun.intersectsSphere(ball)) {
          // 要投影的一律畫原件。
          if (!far) shade.push(i);
          continue;
        }
        const off = c.distanceTo(at),
          d = off - r - STEP;
        // 遠近各畫一份，不重複也不遺漏。
        if (off > near || off <= far) continue;
        if (r < d * smallest) continue;
        ball.radius = r + STEP;
        if (!view.intersectsSphere(ball)) {
          if (!seen) continue;
          c.y = 2 * mirrorY - y;
          if (!view.intersectsSphere(ball)) continue;
        }
        rest.push(i);
      }
      b.cast = shade.length;
      write(mesh, b, shade.concat(rest));
      if (mirrored && !echo) mesh.layers.mask &= ~4;
    });
    return true;
  }
  return { update, restore };
}
