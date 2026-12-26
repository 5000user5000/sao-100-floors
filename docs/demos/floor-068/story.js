// What people here say, and what they do not · MIT · AI-assisted · @5000user5000
import { both, knowsIve } from './progress.js';
import { notes } from './lore.js';
import { t } from './words.js';

// Each speaker returns a page: { title, text, choices }. `do` carries what a choice leaves behind:
//   set      flags to raise          give    something for the bag
//   open     a counter: returning, forge, cart, song
//   next     what is said in answer
// Closing the page never uses anything up.
const end = s => s.f068_mourner_defeated;

function mira(s) {
  const title = t('米拉　·　烤餅的人', 'Mira · The Baker');
  if (end(s) && (s.f068_lorn || !s.f068_rubbing)) return { title, text: t('「天閘剛開那會兒，我還以為哪裡著了火。」\n\n米拉拍掉手上的粉。「那一爐餅全烤焦了。我跟孩子，誰也捨不得低頭。」',
    '“When the shutters opened, I thought something was on fire.”\n\nMira dusts the flour off her hands. “Burnt the whole batch. Neither of us could bear to look away, the child or me.”') };
  if (s.f068_rubbing && !s.f068_lorn) return { title, text: t('「洛……恩。這個彎，和爐邊那塊石頭上的一樣。」\n\n米拉念到水桶那一句，爐後傳來一聲笑。麵粉裡伸出一隻小手，等你把紙翻過來。',
    '“Lorn. See that curve? Just like the one on the oven stone.”\n\nWhen Mira reads the bit about the pail, someone giggles. A floury little hand reaches out for the page.'),
    choices: [{ label: t('把拓片留在爐邊', 'Leave the rubbing'), main: true, do: { set: ['f068_lorn'], next: { title, text: t('孩子把「洛恩」寫正了。最後一筆，拖出一條濕漉漉的鞋帶。\n\n「他明天還會來泡腳嗎？」\n\n米拉拿起炭條，在名字旁邊補畫了水桶。然後把一塊特別小的餅放進你手裡。',
      'The child writes Lorn the right way up. A dripping bootlace trails off the last letter.\n\n“Will he come back tomorrow to soak his feet?”\n\nMira takes the charcoal and draws a pail beside his name. Then she puts a very small loaf in your hand.') } } }] };
  if (!s.f068_met_mira) return { title, meet: 'f068_met_mira', text: t('「坐。先別說話，把手伸過來烤。」\n\n她塞給你一塊剛出爐的餅，等你咬了第一口，才問你從哪裡來。\n\n「黑了多久？我是照爐數算的。第三千一百爐。每天都多烤兩個，萬一有人回來。」',
    '“Sit. Don’t talk yet. Hold out your hands.”\n\nShe gives you a loaf straight from the oven, and waits until you have bitten it before she asks where you are from.\n\n“How long has it been dark? I go by the batches. Three thousand one hundred. I always make two too many, in case somebody comes back.”'),
    choices: [{ label: t('爐邊那塊石頭，字是倒的', 'The stone by the oven is upside down'), do: { next: errand(s, title) } }] };
  if (!s.f068_paper && !s.f068_lorn) return errand(s, title);
  if (s.f068_lorn) return { title, text: t('「今天第一爐餅，有一張特別小。孩子說要給洛恩留著。」\n\n米拉把餅翻了個面。「我說，等他把鞋穿好，餅都涼了。」',
    '“There’s a tiny loaf in the first batch. The little one saved it for Lorn.”\n\nMira turns the loaf. “It’ll be cold by the time he gets his boots on.”') };
  return { title, text: t('「從廣場西邊的拱門下去。聽見水桶碰井沿，就到了。」\n\n「下面濕，走慢一點。灰底下的人不是壞人，只是等太久了。」', '“Through the arch on the west of the plaza, and down. You’ll hear a pail knocking against the well.”\n\n“It’s wet. Go slowly. The ones under the ash aren’t wicked. They have only been waiting too long.”') };
}
function errand(s, title) {
  return { title, text: t('「補爐子時，我把那塊舊碑砌倒了。這幾天孩子在麵粉裡照著抄，連字也寫倒了。」\n\n米拉拂開案上的粉。「奧倫說，井邊有一模一樣的字。能替我拓一張回來嗎？」',
    '“When I patched the oven, I set that old stone upside down. Now the little one copies the letters upside down in the flour.”\n\nMira brushes off the counter. “Oren saw the same letters by the well. Could you bring back a rubbing?”'),
    choices: [{ label: t('收下拓紙與炭條', 'Take paper and charcoal'), main: true, do: { set: ['f068_paper'], next: { title, text: t('「炭條放倒，從上往下擦。淺的那幾筆，用小指按住。」\n\n「是奧倫教的。他說拓碑跟烤餅一樣，急不得。」', '“Lay the charcoal flat and rub downwards. Hold the shallow cuts with your little finger.”\n\n“Oren taught me. He says a rubbing is like a loaf. You can’t hurry it.”') } } }] };
}

