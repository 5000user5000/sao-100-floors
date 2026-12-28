// Names of places, things that can be read, and what the traveller carries · MIT · AI-assisted · @5000user5000
import { t, en } from './words.js';
import { both, knowsIve, knowsWhy, answers } from './progress.js';

export const areas = {
  hearth: t('餘燼聚落', 'Ember Settlement'), square: t('彩窗廣場', 'Glass Plaza'), foundling: t('育幼庭', 'Foundling Court'), ridge: t('屋脊街', 'Ridge Street'), tower: t('白塔', 'White Tower'),
  lanes: t('舊井街', 'Old Well Street'), yard: t('井南糧院', 'Granary Yard'), conduit: t('暗渠', 'The Conduit'), chapel: t('井下聖堂', 'Buried Chapel'), registry: t('名冊庫', 'The Registry'), names: t('千名墓廊', 'Gallery of Names'), edge: t('外緣天閘', 'The Outer Shutter'),
  bridge: t('年祭橋', 'Procession Bridge'), court: t('北岸前庭', 'North Court'), wardens: t('守鐘人宿館', 'The Wardens’ Hall'), leads: t('鉛頂', 'The Leads'), works: t('大鐘機室', 'The Clock Room'), crown: t('鐘冠', 'Crown of the Clock'), hand: t('時針', 'The Hour Hand'), moon: t('月背', 'Behind the Moon'),
  watch: t('中央聖堂・前廳', 'Sanctuary Vestibule'), rest: t('安息廳', 'Hall of Rest'),
};
const captions = {
  hearth: t('最後一座還有炊煙的地方', 'Where smoke still rises'), square: t('他們在等天亮', 'They are waiting for morning'), foundling: t('門框記得每個孩子的身高', 'The door frame remembers every child'), ridge: t('灰埋到屋簷，路就在屋頂上', 'The ash is up to the eaves. The road is the roofs'), tower: t('初誕之鐘', 'The Birth bell'),
  lanes: '', yard: t('一粒也沒有剩', 'Not a grain left'), conduit: t('水往下流', 'Water goes down'), chapel: t('灰從彩窗的縫裡落下', 'Ash sifts through the stained glass'), registry: t('每一個人都寫在這裡', 'Everyone is written down here'), names: t('帶燈', 'Bring a light'), edge: t('世界到這裡為止', 'The world stops here'),
  bridge: t('十二尊守衛', 'Twelve guardians'), court: t('對岸', 'The far side'), wardens: t('燈火通明，一個人都沒有', 'Every lamp is lit. No one is home'), leads: t('風', 'Wind'), works: t('它一直想往前走', 'It keeps trying to go on'), crown: t('', ''), hand: t('子時', 'Midnight'), moon: t('有人在加油', 'Someone is filling the lamp'),
  watch: t('不得留一人未應', 'Leave no one unanswered'), rest: '',
};

export function legend(area, s) {
  if (area === 'square' && s.f068_mourner_defeated) return t('灰裡多了許多腳印', 'Footprints in the ash');
  if (area === 'works' && s.f068_pin_back) return t('齒輪又咬上了', 'The gears mesh again');
  if (area === 'hand' && s.f068_pin_back) return t('過了子時', 'Past midnight');
  if (area === 'moon') {
    if (s.f068_morning) return t('燈熄了', 'The lamp is out');
    if (s.f068_mourner_defeated || s.f068_promise) return t('油桶擱在腳邊', 'The pail at his feet');
  }
  return captions[area] ?? '';
}

