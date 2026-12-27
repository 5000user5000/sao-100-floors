// 繫舟鎮近景。繩索、繩結、樁帽和冰柱併入碼頭原有材質批次。
import * as THREE from 'three';
import { mat4 } from './build.js';
import { rng } from './util.js';

export function lashings(k,side,py,low) {
  const x=side*1.9, rand=rng(290+side), hemp='#bc9a70';
  for(let i=0;i<7;i++){
    const z=99-4.6*i;
    k.cyl('iron',.199,.2,.115,mat4(x,2.29,z),'#576579',9,true);
    for(let j=0;j<3;j++){
      k.add('cloth',new THREE.TorusGeometry(.195,.026,4,low?8:12),
        mat4(x,2.01+j*.046,z,Math.PI*.5,0,.04*side),hemp);
    }
    if(i<6){
      const n=low?6:10;
      let previous=[x,2.06,z];
      for(let j=1;j<=n;j++){
        const t=j/n,next=[x,2.06-1.16*t*(1-t),z-4.6*t];
        k.beam('cloth',previous,next,.034,.034,hemp,5);
        previous=next;
      }
    }
    if(!low){
      // 迎風側長冰柱，僅在木板外緣，保留行走空間。
      for(let j=0;j<5;j++){
        const length=.12+rand()*.31,angle=j*1.31;
        k.cyl('ice',.003,.022+rand()*.018,length,mat4(x+.194*Math.cos(angle),2.37-length/2,z+.194*Math.sin(angle)), '#b7d3de',5);
      }
    }
  }
  for(let i=0;i<72;i++){
    const z=100-i*.42;
    k.cyl('iron',.031,.028,.012,mat4(1.46*side,py+.047,z),'#414351',6);
  }
}

// 一批旗面，旗桿端固定，布角受風；不用每幀更新幾何緩衝。
export function pennants(W,list){
  const positions=[],colors=[],uv=[],indices=[];
  for(const {x,y,z,yaw,color} of list){
    const base=positions.length/3,c=Math.cos(yaw),s=Math.sin(yaw);
    const col=new THREE.Color(color);
    for(let i=0;i<=4;i++){
      const t=i/4;
      for(const side of [-1,1]){
        const dx=side*(1-t)*.235;
        positions.push(x+dx*c,y-.57*t,z-dx*s);
        colors.push(col.r,col.g,col.b);uv.push(side,t);
      }
      if(i<4){
        const a=base+i*2;
        indices.push(a,a+2,a+1);
        if(i<3)indices.push(a+1,a+2,a+3);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.87});
  m.onBeforeCompile=shader=>{
    shader.uniforms.windTime=W.su.uT;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float f=uv.y, p=position.x*.55+position.z*.27-windTime*2.8;
      float gust=.18+.09*sin(p-f*2.)+.038*sin(p*2.4+f*4.);
      transformed.x+=f*f*gust;
      transformed.z+=f*f*(.14+.09*sin(p+f*2.));
      transformed.y+=f*f*gust*.5;
    `);
  };
  const mesh=new THREE.Mesh(g,m);
  mesh.name='碼頭風旗';mesh.receiveShadow=true;
  W.g.add(mesh);
}

// 大旗面與塔尖小旗用的布料：uv.y 存離固定邊多遠，風只推自由的那一頭。給 Kit 的 banner 材質桶用。
export function bannerMaterial(uT){
  const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.9});
  m.onBeforeCompile=s=>{ s.uniforms.uWind=uT;
    s.vertexShader='uniform float uWind;\nvarying vec2 vFab;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      float fq=uv.y,fp=position.x*.42+position.z*.31+position.y*.55-uWind*2.3; objectNormal=normalize(objectNormal+vec3(cos(fp),0.,sin(fp*1.3))*.30*fq);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      vFab=vec2(position.x+position.z,position.y); float gu=.55+.45*sin(uWind*.37+position.x*.03);
      transformed+=vec3(.10*sin(fp)+.05*sin(fp*2.3+1.),.05*sin(fp*1.7)*fq,.16*cos(fp*.9)+.06*sin(fp*2.7))*fq*(.35+.65*fq)*(.6+gu);`);
    s.fragmentShader='varying vec2 vFab;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      { float we=.5+.5*sin(vFab.y*210.),wa=.5+.5*sin(vFab.x*210.); float fd=1.-smoothstep(.006,.02,fwidth(vFab.y)); diffuseColor.rgb*=1.-.16*fd*we*wa; }`); };
  return m;
}
