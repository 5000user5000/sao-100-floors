---
floor: 30
name_en: "Floor 30: Tricampana & The Thirty Rain Bells"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: false
diameter_km: 7.1
recommended_level: "42-48"
ai_assisted: true
ai_role: "AI-assisted original expansion with source-tier labeling; original content marked in-file"
human_curator: "@roblox01011"
---

# Floor 30: Tricampana & The Thirty Rain Bells

> Stepping out of the teleport gate, rain slants across the dark-green conifer canopy. Stone channels gather rainwater terrace by terrace, and thirty rain bells ring in turn — low bells report water levels, high bells report parties. When the rain is densest, the whole post town seems to count time for those who have not yet returned.

## 0. Source Layers

| Layer | Used here | Boundary |
| :--- | :--- | :--- |
| **Canon / Progressive** | Floor 30's town, terrain, NPCs and boss are not depicted in canon; SAO Wiki Aincrad/Boss lists have no Floor 30 entry. Only the general rule is adopted: every tenth floor's boss is second in strength only to quarter floors (25/50/75). | No place, monster or boss is presented as canon. |
| **Integral Factor (non-canon game)** | 30F is unreleased / No ETA; no usable 30F town or boss found. | No game setting invented; label separately if released later. |
| **This project's original work** | Tricampana, the Thirty Rain Bells, rain terraces, drainage bell-tower labyrinth, the Warden, all NPCs/quests/monsters/numbers are **original to this project**. | Verifiable sources prevail on conflict. |

Sources: https://swordartonline.fandom.com/wiki/Aincrad , https://swordartonline.fandom.com/wiki/Boss , https://saointegralfactor.fandom.com/wiki/Floor_Guides . See [`rumors/source-notes-and-rumors.md`](./rumors/source-notes-and-rumors.md).

## 0.1 Cross-Floor Links

