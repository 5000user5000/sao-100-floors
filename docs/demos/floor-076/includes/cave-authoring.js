/* 拾晶棚・中空風晶山。CAVE.x/Z acquire the final post-SP world center, never reproject. */
function buildCrystalMountain(){
  const group=new THREE.Group();group.name='F076 Crystal Mountain | Hollow Walkthrough';group.position.set(CAVE.x,0,CAVE.z);scene.add(group);
  const n=96,tau=Math.PI*2, portalA=[0,Math.PI/2];
  const dy=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  const portalDist=a=>Math.min(...portalA.map(t=>dy(a,t)));
  const rnum=i=>{const a=Math.sin(i*84.341+76.315)*17581.173;return a-Math.floor(a);};
  const outer=[[0,25.5],[4.2,25.15],[8.3,24.3],[12.1,23.5],[15.4,22.5],[18.5,21.4],[23,19.2],[30,14.7],[38,9.1],[43,4.5],[46,.42]];
  const inner=[[0,16.8],[4.2,17.25],[8.3,17.02],[12.1,16.05],[15.4,14.7],[18.5,13.5],[23,8.8],[25,4.3],[25.7,.45]];
  const thresholds=[5.5,5.5,5.2,4.35,2.85]; // in angular steps, wide base, taper to a pointed arch
  const missing=(j,k)=>j<thresholds.length&&portalDist((k+.5)*tau/n)<thresholds[j]*tau/n;
  const dims=(shell,j,k,out)=>{
    const a=((k%n+n)%n)*tau/n;let[y,r]=shell[j];
    const dash=out?1:.32;
    const near=portalDist(a)<.53;
    const rip=(Math.sin(a*7+.42)*.55+Math.sin(a*13+1.42)*.42+Math.sin(a*23-j*.61)*.29)*dash;
    const peak=Math.max(0,(y-19)/27);
    r+=rip*(out&&j===0?.55:1)*(near&&j<5?.42:1);
    if(!near||j>5)y+=dash*(.58*Math.sin(a*5+j*.45)+.43*Math.sin(a*11+j*.8))*Math.min(1,y/8)*Math.min(1,r/1.5);
    const shift=out?peak:peak*.25;
    return new THREE.Vector3(Math.cos(a)*r-5.7*shift,y,Math.sin(a)*r-4.3*shift);
  };
  const fac=()=>({p:[],uv:[],col:[]});
  const shellA=fac(),shellB=fac(),portal=fac();
  function triangle(f,a,b,c,variation=.96){
    const norm=new THREE.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize();
    for(const v of [a,b,c]){
      f.p.push(v.x,v.y,v.z);
      if(Math.abs(norm.y)>.73)f.uv.push(v.x*.145,v.z*.145);
      else if(Math.abs(norm.x)>Math.abs(norm.z))f.uv.push(v.z*.145,v.y*.157);
      else f.uv.push(v.x*.145,v.y*.157);
      f.col.push(variation,variation,Math.min(1,variation*1.02));
    }
  }
  function quad(f,a,b,c,d,s){triangle(f,a,b,c,s);triangle(f,a,c,d,s*.985);}
  for(const [rings,out,f] of [[outer,true,shellA],[inner,false,shellB]]){
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
      if(missing(j,k))continue;
      const a=dims(rings,j,k,out),b=dims(rings,j,k+1,out),c=dims(rings,j+1,k+1,out),d=dims(rings,j+1,k,out);
      const shade=(out?.80:.86)+rnum(j*231+k)*.16;
      if(out)quad(f,a,d,c,b,shade);else quad(f,a,b,c,d,shade);
    }
    const j=rings.length-1,cap=new THREE.Vector3(out?-5.7:-1.4,rings[j][0]+.25,out?-4.3:-1);
    for(let k=0;k<n;k++){
      const a=dims(rings,j,k,out),b=dims(rings,j,k+1,out);
      if(out)triangle(f,a,cap,b,.92);else triangle(f,b,cap,a,.99);
    }
  }
  // Skin the exposed arch jambs and lintels between the outer rock and inner cave wall.
  for(let j=0;j<thresholds.length;j++)for(let k=0;k<n;k++)if(missing(j,k)){
    const edge=(j1,k1,j2,k2)=>{
      const a=dims(outer,j1,k1,true),b=dims(outer,j2,k2,true);
      const c=dims(inner,j2,k2,false),d=dims(inner,j1,k1,false);
      quad(portal,a,b,c,d,.9+rnum(j*93+k)*.07);
    };
    if(!missing(j,(k+n-1)%n))edge(j,k,j+1,k);
    if(!missing(j,(k+1)%n))edge(j+1,k+1,j,k+1);
    if(!missing(j+1,k))edge(j+1,k,j+1,k+1);
    if(j>0&&!missing(j-1,k))edge(j,k+1,j,k);
  }
  const stone=new THREE.MeshStandardMaterial({map:paint('crystal-mountain'),color:0xcad2df,roughness:.91,metalness:.13,side:THREE.DoubleSide,vertexColors:true});
  const veins=new THREE.MeshStandardMaterial({map:paint('crystal-veins'),emissiveMap:paint('crystal-veins-glow'),emissive:0x7fdfff,emissiveIntensity:1.06,color:0xc3d6e7,roughness:.84,metalness:.18,side:THREE.DoubleSide,vertexColors:true});
  const jam=new THREE.MeshStandardMaterial({map:paint('crystal-mountain'),color:0x8596ac,roughness:.90,side:THREE.DoubleSide,vertexColors:true});
  function part(data,m,label){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));
    g.setAttribute('color',new THREE.Float32BufferAttribute(data.col,3));g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,m);mesh.name=label;
    // The roof does not cast a blackout over the chamber; the existing directional light remains for the rest of the floor.
    mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  part(shellA,stone,'Craggy basalt exterior (no interior fill)');
  part(shellB,veins,'Crystal-lined interior walls and roof');
  part(portal,jam,'Northbound route and east portal carved jambs');
  // Narrow strip of fitted iron grating and phosphor rails follow the old L-shaped pipe connection.
  const grout=new THREE.MeshStandardMaterial({map:paint('plaza'),color:0xa8bab6,roughness:.83,metalness:.22,side:THREE.DoubleSide});
  const track=new THREE.MeshStandardMaterial({map:paint('deck'),color:0x9fbcc3,roughness:.72,metalness:.46,side:THREE.DoubleSide});
  const pathTip=new THREE.MeshBasicMaterial({color:0x63d8db,transparent:true,opacity:.68,side:THREE.DoubleSide});
  const meshSheet=(coords,uv,mat,label)=>{
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords.flat(),3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv.flat(),2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);m.name=label;m.receiveShadow=true;group.add(m);return m;
  };
  for(const axis of ['east','town']){
    const world=(a,b,y)=>axis==='east'?[a,y,b]:[b,y,a];
    const profile=[[4.05,.065],[17,.065],[24.5,.32],[29.0,.505]];
    for(let k=0;k<profile.length-1;k++){
      const [a,h]=profile[k],[b,k2]=profile[k+1];
      meshSheet([world(a,-4.05,h),world(a,4.05,h),world(b,4.05,k2),world(b,-4.05,k2)],[[0,a/8],[1,a/8],[1,b/8],[0,b/8]],track,'Continuous grated pedestrian deck');
      for(const c of [-3.64,3.64])meshSheet([world(a,c-.095,h+.014),world(a,c+.095,h+.014),world(b,c+.095,k2+.014),world(b,c-.095,k2+.014)],[[0,0],[1,0],[1,1],[0,1]],pathTip,'Low-profile inlaid portal guide');
    }
  }
  meshSheet([[-4.05,.065,-4.05],[4.05,.065,-4.05],[4.05,.065,4.05],[-4.05,.065,4.05]],[[0,0],[1,0],[1,1],[0,1]],grout,'Junction turn plate');
  // Low-poly crystal blades: distinguish milky fractures, dark bases, and pale tips.
  function bladeGeometry(){
    const p=[],col=[];
    const rr=[[0,.56],[.20,1],[.70,.84],[.91,.39],[1,.035]];
    const palette=[.57,.79,.90,.66,.81,.97];
    const point=(j,k)=>{const a=(k%6)*tau/6;return [Math.cos(a)*rr[j][1],rr[j][0],Math.sin(a)*rr[j][1]]};
    const tri=(a,b,c,k)=>{
      const color=palette[k%6];for(const v of [a,b,c]){p.push(...v);const s=(.65+v[1]*.35)*color;col.push(Math.min(1,s*.75+v[1]*.20),Math.min(1,s*.95+v[1]*.10),Math.min(1,s+v[1]*.09));}
    };
    for(let j=0;j<rr.length-1;j++)for(let k=0;k<6;k++){
      const a=point(j,k),b=point(j,k+1),c=point(j+1,k+1),d=point(j+1,k);
      tri(a,d,c,k);tri(a,c,b,k);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
  }
  const crystalMat=new THREE.MeshStandardMaterial({color:0x90e6fb,emissive:0x245b78,emissiveIntensity:.46,vertexColors:true,roughness:.28,metalness:.18,side:THREE.DoubleSide});
  const list=[];
  for(let j=0;j<6;j++)for(let i=0;i<30;i++){
    const a=(i+(.35*rnum(i+j*87)))*tau/30;
    if(portalDist(a)<.40&&j<4)continue;
    const innerJ=Math.min(j+1,inner.length-2);
    const pos=dims(inner,innerJ,Math.round(a/tau*n),false);
    const ya=pos.y+(rnum(i*5+j*11)-.5)*2.15;
    // Push the base slightly inside rock, point the facets toward the hall (not along the floor).
    const axis=new THREE.Vector3(-Math.cos(a),j<4?.29+rnum(i+9)*.25:-.49,-Math.sin(a)).normalize();
    const large=2.15+rnum(331+j*21+i)*2.40;
    list.push([[pos.x+Math.cos(a)*.54,ya,pos.z+Math.sin(a)*.54],axis,.28+rnum(i*72+j)*.57,large]);
    if((i+j)%3!==1){
      const saw=axis.clone().add(new THREE.Vector3((rnum(i*4)-.5)*.61,-.34,(rnum(i*9)-.5)*.61)).normalize();
      list.push([[pos.x-Math.sin(a)*.53,ya-.38,pos.z+Math.cos(a)*.53],saw,.26+rnum(j*45+i)*.47,large*.59]);
    }
  }
  // Small visible mineral outcrops at each portal, off the clear 8-unit pedestrian lane.
  for(const axial of [0,Math.PI/2])for(const s of [-1,1])for(let j=0;j<3;j++){
    const rr=22.4+j*.7,a=axial+s*(.34+j*.025);
    list.push([[Math.cos(a)*rr,.1+j*.36,Math.sin(a)*rr],new THREE.Vector3(Math.cos(a)*.22,1,Math.sin(a)*.22).normalize(),.32+j*.14,1.6+j*.78]);
  }
  const shards=new THREE.InstancedMesh(bladeGeometry(),crystalMat,list.length);
  const q=new THREE.Quaternion(),m=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0);
  list.forEach(([pos,d,r,h],i)=>{q.setFromUnitVectors(up,d);m.compose(new THREE.Vector3(...pos),q,new THREE.Vector3(r,h,r));shards.setMatrixAt(i,m);
    const colors=[0x91dafa,0x72d9d3,0xa1c1ff,0xb1dcf2];shards.setColorAt(i,new THREE.Color(colors[i%4]));});
  shards.name='Wind crystals faceted growth';group.add(shards);
  for(const [x,y,z,intensity,radius] of [[0,11,0,282,31],[8,7,10,170,24],[-8,6,4,130,21]]){
    const l=new THREE.PointLight(0x94ddff,intensity,radius,1.7);l.position.set(x,y,z);group.add(l);
  }
  // Open-sided picker stall in a side bay. Existing Xiaoman coordinates and interaction are unchanged.
  const stall=new THREE.Group();stall.name='Crystal picker work shed';stall.position.set(-11.4,0,3.4);group.add(stall);
  for(const dx of [-2.7,2.7])for(const dz of [-2.1,2.1])box(.28,6,.28,M.wood,dx,3,dz,0,stall,false);
  const roof=box(6.3,.33,5.4,M.canvas,0,5.8,0,0,stall,false);roof.rotation.z=.10;
  box(4.9,.27,1.8,M.wood,0,2.25,-1.35,0,stall,false);
  for(const x of [-1.9,1.9])box(.23,2.15,.24,M.wood,x,1.13,-1.35,0,stall,false);
  for(const x of [-1.43,1.56])box(1.12,.86,1.15,M.wood,x,.49,.75,0,stall,false);
  const lantern=new THREE.Mesh(new THREE.OctahedronGeometry(.42),M.lamp);lantern.position.set(1.85,4.54,1.65);stall.add(lantern);
  const lamp=new THREE.PointLight(0xffc480,105,15,1.75);lamp.position.copy(lantern.position);stall.add(lamp);
  colliders.push({x:CAVE.x-11.4,z:CAVE.z+2.15,r:2.27});
  const a=sign('拾晶棚・風晶山',11.0);a.position.set(0,11.9,24.75);group.add(a);
  const b=sign('往風晶礦島',8.6);b.rotation.y=Math.PI/2;b.position.set(24.7,10.9,0);group.add(b);
  CAVE.shards=list.length;
}
buildCrystalMountain();
