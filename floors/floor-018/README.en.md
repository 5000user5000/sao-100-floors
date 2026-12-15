---
floor: 18
name_zh: "第 18 層：絆索濕原與結繩驛鎮"
name_en: "Floor 18: Snaremarsh & Knotford"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: false
diameter_km: 8.3
recommended_level: "29-32"
biome: "Shallow marsh, floating grass mats, rope bridges and knot-marked hunting paths"
ai_assisted: true
ai_role: "AI-assisted original expansion of the whole floor (map, story, NPCs, ecology, boss, environment and music specs), integrated after the floor keeper confirmed the direction; original content is annotated in place; this English edition is an AI translation of the Chinese README"
human_curator: "@roblox01011"
---

# Floor 18: Snaremarsh & Knotford (English Edition)

> [繁體中文主頁](./README.md) | [Design Spec](./design-spec.yaml) | [Floor Boss](./boss.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md) | [Source Notes & Rumors](./rumors/canon-and-rumors.md)

> Step out of the Teleport Gate and the ground sinks half an inch underfoot. It is not mud — it is grass: the whole meadow floats on shallow water like a carpet that was never tied down. When the wind blows, the knots on a thousand wooden posts in the distance sway at once, the small bells on the ropes chiming faintly; townsfolk need only a glance to know which path is still passable today, and which path's rope has been tampered with.

## 0. Source Layers (Canon Tiering)（考據分層）

- **Original-work layer**: Floor 18 is marked ✨ free-original in the INDEX, with a diameter of 8.3 km; the original work does not depict this floor's terrain, town, or NPCs, but the known floor boss name is **The Dire Tusk（ザ・ダイアータスク）** (the SAO Wiki list of known floor bosses includes Floor 18). This floor adopts that name as its only original-work anchor; its appearance, mechanics, and drops are all **[Original to this project]**. The Chinese epithet 「兇牙獸」 is this project's translated name, not an official translation.
- **Game layer**: *Integral Factor*'s floor-guide list jumps from Floor 17 to Floor 19, with no Floor 18 entry to be found; this floor borrows nothing from that game, and if material from another version is found in the future it must be annotated as a separate layer and must not be back-filled as original-work canon.
- **Original-to-this-project layer**: every place name, personal name, monster, quest, mechanism, and the boss in this file and its directory are [Original to this project], designed according to Act II (F011–F020, "Frontier Expansion and High-Altitude Wonders" 邊境開拓與高空奇觀), the progression curve (Lv.29–32, boss 5 HP bars, inns 180–380 Col, high-carbon steel / canyon fine steel 高碳鋼／峽谷精鋼, wind-eroded fine steel / swamp tough leather / high-altitude crystal sand 風蝕精鋼／沼澤韌革／高空水晶砂), and the no-magic iron rule. Every wonder is explained only through acoustics, buoyancy, rope tension, and mechanisms.

## 0.1 Links to the Floors Above and Below (Carrying Floor 17, Seeding Floor 19)（上下層銜接，承 17 啟 19）

