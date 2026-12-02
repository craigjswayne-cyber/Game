// Probe: the length of a bought man's deal, on the terms sheet (1.9.18).
//
// A player, 2 Dec 2026: "Concernant les contrats des joueurs achetés, pas de
// possibilité de choisir le nombre d'années (comme pour les joueurs libres ou
// prolongations)". The walk: a new career with the window open, a fee agreed
// for a man of under thirty at another club, and the terms sheet held to
// account: one, two and three seasons are offered, his own three starts
// selected and is the cheapest, picking one season moves the wage to what that
// length asks, and what he signs is the length that was picked. Nothing wider
// than the screen at 412 or 360.
//
// Run: npm run build && node scripts/buytermui.mjs
import { chromium } from 'playwright-core'
import { done, startPreview } from './lib/preview.mjs'
import { writeSync } from 'node:fs'

const server = await startPreview(0, 2500)
const say = s => writeSync(1, s + '\n')
let fails = 0
const ok = (cond, what) => { say(`${cond ? '  ok  ' : 'FAIL  '}${what}`); if (!cond) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
// "Asks £4.7k/wk" and "£4,700" both read as 4700
const num = s => { const m = String(s).replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)\s*(k)?/i); return m ? Math.round(Number(m[1]) * (m[2] ? 1000 : 1)) : NaN }

try {
  for (const width of [412, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 915 } })
    page.setDefaultTimeout(8000)
    await page.addInitScript(() => { localStorage.setItem('rm-lang', 'en') })
    await page.goto(`${server.origin}/`)
    await page.waitForSelector('text=RUGBY', { timeout: 20000 })
    await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Terms'))
    await page.waitForTimeout(700)
    await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})

    const man = await page.evaluate(() => {
      const S = window.rugbyStore.getState(); const g = S.game
      g.clubs[g.userClubId].budget = 50_000_000
      const p = Object.values(g.players).find(x => x.clubId && x.clubId !== g.userClubId && !x.acad && !x.loanFrom && g.clubs[x.clubId]?.leagueId === 'champ' && x.age < 30 && x.age >= 22 && x.joinedAt == null)
      S.touch(); S.go('player', p.id)
      return { id: p.id, season: g.season }
    })
    await page.waitForTimeout(400)
    await page.locator('button', { hasText: /Offer asking price/ }).first().click()
    await page.waitForSelector('[data-buy-term]')

    ok(await page.locator('[data-buy-term]').count() === 3, `${width}: the terms sheet offers one, two and three seasons`)
    ok(await page.locator('[data-buy-term="3"][aria-checked="true"]').count() === 1, `${width}: a man under thirty starts on three, his own choice`)
    const asks = (await page.locator('[data-buy-term] small').allTextContents()).map(num)
    ok(asks[2] < asks[1] && asks[1] < asks[0], `${width}: his own length is the cheapest, and each season away from it costs more (${asks.join(' / ')})`)

    await page.locator('[data-buy-term="1"]').click()
    ok(await page.locator('[data-buy-term="1"][aria-checked="true"]').count() === 1, `${width}: one season can be picked`)
    const wage = num(await page.locator('[data-buy-wage]').innerText())
    ok(wage === asks[0], `${width}: and the wage on the sheet moves to what one season asks (${wage}, asks ${asks[0]})`)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(wide <= 0, `${width}: nothing wider than the screen (${wide}px over)`)
    if (width === 412) await page.screenshot({ path: process.env.SHOT ?? '/tmp/buytermui.png' })

    await page.locator('button', { hasText: 'Agree terms' }).first().click()
    await page.waitForTimeout(400)
    const signed = await page.evaluate(id => {
      const g = window.rugbyStore.getState().game
      const p = g.players[id]
      return { mine: p.clubId === g.userClubId, ends: p.contractEnds }
    }, man.id)
    ok(signed.mine, `${width}: he signs`)
    ok(signed.ends === man.season + 1, `${width}: for the one season that was picked (ends season ${signed.ends}, now ${man.season})`)
    await page.close()
  }
} catch (e) {
  say('FAIL  ' + String(e).slice(0, 300)); fails++
}
await browser.close()
server.stop()
say(fails ? `BUY TERM UI FAILED (${fails})` : 'BUY TERM UI PASSED: the length of a bought man\'s deal is the manager\'s to choose')
done(fails)
