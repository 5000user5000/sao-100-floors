// ai_assisted: true · human_reviewed: false
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const main = 'https://github.com/waterdolphinkiller/sao-100-floors/blob/main/'
const guides = 'systems/creatures/guides/'
const read = path => readFileSync(new URL(path, root), 'utf8')

function targets(path) {
  const result = new Set()
  const links = read(path).matchAll(/(?:\]\(|href=")([^)"\s]+)/g)
  for (const [, href] of links) {
    const dest = href.startsWith(main) ? new URL(href.slice(main.length), root) : new URL(href, new URL(path, root))
    if (dest.href.startsWith(root.href)) result.add(dest.pathname.slice(root.pathname.length))
  }
  return result
}

test('投稿與協作入口可找到生物製作指南，網址指向專案原檔', () => {
  for (const path of ['AGENTS.md', 'AI_COLLABORATION.md', 'CONTRIBUTING.md', 'README.md',
    'systems/creatures/README.md', 'systems/integration/README.md', 'docs/creature-library/index.html']) {
    assert.ok(targets(path).has(guides + 'CREATURE_CREATION_GUIDE.md'), path)
  }
  for (const path of ['.github/pull_request_template.md', 'docs/creature-library/index.html']) {
    assert.ok(targets(path).has(guides + 'SUBMISSION_GUIDE.md'), path)
  }
  assert.ok(targets('.github/pull_request_template.md').has(guides + 'templates/HANDOFF.md'))
})

test('從製作指南能走到七份規格與交件單，內部連結存在', () => {
  const found = new Set([guides + 'CREATURE_CREATION_GUIDE.md'])
  for (const doc of found) {
    for (const dest of targets(doc)) {
      assert.ok(statSync(new URL(dest, root)).isFile() || dest.endsWith('/'), doc + ' → ' + dest)
      if (dest.startsWith(guides) && dest.endsWith('.md')) found.add(dest)
    }
  }
  for (const file of ['MODEL_STANDARD', 'RIG_STANDARD', 'ANIMATION_STANDARD', 'BEHAVIOR_STANDARD',
    'SUBMISSION_GUIDE', 'MIGRATION_GUIDE', 'templates/HANDOFF']) assert.ok(found.has(guides + file + '.md'), file)
})
