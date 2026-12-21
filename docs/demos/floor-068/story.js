// Upside Down · MIT · AI-assisted · @5000user5000
import { t, inscriptions, en } from './routes.js';

// Return the dialogue and its optional choice. Dismissing it never consumes an item.
export function conversation(id, state) {
  const mira = id === 'oven';
  if (id === 'mason') {
    const tablet = inscriptions.mason;
    const paper = state.f068_paper
      ? t('奧倫把紙裁得剛好，連末尾那雙小小的鞋也拓得下。', 'Oren cut the sheet to fit. Even the tiny pair of boots at the end will fit.')
      : t('行囊裡還有一張包餅的紙。翻過來，背面是乾淨的。', 'There is a bread wrapper in your pack. The back is clean.');
    return {
      title: tablet.title,
      text: tablet.lines.join(en ? ' ' : '') + '\n\n' + paper,
      choice: t('用炭拓下碑文', 'Take a charcoal rubbing'),
      flag: 'f068_rubbing',
      result: t('拿到洛恩的拓片。回彩窗廣場，向南走到餘燼聚落的烤餅爐。', 'Rubbing of Lorn obtained. Go south from the plaza to the settlement oven.'),
    };
  }
  const title = mira ? t('米拉　·　爐邊的倒字', 'Mira · Upside Down') : t('拓碑師　·　奧倫', 'Oren · Stone Rubbings');
  if (state.f068_lorn) {
    const text = mira
      ? t('「今天第一爐餅，有一張特別小。孩子說要給洛恩留著。」\n\n米拉把餅翻了個面。「我說，等他把鞋穿好，餅都涼了。」',
        '“There’s a tiny loaf in the first batch. The little one saved it for Lorn.”\n\nMira turns the loaf. “It’ll be cold by the time he gets his boots on.”')
      : t('「那孩子又來借炭。我說，名字都會寫了，還要畫什麼？」\n\n奧倫指了指紙角。兩隻濕腳印，一大一小。',
        '“Back for more charcoal. I asked what else there was to draw.”\n\nOren points at the corner of the page. Two wet footprints, one big, one small.');
    return { title, text };
  }
  if (state.f068_rubbing && mira) {
    return {
      title,
      text: t('「洛……恩。這個彎，和爐邊那塊石頭上的一樣。」\n\n米拉念到水桶那一句，爐後傳來一聲笑。麵粉裡伸出一隻小手，等你把紙翻過來。',
        '“Lorn. See that curve? Just like the one on the oven stone.”\n\nWhen Mira reads the bit about the pail, someone giggles. A floury little hand reaches out for the page.'),
      choice: t('把拓片留在爐邊', 'Leave the rubbing'),
      flag: 'f068_lorn',
      result: t('孩子把「洛恩」寫正了。最後一筆，拖出一條濕漉漉的鞋帶。\n\n「他明天還會來泡腳嗎？」\n\n米拉拿起炭條，在名字旁邊補畫了水桶。',
        'The child writes Lorn the right way up. A dripping bootlace trails off the last letter.\n\n“Will he come back tomorrow to soak his feet?”\n\nMira takes the charcoal and draws a pail beside his name.'),
    };
  }
  if (state.f068_rubbing) return { title, text: t('「別捲，炭還鬆著。平平拿到對面，米拉在等。」',
    '“Don’t roll it up. The charcoal is loose. Take it flat to Mira across the way.”') };
  if (state.f068_paper) return { title, text: mira
    ? t('「順著廣場西邊下去。聽見水桶碰井沿，就到了。」', '“Go down the west steps. Listen for the bucket knocking against the well.”')
    : t('「紙貼上井邊那塊碑。炭條放倒，從上往下擦。刻得淺的那幾筆，用小指按住。」',
      '“Press the paper against the well tablet. Lay the charcoal flat. Rub downwards. Hold the shallow cuts with your little finger.”') };
  return {
    title,
    text: mira
      ? t('「補爐子時，我把那塊舊碑砌倒了。這幾天孩子在麵粉裡照著抄，連字也寫倒了。」\n\n米拉拂開案上的粉。「奧倫說，井邊有一模一樣的字。能替我拓一張回來嗎？」',
        '“When I patched the oven, I set that old stone upside down. Now the little one copies the letters upside down in the flour.”\n\nMira brushes off the counter. “Oren saw the same letters by the well. Could you bring back a rubbing?”')
      : t('「孩子問我，爐邊那個字，倒過來該怎麼念。」\n\n奧倫把一條炭包進紙裡。「廣場西邊有口老井。把井旁的碑拓回來，交給米拉。」',
        '“The child asked how to read that upside-down letter on the oven.”\n\nOren wraps a stick of charcoal. “West of the plaza, by the old well, there’s a tablet. Take a rubbing to Mira.”'),
    choice: t('收下拓紙與炭條', 'Take paper and charcoal'),
    flag: 'f068_paper',
    result: t('爐邊的倒字　·　從廣場往西下行，找井旁的石碑。', 'Upside Down · Go west from the plaza. Find the tablet by the well.'),
  };
}
