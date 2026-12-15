// Display names only. Floor roles and dialogue are community proposals.
export const partyNames={player:'Kirito',ally:'Asuna'};
export const residents=[
  {id:'training',name:'Klein',job:'前衛',model:2,x:-3.5,s:8.5},
  {id:'supplies',name:'Lisbeth',job:'補給員',model:3,x:3.5,s:8.5},
  {id:'travel',name:'Agil',job:'嚮導',model:4,x:-4,s:16},
  {id:'creatures',name:'Silica',job:'生態記錄員',model:5,x:4,s:16}
];

export function closestResident(p){
  let best=null,range=3.85;
  for(const person of residents){
    const d=Math.hypot(person.x-p.x,person.s-p.s);
    if(d<=range){best=person;range=d}
  }
  return best;
}

export function avoidResidents(p){
  for(const person of residents){
    const dx=p.x-person.x,ds=p.s-person.s,d=Math.hypot(dx,ds);
    if(d<.82){
      const angle=Math.atan2(ds,dx);
      p.x=person.x+.82*Math.cos(angle);
      p.s=person.s+.82*Math.sin(angle);
    }
  }
}

export function conversation(id,stock,weather){
  switch(id){
    case 'supplies':return stock===3?
      ['你的份我記下了。每場練習都有三枚回復結晶，受傷時按 F 就能用。',
        [['改回兩枚','normal']]]:
      ['你手上有兩枚回復結晶。要多帶一枚嗎？到你離開遊戲前，每次進守門廳或王房，我都會替你補到三枚。',
        [['領取備用結晶','extra']]];
    case 'training':return ['想練切換嗎？進守門廳試試。等石衛抬起手，按 Q 讓隊友接手。也可以先從石階走上去。',
      [['進入守門廳','guard'],['走迴轉石階','stairs']]];
    case 'travel':return ['現在的天候是「'+weather+'」。想看整座山谷就走岩橋，想沿著水邊走就選溪谷。兩條路都通往迷宮塔，要我送你到哪裡？',
      [['前往岩橋','bridge'],['前往溪谷','creek']]];
    case 'creatures':return ['岩狼的白鬃往後生，山豬低下頭時才看得清那對銅角。想近看哪一隻？',
      [['查看霜鬃岩狼','wolf'],['查看銅角山豬','boar']]];
    default:throw Error('Unknown resident');
  }
}
