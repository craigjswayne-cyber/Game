// Probe: stage 8 of 2.0, interaction and feel, in a real browser.
//
//   1. The team sheet's one board (Selection.tsx, the stage 9 pitch of discs,
//      with the drag from PickBoard.tsx), behind the Board switch; the list is
//      the default (owner, 6 Dec: "Team sheet: I prefer 1.9.20"). A disc dragged onto another
//      swaps the two men, a bench disc dragged onto a position brings him on
//      and sends the starter to the bench, even when the two are a screen
//      apart (the page scrolls under the carried disc); a drop on the grass
//      changes nothing; two taps still swap; a drag opens no sheet; the sheet
//      is the manager's after a drag; and the list is the same sheet.
//   2. The count-ups (CountUp.tsx): the bank runs from the figure it showed to
//      the new one in under a second, in a box the width of the final figure,
//      and lands exactly; with the game's motion off it does not run at all.
//   3. Nothing wider than the screen with the pitch up, at 384 and 360.
//
// Screenshots go to $SHOTS (default: /tmp/feelprobe).
//
// Run: npm run build && node scripts/feelprobe.mjs
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { startPreview } from './lib/preview.mjs'
import { ok, done } from './lib/probe.mjs'

const SHOTS = process.env.SHOTS ?? '/tmp/feelprobe'
mkdirSync(SHOTS, { recursive: true })

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })

async function open(width, { board = true, motion = true } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 832 } })
  page.setDefaultTimeout(8000)
  await page.addInitScript(b => {
    localStorage.setItem('rm-night', '1'); localStorage.setItem('rm-lang', 'en')
    if (b) localStorage.setItem('rm-sheet-view', 'board')
  }, board)
  // the motion layer is off for an automated browser unless asked for (main.tsx)
  await page.goto(`${server.origin}/${motion ? '?motion=1' : ''}`)
  await page.waitForSelector('text=RUGBY', { timeout: 20000 })
  await page.evaluate(() => window.rugbyStore.getState().start('northampton', 'Feel Probe'))
  await page.waitForTimeout(700)
  await page.locator('.tut-close .btn').click({ timeout: 4000 }).catch(() => {})
  return page
}
const sheet = page => page.evaluate(() => {
  const g = window.rugbyStore.getState().game
  const t = g.clubs[g.userClubId].tactic
  return { l: [...t.lineup], mine: !!t.userPicked }
})
const centre = async (page, slot) => {
  const b = await page.locator(`[data-board-slot="${slot}"] .xvp-disc`).boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const glide = async (page, a, b, steps = 10) => {
  for (let i = 1; i <= steps; i++) await page.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)
}

// ---- 1. the pitch ----
{
  const page = await open(384)
  await page.evaluate(() => window.rugbyStore.getState().go('squad'))
  await page.waitForSelector('[data-xv-pitch]')
  ok(await page.locator('[data-xv-pitch]').count() === 1, 'one pitch, not two')
  ok(await page.locator('[data-xv-pitch] [data-board-slot]').count() === 15, 'fifteen discs on the pitch')
  ok(await page.locator('[data-xv-bench] [data-board-slot]').count() === 8, 'eight on the bench')
  ok(await page.locator('.xv-split').count() === 0, 'the list is not drawn beside it')
  await page.locator('[data-xv-pitch]').scrollIntoViewIfNeeded()

  let s0 = await sheet(page)
  let a = await centre(page, 0), b = await centre(page, 2)
  await page.mouse.move(a.x, a.y); await page.mouse.down()
  await glide(page, a, b)
  ok(await page.locator('.pb-ghost').count() === 1, 'the carried disc follows the pointer')
  ok(await page.locator('[data-board-slot="2"].target').count() === 1, 'the shirt under it is marked')
  await page.screenshot({ path: `${SHOTS}/carry.png` })
  await page.mouse.up()
  let s1 = await sheet(page)
  ok(s1.l[0] === s0.l[2] && s1.l[2] === s0.l[0], 'the 1 dropped on the 3: the two men swap')
  ok(s1.mine, 'and the sheet is the manager\'s now')
  ok(await page.locator('.pb-ghost').count() === 0, 'nothing left in the hand after the drop')
  ok(await page.locator('.modal').count() === 0, 'a drag opens no sheet')

  // the bench onto the front row, a screen apart
  await page.locator('[data-xv-bench]').scrollIntoViewIfNeeded()
  s0 = await sheet(page)
  a = await centre(page, 15)
  await page.mouse.move(a.x, a.y); await page.mouse.down()
  const top = { x: 190, y: 205 }
  await glide(page, a, top, 8)
  for (let k = 0; k < 150; k++) {
    await page.mouse.move(top.x, top.y + (k % 2))
    await page.waitForTimeout(30)
    if ((await centre(page, 1)).y > 300) break
  }
  b = await centre(page, 1)
  await glide(page, top, b, 4)
  await page.mouse.up()
  s1 = await sheet(page)
  ok(s1.l[1] === s0.l[15] && s1.l[15] === s0.l[1], 'the 16 dragged up to the 2: he starts, the hooker goes to the bench')

  // a drop on the grass
  s0 = await sheet(page)
  a = await centre(page, 4)
  await page.mouse.move(a.x, a.y); await page.mouse.down()
  // the grass at the touchline beside the locks: the pair stand in from the edge
  const pitch = await page.locator('[data-xv-pitch]').boundingBox()
  const grass = { x: pitch.x + 8, y: a.y }
  ok(await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.closest('[data-board-slot]'), grass), 'the drop point is grass, not a shirt')
  await glide(page, a, grass, 5)
  await page.mouse.up()
  ok(JSON.stringify((await sheet(page)).l) === JSON.stringify(s0.l), 'a drop on the grass changes nothing')

  // two taps, the accessible path, on the pitch as in the list
  s0 = await sheet(page)
  await page.locator('[data-board-slot="10"]').click()
  ok(await page.locator('[data-board-slot="10"].held').count() === 1, 'a tapped disc is held')
  await page.locator('[data-board-slot="13"]').click()
  s1 = await sheet(page)
  ok(s1.l[10] === s0.l[13] && s1.l[13] === s0.l[10], 'two taps swap the 11 and the 14')
  // a second tap on the same disc is the picker, as in the list
  await page.locator('[data-board-slot="9"]').click()
  ok(await page.locator('[data-xv-held]').count() === 1, 'a held disc is named under the pitch')
  await page.locator('[data-board-slot="9"]').click()
  ok(await page.locator('.veil, [role="dialog"]').count() > 0, 'a disc tapped twice opens the picker')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // the list is the same sheet
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator('[data-sheet-view]').click()
  await page.waitForSelector('.xv-split')
  const listIds = await page.evaluate(() => {
    return [...document.querySelectorAll('.xv-split .dtable tbody tr td.name')].slice(0, 15).map(td => td.textContent ?? '')
  })
  const names = await page.evaluate(() => {
    const g = window.rugbyStore.getState().game
    return g.clubs[g.userClubId].tactic.lineup.slice(0, 15).map(id => id != null ? g.players[id]?.name ?? '' : '')
  })
  ok(names.every((n, i) => listIds[i]?.includes(n)), 'the list shows the men the pitch put there')
  ok(await page.locator('[data-xv-pitch], [data-xv-bench]').count() === 0, 'and the list replaces the pitch rather than sitting under it')
  ok(await page.evaluate(() => localStorage.getItem('rm-sheet-view')) === 'list', 'the choice is kept on the device')
  await page.locator('[data-sheet-view]').click()
  await page.waitForSelector('[data-xv-pitch]')
  ok(true, 'and the switch brings the pitch back')
  await page.close()
}

