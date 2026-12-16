# Floor 049 demo: module contract

Zero build, zero npm. Native ES modules, so serve over HTTP (`python -m http.server`); opening `index.html` as `file://` is blocked by the browser for module imports. Maintainer: @dimon-kee.

Each builder touches **only their own files** (table below). Shared files change only for a bug fix, in their own PR.

## Files

| File | Owner | Job |
|---|---|---|
| `index.html` | core | Shell: CSS, canvas, valley panels, `#side` column, `#overlay-root`. Do not edit to add a feature. |
| `game.js` | core | State, scene registry, loop, core HUD, panels/overlays API. |
| `world-data.js` / `world-engine.js` | core | FALLBACK + live YAML loader / pure rules. |
| `i18n.js`, `strings/core.js` | core | zh/en lookup, language toggle. |
| `features/valley.js` | core | Scene `valley`. |
| `features/manifest.js` | core | List of features. Already lists all below; do not edit. |
| `features/dialogue.js`, `strings/dialogue.js` | dialogue builder | NPC dialogue. |
| `features/quest.js`, `strings/quest.js` | quest builder | 《試片》 quest flow. |
| `features/hollow.js`, `strings/hollow.js` | quest builder | Scene `white-lamp-hollow`. |
| `features/boss.js`, `strings/boss.js` | boss builder | Scene `boss`, defeat overlay. |
| `selftest.js` | everyone, append only | Add your own assertions at the end of the relevant block. |

## Feature module

```js
export default { id: 'quest', flags: { flag_f049_x: false }, install(G) { /* register scene, bind events, mount panels */ } };
```
Features never import `game.js`; they receive `G` in `install(G)`. `install` runs after `environment.yaml` is loaded, so `G.spec` is ready. `G.state` also exists during `install` (scene `null`, flags at their defaults, `ext` empty), so `G.panel(id, sceneId)`, `G.mountOverlay`, `G.getFlag`, `G.setFlag`, `G.setMsg`, `G.setLamp`, `G.setClock` are all safe there. Two limits: (1) `G.reset()` runs once more right after all installs and wipes `G.state`, so anything you *set* during `install` is discarded: create your `ext.<id>` slice in `G.on('reset', ...)`, and change flags later from events or scene hooks; (2) `G.setScene` throws during `install` (scenes are still registering); call it from `enter`/events. Feature code may import `world-engine.js` / `world-data.js` (read only).

## Shared state: `G.state`

| Field | Meaning | Who may write |
|---|---|---|
| `scene` | active scene id | only `G.setScene(id, params)` |
| `clock.tMin` | minutes into the 180-min cycle | game loop; `G.setClock()` |
| `clock.speed` | sim seconds per real second (1/60/300) | valley UI |
| `player.lamp` | `coloured` / `white` / `dark` | `G.setLamp()` (any scene) |
| `player.metres, moving, glare, lost` | valley walk | valley scene; other scenes read only |
| `flags` | world flags | `G.setFlag(name, v)` only, by the feature that owns the flag |
| `msg` | the one message line `{key, params}` | `G.setMsg(key, params)`; `null` clears |
| `ext[featureId]` | private slice, e.g. `ext.quest` | that feature only; (re)create it in `G.on('reset')` |

Everything resets with `G.reset()` (emits `reset`). Persistence belongs to the core: language is `f049_lang`, progress is the single key `f049_save` (see **Save**). Features never touch `localStorage`; put what must survive a reload in `flags` or in your `ext` slice.

## Save

Core-owned (`game.js`), one key `f049_save`, JSON `{v:1, scene, lamp, metres, tMin, flags, ext}`. Loaded at boot after `reset` and before the first `setScene`; flags are written straight into `G.state` (no `flag:set` events).

- **Saved**: all `flags`, `ext` slices (fields that exist in the fresh slice, same type), scene, lamp, `player.metres`, `clock.tMin`.
- **Not saved**: `ext.boss` (a fight always starts from the top; saving while in `boss` stores the last non-boss scene), `ext.dialogue` (open conversation), `ext.hollow` (place; entering the scene resets it), `player.moving/glare/lost`, clock speed. A slice listed in `TRANSIENT_EXT` in `game.js` is skipped; a new feature with throwaway state must be added there.
- **When**: after `flag:set`, `scene:change`, `lamp:change`, `quest:accept|verify|turnin` (coalesced, written right after the handlers ran), and on `pagehide` / tab hidden. Never per frame.
- **Clear**: the toolbar Restart button calls `G.reset()`, which after boot also deletes `f049_save`. Restart = new game, language kept (`f049_lang` is untouched).
- **Bad saves**: unparsable, wrong `v`, or wrong-typed fields are ignored (unknown flags, wrong types, unknown quest stage, bad lamp; metres clamped). An unreadable save is deleted and a new game starts, no console error. Bump `SAVE_VERSION` for an incompatible change; old saves then count as no save.
- **Selftest** never reads or writes the real key: it tests the pure `snapshot()` / `restore()` exports of `game.js`, and `game.js` does not boot when `?selftest=1`.

