---
floor: 72
name_zh: "第 072 層：歐茲摩特與密碼之城"
name_en: "Floor 072: Ozmalt, the City of Ciphers"
status: draft
floor_keeper: "@xela0227"
canon_anchor: false
diameter_km: 2.9
recommended_level: "88-92"
biome: "Cold high-altitude stone cipher city, Symbol Stone Forest, and mechanism ruins (Act VII: Frontline Crucible)"
ai_assisted: true
ai_role: "Muse assisted with the v0.1 skeleton, v0.2 iteration, v0.3 modules, and this English edition; the floor keeper reviewed and approved all content"
human_curator: "@xela0227"
---

# Floor 072: Ozmalt, the City of Ciphers

> [中文主頁](./README.md) | [Floor Boss](./boss.md) | [Spatial Map](./map.yaml) | [Items](./items/README.md) | [Economy](./economy.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md)

> First impression: the Teleport Gate's light has barely faded before the cold high-altitude wind is already inside your collar. Under a blood-red dusk, the Symbol Ring set into the radial stone plaza turns, slowly, by one notch; the steel trusses at the city's edge show through the twilight. This city does not ask how fast your sword is. It asks whether you can read it.

Claim proposal: https://github.com/waterdolphinkiller/sao-100-floors/issues/227

This floor belongs to Act VII, "Frontline Crucible" (F061–F075): cold ice-rock, thin high-altitude air, blood-red dusk, and steel visibility of roughly 65% — the height at which the clearing group fights with its back to the wall. Before the frontline reaches Floor 74, Kamdet, it must first learn here how to *read* a floor. The main town, Ozmalt, is a city of ciphers where analysts, surveyors, and information brokers gather, and it doubles as the intel hub of a frontline relay bastion: notice boards, signposts, and quest texts are all laced with a symbol system players must decode themselves. Those who can read it take shortcuts and buy true intel; those who cannot take the long way around and get burned by false intel. Deep in the field, Agarla Village is a hidden settlement guarded by cipher mechanisms. There is no magic system on this floor — every mechanism is physical: gears, counterweights, rails, and structures sword skills can interfere with.

## 1. Spatial Structure & Map Topology

The floor is about 2.9 km across, a cold stone plateau high in the sky. The main town sits on the plateau south of center, its heavy stone towers mixed with exposed steel trusses (steel visibility 65% — the closer to the city's edge, the more of Aincrad's steel skeleton shows through). To the north lie the Symbol Stone Forest and the Inverted Bell Tower Ruins, with the Labyrinth Tower entrance hidden in the forest's deepest part. Agarla Village sits in the southwest canyon, where the canyon walls block the high-altitude wind — one of the few warm corners on the floor — behind a cipher gate that does not appear on the normal map. The field routes are part of the puzzle: the Timed Mechanism Bridge opens and closes on the Symbol Ring's schedule, and missing the window means detouring through monster habitat around the stone forest.

```
                    [ Labyrinth Tower Entrance ]
                                 |
                    [ Inverted Bell Tower Ruins ]
                                 |
          [ Symbol Stone Forest ] —— [ Mechanism Bridge (timed) ]
                   |                          |
         [ Agarla Village ]            [ Analyst Workshop District ]
          (southwest canyon)                  |
                   \                  [ Ozmalt Main Street ]
                    \            [ Teleport Gate Plaza · Symbol Ring ]
                     \__________________/
                          (southern plateau)
```

The machine-readable map is [`map.yaml`](./map.yaml): 17 zones and 9 routes with coordinates (origin at the disc center, x east, y north, z up, in meters), plus interactables — the plaza Symbol Ring's three rings (12 notches each), the six mechanism pillars in the boss chamber, inscription points, and cipher gates — and NPC anchors by time of day.

- **Teleport Gate Plaza & Symbol Ring**: a radial stone plaza whose ground-level Symbol Ring turns slowly with time. It is the "clock" of the floor's entire symbol system, and the first thing the main quest teaches you to read.
- **Ozmalt Main Street District**: stone towers, the Analysts' Guild Archive, analyst workshops, and the Intel Exchange. Building facades carry readable inscriptions and mechanism doors; some shops write their price tags in symbols. The Frontline Relay Bastion's supply and intel-briefing facilities stand at the district's edge.
- **Symbol Stone Forest**: stone pillars carved with fragmentary inscriptions, their surfaces filmed with thin ice — the main source of field symbol intel, and habitat for mid-tier monsters.
- **Inverted Bell Tower Ruins**: a half-ruined bell tower with its bell face down; its irregular tolling is the floor's background sound. Inside are elite monsters and the stage for the side quest "The Surveyor's Lost Map."
- **Agarla Village**: a hidden settlement beyond the cipher gate, a hub for side quests and rare materials. Its NPCs test outsiders on "reading symbols" before they will trade.

