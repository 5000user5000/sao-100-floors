---
floor: 34
name_zh: "第 34 層：競獵之森與獸道哨站"
name_en: "Floor 34: Hunting Grounds of the Beast Roads"
status: "beta3d"
floor_keeper: "@jacky013579"
canon_anchor: false
diameter_km: 6.7
recommended_level: "46-50"
biome: "Regulated hunting grounds: sparse forest, beast-road grassland, stream valley, rock ridge, and ancient forest edge"
ai_assisted: true
ai_role: "Human keeper set the theme (ecology state machine + guild hunting-rights bidding) and mechanics; AI assisted with structured expansion, Act IV numeric alignment, and the English edition, revised after canon/red-team/sensory review, pending the keeper's verbatim review"
human_curator: "@jacky013579"
---

# Floor 34: Hunting Grounds of the Beast Roads

> [中文主頁](./README.md) | [Bestiary](./monsters.md) | [Economy](./economy.md) | [Art Prompts](./art-prompts.md) | [Floor Boss](./boss.md) | [Audio Spec](./audio.md) | [Spatial Map](./map.yaml) | [Sensory Environment](./environment.yaml)

> Step out of the Teleport Gate and the smell hits first — pine resin and beast hide. Then the hourly horn from the watchtower to the northwest, muffled to a low note through the sparse forest. The beast road underfoot is packed hard as rammed earth; last night's dew still pools in the hoofprints, cold then slippery under your boot. The notice board in Waystation Town carries a single line: **These hunting grounds are not ownerless. Hunt too hard, and the whole floor hunts you back.**

This floor is entirely free-original, with no canon anchors; every place name, NPC, boss, and institution is original to this project. It is the ecology/progression transition floor of Act IV, "Deep Forests, Steep Peaks, and Guild Territories" (F031–F040): no multi-city epic, just one computable system pursued stubbornly — the **ecology state machine**.

## 1. Spatial Structure & Map Topology

- **Teleport Gate town: Waystation Town (floor center)** — a timber-and-stone town at the crossing of the beast roads, built of logs, rough stone, and hide tents. Core facilities: the bidding hall (weekly sealed-bid hunting-rights auctions), the weighing station and leather workshop, the watchtower (herd-movement observation for the whole floor), the inn (700–900 Col/night, aligned with the Act IV inn band of 600–1,100 Col), and the hunting notice board (population index and hunting-rights ownership per zone, updated hourly). Waystation Town is a safe zone; monsters cannot enter. Town-defense events always occur outside town, along the fence line and the beast roads.
- **Five hunting zones**: the floor is divided into five regulated hunting zones linked by beast roads, each with its own population index; rights to Zones A–D are auctioned weekly, Zone E is no-hunting:
  - **Zone A · Sparse Forest (NW, Lv.46–47)**: the entry hunting zone. The strongest pine-resin smell on the floor; downwind of the herd, the musk arrives before the animals do. Thick pine needles swallow half of every footstep.
  - **Zone B · Beast Road Grassland (N, Lv.46–48)**: the main migration artery; populations move fastest here, and hoofbeats are the background sound.
  - **Zone C · Stream Valley (NE, Lv.47–49)**: the water source. About three degrees cooler than town; boots are always wet. The omen of collapse is not a number — it is no longer hearing beast calls by the water, only the stream itself.
  - **Zone D · Rock Ridge (SW, Lv.48–50)**: highland mithril outcrops and rock-dwelling elite monsters. At noon the rock face is too hot to lean on, and sliding gravel underfoot gives away every position — stealth does not exist in this zone; guild bidding here is a contest of frontal strength.
  - **Zone E · Ancient Forest Edge (S, Lv.49–50)**: the no-hunting buffer where the labyrinth entrance lies; canopy blots out the sky, the ground is roots and leaf litter. Self-defense kills in the transit corridor are not punished, but kills grant no XP, Col, or drops; marks are judged by spawn zone, so luring monsters out of the buffer still counts as no-hunting kills, as do boundary kills.
- **Labyrinth: the Beast King Lair** — a cave system deep in Zone E, passages forking along natural beast roads; traps are falling rocks, startled herds, and scent lures. No magic. The boss room lies at its heart.
- **Steel-castle anchor**: the steel fence and riveted watchtower at the hunting grounds' edge (Act IV steel visibility ~30%); from the tower top, the shadow boundary of the floor above presses down on the ancient forest canopy.
- **Hidden area**: the Old Waystation Ruins behind Zone D's rock ridge — Cardinal-seeded background recording the overhunting incident before the hunting-grounds institution existed (side-quest clue). This floor's "history" is system-generated pseudo-history; NPCs believe it has always existed, and it explains where the institution came from.

