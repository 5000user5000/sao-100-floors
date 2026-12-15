// Local coordinates are metres. Forward distance s maps to world -Z.
export const gate=22, meadowLength=400, fork=gate+meadowLength;
export const crossing=fork+34, join=fork+68, door=join+15;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const pond={x:32,s:88,r:13}, mill={x:-32,s:76,r:4.6};
export const mirror={x:60,s:256,r:24}, bell={x:-60,s:205,r:4.5}, beacon={x:60,s:286,r:3.5};
export const lakes=[pond,mirror];
export const piers=[-45,-27,-9,9,27,45].map(x=>({x,s:322,r:3.25}));
export const spires=[[-13,379,4,14],[14,382,5,19],[-20,387,5,24],[20,393,4,11],
  [-30,377,6,17],[32,384,6,23],[-42,388,5,13],[44,377,6,15]].map(([x,s,r,h])=>({x,s,r,h}));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function extent(s){
  return 6.1+52*smooth(Math.min(s-gate,fork-s)/43)+48*smooth(Math.min(s-125,fork-s-20)/70);
}
export function meadowY(x,s){
  const rim=smooth(Math.min(s-gate,fork-s)/23);
  const hill=(cx,cs,r)=>Math.exp(-((x-cx)**2+(s-cs)**2)/(r*r));
  const bank=Math.min(...lakes.map(l=>Math.hypot(x-l.x,s-l.s)-l.r));
  const plain=5.5*hill(-32,76,25)+6*hill(-16,126,22)+2.4*hill(29,45,21)
    +10*hill(-60,205,41)+5*hill(48,168,33)+7*hill(-55,281,34)+5*hill(0,384,34)
    +.52*Math.sin(x*.14+s*.055)*Math.sin(s*.17);
  return rim*(plain*smooth(bank/11)*smooth((Math.abs(s-322)-3)/13)-1.1*(1-smooth((bank+2)/4)));
}
// The main track and the side loops are also used by the map and the ground texture.
export const trails=[
  [[0,22],[0,38],[-3,55],[1,77],[0,103],[3,122],[0,147],[0,162],[5,198],[-6,232],[0,260],[6,285],[0,308],[0,337],[-5,359],[0,380],[0,fork]],
  [[0,162],[-34,175],[-57,187],[-69,201],[-67,218],[-46,237],[-6,232]],
  [[-57,187],[-48,205],[-46,237],[-61,277],[-36,309],[-36,337],[-5,359]],
  [[-48,205],[5,198],[39,186],[68,200],[88,234],[91,261],[81,282],[65,295],[36,309],[36,337],[-5,359]],
  [[-6,232],[23,219],[52,225],[72,224],[88,234]],
  [[52,225],[32,244],[31,267],[44,284],[65,295]],
  [[-61,277],[0,260],[31,267]],
  [[-36,309],[0,308],[36,309]],
  [[0,38],[-15,49],[-25,60],[-26,74],[-28,93],[-20,109],[-16,126],[0,147]],
  [[0,38],[17,47],[31,58],[44,68],[50,86],[45,101],[29,111],[12,118],[3,122]],
  [[-26,74],[1,77],[14,80],[15,94],[29,111]],
  [[-20,109],[0,103],[15,94]]
];
export const pillars040=[[-20,126],[-12,126],[-20,135],[-12,135]];
export const barriers=[mill,bell,beacon,...lakes,...piers,...spires,...pillars040.map(([x,s])=>({x,s,r:1.18}))];
export function district(p){
  if(p.s<13)return '轉移門廣場';
  if(p.s<=gate)return '林緣城門';
  if(p.s>=join)return '迷宮塔前';
  if(p.lane)return p.lane==='bridge'?'岩橋':'溪谷';
  if(p.s>fork-15)return '雙路岔口';
  if(p.s>=355)return '赤岩隘口';
  if(p.s>=298||p.s>=280&&Math.abs(p.x)<21)return '五拱水道';
  if(p.s>=147){
    if(p.x<-20&&p.s<254)return '金葉鐘丘';
    if(p.x>22&&p.s>205)return '碧鏡湖';
    return '高地草原';
  }
  if(p.x<-12&&p.s<104)return '風車丘';
  if(p.x>11&&p.s>55&&p.s<116)return '湖畔花野';
  if(p.x<-5&&p.s>104)return '古拱遺跡';
  return '高地草原';
}
export function profile(s, lane) {
  const u = clamp((s - fork) / (join - fork), 0, 1);
  const wave = Math.sin(Math.PI * u) ** 2;
  const upper = lane === 'bridge';
  const width = upper ? 2.1 - .82 * Math.exp(-(((s - (crossing+12)) / 6) ** 2)) : 4.2;
  return {
    x: (upper ? -1 : 1) * 9 * Math.sin(u * Math.PI * 2),
    y: (upper ? 8 : -2) * wave,
    width: width + (6.5 - width) * Math.max(0, 1 - Math.min(u, 1-u)*6)
  };
}
export function advance(p, dx, ds) {
  let s = clamp(p.s + ds, -3, door-1);
  let x = p.x + dx;
  if(s>gate&&s<=fork){
    for(const item of barriers){
      const d=Math.hypot(x-item.x,s-item.s);
      if(d<item.r+.38){
        const a=Math.atan2(s-item.s,x-item.x);
        x=item.x+(item.r+.38)*Math.cos(a);
        s=item.s+(item.r+.38)*Math.sin(a);
      }
    }
    const edge=extent(s);
    x=clamp(x,-edge,edge);
    return {x,s,y:meadowY(x,s),lane:null};
  }
  let lane = p.lane;
  if (s <= fork || s >= join) {
    const limit = s <= fork ? (s < 13 ? 8 : 6.1) : 9;
    return { x: clamp(x, -limit, limit), s, y:0, lane:null };
  }
  if (!lane) lane = (x <= 0) === (s < crossing) ? 'bridge' : 'creek';
  const path = profile(s, lane);
  const edge = path.width - .38;
  // Keep the east edge of the creek path clear of the steel support.
  const right = lane==='creek' && Math.abs(s-crossing)<1.12 ? 1.65 : Infinity;
  return {x: clamp(x, path.x-edge, Math.min(right,path.x+edge)), s, lane, y:path.y};
}
