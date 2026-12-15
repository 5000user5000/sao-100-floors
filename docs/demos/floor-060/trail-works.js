"use strict";
// 搬運場及兩間相鄰的屋子。借道、接力與啟程都在私人界線之外。
const TrailWorks=(()=>{
  const {desk,lamp,facade,wheel,cart}=TrailStreet;
  const {plaque}=Waymarks;
  const cream="#ffeecc",brass="#eaba5d",fir="#e7ae77",teak="#9e6944",wood="#644432";
  const ink="#244450",sea="#14736e",iron="#315769",sage="#83aa94",brick="#ac4734",linen="#f3d9ac";
  const sides=[-1,1],pi=Math.PI,sin=Math.sin,cos=Math.cos;
  function bench(g,x,z,w,h=.951){
    const {box,beam}=g;
    for(const u of sides)for(const v of sides){
      const a=x+u*(w*.5-.128),b=z+v*.319;
      box(wood,a,h*.469,b,.116,h,.118,1);
      box(iron,a,.101,b,.134,.147,.138,3);
      beam(teak,[a,h*.43,b],[a-u*.291,h-.088,b],.082);
    }
    for(let i=0;i<4;i++)box(i%2?teak:"#b9814c",x,h-.055,z+(i-1.5)*.229,w,.11,.221,1);
    box(brass,x,h-.045,z+.455,w-.022,.029,.024,3);
    for(const v of sides){
      box(wood,x,.271,z+v*.32,w-.19,.086,.095,1);
      for(const u of sides)box(brass,x+u*(w*.5-.065),h-.074,z+v*.449,.072,.118,.03,3);
    }
  }
  function kettle(g,x,y,z){
    const {tube,beam,ball}=g;
    tube(iron,[x,y,z],[x,y+.087,z],.146,.179,14,3);
    ball(sea,x,y+.162,z,.206,.153,.206,3);
    tube(brass,[x,y+.284,z],[x,y+.312,z],.141,.153,14,3);
    tube(sea,[x,y+.315,z],[x,y+.339,z],.151,.074,14,3);
    ball(wood,x,y+.363,z,.039,.035,.039,1);
    const point=a=>[x+.239*cos(a),y+.181+.334*sin(a),z];
    for(let j=0;j<16;j++)beam(j>4&&j<11?teak:brass,point(j*pi/16),point((j+1)*pi/16),.032,.03,3);
    tube(sea,[x+.114,y+.127,z],[x+.308,y+.186,z],.076,.048,8,3);
    tube(sea,[x+.306,y+.179,z],[x+.403,y+.296,z],.046,.036,8,3);
    for(let i=0;i<2;i++){
      const q=x-.326-i*.185;
      tube(cream,[q,y,z+.165],[q,y+.103,z+.165],.048,.076,14,2);
      tube("#a25c30",[q,y+.101,z+.165],[q,y+.105,z+.165],.066,.066,14,3);
      tube(ink,[q,y+.061,z+.165],[q,y+.077,z+.165],.071,.073,14,3);
    }
  }
  function spare(g,x,y,z){
    for(const m of sides){
      g.tube(teak,[x,y,z],[x+m*.884,y,z],.08,.097,10,1);
      for(const [a,b,r,c] of [[.594,.666,.124,iron],[.672,.717,.124,brass],[.728,.755,.114,iron],[.82,.898,.102,ink]])
        g.tube(c,[x+m*a,y,z],[x+m*b,y,z],r,r,12,3);
      g.box(fir,x+m*.401,y-.113,z,.122,.105,.312,1);
    }
  }
  function timbers(g,x,y,z,n,width=2.02){
    const {box,beam}=g;
    for(const d of sides)box(wood,x+d*width*.339,y+.078,z,.151,.154,1.158,1);
    for(let i=0;i<n;i++){
      const h=y+.238+.174*i;
      for(const d of [-1,0,1]){
        const u=x+.051*sin(i*3+d);
        box((i+d)%2?fir:"#d6925f",u,h,z+d*.306,width,.159,.291,1);
        for(const v of sides)box(cream,u+v*width*.5,h,z+d*.306,.004,.152,.282,1);
      }
      if(i===n-1)for(const u of sides){
        box(ink,x+u*width*.326,h+.088,z,.068,.025,.958,3);
        for(const d of sides)beam(ink,[x+u*width*.326,y+.132,z+d*.47],[x+u*width*.326,h+.091,z+d*.47],.065,.034,3);
        box(brass,x+u*width*.326,h-.096,z+.498,.104,.113,.038,3);
      }
    }
  }
  // 鐵桁架夾玻璃天井，兩邊是有屋簷的登記攤。中央留整段車道。
  function market(g){
    const {box,beam,face,tube}=g;
    for(const d of sides){
      const x=d*5.97;
      for(const z of [-3.662,.844,5.993]){
        box("#978470",x,.397,z,.568,.857,.482,2);
        box(iron,x,2.538,z,.197,4.351,.209,3);
        for(const h of [.78,.94,3.907,4.483,4.72])box(h===4.483?brass:ink,x,h,z,.341,.113,.328,3);
        for(const k of sides)beam(iron,[x,3.46,z],[x,4.706,z+k*.96],.122,.149,3);
        beam(iron,[x,3.121,z],[x-d*1.365,4.815,z],.141,.164,3);
        beam(iron,[x,4.752,z],[0,6.826,z],.176,.195,3);
        beam(iron,[x,4.67,z],[0,4.67,z],.147,.185,3);
        for(let i=0;i<6;i++){
          const q=x*i/6,h=6.715-i*.34;
          beam(i%2?iron:sea,[q,h,z],[q,4.699,z],.071,.088,3);
          beam(sea,[q,4.716,z],[q+d*.991,h-.31,z],.067,.073,3);
        }
        if(z<4){
          tube(wood,[x-d*2.3,4.666,z],[x-d*2.3,3.737,z],.03,.03,6,3);
          lamp(g,x-d*2.3,3.433,z);
        }
      }
      for(let i=0;i<12;i++){
        const z=-4.442+i*.94;
        const v=t=>6.835-Math.abs(t)*.348;
        for(const [j,k] of [[0,.98],[.98,2.19],[2.19,6.413]]){
          const at=(t,q)=>[t*d,v(t),z+q];
          face(k>3?i%2?"#8bb2a0":"#769d94":"#8dccd3",[at(j,0),at(k,0),at(k,.94),at(j,.94)],k>3?3:7);
          beam(iron,at(j,0),at(k,0),.049,.085,3);
          beam(brass,at(k,0),at(k,.94),.055,.061,3);
        }
      }
      for(const u of [.9,2.184,4.484,5.968,6.388])box(iron,d*u,6.796-u*.348,.936,.113,.134,11.436,3);
    }
    // 貨籤和滑車都從脊下吊軌垂下，避免擋住車伕的視線。
    {
      const z=-1.445;
      box(teak,0,4.143,z,2.687,.738,.147,1);
      plaque(g,11,0,4.146,z+.124,2.197,.534);
      for(const d of sides){
        beam(brass,[d*1.016,4.446,z],[d*1.016,4.757,z],.051,.044,3);
        box(iron,d*1.253,4.118,z+.093,.089,.783,.078,3);
      }
    }
  }
  function depot(g,env,s){
    const {box,beam,tube}=g;
    box("#d5c5a5",0,-.236,1,54,.47,40,13);
    box("#639caa",0,-.682,-6,142,.42,124,8);
    for(let i=0;i<21;i++){
      const q=i*pi/10.5,h=6+4.542*sin(q*3.885);
      tube(i%2?"#879f93":"#59868b",[27*cos(q),-2,25*sin(q)],[28*cos(q),h,24*sin(q)],8,2,7,2);
    }
    for(let i=0;i<4;i++){
      facade(g,-8.568,-3.128+4.097*i,4.041,6.912-i%2,pi*.5,i);
      facade(g,8.569,-3.128+4.097*i,4.04,6.534+i*.476,-pi*.5,3+i);
      facade(g,-6.321+4.203*i,11.596,4.151,6.111+sin(i*4),pi,i+2);
    }
    for(const d of sides){
      facade(g,d*5.806,-6.271,5.912,6.848,0,d+2);
      for(let n=0;n<24;n++){
        const z=-6.084+n*.736;
        box("#938174",d*2.655,.004,z,.614,.023,.708,2);
        for(const t of sides)box(t===1?brass:iron,d*(2.592+t*.061),.019,z,.058,.019,.737,3);
        if(n%2===0)box(iron,d*1.006,.008,z,.069,.031,.592,3);
      }
      for(let i=0;i<3;i++)timbers(g,d*6.361,0,3.776+i*.986,5-i,1.235);
      box(iron,d*4.571,1.36,6.847,.122,2.767,.122,3);
      box(ink,d*4.571,.25,6.847,.28,.498,.28,3);
      lamp(g,d*4.571,3.089,6.847);
    }
    for(const d of sides){
      const x=d*3.96;
      for(const u of sides){
        box(teak,x+u*1.038,1.406,-.475,.135,2.846,.134,1);
        beam(teak,[x+u*1.033,1.829,-.5],[x+u*.633,2.534,.118],.097);
      }
      for(let i=0;i<7;i++){
        const q=x+.35*(i-3);
        beam(i%2?cream:d===1?sea:brick,[q,2.882,-.57],[q,2.514,1.766],.346,.073,5);
        box(i%2?cream:d===1?sea:brick,q,2.417,1.76,.342,.208,.039,5);
      }
      plaque(g,d===1?26:25,x,2.093,1.325,1.592,.393);
      for(const t of sides)box(ink,x+t*.615,2.376,1.205,.035,.446,.035,3);
      if(d<0){
        desk(g,x,0,1.041,false);
        if(s.ledger)spare(g,x,1.306,1.128);
        timbers(g,x,0,-.739,6,1.519);
      }else{
        bench(g,x,1.037,1.754);
        if(s.route)kettle(g,x+.09,.96,1.107);
        else for(let i=0;i<3;i++){
          box(i%2?sea:teak,x+.315,.986+i*.086,.992,.48,.084,.392,1);
          box(cream,x+.316,.988+i*.086,1.196,.442,.054,.017,2);
        }
        timbers(g,x,0,-.831,5,1.505);
      }
    }
    market(g);cart(g,0,.333,false);
    for(const d of sides){
      box(ink,d*.706,1.523,.333,.055,.042,1.214,3);
      box(ink,d*.706,1.117,.932,.057,.721,.043,3);
      box(brass,d*.705,1.156,.967,.105,.17,.037,3);
    }
    plaque(g,27,0,1.096,1.029,1.084,.253);
  }
  function frame(g){
    const {box,beam}=g;
    // 沿用兩間屋架的柱位。深色是已搭起的構架，白線為各自的門位。
    for(const cx of [-6.5,0]){
      const front=cx===0?.17:2.51;
      for(const d of sides){
        box(fir,cx+d*2.5,3.286,0,.19,.219,5.484,1);
        box(wood,cx,2.843,d*2.43,5.184,.204,.186,1);
        for(let j=0;j<7;j++)beam(j%2?fir:teak,[cx+d*2.681,3.168,-2.442+j*.814],[cx,5.269,-2.442+j*.814],.105);
        for(const b of sides){
          box("#ac916e",cx+d*2.505,.191,b*2.439,.449,.411,.477,2);
          beam(teak,[cx+d*2.491,2.041,b*2.431],[cx+d*1.712,2.889,b*2.431],.125);
        }
      }
      box(teak,cx,5.298,0,.172,.185,5.498,1);
      const door=cx===0?0:-4.98;
      for(const d of sides){
        box(cream,door+d*.696,1.171,front,.08,2.296,.072,1);
        box(ink,door+d*.696,.205,front,.165,.447,.173,3);
      }
      box(cream,door,2.286,front,1.509,.096,.082,1);
      box(wood,door,.068,front,1.574,.116,.249,1);
      if(!cx)for(const d of sides)box(fir,d*2.466,1.516,.135,.163,3.09,.217,1);
      plaque(g,cx?28:4,door,2.611,front+.142,1.711,.373);
      for(let i=0;i<3;i++)box(cream,door,.035,front+.335+i*.437,1.223,.034,.113,2);
    }
    timbers(g,-8.044,0,1.06,5,1.674);
    timbers(g,-1.165,0,-1.384,4,1.761);
  }
  function escutcheon(g,x,y,z,owner){
    const {box,tube,beam}=g;
    const tag=owner==="guild"?brick:owner==="local"?sea:iron;
    box(tag,x,y,z,1,1.17,.107,1);
    for(const u of sides){
      box(brass,x+u*.479,y,z+.068,.028,1.155,.048,3);
      box(brass,x,y+u*.562,z+.065,.982,.032,.048,3);
    }
    const point=a=>[x+.116*cos(a),y+.21+.116*sin(a),z+.151];
    box(wood,x,y+.411,z+.104,.185,.167,.086,1);
    tube(brass,[x,y+.344,z+.069],[x,y+.344,z+.204],.031,.029,9,3);
    for(let i=0;i<12;i++)beam(brass,point(i*pi/6),point((i+1)*pi/6),.04,.046,3);
    box(brass,x,y-.104,z+.151,.064,.472,.05,3);
    for(const j of [0,1])box(brass,x+.041,y-.314+j*.112,z+.151,.136,.052,.043,3);
    for(const v of sides){
      box(linen,x+.299*v,y+.092,z+.077,.212,.618,.04,2);
      for(let j=0;j<5;j++)box(ink,x+.299*v,y+.26-j*.086,z+.106,.132,.019,.016,1);
      if(owner&&(owner==="local"||v===-1))
        tube(brick,[x+.295*v,y-.113,z+.11],[x+.295*v,y-.113,z+.122],.073,.073,9,2);
    }
  }
  function stores(g,s){
    const {box,beam,tube}=g;
    for(const u of sides){
      for(let i=0;i<5;i++){
        const x=(.097+i*.168)*u;
        box(i%2?"#487e7a":"#619586",x,1.255,.134,.161,2.443,.087,1);
      }
      for(const h of [.236,2.332]){
        box(ink,u*.432,h,.193,.823,.108,.067,3);
        for(const k of [.123,.674,.782])tube(brass,[u*k,h,.213],[u*k,h,.245],.033,.032,8,3);
      }
      beam(teak,[u*.798,.237,.209],[u*.067,2.296,.209],.109,.039);
      box(wood,u*.881,1.322,.204,.132,2.692,.216,1);
      box(ink,u*1.08,2.476,.491,.094,.792,.077,3);
      box(iron,u*1.08,2.812,.221,.093,.098,.596,3);
      lamp(g,u*1.081,2,.494,s.keeper==="local"||s.at==="rota");
    }
    plaque(g,4,0,2.924,.32,1.901,.383);
    box(wood,0,2.565,.173,1.878,.136,.167,1);
    escutcheon(g,0,1.296,.307,s.keeper);
    plaque(g,s.keeper==="local"?30:s.keeper==="guild"?31:29,0,.471,.528,.987,.228);
    // 家門鑰匙由屋主自收，街口沒有通往私宅的操作。
    plaque(g,28,-4.98,2.718,2.823,1.066,.229);
    if(s.ledger)spare(g,-1.541,1.043,.298);
    if(s.route)kettle(g,1.54,.929,.302);
  }
  function inkLine(g,x,z){
    const {box,tube,beam}=g;
    const y=.984;
    for(let i=0;i<4;i++)box(i%2?fir:"#d99456",x,y+.051*i,z,.998,.049,.58,1);
    for(let i=0;i<12;i++)box(ink,x-.472+i*.081,y+.183,z+.201,.011,.011,i%3===0?.154:.087,1);
    box(cream,x,y+.189,z+.083,.952,.011,.011,2);
    box(wood,x-.422,y+.231,z-.05,.273,.094,.232,1);
    for(const d of sides){
      tube(brass,[x-.423,y+.276,z-.055+d*.105],[x-.423,y+.276,z-.055+d*.119],.095,.095,12,3);
      box(wood,x-.206,y+.242,z-.053+d*.072,.211,.097,.045,1);
      beam(fir,[x+.49,y+.21,z-.123],[x+.203,y+.21,z-.123+d*.187],.038);
    }
    tube(ink,[x-.126,y+.246,z-.055],[x+.421,y+.209,z-.18],.009,.009,6);
  }
  function wagon(g,x,z){
    const {box,beam,tube,face}=g;
    for(const d of sides){
      for(const u of sides){
        wheel(g,x+d*1.147,.437,z+u*.695,.401);
        beam(teak,[x+d*1.096,.879,z+u*.907],[x+d*1.096,1.895,z+u*.907],.073);
        box(brass,x+d*.919,1.137,z+u*.981,.143,.282,.078,3);
      }
      box(wood,x+d*.765,.587,z,.136,.252,2.19,1);
      box(iron,x,.446,z+d*.693,2.643,.126,.141,3);
      for(let i=0;i<3;i++)box(i%2?teak:fir,x+d*1.054,.943+i*.178,z,.114,.163,1.907,1);
    }
    for(let i=0;i<10;i++)box(i%2?teak:fir,x,.765,z-.9+i*.201,2.24,.149,.193,1);
    const arc=(a,v)=>[x+1.228*cos(a),1.889+.779*sin(a),z+v];
    for(let i=0;i<16;i++){
      const a=i*pi/16,b=(i+1)*pi/16;
      for(let j=0;j<7;j++){
        const h=j*.353-1.236;
        face((j+i%2)%6===0?"#f8ce84":j%2?sea:sage,[arc(a,h),arc(a,h+.354),arc(b,h+.354),arc(b,h)],5);
      }
      for(const v of [-1.236,0,1.236])beam(v===0?teak:brass,arc(a,v),arc(b,v),.059,.072,3);
    }
    for(let i=-3;i<=3;i++){
      const u=x+i*.273;
      box(i%2?cream:sea,u,1.996+.437*cos(i*.36),z+1.206,.273,.412,.055,5);
    }
    box(wood,x,.876,z+.675,1.846,.081,.363,1);
    for(const u of sides)box(brass,x+u*.766,1.114,z+.541,.215,.365,.157,3);
    box(iron,x,.982,z+.646,1.528,.085,.123,3);
    tube(teak,[x-.616,1.122,z+.738],[x+.391,1.122,z+.738],.142,.142,11,1);
    lamp(g,x-.857,1.614,z+.936);
    plaque(g,32,x,1.739,z+1.272,1.486,.337);
  }
  function shop(g,s){
    const {box,beam}=g,x=5.262;
    if(s.shop==="fixed"){
      const z=-.929;
      for(const d of sides){
        for(const v of sides){
          box(wood,x+d*1.231,1.52,z+v*1.053,.145,3.108,.146,1);
          beam(teak,[x+d*1.243,1.953,z+v*1.054],[x+d*.632,2.92,z+v*1.054],.098);
          box(brass,x+d*1.231,2.587,z+v*1.053,.171,.088,.167,3);
        }
        for(let i=0;i<13;i++){
          const u=z-1.379+i*.232;
          beam(i%2?iron:sea,[x,3.734,u],[x+1.579*d,2.793,u],.225,.134,3);
        }
      }
      box(teak,x,3.063,z+1.053,2.818,.208,.245,1);
      box(teak,x,3.76,z,.137,.135,3.094,1);
      plaque(g,5,x,2.72,z+1.197,1.967,.438);
      for(const d of sides)lamp(g,x+d*1.224,2.192,z+1.184);
      for(let i=0;i<8;i++)box(i%2?teak:wood,x,1.394+i*.156,z-1.032,2.41,.147,.077,1);
      for(let i=0;i<4;i++){
        const q=x-.511+i*.343;
        box(cream,q,1.912,z-.945,.31,.438,.04,2);
        box(brass,q,2.088,z-.915,.054,.037,.029,3);
        box(ink,q,1.793,z-.916,.229,.016,.013,3);
        for(const d of sides)beam(iron,[q+.089*d,1.804,z-.92],[q,1.962+i*.016,z-.92],.014,.014,1);
      }
      timbers(g,x,0,z-.491,5);
    }else if(s.shop==="mobile"&&["key","rota"].includes(s.at))wagon(g,x,-.525);
    else timbers(g,x,0,-.273,4);
    bench(g,x,1.718,1.946);inkLine(g,x,1.718);
    for(let i=0;i<3;i++)box(fir,x+.731,.982+.082*i,1.636,.205,.079,.641,1);
    if(s.shop==="mobile"&&s.at==="north")wagon(g,8.537,-.276);
    else{
      cart(g,8.532,-.096,false);
      if(s.shop==="fixed"){
        for(const d of sides){
          box(ink,8.532+d*.733,1.747,-.093,.068,.037,1.279,3);
          box(ink,8.532+d*.733,1.278,.524,.07,.938,.043,3);
        }
        for(let i=0;i<4;i++)box(i%2?teak:fir,8.532,1.506+.061*i,-.125,2.365,.06,1.099,1);
        plaque(g,33,8.532,1.346,.654,1.102,.246);
        for(const d of sides)g.box(wood,8.532+d*.374,1.349,.522,.12,.164,.196,1);
      }
    }
    if(s.keeper){
      const z=s.shop==="mobile"?.884:.656;
      for(const d of sides)g.box(ink,8.532+d*.444,.726,z-.111,.077,.088,.216,3);
      plaque(g,s.keeper==="local"?30:31,8.532,.716,z,1.119,.232);
    }
    bench(g,7.041,1.996,.658,.756);lamp(g,6.933,1.096,1.907);
    if(s.at==="rota"||s.keeper==="local"){
      bench(g,1.379,1.427,.66,.761);
      kettle(g,1.456,.768,1.443);
      g.box(iron,1.588,1.759,1.178,.038,.398,.039,3);
      g.beam(iron,[1.588,1.944,1.178],[1.588,2.045,.332],.063,.064,3);
      lamp(g,1.588,1.479,1.178);
    }
  }
  function builders(g,env,s,options){
    TerraceScene.street(g,env,options);
    if(s.at==="frame")frame(g);
    else stores(g,s);
    shop(g,s);
  }
  return {depot,builders,timbers,bench,inkLine,wagon,kettle};
})();
