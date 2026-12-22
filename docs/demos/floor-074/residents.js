// Articulated, locally authored low-poly figures. S28 owns all navigation.
import * as T from 'three';
import {DEFAULT_OUTFITS,DEFAULT_HAIR,crowdLook} from '../../shared/town-life/looks.js';
import {population,enhanced} from './life.mjs';
const leather='#583529',boot='#372621',gold='#ebac49',linen='#f9e4be';
export function residents(scene,mobile){
  let sim=population(mobile);
  const count=sim.people.length;
  const material=new T.MeshStandardMaterial({roughness:.95,flatShading:true});
  const shade=new T.MeshBasicMaterial({transparent:true,opacity:.26,color:0x321b1a,depthWrite:false});
  function batch(geometry,n,mat=material){
    const mesh=new T.InstancedMesh(geometry,mat,n*count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;
    scene.add(mesh);return mesh;
  }
  const soft=batch(new T.DodecahedronGeometry(.5),20);
  const hard=batch(new T.BoxGeometry(),24);
  const cloth=batch(new T.CylinderGeometry(.41,.5,1,9),12);
  const disk=batch(new T.CircleGeometry(.5,12).rotateX(-Math.PI/2),1,shade);
  const meshes=[soft,hard,cloth,disk],node=new T.Object3D(),root=new T.Object3D();
  const colors=new Map();
  const styles=sim.people.map((m,i)=>{
    const v=crowdLook(i,['A','B']);
    return {hair:m.maren?'#b7492a':'#'+DEFAULT_HAIR[v.hair],
      skin:['#d38b65','#f3bf91','#a56346','#ffca96','#e2a06b'][i%5],
      shirt:'#'+DEFAULT_OUTFITS[v.outfit][0],coat:m.maren?'#854a2c':'#'+DEFAULT_OUTFITS[v.outfit][1],
      height:m.maren?1:.91+(i*7%13)*.012,hat:!m.maren&&i%3===1};
  });
  let first=true,clock=0;
  const stride=new Float32Array(count);
  function part(mesh,col,x,y,z,w,h,d,rx=0,rz=0){
    node.position.set(x,y,z);node.rotation.set(rx,0,rz);
    node.scale.set(w,h,d);node.updateMatrix();
    mesh.setMatrixAt(mesh.count,node.matrix.premultiply(root.matrix));
    if(first&&col){
      if(!colors.has(col))colors.set(col,new T.Color(col));
      mesh.setColorAt(mesh.count,colors.get(col));
    }
    mesh.count++;
  }
  function figure(m,i){
    const {skin,hair,shirt,coat,height,hat}=styles[i];
    const pace=Math.min(1,(m.mode&&m.mode!=='walk'?0:m.pace??m.speed??0)/1.25);
    const t=stride[i]+i*2.5, swing=pace*Math.sin(t);
    const bob=.014*Math.cos(2*t)*pace+.006*Math.sin(clock*2+i);
    root.position.set(m.x,m.maren?.025:0,-m.y);
    root.rotation.y=m.yaw;root.scale.setScalar(height*(m.fade??1));root.updateMatrix();
    part(disk,null,0,.019,0,.74,1,.55);
    part(cloth,coat,0,.839+bob,0,.512,.37,.36);
    part(soft,shirt,0,1.188+bob,0,.43,.374,.304);
    part(cloth,coat,0,1.105+bob,0,.478,.342,.36);
    part(cloth,leather,0,.943+bob,0,.508,.099,.383);
    part(hard,gold,0,.943+bob,.191,.113,.086,.036);
    part(hard,leather,.224,.89+bob,.108,.13,.18,.11);
    part(hard,gold,.222,.904+bob,.178,.036,.033,.015);
    part(soft,i%2?coat:shirt,0,1.329+bob,0,.563,.165,.424);
    part(soft,skin,0,1.391+bob,0,.186,.191,.186);
    if(i%3===2||m.maren){
      part(cloth,coat,0,.694+bob,0,.593,.53,.43);
      part(cloth,shirt,0,.445+bob,0,.598,.046,.436);
    }
    if(i%4===0&&!m.maren){
      part(hard,leather,0,1.157+bob,-.261,.39,.427,.214);
      part(hard,linen,0,1.388+bob,-.266,.48,.115,.136);
      for(const a of [-1,1])part(hard,leather,a*.127,1.165+bob,-.264,.041,.523,.238);
    }
    if(i%4===3)part(hard,leather,0,1.14+bob,.183,.061,.536,.036,0,.74);
    part(hard,gold,0,1.325+bob,.2,.082,.082,.024,0,.785);
    part(soft,skin,0,1.536+bob,.035,.353,.391,.349);
    part(soft,skin,0,1.521+bob,.189,.055,.061,.057);
    part(soft,hair,0,1.644+bob,-.029,.427,.288,.414);
    part(soft,hair,0,1.533+bob,-.108,.354,i%2?.425:.241,.203);
    part(hard,leather,0,1.461+bob,.183,.066,.012,.018);
    if(m.maren||(!hat&&i%3===0))part(soft,hair,0,1.63+bob,-.218,.262,.264,.215);
    if(hat){
      part(cloth,coat,0,1.751+bob,0,.402,.186,.39);
      part(cloth,leather,0,1.68+bob,.03,.6,.046,.545);
      part(cloth,gold,0,1.73+bob,0,.415,.031,.411);
    }
    if(m.maren){
      part(hard,leather,0,1.077+bob,.188,.318,.457,.04);
      for(let k=-1;k<=1;k++)part(hard,[linen,'#326e96',boot][k+1],k*.072,.86+bob,.221,.054,.16,.024);
    }
    for(const a of [-1,1]){
      part(hard,boot,a*.069,1.553+bob,.187,.031,.041,.016);
      part(hard,hair,a*.071,1.595+bob,.18,.066,.019,.021,0,a*.08);
      part(soft,hair,a*.155,1.589+bob,.068,.091,.171,.125);
      // Each lower limb starts at the rotated upper limb endpoint.
      const hip=.49*swing*a, knee=hip-.48*pace*Math.max(0,a*Math.cos(t));
      const ky=.816+bob-.358*Math.cos(hip),kz=.358*Math.sin(hip);
      const fy=ky-.37*Math.cos(knee),fz=kz+.37*Math.sin(knee);
      part(cloth,boot,a*.116,(ky+.816+bob)/2,kz/2,.167,.39,.176,-hip);
      part(cloth,leather,a*.116,(ky+fy)/2,(kz+fz)/2,.166,.411,.178,-knee);
      part(soft,boot,a*.116,fy,fz+.042,.192,.173,.288);
      const trading=m.s===undefined&&a===1?.5+.31*Math.sin(clock*1.33+i):0;
      const arm=-.425*swing*a+.03*Math.cos(clock*3+i)+trading;
      const bend=arm+trading+(a===1&&m.clip==='Wave'?2.39+.32*Math.sin(clock*6):.32);
      const ey=1.305+bob-.298*Math.cos(arm),ez=.298*Math.sin(arm);
      const hy=ey-.251*Math.cos(bend),hz=ez+.251*Math.sin(bend);
      part(soft,shirt,a*.272,(ey+1.305+bob)/2,ez/2,.179,.414,.193,-arm);
      part(cloth,leather,a*.282,(ey+hy)/2,(ez+hz)/2,.121,.28,.137,-bend);
      part(soft,skin,a*.282,hy,hz,.123,.164,.14,-bend);
    }
  }
  function update(dt,p){
    if(dt>0){clock+=dt;sim.update(dt,p)}
    for(const m of meshes)m.count=0;
    sim.people.forEach((m,i)=>{
      stride[i]+=(m.mode&&m.mode!=='walk'?0:m.pace??m.speed??0)*dt*5.35;
      figure(m,i);
    });
    first=false;
    for(const m of meshes)m.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {update,enhanced,count,reset(){sim=population(mobile);stride.fill(0);clock=0;update(0)},
    snapshot:()=>sim.people.map(m=>[m.x,-m.y,m.yaw]),
    dispose(){
      for(const m of meshes){scene.remove(m);m.dispose();m.geometry.dispose()}
      material.dispose();shade.dispose();
    }};
}
