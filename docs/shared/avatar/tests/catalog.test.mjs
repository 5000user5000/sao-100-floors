// ai_assisted: true, human_reviewed: false
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build, rig } from '../../../../scripts/avatar/build.mjs'
import { resolveMotion, selectMotion } from '../catalog.mjs'
import { ACAL_ID_TO_CLIP, visualChoice } from '../acal-compat.js'
import { timingFor, cueClock } from '../timeline.mjs'

const m = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url)))
const names = new Set(m.clips.map((c) => c.name))

test('regenerate from GLB headers, typed assets, skeleton parents and references', () => {
  assert.deepEqual(build(), m)
  assert.equal(m.human_reviewed, false)
  assert.equal(m.clips.length, 71)
  assert.equal(m.legacy.length, 41)
  assert.equal(m.assets.length, 43)
  assert.equal(m.assets.filter((a) => a.expressions.includes('Blink')).length, 6)
  assert(m.assets.filter((a) => a.zh.includes('鐵匠')).every((a) => a.check === 'needs-rig'))
  assert.equal(m.clips.find((c) => c.zh === '鐵匠打鐵').bareHands, true)
  assert.equal(m.assets.filter((a) => a.preset).length, 9)
  assert.equal(m.assets.find((a) => a.zh === '骨斧').preset, null)
})

test('v2 remains stable for 59 codes, including 12 name-only clips in the catalog', () => {
  assert.equal(Object.keys(ACAL_ID_TO_CLIP).length, 59)
  for (const [id, name] of Object.entries(ACAL_ID_TO_CLIP)) {
    assert.equal(visualChoice(id).clipName, name)
    assert.equal(resolveMotion(m, 'avatar@2/' + id).name, name)
  }
  for (const c of m.clips) {
    assert.equal(selectMotion(m, c.key, names).clipName, c.name)
    assert.equal(selectMotion(m, c.key, undefined).mode, 'native')
    assert.equal(selectMotion(m, c.key, new Set([c.id])).mode, 'native')
  }
  assert.equal(resolveMotion(m, 'avatar@2/DodgeStep').direct, false)
})

test('all historical IDs fail closed, and all ten conflicting meanings remain distinct', () => {
  for (const c of m.legacy) {
    assert.equal(selectMotion(m, c.key, names).mode, 'native')
    assert.throws(() => resolveMotion(m, c.id))
  }
  for (const invalid of [
    null,
    'M11',
    'unknown/M11',
    'avatar@2/X99',
    'avatar@2/constructor',
    'legacy@0.2/Jump',
  ])
    assert.throws(() => resolveMotion(m, invalid))
  const clashes = {
    M11: ['TurnLeft', 'Jump'],
    M12: ['TurnRight', 'Wade'],
    D01: ['GuardStart', 'DrawSword'],
    D02: ['GuardHold', 'SheatheSword'],
    D03: ['GuardHit', 'DualDraw'],
    S01: ['Slant', 'SkillHorizontal'],
    S02: ['Horizontal', 'SkillSlant'],
    S03: ['RageSpike', 'SkillVertical'],
    S04: ['VerticalArc', 'SkillThrust'],
    S05: ['VerticalSquare', 'SkillCharge'],
  }
  for (const [id, [old, now]] of Object.entries(clashes)) {
    const ref = resolveMotion(m, 'legacy@0.2/' + id)
    assert.equal(ref.requested, old)
    assert.equal(resolveMotion(m, 'avatar@2/' + id).name, now)
    assert.equal(ref.candidate, { S01: 'avatar@2/SkillSlant', S02: 'avatar@2/SkillHorizontal' }[id] ?? null)
  }
  for (const id of ['A01', 'A02', 'A03'])
    assert.equal(resolveMotion(m, 'legacy@0.2/' + id).status, 'unavailable')
})

test('#384 patrol keeps its order and ambiguous skeleton aliases fail', () => {
  const order = ['M01', 'M09', 'M03', 'M03', 'M10', 'M01']
  const frames = order.map((id) => m.legacy.find((c) => c.id === id).frames)
  assert.equal(
    frames.reduce((a, b) => a + b),
    352,
  )
  assert.equal(frames[0] + frames[1] + 32, 148)
  assert.deepEqual(
    order.map((id) => resolveMotion(m, 'legacy@0.2/' + id).candidate),
    ['Idle', 'WalkStart', 'Walk', 'Walk', 'StopBrake', 'Idle'].map((n) => 'avatar@2/' + n),
  )
  const doc = { nodes: [{ name: 'Root' }, { name: 'Hand.R' }, { name: 'HandR' }] }
  const parents = { Root: null, 'Hand.R': 'Root' }
  assert.throws(() => rig(doc, [0, 1, 2], parents), /duplicate/)
  assert.deepEqual(rig(doc, [0], parents).missing, ['Hand.R'])
  assert.deepEqual(rig(doc, [0, 2], parents).wrongParent, ['Hand.R'])
})

test('24 Hz markers survive skips, phased retiming and freezes without extra events', () => {
  for (const { name, cue } of m.clips.filter((c) => c.cue)) {
    const map = timingFor({ id: name, frames: cue.total, ...cue })
    const clock = cueClock(map)
    const cues = [...clock.restart().cues, ...clock.advance(8).cues, ...clock.advance(8).cues]
    assert.deepEqual(cues, cue.events)
  }
  const cue = m.clips.find((c) => c.name === 'Slash1').cue
  const map = timingFor(
    { id: 'Slash1', frames: cue.total, ...cue },
    { startup: 0.1, active: 0.2, recovery: 0.3, holdSeconds: 0.08 },
  )
  assert.equal(map.holdFrame, 6)
  assert.equal(map.frameAt(map.secondsAt(6) + 0.04), 6)
  assert(Math.abs(map.duration - 0.68) < 1e-8)
})

test('historical motions map only by reviewed intent, never by matching short code', () => {
  const aliases = {
    M06: 'WalkBackward',
    M09: 'WalkStart',
    M10: 'StopBrake',
    D06: 'DodgeBackstep',
    S01: 'SkillSlant',
    S02: 'SkillHorizontal',
  }
  for (const row of m.legacy) {
    const expected = aliases[row.id] ?? (names.has(row.name) ? row.name : null)
    assert.equal(row.target, expected)
    if (expected) assert(names.has(expected))
  }
  assert.equal(m.legacy.filter((x) => x.target).length, 17)
})
