// 麥路外倉。每排屋舍各自合批，只有受風的葉輪每幀轉動。
import {Kit,mat4 as M} from './build.js';
import {granary,barrel,crate} from './street.js';
import {seals,bins} from './ledger.js';
const rows=[
 [-169,72,0,[-1,0,1]],[-149,147,Math.PI,[-1,0,1,2]],
 [126,139,Math.PI,[-2,-1,0,1,2]],[-162,-85,0,[-1,0,1,2]],[87,-132,0,[-1,0,1,2]]
];
const mills=[[-142,74],[165,115]];
const plots=rows.flatMap(([x,z,,lots])=>lots.map(n=>[x+n*11,z])).concat(mills);
export const reserved=(x,z)=>plots.some(([a,b])=>Math.abs(x-a)<5.3&&Math.abs(z-b)<5.3);
const gold='#e5b454',oak='#633e2c',wine='#ac3540',jade='#188486';
function mill(W,g,k,x,z,i){
  const y=W.ground(x,z);
  k.at(M(x,y,z),()=>{
    k.cyl('stone',4.4,3.6,8,M(0,1,0),'#b5a793',12);
    k.cyl('plaster',3.6,2.6,10,M(0,10,0),'#efd6a6',12);
    k.cyl('slate',3.8,.2,5,M(0,17.5,0),i?jade:wine,12);
    for(const h of [5,10,15])k.cyl('wood',4.4-h*.1,4.4-h*.1,.45,M(0,h,0),oak,12);
    for(let j=0;j<12;j++)k.at(M(0,0,0,0,j*Math.PI/6),()=>{
      k.beam('wood',[0,5,3.55],[0,15,2.6],.21,.22,oak);
      k.box('glass',.65,1.55,.2,M(.73,7.6,3.19,-.1),'#ffcf74');
    });
    k.cyl('brass',.4,.4,5,M(0,12,2,Math.PI/2),gold,12);
  });
  W.col.circle(x,z,4.1);
  const b=new Kit();
  for(let j=0;j<6;j++)b.at(M(0,0,0,0,0,j*Math.PI/3),()=>{
    b.box('wood',.25,9,.27,M(0,4.5,0),oak);
    for(let a=0;a<6;a++){
      b.box('cloth',1.65,.97,.08,M(.87,3.35+a,0,0,.21),a===4?(i?jade:wine):'#fff0bb');
      b.box('wood',1.98,.08,.12,M(.87,3.85+a,.07,0,.21),oak);
    }
    b.beam('brass',[0,2,0],[1.7,3,-.1],.09,.1,gold);
  });
  b.cyl('brass',1,.52,.84,M(0,0,.36,Math.PI/2),gold,16);
  const hub=b.build(W.mats,{cast:false});hub.position.set(x,y+12,z+4.5);g.add(hub);
  W.anim.push(dt=>hub.rotation.z-=dt*(.24+W.gust*.5));
}
export function buildFreight(W,g,smoke,lantern){
  let id=0;
  for(const [a,z,r,lots] of rows){
    const k=new Kit();k.smoke=smoke;
    for(const n of lots){
      const x=a+11*n,y=W.ground(x,z),i=id++;
      k.at(M(x,y,z,0,r),()=>{
        k.box('stone',7.6,4,7.6,M(0,-1.88,0),'#978778');
        granary(k,{w:7,d:7,floors:1+i%3,seed:81+i,pal:i,gable:['step','bell','plain'][i%3]});
        barrel(k,2,0,4,.86);crate(k,2.8,0,4,.7);
        lantern(k,-2,2.6,4,1.28);
      });
      W.col.box(x,z,7.6,7.6,r,18);
      W.halo.push([x-2*Math.cos(r),y+2.6,z+4*Math.cos(r),1.15]);
    }
    g.add(k.build(W.mats,{still:true}));
  }
  const k=new Kit();
  mills.forEach(([x,z],i)=>mill(W,g,k,x,z,i));
  for(const p of [...seals,...bins]){
    const {x,z,mat}=p,y=W.floorY(x,z),h=mat?1.56:2.13;
    k.at(M(x,y,z),()=>{
      if(mat){
        crate(k,0,0,0);
        for(const a of [-.3,.3])k.box('cloth',.13,1.05,1.05,M(a,.51,0),jade);
      }else{
        k.cyl('stone',.39,.28,.6,M(0,.08,0),'#c6b69c',8);
        k.box('wood',.16,1.75,.16,M(0,.94,0),oak);
        k.box('cloth',.59,.85,.1,M(0,1.14,0),wine);
        k.box('brass',.78,.08,.16,M(0,1.56,0),gold);
      }
      for(const a of [0,Math.PI/2])k.at(M(0,h,0,0,a,Math.PI/4),()=>{
        for(const s of [-.3,.3]){
          k.box('brass',.66,.06,.06,M(0,s,0),gold);
          k.box('brass',.06,.66,.06,M(s,0,0),gold);
        }
      });
      k.box('glow',.26,.26,.26,M(0,h,0,.65,0,.78),mat?'#58ffed':'#ffd050');
    });
    W.halo.push([x,y+h,z,.86]);
  }
  g.add(k.build(W.mats,{still:true}));
}