// ---- 1b. the list is the default ----
{
  const page = await open(384, { board: false })
  await page.evaluate(() => window.rugbyStore.getState().go('squad'))
  await page.waitForSelector('.xv-split')
  ok(await page.locator('[data-xv-pitch], [data-xv-bench]').count() === 0, 'with nothing chosen the sheet opens on the list, as in 1.9.20')
  ok(await page.locator('[data-sheet-view][aria-pressed="false"]').count() === 1, 'and the Board switch is not pressed')
  const s0 = await sheet(page)
  await page.locator('.xv-split .dtable tbody tr').nth(10).click()
  await page.locator('.xv-split .dtable tbody tr').nth(13).click()
  const s1 = await sheet(page)
  ok(s1.l[10] === s0.l[13] && s1.l[13] === s0.l[10], 'two taps on the list swap the 11 and the 14')
  await page.close()
}

// ---- 2. the count-ups ----
for (const motion of [true, false]) {
  const page = await open(384, { motion })
  await page.evaluate(() => window.rugbyStore.getState().go('finances'))
  await page.waitForSelector('.bs-cash-amt')
  const w0 = await page.evaluate(() => document.querySelector('.bs-cash-amt .cu').getBoundingClientRect().width)
  const trace = await page.evaluate(async () => {
    const s = window.rugbyStore.getState()
    s.game.clubs[s.game.userClubId].balance += 2_000_000
    s.touch()
    const out = []
    const t0 = performance.now()
    for (;;) {
      await new Promise(r => requestAnimationFrame(r))
      const el = document.querySelector('.bs-cash-amt .cu')
      const live = el.querySelector('.cu-live')
      out.push({ t: performance.now() - t0, running: !!live, live: live?.textContent ?? null, final: el.querySelector('.cu-final')?.textContent ?? el.textContent, w: el.getBoundingClientRect().width })
      if (!live && out.length > 3) break
      if (performance.now() - t0 > 2500) break
    }
    return out
  })
  const ran = trace.filter(x => x.running)
  const last = trace[trace.length - 1]
  if (motion) {
    ok(ran.length > 3, `with motion on the bank counts (${ran.length} frames)`)
    ok(ran.length > 0 && ran[ran.length - 1].t < 1000, `and is done inside a second (${Math.round(ran[ran.length - 1]?.t ?? 0)} ms)`)
    ok(new Set(ran.map(x => Math.round(x.w))).size === 1, 'the box keeps the final figure\'s width while it runs')
    ok(!last.running && last.final === ran[0].final, `and lands on the figure itself (${last.final})`)
    void w0
  } else {
    ok(ran.length === 0, 'with motion off the bank does not count: the figure is simply the figure')
  }
  await page.close()
}

// ---- 3. nothing wider than the screen ----
for (const width of [384, 360]) {
  const page = await open(width)
  await page.evaluate(() => window.rugbyStore.getState().go('squad'))
  await page.waitForSelector('[data-xv-pitch]')
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ok(wide <= 0, `${width}: nothing wider than the screen with the pitch up (${wide}px over)`)
  const head = await page.evaluate(() => document.querySelector('[data-sheet-view]').closest('.section-title').getBoundingClientRect().height)
  ok(head <= 50, `${width}: the Starting XV heading stays one line with the list switch in it (${Math.round(head)}px)`)
  await page.screenshot({ path: `${SHOTS}/pitch-${width}.png` })
  await page.close()
}

await browser.close()
await server.stop?.()
done('FEEL PROBE', 'the pitch swaps through the sheet\'s own move, and the count-ups run, land and stand still with motion off', { exit: true })
