// 風向為花田當地的 X、-R。位相是風速的積分，陣風結束後不會倒播。
export const breeze = { value: 1 },
  flow = { value: 0 };
export const currentGLSL = `
uniform float gardenTime, breeze, flow;
float current(vec2 p){
 float stream=dot(p,vec2(.36,-.19))-flow*1.47;
 float front=.5+.5*sin(stream+.72*sin(.37*p.y+.18*p.x-flow*.39));
 float wake=sin(2.1*stream+.53*sin(.64*p.x-flow));
 float micro=sin(dot(p,vec2(.94,.71))-flow*3.7);
 return min(3.65,breeze)*(.16+.68*front*front+.135*wake+.095*micro);
}
`;

// 每片花海的色帶與風浪。近花、中景花叢和遠坡讀同一組數值，色塊和風才會連成一片。
// 色帶：走向、波長（米）、拉長程度、相位。風浪：走向、波長（米）、力道。
const styles = [
  // 海風藍花：順著海岸的長浪，風最大。
  { band: [0.8, 0.6, 95, 0.35, 1.7], gust: [0.89, -0.456, 46, 1] },
  // 林緣穗花：細長的紫色緞帶，樹林擋去一些風。
  { band: [0.93, -0.37, 38, 0.3, 1.9], gust: [0.89, -0.456, 27, 0.7] },
  // 溪岸白菊：白花間一窪一窪的金色，谷地風緩。
  { band: [0.7, 0.71, 44, 0.95, 3.1], gust: [0.8, -0.6, 60, 0.5] },
  // 暖坡杯花：沿坡一層深橙、一層杏黃。
  { band: [0.16, 0.99, 64, 0.42, 5.2], gust: [0.96, -0.28, 52, 0.85] },
  // 石牆粉英：大片雲朵似的深淺粉色。
  { band: [0.6, -0.8, 78, 0.8, 0.9], gust: [0.89, -0.456, 35, 0.75] },
];
// 陣風每秒約走八米，長浪短浪同速。
const pace = 8;
const turnOf = (length) => (2 * Math.PI) / length;
export const bands = styles.map(({ band: [x, z, length, stretch, phase] }) => [
  x * turnOf(length),
  z * turnOf(length),
  stretch,
  phase,
]);
export const gusts = styles.map(({ gust: [x, z, length, force] }) => [
  x * turnOf(length),
  z * turnOf(length),
  force,
  pace * turnOf(length),
]);
export const vec = (list) => `vec${list.length}(${list.map((v) => v.toFixed(5)).join(',')})`;
// 與著色器裡的 tide 相同，每株花換地塊時算一次，不必每個頂點重算。
export function tide(i, x, z) {
  const { sin, cos } = Math,
    [a, b, stretch, phase] = bands[i];
  const u = x * a + z * b,
    v = (z * a - x * b) * stretch;
  const s = u + 0.9 * sin(v * 1.3 + 0.7) + 0.42 * sin(v * 2.9),
    t = v + 0.9 * sin(u * 0.9 + 2.1) + 0.42 * cos(u * 2.3 + 1);
  return Math.max(-1, Math.min(1, 0.78 * sin(s + phase) + 0.5 * sin(s * 0.53 + t * 0.71 + phase)));
}
export const swellGLSL = `
float tide(vec2 p,vec4 k){
 vec2 q=vec2(dot(p,k.xy),dot(p,vec2(-k.y,k.x))*k.z);
 q+=.9*vec2(sin(q.y*1.3+.7),sin(q.x*.9+2.1))+.42*vec2(sin(q.y*2.9),cos(q.x*2.3+1.));
 return clamp(.78*sin(q.x+k.w)+.5*sin(q.x*.53+q.y*.71+k.w),-1.,1.);
}
float swell(vec2 p,vec4 g){
 float s=dot(p,g.xy)-flow*g.w+.8*sin(p.y*.043+p.x*.021)+.45*sin(dot(p,vec2(-.071,.052)));
 float crest=.5+.5*sin(s);
 return crest*crest*crest*g.z*min(1.5,breeze);
}
`;
