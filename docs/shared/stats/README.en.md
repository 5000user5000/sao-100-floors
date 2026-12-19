# Character Stats & Stamina · Shared Module (draft v0.2)

中文：[README.md](README.md)

Tower-wide character stat logic: attributes, carry load, attack speed, stamina, hunger and fatigue, equipment durability, Arms Blast and status effects. Specification: RFC [`rfcs/0010-character-stats-and-stamina.md`](../../../rfcs/0010-character-stats-and-stamina.md) (Traditional Chinese); discussion in Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315).

**Pure logic**: no three.js, no DOM, no randomness, and no function mutates its inputs. It runs in the browser, Node and Web Workers. **Opt-in**: floors that do not use it keep working as before.

## Files

| File | Contents |
|---|---|
| `stats-core.js` | Main module: `hpMax`, `deriveStats`, `moveSpeed`, `actionCost`, `explainAction`, `canAct`, `spend`, `staminaTick`, `skillTiming`, `zeroPolicy`, `applyWear`, `repairItem`, `damageMultFromDurability`, `armsBlastWear` |
| `legacy.js` | `fromLegacy()`: lets an existing floor keep its own numbers and adopt the module step by step (see "Existing floors" below) |
| `stats-core.d.ts`, `legacy.d.ts` | Hand-written type declarations, picked up automatically by editors and TypeScript. `tests/types-sync.test.mjs` checks they match the module exports; CI also compiles both with `tsc --strict` (command under "Changing numbers") |
| `stats-rules.json` | **Generated, do not edit.** Built from [`systems/stats/stats-rules.yaml`](../../../systems/stats/stats-rules.yaml) |
| `tests/*.test.mjs` | `node:test` suites: `stats-core` (pinned numbers), `actions` (action ids, status locks, guard-break timing, the frame that empties SP, broken weapons), `invariants` (rules that hold whatever the constants are, on seeded random inputs), `legacy` (frame-by-frame against the old floor code), `rules-sync` (JSON matches YAML), `types-sync` |

## Changing numbers

Edit only `systems/stats/stats-rules.yaml`, then from the repository root (Python 3.11):

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py          # validate the YAML (stats.schema.json) and regenerate stats-rules.json
python scripts/build_stats_rules.py --check  # check only: fails if the JSON is missing or stale
python scripts/test_build_stats_rules.py -v
node --test "docs/shared/stats/tests/*.test.mjs"   # a directory argument does not work; pass the quoted glob
npx --yes --package typescript@7.1.2 tsc --noEmit --strict --module nodenext --moduleResolution nodenext --target es2022 docs/shared/stats/stats-core.d.ts docs/shared/stats/legacy.d.ts   # after editing a .d.ts (CI runs it too)
```

`_source.sha256` in the JSON is the hash of the YAML (line endings normalised to LF). If you forget to rebuild, both the Python `--check` and the Node `rules-sync.test.mjs` fail.

## Using it

```js
import { deriveStats, spend, explainAction, staminaTick, skillTiming, applyWear, repairItem } from '../../shared/stats/stats-core.js';
const rules = await (await fetch('../../shared/stats/stats-rules.json')).json();

// recompute when gear, food or statuses change (not every frame)
let d = deriveStats({ level, gear, statuses, needs }, rules);

// every frame
stamina = staminaTick(stamina, dt, { sprinting, guarding, in_combat, climbing }, d, rules);   // climbing: 'move' | 'hold' | false

// the player presses an action
const r = spend(stamina, 'dodge', d, rules);          // use 'backstep' when no direction is held
if (r.ok) { stamina = r.state; playDodge(); }

// HUD: the same check spend() uses: allowed or not, why, the cost and the SP left
const why = explainAction(stamina, 'skill', d, rules, { hits: 4 });   // { ok, reason, cost, sp_after, ... }

// a sword skill starts: only the authored pre-motion and post-motion times are scaled
const t = skillTiming({ pre_motion_ms: 220, post_motion_delay_ms: 620 }, d, rules);

