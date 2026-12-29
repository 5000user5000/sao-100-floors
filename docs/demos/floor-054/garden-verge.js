// MIT · ai_assisted: true · human_reviewed: false
// 花冠門北側。把桂葉嵌回路緣，繞過花庭甲的東側，不增加障礙物。
// The gate and the road share +X east, -Z north, measured in metres.
export const archBeetle={x:-1.2,z:-56};
export const bloomRadius=2.15;

export function gardenVerge({face}){
  const {x,z}=archBeetle;
  // A path of paired brass leaves starts at the arch and curls back onto
  // the road behind the beetle. Keep the whole inlay below the warning.
  const east=x+bloomRadius+.44;
  const curve=t=>east-.89*(2*t-1)**4;
  const at=(t,offset,h)=>[curve(t)+offset,h,z+5.35-t*8.05];
  for(let i=0;i<32;i++){
    const a=i/32,b=(i+1)/32;
    const strip=(start,end,y,color)=>face('iron',color,[
      at(a,start,y),at(a,end,y),at(b,end,y),at(b,start,y)]);
    strip(-.24,.24,.019,0x285457);
    for(const side of [-1,1]){
      strip(side*.215,side*.24,.025,0xe4af63);
      // Folded leaves with a lighter lip on the forward edge.
      const pt=(u,v)=>at((i+u)/32,side*v,.032);
      face('iron',i%4===3?0xffedb4:0xeeb766,
        [pt(.02,.01),pt(.21,.111),pt(.94,.19),pt(.63,.06)],null,null,[.61,.93,1.32,1.06]);
    }
  }
  // The flowerbed bows out at the widest part of the bend. Its low edge
  // leaves the player, companion, gate and shortcut on the original floor.
  for(let i=0;i<33;i++){
    const t=i/32,base=2.1+Math.sin(Math.PI*t)**2*.55,u=z+5.16-7.78*t;
    const root=[base,.015,u];
    for(let j=0;j<6;j++){
      const a=2.4*j+i*.62,dx=Math.cos(a),dz=Math.sin(a);
      const pt=(k,h,d)=>[base+.39*dx*k+d*dz,h,u+.32*dz*k-d*dx];
      const tip=pt(1,.15+.08*Math.cos(7*a),0);
      for(const s of [-1,1]){
        face('leaf',s<0?0x377563:0x72a57c,[root,pt(.6,.18,s*.085),tip,pt(.56,.21,0)]);
      }
    }
    if(i%3===1)continue;
    const cy=.24+.067*Math.sin(i*5.37),cx=base+.12*Math.cos(i*2.3);
    for(let j=0;j<5;j++){
      const a=2*Math.PI*j/5+i*.43,dx=Math.cos(a),dz=Math.sin(a);
      const petal=(r,h,d)=>[cx+dx*r+dz*d,cy+h,u+dz*r-dx*d];
      face('leaf',i%3===0?0xffe9ca:0xf6b6c1,
        [petal(.014,0,0),petal(.106,.05,-.06),petal(.16,.087,0),petal(.106,.05,.06)],
        null,null,[.55,1.07,1.32,1]);
      face('leaf',0xf0a131,[petal(0,.052,0),petal(.048,.019,-.036),petal(.048,.019,.036)]);
    }
  }
}
