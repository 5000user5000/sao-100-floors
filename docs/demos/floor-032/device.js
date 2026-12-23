// AI 協作。橫放或外接滑鼠時，主要指標可能是 fine。
export function phoneInput() {
  return matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && (matchMedia('(any-pointer: coarse)').matches ||
      Math.min(innerWidth, innerHeight) <= 900)) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
}
