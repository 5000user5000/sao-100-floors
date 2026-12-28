// AI-assisted（Claude Code）· 第 38 層 M2 第一段「科里基昂初見」入口。
// 不複製 M1 引擎：先載入 m2-world（註冊 EXT 擴充點：地形、可走範圍、視點、路線、陰影範圍）與 m2-build（追加建置步驟），
// 再載入同一份 m1.js。ES 模組依 import 順序求值，m1.js 的 main() 會在擴充點就緒後才執行。
import './m2-world.js';
import './m2-build.js';
import './m1.js';
