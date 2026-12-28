// 測試先載入這個，再載入其他檔案。哪一段路由環境變數 LEG 決定，沒寫就是西北草原。
import { loadMap } from '../legs/current.js';

await loadMap(process.env.LEG);
