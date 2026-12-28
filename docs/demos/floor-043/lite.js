// 遠處專用的輕量網格。現場計算要花好幾秒處理器時間，所以事先算好存在 light/lite.bin.gz，
// 由 tools/bake_lite.py 產生。只存面的頂點編號，頂點沿用原件，不另佔顯示記憶體。
// 原件改過而存檔沒更新時，頂點數對不上，就一直畫原件。
const table = (async () => {
  const file = await fetch(new URL('./light/lite.bin.gz', import.meta.url));
  if (!file.ok) throw Error('lite ' + file.status);
  const packed = new Uint8Array(await file.arrayBuffer()),
    // 有些伺服器會自動解開 gzip。
    raw =
      packed[0] === 31 && packed[1] === 139
        ? new Uint8Array(
            await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
          )
        : packed,
    split = raw.indexOf(10);
  return { list: JSON.parse(new TextDecoder().decode(raw.subarray(0, split))), body: raw.subarray(split + 1) };
})();
table.catch((e) => console.warn('[floor-043] lite', e));

// 傳回函式：給第幾個零件、頂點數和頂點編號數，取出輕量網格的面。沒有就傳回 null。
export async function lite(name) {
  let list, body;
  try {
    ({ list, body } = await table);
  } catch {
    return () => null;
  }
  return (slot, vertices, corners) => {
    const row = list[name]?.[slot];
    if (!row || row[0] !== vertices || row[1] !== corners) return null;
    const out = vertices > 65535 ? new Uint32Array(row[2]) : new Uint16Array(row[2]);
    let at = row[3],
      last = 0;
    for (let i = 0; i < out.length; i++) {
      let v = 0,
        shift = 0,
        byte;
      do {
        byte = body[at++];
        v |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      last += v & 1 ? -(v >>> 1) - 1 : v >>> 1;
      out[i] = last;
    }
    return out;
  };
}
