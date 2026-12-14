---
floor: 16
title_en: "Floor 16: Salt Veins, Wetwood, and The Strike Hermit"
status: "merged"
floor_keeper: "@roblox01011"
diameter_km: 8.5
recommended_level: [28, 32]
ai_assisted: true
human_curator: "@roblox01011"
---

# Floor 16: Salt Veins, Wetwood, and The Strike Hermit

> AI-assisted expansion, curated by @roblox01011. Original content is annotated in-file; nothing here is presented as canon.

## Canon tiering

- **Canon**: The main novels/anime do not depict Floor 16's town, terrain, monsters, or boss; SAO Wiki's known Aincrad locations jump from Floor 11 Taft to Floor 19 Ralberg. *Progressive* vol. 10 (2026-11-10) is still on Floor 8. Only whole-tower rules apply: 100 floating steel floors, shrinking diameters, labyrinth towers, boss-gated ascent, no magic, sword skills / Switch / crystal items.
- **Game non-canon (Integral Factor)**: Chapter 2 (2026-02-25) implemented 16F as extreme heat with scarce drinking water; areas **Venasaxum Water Vein** and **Venasaltus Wetwood**; dungeon boss **Dozuchi the Ley Liner**; floor boss **The Strike Hermit**. Only the heat/water theme, two area names, and two boss names are borrowed as anchors. Levels, stats, elemental weaknesses, item seals, and Lava Integral gear are **not** transplanted.
- **Original**: Veinwell Town, satellite camps, all NPCs, quests, ecology, labyrinth, boss mechanics, prices, and parameters are project-original, annotated per file.

## Design core

"Water is underground, heat is overhead": salt-crust heatplain, underground water veins, and wetwood condensate recovery. The challenge is rationing, vein-reading, distillation, escort, and trust — explained physically (salt crystallization, evaporation/condensation, root uptake, counterweight sluices, a riveted steel pumping tower), never magic. Act II, steel visibility ~20%, inn 280/340 Col.

- **Veinwell Town** (nickname "Ration Town"): ration plaza at the teleport gate, distillery lanes, salt workshops, boardwalk housing.
- **Satellites**: Saltcrust Camp (NW ~2.4 km), Wetwood Watch (SE ~2.8 km).
- **Rainmarsh subzone** *(community contribution: @isc777, Issue #112, Tier 2 integration)*: southern wetwood lowland, 60–70% water surface, fallen-tree bridges; ambience shifts from birdsong to silence as danger rises. Swamp crocodiles (Lv.31) and **Qilike the Crocodile King** (Lv.32 field elite, not the floor boss) live here.
- **Labyrinth**: Saltgate Labyrinth Tower (E ~3.2 km) — salt-crust, root-path, and reservoir layers with sluice/water-level mechanisms.
- **Ecology**: Saltcrust Leaper Lv.28, Wetwood Root Frog Lv.29, Saltdust Hound Lv.30, Vein Blind Eel Lv.30, Wetwood Beetle Lv.31, Dozuchi Lv.32 elite.
- **Floor boss**: **The Strike Hermit**, 5 HP bars, recommended raid 36; salt-shell / wetwood-shell / bare-core states, reservoir sluices and heat-pressure management; weak points are joint thrusts, root-cord slashes, and cooled shell cracks. LA: Veinwell Spear with skill `skill-f016-vein-probe` (2-hit, frame data in `skills/frame-data.json`).

## Quests and NPCs

Quests: *The Last Barrel of Clear Water*, *Wetwood Root Map*, *False Springs under the Salt Crust*, *The Empty Shell* — each with branches, state machines, and `flag_f016_*` world flags. NPCs (all original): Talia Veinwell (water officer), Orun Saltscale (salt merchant), Sia Rootreader (wetwood guide; throwing blades and root-cords/traps — SAO has no bows), Baru Stillmaker (distiller; unrelated to Floor 35's boss Baruga).

## Cross-floor links

Carries Floor 15 Brinehold threads (salt supply, acoustic water-reading, salt-bath tempering, caravan line) and reads `flag_f015_cableway_reinforced` / `flag_f015_salt_convoy_canyon_route`; seeds Floor 17 only via `flag_f016_water_ledger_to_f017` without defining its theme.

## Deepening spec (v1.1)

Engine-loadable [`design-spec.yaml`](./design-spec.yaml) (nodes, zone tags/spawn, boss %HP, tech: Three.js WebGPU+TSL, Rapier3D), EXP/HP table (Lv.28–32), NPC package-stack routines with three-level knowledge boundaries, bible compliance summary, six-dimension self-score 95/100. See the Chinese README for full detail.
- **Playable demo**: [`docs/demos/floor-016/`](../../docs/demos/floor-016/) (explorable world + boss hall, lighting/NPCs/quest chain/cross-floor flags; rainmarsh credit @isc777)
