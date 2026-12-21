import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deriveStats, actionCost, canAct, explainAction, spend } from '../stats-core.js';

const rules = JSON.parse(readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const item = (slot, weight_kg, sp_cost_mult) => ({ slot, weight_kg, modifiers: { sp_cost_mult } });
const stamina = (sp) => ({ sp, delay: 0, exhausted: false, exhausted_t: 0 });
const accessory = item('accessory', 1, 0.9);
const boots = item('boots', 3, 1.2);
const coat = item('coat_armor', 6, 1.25);

const gearOrders = [
  [accessory, boots, coat], [accessory, coat, boots],
  [boots, accessory, coat], [boots, coat, accessory],
  [coat, accessory, boots], [coat, boots, accessory],
];

for (const gear of gearOrders) {
  const order = gear.map((entry) => entry.slot).join(', ');
  test('dodge at the 27 SP boundary with ' + order, () => {
    const derived = deriveStats({ level: 1, gear }, rules);
    assert.equal(derived.load_tier, 'medium');
    assert.equal(derived.sp_cost_mult, 1.35);
    assert.equal(actionCost('dodge', derived, rules), 27);

    const adjacentStep = 2 ** -48;
    for (const initialSp of [27 - 1e-12, 27 - adjacentStep, 27, 27 + adjacentStep, 27 + 1e-12]) {
      const initial = stamina(initialSp);
      assert.equal(canAct(initial, 'dodge', derived, rules), true);
      const explanation = explainAction(initial, 'dodge', derived, rules);
      const first = spend(initial, 'dodge', derived, rules);
      assert.equal(explanation.cost, 27);
      assert.equal(first.ok, true);
      assert.equal(explanation.sp_after, first.state.sp);
      assert.equal(first.state.sp, Math.max(0, initialSp - 27));
      const hasSp = initialSp > 27;
      assert.equal(first.state.exhausted, !hasSp);
      assert.equal(canAct(first.state, 'dodge', derived, rules), hasSp);
      const followUp = explainAction(first.state, 'dodge', derived, rules);
      assert.equal(followUp.reason, hasSp ? null : 'exhausted');
      const second = spend(first.state, 'dodge', derived, rules);
      assert.equal(second.ok, hasSp);
      assert.equal(second.state.sp, 0);
      assert.equal(second.state.exhausted, true);
    }
  });
}

test('tier, working gear, and status factors share one product; broken gear still weighs', () => {
  const statusRules = {
    ...rules,
    status_effects: rules.status_effects.map((effect) => effect.id === 'poison'
      ? { ...effect, modifiers: { sp_cost_mult: 1.2 } } : effect),
  };
  const armor = item('coat_armor', 13, 2);
  const derived = deriveStats({ level: 1, gear: [accessory, armor], statuses: ['poison'] }, statusRules);
  assert.equal(derived.load_tier, 'heavy');
  assert.equal(derived.sp_cost_mult, 2.7);
  for (const flag of ['broken', 'shattered']) {
    const inactive = { ...armor, [flag]: true };
    const result = deriveStats({ level: 1, gear: [accessory, inactive], statuses: ['poison'] }, statusRules);
    assert.equal(result.load_kg, 14);
    assert.equal(result.load_tier, 'heavy');
    assert.equal(result.sp_cost_mult, 1.35);
  }
});

function multiplierFor(...factors) {
  const gear = factors.map((factor) => item('accessory', 1, factor));
  gear.push({ slot: 'pack', weight_kg: 7 });
  return deriveStats({ level: 1, gear }, rules).sp_cost_mult;
}

test('scientific notation is multiplied without intermediate overflow or underflow', () => {
  assert.equal(multiplierFor(1.25e-7, 1.2e21), 1.5e14);
  assert.equal(multiplierFor(1e-200, 1e-200, 1e200), 1e-200);
  assert.equal(multiplierFor(1e200, 1e-200, 1e-200), 1e-200);
  assert.equal(multiplierFor(1e200, 1e200, 1e-200), 1e200);
  assert.equal(multiplierFor(1e200, 1e-200, 1e200), 1e200);
  assert.equal(multiplierFor(Number.MIN_VALUE, 2), 1e-323);
});

test('identity, zero, negative clamping and non-finite safeguards', () => {
  assert.equal(deriveStats({ level: 1 }, rules).sp_cost_mult, 0.85);
  assert.equal(multiplierFor(1, 1), 1);
  assert.equal(multiplierFor(0, 1.25, 0.9), 0);
  assert.equal(multiplierFor(-1.25, 0.9), 0);
  assert.equal(multiplierFor(-1.25, -0.9, 1.2), 1.35);
  assert.throws(() => multiplierFor(Infinity), /sp_cost_mult.*Infinity/);
  assert.throws(() => multiplierFor(Infinity, 0), /sp_cost_mult.*NaN/);
  assert.throws(() => multiplierFor(0, NaN), /sp_cost_mult.*NaN/);
  assert.throws(() => multiplierFor(1e308, 1e308), /sp_cost_mult.*Infinity/);
});
