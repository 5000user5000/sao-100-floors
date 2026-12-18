// ai_assisted: true, human_reviewed: false
// 032 八圖層行旅圖。AI 協作，未經人工審閱。
import { makeMap } from './map.mjs'
import { floors } from './levels.mjs'
import { riskAt } from '../src/risk/rules.mjs'
const $ = (id) => document.getElementById(id)
const data = JSON.parse($('data').textContent),
  records = data.records
$('data').remove()
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const topics = ['地理', '景觀', '棲地危險', '採集產業', '交通', '探索', '公共安全', '舊跡']
const guide = [
  '分區、路網、橋梁與水岸',
  '地區色彩與植被',
  '紅點戰鬥／白點生活 · 紅圈菁英 · 棕紋高危',
  '乾地站位 · 藍點採集物',
  '實走分段 · 紫虛線載具',
  '三角形山峰與沿途發現',
  '綠圈安全 · 淺綠緩衝',
  '先民遷徙與現存舊物',
]
const layerNames = { surface: '地表', cave: '地底', tower: '塔內' }
const state = {
  layer: 'surface',
  level: -1,
  active: new Set([0, 1]),
  colors: ['#fff3d5', '#e4ae91', '#ff8476', '#eaca5b', '#d1adff', '#f7f9ed', '#7ef2c6', '#eea770'],
}
const byKey = new Map(records.map((v) => [v.uid, v])),
  regions = records.filter((v) => v.group === 'region')
const regionName = (v) => byKey.get('region:' + v.region)?.name ?? ''
const title = (p) => (p.group === 'peak' && !p.name.includes(p.id) ? p.id + ' · ' + p.name : p.name)
const locationName = (p) =>
  [
    layerNames[p.layer],
    p.level >= 0 ? floors[p.level] : null,
    'Y ' + Number(p.xyz[1].toFixed(2)) + ' m',
  ]
    .filter(Boolean)
    .join(' · ')
const matches = (v, q) => v.search.includes(q)
for (const v of records)
  v.search = [v.id, v.uid, v.name, v.alias, regionName(v), v.kind, ...v.body]
    .join(' ')
    .toLowerCase()
const panel = $('panel')
let map,
  tab = 'info',
  category = 0,
  area = '',
  kind = '',
  method = 'all',
  fromTo = '',
  nearby = [],
  searchRows = [],
  searchTerm = ''
