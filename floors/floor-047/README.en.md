---
floor: 47
name_zh: "第 47 層：回憶之丘與繁花之城"
name_en: "Floor 47: Floria, the Flower Garden & Hill of Memories"
status: "review"
floor_keeper: "@roblox01011"
canon_anchor: true
diameter_km: 5.4
recommended_level: "62-66"
biome: "Flower-covered grassy hills, a couples' main town, the Hill of Memories, the Forest of Giant Flowers, and a northeastern labyrinth tower"
ai_assisted: true
ai_role: "AI first researched the original work and game materials per gg's direction, then expanded the complete floor; original content, non-canon game material, and renamings are labeled in place, pending gg's word-by-word review. This English edition is an AI translation of the Chinese README, aligned section by section"
human_curator: "@roblox01011"
---

# Floor 47: Floria, the Flower Garden & Hill of Memories (English Edition)

> [繁體中文主頁](./README.md) | [Design Spec](./design-spec.yaml) | [Floor Boss](./boss.md) | [Sensory Environment](./environment.yaml) | [Audio Spec](./audio.md) | [Source Notes & Rumors](./rumors/rumors-and-source-notes.md)

> Stepping out of the Teleport Gate, the first breath is sweet: sun-warmed pollen, damp earth in the seams of red brick, and the coolness of a distant stream carried on the wind. Underfoot, two narrow paths cross between the flower beds, and almost every pair of passersby is holding hands; yet walk out through the silver-white flower arch of the south gate, and the plant-type monsters deep in the grassy hills will remind you — the romance here was never a guarantee of safety.

Floor 47 is commonly known as the *Flower Garden* (フラワーガーデン). It is at once home to the main town in Aincrad that most resembles a dating spot, and the pilgrimage site a tamer who has lost a familiar must reach within three days. **The core of this floor is not "the flowers are beautiful," but "flowers wither, and some deadlines will not wait"**: couples beside Floria's flower beds promise each other a tomorrow that is not guaranteed to come true, while tamers follow the southbound road to personally awaken a Pneuma Flower that blooms for them alone, before their familiar's *Heart* becomes a *Relic*.

> **Claim-status note**: This document was fully expanded first per gg's direction; the INDEX floor-keeper column temporarily lists `@roblox01011` and the status is 🔵 under review; whether Floor 47 is formally claimed still awaits gg's decision. This local draft does not mean a claim Issue or PR has been submitted.

## Source Layers (Read This Table First)

This floor follows the editorial rule of "stay as faithful to the original work as possible; look up anything unknown; do not guess or imagine." Wherever the original work does not write something, it is not filled in as canon in an assertive tone; where playable content is needed, the source layer is explicitly labeled.

| Layer | What this floor adopts | How it is handled |
|:--- |:--- |:--- |
| **Original-work canon** | The common name *Flower Garden*; small grassy hills covered in flower thickets; plant-type monsters make up the majority; the main town Floria (芙洛莉亞／フローリア); the Teleport Gate plaza almost entirely occupied by red-brick-edged flower beds, with two small paths crossing in a cross; the main street likewise full of flowers; most players around the plaza are in pairs | Restored directly; no renaming, no relocation |
| **Original-work canon** | The Hill of Memories (回憶之丘／思い出の丘) lies on the south side of this floor; a bridge over a stream stands before its entrance; a red-brick road climbs the steep hill flanked by flower beds, with essentially no forks; at the summit, a glowing white stone with a groove sits at the center of a flower bed | Restored directly; the patrols, escorts, and safety rules this project adds are labeled separately |
| **Original-work canon** | The Forest of Giant Flowers (巨大花之森／巨大花の森) lies at the north end of this floor | Only the name and direction are restored; the interior terrain, monster placement, and events are not depicted in the original work and are all labeled [Original to this project] or as game adaptation |
| **Original-work canon** | The Pneuma Flower (靈魂之花／プネウマの花) grows only on the Hill of Memories and can revive only familiars; it blooms only when the tamer who lost the familiar is present in person; three days after a familiar's death its *Heart* becomes a *Relic* and can no longer be revived; it is used by dripping the water droplet from the flower's heart onto the *Heart* | Quest design must not change this into something that can be gathered by proxy, stockpiled for sale, or used to revive players |
| **Original-work canon** | On 2024-02-24, Kirito and Silica came from Floor 35 to this floor and obtained a Pneuma Flower; on the way back they were ambushed beside the bridge at the Hill of Memories entrance by the orange-guild *Titan's Hand* led by Rosalia; only after returning to Mishe on Floor 35 did they revive Pina | This floor only summarizes the cross-floor event and points to Floor 35; it does not rewrite or alter Silica's story |
| **Original-work monster** | *Garish Gerbera* (ガリッシュ・ガーベラ) has an official name; it walks on its roots, attacks with its mouth and vines, and the white spot below its flower head is its weak point | The original name and weak point are kept; its level, drops, and ecological role are [Original to this project] |
| **Original-work scene / descriptive names** | A giant venus-flytrap-type monster and a land-anemone-type monster appear in original-work scenes; the SAO Wiki uses Giant Venus Fly Trap and Land Anemone as descriptive English labels, not confirmed as official in-game names | The Chinese 「巨型捕蠅草」("giant venus flytrap") and 「陸生海葵」("land anemone") are used only as descriptive names, never passed off as official monster names |
| **Anime difference** | The anime draws the Pneuma Flower's growing point as a small shrine-like structure; the novel describes a large flower bed at the summit with a glowing white stone and groove at its center | This document uses the novel's white-stone flower bed as the map baseline; the anime shrine is filed in `rumors/` for comparison |
| **Source conflict** | Both the novel and the anime dialogue place the Hill of Memories on the south side / south end of this floor and the Forest of Giant Flowers at the north end; the current SAO Wiki pages for Floor 47 and the Pneuma Flower instead describe the Hill of Memories as a northern area | **The original work's southern placement is adopted**; the Wiki's direction is not adopted, and the conflict is recorded here and in `rumors/` |
| **Non-canon game material** | *Sword Art Online: Integral Factor* sets this floor's floor boss as Leia the Legion Butterfly (萊婭・軍團蝶) and has a Garden Tarantula dungeon boss; that game also has areas such as Fertile Garden, the Hill of Memories dungeon, and the 47F Labyrinth | The boss name may be adopted but must be labeled as non-canon game material; its moves, arena, drops, and LA are all [Original to this project]. The Garden Tarantula's placement is explained in the adaptation note below |
| **Not depicted in the original work** | The floor boss's canon name and fighting style, the labyrinth area's official name and internal structure, Floria's complete districts and NPC roster, the interior of the Forest of Giant Flowers, this floor's exclusive quest chain, exact prices / monster levels / drop rates, and music track titles | None of this may be written as original-work data; this document completes the playable spec as [Original to this project] |
| **This project's spec** | The 5.4 km diameter comes from the project INDEX; the Act V recommended levels, boss HP bars, raid size, inn prices, and material ladder come from `systems/progression-curve.yaml` | These are co-creation balance baselines, not original-work canon numbers |

