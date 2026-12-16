// AI-assisted · floor 032 storage messages.
const pair = (name_zh, name_en) => ({ name_zh, name_en });
export const saveLabels = {
  original: pair(
    '原始角色「{handle}」· 第 {floor} 層 · 等級 {level} · {col} Col',
    'Original character “{handle}” · Floor {floor} · Level {level} · {col} Col',
  ),
  downloadPrevious: pair('下載還原點', 'Download restore point'),
  downloadRecovery: pair('下載其他備份', 'Download alternate backup'),
  importHint: pair(
    '支援 .sao.json 和舊版 Vale032.json，最大 4 MiB',
    'Accepts .sao.json and legacy Vale032.json up to 4 MiB',
  ),
  summary: pair(
    '{handle}　{col} Col　標記 {pins} 筆　烤梨 {baked} 次',
    '{handle} · {col} Col · {pins} pins · {baked} pears baked',
  ),
  migrate: pair(
    '要將本機舊進度和可用的還原點帶入獨立試玩槽嗎？舊檔會保留。取消後本次不自動存檔。',
    'Import this local save and its available restore point into the demo slot? Originals stay intact. Cancel to play without autosave.',
  ),
  recoverCompare: pair(
    '載入　{next}\n保留可用備份。暫時角色的進度不會自動備份，需要保留請先匯出。確定載入？',
    'Incoming · {next}\nUsable backups will be retained. Export your temporary character first if you want to keep it. Load this save?',
  ),
  compare: pair(
    '目前　{current}\n載入　{next}\n載入前會備份目前進度。確定載入？',
    'Current · {current}\nIncoming · {next}\nBack up your current progress and load this save?',
  ),
  isolated: pair(
    '保留原角色與其他樓層資料。晨市使用獨立試玩角色，匯出時會一併帶出原存檔。',
    'The demo uses a separate character. Exports include the original save with its character and other floors intact.',
  ),
  blocked: pair(
    '存檔資料庫開啟受阻。請先匯出，再關閉其他分頁並重載。',
    'Storage is blocked. Export first, then close other tabs and reload.',
  ),
  closed: pair(
    '存檔連線已關閉。請先匯出，再重新載入。',
    'Storage closed. Export your progress before reloading.',
  ),
  conflict: pair(
    '其他分頁已更新存檔。這裡停止寫入，請先匯出再重新載入。',
    'Another tab updated this save. Writes stopped. Export your progress before reloading.',
  ),
  unavailable: pair(
    '本機存檔無法寫入。主檔損壞時可能顯示自動備份，請從角色頁匯出進度及可用備份。',
    'Local saves are read-only. An autosave may be shown if the main save is damaged. Export progress and available backups from Status.',
  ),
  legacy: pair(
    '舊進度遺失或無法讀取，已暫停自動存檔。請到角色頁下載可用的還原點、復原或匯入。舊檔維持原狀。',
    'Legacy save missing or unreadable. Autosave paused. Open Status to download available backups, restore or import a save. Old files are unchanged.',
  ),
  corrupt: pair(
    '目前存檔無法讀取，已停止自動保存。請從角色頁復原或匯入。',
    'Could not read this save. Autosave is paused. Restore or import from Status.',
  ),
  declined: pair(
    '已保留舊進度。這次試玩請從角色頁匯出。',
    'Legacy save kept. Export this session from Status.',
  ),
  write: pair(
    '無法儲存。請檢查剩餘空間，或從角色頁匯出。',
    'Save failed. Check available space or export from Status.',
  ),
  retry: pair('重試自動存檔', 'Retry autosave'),
  recovery: pair('復原其他備份', 'Restore another backup'),
  capacity: pair(
    '兩個備份位置都已用完。目前進度與備份未變更。',
    'Both backup slots are full. Your progress and backups are unchanged.',
  ),
  recoverFirst: pair(
    '目前存檔損壞，另有三份可用進度。請先復原其中一份，其餘兩份會保留，再匯入新檔。',
    'The active save is damaged. Restore one of the three available saves first. The other two will be kept, then you can import another file.',
  ),
  discardOldest: pair(
    '兩個備份位置都已用完。若繼續載入，下列備份將被取代。\n{oldest}\n確定取代這份備份？',
    'Both backup slots are full. Loading will replace the following backup.\n{oldest}\nReplace this backup?',
  ),
  invalid: pair(
    '無法載入。請確認檔案版本、欄位與大小，目前進度未變更。',
    'Cannot load this save. Check its version, fields and size. Current progress unchanged.',
  ),
};
