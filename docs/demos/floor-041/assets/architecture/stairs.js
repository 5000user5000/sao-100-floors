import { chalk, indigo, honey, navy } from '../materials/palette.js'

export function stoneSteps({box,cyl,ball,rod,cluster}) {
  const signs = [-1,1], {abs, PI:pi} = Math
  function stair(x, z, y, rise, len, w, direction = -1) {
    const n = Math.ceil(rise / 0.192),
      t = -direction * len / n
    for (let i = 0; i < n; i++) {
      const u = z - t * (i + 0.5),
        h = (rise * (i + 1)) / n
      box(i % 2 ? 0xf3ce99 : 0xf3d8ae, x, y + h * 0.5 - 0.049, u, w, h + 0.099, abs(t) + 0.014)
      box(indigo, x, y + h + 0.008, u + t * 0.38, w - 0.2, 0.016, 0.05)
      if (i % 4 === 0 || i === n - 1)
        for (let s of signs) {
          let x0 = x + s * w * 0.49
          cyl(x0, y + h + 0.4, u, 0.045, 0.814, navy)
          ball(honey, x0, y + h + 0.81, u, 0.089, 0.097, 0.089)
          const run = Math.min(4, n - 1 - i)
          if (run) rod([x0, y + h + 0.8, u], [x0, y + h + 0.8 + (run * rise) / n, u - t * run], 0.039, navy)
        }
    }
    for (let s of signs) {
      for (let k = 0; k < 6; k++) {
        const u = z + direction * (len * (k + 0.5)) / 6,
          h = y + (rise * (k + 0.5)) / 6
        const bx = x + s * (w / 2 + 0.21)
        box(0xcaa47a, bx, (h + y) / 2, u, 0.42, h - y + 0.04, len / 6)
        box(chalk, bx, h + 0.05, u, 0.46, 0.12, len / 6)
        for (const t of [-1, 1]) {
          const nz = u + t * len / 24
          cluster((k + t) % 3 ? 'grove' : 'pink', bx, h + 0.29, nz, 1.12, 0.84, pi / 2, 0)
          cluster('pink', bx + s * 0.17, h + 0.29, nz, 0.88, 0.72, 0.09 * k, 0.28)
        }
      }
    }
  }
  return stair
}
