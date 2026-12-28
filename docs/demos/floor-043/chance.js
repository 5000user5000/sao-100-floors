// 可重現的亂數。獨立成檔，供沒有畫布的背景執行緒使用。
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// 同一數列，另可讀出目前位置或直接跳過 n 個數，讓背景執行緒接著同一處往下算。
export function stream(seed) {
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  next.seed = () => seed;
  next.seek = (n) => (seed = n);
  next.skip = (n) => {
    let a = 1664525,
      c = 1013904223;
    for (; n; n = Math.floor(n / 2)) {
      if (n % 2) seed = (Math.imul(seed, a) + c) >>> 0;
      c = (Math.imul(c, a) + c) >>> 0;
      a = Math.imul(a, a);
    }
  };
  return next;
}
// 幾個檔案各有一條共用數列，誰先搭誰先取。登記在這裡，晚搭的區域才能回到原本的位置。
const lines = new Map();
export function shared(name, seed) {
  lines.set(name, stream(seed));
  return lines.get(name);
}
export const positions = () => Object.fromEntries([...lines].map(([name, line]) => [name, line.seed()]));
export const resume = (spots) => Object.entries(spots).forEach(([name, at]) => lines.get(name).seek(at));
