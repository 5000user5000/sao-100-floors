// `?photo=xmas`: a still-picture mode for the year-end poster. It never runs in normal play.
// Highest quality, softer and finer shadows, warm lights around the fir, steady snow, no interface,
// and window.__photo to stand the hero and the camera (used by the headless capture script).
import * as T from 'three';
import { fir } from './xmas-data.js';

export const photoMode = params => params.get('photo') === 'xmas' ? 'xmas' : null;

export function setupPhoto({renderer, scene, sun, clock, camera}) {
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.shadow.mapSize.setScalar(4096);
  sun.shadow.radius = 4;
  sun.shadow.bias = -.0004;
  sun.shadow.map?.dispose(); sun.shadow.map = null;
  // Christmas Eve, nine at night in Aincrad's clock (JST).
  clock.setMs(Date.UTC(2026,11,24,12,0));
  const style = document.createElement('style');
  style.textContent = 'body > *:not(canvas){display:none!important}';
  document.head.append(style);
  // Warm string lights on the fir: a ring of small point lights at three heights, plus one low fill toward the plaza.
  const [fx,fy] = fir.center, base = new T.Vector3(fx,0,-fy), lights = new T.Group();
  const rings = [[1.6,2.1,4],[3.6,1.5,3],[5.6,.9,3]];
  for (const [h,r,n] of rings) for (let i = 0; i < n; i++) {
    const a = i/n*Math.PI*2+h, l = new T.PointLight(i%2 ? 0xffb35c : 0xffd08a,3.2,7,1.6);
    l.position.set(Math.cos(a)*r,h,Math.sin(a)*r); lights.add(l);
  }
  const fill = new T.PointLight(0xffa04a,14,16,1.4); fill.position.set(-3,2.2,2.5); lights.add(fill);
  scene.add(lights);
  let shot = null;
  const api = {
    lights,
    base,
    // Camera: position and look target in world space (null hands it back to the follow camera).
    frame(pos, look, fov) { shot = pos ? {pos:new T.Vector3(...pos),look:new T.Vector3(...look),fov} : null; },
    hours(h) { clock.setHours(h); },
  };
  window.__photo = api;
  return {
    // Ground y of the plaza is resolved by main.js; this only re-aims the camera before the picture is drawn.
    aim() {
      if (!shot) return;
      camera.position.copy(shot.pos); camera.lookAt(shot.look);
      if (shot.fov && camera.fov !== shot.fov) { camera.fov = shot.fov; camera.updateProjectionMatrix(); }
    },
    api,
  };
}
