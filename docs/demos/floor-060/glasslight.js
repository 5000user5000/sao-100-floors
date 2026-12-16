"use strict";
// 將街上可見的發光處與地面深度留在同一視角。窗、門廊燈與水面移出鏡頭時，柔光跟著離開。
// 失去多重取樣支援可用單取樣，深度圖不可用時交還場景原本的直接繪製。
window.makeTerraceLight=function makeTerraceLight(gl,alloc=gl) {
  const vertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
  const common=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform sampler2D paper;
uniform vec2 texel;
`;
  const light=common+`
void main(){
  vec3 sum=vec3(0.);
  for(int x=0;x<4;x++)for(int y=0;y<4;y++){
    vec4 p=texture(paper,uv+(vec2(x,y)-1.5)*texel);
    sum+=p.rgb*(p.a+.085*smoothstep(.91,1.,dot(p.rgb,vec3(.24,.66,.10))));
  }
  outColor=vec4(sum/16.,1.);
}`;
  const diffuse=common+`
void main(){
  vec3 sum=texture(paper,uv).rgb*.196482;
  sum+=(texture(paper,uv+texel*1.41176).rgb+texture(paper,uv-texel*1.41176).rgb)*.296906;
  sum+=(texture(paper,uv+texel*3.29412).rgb+texture(paper,uv-texel*3.29412).rgb)*.094470;
  sum+=(texture(paper,uv+texel*5.17647).rgb+texture(paper,uv-texel*5.17647).rgb)*.010383;
  outColor=vec4(sum,1.);
}`;
  const coat=common+`
uniform sampler2D distanceMap,halo;
uniform vec2 lens,depthTerms,framing;
uniform float dark,rain;
uniform bool filmFrame;
float zAt(vec2 t){
 return depthTerms.y/max(.0001,depthTerms.x-textureLod(distanceMap,t,0.).r);
}
vec3 xyz(vec2 t){
 float z=zAt(t);
 return vec3((2.*t-1.-framing)*z/lens,z);
}
vec3 delta(vec2 stepUV,vec3 pt){
 vec3 a=xyz(uv+stepUV)-pt,b=pt-xyz(uv-stepUV);
 return abs(a.z)<abs(b.z)?a:b;
}
// 由離眼深度回推桌腳、窗框、瓦邊的近距遮蔽。遠處及天際線不跨越物體邊緣。
float contact(vec3 pt){
 if(pt.z>112.)return 0.;
 vec3 dx=delta(vec2(texel.x,0.),pt),dy=delta(vec2(0.,texel.y),pt);
 vec3 N=cross(dy,dx);
 N*=inversesqrt(max(1.e-18,dot(N,N)));
 float metre=2.*texel.y*pt.z/lens.y;
 float radius=clamp(.242+metre*3.,.25,.75);
 float scale=clamp(radius/metre,3.2,62.);
 float ao=0.;
 float angle=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*.82;
 vec2 v=vec2(cos(angle),sin(angle));
 mat2 rotate=mat2(-.73737,.67549,-.67549,-.73737);
 for(int i=0;i<15;i++){
   float u=(float(i)+.58)/15.;
   vec2 offset=round(v*(1.36+u*u*scale))*texel;
   vec3 d=xyz(uv+offset)-pt;
   float r=length(d);
   float f=max(0.,dot(N,d)-.0023-metre*.21)/max(r,.0001);
   ao+=max(0.,f-.075)*(1.-smoothstep(.04*radius,1.18*radius,r));
   v=rotate*v;
 }
 return min(.46,ao*.116)*(1.-smoothstep(67.,118.,pt.z)*.69);
}
void main(){
 vec4 mainColor=texture(paper,uv);
 vec3 p=xyz(uv);
 vec3 c=mainColor.rgb;
 float ao=contact(p)*(1.-mainColor.a);
 c*=1.-ao*vec3(1.07,.99,.87);
 // 讓近暗處略冷，保持海藍色與奶白色，不將玻璃與雲層推成純白。
 float l=dot(c,vec3(.225,.675,.10));
 c=mix(vec3(l),c,1.102-.06*dark);
 c+=vec3(-.018,-.002,.020)*(1.-smoothstep(.08,.65,l))*(1.-dark*.7);
 c+=mix(vec3(.039,.014,-.018),vec3(.025,.008,-.004),dark)*smoothstep(.53,.91,l);
 c+=c*(1.-c)*(c-.46)*.52;
 vec3 bloom=texture(halo,uv).rgb;
 c+=bloom*(.28+.84*dark+.12*rain)*(.87+.42*(1.-c));
 vec2 a=uv*2.-1.;
 c*=1.-.048*dot(a,a)*(.54+.40*dark);
 // 演出停格也沿用完整光線計算，在最後輸出才對齊色階。
 vec3 lit=clamp(c,vec3(.008,.015,.035),vec3(1.));
 outColor=vec4(filmFrame?floor(lit*255.+.5)/255.:lit,1.);
}`;
  const allocated=[], programs=[], buildingStages=[];
  function releaseTargets(){
    for(const [kind,o] of allocated)alloc["delete"+kind](o);
    allocated.length=0;
  }
  function target(kind){
    const obj=alloc["create"+kind]();
    if(!obj)throw Error("畫面暫存不足");
    allocated.push([kind,obj]);return obj;
  }
  function link(frag){
    const program=alloc.createProgram();
    programs.push(program);
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
      const stage=alloc.createShader(type);
      gl.shaderSource(stage,src);gl.compileShader(stage);
      buildingStages.push(stage);
      gl.attachShader(program,stage);
    }
    gl.linkProgram(program);
    return program;
  }
  function resolveProgram(program){
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const entry={program};
    for(const k of ["texel","paper","distanceMap","halo","dark","rain","lens","depthTerms","framing","filmFrame"])
      entry[k]=gl.getUniformLocation(program,k);
    return entry;
  }
  let bright,spread,final,plate,msaa,glints,side,w=0,h=0,u=0,v=0,failed=false;
  let samples=1,linked=false,prepared=null,pendingError;
  const F=gl.FRAMEBUFFER,R=gl.RENDERBUFFER,T=gl.TEXTURE_2D;
  function attach(width,height,withZ,n=0){
    const f=target("Framebuffer");
    gl.bindFramebuffer(F,f);
    function buffer(at,format){
      const depth=at===gl.DEPTH_ATTACHMENT;
      if(n){
        const r=target("Renderbuffer");gl.bindRenderbuffer(R,r);
        gl.renderbufferStorageMultisample(R,n,format,width,height);
        gl.framebufferRenderbuffer(F,at,R,r);return r;
      }
      const t=target("Texture");
      gl.bindTexture(T,t);gl.texStorage2D(T,1,format,width,height);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(T,k,gl.CLAMP_TO_EDGE);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(T,k,depth?gl.NEAREST:gl.LINEAR);
      gl.framebufferTexture2D(F,at,T,t,0);
      return t;
    }
    const color=buffer(gl.COLOR_ATTACHMENT0,gl.RGBA8);
    const depth=withZ?buffer(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24):null;
    if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error("深度畫面不支援");
    return {f,color,depth};
  }
  function reset(){
    gl.bindFramebuffer(F,null);gl.bindRenderbuffer(R,null);
    for(let i=3;i<=5;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,null)}
    gl.activeTexture(gl.TEXTURE0);
  }
  function prepare(ms){
    gl.activeTexture(gl.TEXTURE3);
    plate=attach(w,h,true);
    msaa=ms>1?attach(w,h,true,ms):null;
    glints=attach(u,v,false);side=attach(u,v,false);
    reset();
  }
  function disable(e){
    failed=true;reset();releaseTargets();
    for(const pg of programs)alloc.deleteProgram(pg);
    console.warn("沿用直接繪製",e.message);
  }
  try{prepared=[link(light),link(diffuse),link(coat)]}catch(e){pendingError=e}
  function resolve(){
    if(linked)return;
    linked=true;
    try{
      if(pendingError)throw pendingError;
      for(const stage of buildingStages){
        if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage));
      }
      [bright,spread,final]=prepared.map(resolveProgram);
      samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    }catch(e){disable(e)}
    finally{
      for(const stage of buildingStages)alloc.deleteShader(stage);
      buildingStages.length=0;prepared=null;
    }
  }
  function begin(width,height){
    if(failed)return false;
    if(width!==w||height!==h){
      w=width;h=height;u=Math.ceil(w/4);v=Math.ceil(h/4);
      releaseTargets();
      try{prepare(samples)}catch(e){
        reset();releaseTargets();
        if(gl.isContextLost())return false;
        try{prepare(0)}catch(last){disable(last);return false}
      }
    }
    gl.bindFramebuffer(F,msaa?msaa.f:plate.f);return true;
  }
  const bind=(k,t)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(T,t)};
  function pass(shader,to,texture,dx,dy){
    gl.useProgram(shader.program);
    gl.bindFramebuffer(F,to?to.f:null);
    bind(3,texture);
    gl.uniform1i(shader.paper,3);gl.uniform2f(shader.texel,dx,dy);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function end(x,y,high,dark,wet,scene,shift,filmFrame){
    if(msaa){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msaa.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,plate.f);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    }
    gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,u,v);
    pass(bright,glints,plate.color,1/w,1/h);
    pass(spread,side,glints.color,1.48/u,0);
    pass(spread,glints,side.color,0,1.48/v);
    gl.viewport(0,0,w,h);
    gl.useProgram(final.program);
    bind(4,plate.depth);bind(5,glints.color);
    gl.uniform1i(final.filmFrame,+!!filmFrame);
    gl.uniform1i(final.distanceMap,4);gl.uniform1i(final.halo,5);
    gl.uniform2f(final.depthTerms,high?1.010101:1.00025,high?2.020202:.05);
    gl.uniform2f(final.framing,shift?.[0]??0,shift?.[1]??0);
    gl.uniform2f(final.lens,x,y);gl.uniform1f(final.dark,dark);gl.uniform1f(final.rain,wet);
    pass(final,null,plate.color,1/w,1/h);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(scene);reset();
  }
  // 非透明物已繪完。暫借同一張顏色底片，在玻璃處逐像素依透光比例合成。
  function background(){
    if(!msaa)return false;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msaa.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,plate.f);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(F,msaa.f);
    bind(3,plate.color);gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  return {resolve,begin,end,background,mode:()=>failed?"direct":msaa?"depth-msaa":"depth"};
};
