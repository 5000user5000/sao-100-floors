// 建築表面：切石、灰泥、上漆木板、瓦片、PBR 貼圖，外加頂面積雪
// 石材、灰泥、瓦片與 stoneCutter 改自 SAO 100 Floors 第 1 層 fabric.js（MIT，SAO 100 Floors Contributors）；木板、PBR 打包與積雪為本層新增
import * as THREE from 'three';
const common = `
  float fabHash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float fabNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f); return mix(mix(fabHash(i),fabHash(i+vec2(1.,0.)),f.x),mix(fabHash(i+vec2(0.,1.)),fabHash(i+vec2(1.)),f.x),f.y);}
  vec3 fabBump(vec3 at,vec3 n,float h){ vec3 sx=dFdx(at),sy=dFdy(at),r1=cross(sy,n),r2=cross(n,sx); float det=dot(sx,r1); return normalize(abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)+1e-9*n); }`;
export const hewnMap = { value: null };
export function setHewn(t) { t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; hewnMap.value = t; }
// 牆面方向用畫面微分算會有極小的抖動，離原點越遠放大越多，遠處石牆會變成雜點：把方向收到整數度
const rock = `
    vec3 sampleStone=textureGrad(hewnMap,stoneUV,dFdx(baseUV),dFdy(baseUV)).rgb; vec3 mineral=sampleStone/vec3(.63,.58,.52); float level=dot(mineral,vec3(.3,.6,.1));
    diffuseColor.rgb*=pow(max(mix(vec3(level),mineral,.45),vec3(.08)),vec3(1.5)); fabRelief=.017*smoothstep(.38,1.28,level)*(1.-smoothstep(.015,.07,fwidth(fab.y)));`;
