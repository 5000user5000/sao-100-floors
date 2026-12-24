// AI-assisted · decode the original V5 landscape, in metres.
import * as T from 'three';
import { prepareSky, marketSky, lampBounce } from './sky.js';
import { understory } from './understory.js';
import { sharedSurfaces } from './surfaces.js';

// Bake one reflection probe for the valley. Reuse the prefiltered cube at every
// time of day. The directional light supplies the sun, so the probe has no sun disk.
export function prepareSkylight(scene, renderer) {
  const ext = renderer.extensions;
  if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) return;
  const dome = new T.Scene();
  const sphere = new T.SphereGeometry(4, 32, 16);
  const normal = sphere.getAttribute('normal');
  const rgb = new T.BufferAttribute(new Float32Array(normal.count * 3), 3);
  const earth = new T.Color(0x785f46);
  const zenith = new T.Color(0x659ccd);
  const mist = new T.Color(0xd4e1e5);
  const light = new T.Color(0xffdfbc);
  const color = new T.Color();
  for (let i = 0; i < normal.count; i++) {
    const up = normal.getY(i);
    const east = normal.getX(i);
    const edge = Math.pow(1 - Math.abs(up), 4);
    color.copy(up < 0 ? earth : zenith).lerp(mist, edge);
    color.lerp(light, edge * Math.max(0, east) * 0.8);
    rgb.setXYZ(i, color.r, color.g, color.b);
  }
  sphere.setAttribute('color', rgb);
  const paint = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.BackSide,
    toneMapped: false,
  });
  dome.add(new T.Mesh(sphere, paint));
  const generator = new T.PMREMGenerator(renderer);
  try {
    const target = generator.fromScene(dome, 0, 0.1, 8, { size: 256 });
    scene.userData.reflection = target;
    scene.environment = target.texture;
  } finally {
    generator.dispose();
    paint.dispose();
    sphere.dispose();
  }
}

const casterLayer = 1;
const linear = (hex) => 'vec3(' + new T.Color(hex).toArray().join(',') + ')';
const albedoMin = linear(0x14161a),
  albedoMax = linear(0xebe7df);
function clampDiffuse(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <color_fragment>',
    '#include <color_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb, ' +
      albedoMin +
      ', ' +
      albedoMax +
      ');',
  );
}

// Local material instances only. Preserve the original GLB files and loader.
export function shadeOutfit(group, coverage = { value: 1 }, night = { value: 0 }) {
  const seen = new Set();
  group.traverse((object) => {
    if (!object.isMesh) return;
    for (const material of [object.material].flat()) {
      if (!material?.isMeshStandardMaterial || seen.has(material)) continue;
      seen.add(material);
      const compile = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => key + ':vale-albedo-v3';
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        clampDiffuse(shader);
        // All layers use the same screen-space mask. A near shoulder cannot
        // reveal the inside of the model or darken behind overlapping cloth.
        shader.uniforms.valeCoverage = coverage;
        // A narrow cool rim separates the coat and shoulders from dark foliage.
        shader.uniforms.valeNight = night;
        shader.fragmentShader = 'uniform float valeNight;\n' + shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float grazing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
          totalEmissiveRadiance += valeNight * vec3(.021, .048, .085) *
            (0.08 + grazing * grazing) * smoothstep(-.35, .5, normal.y);`,
        );
        shader.fragmentShader =
          'uniform float valeCoverage;\n' +
          shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
          if (valeCoverage < 1.0) {
            vec2 pixel = floor(gl_FragCoord.xy);
            float threshold = fract(52.982 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
            if (threshold >= valeCoverage) discard;
          }`,
          );
      };
    }
  });
}

const strip = { halfWidth: 9, south: -58, north: 184 };

function fitShadow(sun, offset) {
  const camera = sun.shadow.camera;
  const { halfWidth, south, north } = strip;
  const { x, y, z } = offset;
  const xy = Math.hypot(x, y);
  // North is -Z. Align the long axis with the projected street, then fit its four
  // ground corners plus a guard band for filtering and normal bias.
  camera.up.set(0, 0, -1);
  camera.right = (halfWidth * y) / xy + 0.25;
  camera.left = -camera.right;
  const length = ((north - south) / 2) * xy;
  camera.top = (length + (halfWidth * Math.abs(x * z)) / xy) / offset.length() + 0.25;
  camera.bottom = -camera.top;
  // Reserve depth on both sides for the seasonally changing sun and moon.
  sun.target.position.set(0, 0, -(south + north) / 2);
  sun.position.copy(offset).setLength(240).add(sun.target.position);
  camera.near = 0.3;
  camera.far = 480;
  camera.updateProjectionMatrix();
  sun.shadow.bias = -0.021 / (camera.far - camera.near);
  sun.shadow.needsUpdate = true;
}

