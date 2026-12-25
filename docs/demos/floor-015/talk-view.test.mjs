// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { subtitles, readingTime } from './talk-view.js';

test('a short line is one subtitle, paragraphs are separate ones', () => {
  assert.deepEqual(subtitles('「早安。」'), ['「早安。」']);
  assert.deepEqual(subtitles('「早安。」\n\n（他揮了揮手）'), ['「早安。」', '（他揮了揮手）']);
  assert.deepEqual(subtitles(''), []);
});

test('a long speech is cut between sentences, loses no word, and every page keeps its quotation marks', () => {
  const zh = '「封測舊潮汐表已經害先遣隊差點滅團了，正式版相位偏移十八分鐘，迷宮北口更是提前湧潮。請帶著我這三根青銅共鳴水位管，在低潮打入鹽灘、鋼柱潮穴與海閘北口！回來再跟我說。」';
  const en = '“The old beta tide charts nearly wiped the vanguard. Release shifted the phase by 18 minutes, and the gate floods even earlier. Take these three pipes and drive them in at low tide.”';
  for (const [text, max, a, b] of [[zh, 56, '「', '」'], [en, 90, '“', '”']]) {
    const pages = subtitles(text, max), plain = (s) => s.replaceAll(a, '').replaceAll(b, '').replace(/\s/g, '');
    assert.ok(pages.length > 1);
    assert.equal(plain(pages.join('')), plain(text));
    for (const p of pages) assert.ok(p.startsWith(a) && p.endsWith(b), p);
  }
});

test('a number with a point is not the end of a sentence', () => {
  assert.equal(subtitles('“The tide drops below 1.2 meters tonight. Then go. Bring a lamp and the long rope.”', 60)[0], '“The tide drops below 1.2 meters tonight. Then go.”');
});

test('a remark stays long enough to be read, and never for ever', () => {
  assert.ok(readingTime('「小心潮水。」') >= 2000);
  assert.ok(readingTime('字'.repeat(300)) <= 8000);
});
