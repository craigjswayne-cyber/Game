// ---- THE PRO CHALLENGES ON THE PHONE (Craig, 12 Dec, C1) ----
//
// The screens around scripts/proseasonprobe.ts, which plays the seasons:
//   - a store build without Pro Manager shows the challenges with the PRO
//     mark, and a tap buys Pro and accepts the challenge in one go;
//   - each of the three started through the new-career wizard as a player
//     does it (league, club, name, philosophy, Start career), with its letter;
//   - the career saved, the page reloaded, the career loaded from the menu:
//     still under the challenge;
//   - won: the real summer check (proCheck) puts the challenge card up;
//   - lost: the deadline gone, the end card with its two ways out.
// It imports the game's own modules into the page, so it needs a dev server:
//   PREVIEW_URL=http://127.0.0.1:5262/ node scripts/proseasonui.mjs
// SHOTS=<dir> writes 390x844 screenshots.
import { chromium } from 'playwright-core'

const URL = process.env.PREVIEW_URL ?? 'http://127.0.0.1:5262/'
const OUT = process.env.SHOTS
let fails = 0
const ok = (c, what) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const errors = []

async function fresh(store) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
  await page.addInitScript(store => {
    localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en')
    if (store) window.rmBilling = { buy: async () => 'owned', owned: async () => [] }
  }, store)
  await page.goto(URL)
  await page.waitForSelector('text=RUGBY', { timeout: 60000 })
  return { ctx, page }
}
const shot = async (page, n) => { if (OUT) { await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/c1-${n}.png` }) } }
const state = page => page.evaluate(() => { const g = window.rugbyStore.getState().game; return g && { pro: g.proChallenge, club: g.userClubId, style: g.mgrStyle, over: g.careerOver, cel: g.celebration?.hk ?? null, letters: g.news.filter(n => /^news\.pro/.test(n.k ?? '')).map(n => n.k) } })

/** The wizard, as a player goes through it. */
async function wizard(page, id) {
  await page.click('text=New career')
  await page.waitForSelector('[data-pro-challenges]', { timeout: 8000 })
  await page.locator(`[data-pro="${id}"]`).click()
  await page.waitForSelector(`[data-pro="${id}"][aria-pressed="true"]`, { timeout: 5000 })
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.click('.action-bar >> text=Confirm')
  await page.waitForSelector('[data-pro-banner]', { timeout: 4000 })
  await page.fill('#mgr-name', 'Pro Phone')
  await page.click('.speech-tile >> text=/offloading game/i')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForTimeout(1500)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
}

try {
  // ---- the store build, Pro not owned
  {
    const { ctx, page } = await fresh(true)
    await page.click('text=New career')
    await page.waitForSelector('[data-pro-challenges]', { timeout: 8000 })
    ok(await page.locator('[data-pro-challenges] .pro-badge').count() === 3, 'a store build without Pro shows the three with the PRO mark')
    await page.locator('[data-pro-challenges]').scrollIntoViewIfNeeded(); await shot(page, 'locked')
    await page.locator('[data-pro="academy"]').click()
    await page.waitForSelector('[data-pro="academy"][aria-pressed="true"]', { timeout: 5000 })
    ok(await page.evaluate(() => localStorage.getItem('rm-ent') ?? ''), 'a tap buys Pro Manager (the receipt is written) and accepts the challenge')
    ok(await page.locator('[data-pro-challenges] .pro-badge').count() === 0, 'and the PRO marks come off')
    await ctx.close()
  }

  // ---- each challenge, through the wizard, saved and reloaded, won and lost
  for (const id of ['academy', 'shoestring', 'firesale']) {
    const { ctx, page } = await fresh(false)
    await wizard(page, id)
    let st = await state(page)
    ok(st?.pro?.id === id && st.pro.clubId === st.club && st.style === 'offload',
      `${id}: the wizard starts the career under it, with the philosophy kept (${JSON.stringify(st?.pro)}, ${st?.style})`)
    ok(st.letters.includes(id === 'firesale' ? 'news.proStartSold' : 'news.proStart'), `${id}: with the board letter`)
    if (id === 'firesale') await shot(page, 'firesale-home')
    // saved, page reloaded, loaded from the menu
    await page.evaluate(() => window.rugbyStore.getState().persist())
    await page.waitForTimeout(800)
    // a refresh resumes in place (store.resume); a cold start offers the
    // menu's Continue tile. Either way the career comes back from the save.
    await page.reload()
    await page.waitForFunction(() => !!window.rugbyStore?.getState().game || !!document.querySelector('.continue-tile'), null, { timeout: 60000 })
    if (!await page.evaluate(() => !!window.rugbyStore.getState().game)) {
      await page.locator('.continue-tile').first().click({ timeout: 8000 })
    }
    await page.waitForFunction(() => !!window.rugbyStore.getState().game, null, { timeout: 10000 })
    await page.waitForTimeout(800)
    st = await state(page)
    ok(st?.pro?.id === id && st.style === 'offload', `${id}: reloaded from the menu, still under it (${JSON.stringify(st?.pro)})`)

    // won, on the real summer check
    await page.evaluate(async id => {
      const { proCheck } = await import('/src/game/prochallenge.ts')
      const s = window.rugbyStore.getState(); const g = s.game
      const uid = g.userClubId
      if (id === 'academy') g.mgr.trophies.push({ clubId: uid, compId: g.clubs[uid].leagueId, season: g.season })
      else if (id === 'shoestring') g.proChallenge.streak = 3
      else g.history.push({ season: g.season, compId: g.clubs[uid].leagueId, champion: uid })
      g.celebration = null
      proCheck(g); s.touch()
    }, id)
    await page.waitForSelector('.celebrate-veil', { timeout: 4000 }).catch(() => {})
    st = await state(page)
    const celText = await page.locator('.celebrate-veil').innerText().catch(() => '')
    ok(st.pro?.done === true && st.cel === 'cel.challenge' && /\S/.test(celText) && !/[{}]/.test(celText), `${id}: won, the challenge card is up (${celText.replace(/\s+/g, ' ').slice(0, 80)})`)
    if (id === 'academy') await shot(page, 'won')
    await page.locator('.celebrate-veil').click().catch(() => {})
    await page.waitForTimeout(300)
    await ctx.close()

    // lost: a fresh career under it, the deadline gone
    const lost = await fresh(false)
    await wizard(lost.page, id)
    await lost.page.evaluate(async id => {
      const { proCheck, PRO_SEASONS } = await import('/src/game/prochallenge.ts')
      const s = window.rugbyStore.getState(); const g = s.game
      g.proChallenge.since = g.season - PRO_SEASONS[id]
      proCheck(g); s.touch()
    }, id)
    await lost.page.waitForSelector('[data-career-over]', { timeout: 4000 }).catch(() => {})
    const overText = await lost.page.locator('[data-career-over]').innerText().catch(() => '')
    ok(/\S/.test(overText) && !/[{}]/.test(overText) && await lost.page.locator('[data-co-new]').count() === 1 && await lost.page.locator('[data-co-menu]').count() === 1,
      `${id}: lost, the end card with a new career and the menu (${overText.replace(/\s+/g, ' ').slice(0, 80)})`)
    if (id === 'shoestring') await shot(lost.page, 'lost')
    await lost.ctx.close()
  }
} catch (e) {
  ok(false, `the harness threw: ${String(e).split('\n')[0].slice(0, 200)}`)
} finally {
  await browser.close()
}
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors[0] : ''}`)
if (fails) { console.error(`\nPRO SEASON UI PROBE: ${fails} failures`); process.exit(1) }
console.log('\nPRO SEASON UI PROBE PASSED: locked and bought, started through the wizard, reloaded, won and lost on the phone')
process.exit(0)
