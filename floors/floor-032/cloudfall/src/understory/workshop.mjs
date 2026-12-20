// AI 協助，原版已由層主審閱。石材、泥陶、樹皮和薄菇共用頂色。每一格只提交一個不透明批次。
// 大面上保留淤積的水線，近處依表面方向鋪同一套地底石英噪聲。
import * as T from 'three'
import {noise} from '../relief/surface.mjs'
export const V=(x,y,z)=>new T.Vector3(x,y,z)
export const tau=Math.PI*2
const up=V(0,1,0),right=V(1,0,0)
export function finish(rng){
 const stone=noise(rng(32785))
 const mat=new T.MeshStandardMaterial({roughness:.85,vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
   s.uniforms.bark={value:stone}
   s.vertexShader='attribute float lightness; varying float lumen; varying vec3 p,n;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    p=position;n=normal;lumen=lightness;`)
   s.fragmentShader='uniform sampler2D bark; varying float lumen; varying vec3 p,n;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 a=abs(n);
    vec2 uv=a.y>max(a.x,a.z)?p.xz:(a.x>a.z?p.zy:p.xy);
    float dist=length(cameraPosition-p);
    vec4 base=texture2D(bark,uv*.108);
    vec4 grain=texture2D(bark,uv*.81);
    float wet=clamp((-p.y-164.4)*2.,0.,1.);
    float wood=smoothstep(.024,.145,vColor.r-vColor.b)*(1.-step(.81,lumen));
    float crust=grain.g*.42+base.g*.47+grain.a*.11;
    float moss=smoothstep(.66,.84,base.r*.46+base.g*.36+grain.g*.24)*step(lumen,.5);
    float bump=mix(crust,texture2D(bark,uv.yx*vec2(.34,1.72)).b,wood*.69);
    float knot=texture2D(bark,vec2(uv.x*1.53+base.r*.12,uv.y*.053)).r;
    vec3 amber=diffuseColor.rgb*vec3(.61,.72,.79)*mix(.41,1.21,smoothstep(.18,.67,knot));
    diffuseColor.rgb=mix(diffuseColor.rgb,amber,wood*.89);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.056,.13,.055),moss*.84);
    diffuseColor.rgb*=mix(.31+crust*.62+bump*.84,1.,step(.81,lumen))*(1.-wet*.39);
    totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.84,.59)*(.13+.27/(1.+.044*dist*dist))+lumen);
    `).replace('#include <normal_fragment_maps>',`
    vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
    vec3 sx=cross(dy,normal),sy=cross(normal,dx);
    float det=dot(sx,dx);
    normal=normalize(normal+clamp(sign(det)*.015*(sx*dFdx(bump)+sy*dFdy(bump))/max(1.e-8,abs(det)),-.32,.32)*(1.-smoothstep(8.,62.,dist)));
    roughnessFactor=mix(.92,.39,wet);
   `)
 }
 const halo=new T.ShaderMaterial({
   vertexShader:`attribute vec3 tint; attribute float span; varying vec3 light;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(span*650./max(1.,-v.z),1.,192.);
      light=tint*(1.-smoothstep(60.,141.,-v.z))*smoothstep(.15,1.4,-v.z);
    }`,
   fragmentShader:`varying vec3 light;
    void main(){
     vec2 d=gl_PointCoord*2.-1.;
     gl_FragColor=vec4(light,exp(-dot(d,d)*5.6));
    }`,
   depthWrite:false,transparent:true,blending:T.AdditiveBlending
 })
 const stain=new T.ShaderMaterial({
   vertexShader:`attribute vec4 shade; attribute vec3 footprint; varying vec4 ink; varying vec3 spot;
   void main(){ink=shade;spot=footprint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec4 ink; varying vec3 spot;
   void main(){
     float edge=length(spot.xy);
     float mask=1.-smoothstep(spot.z,.999,edge);
     gl_FragColor=vec4(ink.rgb,ink.a*mask);
   }`,
   side:T.DoubleSide,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
 })
 return {mat,halo,stain,dispose(){stone.dispose();mat.dispose();stain.dispose();halo.dispose()}}
}
const colors=new Map()
export function workshop(surfaces,sample){
 const pos=[],color=[],glow=[],points=[],sizes=[],tints=[],ink=[],shade=[],footprints=[]
 function vertex(a,c,l,v){
    pos.push(a.x,a.y,a.z)
    if(!colors.has(c))colors.set(c,new T.Color(c))
    const k=colors.get(c)
    color.push(k.r*v,k.g*v,k.b*v);glow.push(l)
 }
 function tri(a,b,c,h,l=0,v=1){
   vertex(a,h,l,v);vertex(b,h,l,v);vertex(c,h,l,v)
 }
 function quad(a,b,c,d,h,l=0,v=1){
   tri(a,b,c,h,l,v);tri(c,d,a,h,l,v)
 }
 // 不規則截面的分段枝、柱、碗及蕈褶
 function lathe(chain,sides,h,{lit=0,tilt=false,axisOverride=null,crimp=0,phase=0,ratio=1}={}){
   let rim,dir
   for(let j=0;j<chain.length;j++){
     const [p,r,base,shine]=chain[j],next=[]
     const axis=axisOverride??(tilt?chain[Math.min(chain.length-1,j+1)][0].clone().sub(chain[Math.max(j-1,0)][0]).normalize():up)
     dir=dir|| (Math.abs(axis.x)>.88?up.clone():right.clone())
     const v=axis.clone().cross(dir).normalize()
     dir=v.clone().cross(axis).normalize()
     for(let i=0;i<sides;i++){
       const a=i*tau/sides+phase,rad=r*(1+crimp*(Math.cos(3*a)+.39*Math.sin(5*a+j)))
       next.push(p.clone().addScaledVector(dir,Math.cos(a)*rad).addScaledVector(v,Math.sin(a)*rad*ratio))
     }
     if(rim)for(let i=0;i<sides;i++){
       const k=(i+1)%sides
       quad(rim[i],rim[k],next[k],next[i],base??h,shine??lit,.91+.11*Math.cos(i*3.7+j*.43))
     }
     rim=next
   }
 }
 function rod(a,b,r,h,q=r,n=7,l=0){
   lathe([[a,r],[b,q]],n,h,{tilt:true,lit:l})
 }
 function block(p,w,d,height,h,theta=0,chip=.05,l=0){
   const u=Math.cos(theta),v=Math.sin(theta)
   const rings=[]
   for(const [y,s] of [[0,.96],[height*.91,1],[height,.94]]){
     let pts=[]
     for(let i=0;i<4;i++){
       const x=i===1||i===2?w*.5:-w*.5,z=i>=2?d*.5:-d*.5
       for(const [a,b] of (i%2?[[1,1-chip],[1-chip,1]]:[[1-chip,1],[1,1-chip]])){
         pts.push(V(p.x+(a*x*u-b*z*v)*s,p.y+y,p.z+(a*x*v+b*z*u)*s))
       }
     }
     rings.push(pts)
   }
   for(let i=0;i<8;i++){
     const k=(i+1)%8
     for(let j=1;j<3;j++)quad(rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k],h,l,j===1?.82:1.16)
     tri(rings[2][i],V(p.x,p.y+height,p.z),rings[2][k],h,l)
     tri(rings[0][k],p,rings[0][i],h,l,.6)
   }
 }
 function mist(p,r,c,strength=.27){
   const v=new T.Color(c)
   points.push(p.x,p.y,p.z);sizes.push(r);tints.push(v.r*strength,v.g*strength,v.b*strength)
 }
 // 跟隨洞底三角面。只繪陰影、接觸暖暈、掌印與鞋痕，不改腳點高度。
 function wash(x,z,r,c,alpha,ratio=1,yaw=0,hard=false){
   const rgb=new T.Color(c).convertLinearToSRGB()
   const a=Math.cos(yaw),b=Math.sin(yaw),rad=r*Math.max(1,ratio)
   function mark(px,pz,y){
      ink.push(px,y+.002,pz);shade.push(rgb.r,rgb.g,rgb.b,alpha)
      footprints.push(((px-x)*a+(pz-z)*b)/r,((pz-z)*a-(px-x)*b)/(r*ratio),hard?.78:0)
   }
   for(let u=Math.floor((x-rad)/4)*4;u<x+rad;u+=4)for(let v=Math.floor((z-rad)/4)*4;v<z+rad;v+=4){
      const A=sample(u,v),B=sample(u,v+4),C=sample(u+4,v),D=sample(u+4,v+4)
      if(!A||!B||!C||!D)continue
      mark(u,v,A.y);mark(u,v+4,B.y);mark(u+4,v,C.y)
      mark(u+4,v,C.y);mark(u,v+4,B.y);mark(u+4,v+4,D.y)
   }
 }
 function assemble(){
   const group=new T.Group()
   const attr=(g,name,data,n=3)=>g.setAttribute(name,new T.Float32BufferAttribute(data,n))
   if(pos.length){
     const g=attr(new T.BufferGeometry(),'position',pos)
     attr(g,'color',color);attr(g,'lightness',glow,1);g.computeVertexNormals()
     const m=new T.Mesh(g,surfaces.mat);m.receiveShadow=true;group.add(m)
   }
   if(ink.length){
     const g=attr(new T.BufferGeometry(),'position',ink)
     attr(g,'shade',shade,4);attr(g,'footprint',footprints)
     const m=new T.Mesh(g,surfaces.stain);m.renderOrder=1;group.add(m)
   }
   if(points.length){
     const g=attr(new T.BufferGeometry(),'position',points)
     attr(g,'span',sizes,1);attr(g,'tint',tints)
     const m=new T.Points(g,surfaces.halo);m.renderOrder=2;group.add(m)
   }
   return group
 }
 return {sample,tri,quad,lathe,rod,block,mist,wash,assemble}
}