const patterns = {
  wall: `vec2 baseUV=fab/vec2(4.2*courseW,10.*courseH); vec2 stoneUV=baseUV; stoneUV.x+=.73*fabHash(vec2(floor(stoneUV.y),4.)); ${rock}
    diffuseColor.rgb*=.78+.33*fabNoise(fab*.38)+.12*fabNoise(fab*1.3);`,
  block: `vec2 baseUV=blockUV,stoneUV=baseUV; ${rock}`,
  plaster: `float broad=fabNoise(fab*.55),grain=fabNoise(fab*3.1)*.6+fabNoise(fab*11.)*.4; diffuseColor.rgb*=.88+.15*broad+.10*grain; diffuseColor.rgb*=.86+.14*smoothstep(.15,.6,fabNoise(vec2(fab.x*2.3,fab.y*.22)));
    fabRelief=.011*grain*(1.-smoothstep(.02,.08,fwidth(fab.x)));`,
  // 直向釘板，漆會剝落露出灰木
  boards: `float along=fab.x/courseW,col=floor(along),u=along-col; float px=fwidth(fab.x)/courseW,sharp=1.-smoothstep(.16,.7,px); float tone=fabHash(vec2(col,3.)); float edge=min(u,1.-u); float seam=smoothstep(.02,.07+px,edge);
    float grain=fabNoise(vec2(fab.x*38.,fab.y*1.3+tone*30.))*.6+fabNoise(vec2(fab.x*90.,fab.y*3.+tone*9.))*.4; float wear=smoothstep(.56,.82,fabNoise(vec2(fab.x*3.1+col,fab.y*.55))*.55+grain*.32+fabHash(vec2(col,floor(fab.y*.34)))*.22);
    vec3 bare=vec3(.30,.27,.24)*(.6+.8*grain); diffuseColor.rgb*=mix(1.,.80+.36*tone,.4+.6*sharp)*(.84+.30*grain); diffuseColor.rgb=mix(diffuseColor.rgb,bare,wear*.62); diffuseColor.rgb*=mix(1.,mix(.34,1.,seam),.25+.75*sharp);
    float bat=(1.-smoothstep(.06,.10,abs(u-.02)+0.))+smoothstep(.94,.97,u); fabRelief=(seam*.012+grain*.004+bat*.016)*sharp;`,
  shingle: `float row=floor(fab.y/courseH),v=fab.y/courseH-row; float along=fab.x/courseW+.5*mod(row,2.)+.07*fabHash(vec2(row,5.)),col=floor(along),u=along-col-.5; float lip=.30*(1.-sqrt(max(0.,1.-3.4*u*u)));
    float px=max(fwidth(fab.x)/courseW,fwidth(fab.y)/courseH),sharp=1.-smoothstep(.25,.95,px); float under=smoothstep(lip-.02,lip+.10+px*.5,v),tone=fabHash(vec2(col,row));
    diffuseColor.rgb*=mix(1.,.72+.50*tone,.25+.75*sharp)*(.86+.24*fabNoise(fab*.8)); diffuseColor.rgb*=mix(1.,mix(.40,1.,under)*(1.10-.22*v),sharp); diffuseColor.rgb*=mix(1.,.80,smoothstep(.40,.5,abs(u))*sharp); fabRelief=(under*.03+(1.-v)*.045)*sharp;`
};
export function fabric(kind, { w = 1, h = 1, ...opt } = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0, vertexColors: true, ...opt }), key = `fab-${kind}-${w}-${h}`, stone = kind === 'wall' || kind === 'block'; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = s => {
    if (stone) { s.uniforms.hewnMap = hewnMap; s.fragmentShader = 'uniform sampler2D hewnMap;\n' + s.fragmentShader; }
    if (kind === 'block') { s.vertexShader = 'varying vec2 blockUV;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nblockUV=uv;'); s.fragmentShader = 'varying vec2 blockUV;\n' + s.fragmentShader; }
    s.vertexShader = 'varying vec3 fabAt,fabUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfabAt=(modelMatrix*vec4(position,1.)).xyz; fabUp=mat3(modelMatrix)*normal;');
    s.fragmentShader = `varying vec3 fabAt,fabUp;\nconst float courseW=${w.toFixed(3)},courseH=${h.toFixed(3)};\n${common}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fn=${kind === 'wall' ? 'normalize(cross(dFdx(fabAt),dFdy(fabAt)))' : 'normalize(fabUp)'}; ${kind === 'wall' ? 'if(abs(fn.y)<.2){float an=radians(floor(degrees(atan(fn.z,fn.x))+.5));fn=vec3(cos(an),0.,sin(an));}' : ''} vec3 ft=abs(fn.y)>.96?vec3(1.,0.,0.):normalize(vec3(fn.z,0.,-fn.x)); vec2 fab=vec2(dot(fabAt,ft),dot(fabAt,cross(fn,ft))); float fabRelief=0.; {${patterns[kind]}}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=fabBump(-vViewPosition,normal,fabRelief);');
  }; return mat;
}
// 法線貼圖的藍色通道存粗糙度，一張抵兩張
const NM = THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,1.)').replace('mapN.xy *= normalScale;', 'mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy))); mapN.xy*=normalScale;');
// mean：貼圖的平均線性色。除掉它，顏色就由頂點色決定，貼圖只留紋理
export function pbr(d, n, { macro = .16, k = 1.2, mean = [.2, .2, .2], sat = .35, ...opt } = {}) {
  const mat = new THREE.MeshStandardMaterial({ map: d, normalMap: n, normalScale: new THREE.Vector2(k, k), roughness: 1, metalness: 0, vertexColors: true, ...opt }); mat.customProgramCacheKey = () => 'pbr' + macro + mean + sat; const f = v => v.toFixed(4);
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 pbrAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npbrAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 pbrAt;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec3 tq=texture2D(map,vMapUv).rgb/vec3(${mean.map(f)}); diffuseColor.rgb*=mix(vec3(dot(tq,vec3(.3,.6,.1))),tq,${f(sat)});`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat pm=sin(pbrAt.x*.53+pbrAt.z*.41+pbrAt.y*.7)*cos(pbrAt.z*.47-pbrAt.y*.33+pbrAt.x*.19); diffuseColor.rgb*=1.+pm*${macro.toFixed(2)};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*texture2D(normalMap,vNormalMapUv).b;').replace('#include <normal_fragment_maps>', NM);
  }; return mat;
}
// 頂面積雪：接在任何標準材質後面。from 是離世界 y 多高以上才積雪
export function snowcap(m, noiseTex, amt = 1, { from = null, lo = .50, hi = .80, tread = false } = {}) {
  if (!amt) return m; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m) + 'snow' + amt + from + lo + hi + tread; m.customProgramCacheKey = () => key; const f = v => v.toFixed(2);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uN = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <project_vertex>', 'vec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvWp=(modelMatrix*wp_).xyz; vec3 wn_=objectNormal;\n#ifdef USE_INSTANCING\nwn_=mat3(instanceMatrix)*wn_;\n#endif\nvWn=mat3(modelMatrix)*wn_;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn; uniform sampler2D uN;').replace('#include <alphamap_fragment>', `vec4 nn=texture2D(uN,(vWp.xz+vWp.y*vec2(.71,.43))*.11),nq=texture2D(uN,(vWp.xz+vWp.y*vec2(1.31,.83))*.47); float up_=normalize(vWn).y; float gSn=smoothstep(${f(lo)},${f(hi)},up_+(nn.a-.5)*.7+(nq.a-.5)*.35); gSn=max(gSn,smoothstep(.74,.92,nn.r+.25*up_)*.30)*${f(amt)};
      ${tread ? `// 碼頭中央的靴底磨痕，雪堆在木板邊緣和釘頭旁。
      float walked=abs(vWp.x+.13*sin(.72*vWp.z))+.72*(nn.r-.5)+.39*(nq.a-.5);
      float verge=smoothstep(.65,1.43,walked);
      float powder=smoothstep(.55,.88,nn.a*.62+nq.a*.38);
      gSn*=.045+.9*verge+.33*powder*(1.-verge);
      diffuseColor.rgb*=mix(vec3(.75,.71,.69),vec3(1.),verge);
      ` : ''}
      ${from != null ? `gSn*=smoothstep(${f(from)},${f(from + .6)},vWp.y);` : ''} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.91)*(.90+.16*nn.a),gSn);`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor=mix(roughnessFactor,.92,gSn);\n#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gSn;').replace('#include <clearcoat_normal_fragment_begin>', 'normal=normalize(mix(normal,nonPerturbedNormal,gSn*.75)+(viewMatrix*vec4(nq.a-.5,0.,nn.a-.5,0.)).xyz*gSn*.35);\n#include <clearcoat_normal_fragment_begin>');
  }; return m;
}
export const faceted = g => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
export const turned = (profile, sides) => faceted(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, .001), y)), sides));
export const spireShape = (r, h) => [[r * 1.18, 0], [r * .93, h * .075], [r * .70, h * .22], [r * .44, h * .48], [r * .2, h * .77], [.02, h]];
// 每塊都不一樣的鑿角石：後側埋進牆裡
const faces = [[66, 10, 556, 144], [804, 12, 1214, 144], [475, 167, 975, 265], [124, 294, 599, 405], [647, 293, 1055, 408], [245, 435, 664, 522], [30, 551, 516, 655], [180, 678, 639, 775], [748, 801, 1212, 892], [216, 922, 567, 1010], [688, 1042, 1170, 1126]];
export function stoneCutter(seed) {
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  return (w, h, d) => { const b = Math.min(w, h, d) * (.055 + .08 * random()), x = w / 2 - b, y = h / 2 - b, chip = () => Math.min(x, y) * (.05 + .48 * random() ** 2); const c = [[-x + chip(), -y], [x - chip(), -y], [x, -y + chip()], [x, y - chip()], [x - chip(), y], [-x + chip(), y], [-x, y - chip()], [-x, -y + chip()]];
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(c.map(([a, e]) => new THREE.Vector2(a, e))), { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 1 }).translate(0, 0, b - d / 2); const { position: p, uv, normal: n } = geo.attributes, [l, t, r, m] = faces[Math.floor(random() * faces.length)], slope = (random() - .5) * .08, lean = (random() - .5) * .09;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), e = p.getY(i), z = p.getZ(i), u = Math.abs(n.getX(i)) > .7 ? z / d : a / w, v = Math.abs(n.getY(i)) > .7 ? z / d : e / h; uv.setXY(i, (l + (r - l) * (.5 + u)) / 1254, 1 - (t + (m - t) * (.5 - v)) / 1254); p.setXYZ(i, a + lean * e, e + slope * a, z + lean * a); } geo.computeVertexNormals(); return geo; };
}
