// 四周暗下來、只留中間：第十三劍舉起時（thirteen-fx.mjs）、終末她在天上時（last-arts-fx.mjs）。
// 原本是蓋在遊戲上面的一層網頁元素（#dusk）。手機要用螢幕原本的解析度，每一格多合成一整個畫面；
// 畫在 3D 的最後一層只要遊戲自己的解析度，樣子一樣，介面也照樣在它上面（2026-12-26）。
import * as THREE from 'three';

export function createVignette(root) {
  const uK = { value: 0 },
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { uK },
        vertexShader:
          'varying vec2 vP; void main(){ vP = vec2(position.x, -position.y) * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
        // 橢圓的中心在畫面 50%、44%，半徑是寬的 78%、高的 62%：三成以內全透明，到邊緣最暗
        fragmentShader:
          'uniform float uK; varying vec2 vP; void main(){ float r = length((vP - vec2(.5, .44)) / vec2(.78, .62)); gl_FragColor = vec4(vec3(5., 7., 13.) / 255., .84 * clamp((r - .3) / .7, 0., 1.) * uK); }',
      }),
    );
  Object.assign(mesh, { name: 'vignette', visible: false, frustumCulled: false, renderOrder: 99 });
  root.add(mesh);
  return {
    // 暗幾成：0～1
    set(k) {
      uK.value = k;
      mesh.visible = k > 0;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