## World flags

- Name: `flag_f049_<snake_case>`, same as floor-015's `flag_f015_*`.
- Declared in the owning feature's `flags` with a default. Globally unique (game and selftest both reject duplicates). `G.setFlag` on an unregistered name throws.
- Read with `G.getFlag(name)`; react with `G.on('flag:set', ({name, value}) => ...)`.
- Existing: `flag_f049_valley_crossed` (valley, set on arrival; also emits `valley:arrived {lamp, lost}`).

## Scenes

```js
G.registerScene({
  id: 'boss',                 // reserved ids: valley, white-lamp-hollow, boss
  pauseClock: false,          // true freezes the light cycle while in this scene
  enter(G, params){}, leave(G){},
  update(G, {dtReal, dtSim, phase}){},
  draw(G, ctx, w, h, frame){},   // canvas only, procedural art
  hud(G, frame){},               // update your own panel DOM
  key(G, e){}                    // keydown while active
});
G.setScene('boss', {from: 'valley'});   // calls leave() then enter(), emits 'scene:change'
```
Elements with `data-scene="<id>"` are shown only in that scene (`G.panel(id, sceneId)` sets it for you). `frame.phase` is the current light phase (`phase.phase` = `long_dusk_first | direct_noon | long_dusk_second | full_night`).

## UI mount points

- `G.panel(id, sceneId?)` : new HUD panel in the right column (returns the div). **Layout of that column:**
  - Page = toolbar (title, valley controls, language toggle, message line) / stage / docked info bar. The stage is canvas on the left, `#side` column on the right (`clamp(380px, 28vw, 480px)` wide), so the canvas is never drawn under the column.
  - `#side` is a vertical **stack, scrolling** when full. The core `#hud` panel is first and **sticky** at the top, so time, lantern and position stay visible. Panels from `G.panel()` stack below it in install order (manifest order), 8 px apart, full column width.
  - Each extra panel is capped at 40vh and scrolls inside itself; one long panel cannot push the others out. Keep content to ~370 px of width: long lines wrap, but fixed-width rows (tables, bars) must fit. Use `white-space:normal` if you inherit nothing from `#hud` (only `#hud` is `nowrap`).
  - Scene-scoped panels (`sceneId` given) are hidden outside that scene, so normally only the HUD plus one or two panels show. No collapsing; if you need a collapsible section, do it inside your own panel.
  - Style with the existing `.panel` class (dark card, 13 px). Don't set `position`, `width` or `margin` on your panel; the column owns them.
  - The canvas size is `G.size` (the stage's canvas box, not the window). Draw relative to it and never read `innerWidth/innerHeight`.
- `G.mountOverlay(id, el)` : full-screen overlay, starts hidden; `G.showOverlay(id)` / `G.hideOverlay(id)`.
    **Boss overlays**: `features/boss.js` mounts `defeat-overlay` and `victory-overlay`, following `docs/demos/floor-001/boss.html`.
- Events: `G.on(name, fn)`, `G.emit(name, data)`. Built in: `reset`, `tick`, `key`, `scene:change`, `flag:set`, `lamp:change`, `lang:change`, `valley:arrived`. Namespace your own events (`quest:accepted`).

## Text (zh / en)

- Every visible word is a key in your `strings/<id>.js` (`export default {zh:{}, en:{}}`), key prefix `<id>.` (`quest.accept.btn`). Selftest fails if zh and en keys differ, `{param}` sets differ, a value is empty, or the prefix is wrong.
- Static markup: `data-i18n="key"` (text) or `data-i18n-html="key"` (trusted markup). After building DOM, call `G.i18n.applyDom(el)`; `G.mountOverlay` does it for you. The language switch re-applies all of it.
- Dynamic text: call `G.t(key, {param})` every time you render (the loop runs every frame), or listen to `lang:change`. Never cache translated strings. Messages go through `G.setMsg(key, params)`.
- Setting files (`environment.yaml`, `boss.md`, ...) are not translated. Names read from them show as-is.

## Where do I put...

| Adding | Touch only |
|---|---|
| a new scene | `features/<id>.js` (`registerScene`), `strings/<id>.js`. Reuse an existing feature file if it is yours; a brand-new file needs one line in `features/manifest.js` and one in `i18n.js` `STRINGS` (the only shared-file edit allowed). |
| a dialogue | `features/dialogue.js` + `strings/dialogue.js` (dialogue lines as keys, speaker data in your module). |
| a quest | `features/quest.js` + `strings/quest.js`; flags in its `flags`. |
| a boss mechanic | `features/boss.js` + `strings/boss.js`. |
| a pure rule | export it from `world-engine.js` only if several features need it; otherwise keep it in your module. Add a selftest line either way. |
