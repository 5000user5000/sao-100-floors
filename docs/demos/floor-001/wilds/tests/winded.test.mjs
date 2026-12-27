import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { Openings } from '../fight/opening.js';
import { winded } from '../fight/winded.js';
import { exhale, loadBreaths } from '../sound/winded.js';

function times(foe) {
  const clock = winded(foe), beats = [];
  for (let i = 0; i < 3000; i++) if (clock.update(.001, 3 - i / 1000)) {
    assert.ok(clock.note.seconds <= 3 - i / 1000);
    beats.push([i, clock.note.rate]);
  }
  return beats;
}

test('每隻每輪各自亂數、能重播；個體平均狼快，獨牙慢；起頭急後面慢', () => {
  let before = 0;
  for (const kind of ['wolf', 'boar', 'old-boar', 'tusk']) {
    const foe = { kind, seed: .2 };
    const a = times(foe);
    assert.deepEqual(a, times({ kind, seed: .2 }));
    assert.notDeepEqual(a, times(foe));
    assert.notDeepEqual(a, times({ kind, seed: .3 }));
    let sum = 0;
    for (let index = 0; index < 100; index++) {
      const [[a], [b], [c], [d]] = times({ kind, index });
      assert.ok(d - c > b - a);
      sum += c - a;
    }
    assert.ok(sum > before);
    before = sum;
  }
});

test('三隻同場各自喘、白氣同格，胸口跟著落下；退出名單收聲', () => {
  const player = { x: 0, y: 0 }, beats = [[], [], []], stopped = [];
  const foes = beats.map((_, index) => ({ ...player, index, kind: 'boar', body: {}, isOpen: true, heading: 0, height: 0, tall: 1 }));
  let frame, clouds = 0;
  const op = new Openings({ player, sound: {
    at(event, foe) {
      assert.equal(event, 'pant');
      assert.ok(foe.body.pantLift > .9);
      beats[foe.index].push(frame);
    },
    stopBreath(foe) { stopped.push(foe.index); },
  }, puffs: { emit() { clouds++; } } });
  for (frame = 0; frame < 84; frame++) {
    op.update(1 / 60, foes, false);
    assert.equal(clouds, beats.flat().length * 5);
    for (const foe of foes) if (frame - beats[foe.index].at(-1) === 10) assert.ok(foe.body.pantLift < 0);
  }
  assert.equal(new Set(beats.map(String)).size, 3);
  op.update(.016, [], false);
  assert.deepEqual(stopped.sort(), [0, 1, 2]);
  assert.ok(foes.every(f => f.body.pantLift === undefined));
});

test('單一小檔；斷線、解碼失敗和還沒載好都靜音', async t => {
  assert.ok(statSync(new URL('../sound/winded.mp3', import.meta.url)).size <= 150000);
  const get = t.mock.method(globalThis, 'fetch', async () => { throw Error(); });
  assert.equal(await loadBreaths({}), null);
  get.mock.mockImplementation(async () => new Response('bad'));
  assert.equal(await loadBreaths({ decodeAudioData(data, ok, fail) { fail(Error()); } }), null);
  assert.equal(exhale({}, null, {}, {}), undefined);
});

test('單口依播放速率與剩餘時間收尾；提前結束另有短淡出', () => {
  const ramps = [], stops = [];
  const gain = { setValueAtTime() {}, linearRampToValueAtTime(v, t) { ramps.push([v, t]); },
    cancelScheduledValues() {}, setTargetAtTime(v, t) { ramps.push([v, t]); } };
  const source = { playbackRate: {}, connect(n) { return n; }, start(t, offset) { assert.equal(offset, .67); }, stop(t) { stops.push(t); } };
  const audio = { currentTime: 1, createBufferSource: () => source, createGain: () => ({ gain, connect() {} }) };
  const close = exhale(audio, { lead: .01, buffer: {} }, { seconds: .21, offset: .66, rate: .96 }, {});
  assert.equal(source.playbackRate.value, .96);
  assert.deepEqual(ramps.at(-1), [0, 1.21]);
  audio.currentTime = 1.1;
  close();
  assert.deepEqual(stops, [1.21, 1.125]);
});

test('四足獸使用十二個不越界的取樣；狗頭人、蜂和草仍走合成', () => {
  const offsets = new Set();
  for (const kind of ['boar', 'wolf', 'old-boar', 'tusk', 'kobold', 'wasp', 'weed']) {
    const clock = winded({ kind });
    for (let i = 0; i < 180; i++) if (clock.update(1 / 60, 3 - i / 60)) {
      const { offset, rate, seconds } = clock.note;
      if (['kobold', 'wasp', 'weed'].includes(kind)) assert.equal(offset, null);
      else {
        assert.ok(Number.isFinite(offset) && offset >= 0 && offset + rate * seconds <= 12 * .66);
        offsets.add(offset);
      }
    }
  }
  assert.equal(offsets.size, 12);
});

test('關聲音：已經排進去的也收掉；沒開聲以前先關，開起來就是靜的', async () => {
  const { WildSound } = await import('../sound/sound.js');
  const sound = new WildSound();
  const told = [];
  assert.equal(sound.toggleMute(), true, '還沒開聲也關得了');
  sound.context = { currentTime: 3 };
  const tell = (...how) => told.push(how.slice(0, 2));
  sound.mute = { gain: { cancelScheduledValues() {}, setValueAtTime: tell, setTargetAtTime: tell } };
  sound.toggleMute();
  sound.toggleMute();
  assert.deepEqual(told, [[1, 3], [0, 3]]);
});
