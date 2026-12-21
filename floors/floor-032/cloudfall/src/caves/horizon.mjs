// AI 協作，原版已由層主審閱。用共用的地板與岩頂邊線封閉載入範圍外的洞室。
// 沒有地板的區域已有實牆，露天槽留給地表。只在載入集合變動時重算外圈。
import * as T from 'three'
import { key, W } from './grid.mjs'

// 與地底材質共用同一個輸出色域。下層水氣偏青，往上逐漸轉暗。
export const mist = `
  vec3 caveMist(vec3 world) {
    float up=normalize(world-cameraPosition).y;
    return mix(vec3(35.,77.,87.),vec3(18.,39.,56.),smoothstep(-.27,.18,up))/255.;
  }
`
export function horizon(root, { cells, y, top }) {
  const wall = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      toneMapped: false,
      vertexShader: `
        varying vec3 wp;
        void main() { wp=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
      `,
      fragmentShader:
        mist +
        `
        varying vec3 wp;
        void main(){ gl_FragColor=vec4(caveMist(wp),1.); }
      `,
    }),
  )
  wall.name = '遠洞霧幕'
  wall.frustumCulled = false
  wall.visible = false
  root.add(wall)
  let last = -1
  function refresh(active, version) {
    if (version === last) return
    last = version
    const pos = []
    function strip(x, z, dx, dz, inside, outside) {
      const step = dx ? 1 : W
      for (let i = 0, k = key(x, z); i < 32; i++, k += step, x += dx, z += dz) {
        if (cells[k + inside] !== 1 || cells[k + outside] !== 1) continue
        const b = k + step,
          X = x + dx,
          Z = z + dz
        pos.push(x, y[k], z, X, y[b], Z, x, top[k], z, x, top[k], z, X, y[b], Z, X, top[b], Z)
      }
    }
    for (const [k, tile] of active) {
      const x = tile.x - 64,
        z = tile.z - 64
      if (!active.has(k - 1)) strip(x, z, 0, 4, 0, -1)
      if (!active.has(k + 1)) strip(x + 128, z, 0, 4, -1, 0)
      if (!active.has(k - 1024)) strip(x, z, 4, 0, 0, -W)
      if (!active.has(k + 1024)) strip(x, z + 128, 4, 0, -W, 0)
    }
    wall.visible = pos.length > 0
    if (!wall.visible) return
    let attr = wall.geometry.attributes.position
    if (!attr || attr.array.length < pos.length) {
      wall.geometry.dispose()
      wall.geometry = new T.BufferGeometry()
      attr = new T.BufferAttribute(new Float32Array(3 * 2 ** Math.ceil(Math.log2(pos.length / 3))), 3).setUsage(
        T.DynamicDrawUsage,
      )
      wall.geometry.setAttribute('position', attr)
    }
    attr.array.set(pos)
    attr.needsUpdate = true
    wall.geometry.setDrawRange(0, pos.length / 3)
  }
  function dispose() {
    wall.geometry.dispose()
    wall.material.dispose()
  }
  return { refresh, dispose }
}
