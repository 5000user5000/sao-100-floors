// F040 co-creation | AI assisted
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

function service(id,stock,weather){
  switch(id){
    case 'supplies':return stock===3?
      ['你的份我記下了。每場練習都有三枚回復結晶，受傷時按 F 就能用。',
        [['改回兩枚','normal']]]:
      ['你手上有兩枚回復結晶。要多帶一枚嗎？到你離開遊戲前，每次進獄吏長關口或王房，我都會替你補到三枚。',
        [['領取備用結晶','extra']]];
    case 'training':return ['想練切換嗎？進獄吏長關口試試。等獄吏長抬起手，按 Q 讓隊友接手。也可以先從石階走上去。',
      [['進入獄吏長關口','guard'],['走火炬廊','stairs']]];
    case 'travel':return ['現在的天候是「'+weather+'」。出西門，沿南側岩壁走可到監獄遺跡。往北繞過岩壁通往迷宮塔。要去哪裡？',
      [['前往監獄遺跡','prison'],['前往迷宮塔','tower']]];
    case 'creatures':return ['監獄遺跡裡有狗頭人和史萊姆。想近看哪一隻？',
      [['查看狗頭人','kobold'],['查看史萊姆','slime']]];
    default:throw Error('Unknown resident');
  }
}

// F040 co-creation | AI assisted. Positions remain inside the open plaza.
export const rota=[
  [[-3.5,8.5],[-6,12],[-2.5,4]],
  [[3.5,8.5],[6,12],[2.5,4]],
  [[-4,16],[-7,17],[-6,9]],
  [[4,16],[7,17],[6,9]]
];
export function schedule(hour,dt,people=residents){
  const period=hour>=6&&hour<12?0:hour>=12&&hour<18?1:2;
  people.forEach((person,i)=>{
    const [x,s]=rota[i][period],dx=x-person.x,ds=s-person.s;
    const scale=Math.min(1,dt*1.45/(Math.hypot(dx,ds)||1));
    person.walking=scale>0&&Math.hypot(dx,ds)>.03;
    if(person.walking)person.direction=Math.atan2(dx,-ds);
    person.x+=dx*scale;person.s+=ds*scale;
  });
}
export function conversation(id,stock,weather,flags={}){
  const [words,options]=service(id,stock,weather);
  const news=flags.cleared?'上層通道已打開。':flags.guard?'整備廳已安全，王房就在前面。':
    flags.tower?'塔門已經開啟，小心關口的獄吏長。':flags.key?'把銅鑰匙帶去塔門，別走錯岔口。':'';
  return [news+words,options];
}
