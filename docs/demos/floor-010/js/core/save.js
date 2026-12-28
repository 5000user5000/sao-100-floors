// 第 10 層共用存檔：docs/shared/aincrad-save/save.js
// flag_f010_* → world_flags；flag_f010_boss_ichimonji_defeated 或 flag_f010_boss_cleared → clearBoss()；進度與內容存檔 → floor010_world
import { openSave } from '../../../../shared/aincrad-save/save.js';

const BOSS_FLAG = 'flag_f010_boss_cleared';
// 打倒一文字時任務實際寫入的旗標（js/content/quests.js）
const BOSS_DEFEATED_FLAG = 'flag_f010_boss_ichimonji_defeated';

export async function createFloorSave({ onNotice } = {}) {
  const store = openSave({
    floor: 10,
    onReplaced: () => location.reload(),
    onStorageIssue: ({ notice }) => { if (notice && onNotice) onNotice(notice); },
  });
  const first = await store.load();
  if (first.status !== 'ok' && first.status !== 'empty' && first.notice && onNotice) {
    onNotice(first.notice);
  }

  function readWorld(doc) {
    const w = doc?.floor010_world;
    if (!w || typeof w !== 'object' || !w.checkpoint) return null;
    const cp = { ...w.checkpoint };
    const flags = { ...(cp.flags || {}) };
    for (const [k, v] of Object.entries(doc.world_flags || {})) {
      if (k.startsWith('flag_f010_')) flags[k] = v;
    }
    if ((doc.progression?.cleared_bosses || []).includes(10)) flags[BOSS_FLAG] = true;
    cp.flags = flags;
    return cp;
  }

  return {
    store,
    status: first.status,
    async save(snap, contentData) {
      const payload = contentData ? { ...snap, content: contentData } : snap;
      const res = await store.patch((w) => {
        const flags = payload.flags || {};
        for (const [k, v] of Object.entries(flags)) {
          if (!k.startsWith('flag_f010_')) continue;
          if (k === BOSS_FLAG) { if (v) w.clearBoss(); continue; }
          w.setFlag(k, v);
          if (k === BOSS_DEFEATED_FLAG && v) w.clearBoss();
        }
        const prev = w.world() || {};
        const { flags: _f, ...rest } = payload;
        w.setWorld({ ...prev, version: 1, checkpoint: { ...rest, flags: { ...flags } } });
        w.enterFloor({ scene: 'floor010' });
      });
      if (!res.ok) console.error('[floor-010] aincrad-save patch failed:', res.status, res.reason);
      return !!res.ok;
    },
    async load() {
      const r = await store.load();
      return readWorld(r.doc);
    },
    async loadContent() {
      const r = await store.load();
      return r.doc?.floor010_world?.checkpoint?.content ?? null;
    },
  };
}