## 2. Core Story & Quests

Full quest texts are in [`quests/`](./quests/); summaries follow.

**Main Quest: The Floor That Cannot Be Read** ([`quests/quest-main-unreadable-floor.md`](./quests/quest-main-unreadable-floor.md))
When the clearing group reaches Floor 72, conventional clearing methods fail: the Labyrinth Tower's door takes no key, only symbol timing, and the boss chamber's mechanisms are near-unsolvable without intel. The player helps the Analysts' Guild crack the floor's symbol system step by step — from the plaza Symbol Ring, to the stone forest's fragmentary inscriptions, to the bell tower's inverted hours — until the Gatekeeper's unlocking sequence is assembled and a damage / analysis / support raid structure is established. The ending plants a warning: if this "rules that rewrite themselves" mechanism logic appears on higher floors, even healing crystals may not be trustworthy — foreshadowing Floor 74's crystal nullification.

**Side Quest 1: The Lost Cipher of Agarla** ([`quests/quest-side-lost-cipher.md`](./quests/quest-side-lost-cipher.md))
The heritage cipher kept by the village elder is missing its final link, and for thirty years no one has been able to open the ancestral shrine's mechanism door. The player compares three fragmentary inscriptions across the stone forest and the bell tower ruins to restore the missing symbol. The reward is village trading rights and rare forging materials; the shrine inscription is also one corner of the boss intel.

**Side Quest 2: The False Intel Incident** ([`quests/quest-side-false-intel.md`](./quests/quest-side-false-intel.md))
A "Gatekeeper Weaknesses: Complete Guide" is circulating at the Intel Exchange, and every party that bought it was wiped out before the Labyrinth Tower. Tracing its source, the player finds it is half-true, half-false intel planted by a rival — it must be verified, not trusted. Completing the quest unlocks the broker's verification service; purchased intel is thereafter marked with a credibility rating.

**Side Quest 3: The Surveyor's Lost Map** ([`quests/quest-side-lost-map.md`](./quests/quest-side-lost-map.md))
A surveyor has gone missing in the Inverted Bell Tower Ruins, and his map of a stone-forest shortcut lies scattered across the ruins' levels. The player collects the map fragments while avoiding the elite Inscription Guardian. Completing it opens the stone-forest shortcut — a fallback route when the Mechanism Bridge's timing is missed.

## 3. Key Characters & NPCs

All NPCs below are original to this project; persona cards are in [`npcs/`](./npcs/).

- **Cyrus, Guildmaster of the Analysts** ([`npcs/npc-cyrus.md`](./npcs/npc-cyrus.md)): around sixty, fingers permanently stained with ink, speaks as if reading footnotes aloud. The main quest giver, who teaches players to read the Symbol Ring; rigorous but protective, and will roll his eyes on the spot at any player who tries to cut a mechanism with a sword. Function: main quest, symbol-system tutorial, boss intel exchange.
- **Vera, Information Broker** ([`npcs/npc-vera.md`](./npcs/npc-vera.md)): the youngest stallholder at the Intel Exchange, all smiles, always priced one-tenth above everyone else — but her intel has never been wrong, or so she claims. The key figure of Side Quest 2. Function: intel sales, the false-intel incident, verification service.
- **Toma, Elder of Agarla Village** ([`npcs/npc-toma.md`](./npcs/npc-toma.md)): an old man who has guarded the shrine's mechanism door for thirty years; hard of hearing but with a startling memory — he can recite the origin of every cipher in the village, except the final link he is missing. Function: Side Quest 1 giver, rare-material trading, village history.

## 4. Monster Ecology & Floor Boss

The field ecology mixes "mechanism constructs guarding the inscriptions" with native cold-altitude creatures:

- **Low tier: Sand Lizard** — pack lizards on the stone forest's edge whose back patterns resemble symbols; newcomers constantly mistake them for intel. Fast, low damage, good for practicing reading attacks.
- **Mid tier: Gear Hound** — quadruped mechanism-construct guards patrolling the stone forest and the Mechanism Bridge. Their weakness is the exposed transmission gear; a precise sword-skill hit briefly disables them.
- **Elite: Inscription Guardian** — a stone humanoid in the Inverted Bell Tower Ruins with a symbol disc set into its chest; it switches attack patterns according to the disc's facing. Players who can read the symbols can predict its next move. It rarely drops the Analyst's Compass Blade.