```text
                    [B Grassland] ──> [C Stream Valley]
                   /        \            \
        [A Sparse Forest] ──  [Waystation Town]  [E Ancient Forest] ──> [Beast King Lair] ──> [Boss Room]
                   \        /            /
                    [D Rock Ridge] ───────────┘
```

Adjacency matches `zones.adjacent` in [`environment.yaml`](./environment.yaml); Waystation Town is itself a graph node (the impact terminus of collapsing herds). Coordinate spec (origin at town center, x east, y north, meters) is in [`map.yaml`](./map.yaml), schema aligned with Floor 80.

## 2. Core System: The Ecology State Machine

**Mechanism source**: SAO monsters are system-spawned; normal hunting would never deplete a population. This floor's hunting grounds are Cardinal's **dynamic respawn-quota subsystem**: each zone has a respawn quota, and when hunting pressure runs too high, Cardinal lowers that zone's respawn rate, population density, and drop tables, restoring them as pressure falls. The "population index" players see is the visualization of that quota — here, the institution and the system are the same thing.

The spec is defined in the `ecology` section of [`environment.yaml`](./environment.yaml), fully parameterized and directly computable:

- **State variables**: one `population_index` per zone (0–100, overall population health; herbivore/predator split is a later spec evolution) and `hunting_pressure` (that day's weighted kill equivalent in the zone, weights in monsters.md and `harvest_weights` in environment.yaml, accumulated in real time).
- **Daily settlement** (deterministic formula, no random terms): `pop_next = clamp(pop + growth − harvest − migration_out + migration_in, 0, 100)`. `growth` is logistic growth (rate in the yaml), `harvest` is hunting pressure times the conversion coefficient `harvest_per_kill`, and migration is judged on the settlement intermediate value and split equally into adjacent hunting zones (the town receives no migration volume; overflow into a full zone is discarded), and resting zones do not migrate out — no zone can be emptied overnight. As pressure nears quota, respawn decays in real time and the board updates hourly, closing the pre-settlement hunting spree loophole.
- **Population bands and consequences**:
  - `70–100 Thriving`: high monster density, higher elite spawn rate; fresh dung and rubbed-off fur everywhere, beast musk overpowering the pine resin. The cost: elites develop territorial behavior and actively hunt player parties. Keeping a population in the low 70s and harvesting repeatedly is legal play; the price is elite territorial behavior.
  - `40–69 Stable`: normal respawn and drops; the healthy state of the grounds.
  - `20–39 Depleted`: slower respawn, lower drop quality, rare species disappear; the board flags yellow.
  - `0–19 Collapsed`: the zone's herds migrate en masse, striking adjacent zones and the fence line outside Waystation Town (triggering a town-defense event; the safe zone itself is never breached); the layer of beast calls is stripped away across the whole floor, leaving only wind in the pines, until even the stream sounds too clear. A holder whose sub-ledger over-quota hunting is the largest excess source of the collapse is suspended for one week; collapse caused by unregistered pressure does not implicate the holder. Defense-event monsters, migrating individuals, and boss summons grant no XP or drops, killing any incentive to engineer a collapse or farm the migration funnel.
- **Hunting-rights bidding**: weekly sealed bids for Zones A–D, in Col; hunting reputation is the eligibility threshold (personal, non-transferable, decaying 10% weekly, threshold 50), not a second currency. Quota shares: holder 50%, trial licenses 30%, casual quota 20% (lottery, non-transferable). Anti-monopoly clauses: max 2 zones per guild at once, max 2 consecutive weeks in the same zone, a reserve-price ratchet and full bid publication after opening against duopoly carve-ups, tiered deposit forfeiture for hoarding, and handover settlement based only on the holder sub-ledger's over-quota volume. Auction income goes to the waystation fund for rest-rotation compensation. Casual players may also buy daily trial licenses (250–400 Col, cap 10 weighted kills each); bidding only decides exclusive rights to premium zones — casual players need not wait a week to hunt legally. Zone D rights include a mining quota, and over-quota mining counts as ecological damage — you cannot bypass the institution by only mining. Pricing models and a worked weekly ledger are in [`economy.md`](./economy.md).
- **Enforcement and the license mark**: the system writes a "hunting-license mark" (spawn zone + rights category) at the moment of the kill; pressure is aggregated into the board's public sub-ledgers without naming killers. Legal kills can be sold; drops from unlicensed kills are marked contraband under a global tag that town NPCs on any floor refuse, confiscated on patrol inspection with reputation deducted. The weighing station is the only node that can rewrite the rights-category field, so the poaching syndicate "the Unmarked" bribes an insider to inflate legal batch weights with a lead-filled counterweight and smuggle contraband through the rewrite — the audit trail in the ledgers is the main quest's evidence chain. The institution can see the volume of unregistered pressure but not the people; investigation runs on ledger discrepancies and unregistered materials on the market.
- **Rest rotation**: only depleted/collapsed zones may be proposed for rest (recovery speed doubled, no migration-out, rare species may return); decided by a four-vote hunting council (Harrow, Rin, holder representative, casual representative), three votes to pass, or by the holder's consent; at most one zone rests at a time, collapsed zones may rest consecutively until out of depletion, four-week cooldown thereafter; compensation paid from the waystation fund to the previous holder.

## 3. Main Arc & Quests

- **Main quest "Hunting Rights and Beast Roads," three acts** (see [`quests/quest-hunting-rights.md`](./quests/quest-hunting-rights.md)):
  - Act I, "The First License": arrive in Waystation Town, learn to read the board, receive the beast-repelling whistle (quest item, see boss.md), and choose to join a guild hunting party, buy trial licenses, or walk the casual reputation route (NPC parties and public recruitment as interfaces). The act ends on an anomaly: Zone C's weighing ledgers do not match the board index — the ledger gap shows the collapse began long before the player arrived. A legitimacy debate erupts along the way: the clearers' guild argues floor-clearing comes first and hunting regulation is a luxury, demanding requisition of the zones; the player's stance shifts reputation alignment.
  - Act II, "The Quiet Stream Valley": Zone C's population collapses and herds strike the fence line. Investigation points to the poaching syndicate "the Unmarked" parasitizing the institution's seams: their core business is laundering contraband through a weighing-station insider for quota-chasing guild parties, while outer hunters buy trial licenses under their real names as cover and poach small amounts across Zones A–D. The board's sub-ledgers show the volume of unregistered pressure but cannot name the people. Zone C's collapse is a three-cause failure: a large guild order, a sellout week of trial licenses, and the holder hunting hard at term's end, all landing on the floor's lowest index at once. The player chooses one of three, **mutually exclusive and locked in** (evidence will be destroyed, the syndicate will relocate and counter-frame, on a countdown): expose the evidence (reputation reward), deal with the syndicate (immediate profit, but they hold leverage and information prices double afterward), or push the rest-rotation resolution (the political route). Choose one; you cannot have them all.
  - Act III, "The Beast King Leaves the Forest": ecological imbalance drives the floor boss from its lair. How the raid handles it, together with the current population state, decides the boss fight's conditions (adjudication in boss.md §3). Waiting for populations to recover before fighting is a valid strategy with a cost: three days of sustained collapse and the Beast King comes downhill against the fence line, escalating the defense event.
- **Signature side quests** (see the four side-quest files in `quests/`):
  - "The Hand on the Scale": the weighing station's counterweight has been filled with lead — the same beast weighs three kilos different morning and evening. An old employee's hand lingers on the beam a little longer than anyone else's. (Same line as the main quest's laundering pipeline.)
  - "The Cub": a cub with its hind leg in a steel trap, still alive; its cries will draw predators — including its mother. The disposition choice buys the ecology recorder's migration intelligence (pre-boss intel), not a vague trust value.
  - "Night Watch": a watchtower night shift, an auditory exercise in judging herd movement by sound direction; Waystation Chief Mira makes one command decision this night that contradicts the player's judgment.
  - "The Price of Information": on bidding eve, someone peddles every guild's bids written on hide. Buy it and you know the floor price; but the seller now knows yours. The seller is a front man for one of the guilds, and the reporting system itself will be weaponized.

