// 16-bit 灰階 PNG 解碼器（零依賴）
// 瀏覽器 <canvas> 讀圖只有 8-bit 精度（本層高度範圍 420 m → 每階約 1.6 m，地形會出現梯田紋），
// 因此直接解析 PNG：收集 IDAT → DecompressionStream('deflate') 解 zlib → 逐列還原 filter。

export async function loadPng16(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`讀取 ${url} 失敗（HTTP ${res.status}）`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (buf[i] !== SIG[i]) throw new Error(`${url} 不是 PNG 檔`);

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let off = 8, width = 0, height = 0, depth = 0, colorType = 0, interlace = 0;
  const idat = [];
  while (off < buf.length) {
    const len = dv.getUint32(off);
    const type = String.fromCharCode(buf[off + 4], buf[off + 5], buf[off + 6], buf[off + 7]);
    if (type === 'IHDR') {
      width = dv.getUint32(off + 8);
      height = dv.getUint32(off + 12);
      depth = buf[off + 16];
      colorType = buf[off + 17];
      interlace = buf[off + 20];
    } else if (type === 'IDAT') {
      idat.push(buf.subarray(off + 8, off + 8 + len));
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  if (depth !== 16 || colorType !== 0 || interlace !== 0) {
    throw new Error(`只支援 16-bit 灰階、非交錯 PNG（目前 depth=${depth}, colorType=${colorType}, interlace=${interlace}）`);
  }

  const stream = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const bpp = 2;
  const stride = width * bpp;
  const out = new Uint8Array(height * stride);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      switch (filter) {
        case 0: break;
        case 1: v += a; break;
        case 2: v += b; break;
        case 3: v += (a + b) >> 1; break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          break;
        }
        default: throw new Error(`未知的 PNG filter ${filter}（第 ${y} 列）`);
      }
      cur[i] = v & 255;
    }
    prev = cur;
  }

  const data = new Uint16Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = (out[2 * i] << 8) | out[2 * i + 1];
  return { width, height, data };
}
