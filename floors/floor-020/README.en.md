---
floor: 20
name_zh: "第 20 層：太陽平原與古石陣"
name_en: "Floor 20: Sun Plain & the Ancient Stone Array"
status: "beta3d"
diameter_km: 8.1
recommended_level: "32-35"
ai_assisted: true
ai_role: "AI-assisted English summary of the Traditional Chinese spec, pending native-speaker proofreading"
human_curator: "@SYZBZ"
---

# Floor 20: Sun Plain & the Ancient Stone Array

> English summary of [`README.md`](./README.md) (the Traditional Chinese spec is authoritative). **Pending native-speaker proofreading** — see [`COLLABORATION.md`](./COLLABORATION.md).

## Concept

The whole floor is a giant sundial. A riveted steel pillar at the centre of a ring of 24 standing stones is the gnomon; an artificial sky-dome light source sweeps the plain on a **120-minute cycle**. Shadow direction and length are simultaneously the map and the clock: they decide which road is survivable, which monsters are active, and when the labyrinth gate opens. There is **no magic** — every wonder comes from architecture, optics, thermal expansion, and the light source's schedule.

| Phase | Length | Shadows | Gameplay |
| :--- | :---: | :--- | :--- |
| Morning Shadow | 25 min | Long shadows west, sharp shadow-lines | Eastbound routes have shade corridors; ambush predators most active |
| Noon Glare | 35 min | Short shadows, heat haze and glare | Detection range down, stamina drain up in the open; sunbasking monsters out, crystal-sand gathering most efficient |
| Evening Shadow | 25 min | Long shadows east, warm colour temperature | Westbound return corridors; the Calibration Gate window opens |
| Star Canopy Night | 35 min | Artificial star canopy, shadows gone, stone array cools | Temperature drops, nocturnal monsters take over; the gnomon maintenance layer is enterable only now |

Key numbers: diameter **8.1 km**, recommended level **Lv.32–35**, steel visibility **~20%**, heat pressure **5 stacks** (3 stacks = retreat to shade), gate window **~6 minutes** per cycle.

## Places

- **Shadeclock Town** (main town, ~2.6 km northwest of the array): streets follow the crossing angles of morning/evening shadow-lines; the market moves twice per cycle and the stall-moving bell is the town clock. Cool-side inn 380 Col/night, sun-side 300 Col.
- **Meridian Camp** (~1.9 km north): surveyors' and information brokers' observation camp. Route intel is priced by time phase; expired intel is worthless.
- **Sandlight Village** (~2.9 km southwest): crystal-sand gathering village on the sediment belt; villagers work the sand field at noon, when grains expand and sieve cleanest.
- **The Stone Array** (centre, ring radius ~800 m): 24 stones 40–70 m tall around the steel gnomon pillar; the hidden **gnomon maintenance layer** inside the pillar opens only at night.
- **Calibration Gate & Labyrinth Tower** (~3.1 km east): the gate has no key, only a time — in Evening Shadow, the longest shadow covers three carved grooves, thermal-differential slabs cool and contract, bolts retract, and the gate rises for ~6 minutes.

## Main arc and side quests

- **Main arc "The Shadow's Last Inch"**: the raid cannot enter the tower because the gate window drifts by tens of seconds each cycle. Sync watches with chief surveyor Silas, race the evening shadow-line east, then hold the three grooves clear of the Calibration Warden Beast until the shadow completes its last inch. Silas has recorded shadow-lines for thirty years, waiting for the pillar's shadow to exactly cover the plaza's longest calibration line — the day he and his late partner promised to retire. Help him compute the alignment (costs one gate window, ±5 s precision) or persuade him to let go (requires the apprentice's side quest, ±15 s).
- **"Noon at Sandlight Village"**: rescue a gathering team pinned by sunbasking lizards — by force (shadowline spiders expand into the sand field), by intel (buy the basking rotation table for 1,500 Col; the broker raises your prices), or by craft (build a shade shelter that becomes permanent). Reward 4,500 Col, crystal sand ×8, Shade Cloak.
- **"The Apprentice's Error"**: Lita's drift calculations differ from her master's by forty seconds; measure three grooves across three phases and learn both are right — the drift varies by phase and Silas's records lack the noon thermal-expansion correction. Reward 4,000 Col and the Shadow Lens (estimates only, never answers).
- **"The Letter That Never Dried"**: deliver cook Mati's thirty-years-unsent letter to broker Noel before Evening Shadow ends. Reward 3,000 Col and pickles ×5; Noel permanently drops your intel prices by 10%, cancelling the other quest's increase.

## Key NPCs

- **Silas Morn**, chief surveyor, founder of Meridian Camp: "Shadows are never late. People who watch them are." Source of calibration data; sells the per-cycle shadow timetable (500 Col).
- **Lita Tin**, his 19-year-old apprentice: faster with the instruments than her master, secretly recomputing the drift. Sells a simple shadow ruler (800 Col).
- **Noel Brandt**, information broker: sells timetables, not maps. "The value of information equals the waiting it saves you." Gate-window estimate 250 Col, twice the error of the guild's.
- **Herb Sandiron**, smith of the Sandiron Workshop: "A blade is ground at noon, when the shadow is shortest and the hand is steadiest." Takes orders only at noon and night; mornings and evenings he gathers wind-eroded steel.

## Monsters and boss

Wildlife rotates with the shadows: **Sunbask Lizard** (Lv.32, noon), **Shadowline Ambusher** spider (Lv.33, shadow edges at morning/evening), **Shadowchaser Wolf** (Lv.33–34, patrols the same shadow corridors players use), **Nightfall Stone Owl** (Lv.34, night; the spider's only predator), **Calibration Warden Beast** (Lv.35 elite, blocks the gate grooves). Full stats in [`bestiary.md`](./bestiary.md).

**Floor Boss: The Gnomon Warden** — a mechanism colossus rotating around the tower's central steel pillar, **5 HP bars**, raid size 24–42. Safe shadow zones rotate and shrink across three phases (morning calibration → noon convergence → evening reversal, where rotation direction flips). All telegraphs run **0.9–1.8 s** with visual and audio cues; heat pressure punishes standing in glare but never kills directly. Last Attack Bonus: **Meridian Line**, a one-handed sword at attack **106** against the shop best of **100**, whose skill rewards hitting joints and weak points. Details in [`boss.md`](./boss.md).

## Play style

Exploration puzzles first, combat as a consequence of the shadow schedule: **read-the-shadow routes** (no fixed safe road, only "is this shadow-line safe now"), **groove alignment** (shadow sweep order is the mechanism's password), and **timed layers** (thermal expansion opens and seals spaces). Music follows the same cycle — a three-note shadow motif **D4→G4→D5** across town, field, labyrinth, and boss tracks, with stone-chime time signals (1/2/3/4 strikes). See [`environment.yaml`](./environment.yaml) and [`audio.md`](./audio.md).

## License and AI disclosure

Content **CC BY-SA 4.0**, code **MIT**; non-commercial original fan work, no official assets or commercial OST. **AI disclosure**: `ai_assisted: true` — the human floor keeper @SYZBZ set the core concept (giant sundial, shadow as map and clock, Shadeclock Town, the Gnomon Warden); AI assisted with map topology, scripts, NPCs, ecology, music specs, and this summary, under human review.
