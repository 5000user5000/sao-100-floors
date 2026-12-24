// AI 協作。只在 Node 測試程序模擬裝置訊號。
import test from 'node:test'
import assert from 'node:assert/strict'
import { phoneInput } from './device.js'

for (const [name, ua, points, pointer, width, height, expected] of [
  ['一般桌機', 'Desktop', 0, '', 1440, 900, false],
  ['桌機窄視窗', 'Desktop', 0, '', 390, 844, false],
  ['手機橫放且主要指標為滑鼠', 'Desktop', 5, '', 932, 430, true],
  ['平板外接滑鼠', 'Macintosh', 5, 'any-pointer', 1366, 1024, true],
  ['Android 無指標資訊', 'Android', 0, '', 900, 420, true],
  ['iPhone 無指標資訊', 'iPhone', 0, '', 390, 844, true],
  ['主要觸控指標', 'Desktop', 0, 'pointer', 1280, 720, true],
]) {
  test(name, () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true, value: { userAgent: ua, maxTouchPoints: points },
    })
    globalThis.matchMedia = query => ({ matches: query === '(' + pointer + ': coarse)' })
    globalThis.innerWidth = width
    globalThis.innerHeight = height
    assert.equal(phoneInput(), expected)
  })
}
