# Character Stats & Stamina · Shared Module (draft v0.2)

中文：[README.md](README.md)

Tower-wide character stat logic: attributes, carry load, attack speed, stamina, hunger and fatigue, equipment durability, Arms Blast and status effects. Specification: RFC [`rfcs/0008-character-stats-and-stamina.md`](../../../rfcs/0008-character-stats-and-stamina.md) (Traditional Chinese); discussion in Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315).

**Pure logic**: no three.js, no DOM, no randomness, and no function mutates its inputs. It runs in the browser, Node and Web Workers. **Opt-in**: floors that do not use it keep working as before.

## Files

| File | Contents |
|---|---|
| `stats-core.js` | Main module: `hpMax`, `deriveStats`, `moveSpeed`, `actionCost`, `spend`, `staminaTick`, `skillTiming`, `zeroPolicy`, `applyWear`, `repairItem`, `damageMultFromDurability`, `armsBlastWear` |
| `legacy.js` | `fromLegacy()`: lets an existing floor keep its own numbers and adopt the module step by step (see "Existing floors" below) |
| `stats-core.d.ts`, `legacy.d.ts` | Hand-written type declarations, picked up automatically by editors and TypeScript. `test/types-sync.test.js` checks they match the module exports |
| `stats-rules.json` | **Generated, do not edit.** Built from [`systems/stats/stats-rules.yaml`](../../../systems/stats/stats-rules.yaml) |
| `test/*.test.js` | `node:test` suites: `stats-core` (pinned numbers), `invariants` (rules that hold whatever the constants are, on seeded random inputs), `legacy` (frame-by-frame against the old floor code), `rules-sync` (JSON matches YAML), `types-sync` |

## Changing numbers

Edit only `systems/stats/stats-rules.yaml`, then from the repository root (Python 3.11):

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py          # validate the YAML (stats.schema.json) and regenerate stats-rules.json
python scripts/build_stats_rules.py --check  # check only: fails if the JSON is missing or stale
python scripts/test_build_stats_rules.py -v
node --test "docs/shared/stats/test/*.test.js"   # a directory argument does not work; pass the quoted glob
```

`_source.sha256` in the JSON is the hash of the YAML (line endings normalised to LF). If you forget to rebuild, both the Python `--check` and the Node `rules-sync.test.js` fail.

## Using it

```js
import { deriveStats, spend, staminaTick, skillTiming, applyWear } from '../../shared/stats/stats-core.js';
const rules = await (await fetch('../../shared/stats/stats-rules.json')).json();

// recompute when gear, food or statuses change (not every frame)
let d = deriveStats({ level, str, agi, gear, statuses, needs }, rules);

// every frame
stamina = staminaTick(stamina, dt, { sprinting, guarding, in_combat, climbing }, d, rules);   // climbing: 'move' | 'hold' | false

// the player presses an action
const r = spend(stamina, 'dodge', d, rules);          // use 'backstep' when no direction is held
if (r.ok) { stamina = r.state; playDodge(); }

// a sword skill starts: only the authored pre-motion and post-motion times are scaled
const t = skillTiming({ pre_motion_ms: 220, post_motion_delay_ms: 620 }, d, rules);

// hits, guards, getting hit: the floor's own environment multiplier goes in env_mult
weapon = applyWear(weapon, { kind: 'weapon_hit', env_mult: 1.0 }, rules, { mode });   // mode: 'explore' (default) | 'ironman'

// smith repair: a broken item loses 10 % of its durability_max for good each time
const { item, cost_col } = repairItem(weapon, rules);
```

Start `stamina` at `{ sp: d.sp_max, delay: 0, exhausted: false, exhausted_t: 0 }`. A floor's own gauges (cold, tide and so on) stay in the floor's code; when one triggers, add its status ID to `statuses` and call `deriveStats()` again.

### Dodge and sprint

A dodge (`dodge`; `backstep` when no direction is held) costs stamina once, through `spend()`, when it is pressed. If the key stays held, pass `sprinting: true` to `staminaTick()` after the dodge: there is no second start cost. Sprinting drains `sprint_per_s` (8) per second in combat and `sprint_out_of_combat_per_s` (0, #315 decision) out of combat. The floor decides `in_combat` and passes it in; when it is missing, the module assumes combat. Key bindings come from [RFC-0004](../../../rfcs/0004-unified-desktop-input.md) (#317), where `move.sprint` triggers all three actions.

### Movement speed

`moveSpeed('walk' | 'run' | 'sprint', d, rules, { terrain_mult })` returns metres per second: `base_speed` (reference walk 2.0, run 4.5, sprint 6.5; #315 decision) × `d.move_mult` × the floor's own terrain factor. A locked sprint falls back to run; a `move` lock gives 0. A floor that keeps its own base speeds passes `{ base: { walk_m_s, run_m_s, sprint_m_s } }` or sets `base_speed` in its legacy profile, and states the reason in the floor docs.

### Heavy attacks, climbing and i-frames (#315 decisions)

- `spend(stamina, 'heavy_attack', d, rules, { weapon_kg })` costs 8 + 2.5 × weapon kg (about 11–20).
- Climbing: pass `climbing: 'move'` (4.5 SP/s) or `'hold'` (1 SP/s) to `staminaTick()`; no regen while climbing. When SP runs out the returned `climbing` is `false`: **never instant death**; the floor shows a grip warning and lets the character slide down.
- `d.iframe_s` is the dodge invulnerability in seconds: light 0.33, medium 0.30, heavy at least 0.20; overloaded cannot dodge.

### Zero durability

By game mode (#315 decision): **explore (default)** breaks the item (`broken: true`: no stat or sword-skill bonus, damage multiplier 0; `deriveStats()` skips the `modifiers` of broken and shattered gear but still counts its weight); a smith repairs it with `repairItem()`, and each repair lowers `durability_max` by 10 % for good. **Ironman** (`{ mode: 'ironman' }`) shatters it (`shattered: true`). `{ zero_policy }` or `rules.durability.zero_policy` can still set it directly.

## Existing floors (`legacy.js`)

A demo that already has its own numbers does not need to change them first. Wrap the shared module in a "legacy profile": the results match the old code frame by frame. To adopt a shared rule later, delete that field from the profile.

```js
import { fromLegacy, LEGACY_PROFILES } from '../../shared/stats/legacy.js';
const L = fromLegacy(rules, LEGACY_PROFILES.floor056);   // or write your own profile
const d = L.derive({ level, str, agi, gear });          // HP, SP max etc. follow the profile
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
