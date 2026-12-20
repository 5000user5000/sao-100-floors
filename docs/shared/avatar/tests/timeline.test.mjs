// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
import test from 'node:test'
import assert from 'node:assert/strict'
import {timingFor, cueClock} from '../timeline.mjs'

const cue = (name, frame) => ({name, frame})
const demo = {
  id: 'ripple', fps: 60, frames: 60, loop: false,
  events: [cue('show', 0), cue('peak', 12), cue('peak', 30), cue('tint', 30), cue('peak', 48), cue('hide', 60)],
}
const split = {
  id: 'wave', frames: 40,
  events: [cue('active', 10), cue('peak', 18), cue('recovery', 30)],
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)

test('custom names, peak-only markers and unmarked poses support a single duration', () => {
  const clip = {id: '水波', frames: 73, events: [cue('peak', 11), cue('peak', 69)]}
  const original = timingFor(clip)
  assert.equal(original.duration, 73 / 60)
  assert.equal(original.holdFrame, 11)
  const m = timingFor(clip, {duration: 1.6, holdSeconds: .1})
  assert.equal(m.duration, 1.6)
  close(m.secondsAt(11), 1.5 * 11 / 73)
  close(m.secondsAt(11, 'exit'), m.secondsAt(11) + .1)
  assert.deepEqual(m.cuesBetween(-1, m.duration), clip.events)
  assert.equal(timingFor({...clip, events: []}).holdFrame, null)
  for (let i = 0; i <= clip.frames * 4; i++) {
    const f = i / 4
    assert.equal(original.secondsAt(f), f / 60)
    close(original.frameAt(f / 60), f)
    close(m.frameAt(m.secondsAt(f)), f)
  }
})

test('isolated phase cues play normally but cannot define phase durations', () => {
  for (const marker of ['active', 'recovery']) {
    const events = [cue('begin', 0), cue('peak', 5), cue(marker, 11), cue('ready', 27)]
    const clip = {id: 'bounce', frames: 27, events}
    for (const opts of [{}, {duration: 1.1, holdSeconds: .1}]) {
      const m = timingFor(clip, opts), c = cueClock(m)
      assert.equal(m.startup, null)
      assert.deepEqual([...c.restart().cues, ...c.advance(2).cues], events)
    }
    assert.throws(() => timingFor(clip, {startup: .1}), RangeError)
  }
})

test('the minimum moving span survives subtraction of a long hold', () => {
  for (const holdSeconds of [0, 32, 60, 120]) {
    for (const span of [.001, 360]) {
      const m = timingFor(demo, {duration: holdSeconds + span, holdSeconds})
      assert.equal(m.frameAt(m.duration), 60)
      assert.deepEqual(m.cuesBetween(-1, m.duration), demo.events)
    }
    for (const span of [.00099, 360.001]) {
      assert.throws(() => timingFor(demo, {duration: holdSeconds + span, holdSeconds}), RangeError)
    }
  }
})

test('phase timing defaults preserve unmodified spans and add one hold', () => {
  const m = timingFor(split, {startup: .2, recovery: .45, holdSeconds: .08})
  assert.equal(m.active, 20 / 60)
  close(m.duration, .2 + 20 / 60 + .45 + .08)
  close(m.secondsAt(10), .2)
  close(m.secondsAt(30), .2 + 20 / 60 + .08)
  const enter = m.secondsAt(18), exit = m.secondsAt(18, 'exit')
  for (const t of [enter, (enter + exit) / 2, exit]) assert.equal(m.frameAt(t), 18)
  assert.ok(m.frameAt(enter - 1e-8) < 18 && m.frameAt(exit + 1e-8) > 18)
  assert.deepEqual(m.cuesBetween(enter - 1e-8, enter), [cue('peak', 18)])
  assert.deepEqual(m.cuesBetween(enter, exit), [])
  assert.equal(m.frameAt(1e6), split.frames)
  assert.equal(m.secondsAt(999), m.duration)
})

test('rewritten total scales all phases, including their cue times', () => {
  const m = timingFor(split, {duration: 2.1, holdSeconds: .1})
  assert.equal(m.startup, .5)
  assert.equal(m.active, 1)
  assert.equal(m.recovery, .5)
  close(m.secondsAt(18), .9)
  close(m.secondsAt(30), 1.6)
  assert.equal(m.frameAt(2.1), 40)
})

test('extreme phase ratios and all interior hold positions preserve half frames', () => {
  for (const [startup, active, recovery, holdSeconds] of [[.001, 120, .001, 120], [120, .001, 120, .001]]) {
    for (let holdFrame = 1; holdFrame < split.frames; holdFrame++) {
      const m = timingFor(split, {startup, active, recovery, holdFrame, holdSeconds})
      const enter = m.secondsAt(holdFrame), exit = m.secondsAt(holdFrame, 'exit')
      close(exit - enter, holdSeconds)
      assert.equal(m.frameAt((enter + exit) / 2), holdFrame)
      let last = -1
      for (let f = 0; f <= split.frames; f += .5) {
        const at = m.secondsAt(f)
        assert.ok(at > last)
        if (Number.isInteger(f)) assert.equal(m.frameAt(at), f)
        else close(m.frameAt(at), f)
        last = at
      }
      assert.deepEqual([...m.cuesBetween(-1, enter), ...m.cuesBetween(enter, exit),
        ...m.cuesBetween(exit, m.duration)], split.events)
    }
  }
})