export async function valley(scene, daylight = 'sync', onMaterials, renderer, camera) {
  const response = await fetch(new URL('./market.v32', import.meta.url));
  if (!response.ok) throw Error('找不到 V5 地形');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const b = await new Response(stream).arrayBuffer(),
    u = new Uint32Array(b),
    signed = new Int32Array(b),
    normals = new Int8Array(b),
    bytes = new Uint8Array(b);
  if (u[0] !== 0x32334656) throw Error('地形格式不符');
  onMaterials?.();
  const [surfaces, preset] = await Promise.all([sharedSurfaces(), prepareSky()]);
  const lamps = { value: 0 }, night = { value: 0 };
  // The M5 mesh already holds the pigments. Compensate for the neutral detail maps in linear space.
  const lut = Array.from({ length: 256 }, (_, v) => new T.Color(v * 0x10101).r * 1.39);
  const casters = [];
  const road = pavement();
  const casterMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const wind = { value: 0 },
    amplitude = { value: 0 };
  // Header and indices use little-endian words. Coordinates are delta-coded in mm, or tenths of a mm on walkable paving.
  let off = 2;
  for (let block = 0; block < u[1]; block++) {
    const part = u[off++],
      n = u[off++],
      m = u[off++],
      type = u[off++];
    const g = new T.BufferGeometry(),
      pos = new Float32Array(n * 3),
      norm = new Float32Array(n * 3),
      color = new Float32Array(n * 3);
    const flutter = new Float32Array(n);
    const iron = type === 4;
    const timber = type === 2 || [10, 13, 14, 15, 17].includes(type) || part === 6;
    const stone = part === 4 || part === 1 || part === 40 || part === 70 || part === 71;
    const { map, normalMap, orm } = iron
      ? surfaces.iron
      : timber
        ? surfaces.timber
        : stone
          ? surfaces.stone
          : surfaces.plaster;
    const tile = stone ? 0.28 : timber ? 0.64 : 0.8;
    const unit = part === 4 || part === 40 ? 10000 : 1000;
    let x = 0,
      y = 0,
      z = 0;
    const start = 4 * (off + 3 * n);
    for (let h = 0; h < n; h++) {
      const i = h * 3,
        j = start + 3 * n + h;
      x += signed[off + h];
      y += signed[off + n + h];
      z += signed[off + 2 * n + h];
      pos[i] = x / unit;
      pos[i + 1] = z / unit;
      pos[i + 2] = -y / unit;
      norm[i] = normals[start + h] / 127;
      norm[i + 1] = normals[start + 2 * n + h] / 127;
      norm[i + 2] = -normals[start + n + h] / 127;
      if (part === 5 || part >= 10)
        flutter[h] = (bytes[j + 3 * n] / 255) * (part === 5 ? 0.17 : type === 3 ? 0.047 : 0.036);
      color[i] = lut[bytes[j]];
      color[i + 1] = lut[bytes[j + n]];
      color[i + 2] = lut[bytes[j + 2 * n]];
    }
    for (const [key, a] of Object.entries({ position: pos, normal: norm, color }))
      g.setAttribute(key, new T.BufferAttribute(a, 3));
    off += 3 * n + Math.ceil((7 * n) / 4);
    const indices = n < 65536 ? new Uint16Array(m) : new Uint32Array(m);
    let index = 0;
    for (let i = 0; i < m; i++) {
      index += signed[off++];
      if (index < 0 || index >= n) throw Error('地形索引超出範圍');
      indices[i] = index;
    }
    g.setIndex(new T.BufferAttribute(indices, 1));
    g.setAttribute('flutter', new T.BufferAttribute(flutter, 1));
    if (part === 4 || part >= 10) road.add(pos, g.index.array);
    const foliage = part === 8 ? understory(g) : null;
    projectSurface(g, tile);
    const opt = { side: T.DoubleSide, vertexColors: true };
    const material =
      type === 9
        ? new T.MeshBasicMaterial({ ...opt, color: new T.Color(1.44, 1.19, 0.86) })
        : new T.MeshStandardMaterial({
            ...opt,
            map,
            aoMap: orm,
            roughnessMap: orm,
            metalnessMap: orm,
            normalMap,
            normalScale: new T.Vector2().setScalar(stone ? 0.24 : timber ? 1.2 : 0.65),
            metalness: iron ? 0.8 : 0,
            roughness: [4, 7, 11, 12, 18].includes(type) ? 0.34 : 0.84,
            transparent: type === 18,
            opacity: type === 18 ? 0.46 : 1,
            depthWrite: type !== 18,
          });
    // Limit the *combined* diffuse albedo after sRGB decoding and vertex paint,
    // before any lighting, fog or tone mapping. Keep emissive lamp glass separate.
    const moving = part === 5 || type === 6 || type === 3;
    const lanterns = part === 3 || part === 4 || part === 5;
    material.customProgramCacheKey = () =>
      (moving ? 'vale-wind' : 'vale-static') + (lanterns ? '-lanterns' : '');
    material.onBeforeCompile = (shader) => {
      if (material.isMeshStandardMaterial) clampDiffuse(shader);
      if (lanterns) lampBounce(shader, lamps, night);
      if (!moving) return;
      shader.uniforms.valeTime = wind;
      shader.uniforms.windAmount = amplitude;
      shader.vertexShader =
        'uniform float valeTime; uniform float windAmount; attribute float flutter;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed+=vec3(1.,.13,-.39)*windAmount*flutter*sin(valeTime*1.65+position.x*.52+position.z*.3);',
        );
    };
    g.computeBoundingSphere();
    if (moving) g.boundingSphere.radius += 0.2;
    const mesh = new T.Mesh(g, material);
    mesh.name = 'vale-' + part;
    mesh.receiveShadow = true;
    mesh.userData.playerReceiver = [0, 4, 40, 70, 71].includes(part);
    scene.add(mesh);
    addCaster(scene, g, part, type, casterMaterial, casters);
    if (foliage) {
      const leaves = new T.Mesh(foliage, material);
      leaves.name = 'vale-understory';
      leaves.receiveShadow = true;
      scene.add(leaves);
    }
  }
  if (off !== u.length) throw Error('V5 網格版本不符');
  scene.background = new T.Color();
  scene.fog = new T.FogExp2(0xbad0de, 0.0056);
  const sun = new T.DirectionalLight();
  scene.add(sun, sun.target);
  sun.castShadow = true;
  // Only static silhouettes go into the cached map. The moving player has a live contact shadow.
  sun.shadow.camera.layers.set(casterLayer);
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.normalBias = 0.024;
  sun.shadow.autoUpdate = false;

  scene.userData.ground = road.height;
  scene.userData.surface = road.surface;
  const sky = marketSky(renderer, scene, camera, preset, sun, lamps, night, (direction) => {
    fitShadow(sun, direction);
    for (const refresh of casters) refresh(direction);
  });
  function light(_north, t = 0) {
    sky(t);
    wind.value = t;
    amplitude.value = t === 0 ? 0 : 1;
  }
  light.shadow = sun.shadow;
  light.night = night;
  Object.assign(light, sky);
  if (!light.setDaylight(daylight)) light.setDaylight('sync');
  return light;
}

