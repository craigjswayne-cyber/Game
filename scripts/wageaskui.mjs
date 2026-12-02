// Probe: the 1.9.19 Discord round, on the screens the players were looking at.
//
// Two players in National One: "there's no option to get a higher budget from
// the board as you can only request transfer funds", "the weekly wage limit set
// by the board is in the red by 3.8k". One in the women's second tier: "after
// winning the league championship ... I wasn't promoted?"
//
// The walk, at 412 and 360: the Boardroom has a wage card beside its four
// asks, the ask moves the budget and is heard once a season; an academy man's
// page says what promoting him does to the wage budget before the button is
// pressed; the Finances headroom is the rule's figure and says why it is not
// the payroll's; a closed women's league says so under its table.
//
// Run: npm run build && node scripts/wageaskui.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

async function career(width, club, gender) {
  const page = await browser.newPage({ viewport: { width, height: 915 } })
  page.setDefaultTimeout(8000)
  await page.addInitScript(() => { localStorage.setItem('rm-lang', 'en') })
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(([c, g]) => window.rugbyStore.getState().start(c, 'Wages', undefined, undefined, g), [club, gender])
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  return page
}
const over = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

try {
  for (const width of [412, 360]) {
    const page = await career(width, 'dings')
    const G = fn => page.evaluate(fn)
    const started = await G(() => window.rugbyStore.getState().game?.userClubId)
    ok(started === 'dings', `${width}: a National One career at Dings (${started})`)

    // ---- the Boardroom's fifth card ----
    await G(() => { const S = window.rugbyStore.getState(); const c = S.game.clubs.dings; c.balance = 8_900_000; c.boardConfidence = 60; S.touch(); S.go('club') })
    await page.waitForSelector('[data-ask-wages]')
    const before = await G(() => window.rugbyStore.getState().game.clubs.dings.wageBudget)
    ok(await page.locator('[data-ask-wages] button').count() === 1, `${width}: the wage card is in the Boardroom with a button`)
    const box = await page.locator('[data-ask-wages] button').boundingBox()
    ok(box && box.height >= 44, `${width}: and the button is a 44px target (${box && Math.round(box.height)})`)
    await page.locator('[data-ask-wages] button').click()
    await page.waitForTimeout(200)
    const after = await G(() => { const g = window.rugbyStore.getState().game; return { wb: g.clubs.dings.wageBudget, asked: g.wageAskedSeason === g.season } })
    ok(after.wb > before && after.asked, `${width}: the board backs it and the budget moves (${before} to ${after.wb})`)
    const said = await page.locator('[data-ask-wages]').innerText()
    ok(/wage budget goes up/i.test(said), `${width}: and says so on the card ("${said.split('\n').pop()}")`)
    ok(await page.locator('[data-ask-wages] button').count() === 0, `${width}: the ask is heard once a season: no second button`)
    ok(await over(page) <= 0, `${width}: Club Information is no wider than the screen`)
    if (width === 412) { await page.locator('[data-ask-wages]').scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT ?? '/tmp/wageaskui-board.png' }) }

    // ---- an academy man's page says what promoting him costs ----
    const kid = await G(() => {
      const S = window.rugbyStore.getState(); const g = S.game; const c = g.clubs.dings
      const p = c.players.map(id => g.players[id]).find(q => q.acad && !q.demoted)
      // the ceiling pulled down to the bill, so any first-team wage is over it
      c.wageBudget = c.players.map(id => g.players[id]).filter(q => !(q.acad && !q.demoted) && !(c.marquee ?? []).includes(q.id) && q.joker == null)
        .reduce((s, q) => s + (q.loanFrom ? Math.round(q.wage * (q.loanShare ?? 0.5)) : q.wage), 0)
      S.touch(); S.go('player', p.id); return p.name
    })
    await page.waitForSelector('[data-promote-over]')
    const warn = await page.locator('[data-promote-over]').innerText()
    ok(/over the wage budget/i.test(warn), `${width}: ${kid}'s page warns before the Promote button ("${warn.slice(0, 70)}...")`)
    ok(await over(page) <= 0, `${width}: the player page is no wider than the screen`)
    if (width === 412) { await page.locator('[data-promote-over]').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/wageaskui-promote.png' }) }

    // ---- the Finances headroom is the rule's figure ----
    await G(() => { const S = window.rugbyStore.getState(); S.go('finances') })
    await page.waitForSelector('text=Wage headroom')
    const fin = await page.locator('.card.bs').first().innerText()
    ok(/Headroom counts first-team wages only/i.test(fin), `${width}: Finances says why the headroom is not the payroll's`)
    ok(/Wage headroom\s*\n?\s*[+−]£?0/.test(fin) || /Wage headroom[\s\S]{0,12}0/.test(fin), `${width}: and reads nil with the ceiling set at the bill, academy wages and all`)
    await page.close()

    // ---- a closed league says so ----
    const w = await career(width, 'w:lichfield', 'w')
    const league = await w.evaluate(() => { const S = window.rugbyStore.getState(); const l = S.game.clubs[S.game.userClubId]?.leagueId; S.go('tables'); return l })
    ok(league === 'w:champ', `${width}: a women's Championship career (${league})`)
    await w.waitForSelector('[data-closed-note]', { timeout: 8000 })
    ok(/Nobody goes up or down/i.test(await w.locator('[data-closed-note]').first().innerText()), `${width}: the table says nobody goes up or down`)
    ok(await over(w) <= 0, `${width}: the tables are no wider than the screen`)
    if (width === 412) { await w.locator('[data-closed-note]').first().scrollIntoViewIfNeeded(); await w.screenshot({ path: '/tmp/wageaskui-closed.png' }) }
    await w.close()
  }
} catch (e) {
  say('FAIL  ' + String(e).slice(0, 400)); fails++
}
await browser.close()
server.stop()
say(fails ? `WAGE ASK UI FAILED (${fails})` : 'WAGE ASK UI PASSED: the board can be asked for wages, and the screens say what the rules do')
done(fails)
