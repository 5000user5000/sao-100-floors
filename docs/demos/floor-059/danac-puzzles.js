// Rules of the windmill repairs, without any page or Three.js, so that every level can be checked by trying all ways.
// The brake uses the shared timing bar (S18); gears and sail weights are Danac's own.

/** Gears. A turns with the sails and drives B. C sits on B's shaft and drives D, which turns the millstone.
 *  idle: an extra wheel between the last two, which only turns the direction round. */
export const GEARS = {
  gears_west: { teeth: [8, 12, 16, 20], slots: ['A', 'B'], goal: [2, 1], turn: -1 },
  gears_three: { teeth: [8, 12, 16, 24, 32], slots: ['A', 'B', 'C', 'D'], goal: [6, 1], turn: 1 },
  gears_east: { teeth: [8, 10, 12, 16, 20, 24, 30], slots: ['A', 'B', 'C', 'idle', 'D'], goal: [9, 2], turn: -1 }
};

/** Sail weights. own: what each of the six sails already pulls, clockwise from the top; sail s faces sail s + 3. Hooks at 1, 2 and 3 metres. */
export const SAILS = {
  sails_lane: { own: [6, 9, 5, 6, 3, 5], weights: [2, 3] },
  sails_corner: { own: [11, 4, 7, 5, 13, 8], weights: [1, 2, 3] }
};
export const HOOKS = 3;
export const SAIL_NAMES = ['上', '右上', '右下', '下', '左下', '左上'];

export function createGears(level) {
  const { teeth, slots, goal, turn } = GEARS[level];
  const put = Object.fromEntries(slots.map((s) => [s, null])); // slot -> index in teeth
  const need = slots.filter((s) => s !== 'idle');
  const run = (at = put) => {
    if (need.some((s) => at[s] === null)) return null;
    const n = (s) => teeth[at[s]], long = slots.includes('C');
    const up = n('A') * (long ? n('C') : 1), down = n('B') * (long ? n('D') : 1);
    const meshes = (long ? 2 : 1) + (at.idle != null ? 1 : 0);
    return { speed: up / down, exact: up * goal[1] === down * goal[0], turn: meshes % 2 ? -1 : 1 };
  };
  const right = (at) => { const r = run(at); return !!r && r.exact && r.turn === turn; };
  return {
    kind: 'gears', teeth, slots, goal: goal[0] / goal[1], turn, put,
    place(slot, i) { for (const s of slots) if (put[s] === i) put[s] = null; put[slot] = i; },
    clear(slot) { put[slot] = null; },
    run, solved: () => right(put),
    solutions() {
      const out = [], at = Object.fromEntries(slots.map((s) => [s, null]));
      const go = (k, used) => {
        if (k === slots.length) { if (right(at)) out.push({ ...at }); return; }
        const s = slots[k];
        if (s === 'idle') { at[s] = null; go(k + 1, used); }
        teeth.forEach((_, i) => { if (!used.includes(i)) { at[s] = i; go(k + 1, [...used, i]); } });
        at[s] = null;
      };
      go(0, []);
      return out;
    },
    /** The next step towards the solution nearest to what is there: [slot, index or null]. */
    hint() {
      const like = (a) => slots.filter((s) => a[s] === put[s]).length;
      const best = this.solutions().sort((a, b) => like(b) - like(a))[0], s = slots.find((k) => best[k] !== put[k]);
      return s ? [s, best[s]] : null;
    }
  };
}

export function createSails(level) {
  const { own, weights } = SAILS[level];
  const put = weights.map(() => null); // weight -> [sail, hook]
  const pull = (at = put) => own.map((m, sail) => m + weights.reduce((sum, w, i) => sum + (at[i]?.[0] === sail ? w * at[i][1] : 0), 0));
  const even = (at) => { const p = pull(at); return [0, 1, 2].every((s) => p[s] === p[s + 3]); };
  return {
    kind: 'sails', own, weights, put, pull,
    place(i, sail, hook) { put.forEach((q, k) => { if (q && q[0] === sail && q[1] === hook) put[k] = null; }); put[i] = [sail, hook]; },
    clear(i) { put[i] = null; },
    solved: () => even(put),
    solutions() {
      const out = [], at = weights.map(() => null);
      const go = (i) => {
        if (i === weights.length) { if (even(at)) out.push([...at]); return; }
        at[i] = null; go(i + 1);
        for (let s = 0; s < 6; s++) for (let h = 1; h <= HOOKS; h++) {
          if (at.slice(0, i).some((q) => q && q[0] === s && q[1] === h)) continue;
          at[i] = [s, h]; go(i + 1);
        }
        at[i] = null;
      };
      go(0);
      return out;
    },
    hint() {
      const same = (a, b) => (a === null ? b === null : !!b && a[0] === b[0] && a[1] === b[1]), like = (a) => a.filter((q, i) => same(q, put[i])).length;
      const best = this.solutions().sort((a, b) => like(b) - like(a))[0], i = best.findIndex((q, k) => !same(q, put[k]));
      return i < 0 ? null : [i, best[i]];
    }
  };
}
