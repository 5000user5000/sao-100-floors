// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
// A 24 or 60 Hz, one-shot presentation timeline. No input, rendering or gameplay clock.
const phases = ['startup', 'active', 'recovery']
const keys = [...phases, 'duration', 'holdFrame', 'holdSeconds']
const nonnegative = x => Number.isFinite(x) && x >= 0
const near = (a, b) => Math.abs(a - b) <= 4 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b))
const reached = (t, at) => t >= at || near(t, at)
function check(ok, message) {
  if (!ok) throw new RangeError(message)
}

export function timingFor(clip, options = {}) {
  check(typeof clip?.id === 'string' && clip.id.trim() &&
    (clip.fps === undefined || [24, 60].includes(clip.fps)) &&
    (clip.loop === undefined || clip.loop === false), 'Expected a named 24 or 60 Hz one-shot')
  const n = clip.frames
  const fps = clip.fps ?? 60
  check(Number.isSafeInteger(n) && n > 0 && Array.isArray(clip.events), 'Invalid clip')
  const events = Array.from(clip.events, e => {
    check(typeof e?.name === 'string' && e.name.trim() && Number.isSafeInteger(e.frame) &&
      e.frame >= 0 && e.frame <= n, 'Invalid event')
    return {name: e.name, frame: e.frame}
  }).sort((a, b) => a.frame - b.frame)

  check(options && typeof options === 'object' && !Array.isArray(options) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(options)) &&
    Reflect.ownKeys(options).every(k => keys.includes(k)), 'Unexpected timing option')
  const has = key => Object.hasOwn(options, key)
  const get = (key, fallback) => has(key) ? options[key] : fallback
  const holdSeconds = get('holdSeconds', 0)
  const holdFrame = get('holdFrame', events.find(e => e.name === 'peak' || e.name === 'hit')?.frame ?? null)
  check(nonnegative(holdSeconds) && holdSeconds <= 120, 'Invalid holdSeconds')
  if (has('holdFrame') || holdSeconds > 0) {
    check(Number.isInteger(holdFrame) && holdFrame > 0 && holdFrame < n, 'Expected an interior holdFrame')
  }

  const starts = events.filter(e => e.name === 'active')
  const ends = events.filter(e => e.name === 'recovery')
  const a = starts[0]?.frame, r = ends[0]?.frame
  const split = starts.length === 1 && ends.length === 1 && 0 < a && a < r && r < n
  // A lone marker (e.g. recovery in a reaction) is an ordinary visual cue.
  check(split || starts.length + ends.length <= 1, 'Expected 0 < active < recovery < frames')
  const phased = phases.some(has)
  check(!phased || (split && !has('duration')), 'Phase options require both markers and no duration')

  // Total duration includes the hold. With phase options, the hold is added separately.
  let moving = n / fps
  let startup = null, active = null, recovery = null
  if (has('duration')) {
    check(nonnegative(options.duration), 'Invalid duration')
    // Check the total before subtracting a long hold (60.001 - 60 can round below .001).
    const total = options.duration
    check(total >= holdSeconds + .001 && total <= holdSeconds + 360, 'Invalid total minus hold')
    moving = Math.max(.001, Math.min(360, total - holdSeconds))
  }
  if (split) {
    const span = count => moving === n / fps ? count / fps : moving * (count / n)
    startup = get('startup', span(a))
    active = get('active', span(r - a))
    recovery = get('recovery', span(n - r))
    if (phased) {
      check([startup, active, recovery].every(s => Number.isFinite(s) && s >= .001 && s <= 120),
        'Each phase must last 0.001 to 120 seconds')
      moving = startup + active + recovery
    }
  }
  check(moving >= .001 && moving <= 360, 'Expected 0.001 to 360 moving seconds')
  const duration = get('duration', moving + holdSeconds)
  function arrival(f) {
    if (f === n) return moving
    if (!phased) return moving === n / fps ? f / fps : moving * (f / n)
    if (f < a) return startup * (f / a)
    if (f < r) return startup + active * ((f - a) / (r - a))
    return startup + active + recovery * ((f - r) / (n - r))
  }
  function secondsAt(frame, edge = 'enter') {
    check(nonnegative(frame) && (edge === 'enter' || edge === 'exit'), 'Invalid frame or edge')
    if (frame >= n) return duration
    const past = holdSeconds > 0 && (frame > holdFrame || (frame === holdFrame && edge === 'exit'))
    return arrival(frame) + (past ? holdSeconds : 0)
  }
  const enter = holdSeconds ? arrival(holdFrame) : 0, exit = enter + holdSeconds
  function frameAt(seconds) {
    check(nonnegative(seconds), 'Invalid elapsed seconds')
    if (reached(seconds, duration)) return n
    if (holdSeconds && reached(seconds, enter) && reached(exit, seconds)) return holdFrame
    const t = seconds > exit ? seconds - holdSeconds : seconds
    const f = !phased ? n * (t / moving) :
      t < startup ? a * (t / startup) :
      t < startup + active ? a + (r - a) * ((t - startup) / active) :
        r + (n - r) * ((t - startup - active) / recovery)
    // Compare in seconds so compressed phases after a long hold still land on their markers.
    const whole = Math.round(f)
    return near(seconds, secondsAt(whole, seconds > exit ? 'exit' : 'enter')) ? whole : Math.min(f, n)
  }
  const timed = events.map(e => ({...e, at: secondsAt(e.frame)}))
  function cuesBetween(previous, seconds) {
    check((previous === -1 || nonnegative(previous)) && nonnegative(seconds) &&
      previous <= seconds, 'Expected forward elapsed seconds, or -1 at launch')
    return timed.filter(e => !reached(previous, e.at) && reached(seconds, e.at))
      .map(({name, frame}) => ({name, frame}))
  }
  return Object.freeze({startup, active, recovery, duration, holdSeconds, holdFrame, secondsAt, frameAt, cuesBetween})
}

