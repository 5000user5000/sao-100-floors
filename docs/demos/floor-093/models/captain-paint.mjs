// 團長的貼圖：讀進來之前先用純色頂著，讀不到也不會壞；手機縮成一半。
// 圖由 AI 繪圖（OpenAI Codex）依本層的三面圖畫成，再對位、調色、做成可以重複的貼圖。
import * as THREE from 'three';

export const PAINT = {
  low: new URL('../textures/captain/face-low.webp', import.meta.url).href,
  open: new URL('../textures/captain/face-open.webp', import.meta.url).href,
  steel: new URL('../textures/captain/steel.webp', import.meta.url).href,
  cloth: new URL('../textures/captain/cloth.webp', import.meta.url).href,
  ornament: new URL('../textures/captain/ornament.webp', import.meta.url).href, // 紋飾：離線條多遠（tools/captain-tex/ornament.py）
};
// 進庭院之前先等她的圖載好，不然網路慢的時候，她會有好幾秒沒有五官。最久等 most 毫秒；抓不到照樣進去，用純色頂著
const got = new Map();
export const painted = (most = 8000) =>
  Promise.race([
    Promise.all(
      Object.values(PAINT).map(
        url =>
          new Promise(done => {
            if (got.has(url)) return done();
            const im = new Image();
            im.onload = () => done(got.set(url, im));
            im.onerror = done;
            im.src = url;
          }),
      ),
    ),
    new Promise(done => setTimeout(done, most)),
  ]);
// data：存的是數字不是顏色，不要做顏色換算
export function picture(url, { half = false, fill = '#767676', repeat = false, data = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = fill;
  g.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = half ? 4 : 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const show = im => {
    if (t.userData.gone) return;
    const k = half ? 0.5 : 1,
      d = document.createElement('canvas');
    d.width = im.width * k;
    d.height = im.height * k;
    d.getContext('2d').drawImage(im, 0, 0, d.width, d.height);
    // 換了尺寸要整張重傳
    t.dispose();
    t.image = d;
    t.needsUpdate = true;
  };
  if (got.has(url)) show(got.get(url));
  else {
    const im = new Image();
    im.onload = () => show(im);
    im.src = url;
  }
  return t;
}
export const drop = t => {
  t.userData.gone = true;
  t.dispose();
};
