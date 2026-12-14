---
floor: 99
name_zh: "第 99 層：天頂之門"
name_en: "Floor 99: The Zenith Gate"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: false
diameter_km: 1.10
recommended_level: "126-132"
biome: "High-altitude ring-shaped Town of Endings, white-stone terraces, gale outer ring corridor, and the central Fivefold Arena"
ai_assisted: true
ai_role: "Human floor keeper sets direction (complete-floor build, source-faithful first, no guessing); AI assisted with source-tier organization, structural expansion, numeric alignment, and this English translation, reviewed by the keeper before submission"
human_curator: "@roblox01011"
---

# Floor 99: The Zenith Gate (English Edition)

> [繁體中文主頁](./README.md) | [Design Spec](./design-spec.yaml) | [Floor Boss](./boss.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md) | [Source Notes & Rumors](./rumors/source-notes-and-rumors.md)

> Stepping out of the Teleport Gate there is no market bustle — only cold wind through a white-stone arch, and a single line of red light leaking through a crack in the sky dome above. That is the Ruby Palace. Everyone knows the other side of the gate is the final floor.

## 0. Source Layers — Read This First

This floor's design principle is **source fidelity first**: what has a source is written per that source; what has none is plainly marked "not depicted in the original work"; everything this project fills in is labeled **[Original to this project]**, never passed off as original-work setting. See [`rumors/source-notes-and-rumors.md`](./rumors/source-notes-and-rumors.md) for the full comparison table and sources.

| Source layer | Nature | What this floor adopts | What remains unknown |
|:--- |:--- |:--- |:--- |
| **Original-work canon** (novel main story) | Canon | The main story ends on Floor 75; **Floors 76–100 were never cleared or depicted**. Akihiko Kayaba (Heathcliff) originally planned to reveal himself on Floor 95, with the Ruby Palace on Floor 100 as the final boss. Aincrad is a floating castle of iron and stone, ~10 km base diameter, narrowing upward. No magic; Sword Skills, Switch, and Last Attack (LA) bonuses. From Floor 74 boss rooms are anti-crystal spaces; from Floor 75 boss rooms seal shut with no retreat. About 2 hours after a floor boss falls, the next floor's Teleport Gate opens | Floor 99's town, terrain, boss, and NPCs — **not depicted in the original work**; they do not exist in canon |
| **Game: *Sword Art Online: Hollow Fragment*** | Non-canon parallel timeline | **The only town base for Floors 76–100 is Arc Sofia on Floor 76; Floor 99 has no town of its own** (verified in round-2 research, 2026-12-14). Floor 99 is a pure boss rush (multiple bosses, only the final boss counts for LA; final-boss trophy name Rulers of Hades / Lords of Hell), with final LA **Sleipnir Ring** (movement-speed bonus at a defense cost). No complete authoritative list of the individual boss names was found in public guides; the five boss names/forms carried in this floor are marked "pending verification" and are not presented as authoritative HF sourcing | That game's numbers, prices, and mechanics belong to its own systems; where they differ from this project's curves, this project's baselines govern and the conversion is labeled |
| **Game: *Sword Art Online: Integral Factor*** | Non-canon | Floor 99 is the **Archipelago of Memories** (added 2022-10-13); enemies weak to Strike/Wind; labyrinth boss Derek the Discipline Dragoon; positioned as "the last stop before the final battle" — recorded side-by-side in the rumors file only, never mixed with the Hollow Fragment version | It contradicts the Hollow Fragment version (labyrinth vs. no labyrinth); this project builds on Hollow Fragment and treats Integral Factor as a comparison |
| **Original to this project** (v0.1 merged + v1.0 completion) | Community-original completion | Gatewatch Post (門前驛), Windbell Tower (聽風鐘塔), Hall of Names (刻名迴廊), Stillwind Court (靜風庭院), Farewell Plaza (送行廣場), the "wind, bells, stillness" sensory core, NPCs Simon / Mira / Kazami, four quests, and the concrete boss-rush mechanics; the v0.1 boss "Ode, Knight of the Nine Locks" (九鎖騎士奧德) was demoted to a tavern rumor from v1.0 (see rumors file) | — |

## 1. Map & Spatial Layout