// hits, guards, getting hit: the floor's own environment multiplier goes in env_mult
weapon = applyWear(weapon, { kind: 'weapon_hit', env_mult: 1.0 }, rules, { mode });   // mode: 'explore' (default) | 'ironman'

// smith repair: a broken item loses 10 % of its durability_max for good each time
const { item, cost_col } = repairItem(weapon, rules);
```

`spend()` and `actionCost()` take one-off actions only (`SPEND_ACTIONS`: `attack`, `heavy_attack`, `skill`, `guard`, `just_parry`, `dodge`, `backstep`, `jump`); sprint and climb drain per second through `staminaTick()`; `move`, `item`, `crystal` and `voice` cost no SP. Any other id throws, so SP never becomes NaN. `explainAction()` and `canAct()` take all 14 ids (`ACTION_IDS`); refusal reasons are `locked` (load tier or a status; a guard lock also locks `just_parry`), `exhausted`, `no_sp` and `not_enough_sp`. The reason is `exhausted` when exhaustion alone is in the way (whether it is only in the stamina state or also put back into `statuses` as in the example below); `locked` when the load or another status locks it too. `locked_by` lists every source (for example `['guard_break', 'exhausted']` or `['load:overloaded', 'exhausted']`, also when exhaustion is only in the stamina state and not back in `statuses`); `deriveStats()` reports them in `lock_sources`. Only `d.locks` decides what is locked; `lock_sources` just explains it. A hand-built `d` with missing or empty sources reports `['locks']` and the action is still refused.

**Preview at 0 SP**: `explainAction()` answers "can this start now". At 0 SP it matches what the following `spend()` / `staminaTick()` does (`tests/actions.test.mjs` checks every action id, in and out of combat, with and without a regen delay, and on a paused frame). With exhaustion on, 0 SP always means exhausted: a state at 0 SP that is not yet marked `exhausted` (new character, loaded save, SP set from outside) is first turned into a just-exhausted state by both functions. With a little SP left, a continuous action previews as allowed, but if it empties SP on this frame `staminaTick()` reports it stopped; for continuous actions the `sprinting` / `climbing` that `staminaTick()` returns is what counts.

| Action | Exhaustion on (default): 0 SP means exhausted | Exhaustion off (`exhaustion: false`, legacy floors) |
|---|---|---|
| dodge, backstep, sword skill, sprint, climb | no, `exhausted` | one-off actions no (`no_sp`); sprint and climb still go (the old mode never stopped at 0 SP) |
| attack, heavy attack, jump, just parry | no, `no_sp` | no, `no_sp` |
| guard | yes, and it becomes a Guard Break | yes (no exhaustion, so no Guard Break) |
| move, item, crystal, voice | yes (unless a status locks them) | yes |

STR / AGI bonuses from gear and statuses are summed in thousandths of a point and `carry_kg` in whole grams, and the carry capacity is an exact number of milligrams rounded half-up once to the gram, so reordering the same gear never changes the capacity, the load tier or the actions locked by load (e.g. 0.10, 2.05 and 2.15 kg plus STR +0.15 total 25.8225 kg, which is 25.823 kg in any order). Anything finer than a thousandth of a point or 1 g is rounded first.

**Bad input always throws and never refunds SP**: `ctx.weapon_kg` and `ctx.raw_damage` must be finite and >= 0, `ctx.hits` an integer >= 1 (only the fields the action reads are checked; omitted ones keep their defaults). `staminaTick()` needs a finite `dt` >= 0 in seconds; 0 is a paused frame. A large `dt` is not capped, and the result stays between 0 and the SP max; whether to cap `dt` (say at 0.1 s) after a tab switch is the floor's game loop's choice. Note that one update that crosses the regen delay does not spend the rest of the time regenerating (one 3 s update differs from 180 updates of 1/60 s); a floor that needs to simulate a long stretch should split it into steps as fine as it needs. `dt` 0 may also reset the sprint regen delay; to freeze the state completely, skip `staminaTick()`. The out-of-combat sprint rate (`sprint_out_of_combat_per_s`, from the rules or an `input` override) must also be finite and >= 0, and so must the per-second cost after the load and status `sp_cost_mult` (sprint and climb alike), or `explainAction()`, `canAct()` and `staminaTick()` all throw; an override that is not used in combat is not checked.

`deriveStats()` clamps totals where they are computed: carry capacity at least `carry.min_kg` (1 kg; a lower capacity never lifts the over-cap locks), HP max a whole number of at least 1 (`hp_max_add` takes whole numbers), STR / AGI at least 0, SP max at least 1, move and SP cost multipliers at least 0. So no stack of gear, and no recompute after a bonus item breaks, can give a negative HP that turns a guard into a refund, or a negative capacity that lets an overloaded character dodge again. Totals get these floors; if a value is still not finite afterwards (an input that is NaN or infinite, or finite multipliers so large that a total overflows, e.g. two `sp_max_mult: 1e308`), `deriveStats` names the field and refuses to return. Weights are summed in whole grams, so the order of the gear list never matters and a load exactly on a boundary (e.g. exactly 90%) stays in the lighter tier. A 0 kg main-hand weapon counts as 1 g in the attack-speed and Arms Blast weight ratios. A hand-built `d` passed to the other functions needs at least `locks`; a guard needs `hp_max` > 0, and any cost other than just parry that comes out negative throws.

Weights are rounded half-up from their decimal value to whole grams, free of float error: one 19.3505 kg item and 0.5005 + 18.85 kg both count as 19.351 kg. `load_ratio` has only three decimals (19.349, 19.350 and 19.351 kg on a 21.5 kg capacity all show 0.900), so it is for display only; whether a character can dodge or sprint comes from `load_tier`, `locks` and the action API, never from recomputing `load_ratio`.

Start `stamina` at `{ sp: d.sp_max, delay: 0, exhausted: false, exhausted_t: 0 }`. A floor's own gauges (cold, tide and so on) stay in the floor's code; when one triggers, add its status ID to `statuses` and call `deriveStats()` again.

`sp_cost_mult` multiplies the shortest decimal representations of the load tier, active gear and status factors before rounding once to a Number. The same factors produce the same result in any order.

### Guard break and status timers

When a guard empties SP, `spend()` returns `guard_break: true`. It is a **one-off event** that the next `staminaTick()` clears, so the floor starts the `guard_break` status on that same frame and times it from its `duration_s` in `stats-rules.json` (1.1 s). Put `exhausted` into `statuses` as well, or `moveSpeed()` will not apply the ×0.8. A minimal timer (`tests/actions.test.mjs` runs the same code at 0 s, 1.09 s and just after it ends):

```js
const until = new Map();   // status id -> time it ends
let now = 0;
function startStatus(id) {
  const fx = rules.status_effects.find((e) => e.id === id);
  if (!fx || fx.duration_s == null) return;                    // exhausted and the needs are not timed here
  if (fx.stacking === 'ignore' && until.has(id)) return;       // a second guard break does not restart it
  until.set(id, now + fx.duration_s);
}

