---
floor: 90
name_zh: "第 90 層：蒼穹迴廊"
name_en: "Floor 90: Celestial Corridor"
status: "review"
floor_keeper: "@tommykm"
canon_anchor: false
diameter_km: 1.55
recommended_level: "111-116"
biome: "Stratospheric starlight gallery & exposed gilded-steel fortress town (90% steel visibility)"
ai_assisted: true
ai_role: "Upgraded to Final Design Bible v2.2 curated by floor keeper @tommykm: Direction B marble colonnade x Direction C high-fantasy stronghold, native Nameless Crucible ruins, Hundred-Blade Pilgrim boss, and playable stateful quest loop"
---

# Floor 90: Celestial Corridor (`蒼穹迴廊`)

> The moment you step through the Teleport Gate, thin 68.2 kPa stratospheric air presses gently on your lungs while a distant hundred-meter gilded pendulum sends a deep 38 Hz heartbeat through the floor every twelve seconds. Behind you glows the last true high-fantasy city before the summit—vaulted brass-and-glass tavern windows, sparks flying from the whitesteel forge street, and a single ore cableway hauling ingots from the eastern gorge. Seventy paces south along weathered white marble colonnades lies a frost-rimmed railing lined with bronze campaign nameplates: overhead opens an unobstructed indigo starfield; below through parted clouds, the warm lights of eighty-nine conquered floors shimmer like an inverted galaxy.

- **Strata Act**: Act IX — *Celestial Trials* (F086–F095)
- **Tier**: 🏛️ **Hero Floor** · 🧵 **Cross-Floor Thread III (*The Unwritten Roster*) Core Milestone** · **"The Last Hearth of Humanity"**
- **Historical Role**: Beyond Floor 90, Floors 91–98 narrow drastically into austere frontline camps and Floor 99 is a commercial-free gatehouse. Floor 90 is the **final full-scale high-fantasy stronghold capable of housing hundreds to a thousand players** (multiple clearing guilds, craftsmen, supply crews, Cloudsail caravans, and lower-floor visitors).
- **Timeline & Canon Integrity (Zero-Paradox Lock)**:
  - Canon *SAO* ends at Floor 75; Floors 76–100 are original community creations.
  - **System-Native Structures**: Lampwatch Bastion's architecture, system NPCs (`is_ai_npc: true`: Helene, Sebas), the distant 12s structural pendulum, and the northern **Nameless Crucible** sword-monument ruins exist natively from launch via Cardinal.
  - **Player Arrival Point (Option A)**: Early vanguard pioneers (including Floor Keeper **`TOMMYKM`**, Chloe, Noah, and Cloudsail Caravan) have just activated the Floor 90 Teleport Gate and established the outpost; the player arrives as an invited reinforcement veteran.
- **繁體中文版**：[`README.md`](./README.md)
- **Engine-Ready Package Files (v2.2)**:
  - Sensory & Microclimate: [`environment.yaml`](./environment.yaml)
  - 1-Meter 3D Topology: [`map.yaml`](./map.yaml) · Blueprint: [`assets/preview-map.png`](./assets/preview-map.png)
  - Master Engine Spec: [`design-spec.yaml`](./design-spec.yaml)
  - Floor Boss Frame Data: [`boss.md`](./boss.md)
  - *Valheim*-Inspired Acoustic & Music Spec: [`audio.md`](./audio.md)
  - Economy & Forging Curves: [`economy.md`](./economy.md)
  - Field Ecosystem: [`monsters.md`](./monsters.md)
  - Unified PBR 3D Art Prompts: [`art-prompts.md`](./art-prompts.md) · Sightlines & 3D Art Spec: [`art.md`](./art.md)

---

## 1. Spatial Architecture & Zones (`1.55 km` Diameter ≈ `1.89 km²`)

At **90% steel visibility**, Floor 90 pairs **weathered ivory marble colonnades and towering riveted steel trusses (outer perimeter)** with **refined high-fantasy frontier craftsmanship (inner town)**—deliberately avoiding bleak refugee-camp aesthetics in favor of a dignified, warm summit bastion.

- **Lampwatch Bastion (`守燈廊核心大城`, 18%, `safe_zone`)**:
  - **Teleport Gate Plaza**: Swirling sapphire gate linked to Floors 1–89, flanked by the Floor 89 Vanguard Ascent Stele.
  - **Starfire Tavern & Ten-Nights Inn**: Vaulted brass-and-glass conservatory hall with polished walnut bar, precision brass high-pressure soup cauldrons (restoring boiling point to `103.5°C` at `68.2 kPa`), starlight bathhouse, and inn suites (`10,800–12,500 Col/night`).
  - **Whitesteel Forge & Gear Street**: Open-arch forge run by Helene, **`TOMMYKM`'s calibration bench** (stamping **`T·KM`** inside repaired gear), crampon boot & cloak outfitters, and **Cloudsail Depot's single-line ore cableway** linking strictly to the eastern gorge (no cluttered city-ring tram).
  - **United Guild Conclave & Keepers' Vestibule**: Multi-guild tactical sandtable hall, Chloe's Astrometric Chartroom, and the **Trust Vault & Letter Wall** bridging the plaza, overlook, and north gate for an unbroken departure/return ritual.
