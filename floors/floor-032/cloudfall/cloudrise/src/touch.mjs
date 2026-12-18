// AI 協作。沿用晨市角色、鏡頭方向與現場互動優先序，不派送合成鍵盤事件。
import { createTouchHud } from '../../../../../docs/shared/aincrad-hud/hud.js'
import { createActionBridge } from '../../../../../docs/shared/aincrad-hud/action-bridge.js'

const override = new URLSearchParams(location.search).get('touch')
export const touchMode = override === '1' || (override !== '0' && matchMedia('(pointer: coarse)').matches)
const directions = {
  'move.forward': 'forward', 'move.back': 'backward',
  'move.left': 'left', 'move.right': 'right',
}

export function installTouch(ctx) {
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
}