function oren(s) {
  const title = t('奧倫　·　拓碑師', 'Oren · Stone Rubbings'), back = { label: t('歸還銘牌', 'Return the plates'), main: true, do: { open: 'returning' } };
  if (end(s)) return { title, choices: [back], text: s.f068_relieved ? t('奧倫把一張新拓的紙攤在桌上。四一七，下面是兩個字：伊芙。\n\n「刻得很深。」他把眼鏡摘下來擦，擦了很久。「第一次下刀的人，都會刻得太深。」',
    'Oren lays out a fresh rubbing. 417, and beneath it one word: Ive.\n\n“Cut deep,” he says, and cleans his glasses for a long while. “They always cut too deep the first time.”')
    : (s.f068_pin_back ? t('「鐘走了。」', '“The clock is running.” ') : t('「鐘還停著，天閘倒開了。」', '“The clock is still stopped, but the shutters opened.” '))
      + t('奧倫說。「我下去看過，四一七那塊碑還空著。」\n\n他把炭條一根一根收進盒子裡。「我再問問看。總有人記得。」', 'Oren says. “I went down to look. 417 is still blank.”\n\nHe puts his charcoal away stick by stick. “I’ll keep asking. Somebody will remember.”') };
  if (!s.f068_met_oren) return { title, meet: 'f068_met_oren', choices: [back], text: t('「你身上有響聲。」他沒有抬頭。「是銘牌吧。灰底下的人，每個都掛著一塊。」\n\n「拿來給我，我照著念一遍。念過的，名冊上就能劃掉一筆。他們會鬆口氣，你也會。」\n\n他把眼鏡推上去。「不必客氣。這種事本來就要有人做。」',
    '“You rattle.” He does not look up. “Plates, I expect. Everyone under the ash is wearing one.”\n\n“Bring them to me and I will read them out. Once it has been read, a line can be crossed off in the register. They rest easier. You will too.”\n\nHe pushes up his glasses. “No need for thanks. Somebody has to do it.”') };
  if (knowsIve(s)) return { title, choices: [back], text: t('奧倫把你抄來的那一行看了兩遍。\n\n「約四歲。整本名冊，只有這一行寫『約』。別人都有人報歲數。」他抬頭。「你說育幼庭的門框上，刻的是哪個名字？」\n\n「那一把刀，刻了兩個人。另一個還在嗎？」',
    'Oren reads the line you copied twice.\n\n“About four. In the whole register this is the only *about*. Everyone else had somebody to say.” He looks up. “What name did you find on that door frame?”\n\n“One knife cut two of them. Is the other still with us?”') };
  if (s.f068_registry) return { title, choices: [back], text: t('「『不能寫約』，那是我寫的。」奧倫說。\n\n「我問過糧院，問過橋頭，問過每一個跪著的人。沒有人丟了一個四歲的孩子。」他停了一下。「育幼庭我沒去成。灰把樓梯埋了。」',
    '“‘Do not write *about*.’ That was me,” says Oren.\n\n“I asked at the granary, at the bridge. I asked every one of the kneeling. Nobody was missing a girl of four.” He stops. “I never got to the Foundling Court. The ash had buried the stair.”') };
  if (s.f068_lorn) return { title, choices: [back], text: t('「那孩子又來借炭。我說，名字都會寫了，還要畫什麼？」\n\n奧倫指了指紙角。兩隻濕腳印，一大一小。', '“Back for more charcoal. I asked what else there was to draw.”\n\nOren points at the corner of the page. Two wet footprints, one big, one small.') };
  if (s.f068_rubbing) return { title, choices: [back], text: t('「別捲，炭還鬆著。平平拿到對面，米拉在等。」', '“Don’t roll it up. The charcoal is loose. Take it flat to Mira across the way.”') };
  return { title, choices: [back], text: t('「名冊原本在底下的庫房。水漲上來以後，就沒有人再下去過。」\n\n「你要是到了那裡，自己念也可以。只要念出聲來。」', '“The register itself is in the vault below. Nobody has been down since the water rose.”\n\n“If you get that far you can read them yourself. Only do it out loud.”') };
}

