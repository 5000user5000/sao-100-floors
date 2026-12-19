// 鍛造共用核心：配方製作、裝備實例（流水號、製作者簽名）、強化、耐久與修理、製作紀錄。
// 純 ES module，不依賴 three.js 或 DOM，不含任何樓層數值。亂數與時間由呼叫端注入。
// 背包介面與 docs/shared/life-skills 的 createInventory 相同：count(id)、add(id,n)、remove(id,n)。

export const FORGE_VERSION = 1;

const fail = (reason, extra = {}) => ({ ok: false, reason, ...extra });

/**
 * @param {object} o
 * @param {Array}  o.recipes  [{id, inputs:{item:n}, fee?, output:{item, amount?} | {equipment:{base, maxDurability}}}]
 * @param {object} o.inventory  {count, add, remove}
 * @param {() => number} o.rng  0 ≤ x < 1
 * @param {() => number} [o.now]
 * @param {string} [o.currency]  費用扣的物品 ID，預設 'col'
 * @param {string[]|Set} [o.protectedItems]  不能當耗材的物品（劇情保護）
 * @param {object} [o.enhance]  {rates:[第1級成功率, ...], cost:(level)=>({inputs, fee}), onFail:'keep'|'downgrade'|'shatter', failWear}
 * @param {object} [o.repair]  {costPerPoint, brokenMultiplier}
 */
export function createForge({
  recipes = [], inventory, rng, now = () => Date.now(), currency = 'col',
  protectedItems = [], enhance = {}, repair = {},
} = {}) {
  if (!inventory) throw new Error('forge: inventory required');
  if (typeof rng !== 'function') throw new Error('forge: rng required');
  const defs = new Map(recipes.map((r) => [r.id, r]));
  const guarded = new Set(protectedItems);
  const policy = { rates: [], cost: () => ({}), onFail: 'keep', failWear: 0, ...enhance };
  const fix = { costPerPoint: 1, brokenMultiplier: 1.5, ...repair };

  let serial = 0;
  let gear = {};      // uid → 裝備實例
  let history = [];   // 製作、強化、修理紀錄
  let done = {};      // opId → 先前結果，重按或讀檔後重送不重複結算

  const lacking = (inputs = {}, fee = 0) => {
    const list = Object.entries(inputs)
      .filter(([id, n]) => inventory.count(id) < n)
      .map(([id, n]) => ({ item: id, need: n, have: inventory.count(id) }));
    if (fee > 0 && inventory.count(currency) < fee) list.push({ item: currency, need: fee, have: inventory.count(currency) });
    return list;
  };
  const pay = (inputs = {}, fee = 0) => {
    for (const [id, n] of Object.entries(inputs)) inventory.remove(id, n);
    if (fee > 0) inventory.remove(currency, fee);
  };
  const usesProtected = (inputs = {}) => Object.keys(inputs).filter((id) => guarded.has(id));
  const log = (entry) => { history.push({ at: now(), ...entry }); };
  const once = (opId, fn) => {
    if (opId && done[opId]) return { ...done[opId], duplicate: true };
    const res = fn();
    if (opId && res.ok) done[opId] = res;
    return res;
  };
  const view = (g) => (g ? { ...g } : null);

  function craft(recipeId, { maker = 'player', opId } = {}) {
    return once(opId, () => {
      const r = defs.get(recipeId);
      if (!r) return fail('unknown');
      const prot = usesProtected(r.inputs);
      if (prot.length) return fail('protected', { items: prot });
      const lack = lacking(r.inputs, r.fee);
      if (lack.length) return fail('missing', { missing: lack });
      pay(r.inputs, r.fee);
      if (r.output.equipment) {
        const e = r.output.equipment;
        serial += 1;
        const uid = `eq-${serial}`;
        gear[uid] = { uid, base: e.base, serial, maker, recipe: r.id, level: 0,
          maxDurability: e.maxDurability, durability: e.maxDurability, broken: false, shattered: false };
        log({ type: 'craft', recipe: r.id, uid, maker });
        return { ok: true, uid, equipment: view(gear[uid]) };
      }
      const amount = r.output.amount || 1;
      inventory.add(r.output.item, amount);
      log({ type: 'craft', recipe: r.id, item: r.output.item, amount, maker });
      return { ok: true, item: r.output.item, amount };
    });
  }

  function tryEnhance(uid, { opId } = {}) {
    return once(opId, () => {
      const g = gear[uid];
      if (!g || g.shattered) return fail('unknown');
      if (g.broken) return fail('broken');
      const next = g.level + 1;
      const rate = policy.rates[next - 1];
      if (rate === undefined) return fail('max-level');
      const { inputs = {}, fee = 0 } = policy.cost(next) || {};
      const prot = usesProtected(inputs);
      if (prot.length) return fail('protected', { items: prot });
      const lack = lacking(inputs, fee);
      if (lack.length) return fail('missing', { missing: lack });
      pay(inputs, fee);
      const success = rng() < rate;
      const from = g.level;
      if (success) {
        g.level = next;
      } else {
        if (policy.onFail === 'downgrade') g.level = Math.max(0, g.level - 1);
        if (policy.onFail === 'shatter') g.shattered = true;
        if (policy.failWear > 0) wear(g, policy.failWear);
      }
      log({ type: 'enhance', uid, from, to: g.level, success, shattered: g.shattered });
      return { ok: true, success, level: g.level, equipment: view(g) };
    });
  }

  function wear(g, n) {
    g.durability = Math.max(0, g.durability - n);
    if (g.durability === 0) g.broken = true;
  }

  function repairCost(uid) {
    const g = gear[uid];
    if (!g || g.shattered) return null;
    const base = (g.maxDurability - g.durability) * fix.costPerPoint;
    return Math.ceil(g.broken ? base * fix.brokenMultiplier : base);
  }

  return {
    craft,
    enhance: tryEnhance,
    get: (uid) => view(gear[uid]),
    list: () => Object.values(gear).filter((g) => !g.shattered).map(view),
    history: () => history.map((h) => ({ ...h })),
    canEquip(uid) {
      const g = gear[uid];
      if (!g || g.shattered) return fail('unknown');
      if (g.broken) return fail('broken');
      return { ok: true };
    },
    /** 戰鬥或使用造成的耐久損耗；歸零即損壞，可修理。 */
    damage(uid, n = 1) {
      const g = gear[uid];
      if (!g || g.shattered) return fail('unknown');
      wear(g, n);
      return { ok: true, durability: g.durability, broken: g.broken };
    },
    repairCost,
    repair(uid, { opId } = {}) {
      return once(opId, () => {
        const g = gear[uid];
        if (!g || g.shattered) return fail('unknown');
        const cost = repairCost(uid);
        if (cost === 0) return fail('not-damaged');
        if (inventory.count(currency) < cost) return fail('missing', { missing: [{ item: currency, need: cost, have: inventory.count(currency) }] });
        inventory.remove(currency, cost);
        g.durability = g.maxDurability;
        g.broken = false;
        log({ type: 'repair', uid, cost });
        return { ok: true, cost, equipment: view(g) };
      });
    },
    toJSON: () => ({ version: FORGE_VERSION, serial, gear: structuredClone(gear),
      history: structuredClone(history), done: structuredClone(done) }),
    load(data) {
      if (!data || data.version !== FORGE_VERSION) return fail('version', { expected: FORGE_VERSION, got: data?.version });
      serial = data.serial || 0;
      gear = structuredClone(data.gear || {});
      history = structuredClone(data.history || []);
      done = structuredClone(data.done || {});
      return { ok: true };
    },
  };
}
