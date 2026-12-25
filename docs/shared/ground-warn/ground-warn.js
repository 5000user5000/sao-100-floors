// 地面攻擊預警：圓形、扇形與直線。three.js 由樓層傳入，不直接匯入。用法見 README.md。
// 著色器改自 00GameDevs-VFX-Library（MIT，Copyright (c) 2026 00GameDevs (@00vchannel)），授權全文見 LICENSE.txt。
import { resolveArea, moveArea, covers, LAND_TIME, CANCEL_TIME } from './ground-warn-core.js';

export { covers, LAND_TIME, CANCEL_TIME };
export const DEFAULT_COLOR = '#ff4030';

const vertexShader = `varying vec2 vPoint;
void main(){vPoint=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const fragmentShader = `uniform float uTime,uProgress,uHalfAngle,uFlow,uOpacity,uFlash;
uniform vec3 uColor,uEdgeColor;
uniform vec2 uLine;
varying vec2 vPoint;
const float PI=3.14159265359;
float rayDistance(vec2 p,vec2 direction){return length(p-direction*clamp(dot(p,direction),0.0,1.0));}
void main(){
  // uLine: half the length and half the width of a line, in units of its strokes; 0 for the round shapes, whose unit is the radius.
  bool line=uLine.x>0.0;
  vec2 p=line?vPoint*uLine:vPoint;
  float aa=max(length(fwidth(p))*.65,.00015);
  // How far a point lies along the way of the filling, and how far the filling has come.
  float along,reached=uProgress,turn=0.0,boundary;
  if(line){
    along=p.x+uLine.x;
    reached=uProgress*uLine.x*2.0;
    boundary=min(uLine.x-abs(p.x),uLine.y-abs(p.y));
  }else{
    float angle=atan(p.y,abs(p.x)+abs(p.y)<.000001?.000001:p.x);
    along=length(p);
    turn=angle*2.0;
    boundary=1.0-along;
    if(uHalfAngle<PI-.00001){
      vec2 ray=vec2(cos(uHalfAngle),sin(uHalfAngle));
      float side=min(rayDistance(p,ray),rayDistance(p,vec2(ray.x,-ray.y)));
      boundary=min(boundary,abs(angle)<=uHalfAngle?side:-side);
    }
  }
  float started=step(.000001,uProgress);
  float filled=(1.0-smoothstep(reached-aa,reached+aa,along))*started;
  float front=(1.0-smoothstep(.006,.020+aa,abs(along-reached)))*started*(1.0-step(.99999,uProgress));
  float wave=pow(.5+.5*sin(along*28.0-turn-uTime*2.6),8.0);
  float coverage=smoothstep(-aa,aa,boundary);
  float edge=1.0-smoothstep(.007,.014+aa,boundary),halo=1.0-smoothstep(.014,.075,boundary);
  float alpha=(.115+.19*filled+.12*halo+wave*(.35+.65*filled)*.018*uFlow+.20*front+.54*edge)*coverage*uOpacity;
  vec3 color=uColor*(.65+.20*filled);
  color=mix(color,uEdgeColor,clamp(.30*halo+.75*edge+.44*front,0.0,1.0));
  color=mix(color,vec3(.055,.018,.023),.22*(1.0-edge)*halo);
  color=mix(color,mix(uEdgeColor,vec3(1.0),.35),uFlash*edge);
  alpha=min(1.0,alpha+uFlash*edge*.18*coverage*uOpacity);
  if(alpha<.001)discard;
  gl_FragColor=vec4(color,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// 一次建立一個，重複使用：同時會有幾個預警就建幾個。
export function createGroundWarn({ THREE, scene, color = DEFAULT_COLOR, lift = .05, overGround = false, calm = false }) {
  const uniforms = {
    uTime: { value: 0 }, uProgress: { value: 0 }, uHalfAngle: { value: Math.PI }, uFlow: { value: calm ? 0 : 1 }, uLine: { value: new THREE.Vector2() },
    uOpacity: { value: 1 }, uFlash: { value: 0 }, uColor: { value: new THREE.Color() }, uEdgeColor: { value: new THREE.Color() },
  };
  // 比範圍大 2%，邊線的反鋸齒才不會被切掉；1 就是 radius，直線則是長與寬的一半。
  const geometry = new THREE.PlaneGeometry(2.04, 2.04).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: !overGround, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ground-warn';
  mesh.renderOrder = 2;
  mesh.visible = false;
  mesh.raycast = () => {};   // 只是標示，樓層用整個場景做點選時不會點到它
  scene.add(mesh);
  let area = null, ending = null, age = 0, gone = false;

  function paint(next) {
    const hsl = {};
    uniforms.uColor.value.set(next).getHSL(hsl);
    uniforms.uEdgeColor.value.setHSL((hsl.h + .045) % 1, hsl.s * .86, Math.min(.68, Math.max(.52, hsl.l)));
  }
  function place() {
    const { x, y, z, facing, radius, length, width } = area, line = radius === undefined, half = line ? length / 2 : 0;
    // 線條粗細和 3 公尺的圓差不多，窄的直線再細一點，中間才看得到填色。
    const unit = line ? 2 * Math.min(3, length, width) : 1;
    uniforms.uLine.value.set(line ? length / unit : 0, line ? width / unit : 0);
    uniforms.uHalfAngle.value = line ? Math.PI : area.halfAngle;
    mesh.position.set(x + Math.sin(facing) * half, y + lift, z + Math.cos(facing) * half);
    mesh.rotation.y = facing - Math.PI / 2;   // 著色器的扇形與直線朝自己的 +x
    mesh.scale.set(line ? half : radius, 1, line ? width / 2 : radius);
  }
  function end(how) {
    if (!area || ending) return;
    ending = how;
    age = 0;
    if (how === 'land') { uniforms.uProgress.value = 1; uniforms.uFlash.value = calm ? 0 : 1; }
  }
  function hide() { area = ending = null; mesh.visible = false; }
  paint(color);

  return {
    mesh,
    get area() { return area; },
    // 正在警告。打中或取消後的淡出不算。
    get active() { return Boolean(area) && !ending; },
    show({ color: next = color, ...where }) {
      if (gone) return;
      area = resolveArea(where);
      ending = null;
      uniforms.uProgress.value = uniforms.uFlash.value = uniforms.uTime.value = 0;
      uniforms.uOpacity.value = 1;
      paint(next);
      place();
      mesh.visible = true;
    },
    // 警告期間跟著怪物移動或改變大小，只給有變的數字。進度不重來；打中或取消後就留在原地。
    follow(next) {
      if (!area || ending) return;
      moveArea(area, next);
      place();
    },
    // 0 剛開始、1 即將打中。由樓層的攻擊計時決定，畫面不會自己提早結束。
    progress(k) { if (area && !ending && Number.isFinite(k)) uniforms.uProgress.value = Math.min(1, Math.max(0, k)); },
    land() { end('land'); },
    cancel() { end('cancel'); },
    hide,
    covers: (x, z) => Boolean(area) && covers(area, x, z),
    update(dt) {
      if (!area || !(dt > 0)) return;
      uniforms.uTime.value = (uniforms.uTime.value + dt) % (Math.PI * 2 / 2.6);
      if (!ending) return;
      age += dt;
      if (age >= (ending === 'land' ? LAND_TIME : CANCEL_TIME)) return hide();
      uniforms.uFlash.value = ending === 'land' && !calm && age < .06 ? 1 - .35 * age / .06 : 0;
      uniforms.uOpacity.value = ending === 'land' ? 1 - Math.max(0, age - .06) / .09 : 1 - age / CANCEL_TIME;
    },
    dispose() {
      if (gone) return;
      gone = true;
      hide();
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