const say = (zh, english) => t(zh, english);
// Everything that can be read. `body` is given the floor's record, so that what it says may change.
export const notes = {
  gate: { title: say('轉移門', 'Teleport gate'), ask: say('看看轉移門', 'Look at the gate'), body: s => s.f068_mourner_defeated ? say('門心亮了，像有人在裡面點了燈。', 'There is light in the middle of it, as if someone had lit a lamp inside.') : say('你是從這裡進來的。它在你身後暗了下去，到現在都沒有再亮。\n門柱上貼著一張告示：「天亮後恢復通行。」紙已經黃了。', 'You came in through here. It went dark behind you, and has not lit since.\nA notice on the post: “Service resumes at daybreak.” The paper has gone yellow.') },
  winchWest: { title: say('橋鎖', 'The bridge lock'), ask: say('查看橋鎖', 'Inspect the lock'), body: s => both(s) ? say('兩道鎖銷都退到底了。', 'Both bolts have drawn all the way back.') : say('絞盤是空的。鎖銷的把手朝著對岸。\n這座橋，是從那一邊收起來的。', 'The winch is empty. The bolt handles face the far side.\nThis bridge was raised from over there.') },
  winchEast: { title: say('天明敕', 'Edict of the Morning'), ask: say('讀橋頭的敕碑', 'Read the edict'), body: () => say('「灰寒天降。南岸之民，於此靜候。\n天亮開橋，天亮開倉。大鐘既報，言出必行。」\n\n落款被人用鑿子刮掉了。', '“The ash has come. Let the south bank wait here in quiet.\nAt daybreak the bridge will open. At daybreak the stores will open. When the great clock strikes, this will be done.”\n\nThe signature has been chiselled away.') },
  swing: { title: say('鞦韆', 'The swing'), ask: say('看看鞦韆', 'Look at the swing'), body: s => s.f068_mourner_defeated ? say('停了。繩子上的霜在化。', 'It has stopped. The frost on the ropes is melting.') : say('沒有風，它自己在晃。座板磨得很亮，離地只有兩個手掌高。', 'There is no wind. It swings by itself. The seat is worn bright, two hands above the ground.') },
  notches: { title: say('門框', 'Door frame'), ask: say('看門框上的刻痕', 'Look at the notches'), flag: 'f068_heights', body: () => say('一道道刻痕，記著孩子們的身高。\n最高的一道旁邊寫著：「提歐，十五歲。去北岸點燈。」\n最矮的一道在你膝蓋旁邊：「伊芙，四歲。」兩道是同一把刀刻的。\n\n伊芙往上，沒有再刻。', 'Notches, recording how tall the children grew.\nBeside the highest: “Teo, fifteen. Gone north to light lamps.”\nThe lowest is next to your knee: “Ive, four.” The same knife cut both.\n\nAbove Ive, nothing.') },
  bed417: { title: say('第四一七號床', 'Bed 417'), ask: say('看看最小的床', 'Look at the smallest bed'), flag: 'f068_told', body: () => say('床尾掛著號碼：四一七。被子摺得很整齊，枕頭底下壓著一張紙。\n\n一個圓圓的月亮，旁邊架著梯子，梯子上有個人。底下的字是大人寫的：\n「睡吧。月亮熄了，我就來接妳。──提歐」', 'The number on the foot of the bed is 417. The blanket is neatly folded. There is a sheet of paper under the pillow.\n\nA round moon, a ladder against it, a man on the ladder. Underneath, in a grown-up hand:\n“Go to sleep. When the moon goes out I will come and fetch you. — Teo”') },
  watch: { title: say('望遠筒', 'Spyglass'), ask: say('湊近望遠筒', 'Look through the spyglass'), body: () => '' },
  sack: { title: say('空糧袋', 'Empty sacks'), ask: say('翻開破袋', 'Lift the torn sack'), flag: 'f068_food', body: s => say('糧袋一只只封得很好，蓋著北岸的蠟印。全是灰。\n最底下那只破了，旁邊露出一雙很小的木鞋，鞋底磨平了。\n\n有人在這裡等過開倉。', 'Sack after sack, sealed with the north bank’s wax. All of them are full of ash.\nThe lowest is torn. Beside it is a pair of very small wooden shoes, the soles worn flat.\n\nSomeone waited here for the stores to open.') },
  altar: { title: say('講壇', 'The pulpit'), ask: say('讀講壇上的書', 'Read the book on the pulpit'), body: () => say('鐸瓦倫的祈禱文，被水泡得只剩一段：\n\n「鐘鳴時，請應聲。\n　應過聲的，都有人記得。」', 'The litany of Dolvarren. Damp has left only one verse:\n\n“When the bell sounds, answer.\nWhoever has answered is remembered.”') },
  falseWall: { title: say('骨牆', 'A wall of bones'), ask: say('摸摸這面牆', 'Touch the wall'), body: () => say('有風，從骨頭的縫裡吹出來。', 'There is a draught between the bones.') },
  edge: { title: say('天閘的裂縫', 'The crack in the shutter'), ask: say('湊近裂縫', 'Put your eye to the crack'), flag: 'f068_edge', body: () => '' },
  gapSouth: { title: say('斷口', 'The gap'), ask: say('往下看', 'Look down'), body: () => say('霧裡有很多繩子，一條一條垂著，沒有一條搆得到對岸。', 'There are ropes hanging in the fog, a great many of them. None of them reaches the other side.') },
  feast: { title: say('長桌', 'The long table'), ask: say('看看桌上的菜', 'Look at the food'), body: () => say('烤鵝、葡萄、剛切開的麵包，熱騰騰的。\n\n盤子是空的。菜是畫上去的。', 'Roast goose, grapes, bread just cut and steaming.\n\nThe plates are empty. The food is painted on.') },
  bigWindow: { title: say('大彩窗', 'The great window'), ask: say('看看彩窗', 'Look at the window'), body: () => say('窗上畫著開倉的那一天：橋放下來，兩岸的人抱在一起。\n右下角寫著完工的日期。是明天。', 'It shows the day the stores were opened: the bridge down, and both banks in each other’s arms.\nThe date of completion is in the corner. It is tomorrow.') },
  terrace: { title: say('露臺', 'The terrace'), ask: say('望向南岸', 'Look south'), body: () => say('欄杆被人握得發亮。', 'The rail has been gripped until it shines.') },
  rules: { title: say('值更規', 'Rule of the Watch'), ask: say('讀值更規', 'Read the rule of the watch'), body: () => say('「值更者，執天閘之索。交班，乃可鬆索。\n　名冊點畢，方可交班。\n　不得留一人未應。」', '“The watch shall hold the shutter cable until relieved.\nWhen the roll is answered, the watch may be relieved.\nLeave no one unanswered.”') },
  lastRoster: { title: say('名冊・末頁', 'The roll, last page'), ask: say('翻開名冊最後一頁', 'Open the last page'), body: s => s.f068_relieved ? say('「四一七。伊芙。四歲。」\n最後一欄簽了字：「點畢。」', '“417. Ive. Aged four.”\nThe last column is signed: “Complete.”') : say('「四一七。」後面還是空的。', '“417.” The rest is still blank.') },
  crown: { title: say('XII', 'XII'), ask: say('看看時針', 'Look along the hand'), body: s => s.f068_pin_back
    ? say('分針又往前挪了一點。時針尖上的吊鏈，跟著輕輕響了一聲。', 'The minute hand inches forward. The chain on the tip of the hour hand gives a little rattle.')
    : say('時針停在子時，直直指著北方。月亮就吊在針尖上。\n\n鏈子很舊，但上過油。每一節都上過。', 'The hour hand has stopped at midnight, pointing due north. The moon hangs from its tip.\n\nThe chain is old, but it has been oiled. Every link of it.') },
  child: { title: say('爐子後面的孩子', 'The child behind the oven'), ask: say('看看孩子在寫什麼', 'See what the child is writing'), body: s => s.f068_mourner_defeated
    ? say('孩子在麵粉上畫了一個圓，四周添了好些短短的線。\n\n「明天，它還會來嗎？」', 'The child draws a circle in the flour, with little lines all around it.\n\n“Will it come back tomorrow?”')
    : s.f068_lorn ? say('麵粉裡寫著「洛恩」，寫正了。\n旁邊又寫了一個名字，寫到一半，被手臂遮住了。\n\n「這個還不能看。」', 'It says Lorn in the flour, the right way up.\nThere is another name beside it, half finished, behind an arm.\n\n“You can’t look at that one yet.”')
      : s.f068_rubbing ? say('孩子盯著你手裡捲起來的紙，手指上還沾著麵粉。\n\n「要給米拉看。她念給我聽。」', 'The child is staring at the paper in your hand, flour on every finger.\n\n“It’s for Mira. She reads them to me.”')
        : say('一塊鋪了麵粉的木板。孩子用手指照著爐邊的石頭抄字，抄得很認真，每一個都是倒的。\n\n看見你，孩子把兜帽拉低，又從底下偷看。', 'A board dusted with flour. The child is copying the letters from the oven stone with one finger, very carefully, every one of them upside down.\n\nThe hood comes down when you look. Then somebody peeps out from under it.') },
  barefoot: { title: say('跪在最前排的人', 'The man in the front row'), ask: say('看看最前排的人', 'Look at the front row'), body: s => s.f068_mourner_defeated
    ? s.f068_relieved ? say('別人都站起來了，只有他還跪著，嘴唇在動，一遍一遍，像在練習一個很久沒說的名字。\n那雙小鞋擺在他面前，鞋尖朝著亮的地方。', 'The others have risen. He alone still kneels, lips moving, over and over, as if practising a name he has not said for a long time.\nThe little shoes stand in front of him, toes to the light.') : say('別人都站起來了，只有他還跪著。他把那雙小鞋擺到前面，鞋尖朝著亮的地方。', 'The others have risen. He alone still kneels. He has set the little shoes down in front of him, toes to the light.')
    : s.f068_shoes ? say('兩雙木鞋並排擺在他膝前。一雙磨平了，一雙是新的，大了一號。\n\n他把新的那雙，往前推了一點。', 'Two pairs of wooden shoes stand side by side before his knees. One is worn flat. The other is new, and a size larger.\n\nHe has pushed the new pair a little further forward.')
    : say('他光著腳，腳底全是石粉。懷裡護著一雙新刻的木鞋，很小，還沒有人穿過。', 'He is barefoot, his soles white with stone dust. He is sheltering a new pair of wooden shoes. They are very small. No one has worn them.') },
  mason: { title: say('石匠・洛恩', 'Lorn, stonemason'), ask: say('讀井旁的碑文', 'Read the well tablet'), body: () => say('「他砌了這口井。夏天總把腳泡在井水裡，聽見提桶聲才慌忙穿鞋。」\n\n碑腳刻著兩隻鞋，一大一小。', '“He built this well. In summer he soaked his feet in it, and scrambled for his boots at the rattle of a pail.”\n\nTwo shoes are carved at the foot, one large, one small.') },
};
export const registryLine = say('名冊翻到最後一頁，最後一行：\n「四一七。女，約四歲。在糧院找到。沒有人來認。」\n\n旁邊是另一個人的字：「不能寫『約』。問到為止。」', 'The last line on the last page:\n“417. Girl, about four. Found in the granary. Unclaimed.”\n\nIn another hand: “Do not write *about*. Keep asking.”');
export const diaryPages = [
  say('守鐘長日誌\n\n「十一日。對南岸說了：天亮開橋，天亮開倉。大家都鬆了一口氣。\n　倉門我自己去開的。裡面沒有東西。北岸的也沒有。」', 'Journal of the Head Warden\n\n“The 11th. I have told the south bank: at daybreak the bridge, at daybreak the stores. Everyone breathed again.\nI went to open the stores myself. There is nothing in them. Nor in ours.”'),
  say('「十二日。不能讓他們知道。只要天還沒亮，我就沒有騙人。\n　我把大鐘的銷軸抽了。鐘停在子時。換更的鐘不響，誰會去接他的班？」', '“The 12th. They must not find out. So long as it is not morning, I have not lied.\nI have drawn the pin of the great clock. It has stopped at midnight. If the bell never calls the next watch, who will come to relieve him?”'),
  say('「二十日。黑得太久，有人起疑。我們在時針上掛了一盞大燈，跟他們說是月亮。\n　新來的點燈的孩子問我，要點到什麼時候。我說，到天亮。」', '“The 20th. Too dark for too long. People are asking. We have hung a great lamp from the hour hand and told them it is the moon.\nThe new lamp boy asked how long he was to keep it lit. I said, until morning.”'),
  say('「今天沒有人來吃飯。桌子還是擺了。畫得很像。」\n\n往後都是空白。最後一頁裡夾著一根青銅銷軸。', '“Nobody came to dinner. We laid the table all the same. The painting is very lifelike.”\n\nThe rest is blank. A bronze pin is pressed between the last pages.'),
];

