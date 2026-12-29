// 共用節奏器把大於 250 ms 的間隔當作中斷。連續慢幀另行降載，
// 不改共用模組。分頁、開選單和改尺寸只重設樣本，不觸發降載。
export function fieldPace(base,on,apply) {
  let slow=0,fast=0,emergency=false;
  return {
    reset(t) { slow=fast=0; base.reset(t); },
    sample(t,ms) {
      if(!on) return;
      if(emergency) {
        fast=ms<34?fast+ms:0;
        if(fast>=3000) {
          emergency=false;slow=fast=0;
          base.reset(t); apply(base.scale,base.level);
        }
        return;
      }
      slow=ms>=100 && ms<2000?slow+1:0;
      if(slow>=5) {
        emergency=true;
        apply(Math.min(.6,base.scale),3);
      } else base.sample(t,ms);
    }
  };
}