- **Carrying Floor 17**: after Floor 17, "Molten-Tide Forest and Echo Relay Station"（熔潮林與回音驛站）, has its boss defeated, `flag_f017_echo_ledger_to_f018` is written, and the survey team comes up to this floor carrying the echo ledger, the ash-fertilizer and seedling list, and records of the Molten-Tide Forest's beast trails and trap materials. This floor reads that flag directly: the echo ledger is used to calibrate Piling Camp's hollow-ground readings, the ash fertilizer / seedlings are transshipped on this floor by the Cloud-Sail Caravan（雲帆商隊）, and the trap-material records are cross-checked against this floor's reversed-knot traps. On Floor 17 you listened to basalt tubes to judge geothermal heat; Floor 18 brings the same skill down to the ground — knock a post to hear hollowness, listen to rope bells to judge tension. If the player has not triggered that flag, the relay town still functions, but reading accuracy and caravan schedules are worse; progression is never hard-locked.
- **Seeding Floor 19**: Floor 19 has been claimed by someone else (Issue #12, theme "Goblin Nest and Trap Forest" 哥布林巢穴與陷阱森林）. This floor does not write Floor 19's content and does not set canon for its keeper; it only plants prerequisites that keeper may draw on: the "knot language" players learn here and the warning sign of "traps refitted in reverse" (`flag_f018_trap_knot_language_learned`, `flag_f018_reversed_trap_warning`). Floor 19's keeper is free to decide whether the goblin traps adopt or invert this language.
- **Cross-floor long thread**: this connects to Thread Two of `CROSS_FLOOR_THREADS`, the "Cloud-Sail Caravan"（雲帆商隊） — this floor is the lower-floor trade route's relay station for flax rope, swamp tough leather, and marsh herbs, and caravan escort commissions here are bound to trap-reading; upward, it can connect to F022's timber / freshwater-fish supply line.

## 1. Spatial Structure & Map Topology（空間結構與地圖拓撲）

- **Main town: Knotford（結繩驛鎮）**: built on the only large patch of solid ground at the marsh's center, the town area is about 850 m across. Streets are zoned by knot posts: three-knot posts mark the commercial street, two-knot posts the inn district, one-knot posts the workshops; outsiders who cannot read the knots will walk in circles even trying to find an inn — that is this floor's first lesson. An inn room is 280 Col a night (rooms against the rope-bell wall are 340 Col; at night you can hear the wind direction of the whole town).
- **Satellite settlement 1: Piling Camp（聽樁營）**: about 2.1 km to the northeast, a wooden-post camp for survey couriers and hunting-path guides; the post tops are tied with test-sound ropes at different tensions, and the knocking sound tells whether the ground underfoot is solid earth, hollow grass mat, or deep water.
- **Satellite settlement 2: Flaxmere（麻繩村）**: about 2.7 km to the southwest, a production site for flax and marsh fiber; villagers ret flax in the shallow water, and a hundred sample ropes tied in different knots hang drying at the village entrance. It is the Cloud-Sail Caravan's rope supply station.
- **Field: Snaremarsh（絆索濕原）**: floating grass mats cover shallow water and peat, and the only safe routes are the hunting paths marked with wooden posts and tied knots. Leaving the path means more than sinking into mud: snares, hanging nets, and pit traps left by beasts and old hunters lie all through the grass mats. Triggering one mostly means binding / hanging upside down / an alarm bell (not instant death) — but being left hanging while monsters are hunting is another matter. The reading rules: knot orientation, bell pitch, the rebound sound of the grass mat — all physical clues, no magic.
- **Labyrinth zone: Thousand-Knot Tower（千結塔， about 3.0 km to the east)**: the labyrinth tower's outer wall is wrapped in a giant counterweight rope net, and the tower gate is controlled by three sets of tension ropes; following the knot language, the corresponding rope sets must be slackened / tightened in sequence. The wrong order only locks the gate tighter (retryable, not lethal). The tower's midsection exposes riveted steel columns and steel railings along its outer edge, the anchor for this floor's roughly 20% steel visibility; from the marsh's edge you can see the shadow of the floor above's underside and the sea of clouds below.
- **Hidden area: Sunken-Bell Waterway（沉鈴水道）**: an old drainage channel beneath the grass mats, whose entrance is exposed only at the lowest water level; inside are the builders' calibration marks for the rope net and deposits of high-altitude crystal sand. You must leave before the water rises again.

```text
[Flaxmere] --(knot-marked hunting path)--> [Knotford] --(Piling Avenue)--> [Piling Camp] --> [Thousand-Knot Tower / Labyrinth] --> [Boss Room]
(SW 2.7 km)                                 |                                  (NE 2.1 km)       (E 3.0 km)
                                            +--(grass-mat trail)--> [Snaremarsh] --(low water)--> [Sunken-Bell Waterway]
```

## 2. Core Story & Events（核心劇本與事件）

- **Clearing main line, "Someone Tampered with the Ropes"（《繩子被人動過》）**: when the clearing groups arrive, the hunting-path markers begin to go wrong — the knots are tied correctly, but the tension is not, and parties are led toward pit traps and hanging nets. It advances in three stages: **Reading the Chart**（聽圖） (cross-check Floor 17's echo survey chart against Piling Camp's field measurements and learn to knock posts to judge hollowness); **Checking the Knots**（查結） (trace the altered markers and discover that the re-tying technique is not a human hunter's habit — every rope tail points the wrong way, as if left by something that "learned the knots but not the rules," planting the warning for Floor 19's trap forest without revealing it here); **Opening the Tower**（開塔） (untie the Thousand-Knot Tower's three tension-rope sets according to the knot language, defending the rope sets en route from being bitten through by marsh beast packs).
- **Representative side quests**: see the four files in `quests/` — "The Echo Chart and the Hollow Ground"（《回音圖與空心地》， carrying Floor 17; [`quest-echo-chart.md`](./quests/quest-echo-chart.md)), "The Caravan's Ropes"（《商隊的繩子》， Cloud-Sail Caravan; [`quest-caravan-knots.md`](./quests/quest-caravan-knots.md)), "The Reversed-Knot Trap"（《反結的陷阱》， seeding Floor 19; [`quest-reversed-knot.md`](./quests/quest-reversed-knot.md)), and "The Lost Bell Flock"（《走失的鈴鐺群》， life skill; [`quest-lost-bells.md`](./quests/quest-lost-bells.md)).

## 3. Key Figures & NPCs（關鍵人物與 NPC）

