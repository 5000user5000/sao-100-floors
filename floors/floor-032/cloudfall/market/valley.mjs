// AI 協作。離線介面改編自 #407 (0637add) 的 floor-001 與 floor-032，來源見 README。
import * as T from 'three'
export function understory(shrubs) {
  const xyz = [],
    colors = [],
    uv = [],
    indices = []
  let seed = 1032
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const palette = [0x869b43, 0x587438, 0x557b46, 0x8b9e4b, 0x719952].map(
    (c) => new T.Color(c),
  )
  function spray(x, y, z, size, blades, broad) {
    const shade = palette[Math.floor(random() * palette.length)]
    const phase = 6.283 * random()
    for (let i = 0; i < blades; i++) {
      const angle = phase + i * 2.4
      const dx = Math.sin(angle),
        dz = Math.cos(angle)
      const reach = size * (0.17 + random() * 0.73)
      const rise = size * (0.55 + random() * 0.55)
      const width = size * (broad ? 0.15 : 0.044) * (0.65 + random() * 0.55)
      const green = 0.85 + 0.42 * random()
      const start = xyz.length / 3
      // A dark root, folded midrib and drooping tip. Keep tips out of the walkable strip.
      function leaf(t, h, w, brightness) {
        const X = x + reach * dx * t + dz * width * w
        const Z = z + reach * dz * t - dx * width * w
        xyz.push(X, y + rise * h, Z)
        colors.push(
          shade.r * brightness * green,
          shade.g * brightness * green,
          shade.b * brightness * green,
        )
        uv.push(X, Z)
      }
      leaf(0, -0.04, 0, 0.32)
      leaf(0.39, 0.77, -1, 0.88)
      leaf(0.4, 0.86, 0, 1.22)
      leaf(0.39, 0.77, 1, 0.92)
      leaf(1, broad ? 0.65 + random() * 0.39 : 1.15, 0, 1.55)
      indices.push(
        start,
        start + 2,
        start + 1,
        start,
        start + 3,
        start + 2,
        start + 1,
        start + 2,
        start + 4,
        start + 2,
        start + 3,
        start + 4,
      )
    }
  }
  // Groups vary in density and height. Leave gaps to reveal earth between the stones.
  for (const side of [-1, 1]) {
    let north = 106.9 + random()
    while (north < 162) {
      const x = 2.9 + random() * 0.95
      const height = 0.35 + random() * 0.52
      const count = 4 + Math.floor(8 * random())
      for (let i = 0; i < count; i++) {
        const broad = i % 3 === 0
        const offset = Math.max(2.52, x + random() - 0.63)
        spray(
          side * offset,
          -0.14,
          -north + random() * 1.8 - 0.9,
          Math.min(offset - 2.15, height * (0.37 + random() * 0.65)),
          broad ? 9 : 6,
          broad,
        )
      }
      north += 0.42 + 1.06 * random()
    }
  }
  const { position, color, normal } = shrubs.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    if (
      Math.abs(x) < 2.55 ||
      Math.abs(x) > 7.6 ||
      y < 0.09 ||
      y > 1.7 ||
      z < -163 ||
      normal.getY(i) < 0.3 ||
      color.getY(i) < color.getX(i) * 1.15 ||
      random() > 0.23
    )
      continue
    spray(x, y - 0.06, z, 0.19 + random() * 0.25, 4, true)
  }
  // Spruces break up the distant silhouettes. Roots follow the flat V5 shelf
  // (11 m either side of the path, ending at north 168). Each bough tapers
  // independently and droops near its tip. The centre line remains open.
  function point(x, y, z, shade, brightness) {
    const i = xyz.length / 3
    xyz.push(x, y, z)
    colors.push(
      shade.r * brightness,
      shade.g * brightness,
      shade.b * brightness,
    )
    uv.push(x * 0.5, (y + z) * 0.5)
    return i
  }
  const bark = new T.Color(0x604437)
  const needles = [0x385c3d, 0x487052, 0x537944, 0x658b51, 0x47744c].map(
    (c) => new T.Color(c),
  )
  function spruce(x, north, height) {
    const z = -north
    const spread = height * (0.12 + random() * 0.09)
    const radius = height * 0.019
    const lean = height * (random() - 0.5) * 0.066
    const hue = needles[Math.floor(random() * needles.length)]
    const leanAt = (t) => x + lean * t
    const top = point(x + lean, height, z, bark, 0.95)
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3
      const v = point(
        x + Math.cos(a) * radius,
        -0.35,
        z + Math.sin(a) * radius,
        bark,
        0.62 + 0.42 * random(),
      )
      if (i) indices.push(top, v, v - 1)
    }
    const layers = 8 + Math.floor(random() * 6)
    const base = 0.15 + random() * 0.13
    for (let j = 0; j < layers; j++) {
      const t = base + ((1 - base) * j) / layers
      const center = leanAt(t),
        y = height * t
      const r = spread * (1.13 - t)
      const shade = (0.55 + 0.55 * t) * (0.83 + 0.36 * random())
      const twist = j * 2.4 + random()
      const branches = 6 + Math.floor(random() * 4)
      for (let i = 0; i < branches; i++) {
        const a = twist + (i * 2 * Math.PI) / branches
        const reach = r * (0.73 + random() * 0.58)
        const dx = Math.cos(a) * reach,
          dz = Math.sin(a) * reach
        const light = shade * (0.68 + random() * 0.48)
        function tuft(u, h, w, value) {
          return point(
            center + dx * u + dz * w,
            y + h * r,
            z + dz * u - dx * w,
            hue,
            value * light,
          )
        }
        const v = tuft(-0.12, 0.44, 0, 1.28)
        tuft(0.62, -0.23, -0.44, 0.65)
        tuft(0.6, 0.12, 0, 1.4)
        tuft(0.65, -0.21, 0.39, 0.7)
        tuft(1, -0.15 - random() * 0.24, 0, 1.24)
        indices.push(
          v,
          v + 1,
          v + 2,
          v,
          v + 2,
          v + 3,
          v + 2,
          v + 1,
          v + 4,
          v + 2,
          v + 4,
          v + 3,
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let grove = 0; grove < 6; grove++) {
      const north = 109 + grove * 9.45 + random() * 3.75
      const distance = 5.35 + random() * 3.2
      const height = 6.5 + random() * 8
      spruce(side * distance, north, height)
      spruce(side * (distance - 1.05), north + 1 + random(), height * 0.48)
    }
    for (let i = 0; i < 8; i++)
      spruce(
        side * (2.75 + i * 0.98),
        161 + random() * 6.8,
        3.5 + random() * 11,
      )
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export function lampBounce(shader, lamps, night) {
  shader.uniforms.valeNight = night
  shader.uniforms.marketLamps = lamps
  shader.vertexShader =
    'varying vec3 valeSite;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvaleSite = position;',
    )
  shader.fragmentShader =
    'varying vec3 valeSite; uniform float marketLamps; uniform float valeNight;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (marketLamps > 0.0 && valeSite.z > -34. && valeSite.z < 13.) {
        vec3 d = vec3(abs(valeSite.x) - 5.7, valeSite.y - 3.48,
          valeSite.z - clamp(floor(valeSite.z * 3. / 32.), -3., 0.) * 32. / 3. - 16. / 3.);
        float r2 = dot(d,d);
        float glass = 1.0 - smoothstep(0.08, 0.125, r2);
        float halo = max(0., 1. - r2 / 39.);
        totalEmissiveRadiance += marketLamps * vec3(1., .52, .17) *
          diffuseColor.rgb * (8. * glass + halo * halo * 2.2 / (1. + .34 * r2));
      }
      // The two rows of bridge lamps are interrupted at the central pavilion.
      if (marketLamps > 0.0 && valeSite.z < -26. && valeSite.z > -110.) {
        float bay = floor((-valeSite.z - 26.) / 12.);
        if (bay != 3.) {
          vec3 d = vec3(abs(valeSite.x) - 4.16, valeSite.y - 3.45,
            valeSite.z + 32. + bay * 12.);
          vec3 glassBox = abs(d) - vec3(.231, .311, .231);
          float glass = 1. - smoothstep(0., .035, max(max(glassBox.x, glassBox.y), glassBox.z));
          float pool = max(0., 1. - dot(d,d) / 36.);
          totalEmissiveRadiance += marketLamps * vec3(1., .52, .17) *
            diffuseColor.rgb * (4. * glass + .48 * pool * pool);
        }
      }
      // A little cool skylight on the trail, fading in beyond the bridge abutment.
      float path = smoothstep(102., 114., -valeSite.z) * (1. - smoothstep(2., 4., abs(valeSite.x)));
      totalEmissiveRadiance += valeNight * path * diffuseColor.rgb * vec3(.033, .061, .106);
      `,
    )
}

const linear = (hex) => 'vec3(' + new T.Color(hex).toArray().join(',') + ')'
const albedoMin = linear(0x14161a),
  albedoMax = linear(0xebe7df)
function clampDiffuse(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <color_fragment>',
    '#include <color_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb, ' +
      albedoMin +
      ', ' +
      albedoMax +
      ');',
  )
}

// Local material instances only. Preserve the original GLB files and loader.
export function shadeOutfit(
  group,
  coverage = { value: 1 },
  night = { value: 0 },
) {
  const seen = new Set()
  group.traverse((object) => {
    if (!object.isMesh) return
    for (const material of [object.material].flat()) {
      if (!material?.isMeshStandardMaterial || seen.has(material)) continue
      seen.add(material)
      const compile = material.onBeforeCompile
      const key = material.customProgramCacheKey()
      material.customProgramCacheKey = () => key + ':vale-albedo-v3'
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer)
        clampDiffuse(shader)
        // All layers use the same screen-space mask. A near shoulder cannot
        // reveal the inside of the model or darken behind overlapping cloth.
        shader.uniforms.valeCoverage = coverage
        // A narrow cool rim separates the coat and shoulders from dark foliage.
        shader.uniforms.valeNight = night
        shader.fragmentShader =
          'uniform float valeNight;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
          float grazing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
          totalEmissiveRadiance += valeNight * vec3(.021, .048, .085) *
            (0.08 + grazing * grazing) * smoothstep(-.35, .5, normal.y);`,
          )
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
          )
      }
    }
  })
}

