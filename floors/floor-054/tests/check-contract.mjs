// ai_assisted: true · human_reviewed: true
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const docs=read('../README.md')+read('../../../docs/demos/floor-054/README.md');
function consistent(map,boss,docs){
  return !/壓布獸|百衲城|垂布原|送布軌/.test(map+boss+docs)&&
    /第一隻.*直線.*後兩隻.*圓形/.test(map)&&/王街槍騎・阿斯特/.test(boss)&&
    /提線觀鯨/.test(docs)&&/0\.65 秒/.test(docs)&&/單檔/.test(docs)&&
    /flag_f054_shared, flag_f054_sample/.test(map);
}
test('花冠門、出擊、舊存檔與地圖說明一致，刻意放回過時說明則拒絕',()=>{
  const map=read('../map.yaml'),boss=read('../boss.md');
  assert.ok(consistent(map,boss,docs));
  assert.ok(!consistent(map.replace('直線預警','圓形預警'),boss,docs));
  assert.ok(!consistent(map,boss,docs+'百衲城'));
});

test('交件清單與實際入口一致，舊存檔 ID 仍在，玩家才有尾刀獎勵',()=>{
  const demo=name=>read('../../../docs/demos/floor-054/'+name+'.js');
  const text=read('../quests/quest-one-step-back.md');
  assert.match(demo('story'),/下竿釣魚/);
  assert.match(demo('story'),/沿著倒影望去/);
  assert.match(demo('story'),/\[2,6,36\]/);
  assert.match(demo('journey'),/item-f054-hem-guards/);
  assert.match(demo('journey'),/playerLast&&w.addLastAttackBonus/);
  assert.match(demo('journey'),/w.clearBoss\(\)/);
  for(const s of [text,read('../boss.md')]){
    assert.match(s,/有效傷害/);assert.match(s,/15%/);assert.match(s,/055/);
  }
  assert.doesNotMatch(docs,/完整釣魚、四季生態|早晚四名訪客|未實作.*回復結晶/);
  assert.match(docs,/4\.7 km/);
});