function button(attr, val, label, pressed) {
  return (
    '<button ' +
    attr +
    '="' +
    esc(val) +
    '" ' +
    (pressed == null ? '' : 'aria-pressed="' + pressed + '"') +
    '>' +
    esc(label) +
    '</button>'
  )
}
function row(p, extra = '') {
  return (
    '<button class="row" data-id="' +
    esc(p.uid) +
    '"><span>' +
    (p.color ? '<i style="background:' + p.color + '"></i>' : '') +
    esc(title(p)) +
    '<small>' +
    esc(p.id + ' · ' + locationName(p)) +
    '</small></span><em>' +
    esc(extra || p.time || p.kind) +
    '</em></button>'
  )
}
function rows(array) {
  return array.length
    ? array.map((v) => row(v)).join('')
    : '<p>沒有符合的地點，請更換分類或關鍵字。</p>'
}
function selectInput(id, empty, options, val) {
  return (
    '<select id="' +
    id +
    '" aria-label="' +
    esc(empty) +
    '"><option value="">' +
    esc(empty) +
    '</option>' +
    options
      .map(
        ([k, t]) =>
          '<option value="' +
          esc(k) +
          '" ' +
          (k === val ? 'selected' : '') +
          '>' +
          esc(t) +
          '</option>',
      )
      .join('') +
    '</select>'
  )
}
function regionList() {
  return (
    '<h2>六大區，十九處風景</h2><p class="muted">選一處查看地貌與周邊。地色代表風景，危險請另查棲地。</p>' +
    rows(regions)
  )
}
function peakList() {
  const peaks = records.filter((p) => p.group === 'peak')
  const subset = peaks.filter((p) => (!area || p.region === area) && (!kind || p.kind === kind))
  return (
    '<h2>山峰索引</h2><p class="muted">選擇山峰可查看登山口、接路方向與升降。</p><div class="filters">' +
    selectInput(
      'area',
      '所有地區',
      regions.filter((v) => peaks.some((p) => p.region === v.id)).map((v) => [v.id, v.name]),
      area,
    ) +
    selectInput(
      'kind',
      '所有分類',
      [...new Set(peaks.map((p) => p.kind))].map((s) => [s, s]),
      kind,
    ) +
    '</div><small>顯示 ' +
    subset.length +
    ' / 85 峰</small>' +
    rows(subset)
  )
}
const ends = (p) => p.from + '→' + p.to
const endName = (k) => byKey.get('node:' + k)?.name ?? (k === 'H025-3' ? '收傘蛛觀察點' : k)
function journeys() {
  const trips = records.filter((p) => p.group === 'journey')
  const pairs = new Map(trips.map((p) => [ends(p), endName(p.from) + ' → ' + endName(p.to)]))
  const list = trips.filter(
    (p) => (!fromTo || ends(p) === fromTo) && (method === 'all' || p.ride === (method === 'ride')),
  )
  return (
    '<h2>從哪裡出發？</h2><small>同起訖比較普通步速與轉乘，車行含接近、上下車。地圖只畫目前空間層的實走段。</small><div class="filters">' +
    selectInput('ends', '所有起訖點', [...pairs.entries()], fromTo) +
    '</div><div class="filters">' +
    [
      ['all', '全部'],
      ['walk', '步行'],
      ['ride', '含載具'],
    ]
      .map(([k, t]) => button('data-mode', k, t, method === k))
      .join('') +
    '</div>' +
    rows(list)
  )
}
const groupSet = [
  ['region', 'sub', 'node', 'road', 'place', 'under', 'spire'],
  ['region'],
  ['slot', 'arena', 'elite'],
  ['gather', 'place'],
  ['wayfare', 'stop', 'journey', 'road'],
  ['discovery', 'density', 'peak', 'under', 'spire'],
  ['protect', 'stop', 'place'],
  ['history', 'under', 'discovery', 'spire'],
]
function catalog() {
  const picks = groupSet[category].flatMap((g) =>
    records.filter((p) => p.group === g && p.topics.includes(category)),
  )
  return (
    '<h2>' +
    topics[category] +
    '圖錄</h2><div class="filters">' +
    selectInput(
      'category',
      '選擇主題',
      topics.map((t, i) => [String(i), t]),
      String(category),
    ) +
    '</div>' +
    '<p class="muted">' +
    guide[category] +
    ' · ' +
    picks.length +
    ' 筆</p>' +
    rows(picks)
  )
}
function details(v) {
  if (
    v &&
    !v.parts?.some((p) => p.layer === state.layer && state.layer !== 'tower') &&
    (v.layer !== state.layer ||
      (state.layer === 'tower' && state.level >= 0 && v.level !== state.level))
  ) {
    const list = records.filter(
      (p) =>
        p.layer === state.layer &&
        (state.layer !== 'tower' || state.level < 0 || p.level === state.level) &&
        ['region', 'spire', 'under', 'wayfare'].includes(p.group),
    )
    return (
      '<h2>' +
      layerNames[state.layer] +
      (state.layer === 'tower' && state.level >= 0 ? ' · ' + floors[state.level] : '') +
      '</h2><p class="muted">已保留座標與倍率。按「看全層」或選擇此層地點。</p>' +
      rows(list)
    )
  }
  if (!v) return '<h2>選一個地點</h2><p>點地圖查附近，或以編號、名稱和座標搜尋。</p>'
  const risk = riskAt(...v.xyz, v.layer),
    coords = v.xyz.map((a) => Number(a.toFixed(2))).join(' / ')
  const follow = v.parts?.length ? button('data-action', 'route', '連線全景') : ''
  const photo = data.photos[v.photo]
  const gallery = photo
    ? '<button class="snapshot" id="openPhoto" aria-label="放大實景"><img alt="' +
      esc(v.name) +
      '實景" src="' +
      photo +
      '"></button><small>' +
      esc(v.name) +
      ' · 參考景觀</small>'
    : ''
  const same =
    v.group === 'journey'
      ? records.filter((p) => p.group === 'journey' && p !== v && ends(p) === ends(v))
      : []
  const compare = same.length ? '<h3>同起訖的其他走法</h3>' + rows(same) : ''
  const legs =
    v.group === 'journey'
      ? '<h3>分段實走時間</h3>' +
        v.parts
          .map(
            (s, i) =>
              '<button class="row" data-leg="' +
              i +
              '"><span>' +
              esc(s.caption) +
              '<small>' +
              layerNames[s.layer] +
              ' · 檢視此段</small></span></button>',
          )
          .join('')
      : ''
  const hood = nearby.length
    ? '<h3>附近與重疊高度</h3>' +
      nearby
        .filter((p) => p !== v)
        .slice(0, 35)
        .map((p) => row(p))
        .join('')
    : ''
  const next =
    v.group === 'region'
      ? '<h3>區內次區</h3>' + rows(records.filter((p) => p.group === 'sub' && p.region === v.id))
      : ''
  const line =
    v.group === 'slot'
      ? '<p class="muted">此點為生物位置。角色請走觀察位，兩者高度可能不同。</p>'
      : ''
  return (
    '<small>' +
    esc(v.kind + '　' + v.id) +
    '</small><h2>' +
    esc(title(v)) +
    '</h2>' +
    gallery +
    '<div class="filters">' +
    button('data-action', 'focus', '定位') +
    follow +
    button('data-action', 'near', '查附近') +
    '</div>' +
    '<p>' +
    esc([regionName(v), locationName(v)].filter(Boolean).join(' · ')) +
    '</p><small>X / Y / Z　' +
    coords +
    ' m</small>' +
    (risk
      ? '<small>位置風險　' + esc(risk.name + (risk.place ? ' · ' + risk.place : '')) + '</small>'
      : '') +
    line +
    v.body.map((t) => '<p>' + esc(t) + '</p>').join('') +
    compare +
    legs +
    hood +
    next
  )
}
function render() {
  document
    .querySelectorAll('[data-tab]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab))
  const views = {
    region: regionList,
    peak: peakList,
    journey: journeys,
    list: catalog,
    info: () => details(state.sel),
    search: () =>
      '<h2>' +
      esc(searchTerm) +
      '</h2><p class="muted">' +
      searchRows.length +
      ' 筆 · 跨主題與高度</p>' +
      rows(searchRows),
  }
  panel.innerHTML = views[tab]()
  $('scroll').scrollTop = 0
}
function sync() {
  document
    .querySelectorAll('[data-layer]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.layer === state.layer))
  document
    .querySelectorAll('[data-topic]')
    .forEach((b) => b.setAttribute('aria-pressed', state.active.has(+b.dataset.topic)))
  $('floor').hidden = state.layer !== 'tower'
  $('floor').value = String(state.level)
  $('key').innerHTML =
    [...state.active]
      .sort()
      .map((i) => '<span><b style="color:' + state.colors[i] + '">◆</b>' + guide[i] + '</span>')
      .join('') || '尚未疊加主題，請選擇地圖上方的圖層。'
  $('msg').textContent = ''
  map?.draw()
}
function select(v, focus = true, neighbors = []) {
  state.sel = v
  nearby = neighbors
  tab = 'info'
  state.active.add(v.topics[0])
  category = v.topics[0]
  state.layer = v.layer
  state.level = v.level
  if (focus) {
    if (v.parts?.length)
      map.focus(
        v.parts.flatMap((s) => s.points),
        14,
      )
    else
      map.focus(
        [v.xyz],
        v.group === 'region'
          ? Math.min($('map').clientWidth, $('map').clientHeight) /
              (v.layer === 'tower' ? 180 : 1250)
          : v.layer === 'tower'
            ? 5.5
            : 2.5,
      )
  }
  sync()
  render()
}
function nearbyAt(x, z, y) {
  const rank = (p) => Math.hypot(p.xyz[0] - x, p.xyz[2] - z, y == null ? 0 : p.xyz[1] - y)
  const list = records
    .filter((p) => !['journey', 'density'].includes(p.group))
    .sort((a, b) => rank(a) - rank(b))
  const closest = [],
    seen = new Set()
  for (const l of ['surface', 'cave', 'tower'])
    for (const v of list.filter(
      (p) => p.layer === l && Math.hypot(p.xyz[0] - x, p.xyz[2] - z) < 100,
    )) {
      const key = l + '/' + v.level
      if (!seen.has(key)) {
        seen.add(key)
        closest.push(v)
      }
    }
  return [...new Set([...closest, ...list.slice(0, 40)])].sort((a, b) => rank(a) - rank(b))
}
function queryPoint(x, z, y) {
  const info = map.probe(x, z).info
  searchRows = nearbyAt(x, z, y)
  searchTerm = '附近地點'
  tab = 'search'
  state.sel = null
  sync()
  render()
  panel.insertAdjacentHTML(
    'afterbegin',
    '<p>' +
      esc(
        [x, y, z]
          .filter((v) => v != null)
          .map((n) => n.toFixed(2))
          .join(' / '),
      ) +
      ' m</p><small>' +
      esc(info) +
      ' · 依距離排序，未驗通路</small>',
  )
}
function pick(x, z, point) {
  if (point) select(point, false, nearbyAt(x, z))
  else queryPoint(x, z)
}
function search() {
  $('msg').textContent = ''
  const q = $('q').value.trim().toLowerCase().replaceAll('，', ',').replaceAll('−', '-')
  if (!q) {
    tab = 'list'
    render()
    return
  }
  const xyz = (q.includes(',') ? q.split(',') : q.split(/\s+/)).map((s) =>
    s.trim() ? Number(s) : NaN,
  )
  if (
    [2, 3].includes(xyz.length) &&
    xyz.every(Number.isFinite) &&
    !q.startsWith(',') &&
    !q.endsWith(',')
  ) {
    const x = xyz[0],
      z = xyz.at(-1),
      y = xyz.length === 3 ? xyz[1] : null
    if (Math.hypot(x, z) > 3450) {
      $('msg').textContent = '座標超出半徑 3,450 m 的範圍'
      return
    }
    map.mark(x, z)
    queryPoint(x, z, y)
    return
  }
  const candidates = records.filter((v) => matches(v, q))
  const exact =
    candidates.find((v) => v.uid.toLowerCase() === q) ??
    candidates.find((v) => v.group === 'peak' && v.id.toLowerCase() === q) ??
    candidates.find((v) => v.id.toLowerCase() === q && !['elite', 'protect'].includes(v.group))
  const named = candidates.filter(
    (v) => v.name.toLowerCase() === q || (v.alias?.includes(q) && v.group === 'region'),
  )
  if (exact || named.length === 1 || candidates.length === 1) {
    select(exact ?? named[0] ?? candidates[0])
    return
  }
  searchRows = candidates.sort((a, b) => Number(b.name.includes(q)) - Number(a.name.includes(q)))
  searchTerm = '搜尋「' + q + '」'
  tab = 'search'
  render()
}
function open() {
  $('toggles').innerHTML = topics
    .map(
      (t, i) =>
        '<button data-topic="' +
        i +
        '" style="--tone:' +
        state.colors[i] +
        '"><i></i>' +
        t +
        '</button>',
    )
    .join('')
  $('floor').innerHTML = ['全部高度', ...floors]
    .map((t, i) => '<option value="' + (i - 1) + '">' + t + '</option>')
    .join('')
  $('sourceList').textContent = JSON.stringify(data.meta, null, 2)
  $('about').onclick = () => $('help').showModal()
  $('fit').addEventListener('click', () => {
    $('msg').textContent = ''
  })
  $('find').onsubmit = (e) => {
    e.preventDefault()
    search()
  }
  $('floor').onchange = () => {
    state.level = +$('floor').value
    sync()
    if (tab === 'info') render()
  }
  $('all').onclick = () => {
    state.active = new Set(topics.keys())
    sync()
  }
  $('clear').onclick = () => {
    state.active.clear()
    sync()
  }
  $('reset').onclick = () => {
    state.active = new Set([0, 1])
    sync()
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const a = b.dataset,
      v = state.sel
    if (a.tab || a.id) $('q').value = ''
    if (a.close != null) b.closest('dialog').close()
    if (a.layer) {
      state.layer = a.layer
      state.level = -1
      sync()
      if (tab === 'info') render()
    }
    if (a.topic != null) {
      category = +a.topic
      if (state.active.has(category)) state.active.delete(category)
      else state.active.add(category)
      sync()
      if (tab === 'list') render()
    }
    if (a.id) select(byKey.get(a.id))
    if (a.tab) {
      tab = a.tab
      render()
    }
    if (a.mode) {
      method = a.mode
      render()
    }
    if (a.leg != null) {
      const s = v.parts[+a.leg]
      state.layer = s.layer
      state.level = -1
      state.active.add(4)
      map.focus(s.points)
      sync()
    }
    if (a.action === 'focus') {
      state.layer = v.layer
      state.level = v.level
      state.active.add(v.topics[0])
      map.focus([v.xyz], v.layer === 'tower' ? 6 : 3)
      sync()
    }
    if (a.action === 'route') {
      state.layer = v.layer
      state.level = v.level
      map.focus(v.parts.flatMap((t) => t.points))
      state.active.add(v.topics[0])
      sync()
    }
    if (a.action === 'near') {
      queryPoint(v.xyz[0], v.xyz[2], null)
    }
    if (b.id === 'openPhoto') {
      const image = $('photo').querySelector('img')
      image.src = b.querySelector('img').src
      image.alt = v.name
      $('photo').querySelector('p').textContent =
        title(v) + ' · ' + b.nextElementSibling.textContent
      $('photo').showModal()
    }
  })
  panel.onchange = (e) => {
    const val = e.target.value
    if (e.target.id === 'area') area = val
    if (e.target.id === 'kind') kind = val
    if (e.target.id === 'ends') fromTo = val
    if (e.target.id === 'category') {
      category = +val
      state.active.add(category)
      sync()
    }
    render()
  }
  state.sel = byKey.get('region:blossom')
  sync()
  render()
  document.body.dataset.ready = 'true'
}
makeMap(data, state, pick)
  .then((v) => {
    map = v
    open()
  })
  .catch((e) => {
    $('msg').textContent = '無法解開地形資料，請以新版瀏覽器開啟。'
    console.error(e)
  })
