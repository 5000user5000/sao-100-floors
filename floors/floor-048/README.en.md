---
floor: 48
name_zh: "第 48 層：琳達斯——水車與工匠之街"
name_en: "Floor 48: Lindarth, Town of Waterwheels and Artisans"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: true
diameter_km: 5.3
recommended_level: "62-66"
biome: "Canal-and-waterwheel town, support-class shopping streets, gentle grassy hills, and a sluice labyrinth tower"
ai_assisted: true
ai_role: "AI assisted with the complete-floor expansion per original-work research and project norms (map topology, quests, NPCs, ecology, boss, environment and music specs), pending human floor-keeper review; original content is annotated throughout; this English edition is an AI translation of the Chinese README"
human_curator: "@roblox01011"
---

# Floor 48: Lindarth, Town of Waterwheels and Artisans (English Edition)

> [繁體中文主頁](./README.md) | [Design Spec](./design-spec.yaml) | [Floor Boss](./boss.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md) | [Source Notes & Rumors](./rumors/rumor-lindarth-research-and-lore.md)

> Stepping out of the Teleport Gate, the first thing you hear is not voices but water — the canal flowing slowly under the stone bridges, waterwheels along its banks creaking at their own rhythms, and hammering, looms, and grindstones carried on the sound of water, layer upon layer. Underfoot are cobblestones rounded by the years; in the air, river water, charcoal, and fresh-baked bread. This does not feel like the front line; it feels like a town where people actually live their lives — and that is what makes Lindarth most precious, and most fragile.

## 0. Source Layers (Canon / Game / Original)

> This floor is a ⭐ canon anchor. The three source layers below are strictly separated; anything unmarked must not be treated as original-work setting. Where the original work depicts nothing, this document plainly writes "not depicted in the original work" and never fills research gaps with imagination.

