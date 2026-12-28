// 銜接第 51、53 層：只讀第 51 層的 flag_f051_boss_cleared，只寫本層自己的 flag_f052_* 和 Boss 擊破紀錄
// 接口依第 51 層 floors/floor-051/interfaces.md §6.15（IF-52-ASCENT）：樓梯雙向可走、不收費、不看等級
import { openSave } from '../../../shared/aincrad-save/save.js';
const use = async (save, f) => { const own = !save; try { save ||= openSave({ floor: 52 }); return await f(save); } catch (e) { return { ok: false, reason: String(e?.message || e) }; } finally { if (own) try { save?.close(); } catch { } } };
// 讀不到就當作從轉移門來，不擋遊戲
export const fromStairs = save => use(save, async s => { const { doc } = await s.load(); return doc?.world_flags?.flag_f051_boss_cleared === true; }).then(r => r === true);
export const report = (flags, save) => use(save, s => s.patch(w => { for (const [k, v] of Object.entries(flags)) w.setFlag(k, v); if (flags.flag_f052_boss_defeated) w.clearBoss(); }));