- **Lantern Rim Overlook & Starlight Rim Ring (`燈火觀景長廊 & 外環星海`, 10%)**: 70 m marble-and-grate gallery flush with the town's southern perimeter (cantilevering 45 m beyond the 775 m disc rim), featuring twelve optical prisms revealing the 89 lower floors, **`TOMMYKM`'s bronze dedication plaque**, and the **Campaign Pledge Nameplate Wall**—only players marching north into Floors 90–99 hang their bronze tag before departing; survivors reclaim theirs upon return, while the fallen remain chiming forever in the stratospheric wind.
- **The Nameless Crucible (`無銘試劍原`, 16% core axis, Lv.113–116)**: System-native frost-covered marble plateau bristling with ancient steel blades and four **Sword-Skill Resonance Gates** (6-second physical impulse locks: 8–48 players chain `Switch!`; smaller groups are never soft-locked and can parry the gate automaton or draw native ancient blades planted beside the pillars).
- **Heliostat Mirror Terrace (West, 20%) & Counterweight Cable Gorge (East, 20%)**: Western 24-mirror glare field (Starlight Crystals) and eastern `-12 m` steel trench feeding the ore cableway (Celestial Meteoric Steel).
- **Zero-Degree Tuning Vault (Hidden, `-18 m`)**: Windless acoustic maintenance bay beneath the bastion holding six `38 Hz` tuning pillars hinting toward Floor 94's fifth prototype blade.
- **The Starlight Blade Cairn (`無頂星海圓形劍塚`, North, `anti_crystal_zone`, Ø96 m)**: Unroofed circular boss arena encircled by dozens of pristine steel weapons, sealed upon entry.

---

## 2. Playable Main Loop & Quests (Zero Cutscene Bloat)

All quests are structured as concrete, player-driven interactions (`E` inspections, field gathering, parry/Switch trials, meaningful branching with instant 3D & combat feedback):

1. **Silent Eve Before Ten** ([`quest-f090-ten-floors-left.md`](./quests/quest-f090-ten-floors-left.md)): Inspect the lone unclaimed scout tag and field relics → repair a shattered shield with Noah, Helene & `TOMMYKM`, read lower-floor letters, and **physically hang your own bronze pledge tag on the railing** → choose at the guild sandtable between **cannibalizing the 12 optical prisms** (instant Boss P1 `+8%` damage mitigation, permanently extinguishing the 89-floor lantern view) OR **gathering 6 Meteoric Ore from Cable Gorge & rallying craftsmen** (forfeiting `+8%` mitigation to preserve the lanterns, gain durability buffs, and unlock the full warm *Valheim*-style soundtrack) → breach the Crucible and reclaim your bronze tag upon victory.
2. **Nameplates in the Wind** ([`quest-f090-nameplates-in-the-wind.md`](./quests/quest-f090-nameplates-in-the-wind.md)): Soft-links Floor 80's `flag_f080_unwritten_roster_engraved` and feeds forward into Floor 99's Hall of Names.
3. **Cloudsail's Last Hearth** ([`quest-f090-caravan-last-hearth.md`](./quests/quest-f090-caravan-last-hearth.md)): Overcome the `89.2°C` low-pressure boiling barrier via brass pressure cauldrons or gorge escort (`flag_f090_pressure_hearth_lit`).
4. **38 Hz Etchings of the Tuning Vault** ([`quest-f090-zero-degree-resonance.md`](./quests/quest-f090-zero-degree-resonance.md)): Pure acoustic frequency puzzle hooking Floor 94's final prototype blade without overstepping Floor 94's keeper.

---

## 3. Floor Boss: *The Hundred-Blade Pilgrim* (`萬劍之樞・白鋼巡禮者`)

- **Gatekeeper of the Final Ten**: 5.8 m weathered ivory-marble and gilded-steel knight, **10 HP bars**, `anti_crystal_zone`, sealed doors.
- **Three-Phase Stance Draw**: Starts empty-handed, physically drawing weapons planted around the arena—**Phase 1: One-Handed Sword & Heavy Shield → Phase 2: Dual Blades / Rapier (adaptive anti-Switch punish) → Phase 3: Monumental 89-Floor Inscribed Greatsword**.
- **Uncompromising Difficulty**: Tuned to push even a **full 48-player vanguard raid** to the brink of weapon breakage and exhaustion; **8 elite players** is an extreme nightmare floor; **1–2 players** face near-certain defeat while retaining a theoretical **0.01% pure-skill physical clear window** (zero-magic design, no artificial insta-kills or mandatory headcount locks).
- **Last Attack Bonus**: ***Mantle of the Nameless Pilgrim (`無銘巡禮者披風`)*** (Act IX tier-compliant; `-5%` Sword Skill post-motion delay, `+0.18` frost traction).
- **Death Rules**: True permadeath in lore; dual-mode in playable 3D prototypes per `TECH_STACK_AND_ENGINE_MANUAL.md` (Explorer respawn with 10% Col or 15% durability penalty vs optional Ironman permanent save lock & bronze nameplate inscription).
