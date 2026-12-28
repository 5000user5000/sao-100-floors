// Floor 049 · grain on the mill terraces. ai_assisted: true · human_reviewed: false
import {mill,wheatBeds,contour,inField,pathWear} from '../render/wilds.js';
import {randomStream} from '../render/ravine.js';

// Draw a tuft once. Awns and kernels remain readable at walking distance.
function ears(T){
  const canvas=document.createElement('canvas'), rand=randomStream(49580);
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  const stroke=(x,y,u,v,c,w)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  for(let j=0;j<28;j++){
    ctx.save();
    ctx.translate(48+rand()*416,514);
    ctx.rotate((rand()-.5)*.19);
    const length=300+rand()*95;
    const gold=['#ffc445','#e99720','#ffdb68','#fdb836'][j%4];
    const stem=ctx.createLinearGradient(0,0,0,-length);
    stem.addColorStop(0,'#813b0e');stem.addColorStop(.64,'#d78513');stem.addColorStop(1,gold);
    stroke(0,0,0,-length,stem,4.5);
    for(const side of [-1,1]){
      const y=-70-rand()*150;
      ctx.beginPath();ctx.moveTo(0,y);
      ctx.quadraticCurveTo(16*side,y-86,61*side,y-112);
      ctx.quadraticCurveTo(23*side,y-107,0,y-34);
      ctx.fillStyle=stem;ctx.fill();
    }
    ctx.translate(0,-length);
    ctx.rotate((rand()-.5)*.32);
    for(let i=0;i<11;i++){
      const sign=i%2?1:-1, y=6-i*5;
      stroke(5*sign,y,15*sign,y-38,gold,1.45);
      ctx.beginPath();ctx.ellipse(4*sign,y,4.5,9,sign*.55,0,2*Math.PI);
      ctx.fillStyle=i<3?'#d98214':gold;ctx.fill();
      stroke(4*sign,y,7*sign,y-6,'#fff0a3',2);
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function buildWheat(T,terrain,part){
  const ground=terrain.userData.apronY, rand=randomStream(491752);
  const {x:mx,z:mz}=mill;
  const clock={value:0};
  const materials=[];
  function wind(material,tuft){
    materials.push(material);
    material.customProgramCacheKey=()=>tuft?'049-wheat-stems':'049-wheat-bed';
    material.onBeforeCompile=sh=>{
      sh.uniforms.fieldTime=clock;
      sh.vertexShader='uniform float fieldTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float gust=sin(position.x*.52+position.z*.29-fieldTime*1.68)
          +.44*sin(position.z*.97-position.x*.21-fieldTime*2.04);
        float lift=${tuft?'uv.y*uv.y':'0.14'};
        transformed.x+=.14*lift*gust;
        transformed.z+=.055*lift*gust;
        transformed.y+=.052*lift*gust;
        vColor.rgb*=1.+.14*gust;
      `);
      if(!tuft){
        sh.vertexShader='varying vec2 fieldUV;\n'+sh.vertexShader.replace('#include <project_vertex>',`
          fieldUV=position.xz;
          float farBed=smoothstep(21.,65.,distance(cameraPosition,position));
          transformed.y+=.76*farBed*color.g;
          vColor.rgb*=.28+farBed*.94;
          #include <project_vertex>
        `);
        sh.fragmentShader='varying vec2 fieldUV;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 cell=floor(fieldUV*vec2(13.,7.));
          float kernels=fract(sin(dot(cell,vec2(34.17,47.13)))*4517.23);
          float row=fieldUV.y-4.9*sin((fieldUV.x-808.)*.061+1.12);
          float furrow=pow(.5+.5*cos(row*5.3),6.);
          diffuseColor.rgb*=.77+pow(kernels,3.)*.91-.22*furrow;
        `);
      }
      if(tuft) sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(mat3(viewMatrix)*vec3(.08,1.,.12));
      `);
    };
    return material;
  }
  const under=wind(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),false);
  const crop=wind(new T.MeshLambertMaterial({map:ears(T),alphaTest:.34,vertexColors:true,side:T.DoubleSide}),true);
  const planted=(x,z)=>inField(x,z) && pathWear(x,z)<43;
  const colour=new T.Color();
  const patches=[];
  function batch(p,c,idx,uv,material){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    if(uv) geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    mesh.name=uv?'Ripening wheat':'Golden field';
    terrain.add(mesh);
    if(uv) patches.push(mesh);
  }
  // Low rippling surface for high viewpoints and the gaps between ears.
  const bed=[],tints=[],faces=[];
  const stride=353;
  for(let j=0;j<=248;j++) for(let i=0;i<stride;i++){
    const x=mx+i*.5-88,z=mz+j*.5-61,k=bed.length/3;
    const inside=planted(x,z);
    const h=inside ? .09+.04*Math.sin(x*.43+z*.19)+rand()*.06 : -.17;
    bed.push(x,ground(x,z)+h,z);
    colour.setHex(inside?0xfcb83b:0x78532e).multiplyScalar(.76+.31*rand());
    tints.push(colour.r,colour.g,colour.b);
    if(i && j && (inside || planted(x-.5,z) || planted(x,z-.5) || planted(x-.5,z-.5)))
      faces.push(k-stride-1,k-1,k-stride,k-stride,k-1,k);
  }
  batch(bed,tints,faces,null,under);
  for(let a=-88;a<88;a+=22) for(let b=-61;b<63;b+=31){
    const p=[],c=[],idx=[],uv=[];
    for(let i=0;i<33;i++) for(let j=0;j<46;j++){
      const x=mx+a+(i+rand())*22/33,z=mz+b+(j+rand())*31/46;
      if(!planted(x,z)) continue;
      const angle=rand()*Math.PI,dx=.83*Math.cos(angle),dz=.83*Math.sin(angle);
      const h=1.42+rand()*.24+.1*Math.cos(x*.76+z*.4);
      const light=.9+rand()*.31;
      const k=p.length/3;
      for(const v of [0,.55,1]) for(const u of [-1,1]){
        const px=x+u*dx,pz=z+u*dz;
        p.push(px,ground(px,pz)-.12+h*v,pz);
        uv.push((u+1)/2,v);
        c.push(light*(.33+v),light*(.29+v),light*(.21+.65*v));
      }
      for(const l of [k,k+2]) idx.push(l,l+1,l+2,l+2,l+1,l+3);
    }
    if(p.length) batch(p,c,idx,uv,crop);
  }
  // Low dry-stone sills follow individual contour tangents. Break the runs
  // before a path crosses them, keeping the field entrances open.
  const stones=[0x98785c,0xba9673,0xa88668,0xd0b189];
  for(let j=0;j<wheatBeds.length;j++){
    const [,span,offset]=wheatBeds[j];
    for(let u=offset-span+4;u<offset+span-4;u+=1.26){
      const d=contour(u,j),x=mx+u,z=mz+d;
      if(pathWear(x,z)>0 || Math.hypot(u,d)<12) continue;
      const delta=contour(u+.5,j)-contour(u-.5,j);
      const slope=ground(x+.5,z+.5*delta)-ground(x-.5,z-.5*delta);
      const w=Math.hypot(1,delta,slope);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(1,slope,delta).normalize());
      part(stones[Math.floor(rand()*4)],u,ground(x,z)-ground(mx,mz)-.08,d,w*1.24,.62+rand()*.12,.6,q);
    }
  }
  // Small patches of poppies and cornflowers mark the sunward edge.
  const flower=new T.IcosahedronGeometry(1,0);
  for(let n=0;n<108;n++){
    const u=rand()*136-68;
    const d=contour(u,n%5)+.82;
    const tint=n%5===0?0x829bff:n%3===0?0xfff4b6:0xe44221;
    if(pathWear(mx+u,mz+d)>0 || !inField(mx+u,mz+d+2)) continue;
    for(let j=0;j<6;j++){
      const x=u+rand()*2-1,z=d+rand()*.55;
      if(pathWear(mx+x,mz+z)>0) continue;
      const y=ground(mx+x,mz+z)-ground(mx,mz),h=.43+rand()*.47;
      part(0x678032,x,y+h*.47,z,.038,h*1.1,.038);
      part(tint,x,y+h,z,.135,.075,.125,null,flower);
      part(0xffcb46,x,y+h+.067,z,.046,.025,.045,null,flower);
    }
  }
  flower.dispose();
  return {materials,crop,update(t,camera){
    clock.value=t;
    for(const mesh of patches){
      const {center,radius}=mesh.geometry.boundingSphere;
      mesh.visible=camera.position.distanceTo(center)<radius+63;
    }
  }};
}
