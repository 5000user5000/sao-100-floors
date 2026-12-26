// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { readLanguage } from '../../docs/demos/floor-068/words.js';

test('language links override and remember only supported choices, separately from progress', () => {
  const data = new Map([['dolvarren-068-prefs', '{"quality":"smooth"}'], ['dolvarren-068-v06', '{"plates":37}']]);
  const before = new Map(data);
  const store = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  assert.equal(readLanguage('', store), 'zh');
  assert.deepEqual(data, before);
  assert.equal(readLanguage('?fps=1&lang=en', store), 'en');
  assert.equal(readLanguage('', store), 'en');
  assert.equal(readLanguage('?lang=ja', store), 'en');
  assert.equal(readLanguage('?lang=zh', store), 'zh');
  assert.equal(readLanguage('', store), 'zh');
  data.set('dolvarren-068-lang', 'broken');
  assert.equal(readLanguage('', store), 'zh');
  data.delete('dolvarren-068-lang');
  assert.deepEqual(data, before);
});

test('blocked storage still allows direct language links and the default is Chinese', () => {
  const fail = () => { throw Error('blocked'); };
  assert.equal(readLanguage('?lang=en', { getItem: fail }), 'en');
  assert.equal(readLanguage('', { getItem: fail }), 'zh');
  assert.equal(readLanguage('?lang=zh', { getItem: () => 'en', setItem: fail }), 'zh');
});