// Share the visible vertex buffer, but index only the faces casting onto the playable corridor.
// A triangle crossing the boundary stays intact. No camera-facing or travel-direction test.
function addCaster(scene, source, part, type, material, casters) {
  // Keep buildings, bridge, trees and gate. For the detailed stalls use timber, cloth and iron
  // silhouettes, leaving tiny fruit, petals and fittings to the screen-space contact pass.
  if (part < 3 || part === 8 || type === 9 || type === 18) return;
  if (part >= 10 && part < 68 && ![2, 3, 4].includes(type)) return;
  // One dynamic buffer per section. Only the projected silhouette changes when
  // the shared clock shifts the key direction. Open gables may need both windings.
  const houses = part === 3;
  const positions = source.getAttribute('position');
  const ids = source.index.array;
  const selected = new ids.constructor(ids.length * (houses ? 2 : 1));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setIndex(new T.BufferAttribute(selected, 1).setUsage(T.DynamicDrawUsage));
  // The house walls self-shadow at grazing angles on the long street map.
  // Only use their rear faces here. Both sides of the stalls and foliage still cast.
  const caster = new T.Mesh(geometry, houses ? material.clone() : material);
  if (houses) caster.material.shadowSide = T.BackSide;
  caster.layers.set(casterLayer);
  caster.castShadow = true;
  scene.add(caster);
  casters.push((direction) => {
    const count = selectFaces(selected, positions, ids, direction, houses);
    caster.visible = count > 0;
    geometry.setDrawRange(0, count);
    geometry.boundingSphere = source.boundingSphere;
    geometry.index.clearUpdateRanges();
    if (count) {
      geometry.index.addUpdateRange(0, count);
      geometry.index.needsUpdate = true;
    }
  });
}

