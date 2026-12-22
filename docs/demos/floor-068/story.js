// Upside Down · MIT · AI-assisted · @5000user5000
import { t, inscriptions, en, both, knowsIve } from './routes.js';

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
  if (id === 'dagan') return dagan(state);
  const title = mira ? t('米拉　·　爐邊的倒字', 'Mira · Upside Down') : t('拓碑師　·　奧倫', 'Oren · Stone Rubbings');
  if (state.f068_mourner_defeated && (state.f068_lorn || !state.f068_rubbing)) {
    return { title, text: mira
      ? t('「今天不用點燈就看得見麵團了。」\n\n米拉拍掉手上的粉，走到爐子前面，抬頭看了很久。孩子拉她的圍裙，問那個亮的東西叫什麼。',
        '“I could see the dough this morning without a lamp.”\n\nMira dusts off her hands and stands looking up for a long time. The child tugs her apron and asks what the bright thing is called.')
      : state.f068_relieved
        ? t('奧倫把一張新拓的紙攤在桌上。四一七，下面是兩個字：伊芙。\n\n「刻得很深。」他把眼鏡摘下來擦，擦了很久。「第一次下刀的人，都會刻得太深。」',
          'Oren lays out a fresh rubbing. 417, and beneath it one word: Ive.\n\n“Cut deep,” he says, and cleans his glasses for a long while. “They always cut too deep the first time.”')
        : t('「鐘走了。」奧倫說。「我下去看過，四一七那塊碑還空著。」\n\n他把炭條一根一根收進盒子裡。「我再問問看。總有人記得。」',
          '“The clock is running,” says Oren. “I went down to look. 417 is still blank.”\n\nHe puts his charcoal away stick by stick. “I’ll keep asking. Somebody will remember.”') };
  }
  if (!mira && knowsIve(state) && !state.f068_mourner_defeated) {
    return { title, text: t('奧倫把你抄來的那一行看了兩遍。\n\n「約四歲。整本名冊，只有這一行寫『約』。別人都有人報歲數。」他抬頭。「你說育幼庭的門框上，刻的是哪個名字？」',
      'Oren reads the line you copied twice.\n\n“About four. In the whole registry this is the only *about*. Everyone else had somebody to say.” He looks up. “What name did you find on that door frame?”') };
  }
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

// Seven crossed the white line with him. He has stayed on this side of it since.
function dagan(state) {
  const title = t('達根　·　橋頭', 'Dagan · At the Bridgehead');
  const flag = state.f068_met_dagan ? undefined : 'f068_met_dagan';
  if (state.f068_mourner_defeated) return { title, text: t('他把手舉到眼前擋光，像是忘了該怎麼擋。\n\n「七個。」達根說。「我一直不敢數出聲。現在可以一個一個說了。」',
    'He lifts a hand against the light as if he had forgotten how.\n\n“Seven,” says Dagan. “I never dared count them aloud. I think I can say them now, one at a time.”') };
  if (both(state)) return { title, text: t('「橋都落了，他們還跪著。跪太久，忘了在等什麼。」\n\n「過了白線的那個，我見過。它低下頭，牌子一不響，就是要走直線。往旁邊讓，別往後退。後退的那三個，我都沒拉住。」\n\n「它停下來撿東西的時候，才輪到你。」',
    '“The bridge is down and still they kneel. Stay down that long and you forget what for.”\n\n“I’ve seen the one past the white line. When it bows and the plates go quiet, it means to walk straight. Step aside. Not back. Three of mine stepped back.”\n\n“Your turn comes when it stops to pick something up.”') };
  if (state.f068_birth_rung || state.f068_rest_rung) return { title, text: t('「鐘響的時候，少了兩個。」他朝廣場抬了抬下巴。「我每天數，不會錯。」\n\n「他們不是要傷你。只是有人從旁邊走過，他們就以為橋開了。」\n\n「灰底下要是亮起火光，就是要動手了。那時候迎上去架開，比躲省力。」',
    '“Two of them left when the bell rang.” He nods at the plaza. “I count every day. I’m not wrong.”\n\n“They don’t mean you harm. Someone walks by and they think the bridge is open.”\n\n“When you see the ember glow under the ash, they’re about to swing. Step in and turn it aside. It costs you less than running.”') };
  return { title, flag, choice: flag && t('點頭', 'Nod'),
    text: t('「先去把手烤暖。別在這裡跟他們一起跪。」\n\n那人靠著斷欄，沒有看你。「橋是從對面收起來的。鎖銷朝哪邊，你自己去看。」\n\n「東邊一座鐘，西邊一座鐘。敲了，橋就落。對面有什麼？」他想了想。「對面什麼也沒有。」',
      '“Warm your hands first. Don’t go kneeling here with the rest of them.”\n\nThe man leaning on the broken rail does not look round. “That bridge was raised from the far side. See for yourself which way the bolts face.”\n\n“One bell east, one bell west. Ring them and it comes down. What’s over there?” He thinks about it. “Nothing. There’s nothing over there.”'),
    result: t('鎖著橋的兩座鐘，一座在東邊的白塔，一座在西邊的井底。', 'Two bells hold the bridge: one up the White Tower, one below the old well.') };
}
