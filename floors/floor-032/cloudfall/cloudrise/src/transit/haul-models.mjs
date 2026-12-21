// AI 協作，未人工審閱。單側翼架、架空吊軌、開放式工務吊籃。
import * as T from 'three'
import { first, last, railHeight } from './haul-line.mjs'
import { plaque } from '../../../src/transit/workshop.mjs'
const brass = 0xe4a554,
  iron = 0x503d31,
  steel = 0x61767a,
  teal = 0x267775,
  red = 0xab4837
function basket(w, i) {
  const { box, rod, beam, wheel } = w
  const paint = i ? red : teal
  for (let k = -3; k <= 3; k++)
    box('wood', 0xc98a53, 0, -0.046, k * 0.226, 1.09, 0.09, 0.22)
  for (const s of [-1, 1]) {
    box('iron', iron, 0.51 * s, -0.08, 0, 0.084, 0.14, 1.65)
    box('iron', brass, 0.555 * s, -0.052, 0, 0.015, 0.04, 1.63)
    for (const y of [0.16, 0.36, 0.56])
      box('wood', paint, 0, y, 0.774 * s, 1.08, 0.187, 0.073)
    box('iron', brass, 0, 0.65, 0.78 * s, 1.14, 0.06, 0.08)
    rod(brass, [-0.51, 0.91, 0.78 * s], [0.51, 0.91, 0.78 * s], 0.032)
    for (const a of [-1, 1]) {
      const x = a * 0.51,
        z = s * 0.74
      box('iron', iron, x, 0.46, z, 0.08, 1.1, 0.086)
      beam('iron', steel, [x, 0.95, z], [x, 2.05, z * 0.68], 0.052)
      beam('iron', iron, [x, 2.05, z * 0.68], [0, 2.34, z * 0.39], 0.068)
      for (const y of [0.18, 0.55, 0.96])
        rod(brass, [x, y, z], [x, y, z * 1.12], 0.027)
      box('iron', brass, x, 0.64, z * 0.87, 0.083, 0.08, 0.28)
      box('wood', paint, x, 0.225, z * 0.84, 0.067, 0.44, 0.34)
    }
    beam('iron', brass, [-0.51, 2.05, s * 0.5], [0.51, 2.05, s * 0.5], 0.064)
    box('iron', iron, 0, 2.38, 0.3 * s, 0.13, 0.19, 0.13)
    wheel(0, 2.535, 0.3 * s, 0.121)
    box('iron', iron, 0, 0.42, 0.836 * s, 0.28, 0.29, 0.08)
    box('glow', 0xffedab, 0, 0.43, 0.884 * s, 0.2, 0.174, 0.045)
    for (const x of [-0.085, 0, 0.085])
      rod(iron, [x, 0.32, 0.91 * s], [x, 0.55, 0.91 * s], 0.011)
  }
  box('iron', iron, 0, 2.36, 0, 0.16, 0.12, 0.96)
  rod(brass, [0.52, 0.94, -0.74], [0.52, 0.94, 0.74], 0.034)
  box('wood', paint, 0.52, 0.38, 0, 0.073, 0.34, 1.4)
  return w.finish()
}
export function equipment(line, artisan) {
  const root = new T.Group(),
    parts = [],
    labels = []
  root.name = '鐵轍・公共礦道接駁'
  const cars = [0, 1].map((i) => basket(artisan(i ? '赭銅' : '青銅'), i))
  root.add(...cars)
  // 側踏板由兩條曳鏈收放。未使用時折回，不占用採集與步行面。
  const w = artisan('井下站折疊踏板')
  w.box('wood', teal, 0, -0.058, 0, 0.78, 0.106, 0.87)
  for (const s of [-1, 1]) {
    w.box('iron', brass, 0, -0.024, 0.425 * s, 0.81, 0.05, 0.058)
    w.box('iron', iron, 0.375 * s, -0.07, 0, 0.061, 0.126, 0.91)
  }
  for (let j = -2; j <= 2; j++)
    w.box('iron', brass, 0.13 * j, -0.001, 0, 0.026, 0.012, 0.8)
  const step = w.finish(),
    chain = artisan('踏板曳鏈')
  for (const s of [-1, 1])
    chain.rod(brass, [0, 0, 0.415 * s], [0, 1, 0.415 * s], 0.019)
  const links = chain.finish()
  root.add(step, links)
  function lift(d, y, extension) {
    const { x, z, dx, dz } = line.axis(d, 0.594)
    step.visible = links.visible = extension > 0
    step.rotation.y = links.rotation.y = Math.atan2(dx, dz)
    step.position.set(x, y, z)
    step.scale.x = extension
    const q = line.axis(d, 0.97)
    links.position.set(q.x, y, q.z)
    links.scale.y = line.at(d)[1] + 1.97 - y
  }
  step.visible = links.visible = false
  const add = (object, x, z) => {
    root.add(object)
    parts.push({ object, x, z })
  }
  // 每組約 60 公尺，與道路同向，架空輪軌及上方曳索分開。
  for (let start = first; start < last; start += 60) {
    const w = artisan('吊軌與岔線'),
      end = Math.min(start + 60, last)
    for (let d = start; d < end; d++) {
      for (const k of [0, 1]) {
        if (
          k &&
          line.lane(d, 1) === line.lane(d, 0) &&
          line.lane(d + 1, 1) === line.lane(d + 1, 0)
        )
          continue
        const a = line.at(d, k),
          b = line.at(d + 1, k)
        a[1] += railHeight
        b[1] += railHeight
        w.beam('iron', steel, a, b, 0.112, 0.112)
        a[1] += 0.114
        b[1] += 0.114
        w.beam('iron', brass, a, b, 0.055, 0.055)
      }
    }
    const { x, z } = line.axis((start + end) / 2)
    add(w.finish(), x, z)
  }
  for (const p of line.posts) {
    const w = artisan('銅箍翼架'),
      h = line.at(p.d)[1] - p.y + railHeight
    const q = line.at(p.d, 1)[1] - p.y + railHeight
    const top = Math.max(h, q) + 0.24
    w.box('wood', 0x965c3a, 0, (top - 0.45) / 2, 0, 0.194, top + 0.45, 0.194)
    w.box('brick', 0x8a8178, 0, -0.02, 0, 0.42, 0.68, 0.42)
    for (const y of [0.34, 0.52, top - 0.35, top])
      w.box('iron', brass, 0, y, 0, 0.228, 0.085, 0.226)
    w.box('glow', 0xffbf69, 0, 1.5, 0, 0.21, 0.058, 0.21)
    w.beam('iron', iron, [0, top, 0], [line.lane(p.d) - 3.25, top, 0], 0.13)
    w.beam('iron', steel, [0, top - 0.72, 0], [-0.54, top, 0], 0.094)
    for (const index of h === q ? [0] : [0, 1]) {
      const u = line.lane(p.d, index) - 3.11
      w.box(
        'iron',
        brass,
        u,
        (top + (index ? q : h)) / 2,
        0,
        0.1,
        top - (index ? q : h),
        0.105,
      )
    }
    const b = w.finish()
    b.position.set(p.x, p.y, p.z)
    b.rotation.y = Math.atan2(p.dx, p.dz)
    add(b, p.x, p.z)
  }
  for (const s of line.stops) {
    const p = line.axis(s.d, 2.98),
      y = line.at(s.d)[1],
      w = artisan(s.name)
    const ground = line.ground(s.d, 2.98)
    s.winch = { x: p.x, z: p.z, y: ground, top: y + 3.11 }
    w.box(
      'wood',
      0x784329,
      0,
      (ground - y + 2.63) / 2,
      0,
      0.28,
      3.46 + y - ground,
      0.31,
    )
    w.box('iron', iron, 0, ground - y - 0.14, 0, 0.52, 1.05, 0.61)
    w.wheel(-0.19, 1.39, 0, 0.49)
    w.rod(brass, [-0.19, 1.39, 0], [-0.19, 2.98, 0], 0.034)
    w.rod(brass, [-0.19, 2.98, 0], [-1.44, 2.78, 0], 0.033)
    w.box('wood', iron, -0.68, 2.93, 0, 1.71, 0.155, 0.18)
    w.box('iron', brass, -1.44, 2.81, 0, 0.26, 0.34, 0.22)
    w.box('wood', teal, -0.16, 2.23, 0, 0.18, 0.88, 2.88)
    for (const sign of [-1, 1]) {
      w.box('iron', brass, -0.16, 2.23, sign * 1.44, 0.22, 0.91, 0.05)
      w.box('glow', 0xffe6a1, -0.16, 1.61, sign * 1.28, 0.2, 0.23, 0.18)
      w.box('iron', iron, -0.16, 1.79, sign * 1.28, 0.31, 0.13, 0.29)
    }
    const b = w.finish(),
      label = plaque({ ...s, dir: 1 })
    label.material.emissiveMap = label.material.map
    label.material.emissive.setHex(0xffe7cb)
    label.material.emissiveIntensity = 0.53
    label.position.set(-0.26, 2.23, 0)
    labels.push(label)
    b.position.set(p.x, y, p.z)
    b.rotation.y = Math.atan2(p.dx, p.dz)
    // 標牌與批次分開釋放。
    const pivot = new T.Group()
    pivot.position.copy(b.position)
    pivot.rotation.copy(b.rotation)
    pivot.add(label)
    add(pivot, p.x, p.z)
    add(b, p.x, p.z)
  }
  function update(active, eye) {
    root.visible = active
    if (active)
      for (const { object, x, z } of parts)
        object.visible = (eye.x - x) ** 2 + (eye.z - z) ** 2 < 185 ** 2
  }
  function dispose() {
    root.removeFromParent()
    for (const l of labels) {
      l.geometry.dispose()
      l.material.map.dispose()
      l.material.dispose()
    }
  }
  return { cars, root, update, dispose, lift }
}
