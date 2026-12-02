// Probe: unit sessions on the Training screen (1.9.18).
//
// A player, 2 Dec 2026: "Pouvoir dissocier les joueurs en groupes pour les
// entraînements". The owner chose forwards and backs, each with their own
// weekly focus. The walk, at 412 and 360: the squad session is one list as it
// always was; one button splits it into a Forwards row and a Backs row that
// both start on what the squad was doing; a focus picked for one unit is that
// unit's alone; the rule is said on the screen; joining the squad again puts
// the single list back; nothing is wider than the screen.
//
// Run: npm run build && node scripts/unitsessionsui.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

try {
  for (const width of [412, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 915 } })
    page.setDefaultTimeout(8000)
    await page.addInitScript(() => { localStorage.setItem('rm-lang', 'en') })
    await page.goto(`${server.origin}/`)
    await page.waitForSelector('text=RUGBY', { timeout: 20000 })
    await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Units'))
    await page.waitForTimeout(700)
    await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
    const G = fn => page.evaluate(fn)
    // past pre-season, where the plan's own session runs the whole squad
    await G(() => { const S = window.rugbyStore.getState(); S.game.week = 12; S.game.training = 'defence'; S.game.unitFocus = undefined; S.touch(); S.go('training') })
    await page.waitForSelector('[data-unit-toggle]')

    ok(await page.locator('[data-unit-sessions]').count() === 0 && await page.locator('.club-pick.sel', { hasText: 'Defence' }).count() === 1, `${width}: unsplit, the squad session is the one list, on Defence`)
    await page.locator('[data-unit-toggle]').click()
    await page.waitForSelector('[data-unit-sessions]')
    let u = await G(() => window.rugbyStore.getState().game.unitFocus)
    ok(u && u.fwd === 'defence' && u.bck === 'defence', `${width}: splitting starts both units on what the squad was doing (${JSON.stringify(u)})`)
    ok(await page.locator('[data-unit="fwd"]').count() === 7 && await page.locator('[data-unit="bck"]').count() === 7, `${width}: each unit is offered all seven focuses`)

    await page.locator('[data-unit="fwd"][data-focus="scrum"]').click()
    await page.locator('[data-unit="bck"][data-focus="kicking"]').click()
    u = await G(() => window.rugbyStore.getState().game.unitFocus)
    ok(u.fwd === 'scrum' && u.bck === 'kicking', `${width}: forwards on the scrum, backs on kicking (${JSON.stringify(u)})`)
    ok(await page.locator('[data-unit="fwd"][data-focus="scrum"][aria-checked="true"]').count() === 1 && await page.locator('[data-unit="bck"][data-focus="kicking"][aria-checked="true"]').count() === 1, `${width}: and the chips show it`)
    ok((await page.locator('[data-unit-rule]').innerText()).length > 40, `${width}: the rule is said on the screen`)
    const wide = await G(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(wide <= 0, `${width}: nothing wider than the screen (${wide}px over)`)
    if (width === 412) await page.screenshot({ path: process.env.SHOT ?? '/tmp/unitsessionsui.png' })

    await page.locator('[data-unit-toggle]').click()
    await page.waitForTimeout(150)
    const back = await G(() => { const g = window.rugbyStore.getState().game; return { unit: g.unitFocus ?? null, training: g.training } })
    ok(back.unit === null && back.training === 'scrum', `${width}: one squad session again, on the forwards' work (${JSON.stringify(back)})`)
    ok(await page.locator('.club-pick.sel', { hasText: 'Scrummaging' }).count() === 1, `${width}: and the single list is back`)
    await page.close()
  }
} catch (e) {
  say('FAIL  ' + String(e).slice(0, 300)); fails++
}
await browser.close()
server.stop()
say(fails ? `UNIT SESSIONS UI FAILED (${fails})` : 'UNIT SESSIONS UI PASSED: forwards and backs can each be given their own week')
done(fails)
