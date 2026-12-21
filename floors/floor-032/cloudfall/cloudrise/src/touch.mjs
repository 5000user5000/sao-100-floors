// AI 協作。沿用晨市角色、鏡頭方向與現場互動優先序，不派送合成鍵盤事件。
import { createTouchHud } from '../../../../../docs/shared/aincrad-hud/hud.js'
import { createActionBridge } from '../../../../../docs/shared/aincrad-hud/action-bridge.js'

import { phoneInput } from '../../../../../docs/demos/floor-032/device.js'
const preference = 'f032.input.v1'
let mode = 'auto'
try { mode = localStorage.getItem(preference) || 'auto' } catch {}
const override = new URLSearchParams(location.search).get('touch')
if (override === '1' || override === '0') mode = override
const enabled = () => mode === '1' || (mode !== '0' && phoneInput())
export const touchMode = enabled()
const directions = {
  'move.forward': 'forward', 'move.back': 'backward',
  'move.left': 'left', 'move.right': 'right',
}

function attach(ctx) {
  const game = ctx.features.get('play')
  const { keys } = game
  const { held, clear } = keys
  const pressed = new Set()
  keys.held = action => pressed.has(action) ? 1 : held(action)
  const bridge = createActionBridge({
    reset() {
      if (pressed.size && ctx.mode === 'walk') game.save()
      pressed.clear()
    },
    dispatch({ id, phase, dx, dy }) {
      const direction = directions[id]
      if (direction && phase === 'stop') {
        if (pressed.delete(direction) && !pressed.size && ctx.mode === 'walk') game.save()
        return 'accepted'
      }
      if (ctx.frozen) return 'rejected'
      if (ctx.mode !== 'walk' && id === 'world.interact') {
        ctx.toggle()
        return 'accepted'
      }
      if (ctx.mode !== 'walk' && id !== 'camera.look') return 'rejected'
      if (direction) {
        pressed.add(direction)
      } else if (id === 'camera.look') {
        ctx.viewpoint = null
        ctx.cam.yaw += dx * .0036
        ctx.cam.pitch = Math.max(-1.38, Math.min(1.55, ctx.cam.pitch + dy * .0036))
      } else if (id === 'move.jump') {
        if (phase === 'start') game.jump()
      } else if (id === 'world.interact') {
        for (const feature of ctx.features.values()) {
          if (feature.interact?.()) return 'accepted'
        }
        ctx.notice('靠近可互動的設施再試一次')
        return 'rejected'
      } else return 'unsupported'
      return 'accepted'
    },
  })
  document.body.classList.add('touch32')
  const hud = createTouchHud({ bridge })
  hud.registerInteract({ id: 'nearby', label: ['互動', 'Use'], icon: 'up' })
  keys.clear = () => {
    clear()
    hud.reset('floor')
  }

  return () => {
    hud.destroy()
    keys.held = held
    keys.clear = clear
    document.body.classList.remove('touch32')
  }
}

export function installTouch(ctx, ui) {
  let detach
  function sync() {
    if (enabled() === !!detach) return
    ctx.stop()
    if (detach) {
      detach()
      detach = null
    } else detach = attach(ctx)
    ctx.scale = Math.min(detach ? 1 : 1.35, devicePixelRatio)
    ctx.resize()
  }
  sync()
  matchMedia('(pointer: coarse)').addEventListener('change', sync)
  addEventListener('resize', sync)
  ctx.inputMode = () => mode
  ctx.setInput = next => {
    mode = next
    try { localStorage.setItem(preference, mode) } catch {}
    const url = new URL(location.href)
    url.searchParams.delete('touch')
    try { history.replaceState(history.state, '', url) } catch {}
    sync()
    ui.close()
  }

  const button = document.getElementById('screen32')
  const root = document.documentElement
  const standalone = matchMedia('(display-mode: standalone)')
  const full = () => document.fullscreenElement || document.webkitFullscreenElement
  function refresh() {
    button.hidden = !!(navigator.standalone || standalone.matches) && !full()
    button.textContent = full() ? '退出全螢幕' : '全螢幕'
    button.setAttribute('aria-label', button.textContent)
    ctx.resize()
  }
  for (const name of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(name, refresh)
  button.onclick = async () => {
    ctx.stop()
    try {
      if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
      else if (root.requestFullscreen && document.fullscreenEnabled)
        await root.requestFullscreen({ navigationUI: 'hide' })
      else if (root.webkitRequestFullscreen && document.webkitFullscreenEnabled)
        await root.webkitRequestFullscreen()
      else return ui.screenHelp()
      ctx.canvas.focus({ preventScroll: true })
    } catch { ui.screenHelp() }
  }
  refresh()
}
