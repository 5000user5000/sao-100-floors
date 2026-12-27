// 城裡的人和第一段主線。只有資料和規則，不碰畫面，Node 可以直接測。
// 台詞取自 floors/floor-043/npcs/ 的人物檔案與 story-and-quests.md 第一幕。每句依序為中文、英文。
import { defineQuests } from '../../shared/quest-log/quest-log.js';
import { camp } from './duel-plan.js';
import { gate, point, step, tower } from './layout.js';
import { pastAct1 } from './passage.js';

const { sin, cos, atan2 } = Math;
// 沿第 i 條街離中心 r 公尺、偏右 x 公尺。
const along = (i, r, x = 0) => {
  const [e, , s] = point(i * step, r, x, 0);
  return { x: e, z: s };
};
const facing = (p, to) => atan2(to.x - p.x, to.z - p.z);
// 廣場北側主樓的門前，座標與 plaza.js 的 workshops() 相同。
const inn = (u, v, a = 0.68) => ({ x: -16.85 + u * cos(a) + v * sin(a), z: -31.84 - u * sin(a) + v * cos(a) });

const models = '../../shared/models/npcs/';
const spire = along(1, tower);
// 人站的地方。range 是能交談的距離。
const hazel = along(1, 119, -3.7),
  corin = along(1, 113.6, -4.6),
  val = along(1, gate - 11.5, 1.6),
  alden = along(2, gate - 38.3, 7.4),
  marla = along(3, 150.6, 16.2),
  luna = along(1, 374.4, 15.4),
  selena = inn(4.7, 3.1);
export const people = [
  { id: 'hazel', name: ['榛婆', 'Granny Hazel'], role: ['蜜餅攤主', 'Honey-Cake Seller'], model: './models/npc-hazel-honeycake.glb', height: 1.53, tune: 'npc_female', ...hazel, yaw: facing(hazel, along(1, 108, 0)) },
  { id: 'corin', name: ['柯林', 'Corin'], role: ['攻略組副指揮', 'Vanguard Deputy'], model: models + 'npc_swordsman_corin.glb', height: 1.68, tune: 'npc_male', ...corin, yaw: facing(corin, along(1, 104, 2)) },
  // 平時背對大街望著湖，走近就看得到背上的盾。
  { id: 'val', name: ['瓦爾', 'Val'], role: ['銀梭旅團重盾先鋒', 'Silver Shuttle Shieldguard'], model: models + 'npc_kob_shield_guard.glb', height: 1.8, tune: 'npc_male', shield: true, ...val, yaw: facing(val, spire) },
  { id: 'alden', name: ['阿爾登', 'Alden'], role: ['製輪院老工匠長', 'Master Wheelwright'], model: './models/npc-alden-wheelwright.glb', height: 1.72, tune: 'npc_male', ...alden, yaw: facing(alden, along(2, gate - 42, 2)) },
  { id: 'marla', name: ['瑪拉', 'Marla'], role: ['火街鍛造師', 'Forge Street Smith'], model: models + 'npc_blacksmith_marla.glb', height: 1.59, tune: 'npc_female', ...marla, yaw: facing(marla, along(3, 148, 0)) },
  { id: 'luna', name: ['露娜', 'Luna'], role: ['香藥與結晶商', 'Herb and Crystal Seller'], model: models + 'npc_potion_crystal_merchant.glb', height: 1.7, tune: 'npc_female', ...luna, yaw: facing(luna, along(1, 370, 0)) },
  { id: 'selena', name: ['賽琳娜', 'Selena'], role: ['星芒旅店掌櫃', 'Starbloom Innkeeper'], model: models + 'npc_female_blacksmith_classic.glb', height: 1.64, tune: 'npc_female', ...selena, yaw: 0.68 },
];
const scope = along(1, gate - 9, 6.2),
  desk = along(2, gate - 41, 8.6);