// One cursor per playback. Seeking consumes skipped markers silently, even on rewind.
export function cueClock(map) {
  check(map?.duration > 0 && Number.isFinite(map.duration) && typeof map.frameAt === 'function' &&
    typeof map.cuesBetween === 'function', 'Expected a visual timeline')
  let status = 'idle', seconds = 0, farthest = 0, correction = 0
  const snapshot = (cues = []) => ({status, seconds, frame: map.frameAt(seconds), cues})
  function restart() {
    seconds = farthest = correction = 0
    status = 'playing'
    return snapshot(map.cuesBetween(-1, 0))
  }
  function advance(deltaSeconds) {
    check(nonnegative(deltaSeconds), 'Invalid deltaSeconds')
    if (status !== 'playing' || !deltaSeconds) return snapshot()
    // Compensated summation avoids missing the last marker after many small ticks.
    const step = deltaSeconds - correction
    const next = seconds + step
    correction = (next - seconds) - step
    if (reached(next, map.duration)) {
      status = 'ended'
      seconds = map.duration
    } else {
      seconds = Math.max(seconds, next)
    }
    const cues = seconds > farthest ? map.cuesBetween(farthest, seconds) : []
    farthest = Math.max(farthest, seconds)
    return snapshot(cues)
  }
  function seek(targetSeconds) {
    check(nonnegative(targetSeconds), 'Invalid seek time')
    if (status === 'cancelled') return snapshot()
    const end = reached(targetSeconds, map.duration)
    seconds = end ? map.duration : targetSeconds
    farthest = Math.max(farthest, seconds)
    correction = 0
    status = end ? 'ended' : 'paused'
    return snapshot()
  }
  function pause() {
    if (status === 'playing') status = 'paused'
    return snapshot()
  }
  function resume() {
    if (status === 'paused') status = 'playing'
    return snapshot()
  }
  function cancel() {
    status = 'cancelled'
    return snapshot()
  }
  return {restart, advance, seek, pause, resume, cancel, state: () => snapshot()}
}
