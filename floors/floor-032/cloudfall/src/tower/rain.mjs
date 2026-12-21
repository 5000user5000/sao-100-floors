// AI 協作，原版已由層主審閱。集水庭淺水，反射為解析近似，無第二相機或逐幀貼圖。
// 依實體半徑及 16 座石拱，從水面反射線估算柱廊、門扇、天窗及日光。未含動態角色鏡射。
import * as T from 'three'
export function rain(time){
  const m=new T.ShaderMaterial({
    uniforms:{clock:time},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 P;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec3 P;
      uniform float clock;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      vec3 arcade(vec3 W, vec3 d){
        vec2 dir=normalize(d.xz+vec2(.000001));
        float b=dot(dir,W.xz);
        float s=sqrt(max(.0,b*b+28.45*28.45-dot(W.xz,W.xz)))-b;
        vec2 point=W.xz+s*dir;
        float h=s*d.y/max(length(d.xz),.001);
        float a=atan(point.x,point.y);
        float x=abs(fract(a*2.546479+.5)-.5)*11.18;
        float barrel=16.6+5.76*sqrt(max(0.,1.-x*x*.0548));
        float mask=smoothstep(4.,4.47,x)+smoothstep(barrel-.4,barrel+.35,h);
        vec3 sky=mix(vec3(1.42,1.59,1.62),vec3(.38,.72,1.09),smoothstep(.03,.7,d.y));
        vec3 wall=mix(vec3(.06,.092,.091),vec3(.52,.44,.28),smoothstep(2.,4.4,x));
        vec3 c=mix(sky,wall,clamp(mask,0.,1.));
        c=mix(c,vec3(.027,.069,.065),1.-smoothstep(23.6,24.3,length(W.xz+d.xz*24./max(.001,d.y))));
        c=mix(c,sky,1.-smoothstep(9.8,10.4,length(W.xz+d.xz*24./max(.001,d.y))));
        if(h<1.26)c=vec3(.2,.16,.1);
        if(point.y<0.&&abs(point.x)<4.5&&h<9.)c=vec3(.091,.15,.128);
        return c;
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=P.xz;
        float t=clock,r=length(p),d1=length(p-vec2(2.,-4.)),d2=length(p+vec2(4.,2.));
        float W=sin(2.1*p.x+5.1*p.y+.76*t+sin(p.x*2.1))+.38*sin(9.*p.x-6.*p.y-1.1*t);
        vec2 slope=vec2(cos(p.y*4.1+t*.86+W),sin(W+6.12*p.x-4.*p.y+1.3*t))*.015;
        slope+=.008*vec2(sin(9.*p.y-13.*p.x+t),cos(14.*p.x+5.*p.y-t));
        float ripple=sin(d1*16.-t*4.)*exp(-.3*d1)+cos(d2*14.6-t*4.6)*exp(-.44*d2);
        slope+=vec2(ripple*.025);
        vec3 n=normalize(vec3(slope.x,1.,slope.y)),v=normalize(cameraPosition-P);
        vec3 ray=reflect(-v,n);
        vec3 c=arcade(P,ray);
        float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
        vec3 bed=vec3(.054,.28,.293)*(.84+.18*W);
        float spot=1.-smoothstep(5.,10.,length(p-vec2(-2.6,3.7))+.24*W);
        float caustic=pow(max(0.,1.-abs(W+sin(5.46*p.x-2.2*p.y+t*.56))),5.);
        vec3 light=vec3(.64,.69,.51)*spot*(.09+caustic*.35)+vec3(.49,.78,.69)*max(0.,ripple)*.39;
        vec3 color=mix(bed,c,.24+.7*fres)+light;
        float alpha=(.35+.40*fres)*(1.-smoothstep(15.32,15.95,r+W*.15));
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return m
}