| Item | Original-work canon (novel / anime) | Non-canon game material | Original to this project |
|:--- |:--- |:--- |:--- |
| Main town | Lindarth (リンダース), Floor 48's main settlement; known for its canal, waterwheels, and support-class shops; medieval village-town style, cobblestone lanes, large trees, grassy courtyards, thatch/terracotta roofs, gently curved town wall | *Integral Factor*: a small settlement plus a small river, split into town / field / dungeon zones | Intra-town district details, the sluice scheduling system, satellite settlements |
| Lisbeth's Smith Shop | South district, with one waterwheel; a terrace and rocking chair in front, display cases and weapons hung on the walls inside, a workshop at the back with bellows, forge, polishing machine, and anvil; four rooms upstairs (kitchen and bedroom); NPC clerk Hanna Heinemann (not in the anime); Lisbeth set her sights on the house in January 2024 and bought it to open the shop in March | *Integral Factor*: Lisbeth provides enhancement / modification / refining system services | In-shop commission flow, quest dialogue, and scheduling gameplay |
| Ashley's tailor shop | North district, two waterwheels, about three times the size of Lisbeth's shop; Ashley is a renowned tailor (Kirito's black dragon coat was made by her) | — | Quests such as the north–south water-allocation dispute |
| Other locations | Kirito's temporary residence; the town-center church directly facing the Teleport Gate plaza | — | Market around the church, Sluice Office, hot-spring quenching yard (see below) |
| April 2024 event | After the "in-town incident," Kirito checked the Monument of Life, parted with Asuna, and returned to his Lindarth residence, where Divine Dragons Alliance members surrounded him at the Teleport Gate; Schmitt demanded he hand over his investigation results and the murder weapon | — | Aftermath quests (the canon outcome is not rewritten) |
| June 2024 event | *The Temperature of the Heart*: Asuna first came to have her rapier Lambent Light maintained; the next day at noon Kirito, introduced by Asuna, came to commission a sword and broke Lisbeth's best sword while testing it; the two traveled to the **western mountain of Floor 55** for materials and returned at noon the next day. Anime episode 7 marks Asuna's visit as June 24; the novel timeline is June 24–26 (departed on the 25th, forged on the 26th) | — | The player's own sword-commission quest (a homage; Dark Repulser is not replicated) |
| Dark Repulser material | Crystallite Ingot (クリスタライト・インゴット), obtained only in the nest of X'rphan the White Wyrm on the western mountain of Floor 55, in fact the solid excrement of the crystal-eating dragon; Dark Repulser (ダークリパルサー) was forged in Lindarth on June 26. **The dragon's nest is not on Floor 48**; Floor 48 is the forging site and point of departure | — | — |
| Floor boss / labyrinth | **Not depicted in the original work** | *Integral Factor*'s Floor 48 has no labyrinth and no floor boss, only the field dungeon boss "Vortex Seahorse" and field monsters such as Rhyolite Boars and Docile Kapiyvas | This floor's boss "Galat, the Sluice Knight" and the Sluice Labyrinth Tower are original designs per project norms (see `boss.md`) |
| Hot springs / quenched steel | The original work does **not depict** hot springs in Lindarth | — | "Lindarth hot-spring quenched steel" and "forging hot-spring town" are original settings from this project's existing documents (`lore/STRATA_BIBLE.md`, `systems/progression-curve.yaml` Act V); this floor realizes them as a quenching yard outside town, annotated as original throughout |
| Name spelling | Lindarth (リンダース); the project INDEX formerly wrote "Lindas" | *Integral Factor* also writes Lindarth | This floor standardizes on Lindarth; the INDEX keeps the Chinese name with the spelling corrected |

**Name note (renaming annotation)**: This project's INDEX originally named the floor "琳達斯溫泉與工匠之街 (Lindas)"; per original-work canon this floor renames it "琳達斯水車與工匠之街 (Lindarth, リンダース)" — Lindarth, Town of Waterwheels and Artisans. Reasons: (1) the canon town name is Lindarth, and "Lindas" was the project's original/older-translation spelling; (2) the original work does not depict hot springs in Lindarth, and this floor's hot-spring quenching yard is **[Original to this project]** (realizing the project Act V "Lindarth hot-spring quenched steel / forging hot-spring town" setting), so the floor name follows the canon canal, waterwheels, and artisan streets, with "hot spring" kept out of the floor name to avoid misattributing it to the original work.

**Research sources** (verified 2026-12-13):
- SAO Wiki "Lindarth": https://swordartonline.fandom.com/wiki/Lindarth
- SAO Wiki "Lisbeth's Smith Shop": https://swordartonline.fandom.com/wiki/Lisbeth%27s_Smith_Shop
- SAO Wiki "Crystallite Ingot": https://swordartonline.fandom.com/wiki/Crystallite_Ingot
- SAO Wiki "Dark Repulser": https://swordartonline.fandom.com/wiki/Dark_Repulser
- Integral Factor Wiki "48th Floor Guide": https://saointegralfactor.fandom.com/wiki/48th_Floor_Guide

> Note (research update, 2026-12-14): Lisbeth originally ran a street stall near an inn (Vendor's Carpet); in January 2024 she set her sights on the waterwheel house, spent two months desperately earning and borrowing to scrape together **3,000,000 Col** to buy the deed, and opened the shop in March **[Canon]**, per SAO Wiki "Shinozaki Rika / Lisbeth's Smith Shop". The earlier draft's "source unverified, not adopted" conclusion is withdrawn; 3,000,000 Col is this floor's ceiling anchor for industrial-residential property prices (see Section 10) and is not extrapolated into general housing prices.

**Project-norm alignment**: This floor belongs to Act V, "Flourishing Crafts and the Hub Metropolis" (F041–F050), a Signature Floor; steel visibility about 35%; level band per `systems/progression-curve.yaml` Act V (Lv.56–70), taking 62–66 for this floor; boss HP bars 6 (Act V band 6–7); metal tier Damascus folded steel / platinum mithril, key materials including "Lindarth hot-spring quenched steel" (original to this project) and pure crystal cores; inn pricing within the 900–2,200 Col/night band. No magic; combat follows canon rules such as Sword Skills, Switch, and LA (Last Attack).

**This floor's unforgettable hook**: The whole town's productivity is scheduled by **water**. Canal water levels and sluice openings decide which district's waterwheels run at full speed and which at half — the forge bellows, the tailor's looms, and the bakery's mill all share one river. What players learn on this floor is not monster-hunting but reading the water gauge: when commissioning a sword is fastest, and when the whole street is waiting for water. The way to clear the labyrinth tower is hidden in the same sluice logic.

## 1. Map & Spatial Layout

- **Main town: Lindarth**
- Set in a hollow of gentle hills slightly south of the floor's center, with the canal running through town from northwest to southeast and waterwheels lining both banks. Buildings are medieval village-town style: cobblestone lanes, large trees, grassy courtyards, thatch and terracotta roofs, and a low, gently curved town wall — this is a safe zone (inside the town boundary), and the wall keeps field monsters from wandering in, not armies out.
- **Teleport Gate plaza and central church**: The church directly faces the Teleport Gate plaza and is the town's visual and social center; the Divine Dragons Alliance's April 2024 confrontation with Kirito happened here. Market stalls around the plaza sell semi-finished crafts and daily goods, with prices fluctuating with the sluice schedule (see System Rules).
- **South district · Artisan Street**: Lisbeth's Smith Shop is here, with one waterwheel whose drive shaft passes through the wall into the workshop, powering the bellows and polishing machine. The same street holds armor workshops, grinding shops, and charcoal dealers — mostly run by life-skill players, with NPC shops only as a backstop.
- **North district · Textile Street**: Ashley's tailor shop is here, with two waterwheels and about three times the floor area of Lisbeth's shop; loom noise is the north district's background hum. The same street holds leather dealers, dye works, and ready-made clothing shops.
- **Kirito's temporary residence**: The original work does not give its address; this floor does not turn it into an enterable attraction and mentions it only in the rumors file, to avoid turning a canon character's private home into a tourist spot.
- **Sluice Office** [Original to this project]: A stone building where the canal enters town, with the town-wide water gauge and sluice schedule board on its wall; the information node for most of this floor's quests.
- **Satellite settlement 1: Quenching Yard settlement** [Original to this project]
- About 1.2 km southeast of town, open-air quenching pools and artisan dormitories on the canal's lower reaches. The pool water is geothermally heated (this floor's geology setting: shallow geothermal heat keeps the downstream water stably warm), and the resulting "Lindarth hot-spring quenched steel" is tougher than cold-water-quenched steel, one of Act V's standard forging materials. The original work does not depict this place; it is original to this project and must not be cited as a canon location.
- **Satellite settlement 2: Caravan Post** [Original to this project]
- About 0.8 km north of town, the starting point of the craft trade corridor to Algade on Floor 50 (`lore/CROSS_FLOOR_THREADS.md` Thread 2: F048↔F050). Warehouses, a weighbridge, and an escort-recruitment notice board are here.
- **Field areas**
- **Gentle grassy hills and riverbanks (outer town ring)**: Low-level field monsters and gathering points; river-polished stones and pure crystal core fragments (Act V material, low probability) can be picked up on the banks.
- **Upstream source forest (about 2.0 km northwest)**: The canal's source reservoir and first sluice, with medium monster density; the key location for sluice-schedule quests and labyrinth-tower prerequisites. From the lakeshore, the vast shadow of the floor above's underside and its rim steel railings are visible — this floor's steel anchor (steel visibility about 35%).
- **Non-canon game comparison**: *Integral Factor*'s Rhyolite Boars, Docile Kapiyvas, and field dungeon boss Vortex Seahorse are recorded only as a comparison in the rumors file and are not mixed into this floor's canon ecology table; this floor's field monsters are original designs (see Section 4).
- **Labyrinth: Sluice Labyrinth Tower** [Original to this project]
- About 2.4 km northeast of the floor, its body connected to the canal's upstream waterway; internal channels and sluice mechanisms decide which paths are open: at high water the lower passages flood and the upper floating bridges rise; at low water, the reverse. The clearing group must first learn to read the sluice schedule in town before they can compute passage windows inside the tower — the main town's daily logic is the labyrinth's puzzle language. For the boss room at the tower top, see [`boss.md`](./boss.md).
- **Hidden area: Old Waterway Maintenance Corridor** [Original to this project]
- A maintenance passage under the canal's stone bridge, enterable only at low water, holding old artisans' carved marks and one Damascus folded-steel forging blueprint (within the Act V tier). You must leave before the water rises — the water gauge is the countdown timer.

```text
[Upstream source forest / First Sluice] (2.0 km NW)
│ canal
[Caravan Post] ── [North district · Textile St. / Ashley] ── [Teleport Gate plaza / central church] ── [Sluice Office]
(0.8 km N) │ │ │
[South district · Artisan St. / Lisbeth's Smith Shop] ──canal──> [Quenching Yard settlement] (1.2 km SE)
│
[Gentle hills / riverbanks] ──(2.4 km NE)──> [Sluice Labyrinth Tower] ──> [Boss room: Galat, the Sluice Knight]
```

## 2. Shops & Economy

| Shop | Location | Source | Services |
|:--- |:--- |:--- |:--- |
| Lisbeth's Smith Shop | South district | Original-work canon | Weapon commissions, enhancement, maintenance; order scheduling affected by south-district water supply |
| Ashley's tailor shop | North district | Original-work canon | High-grade leather / cloth equipment commissions and repairs; scheduling affected by north-district water supply |
| Sluice Office | Where the canal enters town | Original to this project | Water gauge, schedule information, dredging commissions |
| Plaza market | Around the Teleport Gate plaza | Original to this project | Semi-finished crafts, daily goods; prices fluctuate slightly with the schedule |
| Caravan Post | North of town | Original to this project | F048↔F050 trade commissions, escort recruitment, warehousing |
| Quenching Yard | Southeast of town | Original to this project | Hot-spring quenching service (bring your own steel), quenched-steel sales |

- **Price band** [Original to this project]: Inn 900–2,200 Col/night (Act V band); this floor's standard inn about 1,200 Col, river-view rooms about 1,800 Col. The original work does not depict this floor's prices; these must not be cited as canon figures.
- **Water-schedule economy** [Original to this project]: Three daily periods (morning water / noon water / evening water) rotate priority supply between the north and south districts; the priority district's workshops process faster with slightly lower commission fees, and vice versa. Players can check the Sluice Office schedule board to time commissions; quests can permanently fine-tune the schedule (see World Flags).

## 3. Main Arc & Quests

- **Canon events (not to be rewritten; background and aftermath only)**: The April 2024 Teleport Gate confrontation and the June *The Temperature of the Heart* sword commission and forging of Dark Repulser. This floor's quests do not have the player play Kirito, do not replicate Dark Repulser, and do not change those outcomes; the player is another resident or adventurer in the same town.
- **Clearing main line "The Clearing on the Water Gauge"** [Original to this project]: The labyrinth tower's channel mechanisms share a source with the town sluices, so the clearing group must coordinate water release with Artisan Street — for the half-day the water is released to assault the tower, the south district's workshops stop. Clearing is no longer only the front line's business: the whole street must be persuaded to give up its water for the clearing effort. Three stages: **Read the Gauge** (learn the sluice schedule), **Borrow the Water** (negotiate with the north and south districts; the cost varies with quest completion), **Open the Sluice** (advance to the boss room within the tower's water-level window).
- **Quest index** (`quests/`; all original quests of this project, canon events as background only):
1. [`quest-order-of-water-and-hammer.md`](./quests/quest-order-of-water-and-hammer.md) "An Order of Water and Hammer" — commission your own sword at Lisbeth's Smith Shop (forging homage).
2. [`quest-testimony-at-the-gate.md`](./quests/quest-testimony-at-the-gate.md) "Testimony Before the Teleport Gate" — in-town incident aftermath: rumors, inquiries, and residents' choices.
3. [`quest-north-south-water.md`](./quests/quest-north-south-water.md) "The North–South Waterwheel Dispute" — water allocation and artisan-street daily life in the low-water season.
4. [`quest-craft-corridor-caravan.md`](./quests/quest-craft-corridor-caravan.md) "Caravan of the Craft Corridor" — Cloud-Sail Caravan F048↔F050 trade escort (cross-floor thread).
5. [`quest-open-the-sluice.md`](./quests/quest-open-the-sluice.md) "Open the Sluice" — clearing main line: borrow the water, enter the tower, prelude to the Sluice Knight fight.