// The next thing worth doing, said as shortly as it can be.
export function objective(quarter, s, pos) {
  if (s.f068_mourner_defeated) return quarter === 'rest' ? t('名冊右側　·　往上的門', 'The way up · Right of the roster') : s.f068_rubbing && !s.f068_lorn ? t('把洛恩的拓片帶給米拉', 'Bring Lorn’s rubbing to Mira') : t('天閘已開　·　往安息廳尋找出口', 'Shutters open · Find the exit in the Hall of Rest');
  if (quarter === 'tower' && pos?.y > 41) {
    if (!s.f068_golem) return t('擊敗鐘樓石像', 'Defeat the Belfry Colossus');
    return s.f068_bell_birth ? t('穿過東側拱門，搭配重平台下塔', 'Take the lift down through the east arch')
      : t('敲響初誕之鐘，啟動配重平台', 'Ring the Birth bell to power the lift');
  }
  if (quarter === 'names' && pos?.y < -39 && pos.z > 35 && pos.x > 2) {
    if (!s.f068_digger) return t('擊敗掘墓人', 'Defeat the Gravedigger');
    return s.f068_bell_rest ? t('到東側拱門下，搭鐘繩吊台回聚落', 'Ride the hoist under the east arch back to the settlement')
      : t('敲響長眠之鐘，啟動鐘繩吊台', 'Ring the Rest bell to power the hoist');
  }
  if (quarter === 'hearth' && s.f068_rubbing && !s.f068_lorn) return t('把洛恩的拓片帶給米拉', 'Bring Lorn’s rubbing to Mira');
  if (both(s) && ['crown', 'hand', 'moon'].includes(quarter)) {
    if (quarter === 'moon') return s.f068_promise
      ? t('提歐在等鈴聲', 'Teo is listening for the bell')
      : t('燈後傳來哼唱聲', 'Someone is humming behind the lamp');
    if (s.f068_met_lighter) return quarter === 'crown' ? t('沿東側木梯回大鐘機室', 'Down the east stairs to the clock room') : t('搭吊籃下去，或沿時針往南走', 'Take the hoist down or follow the hand south');
    return quarter === 'crown' ? t('北側有座吊籃', 'An oil hoist stands to the north') : t('時針北端有階梯往下', 'Steps lead down from the north end of the hand');
  }
  if (s.f068_waiting) { const { own, his } = answers(s); return his ? t('他在等四一七　·　到他面前，搖響喚名鈴', 'He is waiting for 417 · Stand before him and ring the calling bell') : own ? t('他在等四一七　·　你知道她的名字', 'He is waiting for 417 · You know her name') : s.f068_registry ? t('他在等四一七　·　育幼庭的門框上，刻著孩子們的身高', 'He is waiting for 417 · The children’s heights are cut into a door frame at the Foundling Court') : t('他在等四一七　·　名冊庫裡，一定有這一行', 'He is waiting for 417 · There must be a line for it in the registry'); }
  if (s.reached) return knowsWhy(s) && !s.f068_met_lighter ? t('月亮上有人　·　從鐘冠沿時針走過去', 'There is someone on the moon · Walk out along the hour hand') : t('灰幕後，它還在點名', 'Beyond the veil it is still calling the roll');
  if (both(s)) {
    if (s.f068_pin && !s.f068_pin_back) return t('把銷軸裝回大鐘機室', 'Fit the pin in the clock room');
    if (quarter === 'court') return s.f068_door_front ? t('穿過前廳盡頭的灰幕', 'Pass through the veil at the end of the vestibule') : t('正門從裡面閂著　·　東邊的宿館亮著燈', 'The front door is barred from within · Lights are burning to the east');
    if (quarter === 'wardens') return t('穿過長桌，往上走', 'Past the long table, and up');
    if (quarter === 'leads') return t('沿著鉛頂往北，找進機室的路', 'North along the leads, to the clock room');
    if (quarter === 'works') return knowsWhy(s) && !s.f068_met_lighter
      ? t('日誌裡的那盞燈，還亮著嗎？', 'Is the lamp from the journal still burning?')
      : t('搭配重平台下到前廳', 'Ride the counterweight down to the vestibule');
    if (quarter === 'watch') return s.f068_fire_watch ? t('穿過灰幕，進入安息廳', 'Pass through the veil into the Hall of Rest') : t('點起火堆，再穿過灰幕', 'Light the fire, then pass through the veil');
    return t('越過年祭橋', 'Cross the bridge');
  }
  if (quarter === 'hearth' && !s.f068_handbell) return t('朝彩窗下階，找橋頭的人', 'Take the steps toward the stained glass. Find the man by the bridge.');
  if (['lanes', 'yard'].includes(quarter) && !s.f068_bell_rest) return s.f068_paper && !s.f068_rubbing ? t('拓下老井旁的碑文', 'Take a rubbing beside the old well') : t('從老井爬下去', 'Climb down the old well');
  if (['conduit', 'chapel'].includes(quarter) && !s.f068_bell_rest) return t('穿過聖堂，往更深的地方走', 'Through the chapel, and deeper');
  if (quarter === 'registry' && !s.f068_bell_rest) return s.f068_lift_ready ? t('往南，下到千名墓廊', 'South, down to the Gallery of Names') : t('升降籠從下面閂著，去把它推開', 'The lift is barred from below. Throw the bar');
  if (quarter === 'names' && !s.f068_bell_rest) return t('順著黑暗走到底，敲響長眠之鐘', 'Follow the dark to its end and ring the Rest bell');
  if (['foundling', 'ridge'].includes(quarter) && !s.f068_bell_birth) return t('走屋頂往北，進白塔', 'North over the roofs to the White Tower');
  if (quarter === 'tower' && !s.f068_bell_birth) return t('往上，敲響初誕之鐘', 'Climb, and ring the Birth bell');
  if (s.f068_bell_birth) return t('往西下井，找長眠之鐘', 'West and down the well, to the Rest bell');
  if (s.f068_bell_rest) return t('往東登高，找初誕之鐘', 'East and up, to the Birth bell');
  return t('兩座鐘鎖著橋　·　東邊上塔，西邊下井', 'Two bells hold the bridge · East up the tower, west down the well');
}

