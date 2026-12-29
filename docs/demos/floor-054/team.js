// ai_assisted: true · human_reviewed: true
import {L} from './hud.js';

export function team(journal,ui,save,attend){
  const {has}=journal;
  const decided=()=>has('raid')||has('teach');
  const rain=()=>L('小雨 · 單手劍','Rain · Sword');
  const zhou=()=>L('舟 · 盾使','Zhou · Shield');
  const label=()=>L('主線　／　退後一步','MAIN QUEST   /   ONE STEP BACK');
  function speak(next){
    if(decided())return ui.say(rain(),has('raid')?
      L('「到了花冠門，讓我試一次。你站前面，我從你背後出劍。」','“At the Laurel Arch, take point. I’ll draw behind you.”'):
      L('「樫的劍比我的長。給他多留一點地方。」','“Oak’s sword is longer. Give him a little more room.”'));
    const choose=key=>save(key,{phase:'morning'},()=>{
      if(next)return next();
      const message=key==='raid'?
        L('小雨按下組隊邀請的圓圈。\n舟鬆開了扣盾的帶子。「今天我在後排。妳想換的時候，就喊。」',
          'Rain accepts. Zhou loosens the strap across his shield. “I’m in the back today. Call when you want to switch.”'):
        L('小雨把花冠扣在樫的頭上。「替我去一趟。門口那幾個拿盾的，我要一個一個陪他們跳。」',
          'Rain crowns Oak. “Take my place. I owe every shield bearer by the gate a dance.”');
      ui.say(key==='raid'?rain():L('樫 · 單手劍','Oak · Sword'),
        message+L('\n沿雲崖花徑向北，在花冠門試一次換手。','\nHead north along the cliffs. Practise at the Laurel Arch.'),[],label());
    });
    function decide(){
      ui.say(rain(),L('小雨揉著手腕。「昨天回來，有個孩子問我，拿盾的人是不是得一直站在最前面。」\n她望向城外。「我想再進去一次。我也想在他頭一次進去以前，陪他練練。」',
        '“A kid asked me if the shield always has to be first.” Rain rubs her wrist. “I want to go back. I also want to practise with him before his first run.”'),
        [[L('邀小雨同行','Invite Rain'),()=>choose('raid')],[L('請她教新人，和樫同行','Ask her to teach · Take Oak'),()=>choose('teach')]],label());
    }
    function corrected(){
      ui.plan('safe',zhou(),L('你往斜後方退了一步。小雨的劍從你原本站的位置平平掠過，削下一片飄落的月桂葉。\n舟蹲下來把那片葉子撿起來。切口薄得透光。',
        'You step back to one side. Rain’s blade sweeps through the space you left and splits a falling leaf. Zhou holds it to the light.'),
        [[L('把另一半葉子遞給舟','Give Zhou the other half'),decide]]);
    }
    function show(){
      const echo=journal.world.firstDance==='boat'?
        L('小雨「昨晚我喊了三次。他回了聲收到，可我的護手還卡在他盾沿上。」','Rain “I called three times. He said he heard me. My hilt was still caught on his shield.”'):
        L('舟「我已經紅血，她還是滿的。可我一退，那一槍就得由她來接了。」','Zhou “My bar was red, hers green. One step back and that spear was hers.”');
      ui.plan('blocked',rain(),echo+L('\n小雨借了舟的盾給你。你聽見背後有劍出鞘的聲音。「換我。」',
        '\nRain hands you Zhou’s shield. Steel whispers behind you. “Switch.”'),
        [[L('回「收到」，斜退讓出劍路','Answer and step diagonally back'),corrected],
        [L('回「收到」，留在她身前','Answer and hold your ground'),()=>ui.plan('danger',zhou(),L('護手撞上盾沿。小雨收了劍。\n「就是這一聲。」舟說。「昨晚回來，摘了頭盔還聽得見。」',
          'Her hilt clicks against the rim. Rain stops. “That sound,” Zhou says. “I could still hear it after I took my helmet off.”'),
          [[L('再試一次','Try again'),show]])]]);
    }
    if(journal.briefed)return journal.world.invitation&&!journal.world.firstDance?attend(show):show();
    ui.say(zhou(),L('「昨晚，六個人進塔，六個人出來。」\n北門的招募欄上卻只剩五個名字。第六行被墨水劃穿了。\n鯨影掠過星降湖。對街的人都摘下了花冠。小雨捧著自己的那頂，小聲問你「你會跳舞嗎？」',
      '“Six went in yesterday. Six came back.” Only five names remain. The pen tore clean through the sixth line.\nA shadow glides across Starfall Lake. Rain offers a laurel crown. “Can you dance?”'),
      [[L('接下前衛空缺，赴候鯨舞會','Take point · Go to the ball'),()=>save('brief',{invitation:true,phase:'evening',scene:'town',checkpoint:'north'},()=>attend(show))],
       [L('晚點再來','Later')]],label());
  }
  function ending(){
    if(!decided())return '';
    const echo=journal.world.firstDance==='boat'?
      L('舟把左手交給小雨。這一次，他記得先把手指鬆開。','Zhou offers Rain his left hand. This time he remembers to open it.'):
      L('小雨摸了摸靴尖。「他剛剛，又踩了我一下。」','Rain rubs the toe of her boot. “He just stepped on my foot again.”');
    return echo+'\n'+(has('raid')?
      L('北門換了張新紙。舟把自己的名字寫回去，旁邊還空了半行。小雨挨著他寫下兩個字。「輪流」。','A fresh roster hangs at the gate. Zhou writes his name, leaving half a line for Rain. She adds “In turns.”'):
      L('樫一回來就被孩子們圍住。小雨指了指舟。這次，舟自己走到圈子裡，請最小的盾使領舞。','The children surround Oak. Rain points at Zhou. He steps into the circle and asks the smallest shield bearer to lead.'));
  }
  return {rain,zhou,speak,decided,ending};
}