// every frame
const r = spend(stamina, 'guard', d, rules, { raw_damage });   // only on the frame a hit is blocked
if (r.ok) { stamina = r.state; if (stamina.guard_break) startStatus('guard_break'); }
now += dt;
for (const [id, t] of until) if (now >= t - 1e-9) until.delete(id);
stamina = staminaTick(stamina, dt, input, d, rules);
d = deriveStats({ level, gear, needs, statuses: [...until.keys(), ...(stamina.exhausted ? ['exhausted'] : [])] }, rules);
```

During a guard break only talking (`voice`) is allowed; items, crystals, jump and just parry are locked. If the character is still exhausted when it ends, dodge, backstep, sword skills, sprint and climb stay locked.

### Dodge and sprint

A dodge (`dodge`; `backstep` when no direction is held) costs stamina once, through `spend()`, when it is pressed. If the key stays held, pass `sprinting: true` to `staminaTick()` after the dodge: there is no second start cost. Sprinting drains `sprint_per_s` (8) per second in combat and `sprint_out_of_combat_per_s` (0, #315 decision) out of combat. The floor decides `in_combat` and passes it in; when it is missing, the module assumes combat. Key bindings come from [RFC-0004](../../../rfcs/0004-unified-desktop-input.md) (#317), where `move.sprint` triggers all three actions.

### Movement speed

`moveSpeed('walk' | 'run' | 'sprint', d, rules, { terrain_mult })` returns metres per second: `base_speed` (reference walk 2.0, run 4.5, sprint 6.5; #315 decision) × `d.move_mult` × the floor's own terrain factor. A locked sprint falls back to run; a `move` lock gives 0 (and holding sprint during fear_stun costs no SP). A floor that keeps its own base speeds passes `{ base: { walk_m_s, run_m_s, sprint_m_s } }` or sets `base_speed` in its legacy profile, and states the reason in the floor docs.

### Heavy attacks, climbing and i-frames (#315 decisions)

- `spend(stamina, 'heavy_attack', d, rules, { weapon_kg })` costs 8 + 2.5 × weapon kg (about 11–20).
- Climbing: pass `climbing: 'move'` (4.5 SP/s) or `'hold'` (1 SP/s) to `staminaTick()`; no regen while climbing. On the very frame SP runs out the returned `climbing` (and `sprinting`) is `false`: **never instant death**; the floor shows a grip warning and lets the character slide down.
- `d.iframe_s` is the dodge invulnerability in seconds: light 0.33, medium 0.30, heavy at least 0.20; overloaded cannot dodge.

### Zero durability

By game mode (#315 decision): **explore (default)** breaks the item (`broken: true`: no stat or sword-skill bonus, damage multiplier 0; `deriveStats()` skips the `modifiers` of broken and shattered gear, and a broken main-hand weapon counts as bare hands for attack speed and STR requirement, but its weight still counts); a smith repairs it with `repairItem()`, and each repair lowers `durability_max` by 10 % for good. **Ironman** (`{ mode: 'ironman' }`) shatters it (`shattered: true`): the shared module only marks it, and **the floor (or a later inventory system) removes the shards from gear and pack**; until then they still weigh and give nothing. `{ zero_policy }` or `rules.durability.zero_policy` can still set it directly.

## Existing floors (`legacy.js`)

A demo that already has its own numbers does not need to change them first. Wrap the shared module in a "legacy profile": the results match the old code frame by frame. To adopt a shared rule later, delete that field from the profile.

```js
import { fromLegacy, LEGACY_PROFILES } from '../../shared/stats/legacy.js';
const L = fromLegacy(rules, LEGACY_PROFILES.floor056);   // or write your own profile
const d = L.derive({ level, gear });          // HP, SP max etc. follow the profile
stamina = L.tick(stamina, dt, { grounded, sprinting }, d);
const r = spend(stamina, 'dodge', d, L.rules);
```

| Floor | What the old code does | Profile | Test |
|---|---|---|---|
| 1 | Fixed 1000 HP | `{ hp_max: 1000 }` | HP is 1000 at every level; everything else follows the shared rules |
| 15 | Durability stored as 0–100 % (one decimal); below 25 % damage ×0.72; never below 5 % | `durability: { low_ratio: 0.25, low_damage_mult: 0.72, min_ratio: 0.05, percent_decimals: 1 }`, with `L.percentToItem()`, `L.wearPercent()`, `L.itemToPercent()` | After 40 brine-zone hits plus 80 normal hits the percentages match the old code; so does the damage multiplier |
| 56 | SP max 100, air dash 20 (refused below 20), regen 38/s on the ground and 7/s in the air after 0.82 s, landing restarts regen, free ground sprint, no exhaustion | `LEGACY_PROFILES.floor056` | Dash, glide, landing and running scripts match the old code frame by frame |

## Item frontmatter check

`python scripts/validate_item_stats.py` checks `floors/*/items/*.md` against `$defs/item_stats` and only prints warnings (exit 0). See [`systems/stats/README.en.md`](../../../systems/stats/README.en.md).

## License

Same as this repository.
