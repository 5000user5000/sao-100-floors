import { T, random } from './kit.js';
import { bounce } from './crew.js';
import { ready, shelf, single, fetchLight } from './light.js';
import { NX, NY, NZ, slice, W, H, D, solve } from './bounce.js';
import { step, tower, gate as waterGate } from './layout.js';
import { views } from './views.js';

// 以實際三角面建立局部體素。每個探針追蹤天光、直射遮擋與兩次漫反射。
// 把結果存成三維貼圖，轉動相機時沿用，不依賴螢幕上是否看得到反光面。
function raster(scene, toCell) {
  const cells = new Uint32Array(slice * NZ),
    world = new T.Matrix4(),
    m = new T.Matrix4();
  const col = new T.Color(),
    tmp = new T.Vector3(),
    bounds = new T.Box3(),
    limit = new T.Box3(new T.Vector3(), new T.Vector3(NX, NY, NZ));
  const pts = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const rng = random(271);
  function triangle(a, b, c, rgb) {
    const ux = b.x - a.x,
      uy = b.y - a.y,
      uz = b.z - a.z;
    const vx = c.x - a.x,
      vy = c.y - a.y,
      vz = c.z - a.z;
    let nx = Math.abs(uy * vz - uz * vy),
      ny = Math.abs(uz * vx - ux * vz),
      nz = Math.abs(ux * vy - uy * vx);
    const max = Math.max(nx, ny, nz);
    if (max < 0.24) return;
    const w = max === nx ? 'x' : max === ny ? 'y' : 'z',
      u = w === 'x' ? 'y' : 'x',
      v = w === 'z' ? 'y' : 'z';
    const strideX = u === 'x' ? 1 : NX,
      strideY = v === 'z' ? slice : NX,
      strideZ = w === 'z' ? slice : w === 'x' ? 1 : NX;
    const u0 = Math.max(0, Math.floor(Math.min(a[u], b[u], c[u]))),
      u1 = Math.min(u === 'x' ? NX : NY, Math.ceil(Math.max(a[u], b[u], c[u])));
    const v0 = Math.max(0, Math.floor(Math.min(a[v], b[v], c[v]))),
      v1 = Math.min(v === 'z' ? NZ : NY, Math.ceil(Math.max(a[v], b[v], c[v])));
    const bu = b[u] - a[u],
      bv = b[v] - a[v],
      cu = c[u] - a[u],
      cv = c[v] - a[v],
      rec = 1 / (bu * cv - bv * cu);
    for (let j = v0; j < v1; j++)
      for (let i = u0; i < u1; i++) {
        const x = i + 0.5 - a[u],
          y = j + 0.5 - a[v],
          s = (x * cv - y * cu) * rec,
          t = (bu * y - bv * x) * rec;
        if (s < -0.001 || t < -0.001 || s + t > 1.001) continue;
        const k = Math.floor(a[w] + s * (b[w] - a[w]) + t * (c[w] - a[w]));
        if (k >= 0 && k < (w === 'x' ? NX : w === 'y' ? NY : NZ))
          cells[i * strideX + j * strideY + k * strideZ] = rgb;
      }
  }
  scene.traverseVisible((o) => {
    const ember = o.userData.thermal;
    if (o.userData.lively) return;
    if (
      !ember &&
      (!o.isMesh || o.material.transparent || o.material.isShaderMaterial || !o.material.color)
    )
      return;
    const geo = o.geometry,
      index = geo.index,
      attr = geo.attributes.position;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const leaf = o.material.alphaTest > 0.1;
    const mat = o.material;
    world.multiplyMatrices(toCell, o.matrixWorld);
    for (let it = 0, n = o.isInstancedMesh ? o.count : 1; it < n; it++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(it, m);
        m.premultiply(world);
      } else m.copy(world);
      bounds.copy(geo.boundingBox).applyMatrix4(m);
      if (!bounds.intersectsBox(limit)) continue;
      bounds.getSize(tmp);
      if (tmp.x * tmp.y + tmp.y * tmp.z + tmp.z * tmp.x < 0.76) continue;
      if (o.instanceColor) {
        o.getColorAt(it, col);
        col.multiply(mat.color);
      } else if (ember) col.set(0xff5310);
      else col.copy(mat.color);
      const k = ember ? 230 : 255 * (mat.map ? 0.62 : 0.78) * (1 - 0.77 * (mat.metalness || 0));
      let pack =
        (ember ? 0x2000000 : 0x1000000) |
        (Math.min(249, col.r * k) << 16) |
        (Math.min(249, col.g * k) << 8) |
        Math.min(249, col.b * k);
      if (leaf) {
        if (rng() < 0.46) {
          bounds.getCenter(tmp).floor();
          if (tmp.x >= 0 && tmp.x < NX && tmp.y >= 0 && tmp.y < NY && tmp.z >= 0 && tmp.z < NZ)
            cells[tmp.x + tmp.y * NX + tmp.z * slice] = pack;
        }
        continue;
      }
      const count = index ? index.count : attr.count;
      for (let j = 0; j < count; j += 3) {
        for (let p = 0; p < 3; p++)
          pts[p].fromBufferAttribute(attr, index ? index.array[j + p] : j + p).applyMatrix4(m);
        if (geo.attributes.color && !o.isInstancedMesh && !ember) {
          const a = index ? index.array[j] : j;
          col.fromBufferAttribute(geo.attributes.color, a);
          pack =
            0x1000000 |
            (Math.min(239, col.r * k) << 16) |
            (Math.min(239, col.g * k) << 8) |
            Math.min(239, col.b * k);
        }
        triangle(pts[0], pts[1], pts[2], pack);
      }
    }
  });
  return cells;
}

