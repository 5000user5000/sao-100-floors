// 站在可以互動的東西旁邊時，畫面下方寫「F 做什麼」。一次只寫一件；手機改用按鍵（ui/phone.mjs）
export function createAsk({ t }) {
  const box = document.querySelector('#ask');
  let said = '';
  return {
    // key：要寫的字的代號，沒有就是空的。每格呼叫，沒有變化就不碰畫面
    update(key, lang) {
      const s = key ? lang + key : '';
      if (s === said) return;
      said = s;
      box.hidden = !key;
      if (key) box.innerHTML = `<kbd>F</kbd> ${t(key)}`;
    },
  };
}