// Seven went through the veil with him. He has stayed by the bridge ever since.
function dagan(s) {
  const title = t('達根　·　橋頭', 'Dagan · At the Bridgehead');
  if (end(s)) return { title, text: t('他伸出一隻手，又攤開另一隻，慢慢數到第二根指頭。\n\n「七個。」達根說。「我一直不敢數出聲。現在可以一個一個說了。」', 'He holds up one hand, then opens the other and slowly counts off two more fingers.\n\n“Seven,” says Dagan. “I never dared count them aloud. I think I can say them now, one at a time.”') };
  if (!s.f068_met_dagan) return { title, text: both(s)
    ? t('「橋落下來的時候，我以為他們會站起來。」\n\n他把手從斷欄上移開。木頭上留下五道指印。\n\n「你要過去，就帶著這個。」他解下腰間的小鈴。', '“When the bridge came down, I thought they’d stand up.”\n\nHe lifts his hand from the broken rail. Five finger marks in the dust.\n\n“If you’re going across, take this.” He unhooks a little bell from his belt.')
    : t('「先去把手烤暖。別在這裡跟他們一起跪。」\n\n那人靠著斷欄，沒有看你。「橋是從對面收起來的。鎖銷朝哪邊，你自己去看。」\n\n「東邊往上有座鐘，西邊往下有座鐘。敲了，橋就落。對面有什麼？」他想了想。「對面什麼也沒有。」\n\n他從腰上解下一只小鈴。「這個給你。我用不著了。」',
    '“Warm your hands first. Don’t go kneeling here with the rest of them.”\n\nThe man leaning on the broken rail does not look round. “That bridge was raised from the far side. See for yourself which way the bolts face.”\n\n“There is one bell up to the east, and one down to the west. Ring them and it comes down. What’s over there?” He thinks about it. “Nothing. There’s nothing over there.”\n\nHe unhooks a small bell from his belt. “Take this. I’ve no more use for it.”'),
    choices: [{ label: t('收下喚名鈴', 'Take the calling bell'), main: true, do: { set: ['f068_met_dagan', 'f068_handbell'], sound: 'handbell', next: { title, text: t('「Dol 是鐘鳴，Varren 是回應。這座城就叫這個名字。」\n\n「搖一下，躲著的東西會忍不住應你。灰底下會亮，牆後面會響。」他頓了頓。「淺眠的，也會被你吵醒。自己挑時候。」\n\n「我就是忘了搖。」\n\n（按 B 搖鈴）',
      '“Dol is the stroke of a bell. Varren is the answer. That’s all the name means.”\n\n“Ring it, and whatever is hiding can’t help but answer. There’s a glow under the ash. There’s an echo behind the wall.” He pauses. “It will wake the light sleepers too. Pick your moment.”\n\n“I forgot to ring it. That’s all.”\n\n(Press B to ring)') } } }] };
  if (both(s)) return { title, text: t('「橋都落了，他們還跪著。跪太久，忘了在等什麼。」\n\n「灰幕後頭那個，我見過。它低下頭，牌子一不響，就是要走直線。往旁邊讓，別往後退。後退的那三個，我都沒拉住。」\n\n「它停下來撿東西的時候，才輪到你。」',
    '“The bridge is down and still they kneel. Stay down that long and you forget what for.”\n\n“I’ve seen the one behind the veil. When it bows and the plates go quiet, it means to walk straight. Step aside. Not back. Three of mine stepped back.”\n\n“Your turn comes when it stops to pick something up.”') };
  if (s.f068_bell_birth || s.f068_bell_rest) return { title, text: t('「鐘響的時候，少了一個。」他朝廣場抬了抬下巴。「我每天數，不會錯。」\n\n「他們不是要傷你。只是有人從旁邊走過，他們就以為橋開了。」\n\n「所以走過去之前，先搖鈴。亮的那個，就是醒著的那個。」',
    '“One of them left when the bell rang.” He nods at the plaza. “I count every day. I’m not wrong.”\n\n“They don’t mean you harm. Someone walks by and they think the bridge is open.”\n\n“So ring before you walk past. The one that glows is the one that’s awake.”') };
  return { title, text: t('「東邊的拱門出去是育幼庭，從屋頂可以走到白塔。西邊的拱門一直往下，下到沒有路為止。」\n\n「灰底下要是亮起火光，就是要動手了。那時候迎上去架開，比躲省力。」\n\n他看著跪著的那些人。「還有，別背對他們太久。」',
    '“East arch: the Foundling Court, and over the roofs to the White Tower. West arch: down, and keep going down until there is no more road.”\n\n“When you see the ember glow under the ash, they’re about to swing. Step in and turn it aside. It costs you less than running.”\n\nHe watches the kneeling. “And don’t keep your back to them for long.”') };
}