function volumes({ smooth, moment, daylight }) {
  const volume = (buffer) => {
    const tex = new T.Data3DTexture(buffer, W, H, D);
    tex.format = T.RGBAFormat;
    tex.type = T.UnsignedByteType;
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };
  return { radiance: volume(smooth), direction: volume(moment), sky: volume(daylight) };
}
export function probes(scene, crowd) {
  const cache = new Map(),
    uniforms = {
      radianceVolume: { value: null },
      skyVolume: { value: null },
      directionVolume: { value: null },
      probeSize: { value: new T.Vector3() },
      probeTransform: { value: new T.Matrix4() },
      worldInverse: { value: new T.Matrix4() },
    };
  const keyLight = scene.children.find((o) => o.isDirectionalLight);
  const solving = new Map();
  const regionKey = (id) => id + '-' + (keyLight.color.b < 0.24) + scene.userData.lightRegion;
  // 取出局部體素和光源。之後的追蹤不再讀取場景，可以交給背景執行緒。
  function survey(camera, id, light = false) {
    const evening = keyLight.color.b < 0.24;
    const free = /^[FEW]/.test(id) || id === 'shop';
    const gate = id === 'S03' || id === 'S05',
      plaza = id === 'C01';
    const local = new T.Matrix4().makeRotationY(
      free ? 0 : plaza ? 0 : id === 'C02' ? step * 2 : step,
    );
    const range =
      id === 'W02'
        ? 186
        : id === 'F02' || id === 'F05'
          ? 125
          : id.startsWith('W')
            ? 77
            : id === 'shop'
              ? 40
              : 48;
    const span = free
      ? [range, range * 0.62, range]
      : ['T02', 'T03'].includes(id)
        ? [54, 27, 56]
        : id === 'T01'
          ? [96, 114, 88]
          : id === 'S06'
            ? [64, 29, 118]
            : id === 'C02'
              ? [44, 21, 54]
              : id === 'S02'
                ? [32, 16, 34]
                : id === 'S04'
                  ? [194, 410, 190]
                  : gate
                    ? [130, 74, 88]
                    : plaza
                      ? [58, 20, 66]
                      : [56, 19, 69];
    const anchor = camera.position
      .clone()
      .addScaledVector(camera.getWorldDirection(new T.Vector3()), range * 0.233);
    const start = free
      ? [anchor.x - range / 2, anchor.y - range * 0.23, anchor.z - range / 2]
      : ['T02', 'T03'].includes(id)
        ? [-27, 337, -tower - 28]
        : id === 'T01'
          ? [-48, -4, -tower - 44]
          : id === 'S06'
            ? [-32, -2, -waterGate]
            : id === 'C02'
              ? [-22, -2, -waterGate - 12]
              : id === 'S02'
                ? [-16, -5, -waterGate - 24]
                : id === 'S04'
                  ? [-97, -12, -tower - 51]
                  : gate
                    ? [-65, -7, -tower + 30]
                    : plaza
                      ? [-29, -1, -48]
                      : [-28, -1, -177];
    const unit = new T.Matrix4()
      .makeScale(1 / span[0], 1 / span[1], 1 / span[2])
      .multiply(new T.Matrix4().makeTranslation(...start.map((q) => -q)))
      .multiply(local);
    if (light) return { unit, span };
    const toCell = new T.Matrix4().makeScale(NX, NY, NZ).multiply(unit);
    const sun = keyLight.position.clone().sub(keyLight.target.position).transformDirection(local);
    const color = keyLight.color.clone().multiplyScalar(keyLight.intensity / Math.PI);
    // 體素需要完整街景，先還原被畫面剔除的實例。
    crowd.restore();
    // 取樣可能早於第一次繪製，新加入的物件要先算好位置。
    scene.updateMatrixWorld();
    const { x, y, z } = sun,
      { r, g, b } = color;
    const input = { cells: raster(scene, toCell), sun: { x, y, z }, light: { r, g, b }, evening, span };
    return { input, unit, span };
  }
  function keep(key, tex, { unit, span }) {
    if (cache.size >= 12) {
      const oldest = cache.keys().next().value;
      for (const data of Object.values(cache.get(oldest).tex)) data.dispose();
      cache.delete(oldest);
    }
    cache.set(key, { tex: volumes(tex), unit, span });
  }
  // 這時能用哪一份存檔。花海和五境的取樣範圍跟著鏡頭，只有站在入口、場景未受擊時才適用。
  function onShelf(camera, id) {
    const name = shelf(id, keyLight.color.b < 0.24);
    if (!name || !/^[FW]/.test(id)) return name;
    if (single[id] && keyLight.color.getHex() !== single[id]) return null;
    const { eye, target } = views.find((v) => v.id === id),
      at = new T.Vector3(...eye),
      way = new T.Vector3(...target).sub(at).normalize();
    const entry =
      camera.position.distanceTo(at) < 0.001 &&
      camera.getWorldDirection(new T.Vector3()).distanceTo(way) < 0.0001;
    return entry && /^$|-0-0$/.test(scene.userData.lightRegion || '') ? name : null;
  }
  // 存檔已讀到就直接採用，不必再取樣。
  function adopt(key, camera, id) {
    const name = onShelf(camera, id);
    if (!ready.has(name)) return false;
    keep(key, ready.get(name), survey(camera, id, true));
    return true;
  }
  // 有存檔但還沒讀到就等它，讀不到才當場計算。
  async function gain(key, camera, id) {
    const name = onShelf(camera, id);
    if (name) {
      const area = survey(camera, id, true);
      if (await fetchLight(name)) {
        if (!cache.has(key)) keep(key, ready.get(name), area);
        // 另一個時段也先讀好，切換日暮時不必停下來算。
        for (const evening of [false, true]) fetchLight(shelf(id, evening));
        return;
      }
    }
    const area = survey(camera, id),
      tex = await bounce(area.input);
    globalThis.floor43Bake?.(key, tex);
    if (!cache.has(key)) keep(key, tex, area);
  }
  return {
    uniforms,
    // 這個機位有沒有現成的間接光。日暮那份一併先讀，切換時不必停下來算。
    async baked(id) {
      const evening = keyLight.color.b < 0.24;
      if (!shelf(id, evening)) return false;
      const found = await Promise.all([fetchLight(id + '-day'), fetchLight(id + '-dusk')]);
      return found.every(Boolean);
    },
    // 進入新機位時，趁著色器編譯先算好，不佔用畫面執行緒。
    ahead(camera, id) {
      const key = regionKey(id);
      if (cache.has(key) || adopt(key, camera, id)) return null;
      if (!solving.has(key)) solving.set(key, gain(key, camera, id).finally(() => solving.delete(key)));
      return solving.get(key);
    },
    prepare(camera, id) {
      uniforms.worldInverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      const key = regionKey(id);
      if (!cache.has(key) && !adopt(key, camera, id)) {
        const area = survey(camera, id),
          tex = solve(area.input);
        globalThis.floor43Bake?.(key, tex);
        keep(key, tex, area);
      }
      const { tex, unit, span } = cache.get(key);
      uniforms.probeTransform.value.copy(unit);
      uniforms.radianceVolume.value = tex.radiance;
      uniforms.directionVolume.value = tex.direction;
      uniforms.skyVolume.value = tex.sky;
      uniforms.probeSize.value.fromArray(span);
    },
  };
}
export const probeShader = `
uniform highp sampler3D radianceVolume,directionVolume,skyVolume;
uniform vec3 probeSize;
uniform mat4 probeTransform,worldInverse;
vec3 diffuseField(vec3 color,vec2 uv){
 vec4 world=worldInverse*vec4(uv*2.-1.,texture2D(surface,uv).r*2.-1.,1.);
 vec3 q=(probeTransform*vec4(world.xyz/world.w,1.)).xyz;
 vec3 edge=min(q,1.-q);
 float inside=smoothstep(0.,.13,min(edge.x,min(edge.y,edge.z)));
 vec3 n=cross(dFdx(q)*probeSize,dFdy(q)*probeSize); n*=inversesqrt(max(1.e-18,dot(n,n)));
 if(inside<=0.)return color;
 vec3 samplePos=q+n*vec3(.017,.035,.015);
 vec4 moment=texture(directionVolume,samplePos);
 // 減少牆內探針穿透背光面。
 vec3 farther=samplePos+n*vec3(.022,.046,.02);
 vec4 light=mix(texture(radianceVolume,farther),texture(radianceVolume,samplePos),moment.w);
 vec3 axis=(moment.xyz*255.-128.)/127.;
 vec3 indirectDiffuse=light.rgb*.5*clamp(1.+1.52*dot(axis,n),.28,1.88);
 vec3 approxAlbedo=sqrt(clamp(color*1.35,0.,1.));
 float luma=dot(color,vec3(.2126,.7152,.0722));
 vec4 sky=texture(skyVolume,samplePos);
 vec3 bent=(255.*sky.rgb-128.)/127.;
 float openness=clamp(.54*sky.w+1.2*dot(bent,n),0.,1.);
 vec3 skylight=mix(vec3(.72,.675,.605),vec3(.996,1.024,1.052),openness);
 vec3 lit=color*skylight+indirectDiffuse*(.03+approxAlbedo)*1.29;
 return mix(color,lit,inside*(1.-smoothstep(.18,.77,luma)));
}`;
