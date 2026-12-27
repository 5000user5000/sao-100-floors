// 門牌與店招的字樣。第一次寫漢字時系統要載入字體，可能卡上好幾秒，所以在背景執行緒寫。
export const SIZE = { door: 256, shop: 512 };
const BOARD = ['#223d3f', '#4d3124', '#3e4637', '#653423', '#483021'];
export function write(ctx, { kind, text, i }) {
  const n = SIZE[kind],
    shop = kind === 'shop';
  ctx.fillStyle = shop ? '#192b2a' : BOARD[i];
  ctx.fillRect(0, 0, n, n);
  ctx.strokeStyle = shop ? '#d4a55d' : '#d3ac63';
  ctx.lineWidth = 6;
  if (shop) ctx.strokeRect(9, 20, 494, 472);
  else ctx.strokeRect(7, 14, 242, 228);
  ctx.lineWidth = 2;
  if (shop) ctx.strokeRect(18, 30, 476, 452);
  else ctx.strokeRect(15, 27, 226, 202);
  ctx.fillStyle = shop ? '#ffdf9a' : '#f8e4af';
  ctx.textAlign = 'center';
  if (text && shop) {
    ctx.font = 'bold 142px serif';
    ctx.fillText(text[0], 256, 261);
    ctx.font = 'bold 51px Georgia';
    ctx.fillText(text[1].toUpperCase(), 256, 405, 438);
  } else if (text) {
    ctx.font = 'bold 70px serif';
    ctx.fillText(text, 128, 155, 202);
  }
  if (shop) return;
  for (const k of [23, 233]) {
    ctx.beginPath();
    ctx.arc(k, 128, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
// 送回的是像素，不是掛在執行緒名下的點陣圖，解散人手也不會變黑。
export function letter(input) {
  const n = SIZE[input.kind],
    ctx = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
  write(ctx, input);
  return ctx.getImageData(0, 0, n, n).data;
}
