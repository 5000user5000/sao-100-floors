---
floor: 13
name_zh: "第 13 層：熔火荒原與灰窯鎮"
name_en: "Floor 13: Cinder Wastes and Ashkiln"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: false
diameter_km: 8.8
recommended_level: "24-28"
biome: "Volcanic cinder wastes, an ash-kiln town, geothermal vents and a cooling-channel labyrinth"
ai_assisted: true
ai_role: "AI assisted with source-tier research and structured drafting of the map, quests, NPCs, boss, environment and music specs, and with this English translation; original content is annotated in place and submitted for community review"
human_curator: "@roblox01011"
---

# Floor 13: Cinder Wastes and Ashkiln（熔火荒原與灰窯鎮）

> [繁體中文主頁](./README.md) | [Design Spec](./design-spec.yaml) | [Floor Boss](./boss.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md) | [Source Notes & Rumors](./rumors/canon-and-rumors.md)

> Stepping out of the Teleport Gate, the first thing you notice is the smell of sulfur and sun-baked stone, and the soles of your shoes warming faintly through the paving slabs. Beyond the town, the whole waste is like a kiln that never quite went out: dark-red hairline cracks run through the ash-black ground, and in the distance geothermal vents take turns exhaling white steam. The order in which the steam columns rise *is* this floor's map.

> **Courtesy clause:** If anyone else needs this floor, they have priority; treat our version as ideas offered for them to use and integrate, with attribution.「如其他人需要這一層，優先給他們；我們這份當作幫他們提供其他方面的想法，歡迎取用整合並註明出處即可。」
> **Community invitation:** Everyone is welcome to contribute ideas — we will integrate them and credit who made them.「歡迎其他人補充想法，我們會負責整合進去並註明是誰做的。」
> **AI disclosure:** AI-assisted research and drafting, human-curated; original content is annotated in place and never presented as canon.（AI 輔助考據與撰寫、人工把關；原創內容就地標註，絕不冒充原作。）

This floor is a signature-scenery floor of Act II, "Frontier Expansion and High-Altitude Wonders"（邊境開拓與高空奇觀，Act II, F011–F020): one unforgettable landmark — **the entire floor is a breathing kiln**. Subterranean heat rotates among the vents on a cycle of roughly 90 minutes; the brightness of the cracks in the ground, the sequence of the steam columns, and the water level in the cooling channels together tell players which road is passable right now. There is no magic: every wonder comes from the physics of geothermal heat, steam pressure, cooling water, and exposed steel heat pipes, in keeping with the no-magic rule; combat still revolves around Sword Skills, Switch rotation, and the Last Attack (LA) bonus.

## Source Tiers (read this table first)

| Tier | Content | Note |
|:--- |:--- |:--- |
| **Canon-confirmed** | Aincrad's 100 floors, diameters shrinking as you ascend, labyrinth towers and floor bosses, the next floor's Teleport Gate opening after a boss falls; no magic, and the general Sword Skill / Switch / LA rules | This floor adopts only that general framework |
| **Not depicted in canon** | Floor 13's theme, towns, monsters, and floor boss | The main-story novels/anime never depict this floor; *Progressive*, which retells the climb floor by floor, is still on much lower floors (around Floor 8) and has not reached Floor 13. See [`rumors/canon-and-rumors.md`](./rumors/canon-and-rumors.md) for the research details |
| **Game version (non-canon)** | *Integral Factor*'s 13F is volcano-themed; field areas Drifting Wastes / Distant Wastes; dungeon Scorched Rock Grotto (boss: Flame Lizard Warrior); floor boss Alaz the Blaze Shooter; enemies weak to Strike and Water | This floor takes "volcano theme + boss name" as adaptation anchors; the weaknesses are translated into physical solutions (strike to crack armor, cooling water to quench) rather than written up as canon elemental magic |
| **Original to this project** | Ashkiln and all settlements, the geothermal cycle mechanic, all NPCs/quests/ecology details, the boss's moves and LA reward, prices and numbers | All annotated in place; never to be cited back as evidence of canon |

> In one line: **canon never wrote Floor 13; the game version supplied the volcano and the boss's name; everything else is original to this project.**

## 1. Spatial Structure & Map Topology