## 4. Ecosystem & Floor Boss

> The original work does not depict Floor 48's field-monster ecology or floor boss; the ecology and boss below are all **[Original to this project]**, with levels per the Act V band (this floor 62–66). Non-canon game monsters (Rhyolite Boars, Docile Kapiyvas, Vortex Seahorse) appear only in the rumors comparison and are not in this table.

- **Field ecology chain**:
- Riverbank Crab-Claw Beast (河灘蟹鉗獸, Lv.60–62): Lives in groups on the riverbanks, feeding on river-polished stones and shellfish; its shell is grinding material. Low aggression; raises its claws in threat display when surrounded.
- Gentle-Hill Long-Horned Deer (緩丘長角鹿, Lv.61–63): Grassland herbivore; its horn material can be used for grips. Stampedes when startled, with an obvious charge telegraph.
- Waterway Ambush Eel (水道伏鰻, Lv.63–65): Inhabits the canal's upper reaches and the labyrinth tower's channels, using flowing-water noise to mask ambushes; its weakness is sluggishness out of water — releasing water to lower the level is one correct answer.
- Sluice-Gate Stone Sentinel (閘門石像兵, Lv.64–66, elite): Labyrinth-tower mechanism guardian linked to the sluices, guarding the sluice control wheels; no magic, purely mechanical and Sword Skill checks.
- **Floor boss** [Original to this project]: Galat, the Sluice Knight (水閘騎士・加拉特), 6 HP bars; see [`boss.md`](./boss.md).