### Name Notes

- **Floria (芙洛莉亞)**: the Chinese transliteration of Floria／フローリア. Other Chinese sources also write 「芙洛莉雅」or「弗洛麗亞」; this document follows the project INDEX and gg's designated name 「芙洛莉亞」. This is not a renaming of the original-work location.
- **Flower City (繁花之城)**: the project INDEX's Chinese theme name, used to summarize Floria and the whole floor's garden scenery; the original work's official common name remains *Flower Garden*, and the main town's official name remains Floria.
- **Hill of Memories (回憶之丘)**: a literal translation of Hill of Memories／思い出の丘; not changed to an invented name such as 「追憶之丘」.
- **Forest of Giant Flowers (巨大花之森)**: a literal translation of Forest of Giant Flowers／巨大花の森.
- **Pneuma Flower (靈魂之花)**: the Chinese translation of Pneuma Flower／プネウマの花; *pneuma* carries the sense of "breath / soul." This name is not an item newly invented by this project.
- **Leia the Legion Butterfly (萊婭・軍團蝶)**: the Chinese translation of Leia the Legion Butterfly, sourced from the non-canon game; it is not the original work's floor boss name.
- **Garden Tarantula (庭園狼蛛)**: the Chinese translation of Garden Tarantula／ガーデン・タランチュラ, sourced from the non-canon game. The original game places it in the Hill of Memories dungeon; to avoid conflicting with the canon Silica route, this project **relocates it to the Forest of Giant Flowers**. This relocation is [Original to this project], and it must not be claimed that the original work's Hill of Memories had this boss.
- The settlements, shops, NPCs, quests, labyrinth mechanisms, and music track titles newly added in this document are all [Original to this project], and are labeled in their respective sections or files.

### Main Research Sources

