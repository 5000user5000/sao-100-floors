// AI 協作，未人工審閱。由種子生成可重複取樣的石英、細葉與雲層紋理。
import * as T from 'three'
import { layers, side } from '../season/palette.mjs'
import { size, extent, step } from '../../../terrain/height.mjs'

function texture(data, width, repeat = false) {
  const t = new T.DataTexture(data, width, width, T.RGBAFormat)
  t.generateMipmaps = true
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.needsUpdate = true
  return t
}
const saturate = (x) => (x > 1 ? 1 : x < 0 ? 0 : x)
export function noise(rnd) {
  const width = 512,
    data = new Uint8Array(width * width * 4)
  const numbers = Float32Array.from({ length: width * width }, rnd)
  function field(x, z, m) {
    let i = Math.floor(x),
      j = Math.floor(z),
      u = x - i,
      v = z - j
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const a = i & m,
      b = (i + 1) & m,
      c = (j & m) * width,
      d = ((j + 1) & m) * width
    return (
      (1 - v) * ((1 - u) * numbers[c + a] + u * numbers[c + b]) +
      v * ((1 - u) * numbers[d + a] + u * numbers[d + b])
    )
  }
  for (let j = 0, k = 0; j < width; j++)
    for (let i = 0; i < width; i++, k += 4) {
      const a = field(i / 64, j / 64, 7),
        b = field(i / 32, j / 32, 15),
        c = field(i / 16, j / 16, 31),
        d = field(i / 8, j / 8, 63)
      const e = field(i / 4, j / 4, 127),
        f = field(i / 2, j / 2, 255),
        g = numbers[k >> 2]
      const u = i + 18 * b + 4 * d + 1.8 * e,
        v = j + 22 * c + 4 * e + 1.7 * f
      const fracture =
        field(u / 32, v / 32, 15) + 0.34 * field(u / 8, v / 8, 63) + 0.09 * f
      data[k] =
        255 *
        saturate(
          (a * 0.43 +
            b * 0.26 +
            c * 0.15 +
            d * 0.09 +
            e * 0.044 +
            f * 0.02 +
            g * 0.006 -
            0.5) *
            1.35 +
            0.5,
        )
      data[k + 1] =
        255 * saturate(1.8 * Math.abs(fracture - 0.714) + 0.24 * e + 0.19 * g)
      data[k + 2] =
        255 *
        saturate(
          0.34 * field(i * 0.5 + 0.07 * u - 0.07 * i, j / 8, 255) +
            0.31 * f +
            0.35 * g,
        )
      data[k + 3] = g * 255
    }
  const tex = texture(data, width, true)
  tex.anisotropy = 4
  return tex
}

// Bake sun visibility and sky occlusion from full resolution heights. Both
// geometry levels sample this same continuous field, including the river mask.
function fieldMap({ raw, landRaw, sunlight }) {
  const data = new Uint8Array(size * size * 4)
  const rays = [3, 6, 10, 16, 24, 35, 49, 68, 91, 121].map((d) => [
    Math.round(d * sunlight.x) + size * Math.round(d * sunlight.z),
    d * sunlight.y * 400,
    1 / (150 + d * 20),
  ])
  for (let k = 0; k < raw.length; k++) {
    if (
      !landRaw[k] &&
      ((k % size) - 896) ** 2 + (((k / size) | 0) - 896) ** 2 > 868 ** 2
    )
      continue
    const h = raw[k],
      nx = raw[k - 1] - raw[k + 1],
      nz = raw[k - size] - raw[k + size]
    const m = 1 / Math.sqrt(nx * nx + nz * nz + 640000)
    let horizon = 0
    for (let j = 0; j < rays.length; j++) {
      const r = rays[j],
        occlusion = (raw[k + r[0]] - h - r[1]) * r[2]
      if (occlusion > horizon) horizon = occlusion
      if (horizon >= 1) break
    }
    let cavity = 0
    for (let d = 2; d <= 32; d *= 4) {
      const sum =
        raw[k - d] + raw[k + d] + raw[k - d * size] + raw[k + d * size] - 4 * h
      cavity += saturate(sum / (1200 * d))
    }
    data[k * 4] = 127.5 + 127.5 * nx * m
    data[k * 4 + 1] = 127.5 + 127.5 * nz * m
    data[k * 4 + 2] = 255 * (1 - 0.55 * saturate(horizon)) * (1 - 0.18 * cavity)
    data[k * 4 + 3] = landRaw[k] & 16 ? 255 : 0
  }
  return texture(data, size)
}

