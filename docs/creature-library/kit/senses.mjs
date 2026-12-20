// ai_assisted: true. All distances use metres. Time advances in 24 Hz authored frames.
// Distance is supplied by the host from scene coordinates. This module owns no floor data.
export const FPS = 24
export const STRIDE = 0.78
export const frames = Object.freeze({
  idle: 48,
  sniff: 40,
  listen: 60,
  escape: 60,
  hop: 25,
  graze: 72,
  mushroom: 48,
})
export const defaults = Object.freeze({ alert: 4, flee: 1.7, release: 0.35, recover: 1.75 })

export class Senses {
  constructor(params = {}) {
    const p = { ...defaults, ...params }
    if (
      !Object.values(p).every(Number.isFinite) ||
      !(p.flee > 0 && p.alert > p.flee && p.release >= 0 && p.recover >= 0)
    ) {
      throw new RangeError('請檢查感知距離與恢復秒數')
    }
    this.policy = Object.freeze(p)
    this.reset()
  }
  reset() {
    this.state = 'calm'
    this.clip = 'idle'
    this.frame = 1
    this.quiet = 0
    this.cycle = 0
    this.alerted = false
    this.armed = true
  }
  // Once airborne the animal always finishes its stride. A sustained threat
  // cannot retrigger escape until the observer has left the near band.
  advance(distance, runway = true, clear = true) {
    if (!(Number.isFinite(distance) && distance >= 0)) throw new RangeError('觀察距離必須為非負公尺值')
    const { alert, flee, release, recover } = this.policy
    const done = this.frame === frames[this.clip]
    const near = distance <= flee
    this.alerted = distance <= alert + (this.alerted ? release : 0)
    if (!this.alerted && (this.state !== 'escape' || done)) this.quiet++
    else this.quiet = 0
    if (distance > flee + release) this.armed = true
    if (this.state === 'escape' && !done) {
      this.frame++
      return
    }
    let state, clip
    if (near && this.armed && runway && clear) {
      state = 'escape'
      clip = 'escape'
      this.armed = false
    } else if (this.alerted) {
      state = near && !runway ? 'edge' : 'alert'
      clip = 'listen'
    } else if (this.state !== 'calm' && this.quiet < Math.ceil(FPS * recover)) {
      state = 'recover'
      clip = 'listen'
    } else {
      state = 'calm'
      clip =
        this.state !== 'calm'
          ? 'idle'
          : done
            ? { idle: 'sniff', sniff: 'graze', graze: 'mushroom', mushroom: 'idle' }[this.clip] || 'idle'
            : this.clip
    }
    if (done || this.clip !== clip) {
      this.cycle++
      this.frame = 1
    } else this.frame++
    this.clip = clip
    this.state = state
  }
}