// 任務用的兩件物品。
export const things = [
  { id: 'telescope', name: ['黃銅望遠鏡', 'Brass Telescope'], prompt: ['看望遠鏡', 'Look through'], ...scope, yaw: facing(scope, spire), r: 0.5 },
  { id: 'desk', name: ['製輪院的工作桌', 'Wheelwright’s Table'], prompt: ['查看工作桌', 'Check the table'], ...desk, yaw: facing(desk, along(2, gate - 41, 0)), hw: 0.95, hd: 0.5 },
];
export const spots = new Map([...people, ...things].map((s) => [s.id, s]));
// 望遠鏡裡看到的地方：塔門上方的五枚刻紋。
export const sight = { eye: { ...scope, y: 1.5 }, target: { ...along(1, tower - 26), y: 45 }, zoom: 9 };

// ---- 任務 ----
export const FLOOR = 43;
export const QUEST = 'act1-skipped-beat';
export const OIL = 'act2-first-oil';
// 幕末拿到的東西。放進共用存檔的方式見 passage.js 的 recordAct()。
export const gifts = [
  { item_id: 'key_f043_five_realm_blueprint', name_zh: '殘破的《五行破境工圖》', name_en: 'Torn Five-Realm Gear Blueprint' },
  { item_id: 'gear_f043_root_oil', name_zh: '斷根鋸刃油壺', name_en: 'Root-Severing Oil Flask', category: 'equipment', indestructible: true },
];
export const quests = defineQuests([
  {
    floor: FLOOR,
    id: QUEST,
    title: '少一拍的早市',
    steps: [
      { id: 'hear-corin', text: '到望塔街口，聽柯林說明' },
      { id: 'see-five-marks', text: '到水門，用望遠鏡看孤塔的五枚刻紋' },
      { id: 'ask-val', text: '問岸邊的瓦爾，盾上的傷是怎麼來的' },
      { id: 'take-blueprint', text: '到木門的製輪院，向阿爾登領工圖和油壺' },
    ],
    reward: { id: gifts[0].item_id, kind: 'key_item', items: gifts.map((g) => g.item_id) },
  },
  // 材料和價錢取自瑪拉的人物檔案。任務名稱是本層暫定。
  {
    floor: FLOOR,
    id: OIL,
    title: '第一壺桐油',
    steps: [
      { id: 'cut-shears', text: '到淺紫花海，從紅綢剪娘身上取得剪片兩片、桐油一份' },
      { id: 'fill-flask', text: '回火街找瑪拉，付三百柯爾灌油' },
    ],
    reward: { id: 'f043_root_oil_filled', kind: 'service' },
  },
]);
export const bill = { col: 300, items: { mat_f043_crimson_blade: 2, mat_f043_tung_oil: 1 } };
// 日誌和指引用的中英文。at 是要去的地方。
export const title = ['少一拍的早市', 'The Market That Skips a Beat'];
export const titles = { [QUEST]: title, [OIL]: ['第一壺桐油', 'The First Flask of Oil'] };
export const prize = [gifts.map((g) => g.name_zh).join('、'), gifts.map((g) => g.name_en).join(', ')];
export const goals = {
  new: { at: 'hazel', text: ['到望塔街口的蜜餅攤找榛婆', 'Find Granny Hazel at the honey-cake stall on Tower Avenue'] },
  'hear-corin': { at: 'corin', text: ['到望塔街口，聽柯林說明', 'Hear Corin’s briefing at the head of Tower Avenue'] },
  'see-five-marks': { at: 'telescope', text: ['到水門，用望遠鏡看孤塔的五枚刻紋', 'Use the telescope at the Water Gate to see the five marks'] },
  'ask-val': { at: 'val', text: ['問岸邊的瓦爾，盾上的傷是怎麼來的', 'Ask Val, on the shore, about the marks on the shield'] },
  'take-blueprint': { at: 'alden', text: ['到木門的製輪院，向阿爾登領工圖和油壺', 'Collect the blueprint and flask from Alden by the Wood Gate'] },
  done: { at: 'marla', quest: OIL, text: ['到火街的鍛造鋪找瑪拉，問油壺怎麼灌', 'Ask Marla on Forge Street about filling the flask'] },
  'cut-shears': { place: camp.find((q) => q.kind === 'shears'), quest: OIL, text: ['出木門往左到淺紫花海，擊敗紅綢剪娘', 'Leave by the Wood Gate, turn left and defeat the Crimson Shears in the lilac meadow'] },
  'fill-flask': { at: 'marla', quest: OIL, turnIn: true, text: ['回火街找瑪拉，付三百柯爾灌油', 'Return to Marla and pay 300 Col to fill the flask'] },
};
// 進度：new 還沒接，各步驟的代號，ready 走完未領，done 已領。接著是第一壺桐油的兩步，filled 走完未領，oiled 已領。
export function stageOf(log) {
  const state = log.state(FLOOR, QUEST);
  if (state !== 'done') return state === 'unknown' ? 'new' : state === 'active' ? log.next(FLOOR, QUEST).id : state;
  const oil = log.state(FLOOR, OIL);
  return oil === 'active' ? log.next(FLOOR, OIL).id : { ready: 'filled', done: 'oiled' }[oil] ?? 'done';
}

