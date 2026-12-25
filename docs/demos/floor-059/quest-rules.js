// What the quests count, from the saved flags. No drawing, no storage.
export const ORE_NEEDED = 3; // pieces of obsidian for the bearing of mill three (quest-windvane-gears.md)
/** Pieces of obsidian one carries: from the canyon, whenever gathered, or the three from the vein by the outpost. */
export const oreCount = (flags) => (Array.isArray(flags.f059_obsidian_shards) ? new Set(flags.f059_obsidian_shards).size : 0) + (flags.q1_has_ore ? ORE_NEEDED : 0);
/** May the obsidian be handed to Andy? Only once the mill stands still. */
export const oreReady = (flags) => !!flags.q1_braked && !flags.flag_f059_windmill_three_repaired && oreCount(flags) >= ORE_NEEDED;
/** Is there still obsidian to fetch for him? */
export const oreWanted = (flags) => !!flags.q1_braked && !flags.flag_f059_windmill_three_repaired && oreCount(flags) < ORE_NEEDED;
