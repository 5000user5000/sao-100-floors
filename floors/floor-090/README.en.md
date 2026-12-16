---
floor: 90
name_zh: "第 90 層：蒼穹迴廊"
name_en: "Floor 90: Celestial Corridor"
status: "review"
floor_keeper: "@tommykm"
canon_anchor: false
diameter_km: 1.55
recommended_level: "111-116"
biome: "Stratospheric starlight & colossal overhead cold-steel megaclock × tiered Chongqing-density high-fantasy mountain sanctuary (90% steel visibility)"
ai_assisted: true
ai_role: "Upgraded to Final Spatial & Concept Art Spec v3.0 curated by floor keeper @tommykm: dual aerial masters, 8-view PBR concept gallery (views.md), Chongqing-style low-rise living city (12 landmarks x 3 plazas), 250° cliffside Sky-Winch Supply Depot, irregular cold-steel overhead megaclock, Plan B western barren expanse, and 3 austere outposts"
---

# Floor 90: Celestial Corridor (`蒼穹迴廊`)

![Floor 90 Celestial Corridor Hero Aerial](./assets/aerial.jpg)

> The moment you step through the Teleport Gate, thin 68.2 kPa stratospheric air presses on your lungs while a colossal, irregular cold-steel astronomical megaclock suspended beneath the upper ceiling sends a deep 38 Hz mechanical pulse through the stone every twelve seconds. Behind you climbs the last true thousand-player high-fantasy mountain town before the summit—strictly low 2–3 story gabled stone houses stacked organically like a vertical hillside sanctuary, laced with fourteen lantern-draped stone arch skybridges, a grand glass-domed tavern, and a dramatic `250°` cliffside hoist station feeding supplies from lower floors across an illuminated stone viaduct. Seventy paces south along weathered white marble colonnades lies a frost-rimmed railing lined with bronze campaign nameplates: overhead opens an indigo starfield; below through parted clouds, the convex outer slope of eighty-nine conquered floors twinkles like an inverted galaxy.

- **Strata Act**: Act IX — *Celestial Trials* (F086–F095)
- **Tier**: 🏛️ **Hero Floor** · 🧵 **Cross-Floor Thread III (*The Unwritten Roster*) Core Milestone** · **"The Last Hearth of Humanity"**
- **Historical Role**: Beyond Floor 90, Floors 91–98 narrow drastically into austere frontline camps and Floor 99 is a commercial-free gatehouse. Floor 90 is the **final full-scale high-fantasy sanctuary capable of housing over a thousand players** (clearing guilds, craftsmen, supply crews, Cloudsail caravans, and lower-floor visitors).
- **Timeline & Canon Integrity (Zero-Paradox Lock)**:
  - Canon *SAO* ends at Floor 75; Floors 76–100 are original community creations.
  - **System-Native Structures**: Lampwatch Bastion's architecture, system NPCs (`is_ai_npc: true`: Helene, Sebas), the overhead cold-steel astronomical megaclock, and the northern **Nameless Crucible** sword-monument ruins exist natively from launch via Cardinal.
  - **Player Arrival Point (Option A)**: Early vanguard pioneers (including Floor Keeper **`TOMMYKM`**, Chloe, Noah, and Cloudsail Caravan) have just activated the Floor 90 Teleport Gate and commissioned the outer cliffside supply hoist; the player arrives as an invited reinforcement veteran.
- **繁體中文版**：[`README.md`](./README.md)
- **Engine-Ready Package Files (v3.0)**:
  - **Dual Aerial Masters & 8-View PBR Concept Gallery**: [`views.md`](./views.md) (dual aerial masters + complete `01`–`08` concept views finalized)
  - Sightlines, Palette & 3D Redlines: [`art.md`](./art.md) · Unified PBR Prompts: [`art-prompts.md`](./art-prompts.md)
  - 1-Meter 3D Topology: [`map.yaml`](./map.yaml) · v4.5 City Masterplan: [`assets/preview-map.png`](./assets/preview-map.png) · Full Overview: [`assets/map-overview.jpg`](./assets/map-overview.jpg)
  - Sensory & Microclimate: [`environment.yaml`](./environment.yaml)
  - Master Engine Spec: [`design-spec.yaml`](./design-spec.yaml)
  - Floor Boss Frame Data: [`boss.md`](./boss.md)
  - *Valheim*-Inspired Acoustic & Music Spec: [`audio.md`](./audio.md)
  - Economy & Forging Curves: [`economy.md`](./economy.md)
  - Field Ecosystem: [`monsters.md`](./monsters.md)

