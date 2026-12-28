// AI-assisted（Claude Code）· 第 38 層 M10／M11 純世界驗證（Node，不需瀏覽器、three 或網路）。
// 用法（在 docs/demos/floor-038 目錄）：
//   node m10-verify.mjs            全部純世界判準（含 M8 導覽順逆實走回歸，約 0.5–2 分鐘）
//   node m10-verify.mjs --quick    只跑 M10／M11（約 10–40 秒）
//   node m10-verify.mjs --all      連通過與純紀錄列也印出
// 需要 Node ≥ 22.12（.js 以語法偵測為 ES 模組）；較舊的 Node 20／21 請改用：node --experimental-default-type=module m10-verify.mjs
// 失敗列會印出城軸座標 u／v 與可在 m3.html 重現的網址；離開碼 1＝有失敗。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';
import * as M8 from './m8-world.js';
import * as M10 from './m10-world.js';
import * as M11 from './m11-world.js';
import { runChecks } from './m10-check.js';

const args = process.argv.slice(2), t0 = Date.now();
const rows = runChecks({ W1, W2, M8, M10, M11 }, { m8: !args.includes('--quick') });
const fail = rows.filter((r) => r.ok === false), pass = rows.filter((r) => r.ok === true).length;
let last = '';
for (const r of rows) {
  if (r.ok === true && !args.includes('--all')) continue;
  if (r.ok === null && !args.includes('--all') && !/統計|半寬|空地|淨高/.test(r.name)) continue;
  if (r.group !== last) { last = r.group; console.log(`\n== ${r.group}`); }
  console.log(`${r.ok === true ? '✓' : r.ok === false ? '✗' : '・'} ${r.name}\n    ${r.detail}${r.ok === false && r.repro ? `\n    重現：${r.repro}` : ''}`);
}
console.log(`\nM10／M11 純世界驗證：通過 ${pass}／${pass + fail.length}${fail.length ? `，失敗 ${fail.length}` : ''}（${((Date.now() - t0) / 1000).toFixed(1)} s；量體 ${M10.SOL.length} 個、林口→初見 ${M11.S_RV.toFixed(0)} m）`);
console.log('瀏覽器另驗：m3.html?qa=10（網格射線、遮罩切換、飛行落地、效能）、?qa=8（M8 80 項）、?qa=1（M3a 44 項）。');
process.exit(fail.length ? 1 : 0);
