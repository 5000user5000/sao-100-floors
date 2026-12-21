// Status effects on the player: poison, bleeding, slowing and a stun. A monster's blow that lands may start one (`casts`). No DOM and no Three.js here.
// Poison and bleeding wear health down but never take the last point, so a fall always comes from a blow. A stun is followed by a short spell in which none can start.
export const kinds = {
  poison:{name:'中毒',glyph:'毒',seconds:12,every:2,percent:.012,text:'每 2 秒損失少量 HP'},
  bleed:{name:'出血',glyph:'血',seconds:8,every:1,percent:.007,text:'每秒損失少量 HP，血止後解除'},
  slow:{name:'緩速',glyph:'緩',seconds:6,pace:.6,text:'移動速度降為六成'},
  stun:{name:'暈眩',glyph:'暈',seconds:1.5,lock:true,text:'短時間無法移動與出招'},
  paralyze:{name:'麻痺',glyph:'痺',seconds:2.5,lock:true,pace:.5,text:'身體僵住，無法移動與出招，解除後仍稍慢'}
};
export const grace = 4; // seconds after a stun in which none starts again
// Chance by monster kind that an unblocked blow adds the effect.
export const casts = {
  crab:{bleed:.35}, wolf:{bleed:.4}, slime:{poison:.5}, goblin:{poison:.3,stun:.1}, perch:{slow:.3,paralyze:.12}, frostcrab:{slow:.6,paralyze:.1}, guard:{stun:.2}, bellback:{stun:.3,slow:.4}
};
export const cures = {'crystal-heal':['poison','bleed']};
// Potion effects that help: a size (`pct`) and a spell. The same kind never stacks: the larger one stays and a new draught of it starts the spell again.
export const buffs = {
  attack:{name:'強攻',glyph:'攻',text:'物理傷害提高'},
  guard:{name:'固守',glyph:'守',text:'受到的物理傷害降低'},
  pace:{name:'輕步',glyph:'步',text:'移動速度提高，緩速仍會生效'},
  warm:{name:'抗寒',glyph:'暖',text:'冬夜寒氣減輕'},
  night:{name:'夜光',glyph:'光',text:'夜間近處看得更清楚'}
};

// `ctx`: vitals, roll() -> 0..1, immune() -> true while a crystal guards against a stun.
export function createStatus({vitals, roll = Math.random, immune = () => false}) {
  const active = new Map(), boosts = new Map();
  let free = 0;
  const locked = () => [...active.keys()].some(id => kinds[id].lock);
  function apply(id) {
    const kind = kinds[id];
    if (!kind || vitals.now <= 0) return false;
    if (kinds[id].lock && (immune() || free > 0 || locked())) return false;
    const had = active.get(id);
    active.set(id,{left:kind.seconds,clock:had?.clock ?? 0});
    return true;
  }
  return {
    apply,
    // A landed blow of a monster kind; returns the ids that started.
    afflict(kind) {
      return Object.entries(casts[kind] ?? {}).filter(([id,chance]) => roll() < chance && apply(id)).map(([id]) => id);
    },
    has:id => active.has(id),
    // Whether any of these ailments is on.
    ailing:ids => ids.some(id => active.has(id)),
    // Starts a helpful effect; false when a larger one of the same kind is still running.
    boost(id, pct, seconds) {
      const had = boosts.get(id);
      if (!buffs[id] || vitals.now <= 0 || (had && had.pct > pct)) return false;
      boosts.set(id,{pct,left:seconds,total:seconds});
      return true;
    },
    held:id => boosts.has(id),
    // The size of a helpful effect (0 when none).
    power:id => boosts.get(id)?.pct ?? 0,
    get pace() { let s = 1; for (const id of active.keys()) s *= kinds[id].pace ?? 1; return s*(1+(boosts.get('pace')?.pct ?? 0)); },
    get stunned() { return locked(); },
    clear(ids = [...active.keys()]) { for (const id of ids) active.delete(id); },
    // Wears off and does its damage; call with game seconds.
    step(dt) {
      if (vitals.now <= 0) { active.clear(); boosts.clear(); free = 0; return; }
      free = Math.max(0,free-dt);
      for (const [id,b] of [...boosts]) if ((b.left -= dt) <= 0) boosts.delete(id);
      for (const [id,s] of [...active]) {
        const kind = kinds[id];
        s.left -= dt;
        if (kind.every) {
          s.clock += dt;
          while (s.clock >= kind.every) {
            s.clock -= kind.every;
            const room = vitals.now-1;
            if (room > 0) vitals.hurt(Math.min(room,Math.max(1,Math.round(vitals.max*kind.percent))));
          }
        }
        if (s.left <= 0) { active.delete(id); if (kind.lock) free = grace; }
      }
    },
    view() {
      return [...active].map(([id,s]) => ({id,name:kinds[id].name,glyph:kinds[id].glyph,left:Math.ceil(s.left),share:Math.max(0,s.left/kinds[id].seconds),text:kinds[id].text}))
        .concat([...boosts].map(([id,b]) => ({id,name:buffs[id].name,glyph:buffs[id].glyph,left:Math.ceil(b.left),share:Math.max(0,b.left/b.total),text:buffs[id].text,good:true})));
    }
  };
}