function pavement() {
  const track = new Map()
  const W = 225,
    H = 3360,
    grid = new Float32Array(W * H).fill(-0.13)
  function add(v, ids) {
    for (let i = 0; i < ids.length; i += 3) {
      const a = 3 * ids[i],
        b = 3 * ids[i + 1],
        c = 3 * ids[i + 2]
      // The bridge bay has a raised 18 cm stone sill on each side.
      // Include only its horizontal tread, never a vertical wall or railing.
      const sill =
        Math.abs(v[a + 2] + 69) <= 4.5 &&
        Math.abs(v[a]) >= 3.92 &&
        Math.abs(v[a]) <= 4.46 &&
        Math.abs(v[a + 1] - 0.18) < 0.0001 &&
        v[a + 1] === v[b + 1] &&
        v[a + 1] === v[c + 1]
      if (
        (!sill && Math.max(v[a + 1], v[b + 1], v[c + 1]) > 0.088) ||
        Math.min(v[a + 1], v[b + 1], v[c + 1]) < -0.25
      )
        continue
      const X = (v[a] + 6.72) / 0.06,
        Y = (40 - v[a + 2]) / 0.06
      const u = (v[b] - v[a]) / 0.06,
        w = (v[c] - v[a]) / 0.06,
        j = (v[a + 2] - v[b + 2]) / 0.06,
        k = (v[a + 2] - v[c + 2]) / 0.06,
        D = u * k - w * j
      if (Math.abs(D) < 1e-6) continue
      // Index the actual walkable facets across the market and the bridge
      // as well as the trail. Small cells avoid scanning the entire road row.
      const firstX = Math.max(0, Math.floor((X + Math.min(0, u, w)) / 4))
      const lastX = Math.min(56, Math.floor((X + Math.max(0, u, w)) / 4))
      const firstY = Math.max(0, Math.floor((Y + Math.min(0, j, k)) / 4))
      const lastY = Math.min(839, Math.floor((Y + Math.max(0, j, k)) / 4))
      const triangle = [X, Y, u, w, j, k, D, v[a + 1], v[b + 1], v[c + 1]]
      for (let row = firstY; row <= lastY; row++)
        for (let col = firstX; col <= lastX; col++) {
          const cell = 64 * row + col
          if (!track.has(cell)) track.set(cell, [])
          track.get(cell).push(triangle)
        }
      const x1 = Math.max(0, Math.ceil(X + Math.min(0, u, w))),
        x2 = Math.min(W - 1, X + Math.max(0, u, w))
      const y1 = Math.max(0, Math.ceil(Y + Math.min(0, j, k))),
        y2 = Math.min(H - 1, Y + Math.max(0, j, k))
      for (let y = y1; y <= y2; y++)
        for (let x = x1; x <= x2; x++) {
          const p = ((x - X) * k - (y - Y) * w) / D,
            q = ((y - Y) * u - (x - X) * j) / D
          if (p < 0 || q < 0 || p + q > 1) continue
          const index = y * W + x
          grid[index] = Math.max(
            grid[index],
            (1 - p - q) * v[a + 1] + p * v[b + 1] + q * v[c + 1],
          )
        }
    }
  }
  function surface(x, y) {
    const X = (x + 6.72) / 0.06,
      Y = (y + 40) / 0.06
    let top = -0.14
    for (const tri of track.get(64 * Math.floor(Y / 4) + Math.floor(X / 4)) ||
      []) {
      const a = X - tri[0],
        b = Y - tri[1]
      const p = (a * tri[5] - b * tri[3]) / tri[6],
        q = (b * tri[2] - a * tri[4]) / tri[6]
      if (p < 0 || q < 0 || p + q > 1) continue
      top = Math.max(top, (1 - p - q) * tri[7] + p * tri[8] + q * tri[9])
    }
    return top
  }
  const medianPatch = new Float32Array(25)
  function height(x, y) {
    const i = Math.round((y + 40) / 0.06) * W + Math.round((x + 6.72) / 0.06)
    if (y > 106) {
      let next = 0
      for (let m = -2; m <= 2; m++)
        for (let n = -2; n <= 2; n++) medianPatch[next++] = grid[i + m * W + n]
      return Math.max(-0.096, medianPatch.sort()[12] - 0.014)
    }
    let h = -0.04
    for (let m = -2; m <= 2; m++)
      for (let n = -2; n <= 2; n++) h = Math.max(h, grid[i + m * W + n])
    return h
  }
  return { add, height, surface }
}

