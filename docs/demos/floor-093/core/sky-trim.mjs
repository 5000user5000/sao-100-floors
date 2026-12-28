// 天空是整個畫面最貴的一項（庭院手機版約佔一格的 27%），但大半被地面擋住，白算了。這裡不改上游的共用模組，只調整怎麼畫：
//   一、放到不透明的東西之後才畫。天空本來就在最遠的深度，被地面與圍牆擋住的像素顯示卡會直接跳過
//   二、縮小的那張（上游的 skyScale）只算地平線以上。鏡頭不會側傾，地平線在畫面上是一條水平線，照俯角就算得出在多高
// 2026-12-25 在 Mac 上用手機設定量：庭院每格省 14%，四張地圖各看七個方向，和原本一個像素都沒差。
import { asin, clamp, tan, PI } from './math.mjs';

// 地平線以下多留幾度：遠處的地面不是無限大，邊緣會低一點
const SPARE = 8,
  LATE = 900;

export function createSkyTrim({ sky, camera }) {
  // 上游改版、少了這些東西時就照原本的畫，不報錯
  if (sky?.skyMesh && sky.skyProjMesh) {
    sky.skyMesh.renderOrder = LATE;
    sky.skyProjMesh.renderOrder = LATE + 1;
  }
  // 縮小的那張由下往上算，畫面高度的這一成以下不必算。look 是鏡頭朝向的 y（往下看是負的）
  const horizon = look => clamp(tan(-asin(look) - (SPARE * PI) / 180) / tan((camera.fov * PI) / 360) / 2 + 0.5, 0, 0.98);
  return {
    horizon,
    // 每格畫之前
    update() {
      const small = sky?._lowRT;
      if (!small) return;
      // 鏡頭看著自己的 -z，所以朝向的 y 是第三欄的負值
      const from = Math.floor(small.height * horizon(-camera.matrixWorld.elements[9]));
      small.scissorTest = true;
      small.scissor.set(0, from, small.width, small.height - from);
    },
  };
}