// What the traveller carries. Read them in the pack; nobody explains them aloud. `use` marks what can be used from there.
export const goods = {
  oil: { name: t('灰油', 'Ember oil'), use: true, text: t('抹在劍上，灰會自己燒起來。\n四十五秒內，劍更利。\n\n守鐘人拿它餵月亮。', 'Smear it on the blade and the ash takes light.\nFor forty-five seconds the sword bites deeper.\n\nThe wardens feed it to the moon.') },
  warmstone: { name: t('暖石', 'Warm stone'), use: true, text: t('烤餅爐裡的卵石。\n清空凍傷值並解除凍傷。接下來兩分鐘不再受凍，腳步也輕些。\n\n米拉說，以前每個上工的人都帶一顆。', 'A pebble from the bread oven.\nClears frost buildup and cures frostbite. For two minutes it keeps the cold out and lightens your step.\n\nMira says everyone who went out to work used to carry one.') },
  thread: { name: t('歸火繩', 'Homeward wick'), use: true, text: t('一截燈芯。點著了，就會往最近的火飄。\n回到上次歇腳的火旁，身上的銘牌都還在。', 'A stub of wick. Lit, it drifts towards the last fire you sat at, and you with it.\nYou keep every plate you carry.') },
  bronze: { name: t('鐘銅', 'Bell bronze'), text: t('敲碎的鐘身。拿在手裡，還有一點餘音。\n霍倫能用它補劍。', 'A shard of a bell. Hold it and there is still a little sound in it.\nHolen can mend a sword with this.') },
};
export function pack(s, { loaves, maxLoaves, edge = 0 }) {
  const items = [];
  const add = (id, name, text, use) => items.push({ id, name, text, use });
  add('loaf', t('熱餅', 'Hot loaf') + ' × ' + loaves, t('米拉烤的。咬下去得停一停，燙。\n恢復生命。在任何一堆火旁都能再拿。\n\n整座城裡，只剩這個東西還天天出爐。', 'Baked by Mira. You have to stop to bite it. It burns.\nRestores health. Refilled at any fire.\n\nThe only thing in this city still made fresh every day.'), true);
  add('sword', t('你的劍', 'Your sword') + (edge ? ' ＋' + edge : ''), edge ? t(`霍倫用鐘銅補過 ${edge} 次。揮起來有回音。`, `Holen has mended it with bell bronze ${edge} time${edge > 1 ? 's' : ''}. It hums when it moves.`) : t('跟著你走了六十七層。', 'It has come with you up sixty-seven floors.'));
  add('plates', t('別人的銘牌', 'Other people’s plates') + ' × ' + s.plates, t('灰底下的人，每個都掛著一塊。上面有名字。\n\n奧倫會收，名冊庫也收。店家也收，但他們會先把名字念一遍。\n倒下時會掉在原地。', 'Everyone under the ash wears one. There is a name on it.\n\nOren will take them, and so will the registry. The pedlar takes them too, after reading each name aloud.\nIf you fall you drop them where you fell.'));
  for (const [id, g] of Object.entries(goods)) if (s.bag[id]) add(id, g.name + ' × ' + s.bag[id], g.text, g.use);
  if (s.f068_handbell) add('handbell', t('喚名鈴', 'Calling bell'), t('Dol 是鐘鳴，Varren 是回應。\n\n搖它，躲在附近的東西會忍不住應聲：灰底下會亮，牆後面會響。\n淺眠的，也會被你吵醒。\n\n按 B 搖鈴。', 'Dol is the stroke of a bell. Varren is the answer.\n\nRing it, and whatever is hiding nearby cannot help but answer: there is a glow under the ash, an echo behind the wall.\nLight sleepers will wake as well.\n\nPress B to ring.'));
  if (s.f068_lamp) add('lamp', t('井邊的提燈', 'The lamp from the well'), t('掛在老井上。沒有主人，油卻是滿的。\n有人每天來加。\n\n按 G 點燈或熄燈。', 'It hung on the old well. It belongs to no one, and yet it was full of oil.\nSomeone fills it every day.\n\nPress G to light it or put it out.'));
  if (s.f068_lorn) add('small', t('特別小的餅', 'A very small loaf'), t('孩子捏的，比別的小一圈，留給洛恩。\n洛恩沒有來拿。孩子想了想，給了你。\n\n行囊裡的熱餅多一個。', 'Shaped by the child and saved for Lorn. He never came for it, so the child gave it to you.\n\nYou can carry one more loaf.'));
  if (s.f068_paper || s.f068_rubbing) add('paper', s.f068_rubbing ? t('洛恩的拓片', 'Rubbing of Lorn') : t('拓紙與炭條', 'Paper and charcoal'), s.f068_rubbing ? t('「夏天總把腳泡在井水裡，聽見提桶聲，才慌忙穿鞋。」\n\n碑腳刻著兩隻鞋。一隻大的，一隻小的。', '“He soaked his feet in the well all summer, and scrambled for his boots at the sound of the pail.”\n\nTwo shoes are carved at the foot. One large, one small.') : t('奧倫裁的紙，剛好蓋住一塊碑。', 'Cut by Oren to fit one tablet exactly.'));
  if (s.f068_food && !s.f068_shoes) add('shoes', t('磨平的小木鞋', 'Tiny worn shoes'), t('在糧院的空袋底下找到。鞋底磨平了，鞋帶打的是大人教的結。\n\n廣場上有個人，手裡也有一雙。', 'Found under the empty sacks in the granary. The soles are worn flat. The laces are tied in a knot a grown-up taught.\n\nThere is a man in the plaza holding another pair.'));
  if (s.f068_heights) add('notch', t('記下的刻痕', 'A copied notch'), t('「伊芙，四歲。」\n「提歐，十五歲。去北岸點燈。」\n\n育幼庭的門框。兩道是同一把刀刻的。', '“Ive, four.”\n“Teo, fifteen. Gone north to light lamps.”\n\nFrom the nursery door frame. The same knife cut both.'));
  if (s.f068_told) add('drawing', t('枕頭底下的畫', 'The drawing under the pillow'), t('月亮、梯子、梯子上的人。\n「睡吧。月亮熄了，我就來接妳。」', 'A moon, a ladder, someone on the ladder.\n“Go to sleep. When the moon goes out I will come and fetch you.”') + '\n\n' + (s.f068_morning ? t('月亮熄了。', 'The moon has gone out.') : t('月亮一直沒有熄。', 'The moon has never gone out.')));
  if (s.f068_registry) add('line', t('抄下的末行', 'The last line, copied'), t('「四一七。女，約四歲。在糧院找到。沒有人來認。」\n\n旁邊是另一個人的字：「不能寫『約』。問到為止。」', '“417. Girl, about four. Found in the granary. Unclaimed.”\n\nIn another hand: “Do not write *about*. Keep asking.”'));
  if (s.f068_diary) add('diary', t('守鐘長日誌', 'The Head Warden’s journal'), diaryPages.join('\n\n'));
  if (s.f068_pin && !s.f068_pin_back) add('pin', t('大鐘的銷軸', 'Pin of the great clock'), t('夾在日誌裡。青銅，有我小臂長。\n\n少了它，鐘就走不動。', 'Pressed between the pages of the journal. Bronze, as long as a forearm.\n\nWithout it the clock cannot go.'));
  if (s.f068_mourner_defeated) add('blank', t('空白銘牌', 'Blank nameplate'), t('最後的送葬者當作臉戴著的牌子。邊框只刻了半圈。\n\n每個人的名字都由下一個人刻。輪到它的時候，已經沒有下一個人了。', 'The Last Mourner wore this for a face. Its border was finished only halfway round.\n\nEach name is cut by whoever comes next. When its turn came, there was no one next.'));
  if (s.f068_relieved) add('key', t('大鐘的上鏈鑰', 'Winding key'), t('握柄磨得發亮，刻著一行小字：\n「天亮以後，請交給下一位。」', 'The grip is worn bright. Small letters read:\n“When it is light, please hand to the next.”'));
  if (s.f068_morning) add('match', t('用完的火柴', 'A spent match'), t('提歐給的。\n「以後不用了。」\n\n他要走很遠的路，去接一個人。', 'From Teo.\n“I shan’t need these.”\n\nHe has a long way to walk, and someone to fetch.'));
  return items;
}
void en; void knowsIve;