Floor 99 is only about 1.10 km across — the narrowest "bottleneck" where the steel city draws closed. It is not a city to live in but a **gate-side outpost that exists for the final battle**: all space unfolds in concentric rings around the central boss-rush arena. The closer to the center, the higher the ground and the stiller the wind; the closer to the rim, the stronger the wind, and the more you see the sea of clouds below and the steel skeleton of the ninety-eight floors beneath. (The ring topology and locations are original to this project; "no labyrinth, pure boss rush" is Hollow Fragment sourcing — see Section 4.)

- **Main town: Town of Endings (終焉之鎮) [name original to this project, not a Hollow Fragment name]**
- On the southern outer ring where the Teleport Gate stands. Hollow Fragment's Floor 99 has no town of its own (the Floors 76–100 base is Arc Sofia); this town is this project's original settlement for gate-side supply. The v0.1 "Gatewatch Post" design is integrated as the town's frontline supply district: the Last Supply Shop, equipment repair forge, healing-crystal exchange, clearing-group war council hall, and a Letter Room whose lamp never goes out.
- No large shopping street. Merchants sell only three things: crystals, repairs, and a hot meal. The stone tablet at the town entrance reads: "**Before you enter the gate, eat your fill; once you leave, do not look back.**" (Original to this project.)
- Buildings are deliberately low, with curved stone walls against the wind and roofs tied with wind ribbons — the whole town looks like a ship moored at the edge of the cloud sea, ready to sail at any moment. (Original to this project.)
- **Farewell Plaza** (original to this project, answering the cross-floor thread *The Unwritten Roster* 未完名冊, Floor 99 node): the circular plaza at the town's center, where on the eve of the final battle the NPCs and life-skill players met across the floors gather to see the raid off.
- **Satellite locations** (original to this project):
- **Windbell Tower (聽風鐘塔)**: a lone tower on the western outer ring, ninety-nine bronze bells hung at its top. As wind shifts, the bells change pitch ahead of it — a natural early-warning system for the arena's wind-pressure mechanism, and this floor's most important sound landmark.
- **Hall of Names (刻名迴廊)**: a half-open gallery on the eastern inner ring; its walls are carved with the names of "those who made it here," and players may leave their own name and one line.
- **Field areas** (original to this project; Hollow Fragment's floor has no trash mobs, so the field is for exploration and gathering only — see Section 4):
- **White-Stone Terraces**: broad stairs and platforms rising ring by ring toward the center, scattered with ancient gatekeeper-mechanism wreckage; a materials-gathering zone.
- **Outer Gale Corridor**: a narrow stone path along the floor's edge, railings broken in places; periodic gales push players toward the edge, and iron-ring anchors must be gripped to advance. It is also the only place to see the cloud sea, the structure below, and the Ruby Palace's faint light all at once.
- **Stillwind Court (靜風庭院)**: a sunken courtyard walled in stone on the inner ring, the floor's only completely windless corner, with a well, a small tree, and the last little herb garden planted by life-skill players.
- **Center: The Fivefold Arena**
- A circular white-stone arena at the floor's exact center, ringed with gold-forged steel arches, its stained-glass sky dome reaching straight to the Ruby Palace on Floor 100 (Act X steel visibility 100%).
- **No labyrinth**: from the Town of Endings, the White-Stone Avenue leads directly to the arena entrance. Once everyone is inside, the stone gate seals (canon rule: from Floor 75 boss rooms seal with no retreat); five bosses are fought in succession, auto-teleporting to the next arena between fights, with no rest (Hollow Fragment sourcing).

```text
[Teleport Gate / Town of Endings · Gatewatch Post] --(White-Stone Avenue)--> [White-Stone Terraces] --(inner-ring stone bridge)--> [Fivefold Arena entrance] --> [Boss rush x5]
| |
+--(western outer-ring road)--> [Windbell Tower]     +--(eastern inner ring)--> [Hall of Names / Stillwind Court]
+--(Outer Gale Corridor, circling the rim, overlooking the cloud sea and the steel skeleton below)
```

## 2. Shops & Economy

- **Weapon / armor shops [original to this project]**: sell this floor's tier of equipment (Hollow Fragment's Floor 99 has no town shops; round-2 research found no such setting, and the earlier draft's equipment examples were withdrawn pending verification).
- **Prices**: the original game's prices belong to its own economy; **this document invents no specific figures**. This project's prices follow the Act X economy tier in [`systems/progression-curve.yaml`](../../systems/progression-curve.yaml) (inn night 12,000–20,000 Col baseline band), to be set by the maintainers; the equipment tier is Ruby-Forged Zenith Alloy / Final Pure Steel, never skipping tiers.
- **Supply shop** (original to this project): healing crystals, antidote crystals, and hot food. Note the boss room is an anti-crystal space (canon rule from Floor 74); crystals are for town and field use only and cannot be relied on during the rush.
- **Forge repairs** (original to this project): Ruby Palace star-core metal and Final Pure Steel ingots are the Act X key materials (progression-curve baseline).

## 3. System Rules

- **Safe Zone**: the Town of Endings and Farewell Plaza are inside the safe zone; the arena and outer corridor are outside it. (Canon safe-zone concept; the boundaries are original to this project.)
- **Teleport Gate**: the town gate connects to cleared floors; about 2 hours after the final boss of the rush falls, the Teleport Gate to the Ruby Palace on Floor 100 opens (canon rule).
- **Anti-crystal**: the boss room (the entire rush) is an anti-crystal space; healing/teleport crystals cannot be used (canon: from Floor 74).
- **Sealed boss room**: once everyone enters the arena the entrance seals; no retreat, auto-teleport to the next arena between fights, no rest (canon sealing rule + Hollow Fragment rush rule).
- **No magic**: combat relies on cold weapons, Sword Skills, Switch, and parries (core canon rule).
- **LA bonus**: the final boss's Last Attack bonus is the Sleipnir Ring (Hollow Fragment sourcing; attributes in [`boss.md`](./boss.md)).

## 4. Ecosystem & Floor Boss

- **Field ecosystem**: Hollow Fragment's floor has **no trash mobs** — that is the sourced fact, and this project does not force field monsters in. The terraces and corridor keep only environmental threats (gales, mechanism wreckage) and gathering points, with **no permanent field spawn points**; the Wind-Cut Gargoyle, White-Stone Sentinels, and Bell-Tower Bats in side quests are quest-event encounters only (**[original to this project]**, never respawning after the quest), which does not conflict with Hollow Fragment's "no trash mobs" permanent ecology. (The Integral Factor version has enemies and labyrinth boss Derek the Discipline Dragoon — a different non-canon version, recorded side-by-side in the rumors file only, never mixed.)
- **Floor boss rush**: **Radiance Rebirth → Blazing Rebirth → Death Rebirth → Chaos Rebirth → Rulers of Deities**; see [`boss.md`](./boss.md). The rush structure and LA Sleipnir Ring are Hollow Fragment sourcing; the individual names/forms have no complete authoritative list in public guides and the carried names are marked "pending verification"; each boss's concrete mechanics, telegraphs, and counters are original designs of this project, labeled item by item. Hollow Fragment player guides suggest about Lv130–140 (experience-based, not an official setting); this project takes 126–132 per the progression curve.

## 5. Main Arc & Quests

- **Main quest "Worry on the Eve of the Final Battle" (決戰前夜的擔憂)**: the emotional motif is original to this project (the earlier draft's "Asuna's Worry" event had no authoritative source in round-2 research and is marked pending verification, not used as sourcing); this project adapts it into the rush-preparation main line — supplies, equipment inspection, personnel assignment, and the decision of whether to leave a farewell letter. See [`quests/quest-final-preparation.md`](./quests/quest-final-preparation.md).
- **Side quests** (original to this project):
- "A Letter Left for Floor 1" (留給第 1 層的信): [`quests/quest-letter-to-floor1.md`](./quests/quest-letter-to-floor1.md)
- "The Ninety-Nine Bells" (九十九枚鐘): [`quests/quest-ninety-nine-bells.md`](./quests/quest-ninety-nine-bells.md)
- "The Last Supper in the Stillwind Court" (靜風庭院的最後一餐): [`quests/quest-last-supper.md`](./quests/quest-last-supper.md)

## 6. Characters

All of the following are **characters original to this project**, not original-work figures (Floor 99 is not depicted in the original work; there are no canon NPCs):

- **Simon the Gatekeeper (老門房賽門)**: keeper of the Letter Room and Hall of Names. [`npcs/npc-simon-gatekeeper.md`](./npcs/npc-simon-gatekeeper.md)
- **Mira the Supplier (補給商米菈)**: merchant of the Last Supply Shop. [`npcs/npc-mira-supplier.md`](./npcs/npc-mira-supplier.md)
- **Kazami the Windwatcher (鐘塔守望者風見)**: wind observer. [`npcs/npc-kazami-windwatcher.md`](./npcs/npc-kazami-windwatcher.md)
- **Floor-keeper resident character @roblox01011**: placeholder card for the keeper's original character, personal setting to be completed by the keeper. [`npcs/npc-roblox01011-keeper.md`](./npcs/npc-roblox01011-keeper.md)

## 7. Act X & Cross-Floor Threads

- **Act**: Act X, "Zenith Pilgrimage and the Ruby Palace" (F096–F100). Per [`lore/STRATA_BIBLE.md`](../../lore/STRATA_BIBLE.md): pure white-stone stairs, gold-forged steel arches, stained-glass sky dome, steel visibility 100%, eternal dawn and ruby afterglow above the cloud sea.
- **Numeric curve**: per Act X in [`systems/progression-curve.yaml`](../../systems/progression-curve.yaml): recommended level 126–132 (this floor's value; act band 118–135), boss HP-bar baseline 10–12 (rush total-durability conversion in boss.md), recommended raid size 48, Ruby-Forged Zenith Alloy / Final Pure Steel material tier, boss-room anti-teleport sealing.
- **Cross-floor thread *The Unwritten Roster* (未完名冊) node**: per [`lore/CROSS_FLOOR_THREADS.md`](../../lore/CROSS_FLOOR_THREADS.md), Floor 99 is the ultimate trial where NPCs and life-skill players met across the floors gather to see the raid off — Farewell Plaza and "The Last Supper in the Stillwind Court" are this node's realization.
- **World Flags**:
- `flag_f099_raid_prepared` — main rush preparation complete.
- `flag_f099_bells_repaired` — mute bells repaired; wind-pressure warning in the rush is extended (mechanism original to this project).
- `flag_f099_letter_left` — a letter left in the Letter Room.
- `flag_f099_last_supper_shared` — the farewell last supper completed.
- `flag_f099_gate_opened` — Rulers of Deities defeated; the countdown to the Ruby Palace Teleport Gate opening begins.

## 8. Sensory Environment & Audio

- Environmental physics and five-senses spec (multi-zone): see [`environment.yaml`](./environment.yaml)
- Town / field / rush music spec: see [`audio.md`](./audio.md)
- Sensory core (original to this project): **wind, bells, stillness**. The outer ring is howling gale and the reverberation of ninety-nine bronze bells; the inner ring is quiet enough to hear your heartbeat — a sound contrast that lets the body understand "the gate is just ahead" before reason does.

## 9. Deepening Spec Index (v2.0 Tier 2 Compatible Expansion) [Original to this project]

The full engine-loadable parameter table is in [`design-spec.yaml`](./design-spec.yaml): map coordinates and travel times, zone tags (safe_zone / field / anti_crystal_zone), quest state machines, NPC five-class mapping and schedule coordinates, rush HP / 16-move frame data, sword-skill frame-data examples, economy faucets/sinks, full-sensory RT60 / friction / scent intensity, music intensity triggers, art scale rules and tech budgets, and acceptance tests. All numbers below are **[original to this project]** calibration values; source tiers as in Section 0.

- **Numeric comparison**: Lv126 HP 26,678 / EXP 922,288; Lv130 HP 27,675 / EXP 977,184; Lv132 HP 28,177 / EXP 1,005,178 (computed from the CORE_MECHANICS_SPEC formulas). The rush's total durability is 11 standard HP bars (standard bar 12,000,000 HP; first four bosses 2 bars each, final boss 3), target duration 55–75 minutes.
- **Map scale**: radius 550 m; arena diameter 120 m, ceiling 36 m (bible minimums 40 m / 18 m); outer corridor width 7.2 m, passage minimum 3.6 m (Switch crossing); door frame 2.3×1.3 m; 1 unit = 1 m. Teleport Gate → Town of Endings about 56 seconds on foot; Farewell Plaza → arena entrance about 3.2 minutes (route table in design-spec).
- **EXP yield quantification [original design, round-3 calibration]**: `EXP_h = REQ_CORE(L) / target_hours` (Lv130: 977,184/2.0 ≈ **488,592 EXP/hour**; Lv132: 1,005,178/2.5 ≈ 402,071/hour). The 99→100 increment is about 3,936,822; one-time yield v3-calibrated to quest chain 970,000 + boss-rush milestone 1,200,000 = 2,170,000 (milestone guarantee within the 25–35% of per-level REQ band, replacing v2's 46%), the remaining ~1,766,822 filled by the Pilgrimage Trial at about 342,000 EXP/hour over ~5.2 hours; rested +50% (cap 1 bar), catch-up +50% (Lv<124.9, catch up only, never overtake). Boss damage is designed as % of player HP (tank/non-tank tables, tankbuster telegraphs ≥1.5 s; see design-spec), never extrapolated as absolute values.
- **Income baseline [original design]**: expected income per floor ≈ inn median price 16,000 × 50 = **800,000 Col per player** (7 nights' lodging ≈14%). Composition: quest rewards 80,000 + boss-rush Col 420,000 + material sales 180,000 + gathering/services 120,000; full-raid repair 240,000 is the 48-player total, not a personal expense.
- **Links above and below**: below, arrivals from Floor 98 and the Cloud-Sail Caravan's final supply team (Floor 98's theme is not defined here); above, the Ruby Palace on Floor 100 — the gate opens about 2 hours after `flag_f099_gate_opened`, and the roster's last page is left blank for Floor 100's co-creation relay. The *Unwritten Roster* Floor 99 farewell-gathering node is unchanged.

## 10. Bible Compliance Table (deepening self-check)

| Basis | This floor's alignment |
|:--- |:--- |
| STRATA_BIBLE | Act X (F096–100), Signature floor, diameter 1.10 km, steel visibility 100%, eternal dawn and ruby afterglow |
| CORE_MECHANICS + progression-curve | Lv126–132 (act band 118–135), boss total durability 11 bars (act band 10–12), 48 players, EXP/HP formula table, STR/AGI with no INT/MP, NPC five classes, zone tags, Ruby-Forged Zenith Alloy / Final Pure Steel |
| CROSS_FLOOR_THREADS | *Unwritten Roster* Floor 99 gathering, Cloud-Sail Caravan supply team, blank roster page relayed to Floor 100 |
| NARRATIVE_CRAFT_STANDARD | Dual-solution quests with costs, world_flags, Sensory Hooks, six-dimension self-evaluation (below) |
| ART_DIRECTION_BIBLE | Japanese semi-realistic PBR, 1 m scale rules, corridors ≥3.6 m, boss room 120 m / 36 m, no pure black/white |
| TECH_STACK manual | Three.js WebGPU+TSL, Rapier3D friction, Tripo3D/Mixamo, 60 fps, draw calls <120, Web Audio HRTF |
| World iron rules | No magic, no bows/crossbows/firearms; steel anchors (steel arches / railings / iron rings); anti-crystal + sealing; Switch windows; instant-kill telegraphs ≥0.8 s |

## 11. Six-Dimension Self-Evaluation (NARRATIVE_CRAFT_STANDARD, out of 100) [Original self-evaluation]

| Dimension | Score | Basis |
|:--- |:--- |:--- |
| Ten-act world fit | 19/20 | Act X parameters fully aligned; Floor 99's canon blank honestly marked via source tiers |
| Five-senses physics | 19/20 | Wind/bells/stillness + RT60/friction/scent/wind-pressure/PBR/Kelvin dual lighting fully quantified; −1 pending on-device calibration |
| Narrative tension & humanity | 19/20 | Letter / last supper / roster triple emotional anchor; every branch carries a cost |
| Interactivity & playability | 15/15 | State machines, 16-move frame data, extended warning, EXP/income quantification, acceptance tests complete; playtest calibration in acceptance_tests |
| Cross-floor foreshadowing & ecology | 14/15 | *Unwritten Roster* gathering, caravan, Floor 100 blank page; no permanent trash-mob ecology, filled by event encounters |
| Zero-filler density | 9/10 | Parameter tables first; prose kept only for emotional scenes |
| **Total** | **95/100** | Six-dimension benchmark, evidence per dimension above; remaining 5 points: canon-blank sourcing ceiling (2), on-device sensory calibration (1), undefined Floor 98 interface (1), emotional-prose density (1) |

## 12. Community Invitation & Courtesy Clause

👋 **Everyone is welcome to contribute ideas!** Although this floor is claimed and curated by @roblox01011, ideas of every kind are welcome in the comments — quests, NPCs, boss mechanics, scenes, music, or numeric calibration. The keeper will integrate contributed ideas into this floor's documents and credit who proposed them, with thanks.

**Courtesy clause**: if anyone else needs this floor, priority goes to them; this submission is offered as ideas for them to draw on and integrate, with attribution appreciated.