test('same-frame order is stable and events are isolated from callers', () => {
  const c = structuredClone(demo)
  c.events.unshift(c.events.pop())
  const before = structuredClone(c)
  const m = timingFor(c)
  assert.deepEqual(c, before)
  const received = m.cuesBetween(-1, m.duration)
  assert.deepEqual(received, demo.events)
  received[0].name = 'changed'
  c.events[1].frame = 15
  assert.deepEqual(m.cuesBetween(-1, m.duration), demo.events)
})

test('a single long tick crosses every marker once, including the last frame', () => {
  const c = cueClock(timingFor(demo))
  assert.deepEqual(c.advance(10), {status: 'idle', frame: 0, seconds: 0, cues: []})
  assert.deepEqual(c.restart().cues, [cue('show', 0)])
  assert.deepEqual(c.advance(0).cues, [])
  const result = c.advance(12)
  assert.deepEqual(result, {status: 'ended', frame: 60, seconds: 1, cues: demo.events.slice(1)})
  for (const state of [c.advance(1), c.resume(), c.pause(), c.state()]) {
    assert.deepEqual(state, {...result, cues: []})
  }
})

test('an authored hold consumes visual time, a pause consumes none', () => {
  const c = cueClock(timingFor(demo, {holdFrame: 30, holdSeconds: .2}))
  c.restart()
  assert.deepEqual(c.advance(.5).cues, demo.events.slice(1, 4))
  assert.equal(c.advance(.07).frame, 30)
  const paused = c.pause()
  assert.equal(paused.status, 'paused')
  assert.deepEqual(c.advance(39), paused)
  assert.deepEqual(c.resume().cues, [])
  const exit = c.advance(.13)
  assert.equal(exit.frame, 30)
  assert.deepEqual(exit.cues, [])
  assert.deepEqual(c.advance(.5).cues, demo.events.slice(4))
})

test('scrubbing silently skips markers and rewind never replays them', () => {
  const c = cueClock(timingFor(demo))
  c.restart()
  assert.deepEqual(c.advance(.25).cues, [cue('peak', 12)])
  for (const t of [.1, .5, .6, 0]) {
    const point = c.seek(t)
    assert.equal(point.status, 'paused')
    assert.deepEqual(point.cues, [])
    assert.deepEqual(c.advance(1), point)
  }
  c.resume()
  assert.deepEqual(c.advance(.59).cues, [])
  assert.deepEqual(c.advance(.21).cues, [cue('peak', 48)])
  assert.deepEqual(c.seek(2), {status: 'ended', seconds: 1, frame: 60, cues: []})
  c.seek(0)
  c.resume()
  assert.deepEqual(c.advance(1).cues, [])
  assert.deepEqual(c.restart().cues, [cue('show', 0)])
  assert.deepEqual(c.advance(1).cues, demo.events.slice(1))
})

test('cancellation is final until restart and clocks never share progress', () => {
  const m = timingFor(demo)
  const first = cueClock(m), second = cueClock(m)
  first.restart()
  first.advance(.5)
  const stopped = first.cancel()
  assert.equal(stopped.status, 'cancelled')
  for (const s of [first.advance(1), first.pause(), first.resume(), first.seek(.1)]) assert.deepEqual(s, stopped)
  assert.equal(second.state().status, 'idle')
  assert.deepEqual(second.seek(.3).cues, [])
  second.resume()
  assert.deepEqual(second.advance(.7).cues, demo.events.slice(2))
  first.restart()
  assert.deepEqual(first.advance(.5).cues, demo.events.slice(1, 4))
})

test('many small steps hit the final frame without missing or repeating cues', () => {
  const clock = cueClock(timingFor(demo, {duration: 60}))
  const seen = clock.restart().cues
  for (let i = 0; i < 60 * 120; i++) seen.push(...clock.advance(1 / 120).cues)
  assert.equal(clock.state().status, 'ended')
  assert.deepEqual(seen, demo.events)
})

test('invalid inputs and reverse ranges cannot modify clock state', () => {
  for (const edit of [{fps: 30}, {loop: true}, {id: ' '}, {frames: 0}, {frames: 5.5}, {events: null},
    {events: [cue('x', 41)]}, {events: [cue('', 3)]}, {events: [cue('active', 3), cue('active', 5)]},
    {events: [cue('recovery', 3), cue('active', 4)]}, {events: [...split.events, cue('active', 5)]}]) {
    assert.throws(() => timingFor({...split, ...edit}), RangeError)
  }
  for (const bad of [null, [], {speed: 2}, {[Symbol()]: true}, {duration: .2, startup: .1},
    {duration: .1, holdSeconds: .1}, {duration: '2'}, {holdSeconds: 121}, {holdFrame: null},
    {holdFrame: 0}, {holdFrame: 40}, {holdFrame: 1.5}, {startup: 0}, {recovery: Infinity}, {active: -1}]) {
    assert.throws(() => timingFor(split, bad), RangeError)
  }
  assert.throws(() => timingFor(demo, {startup: .4}), RangeError)
  assert.throws(() => timingFor({...demo, events: []}, {holdSeconds: .1}), RangeError)
  const m = timingFor(split), c = cueClock(m)
  c.restart()
  const before = c.state()
  for (const bad of [-1, Infinity, NaN, '1', null]) {
    for (const fn of [m.frameAt, m.secondsAt, c.seek, c.advance]) assert.throws(() => fn(bad), RangeError)
  }
  assert.throws(() => m.secondsAt(1, 'before'), RangeError)
  assert.throws(() => m.cuesBetween(.5, .4), RangeError)
  assert.throws(() => m.cuesBetween(-2, .4), RangeError)
  assert.deepEqual(c.state(), before)
})