- **From Floor 29**: interface flag `flag_f029_unfinished_route_to_f030` only means "the unfinished route's token/report reaches Floor 30"; this floor does not define Floor 29.
- **To Floor 31**: Floor 31 was merged by community keeper @james941022 as 「界碑深林與墨線驛市」 (PR #164). Flag `flag_f030_bell_ledger_to_f031` leaves the bell ledger, the "unstruck thirty-first toll" and a floral-scent rumor; Integral Factor blossom content is non-canon. Whether to relay is @james941022's decision; reuse with credit welcome.
- **Courtesy clause / 禮讓條款**: 如其他人需要這一層，優先給他們；我們這份當作幫他們提供其他方面的想法，歡迎取用整合並註明出處即可。 (If anyone else needs this floor, they have priority; treat this as ideas offered for them to use and integrate with credit.)
- **Community invitation / 社群邀請**: 歡迎其他人補充想法，我們會負責整合進去並註明是誰做的。 (Ideas welcome; we integrate them and credit contributors.)

## 1. Space & Topology (all original)

- **Main town: Tricampana （聽雨驛特里鐘）** — stone post town amid rain terraces; thirty rain bells measure wind, rain, labyrinth water level and party check-ins. Inn 350–650 Col/night (project currency spelling; canon "Cor" is a translation difference).
- **Silver-sand village**: washing settlement by the lakebed silver-sand pool.
- **Blackrock drainage post**: craftsmen's post at the drainage gorge; caravan rain-gear exchange.
- **Field**: conifer forest and rain terraces; stone channels double as water-level/retreat gauges.
- **Labyrinth**: drainage bell-tower (~100 m); water level, bell hammers, ropes and counterweights gate the paths; boss room on top. Steel visibility ~25%.
- **Hidden**: thirtieth-bell maintenance crawlspace, opens at lowest water after full calibration.

## 2. Story & Quests (original)

Main arc **"Those Who Haven't Reported Back"**: Act III finale in the shadow of Floor 25. The weather bells become a check-in system — one toll departing, two arriving, three retreating, one left unstruck for the missing. Stages: calibrate, listen, report. Side quests: *Token of the Unfinished Route*, *Rain Gear & Blackrock Iron*, *The Unstruck Thirty-First Toll*, *Silver-Sand Pool & the Wolf King's Fang* — see `quests/` (flag_rules state machines included in v2).

## 3. NPCs (original, see `npcs/`)

Mira Rainlistener (bell keeper), Simon the rain merchant, Bruno Blackrock (drainage smith), Ela the solo registrar — persona cards with package_stack, three-tier knowledge, daily routines and boundaries. Same-name NPCs on other floors are different people.

## 4. Monsters & Boss (original)

Rain-needle squirrels (Lv.42), blackrock drainage crabs (Lv.44), silver-sand eels (Lv.45), conifer wolves and wolf king (Lv.46–48 elite). Boss: **The Thirty-Bell Warden （三十鐘守衛・卡里翁）**, 6 HP bars, 36-player raid recommended; physical sound waves, bell hammers, rain chains and pooled water — no magic. See [`boss.md`](./boss.md).

## 5. Systems Alignment

Act III (F021–F030) finale; diameter 7.1 km; steel visibility ~25%; recommended level 42–48; boss 6 bars (Act III band 5–6, upper end per tenth-floor rule); raid 36. Materials: blackrock steel / silver-vein alloy. No magic. Boss room is **not** anti-crystal and not sealed — retreat and crystals allowed (anti-crystal begins at Floor 74). Next-floor gate opens ~2 hours after the boss falls or on touch; Tricampana has a teleport gate.

## 6. World Flags

- `flag_f029_unfinished_route_to_f030` — Floor 29 token arrives.
- `flag_f030_thirty_bells_calibrated` — thirty bells calibrated.
- `flag_f030_bell_ledger_to_f031` — ledger and unstruck toll point to Floor 31 without defining it.

## 7. Sensory Environment & Music

[`environment.yaml`](./environment.yaml) · [`audio.md`](./audio.md) — core senses (original): **rain, bells, conifers, blackrock water**.

## 8. Tech Spec (original)

Three.js WebGPU + TSL rendering (instanced conifers/channels, one bell model with material variants, rain refraction shader, planar water reflection); Rapier3D physics (bell tongues, counterweights, rain chains, gates; water as trigger heights + drag); Tripo3D only for original concept assistance with manifest registration; draw-call budgets town ≤180 / field ≤240 / boss ≤120. Structured data (design-spec.yaml, sword-skills.json, NPC persona, flags) is engine-loadable.

## 9. Six-Dimension Self-Review (v2, original self-assessment)

Act positioning 19/20 · Sensory environment 19/20 · Story tension 19/20 · Interaction 14/15 · Cross-floor links 14/15 · Zero padding 10/10 — **total 95/100** (self-review only, not a maintainer score).

## 10. EXP/HP, NPC Classes, Art Scale, Economy (project curves, not canon formulas)

EXP/HP per repo `systems/CORE_MECHANICS_SPEC.md`: Lv42 HP 7,630 · Lv45 HP 8,236 · Lv48 HP 8,848. NPC five classes mapped (guards and AI partners are project expansions, not canon). Art scale: corridors ≥3.6 m, boss room Ø~44 m; PBR roughness/metalness bands and color temperatures (noon 5,600K, rain overcast 6,000–6,500K, dusk 2,900K, inn 2,700K, forge 1,800K) in the Chinese README. Economy: inn median 500 Col, expected income ≈ median ×50 ≈ 25,000 Col, faucet/sink 1.05–1.15, `base_col(floor)=30×1.035^(floor-1)`. Boss damage as %HP (Lv45 baseline) in `boss.md`.

## 11. Bible Compliance (v2)

No magic (sound = physical vibration, lightning = weather conduction with telegraphs) · no bows/crossbows/firearms (throwing blades only) · not anti-crystal · boss phases 100–60/60–25/25–0 with %HP block · original content labeled in-file · unified economy · NPC five classes · cross-floor flags only · demo reuses shared modules with zero duplicate binaries.

## Playable Demo (original)

- 🎮 [Floor 30 3D explorable world](../../docs/demos/floor-030/) — Tricampana, rain terraces, silver-sand pool, drainage gorge and labyrinth entrance; 4 original NPCs, calibration/report quest chain, real-time monster combat.
- 👹 [Thirty-Bell Warden boss hall](../../docs/demos/floor-030/boss.html) — 6 HP bars, crystals allowed, water/bell mechanics, Switch, LA "Bell of the Thirtieth Toll" (original). Shared link-start-login + aincrad-lighting + sao-vfx; zero duplicate binaries (floor-001 CC0 assets referenced).
