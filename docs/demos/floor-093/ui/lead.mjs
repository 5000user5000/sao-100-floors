// 往哪裡閃的箭頭，標在玩家身旁：團長的落櫻斬（boss/hud.mjs）與艾芮的三劍（quest/gate.mjs）共用同一組。
import * as THREE from 'three';
const V = new THREE.Vector3();
let one = null;
export function leadOf({ t, camera }) {
  if (one) return one;
  const box = document.createElement('div');
  box.id = 'lead';
  box.hidden = true;
  box.innerHTML = '<b class="left"></b><b class="right"></b><b class="back"></b><span></span>';
  document.querySelector('#hud').append(box);
  let said = '';
  return (one = {
    hide() {
      if (!box.hidden) box.hidden = true;
    },
    // way：可以往哪幾邊閃，順序同規則的 SAFE；y：玩家腳下的地面多高
    show(p, way, y = 0) {
      if (box.hidden) box.hidden = false;
      for (const e of box.querySelectorAll('b')) e.hidden = !way.includes(e.className);
      const s = t('lead.' + (way.length > 1 ? 'both' : way[0]));
      if (s !== said) box.lastChild.textContent = said = s;
      V.set(p.x, y + 1.1, p.z).project(camera);
      box.style.transform = `translate(${((V.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-V.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
    },
  });
}