const declarations = /* glsl */ `
varying vec3 reliefPos;
uniform sampler2D fieldMap, turfMap, cliffMap;
uniform sampler2D mineral;
uniform float reliefTime;
uniform float aerial;
vec4 exposed(vec3 p,vec3 weight){
  return texture2D(mineral,p.zy)*weight.x+
         texture2D(mineral,p.xz)*weight.y+
         texture2D(mineral,p.xy)*weight.z;
}
// Tangent-free bump mapping, with derivatives in metres.
vec3 weather(vec3 p,vec3 n,float h){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 tx=cross(dy,n),ty=cross(n,dx);
  float det=dot(dx,tx);
  vec3 grad=dFdx(h)*tx+dFdy(h)*ty;
  return normalize(n-clamp(grad*sign(det)/max(abs(det),1.e-9),-.37,.37));
}
`
const surface = /* glsl */ `
  vec3 p=reliefPos;
  float rangeM=length(cameraPosition-p);
  vec4 field=texture2D(fieldMap,(p.xz+${extent + step / 2}.0)/${size * step}.0);
  vec2 tilt=field.rg*2.-1.;
  vec3 N=normalize(vec3(tilt.x,sqrt(max(.006,1.-dot(tilt,tilt))),tilt.y));
  vec3 w=N*N;
  w*=w; w/=dot(w,vec3(1.));
  vec2 weatherUV=mat2(.68,.73,-.73,.68)*p.xz;
  float fogPatch=texture2D(mineral,(weatherUV+vec2(2.3,.8)*reliefTime)/4160.).r;
  vec4 broad=texture2D(mineral,weatherUV/881.);
  vec4 localRock=exposed(p/154.,w);
  vec3 fault=p;
  fault.y+=dot(p.xz,vec2(-.094,.056))+1.8*localRock.r+.24*localRock.g;
  vec4 bed=exposed(fault*vec3(.034,.081,.034),w);
  vec4 grain=exposed(p*.243,w);
  vec4 grit=texture2D(mineral,weatherUV*.62);
  float streak=texture2D(mineral,vec2(fault.x+fault.z,4.*fault.y)/79.).g;
  float dry=clamp(.18+.84*broad.r+.43*(localRock.r-.5)+.44*(bed.r-.5)-.19*N.x,0.,1.);
  float slope=(1.-N.y)+.21*(grain.r-.5)+.25*(localRock.g-.5)+.21*(bed.g-.5);
  float rock=smoothstep(.075,.34,slope);
  float wash=smoothstep(.13,.47,texture2D(mineral,vec2(.032*(p.x+p.z)+.018*bed.r,.006*p.y)).g);
  float ledge=smoothstep(.23,.61,streak+.14*grain.g);
  float lichen=smoothstep(.49,.65,bed.r*.68+localRock.r*.32+.15*(grain.g-.5));
  float h=p.y+(broad.g-.5)*36.+(bed.r-.5)*8.;
  // Sheltered ravines, fern woodland, wind meadow, golden turf, pale alpine scree.
  vec3 grass=mix(vec3(.015,.059,.084),vec3(.045,.135,.075),smoothstep(-160.,-108.,h));
  grass=mix(grass,mix(vec3(.069,.18,.052),vec3(.28,.304,.086),dry),smoothstep(-98.,-29.,h));
  grass=mix(grass,mix(vec3(.173,.26,.085),vec3(.48,.33,.124),dry),smoothstep(71.,127.,h));
  grass=mix(grass,vec3(.35,.358,.282),smoothstep(155.,211.,h));
  vec2 regionUV=.5+p.xz/${2 * extent}.0*(1.-1./${side}.0);
  vec4 turf=texture2D(turfMap,regionUV);
  vec4 cliff=texture2D(cliffMap,regionUV);
  // Strong red iron oxides follow bedding, pale high-altitude scree collects frost.
  float rust=smoothstep(.11,.25,cliff.r-cliff.g);
  float frost=smoothstep(.27,.62,turf.b)*smoothstep(80.,149.,h);
  float veins=smoothstep(.31,.65,streak+.18*(bed.g-.5));

  grass=mix(grass, turf.rgb*(.64+.58*dry+.31*(bed.g-.45)),.79);
  vec3 loam=vec3(.184,.119,.063)*(.68+.59*grain.g);
  float bald=smoothstep(.72,.94,dry+.36*(localRock.g-.5)+.45*(grain.g-.5)+.28*(grit.g-.5));
  vec3 ground=mix(grass,loam,bald*.82);
  float blades=(grit.b-.49)*1.27+(grain.b-.49)*.57+(grain.r-.5)*.72;
  // Small rafts of petals and fallen leaves nestle in hollows on the flatter ground.
  float drift=smoothstep(.52,.76,.58*bed.r+.42*localRock.r+.21*(grain.r-.5));
  float litter=drift*smoothstep(.45,.74,grit.g*.53+grain.b*.47);
  ground=mix(ground,vec3(.86,.295,.395),turf.a*litter*.91);
  ground=mix(ground,vec3(.62,.104,.022),cliff.a*litter*.89);
  ground=mix(ground,vec3(.75,.815,.86),frost*smoothstep(.27,.58,bed.r+.32*(grain.r-.5))*.84);
  ground*=max(.32,1.+blades);
  vec3 slate=mix(vec3(.08,.105,.112),vec3(.336,.302,.232),.27*localRock.g+.42*bed.r+.31*dry);
  slate=mix(slate,vec3(.50,.51,.46),smoothstep(136.,233.,h)*.68);
  slate=mix(slate,cliff.rgb*(.54+.56*bed.r+.51*localRock.g),.71);
  slate=mix(slate,vec3(.16,.061,.047),rust*(1.-veins)*.67);
  slate=mix(slate,vec3(.495,.165,.076),rust*veins*ledge*.66);
  float rifts=smoothstep(.13,.38,bed.g)*smoothstep(.13,.41,streak);
  slate*=max(.33,.42+.41*rifts+.48*(localRock.g-.5)+.47*grain.g+.33*(grain.b-.5));
  slate*=.69+.42*wash+.31*ledge;
  slate=mix(slate,vec3(.131,.151,.064)*(.56+.75*grain.g),lichen*wash*(.19+.46*N.y));
  slate=mix(slate,vec3(.698,.763,.795),frost*ledge*.54);
  vec3 soil=mix(ground,slate,rock);
  soil=mix(soil,mix(vec3(.047,.067,.061),vec3(.215,.195,.15),bed.g),smoothstep(.16,.97,field.a));
  soil*=.74+.55*localRock.r+.46*(broad.r-.5);
  float sunBreak=.66+.47*smoothstep(.32,.65,fogPatch);
  diffuseColor.rgb=soil*field.b*sunBreak;
  float bump=.053*localRock.g+.029*bed.g+.006*grain.g+.0018*grain.b+.0015*grit.b;
  // Avoid differentiating narrow ledge masks. They alias on foreshortened walls.
  vec3 face=vec3(N.z*(wash-.61),ledge-.56,-N.x*(wash-.61));
  vec3 flake=vec3(.49-grain.g,grain.r-.5,bed.g-.5);
  vec3 chiselled=normalize(N+rock*(face*.34+flake*.33));
  vec3 skin=normalize(mix(weather(p,chiselled,bump),chiselled,.24+.73*smoothstep(4.,112.,rangeM)));
`