---

## 1. Spatial Architecture & Zones (`1.55 km` Diameter ≈ `1.89 km²`, Solid 35 m Base Slab)

At **90% steel visibility**, Floor 90 maximizes the stark contrast between **an overwhelming overhead irregular cold-steel clockwork megastructure + 35% desolate breathing wasteland** and **one tightly woven, low-rise, golden-lit human mountain sanctuary** (zero modern skyscrapers, zero brass-steampunk clutter, zero refugee-camp squalor).

- **Lampwatch Bastion (`守燈廊・重慶 8D 活城`, South Rim 25%, `safe_zone`)**: Strictly low 2–3 story white-stone European fantasy dwellings stacked organically from `0 m` up to `+22 m` (188 non-overlapping houses × 6 cobblestone streets × 14 lantern-draped skybridges × 3 gathering plazas × 12 iconic landmarks):
  - **3 Gathering Plazas**: Teleport Gate Plaza (`0 m`), West Supply Market Plaza (`+6 m`), North Oath Plaza (`+22 m`).
  - **4 Anchor Buildings**: Starfire Tavern & Ten-Nights Inn (dark-steel glass conservatory dome + precision brass high-pressure soup cauldrons), Whitesteel Forge Triple-Arch Hall (Helene & `TOMMYKM`'s **`T·KM`** calibration bench), United Guild Conclave Hall (3D tactical sandtable + Chloe's Chartroom), Cloudsail Grand Depot (eastern single-line ore cableway terminus).
  - **8 Living-World Landmarks**: Cloudmist Steam-Dome Bathhouse, F89 High-Pressure Bakery & Hot Brew Stall, 18 m Octagonal Barometric Clocktower, Skybridge Lantern Teahouse & Blade-Honing Stall, Thousand-Player Recruitment Wall, Starlight Herb Greenhouse, Crampon & Greatcoat Outfitters Row, North Gate Apothecary & Farewell Drink Pavilion (plus the **Keepers' Trust Vestibule** linking all major flows).
- **Sky-Winch Supply Depot (`250°` Outer Cliff Display Landmark)**: Cantilevered completely outside the southwest rim, three heavy dark-steel winch cranes hoist food, gear, tools, and ore from the lower floors through the cloud sea, connected straight into the West Market Gate via a sweeping, lantern-lit multi-arch white-stone viaduct bridge.
- **Lantern Rim Overlook (`B 區外懸觀景長廊`, South Overhang 45 m, `safe_zone`)**: Weathered white-marble colonnade holding **`TOMMYKM`'s bronze dedication plaque**, the **Campaign Pledge Nameplate Railing** (reclaimed upon survival, permanent if fallen), and 12 optical prisms looking steeply down the **convex outer slope** of Floors 89–1.
- **Austere Wastelands & Three Solitary Outposts (Zero Noisy Villages)**:
  - **Frost-Arch Barrens (West, Plan B Breathing Expanse, 22%)**: Replaces the former mirror array with windswept frosted grey slate cracks, sparse marble ruin arches, crystal outcrops, and Outpost #1 ***Windbreak Arch Camp***.
  - **Counterweight Cable Gorge (East, Sealed `-10 m` Chasm, 16%)**: Fully encased inside the 35 m solid floor slab (never breaching Floor 89); spanned by the restrained Plan B single-line ore cableway to Outpost #2 ***Gorge Cable Waystation***.
  - **The Nameless Crucible (North Axis, `+18 m`, 16%)**: System-native frosted sword plateau, four 14 m mechanical **Sword-Skill Resonance Gates**, and Outpost #3 ***Last Camp Before the Blade*** (lone campfire + twin banners 50 m south of the boss gate).
- **Zero-Degree Tuning Vault (Hidden, `-18 m` Inside Slab)** & **The Starlight Blade Cairn (North, `anti_crystal_zone`, Ø96 m)**: Windless six-pillar `38 Hz` acoustic puzzle chamber hinting toward Floor 94, and the roofless flat-walled circular boss colosseum open directly to the aurora starfield (zero gothic spires).

---

## 2. Playable Main Loop & Quests (Zero Cutscene Bloat)

All quests are concrete, player-driven interactions (`E` inspections, field gathering, parry/Switch trials, meaningful branching with instant 3D & combat feedback):

1. **Silent Eve Before Ten** ([`quest-f090-ten-floors-left.md`](./quests/quest-f090-ten-floors-left.md)): Inspect the lone scout tag and northern crucible relics → repair a shattered shield with Noah, Helene & `TOMMYKM` and **physically hang your own bronze pledge tag** → decide at the guild sandtable between **cannibalizing the 12 optical prisms** (Boss P1 `+8%` damage mitigation, permanently extinguishing the 89-floor lantern view) OR **hauling 6 Meteoric Ore via Gorge Cable Waystation & rallying craftsmen** (preserving the lanterns, durability buffs, and full warm *Valheim*-style soundtrack) → clear the Boss and reclaim your bronze tag.
2. **Nameplates in the Wind** ([`quest-f090-nameplates-in-the-wind.md`](./quests/quest-f090-nameplates-in-the-wind.md)): Soft-links Floor 80's `flag_f080_unwritten_roster_engraved`, traverses *Windbreak Arch Camp*, and feeds into Floor 99's Hall of Names.
3. **Cloudsail's Last Hearth** ([`quest-f090-caravan-last-hearth.md`](./quests/quest-f090-caravan-last-hearth.md)): Overcome the `89.2°C` low-pressure boiling barrier via brass pressure cauldrons or gorge escort (`flag_f090_pressure_hearth_lit`).
4. **38 Hz Etchings of the Tuning Vault** ([`quest-f090-zero-degree-resonance.md`](./quests/quest-f090-zero-degree-resonance.md)): Pure acoustic frequency puzzle hooking Floor 94's final prototype blade without overstepping Floor 94's keeper.

---

## 3. Floor Boss: *The Hundred-Blade Pilgrim* (`萬劍之樞・白鋼巡禮者`)

- **Gatekeeper of the Final Ten**: 5.8 m weathered ivory-marble and cold brushed-steel faceless knight, **10 HP bars**, `anti_crystal_zone`, sealed doors.
- **Three-Phase Stance Draw**: Starts empty-handed, physically drawing weapons from the arena ring—**Phase 1: One-Handed Sword & Heavy Shield → Phase 2: Dual Blades / Rapier (adaptive anti-Switch punish) → Phase 3: Monumental 4.4 m 89-Floor Inscribed Greatsword**.
- **Uncompromising Difficulty**: Pushes even a **full 48-player vanguard raid** to the brink of weapon breakage; **8 elite players** is an extreme nightmare floor; **1–2 players** face near-certain defeat while retaining a theoretical **0.01% pure-skill physical clear window** (zero-magic design, no artificial headcount locks).
- **Last Attack Bonus**: ***Mantle of the Nameless Pilgrim (`無銘巡禮者披風`)*** (Act IX compliant; `-5%` Sword Skill post-motion delay, `+0.18` frost traction).
- **Death Rules**: True permadeath in lore; dual-mode in playable 3D prototypes per `TECH_STACK_AND_ENGINE_MANUAL.md` (Explorer respawn with 10% Col or 15% durability penalty vs optional Ironman permanent save lock & bronze nameplate inscription).
