// baker.js 建模法（借 floor-041 程式雕塑＋合併思路，自研等效實作）：
// 把靜態幾何（繩索、石柱、欄杆等）逐件變換到世界座標、烘焙頂點色 AO（接地壓暗＋法線天光），
// 再合併成單一 BufferGeometry——整批只花 1 次 Draw Call，拉近看仍有接地陰影層次。
// 用法：const baker = createGeometryBaker(THREE);
//       baker.add(geometry, { matrix, color, groundY, aoStrength });
//       scene.add(baker.build({ roughness: .9 }));
export function createGeometryBaker(THREE) {
  const chunks = [];
  let triangles = 0;
  const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return {
    get count() { return chunks.length; },
    // 連續曲面 panel（借 041 panel 工法）：四角共用同一曲面函式取樣，接縫連續。
    addPanel(a, b, c, d, { color = 0xffffff, shade = 1, groundY = 0, aoStrength = .3 } = {}) {
      const base = new THREE.Color(color);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
      const verts = [a, b, c, a, c, d];
      const positions = new Float32Array(18), normals = new Float32Array(18);
      const uvs = new Float32Array(12), colors = new Float32Array(18);
      verts.forEach((v, i) => {
        positions.set([v.x, v.y, v.z], i * 3);
        normals.set([n.x, n.y, n.z], i * 3);
        const groundAO = (1 - aoStrength) + aoStrength * smoothstep(groundY, groundY + 1.4, v.y);
        const ao = groundAO * shade;
        colors.set([base.r * ao, base.g * ao, base.b * ao], i * 3);
      });
      chunks.push({ positions, normals, uvs, colors });
      triangles += 2;
      return this;
    },
    get triangles() { return triangles; },
    add(geometry, { matrix = null, color = 0xffffff, groundY = 0, aoStrength = .38 } = {}) {
      const geo = geometry.index ? geometry.toNonIndexed() : geometry;
      const pos = geo.attributes.position;
      const nor = geo.attributes.normal;
      const uv = geo.attributes.uv;
      const base = new THREE.Color(color);
      const m = matrix || new THREE.Matrix4();
      const nm = new THREE.Matrix3().getNormalMatrix(m);
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const positions = new Float32Array(pos.count * 3);
      const normals = new Float32Array(pos.count * 3);
      const uvs = new Float32Array(pos.count * 2);
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        positions.set([v.x, v.y, v.z], i * 3);
        if (nor) {
          n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        } else n.set(0, 1, 0);
        normals.set([n.x, n.y, n.z], i * 3);
        if (uv) uvs.set([uv.getX(i), uv.getY(i)], i * 2);
        // 頂點色 AO 烘焙：貼地壓暗（接地）＋朝上法線吃天光、朝下壓暗。
        const groundAO = (1 - aoStrength) + aoStrength * smoothstep(groundY, groundY + 1.4, v.y);
        const skyAO = .9 + .1 * Math.max(n.y, 0) - .06 * Math.max(-n.y, 0);
        const ao = groundAO * skyAO;
        colors.set([base.r * ao, base.g * ao, base.b * ao], i * 3);
      }
      chunks.push({ positions, normals, uvs, colors });
      triangles += pos.count / 3;
      return this;
    },
    build(materialOpts = {}) {
      const total = chunks.reduce((s, c) => s + c.positions.length / 3, 0);
      const positions = new Float32Array(total * 3);
      const normals = new Float32Array(total * 3);
      const uvs = new Float32Array(total * 2);
      const colors = new Float32Array(total * 3);
      let vo = 0;
      for (const c of chunks) {
        positions.set(c.positions, vo * 3);
        normals.set(c.normals, vo * 3);
        uvs.set(c.uvs, vo * 2);
        colors.set(c.colors, vo * 3);
        vo += c.positions.length / 3;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...materialOpts });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.bakedChunks = chunks.length;
      mesh.userData.bakedTriangles = triangles;
      return mesh;
    }
  };
}
