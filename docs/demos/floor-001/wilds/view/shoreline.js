// 溪和河的水邊：地形四公尺一格，河床和水面交出來的線是一節一節的鋸齒。
// 所以水邊不看高低，看離河心多遠：水面在這條線收掉，線內露出來的地也蓋上同一片水，兩邊接成一條順的彎。
import * as THREE from 'three';

export const SHORE = 3.1; // 離河心多遠是水邊（寬的河先扣掉多出來的寬度）。跟 play/player.js 走不過去的線同一個數字
export const STREAM_TINT = '#33534c';
const tint = new THREE.Color(STREAM_TINT);
const number = value => value.toFixed(4);

// 要先有 noiseMap、skyReflection。p 是 (東, 北)，off 是離河心多遠
export const SHORE_GLSL = /* glsl */ `
float shoreAt(vec2 p) {
  return ${number(SHORE)} + .55 * (texture2D(noiseMap, p / 11.).b - .5) + .28 * (texture2D(noiseMap, p / 3.7).g - .5);
}
// 這裡有多少水：岸線外 0，往裡一點點就滿了。淺的地方透得出底下的碎石
float waterAt(vec2 p, float off) {
  float within = shoreAt(p) - off;
  return smoothstep(-.06, .16, within) * mix(.62, .88, smoothstep(.1, 1.3, within));
}
// 靠岸的水比較平，兩邊的波紋才接得起來
float calmAt(vec2 p, float off) { return smoothstep(.1, 1.5, shoreAt(p) - off); }`;

// 地面用：露出水面、但在岸線裡面的地，畫成水。接在算完光之後
export const FLOODED_GLSL = /* glsl */ `
if (abs(near.b) < 4. && inside > .5) {
  float off = abs(near.b);
  float glancing = pow(1. - abs(normalize(cameraPosition - vec3(p.x, landUp, -p.y)).y), 3.);
  float ripple = (texture2D(noiseMap, p * .08 + clock * vec2(.021, -.034)).b - .5) * calmAt(p, off);
  float reflected = clamp(.05 + .62 * glancing + ripple * .34, 0., .82);
  vec3 body = vec3(${[tint.r, tint.g, tint.b].map(number).join(', ')}) * (.3 + dot(skyReflection, vec3(.5)));
  outgoingLight = mix(outgoingLight, mix(body, skyReflection * 1.05, reflected), waterAt(p, off));
}`;