function holen(s) {
  const title = t('霍倫　·　鑄鐘匠的徒弟', 'Holen · The Bell-founder’s Apprentice'), anvil = { label: t('請他補劍', 'Have the sword mended'), main: true, do: { open: 'forge' } };
  if (end(s)) return { title, choices: [anvil], text: t('「你聽。」他把錘子放下。整座城都在滴水。\n\n「灰化了。鐘身熱起來，音會高半個音。得重新調過。」他好像很高興。「有得忙了。」', '“Listen.” He puts down the hammer. The whole city is dripping.\n\n“The ash is melting. A bell goes up half a tone when it warms. They’ll all want tuning again.” He seems pleased. “That’s years of work.”') };
  if (!s.f068_met_holen) return { title, meet: 'f068_met_holen', choices: [anvil], text: t('錘子停在半空。「劍給我。」\n\n他把劍身貼在耳朵上，彈了一下。「崩了三處。是鋼的聲音，悶。你要是撿得到碎鐘，我可以把鐘銅打進去。」\n\n「我師父說，好劍跟好鐘一樣，敲下去，要聽得見它自己的名字。」',
    'The hammer stops in mid-air. “Give me the sword.”\n\nHe lays the flat against his ear and flicks it. “Three chips. It sounds of steel: dull. If you come across a broken bell, bring me the bronze and I’ll work it in.”\n\n“My master used to say a good sword is like a good bell. Strike it, and you should hear its own name.”') };
  if (both(s)) return { title, choices: [anvil], text: t('「你要過橋？」霍倫把鉗子放下。\n\n「橋上有十二尊守衛像，兩邊各六尊。我師父刻的，我磨的。」他伸出手指，又數了一次。\n\n「我們只刻了十一尊。」', '“You’re crossing?” Holen lays down the tongs.\n\n“There are twelve guardians on that bridge, six a side. My master carved them. I did the polishing.” He counts on his fingers, and then counts again.\n\n“We only made eleven.”') };
  return { title, choices: [anvil], text: t('「你去過育幼庭的屋頂嗎？上面有人在搖鈴。那鈴是我澆的，裂了，我聽得出來。」\n\n「搖一下，屋頂上的都會醒。先找到搖鈴的那個。」', '“Been up on the roofs past the Foundling Court? There’s one up there with a handbell. I cast it. It’s cracked. I’d know it anywhere.”\n\n“One ring and every roof wakes up. Find the one with the bell first.”') };
}

