// AI 協作，原版已由層主審閱。近處依格取樣生成，卸載後再次走近會用同一種子重建。
import { field, TAU, band } from './terrain.mjs'
export function understory(ctx, plan, i, j) {
  const rnd = ctx.rng(320708 + Math.imul(i, 2531) + j)
  const water = ctx.features.get('water')
  const result = []
  for (let n = 0; n < 181; n++) {
    const x = (i + rnd()) * 16,
      z = (j + rnd()) * 16,
      y = ctx.height(x, z)
    if (!Number.isFinite(y) || x * x + z * z > 3448 ** 2) continue
    const incline = plan.slope(x, z),
      w = water.sample(x, z)
    if (incline > 0.88 || (w && (w.bank || w.depth > 0.29))) continue
    const { wet, shade } = plan.biome(x, y, z),
      zone = band(y)
    const patch = field(z, x, 9) * 0.66 + field(x, z, 3.6) * 0.34
    const a = rnd(),
      b = rnd()
    let type, h
    if (w) {
      type = 'reed'
      h = 0.7 + 0.65 * b
    } else if (incline > 0.52 || (zone === '天穹' && a < 0.54) || a < 0.037) {
      if (patch < 0.49 || b < 0.56) continue
      type = 'gravel'
      h = 0.24 + rnd() * 0.44
    } else if (zone === '地底' || shade > 0.46 || wet > 0.69 || ctx.land(x, z) & 16) {
      if (patch < 0.34) continue
      type =
        (zone === '地底' && a < 0.3) || a < 0.054
          ? 'shroom'
          : a < 0.55
            ? 'fern'
            : zone === '地底'
              ? 'gravel'
              : a < 0.64
                ? 'bush'
                : 'grass'
      h = (type === 'shroom' ? 0.21 : type === 'bush' ? 1.45 : type === 'fern' ? 0.87 : 0.54) * (0.47 + b * 0.85)
    } else {
      if (patch < 0.22 || a > patch * 1.86) continue
      type =
        zone === '天穹'
          ? 'grass'
          : patch > 0.57 && a < 0.42
            ? field(x, z, 21) > 0.47
              ? 'aster'
              : 'yellow'
            : patch > 0.6 && b > 0.95
              ? 'bush'
              : zone === '雲上' || wet < 0.31
                ? 'reed'
                : 'grass'
      h =
        (type === 'bush' ? 1.24 : type === 'reed' ? 0.89 : 0.64) *
        (0.55 + b * 0.66) *
        (zone === '天穹' ? 0.37 : 1)
    }
    const repeats = ['grass', 'reed', 'aster', 'yellow'].includes(type) ? 1 + Math.floor(9 * patch * patch) : 1
    for (let k = 0; k < repeats; k++) {
      const X = k ? x + rnd() * 2.3 - 1.15 : x,
        Z = k ? z + rnd() * 2.3 - 1.15 : z,
        Y = ctx.height(X, Z)
      if (!plan.free(X, Z, h * 0.81, h, Y, true) || plan.blocked(X, Y, Z, h * 0.35, 'surface', 'player')) continue
      if (k && water.sample(X, Z)?.depth > 0.3) continue
      const t = rnd() * TAU,
        H = k ? h * (0.46 + rnd() * 0.42) : h
      const dx = ctx.height(X + 0.5, Z) - ctx.height(X - 0.5, Z),
        dz = ctx.height(X, Z + 0.5) - ctx.height(X, Z - 0.5)
      result.push({
        x: X,
        y: Y,
        z: Z,
        h: H,
        c: Math.cos(t),
        s: Math.sin(t),
        type: k && type !== 'reed' ? 'grass' : type,
        stretch: 1 + rnd() * 0.62,
        tint: rnd(),
        wet,
        dx,
        dz,
      })
    }
  }
  // 完成原有隨機序列後再修剪，保留山徑旁其餘草叢的位置。
  return ctx.features.get('finish')?.trim?.(i,j,result)??result
}