**Floor Boss: "The Analyst, Gatekeeper of Ozmalt"** — see [`boss.md`](./boss.md). Core concept: a staged cipher-unlocking fight. Symbol intel gathered in the field lowers the unlocking difficulty; fail to open the mechanism within the hourglass limit and the boss enrages. The fight rewards intel and role division over raw damage. Numbers are aligned to the Act VII baseline (7 HP bars, recommended raid of 42, analysis team of 6). **Teleport Crystals do not work inside the Gatekeeper's chamber** — an early echo of Floor 74's crystal nullification. The Last Attack bonus is the **Lens of Truth** (see [`items/item-la-truth-lens.md`](./items/item-la-truth-lens.md)): it reveals the hidden annotations on field inscriptions and buys the analysis team time by speeding up symbol comparison, but it never marks false symbols for you, grants no combat stats, and **cannot be traded** — it is bound to whoever landed the last attack.

## 5. Items & Intel Economy

- **Items**: [`items/`](./items/README.md) catalogs 35 items in a machine-readable registry ([`items/items.yaml`](./items/items.yaml)) — analysis tools (inscription rubbing kits, symbol reference tables, timing charts, verified intel scrolls), consumables (Act VII crystals and cold-weather gear such as ice cleats and bastion warming drinks), materials (Crystallite Dragon Ingots, Frost Iron, Bone Heavy Armor Plates), equipment, quest items, and the boss LA. Prices and stats are provisional, anchored to the Act VII band.
- **Economy**: [`economy.md`](./economy.md) specifies the floor's intel economy — the Intel Exchange's stall rules and three intel tiers (daily / route / raid), the verification service unlocked by Side Quest 2, the false-intel market and its risks, Analysts' Guild commissions, workshop crafting and repair, inn and bastion supply prices (standard room 4,800 Col/night), and Agarla Village's barter trade. One iron rule runs through all of it: **observing for yourself is always free.** Paid services buy time and certainty, never the right to clear the floor.

## 6. Sensory Environment & Audio

- Sensory environment spec: [`environment.yaml`](./environment.yaml) — cold high-altitude low pressure (day 6°C / night −4°C), biting wind carrying fine ice sand, blood-red dusk, old paper and ink, cold stone slabs and machine oil, meshing gears and irregular bell tolls, rough inscription-carved walls and icy brass.
- Audio spec: [`audio.md`](./audio.md) — the town theme "Dusk of the Symbol Ring" (88 BPM) builds on plucked strings and gear-like regular rhythm, cold and solemn at dusk; the boss theme "Analysis Begins" tightens in stages with each unlocking phase.

## File Index

| File | Contents |
| :--- | :--- |
| [`README.md`](./README.md) / `README.en.md` | Floor overview (Chinese / English) |
| [`boss.md`](./boss.md) | Floor Boss: The Analyst, Gatekeeper of Ozmalt |
| [`map.yaml`](./map.yaml) | Spatial map: 17 zones, 9 routes, interactables, NPC anchors |
| [`environment.yaml`](./environment.yaml) | Five-senses environment spec |
| [`audio.md`](./audio.md) | Music spec |
| [`economy.md`](./economy.md) | Intel economy spec |
| [`items/`](./items/README.md) | Item catalog (35 items) and LA spec |
| [`npcs/`](./npcs/) | NPC persona cards (Cyrus, Vera, Toma) |
| [`quests/`](./quests/) | Main quest and three side quests |

## Source Layering

- **Canon**: Floor 72's main town is named Ozmalt (オズモルト), and there is an Agarla Village (アガーラ). Beyond the place names, the original work does not detail this floor's terrain, NPCs, or boss. Floor 74's Kamdet and its crystal nullification are canon events; this floor's main quest only foreshadows them and does not rewrite canon.
- **Official event (non-canon borrowing)**: the cipher/analysis theme borrows the concept of the official real-life puzzle event "Escape from Floor 72 of the Floating Castle Aincrad" (『浮遊城《アインクラッド》第72層からの脱出』) — a floor full of ciphers and puzzles that demands analysis rather than pure combat, with time pressure in the boss chamber. This is explicitly non-canon and is not presented as original-work setting. In-world text packages it as the clearing group's intel war, labyrinth mechanism timing, and raid role division, with no real-world terms.
- **Original to this project**: the Symbol Ring, the Analysts' Guild, all NPCs, quests, monsters, and the Gatekeeper boss mechanics. The Act VII tone (cold climate, blood-red dusk, 65% steel visibility) is aligned to this project's `lore/STRATA_BIBLE.md` ten-act outline.

## Links to Adjacent Floors

Floors 71 and 73 are currently unclaimed (free-creation floors); this floor's symbol system and Mechanism Bridge timing are open for neighboring keepers to reference and connect (each side quest leaves one relay hook). Floor 74 is the canon anchor "Kamdet and the Gleam Eyes"; this floor's main quest foreshadows its crystal nullification through the "rules that rewrite themselves" mechanism logic.
