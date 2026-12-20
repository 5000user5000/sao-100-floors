// Dialogue portraits of the named people (256 px webp in portraits/). The dialogue box shows the one whose name opens its title;
// titles that name no one (a shop page, the board, a hero) show none. No DOM here.
export const people = {cheng:'澄',hoen:'禾恩',yue:'岳',xi:'汐',rui:'芮',daiheng:'岱衡',qianxu:'芊緒',geyun:'葛芸',tangli:'棠梨',shuo:'燈匠朔',ling:'縫帆人苓',cen:'守燈人岑'};
// Other names the same people go by in titles: their shop or a title before the name.
const aliases = {'回鉚鐵鋪':'daiheng','折帆裁縫舖':'qianxu','藥師棠梨':'tangli','朔':'shuo','苓':'ling','岑':'cen'};
const names = Object.entries({...Object.fromEntries(Object.entries(people).map(([id,n]) => [n,id])),...aliases}).sort((a,b) => b[0].length-a[0].length);
// The portrait file for a dialogue title, or null.
export function portraitOf(title = '') {
  const head = String(title).split(/[｜：:（(\s]/)[0];
  const hit = names.find(([n]) => head === n) ?? names.find(([n]) => n.length > 1 && head.endsWith(n));
  return hit ? 'portraits/'+hit[1]+'.webp' : null;
}
