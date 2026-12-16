![SAO 100 Floors — Open-Source Aincrad 100-Floor Co-Creation Project](./.github/social-preview.jpg)

# ⚔️ SAO 100 Floors — Open-Source Aincrad 100-Floor Co-Creation Project

> **"It has to be a real floating castle of steel."**
> While true FullDive sensory immersion and real-time physical world simulation await future hardware, global fans and AI-assisted creators can build the complete soul, lore, design specs, and sensory blueprints of all 100 floors today.
>
> 🌱 **Powered by [`The Seed`](https://github.com/waterdolphinkiller/the-seed)** — This repository is **Community World-Pack #001** running on the trademark-free open-source virtual world core [`waterdolphinkiller/the-seed`](https://github.com/waterdolphinkiller/the-seed) (Autonomous Kernel, Seed Nexus cross-world avatar protocol & Web3D runtime).

[繁體中文（Primary）](./README.md) | **English** | [🇯🇵 日本語](./README.ja.md) | [💬 Official Discord](https://discord.gg/B5aDevWKFs) | [🏰 Interactive 100-Floor Tower](https://waterdolphinkiller.github.io/sao-100-floors/en/) | [🎮 Floor 001 3D World](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/) | [🗺️ Full Game Architecture](./ARCHITECTURE.md) | [Editable Roadmap](./ROADMAP.md) | [100-Floor Index](./floors/INDEX.md) | [🏅 Rewards & Cards](./docs/REWARDS.md) | [⚖️ Lore Edit Policy](./lore/CONFLICT_AND_EDIT_POLICY.md)

<p align="left">
  <a href="https://discord.gg/B5aDevWKFs"><img src="https://img.shields.io/badge/Discord-Join%20Official%20Community-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Join Official Discord" /></a>
</p>

---

## 🎮 Not Just Docs — Play Live Right Now! (19 Playable Floors: 15 True 3D Worlds + 4 Prototypes)

This project is a **Data-Driven Game Architecture**: floor files (`environment.yaml`, `map.yaml`, `frame-data.json`, NPC schedules, world flags) are machine-readable level databases powering **15 live browser 3D WebGL worlds**, **4 interactive mechanic prototypes**, and a **deterministic text-dive engine today**:

| Live 3D Build (15 True 3D Worlds) | Highlights | Play / Source |
| :--- | :--- | :--- |
| **🏰 Floor 001: Town of Beginnings 3D & Boss Battle** | Flagship showcase: redesigned Black Iron Palace rose window, 6 European shopfronts, 13 PBR buildings & NPCs, 4× MSAA Contact AO + HDRI, 80k grass blades, parry & `Switch!` vs. Illfang | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-001/)** · [`docs/demos/floor-001/`](./docs/demos/floor-001/) |
| **🏖️ Floor 041: Eversummer Coast & Whitecat Town 3D** | Cinema-grade Contact AO & sunlit Mediterranean harbor by `@michaelthwan`: 8 open districts, south suspension bridge & **Mio solo trial** | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-041/?lang=en)** · [`docs/demos/floor-041/`](./docs/demos/floor-041/) |
| **🌬️ Floor 059: Danac & Wind Plateau 3D World** | By `@andyy0216`: 14 half-timbered buildings, 8 rotating cold-steel windmills, 55,000 GPU grass blades, 4 rigged PBR NPCs & 3 weather presets | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-059/)** · [`docs/demos/floor-059/`](./docs/demos/floor-059/) |
| **🌊 Floor 015: Tidal Salt Gorge 3D World & Boss Fight** | Full 10k-LOC 3D world + Boss Battle + 5/5 NPCs + mobile touch & bilingual EN/ZH by `@Lun8211` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-015/?lang=en)** · [`docs/demos/floor-015/`](./docs/demos/floor-015/) |
| **☁️ Floor 080: Cloudbreak Point 3D Cinema v0.12** | Photorealistic rendering, CC0 prop models, cinema lighting & shadows, volumetric clouds & shared LINK START intro by `@jeffery0103` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-080/)** · [`docs/demos/floor-080/`](./docs/demos/floor-080/) |
| **🏟️ Floor 007: Casino & Monster Arena 3D + Boss** | Santorini elevation & cinema camera by `@kttcat`: friendly animals, hydraulic arena floor, original audio & Aghyellr Boss fight | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-007/)** · [`docs/demos/floor-007/`](./docs/demos/floor-007/) |
| **🪨 Floor 056: Pani Village 3D World** | By `@jimmy77733`: cliff-carved village, unbreakable timber gate, giant tree spiral walkway, lullaby-reactive Geocrawler & 13 scheduled NPCs | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-056/)** · [`docs/demos/floor-056/`](./docs/demos/floor-056/) |
| **☀️ Floor 020: Sunlit Plains & Stone Circle 3D** | Upgraded WebGL 3D build by `@SYZBZ`: real-time sundial shadow cycle, heat pressure & Sundial Guardian battle | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-020/)** · [`docs/demos/floor-020/`](./docs/demos/floor-020/) |
| **⚡ Floor 076: Arcturia 3D World & Playable Quest** | First live F76–F99 upper-tier 3D world by `@STYATSD`: 90s arc-stream light bands, grounding pillars & *Unfinished Roster* quest | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-076/)** · [`docs/demos/floor-076/`](./docs/demos/floor-076/) |
| **💧 Floor 045: Glass Water City 3D (v0.3.1)** | By `@KuoBoss`: 5.6 km full-floor exploration prototype, tower atlas & three-sluice district tour | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-045/)** · [`docs/demos/floor-045/`](./docs/demos/floor-045/) |
| **⛓️ Floor 040: Jaileum Prison City 3D Prototype** | By `@chiaomao666`: 3D exploration build, expanded map, weather modes & labyrinth combat practice | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-040/)** · [`docs/demos/floor-040/`](./docs/demos/floor-040/) |
| **☔ Floor 030: Tricampana Thirty Rain Bells 3D & Boss** | Rain-bell town 3D world, soundscape & Boss Hall by `@roblox01011` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-030/)** · [`docs/demos/floor-030/`](./docs/demos/floor-030/) |
| **🌿 Floor 016: Salt Veins & Wetwood 3D + Boss Hall** | `@roblox01011` × `@isc777`: Veinwell Town, rainmarsh elite & 5-bar Strike Hermit Boss Hall | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-016/)** · [`docs/demos/floor-016/`](./docs/demos/floor-016/) |
| **🎋 Floor 010: Bamboo Forest & Samurai Castle 3D** | Japanese bamboo trail & samurai keep 3D prototype by `@james941022` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-010/)** · [`docs/demos/floor-010/`](./docs/demos/floor-010/) |
| **🌲 Floor 003: Forest of Wavering Mists 3D Prototype** | Interactive mist-memory forest, bronze bells & mist waterfall exploration by `@BearTechnician` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-003/)** · [`docs/demos/floor-003/`](./docs/demos/floor-003/) |
| **⚡ Link Start Text-Dive Engine** | Deterministic Python game engine ("engine computes world state, LLM only narrates") loading 49 real floors | **[📂 Engine & Play Guide](./prototypes/link-start/README.md)** |
| **🛠️ Build Your Own Floor** | Claim a blank floor, reuse 21 shared 3D models/CC0 PBR textures & LINK START login module, or team up on Discord | **[⚔️ Claim Floor](https://github.com/waterdolphinkiller/sao-100-floors/issues/new?template=floor-claim.yml)** · **[💬 Discord](https://discord.gg/B5aDevWKFs)** · **[🎨 3D Asset Registry](./assets/README.md)** · **[📢 Builder Hub #150](https://github.com/waterdolphinkiller/sao-100-floors/discussions/150)** |
| **Shared menu UI** | Six navigation buttons, settings panel and 19 SVG icons | [Preview](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/) · [Download ZIP](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/aincrad-ui.zip) · [Developer guide](./docs/shared/aincrad-ui/README.md) |

<details>
<summary>🧪 Expand 4 Interactive 2D / Data-Driven Mechanic Prototypes (F049 Lantern, F034 Hunting Forest, F027 Dragon-Sleep, F011 Bridge Physics)</summary>

| Prototype | Highlights | Play |
| :--- | :--- | :--- |
| **🏮 Floor 049: The Duskway, End to End** | Floor keeper `@dimon-kee` — **fight values read at runtime from the canonical `floors/floor-049/boss.md` and `environment.yaml`, not a copy**: valley walk (three lantern states driving truss-spider AI) → four NPCs across the Hollow and the ridge → a simplified *Test Pane* side quest (one noon reading, three dispositions) → the four-phase Dawncaller fight. **Sealing the data really changes the boss**: lock the fourth mast and the Noon Strike shrinks from 4 m to 2.6 m while its telegraph stretches from 1.8 s to 2.3 s (publishing alone does not lock it). Bilingual, with a localStorage save | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-049/)** |
| **🏹 Floor 034: Hunting Forest & Beast-Trail Outpost** | Interactive trail-tracking & hunting prototype by `@jacky013579` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-034/)** |
| **🐉 Floor 027: Dragon-Sleep Valley Cycle Demo** | Interactive 240s breathing-phase, vibration multiplier & watch-bell simulator by `@james941022` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-027/)** |
| **🌉 Floor 011: Steel Bridge Valley Load-Physics Demo** | Interactive suspension-bridge tilt & catwalk load simulator by `@james941022` | **[▶️ Play Now](https://waterdolphinkiller.github.io/sao-100-floors/demos/floor-011/)** |

</details>

---

## 🎬 10-Second Boss Battle Teaser (Floor 1 → 74 → 75 → 100)

<p align="center">
  <a href="https://github.com/waterdolphinkiller/sao-100-floors/raw/main/.github/sao-100-floors-trailer.mp4">
    <img src="./.github/sao-100-floors-trailer.webp" alt="SAO 100 Floors 10s Boss Battle Trailer" width="100%" />
  </a>
</p>

<p align="center">
  ▶️ <a href="https://github.com/waterdolphinkiller/sao-100-floors/raw/main/.github/sao-100-floors-trailer.mp4"><b>Watch / Download 720p HD 10s MP4 with Audio (sao-100-floors-trailer.mp4)</b></a>
</p>

---

## 🏰 Vision

Building just another traditional keyboard-and-mouse MMO misses the dream of the floating steel castle. Instead of rushing into a shallow tech demo, **Phase 0 & Phase 1 focus on everything that is NOT blocked by future FullDive hardware**:

- 📜 **Stories & Quests**: Main story arcs, frontline clearing campaigns, side quests, guild conflicts, and daily life stories.
- 🧑‍🎨 **Characters & AI NPCs**: Frontline players, crafters, merchants, original fan characters, and structured AI NPC persona cards.
- 👹 **Bosses & Ecosystems**: Floor 1–100 Boss mechanics, multi-phase patterns, weaknesses, Last Attack bonuses, and field monster food chains.
- ⚔️ **Skills System**: Magic-free Sword Skills, weapon masteries, and non-combat life skills (smithing, cooking, fishing, intel).
- 🗺️ **Maps & Architecture**: Scale calculations per floor, towns, labyrinths, field biomes, and hidden dungeons.
- 🌦️ **Full-Sensory Environment Specs**: Structured parameters designed for future sensory simulation engines — wind, temperature, humidity, atmospheric pressure, scents, surface textures, lighting, and soundscapes.
- 🎵 **Music & Soundscapes**: Town BGMs, dungeon ambiences, boss battle orchestration briefs, open-license audio/MIDI, and AI music prompts.

---

## 🏛️ 100-Floor Unified Design Bibles (Read Before Building)

Designing 100 unique floors that still feel like **one cohesive floating castle** is harder than coding. Six authoritative bibles keep global contributors and AI tools aligned:

- [**10 Vertical Strata Master Bible**](./lore/STRATA_BIBLE.md): Divides Floors 1–100 into 10 Acts (climate, architectural language, 10%→100% steel visibility) and a 20:50:30 Hero/Signature/Transition pacing model.
- [**Global Progression & Material Curve**](./systems/progression-curve.yaml): Unified F01–F100 level bands, Boss HP bars, metallurgy ladder, and Col economy baselines.
- [**Cross-Floor Story Threads**](./lore/CROSS_FLOOR_THREADS.md): Shared relay arcs (legendary forged blades, inter-floor merchant caravans, Floors 76–100 clearing chronicles).
- [**Narrative Craft Standard & Upgrade Challenge**](./lore/NARRATIVE_CRAFT_STANDARD.md): Frontier multi-agent narrative engineering SOP + 6-dimension rubric + **`[Upgrade Challenge]` evolution rule** so stronger craft can upgrade weaker drafts into Canon v2.0 while honoring pioneers.
- [**3D Art Direction & Photorealistic PBR Bible**](./ART_DIRECTION_BIBLE.md): Locks unified 1m scale, semi-realistic anime-cinema aesthetic, and AI 3D style lock prompts across all 100 floors.
- [**Web 3D Tech Stack & Visual Effects Manual**](./TECH_STACK_AND_ENGINE_MANUAL.md): Production-proven Three.js rendering recipes (including Floor 041's 4× MSAA Contact AO cinema lighting, procedural vertex-baked steel, Floor 001's shared LINK START login & 46-bone mocap locomotion, and Floor 080's WebGL2 volumetric clouds).
- [**Aincrad Gold Standard — AAA Game Completion Spec**](./AINCRAD_GOLD_STANDARD.md): Five-tier craft ladder separating Spec Complete (`🔵`) from True Playable 3D Gold (`🟢`) via 8 strict game-engineering pillars (real physics & zero clipping, cinema PBR & Contact AO, spatial acoustics, humanoid locomotion blending, swept-hitbox multi-phase Boss combat, 60 FPS & dual human playtest sign-off).

---

## 🔓 Open Governance (Anyone Can Edit the Plan!)

This repository is community-driven. **Even the roadmap is open to Pull Requests:**

- **Want to change the roadmap or architecture?** Open an issue or submit a Pull Request modifying [`ROADMAP.md`](./ROADMAP.md) or adding an RFC under [`rfcs/`](./rfcs/).
- **Want to adopt a floor?** Check [`floors/INDEX.md`](./floors/INDEX.md), pick an open floor, and open a **Floor Claim** issue.
- **Want to contribute in English?** Although Chinese is the primary discussion language, **English PRs, translations, and floor contributions are warmly welcomed!**

---

## 🏅 Contributor Honours & Live Feedback (You Get More Than a Merged Diff!)

Every player who helps build receives Aincrad-flavoured ceremony and visual feedback (full details in [`docs/REWARDS.md`](./docs/REWARDS.md)):

- 🗿 **Your Name Carved on the Monument of Life, Black Iron Palace**: Your first merged PR permanently engraves you into [`MONUMENT_OF_BUILDERS.md`](./MONUMENT_OF_BUILDERS.md).
- 🏰 **Floor Keeper Naming Rights & a Resident NPC**: Build out a floor and you keep permanent credit for it — and **your own original character becomes a resident NPC in that floor's main town**!
- 🏆 **Last Attack Bonus**: Land the final key PR that lights a floor up as `🟢 Complete` and the LA honour for that floor is yours alone.
- 🪪 **Your Own SAO Player Status Card (SVG)**: An auto-generated NerveGear status card you can drop straight into your GitHub profile.
- ⚡ **SAO System Announcement Bot + Live Tower Lighting**: Opening an issue, raising a PR, or getting one merged triggers a NerveGear system broadcast and lights your floor on the [**Interactive 100-Floor Tower**](https://waterdolphinkiller.github.io/sao-100-floors/) in real time!

<p align="center">
  <a href="./docs/REWARDS.md">
    <img src="./docs/cards/waterdolphinkiller.svg" alt="SAO 100 Floors Player Card Example" width="520" />
  </a>
</p>

---

## 📂 Repository Structure (full breakdown in [`ARCHITECTURE.md`](./ARCHITECTURE.md))

```text
sao-100-floors/
├── ARCHITECTURE.md           # 🌐 Full game architecture + "shared vs per-floor" file ownership map
├── README.md / .en.md / .ja.md # Traditional Chinese / English / Japanese front pages
├── ROADMAP.md                # Living document: the dev plan, editable by community PR
├── CONTRIBUTING.md           # How to join, PR conventions, the Floor Keeper system
├── AI_COLLABORATION.md       # AI-assisted co-creation and quality-control guidelines
├── PLAY_WITH_AI.md           # 🎮 Link Start! Guide to diving in with a live AI session
├── MONUMENT_OF_BUILDERS.md   # 🗿 Black Iron Palace — Monument of Life for builders
├── rfcs/                     # Proposals for major architecture and roadmap changes (RFCs)
├── lore/                     # 🌐 World charter, 10-Act master bible, chronicles, cross-floor threads, craft standard, conflict policy
├── systems/                  # 🌐 Game systems shared server-wide
│   ├── progression-curve.yaml#   Unified F01–F100 numbers, Boss HP bars, metallurgy and economy curves
│   ├── cardinal/             #   Cardinal core systems (sensory bus, ecological balance, NerveGear HUD)
│   ├── combat/               #   SAO core combat laws (sword-skill post-motion, Switch, parry, safe zones, orange/red players)
│   ├── skills/               #   Skill library (limited slots, 0–1000 proficiency, sword skills and life skills)
│   ├── items/                #   Equipment durability/upgrade, crystal system, ores and cooking library
│   ├── bosses/               #   Boss design standards and difficulty curve
│   ├── characters/           #   Cross-floor characters and AI NPC persona card conventions
│   └── guilds/               #   Cross-floor guild and faction archive (KoB / DKB / ALS / original guilds)
├── floors/                   # 🏰 One folder per floor, 1–100, each managed independently
│   ├── INDEX.md              #   100-floor progress overview and claim table
│   └── floor-XXX/            #   README / boss / environment.yaml / audio + quests / npcs / rumors
├── audio/                    # 🌐 Shared audio library (sfx/ common effects + bgm/ tower-wide themes)
├── assets/                   # 🌐 Hosting conventions for lightweight visual, map and 3D assets
├── templates/                # 9 ready-to-use standard templates (floor/script/boss/character/skill/equipment/guild/environment/music)
├── scripts/                  # ⚙️ MIT-licensed automation (validation, site build, Monument sync, 4-tier status card minting)
└── docs/                     # 🌐 The 3D cinematic interactive observatory site (GitHub Pages, bilingual)
```

---

## 🚀 Join the Build in 5 Minutes

```bash
# 1. Fork and clone the repository
git clone https://github.com/waterdolphinkiller/sao-100-floors.git
cd sao-100-floors

# 2. Open the 100-floor index and pick a floor or system to build
#    Use floors/floor-001/ as the reference sample and templates/ for the templates

# 3. Run the local format check
python scripts/validate_floors.py

# 4. Open a Pull Request and let builders worldwide review it!
```

---

## ⚖️ Non-Commercial Fan Project Disclaimer

This is an **unofficial, strictly non-commercial, open-source fan worldbuilding project**.

- *Sword Art Online* and all associated official trademarks and copyrights belong to **Reki Kawahara**, **KADOKAWA / ASCII Media Works**, and **SAO Project**.
- Do **NOT** upload ripped official game assets, anime footage, commercial OST tracks, or copyrighted third-party materials.

## 📜 Dual License

- **Creative Content** (lore, scripts, characters, bosses, maps, sensory environment specs, art, music): [**CC BY-SA 4.0**](./LICENSE-CONTENT)
- **Code, Schemas & Tools** (`scripts/`, validators, future engine adapters): [**MIT License**](./LICENSE-CODE)
