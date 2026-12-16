// AI-assisted · detail from the shared CC0 WebP library. Vertex paint supplies the local hue.
import * as T from 'three';

const size = 512;
async function pixels(source, map) {
  const url = new URL('../floor-001/textures/pbr/' + source + '_' + map + '.webp', import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw Error('PBR ' + source + ' ' + map);
  const image = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    resizeWidth: size,
    resizeHeight: size,
    resizeQuality: 'high',
  });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size).data;
  } finally {
    image.close();
  }
}

function texture(name, pixels, colorSpace) {
  const t = new T.DataTexture(new Uint8Array(pixels.buffer), size, size);
  t.name = name;
  t.colorSpace = colorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 4;
  t.flipY = true;
  t.needsUpdate = true;
  return t;
}

async function surface(source, contrast, roughness, metal) {
  const [base, normal, orm] = await Promise.all(
    ['diff', 'nor', 'rough'].map((map) => pixels(source, map)),
  );
  // Normalize only the detail, so a brown oak photograph does not tint the painted timber twice.
  let mean = 0;
  for (let i = 0; i < base.length; i += 4) mean += (base[i] + 2 * base[i + 1] + base[i + 2]) * 0.25;
  mean /= size * size;
  for (let i = 0; i < base.length; i += 4) {
    const delta = ((base[i] + 2 * base[i + 1] + base[i + 2]) * 0.25 - mean) * contrast;
    const tone = Math.max(144, Math.min(223, 216 + delta));
    base[i] = base[i + 1] = base[i + 2] = tone;
    // The library supplies roughness. Pack linear AO (subtle cavity tint), roughness and metal
    // into a single RGB texture; opaque painted surfaces remain dielectric.
    const rough = orm[i];
    orm[i] = 255 + Math.max(-32, Math.min(0, delta * 0.65));
    orm[i + 1] = Math.min(249, rough * roughness);
    orm[i + 2] = metal;
  }
  return {
    map: texture(source + '.base', base, T.SRGBColorSpace),
    normalMap: texture(source + '.normal', normal, T.NoColorSpace),
    orm: texture(source + '.orm', orm, T.NoColorSpace),
  };
}

export async function sharedSurfaces() {
  const [stone, timber, plaster, iron] = await Promise.all([
    surface('castle_stone', 0.38, 0.95, 0),
    surface('oak_wood', 1.05, 1.15, 0),
    surface('plaster', 2.7, 1.38, 0),
    surface('dark_iron', 0.95, 0.88, 225),
  ]);
  return { stone, timber, plaster, iron };
}
