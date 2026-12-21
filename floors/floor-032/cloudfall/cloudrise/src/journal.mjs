// AI 協作，未人工審閱。分區資料與實際遊戲狀態分列，只有開發定位會移動角色。
import { regions, groups, subregions, regionAt, subAt } from './regions.mjs'

const byId = new Map(regions.map((region) => [region.id, region]))
const text = (value) => (Array.isArray(value) ? value.join('、') : value)
const sections = {
  sanctuary: '安全',
  population: '生態',
  wildlife: '辨識',
  arena: '演練',
  gather: '採集',
}
const layerName = { surface: '地表', cave: '地底', tower: '塔內' }
const number = (n) => Math.round(n).toLocaleString('zh-TW')
const anchor = (region) => region.xyz
const groupName = (id) => groups.find((group) => group.id === id)?.name ?? id

export function journalFor(
  ctx,
  { open, close, notice, make, body, menu, distance, place, routes },
) {
  const hud = document.getElementById('region-label')
  const button = document.getElementById('journalbtn')
  const roads = new Map(ctx.roads.map((r) => [r.id, r]))
  let cavePaths
  function transport(id) {
    const road = roads.get(id)
    const route = routes.get(id)
    if (route) return route
    if (road && place(road.a) && place(road.b))
      return place(road.a) + '—' + place(road.b)
    if (!cavePaths)
      cavePaths = new Map(
        (ctx.features.get('caves')?.chart().lines ?? []).map((p) => [
          p.id,
          p.name,
        ]),
      )
    return cavePaths.get(id) ?? id
  }
  let target = null
  function update(p, layer) {
    const current = regionAt(p.x, p.y, p.z, layer)
    if (hud.dataset.region === (current?.id ?? '')) return
    hud.dataset.region = current?.id ?? ''
    hud.textContent = current?.name ?? ''
    hud.style.setProperty('--tone', current?.color ?? 'transparent')
  }
  function show() {
    if (menu.open) {
      if (menu.classList.contains('journal')) close()
      return
    }
    const p = ctx.mode === 'fly' ? ctx.camera.position : ctx.player
    const layer = ctx.mode === 'fly' ? ctx.viewLayer : ctx.layer
    const current = regionAt(p.x, p.y, p.z, layer)
    const here = subAt(p.x, p.y, p.z, layer)
    open('行旅簿', 'journal')
    const select = make('select', '', 'jr-select', null, body)
    select.setAttribute('aria-label', '選擇地區')
    const list = make('div', '', 'jr-list', null, body)
    const page = make('section', '', 'jr-page', null, body)
    const commands = make('div', '', 'jr-actions', null, body)
    const links = new Map()
    for (const id of new Set(regions.map((r) => r.group))) {
      make('div', groupName(id), 'jr-group', null, list)
      const group = make('optgroup', '', '', null, select)
      group.label = groupName(id)
      for (const region of regions.filter((r) => r.group === id)) {
        const local = current === region || current?.id === region.id
        const item = make(
          'button',
          region.name,
          'jr-link',
          () => choose(region),
          list,
        )
        item.style.setProperty('--tone', region.color)
        item.dataset.region = region.id
        if (local) make('small', '所在', '', null, item)
        links.set(region.id, item)
        make(
          'option',
          region.name + (local ? ' · 所在' : ''),
          '',
          null,
          group,
        ).value = region.id
      }
    }
    select.onchange = () => choose(byId.get(select.value))
    function choose(region) {
      const { id, name, color, layer: which } = region
      const [x, y, z] = anchor(region)
      const local = current?.id === id
      const sub = local ? here : subAt(x, y, z, which)
      select.value = id
      for (const [key, item] of links)
        item.setAttribute('aria-pressed', String(key === id))
      links.get(id)?.scrollIntoView({ block: 'nearest' })
      page.replaceChildren()
      commands.replaceChildren()
      page.scrollTop = 0
      page.style.setProperty('--tone', color)
      page.dataset.region = id
      const mast = make('div', '', 'jr-mast', null, page)
      const zone = local
        ? ctx.mode === 'fly'
          ? '鏡頭所在'
          : '目前所在'
        : '試走點'
      make(
        'div',
        layerName[which] + '　／　' + groupName(region.group),
        'jr-kicker',
        null,
        mast,
      )
      make('h3', name, '', null, mast)
      make(
        'div',
        zone +
          ' · ' +
          (sub?.name ?? name) +
          '　' +
          number(local ? p.y : y) +
          ' m',
        'jr-meta',
        null,
        mast,
      )
      // 目前所在地與目標分開。選點只改下方操作，不動現場資訊或遊戲狀態。
      const options = new Map([[id, region]])
      const grouped = new Map(),
        owners = new Map()
      for (const [key, feature] of ctx.features) {
        for (const dest of feature.destinations?.(region) ?? []) {
          if (
            !dest?.id ||
            !dest.name ||
            options.has(dest.id) ||
            !Array.isArray(dest.xyz) ||
            dest.xyz.length !== 3 ||
            !dest.xyz.every(Number.isFinite) ||
            !layerName[dest.layer] ||
            (dest.yaw != null && !Number.isFinite(dest.yaw))
          )
            continue
          options.set(dest.id, dest)
          owners.set(dest.id, key === 'fieldguide' ? 'population' : key)
          const label = dest.group || '其他目的地'
          if (!grouped.has(label)) grouped.set(label, [])
          grouped.get(label).push(dest)
        }
      }
      let selected = options.get(target?.id) ?? region
      if (grouped.size) {
        const box = make('div', '', 'jr-destination', null, page)
        const label = make('label', '目的地', '', null, box)
        const picker = make('select', '', 'jr-pick', null, box)
        label.htmlFor = picker.id = 'jr-destination'
        const note = make('div', '', 'jr-where', null, box)
        note.setAttribute('aria-live', 'polite')
        make('option', name + ' · 地區試走點', '', null, picker).value = id
        for (const [title, entries] of grouped) {
          const group = make('optgroup', '', '', null, picker)
          group.label = title
          for (const point of entries)
            make('option', point.name, '', null, group).value = point.id
        }
        picker.value = selected.id
        function describe() {
          note.textContent = [
            selected === region ? '地區試走點' : selected.group,
            layerName[selected.layer] + ' ' + number(selected.xyz[1]) + ' m',
            selected.note,
          ]
            .filter(Boolean)
            .join(' · ')
        }
        describe()
        picker.onchange = () => {
          selected = options.get(picker.value) ?? region
          describe()
          markRelated()
          normal()
        }
      }
      // 只捲動右頁，左側地區選單與底列確認鍵不跟著移動。
      const jumpBar = make('div', '', 'jr-shortcuts', null, page)
      jumpBar.setAttribute('role', 'group')
      jumpBar.setAttribute('aria-label', '行旅簿頁內導覽')
      const back = make(
        'button',
        grouped.size ? '↑ 選點' : '↑ 頁首',
        'jr-back',
        () => {
          page.scrollTop = 0
          const picker = page.querySelector('.jr-pick')
          if (picker) picker.focus({ preventScroll: true })
          else back.focus({ preventScroll: true })
        },
        jumpBar,
      )
      const panels = new Map()
      function markRelated() {
        for (const button of jumpBar.querySelectorAll('[data-section]')) {
          button.classList.toggle(
            'jr-related',
            button.dataset.section === owners.get(selected.id),
          )
        }
      }
      function reveal(panel) {
        panel.focus({ preventScroll: true })
        page.scrollTop +=
          panel.getBoundingClientRect().top -
          page.getBoundingClientRect().top -
          jumpBar.offsetHeight -
          6
      }
      const dl = make('dl', '', 'jr-facts', null, page)
      function row(parent, label, value) {
        if (!text(value)) return
        make('dt', label, '', null, parent)
        make('dd', text(value), '', null, parent)
      }
      row(
        dl,
        '景點',
        subregions.filter((s) => s.region === id).map((s) => s.name),
      )
      row(dl, '交通', [...new Set(region.transport.map(transport))])
      row(
        dl,
        '相鄰',
        region.neighbors.map((k) => byId.get(k)?.name ?? k),
      )
      make('h4', '地區規劃', '', null, page)
      const plan = make('dl', '', 'jr-facts', null, page)
      row(plan, '氣候', region.climate)
      row(plan, '植被', region.vegetation)
      row(plan, '用途', region.use)
      row(plan, '物種', region.creatures)
      row(plan, '物產', region.resources)
      row(plan, '風險', region.danger)
      make(
        'p',
        '物種含鄰區調查線索。物產依棲地分布，安全圈以左上角為準。',
        'subtle',
        null,
        page,
      )
      const extra = make('div', '', 'jr-extra', null, page)
      function localAction() {
        const { x, y, z } = ctx.player
        return (
          ctx.mode === 'walk' &&
          !moving() &&
          regionAt(x, y, z, ctx.layer)?.id === id
        )
      }
      function refreshExtra() {
        extra.replaceChildren()
        jumpBar.replaceChildren(back)
        panels.clear()
        for (const [key, feature] of ctx.features) {
          // 只傳地區與現況，選點永遠不是動作的執行對象。
          const info = feature.journal?.(region, sub)
          if (!info) continue
          const controls = (info.controls ?? []).filter(
            (c) => !c.action || localAction(),
          )
          if (!info.rows?.length && !controls.length) continue
          if (!extra.children.length)
            make(
              'h4',
              local && ctx.mode === 'walk' ? '現場資訊' : '地區資訊',
              '',
              null,
              extra,
            )
          const panel = make('section', '', 'jr-panel', null, extra)
          panels.set(key, panel)
          panel.dataset.feature = key
          panel.tabIndex = -1
          const title = info.title || sections[key]
          if (title) {
            panel.setAttribute('aria-label', title)
            const link = make('button', title, '', () => reveal(panel), jumpBar)
            link.dataset.section = key
            link.title = '前往' + title + '資訊'
          }
          // 演練與試採會展開長說明，先給操作，避免小視窗要捲到底才找得到。
          const controlsFirst =
            key === 'arena' || controls.some((c) => c.action)
          function facts() {
            if (!info.rows?.length) return
            const dl = make('dl', '', 'jr-facts', null, panel)
            for (const [label, value] of info.rows) row(dl, label, value)
          }
          if (!controlsFirst) facts()
          for (const [index, control] of controls.entries()) {
            const once = control.action === true
            const label = once
              ? control.label
              : control.label + ' · ' + (control.active ? '開' : '關')
            const toggle = make(
              'button',
              label,
              'jr-control',
              () => {
                if (
                  !menu.open ||
                  !toggle.isConnected ||
                  (once && !localAction())
                )
                  return
                const top = page.scrollTop
                control.toggle()
                refreshExtra()
                page.scrollTop = top
                const updated = panels.get(key)
                const next = updated?.querySelectorAll('.jr-control')[index]
                if (controlsFirst && updated) reveal(updated)
                if (!once || !updated)
                  (next ?? updated ?? back).focus({ preventScroll: true })
                ctx.force = true
              },
              panel,
            )
            if (once) toggle.classList.add('jr-once')
            else toggle.setAttribute('aria-pressed', String(control.active))
          }
          if (controlsFirst) facts()
        }
        jumpBar.hidden = jumpBar.children.length < 2
        markRelated()
      }
      const moving = () =>
        ctx.features.get('transit')?.riding ||
        ctx.features.get('finish')?.active
      refreshExtra()
      function normal() {
        commands.replaceChildren()
        const [a, b, c] = selected.xyz
        const d = Math.hypot(
          ctx.player.x - a,
          ctx.player.y - b,
          ctx.player.z - c,
        )
        const active = target?.id === selected.id
        const caption = selected === region ? '' : selected.name + ' · '
        make('span', caption + '距角色直線 ' + distance(d), '', null, commands)
        make(
          'button',
          active ? '取消指引' : '羅盤指引',
          'primary',
          () => {
            target = active ? null : selected
            ctx.target = null
            close()
            notice(
              target
                ? '已標記' +
                    selected.name +
                    (selected === region ? '的試走點' : '') +
                    '，羅盤顯示直線方向'
                : '已取消指引',
            )
          },
          commands,
        ).dataset.action = 'guide'
        const move = make('button', '開發定位', '', confirmMove, commands)
        move.dataset.action = 'jump'
        if (moving()) {
          move.disabled = true
          move.title = '請先下車或結束攀登'
        }
      }
      function confirmMove() {
        commands.replaceChildren()
        const point = selected
        const [a, b, c] = point.xyz
        const message = make(
          'span',
          '移到' + point.name + '，將更新本版位置與足跡。',
          '',
          null,
          commands,
        )
        make(
          'button',
          '取消',
          '',
          () => {
            normal()
            commands.querySelector('[data-action=jump]').focus()
          },
          commands,
        ).focus()
        make(
          'button',
          '確認試走',
          'primary',
          () => {
            if (!menu.open || point !== selected || moving()) return
            if (point !== region) {
              // 不接受不同高度的替代落點，避免跨層落腳或落入水中。
              const floor = ctx.features
                .get('play')
                .walkable(a, c, b, point.layer)
              const water =
                point.layer === 'cave'
                  ? ctx.features.get('caves')?.sample(a, c)?.water
                  : point.layer === 'surface'
                    ? ctx.features.get('water')?.sample(a, c)?.level
                    : null
              if (
                floor == null ||
                Math.abs(floor - b) > 0.055 ||
                (water != null && water > floor + 0.01)
              ) {
                message.textContent = '此處沒有可站立的乾燥落點，請另選目的地。'
                return
              }
            }
            const yaw =
              point === region
                ? id === 'blossom'
                  ? -1.09
                  : id === 'amber'
                    ? -0.873
                    : 0
                : (point.yaw ?? 0)
            if (!ctx.jumpTo(a, b, c, point.layer, yaw)) {
              message.textContent = '無法在此落腳，請取消定位。'
              return
            }
            target = null
            ctx.target = null
            close()
            notice('開發試走 · ' + point.name)
          },
          commands,
        ).dataset.action = 'confirm'
      }
      normal()
    }
    choose(byId.get(current?.id) ?? byId.get(target?.id) ?? regions[0])
  }
  button.onclick = show
  addEventListener('keydown', (e) => {
    if (
      e.code !== 'KeyG' ||
      e.defaultPrevented ||
      e.repeat ||
      e.isComposing ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return
    if (menu.open && !menu.classList.contains('journal')) return
    e.preventDefault()
    show()
  })
  return {
    update,
    show,
    clear() {
      target = null
    },
    get target() {
      return target
    },
    get point() {
      return target && anchor(target)
    },
  }
}