// ---- 對話 ----
// 每一幕是幾個段落，從 start 開始。lines 逐句顯示，之後出現 choices。沒有 choices 就結束。
// choices 的 to 是下一段，do 交給 encounter.js 依序執行，兩者都沒有就離開。
// view 是看法：scope 透過望遠鏡看，back 讓對方轉過身去。
const bye = { text: ['先這樣。', 'That’s all for now.'] };
const realms = [
  ['金、水、木、火、土，五條街通往五個境域：鳴鉚嶺、鏡堤、軸木林、鳴汽谷、階硯臺。', 'Metal, Water, Wood, Fire and Earth. Five streets lead to five realms.'],
  ['先後不拘。每打通一境，塔上就亮一枚刻紋，指揮所發四千五百柯爾。', 'Take them in any order. Each one you open lights a mark on the tower and earns 4,500 Col from us.'],
];
const ask = { text: ['五境是哪裡？', 'What are the five realms?'], to: 'realms' };
// 柯林的簡報。沒先去蜜餅攤的人，在這裡一併接下任務。
const briefing = (deeds) => {
  const go = { text: ['我去水門看看。', 'I’ll go and look.'], do: deeds, to: 'go' },
    later = { text: ['晚點再說。', 'Maybe later.'] };
  return {
    start: {
      lines: [
        ['剛上第 43 層？歡迎。我是柯林，攻略組的前線副指揮。', 'New to Floor 43? Welcome. I’m Corin, deputy commander of the vanguard.'],
        ['三週前，銀梭旅團的八人先遣船搶先渡湖，只有一個人回來。', 'Three weeks ago the Silver Shuttle Brigade sent eight people across the lake. One came back.'],
        ['先去水門看看對岸那座巨塔。沒把五境打通、沒找阿爾登大師造出破境裝備前，千萬別拿命試水溫。', 'Go to the Water Gate and look at that tower. Don’t test the water with your life before the five realms are open and Master Alden has made your gear.'],
      ],
      choices: [go, ask, later],
    },
    realms: { lines: realms, choices: [go, later] },
    go: {
      lines: [
        ['好。沿望塔街走到底就是水門，岸邊架著望遠鏡。回來的那個人叫瓦爾，也在那裡，看完去問一問。', 'Good. Follow Tower Avenue to the Water Gate. There’s a telescope on the shore. The one who came back, Val, is there too. Ask what happened.'],
        ['然後去木門的製輪院找阿爾登大師領工圖。零陣亡通關不是口號，是每一刀前先把退路算清。', 'Then see Master Alden at the Wheelwright Yard by the Wood Gate for the blueprint. Zero casualties isn’t a slogan. It’s knowing your way out before every strike.'],
      ],
    },
  };
};
const scenes = {
  hazel: {
    new: {
      start: {
        lines: [
          ['哎呀，剛出轉移門吧？站近點暖暖手！', 'Oh, fresh out of the gate? Come closer and warm your hands!'],
          ['剛起鍋的焦糖蜜餅，一塊三百八十柯爾。頭一回來的，先掰一角給你嚐，不收錢。', 'Caramel honey cake, straight off the pan. 380 Col apiece, but a first-timer gets a corner to taste for free.'],
          ['肚子空著連劍都端不平，先咬一口熱蜜餅再去看門紋！', 'You can’t hold a sword level on an empty stomach. Take a hot bite, then go and look at those marks!'],
        ],
        choices: [
          { text: ['咬一口。', 'Take a bite.'], do: ['accept'], to: 'flute' },
          { text: ['我先逛逛。', 'I’ll look around first.'] },
        ],
      },
      flute: {
        lines: [
          ['燙吧？慢慢吃。你聽早市那支木笛，吹到第四聲就停了。', 'Hot, isn’t it? Take your time. Listen to the market flute. It stops after the fourth note.'],
          ['從前有第五聲的。對岸那座塔的門紋一枚枚暗下去，第五聲就再也沒響過，早市年年少一拍。', 'There used to be a fifth. The marks on the tower went dark one by one, and we never heard it again. The market has skipped that beat ever since.'],
          ['想知道塔上出了什麼事，去問柯林。穿深藍披肩的那位，就在街口。', 'If you want to know what’s wrong with the tower, ask Corin, the one in the dark blue cape, just down the street.'],
        ],
      },
    },
    any: {
      start: {
        lines: [['還沒吃熱的就急著往花海跑？蜜餅一塊三百八十柯爾，這鍋都訂出去了，下一鍋給你留著。', 'Running off to the meadows without a hot meal? It’s 380 Col a cake. This batch is spoken for, but I’ll save you one from the next.']],
        choices: [{ text: ['那支木笛怎麼少一聲？', 'Why is the flute missing a note?'], to: 'flute' }, bye],
      },
      flute: { lines: [['金、水、木、火、土，一門一聲。缺的是土門那聲，最細也最亮。', 'Metal, Water, Wood, Fire, Earth. One note for each gate. The missing one is Earth, the thinnest and brightest.'], ['我每天把遮棚捲高一格，就為了看清對岸亮了沒有。', 'I roll the awning up a notch every day, just to see whether anything is lit over there.']] },
    },
  },
  corin: {
    new: briefing(['accept', 'hear-corin']),
    'hear-corin': briefing(['hear-corin']),
    'see-five-marks': {
      start: { lines: [['水門在望塔街的盡頭，望遠鏡就架在岸邊。先看清楚塔上的五枚刻紋。', 'The Water Gate is at the end of Tower Avenue. Use the telescope on the shore and look at the five marks.']], choices: [ask, bye] },
      realms: { lines: realms },
    },
    'ask-val': {
      start: { lines: [['刻紋一枚都沒亮，對吧。去問問瓦爾，人就在望遠鏡旁邊的岸上。', 'None of the marks is lit, right? Go and ask Val, on the shore by the telescope.'], ['話不多，但那面盾看一眼就明白。', 'Val won’t say much, but one look at that shield explains it.']], choices: [ask, bye] },
      realms: { lines: realms },
    },
    'take-blueprint': {
      start: { lines: [['五枚刻紋一枚都沒亮，盾上的傷你也看到了。', 'Not one mark is lit, and you’ve seen the shield.'], ['木街走到底是製輪院。工圖在阿爾登大師手上，五套破境裝備都照那張圖造。', 'The Wheelwright Yard is at the end of Grove Street. Master Alden has the blueprint. All five sets of gear are built from it.']], choices: [ask, bye] },
      realms: { lines: realms },
    },
    done: {
      start: { lines: [['工圖拿到了就好。五境先後不拘，不過從軸木林開始比較穩。', 'Good, you have the blueprint. Any order works, but the Axle Woods are the steadiest start.'], ['裝備、結晶、退路，三樣缺一樣就先回來。', 'Gear, crystals, a way out. If you’re missing one, come back first.']], choices: [ask, bye] },
      realms: { lines: realms },
    },
  },
  val: {
    any: {
      start: {
        lines: [
          ['站住。往前半步就是鏡堤深水，水中連劍柄都拔不出來。', 'Stop. Half a step more and it’s deep water. You can’t even draw a sword down there.'],
          ['沒穿上阿爾登造出來的踏潮靴，別像我們那船人一樣，把命丟在半道上。', 'Without the tide boots Alden makes, don’t throw your life away halfway across like the rest of my boat.'],
        ],
      },
    },
    'ask-val': {
      start: {
        lines: [
          ['站住。往前半步就是鏡堤深水，水中連劍柄都拔不出來。', 'Stop. Half a step more and it’s deep water. You can’t even draw a sword down there.'],
          ['……柯林叫你來的？八個人上船，回來的就我一個。', '…Corin sent you? Eight of us boarded. I’m the only one who came back.'],
        ],
        choices: [{ text: ['你盾上那兩道是什麼？', 'What are those two marks on your shield?'], to: 'shield' }, { text: ['打擾了。', 'Sorry to bother you.'] }],
      },
      shield: {
        view: 'back',
        lines: [
          ['盾心釘著兩道筆直的深槽，窄得像細劍的劍身。第二道往上偏了一些。', 'Two straight, deep grooves mark the centre of the shield, narrow as a rapier’s blade. The second slants a little upward.'],
          ['……眼神挺利。這兩道不是塞壬提斯那把月戟砍的。', '…Sharp eyes. Those aren’t from Sirentis and that moon halberd.'],
          ['船裂前最後三秒，有人拿細劍從背後往我盾心連刺兩記。我一定得查清楚是誰幹的。', 'In the last three seconds before the boat split, someone behind me thrust a rapier into my shield twice. I have to find out who.'],
        ],
        choices: [{ text: ['我記住了。', 'I’ll remember that.'], do: ['ask-val'], to: 'go' }],
      },
      go: { lines: [['我帶回來半張工圖，交給阿爾登了。木門，製輪院。去吧。', 'I brought back half a blueprint and gave it to Alden. Wood Gate, Wheelwright Yard. Go.']] },
    },
    done: {
      start: { lines: [['工圖拿到了？別急著下水。水境排最後，靴子沒造好之前，我不會放你過這道堤。', 'You have the blueprint? Don’t rush into the water. Leave that realm for last. Until your boots are made, you’re not passing this levee.']] },
    },
  },
  alden: {
    any: {
      start: {
        lines: [['別盯著我這身木屑看。五路貨材斷了三個月，院裡的車床跟著停了大半。', 'Don’t stare at the sawdust. The trade roads have been cut for three months, and most of my lathes stand idle.'], ['沒法用尺量出來的本事，上了湖面都撐不過三步。', 'Skill you can’t measure with a rule won’t last three steps on the lake.']],
      },
    },
    'take-blueprint': {
      start: {
        lines: [
          ['別盯著我這身木屑看。瓦爾帶回來的半張工圖，我已經拼好七成。', 'Don’t stare at the sawdust. I’ve pieced together seven tenths of the half blueprint Val brought back.'],
          ['五套破境裝都畫在上面，一境一套。每件我都會刻上防誤賣工印。', 'All five sets of gear are on it, one for each realm. I’ll stamp every piece so it can’t be sold by mistake.'],
          ['這只斷根鋸刃油壺也帶走。壺是空的，頭一回灌油找瑪拉，軸木林的根瘤就靠它切。', 'Take this root-severing oil flask too. It’s empty, so see Marla for the first fill. It’s what cuts the root knots in the Axle Woods.'],
        ],
        choices: [{ text: ['收下工圖和油壺。', 'Take the blueprint and flask.'], do: ['take-blueprint'], to: 'go' }, { text: ['我再準備一下。', 'I need a moment.'] }],
      },
      go: { lines: [['先去把第一道阻路障礙斬斷吧。', 'Go and cut down the first thing in your way.'], ['沒法用尺量出來的本事，上了湖面都撐不過三步。', 'Skill you can’t measure with a rule won’t last three steps on the lake.']] },
    },
    done: {
      start: {
        lines: [['工圖別弄濕。缺哪樣材料，圖上都標了尺寸。', 'Keep the blueprint dry. Every material you need is marked on it, with sizes.']],
        choices: [{ text: ['油壺怎麼用？', 'How do I use the flask?'], to: 'flask' }, bye],
      },
      flask: { lines: [['抹在刃上，一次管三分鐘。切根瘤、切藤蔓、切麻線，別拿去砍石頭。', 'Spread it on the blade. One coat lasts three minutes. Root knots, vines and thread, but not stone.'], ['空壺先去火街找瑪拉灌。', 'Take the empty flask to Marla on Forge Street first.']] },
    },
  },
  marla: {
    done: {
      start: {
        lines: [
          ['空壺帶來了？阿爾登的手藝，壺底那圈鋸齒一摸就知道。', 'You brought the empty flask? That ring of teeth is Alden’s work. I’d know it anywhere.'],
          ['頭一壺得用紅綢剪娘的剪片磨成料。兩片剪片、一份桐油，再加三百柯爾。', 'The first fill needs blades from a Crimson Shears, ground to grit. Two blades, one measure of tung oil and 300 Col.'],
          ['那傢伙守在淺紫花海深處，兩條血。雙剪舉過頭頂就快躲，別拿劍去擋。', 'It guards the far side of the lilac meadow and has two bars of HP. When both shears go overhead, get out of the way. Don’t block.'],
        ],
        choices: [{ text: ['我去取來。', 'I’ll get them.'], do: ['accept-oil'], to: 'go' }, { text: ['有什麼武器保養的訣竅？', 'Any tips on caring for a weapon?'], to: 'care' }, bye],
      },
      care: { lines: [['武器不會背叛主人，除非你連上油和修刃的十分鐘都省！', 'A weapon never betrays its owner, unless you’re too cheap to spend ten minutes on oil and an edge!']] },
      go: {
        lines: [
          ['腳下有紅線就別硬衝，被纏住的時候吃那一剪，半條命就沒了。', 'Don’t charge through red thread. Take that cut while you’re tangled and half your life is gone.'],
          ['劍技放完那一下動不了，要挑對面收招的時候放。去吧。', 'You can’t move after a sword skill, so use one while the other side is recovering. Off you go.'],
        ],
      },
    },
    'cut-shears': {
      start: {
        lines: [['剪片兩片，桐油一份。淺紫花海在城牆東角外頭。出木門往左，沿著城牆走就到。', 'Two blades and one tung oil. The lilac meadow is outside the eastern corner. Leave by the Wood Gate, turn left and follow the wall.']],
        choices: [{ text: ['剪娘怎麼打？', 'How do I fight it?'], to: 'fight' }, bye],
      },
      fight: { lines: [['看準刀落下來那一瞬舉劍，整個架式都會被你盪開。', 'Raise your sword the instant the blow lands and you’ll knock its whole stance open.'], ['挨急了會丟下替身抽身後退，地上紅圈一亮就走遠點。', 'Pressed hard, it slips away and leaves a decoy. When the red circle lights up, get clear.']] },
    },
    'fill-flask': {
      start: {
        lines: [['剪片帶回來了？拿來我看……刃口還熱著。行，三百柯爾，當場灌。', 'Got the blades? Let me see… The edge is still warm. Fine. 300 Col and I’ll fill it right now.']],
        choices: [{ text: ['交出材料和三百柯爾。', 'Hand over the materials and 300 Col.'], do: ['fill-flask'], to: 'filled' }, bye],
      },
      filled: {
        lines: [
          ['好了。抹在刃上，一次管三分鐘。用完回來補，一百五十柯爾。', 'Done. One coat on the blade lasts three minutes. Come back for a refill at 150 Col.'],
          ['軸木林的根瘤就等著你切。活著回來，劍才輪得到我修。', 'The root knots in the Axle Woods are waiting. Come back alive, or I’ll have no sword to mend.'],
        ],
      },
    },
    any: {
      start: {
        lines: [['別抱怨火候不夠！鳴汽谷那座古窯總減壓閘沒人關，火街地熱管只剩三成氣壓。', 'Don’t complain about the heat! Nobody’s shut the main relief valve in Steam Valley, so Forge Street is down to a third of its pressure.']],
        choices: [
          { text: ['有什麼武器保養的訣竅？', 'Any tips on caring for a weapon?'], to: 'care' },
          { text: ['軸木林要準備什麼？', 'What do I need for the Axle Woods?'], to: 'oil' },
          bye,
        ],
      },
      care: { lines: [['武器不會背叛主人，除非你連上油和修刃的十分鐘都省！', 'A weapon never betrays its owner, unless you’re too cheap to spend ten minutes on oil and an edge!']] },
      oil: { lines: [['斷根鋸刃油壺。桐油混精鋼磨料，專門對付根瘤和藤蔓。', 'A root-severing oil flask. Tung oil and steel grit, made for root knots and vines.'], ['空壺找阿爾登拿。紅綢剪娘的剪片兩片、桐油一份、三百柯爾，我就給你灌頭一壺。', 'Get the empty flask from Alden. Two blades from a Red-Silk Seamstress, one measure of tung oil and 300 Col, and I’ll fill it for the first time.']] },
    },
  },
  luna: {
    any: {
      start: {
        lines: [['歡迎來到香藥鋪。結晶貴在保命，便宜的永遠只剩碑文。', 'Welcome to the herb shop. Crystals cost what a life costs. The only cheap thing is an epitaph.']],
        choices: [
          { text: ['出城前該帶什麼？', 'What should I carry outside?'], to: 'pack' },
          { text: ['那艘先遣船的事，你知道嗎？', 'Do you know about the advance ship?'], to: 'ship' },
          bye,
        ],
      },
      pack: { lines: [['常規探路帶緩回紅水就夠。要進淺粉花海或打首領，請務必備齊瞬效結晶。', 'Slow red potions are enough for scouting. For the pink meadow or a boss, please carry instant crystals.'], ['寧可多背三顆用不上的，也不要在野外少那一秒。', 'Better three you never use than one second too few.']] },
      ship: { lines: [['回來的那位叫瓦爾，傷口是我清理的。人還在水門，話不多。', 'The one who came back is Val. I treated the wounds. Val stays by the Water Gate and says little.']] },
    },
  },
  selena: {
    any: {
      start: {
        lines: [['歡迎來到星芒旅店。孤塔不會自己長腿跑掉，先睡個安穩覺，把貴重的東西鎖好再拚命。', 'Welcome to the Starbloom Inn. The tower won’t grow legs and leave. Sleep well and lock up your valuables before you risk your neck.']],
        choices: [
          { text: ['城裡最近怎麼樣？', 'How are things in the city?'], to: 'city' },
          { text: ['哪裡看得到孤塔？', 'Where can I see the tower?'], to: 'view' },
          bye,
        ],
      },
      city: { lines: [['五條貨路斷了三條，物價一天一個樣。早市的木笛也總是少一拍，聽著心慌。', 'Three of the five trade roads are cut and prices change daily. Even the market flute skips a beat every morning. It’s unsettling.']] },
      view: { lines: [['樓上朝東的拱窗正對著它。想看得更近，就去水門。柯林副指揮在望塔街口，路問他最清楚。', 'The east window upstairs faces it. For a closer look, go to the Water Gate. Deputy Corin is at the head of Tower Avenue and knows the way best.']] },
    },
  },
  telescope: {
    any: { start: { view: 'scope', lines: [['孤塔立在湖心。塔門上方排著金、水、木、火、土五枚刻紋。', 'The tower stands in the lake. Above its door are five marks: Metal, Water, Wood, Fire and Earth.']] } },
    'see-five-marks': {
      start: {
        view: 'scope',
        lines: [
          ['孤塔立在湖心。塔門上方排著金、水、木、火、土五枚刻紋。', 'The tower stands in the lake. Above its door are five marks: Metal, Water, Wood, Fire and Earth.'],
          ['塔門緊閉。五境還沒有打通，刻紋只看得見漆色，一枚都沒有亮。', 'The door is shut. No realm is open yet. The marks show only their paint, and none is lit.'],
        ],
        choices: [{ text: ['記下來。', 'Note it down.'], do: ['see-five-marks'] }],
      },
    },
  },
  desk: {
    any: { start: { lines: [['桌上攤著拼到一半的工圖，旁邊壓著銅尺和一只空油壺。', 'A half-pieced blueprint lies open beside a brass rule and an empty oil flask.']] } },
    done: { start: { lines: [['桌上壓著銅尺和幾塊輪輻。', 'A brass rule and a few wheel spokes lie on the table.']] } },
  },
};
export function sceneOf(id, stage) {
  const own = scenes[id];
  const step = { ready: 'done', filled: 'fill-flask' }[stage] ?? stage;
  return own[step] ?? (pastAct1(step) && id !== 'marla' ? own.done : null) ?? own.any ?? own.new;
}
export const everyScene = scenes;
// 看著鏡頭的方向，目標在畫面的哪一邊。零為正前方，順時針為正。
export const bearing = (from, to, yaw) => {
  const a = atan2(to.x - from.x, -(to.z - from.z)) + yaw;
  return atan2(sin(a), cos(a));
};