## 5. System Rules

- **No magic**: Every marvel is explained by hydraulic mechanisms, architectural structure, and Sword Skill light effects (project guardrail).
- **Safe zone**: Inside Lindarth is the town boundary (safe zone); the in-town incident's lesson is presented through quest narrative, with no in-town killing gameplay designed.
- **Sword Skills / Switch / LA**: The boss fight is designed with Switch rotation windows and an LA reward; instant-kill-class moves have telegraphs ≥0.8 s (`progression-curve.yaml` guardrail).
- **Forging tier**: Reward weapons do not exceed one tier above the Act V standard (Damascus folded steel / platinum mithril); Dark Repulser-class material (Crystallite Ingot) is a Floor 55 western-mountain product and this floor's quests do not grant it, avoiding any rewrite of canon material provenance.
- **Water scheduling** [Original to this project]: See Section 2; schedule changes persist via World Flags and affect processing speed and in-band market price fluctuation.

## 6. Characters

- [`npcs/npc-lisbeth.md`](./npcs/npc-lisbeth.md) Lisbeth — weaponsmith, south-district shop owner.
- [`npcs/npc-ashley.md`](./npcs/npc-ashley.md) Ashley — tailor, north-district shop owner.
- [`npcs/npc-hanna-heinemann.md`](./npcs/npc-hanna-heinemann.md) Hanna Heinemann — clerk at Lisbeth's Smith Shop.
- [`npcs/npc-tomas-sluicekeeper.md`](./npcs/npc-tomas-sluicekeeper.md) Tomas the Sluicekeeper (托馬斯・閘門人) [Original to this project] — manager of the Sluice Office.
- [`npcs/npc-mira-caravan.md`](./npcs/npc-mira-caravan.md) Mira (米拉) [Original to this project] — Cloud-Sail Caravan's Lindarth liaison.