## 4. Key Characters & NPCs

All original NPCs (structured persona cards in `npcs/`). Naming convention: "given name · trade-image surname" — given names transliterated, surnames translated by trade image:

- **Harrow Finn** — Hunting Warden. Walks the notice board himself every dawn, chalking population indices; beside a falling zone he draws a small downward arrow, pressing hard. His blind spot is trusting the board's numbers; he never noticed the weighing ledgers were tampered with. He asks a newly arrived player to investigate because his subordinates are all suspects and he needs an outsider — or possibly, bait.
- **Mira Shaw** — Waystation Chief, runs night watch and town-defense events, speaks only in bearings and distances. In a defense she commands the NPC guard; whether the player follows her orders or acts alone is a real Act II choice.
- **Ceci Ledger** — Sealed-bid auctioneer. Knocks the table twice with her knuckles before the hammer falls; who bid what in which zone three years ago, she can recite it even when the bidders have forgotten. She holds all bid information and is the natural center of the information market — why she does not sell it is itself the story.
- **Tuck Hide** — Leather craftsman, witness to the Old Waystation incident, resentful of the institution: it was built on that incident, and his companions died there. The truth must be pried from him, at a price.
- **Rin Record** — Ecology recorder and veterinarian, shelters injured cubs, holds first-hand migration intelligence more accurate than the watchtower; the swing vote in rest-rotation resolutions. Her sleeves always smell of beast fur and herbs; when hunting parties enter town, she pulls the shelter curtain shut.