function selectFaces(selected, positions, ids, sunOffset, houses) {
  let count = 0;
  const dx = sunOffset.x / sunOffset.y;
  const dz = sunOffset.z / sunOffset.y;
  const point = new T.Vector3();
  for (let i = 0; i < ids.length; i += 3) {
    let left = Infinity,
      right = -Infinity,
      south = Infinity,
      north = -Infinity,
      top = -Infinity;
    for (let j = i; j < i + 3; j++) {
      point.fromBufferAttribute(positions, ids[j]);
      const e = point.x - point.y * dx;
      const n = point.y * dz - point.z;
      left = Math.min(left, e);
      right = Math.max(right, e);
      south = Math.min(south, n);
      north = Math.max(north, n);
      top = Math.max(top, point.y);
    }
    // Walkable strip plus side clearances and ~25 m beyond the two ends. Skip flat paving.
    if (top <= 0.1) continue;
    if (
      left > strip.halfWidth ||
      right < -strip.halfWidth ||
      north < strip.south ||
      south > strip.north
    )
      continue;
    for (let j = i; j < i + 3; j++) selected[count++] = ids[j];
    // The V5 gables are open triangles, unlike the solid walls. Match the generated
    // 8.48 m base and 3.54 m rise, then keep their reverse winding in this same pass.
    if (houses) {
      const a = ids[i],
        b = ids[i + 1],
        c = ids[i + 2];
      const span = Math.abs(positions.getZ(b) - positions.getZ(a));
      const rise = positions.getY(c) - positions.getY(a);
      if (Math.abs(span - 8.48) < 0.0001 && Math.abs(rise - 3.54) < 0.0001) {
        selected[count++] = c;
        selected[count++] = b;
        selected[count++] = a;
      }
    }
  }
  return count;
}