// A hard edge can share a position with a flat paving stone. Choose one
// projection per triangle, splitting a vertex only across projection seams.
// Preserve the V5 normals, colours and wind weights on both sides.
function projectSurface(geometry, tile) {
  const { position } = geometry.attributes
  const ids = geometry.index.array
  const mapping = new Uint32Array(position.count * 3)
  const output = new Uint32Array(ids.length)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  let count = 0
  for (let i = 0; i < ids.length; i += 3) {
    a.fromBufferAttribute(position, ids[i])
    b.fromBufferAttribute(position, ids[i + 1]).sub(a)
    c.fromBufferAttribute(position, ids[i + 2]).sub(a)
    b.cross(c)
    const x = Math.abs(b.x),
      z = Math.abs(b.z)
    const axis = Math.abs(b.y) >= Math.max(x, z) * 0.7 ? 1 : x > z ? 0 : 2
    for (let j = i; j < i + 3; j++) {
      const key = ids[j] * 3 + axis
      if (mapping[key] === 0) mapping[key] = ++count
      output[j] = mapping[key] - 1
    }
  }
  const uv = new Float32Array(count * 2)
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const size = attr.itemSize
    const buffer = new Float32Array(count * size)
    for (let key = 0; key < mapping.length; key++) {
      const dest = mapping[key] - 1
      if (dest < 0) continue
      const source = Math.floor(key / 3)
      for (let k = 0; k < size; k++)
        buffer[dest * size + k] = attr.array[source * size + k]
      if (attr === position) {
        const axis = key % 3
        uv[dest * 2] =
          tile * (axis === 0 ? attr.getZ(source) : attr.getX(source))
        uv[dest * 2 + 1] =
          tile * (axis === 1 ? -attr.getZ(source) : attr.getY(source))
      }
    }
    geometry.setAttribute(name, new T.BufferAttribute(buffer, size))
  }
  geometry.setIndex(
    new T.BufferAttribute(count < 65536 ? new Uint16Array(output) : output, 1),
  )
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
}

