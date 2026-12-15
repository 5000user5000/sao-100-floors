---
floor: 23
name_zh: "第 23 層：鍛冶橫丁與山茶花原"
name_en: "Floor 23: Forge Alley & Camellia Fields"
status: review
floor_keeper: "@roblox01011"
canon_anchor: false
diameter_km: 7.8
recommended_level: "37-40"
biome: "Japanese-style forge street, camellia fields, black-rock hills, charcoal-kiln forest"
ai_assisted: true
ai_role: "AI-assisted expansion, curated by floor keeper"
human_curator: "@roblox01011"
---

# Floor 23: Forge Alley & Camellia Fields

> Canon tiering: the original work does not depict Floor 23. Integral Factor's Japanese-style forge town, area names Ougahara/Kikoujou, and boss name The Bloody Eyes are used only as explicitly labeled non-canon anchors. Everything else is original to this project.

The teleport gate opens onto a street of a hundred workshops. Hammer strikes fall out of sync like a tide — until the day they all stop. Frontline orders surge while charcoal from Floor 22's Coral conifer timber arrives intermittently, and the life-player smiths must choose between deadlines and blades that will not break.

- **Forge Alley**: main town, workshops divided by specialty (blades / armor / tools / grinding).
- **Charcoal Village**: kilns burning Floor 22 conifer timber (consumes `flag_f022_cloudsail_order_fulfilled`).
- **Camellia Fields (Ougahara)**: flower fields and mine entrances.
- **Black-Rock Hills (Kikoujou)**: heavy-iron outcrops.
- **Blood-Eye Tower**: labyrinth with quench troughs and counterweight drop hammers; boss The Bloody Eyes (5 HP bars, Lv.37-40, raid 36).
- Cross-floor: supplies in from Floor 22 Coral; forge orders out to Floor 24 Panareze via `flag_f023_forge_order_to_f024`.
- Engine spec: `design-spec.yaml` + `frame-data.json` (tech: Three.js WebGPU+TSL / Rapier3D / Tripo3D).