// Build a small CPU height field from the same triangles the player sees.
// Keep the highest walkable facet under each sample, excluding props.
function pavement() {
  const track = new Map();
  const W = 225,
    H = 3360,
    grid = new Float32Array(W * H).fill(-0.13);
  function add(v, ids) {
    for (let i = 0; i < ids.length; i += 3) {
      const a = 3 * ids[i],
        b = 3 * ids[i + 1],
        c = 3 * ids[i + 2];
      // The bridge bay has a raised 18 cm stone sill on each side.
      // Include only its horizontal tread, never a vertical wall or railing.
      const sill =
        Math.abs(v[a + 2] + 69) <= 4.5 &&
        Math.abs(v[a]) >= 3.92 &&
        Math.abs(v[a]) <= 4.46 &&
        Math.abs(v[a + 1] - 0.18) < 0.0001 &&
        v[a + 1] === v[b + 1] &&
        v[a + 1] === v[c + 1];
      if (
        (!sill && Math.max(v[a + 1], v[b + 1], v[c + 1]) > 0.088) ||
        Math.min(v[a + 1], v[b + 1], v[c + 1]) < -0.25
      )
        continue;
      const X = (v[a] + 6.72) / 0.06,
        Y = (40 - v[a + 2]) / 0.06;
      const u = (v[b] - v[a]) / 0.06,
        w = (v[c] - v[a]) / 0.06,
        j = (v[a + 2] - v[b + 2]) / 0.06,
        k = (v[a + 2] - v[c + 2]) / 0.06,
        D = u * k - w * j;
      if (Math.abs(D) < 1e-6) continue;
      // Index the actual walkable facets across the market and the bridge
      // as well as the trail. Small cells avoid scanning the entire road row.
      const firstX = Math.max(0, Math.floor((X + Math.min(0, u, w)) / 4));
      const lastX = Math.min(56, Math.floor((X + Math.max(0, u, w)) / 4));
      const firstY = Math.max(0, Math.floor((Y + Math.min(0, j, k)) / 4));
      const lastY = Math.min(839, Math.floor((Y + Math.max(0, j, k)) / 4));
      const triangle = [X, Y, u, w, j, k, D, v[a + 1], v[b + 1], v[c + 1]];
      for (let row = firstY; row <= lastY; row++)
        for (let col = firstX; col <= lastX; col++) {
          const cell = 64 * row + col;
          if (!track.has(cell)) track.set(cell, []);
          track.get(cell).push(triangle);
        }
      const x1 = Math.max(0, Math.ceil(X + Math.min(0, u, w))),
        x2 = Math.min(W - 1, X + Math.max(0, u, w));
      const y1 = Math.max(0, Math.ceil(Y + Math.min(0, j, k))),
        y2 = Math.min(H - 1, Y + Math.max(0, j, k));
      for (let y = y1; y <= y2; y++)
        for (let x = x1; x <= x2; x++) {
          const p = ((x - X) * k - (y - Y) * w) / D,
            q = ((y - Y) * u - (x - X) * j) / D;
          if (p < 0 || q < 0 || p + q > 1) continue;
          const index = y * W + x;
          grid[index] = Math.max(grid[index], (1 - p - q) * v[a + 1] + p * v[b + 1] + q * v[c + 1]);
        }
    }
  }
  function surface(x, y) {
    const X = (x + 6.72) / 0.06,
      Y = (y + 40) / 0.06;
    let top = -0.14;
    for (const tri of track.get(64 * Math.floor(Y / 4) + Math.floor(X / 4)) || []) {
      const a = X - tri[0],
        b = Y - tri[1];
      const p = (a * tri[5] - b * tri[3]) / tri[6],
        q = (b * tri[2] - a * tri[4]) / tri[6];
      if (p < 0 || q < 0 || p + q > 1) continue;
      top = Math.max(top, (1 - p - q) * tri[7] + p * tri[8] + q * tri[9]);
    }
    return top;
  }
  const medianPatch = new Float32Array(25);
  function height(x, y) {
    const i = Math.round((y + 40) / 0.06) * W + Math.round((x + 6.72) / 0.06);
    if (y > 106) {
      let next = 0;
      for (let m = -2; m <= 2; m++)
        for (let n = -2; n <= 2; n++) medianPatch[next++] = grid[i + m * W + n];
      return Math.max(-0.096, medianPatch.sort()[12] - 0.014);
    }
    let h = -0.04;
    for (let m = -2; m <= 2; m++)
      for (let n = -2; n <= 2; n++) h = Math.max(h, grid[i + m * W + n]);
    return h;
  }
  return { add, height, surface };
}

// A hard edge can share a position with a flat paving stone. Choose one
// projection per triangle, splitting a vertex only across projection seams.
// Preserve the V5 normals, colours and wind weights on both sides.
function projectSurface(geometry, tile) {
  const { position } = geometry.attributes;
  const ids = geometry.index.array;
  const mapping = new Uint32Array(position.count * 3);
  const output = new Uint32Array(ids.length);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  let count = 0;
  for (let i = 0; i < ids.length; i += 3) {
    a.fromBufferAttribute(position, ids[i]);
    b.fromBufferAttribute(position, ids[i + 1]).sub(a);
    c.fromBufferAttribute(position, ids[i + 2]).sub(a);
    b.cross(c);
    const x = Math.abs(b.x),
      z = Math.abs(b.z);
    const axis = Math.abs(b.y) >= Math.max(x, z) * 0.7 ? 1 : x > z ? 0 : 2;
    for (let j = i; j < i + 3; j++) {
      const key = ids[j] * 3 + axis;
      if (mapping[key] === 0) mapping[key] = ++count;
      output[j] = mapping[key] - 1;
    }
  }
  const uv = new Float32Array(count * 2);
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const size = attr.itemSize;
    const buffer = new Float32Array(count * size);
    for (let key = 0; key < mapping.length; key++) {
      const dest = mapping[key] - 1;
      if (dest < 0) continue;
      const source = Math.floor(key / 3);
      for (let k = 0; k < size; k++) buffer[dest * size + k] = attr.array[source * size + k];
      if (attr === position) {
        const axis = key % 3;
        uv[dest * 2] = tile * (axis === 0 ? attr.getZ(source) : attr.getX(source));
        uv[dest * 2 + 1] = tile * (axis === 1 ? -attr.getZ(source) : attr.getY(source));
      }
    }
    geometry.setAttribute(name, new T.BufferAttribute(buffer, size));
  }
  geometry.setIndex(new T.BufferAttribute(count < 65536 ? new Uint16Array(output) : output, 1));
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
}
