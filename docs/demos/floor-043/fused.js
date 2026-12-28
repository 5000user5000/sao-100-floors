import { T } from './kit.js';
import { SLOTS } from './slots.js';
import { ladders } from './sparse.js';

// fuse.js 併好的擺設在這裡還原。整件共用一套材質，每個像素依零件編號查自己的顏色和漆面。
// 所有擺設的著色器相同，只編譯一次。
// 頂點只傳零件編號，表由像素去查。傳得少，三角面多的時候才快。
const HEAD = `attribute vec4 tint;attribute vec2 skinAt;
out vec2 vSkin;out vec3 vTint;flat out int vSlot;
`,
  BODY = `#include <begin_vertex>
 vSlot=int(tint.w*65535.+.5)*3;vSkin=skinAt;vTint=tint.rgb;`;
const PIXEL = `uniform highp sampler2DArray skins,reliefs;uniform vec4 looks[${SLOTS * 3}];
in vec2 vSkin;in vec3 vTint;flat in int vSlot;
vec4 vLookA,vLookB;vec2 vLayer;
vec3 embossed(vec3 p,vec3 n,float face){
 vec2 dx=dFdx(vSkin),dy=dFdy(vSkin);float l=vLayer.y;
 float h=texture(reliefs,vec3(vSkin,l)).r;
 vec2 d=vec2(texture(reliefs,vec3(vSkin+dx,l)).r-h,texture(reliefs,vec3(vSkin+dy,l)).r-h)*vLookA.w;
 vec3 sx=normalize(dFdx(p)),sy=normalize(dFdy(p)),r1=cross(sy,n),r2=cross(n,sx);
 float det=dot(sx,r1)*face;
 return normalize(abs(det)*n-sign(det)*(d.x*r1+d.y*r2));
}
`;
const swap = (code, pairs) => pairs.reduce((s, [chunk, to]) => s.replace('#include <' + chunk + '>', to), code);
function wire(uniforms) {
  return (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = HEAD + swap(s.vertexShader, [['begin_vertex', BODY]]);
    s.fragmentShader =
      PIXEL +
      swap(s.fragmentShader, [
        ['map_fragment', 'vLookA=looks[vSlot];vLookB=looks[vSlot+1];vLayer=looks[vSlot+2].xy;diffuseColor.rgb*=vTint*vLookA.rgb;if(vLayer.x>-.5)diffuseColor.rgb*=texture(skins,vec3(vSkin,vLayer.x)).rgb;'],
        ['roughnessmap_fragment', 'float roughnessFactor=vLookB.x;if(vLayer.y>-.5)roughnessFactor*=texture(reliefs,vec3(vSkin,vLayer.y)).g;'],
        ['metalnessmap_fragment', 'float metalnessFactor=vLookB.y;'],
        ['normal_fragment_maps', 'if(vLayer.y>-.5&&vLookA.w>0.)normal=embossed(-vViewPosition,normal,faceDirection);'],
        [
          'lights_physical_fragment',
          `#include <lights_physical_fragment>
 material.clearcoat=vLookB.z;material.clearcoatRoughness=min(max(vLookB.w,.0525)+geometryRoughness,1.);`,
        ],
      ]);
  };
}
const BATCH = 8;
const stack = (data, size, depth, smooth, srgb) => {
  const t = new T.DataArrayTexture(data, size, size, depth);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = smooth;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
// 影子和遮擋只看形狀，間接光只看顏色和金屬度。原來的零件留一份空殼給它取樣，不送進顯示卡。
const printed = new T.Texture();
function shell(m) {
  const out = new T.MeshStandardMaterial({ metalness: m.values.metalness ?? 0 });
  if (m.colors.color) out.color.fromArray(m.colors.color);
  if ('map' in m.maps) out.map = printed;
  return out;
}
const bound = (geo, lo, hi) => {
  geo.boundingBox = new T.Box3(new T.Vector3(...lo), new T.Vector3(...hi));
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
  return geo;
};
// send 把貼圖送進顯示卡，faces 取出事先算好的遠景面。
export async function unfuse({ sets, ghosts, materials }, faces, send) {
  const whole = [],
    hollow = [];
  for (const { size, smooth, looks, skin, relief, layers, position, normal, skinAt, tint, index, pack, ladder } of sets) {
    const skins = stack(skin, size, layers[0], smooth, true),
      reliefs = stack(relief, size, layers[1], smooth, false);
    for (const t of [skins, reliefs]) {
      // 整疊一次傳要卡半秒。逐批傳，中間把畫面讓出來。
      for (let from = 0; from < t.image.depth; from += BATCH) {
        for (let k = from; k < Math.min(t.image.depth, from + BATCH); k++) t.addLayerUpdate(k);
        t.needsUpdate = true;
        await send(t);
      }
      // 已經在顯示卡裡，不再佔一份記憶體。
      t.image.data = null;
    }
    const mat = new T.MeshPhysicalMaterial({ clearcoat: 1 });
    mat.name = 'fused';
    mat.onBeforeCompile = wire({ skins: { value: skins }, reliefs: { value: reliefs }, looks: { value: looks } });
    mat.customProgramCacheKey = () => 'floor43-fused';
    const geo = new T.BufferGeometry(),
      at = new T.BufferAttribute(position, 3),
      edge = (k, pick) => [0, 1, 2].map((i) => pick(...pack.map((p) => p[k][i])));
    geo.setAttribute('position', at);
    geo.setAttribute('normal', new T.BufferAttribute(normal, 4, true));
    geo.setAttribute('skinAt', new T.BufferAttribute(skinAt, 2));
    geo.setAttribute('tint', new T.BufferAttribute(tint, 4, true));
    geo.setIndex(new T.BufferAttribute(position.length / 3 < 65536 ? new Uint16Array(index) : index, 1));
    bound(geo, edge('lo', Math.min), edge('hi', Math.max));
    ladders.set(at, ladder);
    // 遠景面逐件取出再接在一起。成組的小零件遠看不到半個像素，直接省去。
    const list = [];
    let lighter = false;
    for (const p of pack) {
      const thin = faces(p.slot, p.vertices, p.vertices === p.corners ? 0 : p.corners);
      const own = thin ?? null;
      if (thin) lighter = true;
      for (let c = 0; c < p.copies; c++)
        if (own) for (const i of own) list.push(p.vertex + c * p.vertices + i);
        else for (let i = 0; i < p.corners; i++) list.push(index[p.corner + c * p.corners + i]);
    }
    let far = null;
    if (lighter && list.length < index.length * 0.8) {
      far = new T.BufferGeometry();
      Object.assign(far.attributes, geo.attributes);
      far.setIndex(list);
      far.boundingBox = geo.boundingBox;
      far.boundingSphere = geo.boundingSphere;
    }
    whole.push({ geo, far, mat, castShadow: pack.some((p) => p.casts) });
    for (const p of pack) {
      const ghost = ghosts.find((g) => g.slot === p.slot);
      if (ghost.arr) continue;
      const own = new T.BufferGeometry();
      own.setAttribute('position', at);
      own.setIndex(new T.BufferAttribute(index.subarray(p.corner, p.corner + p.corners), 1));
      hollow.push({ slot: p.slot, geo: bound(own, p.lo, p.hi), mat: shell(materials[ghost.mat]) });
    }
  }
  for (const g of ghosts)
    if (g.arr) {
      const own = new T.BufferGeometry();
      own.setAttribute('position', new T.BufferAttribute(g.geo.position, 3));
      if (g.geo.index) own.setIndex(new T.BufferAttribute(g.geo.index, 1));
      own.computeBoundingBox();
      own.computeBoundingSphere();
      hollow.push({ ...g, geo: own, mat: shell(materials[g.mat]) });
    }
  return { whole, hollow };
}
