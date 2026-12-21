import * as T from 'three';
import { budgetOf, cuesAt, has, palette, signatures, tintAt, tintFor } from './yuuki-fx-data.js';

// Yuuki's signature light (timing in yuuki-fx-data.js), made like skill-fx.js so the two can be merged: one instanced mesh of
// quads drawn by shape in one shader, and a full-screen tint in the DOM. One draw at most, both hidden while nothing shows. Every slot
// is made once; nothing is allocated while a skill plays.
const K = {glow:0,fork:1,fan:2,sparkle:3,seg:4,shard:5,wheel:6,wings:7,bead:8,bloom:9,swipe:10,aside:11,rays:12};
const FACE = 0, ALONG = 1, FLAT = 2, UPRIGHT = 3;

export function createYuukiFx(scene, {calm = false, quality = () => 'laptop'} = {}) {
  const vec = () => new T.Vector3();
  const pal = Object.fromEntries(Object.entries(palette).map(([k,v]) => [k,new T.Color(v)]));
  const size = 64;
  const slots = Array.from({length:size}, () => ({kind:0,align:FACE,p:vec(),axis:vec(),v:vec(),len:1,wide:1,rot:0,age:1,life:0,a:0,b:0,color:new T.Color()}));
  const plane = new T.PlaneGeometry(), info = new T.InstancedBufferAttribute(new Float32Array(size*4),4);
  plane.setAttribute('info',info);
  const uniforms = {time:{value:0}};
  const material = new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:`
    attribute vec4 info;
    varying vec2 q; varying vec4 s; varying vec3 tint;
    void main(){ q=uv*2.-1.; s=info; tint=instanceColor;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,fragmentShader:`
    uniform float time;
    varying vec2 q; varying vec4 s; varying vec3 tint;
    const float TAU=6.28318;
    float line(float d,float w){ return 1.-smoothstep(w*.4,w,d); }
    void main(){
      float t=s.x, kind=s.y, p1=s.z, p2=s.w, r=length(q), ang=atan(q.y,q.x), light=0., deep=0.;
      float fade=1.-smoothstep(.55,1.,t);
      if(kind<.5){
        // The blade fills with violet light.
        float y=abs(q.y);
        light=(1.4*line(y,.25)+.6*(1.-smoothstep(.1,1.,y)))*(1.-smoothstep(.7,1.,abs(q.x)))*p1*(1.-smoothstep(.5,1.,t));
        deep=smoothstep(.3,.9,y);
      }else if(kind<1.5){
        // A swallow's tail: one ribbon that splits in two towards the back (q.x -1), drawn from the back on.
        float x=q.x*.5+.5, split=.62*(1.-smoothstep(0.,.55,x));
        float d=min(abs(q.y-split),abs(q.y+split));
        float w=.12*(.4+x);
        light=(1.6*line(d,w*.5)+.5*line(d,w*1.6))*step(1.-smoothstep(0.,.35,t),x)*fade;
        deep=smoothstep(w*.3,w,d);
      }else if(kind<2.5){
        // A flat half circle swept in front: thin, faint, its rim brighter.
        float front=step(0.,q.x), rim=line(abs(r-.92),.07), body=(1.-smoothstep(.85,.95,r))*.22*smoothstep(.2,.9,r);
        light=(rim*1.2+body)*front*smoothstep(-.2,1.,ang/3.1416*2.-mix(1.,-1.,smoothstep(0.,.2,t)))*fade*.4;
      }else if(kind<3.5){
        // A small feather: a pointed oval with its quill.
        vec2 a=vec2(q.x,q.y*2.6);
        light=(1.-smoothstep(.55,.9,length(a)))*(1.1+.5*line(abs(q.y),.06))*fade*(.8+.2*sin(time*20.+p2*5.));
      }else if(kind<4.5){
        // One stroke of the zigzag; p1 lights it all up.
        float y=abs(q.y), drawn=mix(-1.,1.,smoothstep(0.,.15,t*(1.+p2)));
        light=(1.7*line(y,.22)+.5*line(y,.8))*step(q.x,drawn)*(1.+p1*1.2)*(1.-smoothstep(.85,1.,t));
        deep=smoothstep(.1,.6,y);
      }else if(kind<5.5){
        // A triangular shard.
        vec2 a=q*vec2(1.,1.15);
        float tri=max(abs(a.x)*.87+a.y*.5,-a.y);
        light=(1.-smoothstep(.45,.55,tri))*(1.2+.8*(1.-smoothstep(0.,.3,tri)))*fade;
      }else if(kind<6.5){
        // The upright wheel the point draws in the somersault; p1 of it drawn so far, from the top.
        float round=fract((.25-ang/TAU)+1.), on=step(round,p1);
        light=(1.6*line(abs(r-.9),.05)+.4*line(abs(r-.9),.2))*on*(1.-smoothstep(.8,1.,t));
        deep=smoothstep(.02,.15,abs(r-.9));
      }else if(kind<7.5){
        // A crack straight ahead, and a wing of light opening on each side of it.
        float crack=line(abs(q.y+.04*sin(q.x*31.)),.05)*step(abs(q.x),smoothstep(0.,.15,t));
        float open=smoothstep(0.,.3,t), side=abs(q.y), along=q.x*.5+.5;
        float wing=step(.06,side)*(1.-smoothstep(open*.85*(1.-along*.6),open*.95*(1.-along*.6),side))*(.35+.5*fract(along*5.))*smoothstep(0.,.2,along);
        light=(1.8*crack+.8*wing)*fade;
        deep=wing*.7;
      }else if(kind<8.5){
        // A bead of the rosary; brighter while p1 is up.
        light=(1.8*(1.-smoothstep(.12,.4,r))+.6*(1.-smoothstep(.3,1.,r)))*smoothstep(0.,.05,t)*(1.-smoothstep(.9,1.,t))*(1.+p1);
      }else if(kind<9.5){
        // The last thrust: five petals open around a hot middle.
        float petal=abs(cos(ang*2.5));
        float reach=smoothstep(0.,.2,t)*(.45+.55*petal);
        light=(.9*(1.-smoothstep(reach-.12,reach,r))*smoothstep(.1,.3,r)*petal+1.1*(1.-smoothstep(0.,.16,r)))*fade;
        deep=smoothstep(.2,.8,r);
      }else if(kind<10.5){
        // The backhand of the counter: a half moon running round.
        float outer=.95, inner=length(q-vec2(-.35,0.))-.8;
        float body=(1.-smoothstep(outer-.04,outer,r))*smoothstep(0.,.05,inner)*step(0.,q.x+.1);
        light=body*(1.+1.2*(1.-smoothstep(0.,.15,inner)))*smoothstep(mix(1.,-1.,smoothstep(0.,.25,t))-.1,mix(1.,-1.,smoothstep(0.,.25,t)),q.y)*fade;
        deep=smoothstep(.1,.5,inner);
      }else if(kind<11.5){
        // Turned aside: one short slanted flash.
        vec2 a=vec2(q.x*.7+q.y*.7,-q.x*.7+q.y*.7);
        light=(2.*line(abs(a.y),.1)+.5*line(abs(a.y),.5))*(1.-smoothstep(.6,1.,abs(a.x)))*(1.-smoothstep(.0,1.,t));
      }else{
        // Thin rays out of the middle, for a moment.
        float k=fract(ang/TAU*16.+.5)-.5;
        light=line(abs(k)*r*6.,.08)*smoothstep(.15,.4,r)*(1.-smoothstep(.6,1.,r))*(1.-smoothstep(0.,.6,t))*1.4;
      }
      float a=min(1.,light);
      vec3 col=mix(mix(tint,vec3(.23,.12,.48),deep*.7),vec3(1.),smoothstep(1.05,1.6,light));
      gl_FragColor=vec4(col*a,a*.45);
    }`});
  const quads = new T.InstancedMesh(plane,material,size);
  quads.frustumCulled = false;
  quads.count = 0;
  quads.visible = false;
  quads.renderOrder = 5;
  quads.setColorAt(0,slots[0].color);
  scene.add(quads);
  // The tint: plain DOM over the canvas (as skill-fx.js does), since a quad in the scene is blended before tone mapping and
  // bloom and comes out far brighter than its alpha. Over the finished picture the alpha is what one sees.
  const veil = {color:{value:new T.Color()},alpha:{value:0}}, doc = globalThis.document, screen = {visible:false,root:null};
  if (doc?.body) {
    const root = screen.root = doc.createElement('div');
    root.id = 'yuuki-tint';
    root.setAttribute('aria-hidden','true');
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;display:none';
    doc.body.prepend(root);
  }
  const showVeil = on => {
    screen.visible = on;
    if (!screen.root) return;
    screen.root.style.display = on ? 'block' : 'none';
    if (!on) return;
    screen.root.style.background = '#'+veil.color.value.getHexString(T.SRGBColorSpace);
    screen.root.style.opacity = String(veil.alpha.value);
  };

  let time = 0, ring = 0, tint = null, tintAge = 0, glow = null, wheel = null, count = 0;
  const points = Array.from({length:12}, () => vec()), strokes = [];
  const pen = new T.Object3D(), basis = new T.Matrix4(), normal = vec(), side = vec(), Y = new T.Vector3(0,1,0), z = new T.Vector3(0,0,1);
  const a = vec(), b = vec(), fwd = vec(), right = vec();
  const alive = s => s && s.age < s.life;
  function take() {
    for (let n = 0; n < size; n++) {
      const s = slots[(ring+n)%size];
      if (s.age >= s.life && s !== glow && s !== wheel) { ring = (ring+n+1)%size; return s; }
    }
    const s = slots[ring];
    ring = (ring+1)%size;
    return s;
  }
  function spawn(kind, align, point, len, wide, life, color, extra) {
    const s = take();
    Object.assign(s,{kind,align,len,wide,life,age:0,rot:0,a:0,b:0});
    s.p.copy(point); s.v.set(0,0,0); s.axis.copy(fwd); s.color.copy(color);
    if (extra) Object.assign(s,extra);
    return s;
  }
  function between(s, from, to) {
    s.p.addVectors(from,to).multiplyScalar(.5);
    s.axis.subVectors(to,from);
    s.len = Math.max(.01,s.axis.length());
    s.axis.multiplyScalar(1/s.len);
  }
  function scatter(kind, from, many, speed, up, color) {
    for (let k = 0; k < many; k++) {
      const s = spawn(kind,FACE,from,.16+Math.random()*.14,0,.45+Math.random()*.3,color,{b:k,rot:Math.random()*6.3});
      s.wide = kind === K.sparkle ? s.len*.5 : s.len;
      s.v.set(Math.random()-.5,up+Math.random()*.6,Math.random()-.5).multiplyScalar(speed);
    }
  }

  // ctx: hilt, tip, at (feet), yaw, target (chest high, where the blows meet), dash, end, lastImpact.
  function cue(id, c, ctx) {
    const sig = signatures[id], {hilt,tip,at,target} = ctx, until = s => (s-c.at)/60, many = calm ? 3 : budgetOf(quality()).scatter;
    fwd.set(-Math.cos(ctx.yaw),0,Math.sin(ctx.yaw));
    right.crossVectors(fwd,Y).normalize();
    switch (c.cue) {
      case 'glow': {
        if (!alive(glow)) glow = take();
        Object.assign(glow,{kind:K.glow,align:ALONG,age:0,life:.14,a:c.charge,b:0,rot:0,wide:.14+.18*c.charge});
        glow.color.copy(pal.light);
        between(glow,hilt,tip);
        return;
      }
      case 'dash':
        if (c.start) between(spawn(K.fork,ALONG,at,1,.9,.55+sig.linger,pal.light),a.copy(at).setY(at.y+.4),b.copy(at).addScaledVector(fwd,ctx.dash+.8).setY(at.y+.4));
        return;
      case 'wheel': {
        if (c.start || !alive(wheel)) {
          wheel = spawn(K.wheel,UPRIGHT,a.copy(at).addScaledVector(fwd,.7).setY(at.y+1.2),1.7,1.7,1,pal.light);
          wheel.axis.copy(fwd);
        }
        wheel.a = Math.min(1,wheel.a+1/7);
        wheel.age = 0;
        wheel.life = (ctx.end-c.at)/60+sig.linger;
        return;
      }
      case 'release':
        if (sig.release === 'zigzag' && !c.i) { count = 0; strokes.length = 0; points[0].copy(tip); count = 1; }
        if (sig.release === 'turnaside') spawn(K.aside,FACE,tip,1.1,1.1,.25,pal.core);
        return;
      case 'impact': {
        switch (sig.impact) {
          case 'fan':
            spawn(K.sparkle,FACE,tip,.4,.25,.3,pal.second);
            if (c.last) {
              // Smaller and fainter than the sheet, as the review asked.
              const s = spawn(K.fan,FLAT,a.copy(at).setY(at.y+.04).addScaledVector(fwd,.3),1.6,1.6,.3+sig.linger,pal.light);
              s.axis.copy(fwd);
              scatter(K.sparkle,a.copy(at).addScaledVector(fwd,1).setY(at.y+.3),Math.ceil(many/2),2,.3,pal.second);
            }
            break;
          case 'zigzag': {
            // One stroke per cut, from where the last one ended to the point now; they stay until the end.
            const p = points[count % points.length].copy(tip);
            const s = spawn(K.seg,ALONG,p,1,.12,until(ctx.end)+sig.linger,pal.light,{b:1});
            between(s,points[(count-1) % points.length],p);
            strokes.push(s);
            count++;
            if (c.last) {
              for (const k of strokes) if (alive(k)) { k.a = 1; k.age = 0; k.life = .3; }
              for (let k = 0; k < Math.min(count,4); k++) scatter(K.shard,points[k],Math.ceil(many/4),2.6,1,k%2 ? pal.second : pal.light);
              spawn(K.rays,FACE,target,3,3,.25,pal.second);
            }
            break;
          }
          case 'wings':
            spawn(K.wings,FLAT,a.set(tip.x,at.y+.04,tip.z),3.2,2.6,.4+sig.linger,pal.light).axis.copy(fwd);
            spawn(K.sparkle,FACE,tip,.9,.9,.25,pal.core);
            break;
          case 'rosary': {
            // One bead lights with each thrust; the cross grows with them; the eleventh opens like a flower.
            if (!c.i) { count = 0; strokes.length = 0; }
            if (!c.last) {
              const p = points[count % points.length].copy(tip);
              strokes.push(spawn(K.bead,FACE,p,.34,.34,until(ctx.lastImpact)+.3,pal.light));
              if (c.i % 5) between(spawn(K.seg,ALONG,p,1,.05,until(ctx.lastImpact)+.3,pal.second,{b:3}),points[(count-1) % points.length],p);
              count++;
              break;
            }
            for (const k of strokes) if (alive(k)) { k.a = 1.2; k.age = 0; k.life = .35; }
            spawn(K.bloom,FACE,tip,1.3,1.3,.45,pal.second);
            scatter(K.sparkle,tip,many,2.4,.4,pal.second);
            break;
          }
          case 'swipe':
            spawn(K.swipe,FACE,target,1.9,1.9,.2+sig.linger,pal.light,{rot:Math.PI});
            break;
        }
        const t = tintFor(id,c,calm);
        if (t) { tint = t; tintAge = 0; veil.color.value.set(t.color); }
        return;
      }
    }
  }

  return {
    has,
    step(raw, step, place) {
      if (!has(raw.id)) return 0;
      let ctx = null;
      return cuesAt(raw,step,c => { ctx ??= place(); cue(raw.id,c,ctx); });
    },
    update(dt, camera, real = dt) {
      time += dt;
      uniforms.time.value = time;
      quads.count = 0;
      for (const s of slots) {
        if (s.age >= s.life) continue;
        s.age += dt;
        if (s.age >= s.life) { if (s === glow) glow = null; if (s === wheel) wheel = null; continue; }
        if (s.v.lengthSq()) { s.p.addScaledVector(s.v,dt); s.v.multiplyScalar(1-1.6*dt); s.v.y -= 1.2*dt; }
        const n = quads.count++;
        pen.position.copy(s.p);
        if (s.align === FACE) {
          pen.quaternion.setFromRotationMatrix(camera.matrixWorld);
          if (s.rot) pen.rotateOnAxis(z,s.rot);
        } else if (s.align === ALONG) {
          normal.setFromMatrixPosition(camera.matrixWorld).sub(s.p);
          side.crossVectors(normal,s.axis);
          if (side.lengthSq() < 1e-10) side.set(0,1,0);
          side.normalize();
          normal.crossVectors(s.axis,side);
          pen.quaternion.setFromRotationMatrix(basis.makeBasis(s.axis,side,normal));
        } else if (s.align === FLAT) {
          side.crossVectors(Y,s.axis).normalize();
          pen.quaternion.setFromRotationMatrix(basis.makeBasis(s.axis,side,Y));
        } else {
          // Upright, in the plane of the way ahead and up.
          side.crossVectors(s.axis,Y).normalize();
          pen.quaternion.setFromRotationMatrix(basis.makeBasis(s.axis,Y,side));
        }
        pen.scale.set(s.len,s.wide,1);
        pen.updateMatrix();
        quads.setMatrixAt(n,pen.matrix);
        quads.setColorAt(n,s.color);
        info.setXYZW(n,s.age/s.life,s.kind,s.a,s.b);
      }
      quads.visible = quads.count > 0;
      if (quads.visible) info.needsUpdate = quads.instanceMatrix.needsUpdate = quads.instanceColor.needsUpdate = true;
      if (tint) {
        tintAge += real;
        veil.alpha.value = tintAt(tint,tintAge);
        if (tintAge >= tint.seconds) tint = null;
      }
      showVeil(Boolean(tint) && veil.alpha.value > 0);
    },
    get shown() { return {quads:quads.count,tint:screen.visible ? veil.alpha.value : 0}; },
    clear() {
      for (const s of slots) s.age = s.life = 0;
      glow = wheel = null;
      strokes.length = 0;
      count = 0;
      tint = null;
      quads.count = 0;
      quads.visible = false;
      showVeil(false);
    },
    warm(camera, point) {
      for (const kind of Object.values(K)) spawn(kind,FACE,point,.01,.01,30,pal.light);
      tint = {seconds:30,alpha:.001};
      tintAge = .01;
      this.update(1/60,camera);
    }
  };
}
