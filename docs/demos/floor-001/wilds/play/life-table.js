// 血、藥水、坐下、火堆、倒下的數字。Cardinal 的表，要調就改這裡。
// player.life 是 0～100，畫面上寫的是 0～615（fight/moves.js 的 FULL_LIFE）。這裡的「血」寫幾成；藥水寫畫面上的數字。
//
//   wait  多久沒挨打才開始，秒
//   rate  每秒回幾 %
//   most  最多回到幾 %。已經比這個多的不會掉
export const MENDS = {
  field: { wait: 8, rate: 2, most: 60 }, // 野外走路、站著，沒在打
  ground: { wait: 3, rate: 3, most: 80 }, // 坐著
  fire: { wait: 3, rate: 10, most: 100 }, // 坐在火堆旁
  town: { wait: 3, rate: 5, most: 100 }, // 城裡、村子
};
export const TOGETHER = { within: 3, times: 1.5 }; // 坐著的時候，三公尺內有別的玩家也坐著
export const RESTED = { most: 80 }; // 在旅店住過：走路也能回到這裡。還剩多久由世界說

// 哪些安全的圓（map.js 的 safeAreas）算城裡、村子。里程石、水閘那些路邊的小地方不算：怪不會來，回血照野外
export const TOWNS = ['gate', 'postern', 'horunka', 'medai', 'valley', 'village', 'town'];

export const POTION = {
  own: 2, // 沒登入的人身上有幾瓶。到火堆或村子補滿
  heals: 200, // 畫面上的數字
  over: 5, // 幾秒內慢慢回完
  drinks: 1.5, // 喝多久
  slows: 0.5, // 喝的時候走多慢
  rest: 20, // 兩瓶之間
};

export const FALL = {
  keeps: 30, // 坐起來剩幾 %
  drops: 0.8, // 從站著到躺平，幾秒
  dims: 0.7, // 倒下幾秒後四周才暗一點：先看清楚自己倒了
  lies: 2.6, // 從倒下到坐起來，幾秒
  taken: 2.2, // 要送回安全的地方時，倒下幾秒後才轉黑
  clears: 25, // 怪退開幾公尺
  peace: 10, // 坐起來之後，幾秒內不過來
  again: 300, // 這麼多秒內倒第二次，就送回安全的地方
};
// 倒一次就送回安全的地方：塔前的夜裡，送到「補過的那段路」。以後的頭目也寫在這裡。回傳停點的代號，不送是 null
export const sendsBack = (leg, night) => (leg === 'tower-road' && night > 0.5 ? 'mender' : null);

export const FIRES = {
  sits: 3.2, // 坐在離火幾公尺內算火堆旁
  calls: 250, // 坐下時，這麼近、打倒過的怪會回來
};

// 剛倒下、剛坐起來、還沒走進去：誰都不過來
export const isLeftAlone = player => Boolean(player.isDown || player.isAway) || player.truceFor > 0;
