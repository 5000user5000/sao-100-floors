"use strict";
// 第一盞岸燈與既有棧橋在 slipway.js。新燈的轉心、鑄座、雨罩和標尺都固定在外緣同一根木樁。
const QuayLight=(()=>{
  const blue="#225271",deep="#143c51",pine="#733f29",oak="#cb8c45",copper="#bf7748";
  const bronze="#995532",gold="#efb553",edge="#ffdd94",green="#388c89",jade="#6ba881";
  const side=[-1,1];
  function draw(g,c){
    if(!c?.base)return;
    const kit=StreetWork.get("beacon"),[x,y,z]=kit.head;
    const P=(u,h,w)=>[x+u,y+h,z+w],Q=(color,pts,m)=>g.face(color,pts.map(a=>P(...a)),m);
    const box=(color,u,h,w,a,b,d,m=3)=>g.box(color,...P(u,h,w),a,b,d,m);
    const link=(color,a,b,r,d=r,m=3)=>g.beam(color,P(...a),P(...b),r,d,m);
    const round=(color,h1,h2,r1,r2,m=3,n=12)=>g.tube(color,P(0,h1,0),P(0,h2,0),r1,r2,n,m);
    const vertex=(r,h,angle)=>[r*Math.sin(angle),h,r*Math.cos(angle)];
    // 銅腳跨在木板和外側檻木。鼓座和三組不同深淺的刻痕留在岸上，不隨轉燈走。
    box(pine,0,-1.402,.01,.287,.35,.322,1);
    box(deep,0,-1.178,-.058,.462,.094,.414);
    box(copper,0,-1.109,-.058,.441,.036,.374);
    round(blue,-1.1,-.949,.194,.123);
    round(pine,-.95,-.481,.112,.108,1,8);
    for(const i of side){
      for(const j of side){
        const u=i*.174,w=j*.122-.047;
        g.tube(gold,P(u,-1.095,w),P(u,-1.067,w),.023,.019,6,3);
        link(blue,[u,-1.089,w],[i*.076,-.783,j*.075],.049,.028);
      }
      link(oak,[.105*i,-.92,0],[.105*i,-.582,0],.019,.025,1);
      link(green,[0,-.924,.109*i],[0,-.576,.109*i],.047,.014);
    }
    for(const h of [-.939,-.611,-.562])round(gold,h,h+.022,.132,.129);
    round(blue,-.545,-.442,.131,.261);
    round(deep,-.447,-.383,.263,.263);
    round(gold,-.384,-.369,.255,.249);
    round(blue,-.369,-.353,.222,.222);
    for(let i=0;i<3;i++)for(let n=0;n<=i;n++){
      const a=kit.angles[i]+.092*(n-i*.5);
      link(edge,vertex(.191,-.348,a),vertex(.249,-.348,a),.012,.013);
    }
    if(!c.glass)return;
    const cap=c.plan==="cap";
    // 金屬隨 50、51 材質轉動，52 是兩道狹窗的光芯。前簷和背板讓逆向只能看到外殼。
    round(copper,-.351,-.311,.16,.176,51);
    round(cap?deep:green,-.316,-.248,.174,.222,51);
    round(gold,-.255,-.237,.225,.226,51);
    link(gold,[0,-.325,0],[0,-.325,.292],.034,.04,51);
    Q(edge,[[-.052,-.304,.231],[.052,-.304,.231],[0,-.304,.318]],51);
    box(deep,0,0,-.075,.365,.488,.137,51);
    for(const n of side){
      const u=n*.184;
      box(cap?pine:deep,u,0,.017,.035,.472,.257,50);
      box(gold,.192*n,0,-.09,.034,.437,.022,51);
      box(green,n*.171,0,.147,.047,.481,.022,51);
      box(gold,n*.153,0,.164,.008,.445,.014,51);
      box(cap?"#ffdd8f":"#ceffda",n*.082,.006,.032,.133,cap?.307:.423,.03,52);
      for(const h of (cap?[-.167,.174]:[-.215,.231])){
        box(cap?copper:green,n*.078,h,.093,.15,.019,.148,51);
        box(edge,n*.078,h,.171,.15,.017,.015,51);
      }
      if(cap){
        for(const h of [-.201,.206])box(blue,n*.075,h,.117,.174,.049,.098,51);
      }else{
        const leaf=[[n*.186,-.204,.088],[n*.303,-.055,.033],[n*.267,.158,-.04],[n*.207,.309,-.119]];
        const mid=[n*.221,.017,.088];
        Q(jade,[leaf[0],leaf[1],mid],51);
        Q(green,[leaf[1],leaf[2],mid],51);Q(blue,[leaf[2],leaf[3],mid],51);
        link(gold,leaf[0],mid,.013,.015,51);link(gold,mid,leaf[3],.012,.013,51);
      }
      for(const h of [-.166,.166])
        g.tube(gold,P(.196*n,h,.064),P(.214*n,h,.064),.017,.017,8,51);
    }
    box(bronze,0,0,.077,.029,.463,.162,51);
    box(gold,0,0,.163,.018,.455,.012,51);
    box(green,0,0,-.148,.255,.29,.023,51);
    for(const n of side)box(edge,n*.049,0,-.163,.029,.149,.013,51);
    round(gold,.24,.26,.246,.248,51);
    round(cap?bronze:deep,.263,.289,.303,.335,51);
    round(cap?copper:green,.289,cap?.413:.549,.337,.073,51);
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25;
      link(cap?gold:jade,vertex(.344,.295,a),vertex(.063,cap?.42:.556,a),.016,.016,51);
    }
    const top=cap?.412:.548;
    round(blue,top,top+.046,.09,.055,51);
    round(edge,top+.043,top+.077,.056,.029,51);
    // 上鎖才穿上橫銷，伸向人行面，從橋的這一頭也看得出來。
    if(c.locked){
      g.tube(bronze,P(-.196,-.423,-.244),P(.196,-.423,-.244),.034,.034,10,3);
      for(const a of side)box(edge,a*.141,-.423,-.244,.031,.084,.075);
      box(blue,0,-.521,-.273,.147,.167,.031);
      for(const i of side)box(gold,i*.033,-.521,-.294,.018,.087,.012);
    }
  }
  return {draw};
})();
