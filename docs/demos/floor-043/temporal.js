import { T } from './kit.js';

// 時間抗鋸齒。每幀把取樣點挪動不到一個像素，再按鏡頭的移動把前幾幀對齊、疊起來。
// 主畫面因此不必每個像素取四次樣，省下的時間約佔整幀的一半。
// 鏡頭停下以後繼續疊，十幾幀後每個像素等於取了十幾次樣，比多重取樣更細。
// 主畫面以較低解析度繪製時，也由這裡補回完整的解析度。
const REST = 14;
const halton = (i, b) => {
  let f = 1,
    r = 0;
  for (; i > 0; i = Math.floor(i / b)) r += (f /= b) * (i % b);
  return r;
};
const offsets = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

export function temporal(renderer) {
  const make = () =>
    new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  let [past, next] = [make(), make()];
  const stage = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    uniforms = {
      fresh: { value: null },
      surface: { value: null },
      history: { value: null },
      grain: { value: new T.Vector2() },
      cell: { value: new T.Vector2() },
      nudge: { value: new T.Vector2() },
      rewind: { value: new T.Matrix4() },
      still: { value: 0 },
      blank: { value: 1 },
    };
  const vertexShader = 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const resolve = new T.ShaderMaterial({
    name: 'temporal',
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader,
    fragmentShader: `uniform highp sampler2D fresh,surface,history;uniform vec2 grain,cell,nudge;uniform mat4 rewind;uniform float still,blank;
 varying vec2 p;
 vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
 vec3 toRGB(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
 // 五次取樣的銳利內插。前一幀反覆搬移也不會越來越糊。
 vec3 recall(vec2 uv){
   vec2 at=uv/cell,mid=floor(at-.5)+.5,f=at-mid;
   vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),w=b+c;
   vec2 lo=(mid-1.)*cell,on=(mid+c/w)*cell,hi=(mid+2.)*cell;
   vec4 s=vec4(texture2D(history,vec2(on.x,lo.y)).rgb,1.)*w.x*a.y+vec4(texture2D(history,vec2(lo.x,on.y)).rgb,1.)*a.x*w.y
     +vec4(texture2D(history,on).rgb,1.)*w.x*w.y+vec4(texture2D(history,vec2(hi.x,on.y)).rgb,1.)*d.x*w.y+vec4(texture2D(history,vec2(on.x,hi.y)).rgb,1.)*w.x*d.y;
   return max(s.rgb/s.a,vec3(0.));
 }
 void main(){
   vec2 at=p/grain+nudge,base=floor(at);
   ivec2 far=textureSize(fresh,0)-1,home=ivec2(base);
   vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.);float total=0.,near=1.,peak=0.;ivec2 front=home;
   for(int i=0;i<9;i++){
     ivec2 o=ivec2(i%3-1,i/3-1),q=clamp(home+o,ivec2(0),far);
     vec3 c=toY(texelFetch(fresh,q,0).rgb);
     vec2 d=vec2(home+o)+.5-at;
     float w=exp(-2.3*dot(d,d));
     sum+=c*w;total+=w;peak=max(peak,w);
     m1+=c;m2+=c*c;
     // 輪廓跟著最靠前的表面移動，邊緣才不會拖尾。
     float z=texelFetch(surface,q,0).r;
     if(z<near){near=z;front=q;}
   }
   vec3 now=sum/total;
   if(blank>.5){gl_FragColor=vec4(toRGB(now),1.);return;}
   vec4 was=rewind*vec4((vec2(front)+.5)*grain*2.-1.,near*2.-1.,1.);
   vec4 here=vec4((vec2(front)+.5-nudge)*grain,0.,0.);
   vec2 shift=was.xy/was.w*.5+.5-here.xy,uv=p+shift;
   if(was.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(toRGB(now),1.);return;}
   m1/=9.;
   vec3 spread=sqrt(max(m2/9.-m1*m1,vec3(0.)))*mix(1.1,2.6,still)+.002;
   vec3 old=toY(recall(uv)),off=old-m1;
   // 舊畫面偏離附近顏色太多，多半是被擋住或動過，拉回合理的範圍。
   vec3 unit=abs(off/spread);float over=max(unit.x,max(unit.y,unit.z));
   if(over>1.)old=m1+off/over;
   float rate=mix(.1,.065,still)*clamp(peak*1.15,.25,1.);
   rate=mix(rate,.24,smoothstep(1.2,4.,over)*(1.-still*.7));
   // 按亮度加權，細小的反光點不會一閃一閃。
   float wn=rate/(1.+now.x),wo=(1.-rate)/(1.+old.x);
   vec3 col=toRGB((now*wn+old*wo)/(wn+wo));
   gl_FragColor=vec4(any(isnan(col))?toRGB(now):col,1.);
 }`,
  });
  const show = new T.ShaderMaterial({
    name: 'present',
    uniforms: { history: { value: null }, cell: uniforms.cell, crisp: { value: 0.16 } },
    depthTest: false,
    depthWrite: false,
    vertexShader,
    // 疊過的畫面略軟，送上螢幕前補一點銳利度。
    fragmentShader: `uniform sampler2D history;uniform vec2 cell;uniform float crisp;varying vec2 p;
 void main(){
   vec3 c=texture2D(history,p).rgb,a=texture2D(history,p+vec2(cell.x,0.)).rgb,b=texture2D(history,p-vec2(cell.x,0.)).rgb,
     d=texture2D(history,p+vec2(0.,cell.y)).rgb,e=texture2D(history,p-vec2(0.,cell.y)).rgb;
   vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
   vec3 s=c+(4.*c-a-b-d-e)*crisp;
   float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   gl_FragColor=vec4(clamp(s,lo,hi)+n/255.,1.);
 }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), resolve);
  quad.frustumCulled = false;
  stage.add(quad);
  const before = new T.Matrix4(),
    steady = new T.Matrix4(),
    now = new T.Matrix4(),
    plain = new T.Matrix4();
  let turn = 0,
    calm = 0,
    known = false,
    shift = [0, 0];
  return {
    // 已經疊夠，可以停止重畫。
    get rested() {
      return calm >= REST;
    },
    get frames() {
      return calm;
    },
    // 場景換過，舊畫面不能再用。
    forget() {
      known = false;
      calm = 0;
    },
    // 畫面內容有變，重新開始疊。舊畫面仍可參考。
    wake() {
      calm = 0;
    },
    aim(camera, w, h, jitter = true) {
      plain.copy(camera.projectionMatrix);
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      shift = jitter ? offsets[turn++ % offsets.length] : [0, 0];
      camera.projectionMatrix.elements[8] -= (2 * shift[0]) / w;
      camera.projectionMatrix.elements[9] -= (2 * shift[1]) / h;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    },
    straighten(camera) {
      camera.projectionMatrix.copy(plain);
      camera.projectionMatrixInverse.copy(plain).invert();
    },
    // 在 straighten 之前呼叫，這時鏡頭還帶著偏移。
    blend(camera, picture, depth, w, h, W, H) {
      if (next.width !== W || next.height !== H) {
        past.setSize(W, H);
        next.setSize(W, H);
        known = false;
      }
      calm = known && steady.equals(now) ? calm + 1 : 0;
      steady.copy(now);
      uniforms.still.value = calm > 0 ? 1 : 0;
      uniforms.blank.value = known ? 0 : 1;
      uniforms.fresh.value = picture;
      uniforms.surface.value = depth;
      uniforms.history.value = past.texture;
      uniforms.grain.value.set(1 / w, 1 / h);
      uniforms.cell.value.set(1 / W, 1 / H);
      uniforms.nudge.value.fromArray(shift);
      uniforms.rewind.value.copy(before).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      before.copy(now);
      known = true;
      quad.material = resolve;
      renderer.setRenderTarget(next);
      renderer.render(stage, lens);
      [past, next] = [next, past];
    },
    get texture() {
      return past.texture;
    },
    present() {
      show.uniforms.history.value = past.texture;
      quad.material = show;
      renderer.render(stage, lens);
    },
    each: (run) =>
      [resolve, show].map((m) => {
        quad.material = m;
        return run(stage, lens, m === show);
      }),
  };
}
