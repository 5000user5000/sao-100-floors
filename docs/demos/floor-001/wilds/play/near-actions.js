// 好幾件事同時可以做的時候，誰先誰後。只有計算，不碰畫面。
//
// 手機右手只有兩格，超過就收掉後面的；鍵盤 R 看牠、E 順手的事；旁邊的人可以打字說話時，E 是說話、順手的事換到 F。
//   1 跟誰說話
//   2 順手的事：同時有好幾件，照 play/deeds.js 的順序只出一件
//     （上車、下車和這段路自己的事 → 坐火堆旁 → 開門、進城 → 路邊小事 → 坐椅子 → 躺下 → 坐下休息）
//   3 看牠、換一隻
//   4 看一眼：排在所有的事後面
// 把東西給他看，是跟他說話以後外殼出的選項。說話時這裡全部收起來，不會同時出現。
const PLACES = 2; // play/touch/layout.js 的 at() 有幾格。已經放上去的不讓位，所以要先挑好再交給它

// 旁邊那件事現在做不做得了；做不了就不寫出來，按下去也不做
export function offerFor({ offer, isRiding, isDown, isLeaving, isBusy, isDrawn }) {
  if (!offer || isDown || isLeaving) return null;
  if (isBusy && !isRiding) return null; // 正在打、正在上課：先顧眼前。坐在車上一定下得了車
  if (offer.canLook?.() === false) return null;
  return offer.rests && isDrawn ? null : offer;
}

// hail：說話；deed：順手的事 { key, text, go }；watch：看牠、換一隻；isGlance：這件順手的事是「看一眼」
export function nearActions({ hail, deed, watch, isGlance }) {
  const wanted = isGlance ? [hail, watch, deed] : [hail, deed, watch];
  return wanted.filter(Boolean).slice(0, PLACES);
}
