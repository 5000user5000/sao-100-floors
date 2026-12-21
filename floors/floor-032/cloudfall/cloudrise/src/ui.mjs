// AI 協作。開發用輿圖，不寫入玩家探索旗標。
import { areas, drawChart, controlMap, setView } from '../../src/chart.mjs'
import { routeBox, followTrail } from '../../src/mountain-chart.mjs'
import { journalFor } from './journal.mjs'
import { discover } from './discovery.mjs'
import { plane, onSheet } from '../../src/depth-map.mjs'
const $ = (id) => document.getElementById(id),
  deg = 180 / Math.PI
const distance = (d) =>
  d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(2) + ' km'
const elevation = (y) => {
  const h = Math.round(y)
  return (h < 0 ? '−' : h > 0 ? '＋' : '') + Math.abs(h) + ' m'
}
export function interfaceFor(ctx) {
  const ink = (ctx.ink = discover(ctx))
  const menu = $('menu'),
    body = $('content'),
    head = $('heading').getContext('2d')
  const names = new Map(ctx.atlas.nodes.map((n) => [n.id.slice(6), n.name]))
  if (ctx.stage >= 10)
    for (const p of ctx.atlas.peaks) {
      const city = p.cityNode ? names.get(p.cityNode.slice(6)) : null
      names.set(p.id, p.id + ' ' + (city || p.kind))
    }
  const routes = new Map()
  for (const r of ctx.atlas.routes)
    for (const e of r.edges) if (!routes.has(e)) routes.set(e, r.name)
  for (const [id, name] of Object.entries({
    L001: '天瀑環廊',
    L002: '東橋道',
    L003: '曬索坪山道',
    L004: '舊運材橋',
    L007: '車站街',
    L008: '林內棧道',
    L014: '礦棚山徑',
    L018: '西根道',
    L029: '水車道',
    L036: '住宅橋',
    L048: '觀瀑棧道',
    L050: '高地水源巡路',
  }))
    routes.set(id, name)
  const cue = document.createElement('div')
  cue.id = 'action-hint'
  $('hud').append(cue)
  let timer,
    hidden = false,
    prevMode = '',
    prevHints = '',
    chosen = 'market'
  const landmarks = ctx.atlas.nodes.slice(0, 44)
  const surfaceNames = landmarks.filter(
    (n) => plane(ctx, n.id.slice(6)) === 'surface',
  )
  const caveNames = landmarks.filter(
    (n) =>
      plane(ctx, n.id.slice(6)) === 'cave' ||
      ['shaft', 'creek', 'north', 'water'].includes(n.id.slice(6)),
  )
  const place = (k) => ctx.publicHalls.get(k)?.name ?? names.get(k)
  const layers = { surface: '地表', tower: '塔內', cave: '地底' }
  const range = (k, p = ctx.player) => {
    const [x, y, z] = ctx.mapPoint(k)
    return Math.hypot(x - p.x, y - p.y, z - p.z)
  }
  function locate(k, p = ctx.player, where = ctx.layer) {
    const target = plane(ctx, k),
      [x, h, z] = ctx.mapPoint(k)
    const layered = target !== where
    const elevation =
      layered && Math.hypot(x - p.x, z - p.z) < 3
        ? h > p.y
          ? ' ↑'
          : ' ↓'
        : ' '
    return (layered ? layers[target] + elevation : '') + distance(range(k, p))
  }
  function notice(s) {
    $('notice').textContent = s
    clearTimeout(timer)
    timer = setTimeout(() => ($('notice').textContent = ''), 3200)
  }
  function hide(value = !hidden) {
    hidden = !!value
    $('hud').hidden = hidden
    $('notice').hidden = hidden
  }
  function close() {
    ctx.frozen = false
    menu.close()
    if (menu.classList.contains('import')) body.replaceChildren()
    ctx.stop()
    ctx.canvas.focus({ preventScroll: true })
    ctx.force = true
  }
  function open(title, clazz = '') {
    ctx.stop()
    ctx.frozen = true
    $('menutitle').textContent = title
    menu.className = clazz
    body.replaceChildren()
    if (!menu.open) menu.showModal()
  }
  const make = (tag, text, cls, fn, parent) => {
    const e = document.createElement(tag)
    e.textContent = text
    e.className = cls || ''
    if (fn) e.onclick = fn
    parent?.append(e)
    return e
  }
  const journal = journalFor(ctx, {
    open,
    close,
    notice,
    make,
    body,
    menu,
    distance,
    place,
    routes,
  })
  function showMap(keep = false) {
    ink.visit()
    if (ctx.stage < 8) ctx.mapLayer = 'surface'
    else if (keep !== true || !ctx.mapLayer) ctx.mapLayer = ctx.layer
    const guide = ctx.features.get('finish')
    if (keep !== true) ctx.trailSheet = !!guide?.paths.has(ctx.target)
    if (ctx.mapLayer !== 'surface') ctx.trailSheet = false
    const mountain = ctx.trailSheet
    open(
      mountain
        ? '登山圖・已到訪 ' + ink.collected + ' / 85'
        : ctx.stage < 4
          ? '全層地圖・規劃路線'
          : ink.full
            ? '全層地圖・開發檢視'
            : '旅人地圖・探索足跡',
      'map',
    )
    const grid = make('div', '', 'chart', null, body)
    const box = make('div', '', 'atlas', null, grid)
    const canvas = make('canvas', '', '', null, box)
    canvas.setAttribute(
      'aria-label',
      '地形與路網，北方朝上。滾輪縮放、拖曳平移、點選地標',
    )
    const zoom = make('div', '', 'zoom', null, box)
    make(
      'button',
      '＋',
      '',
      () => setView(ctx, canvas, chosen, Math.min(32, canvas.view.level * 2)),
      zoom,
    ).setAttribute('aria-label', '放大地圖')
    make(
      'button',
      '−',
      '',
      () => setView(ctx, canvas, chosen, Math.max(1, canvas.view.level / 2)),
      zoom,
    ).setAttribute('aria-label', '縮小地圖')
    make('button', '全圖', '', () => setView(ctx, canvas, chosen, 1), zoom)
    const list = make('div', '', 'places', null, grid),
      buttons = new Map()
    const actions = make('div', '', 'actions', null, body),
      message = make('span', '', '', null, actions)
    const sub = make('p', '', 'subtle', null, body)
    const depth =
      ctx.stage >= 8
        ? make(
            'button',
            '',
            'switch-map',
            () => {
              ctx.mapLayer = ctx.mapLayer === 'cave' ? 'surface' : 'cave'
              showMap(true)
            },
            box,
          )
        : null
    const tower =
      ctx.stage >= 9
        ? make(
            'button',
            '',
            'switch-map tower-switch',
            () => {
              ctx.mapLayer = ctx.mapLayer === 'tower' ? 'surface' : 'tower'
              showMap(true)
            },
            box,
          )
        : null
    const describe = () => {
      const below = ctx.mapLayer === 'cave'
      if (mountain) {
        tower.textContent = '看塔內'
        depth.textContent = '看地底'
        sub.textContent =
          '圓點是登山口，三角是山頂，橘線需攀索。到索端按 E 握索，按住 W 前進，S 折返。'
        return
      }
      const spiral = ctx.mapLayer === 'tower'
      if (tower) tower.textContent = spiral ? '看地表' : '看塔內'
      zoom.style.display = spiral ? 'none' : ''
      if (spiral) {
        depth.textContent = '看地底'
        sub.textContent =
          '左邊為高度，上方為北。' +
          (ink.known('foyer')
            ? '從前庭往北，沿橋入庭。'
            : '沿箭頭上行，反向可下塔。') +
          '點選地標可查看所在圈層。'
        return
      }
      if (depth) depth.textContent = below ? '看地表' : '看地底'
      sub.textContent =
        (document.body.classList.contains('touch32') ? '按 ＋ 或 − 縮放，拖曳平移。' : '滾輪縮放，拖曳平移。') +
        (below
          ? '金色三角是出口，藍色點線表示河槽，含乾床與伏流。'
          : ctx.stage >= 8
            ? '地表圖可切換地底圖，兩層各自記錄足跡。'
            : ink.full
              ? '實線為地表，虛線為地下。含規劃地點。'
              : '走訪各地可揭開迷霧。') +
        (ink.full
          ? ' 標示角色與地點的直線距離。'
          : ' 切換「開發全圖」可預覽地標。')
    }
    const select = (key, to = false, initial = false) => {
      if (!key || !ctx.mapPoint(key)) return
      const changed = !onSheet(ctx, key) && !initial
      if (changed && guide?.paths.has(key)) {
        chosen = key
        ctx.mapLayer = 'surface'
        ctx.trailSheet = true
        showMap(true)
        return
      }
      if (changed) ctx.mapLayer = plane(ctx, key)
      ctx.towerCurrent = initial && ctx.layer === 'tower'
      describe()
      for (const b of actions.querySelectorAll('button')) b.disabled = false
      preview.textContent =
        plane(ctx, key) === 'cave'
          ? '查看洞內'
          : plane(ctx, key) === 'tower'
            ? '查看塔內'
            : '從空中看'
      chosen = key
      for (const [k, b] of buttons) b.classList.toggle('current', k === chosen)
      if (to) buttons.get(key)?.scrollIntoView({ block: 'nearest' })
      if (mountain) {
        const r = guide.paths.get(key)
        canvas.view = routeBox(r)
        drawChart(ctx, canvas, key)
        message.textContent =
          key +
          '　' +
          elevation(r.points.at(-1)[1]) +
          '　' +
          (r.climbs.length ? r.climbs.length + ' 段攀索' : '步行')
        return
      }
      if (changed) setView(ctx, canvas, key, ctx.mapLayer === 'cave' ? 3.3 : 2)
      else if (!to && ctx.publicHalls.has(key))
        setView(ctx, canvas, key, Math.max(18, canvas.view.level))
      else if (!to && canvas.view.level > 1)
        setView(ctx, canvas, key, canvas.view.level)
      else drawChart(ctx, canvas, key)
      message.textContent =
        place(key) + '　海拔 ' + elevation(ctx.mapPoint(key)[1])
    }
    controlMap(ctx, canvas, () => chosen, select)
    if (ctx.stage >= 4)
      make(
        'button',
        ink.full ? '探索足跡' : '開發全圖',
        'toggle-map',
        () => {
          ink.full = !ink.full
          showMap(true)
        },
        box,
      )
    if (guide && ctx.mapLayer === 'surface')
      make(
        'button',
        mountain ? '地標' : '山徑',
        'switch-map alpine',
        () => {
          ctx.trailSheet = !mountain
          showMap(true)
        },
        box,
      )
    const groups = mountain
      ? ['寬台地', '中峰', '小峰'].map((name) => [
          name,
          ctx.atlas.peaks.filter((p) => p.kind === name).map((p) => p.id),
        ])
      : [...areas, ...ctx.streets.sections]
    for (const [name, ids] of groups) {
      if (!ids.some((k) => ink.known(k))) continue
      make('div', name, 'group', null, list)
      for (const k of ids) {
        if (!ink.known(k)) continue
        const b = make(
          'button',
          (mountain && ink.bagged(k) ? '✓ ' : '') + place(k),
          '',
          () => select(k),
          list,
        )
        make('small', locate(k), '', null, b)
        b.dataset.place = k
        if (ctx.publicHalls.has(k)) b.dataset.hall = 'true'
        buttons.set(k, b)
      }
    }
    make(
      'button',
      '全景',
      '',
      () => {
        close()
        ctx.overview()
      },
      actions,
    )
    const preview = make(
      'button',
      '從空中看',
      '',
      () => {
        close()
        ctx.visit(chosen)
      },
      actions,
    )
    if (ctx.stage >= 2) {
      make(
        'button',
        '標示方向',
        '',
        () => {
          journal.clear()
          ctx.target = chosen
          close()
          notice('羅盤已標記' + place(chosen))
        },
        actions,
      )
      make(
        'button',
        mountain ? '從登山口試走' : '試走起點',
        'primary',
        () => {
          close()
          if (!ctx.warp(chosen)) notice('這個位置還沒有安全落腳點。')
          else if (mountain) {
            journal.clear()
            ctx.target = chosen
          }
        },
        actions,
      )
    }
    const initial =
      ctx.mapLayer === 'tower' && ctx.layer === 'tower'
        ? ctx.player.y < 155
          ? 'hub'
          : 'tower'
        : ctx.target || chosen
    const known = [...buttons.keys()].filter((k) => onSheet(ctx, k))
    const focus = known.includes(initial)
      ? initial
      : known.sort((a, b) => range(a) - range(b))[0]
    if (focus) {
      select(focus, false, true)
      if (ctx.mapLayer === 'cave') setView(ctx, canvas, focus, 3)
      else if (
        !mountain &&
        ctx.mapLayer !== 'tower' &&
        !ink.full &&
        !ctx.publicHalls.has(focus)
      )
        setView(ctx, canvas, focus, 2.5)
    } else {
      describe()
      if (ctx.mapLayer === 'tower' && ctx.layer === 'tower')
        ctx.towerCurrent = true
      message.textContent =
        ctx.mapLayer === 'tower' && ctx.layer === 'tower'
          ? '顯示目前圈層'
          : '尚未發現這一層的地標'
      for (const b of actions.querySelectorAll('button'))
        if (b !== actions.querySelector('button')) b.disabled = true
      drawChart(ctx, canvas, chosen)
    }
    if (buttons.get(focus)?.offsetTop > list.clientHeight)
      buttons.get(focus)?.scrollIntoView({ block: 'center' })
  }
  function importLocation() {
    const play = ctx.features.get('play')
    open('帶入晨市位置', 'import')
    make(
      'p',
      '選取先前匯出的晨市 JSON。在你確認前，檔案只供預覽。確認後會將原文備份在本機，並更新本版的角色位置與朝向。原檔和正式遊戲都不會改動。',
      'subtle',
      null,
      body,
    )
    const actions = make('div', '', 'actions', null, body)
    const input = make('input', '', '', null, body)
    input.type = 'file'
    input.accept = '.json,application/json'
    input.hidden = true
    make('button', '選取檔案', '', () => input.click(), actions)
    make('button', '取消', '', help, actions)
    const preview = make('p', '尚未選取檔案。', '', null, body)
    preview.setAttribute('role', 'status')
    const controls = make('div', '', 'actions', null, body)
    input.onchange = async () => {
      preview.textContent = '檢查中…'
      controls.replaceChildren()
      const file = input.files[0]
      if (!file || file.size > 4194304) {
        preview.textContent = '請選擇 4 MiB 以內的晨市存檔。'
        return
      }
      try {
        const raw = await file.text()
        if (!input.isConnected || file !== input.files[0]) return
        const m = play.previewLegacy(raw)
        const { x, y, z } = m.position
        preview.textContent =
          '東 ' +
          x.toFixed(2) +
          ' m　南 ' +
          z.toFixed(2) +
          ' m　高度 ' +
          y.toFixed(2) +
          ' m。' +
          (m.requiresReview
            ? '舊位置無法停留，將移往 ' + m.drift.toFixed(1) + ' m 外。'
            : '')
        make(
          'button',
          m.requiresReview ? '同意移位並帶入' : '確認帶入位置',
          'primary',
          () => {
            if (
              play.importLegacy(raw, 'file', {
                confirm: true,
                acceptRelocation: m.requiresReview,
              })
            ) {
              close()
              notice('已帶入晨市位置')
            } else {
              controls.replaceChildren()
              preview.textContent =
                '無法帶入。請檢查落腳點、本機空間或是否已有另一份備份。'
            }
          },
          controls,
        )
      } catch {
        preview.textContent =
          '無法讀取這份存檔。請確認檔案是從晨市匯出的 JSON。'
      }
    }
  }
  function screenHelp() {
    open('隱藏瀏覽器網址列')
    make('p', '此分頁無法直接全螢幕。請從主畫面開啟遊戲。', '', null, body)
    make('p', 'iPhone／iPad：用 Safari 開啟本頁，點「分享」→「加入主畫面」。若有「作為網頁 App 打開」，請開啟它，再點「加入」。', '', null, body)
    make('p', 'Android：用 Chrome 開啟本頁，點右上角「⋮」→「安裝應用程式」或「加到主畫面」。', '', null, body)
    make('p', '從新圖示啟動。主畫面版的存檔可能與瀏覽器分開。', '', null, body)
    make('button', '繼續遊戲', 'primary', close, body)
  }
  function help() {
    open('操作設定')
    const modes = make('div', '', 'actions input32', null, body)
    for (const [id, label] of [['auto','自動辨識'],['1','手機觸控'],['0','鍵盤滑鼠']]) {
      const button = make('button', label, '', () => ctx.setInput(id), modes)
      button.setAttribute('aria-pressed', String(ctx.inputMode() === id))
    }
    if (__PAGES__) make('button', '回晨市', '', () => location.assign('../?market=1'), modes)
    const walk = ctx.stage >= 2
    const entries = [
      ['W A S D', '移動　按住 Shift 加速'],
      ['滑鼠拖曳 / 方向鍵', '轉動視角'],
      ['滾輪', '調整跟隨距離或前後移動鏡頭'],
      ['F', '打開地圖，選取地點'],
      ['G', '行旅簿，查看地區或標記方向'],
      ['E / Q', '自由鏡頭升高或降低'],
      ['H', '隱藏或恢復介面'],
      ['0', '查看全景'],
      ['R', '返回轉移門'],
    ]
    if (walk)
      entries.splice(
        1,
        0,
        ['Q / 空白鍵', '步行 / 跳躍'],
        ['V / C', '切換自由攝影或角色視角 / 切換第一人稱'],
      )
    if (ctx.stage >= 4)
      entries.splice(3, 0, [
        'E',
        ctx.features.get('transit')?.haul
          ? '在站位搭乘索道或礦車，停靠後下車'
          : '抵達月台後搭乘索道，停靠後下車',
      ])
    if (ctx.stage >= 10)
      entries.splice(4, 0, [
        'E / W / S',
        '攀索端點握索 / 前進 / 折返，抵達兩端自動鬆手',
      ])
    if (document.body.classList.contains('touch32')) {
      entries.splice(0, entries.length,
        ['左手拖曳', '移動，放開停步'],
        ['右手滑動', '轉動視角，可同時移動'],
        ['互動', '靠近設施後點按。在空中檢視時可回到角色'],
        ['地圖', '按 ＋ 或 − 縮放，拖曳平移，點選地標'],
        ['行旅簿', '選擇地區後按「羅盤指引」'],
      )
    }
    const d = make('dl', '', 'guide', null, body)
    for (const [key, action] of entries) {
      make('dt', key, '', null, d)
      make('dd', action, '', null, d)
    }
    const a = make('div', '', 'actions', null, body)
    make('button', '繼續探索', 'primary', close, a)
    make('button', '查看地圖', '', showMap, a)
    if (ctx.target || journal.target)
      make(
        'button',
        '移除標記',
        '',
        () => {
          journal.clear()
          ctx.target = null
          close()
        },
        a,
      )
    if (walk)
      make(
        'button',
        '返回上次安全點',
        '',
        () => {
          close()
          ctx.features.get('play').recover?.() ?? ctx.warp('gate')
        },
        a,
      )
    if (walk && ctx.mode === 'walk')
      make('button', '帶入晨市位置', '', importLocation, a)
    make(
      'p',
      '虹瀑群峰與藏風谷　M11 · ' +
        ctx.tag +
        '　' +
        (walk ? '本機獨立試玩存檔。' : '地形勘查版。') +
        'AI 協助，待人工審閱。',
      'subtle',
      null,
      body,
    )
  }
  function compass(p) {
    const yaw = ctx.cam.yaw * deg
    head.clearRect(0, 0, 760, 114)
    head.textAlign = 'center'
    head.lineWidth = 2
    head.strokeStyle = '#fff5deac'
    head.fillStyle = '#fffaee'
    for (
      let k = Math.floor((yaw - 62) / 5);
      k <= Math.ceil((yaw + 62) / 5);
      k++
    ) {
      const a = k * 5,
        u = 380 + (a - yaw) * 6
      head.globalAlpha = Math.min(
        1,
        Math.max(0, (380 - Math.abs(u - 380)) / 100),
      )
      head.beginPath()
      head.moveTo(u, 39)
      head.lineTo(u, k % 3 === 0 ? 21 : 31)
      head.stroke()
      if (k % 9 === 0) {
        head.font = k % 18 === 0 ? 'bold 26px Georgia' : '20px Georgia'
        head.fillText(
          ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(((k / 9) % 8) + 8) % 8],
          u,
          68,
        )
      }
    }
    head.globalAlpha = 1
    head.fillStyle = '#ffdfa4'
    head.beginPath()
    head.moveTo(370, 4)
    head.lineTo(390, 4)
    head.lineTo(380, 18)
    head.closePath()
    head.fill()
    const marked = ctx.target ? null : journal.target
    if (ctx.target || marked) {
      const trail = marked ? null : followTrail(ctx, ctx.target)
      const [x, h, z] = marked
        ? journal.point
        : (trail?.point ?? ctx.mapPoint(ctx.target))
      // 站在陡直梯面時腳底向外留空，改以索上投影算方向，避免落腳偏移使指針反轉。
      const [sx, sy, sz] = trail?.origin ?? [p.x, p.y, p.z]
      const a = Math.atan2(x - sx, sz - z) - ctx.cam.yaw
      const vertical = trail?.origin
        ? Math.hypot(x - sx, z - sz) < 0.56
        : Math.hypot(x - p.x, z - p.z) < 3 && Math.abs(h - p.y) > 4
      const u = vertical
        ? 380
        : 380 +
          Math.max(
            -345,
            Math.min(345, Math.atan2(Math.sin(a), Math.cos(a)) * deg * 6),
          )
      head.save()
      head.translate(u, 32)
      head.rotate(0.7854)
      head.fillRect(-9, -9, 18, 18)
      head.restore()
      head.font = '600 25px "PingFang TC"'
      const reached =
        ctx.mode === 'walk' &&
        ctx.layer === 'surface' &&
        ctx.publicHalls.has(ctx.target) &&
        ctx.streets.nearby(p) === place(ctx.target)
      const markedDistance = Math.hypot(x - p.x, h - p.y, z - p.z)
      const caption = marked
        ? marked.name +
          ' · ' +
          layers[marked.layer] +
          '　' +
          (ctx.mode === 'walk' &&
          ctx.layer === marked.layer &&
          markedDistance < 3
            ? '已抵達'
            : distance(markedDistance))
        : trail
          ? ctx.target +
            '　' +
            trail.caption +
            (trail.ropeEnd != null
              ? (trail.back ? '　折返 ' : '　至對端 ') + trail.ropeEnd + ' m'
              : trail.caption === '已抵達'
                ? ''
                : '　' + distance(range(ctx.target)))
          : place(ctx.target) +
            '　' +
            (reached
              ? '已抵達'
              : locate(
                  ctx.target,
                  p,
                  ctx.mode === 'fly' ? ctx.viewLayer : ctx.layer,
                ))
      head.fillText(caption, 380, 102, 730)
    }
  }
  function refresh() {
    ink.visit()
    if (hidden) return
    const fly = ctx.mode === 'fly',
      p = fly ? ctx.camera.position : ctx.player,
      layer = fly ? ctx.viewLayer : ctx.layer
    let label = '虹瀑群峰與藏風谷',
      min = Infinity
    if (p.y < 900 && Math.hypot(p.x, p.z) < 3550) {
      for (const node of layer === 'surface'
        ? surfaceNames
        : layer === 'cave'
          ? caveNames
          : landmarks) {
        const [x, y, z] = node.xyz,
          d = Math.hypot(p.x - x, p.y - y, p.z - z)
        if (d < min) {
          min = d
          label = node.name
        }
      }
      if (min > 75) {
        const road =
          !fly && ctx.layer === 'surface'
            ? ctx.features.get('roads')?.nearest(p.x, p.z)
            : null
        if (
          road &&
          road.distance <= road.width / 2 + 1 &&
          Math.abs(road.y - p.y) < 1.8
        )
          label = routes.get(road.id) || '山道'
        else if (layer === 'cave') label = '地下河谷'
        else if (!fly && ctx.layer === 'tower') label = '中央迷宮塔'
        else if (min < 160) label += '附近'
        else
          label =
            ['群峰邊界', '天穹', '雲上', '群峰', '深林', '地底'][
              ctx.land(p.x, p.z) & 15
            ] || '群峰'
      }
    }
    if (
      !fly &&
      ctx.layer === 'tower' &&
      (label === place('tower') || label === place('foyer'))
    )
      label = ink.atTowerPlace('tower')
        ? place('tower')
        : ink.atTowerPlace('foyer')
          ? place('foyer')
          : '中央迷宮塔'
    if (!fly && ctx.layer === 'surface') label = ctx.streets.nearby(p) || label
    if (fly && layer === 'tower') {
      // V 回到角色再切出，可能仍有上一個預覽名稱。僅指定鏡位顯示該地標。
      const eye =
        ctx.viewpoint && ctx.features.get('tower')?.view(ctx.viewpoint)?.eye
      label =
        eye && p.x === eye[0] && p.y === eye[1] && p.z === eye[2]
          ? place(ctx.viewpoint)
          : '中央迷宮塔'
    } else if (fly && ctx.viewpoint && plane(ctx, ctx.viewpoint) === layer)
      label = place(ctx.viewpoint)
    if ($('location').textContent !== label) $('location').textContent = label
    journal.update(p, layer)
    const zone = ctx.features
      .get('signs')
      ?.zone?.(p.x, p.z, fly ? ctx.viewLayer : ctx.layer)
    const message = fly
      ? ''
      : ctx.features.get('transit')?.hint?.() ||
        ctx.features.get('finish')?.hint?.() ||
        ''
    if (message !== cue.textContent) cue.textContent = message
    const viewText =
      ctx.viewLayer === 'cave'
        ? '洞內勘查'
        : ctx.viewLayer === 'tower'
          ? '塔內勘查'
          : '空中勘查'
    const base = zone
      ? zone + '安全圈'
      : ctx.layer === 'surface'
        ? '地表探索'
        : ctx.layer === 'cave'
          ? '地底探索'
          : '登塔'
    const transit = ctx.features.get('transit')
    const moving = transit?.riding
      ? (transit.vehicle ?? '索道') + '行駛中'
      : ctx.features.get('finish')?.active
        ? '攀登中'
        : base
    const status = fly
      ? viewText
      : (ctx.features.get('sanctuary')?.label?.() ?? moving)
    $('altitude').textContent = elevation(p.y) + '　' + status
    compass(p)
    if (prevMode !== ctx.mode) {
      prevMode = ctx.mode
      const v = $('view')
      v.replaceChildren()
      const b = make(
        'button',
        ctx.stage < 2 ? '返回全景' : fly ? '回到角色' : '自由鏡頭',
        '',
        () => {
          ctx.toggle()
          ctx.canvas.focus()
        },
        v,
      )
      make('kbd', 'V', '', null, b)
    }
    const mode = fly
      ? 'fly'
      : ctx.features.get('transit')?.riding
        ? 'ride'
        : ctx.features.get('finish')?.active
          ? 'climb'
          : 'walk'
    if (prevHints !== mode) {
      prevHints = mode
      const hints = fly
        ? [
            ['WASD', '移動'],
            ['E / Q', '升降'],
            ['拖曳', '環顧'],
          ]
        : mode === 'ride'
          ? [
              ['拖曳', '環顧'],
              ['C', '切換視角'],
              ['', '下車時存檔'],
            ]
          : mode === 'climb'
            ? [
                ['W', '前進'],
                ['S', '折返'],
                ['Shift', '加速'],
                ['', '抵達端點時存檔'],
              ]
            : [
                ['WASD', '移動'],
                ['Shift', '快跑'],
                ['空白鍵', '跳躍'],
              ]
      const h = $('hint')
      h.replaceChildren()
      for (const [k, v] of hints) {
        const s = make('span', '', '', null, h)
        if (k) make('kbd', k, '', null, s)
        s.append(v)
      }
    }
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  $('mapbtn').onclick = showMap
  $('helpbtn').onclick = help
  $('close').onclick = close
  return { refresh, showMap, help, notice, close, hide, screenHelp }
}
