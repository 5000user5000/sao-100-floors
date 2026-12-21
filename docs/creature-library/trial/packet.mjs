// ai_assisted: true · human_reviewed: false
// This is one exact, flat, stored ZIP layout. No general-purpose extraction or paths from a file.
import { modelHash, encode, readPlacement, placement } from '../kit/config.mjs'
const utf = new TextEncoder()
const decode = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
export const bytes = s => utf.encode(s)
export async function sha(data) {
  if (!globalThis.crypto?.subtle) throw Error('需支援 Web Crypto 才能核對試接包。')
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), n =>
    n.toString(16).padStart(2, '0')
  ).join('')
}
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1
  return n
})
function crc(data) {
  let v = 0xffffffff
  for (let i = 0; i < data.length; i++) v = (v >>> 8) ^ table[(v ^ data[i]) & 255]
  return (v ^ 0xffffffff) >>> 0
}
function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}
function block(...fields) {
  const out = new Uint8Array(fields.reduce((n, [w]) => n + w, 0)),
    v = new DataView(out.buffer)
  let pos = 0
  for (const [size, n] of fields) {
    if (size === 2) v.setUint16(pos, n, true)
    else v.setUint32(pos, n, true)
    pos += size
  }
  return out
}
export function archive(files, s) {
  const bodies = [],
    directory = []
  let offset = 0
  const all = [...Object.entries(files), ['placement.json', bytes(encode(placement(s)))]]
  for (const [key, data] of all) {
    const name = bytes(key)
    const header = block(
      [2, 20],
      [2, 0],
      [2, 0],
      [2, 0],
      [2, 0x21],
      [4, crc(data)],
      [4, data.length],
      [4, data.length],
      [2, name.length],
      [2, 0]
    )
    bodies.push(block([4, 0x04034b50]), header, name, data)
    directory.push(
      block([4, 0x02014b50], [2, 20]),
      header,
      block([2, 0], [2, 0], [2, 0], [4, 0], [4, offset]),
      name
    )
    offset += 30 + name.length + data.length
  }
  const dir = join(directory)
  return join([
    ...bodies,
    dir,
    block(
      [4, 0x06054b50],
      [2, 0],
      [2, 0],
      [2, all.length],
      [2, all.length],
      [4, dir.length],
      [4, offset],
      [2, 0]
    ),
  ])
}
export const fileLimit = 2 * 1024 * 1024
// The binary comes first, followed by fixed, human-readable source files and one placement.
// No user-supplied paths are opened. No code from the archive is executed.
const model = 'bud-hare.glb'
export const sources = [
  'bud-hare.mjs',
  'config.mjs',
  'actor.mjs',
  'pose.mjs',
  'senses.mjs',
  'mount.mjs',
  'install.mjs',
  'terrain.mjs',
  'contact.mjs',
  'README.md',
  'LICENSE-CODE',
]

async function read(name) {
  const res = await fetch(new URL('../kit/' + name, import.meta.url))
  if (!res.ok) throw Error('缺少試接檔案 ' + name)
  return new Uint8Array(await res.arrayBuffer())
}
export async function template(binary, reader = read) {
  const data = binary ?? (await reader(model))
  if ((await sha(data)) !== modelHash) throw Error('模型版本不符或檔案受損，請重新下載。')
  const entries = await Promise.all(
    sources.map(async name => {
      const text = decode.decode(await reader(name)).replaceAll('\r\n', '\n')
      return [name, bytes(text)]
    })
  )
  return { files: { [model]: data, ...Object.fromEntries(entries) }, digest: modelHash }
}
export async function verify(data, floor, reader = read) {
  if (!(data instanceof Uint8Array) || data.length > fileLimit || data.length < 100)
    throw Error('試接包大小不符。')
  const bad = () => {
    throw Error('試接包已改變或受損，請重新下載原始 ZIP。')
  }
  const sizeAt = offset => new DataView(data.buffer, data.byteOffset + offset, 30).getUint32(18, true)
  const start = 30 + bytes(model).length
  const size = sizeAt(0)
  if (!size || size + start > data.length) bad()
  const binary = data.slice(start, start + size)
  const { files } = await template(binary, reader)
  let pos = 0
  for (const [name, value] of Object.entries(files)) pos += 30 + bytes(name).length + value.length
  const offset = pos + 30 + bytes('placement.json').length
  if (offset > data.length) bad()
  const len = sizeAt(pos)
  if (!len || len > 4096 || offset + len > data.length) bad()
  const item = readPlacement(decode.decode(data.subarray(offset, offset + len)), floor)
  // Compare the complete canonical ZIP, including headers, names, CRCs and directory.
  const expected = archive(files, item)
  if (expected.length !== data.length || !expected.every((v, i) => v === data[i])) bad()
  return { item, model: binary }
}
export function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}