function pedlar(s) {
  const title = t('行商　·　收牌子的人', 'The Pedlar · Who Buys Plates'), cart = { label: t('看看車上的東西', 'See what is on the cart'), main: true, do: { open: 'cart' } };
  if (end(s)) return { title, choices: [cart], text: t('「轉移門亮了。」行商把篷布綁好，又鬆開。\n\n「我本來想天一亮就走的。」他看著那盒銘牌。「還沒念完。再待幾天。」', '“The gate is lit.” The pedlar ties down the canvas, and then unties it.\n\n“I meant to go the moment it was light.” He looks at the box of plates. “I haven’t finished reading. A few more days.”') };
  if (!s.f068_met_pedlar) return { title, meet: 'f068_met_pedlar', choices: [cart], text: t('「我是跟你一樣從門進來的。進來，它就暗了。」\n\n「這裡沒有錢，只有牌子。所以我收牌子。」他晃了晃一只木盒，裡面嘩啦作響。\n\n「別那樣看我。每一塊，我都念過。」', '“Came in by the gate, same as you. Then it went dark.”\n\n“There’s no money here. Only plates. So I take plates.” He shakes a wooden box and it rattles.\n\n“Don’t look at me like that. I’ve read every one of them aloud.”') };
  return { title, choices: [cart], text: s.f068_lamp ? t('他盯著你腰上的燈。「那是井邊的？裡面是灰油，跟我賣的一樣。」\n\n「我的油是撿的。有時候天亮前──我是說，以前天亮前的那個時辰，繩子會動，桶子就在吊架底下。沒有人下來。」', 'He is staring at the lamp on your belt. “From the well? That’s ember oil, the same as I sell.”\n\n“I only find mine. Some mornings, or what used to be mornings, the rope moves, and there’s a barrel under the gantry. Nobody ever gets down.”')
    : t('「提燈？我沒有。不過老井上掛著一盞，沒有主人。奇怪的是，油一直是滿的。」', '“A lamp? I haven’t one. There’s one on the old well that belongs to nobody. The odd thing is, it’s always full.”') };
}

function mason(s) {
  const paper = s.f068_paper ? t('奧倫把紙裁得剛好，連末尾那雙小小的鞋也拓得下。', 'Oren cut the sheet to fit. Even the tiny pair of boots at the end will fit.') : '';
  return { title: notes.mason.title, text: notes.mason.body(s) + '\n\n' + paper, choices: [{ label: t('用炭拓下碑文', 'Take a charcoal rubbing'), main: true, do: { set: ['f068_rubbing'], sound: 'rustle', next: { title: notes.mason.title, text: t('兩隻鞋最後才浮出來。大的那隻，鞋帶沒有綁好。\n\n把拓片帶回去給米拉。', 'The two shoes come up last. On the large one the lace is untied.\n\nTake the rubbing back to Mira.') } } }] };
}

