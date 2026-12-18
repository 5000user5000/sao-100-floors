// AI 協作，未人工審閱。單一離線著色圖集、實例批次、每格實際裝卸。
import * as T from 'three'
import { forestPlan } from '../../../src/forest/terrain.mjs'
import { foliage } from './season.mjs'
import { model } from '../../../src/forest/models.mjs'
import { shade } from '../../../src/forest/shade.mjs'
import { paint } from '../../../src/forest/atlas.mjs'
import { understory } from '../../../src/forest/cover.mjs'
const key = (i, j) => i + j * 1024
const near = 58,
  mid = 218
const m = new T.Matrix4(),
  color = new T.Color()
function place(mesh, i, p) {
  const { type, c, s, x, y, z, h, wet, tint } = p
  const fixed = type === 'log' || type === 'stump',
    d = fixed ? 1 : h * (type === 'rock' ? 0.94 : p.stretch),
    e = fixed ? 1 : h
  const l = 0.75 + 0.46 * tint
  color.setRGB(l, l, l)
  foliage(p, color)
  if (type === 'rock' && y < -140) color.setRGB(0.57, 0.78, 0.84)
  const dx = p.dx ?? 0,
    dz = p.dz ?? 0
  m.set(
    d * c,
    0,
    -e * s,
    x,
    d * (c * dx + s * dz),
    type === 'log' ? 1 : type === 'rock' ? h * (0.56 + 0.44 * tint) : h,
    e * (c * dz - s * dx),
    y,
    d * s,
    0,
    e * c,
    z,
    0,
    0,
    0,
    1,
  )
  mesh.setMatrixAt(i, m)
  mesh.setColorAt(i, color)
}
export function install(ctx) {
  const t0 = performance.now(),
    plan = forestPlan(ctx)
  const restore = shade(ctx, plan)
  const root = new T.Group(),
    map = paint(ctx),
    models = new Map()
  root.name = '雲上風草與螢溪古林'
  ctx.scene.add(root)
  const tick = { value: 0 },
    center = { value: new T.Vector3() },
    traveller = { value: new T.Vector4() },
    waving = { value: 1 }
  function material(far) {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map,
      alphaTest: far ? 0.27 : 0.41,
    })
    mat.customProgramCacheKey = () => (far ? 'silhouette' : 'spray')
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        forestTime: tick,
        forestEye: center,
        breeze: waving,
        traveller,
      })
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        diffuseColor.rgb/=max(.32,diffuseColor.a);
        // Atlas cells 2–6 are foliage at all three distances. Cell 0 is bark.
        float cell = floor(vMapUv.x*4.)+4.*floor((1.-vMapUv.y)*4.);
        if ((cell>=2. && cell<=8.) || cell==11. || cell==14.) {
          float ref = cell==3. || cell==5. ? .14 : cell==6. ? .16 :
                      cell==7. ? .292 : cell==8. || cell==11. ? .374 : .22;
          float leaf=diffuseColor.g/ref;
          // Branch lines inside crown cards stay brown. Brighter petal tips catch more light.
          float woody = cell<=6. || cell==14. ? smoothstep(.0,.06,diffuseColor.r-diffuseColor.g) : 0.;
          float bloom = smoothstep(.14,.25,vColor.b)*smoothstep(.25,.54,vColor.r);
          vec3 pale=vec3(.15,.36,.27)*bloom*smoothstep(.89,1.72,leaf);
          diffuseColor.rgb = mix(vec3(leaf)*(1.+pale),diffuseColor.rgb*.68/max(vec3(.004),vColor.rgb),woody);
        }
      `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        if(${far ? 'true' : 'vMapUv.y<.74||vMapUv.x>.5'})normal=normalize(${far ? 'vec3(0.)' : 'normal*.51'}+mat3(viewMatrix)*vec3(-.21,.88,.03));
      `,
        )
      s.vertexShader = s.vertexShader.replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        if(uv.y>.75 && uv.x<.25) vColor.rgb = color;
      `,
      )
      s.vertexShader =
        'attribute float wind,soft;uniform float forestTime,breeze;uniform vec3 forestEye;uniform vec4 traveller;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 foot=instanceMatrix[3].xyz;
        ${
          far
            ? `vec3 forward=normalize(forestEye-foot+vec3(.001,0.,0.));
          vec3 up=vec3(0.,1.,0.);
          vec3 right=normalize(cross(forward,up));
          vec3 H=instanceMatrix[1].xyz;
          vec3 pos=right*position.x*length(instanceMatrix[0].xyz)+H*position.y;
          pos+=cross(right,forward)*max(position.y-.32,0.)*H.y*pow(max(forward.y,0.),3.);
          transformed=transpose(mat3(instanceMatrix))*pos/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(H,H),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
          if(distance(forestEye,foot)<${mid}.0) transformed=vec3(0.);`
            : `
        if(soft>.5){
          float rangeM=distance(foot,cameraPosition);
          float size=length(instanceMatrix[1].xyz);
          float reveal=smoothstep(.42+size,1.04+size*1.62,rangeM);
          // 第三人稱時只降低位於玩家與相機之間的高草、蕨叢和灌木。
          if(traveller.w>.5){
            vec2 arm=cameraPosition.xz-traveller.xz;
            vec2 rel=foot.xz-traveller.xz;
            float t=clamp(dot(arm,rel)/max(.001,dot(arm,arm)),0.,1.);
            float clear=smoothstep(.12+.35*size,.27+.75*size,length(rel-t*arm));
            float tall=smoothstep(.52,1.02,foot.y+size-traveller.y);
            reveal*=mix(1.,.4+.6*clear,tall);
          }
          transformed*=reveal;
          transformed.y-=.17*(1.-reveal);
        }
        float phase=.31*foot.x+.16*foot.z;
        float gust=.71*sin(forestTime*1.93+phase)+.29*sin(3.45*forestTime+.87*phase+position.x*5.3);
        transformed+=wind*breeze*gust*vec3(.94,.095,-.53);`
        }
      `,
        )
    }
    return mat
  }
  const far = material(true),
    lit = material(false)
  const permanent = [],
    live = new Map(),
    cover = new Map()
  let created = 0,
    disposed = 0,
    loaded = 0,
    released = 0,
    active = {},
    density = {},
    triangles = 0
  function batch(id, type, lod, points, dynamic) {
    if (!models.has(id)) models.set(id, model(ctx, type, lod))
    let mesh = live.get(id)
    if (!mesh || mesh.instanceMatrix.count < points.length) {
      if (mesh) {
        mesh.removeFromParent()
        mesh.dispose()
        disposed++
      }
      mesh = new T.InstancedMesh(
        models.get(id),
        dynamic ? lit : far,
        dynamic
          ? Math.max(16, 2 ** Math.ceil(Math.log2(points.length)))
          : points.length,
      )
      mesh.name = id
      mesh.castShadow = dynamic && !lod
      mesh.receiveShadow = dynamic
      if (dynamic) {
        live.set(id, mesh)
        mesh.frustumCulled = false
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      } else permanent.push(mesh)
      root.add(mesh)
      created++
    }
    mesh.visible = true
    mesh.count = points.length
    for (let i = 0; i < points.length; i++) place(mesh, i, points[i])
    if (dynamic) {
      triangles += (points.length * mesh.geometry.index.count) / 3
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, points.length * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
  const patches = new Map()
  for (const p of plan.trees) {
    const k =
      key(Math.floor(p.x / 896), Math.floor(p.z / 896)) * 4 +
      ['elm', 'fir', 'cedar', 'ancient'].indexOf(p.type)
    if (!patches.has(k)) patches.set(k, [])
    patches.get(k).push(p)
  }
  for (const group of patches.values())
    batch(group[0].type + '2', group[0].type, 2, group, false)
  patches.clear()
  const cost = performance.now() - t0
  let last = false
  // 非有限高度不能用距離大於門檻判斷，NaN 會使該條件永遠不成立。
  function inWorld(x, z) {
    return x * x + z * z <= ctx.worldEdge ** 2
  }
  function update({ t, eye, force, layer, player, mode }) {
    traveller.value.set(player.x, player.y, player.z, mode === 'walk' ? 1 : 0)
    tick.value = t
    const hidden = layer === 'cave'
    root.visible = !hidden
    if (!force && last === hidden && center.value.distanceToSquared(eye) < 2.25)
      return
    last = hidden
    center.value.copy(eye)
    const { x, z } = eye
    const canopy = ctx.features.get('canopy')
    const groups = new Map()
    active = { near: 0, mid: 0, rocks: 0, cover: 0 }
    density = {}
    triangles = 0
    function add(p, lod) {
      const type = p.type === 'rock' && p.wet > 0.51 ? 'moss' : p.type
      const id = type + lod
      if (!groups.has(id)) groups.set(id, { type, lod, points: [] })
      groups.get(id).points.push(p)
    }
    if (!hidden)
      for (
        let i = Math.floor((x - mid) / 64);
        i <= Math.floor((x + mid) / 64);
        i++
      )
        for (
          let j = Math.floor((z - mid) / 64);
          j <= Math.floor((z + mid) / 64);
          j++
        ) {
          const chunk = plan.chunks.get(key(i, j))
          if (chunk)
            for (const p of chunk) {
              const d = eye.distanceToSquared(p)
              if (d >= mid ** 2) continue
              if (p.type === 'rock' || p.type === 'log' || p.type === 'stump') {
                if (d < Math.min(mid, 71 * p.h + 39) ** 2) {
                  add(p, d < near ** 2 ? 0 : 1)
                  active.rocks++
                }
              } else {
                if (canopy?.replace(p, d)) continue
                if (d < near ** 2) {
                  active.near++
                  add(p, 0)
                } else {
                  active.mid++
                  add(p, 1)
                }
              }
            }
        }
    canopy?.commit()
    for (const [id, c] of cover)
      if (
        hidden ||
        !inWorld(c.x, c.z) ||
        !Number.isFinite(c.y) ||
        !(eye.distanceToSquared(c) <= 74 ** 2)
      ) {
        cover.delete(id)
        released++
      }
    if (!hidden)
      for (let i = Math.floor(x / 16) - 4; i <= Math.floor(x / 16) + 4; i++)
        for (let j = Math.floor(z / 16) - 4; j <= Math.floor(z / 16) + 4; j++) {
          const id = key(i, j),
            X = i * 16 + 8,
            Z = j * 16 + 8
          if (cover.has(id) || !inWorld(X, Z)) continue
          const y = ctx.height(X, Z)
          if (
            !Number.isFinite(y) ||
            !((X - x) ** 2 + (Z - z) ** 2 + (y - eye.y) ** 2 <= 63 ** 2)
          )
            continue
          cover.set(id, { x: X, y, z: Z, points: understory(ctx, plan, i, j) })
          loaded++
        }
    for (const c of cover.values())
      for (const p of c.points) {
        if (eye.distanceToSquared(p) > Math.min(51, 31 + 24 * p.h) ** 2)
          continue
        active.cover++
        density[p.type] = (density[p.type] ?? 0) + 1
        add(p, eye.distanceToSquared(p) > 18 ** 2 ? 1 : 0)
      }
    for (const [id, mesh] of live)
      if (!groups.has(id)) {
        mesh.removeFromParent()
        mesh.dispose()
        live.delete(id)
        disposed++
      }
    for (const [id, { type, lod, points }] of groups)
      batch(id, type, lod, points, true)
  }
  function dispose() {
    for (const mesh of root.children) mesh.dispose()
    for (const geo of models.values()) geo.dispose()
    restore()
    lit.dispose()
    far.dispose()
    map.dispose()
    root.removeFromParent()
    live.clear()
    permanent.length = 0
    cover.clear()
  }
  return {
    update,
    dispose,
    blocked: plan.blocked,
    trees: plan.trees,
    rocks: plan.rocks,
    wood: plan.wood,
    ...(ctx.test ? { root, plan, cover, waving, tick } : {}),
    stats: () => ({
      ...plan.counters,
      trees: plan.trees.length,
      wood: plan.wood.length,
      rocks: plan.rocks.length,
      glades: plan.glades,
      active,
      density,
      triangles,
      live: live.size,
      permanent: permanent.length,
      created,
      disposed,
      cells: cover.size,
      loaded,
      released,
      wind: tick.value,
      breeze: waving.value,
      cost,
    }),
  }
}
