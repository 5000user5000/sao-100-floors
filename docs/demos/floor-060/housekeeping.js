"use strict";
// 整屋與第一人稱看同一組家具。正中從門口到北窗、東側從梯前到梯後留通行空間。
window.travelerTools=function travelerTools(g,dye,deep,ivory,cut,multiple){
  const {box,beam,face,tube,ball}=g,PI=Math.PI,tau=PI*2;
  const oak="#b67443", walnut="#784333", brass="#d6a044", flax="#e7cd91", pine="#895436",
    tea="#b35426", ash="#354152", mint="#90b895", rust="#b65737", porcelain="#fff3cd";
  const wood=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,1);
  const pole=(c,x,z,y,h,r,m=1)=>tube(c,[x,y,z],[x,y+h,z],r,r,10,m);
  const coin=(c,x,y,z,r,m=3)=>tube(c,[x,y,z],[x,y,z+.012],r,r,12,m);
  const arc=(p,r,a)=>[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,p[2]];
  const loop=(p,c,r,w,a=0,b=tau)=>{
    for(let i=0;i<16;i++)tube(c,arc(p,r,a+(b-a)*i/16),arc(p,r,a+(b-a)*(i+1)/16),w,w,5,3);
  };
  // 入口左側的泥靴、紙筒與返家時掛下的布袋。衣架靠牆，不擋通道。
  for(const d of [-1,1]){
    wood(walnut,4.904+d*.228,.367,2.061,.068,.486,.431);
    wood(oak,4.904,.53,2.066+d*.107,.631,.081,.211);
    const a=4.884+d*.105;
    ball(ash,a,.172,1.987,.092,.064,.188);
    tube(walnut,[a,.203,2.036],[a,.421,2.069],.082,.093,8,1);
    pole(oak,a,2.069,.409,.029,.096);
    pole(ash,a,2.069,.438,.004,.076);
    box(brass,a,.331,1.983,.081,.051,.026,3);
  }
  wood(oak,4.907,.246,2.214,.516,.067,.056);
  const bags=(x,y,z,w)=>{
    box(walnut,x,y,z,w,.337,.173,1);
    box(rust,x,y+.034,z-.094,w*.96,.235,.051);
    for(const a of [-1,1]){
      box(oak,x+a*w*.316,y,z-.129,.039,.323,.024,1);
      box(brass,x+a*w*.316,y-.011,z-.151,.066,.061,.017,3);
      box(walnut,x+a*w*.316,y-.011,z-.162,.036,.029,.009,1);
    }
    box(flax,x,y+.102,z-.131,.101,.046,.013);
  };
  bags(4.92,.753,2.075,.428);
  if(!cut){
    wood(walnut,4.886,1.94,2.304,.655,.135,.085);
    for(const d of [-1,0,1])tube(brass,[4.88+d*.224,1.936,2.287],[4.88+d*.224,2.008,2.151],.025,.034,7,3);
    for(const d of [-1,1])beam(pine,[4.882,1.991,2.145],[4.884+d*.217,1.699,2.068],.023,.018);
    box(dye,4.886,1.438,2.073,.526,.541,.051);
    for(let i=-2;i<=2;i++)beam(i%2?deep:dye,[4.886+i*.101,1.656,2.05],[4.886+i*.124,1.086+Math.abs(i)*.026,2.027],.096,.046);
    for(let j=0;j<2;j++)box(flax,4.886,1.182+j*.063,2.005,.551,.013,.021);
  }
  // 北牆的卡座、長桌與兩把矮椅放在室內右邊。現城加層後改用靠牆折桌。
  const seat=5.615,side=-1.736;
  for(const dx of [-.536,.536])for(const dz of [-.122,.122])
    wood(walnut,seat+dx,.32,side+dz-.349,.077,.405,.074);
  wood(oak,seat,.535,side-.369,1.351,.11,.413);
  wood(walnut,seat,.728,side-.554,1.342,.481,.061);
  for(const d of [-1,1]){
    box(dye,seat+d*.331,.625,side-.36,.655,.112,.356);
    box(mint,seat+d*.332,.802,side-.494,.645,.348,.103);
    for(let j=0;j<3;j++)ball(ivory,seat+d*.332+(j-1)*.175,.827,side-.436,.014,.014,.011);
  }
  for(const d of [-1,1])box(d===1?rust:flax,seat+d*.48,.804,side-.335,.294,.279,.104);
  const t=multiple?-1.61:-1.246,x=multiple?5.268:5.843,w=multiple?.791:1.411,top=.896;
  for(const a of [-1,1]){
    for(const b of [-1,1])wood(pine,x+(w/2-.117)*a,.488,t+.209*b,.067,.741,.064);
    wood(walnut,x,.794,t+a*.236,w-.124,.115,.073);
    wood(oak,x,.37,t+.21*a,w-.127,.052,.048);
  }
  for(let i=0;i<4;i++)wood(i===2?"#c38b50":"#bc7b43",x,top-.033,t+.158*(i-1.5),w,.066,.155);
  box(ivory,x-.064,top+.009,t,.216,.017,.632);
  for(const d of [-1,1])box(dye,x-.064+.086*d,top+.021,t,.021,.008,.631);
  if(!multiple)for(const a of [-1,1]){
    const u=x+a*.346,v=t+.544;
    for(const d of [-1,1])for(const k of [-1,1])
      beam(pine,[u+d*.159,.132,v+k*.132],[u+d*.124,.518,v+k*.119],.043,.044);
    wood(oak,u,.521,v,.383,.086,.359);
    box(a===1?deep:dye,u,.586,v,.354,.06,.327);
    for(const d of [-1,1])wood(walnut,u+d*.159,.714,v+.161,.046,.456,.043);
    wood(pine,u,.91,v+.161,.387,.113,.042);
    box(brass,u,.911,v+.186,.089,.067,.012,3);
  }
  // 一壺、兩杯，空椅面對窗外。另一份材料圖壓在小石旁。
  const vase=(c,x,y,z,rs,m=2)=>{
    for(let j=1;j<rs.length;j++){
      const [h0,r0]=rs[j-1],[h,r]=rs[j];
      tube(c,[x,y+h0,z],[x,y+h,z],r0,r,14,m);
    }
  };
  const potX=x+.047,potY=top+.023;
  vase(porcelain,potX,potY,t,[[0,.073],[.039,.123],[.108,.144],[.169,.112],[.196,.083]]);
  pole(deep,potX,t,potY+.185,.019,.099,2);
  pole(brass,potX,t,potY+.202,.018,.089,3);
  ball(dye,potX,potY+.244,t,.037,.038,.037);
  loop([potX+.148,potY+.11,t],deep,.068,.016,-PI*.67,PI*.64);
  tube(porcelain,[potX-.081,potY+.066,t],[potX-.198,potY+.178,t],.059,.022,9,2);
  for(const d of [-1,1]){
    const a=x+d*(multiple?.282:.374),b=t+.052*d;
    pole(dye,a,b,top+.008,.023,.117,2);
    vase(ivory,a,top+.031,b,[[0,.042],[.054,.068],[.098,.072]]);
    pole(tea,a,b,top+.131,.001,.062,2);
    loop([a+.071,top+.088,b],ivory,.029,.01);
  }
  if(!multiple){
    box(flax,x-.369,top+.006,t-.177,.419,.009,.193);
    for(const d of [-1,1])box(deep,x-.369+d*.133,top+.014,t-.177,.009,.001,.139);
    ball(ash,x-.499,top+.039,t-.216,.048,.03,.038,2);
  }
  // 入口右側備放圖筒與壁掛的量尺。移動樓梯夾在東側時不放座地物。
  if(!multiple){
    const a=7.826,b=1.878;
    vase(pine,a,.121,b,[[0,.255],[.541,.291],[.72,.238]]);
    for(const h of [.19,.719])pole(brass,a,b,h,.041,.27,3);
    for(let j=0;j<6;j++){
      const u=a+Math.cos(j)*.239,v=b+Math.sin(j)*.239,y=1.12+.108*(j%3);
      tube(j%2?flax:ivory,[a,.319,b],[u,y,v],.062,.067,9,1);
      pole(oak,u,v,y,.009,.043);
    }
    wood(walnut,7.739,.399,-2.115,.983,.546,.389);
    for(const d of [-1,1]){
      wood(oak,7.739,.668,-2.115+d*.103,1.027,.079,.201);
      box(brass,7.739+d*.367,.441,-1.903,.083,.464,.022,3);
    }
    box(brass,7.739,.514,-1.896,.117,.12,.038,3);
    bags(7.727,.891,-2.116,.481);
  }
  if(!cut){
    // 窗台掛秤與黃銅折尺。橫臥收納靛藍玻璃樣本。
    wood(walnut,6.11,1.011,-2.198,2.98,.067,.246);
    for(const d of [-1,1]) {
      const xx=6.91+.247*d;
      vase(d<0?deep:"#3c8c9a",xx,1.045,-2.17,[[0,.065],[.171,.094],[.216,.042],[.29,.037]],7);
      pole(oak,xx,-2.17,1.331,.047,.039);
    }
    const H=2.624;
    tube(brass,[4.11,H,-2.286],[7.963,H,-2.286],.021,.021,8,3);
    for(const d of [-1,1]) {
      const a=6+d*1.589;
      for(let j=-3;j<=3;j++){
        const f=a+.069*j;
        const strip=(h,p,u=0)=>[f+.068*Math.sin(j*1.7+h)+d*p+u,h,-2.119+.045*Math.cos(j*2.61+h*2.7)];
        for(let k=0;k<2;k++){
          const h=[2.628,1.596,.897],t=[0,.189,.05];
          face(j%2?deep:dye,[strip(h[k],t[k]),strip(h[k],t[k],.094),strip(h[k+1],t[k+1],.094),strip(h[k+1],t[k+1])]);
        }
      }
      box(brass,a+.19*d,1.592,-2.067,.59,.063,.105,3);
    }
    // 牆上的一組旅行紀念。兩個吊環、一卷護蠟的舊街測繪圖。
    for(const d of [-1,1])loop([6.962+d*.112,2.622,2.18],brass,.047,.009);
    for(const d of [-1,1]){
      const x=6.962+d*.112;
      beam(ash,[x,2.66,2.19],[x,2.716,2.379],.018,.024,3);
      beam(walnut,[x,2.59,2.18],[x,2.532,2.18],.017,.029,1);
    }
    wood(oak,6.962,2.53,2.195,.39,.048,.052);
    box(flax,6.962,2.305,2.171,.311,.421,.022);
    for(const d of [-1,1])box(deep,6.962+d*.071,2.348,2.155,.077,.163,.012,2);
    coin(rust,6.962,2.166,2.136,.036);
  }
};
