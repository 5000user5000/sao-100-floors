// AI 協作，原版已由層主審閱。以 M10 的實際地表與動線為準。公尺，東、高、南。
export const mouths = [
  // 洞口、內向單位向量、露天槽長、主路對應
  ['adit', '井下北口', 272, -1456, 0, 1, 24, 'shaft'],
  ['silt', '螢溪岩門', -1276, 992, -1, 0, 24, 'creek'],
  ['upper', '北門礦廊', 8, -112, 0, -1, 28, 'north'],
  ['sluice', '水門涵洞', -112, -8, -1, 0, 32, 'water'],
  ['reed', '枯葦井', -1024, 768, 0, -1, 24],
  ['mist', '霧井', -684, -1396, 0, 1, 24],
  ['snow', '白坡採石口', -2424, -1420, 1, 0, 28],
  ['brine', '鹽路外口', -2552, 576, 1, 0, 28],
]
export const rooms = [
  // 節點或洞名、重心、兩軸半徑、典型淨高
  ['dock', '乾碼頭', -1870, 350, 844, 682, 84],
  ['hall', '根廳', -1130, 0, 488, 510, 72],
  ['lake', '沉階湖', -500, -628, 675, 646, 65],
  ['vault', '千層石窟', -1750, -1000, 956, 715, 86],
  ['ledge', '岩棚便道', -1289, -488, 223, 165, 27],
  ['slope', '舊引水坡道', -530, 0, 190, 154, 22],
  ['sponge', '蜂窩岩', -2190, -456, 381, 321, 36],
  ['fan', '團扇窟', -1450, -1540, 458, 384, 38],
  ['gill', '魚鰓穴', -990, -1120, 263, 215, 26],
  ['frost', '霜鹽窟', -1970, 1080, 520, 475, 38],
  ['bowl', '露珠窟', -1150, 447, 355, 308, 33],
  ['shell', '聲貝窟', -545, 437, 456, 426, 29],
  ['coal', '煤花廳', 227, -951, 347, 337, 31],
  ['dross', '溶渣穴', 225, -510, 320, 263, 29],
  ['marl', '灰泥洞', -1600, -356, 178, 164, 24],
  ['rift', '裂岩口', -2480, -13, 404, 446, 48],
]
const additional = {
  vault: [-1750, -128, -1000],
  sponge: [-2190, -144, -456],
  fan: [-1450, -112, -1540],
  gill: [-990, -140, -1120],
  frost: [-1970, -143, 1080],
  bowl: [-1150, -155, 447],
  shell: [-545, -131, 437],
  coal: [241, -21, -918],
  dross: [130, -21, -516],
  marl: [-1600, -145, -356],
  rift: [-2480, -117, -13],
  lake: [-644, -163.4, -460],
}
const routes = [
  ['plum', '石灰抄徑', 'dock', 'bowl', 'hall'],
  ['cut', '舊埠涵道', 'dock', [-1330, -143, 125], 'hall'],
  ['rim', '灰泥腰帶', 'bed', 'marl', 'ledge'],
  ['dike', '鹽堤', 'bed', [-1190, -148, -260], 'lab'],
  ['riftway', '風鳴隙', 'ledge', [-998, -155, -305], 'slope'],
  [
    'rill',
    '落水渠',
    'lake',
    [-652, -162, -358],
    [-470, -147, -318],
    [-304, -130, -336],
    [-278, -90, -220],
    'slope',
  ],
  [
    'mine',
    '礦車窄徑',
    'lake',
    [-654, -163, -570],
    [-492, -159, -734],
    [-272, -131, -726],
    [-84, -103, -846],
    [85, -61, -908],
    'coal',
  ],
  ['honey', '蜂岩長槽', 'brine', [-2400, -53, 576], [-2250, -118, 450], 'dock'],
  ['silica', '西壁採石場', 'snow', [-2212, -21, -1420], [-1930, -87, -1280], 'vault', 'ledge'],
  ['drip', '回風長窟', 'mist', [-684, -123, -1130], 'gill', [-1027, -156, -622], 'lab'],
  ['rush', '低地回廊', 'reed', [-1024, -162, 647], 'bowl', 'shell', 'slope'],
  ['deep', '地層巡道', 'dock', 'rift', 'sponge', 'vault', 'fan', 'gill'],
  ['fossil', '鹽花坡', 'frost', [-1770, -136, 660], 'dock'],
]
export function blueprint(ctx) {
  const nodes = new Map([...ctx.nodes, ...Object.entries(additional)])
  const gates = mouths.map(([id, name, x, z, u, v, len, place]) => {
    const h = ctx.height(x, z)
    nodes.set(id, [x, h, z])
    return { id, name, x, z, u, v, len, place, h }
  })
  const paths = new Map()
  function stroke(id, points, name, kind = 'main') {
    const list = []
    for (const p of points) {
      const q = typeof p === 'string' ? nodes.get(p) : p
      if (list.length && Math.hypot(list.at(-1)[0] - q[0], list.at(-1)[2] - q[2]) < 0.1) continue
      list.push(q)
    }
    paths.set(id, { id, points: list, name, kind })
  }
  const road = (id) => ctx.roads.find((r) => r.id === id).points
  for (const id of ['L021', 'L022', 'L023', 'L028', 'L042']) stroke(id, road(id))
  // 留出四個表層路口的進出引道。北礦低谷的地表在原線下 15 m，先降入岩層。
  stroke('L015', [
    'shaft',
    'adit',
    [272, 45, -1370],
    [309, 17, -1310],
    [329, 10, -1270],
    ...road('L015').slice(42, -13),
    [19, -17, -195],
    [8, -11, -155],
    'upper',
    'north',
  ])
  stroke('L020', ['creek', 'silt', [-1312, -123, 992], ...road('L020').slice(10)])
  stroke('L024', [...road('L024').slice(0, 46), [-163, -11, -9], 'sluice', 'water'])
  stroke('L026', [...road('L026').slice(0, 66), 'lake'])
  stroke('L027', ['lake', ...road('L027').slice(13)])
  stroke('L043', [...road('L043').slice(0, 54), 'lake'])
  for (const [id, name, ...points] of routes)
    stroke(
      id,
      points,
      name,
      ['honey', 'silica', 'drip', 'rush'].includes(id)
        ? 'exit'
        : id === 'deep' || id === 'fossil'
          ? 'spur'
          : 'link',
    )
  const rivers = [
    [
      'sub',
      '地下河',
      [
        [-2140, -134, 390],
        [-1760, -137, 354],
        [-1638, -138, 342],
        [-1550, -142, 200],
        [-1400, -147, 126],
        [-1260, -149, 34],
        [-1048, -152, -92],
        [-928, -155, -198],
        [-753, -164, -408],
        [-680, -165, -510],
        [-511, -165, -565],
      ],
    ],
    [
      'karst',
      '溶蝕溪',
      [
        [-1840, -130, -1004],
        [-1575, -145, -853],
        [-1316, -150, -551],
        [-1170, -155, -600],
        [-980, -160, -691],
        [-745, -164, -691],
        [-536, -165, -598],
      ],
    ],
    [
      'frostflow',
      '霜溪',
      [
        [-2210, -135, 69],
        [-2020, -136, 288],
        [-1760, -137, 354],
      ],
    ],
  ]
  return { paths, gates, nodes, rivers }
}
