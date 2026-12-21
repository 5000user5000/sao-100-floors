---
floor: 83
name_zh: "第 83 層：密鑰之層與千鎖堡"
name_en: "Floor 83: The Keyed Floor and Thousandlock Keep"
status: "draft"
version: "0.2"
floor_keeper: "@sanxian-4348"
canon_anchor: false
diameter_km: 1.90
recommended_level: "104-107"
biome: "High-altitude citadel built against the inner hull, brass rotor-lock wards, a wind-driven gear shaft, and an exposed hull maintenance walkway"
claim_issue: "#123"
ai_assisted: true
human_curator: "@sanxian-4348"
human_review: completed
ai_role: "AI-assisted translation of the Traditional Chinese README, reviewed by the Floor Keeper"
---

# Floor 83 | The Keyed Floor and Thousandlock Keep

> The bell outside the Teleport Gate tolls once, and every door in the city clicks at the same moment. The room code you just bought at the inn is already dead.

[繁體中文主頁](./README.md) · [Claim #123](https://github.com/waterdolphinkiller/sao-100-floors/issues/123) · Act VIII *Above the Clouds* (雲海穿破與鋼鐵覺醒) · v0.2

## The rules of this floor

Every door in Thousandlock Keep carries a brass rotor lock: three to five code wheels stacked together, each with twelve raised glyphs you can both see and feel. Beneath the city runs a main shaft, driven by a gear-and-wind duct built into this floor's hull (the same design as the duct on Floor 80, but a separate system). It passes behind the rotors of every public door.

Every six hours, someone from the Bell Ward pulls the clutch, the shaft turns one notch, and every rotor in the city shifts together. Each ward has its own offset, and it is only told, at that ward's tally window, to people who hold a tally. On this floor, memorising a code is useless. What you remember is your **base code**, plus **this hour's offset**.

- **Tallies**: a notched hardwood stick split down the middle. The ward keeps one half and you keep the other. Only when the halves match will the person behind the window talk to you. Lose yours and re-carving costs 6,000 Col; the old half is burned on the spot.
- **Three wrong tries**: an iron grille drops over the door frame and the ward's alarm keeps ringing until the warden comes to open it in person. Inside the safe zone nobody gets hurt, but the whole street will be watching.
- **The windless hours**: the shaft turns on wind. When the wind dies, rekeying stalls and the old offset stays valid. For a thief, these are the best hours of the day.

## From the Teleport Gate to the Five-Key Gate

```mermaid
flowchart LR
    A[Thousandlock Keep · Teleport Gate] --> B[Tally Market]
    B --> C[Speaking-Tube Bridge]
    C --> D[Rustgear Slope]
    D --> E[Thousandlock Tower]
    E --> F[Five-Key Gate]
    F --> G[Floor 084]
    A --- H[Hull Maintenance Walkway]
    D --- I[Key-Bone Valley]
    I --- E
```

Enter from the west, leave by the east. Arrows show the clearing order; side paths run both ways. Coordinates use the floor's centre as origin, east and north positive, in km (radius 0.95 km). Full metre-level layout is in [`map.yaml`](./map.yaml).

| Location | East, North | What you come here for |
|---|---|---|
| Thousandlock Keep | −0.50, 0.05 | A citadel built straight against the inner hull plates, split into five wards. An inn night costs 6,200 Col, but you need a tally from the Vault or Copper Ward before anyone will rent you a room. |
| Tally Market | −0.40, −0.08 | An open market where the five wards meet. Tallies are carved and matched here, and information changes hands. The old woman roasting chestnuts asks which ward you belong to before she decides whether to give you change. |
| Hull Maintenance Walkway | −0.85, −0.30 | A grated service walkway behind the city wall, with the cloud sea under your boots. The shaft's clutch lives here. It is also the best view of Floor 84's underside on the whole floor. |
| Speaking-Tube Bridge | −0.20, 0.25 | A steel cable bridge across a gap in the hull. More than a dozen brass speaking tubes are lashed to its rails, linking the Keep to the outlying watch posts. In strong wind the tube mouths moan on their own. |
| Rustgear Slope | 0.05, 0.35 | A line of giant gears half-buried in the hillside, some still slowly turning. The gaps between teeth are monster paths and the place to gather precision gear cores. |
| Key-Bone Valley | 0.10, −0.40 | A valley made of two centuries of retired rotors, green with verdigris. You can scavenge old code wheels, and now and then one that still works. |
| Thousandlock Tower | 0.60, 0.00 | The labyrinth tower. Three rotor doors, each with a different offset rule; the clue for each door is on the back of the one before it. |
| Five-Key Gate | 0.65, 0.05 | The door to the boss room at the top. Five keyholes; any three keys turned together lift the bar. |

## Main quest: "Three Keys Are Enough"

Behind the Five-Key Gate lies a long beam. Each key turned pushes a lever down onto one end of the beam; only three levers together can lift the bar. The five keys belong to the five ward wardens, and in twenty years the five of them have never stood in the same room. That is why this door has never opened.

The clearing group has to bring three wardens, with their keys, to the top of the tower **within the same rekeying period (six hours)**. Every warden has a condition, and some of them clash:

| Warden | Condition | Cost or conflict |
|---|---|---|
| Copper Ward · Oren the Rotor-Caster | Bring back 12 Cloud-Sea High-Pressure Star-Iron so he can recast wheels cracked by the cold. | Pure combat gathering; the slowest route. |
| Tally Ward · Ivy the Tally-Carver | She will not go if anyone from the Voice Ward is there. Three years ago, her ward's offset leaked through a speaking tube. | Mutually exclusive with the Voice Ward. |
| Voice Ward · Dur the Tube-Master | Find the extra branch tapped into a speaking tube (side quest two). | Once done, Ivy can be talked into relenting, but only through non-combat dialogue. |
| Vault Ward · Maeve the Vault-Keeper | Hands you her key the first time you meet, saying she trusts the front line. | See the twist below. |
| Bell Ward · Hermann the Bell-Warden | Someone has to take his place at the clutch while he climbs the tower. | That player cannot join the boss fight. |

**The twist**: if you take Maeve's key up the tower and turn three keys together, the beam lifts halfway and drops back, and every rotor door in the tower locks until the next rekey. Real warden keys are brass around a lead core. Maeve's is a copy cast in a light alloy, 140 grams short, too light to push its lever down. The original was swapped a month ago, and the Vault Ward's storage holds supplies that the Cloud-Sail Caravan has left there for the upper floors.

The twist does not have to happen in public at the top of the tower. Anyone who has helped Oren can put the key on his scale first; anyone who chose to feed false offsets in side quest two will catch the culprit in the Vault Ward alley. All three paths lead to the truth at different costs; see the [main quest script](./quests/quest-f083-main-three-keys.md).

Once you have found who made the swap, you have to choose:

- **Expose him**: the Vault Ward recuts every vault door and the caravan's storage fee on this floor rises 10% for a week. The culprit, an indebted mid-floor crafting player, leaves Thousandlock Keep.
- **Settle it quietly**: he hands back the original and pays off his debt through future commissions. Prices stay the same, but the Vault Ward never learns its doors were opened.

```yaml
world_flags:
  flag_f083_wardens_turned: []          # the three wards whose wardens climbed the tower, e.g. [copper, tally, bell]
  flag_f083_forged_key_found: false     # whether Maeve's key was found to be a copy
  flag_f083_forged_key_exposed: null    # true = exposed / false = settled quietly / null = unresolved
  flag_f083_clutch_keeper: null         # the player who kept the clutch for Hermann
  flag_f083_tube_tap_resolved: null     # sealed = tap removed / baited = fed false offsets
```

The full flag registry is in [`quests/world-flags.yaml`](./quests/world-flags.yaml).

## Side quests

- **"The Windless Sixth Hour"** | The weather turns `dead_calm`, the shaft stops, and the old offset stays valid all night. The Bell Ward needs four people to take turns cranking the shaft by hand on the walkway; meanwhile, someone uses the stall to open three inn rooms. Cranking is physical work that non-combat players can do. Chasing the thief means listening to each watch post's reports down the speaking tubes. You can only do one of the two first.
- **"The Third Listener in the Tube"** | The offsets coming back from the watch posts are one notch off from what the Bell Ward announced. Somewhere, someone has tapped a branch into a speaking tube, listens, and then "relays" the message. Once you find the branch, you can seal it right away, or leave it in place and feed it false offsets until the listener walks up to the wrong door. The second option catches the culprit, but for a week none of the Voice Ward's watch-post reports can be trusted.

## A food chain that moves to the sound of gears

Keyback beetles (Lv.103) grow notches like key teeth along their shells, graze the verdigris off brass, and wedge themselves into wall cracks in swarms. Pickhook crows (Lv.105) pry open beetle shells with hooked beaks, and steal code wheels and keys that players drop. The elite Rustgear lynx (Lv.107) only hunts while the gears on Rustgear Slope are turning, letting their roar cover its footsteps. At every rekey the shaft clutch disengages and the gears stop for about four seconds. The whole slope suddenly goes quiet, and the lynx has nowhere to hide.

## Floor Boss

[Cylindra, the Replaying Warden](./boss.md): a brass pin-barrel inside its breastplate presses every blow the raid lands into a pin, then plays the same sequence back at them the next round. A raid that repeats the same rotation ends up fighting itself.

## Cross-floor links

- **Cloud-Sail Caravan (Thread Two)**: after Floor 80 built its stove supply station, the caravan rented its first high-floor storage vault in the Vault Ward. The swapped key directly threatens the caravan's supply line to the upper floors.
- **Steel-castle anchor**: the Keep's walls are the inner face of the hull plates, with rows of metre-wide rivets in plain view. The Rekeying Bell hangs from a beam under Floor 84's underside; when it tolls, the steel overhead resonates with it.

## Deepening files (v0.2)

- **Characters** ([`npcs/`](./npcs/)): the five wardens, plus Greta of the Tally Market and Kurt, the indebted locksmith behind the swap. Every card states its knowledge boundary: each ward knows only its own offset, and only the Bell-Warden knows all five, for the moment of the draw.
- **Quests** ([`quests/`](./quests/)): the main quest, both side quests, and the world flag registry.
- **Map and mechanisms** ([`map.yaml`](./map.yaml)): ward positions, the shaft route, how offsets are drawn by lot, and the rules of the tower's three rotor doors.

[Environment](./environment.yaml) · [Music and silent cues](./audio.md) · [Act VIII numbers](../../systems/progression-curve.yaml)
