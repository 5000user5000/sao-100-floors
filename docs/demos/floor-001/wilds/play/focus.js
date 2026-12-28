// 按過鈕以後，把鍵盤的焦點還給畫面。不還的話，焦點留在那顆鈕上：劍技和閃避的鍵沒有反應，空白鍵還會把剛關掉的面板又打開。
// 用鍵盤在面板裡走的人（detail 是 0）不搶他的焦點，關掉面板才還。

export function giveKeysBack() {
  if (!document.querySelector('#welcome').inert || document.querySelector('dialog[open]')) return; // 還在門口、還有框開著
  document.querySelector('#view').focus({ preventScroll: true });
}

export function listenForClicks() {
  document.querySelector('#view').tabIndex = -1;
  addEventListener('click', event => event.detail > 0 && event.target.closest?.('button, a') && giveKeysBack());
  for (const box of document.querySelectorAll('dialog')) box.addEventListener('close', giveKeysBack); // 按 Esc 關的也算
}
