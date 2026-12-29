// F040 co-creation | AI assisted
// Keep arena times independent of older adventure saves.
const key='aincrad.f040.training.1';
export function battleRecord(){
  let best=null,extra=false,lastAttack=null;
  try{
    const saved=localStorage.getItem(key+'.la');
    if(['player','ally'].includes(saved))lastAttack=saved;
    const seconds=Number(localStorage.getItem(key));
    if(Number.isFinite(seconds)&&seconds>0)best=seconds;
  }catch{}
  return {
    get crystals(){return extra?3:2},
    reserveCrystal(enabled){extra=!!enabled},
    get best(){return best},
    get lastAttack(){return lastAttack},
    get reward(){return lastAttack?'斷鎖者':''},
    clearTime(t,owner){
      if(['player','ally'].includes(owner)){
        lastAttack=owner;
        try{localStorage.setItem(key+'.la',owner)}catch{}
      }
      if(!Number.isFinite(t)||t<=0||(best!==null&&t>=best))return false;
      best=t;
      try{localStorage.setItem(key,String(best))}catch{}
      return true;
    }
  };
}

export const worldKey='aincrad.f040.world.v1';
export const stages=['key','tower','guard','cleared'];
export function progress(storage){
  let saved={};
  try{storage??=globalThis.localStorage;saved=JSON.parse(storage.getItem(worldKey))||{}}catch{}
  const flags={};
  for(const stage of stages){if(saved[stage]!==true)break;flags[stage]=true}
  return {
    flags,
    get destination(){return flags.cleared?null:flags.key?12:9},
    hint(locked,near,atTower,inTown=false){
      if(flags.cleared)return '上層通道已開放';
      if(!flags.key){
        if(locked)return near?'按 E 拉下青色拉桿，取得銅鑰匙':'走到囚室對面，找青色拉桿';
        return (inTown?'出西門，':'')+'沿橘線到露天囚室取鑰匙';
      }
      if(atTower)return flags.tower?'按 E 進塔，'+this.goal:'按 E 用銅鑰匙開塔門';
      return flags.tower?'沿金線回塔，'+this.goal:'帶銅鑰匙沿金線前往迷宮塔';
    },
    get goal(){
      return ['到監獄遺跡拉下囚室拉桿','將銅鑰匙帶到迷宮塔','擊破火炬廊後的獄吏長','挑戰典獄長','上層通道已開放'][Object.keys(flags).length];
    },
    advance(stage){
      if(stages[Object.keys(flags).length]!==stage)return false;
      flags[stage]=true;
      try{storage.setItem(worldKey,JSON.stringify(flags))}catch{}
      return true;
    },
    reset(){
      try{storage.removeItem(worldKey)}catch{}
      for(const stage of stages)delete flags[stage];
    }
  };
}
