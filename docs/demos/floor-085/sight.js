// 擋在鏡頭與主角之間的東西變透：用共用模組 docs/shared/camera/see-through.js，這裡只有本層選用的範圍。
import { createSeeThrough } from '../../shared/camera/see-through.js';

// 柱、燈、攤位、近處樹木：和第 24 層相同的細視線
const props = createSeeThrough();
// 石窟與石廳的牆：整片岩壁擋住時要開比較大的洞；地板和牆是同一個網格，所以只開高過腳底 0.4 公尺的部分
const walls = createSeeThrough({ tubeBase: 2.2, tubeGrow: 0, tubeSoft: 0.05, squashY: 1, alongEnd: 0.9, above: 0.4 });

export const thinProp = (material) => props.patch(material);
export const thinWall = (material) => walls.patch(material);
/** feet：主角腳底的世界座標；indoors：在岩洞或石廳；on：合照時關閉 */
export function updateSight(feet, dt, { indoors, on = true }) { props.update(feet, dt, on); walls.update(feet, dt, on && indoors); }
