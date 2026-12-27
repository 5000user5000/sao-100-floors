// 主畫面一口氣畫完，中途不打斷。
// 手機的顯示卡把畫面切成小塊，在晶片裡畫好才存出去。畫到一半要是切去畫別張圖、或上傳貼圖，就得把四倍取樣的半成品整張存出去，再讀回來接著畫。
// 庭院原本一格被打斷九次：天空的小圖一次，角色的骨架（three.js 用貼圖傳）八次。電腦上幾乎沒感覺，手機會變慢、發燙。
// 順便把「現在是空的」特效跳過，少畫幾次。
// three.js 每格開畫之前會先叫 scene.onBeforeRender，這裡在那時把會打斷的事先做完。畫出來的結果不變；次數用 tools/lab/pass-breaks.mjs 數。
import { DoubleSide, Frustum, Matrix4, Skeleton, Sphere } from 'three';
import { warming } from './prime.mjs';

const REACH = 3; // 角色從骨架的根往外最多伸到幾公尺：翼、劍、衝出去的那一步都算
const AGAIN = 30; // 每隔幾格重新找一次有哪些蒙皮：換地圖、換裝之後才跟得上
const plain = Skeleton.prototype.update;

export function createOnePass({ scene, sky }) {
  let skins = [],
    ribbons = [],
    pools = [],
    slices = [],
    wait = 0;
  const view = new Frustum(),
    lens = new Matrix4(),
    ball = new Sphere();
  // 看得到，而且真的還在場景裡：換地圖之後舊的已經釋放，再上傳會把它叫回來
  const shown = o => {
    for (; o !== scene; o = o.parent) if (!o?.visible) return false;
    return true;
  };
  // 這一格已經先算好的骨架，three.js 等一下再叫就不必重算、也不會重傳
  const tame = s => {
    if (s.ahead !== undefined) return;
    s.ahead = false;
    s.update = function () {
      if (!this.ahead) plain.call(this);
    };
  };
  const find = () => {
    for (const o of [...pools, ...skins]) o.layers.mask = 1;
    skins = [];
    ribbons = [];
    pools = [];
    slices = [];
    scene.traverse(o => {
      if (o.userData.slices) slices.push(o.userData.slices);
      const g = o.geometry,
        a = g?.attributes;
      if (g && (o.isInstancedMesh || g.isInstancedBufferGeometry || g.drawRange.count !== Infinity)) pools.push(o);
      // 半透明又雙面的，three.js 會先畫背面再畫正面，還每格重查兩次著色器。我們的都是花瓣、地上的範圍這類薄片，一次畫完就好
      for (const m of [o.material].flat()) if (m?.transparent && m.side === DoubleSide) m.forceSinglePass = true;
      if (o.isSkinnedMesh) {
        tame(o.skeleton);
        skins.push(o);
      } else if (a?.shade && a.params && g.index) ribbons.push(g);
    });
  };
  // 天空縮小的那張：共用模組會在輪到天空時才畫。先叫它畫好，並記成這一格的，等一下就不會再畫。上游改版、少了這些就照它原本的
  const paintSky = (renderer, camera) => {
    if (!sky?._drawLowSky || !sky.skyUpMaterial || sky.skyMesh?.material !== sky.skyUpMaterial || !shown(sky.skyMesh)) return;
    // 它用格數認「這一格畫過沒有」。上一格留下的記號剛好等於現在的格數，不清掉的話天空會停在第一格
    sky._lowKey = null;
    sky._drawLowSky(renderer, camera);
    sky._lowKey = `${renderer.info.render.frame + 1}:${camera.uuid}`;
  };
  // 把骨架的矩陣送進顯示卡。three.js 每次上傳貼圖都會把取樣方式、對齊方式重設一遍，一副骨架十幾個指令，其實只有內容變了。
  // 第一次照它的走（要開貼圖），之後只換內容，並記成最新版，three.js 就不會再傳一次
  const send = (renderer, map, first) => {
    const gl = renderer.getContext(),
      had = renderer.properties.get(map);
    if (!had.__webglTexture || had.__version === undefined) return renderer.initTexture(map);
    if (first) {
      // 一定要透過 renderer.state：three.js 記得自己上次設成什麼，一樣就不再設。直接叫 gl 改掉它不知道，
      // 之後才載到的貼圖就會倒著貼（2026-12-27 層主看到團長的眼睛跑到嘴巴的位置）
      renderer.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      renderer.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    renderer.state.activeTexture(gl.TEXTURE0);
    renderer.state.bindTexture(gl.TEXTURE_2D, had.__webglTexture);
    const { data, width, height } = map.image;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.FLOAT, data);
    had.__version = map.version;
  };
  scene.onBeforeRender = (renderer, _, camera) => {
    if (!wait--) {
      wait = AGAIN;
      find();
    }
    // 大網格只留鏡頭裡的那幾段（core/slice.mjs）。走路的地圖要連霧一起算，在自己的更新裡挑好了
    for (const f of slices) {
      f.whole = !!warming.on || !!f.all;
      f(camera);
    }
    // 走出畫面的角色不畫，骨架也不必算。蒙皮的形狀會動，three.js 不敢自己判斷，原本一律照畫：團長戰有一成多的東西是這樣白畫的
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let first = true;
    for (const o of skins) {
      const s = o.skeleton,
        root = s.bones[0].matrixWorld;
      ball.center.setFromMatrixPosition(root);
      ball.radius = REACH * Math.max(1, root.getMaxScaleOnAxis());
      o.layers.mask = warming.on || view.intersectsSphere(ball) ? 1 : 0;
      if (s.ahead || !o.layers.mask || !shown(o)) continue;
      s.update();
      if (s.boneTexture === null) s.computeBoneTexture();
      send(renderer, s.boneTexture, first);
      first = false;
      s.ahead = true;
    }
    // 現在沒有東西的特效（劍光沒在揮、粒子都散了）：three.js 照樣會送一整套設定去畫零個面。用圖層關掉，不動別人管的 visible
    for (const o of pools) {
      const g = o.geometry,
        n = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : g.drawRange.count;
      o.layers.mask = n > 0 ? 1 : 0;
    }
    // 共用劍光的緞帶（docs/shared/sword-trail/）每格都整條重傳，其實只用到前面一段
    for (const g of ribbons) {
      const n = g.drawRange.count === Infinity ? g.index.count : g.drawRange.count,
        used = n ? g.index.array[n - 1] + 1 : 1;
      for (const k of ['position', 'shade', 'params']) {
        const a = g.attributes[k];
        a.clearUpdateRanges();
        a.addUpdateRange(0, used * a.itemSize);
      }
      g.index.clearUpdateRanges();
      g.index.addUpdateRange(0, n || 3);
    }
    paintSky(renderer, camera);
  };
  scene.onAfterRender = () => {
    for (const o of skins) o.skeleton.ahead = false;
  };
  return {
    // 剛換好地圖：下一格馬上重新找
    fresh() {
      wait = 0;
    },
  };
}
