import * as THREE from 'three';
import { lessons, highlight } from './palette.js?v=2';

// 光軌、折光碎片與腳下波紋共用一條時間軸。只建一次幾何，閒置時整組隱藏。
export function skillLight(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const uniforms = {
    tint:{value:new THREE.Color()}, age:{value:0}, tilt:{value:0}, quiet:{value:0}
  };
  const common = `
    uniform float age, tilt, quiet;
    uniform vec3 tint;
    varying vec2 st;
    varying float lightness;
    vec3 arc(float x,float side) {
      float s = sin((x-.5)*3.62);
      float c = cos((x-.5)*3.62);
      float upright = sin(tilt);
      float radius = 2.24 - .82*upright;
      float stretch = s*radius;
      return vec3(stretch*cos(tilt) - upright*(.29+.32*c) + side*upright,
          1.03 + upright*(.42*upright-stretch) + side*cos(tilt) + .065*c,
          .09 + c*1.58 + side*.55);
    }
  `;
  function layer(geo, vertex, fragment, points=false) {
    const mat = new THREE.ShaderMaterial({
      uniforms, transparent:true, side:THREE.DoubleSide, depthWrite:false,
      vertexShader:common+vertex, fragmentShader:common+`
        void main(){
          vec4 pixel;
          ${fragment}
          gl_FragColor=pixel;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    mat.forceSinglePass=true;
    const mesh=points ? new THREE.Points(geo,mat) : new THREE.Mesh(geo,mat);
    mesh.frustumCulled=false;
    mesh.renderOrder=30+group.children.length;
    group.add(mesh);
    return mesh;
  }
  const ripple=layer(new THREE.PlaneGeometry(2,2),`
    void main(){
      st=uv*2.-1.;
      float r=.64+1.25*(1.-pow(1.-min(age,1.),3.));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(st.x*r,.065,st.y*r,1.);
    }`,`
      float r=length(st);
      float a=atan(st.y,st.x);
      float ticks=smoothstep(.92,.985,cos(36.*a))*smoothstep(.84,.93,r);
      float halo=exp(-abs(r-.95)*110.)+.45*exp(-abs(r-.78)*90.);
      pixel=vec4(tint*1.35,(halo+ticks*.58)*(1.-smoothstep(.12,.76,age))*(1.-smoothstep(.96,1.,r)));
    `);
  layer(new THREE.PlaneGeometry(1,1,96,1),`
    void main(){
      st=uv;
      float spread=sin(uv.x*3.141593);
      float w=(uv.y-.5)*(.12+.76*spread);
      vec3 pos=arc(uv.x,w);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,`
      float tip=mix(smoothstep(.012,.355,age),1.,quiet);
      float u=st.x;
      float d=st.y-.5;
      float x=abs(d);
      float body=smoothstep(-.01,.055,tip-u)*(1.-smoothstep(.36,.77,age-.18*u));
      float fade=smoothstep(0.,.095,u)*(1.-smoothstep(.91,1.,u));
      float line=exp(-x*19.);
      float bank=exp(-abs(d-.25+.08*sin(u*8.))*64.)+.72*exp(-abs(d+.25)*80.);
      float flare=exp(-abs(tip-u-.04)*22.-x*6.);
      float glow=exp(-x*6.);
      float energy=line+bank*.7+flare;
      vec3 color=mix(tint*.39,tint*1.34,glow)+vec3(1.23)*energy;
      pixel=vec4(color,clamp(energy*1.8+glow*.91,0.,1.)*body*fade*(1.-.43*quiet));
    `);
  const dust=new THREE.BufferGeometry();
  const seeds=new Float32Array(73*3);
  for (let i=0;i<seeds.length;i++) seeds[i]=(i*.618033989+Math.sin(i*24.63)*.19+1)%1;
  seeds[0]=-1;
  dust.setAttribute('position',new THREE.BufferAttribute(seeds,3));
  const fragments=layer(dust,`
    void main(){
      float u=position.x;
      if (u<0.) {
        st=vec2(-1.);
        float head=smoothstep(.012,.355,age);
        vec4 eye=modelViewMatrix*vec4(arc(.04+.9*head,0.),1.);
        lightness=smoothstep(0.,.12,age)*(1.-smoothstep(.34,.55,age));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(620./max(1.,-eye.z),1.,124.);
        return;
      }
      float t=max(0.,age-.04-.27*u);
      vec3 pos=arc(u,0.)+vec3((position.y-.5)*2.3,position.z*2.5-.65-1.8*t,position.y*1.8)*t;
      lightness=smoothstep(0.,.065,t)*(1.-smoothstep(.16,.6,t));
      st=position.yz;
      vec4 view=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp((32.+62.*position.y)*lightness/max(1.,-view.z),1.,18.);
    }`,`
      vec2 p=gl_PointCoord-.5;
      float a=st.x*6.28+age*4.;
      p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
      float m=abs(p.x)*2.6+abs(p.y);
      if(st.x>.78) m=sqrt(abs(p.x*p.y))*4.+length(p)*.7;
      pixel=vec4(mix(tint,vec3(1.),st.y),lightness*(1.-smoothstep(.26,.5,m)));
      if (st.x<0.) {
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float ray=exp(-70.*q.x-4.*q.y)+exp(-92.*q.y-2.9*q.x);
        float core=exp(-length(q)*9.);
        pixel=vec4(tint+vec3(.95*core),clamp((ray+core)*1.6,0.,1.)*lightness);
      }
    `,true);

  let elapsed=0;
  let locked=false;
  let lastStep=-1, bar;
  function busy(value,progress=0) {
    const step=Math.round(100*Math.min(1,Math.max(0,progress)));
    if (locked===value && (!value || step===lastStep)) return;
    bar ||= document.getElementById('skill-bar');
    if (!bar) return;
    if (locked!==value) bar.classList.toggle('busy',value);
    locked=value;
    lastStep=step;
    if (value) bar.style.setProperty('--ready',step+'%');
  }
  function clear() {
    if (group.visible) highlight(null);
    group.visible=false;
  }
  function start(id,p,still) {
    elapsed=0;
    uniforms.age.value=0;
    uniforms.tilt.value=-lessons[id][2]*Math.PI/180;
    uniforms.tint.value.set(lessons[id][5]);
    uniforms.quiet.value=still ? 1 : 0;
    ripple.visible=fragments.visible=!still;
    group.position.set(p.x,p.y||0,p.z);
    group.rotation.y=p.yaw;
    group.visible=true;
    highlight(id);
  }
  function update(dt,p) {
    if (!group.visible) return;
    elapsed+=dt;
    if (elapsed>=.86) return clear();
    if (elapsed<.45) group.position.set(p.x,p.y||0,p.z);
    uniforms.age.value=elapsed/.86;
  }
  return { start,update,clear,busy, get active(){return group.visible;}, get age(){return elapsed;} };
}