## 7. Sensory Environment & Audio

- Environmental physics and five-senses spec: see [`environment.yaml`](./environment.yaml)
- Town / field / labyrinth / boss music spec: see [`audio.md`](./audio.md)
- Source notes and rumors: see [`rumors/rumor-lindarth-research-and-lore.md`](./rumors/rumor-lindarth-research-and-lore.md)

## 8. Index

| File | Content | Source layer |
|:--- |:--- |:--- |
| `README.md` (Chinese main page) / `README.en.md` (this file) | Source layers, map, shops, ecology, systems, quest index | Canon + annotated original |
| `boss.md` | Galat, the Sluice Knight | Original to this project (boss not depicted in the original work) |
| `environment.yaml` | Five-senses environment spec | Original spec of this project |
| `audio.md` | Music and soundscape spec | Original spec of this project |
| `quests/` ×5 | Sword commission, in-town aftermath, water dispute, caravan, open the sluice | Original quests of this project |
| `npcs/` ×5 | Lisbeth, Ashley, Hanna, Tomas, Mira | Canon characters + annotated original |
| `rumors/` ×1 | Source notes and rumors | Research compilation |
| `design-spec.yaml` | Engine-loadable deepening spec (coordinates / economy / boss / tech) | Original spec of this project |
| `sword-skills.json` | No-magic Sword Skill frame data | Original values of this project |

## 9. Deepening Research Supplement (Tier 2, 2026-12-14)

> This section fills in the second research round's Group A findings; source layers are marked item by item, and original values must not be cited as canon figures.

