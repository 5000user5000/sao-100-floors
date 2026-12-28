// 踩雪與冰面刻痕。固定容量、共用一張幾何，不更動承重貼圖或碰撞。
// 以四角高度貼地。混色保留場景 alpha 給冰面反射使用。
import * as THREE from 'three';
export class Tracks {
  constructor(world) {
    const count = world.q.low ? 28 : 56;
    const plane = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index;
    geo.setAttribute('position', plane.attributes.position);
    geo.setAttribute('uv', plane.attributes.uv);
    this.stamp = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.heights = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.type = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    geo.setAttribute('stamp', this.stamp);
    geo.setAttribute('ground', this.heights);
    geo.setAttribute('kind', this.type);
    geo.instanceCount = 0;
    this.cursor = 0;
    this.time = world.su.uT;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { clock: this.time },
      vertexShader: `
        attribute vec4 stamp,ground;
        attribute float kind;
        uniform float clock;
        varying vec2 st;
        varying float wet,fade;
        void main(){
          st=uv; wet=abs(kind);
          if(kind<0.)st.x=1.-st.x;
          float age=clock-stamp.w;
          fade=1.-smoothstep(3.,mix(14.,6.,wet),age);
          float c=cos(stamp.z),s=sin(stamp.z);
          vec2 at=stamp.xy+mat2(c,-s,s,c)*vec2(position.x*.22,-position.y*.40);
          float y=mix(mix(ground.x,ground.y,uv.x),mix(ground.z,ground.w,uv.x),uv.y);
          vec4 v=viewMatrix*vec4(at.x,y+.009,at.y,1.);
          fade*=1.-smoothstep(8.,24.,-v.z);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader: `
        varying vec2 st;
        varying float wet,fade;
        float sole(vec2 p){ float toe=length((p-vec2(.017,-.146))*vec2(2.86,3.65)),heel=length((p-vec2(-.03,.28))*vec2(3.7,6.7)); return 1.-smoothstep(.62,1.02,min(toe,heel)); }
        void main(){
          vec2 p=st-.5; float s0=sole(p),lit=sole(p+vec2(.05,.028))-sole(p-vec2(.05,.028));
          float tread=.5+.5*sin((p.y+.18*abs(p.x))*62.);
          // 凹進去的底部偏暗偏藍，背光邊再暗一點，受光邊亮一點
          vec3 col=mix(vec3(.17,.20,.29),vec3(.90,.94,1.),smoothstep(.0,.5,lit));
          float a=s0*(.58+.10*tread)*(1.-.8*smoothstep(.0,.5,lit))+.16*smoothstep(.05,.6,lit)+.30*smoothstep(.05,.6,-lit);
          if(wet>.5) {
            float smear=(1.-smoothstep(.02,.16,abs(p.x-.05*sin(p.y*5.))))*(1.-smoothstep(.10,.5,abs(p.y)));
            col=vec3(.74,.88,.95); a=.20*smear*(.55+.45*tread)+.10*s0;
          }
          gl_FragColor=vec4(col,a*fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const mesh=this.mesh=new THREE.Mesh(geo,mat);
    mesh.name='f029-tracks';mesh.frustumCulled=false;mesh.visible=false;
    world.g.add(mesh);
  }
  put(env,x,z,a,side,ice) {
    const c=Math.cos(a), s=Math.sin(a);
    const h=(u,v)=>env.floorY(x+c*u+s*v,z-s*u+c*v);
    const l=h(-.11,.2),r=h(.11,.2),b=h(-.11,-.2),d=h(.11,-.2);
    if(Math.max(l,r,b,d)-Math.min(l,r,b,d)>.16) return;
    const i=this.cursor;
    this.stamp.setXYZW(i,x,z,a,this.time.value);
    this.heights.setXYZW(i,l,r,b,d);
    this.type.setX(i,(side?-1:1)*(ice?1:.01));
    this.stamp.needsUpdate=this.heights.needsUpdate=this.type.needsUpdate=true;
    this.cursor=(i+1)%this.stamp.count;
    this.mesh.geometry.instanceCount=Math.min(this.stamp.count,this.mesh.geometry.instanceCount+1);
    this.until=this.time.value+14;
    this.mesh.visible=true;
  }
  update(){if(this.time.value>=this.until)this.mesh.visible=false;}
}
