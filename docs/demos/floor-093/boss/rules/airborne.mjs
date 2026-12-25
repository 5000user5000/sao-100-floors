// 玩家有沒有被打離地面。規則與動作都要問，所以獨立一檔，不依賴別的檔。
export const AIRBORNE = 0.18; // 高過這裡就算浮空：只能舉劍，不能走、閃、出劍
export const floating = p => (p.air ?? 0) > AIRBORNE;