// Fifteen when he went up. He has not dared come down.
function lighter(s) {
  const title = s.f068_met_lighter ? t('提歐　·　點燈人', 'Teo · The Lamplighter') : t('點燈的人', 'Someone tending the lamp');
  if (end(s) && s.f068_morning) return { title, text: t('他坐在熄掉的燈前面，兩條腿掛在外頭，第一次往下看。\n\n「原來從這裡看得到育幼庭的屋頂。」他把用完的火柴一根一根排好。「我等一下就下去。我要走很遠的路，去接一個人。」', 'He is sitting in front of the dead lamp with his legs over the edge, looking down for the first time.\n\n“You can see the roof of the Foundling Court from here.” He lines up his spent matches one by one. “I’ll be going down soon. It’s a long way, and I have someone to fetch.”') };
  if (end(s)) return { title, text: t('燈芯上還留著一點火。油桶就擱在他腳邊。\n\n「天閘開了，對不對？」他沒有回頭。「那我遲到了。」', 'A little flame still clings to the wick. The oil pail rests at his feet.\n\n“The shutters opened, didn’t they?” He does not turn round. “Then I’m late.”') };
  if (!s.f068_met_lighter) return { title, text: t('他背對著你，提著桶，往一盞比屋子還大的燈裡加油。哼著一支很短的調子，只有四個音，反覆地哼。\n\n「油放那邊就好。」他說。「別擋著光。底下有人在看。」', 'He has his back to you. He is carrying a pail, topping up a lamp larger than a house, and humming a tune that is only four notes long, over and over.\n\n“Leave the oil over there,” he says. “Don’t stand in the light. Somebody’s watching from below.”'),
    choices: [{ label: t('把那四個音還給他', 'Give the four notes back to him'), main: true, do: { open: 'song' } }] };
  if (s.f068_promise) return { title, text: t('「輪到她的時候，你搖一下鈴。」提歐說。「我聽得見。這裡很高，但我聽得見。」\n\n他沒有再加油。', '“When it’s her turn, ring the bell,” says Teo. “I’ll hear it. It’s a long way up, but I’ll hear.”\n\nHe has stopped filling the lamp.') };
  const page = { title, text: t('「這盞燈不能熄。我跟人約好的。」\n\n「月亮熄了，我就去接她。所以，」他把桶子放穩，「月亮沒熄，我就還沒遲到。」\n\n他的手很穩。桌上放著一雙小孩的紅手套，量過，做大了一點。', '“This lamp mustn’t go out. I promised somebody.”\n\n“When the moon goes out I’ll come and fetch her. So,” he says, setting the pail down with care, “as long as it’s lit, I’m not late yet.”\n\nHis hands are quite steady. There is a pair of red mittens on the table, a child’s, measured, and made a little too large.') };
  if (knowsIve(s) && s.f068_told) page.choices = [{ label: t('告訴他四一七的事', 'Tell him about 417'), main: true, do: { set: ['f068_promise'], next: { title, text: t('他聽完，很久沒有說話。燈在他背後燒。\n\n「……四歲。她那時候說她五歲了。她都會把手舉高一點，怕我量矮了。」\n\n「名冊上寫『約』？」他的聲音第一次抖了。「不是約。她是春天生的。二月。下雨。」\n\n他看著燈，看了很久。「底下那個人，還在點名，對不對？輪到她的時候，你搖一下鈴。我聽得見。」',
    'He hears you out, and says nothing for a long time. The lamp burns behind him.\n\n“…Four. She told everyone she was five. She used to put her hand up over her head, so I wouldn’t measure her short.”\n\n“It says *about*?” For the first time his voice shakes. “It isn’t about. She was born in spring. In February. It was raining.”\n\nHe looks at the lamp for a long time. “The one down there is still calling the roll, isn’t he? When it’s her turn, ring the bell. I’ll hear it.”') } } }];
  return page;
}

const speakers = { mira, oren, dagan, holen, pedlar, mason, lighter };
export const conversation = (id, state) => speakers[id](state);
export const people = Object.keys(speakers);
