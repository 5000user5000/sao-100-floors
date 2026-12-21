// Fails when systems/stats/stats-rules.yaml was edited but stats-rules.json was not rebuilt.
// Fix: python scripts/build_stats_rules.py
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const yamlUrl = new URL('../../../../systems/stats/stats-rules.yaml', import.meta.url);
const jsonUrl = new URL('../stats-rules.json', import.meta.url);

// must match source_sha256() in scripts/build_stats_rules.py
const sha256 = (buf) => createHash('sha256')
  .update(buf.toString('utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'utf8').digest('hex');

test('stats-rules.json was built from the current stats-rules.yaml', () => {
  const json = JSON.parse(fs.readFileSync(jsonUrl, 'utf8'));
  assert.equal(json._source?.from, 'systems/stats/stats-rules.yaml');
  assert.equal(json._source.sha256, sha256(fs.readFileSync(yamlUrl)),
    'stats-rules.json is out of date. Run: python scripts/build_stats_rules.py');
});

test('the hash ignores line endings (Windows checkouts)', () => {
  assert.equal(sha256(Buffer.from('a: 1\r\nb: 2\r\n')), sha256(Buffer.from('a: 1\nb: 2\n')));
});

test('an edited YAML is detected', () => {
  const yaml = fs.readFileSync(yamlUrl);
  const edited = Buffer.concat([yaml, Buffer.from('\n# edited\n')]);
  const json = JSON.parse(fs.readFileSync(jsonUrl, 'utf8'));
  assert.notEqual(json._source.sha256, sha256(edited));
});
