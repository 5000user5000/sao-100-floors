// Keep arena times independent of older adventure saves.
const key='aincrad.f040.training.1';
export function battleRecord(){
  let best=null,extra=false;
  try{
    const seconds=Number(localStorage.getItem(key));
    if(Number.isFinite(seconds)&&seconds>0)best=seconds;
  }catch{}
  return {
    get crystals(){return extra?3:2},
    reserveCrystal(enabled){extra=!!enabled},
    get best(){return best},
    clearTime(t){
      if(!Number.isFinite(t)||t<=0||(best!==null&&t>=best))return false;
      best=t;
      try{localStorage.setItem(key,String(best))}catch{}
      return true;
    }
  };
}
