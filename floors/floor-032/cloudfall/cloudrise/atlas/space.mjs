// ai_assisted: true, human_reviewed: false
// 與遊戲共用地形、路段與分區。世界座標依序為東、高、南，單位為公尺。
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { createHeight, step, size, extent } from '../../terrain/height.mjs'
import { survey, finishWater, X, Z, W, N } from '../../src/caves/grid.mjs'
import { bridge } from '../../src/caves/bridge.mjs'
import { survey as towerSurvey } from '../../src/tower/profile.mjs'
import { align } from '../../src/roads/align.mjs'
import { regions, regionAt } from '../src/regions.mjs'
import { haulLine } from '../src/transit/haul-line.mjs'
import { index } from './town.mjs'

// 每格心使用區域代號著色。高程保留格點，逐列差分。最高位標示洞內水面。
function pack(layer, x0, z0, w, h, y, grid) {
  const ids = new Map(regions.map((r, i) => [r.id, i + 1]))
  assert(ids.size < 128)
  const n = w * h,
    codes = new Uint8Array(n),
    delta = new Int16Array(n)
  let count = 0
  for (let i = 0; i < n; i++) {
    delta[i] = y[i] - (i % w === 0 ? 0 : y[i - 1])
    if (grid && !grid.cells[i]) continue
    const x = x0 + step * ((i % w) + 0.5),
      z = z0 + step * (Math.floor(i / w) + 0.5)
    const r = regionAt(x, y[i] * 0.01, z, layer)
    if (!r) continue
    codes[i] = ids.get(r.id) | (grid && grid.level[i] > grid.y[i] ? 128 : 0)
    count++
  }
  const compress = (a) => gzipSync(Buffer.from(a.buffer)).toString('base64')
  return { x0, z0, w, h, step, count, codes: compress(codes), delta: compress(delta) }
}

export function terrain(bytes, json, civic) {
  const atlas = json('atlas/atlas.json')
  const height = createHeight(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  )
  const ctx = {
    atlas,
    height,
    nodes: new Map(atlas.nodes.map((n) => [n.id.slice(6), n.xyz])),
    roads: json('terrain/roads.json').roads,
  }
  const surfaceRoads = index(align(ctx).map((k) => k.road))
  const tower = towerSurvey(ctx),
    grid = survey(ctx, true),
    crossing = bridge(grid)
  finishWater(grid)
  const sample = (x, z) => crossing.apply(grid.sample(x, z), x, z)
  const waypoints = (id) =>
    grid.paths.get(id).points.map(([x, , z]) => [x, sample(x, z)?.y ?? height(x, z), z])
  const haul = { points: haulLine({ waypoints, sample }).tracks[0] }
  const gateAt = ([x, , z]) => grid.gates.find((g) => g.x === x && g.z === z)
  const paths = []
  for (const { id, name, kind } of grid.paths.values()) {
    if (kind === 'main') continue
    const points = waypoints(id)
    if (kind === 'exit') {
      const { x, z, u, v } = gateAt(points[0])
      points.unshift([x - 4 * u, height(x - 4 * u, z - 4 * v), z - 4 * v])
    }
    paths.push({
      id,
      name,
      kind,
      layer: 'cave',
      startLayer: kind === 'exit' ? 'surface' : 'cave',
      endLayer: 'cave',
      points,
    })
  }
  const caves = { paths, rivers: grid.rivers.map(([id, name, points]) => ({ id, name, points })) }
  const nodes = atlas.nodes.map(({ id, name }) => ({ id, name, edges: [] }))
  const junctions = index(nodes)
  function connect(node, layer, xyz, id) {
    const j = junctions.get(node)
    if (j.edges.length) {
      assert.equal(j.layer, layer, node)
      assert(Math.hypot(...xyz.map((v, i) => v - j.xyz[i])) < 1e-8, node)
    } else Object.assign(j, { layer, xyz })
    j.edges.push(id)
  }
  // 洞門與塔門各自在原折線上換層，L015 兩端都是地表。
  const segments = atlas.edges.map(({ id, from, to, layer: kind }) => {
    const layer = { 露天: 'surface', 橋棧: 'surface', 隧洞: 'cave', 塔內: 'tower' }[kind]
    assert(layer, id)
    const points =
      layer === 'cave'
        ? waypoints(id)
        : layer === 'tower'
          ? tower.waypoints(id)
          : surfaceRoads.get(id).points
    const startLayer =
      (layer === 'cave' && gateAt(points[1])) || (layer === 'tower' && to === 'world:hub')
        ? 'surface'
        : layer
    const endLayer = layer === 'cave' && gateAt(points.at(-2)) ? 'surface' : layer
    connect(from, startLayer, points[0], id)
    connect(to, endLayer, points.at(-1), id)
    const length = points.reduce(
      (n, p, i) => (i ? n + Math.hypot(...p.map((v, j) => v - points[i - 1][j])) : 0),
      0,
    )
    return { id, from, to, kind, layer, startLayer, endLayer, points, length }
  })
  // 只補足實測足跡的寬、深與正面方向，位置與開放狀態沿用聚落紀錄。
  const catalog = index(civic.buildings)
  const buildings = json('cloudrise/atlas/footprints.json').buildings.map(
    ({ id, w, d, dx, dz }) => {
      const { xyz, open } = catalog.get(id)
      return { xyz, w, d, dx, dz, open }
    },
  )
  assert.deepEqual(
    [nodes.length, segments.length, paths.length, buildings.length],
    [302, 312, 13, 736],
  )
  const space = {
    segments,
    nodes,
    caves,
    tower: tower.chart(),
    buildings,
    peaks: json('design/ridges.json').routes,
    water: json('terrain/water.json'),
  }
  const surface = pack(
    'surface',
    -extent,
    -extent,
    size,
    size,
    new Int16Array(bytes.buffer, bytes.byteOffset, size * size),
  )
  const cave = pack(
    'cave',
    X,
    Z,
    W,
    N / W,
    Int16Array.from(grid.y, (v) => Math.round(v * 100)),
    grid,
  )
  return { space, haul, surface, cave }
}