- **How Lisbeth opened her shop [Canon]**: Originally a street stall near an inn (Vendor's Carpet); in January 2024 she set her sights on the waterwheel house, spent two months desperately earning and borrowing to scrape together **3,000,000 Col** to buy the deed, and opened in March; *The Temperature of the Heart* opens about three months after the shop opened. Source: SAO Wiki "Shinozaki Rika / Lisbeth's Smith Shop".
- **Ashley, completed [Canon]**: Aincrad's foremost tailor and the first to complete the Sewing skill; takes only commissions that interest her and uses only the rarest materials; Asuna often buys casual clothes from her; Kirito's black dragon coat's formal name is the **Blackwyrm Coat**. Source: SAO Wiki "Ashley".
- **Lisbeth's combat positioning [Canon]**: A one-handed mace specialist who says she is not weak; during the sword test Kirito cut her prized work in two with Elucidator (player-made swords are usually better than dropped weapons). The one-handed mace Sword Skills Silent Blow / Upper Swing / Strike Heart / Variable Blow are **[design references]**; frame data in `sword-skills.json` is **[original values of this project]**.
- **Dark Repulser afterward [quasi-canon]**: About three months after it was made it was enhanced to +40, consuming over a hundred of Kirito's materials (author's doujin short-story collection, Lisbeth Edition). Used only as an economic anchor for enhancement ceilings / material consumption; must not be written as novel main-story canon.
- **Crystallite Ingot acquisition conditions [Canon]**: The Crystallite Ingot is a silver-white translucent rectangular block, slightly larger than two cupped hands; rumor says a master smith must be in the party to obtain it (quest-condition level); when forged, the ingot turns red after a few strikes and becomes a sword. The "solid excrement of a crystal-eating dragon" and "master in party" accounts coexist; the source difference is noted without arbitrarily settling it. This floor's quests still do not grant the material.
- **Timeline points [Canon]**: 2024-06-24 Asuna had Lambent Light ground, service-fee anchor 100 Col; 2024-11-07 14:55 the clear announcement, Lisbeth finished all her orders that morning, and NPCs such as clerk Hanna began to disappear (used only as Hanna's card knowledge-boundary / ending note, not written as a quest event).
- **Sensory anchors [Canon]**: The huge waterwheel turning steadily, water sounds filling the shop and calming the heart (opening of *The Temperature of the Heart*); the short story's title, *The Sound of Water, the Sound of the Hammer*; Lisbeth's remark that swinging a hammer like this in reality would leave her hands covered in calluses (tactile description). Waterwheel power serving four uses — mill, loom, bellows, grindstone wheel — is the physical basis of the north–south water dispute **[canon uses + this project's original scheduling]**.
- **Place-name etymology [not found]**: No official etymology for Lindarth was found; "-arth" resembling "hearth" is only an atmospheric association **[design reference / speculation]** and must not be written as an etymological conclusion. The townsfolk nickname "Waterwheel Street" is **[Original to this project]**.
- **Not-found list**: Naming-etymology statements, crystal NPC prices, a complete town floor plan, Sword Skill ms data, official EXP/HP formulas, per-floor prices / quest rewards / enhancement fees / boss Col pools / telegraph seconds / enrage formulas were all not found; related figures are marked **[Original to this project]** or follow the project curve.

## 10. Economy & Growth Unified Spec (reference-pack-3) [Original numeric spec of this project]

> Adopted basis: the Bible's Act V inn band 900–2,200 Col, median 1,550 Col. The reference-pack-3 per-floor formulas give only about 116 Col (services `50×1.018^47`) / 252 Col (lodging constant `50×1.035^47`) at Floor 48, inconsistent in magnitude with the Bible band, so they serve only as smoothness checks (adjacent floors ≤6%, act boundaries ≤15% target); the two bases are not mixed. The "one inn night = 1 unit" calibration converts at the median 1,550 Col = 1 unit.

| Item | Spec |
|:--- |:--- |
| Expected gross income | ≈1,550×50 = **77,500 Col** (band 45,000–110,000); standard inn 1,200 / river-view 1,800 are in-band set points; 7 nights at the median = 10,850 Col = 14.0% |
| Income mix | Field-monster drops + material sales ~45% (≈34,900), quest rewards ~30% (≈23,300; five-quest reconciliation in each quest file), gathering / processing sales ~25% (≈19,400) |
| Price tiers | Basic consumables keep canon fixed prices (black bread 1 Cor **[canon anchor]**); services (inn / grinding / repairs) fluctuate within the Act V band with water scheduling, grinding canon anchor 100 Col; meals about 0.2–0.3 units, repairs / grinding about 1–2 units, same-floor famed weapons about 200–300 units **[design reference]**; appropriate-equipment index at Floor 48 about 5.04× (`1.035^47`) as a relative check, with player-market scarcity prices kept separate from NPC fixed prices |
| Property anchor | Lisbeth's waterwheel house 3,000,000 Col **[Canon]**, about 39 floors' worth of the income baseline, about 1,935 median inn nights; a ceiling anchor, not extrapolated |
| Drop formula | `base_col(48)=30×1.035^47≈151 Col` (normal monster; elite ×2.5–4 ≈380–600, field boss ×10–20, floor-boss total pool ×100–300 ≈15,100–45,300 split across the raid); the field-monster share 34,900 is about 230 normal-monster equivalents |
| Faucet/sink | Median player 1.05–1.15; sinks: lodging, repairs and grinding, enhancement (`base×1.5^n` only from +8 up; canon has no enhancement fee, marked original), water-schedule rush fees **[Original to this project]**; if a transaction tax is written in, use a single 3% basis and note it |
| Crystal pricing | **[Original to this project]**; not cited as canon prices |

### EXP/HP comparison (project curve, not an official formula)

`EXP_to_Next=round(120×Lv^1.85)`; `HP_Max=round(250+(Lv-1)×140+(Lv-1)^1.52×5.8)`. STR/AGI only, no INT/MP. EXP decay: 8 levels below the player 10%, 12 levels below 0; LA EXP +15%.

| Lv | EXP_to_Next | HP_Max |
|---:|---:|---:|
| 62 | 248,374 | 11,790 |
| 64 | 263,399 | 12,221 |
| 66 | 278,829 | 12,654 |

Level-band monotonicity check: this floor 62–66 (center 64), continuing from Floor 47 Floria (merged) and compared against the Floor 49 Kirito Lv70 frontline anchor **[Canon]**; adjacent-band overlap ≥40%, center difference 0.8–1.4/floor, act boundary ≤2 are global PCHIP / log interpolation check targets; any excess is only noted as pending cross-floor calibration, without changing this band alone.

## 11. Spatial Spec: Zone Tags / Fog of War / Coordinates [Original to this project]

Coordinate system: origin = Teleport Gate plaza, x east-positive, z south-positive, y up, 1 unit = 1 m. Full nodes, edges, monster spawns, and gathering refresh in `design-spec.yaml`.

| Area | zone_tag | Approx. coordinates (x,z) m | Note |
|:--- |:--- |:--- |:--- |
| Lindarth main town (north/south districts / plaza / church) | `safe_zone` | (0,0) radius 420 | Inside the town boundary; teleport-gate wind / scent / cobblestone material in environment.yaml |
| Quenching Yard settlement / Caravan Post | `safe_zone` | (850,850) / (0,-800) | Satellite settlements; night-guard cursor mechanic in Section 12 |
| Gentle hills / riverbanks / upstream source forest | `field` | (600,700) / (-1400,-1400) | Field monsters and gathering; refresh in design-spec |
| Sluice Labyrinth Tower | `labyrinth` | (1700,-1700) | Water-level-window passage |
| Old Waterway Maintenance Corridor, deep section | `anti_crystal_zone` | (120,260) underground | Crystals disabled **[Original to this project]**; the entrance section remains field, with a signboard stating this clearly |

Fog of war: on first arrival only the main town and Teleport Gate plaza are lit; field / labyrinth areas unlock by walking them, or by buying a water-level map at the Sluice Office to unlock `unlocked_map_chunks` (in-band price); defeating the boss unlocks the Floor 49 Teleport Gate and marks the main roads across the whole map. Crystal voice commands and destinations must have been visited before, and potions restore slowly, per the world charter.

Art scale rules **[design reference]**: 7.2–7.5 head proportions; door frame 2.3×1.3 m; labyrinth corridor width ≥3.6 m; boss room diameter 40 m, ceiling height 20 m (≥18 m); albedo never pure black/white; PBR: wet wood roughness 0.10–0.30, dry wood 0.55–0.70, stone 0.80–0.95, brushed forged iron 0.25–0.45 / metalness 1.0, leather 0.50–0.80, cloth 0.85–1.00, water surface 0.02–0.10; ORM channels mind sRGB / linear; Act V key light about 5600K, forge fire 1800K / window light 2700K as fill. AI prompt lock words: `canal waterwheel artisan town, medieval stone lanes, thatch and terracotta roofs, giant wooden waterwheels, warm 5600K daylight, no magic effects`; images ≤500KB, large models externally hosted with a manifest.

## 12. NPC Five-Class Assignment [Design reference]

| NPC | Five-class assignment | Source layer |
|:--- |:--- |:--- |
| Lisbeth | Merchant (smith) | Canon character, original interactions |
| Ashley | Merchant (tailor) | Canon character, original interactions |
| Hanna Heinemann | Merchant / quest resident (clerk window) | Canon NPC, original interactions |
| Tomas the Sluicekeeper | Quest resident (also intelligence) | Original to this project |
| Mira | Merchant (caravan) | Original to this project |

Town guards (cursor_color checks) and AI clearing partners have no direct canon counterpart and are project design extensions **[Original to this project]**, explained as system mechanics without inventing people or calling them canon. Each card's deepening includes package_stack routines and three-tier knowledge_boundary; business hours / routine times were not found in canon and are marked original.

## 13. Sword Skill Frame Data

No-magic Sword Skill frame data in [`sword-skills.json`](./sword-skills.json): representative skills such as Lisbeth's one-handed mace Silent Blow (`skill-f048-mace-silent-blow`), including skill_id (format `skill-f048-mace-*`) / proficiency thresholds (0–1000) / pre·post ms / hits multiplier / hitstop / light color. The original work publishes no ms data; all values are **[original values of this project]**; post-delay band 0.4–1.8s, no cooldown bars, no new Unique Skills.

## 14. Tech Section [Design reference / original spec of this project]

Full machine-readable spec in the `tech` section of [`design-spec.yaml`](./design-spec.yaml); summary:

- **Rendering**: Three.js `three/webgpu` entry, WebGPURenderer + TSL (NodeMaterial slots), fallback WebGL2; build the scene only after `await renderer.init()`; rewrite `ShaderMaterial` / `EffectComposer` incompatibilities as TSL nodes; pin the three version and record it in design-spec. Draw calls <120, target 60fps; water roughnessNode dynamically lowered on rainy days.
- **Physics**: Rapier3D (`@dimforge/rapier3d-compat` WASM); Kinematic Character Controller; Sword Skill capsule sweeps + CCD against tunneling; water-level mechanism rigid bodies interfaced with environment.yaml friction, water scheduling linked via Rapier constraints + a water-level state machine; `world.free()` on floor change.
- **Model pipeline**: Tripo3D generation → decimation → Mixamo rigging/animation → gltf-transform compression → .glb; boss models 2–5MB, large scene models externally hosted with a manifest, textures ≤500KB.
- **Audio**: Web Audio HRTF spatialization, bgm/sfx IDs in audio.md; waterwheels / hammering / looms mixed by position and water scheduling.
- **NPCs**: Persona YAML + LLM, knowledge injected by three-tier knowledge_boundary; dialogue only reflects state and never generates truth.
- **Saves**: save-schema persists World Flags, `unlocked_map_chunks`, and water-schedule state; bilingual keys (name_zh / name_en) aligned across all files.

## 15. Cross-Floor Connections (deepening interfaces)

- **Continuing from Floor 47 Floria (merged)**: reads `flag_f047_giant_forest_route_open` (supply route open → stable Caravan Post sourcing), `flag_f047_water_channel_tactic_known` (water-channel sluice operation hints → Tomas's information volume increases), `flag_f047_escort_route_trusted` (escort trust → Mira's commission opening changes). This floor only reads Floor 47's flags and does not rewrite them.
- **Foreshadowing Floor 49**: after the boss falls, the road to Floor 49 opens, mentioned only through rumors and caravan manifests as "the night road toward 邁延" **[original foreshadowing of this project]**, without defining Floor 49's content.
- **Cloud-Sail Caravan F048↔F050**: Mira and "Caravan of the Craft Corridor" keep the Thread 2 node, with flags such as `flag_f048_caravan_delivered_intact` for the Floor 50 Algade receiving end to read, without altering the thread node on our own.

## 16. Bible Compliance Table & Six-Dimension Self-Evaluation

### Bible / norm compliance

| Norm | This floor's alignment |
|:--- |:--- |
| Act V Flourishing Crafts and the Hub Metropolis (F041–F050) | Signature floor; hook = water scheduling; steel visibility about 35%, steel anchor at the upstream lakeshore |
| progression-curve Act V | Levels 62–66 (band 56–70), boss 6 bars (band 6–7), recommended 36 players (band 36–48), inn 900–2,200, Damascus folded steel / platinum mithril |
| No magic / Sword Skills / Switch / LA | Whole floor explained by physical mechanisms; boss Switch windows, wheel-guard team roles, LA registration in boss.md |
| Telegraph guardrail ≥0.8s | Boss instant-kill-class move telegraphs 0.8–1.0s, telegraph tiers in boss.md |
| Source layers / original annotation | Sections 0 and 9; Lindas→Lindarth renaming note retained; 3,000,000 Col canon correction |
| Cross-floor threads | Cloud-Sail Caravan F048↔F050; Floor 47 continuation, Floor 49 foreshadowing (Section 15) |

### Six-dimension self-evaluation (self-evaluation, not an official score; honest basis attached)

| Dimension | Score | Basis / deductions |
|:--- |---:|---:|
| Ten-act positioning | 19/20 | Act V craft peak and the water-scheduling hook fit together; −1: hot-spring quenching is project-original and must keep being annotated apart from the canon waterwheel town |
| Five-senses realism | 19/20 | Water/hammer canon anchors, environment quantification, PBR / color temperature complete; −1: quenching-yard geothermal heat is an original assumption |
| Tension | 19/20 | Boss water-level mechanisms + wheel-guard team, in-town incident aftermath, the cost of borrowing water; −1: the boss is original, with no canon combat anchor |
| Interactivity | 14/15 | Five quest state machines, scheduling economy, NPC package_stack / three-tier knowledge; −1: guards / AI partners are mechanism explanations only |
| Cross-floor | 14/15 | Floor 47 flag continuation, Floor 49 foreshadowing, Cloud-Sail thread; −1: Floor 49 unbuilt, interface pending the other floor's confirmation |
| Zero filler | 10/10 | Every section carries specs / flags / values or research sources, no canned filler |
| **Total** | **95/100** | Post-deepening self-evaluation; the initially estimated 85–88 gaps (tech / zone / EXP/HP / frame data / knowledge boundaries) have been filled |

## 17. Community Invitation & Courtesy Clause

👋 **Everyone is welcome to contribute ideas!** Although this floor is claimed and curated by @roblox01011, ideas of every kind are welcome in the comments — quests, NPCs, boss mechanics, scenes, music, or numeric calibration. The keeper will integrate contributed ideas into this floor's documents and credit who proposed them, with thanks.

**Courtesy clause**: if anyone else needs this floor, priority goes to them; this submission is offered as ideas for them to draw on and integrate, with attribution appreciated.

「歡迎其他人補充想法，我們會負責整合進去並註明是誰做的。」「如其他人需要這一層，優先給他們；我們這份當作幫他們提供其他方面的想法，歡迎取用整合並註明出處即可。」
