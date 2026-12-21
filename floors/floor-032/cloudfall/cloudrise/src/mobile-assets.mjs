// AI 協作。與單檔版共用 gzip 格式，分段回報實際收到的壓縮位元組。
export async function fetchPack({ url, size }, report) {
  const response = await fetch(url)
  if (!response.ok) throw Error('資源下載失敗 ' + response.status)
  let count = 0
  const measured = response.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      count += chunk.length
      report?.(chunk.length)
      controller.enqueue(chunk)
    },
    flush() {
      if (count !== size) throw Error('下載長度不符')
    },
  }))
  return new Response(measured.pipeThrough(new DecompressionStream('gzip')))
}

// tools/terrain.mjs 的反向轉換，還原每一個公分高度。
export function decodeHeight(buffer, side) {
  const bytes = new Uint8Array(buffer), count = side * side
  if (bytes.length !== count * 2) throw Error('地形長度不符')
  const raw = new Int16Array(count)
  for (let i = 0; i < count; i++) {
    const bits = bytes[i] | (bytes[count + i] << 8)
    const delta = (bits >>> 1) ^ -(bits & 1)
    raw[i] = delta + (i % side ? raw[i - 1] : 0) +
      (i >= side ? raw[i - side] : 0) -
      (i >= side && i % side ? raw[i - side - 1] : 0)
  }
  return raw.buffer
}
