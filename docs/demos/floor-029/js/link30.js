// 銜接第 30 層：打完這一層後，把旗標和信物寫進計畫的共用存檔（aincrad-save），第 30 層和之後的樓層都讀得到
// 只寫本層自己的 flag_f029_*、第三渡隊的旗和 Boss 擊破紀錄。等級、珂爾、背包不碰，免得蓋掉別層的進度
import { openSave } from '../../../shared/aincrad-save/save.js';
export const BANNER = { item_id: 'item-f029-third-crossing-banner', name_zh: '第三渡隊的旗', name_en: 'Banner of the Third Crossing' };
export async function report(flags, save) {
  const own = !save; let r;
  try {
    save ||= openSave({ floor: 29 });
    r = await save.patch(w => {
      for (const [k, v] of Object.entries(flags)) w.setFlag(k, v);
      if (flags.flag_f029_boss_defeated) w.clearBoss();
      if (flags.flag_f029_unfinished_route_to_f030) { if (!w.hasKeyItem(BANNER.item_id)) w.addKeyItem(BANNER); }
      else if (w.hasKeyItem(BANNER.item_id)) w.removeKeyItem(BANNER.item_id, { reason: '重玩第 29 層，旗改留在湖心' });
    });
  } catch (e) { r = { ok: false, reason: String(e?.message || e) }; } finally { if (own) try { save?.close(); } catch { } }
  return r; // 沒寫成也不擋遊戲：本層的存檔（f029.save）還留著，下次載入會再試
}
// 只有放在計畫網站的 demos/floor-029/ 底下，隔壁才有第 30 層
export const next = (here = globalThis.location?.href) => { const m = /^(https?:.*\/demos\/)floor-029\//.exec(here || ''); return m ? m[1] + 'floor-030/' : null; };
