// ai_assisted: true · human_reviewed: false
// Optional end-to-end review, with a clean, muted Chrome context and no account.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { createHash } = require('node:crypto')

const base = process.env.ACL_BASE || 'http://127.0.0.1:8000/docs/creature-library/'
const wait = (page, key, value) =>
  page.waitForFunction(([k, v]) => document.body?.dataset[k] === v, [key, value])
const status = page => page.locator('body').evaluate(body => ({ ...body.dataset }))

async function download(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#get')])
  const parts = []
  for await (const part of await file.createReadStream()) parts.push(part)
  return { name: file.suggestedFilename(), mimeType: 'application/zip', buffer: Buffer.concat(parts) }
}

async function checkScene(page, kit, other, count, hash) {
  const [scene] = await Promise.all([page.waitForEvent('popup'), page.click('#blank')])
  try {
    await wait(scene, 'ready', 'empty')
    assert.equal((await status(scene)).count, '0')
    await scene.setInputFiles('#package', kit)
    await wait(scene, 'ready', 'yes')
    const before = await status(scene)
    assert.equal(+before.count, count)
    assert.equal(+before.objects, count)
    assert.equal(before.digest, hash)
    // An empty scene must have consumed the uploaded GLB, not fetched a separate sample.
    assert.equal(
      await scene.evaluate(
        () => performance.getEntriesByType('resource').filter(r => r.name.endsWith('/bud-hare.glb')).length
      ),
      0
    )
    await scene.click('#near')
    await wait(scene, 'state', 'alert')
    await scene.click('#close')
    await wait(scene, 'state', 'escape')
    await scene.click('#far')
    await wait(scene, 'state', 'calm')
    const after = await status(scene)
    assert.equal(JSON.parse(after.actors)[0].offset, 0.78)
    await scene.setInputFiles('#package', other)
    await scene.locator('#error').filter({ hasText: '其他樓層' }).waitFor()
    const damaged = Buffer.from(kit.buffer)
    damaged[110] ^= 1
    await scene.setInputFiles('#package', { ...kit, buffer: damaged })
    await scene.locator('#error').filter({ hasText: '受損' }).waitFor()
    const preserved = await status(scene)
    assert.equal(preserved.config, before.config)
    assert.equal(preserved.count, before.count)
    assert.equal(JSON.parse(preserved.actors)[0].offset, 0.78)
    await scene.click('#leave')
    await wait(scene, 'count', String(count - 1))
    await scene.click('#far')
    await wait(scene, 'count', String(count))
    assert.equal(JSON.parse((await status(scene)).births)[0], 2)
    await scene.click('#remove')
    assert.equal((await status(scene)).objects, '0')
    await scene.click('#reload')
    await wait(scene, 'ready', 'yes')
    assert.equal((await status(scene)).count, String(count))
    console.log(before.floor, count, 'OK', hash)
  } finally {
    await scene.close()
  }
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  try {
    const errors = []
    const ctx = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'no-preference' })
    ctx.on('page', p => {
      p.on('pageerror', e => errors.push(e.message))
      p.on('console', m => {
        if (m.type() === 'error' || m.text().includes('WebGL: INVALID')) errors.push(m.text())
      })
    })
    const page = await ctx.newPage()
    await page.goto(base)
    await wait(page, 'ready', 'yes')
    assert.equal(await page.innerText('#count'), '0 種')
    await page.click('#floors')
    assert.equal(await page.locator('#levels button').count(), 100)
    await page.fill('#find', '３４')
    await page.click('[data-floor="034"]')
    await page.click('.portal.working')
    assert.ok(await page.locator('.model').count() > 0)
    await page.click('#floors')
    await page.click('#picker [data-floor=""]')
    await page.click('#refine')
    await page.selectOption('#format', '樓層程式')
    await page.fill('#query', '血狼首領')
    assert.equal(await page.innerText('#count'), '1 筆')
    assert.equal(await page.locator('.procedural a[href*="#L"]').count(), 2)
    assert.match(await page.innerText('.procedural'), /程式行為/)
    await page.fill('#query', '雨針松鼠')
    assert.match(await page.innerText('.procedural'), /共用替身/)
    await page.selectOption('#format', '')
    await page.selectOption('#stage', '內建動作')
    await page.fill('#query', '蘆影狼')
    assert.equal(await page.innerText('#count'), '1 筆')
    await page.click('[data-save=monster_reedshade_wolf]')
    await page.reload()
    await wait(page, 'ready', 'yes')
    assert.equal(await page.getAttribute('[data-save=monster_reedshade_wolf]', 'aria-pressed'), 'true')
    await page.fill('#query', '')
    await page.click('#refine')
    await page.selectOption('#stage', '')
    await page.click('#refine')
    await page.click('#floors')
    await page.click('[data-floor="032"]')
    await page.click('[data-view=library]')
    await page.click('.portal.guide')
    assert.equal(await page.innerText('#count'), '66 種')
    await page.fill('#query', '芽角兔')
    await page.click('#refine')
    await page.selectOption('#rig', '小獸骨架')
    assert.equal((await page.locator('.name').first().innerText()).trim(), '芽角兔')
    await page.click('[data-view=working]')
    await page.click('.featured a[href="preview.html"]')
    await wait(page, 'ready', 'yes')
    await page.click('#hop')
    const options = await page.locator('#clipPick option').evaluateAll(items => items.map(o => o.value))
    assert.equal(options.length, 7)
    for (const clip of options) {
      await page.selectOption('#clipPick', clip)
      await wait(page, 'clip', clip)
    }
    await page.click('a[href="import.html"]')
    await wait(page, 'ready', 'yes')
    const choose = async floor => {
      await page
        .locator('label')
        .filter({ has: page.locator('input[value="' + floor + '"]') })
        .click()
      await page
        .frameLocator('#preview')
        .locator('body[data-floor="' + floor + '"][data-ready="yes"]')
        .waitFor()
    }
    await choose('032')
    const a = await download(page)
    await choose('034')
    const b = await download(page)
    const model = await ctx.request.get(base + 'kit/bud-hare.glb')
    assert.equal(model.status(), 200)
    const hash = createHash('sha256')
      .update(await model.body())
      .digest('hex')
    await checkScene(page, b, a, 3, hash)
    await choose('032')
    await checkScene(page, a, b, 1, hash)
    await page.goto(base + 'scene.html?floor=099')
    await wait(page, 'ready', 'failed')
    assert.match(await page.innerText('#cover'), /請從匯入頁選擇 032 或 034/)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
