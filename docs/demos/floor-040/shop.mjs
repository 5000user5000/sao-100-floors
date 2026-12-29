// F040 co-creation | AI assisted
// The inventory travels with the existing hunting save. Practice rooms use their own supplies.
export const potion={id:'potion',name:'紅色回復藥',price:50,limit:9,heal:40,kind:'消耗品'};
export const equipment={bracer:4,vest:2,boots:.1};
export const goods=[
  {...potion,effect:'回復 '+potion.heal+' HP'},
  {id:'bracer',name:'鑄鐵護腕',price:240,limit:1,effect:'每次命中傷害 +'+equipment.bracer,kind:'手部'},
  {id:'vest',name:'鉚釘皮甲',price:1000,limit:1,effect:'每次受傷 −'+equipment.vest,kind:'身體'},
  {id:'boots',name:'荒原輕靴',price:1600,limit:1,effect:'移動速度 +'+equipment.boots*100+'%',kind:'足部'}
];

export function inventory(saved){
  const bag={};
  for(const {id,limit} of goods){
    const n=saved?.[id];
    bag[id]=Number.isInteger(n)&&n>=0&&n<=limit?n:0;
  }
  return bag;
}
export function purchase(stats,id){
  const item=goods.find(g=>g.id===id);
  if(!item||stats.bag[id]>=item.limit||stats.col<item.price)return false;
  stats.col-=item.price;
  stats.bag[id]++;
  return true;
}
export function drink(h){
  if(!h.stats.bag.potion||h.hp<=0||h.hp>=h.max)return 0;
  const before=h.hp;
  h.hp=Math.min(h.max,h.hp+potion.heal);
  h.stats.bag.potion--;
  return h.hp-before;
}