See the four files in `npcs/`: the survey courier（測繪信使； [`npc-echo-courier.md`](./npcs/npc-echo-courier.md)), the knot smith（結繩工匠； [`npc-knot-smith.md`](./npcs/npc-knot-smith.md)), the Cloud-Sail Caravan leader（雲帆商隊領隊； [`npc-caravan-leader.md`](./npcs/npc-caravan-leader.md)), and the old hunting-path tracker（獵徑老獵人； [`npc-old-tracker.md`](./npcs/npc-old-tracker.md)).

## 4. Monster Ecology & Floor Boss（怪物生態與守層 Boss）

- **Marsh Hopping Rat（濕原跳鼠， Lv.29)**: burrows beneath the grass mats and uses bell vibrations to avoid enemies; drops marsh fiber（濕原纖維）.
- **Snare Badger（絆索伏獾， Lv.30)**: drags old snares around to shift their trigger points, and is part of the truth behind the "markers going wrong"; drops swamp tough leather（沼澤韌革）.
- **Hanging-Net Spider（吊網蛛， Lv.30–31)**: webs between rope bridges and wooden posts and pounces when prey is hoisted up; drops spider-silk rope core（蛛絲繩芯）.
- **Deepwater Alligator Turtle（深水鱷龜， Lv.31, elite)**: holds the Sunken-Bell Waterway and the deep-water belt before the tower, old rope netting snagged on its shell; drops wind-eroded fine steel fragments（風蝕精鋼碎片）.
- **Floor boss**: **The Dire Tusk（兇牙獸）** — the name is a known boss from the original work; its appearance and mechanics are **[Original to this project]**: a giant tusked beast holding the Thousand-Knot Tower, where the core of the fight is baiting it into charging the rope net's anchor posts so the tension backlash binds its tusks. 5 HP bars, 36 players recommended; see [`boss.md`](./boss.md).

## 5. Full-Sensory Environment & Music（全感官環境與音樂）

- Environment spec: see [`environment.yaml`](./environment.yaml)
- Music spec: see [`audio.md`](./audio.md)
- Rumors and source notes: see [`rumors/canon-and-rumors.md`](./rumors/canon-and-rumors.md)

## Deepening v2 Compliance Cross-Check (Tier 2 Compatible Expansion)（深化 v2 合規對照）[Original to this project]

- **Source correction**: the floor boss name The Dire Tusk is the original work's Floor 18 boss anchor; the giant-boar form and the chain-restraint → breaking free into a sweep depicted in *Ordinal Scale* are a canon-extension anchor, and the boss's three phases are restored accordingly (restrained charge / chain sweep / severed-chain enrage 拘束衝撞／鎖鏈橫掃／斬斷狂怒）; the numbers and the rest of the ecology are annotated as original. No LA drop could be found in the original work, so this floor's LA is marked original.
- **Seven modules**: story & quests (quest state machines) / NPC personas (daily_routine package_stack + three-tier knowledge) / boss ecology (three chain phases) / no-magic Sword Skills (frame-data JSON) / spatial map (zone tags) / full-sensory environment (environment.yaml) / music & soundscape (existing audio IDs); the engine specs are consolidated in `design-spec.yaml` (tech: Three.js WebGPU+TSL / Rapier3D / Tripo3D).
- **Unified spec** (reference-pack-3): income ≈ inn median 280×50 ≈ 14,000 Col, base_col(18) ≈ 54, the boss-damage %HP parameter block, level bands overlapping Floors 17/19, and the EXP/HP formula cross-check (Lv29–32) are all in design-spec.yaml.
- **Art scale rules**: boss room 44 m / ceiling height 19 m, corridors ≥3.6 m, door frames 2.3×1.3 m, PBR with no pure black or white, color temperatures 5600K / 2700K.
- **Six-dimension self-evaluation**: ten-act fit 18/20, five senses 18/20, tension 17/20, interactivity 14/15, cross-floor links 14/15, zero filler 9/10, for a total of **90/100** (the deepening target of 95+ will be re-evaluated after the main-line long story is completed; no score inflation).

## 6. Community Invitation & Courtesy Clause

👋 **Everyone is welcome to contribute ideas!** 歡迎其他人補充想法，我們會負責整合進去並註明是誰做的。 Although this floor is claimed and curated by @roblox01011, ideas of every kind are welcome in the comments — quests, NPCs, boss mechanics, scenes, music, or numeric calibration. The keeper will integrate contributed ideas into this floor's documents and credit who proposed them, with thanks.

**Courtesy clause**: 如其他人需要這一層，優先給他們；我們這份當作幫他們提供其他方面的想法，歡迎取用整合並註明出處即可。 If anyone else needs this floor, priority goes to them; this submission is offered as ideas for them to draw on and integrate, with attribution appreciated.