Diameter 8.8 km (as fixed in the INDEX). Recommended level Lv.24–28, floor boss 4 HP bars, raid size 24–36, inn baseline about 240 Col/night — all aligned with the Act II progression curve (Lv.21–35, boss 4–5 bars, inns 180–380 Col). The material ladder uses only existing Act II items: wind-eroded fine steel（風蝕精鋼）, high-altitude crystal sand (glass sand sifted from the ash)（高空水晶砂）, and swamp tough leather (imported material for heat-proof gloves and waterskins)（沼澤韌革）.

- **Main town: Ashkiln（灰窯鎮）** — built on a basalt terrace where the cooling channels converge; every roof is laid with ash-white ceramic tile to reflect radiant heat, streets follow the channels, and there is always the sound of water under the bridges. Beside the Teleport Gate plaza stands the "temperature pillar"（測溫柱）: its scale markings change color with the geothermal cycle, and townsfolk check the pillar before they check the sky. The inn, the forge (which borrows geothermal afterheat for tempering and does not claim to be any canon-famous shop), and the information stall (selling vent-rotation tables) cluster around the plaza.
- **Satellite settlement 1: Ash-Sifting Village（篩灰村）** (about 2.2 km southwest) — a gathering village sifting high-altitude crystal sand and wind-eroded fine-steel fragments at the edge of the ash plain; a row of heat-proof tough-leather gloves hangs at the village entrance, and it is the cheapest supply point on the floor.
- **Satellite settlement 2: Cooling Station（冷卻站）** (about 2.6 km northeast) — an outpost settlement guarding the channel sluice gates, and the clearing groups' restock point before entering the labyrinth; the sluice settings decide whether the labyrinth's lower levels are passable.
- **Field areas**
- **Drifting Wastes（漂移荒原，game-version place name, adapted)**: the central ash plain, where wind piles the loose ash into migrating ash dunes — yesterday's signpost may be half-buried today; ground whose cracks have lit up deals continuous heat damage, so you must detour or wait for the cycle to turn.
- **Distant Wastes（遠荒原，game-version place name, adapted)**: the outer-ring lava terraces, dense with vents and home to the highest-level monsters; rich veins of wind-eroded fine steel are here, and the standard gathering-party formation is two digging, one watching the steam-column sequence.
- **Scorched Rock Grotto（焦岩洞窟，game-version place name, adapted)**: a field dungeon whose depths are held by the elite monster "Flame Lizard Warrior"（焰蜥戰士，game-version name adapted; its moves are original to this project), which drops a spare gear for the cooling sluice.
- **Steel visual anchor (steel visibility ≈20%)**: at the bottom of the rift in the center of the wastes, a row of giant riveted heat pipes and support trusses pierces the whole floor, and the geothermal heat surges up along that steelwork — the first time players see with their own eyes that "this mountain was built." The outer guardrail is visible at the far edge of the Distant Wastes.
- **Labyrinth: the Cooling-Channel Tower（冷卻水道塔）** (about 3.4 km due east) — the lower half of the labyrinth tower is channels and sluice mechanisms: the party must open and close three cooling sluices in the order of the vent rotation to cool overheated corridors before passing; corridor widths leave room for multi-player Switch crossing. The top floor is the boss room, which contains two cooling-water troughs that are part of the fight mechanic (see [`boss.md`](./boss.md)).
- **Hidden area: the Kiln-Heart Layer（窯心夾層）** — a heat-pipe maintenance layer that only cools to passable temperatures during the geothermal cycle's "silent period" (about 8 minutes); its walls bear builders' chisel marks and an unfinished forging inscription pointing to Floor 14 (a cross-floor seed; see the quest "The Next Line of the Inscription"〈銘文的下一行〉).

```text
[Ash-Sifting Village] --(Ash-Plain Path)--> [Ashkiln · Teleport Gate] --(Drifting Wastes)--> [Cooling Station] --> [Cooling-Channel Tower · Labyrinth] --> [Boss Room]
| |
+--(Rift Boardwalk)--> [Scorched Rock Grotto] +--(Silent Period)--> [Kiln-Heart Layer (hidden)]
[Distant Wastes: outer-ring lava terraces encircling the floor; rich wind-eroded fine-steel veins]
```

## 2. Core Story & Events

