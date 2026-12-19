// AI 協作。高度以公分為單位。每列重新起算，邊界外的相鄰值視為 0。
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const side = 1793,
  count = side * side
const sizes = { height: count * 2, land: count }
const file = (key) => new URL('../terrain/' + key, import.meta.url)

// 去除左、上兩個方向的共同趨勢。差值在 16 位元環上運算，逆轉時按相同順序還原。
function transform(input, decode) {
  const output = Buffer.alloc(input.length)
  const grid = decode ? output : input
  for (let i = 0; i < count; i++) {
    const p = i * 2
    const left = i % side !== 0,
      above = i >= side
    const predicted =
      (left ? grid.readInt16LE(p - 2) : 0) +
      (above ? grid.readInt16LE(p - 2 * side) : 0) -
      (left && above ? grid.readInt16LE(p - 2 * side - 2) : 0)
    if (decode) {
      const bits = input[i] | (input[count + i] << 8)
      const delta = (bits >>> 1) ^ -(bits & 1)
      output.writeUInt16LE((predicted + delta) & 0xffff, p)
    } else {
      const delta = ((grid.readInt16LE(p) - predicted) << 16) >> 16
      // ZigZag 編碼後把高低位元組分開，讓常見的小差值更容易壓縮。
      const bits = (delta << 1) ^ (delta >> 15)
      output[i] = bits & 255
      output[count + i] = bits >>> 8
    }
  }
  return output
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export function unpack(key) {
  const size = sizes[key]
  const data = brotliDecompressSync(readFileSync(file(key + '.br')), {
    maxOutputLength: size,
  })
  if (data.length !== size) throw Error('Unexpected terrain size: ' + key)
  const raw = key === 'height' ? transform(data, true) : data
  const checks = JSON.parse(readFileSync(file('sha256.json'), 'utf8'))
  if (hash(raw) !== checks[key])
    throw Error('Terrain checksum mismatch: ' + key)
  return raw
}

// 手動重編時從指定資料夾讀取兩個原始 .bin；一般建置只讀取 .br。
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dir = process.argv[2]
  if (!dir) throw Error('Usage: node tools/terrain.mjs <raw-directory>')
  const checks = {}
  for (const [key, size] of Object.entries(sizes)) {
    const raw = readFileSync(dir + '/' + key + '.bin')
    if (raw.length !== size) throw Error('Unexpected terrain size: ' + key)
    const data = key === 'height' ? transform(raw, false) : raw
    const packed = brotliCompressSync(data, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 8 },
    })
    writeFileSync(file(key + '.br'), packed)
    checks[key] = hash(raw)
  }
  writeFileSync(file('sha256.json'), JSON.stringify(checks, null, 2) + '\n')
}