export async function makeValley(assets, scene, include, trim, onMaterials) {
  function readBytes(name) {
    if (!assets || !assets[name]) throw Error('M10 missing ' + name)
    const b64 = assets[name]
    if (__PAGES__ && b64 instanceof Uint8Array) return b64
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64)
    const text = atob(b64),
      u = new Uint8Array(text.length)
    for (let i = 0; i < u.length; i++) u[i] = text.charCodeAt(i)
    return u
  }

  const size = 512
  async function pixels(source, map) {
    const data = readBytes(
      'demos/floor-001/textures/pbr/' + source + '_' + map + '.webp',
    )
    const response = new Response(data, {
      headers: { 'content-type': 'image/webp' },
    })
    const image = await createImageBitmap(await response.blob(), {
      colorSpaceConversion: 'none',
      resizeWidth: size,
      resizeHeight: size,
      resizeQuality: 'high',
    })
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0, size, size)
      return ctx.getImageData(0, 0, size, size).data
    } finally {
      image.close()
    }
  }

  function texture(name, pixels, colorSpace) {
    const t = new T.DataTexture(new Uint8Array(pixels.buffer), size, size)
    t.name = name
    t.colorSpace = colorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.anisotropy = 4
    t.flipY = true
    t.needsUpdate = true
    return t
  }

  async function surface(source, contrast, roughness, metal) {
    const [base, normal, orm] = await Promise.all(
      ['diff', 'nor', 'rough'].map((map) => pixels(source, map)),
    )
    // Normalize only the detail, so a brown oak photograph does not tint the painted timber twice.
    let mean = 0
    for (let i = 0; i < base.length; i += 4)
      mean += (base[i] + 2 * base[i + 1] + base[i + 2]) * 0.25
    mean /= size * size
    for (let i = 0; i < base.length; i += 4) {
      const delta =
        ((base[i] + 2 * base[i + 1] + base[i + 2]) * 0.25 - mean) * contrast
      const tone = Math.max(144, Math.min(223, 216 + delta))
      base[i] = base[i + 1] = base[i + 2] = tone
      // The library supplies roughness. Pack linear AO (subtle cavity tint), roughness and metal
      // into a single RGB texture; opaque painted surfaces remain dielectric.
      const rough = orm[i]
      orm[i] = 255 + Math.max(-32, Math.min(0, delta * 0.65))
      orm[i + 1] = Math.min(249, rough * roughness)
      orm[i + 2] = metal
    }
    return {
      map: texture(source + '.base', base, T.SRGBColorSpace),
      normalMap: texture(source + '.normal', normal, T.NoColorSpace),
      orm: texture(source + '.orm', orm, T.NoColorSpace),
    }
  }

  async function sharedSurfaces() {
    const [stone, timber, plaster, iron] = await Promise.all([
      surface('castle_stone', 0.38, 0.95, 0),
      surface('oak_wood', 1.05, 1.15, 0),
      surface('plaster', 2.7, 1.38, 0),
      surface('dark_iron', 0.95, 0.88, 225),
    ])
    return { stone, timber, plaster, iron }
  }

  const response = new Response(readBytes('demos/floor-032/market.v32'))
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  const b = await new Response(stream).arrayBuffer(),
    u = new Uint32Array(b),
    signed = new Int32Array(b),
    normals = new Int8Array(b),
    bytes = new Uint8Array(b)
  if (u[0] !== 0x32334656) throw Error('地形格式不符')
  onMaterials?.()
  const surfaces = await sharedSurfaces()
  const lamps = { value: 0 },
    night = { value: 0 }
  // The M5 mesh already holds the pigments. Compensate for the neutral detail maps in linear space.
  const lut = Array.from(
    { length: 256 },
    (_, v) => new T.Color(v * 0x10101).r * 1.39,
  )
  const casters = []
  const road = pavement()

  const wind = { value: 0 },
    amplitude = { value: 0 }
  // Header and indices use little-endian words. Coordinates are delta-coded in mm, or tenths of a mm on walkable paving.
  let off = 2
  for (let block = 0; block < u[1]; block++) {
    const part = u[off++],
      n = u[off++],
      m = u[off++],
      type = u[off++]

    if (!include(part)) {
      off += 3 * n + Math.ceil((7 * n) / 4) + m
      continue
    }
    const g = new T.BufferGeometry(),
      pos = new Float32Array(n * 3),
      norm = new Float32Array(n * 3),
      color = new Float32Array(n * 3)
    const flutter = new Float32Array(n)
    const iron = type === 4
    const timber =
      type === 2 || [10, 13, 14, 15, 17].includes(type) || part === 6
    const stone =
      part === 4 || part === 1 || part === 40 || part === 70 || part === 71
    const { map, normalMap, orm } = iron
      ? surfaces.iron
      : timber
        ? surfaces.timber
        : stone
          ? surfaces.stone
          : surfaces.plaster
    const tile = stone ? 0.28 : timber ? 0.64 : 0.8
    const unit = part === 4 || part === 40 ? 10000 : 1000
    let x = 0,
      y = 0,
      z = 0
    const start = 4 * (off + 3 * n)
    for (let h = 0; h < n; h++) {
      const i = h * 3,
        j = start + 3 * n + h
      x += signed[off + h]
      y += signed[off + n + h]
      z += signed[off + 2 * n + h]
      pos[i] = x / unit
      pos[i + 1] = z / unit
      pos[i + 2] = -y / unit
      norm[i] = normals[start + h] / 127
      norm[i + 1] = normals[start + 2 * n + h] / 127
      norm[i + 2] = -normals[start + n + h] / 127
      if (part === 5 || part >= 10)
        flutter[h] =
          (bytes[j + 3 * n] / 255) *
          (part === 5 ? 0.17 : type === 3 ? 0.047 : 0.036)
      color[i] = lut[bytes[j]]
      color[i + 1] = lut[bytes[j + n]]
      color[i + 2] = lut[bytes[j + 2 * n]]
    }
    for (const [key, a] of Object.entries({
      position: pos,
      normal: norm,
      color,
    }))
      g.setAttribute(key, new T.BufferAttribute(a, 3))
    off += 3 * n + Math.ceil((7 * n) / 4)
    const indices = n < 65536 ? new Uint16Array(m) : new Uint32Array(m)
    let index = 0
    for (let i = 0; i < m; i++) {
      index += signed[off++]
      if (index < 0 || index >= n) throw Error('地形索引超出範圍')
      indices[i] = index
    }

    const finalIndices = trim(part, pos, indices, g)
    if (!finalIndices.length) continue
    g.setIndex(new T.BufferAttribute(finalIndices, 1))
    g.setAttribute('flutter', new T.BufferAttribute(flutter, 1))
    if (part === 4 || part >= 10)
      road.add(g.attributes.position.array, g.index.array)
    const foliage = part === 8 ? understory(g) : null
    projectSurface(g, tile)
    const opt = { side: T.DoubleSide, vertexColors: true }
    const material =
      type === 9
        ? new T.MeshBasicMaterial({
            ...opt,
            color: new T.Color(1.44, 1.19, 0.86),
          })
        : new T.MeshStandardMaterial({
            ...opt,
            map,
            aoMap: orm,
            roughnessMap: orm,
            metalnessMap: orm,
            normalMap,
            normalScale: new T.Vector2().setScalar(
              stone ? 0.24 : timber ? 1.2 : 0.65,
            ),
            metalness: iron ? 0.8 : 0,
            roughness: [4, 7, 11, 12, 18].includes(type) ? 0.34 : 0.84,
            transparent: type === 18,
            opacity: type === 18 ? 0.46 : 1,
            depthWrite: type !== 18,
          })
    // Limit the *combined* diffuse albedo after sRGB decoding and vertex paint,
    // before any lighting, fog or tone mapping. Keep emissive lamp glass separate.
    const moving = part === 5 || type === 6 || type === 3
    const lanterns = part === 3 || part === 4 || part === 5
    material.customProgramCacheKey = () =>
      (moving ? 'vale-wind' : 'vale-static') + (lanterns ? '-lanterns' : '')
    material.onBeforeCompile = (shader) => {
      if (material.isMeshStandardMaterial) clampDiffuse(shader)
      if (lanterns) lampBounce(shader, lamps, night)
      if (!moving) return
      shader.uniforms.valeTime = wind
      shader.uniforms.windAmount = amplitude
      shader.vertexShader =
        'uniform float valeTime; uniform float windAmount; attribute float flutter;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed+=vec3(1.,.13,-.39)*windAmount*flutter*sin(valeTime*1.65+position.x*.52+position.z*.3);',
        )
    }
    g.computeBoundingSphere()
    if (moving) g.boundingSphere.radius += 0.2
    const mesh = new T.Mesh(g, material)
    mesh.name = 'vale-' + part
    mesh.receiveShadow = true
    mesh.userData.playerReceiver = [0, 4, 40, 70, 71].includes(part)
    scene.add(mesh)

    mesh.castShadow = part !== 8 && type !== 9 && type !== 18
    mesh.userData.part = part
    mesh.userData.type = type
    if (foliage) {
      const leaves = new T.Mesh(foliage, material)
      leaves.name = 'vale-understory'
      leaves.receiveShadow = true
      scene.add(leaves)
    }
  }
  if (off !== u.length) throw Error('V5 網格版本不符')

  return { road, lamps, night, amplitude, wind, surfaces }
}