- **Clearing main line "Let the Kiln Catch Its Breath"〈等窯喘一口氣〉**: when the clearing groups arrive, one cooling-channel sluice is jammed shut and the labyrinth's lower levels are too hot to enter. Beta-test intel only said "wait for the vents to stop," but in the release version the vents never stop — they rotate. The party must read the rotation order and repair the sluice during the silent period. The core challenge is timing and division of labor, not stat-crushing; this is exactly Act II's emotional axis: "the urge to explore beats fear, and surveyors and information brokers rise."
- **Representative side quests** (see `quests/`):
- "Night Watchman of the Cooling Channels"〈冷卻水道守夜人〉 — the dilemma of whether the sluice should be repaired or dismantled.
- "A Letter in the Ash"〈灰裡的信〉 — a caravan letter buried by drifting ash, and a missing escort.
- "The Kiln Fire Must Not Go Out"〈窯火不熄〉 — the Cloudsail Caravan's heat-proof supplies and a dispute over prices (cross-floor trade-route relay).
- "The Next Line of the Inscription"〈銘文的下一行〉 — the Kiln-Heart Layer inscription pointing to Floor 14's "Wind-Cutter" legend (cross-floor seed relay).

## 3. Key Figures & NPCs

All original to this project; see `npcs/`: temperature-reader Old Kiln（測溫師・老窯，a system NPC), smith player Grey Feather（鍛造玩家・灰羽）, information broker Sanqi（情報商・三汽）, and gathering escort Ashuo of the Ash-Sifters（採集護衛・篩灰的阿朔）.

## 4. Monster Ecology & Floor Boss

Food chain: ash-plain rats (Lv.24, gnawing heat-tolerant grass seeds) → scorched-rock lizards (Lv.26, ambushing rat packs and gatherers) → Flame Lizard Warrior (Lv.28 elite, deep in the Scorched Rock Grotto). The non-hostile "steam birds" take off en masse just before a vent erupts — a living signal by which players read the cycle.

Floor boss: **Alaz the Blaze Shooter（熔渣射手・阿拉茲）** — the name and volcano theme come from the game version, *Integral Factor* 13F (non-canon); its appearance, moves, phases, and LA reward are all adaptations, detailed in [`boss.md`](./boss.md). A boss that spits slag from range forces clearing groups to learn "use the cooling troughs and Switch to drag a ranged monster into melee rhythm" — a positioning test rarely seen this early.

> ⚠️ **LA disclosure (kept in line with the deepening version):** the current Last Attack bonus, the slag longbow "Kiln Fire"（熔渣長弓「窯火」）, conflicts with this project's no-bows rule. This was disclosed honestly in the deepening PR, with a proposed Tier 2 correction to a throwing-blade-type weapon, pending maintainer confirmation; the name has **not** been unilaterally changed or finalized here.

## 5. Sensory Environment & Music

- Environment physics and five-senses specs: see [`environment.yaml`](./environment.yaml)
- Town / field / labyrinth / boss music specs: see [`audio.md`](./audio.md)
- Research notes and rumors: see [`rumors/canon-and-rumors.md`](./rumors/canon-and-rumors.md)

## 6. Story Links to the Floors Above and Below [original linking design]

> For an original floor, the story lines of the floors above and below were confirmed before writing (research date: 2026-12-13). "Known setting" below cites its source; the linking itself is original to this project, does not rewrite the lower floor's existing content, and does not pre-write the upper floor.

