import { chalk, indigo, honey, navy } from '../materials/palette.js'
import { boards } from '../profiles.js'

export function stoneSteps({obj,box,cyl,ball,rod,cluster}) {
  const signs = [-1,1], {abs, PI:pi} = Math
  function stair(x, z, y, rise, len, w, direction = -1) {
    const n = Math.ceil(rise / 0.192),
      t = -direction * len / n
    for (let i = 0; i < n; i++) {
      const u = z - t * (i + 0.5),
        h = (rise * (i + 1)) / n
      // Keep the walk surface level. Only the overhanging lip takes the wear.
      const phase = Math.sin(7.2*i+z)
      box(i % 2 ? 0xe4bf95 : 0xeacba1, x, y + h*.5-.08, u, w, h+.036, abs(t))
      obj(boards[i%3], [0xf4d6a8,0xf5deba,0xf8dfb2,0xf1d2a6][i%4],
        x,y+h-.031,u+t*.041,w+.04+.014*phase,.065,abs(t)*1.08,0,t<0 ? pi : 0)
      box(i%3 ? indigo : 0x365987, x, y + h + 0.004, u + t * 0.38, w - 0.2, 0.009, 0.039)
      if (i % 4 === 0 || i === n - 1)
        for (let s of signs) {
          let x0 = x + s * w * 0.49
          cyl(x0, y + h + 0.4, u, 0.045, 0.814, navy)
          cyl(x0, y + h + .048, u, .076, .088, navy)
          cyl(x0, y + h + .098, u, .066, .018, honey)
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
          const growth = Math.sin(k*4.3 + t*2 + s*7 + z)
          cluster((k + t) % 3 ? 'grove' : 'pink', bx, h + 0.29, nz, 1.12, .8+.14*growth, pi / 2, .19*growth)
          cluster('pink', bx + s * .17, h + .3+.07*growth, nz, .83+.18*growth, .69+.16*growth, .33*k, .28*s)
        }
      }
    }
  }
  return stair
}
