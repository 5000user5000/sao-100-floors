// Floor 049 · orchard, practice court approaches and eastern flax benches.
// ai_assisted: true · human_reviewed: false
import {rng,flax,orchard} from './hollow-layout.js';

export function buildDistricts(T,group,s,level,block,fogMats,layout){
  const rand=rng(49176);
  const lanes=layout.roads.flatMap(({width,points})=>points.slice(1).map(([u,v],i)=>{
    const [x,z]=points[i],dx=u-x,dz=v-z;
    return (a,b)=>{
      const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(a-x-t*dx,b-z-t*dz)-width/2;
    };
  }));
  // Stagger rows around the farm lanes, keeping fruit above the picking paths.
  for(let row=0;row<9;row++)for(let i=0;i<18;i++){
    const x=orchard.x-62+i*8.6+rand()*3, z=orchard.z-14+row*10+3*Math.sin(i*.62)+rand()*2;
    if((x>286 && x<354 && z>780) || lanes.some(gap=>gap(x,z)<4.4)) continue;
    const y=level(x,z), h=3+rand()*1.8, pink=Math.sin(i*.7+row*.86)>.42;
    s.cyl(x,y+h*.43,z,.27,h*1.3,'#654230');
    block(x-.38,x+.38,z-.38,z+.38);
    for(let k=0;k<4;k++){
      const a=k*1.57+row*.6,dx=Math.cos(a),dz=Math.sin(a),v=y+h+rand()*1.2;
      s.rod([x,y+h*.51,z],[x+dx*1.5,v,z+dz*1.5],.14,'#74503b');
      s.ball(pink?['#cc7289','#ee9fae','#f7bece','#e08d9d'][k]:['#577531','#789331','#9baa42','#638331'][k],x+dx*1.4,v,z+dz*1.4,1.62+rand()*.6);
      if(!pink)for(let j=0;j<3;j++)
        s.ball(j?'#d54c28':'#f5b442',x+dx*2.85+dz*(j-1)*.55,v-.79,z+dz*2.85-dx*(j-1)*.55,.19);
    }
    s.ball(pink?'#ffd0cf':'#a5b344',x,y+h+1.65,z,2.18);
  }
  // Short strips follow the same height sampler as boots and paving.
  const positions=[],colors=[],c=new T.Color();
  function quad(a,b,d,e,hex,light=1){
    c.setHex(hex).multiplyScalar(light);
    for(const p of [a,b,d,d,b,e]){
      positions.push(...p); colors.push(c.r,c.g,c.b);
    }
  }
  const pt=(x,z,h)=>[x,level(x,z)+h,z];
  for(let k=0;k<7;k++){
    const wave=x=>flax.z-41+k*12+2.8*Math.sin(x/17+k*.27)+1.1*Math.sin(x/8+k*.34);
    const color=[0x7d71b9,0x9983ce,0x6475c0,0xa191cf,0x716ac1,0x8679c9,0xaaa2ef][k];
    const left=flax.x-61+4*Math.sin(k*1.7),right=flax.x+69-3*Math.cos(k);
    for(let x=left;x<right;x+=2){
      const u=x+2,z=wave(x),v=wave(u);
      if(Math.abs(x+791+6*Math.sin(k*.75))<3)continue;
      quad(pt(x,z,-.3),pt(x,z,.45),pt(u,v,-.3),pt(u,v,.45),0x75644e,.75+rand()*.45);
      quad(pt(x,z,.45),pt(x,z+1.1,.42),pt(u,v,.45),pt(u,v+1.1,.42),0x9dad48);
      for(let j=0;j<8;j++){
        const a=z+1.22+j,b=v+1.22+j,h=.52+rand()*.14;
        quad(pt(x,a,h),pt(x,a+1.04,h),pt(u,b,h),pt(u,b+1.04,h),color,.8+.16*Math.sin(j*2)+rand()*.24);
        for(let n=0;n<4;n++){
          const px=x+rand()*2,pz=wave(px)+1.4+j+rand()*.76;
          const y=level(px,pz)+h;
          quad([px-.18,y-.25,pz],[px+.18,y-.25,pz],[px-.05,y+.27,pz+.1],[px+.2,y+.29,pz+.1],n?0xbab3ef:0xf5eafa);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const field=new T.Mesh(geo,mat);
  field.name='East flax terraces'; field.receiveShadow=true;
  fogMats.push(mat); group.add(field);
}
