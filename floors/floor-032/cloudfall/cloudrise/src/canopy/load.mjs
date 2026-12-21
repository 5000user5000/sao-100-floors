// AI 協作，未人工審閱。tevy CC0 原始 GLB，解碼器與內容全部隨離線版載入。
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { fetchPack } from '../mobile-assets.mjs'
import source from '../../../tools/.deps/tevy/tevy-png-v2.json' with { type: 'json' }
export async function load() {
  const pack = __MOBILE__ ? await (await fetchPack(source)).json() : source
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url
    throw Error('非離線素材 ')
  })
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  const models = new Map()
  for (const [slug, { height, files }] of Object.entries(pack.trees)) {
    for (const [lod, encoded] of Object.entries(files)) {
      const raw = atob(encoded),
        bytes = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'))
      const { scene } = await loader.parseAsync(
        await new Response(stream).text(),
        '',
      )
      scene.updateMatrixWorld(true)
      const parts = []
      scene.traverse((mesh) => {
        if (!mesh.isMesh) return
        const { geometry, material, matrixWorld } = mesh
        if (!material.map || !material.normalMap)
          throw Error('缺貼圖 ' + material.name)
        if (/^maple_leaves/.test(material.name)) throw Error('重複夏葉')
        if (
          material.map.colorSpace !== T.SRGBColorSpace ||
          material.normalMap.colorSpace !== T.NoColorSpace
        )
          throw Error('貼圖色域 ' + material.name)
        // 原始 glTF 雙面遮罩材質。為枝葉補上林間散射光，保留原貼圖、法線與頂點遮蔽。
        if (material.alphaTest) {
          if (material.side !== T.DoubleSide || material.alphaTest !== 0.5)
            throw Error('非預期葉片材質')
          material.map.anisotropy = 4
          material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <lights_fragment_end>',
              `
                #include <lights_fragment_end>
                reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.15+.13*abs(normal.z));
              `,
            )
          }
        }
        parts.push({ geometry, material, local: matrixWorld.clone() })
      })
      const key = slug + lod
      models.set(key, {
        key,
        slug,
        height,
        lod: Number(lod),
        parts,
        points: [],
        batch: [],
      })
    }
  }

  return models
}
