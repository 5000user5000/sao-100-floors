// ai_assisted: true · human_reviewed: false
// S29 travel on this floor: the map's "傳送", shop shortcuts and the safe place to come back to.
// Core places open after one visit (S13); the outer ring is open to everyone, as the player asked for.
import { createTravel, allOpen } from '../../shared/travel/travel.js';
import { LANDMARKS } from './world-data.js';
import { isEn, say, LANDMARK_EN, OUTER_PLACE_NAMES_EN } from './i18n-en.js';

const lmDisplayName = (lm) => {
  if (!isEn() || !lm) return lm?.name || '';
  if (lm.disc) return OUTER_PLACE_NAMES_EN[lm.id.replace(/^disc_/, '')] || lm.name;
  return LANDMARK_EN[lm.id]?.name || lm.name;
};

const CALM_SECONDS = 8, NEAR = 14;

export function createFloorTravel(engine) {
  const all = allOpen(location.search);
  const shade = document.createElement('div');
  shade.setAttribute('aria-hidden', 'true');
  shade.style.cssText = 'position:fixed;inset:0;background:#05080c;opacity:0;pointer-events:none;z-index:35;display:none';
  document.body.append(shade);

  let trip = null, count = 0, tripLang = null, shown = 0, resumeTo = null, resumeLeft = 0, from = [0, 0], nextLook = 0;
  const explored = (lm) => lm.disc || lm.zone === 'brinehold' || (engine.exploration?.canTravelToLocal?.(lm.zone) ?? false);
  const at = () => [engine.playerPos.x, engine.playerPos.z];
  // The outer ring joins LANDMARKS once it has loaded, so the stones are gathered again when the list grows
  const travel = () => {
    const places = Object.values(LANDMARKS);
    const curLang = isEn() ? 'en' : 'zh';
    if (trip && ((places.length === count && tripLang === curLang) || trip.moving)) return trip;
    count = places.length;
    tripLang = curLang;
    const en = curLang === 'en';
    trip = createTravel({
      all,
      texts: en ? {
        moving: 'Warping...',
        closed: 'Not open yet',
        unknown: 'Visit this place on foot first to unlock fast travel.',
        here: 'You are already here.',
        lost: 'Cannot reach that destination right now.',
        busy: 'Cannot fast-travel right now.',
        remembered: (name) => `Waypoint recorded: ${name}`,
        stone: 'Use Waystone',
        gate: 'Use Teleport Gate',
        route: 'This route is not open yet.'
      } : {
        remembered: (name) => `已記錄傳送點：${name}`,
        unknown: '還沒親自到過這裡，走到一次後才能傳送'
      },
      reasons: en ? {
        duel: 'Cannot fast-travel during a duel.',
        boss: 'Cannot fast-travel during a Boss fight.',
        trial: 'Press Esc to end the trial first.',
        down: 'Cannot fast-travel while incapacitated.',
        combat: 'Leave combat for 8 seconds before fast-traveling.'
      } : undefined,
      stones: places.map((lm) => ({ id: lm.id, name: lmDisplayName(lm), stone: [lm.x, lm.z], arrive: [lm.x, lm.z], open: true, always: !!lm.disc, gate: lm.id === 'plaza' ? lmDisplayName(lm) : undefined })),
      at,
      unlocked: (p) => explored(LANDMARKS[p.id]),
      busy: () => (engine.burst?.cutting ? 'busy' : engine.elapsed - engine.lastFoeAt < CALM_SECONDS ? 'combat' : ''),
      move: (p) => { engine.teleportTo(p.id); engine._updateCamera?.(0.016); }
    });
    return trip;
  };

  return {
    get moving() { return !!trip?.moving; },
    canGo(id) { const lm = LANDMARKS[id]; return !!lm && (all || explored(lm)); },
    /** '' when the trip starts, otherwise the reason to show. */
    request: (id) => travel().request(id),
    /** Puts the player back at the place the save names, as soon as that place exists. */
    resume(id) { if (id && id !== 'plaza') { resumeTo = id; resumeLeft = 20; from = at(); } },
    step(dt) {
      const t = travel();
      if (resumeTo) {
        resumeLeft -= dt;
        const lm = LANDMARKS[resumeTo], moved = Math.hypot(at()[0] - from[0], at()[1] - from[1]) > 6;
        if (moved || resumeLeft <= 0) resumeTo = null;
        else if (lm && !t.moving) {
          if (!t.request(resumeTo)) engine.cb.onToast?.(say(`已回到上次停留的安全據點「${lm.name}」。`, `Returned to your last safe point: ${lmDisplayName(lm)}.`), 'good');
          resumeTo = null;
        }
      }
      const before = t.view().notice;
      t.step(dt);
      const { dark, notice } = t.view();
      if (notice && notice !== before) engine.cb.onToast?.(notice, 'good');
      if (dark !== shown) { shown = dark; shade.style.display = dark > 0 ? 'block' : 'none'; shade.style.opacity = dark; }
      if (engine.elapsed >= nextLook && !resumeTo && !t.moving) {
        nextLook = engine.elapsed + 2;
        const [x, z] = at();
        const here = engine.currentSurface?.safe && Object.values(LANDMARKS).find((lm) => lm.safe && Math.hypot(lm.x - x, lm.z - z) < NEAR);
        if (here && here.id !== engine.state.safePoint) engine.rememberSafePoint(here.id);
      }
    },
    dispose() { shade.remove(); }
  };
}
