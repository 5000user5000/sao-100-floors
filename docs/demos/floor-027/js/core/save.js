// Progress persistence through the shared aincrad-save module (replaces the old floor-local key).
// Floor-private state lives in floor027_world; story flags named flag_f027_* go to world_flags.
import { openSave, resumePoint } from '../../../../shared/aincrad-save/save.js';

export const LEGACY_KEY = ['floor027', 'save', 'v1'].join('-');
export const WORLD_KEY = 'floor027_world';

export const DEFAULT_WORLD = Object.freeze({
  version: 1,
  position: null,          // [x, y, z] feet position, written at safe points
  yaw: 0,
  breathTime: 0,
  cycle: 120,
  vibration: 0,
  heat: 0,
  flags: {},               // local story steps: breath, heat, survey, corridor ...
  branch: null,            // 'A' | 'B' | 'C'
  corridorStep: 0,
  bellStep: -1,
  letterStep: 0,
  bossHp: 46667,
  ended: false,
  snow: true,
});

export async function createSaveStore({ onNotice } = {}) {
  const save = openSave({ floor: 27, onStorageIssue: info => onNotice?.(info) });
  const loaded = await save.load();
  if (loaded.status === 'unavailable' || loaded.notice) onNotice?.(loaded);

  let world = { ...DEFAULT_WORLD, ...(loaded.doc?.[WORLD_KEY] ?? {}) };
  world.flags = { ...(world.flags || {}) };

  // One-time read of the previous floor-local save, only if shared state has none yet.
  if (!loaded.doc?.[WORLD_KEY]) {
    let legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch { legacy = null; }
    if (legacy && legacy.v === 1) {
      world = {
        ...world,
        breathTime: Number(legacy.t) || 0,
        cycle: Number(legacy.cycle) || 120,
        vibration: Number(legacy.vib) || 0,
        heat: Number(legacy.heat) || 0,
        flags: { ...(legacy.flags || {}) },
        branch: legacy.branch ?? null,
        corridorStep: Number(legacy.corrStep) || 0,
        bellStep: legacy.bellStep ?? -1,
        letterStep: Number(legacy.letterStep) || 0,
        bossHp: legacy.bossHp ?? 46667,
        ended: !!legacy.ended,
        legacyX: Number.isFinite(legacy.x) ? legacy.x : null,
        migratedFromLegacy: true,
      };
    }
  }

  const resume = loaded.doc ? resumePoint(loaded.doc) : null;

  async function write(mutator) {
    const next = { ...world, flags: { ...world.flags } };
    mutator?.(next);
    const res = await save.patch(w => {
      w.setWorld(next);
      for (const [k, v] of Object.entries(next.flags || {})) {
        if (/^flag_f027_[a-z0-9_]+$/.test(k) && (typeof v === 'boolean' || typeof v === 'string' || Number.isFinite(v))) w.setFlag(k, v);
      }
    });
    if (res?.ok !== false) world = next;
    return res;
  }

  return {
    save,
    get world() { return world; },
    get doc() { return loaded.doc; },
    status: loaded.status,
    resume,
    write,
    setFlag: (name, value) => write(n => { n.flags[name] = value; }),
    async markBossCleared() {
      world = { ...world, ended: true, bossHp: 0 };
      return save.patch(w => { w.setWorld(world); w.setFlag('flag_f027_vigil_handover', true); w.clearBoss(); });
    },
    close: () => save.close?.(),
  };
}
