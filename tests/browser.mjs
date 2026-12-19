// Run explicitly with node --test tests/browser.mjs. Uses a temporary Git remote and test providers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { fixture } from './fixture.mjs'

const require = createRequire(import.meta.url)
const cached = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const { chromium } = require(existsSync(cached) ? cached : 'playwright')

test('workshop setup survives an interruption and keeps one verified Git history', async t => {
  const setup = await fixture()
  t.after(() => setup.close())
  const desktop = { width: 1366, height: 900 }
  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: desktop })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const shots = mkdtempSync(join(tmpdir(), 'lazy-workflow-check-'))
  t.diagnostic('Screenshots in ' + shots)
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const field = key => page.locator('[name=' + key + ']')
  async function inspect(stage) {
    for (const viewport of [desktop, { width: 375, height: 812 }]) {
      await page.setViewportSize(viewport)
      await page.screenshot({ path: join(shots, stage + '-' + viewport.width + '.png'), fullPage: true })
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, stage + ' overflows at ' + viewport.width)
    }
    await page.setViewportSize(desktop)
  }
  async function reopen() {
    await click('History')
    await page.getByRole('dialog').getByRole('button', { name: /Workshop Studio/i }).click()
  }
  try {
    await page.goto(setup.url)
    await field('name').waitFor()
    await inspect('brief')
    await field('name').fill('Workshop Studio')
    await field('type').selectOption('Education')
    await field('problem').fill('Learners cannot finish their first exercise.')
    await field('audience').fill('First-time participants')
    await field('outcome').fill('Finish one exercise unaided.')
    await click('Continue')
    await field('parent').fill(setup.root)
    const slug = 'workshop-studio'
    assert.equal(await field('slug').inputValue(), slug)
    await field('remote').evaluate(el=>{
      const clipboardData=new DataTransfer()
      clipboardData.setData('text/plain','echo "# Demo" >> README.md\ngit init\ngit remote add origin https://github.com/fixture-user/Different-Name.git\ngit push -u origin main')
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
    })
    assert.equal(await field('remote').inputValue(),'https://github.com/fixture-user/Different-Name.git')
    await inspect('destinations')
    await click('Generate plan')
    const proof = 'Observe one learner completing the exercise independently.'
    await field('proof').fill(proof)
    await click('Review setup')
    await button('Run setup').waitFor()
    await page.reload()
    await button('Run setup').waitFor()
    await page.getByText('Kanban tasks (11)', { exact: true }).waitFor()
    assert.equal(await page.locator('#page summary').filter({ hasText: /^Ready/ }).count(), 1)
    assert.equal(await page.locator('#page summary').filter({ hasText: /^Backlog/ }).count(), 10)
    await inspect('preview')
    await page.getByRole('link',{name:'https://github.com/fixture-user/Different-Name.git',exact:true}).waitFor()
    const folder = join(setup.root, slug)
    assert.ok(!existsSync(folder))
    await button('Run setup').dblclick()
    await button('Resume setup').waitFor()
    await inspect('interrupted')
    await page.goto(await setup.restart())
    await reopen()
    await click('Resume setup')
    const complete = page.getByRole('heading', { name: 'Setup complete', exact: true })
    await complete.waitFor()
    await page.getByText('Which devices?', { exact: true }).waitFor()
    await page.getByText('fixture-session', { exact: true }).waitFor()
    for (const name of ['Repository']) {
      assert.match(await page.getByRole('link', { name, exact: true }).getAttribute('href'), /^https:\/\/github\.com\//)
    }
    await inspect('complete')
    await page.locator('[data-task=D1]').selectOption('Review')
    await page.getByText('Review · 1',{exact:true}).waitFor()
    await field('gate').selectOption('Proof')
    await field('decisionText').fill('Revise')
    await field('reason').fill('Confirm mobile access first.')
    await click('Record decision')
    await page.locator('summary').filter({ hasText: 'Revise' }).waitFor()
    assert.ok(readFileSync(join(folder, 'MISSION.md'), 'utf8').includes(proof))
    const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim()
    assert.equal(git(folder, 'rev-list', '--count', 'HEAD'), '1')
    assert.equal(git(folder, 'rev-parse', 'HEAD'), git(setup.remote, 'rev-parse', 'refs/heads/main'))
    await page.reload()
    await reopen()
    await complete.waitFor()
    await page.locator('summary').filter({ hasText: 'Revise' }).waitFor()
    assert.equal(await page.locator('[data-task=D1]').inputValue(),'Review')
    assert.deepEqual(setup.counts, { sessions: 1, proof })
    assert.deepEqual(errors, [])
  } catch (error) {
    t.diagnostic((await page.locator('body').innerText()).slice(0, 1500))
    throw error
  }
})
