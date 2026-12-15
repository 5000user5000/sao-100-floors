import { cedar, oak, navy, rope } from '../materials/palette.js'

export function fishingGear({frame, ball, leaf, rod, rim, rand}) {
  const signs = [-1,1], {sin, cos, PI:pi} = Math
  const pick = a => a[Math.floor(rand()*a.length)]
  function crate(x, y, z, a, full) {
    const { p, block } = frame(x, y, z, a)
    block(0x5a3823, 0, 0.065, 0, 1.15, 0.13, 0.88)
    for (let s of signs) {
      for (let t of signs) block(oak, 0.516 * s, 0.34, 0.376 * t, 0.093, 0.68, 0.093)
      for (let i = 0; i < 4; i++) {
        block(i % 2 ? cedar : 0xd89754, 0, 0.15 + i * 0.152, s * 0.455, 1.18, 0.128, 0.054)
        block(i % 2 ? cedar : 0xd89754, 0.575 * s, 0.15 + i * 0.152, 0, 0.056, 0.128, 0.89)
        for (let k of signs) ball(navy, ...p(0.5 * k, 0.15 + i * 0.152, s * 0.487), 0.017, 0.017, 0.012)
      }
      block(0xe8c487, 0, 0.368, s * 0.496, 1.215, 0.094, 0.044, 0.445)
    }
    if (full) {
      block(0x815230, 0, 0.51, 0, 1.04, 0.14, 0.75)
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          let u = i * 0.185 - 0.367,
            v = j * 0.176 - 0.267,
            h = 0.65 + rand() * 0.08
          ball(pick([0xe98419, 0xffaa18, 0xffbd11]), ...p(u, h, v), 0.103, 0.107, 0.103)
          if (rand() < 0.6) leaf(0x5c8830, ...p(u + 0.041, h + 0.101, v), 0.066, 0.014, 0.044, 0.26, 0.37, 0.34)
        }
    }
  }
  function lobsterPot(x, y, z, angle) {
    const { p, block } = frame(x, y, z, angle)
    const hoop = (i, k) => p(0.486 * cos((i * pi) / 12), 0.07 + 0.518 * sin((i * pi) / 12), k * 0.137)
    block(oak, 0, 0.047, 0, 1.01, 0.094, 1.154)
    for (let j = -4; j <= 4; j++) {
      for (let i = 0; i < 12; i++) rod(hoop(i, j), hoop(i + 1, j), j % 4 ? 0.012 : 0.026, j % 4 ? rope : cedar)
    }
    for (let j = 0; j <= 12; j++) rod(hoop(j, -4), hoop(j, 4), j % 4 ? 0.014 : 0.024, oak)
    for (let k of signs) {
      rim(...p(0, 0.216, 0.555 * k), 0.139, 0.014, rope, 0, angle)
      for (let i = 1; i < 12; i++) {
        rod(
          hoop(i, 4 * k),
          p(0.137 * cos((i * pi) / 12), 0.214 + 0.136 * sin((i * pi) / 12), 0.559 * k),
          0.009,
          rope,
        )
      }
    }
  }
  return {crate,lobsterPot}
}
