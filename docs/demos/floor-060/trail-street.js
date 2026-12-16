"use strict";
// 載窗車、西北空地與背風坪石階。可直接從背面檢視，不用背景照片替代可走面。
const TrailStreet=(()=>{
  const iron="#245166",shade="#154252",teal="#338679",tile="#456e87",fog="#cddece";
  const dark="#553b31",pine="#96613e",oak="#c18551",fir="#e8b77e",cream="#fff2cf",gold="#e4af50",edge="#ffe2a2",red="#bd5d40";
  const sides=[-1,1],pi=Math.PI,cos=Math.cos,sin=Math.sin;
  function lamp(g,x,y,z,luminous=true){
    const {box,tube}=g;
    tube(iron,[x,y-.301,z],[x,y-.207,z],.049,.159,8,3);
    tube(luminous?"#ffe18f":"#c6e6dd",[x,y-.21,z],[x,y+.183,z],.123,.186,8,luminous?4:7);
    tube(shade,[x,y+.179,z],[x,y+.336,z],.229,.073,8,3);
    for(const i of sides)for(const j of sides)g.beam(gold,[x+i*.086,y-.237,z+j*.086],[x+i*.133,y+.181,z+j*.133],.017,.018,3);
    box(gold,x,y+.181,z,.319,.027,.319,3);
  }
  function wheel(g,x,y,z,r){
    const {tube,beam}=g;
    const disc=(m,c,l,w,t)=>tube(c,[x-l,y,z],[x+l,y,z],w,w,t,m);
    // 輪圈由逐段胎面組成，從側邊能看穿輪輻。
    const point=(t,k)=>[x,y+cos(t)*r*k,z+sin(t)*r*k];
    for(let i=0;i<20;i++){
      const a=i*pi/10,b=a+pi/10;
      beam(iron,point(a,1),point(b,1),.087,.115,3);
      beam(oak,point(a,.891),point(b,.891),.073,.108,1);
      if(i%2===0)beam(fir,point(a,.12),point(a,.85),.05,.05,1);
    }
    disc(1,pine,.126,.164*r/.39,12);
    disc(3,gold,.136,.096*r/.39,12);
    disc(3,shade,.147,.058*r/.39,12);
  }
  function mint(g,x,y,z,k=1){
    const {tube,ball,beam,face}=g;
    const q=(a,b,c)=>[x+a*k,y+b*k,z+c*k];
    tube("#995237",q(0,0,0),q(0,.245,0),.133*k,.189*k,14,2);
    tube("#d48859",q(0,.235,0),q(0,.288,0),.204*k,.202*k,14,2);
    tube("#594133",q(0,.289,0),q(0,.293,0),.17*k,.17*k,14,2);
    for(let j=0;j<7;j++){
      const a=j*2.397,c=cos(a),s=sin(a),h=.52+.208*(j%3)/2;
      const stem=(r,v)=>q(c*r,v,s*r);
      beam("#66974f",stem(.059,.288),stem(.124,h),.016*k);
      for(const dir of sides)for(let b=0;b<2;b++){
        const point=(t,w)=>q(c*(.097+t*.085*dir)-s*(t*.12+w*.06),h-.144*b+t*.057+Math.abs(w)*.018,s*(.097+t*.085*dir)+c*(t*.12+w*.06));
        for(const n of sides)face(["#2d8262","#67ab60","#9fcf61"][(j+b+(n<0?1:0))%3],[point(0,0),point(.37,n),point(.824,n*.58),point(1,0)],55);
      }
    }
  }
  // 與背風坪安裝後的藍窗同樣採用十二道放射小窗、十字中梃及下方月牙扣。
  function windowFrame(g,x,y,z,r,onCart=false){
    const {tube,beam,box,face}=g;
    const pt=(u,v,d)=>[x+r*u,y+r*v,z+d];
    const ring=(a,k,d)=>pt(k*cos(a),k*sin(a),d);
    const band=(col,k,j,w,h,m)=>{
      for(let i=0;i<72;i++){
        const a=i*pi/36,b=(i+1)*pi/36;
        face(col,[ring(a,k,w),ring(b,k,w),ring(b,j,h),ring(a,j,h)],m);
      }
    };
    band(pine,1.079,1.079,-.098,.098,1);
    band("#275879",.896,.896,-.156,.156,1);
    if(!onCart)tube("#3186af",pt(0,0,-.026),pt(0,0,.026),r*.91,r*.91,72,7);
    for(const n of sides){
      const contour=[
        [1.079,.098,oak,1],[1.049,.13,iron,3],[1.019,.14,"#26628b",1],
        [.992,.15,gold,3],[.981,.153,"#a27136",3],[.973,.147,"#1c6082",1],
        [.934,.145,shade,3],[.916,.136,teal,1],[.896,.156,iron,3]
      ];
      for(let i=1;i<contour.length;i++){
        const [a,d,c,m]=contour[i-1],[b,e]=contour[i];band(c,a,b,d*n,e*n,m);
      }
      band(cream,.764,.739,.077*n,.077*n,1);
      band("#c7ac77",.739,.739,.076*n,.022*n,3);
      band("#327491",.764,.764,.072*n,.024*n,1);
      band(gold,.233,.204,.131*n,.131*n,3);
      band("#b58543",.204,.204,.131*n,.075*n,3);
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        tube(cream,ring(a,.747,.046*n),ring(a,.913,.046*n),.012,.014,9,1);
        tube(gold,ring(a,1.007,.128*n),ring(a,1.007,.158*n),.02,.017,10,3);
        tube(iron,ring(a,1.007,.156*n),ring(a,1.007,.16*n),.008,.008,8,3);
      }
      for(const k of sides){
        beam("#185270",pt(0,0,.047*n),pt(0,k*.909,.047*n),.055,.074,1);
        beam("#185270",pt(0,0,.046*n),pt(k*.909,0,.046*n),.047,.073,1);
        for(const h of sides){
          const u=.861*h,v=.439*k;
          box("#1e4c64",x+u*r,y+v*r,z+.158*n,.133,.137,.026,3);
          tube(gold,pt(u,v-.089,.186*n),pt(u,v+.089,.186*n),.028,.028,9,3);
          for(const j of sides)tube(iron,pt(u,v+j*.063,.186*n),pt(u,v+j*.076,.186*n),.031,.031,10,3);
        }
      }
      // 扣手避開中央透光處，開窗時可夾住兩扇。
      box("#aa7844",x,y-.341*r,z+.104*n,.09,.193,.049,3);
      box(gold,x,y-.341*r,z+.134*n,.069,.172,.016,3);
      for(const h of sides)tube(iron,pt(0,-.341+h*.074,.138*n),pt(0,-.341+h*.074,.151*n),.009,.009,8,3);
      tube(iron,pt(0,-.34,.141*n),pt(0,-.34,.189*n),.026,.027,10,3);
      tube(gold,pt(0,-.34,.185*n),pt(.147*n,-.289,.21*n),.02,.032,10,3);
    }
  }
  function glazing(g){
    const point=a=>[.797*cos(a),1.751+.797*sin(a),0];
    for(let j=0;j<72;j++)g.face("#2574a1",[[0,1.751,0],point(j*pi/36),point((j+1)*pi/36)],56);
  }
  function cart(g,x,z,windowOn=true,rolling=false){
    const {box,tube,beam}=g;
    for(let j=0;j<8;j++)box(j%2?oak:fir,x,.771,z-.573+j*.163,rolling==="window"?1.936:2.087,.087,.158,1);
    for(const d of sides){
      box(pine,x+d*.785,.615,z,.16,.219,1.723,1);
      box(iron,x,.65,z+d*.501,2.042,.107,.114,3);
      if(!rolling)for(const n of sides)wheel(g,x+d*1.037,.373,z+n*.443,.351);
      if(windowOn){
        box(oak,x+d*.868,1.344,z,.114,1.127,.326,1);
        beam(pine,[x+d*.834,.847,z+.584],[x+d*.859,1.633,z+.11],.095,.095,1);
        beam(pine,[x+d*.834,.847,z-.584],[x+d*.859,1.633,z-.11],.095,.095,1);
        box(gold,x+d*.863,1.869,z,.128,.076,.329,3);
        for(const n of sides)beam("#cf9b5b",[x+d*.845,.867,z+n*.642],[x+d*.749,2.315,z+n*.156],.038,.037,1);
      }
    }
    if(rolling===true){
      // 同一副車台裝木料，後把正對推車人的掌心。車輪由繪製器分開轉。
      for(const d of sides){
        beam(oak,[x+d*.49,.537,z-.235],[x+d*.49,1.28,z-1.468],.079,.083,1);
        for(const k of sides)beam(iron,[x+d*.741,.857,z+k*.525],[x+d*.741,1.535,z+k*.525],.043,.043,3);
        beam(cream,[x+d*.741,1.523,z-.521],[x+d*.741,1.523,z+.521],.061,.045,0);
      }
      tube(dark,[x-.7,1.28,z-1.474],[x+.7,1.28,z-1.474],.041,.041,10,1);
      for(const d of sides)tube(iron,[x-1.041,.373,z+d*.443],[x+1.041,.373,z+d*.443],.062,.062,8,3);
    }
    if(windowOn){
      windowFrame(g,x,1.751,z,.883,rolling==="window");
      for(let i=-2;i<=2;i++)box(i%2?teal:cream,x+i*.379,.652,z+.691,.378,.17,.038,0);
      box(cream,x+.696,.695,z+.728,.19,.289,.023,2);
      tube("#a14234",[x+.696,.676,z+.749],[x+.696,.676,z+.766],.059,.06,10,1);
    }else for(let i=0;i<5;i++)for(let k=0;k<3;k++){
      const w=1.197-.036*i;
      tube(i%2?pine:oak,[x-w,.948+.225*k,z-.48+i*.233],[x+w,.948+.225*k,z-.48+i*.233],.11,.111,9,1);
    }
  }
  // 車架的原點在地面上，旋轉時扣回軸心高度。外圈單獨建成閉合輪箍。
  function tyre(g){
    const {face,beam,tube}=g, r=WindowRide.wheel;
    const at=(angle,x,h)=>[x,cos(angle)*h,sin(angle)*h];
    const profile=[[-.055,r-.047],[-.055,r-.009],[-.044,r],[.044,r],[.055,r-.009],[.055,r-.047]];
    for(let i=0;i<64;i++){
      const a=i*pi/32,b=(i+1)*pi/32;
      for(let j=0;j<profile.length;j++){
        const p=profile[j],q=profile[(j+1)%profile.length];
        face(j===2?"#405765":j===1||j===3?"#ac9676":iron,[at(a,...p),at(a,...q),at(b,...q),at(b,...p)],3);
      }
      if(i%4===0)for(const d of sides){
        const top=at(a,d*.058,r-.029),end=at(a,d*.047,r-.029);
        tube(i===0?gold:"#c9b799",end,top,.012,.012,7,3);
      }
    }
    for(let i=0;i<32;i++){
      const a=i*pi/16,b=a+pi/16;
      beam(i%4?oak:pine,at(a,0,.312),at(b,0,.312),.091,.078,1);
      if(i%4===0)beam(fir,at(a,0,.085),at(a,0,.3),.041,.048,1);
    }
    for(const [c,w,h,m] of [[pine,.118,.129,1],[gold,.14,.089,3],[iron,.153,.059,3],[edge,.158,.032,3]])
      tube(c,[-w,0,0],[w,0,0],h,h,14,m);
    for(const d of sides)beam(teal,at(0,d*.026,.131),at(0,d*.026,.221),.021,.047,0);
  }
  function hauling(g){
    const {tube,beam,box}=g,[x,h,z]=WindowRide.rail;
    cart(g,0,0,true,"window");
    for(const d of sides){
      const w=d*.443;
      tube(iron,[-1.041,.373,w],[1.041,.373,w],.052,.052,12,3);
      for(const k of sides){
        box(pine,k*.78,.481,w,.144,.215,.175,1);
        box(iron,k*.789,.368,w,.159,.1,.183,3);
      }
      beam(iron,[x+d*.335,.61,.486],[x+d*.336,h,z],.045,.046,3);
      tube(iron,[x+d*.362,h,z],[x+d*.323,h,z],.044,.044,9,3);
      for(let i=0;i<5;i++)tube(i%2?fir:oak,[x+d*(.192+i*.024),h,z],[x+d*(.216+i*.024),h,z],.036,.036,12,1);
    }
    tube(dark,[x-.365,h,z],[x+.365,h,z],.032,.032,12,1);
    const [a,b,c]=WindowRide.strap;
    beam(dark,[-.811,1.754,.104],[a,b,c],.066,.064,1);
    tube(gold,[a-.053,b,c],[a+.054,b,c],.046,.046,10,3);
    // 繞過扣環的雙股束帶連到車床，只有多出的繩尾下垂。
    for(const d of sides){
      const toe=[-.84+d*.017,.837,.593];
      tube("#dda355",toe,[a+d*.013,b,c],.016,.016,8,1);
      tube(fir,[a+d*.013,b,c],[-.628+d*.018,2.505,.156],.014,.014,7,1);
      tube(gold,[-.839,.797,.598],toe,.041,.037,9,3);
    }
    box(gold,-.922,1.77,.209,.104,.176,.04,3);
  }
  function endKnot(g){
    const {tube,ball}=g;
    for(let j=0;j<17;j++){
      const p=k=>[cos(k*.743)*.009,-.0337*k,sin(k*.743)*.011];
      tube(j%3?fir:"#cf8c44",p(j),p(j+1),.018,.018,8,1);
    }
    for(let i=0;i<4;i++)ball(i%2?gold:"#b74836",0,-.55-i*.024,.006,.036,.024,.036,1);
    for(let i=0;i<8;i++)tube(i%2?red:"#ef914a",[0,-.628,0],[.034*cos(i*2.4),-.742+.013*(i%3),.042*sin(i*2.4)],.014,.009,6,0);
  }
  function seam(g){
    const {z,half,height}=WindowRide.seam;
    for(let i=-6;i<=6;i++){
      g.box(i%2?"#aa9977":"#ac8e65",i*.384,height*.5-.002,z,.382,height,half*2,2);
      g.tube(iron,[i*.384,.03,z],[i*.384,.035,z],.019,.019,7,3);
      for(const d of sides)g.box(gold,i*.384,.026,z+d*(half-.014),.38,.014,.014,3);
    }
  }
  function facade(g,x,z,w,h,turn,n){
    const {beam,box,face,tube,dusk}=g;
    const stone=["#e3be8f","#eadac0","#bbd0c0","#e7cbb0","#debda5"][n%5];
    const paint=[teal,"#426281","#315764","#975448","#408294"][n%5];
    const co=Math.round(cos(turn)),si=Math.round(sin(turn));
    const at=(a,b,c)=>[x+co*a+si*c,b,z-si*a+co*c];
    const block=(col,u,v,q,W,H,D,m=1)=>box(col,...at(u,v,q),si?D:W,H,si?W:D,m);
    const floor=h*.486;
    block(stone,0,(h-1.6)*.5,-2.29,w,h+1.6,4.571,2);
    block("#92826c",0,.238,.037,w,.583,.16,2);
    for(const d of sides){
      block(pine,d*(w*.5-.164),h*.5,.072,.163,h,.213);
      block(paint,d*(w*.5-.164),.921,.084,.186,.46,.256);
      for(const y of [1.793,floor+(h-floor)*.5]){
        const u=d*w*.244,rw=Math.min(w*.227,1.291),rh=1.461;
        block(pine,u,y,.082,rw+.217,rh+.18,.182);
        const glass=n%2?dusk("#8ebdcb","#f5bf78",4):dusk("#a7d0ca","#76999a",7);
        block(glass,u,y,.183,rw,rh,.041,7);
        for(const s of sides){
          block(paint,u+s*rw*.383,y,.223,.06,1.49,.071);
          block(cream,u+s*rw*.525,y,.253,.061,1.588,.074);
        }
        block(cream,u,y,.224,rw,.063,.072);block(cream,u,y,.226,.054,rh,.092);
        block(paint,u,y-.827,.291,rw+.448,.114,.363);
        block(oak,u,y+.837,.221,rw+.332,.086,.251);
        if(y>floor&&n%3!==1){
          block(pine,u,y-.624,.346,rw+.186,.237,.34);
          for(let j=-3;j<=3;j++){
            const q=at(u+rw*j*.148,y-.426+.076*sin(j*n+x),.43);
            g.ball(j%2?teal:"#779a61",...q,.149,.181,.151,5);
            if(j%2)g.ball(j%3?cream:red,q[0],q[1]+.137,q[2],.074,.1,.083,5);
          }
        }
      }
    }
    for(const y of [floor-.234,floor,h-.28,h])block(paint,0,y,.071,w+.126,.119,.214);
    block(pine,0,h*.5,.143,.134,h,.132);
    const rise=1.478+.254*(n%3);
    face(stone,[at(-w*.5,h,0),at(w*.5,h,0),at(0,h+rise,0)],2);
    for(const d of sides){
      const a=d*(w*.5+.267);
      face(paint,[at(a,h,-4.719),at(0,h+rise,-4.719),at(0,h+rise,.616),at(a,h,.616)],25);
      for(let j=1;j<7;j++){
        const dy=j/7;
        beam(j%2?paint:tile,at(a*dy,h+rise*(1-dy)+.015,-4.754),at(a*dy,h+rise*(1-dy)+.015,.653),.08,.061,6);
      }
      beam(paint,at(0,h+rise,.654),at(a,h,.654),.174,.174,1);
      beam(gold,at(0,h+rise,.761),at(a,h,.761),.028,.038,3);
      beam(dark,at(d*.848,h,.13),at(0,h+rise,.13),.106,.097,1);
      for(let t=0;t<4;t++)block(pine,d*(t+.68)*w*.113,h-.152,.383,.092,.217,.732);
      block(iron,a,h-.114,-2,.108,.136,5.379,3);
    }
    tube(dark,at(0,h+.446,.126),at(0,h+.446,.277),.39,.38,14,1);
    tube(gold,at(0,h+.446,.278),at(0,h+.446,.301),.314,.308,14,3);
    tube(paint,at(0,h+.446,.304),at(0,h+.446,.321),.277,.274,14,7);
    block(cream,0,h+.45,.339,.052,.591,.038);
    block(cream,0,h+.45,.342,.566,.041,.036);
    if(n%3!==0){
      for(let i=0;i<9;i++){
        const u=w*(i-4)/9,a=u-w/18,b=u+w/18;
        const c=i%2?cream:paint;
        face(c,[at(a,floor-.479,.141),at(b,floor-.479,.141),at(b,floor-.962,1.272),at(a,floor-.962,1.272)],11);
        face(c,[at(a,floor-.962,1.272),at(b,floor-.962,1.272),at(b,floor-1.178,1.272),at(u,floor-1.263,1.272),at(a,floor-1.178,1.272)],11);
      }
      for(const d of sides)beam(dark,at(d*w*.41,floor-1.79,.191),at(d*w*.41,floor-.913,1.212),.09,.068);
      block(dark,0,floor-.969,1.213,w,.079,.088);
    }
    block(iron,0,floor+.166,.59,.098,.124,1.318,3);
    lamp(g,...at(0,floor-.197,1.091));
  }
  function arch(g,x,y,z,r){
    const {box,tube,beam}=g;
    const q=(a,k=1,d=0)=>[x+cos(a)*r*k,y+sin(a)*r*k,z+d];
    for(const side of sides){
      const u=x+side*r;
      box("#908773",u,(y-1)*.5,z,.827,y+1,.912,2);
      for(const h of [.22,1.02,y-.316,y])box(iron,u,h,z,1.025,.231,1.181,3);
      for(const d of sides)box(teal,u,y*.5,z+d*.532,.649,y,.132,3);
      for(let i=1;i<5;i++)box(gold,u,y*i/5,z+.641,.482,.066,.084,3);
    }
    for(let j=0;j<26;j++){
      const a=j*pi/26,b=(j+1)*pi/26;
      for(const d of sides){
        beam(iron,q(a,.969,d*.458),q(b,.969,d*.458),.18,.178,3);
        beam(teal,q(a,1.061,d*.458),q(b,1.061,d*.458),.181,.186,3);
        beam(gold,q(a,1.066,d*.562),q(b,1.066,d*.562),.05,.054,3);
        beam(d===1?oak:iron,q(a,.968,d*.463),q(b,1.062,d*.463),.089,.091,3);
        beam(iron,q(a,.968,d*.471),q(a,1.066,d*.471),.083,.076,3);
      }
      beam("#487b85",q(a,1.05,-.569),q(a,1.05,.569),.111,.13,3);
      if(j%4===1){
        const [u,v,w]=q(a,.948);
        tube(iron,[u,v,w],[u,v-.497,w],.028,.026,7,3);
        lamp(g,u,v-.77,w);
      }
    }
  }
  function oldPlot(g,s){
    const {box,tube,face,beam,ball}=g;
    // 同一個門洞。新杉、深木、青石在原地錯出一小段，依查看的次序掛印。
    const x=-6.49;
    box("#aaa699",x,.073,-.239,3.836,.173,1.306,2);
    for(let i=0;i<3;i++){
      const y=.532-.157*i,z=.022+.193*i;
      box([fir,"#805238","#66908a"][i],x,y-.078,z-.226,3.591,.156,.481,i===2?2:1);
      box(["#ab7542","#583931","#446865"][i],x,y-.039,z+.026,3.621,.038,.037,1);
      const u=-5.28-1.214*i;
      if(!i)for(let n=0;n<14;n++){
        const q=u+.491*sin(n*3511.9),v=z-.133+.128*cos(n*7.147);
        beam(n%2?"#ffe89e":"#f3cd8a",[q,y+.009,v],[q+.098,y+.032+.021*sin(n),v+.051*sin(n)],.029,.015);
      }
      if(i===1)for(let k=0;k<18;k++){
        const width=k%5?.052:.099;
        box(k%4===0?cream:"#d6a267",u+.061*(k-9),y+.004,z-.053,.012,.011,width,1);
      }
      if(i===2)for(let k=0;k<12;k++)ball(k%2?"#709b53":"#498269",u+.476*sin(k*7.21),y+.004,z-.079+.043*cos(k),.089,.028,.057,5);
      if(s.marks&(1<<i)){
        box("#f1e6bd",u,y+.023,z-.049,.291,.039,.155,2);
        tube("#ae4436",[u,y+.044,z-.05],[u,y+.068,z-.05],.059,.052,9,2);
      }
    }
    for(const d of sides){
      const px=x+1.646*d,h=d===1?1.787:2.394;
      box(dark,px,h*.5,-.28,.236,h,.291,1);
      box(iron,px,.612,-.274,.265,.149,.329,3);
      box(gold,px,h-.173,-.28,.25,.041,.297,3);
      for(let i=0;i<6;i++)box(i%2?pine:oak,px+.036*(i-2.5),h-.009,-.291,.034,.097+.159*(sin(i*7)+1),.205,1);
      for(let j=0;j<17;j++)box(j%5===4?cream:fir,px,.821+j*.047,-.128,j%5===4?.139:.079,.016,.019,1);
    }
    for(const z of [-.881,-.612])beam(iron,[-8.365,.85,z],[-4.647,.85,z],.068,.06,3);
    for(const d of sides)box(iron,x+d*1.815,.475,-.753,.071,.911,.28,3);
    Waymarks.plaque(g,23,x,1.174,-.693,1.68,.323);
    desk(g,-3.37,.025,-.41,s.marks===7);
  }
  function desk(g,x,y,z,complete){
    const {box,tube,beam}=g;
    for(const d of sides)for(const n of sides){
      box(pine,x+d*.542,y+.47,z+n*.24,.085,.926,.091,1);
      beam(dark,[x+d*.542,y+.541,z+n*.24],[x+d*.284,y+.909,z+n*.24],.049,.051,1);
    }
    box(dark,x,y+.961,z,1.431,.115,.834,1);
    box(gold,x,y+.954,z+.425,1.397,.029,.03,3);
    box(teal,x,y+1.029,z,1.163,.035,.731,1);
    for(let i=0;i<(complete?3:1);i++){
      const u=x-.113+.066*i,h=y+1.062+.014*i;
      box(i===2?"#346588":cream,u,h,z,.789,.012,.569,2);
      for(const d of sides){
        box(i===2?cream:iron,u+.224*d,h+.009,z,.011,.008,.332);
        box(i===2?cream:iron,u,h+.009,z+.16*d,.46,.008,.011);
      }
      for(let k=0;k<5;k++)box(i===2?cream:iron,u-.14+k*.033,h+.01,z+.063,.011,.008,.127);
    }
    for(const d of sides)tube(fir,[x+.536*d,y+1.122,z-.326],[x+.536*d,y+1.122,z+.33],.072,.071,9,1);
    box(gold,x+.244,y+1.138,z,.036,.016,.468,3);
  }
  function stair(g,s){
    const {tube,box,beam,face}=g,at=-8.754;
    for(let i=0;i<14;i++){
      const h=(i+1)*.12,z=-3.25-i*.3;
      for(const d of sides)box((i+(d<0?1:0))%3?"#9daca1":"#c2c5ae",at+.746*d,h-.106,z,1.48,.212,.292,2);
      box("#708887",at,h-.033,z+.145,2.968,.049,.021,2);
      for(const d of sides)box("#ddb860",at+.612*d,h+.006,z,.049,.015,.243,3);
    }
    for(const d of sides){
      const x=at+1.46*d;
      for(let j=0;j<=4;j++){
        const y=.42*j,z=-3.1-j*1.05;
        box(iron,x,y+.427,z,.139,1.067,.146,3);
        box(gold,x,y+.966,z,.199,.095,.197,3);
        if(!(j%2))lamp(g,x,y+1.365,z);
      }
      for(const h of [.326,.896])beam(oak,[x,h,-3.02],[x,h+1.68,-7.31],.103,.091,1);
      box("#586d5e",at+d*1.63,.333,-5.241,.28,1.131,4.22,2);
    }
    box("#758c77",-9.05,.765,-10.313,6.434,1.727,5.971,2);
    box("#97ae74",-9.05,1.619,-10.312,6.42,.122,5.998,5);
    for(let i=0;i<8;i++)box("#b4c0ac",at+.097*sin(i),1.687,-7.576-.548*i,2.34,.053,.513,2);
    const x=-9.582,z=-9.49;
    box("#929480",x,2.203,z,.576,1.118,.538,2);
    box("#667167",x,1.793,z,.69,.19,.683,2);
    box(teal,x,2.765,z,.623,.156,.639,3);
    box(gold,x,2.871,z,.579,.067,.592,3);
    const number=s.at==="reply"?2:s.at==="hill"?s.light:0;
    for(let j=0;j<2;j++)tube(j<number?"#fff8ad":shade,[x-.134+j*.268,2.521,z+.26],[x-.134+j*.268,2.521,z+.308],.096,.092,14,j<number?4:3);
    lamp(g,x,3.217,z,number>0);
    Waymarks.plaque(g,24,x,2.236,z+.313,.756,.172);
    for(const d of sides){
      box(iron,x+d*.227,2.531,z+.273,.023,.344,.028,3);
      tube(gold,[x+d*.134,2.521,z+.268],[x+d*.134,2.521,z+.293],.117,.118,15,3);
    }
    desk(g,-7.438,1.679,-10.332,s.at==="reply");
    if(s.at==="reply"){
      box(pine,-8.344,2.633,-10.326,.547,.105,.637,1);
      beam(oak,[-7.988,2.066,-10.326],[-8.394,2.629,-10.326],.087,.099,1);
      mint(g,-8.364,2.689,-10.37,1.035);
    }
    for(const d of sides){
      const u=-10.01+d*1.749;
      box(pine,u,1.95,-15.5,.161,4.412,.163,1);
      box(teal,u,3.913,-15.5,1.364,.147,.396,3);
      lamp(g,u,4.421,-15.5,number===2);
      for(const n of sides)lamp(g,u+n*.516,3.545,-15.5,number===2);
    }
  }
  function oldStreet(g,env,s){
    const {box,beam,tube,face,ball}=g;
    box("#bac5a3",0,-.94,0,160,1.764,145,5);
    for(let j=0;j<32;j++){
      const x=36*cos(j*2.4),z=36*sin(j*2.4),h=6.025+9.022*(1+sin(113.32*j))*.5;
      tube(j%2?"#6b989e":"#8fad9b",[x,-1,z],[x-1.847,h,z],9.876+h*.14,1.6,9,2);
    }
    box("#d7c8ab",-2.317,-.11,5.02,18.201,.216,16.014,13);
    for(const u of [-10.638,5.934])for(let i=0;i<22;i++){
      const z=-2.622+i*.716;
      box(i%3?"#918779":"#bba98c",u,.054,z,.381,.144,.701,2);
      box(iron,u+(u<0?.231:-.231),.01,z,.082,.043,.707,3);
    }
    for(const d of sides){
      box("#acc1aa",.016+d*2.673,.006,7.996,.244,.021,10.019,2);
      box(gold,.016+d*2.647,.021,7.996,.022,.021,10.019,3);
    }
    for(let i=0;i<56;i++){
      const a=i*pi/28,b=a+pi/28;
      const mark=(t,r,y)=>[r*cos(t),y,10.23+r*sin(t)];
      beam(teal,mark(a,2.525,-.03),mark(b,2.525,-.03),.143,.057,3);
      if(i%7===0)beam(gold,mark(a,2.513,-.02),mark(a,1.817,-.02),.08,.038,3);
    }
    for(let i=0;i<4;i++){
      facade(g,-11.85,-.636+4.156*i,4.084,6.747+.552*(i%3),pi/2,i+2);
      facade(g,7.392,-.631+4.156*i,4.082,6.079+.78*((i+1)%3),-pi/2,i+1);
      facade(g,-7.793+5.172*i,14.217,5.119,6.306+.354*(i%3),pi,i+2);
    }
    for(let i=0;i<3;i++)facade(g,-3.691+4.855*i,-5.642,4.78,5.767+.71*(i%2),0,i+4);
    for(let j=0;j<8;j++){
      const x=-22.5+j*6.039,h=8.69+sin(17*j)*2.81;
      box(j%2?"#c9986f":"#98b4af",x,h*.5,-25,5.919,h,6.99,2);
      for(const d of sides){
        box(pine,x+d*2.648,h*.5,-21.481,.167,h,.134,1);
        box(cream,x+d*2.339,h*.5,-21.484,.091,h,.116,2);
      }
      for(let i=0;i<4;i++){
        box(tile,x,h-1.49*i-1.546,-21.326,6.117,.112,.378,1);
        box(cream,x,h-1.49*i-1.434,-21.233,6.09,.059,.153,2);
      }
      tube(tile,[x,h,-25],[x,h+2.344,-25],4.121,.633,4,1);
      for(const d of sides)for(let k=0;k<4;k++){
        box("#386678",x+d*1.086,h-.889-k*1.488,-21.464,1.306,.827,.132,7);
        box(cream,x+d*1.086,h-.889-k*1.488,-21.359,.053,.856,.117,2);
        box(pine,x+d*1.086,h-.889-k*1.488,-21.375,1.334,.071,.141,1);
      }
    }
    arch(g,0,3.619,7.911,5.352);
    arch(g,.463,7.47,-13.799,13.361);
    for(const x of [-6.773,-2.236,2.304,6.84]){
      beam(iron,[x,5.207,-13.7],[x,7.223,-13.7],.166,.197,3);
      for(const d of sides)beam(teal,[x,5.189,-13.7],[x+d*2.36,7.197,-13.7],.162,.109,3);
    }
    box(iron,.463,5.154,-13.7,27,.224,1.461,3);
    box(teal,.463,7.203,-13.7,27,.261,1.222,3);
    for(const d of sides){
      for(let i=0;i<5;i++){
        const x=-10.68+i*4.459,z=d>0?-3.476:13.662;
        if(d>0&&x< -7)continue;
        box(iron,x,1.203,z,.154,2.493,.156,3);
        lamp(g,x,2.741,z);
        for(const y of [.53,1.019])if(i<4)beam(pine,[x,y,z],[x+4.46,y,z],.113);
      }
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const z=4.164+j*.329,h=.143+i*.278;
      tube(i%2?pine:oak,[-9.017,h,z],[-6.817,h,z],.134,.136,12,1);
      tube(fir,[-6.818,h,z],[-6.789,h,z],.103,.108,11,1);
    }
    for(const x of [-8.573,-7.465])box(iron,x,.553,4.494,.072,1.145,1.001,3);
    box(dark,4.014,.129,2.969,.997,.291,1.938,1);
    for(const d of sides){
      box(pine,4.02,1.561,2.959+.833*d,.161,3.149,.147,1);
      beam(iron,[4,2.21,2.973+.825*d],[4,3.016,2.973+.076*d],.062);
    }
    box(gold,4,3.026,2.971,.171,.117,2.083,3);
    tube(iron,[4,1.13,2.965],[4,2.854,2.966],.025,.025,7,3);
    tube(gold,[4,.996,2.965],[4,1.151,2.965],.241,.416,14,3);
    seam(g);
    cart(g,1.671,-1.748,false);
    // 廣場的薄荷長在拱腳的花槽。她抱著的那一盆只在初遇原圖中。
    box(pine,-5.29,.194,8.142,.943,.435,.218,1);
    for(let i=0;i<4;i++)mint(g,-5.615+i*.223,.401,8.138,.563+i%2*.094);
    oldPlot(g,s);
    stair(g,s);
    // 反向再看也有車轍和站名，不在兩側加看不見的可通行門。
    Waymarks.plaque(g,22,0,8.014,8.537,3.059,.532);
    Waymarks.plaque(g,11,1.626,2.34,-2.206,1.487,.336);
    box(iron,1.626,1.956,-2.35,.069,1.12,.103,3);
    for(const d of sides)for(let i=0;i<8;i++)
      box("#a59981",1.612+d*.971,.007,-.813+i*.251,.092,.018,.217,2);
    for(let i=0;i<17;i++){
      const z=-3.725-i*.468;
      const x=i%2?-11.681:-6.219;
      if(z< -7.14&&x> -9)continue;
      box("#918975",x,.621,z,.511,1.662,.454,2);
      for(let j=0;j<3;j++){
        const u=x+.128*j-.124,v=1.372+.196*j+.247*cos(i*j);
        ball(["#377d64","#518967","#94ab57"][j],u,v,z,.467,.395,.436,27);
        for(let k=0;k<3;k++)ball((i+j)%2?"#edd298":cream,u+.147*cos(k),v+.325,z+.196*sin(k),.076,.084,.071,11);
      }
    }
    for(let i=0;i<4;i++){
      const z=-4.06-i*1.793,y=2.107+i*.428,x=-12.738;
      tube(pine,[x,.146,z],[x+.461,y+.903,z],.156,.063,8,1);
      for(let j=0;j<8;j++){
        const u=x+.308+.897*sin(j*2.398),h=y+1.176+j*.131,w=z+.794*cos(j*2.398);
        beam(pine,[x+.31,y+.439,z],[u,h,w],.055,.073,1);
        ball(j%2?"#659975":"#92b671",u,h,w,.812,.621,.686,27);
      }
    }
  }
  return {oldStreet,glazing,hauling,tyre,endKnot,cart,mint,lamp,wheel,desk,windowFrame,arch,facade};
})();
