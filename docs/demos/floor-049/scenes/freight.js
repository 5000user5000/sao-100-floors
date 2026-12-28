// Cliff freight line. All dimensions in metres. The carrier is scenery, not a player lift.
import {createBatcher} from '../render/primitives.js';

export function buildFreight(T, group, start, end){
  const dx = end.x - start.x, dz = end.z - start.z, dy = end.y - start.y;
  const length = Math.hypot(dx, dz);
  if (!(length > 8)) throw new RangeError('Freight line needs room for two crane arms');
  const root = new T.Group();
  root.position.copy(start);
  root.rotation.y = Math.atan2(-dz, dx); // local +X points across the gorge
  group.add(root);

  const b = createBatcher(T), metal = new T.MeshPhongMaterial({specular: 0x483829, shininess: 20});
  const iron = 0x312933, steel = 0x554859, gold = 0xe4a654, bronze = 0xa36436, rope = 0x704830;
  // All small assemblies use (2, 0, 2) as their origin to fit one positive batch cell.
  function assembly(parent, x, y, z){
    const pivot = new T.Group(), parts = new T.Group();
    pivot.position.set(x,y,z); parent.add(pivot);
    parts.position.set(-2,0,-2); pivot.add(parts);
    b.flush(parts, metal, {castShadow:false});
    return pivot;
  }
  const beam = (a, c, width, colour) => b.rod(a, c, width, colour);
  const arm = 3.6, high = 4.4, gauge = 0.37, tip = 2 + arm;
  function terminal(x, y, angle){
    const station = new T.Group();
    station.position.set(x,y,0); station.rotation.y = angle; root.add(station);
    // Flanged plinth with a sun badge on each cheek.
    b.cyl(2,0.14,2,1.27,0.28,0x82706a);
    b.cyl(2,0.34,2,1.12,0.16,iron);
    b.cyl(2,0.84,2,0.93,0.92,steel);
    b.cyl(2,1.28,2,1.04,0.16,iron);
    b.cyl(2,1.38,2,1.03,0.06,gold);
    for (let i=0; i<10; i++){
      const a = i * Math.PI / 5;
      b.box(bronze,2+0.92*Math.cos(a),0.84,2+0.92*Math.sin(a),0.09,0.87,0.09,0,-a);
    }
    for (const sign of [-1,1]){
      const side = 2 + sign, z = 2 + gauge * sign;
      beam([2,0.83,side],[2,0.83,side-sign*0.2],0.22,iron);
      beam([2,0.83,side],[2,0.83,side+sign*0.04],0.15,gold);
      for (let i=0; i<8; i++){
        const a = i*Math.PI/4;
        b.box(gold,2+0.29*Math.cos(a),0.83+0.29*Math.sin(a),side,0.13,0.045,0.06,0,0,a);
      }
      // Paired plate webs and tapering triangular truss, capped in brass.
      b.box(iron,1.79,2.31,z,0.32,1.93,0.2);
      beam([1.36,1.39,z],[1.79,3.28,z],0.1,bronze);
      const joint = (f,upper) => [2 + f*arm,(upper ? 3.10 : 2.06)*(1-f)+high*f,z];
      for (const upper of [false,true]) beam(joint(0,upper),joint(1,upper),0.10,upper ? bronze : iron);
      for (let i=0; i<6; i++) beam(joint(i/6,i%2===0),joint((i+1)/6,i%2!==0),0.055,steel);
      for (const [cx,cy,r] of [[1.77,3.27,0.53],[1.64,1.98,0.48],[tip,high,0.23]]){
        beam([cx,cy,z-0.10],[cx,cy,z+0.10],r,iron);
        beam([cx,cy,z+sign*0.10],[cx,cy,z+sign*0.15],r*0.91,bronze);
        beam([cx,cy,z+sign*0.15],[cx,cy,z+sign*0.19],r*0.69,steel);
        beam([cx,cy,z+sign*0.19],[cx,cy,z+sign*0.26],r*0.24,gold);
      }
      beam([1.77,3.80,z],[tip,high+0.23,z],0.033,rope);
      beam([1.24,3.27,z],[1.16,1.98,z],0.033,rope);
      // Lit inspection lantern at the loading end of the boom.
      const lz = z + sign*0.22;
      beam([2.72,3.32,z],[2.72,2.77,lz],0.035,iron);
      for (const h of [2.31,2.78]) b.cyl(2.72,h,lz,0.21,0.075,bronze);
      for (const s of [-1,1]) b.box(iron,2.72+s*0.16,2.54,lz,0.035,0.45,0.04);
    }
    for (const [cx,cy,r] of [[1.77,3.27,0.32],[1.64,1.98,0.32],[tip,high,0.075]]){
      beam([cx,cy,1.55],[cx,cy,2.45],r,steel);
    }
    assembly(station,0,0,0);
    for (const sign of [-1,1]) b.cyl(2.72,2.54,2+sign*(gauge+0.22),0.16,0.42,0xffb536);
    const lamps = new T.Group(); lamps.position.set(-2,0,-2); station.add(lamps);
    b.flush(lamps,new T.MeshBasicMaterial(),{castShadow:false});
    // Teeth and spokes rotate on the winding drum; axle and triangular frame stay fixed.
    for (let i=0; i<16; i++){
      const a = i*Math.PI/8;
      b.box(bronze,2+0.545*Math.cos(a),0.545*Math.sin(a),2,0.093,0.085,1,0,0,a);
      if (i%2===0) for (const s of [-1,1])
        b.box(gold,2+0.25*Math.cos(a),0.25*Math.sin(a),2+s*0.57,0.35,0.04,0.035,0,0,a);
    }
    return assembly(station,-0.23,3.27,0);
  }
  const motor = terminal(0,0,0), returnWheel = terminal(length,dy,Math.PI);
  const span = length - 2*arm, sag = Math.min(span*0.035,32);
  // One quadratic shared by both track ropes and the trolley. At either end the
  // hook sits outside the cliff lip and the basket clears the loading deck.
  const curve = new T.QuadraticBezierCurve3(
    new T.Vector3(arm,high+0.23,0),
    new T.Vector3(length/2,high+0.23+dy/2-2*sag,0),
    new T.Vector3(length-arm,high+0.23+dy,0)
  );
  const track = new T.InstancedMesh(new T.TubeGeometry(curve,96,0.046,6,false),
    new T.MeshLambertMaterial({color:rope}),2);
  track.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-gauge));
  track.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,gauge));
  root.add(track);

  // Trolley tilts with the cable. The four slings and load hang from a separate pivot.
  b.box(steel,2,-0.12,2,0.47,0.14,1.02);
  for (const side of [-1,1]){
    for (const x of [1.84,2.16]){
      const z = 2+side*gauge;
      beam([x,0.13,z-0.10],[x,0.13,z+0.10],0.12,bronze);
      b.box(iron,x,0,z+side*0.1,0.1,0.35,0.065);
    }
  }
  const trolley = assembly(root,0,0,0);
  beam([2,-0.12,2],[2,-1,2],0.055,iron);
  b.cyl(2,-1,2,0.14,0.19,gold);
  const top = -1.84, bottom = -2.94;
  for (const x of [1.22,2.78]) for (const z of [1.41,2.59]){
    beam([2,-1,2],[x,top,z],0.032,iron);
    b.box(iron,x,(top+bottom)/2,z,0.08,top-bottom,0.08);
    for (const h of [top,bottom]) b.box(gold,x,h,z,0.16,0.16,0.16);
  }
  for (const h of [top,(top+bottom)/2,bottom]){
    for (const z of [1.41,2.59]) b.box(steel,2,h,z,1.64,0.082,0.08);
    for (const x of [1.22,2.78]) b.box(iron,x,h,2,0.08,0.082,1.18);
  }
  b.box(0x60402a,2,bottom,2,1.54,0.12,1.14);
  for (const x of [1.64,2.36]){
    const height = x<2 ? 0.98 : 0.81;
    for (let k=0; k<5; k++) b.box(k%2 ? 0xc18a51 : 0xb37642,x,bottom+0.06+height*(k+0.5)/5,2,0.69,height/5-0.009,1.02);
    for (const s of [-1,1]) b.box(0x644332,x+s*0.235,bottom+0.07+height/2,2,0.051,height+0.04,1.05);
    b.box(0x9b3527,x,bottom+height*0.79,2,0.18,0.14,1.055);
  }
  const basket = assembly(root,0,0,0);
  const travel = curve.getLength(), trip = Math.max(8,travel/12), dwell = 3, half = trip+dwell;
  let clock = 0;
  function update(dt){
    clock = (clock + dt) % (2*half);
    const returning = clock >= half;
    const t = Math.max(0,(clock%half-dwell)/trip);
    // Ease into the haul and brake at the station, with a short loading pause.
    const progress = t*t*(3-2*t), u = returning ? 1-progress : progress;
    const along = curve.getUtoTmapping(u);
    curve.getPoint(along,trolley.position);
    const slope = (dy + 4*sag*(2*along-1))/span;
    trolley.rotation.z = Math.atan(slope);
    basket.position.copy(trolley.position);
    basket.rotation.z = (returning ? 1 : -1) * 0.035 * Math.sin(2*Math.PI*t);
    motor.rotation.z = -u * travel/0.53;
    returnWheel.rotation.z = -motor.rotation.z;
  }
  update(0);
  return {update};
}
