// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
import assert from 'node:assert/strict'
import test from 'node:test'
import {outfitChoice as visualChoice} from '../acal-compat.js'

// Synthetic IDs only. No animation, character, filesystem or renderer is required.
const all = new Set([
  'M01', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10',
  'D04', 'D05', 'D06', 'D07', 'D08', 'A01', 'A02', 'A03',
])
const start = (actionId, resolved, args = {}) => ({accepted: true, phase: 'start', actionId, resolved, ...args})
const native = {mode: 'native'}
const clip = id => ({mode: 'clip', id})

test('ignore uncommitted, buffered, repeated phase and raw input records', () => {
  const action = start('combat.attack', 'basic', {stage: 1})
  for (const host of [
    null, undefined, [], {}, 'combat.attack', Object.create(action),
    {id: 'combat.attack', phase: 'fire', time: 12},
    ...[false, 1, 'accepted', undefined].map(accepted => ({...action, accepted})),
    ...['buffered', 'hold', 'end', 'stop', 'cancel', 'tap', 'fire', undefined].map(phase => ({...action, phase})),
  ]) assert.deepEqual(visualChoice(host, all), {mode: 'keep'})
})

test('use the final locomotion state for each supported movement action', () => {
  for (const action of ['move.forward', 'move.back', 'move.left', 'move.right', 'move.pace']) {
    for (const [resolved, id] of [
      ['idle', 'M01'], ['walk', 'M03'], ['run', 'M04'], ['backward', 'M06'],
      ['strafeLeft', 'M07'], ['strafeRight', 'M08'], ['start', 'M09'], ['stop', 'M10'],
    ]) assert.deepEqual(visualChoice(start(action, resolved), all), clip(id))
  }
})

test('the floor distinguishes sprint, backstep and directional dodge', () => {
  for (const [state, direction, id] of [
    ['sprint', null, 'M05'], ['backstep', null, 'D06'], ['dodge', 'front', 'D05'],
    ['dodge', 'back', 'D06'], ['dodge', 'left', 'D07'], ['dodge', 'right', 'D08'],
  ]) assert.deepEqual(visualChoice(start('move.sprint', state, {direction}), all), clip(id))
  for (const direction of [undefined, 'up', 'toString', 0]) {
    assert.deepEqual(visualChoice(start('move.sprint', 'dodge', {direction}), all), native)
  }
})

test('only an explicit numeric combo stage or a resolved parry selects its own clip', () => {
  for (const stage of [1, 2, 3]) {
    assert.deepEqual(visualChoice(start('combat.attack', 'basic', {stage}), all), clip('A0' + stage))
  }
  for (const stage of [undefined, null, '1', 0, 4, 1.5, NaN, Infinity]) {
    assert.deepEqual(visualChoice(start('combat.attack', 'basic', {stage}), all), native)
  }
  assert.deepEqual(visualChoice(start('combat.parry', 'parry'), all), clip('D04'))
  assert.deepEqual(visualChoice(start('combat.parry', 'basic', {stage: 1}), all), native)
  assert.deepEqual(visualChoice(start('combat.attack', 'parry'), all), native)
})

test('never guess a clip for missing, unknown or unsupported actions and states', () => {
  const permissive = new Set([...all, undefined, null, 'constructor', 'A99'])
  for (const id of [undefined, 'move.jump', 'world.interact', 'combat.skill', 'combat.burst', 'constructor', 'toString']) {
    assert.deepEqual(visualChoice(start(id, 'walk', {clip: 'A99'}), permissive), native)
  }
  for (const resolved of [undefined, 'constructor', 'M03', ['walk'], 'sprint']) {
    assert.deepEqual(visualChoice(start('move.forward', resolved), permissive), native)
  }
})

test('a new outfit needs its own approval, even for a previously usable clip', () => {
  const walk = start('move.forward', 'walk')
  const outfit = new Set(['M01', 'M09', 'M03', 'M10'])
  assert.deepEqual(visualChoice(walk, outfit), clip('M03'))
  assert.deepEqual(visualChoice(start('combat.attack', 'basic', {stage: 1}), outfit), native)
  outfit.delete('M03')
  assert.deepEqual(visualChoice(walk, outfit), native)
  for (const bad of [undefined, null, [], ['M03'], {}, {has: () => true}, new Map([['M03', true]]), new Set(['m03'])]) {
    assert.deepEqual(visualChoice(walk, bad), native)
  }
})

test('do not invoke getters or caller-supplied approval hooks', () => {
  let calls = 0
  const host = start('move.forward', 'walk')
  const forged = new Set()
  forged.has = () => { calls++; return true }
  assert.deepEqual(visualChoice(host, forged), native)
  Object.defineProperty(host, 'resolved', {get() { calls++; return 'walk' }})
  assert.deepEqual(visualChoice(host, all), native)
  assert.equal(calls, 0)
})

test('the function is stateless and leaves duplicate suppression to its caller', () => {
  const host = Object.freeze(start('combat.attack', 'basic', {stage: 2}))
  const outfit = new Set(['A02'])
  for (let i = 0; i < 2; i++) assert.deepEqual(visualChoice(host, outfit), clip('A02'))
  assert.deepEqual([...outfit], ['A02'])
})

test('changing clothes mid-walk does not dispatch a second start', () => {
  const walk = start('move.forward', 'walk')
  const current = new Set(['M01', 'M03', 'M09', 'M10'])
  assert.deepEqual(visualChoice(walk, current), clip('M03'))
  // The host changes the outfit, keeping its own running clock. No new action yet.
  for (const outfit of [current, new Set(['M01'])]) {
    assert.deepEqual(visualChoice({...walk, phase: 'update'}, outfit), {mode: 'keep'})
    assert.deepEqual(visualChoice({...walk, phase: 'outfit-changed'}, outfit), {mode: 'keep'})
  }
  assert.deepEqual(visualChoice(start('move.forward', 'stop'), current), clip('M10'))
  assert.deepEqual(visualChoice(start('move.forward', 'stop'), new Set(['M01'])), native)
})
