"use strict";
// 河岸晚班｜藍窗的薄荷、居民的花架、交易用插穗。只讀預覽天候，不更動世界。
window.drawStreetGarden = function drawStreetGarden(g,env,s) {
  const {box,beam,tube,face}=g, {sin,cos,PI}=Math, turn=2*PI;
  const wood="#82543a", cane="#d99d58", brass="#efbd61", teal="#286879", milk="#fff1cd";
  const green=[
    ["#366c56","#539668","#8db754","#a6cf76","#699e4e"],
    ["#275953","#388462","#69af5f","#9acb59","#418970"],
    ["#595d3e","#97823c","#d78a36","#e8b058","#759457"],
    ["#356364","#659b8e","#abcbc2","#deeee6","#7e9892"]
  ][s.season||0];
  const blooms=[
    ["#fff4d4","#fffef0","#efbb7a"],["#345299","#548adc","#a5d8ff"],
    ["#f2792e","#ffc039","#ffe77c"],["#b65276","#eb7e89","#ffb69f"]
  ];
  const winter=s.season===3, wind=11;
  let seed=79831;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  const point=([x,y,z],a,r,h)=>[x+cos(a)*r,y+h,z+sin(a)*r];
  function stem(p,q,r=.006) {
    const a=[r,0,0], b=[0,0,r], move=(u,v)=>u.map((x,i)=>x+v[i]);
    for(const v of [a,b])face(green[0],[p,move(p,v),move(q,v),q],wind);
  }
  // 葉片中央折脊造成受光差。種子固定，切換光線時花序不會換位。
  function leaf(p,a,l,h,wide=false){
    const m=point(p,a,l*.45,h*.64+l*.19),to=point(p,a,l,h);
    const base=point(m,0,0,-l*.076);
    for(const side of [-1,1]){
      const edge=point(base,a+side*PI/2,l*(wide?.395:.243),l*.1*(rng()-.48));
      const c=green[(side===1?2:0)+(rng()>.44?1:0)];
      face(c,[p,edge,m],wind);
      face(c,[m,edge,to],wind);
    }
  }
  function flower(p,k,r,phase=rng()*turn) {
    const palette=blooms[winter?0:k];
    const petal=(a,scale,h)=>[p[0]+cos(a)*r*scale,p[1]+sin(a)*r*scale*.84+h*r,p[2]-sin(a)*r*scale*.54+h*r];
    for(let i=0;i<5;i++){
      const a=phase+i*turn/5;
      face(palette[(i+1)%2+1],[p,petal(a-.57,.725,.12),petal(a,1,.27),petal(a+.57,.725,.12)],wind);
    }
    face(k===2?"#a95724":"#ffb332",Array.from({length:6},(_,i)=>petal(i*turn/6,.33,.218)),wind);
  }
  function sprig(p,a,k,index,bloom=true){
    const tip=point(p,a,k*(.17+rng()*.74),k*(.48+rng()*.61));
    const mid=p.map((v,i)=>.38*v+.62*tip[i]);
    stem(p,tip,.014*k);
    for(const side of [-1,1]){
      leaf(mid,a+side*1.02,k*(.34+rng()*.43),k*(rng()-.43),true);
      leaf(tip,a+side*1.52,k*(.34+rng()*.3),k*(rng()-.32),true);
    }
    if(bloom&&(!winter||rng()>.5)){
      const radius=(.21+rng()*.18)*k,phase=rng()*turn;
      g.onSky(({rain})=>{
        const bud=point(tip,a,.092*k,k*(rain?.134:.262));
        stem(tip,bud,.015*k);
        flower(bud,index,radius,phase);
      });
    } else leaf(tip,a,.34*k,.48*k,true);
  }
  function tuft(p,r,n,c) {
    for(let i=0;i<n;i++){
      const a=i*2.39+.34;
      sprig(point(p,a,r*.47*rng(),0),a,r*(.62+rng()*.62),i%4===1?0:c,i%3!==1);
    }
  }

  // 籃口兩股藤交替穿過縱條，兩片弧形木耳從籃沿提起。
  function basket(x,y,z,r,hanging=0,kind=0){
    const p=[x,y,z],rim=point(p,0,0,r*.84);
    tube("#9d653a",p,rim,.78*r,r,12,1);
    for(let i=0;i<12;i++){
      const angle=i*turn/12;
      const at=(j,h,m)=>point(p,angle+j*turn/12,r*(.79+h*.251+m),r*h);
      face("#dbac6a",[at(-.085,.025,.029),at(.085,.025,.029),at(.085,.84,.03),at(-.085,.84,.03)],1);
      for(let j=0;j<5;j++){
        const H=.046+j*.162;
        const side=((i+j)%2)?1:-1;
        const weft=(s,t)=>at(s,H+t,.028+(s-.5)*side*.05);
        face(j%2?"#e6b977":"#c5874c",[weft(0,0),weft(1,0),weft(1,.115),weft(0,.115)],1);
      }
    }
    tube(cane,point(rim,0,0,-r*.072),rim,r*1.067,r*1.067,12,1);
    tube("#4f392b",rim,point(rim,0,0,.012),r*.918,r*.925,12,2);
    if(hanging){
      for(let i=0;i<3;i++)beam(wood,point(rim,i*turn/3,r*.98,0),[x,hanging,z],.014,.014,1);
      tube(brass,[x,hanging-.064,z],[x,hanging+.011,z],.03,.031,7,3);
    } else {
      const arch=t=>[x+r*.962*cos(t),rim[1]+r*1.36*sin(t),z];
      for(let j=0;j<10;j++)beam(cane,arch(j*PI/10),arch((j+1)*PI/10),r*.097);
    }
    tuft(rim,r*.966,9,kind);
  }
  function trailing(x,y,z,n,length,c){
    for(let j=0;j<n;j++){
      let p=[x+(j-(n-1)/2)*.131,y,z];
      const steps=6+(j+1)%4;
      const dy=(.64+rng()*.38)*length/steps;
      for(let k=0;k<steps;k++){
        const q=[p[0]+.046*sin(k+j*1.4),p[1]-dy,p[2]+.03*cos(j-k)];
        stem(p,q);
        leaf(q,k%2?.51:2.73,.113+rng()*.059,-.055-rng()*.06,true);
        if(!winter&&(k+j)%3===0)flower(point(q,PI/2,.029,0),c,.053+rng()*.032);
        p=q;
      }
    }
  }

  // 柱花沿木柱纏繞，留出屋簷下的燈、門鎖與走道。
  function vine(x,z,bottom,top,r,c,n){
    let p=[x,bottom,z+r];
    for(let i=0;i<n;i++){
      const t=(i+1)/n,angle=PI*.5+turn*t*1.85;
      const q=[x+cos(angle)*r,bottom+(top-bottom)*t,z+sin(angle)*r];
      stem(p,q,.012);
      for(let side=-1;side<=1;side++){
        const a=angle+side*1.018;
        leaf(q,a,r*(.62+rng()*.84),r*(rng()-.59),true);
        if(i%4===0)leaf(q,a+.28,.091,.17);
      }
      if(i%3===1&&(!winter||i%5===1)){
        const bud=point(q,angle,r*.945,.081);
        stem(q,bud);
        flower(bud,c,.085);
        flower(point(bud,angle+PI*.5,.097,-.04),i%2?0:c,.063);
      }
      p=q;
    }
  }
  function boxBed(x,y,z,w,c,n){
    box(wood,x,y-.12,z,w,.21,.235,1);
    box("#b17c49",x,y-.034,z,w+.042,.068,.276,1);
    box(winter?"#d8e5df":"#584335",x,y,z,w-.036,.023,.218,2);
    for(const u of [-1,1]){
      const x1=x+u*(w*.5-.117);
      box(teal,x1,y-.134,z,.048,.236,.287,3);
      box(brass,x1,y-.11,z+.147,.026,.032,.018,3);
      beam(teal,[x1,y-.383,z-.163],[x1,y-.226,z+.106],.045,.045,3);
    }
    for(let j=0;j<n;j++){
      const u=x+(j/(n-1)-.5)*(w-.165);
      sprig([u,y,z+.028],j%2?.931:2.52,.155+.079*rng(),j%3===0?0:c);
    }
    trailing(x,y,z+.151,4,.534,c);
  }
  // 小花木分枝，採用圓錐花序，從地面和高處都能看到節點。
  function spray(x,y,z,r,c) {
    const base=[x,y,z];
    for(let i=0;i<4;i++){
      const a=2.39*i;
      const tip=point(base,a,r*(.312+rng()*.526),r*(1.2+rng()*.85));
      stem(base,tip,.031);
      for(let j=0;j<9;j++){
        const angle=a+j*2.31;
        leaf(point(tip,angle,0,-.045*j),angle,r*(.37+rng()*.64),r*(rng()-.54),true);
      }
      if(winter){
        leaf(tip,a,r*.495,r*.395);
      }else for(let j=0;j<6;j++){
        const angle=a+j*2.4;
        const bud=point(tip,angle,r*.285,r*(.11+j*.071));
        stem(tip,bud,.006);
        flower(bud,j%4?c:0,r*.244);
      }
    }
  }
  // 戶外燒製的青釉矮盆，帶兩道收口和壓紋。
  function glaze(x,y,z,r,c){
    const p=[x,y,z],at=h=>point(p,0,0,h*r);
    tube(teal,p,at(.18),r*.76,r*.786,12,2);
    tube("#c0e5d5",at(.18),at(.878),r*.754,r*.955,12,2);
    tube(teal,at(.878),at(1.03),r,r,12,2);
    tube(brass,at(1.03),at(1.071),r,r,12,3);
    tube(wood,at(1.068),at(1.08),r*.906,r*.906,12,2);
    for(let i=0;i<12;i++){
      const a=turn*(i+.5)/12;
      const f=(d,h)=>point(at(h),a+d,r*(.734+.292*h),0);
      face(teal,[f(.0,.79),f(.163,.54),f(.0,.293),f(-.163,.54)],2);
    }
    tuft(at(1.08),r*1.17,12,c);
  }

  // 門廊一側栽薄荷，另一側讓出完整門片。圓窗前保持兩條回光視線。
  vine(-9,3.913,.467,3.139,.167,1,24);
  vine(-4,3.913,.487,3.091,.141,2,18);
  for(const x of [-8.99,-8.705,-5.843,-4.238]){
    tuft([x,3.242,4.348],.221,6,1);
    trailing(x,3.242,4.382,2,x===-8.99?.907:.474,1);
  }
  basket(-8.626,.398,3.672,.258,0,1);
  glaze(-6.32,.398,3.252,.207,2);
  const herb=[-6.447,.946,2.851];
  tube("#9f553a",herb,point(herb,0,0,.198),.105,.132,12,2);
  tube("#d6875f",point(herb,0,0,.163),point(herb,0,0,.213),.149,.149,12,2);
  for(let j=0;j<7;j++)sprig(point(herb,j*2.39,.052,.202),j*.91,.168,0,false);
  // 從側窗往外看到沿牆花槽，與曬葉架分置。
  for(const [x,z,c] of [[-8.46,-3.84,1],[-2.81,1.34,2],[2.94,1.21,1]]){
    for(let i=-1;i<=1;i++){
      const a=x+.152*sin(i*1.96);
      spray(a,.426,z+i*.677,i===0?.456:.349,i===-1?3:c);
      tuft([a-.169,.43,z+i*.66],.27,5,i===0?0:c);
    }
  }

  // 備料間一對吊籃繫於橫樑，留下中間的吊燈與木料搬運口。
  for(const side of [-1,1]){
    const x=side*1.38;
    const seated=s.goods?.bench==="porch"&&(side<0||s.goods.second);
    basket(x,seated?2.37:2.08,.456,.252,3.305,side===1?1:2);
    trailing(x,seated?2.573:2.283,.715,3,seated?.491:.774,side===1?1:2);
    vine(side*2.041,.035,.222,2.55,.151,0,14);
  }
  // 備料與運送紀錄用真實紙片與繫帶表現，旁邊留著已封籤的分株。
  basket(-1.631,.876,.293,.208,0,0);
  for(let i=0;i<3;i++){
    const x=1.564+(i-1)*.205;
    tube(i===1?milk:"#e9d3a1",[x,.975,.094],[x,.975,.492],.088,.088,12,0);
    tube(teal,[x,.975,.242],[x,.975,.309],.099,.099,12,1);
    tube(wood,[x,.975,.492],[x,.975,.498],.052,.052,10,0);
  }
  box(milk,1.556,1.064,.373,.334,.017,.213);
  for(let j=0;j<3;j++)box(teal,1.529,1.075,.335+j*.042,.167,.009,.008);
  tube("#bb4937",[1.69,1.072,.39],[1.69,1.089,.39],.037,.037,8,2);

  // 住宅的矮花槽隨設計降窗，不因樓層剖面懸空。樓梯與室內保留原布置。
  const low=s.house?.material===3;
  for(const x of [4.414,7.586])boxBed(x,low?.551:.955,2.666,1.285,x<6?1:2,11);
  if(s.cut!==1)vine(8.417,2.496,.147,2.978,.124,1,17);

  // 交易區雙攤展示有貨籤的插穗，製造區的紫穗從門柱延伸至梁端。
  for(const [x,c] of [[-16.762,2],[-13.712,1]]){
    vine(x,2.477,.512,2.411,.148,c,18);
    const center=x< -15?x-.415:x+.415;
    tuft([center,2.737,2.637],.239,10,c);
    trailing(center,2.698,2.801,4,.655,c);
  }
  boxBed(-19.23,3.898,.796,2.22,3,14);
  vine(-18.62,4.581,.101,3.04,.123,2,16);
  for(const [x,c] of [[11.449,2],[17.36,1]]){
    vine(x,2.217,.302,3.154,.172,c,21);
    const center=x<14?x+1.592:x-1.592;
    box(wood,center,3.273,2.41,.625,.142,.186,1);
    tuft([center,3.339,2.41],.223,8,c);
    trailing(center,3.298,2.504,4,.952,c);
  }
  // 建材攤樣籤夾在櫃邊，工坊的小盆避開手刨與成品。
  for(const [x,c] of [[-17.08,1],[-13.47,2]]){
    box(wood,x,1.189,2.435,.035,.357,.036,1);
    box(milk,x,1.345,2.464,.228,.151,.029,0);
    flower([x,1.343,2.499],c,.071);
    tube(brass,[x,1.392,2.461],[x,1.392,2.495],.015,.012,7,3);
  }
  glaze(13.296,1.116,2.131,.144,2);
};
