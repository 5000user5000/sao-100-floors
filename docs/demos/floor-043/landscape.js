import { Batch, T, random, sin, cos, mesh } from './kit.js';
import { tower } from './layout.js';
import { noise, time, vertexShader, underMoon } from './sky.js';

// 迎風面多層沙幕，遠層比近層高。俯視時淡出以露出地貌，
// 人在其中時近處散開，看得見後方的天門。
export function sandFront(g) {
  for (let k = 0; k < 4; k++) {
    const mat = underMoon({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time, layer: { value: k } },
      vertexShader: `varying vec2 coord;\n` + vertexShader.replace('world=', 'coord=uv;world='),
      fragmentShader: `varying vec2 coord;varying vec3 world;uniform float time,layer;
 ${noise}
 void main(){
 float away=length(cameraPosition-world);
 float fade=mix(smoothstep(9.,135.,away),smoothstep(90.,430.,away),smoothstep(1200.,1360.,length(cameraPosition.xz)));
 if(fade<.004)discard;
 vec2 uv=coord;uv.x+=layer*.42-time*.002;
 vec2 st=uv*vec2(11.,3.3);
 float fold=fbm(st+vec2(0.,time*.038));
 float billow=fbm(st*2.5+fold*2.7-vec2(time*.048,0.));
 float depth=fbm(st*5.3+billow*3.5);
 float rise=.22+.46*fold+.27*billow+.14*depth+coord.x*.12;
 float rim=smoothstep(rise-.29,rise+.03,uv.y);
 float k=mix(.24,.9,smoothstep(.28,.84,billow+.2*depth))+.27*rim;
 vec3 c=mix(vec3(.115,.049,.021),vec3(1.,.55,.24),k);
 c=mix(c,vec3(.81,.52,.33),.52*(1.-smoothstep(.14,.52,uv.y)));
 float edge=smoothstep(.0,.17,min(coord.x,1.-coord.x));
 gl_FragColor=vec4(c,(1.-rim)*edge*(.45+.13*layer)*(1.-smoothstep(151.,530.,cameraPosition.y))*fade);
 }`,
    });
    const curtain = mesh(
      g,
      new T.PlaneGeometry(1490, 164 + k * 87),
      mat,
      65,
      47 + k * 42,
      -1333 - k * 132,
    );
    curtain.rotation.y = -0.18;
  }
}
// 鳴汽谷近岸，沿玄武岩台地的一處斷面落下。熔流速度與紋理依沿程距離計算。
export function basaltFall(g, mat) {
  const b = new Batch(),
    rng = random(473),
    column = new T.CylinderGeometry(0.84, 1, 1, 7, 5);
  const basalt = column.attributes.position;
  for (let i = 0; i < basalt.count; i++) {
    const y = basalt.getY(i),
      x = basalt.getX(i),
      z = basalt.getZ(i);
    const scale = 1 + 0.07 * cos(x * 7 + z * 3 + 12 * y);
    basalt.setXYZ(i, x * scale + 0.17 * y, y + 0.047 * x + 0.036 * z, z * scale);
  }
  column.computeVertexNormals();
  for (let k = 0; k < 105; k++) {
    const x = -49 + rng() * 52,
      r = 1067 + rng() * 24;
    const crest = 14 + 1.6 * sin(0.28 * x) + 0.12 * (r - 1067) - Math.max(0, x + 11) * 0.73;
    const h = crest + 2 + rng() * 2.1;
    b.add(
      column,
      mat,
      k % 3 ? 0x3f3130 : 0x625047,
      x,
      h * 0.5 - 3,
      -r,
      1.63 + rng() * 2.83,
      h,
      2 + rng() * 2.67,
      k,
      0.04 * cos(k),
      0.09 * sin(k),
    );
  }
  for (let k = 0; k < 155; k++) {
    const x = -31 + rng() * 42,
      r = 1045 + rng() * 34,
      s = 0.46 + rng() ** 2 * 2.1;
    if (Math.abs(x + 11) < 5.2 && r > 1053) continue;
    b.add(
      column,
      mat,
      0x433535,
      x,
      1.34,
      -r,
      s,
      0.9 + s * 0.73,
      s * 0.91,
      k,
      0.35 * rng(),
      0.28 * cos(k),
    );
  }
  b.finish(g);
  const geo = new T.PlaneGeometry(1, 1, 55, 78),
    p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const t = 0.5 - p.getY(k),
      u = p.getX(k) * 2;
    const spread = 1.24 - 0.45 * sin(t * 3.08) + 1.77 * Math.max(0, t - 0.81);
    const x = -11 + u * 4.41 * spread + 2.63 * t + 0.22 * sin(u * 5.3 + 4 * t);
    const y =
      17.6 -
      16.6 * T.MathUtils.smoothstep(t, 0.19, 0.89) +
      0.39 * sin(13 * u + 3 * t) +
      0.131 * sin(37 * u);
    const r =
      1078 -
      (17 * Math.min(t, 0.35)) / 0.35 -
      4 * t -
      9 * T.MathUtils.smoothstep(t, 0.77, 1) +
      0.27 * cos(16 * u);
    p.setXYZ(k, x, y, -r);
  }
  geo.computeVertexNormals();
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `
 varying vec2 flow;
 void main(){flow=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 flow;uniform float time;
 ${noise}
 void main(){
 float t=flow.y;
 vec2 uv=vec2(flow.x*10.,t*3.7-time*.68);
 float drag=fbm(uv*vec2(.85,.61));
 float pulse=fbm(uv*vec2(2.72,1.63)+.86*drag);
 float crust=fbm(uv*vec2(7.6,4.)+.88*pulse);
 float edge=abs(flow.x-.5)*2.;
 float heat=.49*drag+.38*pulse+.22*crust+.12*sin(3.14*t)-.53*smoothstep(.54,1.04,edge)+.16*exp(-abs(t-.8)*14.);
 vec3 glow=mix(vec3(.046,.021,.019),vec3(1.29,.065,.002),smoothstep(.18,.42,heat));
 glow=mix(glow,vec3(2.17,.54,.015),smoothstep(.41,.73,heat));
 glow+=vec3(.86,.62,.122)*smoothstep(.62,.88,heat);
 gl_FragColor=vec4(glow,1.);
 }`,
  });
  const surface = mesh(g, geo, material);
  surface.userData.thermal = true;
}