The guild landscape built on these people — the poaching syndicate and the two bidding guilds — is in [`guilds/`](./guilds/).

## 5. Monster Ecology & Floor Boss

- **Field food chain**: herbivore herds (grassland) → small predators (sparse forest) → rock-dwelling elites (rock ridge) → the Beast King (ancient forest depths). The population index represents overall population health; food-chain interaction is narrative-layer description, with the herbivore/predator twin-index split as a later spec evolution. The week after predators overpopulate, herbivore dung on the beast roads visibly thins — hunters read dung to know what next week's board will say. Full bestiary with per-band behavior: [`monsters.md`](./monsters.md).
- **Floor Boss**: "Garm, the Split-Hoof, King of the Beast Roads," 5 HP bars, recommended Lv.46–50, raid size 36. See [`boss.md`](./boss.md).
- **Material ladder** (Act IV standard): highland mithril, earth dragon scales (Zone D rock-dwelling earth dragon subspecies), ancient amber resin; side-quest reward weapons do not exceed this act's forging ladder by more than 1 tier. Item specs in [`items/`](./items/).

## 6. Sensory Environment & Music

- Environmental physics and five-senses spec (including ecology state machine parameters and per-band soundscape): [`environment.yaml`](./environment.yaml)
- Town/field/labyrinth/boss music spec: [`audio.md`](./audio.md)

## 7. Cross-Floor Interfaces

- **To Floor 035 (Mishe)**: the livelihood-economy seed lands as player caravan commissions — this floor's leather and food ingredients are delivered by player order to Mishe's inns and item shops, completion writing `flag_f034_caravan_supply_to_f035`; Floor 035 content is not defined here; Floor 035 is currently open for co-creation claims, and this interface will coordinate with whoever takes it up.
- **To Floor 033**: the existing F033 node in the cross-floor long thread is referenced only, never rewritten; this floor leaves one connectable seed: Zone D highland mithril and ancient amber resin as candidate forging-material interfaces for that node — interface only, the other side's content undefined, to be coordinated when that keeper appears.
- **Flag naming**: this floor's `world_flags` all carry the `flag_f034_` prefix; collapse flags cover zones a–e, rest-rotation flags carry zone suffixes, and hunting-rights ownership does not enter the flag system (managed by the bidding hall ledgers).

## 8. Version Status

- **v0.1**: README theme and map, ecology state machine spec, boss.md, environment.yaml, audio.md, map.yaml, five persona cards in `npcs/`, main quest and four side quests in `quests/`; revised after canon/red-team/sensory review, fields aligned with the link-start text engine health check (environment/persona/world_flags_set/boss). Merged as PR #178.
- **v0.2**: [`monsters.md`](./monsters.md) bestiary (five zones, herbivore/predator/elite tiers, per-band behavior), [`items/`](./items/) six item specs (hunting license, beast whistle, Split-Hoof Throwing Blades, highland mithril, earth dragon scale, ancient amber resin), [`economy.md`](./economy.md) (bid floors, trial-license pricing, waystation fund model, worked weekly ledger), [`guilds/`](./guilds/) three guild files (the Unmarked poaching syndicate, Beast Road Vanguard, Beast Road Wardens — the first guild files in the project, as far as we know), this English edition, [`art-prompts.md`](./art-prompts.md), and the interactive ecology notice-board demo in `docs/demos/floor-034/`.
- **v1.0**: original soundtrack files in [`audio/`](./audio/) — four tracks (Waystation Town theme, Beast Roads field, Beast King Lair, Split-Hoof boss battle; OGG + MIDI, CC BY-SA 4.0, watch-horn motif D–A–F# throughout, deformed to D–A–Ab for the boss); see [`audio.md`](./audio.md) §4.
- **v1.1 (this version)**: `docs/demos/floor-034/` upgraded to a WebGL 3D Waystation Town, phase 1 (LINK START, nine landmarks, physical ecology notice board with live settlement, five NPCs on schedules with dialogue, main-quest act 1 hunting license, town soundtrack, SAO HUD, three quality tiers); the 2D notice-board prototype is kept as `board.html`, sharing the `ecology.js` state-machine module with the 3D build; scene scaled 0.38 (town radius 450m → 171m playable density), spec coordinates unchanged.
- **Further spec evolution**: herbivore/predator twin indices, 3D phase 2 hunting zones and ecology visualization, phase 3 Beast King lair and boss.
- Status applied as beta3d (🟣 3D in progress): the spec side (core four files, five full-routine NPCs, world_flags main-quest loop, machine-readable spatial/numeric tables, original soundtrack files) is complete and was submitted for 🔵 review at v1.0; this version ships the 3D Waystation Town phase 1 and applies for 🟣 recognition, with tier recognition at the maintainers' discretion — no completion self-claimed. Tier 2 compatible expansion welcome.
