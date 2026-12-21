// AI 協作。網站共用既有晨市、模型和 PBR。樹木僅縮小超出單圖限制的 PNG。
import { gzipSync, gunzipSync } from 'node:zlib'
import { PNG } from './.deps/node_modules/pngjs/lib/png.js'

function fit(uri) {
  let bytes = Buffer.from(uri.split(',')[1], 'base64')
  while (bytes.length > 500000) {
    const { width, height, data } = PNG.sync.read(bytes)
    const out = new PNG({ width: Math.ceil(width/2), height: Math.ceil(height/2) })
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const a = 4 * (width*y + x)
        const b = a + (x+1 < width ? 4 : 0)
        const row = y+1 < height ? 4*width : 0
        for (let c = 0; c < 4; c++) {
          out.data[2*(out.width*y+x)+c] = Math.round(
            (data[a+c]+data[b+c]+data[a+row+c]+data[b+row+c])/4)
        }
      }
    }
    bytes = PNG.sync.write(out)
  }
  return 'data:image/png;base64,' + bytes.toString('base64')
}

export function pagesTrees(bytes) {
  const pack = JSON.parse(bytes)
  for (const {files} of Object.values(pack.trees)) {
    for (const [lod, encoded] of Object.entries(files)) {
      const model = JSON.parse(gunzipSync(Buffer.from(encoded, 'base64')))
      for (const image of model.images) image.uri = fit(image.uri)
      files[lod] = gzipSync(JSON.stringify(model)).toString('base64')
    }
  }
  return Buffer.from(JSON.stringify(pack))
}
