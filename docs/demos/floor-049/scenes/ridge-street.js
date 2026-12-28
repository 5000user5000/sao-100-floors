// Myujen's two overlooks. Keep the steel safety cable visible through the
// arches. Every solid stays within the existing 60 cm rail collision strip.
export function buildStreet(s,g,RL,Y,warm){
  const {X0,Z,reserved}=RL, z=Z.rail+.3;
  const stone=['#b6a193','#c8b5a1','#bba18b','#d2baa1'];
  const trim='#e2cbb0', shadow='#887568', brass='#bd8548';
  const box=(c,x,y,d,w,h,t,a=0)=>s.box(c,x,Y+y,z+d,w,h,t,0,0,a);

  function bay(x,i){
    box(shadow,x+2,.086,0,4,.172,.35);
    box(stone[i%4],x+2,.195,0,4,.064,.375);
    box(shadow,x+2,.985,0,4,.08,.32);
    for(let j=0;j<4;j++) box(stone[(i+j)%4],x+j+.5,1.09,0,.993,.18,.38);
    const pitch=.88;
    for(let k=0;k<4;k++){
      const u=x+.68+k*pitch;
      if(k){
        box(stone[(k+i)%4],u-pitch/2,.46,0,.205,.49,.26);
        box(trim,u-pitch/2,.264,0,.25,.09,.29);
      }
      // Five voussoirs with a projecting central keystone.
      for(let n=-2;n<=2;n++){
        const a=n*.49, key=n===0;
        box(key?trim:stone[(k+n+4)%4],u+.42*Math.sin(a),.55+.42*Math.cos(a),
            0,.244,key ? .22 : .182,key ? .31 : .28+.008*Math.abs(n),-a);
      }
    }
  }

  function flowers(x,i){
    box('#73442d',x,1.51,0,.88,.24,.39);
    for(const v of [1.43,1.61]) box('#412c2a',x,v,0,.92,.05,.43);
    for(const dx of [-.33,.33]) box(brass,x+dx,1.51,.21,.045,.19,.026);
    for(let k=0;k<7;k++){
      const u=x+(k-3)*.12, h=1.73+.055*Math.sin(i+k*2);
      box(k%2?'#63852a':'#426223',u,h-.085,.016,.18,.2,k%2 ? .26 : .24,k%2 ? .6 : -.43);
      const c=(i+k)%4===0?'#ffa52a':'#fff4db';
      for(let j=0;j<3;j++) box(c,u,h,.16+.002*j,.044,.15,.044,j*Math.PI/3);
      box('#e89e28',u,h,.19,.052,.052,.04,.55);
    }
  }

  function ivy(x,side,count){
    for(let j=0;j<count;j++){
      const u=x+side*(.16+.05*Math.sin(j*.9));
      box('#435328',u,1.17-j*.126,.215,.048,.18,.036,side*.2);
      for(const dir of [-1,1]){
        box(['#6e8b29','#486722','#9ba83c'][(j+dir+3)%3],
            u+dir*.062,1.15-j*.126+dir*.026,.244+dir*.015+(j%2)*.006,.136,.165,.043,dir*.72);
      }
    }
  }

  function lantern(x){
    for(const [v,w,h] of [[1.45,.36,.12],[1.56,.25,.1],[1.97,.42,.065],[2.05,.29,.1],[2.14,.094,.1]])
      box('#53372a',x,v,0,w,h,w);
    g.box(warm,x,Y+1.78,z,.28,.35,.28);
    for(const dx of [-.14,.14]) for(const d of [-.14,.14])
      box(brass,x+dx,1.78,d,.032,.36,.032);
  }

  function run(start,bays){
    for(let i=0;i<=bays;i++){
      const x=start+4*i;
      if(i<bays) bay(x,i);
      box(shadow,x,.125,0,.54,.25,.52);
      for(let k=0;k<3;k++) box(stone[(i+k)%4],x,.407+k*.32,0,.45,.316,.41);
      box(trim,x,1.25,0,.55,.13,.53);
      box(stone[1],x,1.35,0,.48,.08,.46);
      if(i===0 || i===bays) lantern(x);
      else if(i%3===1) flowers(x,i);
      if(i%3!==0) ivy(x,i%2?1:-1,5+i%4);
    }
  }

  // Align with the gallery's posts (4 m centres) at the gate and tea house.
  run(X0+8,6);
  run(X0+4*Math.floor((reserved.tea.x0-X0)/4),8);
}