- [SAO Wiki: 47th Floor (Aincrad)](https://swordartonline.fandom.com/wiki/47th_Floor_(Aincrad)) (terrain, Floria, known locations; its Hill of Memories direction conflicts with the original work — see the table above)
- [SAO Wiki: Hill of Memories](https://swordartonline.fandom.com/wiki/Hill_of_Memories)
- [SAO Wiki: Pneuma Flower](https://swordartonline.fandom.com/wiki/Pneuma_Flower)
- [SAO Wiki: Garish Gerbera](https://swordartonline.fandom.com/wiki/Garish_Gerbera)
- [SAO Wiki: Giant Venus Fly Trap](https://swordartonline.fandom.com/wiki/Giant_Venus_Fly_Trap)
- [SAO Wiki: Land Anemone](https://swordartonline.fandom.com/wiki/Land_Anemone)
- [SAO Wiki: Sword Art Online Episode 04](https://swordartonline.fandom.com/wiki/Sword_Art_Online_Episode_04) (the anime's southern placement of the Hill of Memories and its shrine-like growing point)
- [SAOIF Wiki: World Map](https://saointegralfactor.fandom.com/wiki/World_Map)
- [SAOIF Wiki: Bosses](https://saointegralfactor.fandom.com/wiki/Bosses)

## 1. Spatial Structure & Map Topology

This floor's diameter is **5.4 km** per the project INDEX. The map skeleton is deliberately kept simple so the canon directions read at a glance: **Floria sits center-south, the Hill of Memories is in the south, the Forest of Giant Flowers is in the north, and the labyrinth tower is added by this project in the northeast [Original to this project]**. In town, players fall in love, buy flowers, and wait for escorts; the moment they leave town, the routes split into two entirely different senses of time — "head south to save a familiar" and "head north to clear the floor."

- **Main town: Floria (芙洛莉亞／フローリア)**
- **Teleport Gate plaza**: the circular plaza is almost entirely occupied by flower beds, leaving only two narrow paths crossing in a cross; the beds are edged in red brick and planted with unnamed grasses and flowers. Stepping out of the Teleport Gate, you first smell pollen and sun-warmed red brick; your soles tread a narrow stone path while flower leaves on both sides brush against your trouser legs.
- **Main street**: beyond the plaza, the street is still surrounded by a sea of flowers; in the original-work scenes, most of those around are couple players strolling hand in hand or arm in arm. This is not system-forced pairing — the player community has turned a safe, beautiful, well-supplied main town into a dating spot.
- **South-gate silver-white flower arch**: a huge arch woven from fine silver-colored metal, covered in vines and white flowers; the main street passes through it and becomes a road set between green hills, vanishing into the spring haze. It is this floor's most important visual threshold: inside the arch is the main town's safe zone; outside it is a field where people die.
- **Flower-Bed Management Office, dating-goods street, and Three-Day Pavilion escort counter**: the original work does not depict Floria's complete districts. This project adds three functional areas [Original to this project] — the management office handles flower-bed rotation and plaza order; the goods street sells bouquets, picnic food, spices, and souvenirs; the escort counter only registers "people who need accompaniment to the Hill of Memories" and **does not buy, gather by proxy, or sell Pneuma Flowers**. On the counter wall there is only one rule: "The flower recognizes only the one who lost it."
- **Inn prices**: per the Act V baseline, a basic room is 900–2,200 Col per night; a double room facing the flower beds may exceed the basic price, but that is this project's economic design, not original-work pricing.

- **The southbound road and the Hill of Memories (回憶之丘／思い出の丘)**
- Heading south out of the south gate, the road crosses grassy hills covered in flower thickets. In the original work, Kirito and Silica encounter plant-type monsters not long after leaving town; this road looks like a spring outing, but it is in fact Floor 47-level field.
- The Hill of Memories is a field dungeon. A stream and bridge stand before its entrance; past the bridge, a red-brick road climbs the steep hill flanked by flower beds, with essentially no forks. Plant-type monsters spawn in the flower thickets beside the road, and land-anemone-type monsters lurk near the road surface, bursting out only when a trap is stepped on.
- The summit is an aerial-garden-like space of trees and flower beds; in the large central flower bed sits a glowing white stone with a small groove. Only when the tamer who lost the familiar arrives in person does the Pneuma Flower bloom in the white stone's groove: seven white petals, five yellow stamens, two green leaves, and a water droplet condensed at the flower's heart that can revive the familiar.
- **Bridge-side risk**: on 2024-02-24, *Titan's Hand* ambushed flower-bearers beside the entrance bridge to seize the flower. This project therefore makes the bridge an information node for escort quests: returnees are at their most vulnerable, because everyone knows you may have just obtained a flower; but patrols must not interrogate tamers about whether they obtained a Pneuma Flower — they may only offer accompaniment and route information, lest rescue become surveillance.

- **North end: Forest of Giant Flowers (巨大花之森／巨大花の森)**
- The original work mentions only that it lies at this floor's north end and does not depict its interior. This project designs it as the spatial opposite of the Hill of Memories [Original to this project]: the Hill of Memories is a single unforked steep road, while the Forest of Giant Flowers is a three-dimensional labyrinth where flower canopies blot out the sky, stems stand like pillars, and the ground is cut into multiple false paths by fallen petals and spider silk.
- The giant flowers' petals open and close with the sky-dome light, changing which "flower bridges" are walkable and where the shadow bands fall; there is no magic, only plant phototropism, stem elasticity, and spider-silk tension. Players must read flower shadows and the direction stems bend, not wait for the system to light up signposts.
- The **Garden Tarantula (庭園狼蛛)** holds the silk flower platform at the forest's center. It is not a canon Hill of Memories boss; this project moves it here as the Forest of Giant Flowers' optional dungeon boss and an obstacle on the labyrinth supply route.

- **Eastern satellite settlement: Honeybell Village (蜜鐘村) [Original to this project]**
- A settlement of flower farmers, beekeepers, and spice processors, with copper bells hung from the roofs that tell the time by flowering season. The village does not produce Pneuma Flowers and does not sell "revival guarantees"; it supplies pollen antidotes, spices, picnic food, and flower-material cargo packs bound for Lindarth on Floor 48 and Algade on Floor 50.
- Honeybell Village is the suggested relay point of the Cloud-Sail Caravan economic line: Floor 47 produces flower materials and spices, Floor 48's artisans process them, and Floor 50's market sells them. This linkage is not an existing original-work foreshadowing.

- **Western outpost: Tamers' Rest (馴獸師休憩所) [Original to this project]**
- A row of low stone houses and familiar drinking troughs where tamers who have hurried from afar can rest, confirm their three-day deadline, and look for escorts. No memorial plaques for successful revivals hang on the wall — only blank wooden plaques, so that those who did not make it in time can also leave a name without having to explain themselves to anyone.
- This outpost's design principle is **do not commodify grief**: no souvenirs, no admission fee, and the Pneuma Flower is not turned into a scenic attraction.

- **Labyrinth area: Coronet Labyrinth Tower (花冠迷宮塔) [Original to this project]**
- Located on the northeastern rim, the tower body is wrapped in giant vines and flower tiles, but at intervals riveted steel rings and maintenance ladders show through, reminding players this is still a city of steel. The entrance is not the main gate at the tower's foot but between three flower platforms; only when the platforms' shadows overlap does the counterweighted stone door reveal a passable gap.
- Inside the labyrinth, "pollen concentration" replaces magic traps: high-concentration zones shorten detection range, make breathing sound heavier, and blunt the judgment of Sword Skill pre-motion; ventilation shafts and water channels can dilute the pollen. The clearing group must rotate vanguard and rearguard; no one can tough out the whole stretch alone.
- The tower-top boss room is a circular flower platform paved with finely carved flower tiles, ringed by steel railings and the huge shadow cast by the floor above's underside. **Steel visibility: 35%** (Act V spec, stated explicitly): however many flowers there are, looking up you still see rivets, trusses, and the sea of clouds at the rim.

```text
[Forest of Giant Flowers] (north end · original-work place name / interior original)
│
[Tamers' Rest] ──(west-hill path)──> [Floria] ──(flower-material avenue)──> [Honeybell Village] ──> [Coronet Labyrinth Tower] ──> [Boss room]
(original) │ Teleport Gate plaza (original) (northeast · original)
│ south-gate silver-white flower arch
▼
[southbound grassy-hill road] ──> [stream bridge] ──> [Hill of Memories] (south side · original-work canon)
```

## 2. Core Scenario & Events (Main Arc & Quests)

- **Historical anchor**: the SAO Wiki states Floor 47 was reached and cleared around November–December 2023; the primary source has not yet been verified to a precise date, so this document writes only an "approximate time" and does not invent a clearing date, casualty list, or LA winner. The Silica event of 2024-02-24 took place after the floor had already been cleared; players are revisiting an opened floor, not pioneering it for the first time.

- **Clearing main line: *The Legion in the Pollen* (《花粉裡的軍團》) [Original to this project]**
- The clearing group's problem is not finding the labyrinth, but that pollen makes information fail: detection range shrinks, footsteps are absorbed by fallen petals, and monsters hide in flower thickets showing only mouthparts the same color as the petals. Worse, Floria's dating crowds and the tamers' escort routes share the south gate; if a clearing supply cart blocks the road, someone racing a three-day deadline may not make it in time.
- The advance runs in three stages: **separation** — establish three routes in Floria (clearing supply, dating crowds, tamer escorts) that do not interrogate one another; **survey** — cross the Forest of Giant Flowers, recording the giant flowers' opening and closing and the false paths created by the Garden Tarantula's silk; **tower assault** — push into the Coronet Labyrinth Tower under rotating pollen concentration and face the Legion Butterfly Leia's butterfly swarm and scale-powder suppression.
- The emotional core is not "defeat a beautiful boss," but that the clearing group must admit: the most precious thing on this floor is not a drop, but a flower that cannot be bought, cannot be seized and stockpiled, and can only be awakened personally by the one who lost something. Whoever treats the Pneuma Flower as merchandise stands on *Titan's Hand*'s side.

- **Representative side quests** (full scripts in `quests/`) [Original to this project]:
- ***Within Three Days* (《三日之內》)**: escort a tamer who has lost her familiar to the Hill of Memories. The deadline is real, route information is being sold at high prices, and someone is waiting by the bridge for returnees. Players may escort by force, buy information and reroute, or use a decoy party to split attention; but whichever road they choose, they cannot pick the flower for her, nor guarantee she will arrive in time.
- ***The Flower Beds Do Not Speak* (《花壇不說話》)**: Floria's flower beds keep being turned over, and someone suspects orange players are using dating customers as cover to hide stolen goods. Players must find the real hider without surveilling couples or publishing private letters. Safety and privacy must both hold, or the Flower-Bed Management Office would rather absorb the loss itself.
- ***The Garden Tarantula of the Forest of Giant Flowers* (《巨大花之森的庭園狼蛛》)**: spider silk seals the supply flower bridge to the labyrinth tower. Players may cut the anchor points, open water channels to dilute the silk's stickiness, or lure the tarantula off its platform with pollen bait; setting fire is fastest, but it burns a season of Honeybell Village's flower materials and makes the forest ecology strike back in later quests.
- ***Shadow of the Legion Butterfly* (《軍團蝶的影子》)**: pre-boss reconnaissance. Players must distinguish Leia's true body from the false shadows cast by the swarm, and record scale-powder concentration, wing-membrane weak points, and Switch windows. The information broker's "weak to water" claim is only half true: water makes the scale powder heavier, but also makes the flower-tile floor slippery; the clearing group must verify it themselves.

## 3. Key Characters & NPCs

All of the following characters are [Original to this project]; the original work provides no Floria NPC roster, and they must not be written as canon characters.

- **Flower-bed keeper Mira Fenn (花壇管理人・米菈・芬恩)** — a system-resident NPC responsible for rotating the Teleport Gate plaza flower beds and maintaining the south-gate flower arch. She remembers the date each flower bed was last trampled, but refuses to record who confessed beside which bed. Her catchphrase: "Flowers can be replaced; what people said — don't archive it for them." See [`npcs/npc-mira-fenn.md`](./npcs/npc-mira-fenn.md).
- **Tamer escort Seren Voss (馴獸師護送人・賽蓮・沃斯)** — an original player character who has long accompanied people who lost their familiars down the southbound road. Her own familiar once failed to make the three-day deadline, so she never says "you'll definitely make it in time," only "we leave now." See [`npcs/npc-seren-voss.md`](./npcs/npc-seren-voss.md).
- **Flower-market broker Otto Glynn (花市經紀・奧托・格林)** — an original player character who sells route information, flower-material futures, and dating goods. He does not seize flowers; he only sells information dear when others are most desperate. His malice is pricing, not the knife. See [`npcs/npc-otto-glynn.md`](./npcs/npc-otto-glynn.md).
- **South-gate patrol captain Iris Kahn (南門巡邏隊長・伊莉絲・卡恩)** — an original player character responsible for patrolling from the south gate to the stream bridge. She insists patrols may only offer accompaniment and must not interrogate returnees about whether they obtained a Pneuma Flower; this rule puts her at odds with information brokers and part of the clearing group. See [`npcs/npc-iris-kahn.md`](./npcs/npc-iris-kahn.md).

## 4. Monster Ecology & Floor Boss

- **Field ecology chain**:
- ***Garish Gerbera* (ガリッシュ・ガーベラ)**: a man-eating-flower-type monster that walks on its roots and attacks with its mouth and vines; the white spot below its flower head is its weak point. This project sets its level at about Lv.62–64 [Original to this project]; it appears on the southbound road and in grassy-hill flower thickets, luring prey close with its vivid flower head, then binding their ankles with vines.
- **Giant venus-flytrap-type monster (巨型捕蠅草型怪物)**: swallows approaching players with its giant flytrap form. This project does not invent an official name for it; its level, drops, and habitat division are [Original to this project]. They mostly lurk at the Forest of Giant Flowers' edge and in damp hollows; the sound of their leaves opening and closing is the only warning.
- **Land-anemone-type monster (陸生海葵型怪物)**: lurks near the Hill of Memories road surface and catches those who step on its trap with sticky tentacles. In the anime it triggers only when the trap is stepped on; this project keeps that mechanism and designs "check whether the petals on the ground are unnaturally flat" as a learnable reading skill.
- **Pollen bee swarms and butterfly swarms [Original to this project]**: low-level group monsters that threaten players not with high damage, but by obscuring vision with pollen, interfering with detection, and herding players into man-eating-flower territory. They are the ecology chain's "information pollution source" and the field tutorial for the Legion Butterfly boss mechanics.
- **Garden Tarantula (庭園狼蛛)**: the Forest of Giant Flowers dungeon boss, fighting with silk roadblocks, fallen-petal cover, and flower-platform height differences. The original game places it in the Hill of Memories dungeon; this project relocates it to the Forest of Giant Flowers, for the reasons and labeling in the source-layer table.

- **Floor boss**: **Leia the Legion Butterfly (萊婭・軍團蝶)** — 7 HP bars, recommended raid 36–48 players, per the Act V spec. (The name is from *Integral Factor*, non-canon; see the source-layer table.) Its threat is not magic, but the information collapse caused jointly by swarm numbers, scale-powder obscuration, wing airflow, and flower-platform terrain. Thrusts can break the wing-membrane joints, and water-channel washing makes the scale powder heavier; this translates the game version's Thrust / Water weaknesses into physical mechanics without introducing elemental magic. See [`boss.md`](./boss.md).

## 5. Full-Sensory Environment & Music

- Environmental physics and five-senses spec: see [`environment.yaml`](./environment.yaml)
- Town / field / Hill of Memories / labyrinth / boss music spec: see [`audio.md`](./audio.md)
- Source lore, version differences, and rejected online claims: see [`rumors/`](./rumors/)

> There is no magic on this floor. The Pneuma Flower's revival effect is an SAO system item rule; every other wonder — pollen obscuration, giant flowers opening and closing, silk roadblocks, swarm airflow, the labyrinth stone door — is explained by plants, weather, architectural mechanisms, and system Sword Skill light effects.

## 6. Engine-Loadable Spec & Bible Compliance (Tech Spec & Bible Compliance)

> This section is a deepening draft [Original to this project], completed after an audit against compliance checklists A–E; to be submitted once as a Tier 2 compatible expansion after PR #55 merges, with no proactive push while queued.

### 6.1 Numeric Comparison (CORE_MECHANICS_SPEC / progression-curve)

| Item | This floor's spec | Bible baseline |
| :--- | :--- | :--- |
| Act / tier | Act V (41–50), Hero epic floor | STRATA_BIBLE: 47 is a Hero floor, steel visibility 35% |
| Steel visibility | **35%** | Act V 35% |
| Diameter | 5.4 km | Within the Act V 6.0→5.1 km band; INDEX value |
| Recommended level | Lv.62–66 | Act V player level band 56–70 |
| EXP_to_Next | Lv.62: 248,374 / 63: 255,836 / 64: 263,399 / 65: 271,063 / 66: 278,829 | `round(120*Lv^1.85)` |
| HP_Max | Lv.62: 11,790 / 63: 12,005 / 64: 12,221 / 65: 12,437 / 66: 12,654 | `round(250+(Lv-1)*140+(Lv-1)^1.52*5.8)` |
| Attributes | STR/AGI only, no INT/MP | CORE_MECHANICS_SPEC |
| Boss | 7 HP bars, raid 36–48 (baseline 42) | Act V 6–7 bars, 36–48 players |
| Materials | Damascus folded steel, platinum mithril, pure crystal cores | Act V ore ladder, no skipping acts |
| Inn | Basic 900–2,200 Col | Act V economy band |

### 6.2 Zone Tags & Map Fog of War

| Area | Zone tag | Notes |
| :--- | :--- | :--- |
| Floria main town / Teleport Gate plaza | `safe_zone` | The south-gate silver-white flower arch is the boundary |
| Honeybell Village, Tamers' Rest | `safe_zone` | Original settlements |
| Southbound grassy hills, Forest of Giant Flowers, Hill of Memories | `field` | The Hill of Memories is a field dungeon; crystals are usable (in the original work Kirito gives Silica a teleport crystal) |
| Coronet Labyrinth Tower | `labyrinth` | Original labyrinth |
| Boss room | `labyrinth` | Not an anti_crystal_zone; the original work's crystal rules are not altered |

A new player's map lights up only Floria's Teleport Gate main town; field and labyrinth areas must be walked in person or bought as maps (Otto's information line).

### 6.3 NPC Five-Class Mapping (CORE_MECHANICS_SPEC)

| NPC | Five-class assignment | Knowledge boundary |
| :--- | :--- | :--- |
| Mira Fenn (米菈・芬恩) | Quest resident | Flower beds / flowering seasons; does not know the boss room |
| Seren Voss (賽蓮・沃斯) | AI clearing-companion type (escort) | Southbound route / Pneuma Flower rules; does not guarantee the deadline |
| Otto Glynn (奧托・格林) | Information broker | Prices / schedules / folk information, true and false mixed |
| Iris Kahn (伊莉絲・卡恩) | Town-guard type (patrol) | South-gate bridge-side risk; does not interrogate returnees |

Merchant / blacksmith / tailor functions are carried by Honeybell Village workshops and Floria's goods street (original); no cross-floor characters are invented. All character_ids carry the f047 prefix; no duplicate persons are created.

### 6.4 Sword Skill Frame Data (LA *Seven-Petal Oath*'s exclusive skill *Petal-Heart Thrust*)

Representative skill: `skill-f047-petal-heart-thrust`, *Petal-Heart Thrust* (《花心一刺》), a **rapier, 1-hit** thrust; hit count and trajectory are mutually derivable (single-point thrust), and frame-data units are uniformly ms.

```json
{
  "skill_id": "skill-f047-petal-heart-thrust",
  "weapon_type": "rapier",
  "required_proficiency": 650,
  "trail_color": "淡粉金白",
  "pre_motion_ms": 420,
  "post_motion_delay_ms": 900,
  "post_motion_delay_ms_weakpoint_hit": 450,
  "hits": [
    {"at_ms": 420, "damage_mult": 2.4, "damage_type": "Thrust", "root_impulse": 0.6, "hitstop_ms": 55}
  ],
  "notes": "No cooldown bar; balance comes from post-motion delay. Hitting a weak point such as a wing-membrane joint halves the delay. Not a Unique Skill."
}
```

### 6.5 Engine Loading (TECH_STACK_AND_ENGINE_MANUAL / ART_DIRECTION_BIBLE)

- Rendering: Three.js WebGPURenderer + TSL, falling back to WebGL2; the single-shell engine streams this floor on demand, disposes on floor change, targeting 60fps and Draw Calls < 120.
- Physics: Rapier3D WASM; ground friction reads `environment.yaml` tactile_surfaces.friction directly (0.52–0.74, within the 0.18–0.82 band).
- Environment driving: `lighting.sunlight_kelvin_noon=5600`, `wind.speed_m_s_range=[1.5,5.5]`, and `mist_system` (pollen mist) drive light / wind / mist; ACES + Selective Bloom + 2% Film Grain.
- Art scale rules: 1 unit = 1m, Y-up; boss room diameter 52m (≥40m), ceiling height 22m (≥18m); labyrinth corridor width ≥3.6m; door frame 2.3×1.3m; characters 7.2–7.5 heads tall; PBR Albedo forbids pure black / pure white.
- Assets: concept art WebP/JPG, single file ≤500KB; boss model .glb compressed to 2–5MB, Tripo3D/Meshy → decimation → Mixamo rigging → gltf-transform; large assets hosted externally and registered in the manifest.
- Audio: Web Audio HRTF reading `spatial_acoustics`; existing sfx IDs are referenced (combat-switch-dash, item-crystal-shatter, sys-teleport-gate, etc.); no new server-wide IDs are invented.
- Save data: world_flags (flag_f047_*) are written into the save-schema, covering four flag groups: the three-day escort, flower-bed privacy, forest ecology, and Leia intelligence.

### 6.6 Cross-Floor Connectivity

- Below: the Pneuma Flower rules and emotional echo of the Floor 35 Silica event (summarized only, not rewritten); while Floor 46 is unbuilt, the southbound supply line connects via its INDEX theme.
- Above: Floor 48 Lindarth's artisans process flower materials / scale-powder coatings (the Cloud-Sail Caravan F048↔F050 trade-corridor node is not altered; this floor is the flower-material supply end); Floor 50 Algade sells them.
- Long line: the Cloud-Sail Caravan economic history (flower-material and spice supply); no unregistered long-line nodes are added.

### 6.7 Six-Dimension Self-Evaluation (NARRATIVE_CRAFT_STANDARD, out of 100)

| Dimension | Self-score | Basis |
| :--- | :---: | :--- |
| Worldview & ten-act fit | 18/20 | Act V 35% steel, Hero density, no magic, levels/boss/materials on-curve |
| Five senses & physical realism | 18/20 | environment.yaml fully specs pollen / red brick / stream sound / fallen-petal friction |
| Narrative tension & human depth | 18/20 | Three-day deadline, privacy vs. safety, information-pricing ethics, ecological trade-offs |
| Interaction structure & playability | 13/15 | 4 quests with dual solutions + flags, NPC personas, boss Switch windows |
| Cross-floor foreshadowing & ecology linkage | 13/15 | Floor 35 echo, Floor 48/50 caravan supply, Cloud-Sail node |
| Zero-filler refinement density | 8/10 | The source-layer table compresses information; some decorative sentences remain deletable |
| **Total** | **88/100** | Deepening goal: re-evaluate after adding quest state-machine diagrams and items/ registration |

### 6.8 Bible Compliance Table (Audited Deviations & Corrections)

| Deviation | Correction |
| :--- | :--- |
| Steel visibility not stated as a % (audit misread "about 35%") | README and environment.yaml explicitly state **35%** and `steel_visibility_percent: 35` |
| Missing tech section | Section 6.5 adds engine / physics / art / asset budgets |
| Missing six-dimension self-evaluation | Section 6.7 |
| Boss phases 70/35 inconsistent with the template's 60/25 | boss.md aligned to the template 100–60 / 60–25 / 25–0 |
| Boss room ceiling height not stated | boss.md explicitly states a 22m ceiling |
| environment missing sub_zones / mist / acoustic dB | environment.yaml fields added |
| audio not referencing existing bgm/sfx IDs | audio.md ID mapping added |

### 6.9 Second-Round Deepening Supplement (reference-pack-2 A47 + Group C)

**Naming comparison (Group C §1)**: Floria is a town name directly themed on Latin *flora* (flower); no official etymology explanation was found, so it serves as design reference. *Pneuma* is Greek for "breath / soul." Field areas use English descriptive names (Hill of Memories / Forest of Giant Flowers) while towns use European coined words, matching the original work's division. The boss name "Leia the Legion Butterfly" fits the mid-floor "proper name + the + species/title" pattern (IF non-canon; labeling maintained). The LA *Seven-Petal Oath* (《七瓣誓約》) follows the "X of Y" armor / special-drop naming style (original to this project); the exclusive Sword Skill *Petal-Heart Thrust* (《花心一刺》) has entirely original frame data (the original work publishes no millisecond data, Group C §6.2), with post-motion 900ms in the high single-hit band and 450ms on weak-point hits as this floor's mechanism.

**Canon-event anchor supplement**: this floor was reached and cleared around November–December 2023 (timeline anchor). After the 2024-02-24 return ambush, Kirito used a Corridor Crystal to send Titan's Hand to the Black Iron Palace prison on Floor 1 under the "Army's" custody; during the standoff Kirito relied on the level gap and Battle Healing's automatic recovery to intimidate, winning with no named Sword Skill — so this floor's *Within Three Days* escort quest does not design "force through by Sword Skill" as the correct solution; information and patrol accompaniment are this floor's solution (original design rationale, noted as such).

**Monster-ecology anchor supplement**: the land-anemone-type monster is a large purple anemone form with pink sticky tentacles, lurking near the road surface and triggering as a trap-like binding (anime depiction); this floor places it along both sides of the steep red-brick road and beside the stream bridge, consistent with the original-work scenes. The giant venus flytrap and Garish Gerbera are flower-type monsters on the floor's monster list (names canon, numbers original).

**Town-layout comparison (Group C §4)**: Floria centers on the Floria Teleport Gate Plaza, with the shortest main-street supply lines; the dating-goods street and inns line the main street, the management office / escort counter adjoin the plaza, residences and player shops sit on the periphery, and the south gate leads to the field — the street-level layout is original to this project, while the function list has original-work basis. Town character: everyday / dating type (soft-sounding place name), forming an Act V industry chain with Floor 48's industrial type and Floor 50's commercial-hub type.

**Economy-anchor calibration (Group C §5)**: taking this floor's inn night at 900–2,200 Col as 1 unit, meals derive at about 0.2–0.3 units, equipment repair about 1–2 units, and a same-floor named weapon about 200–300 units; the Pneuma Flower is given no sale price (canonically priceless and not gatherable by proxy; maintained). Teleport / healing crystal NPC prices are not stated in the original work, and this floor does not set canon prices of its own.

**Art parameters (Group C §9)**: red-brick road surface roughness 0.80–0.90 / metalness 0; south-gate silver-white flower arch brushed steel roughness 0.25–0.45 / metalness 1.0, vine-covered areas roughness 0.70–0.90; petals roughness 0.55–0.70, translucency simulated with slight emissive (not magic); stream water roughness 0.02–0.10. Dual color temperatures: noon key light 5,600K (Act V band), with inn window light 2,700K and labyrinth torches 1,800K as fill lights.

**Implementation points (Group C §10)**: WebGPURenderer requires `await renderer.init()`; Sword Skill light trails use TSL emissiveNode and the scale-powder mist uses TSL node materials (not ShaderMaterial); Rapier3D characters use a Kinematic Character Controller (capsule), Sword Skill hits use capsule sweeps to prevent missed judgments, and floor changes release via `world.free()`.

### 6.10 Third-Round Unified Spec Application (reference-pack-3 §0)

**Level band**: center Lv.64 (formula 10 + 1.15×47 ≈ 64); the recommended band 62–66 overlaps adjacent floors by ≥40%, with center difference about 1.15 levels/floor and no regression within the act; field monsters keep fixed threat without full scaling, and downward syncing is used only for event assistance.

**Price basis (choose one and note it; do not mix)**: the inn uses the repo progression-curve Act V band 900–2,200 Col (median 1,550) as this floor's basis; the §1.5 service formula `50×1.035^46≈243` is inconsistent with the repo band, so this floor does not use that formula to price inns, using only `base_col=30×1.035^46≈146 Col` to calibrate ordinary field-monster drops (elites ×2.5–4 ≈ 365–584, field bosses ×10–20). Basic consumables keep canon fixed prices (black bread at the 1 Col level), level-appropriate equipment rises +3.5%/floor, real estate is anchored item by item, and act-boundary jumps are ≤15%.

**Income formula**: expected income baseline per floor ≈ inn median ×50 = 77,500 Col (7 nights' lodging ≈14%); faucet/sink 1.05–1.15. Quest rewards = hourly_income × quest_hours × {short 0.75, standard 1.0, long 1.25, group 1.5}; this floor's four quest rewards are calibrated accordingly and do not exceed the Act V band. The quest-reward formula has no canon source and is labeled design reference.

**Boss damage %HP (before mitigation; denominator = Lv.62–66 qualified-gear HP)**:

```yaml
boss_damage_pct_hp:
  wing_blade_low_sweep: {tank: 0.08, non_tank: 0.22, telegraph_s: 1.2}
  scale_powder_fan_raidwide: {all: 0.30, telegraph_s: 2.5}
  shadow_glide_tankbuster_unmitigated: {tank: 0.80, non_tank: ">=1.0", telegraph_s: 1.5}
  withering_dive_mechanic_fail: {all: "0.50-1.00", telegraph_s: 2.0}
  enrage: {type: soft, per_hp_bar: "+10-15% dmg/atk_speed"}
```

Instant-kill-class moves have telegraphs ≥1.5s (above the bible floor of 0.8s); enrage has no canon source and is labeled original to this project.

**NPC template application**: the four NPCs' daily_routine is evaluated by package_stack (quest_override 100 > sleep 80 > work 60 > lunch 50 > evening_social 40 > fallback 0); business windows and routine times have no canon source and are labeled original. knowledge_boundary has three tiers (knows_well / heard_of with confidence caps of 0.7 for adjacent floors and 0.4 for distant floors / unaware); rumors decay ×0.9 per hop, with cross-floor delays of 1 day for adjacent floors and 3–7 days for ≥3 floors. Mira knows_well flower beds and flowering seasons, unaware of boss mechanics; Seren knows_well the Pneuma Flower rules, heard_of Legion Butterfly intelligence; Otto is mainly heard_of, with confidence not shown to players (the true-and-false-mixed information design); Iris knows_well bridge-side risk, unaware of returnees' identities (deliberately not recorded).

**Quest state machines (engine-loadable)**:

```yaml
quest_state_machines:
  quest-f047-three-days: [available, escorting, hill_reached, returning, completed, expired]
  quest-f047-flowerbeds-keep-secrets: [available, investigating, choice_privacy, choice_security, completed]
  quest-f047-garden-tarantula: [available, tracking, boss_engaged, ecology_choice, completed]
  quest-f047-shadow-of-the-legion: [available, intel_gathering, labyrinth, boss_ready, completed]
```

**Six-dimension re-evaluation (after adding state machines and the unified spec)**: ten-act fit 19/20, five senses 19/20, tension 19/20, interactivity 14/15, cross-floor 14/15, zero-filler 9/10, **total 95/100** (to be re-evaluated after items/ LA formal registration and design-spec.yaml and state-machine diagrams are completed: zero-filler 10/10, the rest as before).

**Quest state-machine diagram**:

```mermaid
stateDiagram-v2
  [*] --> available
  available --> escorting: accept escort
  escorting --> hill_reached: reach the Hill of Memories
  hill_reached --> returning: obtain the Pneuma Flower
  returning --> completed: return to the safe zone
  escorting --> expired: exceed the three-day deadline
  expired --> completed: Seren walks it through with you (no-flower ending)
```

## Community Invitation & Courtesy Clause

👋 **歡迎其他人補充想法，我們會負責整合進去並註明是誰做的。Everyone is welcome to contribute ideas!** Although this floor is claimed and curated by @roblox01011, ideas of every kind are welcome in the comments — quests, NPCs, boss mechanics, scenes, music, or numeric calibration. The keeper will integrate contributed ideas into this floor's documents and credit who proposed them, with thanks.

**Courtesy clause（禮讓條款）**：如其他人需要這一層，優先給他們；我們這份當作幫他們提供其他方面的想法，歡迎取用整合並註明出處即可。If anyone else needs this floor, priority goes to them; this submission is offered as ideas for them to draw on and integrate, with attribution appreciated.
