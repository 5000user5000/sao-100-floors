// AI-assisted · Three r187. A moving mask attenuates only direct sunlight on the actual road.
// No extra scene pass, depth bias or second skin draw. Keep the existing small contact shadow.
import * as T from 'three';

const size = 128;
const span = 6; // metres across the projected patch, including the long dusk silhouette
const scale = size / span;

export function createPlayerShade(scene, rig) {
  const sun = scene.children.find((o) => o.isDirectionalLight);
  const pixels = new Uint8Array(size * size);
  const mask = new T.DataTexture(pixels, size, size, T.RedFormat);
  mask.minFilter = mask.magFilter = T.LinearFilter;
  mask.needsUpdate = true;
  const origin = new T.Vector3();
  const slope = new T.Vector2();
  const change = 'getDirectionalLightInfo( directionalLight, directLight );';
  const lighting = T.ShaderChunk.lights_fragment_begin.replace(
    change,
    change +
      '\n directLight.color *= 1.0 - 0.74 * (1.0 - smoothstep(0.11, 0.28, abs(vRoadY))) * texture2D(playerMask, vPlayerUv).r;',
  );
  for (const mesh of scene.children) {
    if (!mesh.userData.playerReceiver) continue;
    const mat = mesh.material;
    const compile = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + ':player-shadow-v1';
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.playerMask = { value: mask };
      shader.uniforms.playerOrigin = { value: origin };
      shader.uniforms.playerSlope = { value: slope };
      shader.vertexShader =
        'uniform vec3 playerOrigin; uniform vec2 playerSlope; varying vec2 vPlayerUv; varying float vRoadY;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
          #include <project_vertex>
          vec3 rel = (modelMatrix * vec4(transformed, 1.0)).xyz - playerOrigin;
          vRoadY = rel.y + playerOrigin.y;
          vPlayerUv = 0.5 + (rel.xz - playerSlope * (rel.y - 0.9)) / ${span.toFixed(1)};
        `,
        );
      shader.fragmentShader =
        'uniform sampler2D playerMask; varying vec2 vPlayerUv; varying float vRoadY;\n' +
        shader.fragmentShader.replace('#include <lights_fragment_begin>', lighting);
    };
    mat.needsUpdate = true;
  }

  // Blend by maximum coverage. Intersections at knees and shoulders never darken twice.
  const points = new Map();
  const links = [];
  function point(name) {
    if (!points.has(name)) {
      const bone = rig.model.getObjectByName(name);
      if (!bone) throw Error('Missing shadow joint ' + name);
      points.set(name, { bone, position: new T.Vector3(), x: 0, z: 0 });
    }
    return points.get(name);
  }
  function link(a, b, radius) {
    links.push([point(a), point(b), radius * scale]);
  }
  link('Head', 'Head', 0.14);
  link('Neck', 'Head', 0.087);
  link('Neck', 'Pelvis', 0.17);
  link('ArmL', 'ArmR', 0.1);
  for (const side of ['L', 'R']) {
    link('Arm' + side, 'Forearm' + side, 0.072);
    link('Forearm' + side, 'Hand' + side, 0.057);
    link('Thigh' + side, 'Calf' + side, 0.093);
    link('Calf' + side, 'Foot' + side, 0.072);
    link('Foot' + side, 'Toe' + side, 0.065);
    link('Pelvis', 'Back3' + side, 0.111);
  }
  function stroke(a, b, r) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const inv = 1 / Math.max(0.0001, dx * dx + dz * dz);
    // Leave the outside texel transparent so clamp-to-edge stays clear everywhere else.
    const x0 = Math.max(1, Math.floor(Math.min(a.x, b.x) - r - 1));
    const x1 = Math.min(size - 2, Math.ceil(Math.max(a.x, b.x) + r + 1));
    const z0 = Math.max(1, Math.floor(Math.min(a.z, b.z) - r - 1));
    const z1 = Math.min(size - 2, Math.ceil(Math.max(a.z, b.z) + r + 1));
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const u = x - a.x,
          v = z - a.z;
        const t = Math.min(1, Math.max(0, (u * dx + v * dz) * inv));
        const d = Math.sqrt((u - t * dx) ** 2 + (v - t * dz) ** 2);
        const i = z * size + x;
        pixels[i] = Math.max(pixels[i], Math.min(255, (r + 1 - d) * 127.5));
      }
    }
  }
  return {
    update() {
      rig.group.updateWorldMatrix(true, true);
      origin.setFromMatrixPosition(rig.group.matrixWorld);
      const light = sun.position,
        target = sun.target.position;
      slope.set(light.x - target.x, light.z - target.z).divideScalar(light.y - target.y);
      pixels.fill(0);
      for (const p of points.values()) {
        const v = p.position.setFromMatrixPosition(p.bone.matrixWorld).sub(origin);
        const dy = v.y + (p.bone.name === 'Head' ? 0.105 : 0) - 0.9;
        p.x = (v.x - slope.x * dy) * scale + (size - 1) / 2;
        p.z = (v.z - slope.y * dy) * scale + (size - 1) / 2;
      }
      for (const [a, b, radius] of links) stroke(a, b, radius);
      mask.needsUpdate = true;
    },
    dispose() {
      mask.dispose();
    },
  };
}
