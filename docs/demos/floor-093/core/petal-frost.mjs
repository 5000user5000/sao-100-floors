// 花瓣結霜：把飄著的花瓣從淡粉換成藍白。並木道越靠近庭門越冷（core/walk-zone.mjs），眠櫻庭則是巨櫻的花一直結著霜（boss/court.mjs）。
// 正式 Demo 的著色器只動花瓣本色那一句，光與霧照舊
const COLOR = 'mix(vec3(.24, .36, .72), vec3(.62, .80, 1.05), vTint)';

// own：繞著團長的那一群不換色。那是從她翼上掉下來的，一直是淡粉；落櫻斬也靠它讀劍，藍白的花瓣上看不清楚縫邊的青光
export function frostPetals(mesh, { own = false } = {}) {
  const m = mesh.material,
    uFrost = { value: 0 };
  const swap = (key, from, to) => {
    if (!m[key].includes(from)) throw new Error(`花瓣的著色器改過了，core/petal-frost.mjs 找不到：${from}`);
    m[key] = m[key].replace(from, to);
  };
  m.uniforms.uFrost = uFrost;
  swap('fragmentShader', 'uniform float uFog,', `uniform float uFrost, uFog,`);
  swap('fragmentShader', 'float key =', `base = mix(base, ${COLOR}, uFrost${own ? ' * vCold' : ''}); float key =`);
  if (own) {
    swap('vertexShader', 'varying float vEdge, vTint;', 'varying float vEdge, vTint, vCold;');
    swap('vertexShader', 'vTint = aB.y;', 'vTint = aB.y; vCold = near ? 0. : 1.;');
    swap('fragmentShader', 'varying float vEdge, vTint;', 'varying float vEdge, vTint, vCold;');
  }
  m.needsUpdate = true;
  return uFrost;
}