### Floor 12 → This Floor (carrying forward)
- **Known setting (source: INDEX + merged `floors/floor-012/`, claim proposal Issue #33, floor keeper @p2586033)**: Floor 12, "Organ Canyon and Windperch Town"（風琴峽谷與風棲鎮）, reads the road by the low/high/middle three tones of its three-pattern pillars; main line "Play the Road Once Through"〈把路吹一遍〉, side quest "A Note Missing"〈少了一個音〉 (World Flag: `flag_f012_middle_pipe_open`); after the floor boss, the Returning-Wind Giant Falcon（迴風巨隼）, falls at Broken-Wing Terrace（折翼坪）, the east stair opens and unlocks Floor 13's Teleport Gate; wind-eroded fine steel can be gathered in the field, and surveyor Reida（蕾妲）and delivery apprentice Miko（米珂）are its representative figures.
- **How this floor carries it forward [original to this project]**:
  - **Ability curve**: Floor 12 teaches "read the road by sound / by flags"; this floor upgrades it to "read the time by steam-column order / crack brightness" — the same Act II surveying wisdom, with wind swapped for heat. Players who completed "A Note Missing" (`flag_f012_middle_pipe_open`) will hear someone humming those three notes beside the temperature pillar in this floor's opening, as an echo Easter egg that does not affect progress.
  - **People and trade routes**: Grey Feather's earring comes from feathers after the giant-falcon battle, Sanqi inherits Reida's ethic of "information comes with a way out," and Ashuo's ash-reading carries on Floor 12's reading of grass-tips to judge beast packs; Windperch Town flour/silver-ears and wind-eroded fine steel flow into Ashkiln by caravan, forming the supply backdrop of "The Kiln Fire Must Not Go Out."
  - **Entrance narrative**: players step in from Broken-Wing Terrace's east stair; the wind closes behind them and the smell of sulfur meets them head-on — walking out of "the floor of wind" into "the floor of the kiln."

### This Floor → Floor 14 (seeding)
- **Known setting (source: INDEX + `lore/CROSS_FLOOR_THREADS.md`, verified 2026-12-13)**: in the INDEX, Floor 14 is in the "free creation zone," ✨ fully original, 8.7 km, ⬜ unclaimed, and a public search found no claim-Issue theme; cross-floor thread one, *The Nameless Master Smith's Five Prototype Swords*《無名鍛造大師的五把試作劍》, suggests F014 as "the first blade, Wind-Cutter（風切）, hidden in a high-altitude cliff forge ruin."
- **How this floor seeds it [original to this project]**:
  - "The Next Line of the Inscription" leaves a half-line inscription in the Kiln-Heart Layer pointing to "Wind-Cutter" with an upward arrow (World Flags: `flag_f013_inscription_read`, `flag_f013_kiln_layer_visited`) — direction only, no sword, no pre-written acquisition method, left to Floor 14's keeper.
  - The escort and letter in "A Letter in the Ash" are headed toward Floor 14 (`flag_f013_letter_delivered` / `flag_f013_escort_found`), leaving the upper floor a relay hook: "did the letter arrive on time?"
  - Grey Feather and Sanqi say outright that they "won't steal the floor above's legend," leaving the forging legend's stage entirely to F014.

### Cross-Floor Threads & World Flags at a Glance
| Item | Source | Use on this floor [original to this project] |
| :--- | :--- | :--- |
| `flag_f012_middle_pipe_open` | Merged `floors/floor-012/quests/quest-missing-note.md` | Opening three-note echo Easter egg |
| Thread one, *The Nameless Master Smith's Five Prototype Swords*, F014 Wind-Cutter | `lore/CROSS_FLOOR_THREADS.md` | Half-line inscription pointing onward, not pre-written |
| Thread two, *The Cloudsail Caravan*《雲帆商隊》 | `lore/CROSS_FLOOR_THREADS.md` (existing nodes F008 / F022, etc.) | Trade-route relay in "A Letter in the Ash" and "The Kiln Fire Must Not Go Out" |
| This floor's flags | This floor's quest files | `flag_f013_sluice_repaired` / `flag_f013_sluice_bypassed`, `flag_f013_letter_delivered`, `flag_f013_supply_fair_price`, `flag_f013_inscription_read`, etc., for the upper floor to reference |

## Deepening Spec Index (Tier 2, engine-loadable)

- `design-spec.yaml`: tech section (Three.js WebGPU+TSL/Rapier3D/Tripo3D), computed EXP/HP values, boss damage as %HP, income and base_col, zone tags/anti_crystal, world_flags
- `data/frame-data.json`: frame data for the boss's five moves + recommended Sword Skills (pre_motion_ms/post_motion_delay_ms in milliseconds, damage_mult, hitstop, Switch windows; player Sword Skill IDs are `skill-f013-<slug>`) [original to this project]
- `deepening-modules.md`: quest state machines / costly branches, the five NPC types + package_stack + three-level knowledge, spatial-map scale rules, music state triggers
- `bible-compliance-and-self-score.md`: design-bible item-by-item comparison table + NARRATIVE six-dimension self-score 95/100
- `environment.yaml`: indentation repaired, 7 sub_zones added

## AI Collaboration Disclosure

This floor was researched and structured with AI assistance (`ai_assisted: true`), including this English translation; original content is annotated in place and game-version sources are tiered and marked non-canon. Submitted for community review — proofreading and rewrites welcome. No official ripped assets, no infringing audio/images.