export function paint(ctx, uniforms) {
  const map = fieldMap(ctx),
    { turf, cliff } = layers(),
    turfMap = texture(turf, side),
    cliffMap = texture(cliff, side)
  const material = new T.MeshStandardMaterial({ roughness: 0.91, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      fieldMap: { value: map },
      turfMap: { value: turfMap },
      cliffMap: { value: cliffMap },
    })
    shader.vertexShader =
      'varying vec3 reliefPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nreliefPos=position;',
      )
    shader.fragmentShader =
      declarations +
      shader.fragmentShader
        .replace('#include <color_fragment>', surface)
        .replace(
          '#include <normal_fragment_maps>',
          `
         normal=normalize(mat3(viewMatrix)*skin);
         roughnessFactor=.93-.14*rock-.21*field.a+.06*(grain.b-.5);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float hollow=(1.-smoothstep(-130.,102.,p.y))*(1.-aerial);
        float mist=smoothstep(42.,1220.,rangeM)*(.06+.33*hollow)*(.34+.83*fogPatch);
        outgoingLight=mix(outgoingLight,vec3(.53,.72,.82),mist);
        #include <opaque_fragment>`,
        )
  }
  material.addEventListener('dispose', () => {
    map.dispose()
    turfMap.dispose()
    cliffMap.dispose()
  })
  return material
}
