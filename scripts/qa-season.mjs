// QA 2.0: play the open career on through the UI, the way a player does on a
// phone: Continue, read what comes up, answer what asks, play the match.
//
// Every overlay, gate and screen the Continue button leads to is recorded
// once (text and a photograph), so the run doubles as a map of what a season
// throws at the player. A tap that does not move the game on is counted; ten
// in a row is reported as a trap with the screen it happened on.
//
// Run (QA browser up, a career open):  node scripts/qa-season.mjs [tag]
//   QA_UNTIL     stop at this "season:week" (default: the next season's week 2)
//   QA_WATCH     every Nth match is watched at speed instead of skipped (0: none)
//   QA_MAXTAPS   give up after this many Continue taps (default 1500)
import { open, done, say, pause, playLive } from './qa-lib.mjs'
import { writeFileSync, appendFileSync } from 'node:fs'

const TAG = process.argv[2] ?? 'season'
const o = await open()
const { browser, page, errors, store, st, shot } = o
const start = await st()
const [US, UW] = (process.env.QA_UNTIL ?? `${start.season + 1}:2`).split(':').map(Number)
const WATCH = +(process.env.QA_WATCH ?? 0)
const MAXTAPS = +(process.env.QA_MAXTAPS ?? 1500)
const LOG = `/tmp/qa-work/season-${TAG}.log`
writeFileSync(LOG, '')
const note = s => { appendFileSync(LOG, s + '\n'); say(s) }

const seen = new Map() // kind -> first text
const record = async (kind, txt) => {
  if (seen.has(kind)) return
  seen.set(kind, txt)
  const p = await shot(`${TAG}-${kind.replace(/[^\w]+/g, '-').slice(0, 40)}`)
  note(`  [new] ${kind}: ${txt.replace(/\s+/g, ' ').slice(0, 160)}  (${p})`)
}

/** The overlays a week can raise, and how to leave each. */
const VEILS = '.sack-veil, .modal-veil, .fb-veil, .pro-veil, .tut-veil, .celebrate-veil, .turning-veil, .review-veil, .era-veil, .veil'
const LEAVE = /^(continue|ok|okay|got it.*|close|done|on to the week|carry on|not now|maybe later|later|back to work|on with it|right|understood|noted|thanks|let'?s go|keep going|next|on we go|to work|start the season|into the new season|begin|see you there|clear the desk)$/i

async function clearVeil() {
  const v = page.locator(VEILS).last()
  if (!(await v.isVisible().catch(() => false))) return false
  const txt = (await v.innerText().catch(() => '')).trim()
  const head = txt.split('\n').find(l => l.trim().length > 3) ?? 'veil'
  await record(`veil ${head.slice(0, 30)}`, txt)
  const btns = v.locator('button:visible')
  const labels = await btns.allInnerTexts().catch(() => [])
  let i = labels.findIndex(l => LEAVE.test(l.trim()))
  if (i < 0) i = labels.findIndex(l => /continue|close|got it|not now|later|on to/i.test(l))
  if (i < 0 && labels.length) i = labels.length - 1
  if (i >= 0) await btns.nth(i).click({ timeout: 3000 }).catch(() => {})
  else { await page.keyboard.press('Escape'); await page.mouse.click(4, 4) }
  await pause(350)
  return true
}

/** Anything on the screen itself that holds the week. */
async function clearScreen(screen) {
  // the Wire: read on
  for (const label of ['On to the week', 'Skip the rest', 'Next story']) {
    const b = page.locator(`button:has-text("${label}")`).first()
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await pause(250); return true }
  }
  // a bid for one of ours: say no, the way the old e2e did
  const rej = page.locator('.btn.danger', { hasText: /^Reject/ }).first()
  if (screen === 'offers' && await rej.isVisible().catch(() => false)) { await record('offer', await page.locator('.content').innerText()); await rej.click().catch(() => {}); await pause(300); return true }
  // a press conference: the first answer
  if (screen === 'press') {
    const a = page.locator('.content .speech-tile, .content .press-answer, .content button.answer').first()
    if (await a.isVisible().catch(() => false)) { await record('press', await page.locator('.content').innerText()); await a.click().catch(() => {}); await pause(300); return true }
  }
  return false
}

/** A decision the desk is waiting on (OptionLabel buttons): the first answer. */
async function answerGate() {
  const opt = page.locator('.content button:has(.opt-label):visible:not([disabled])').first()
  if (await opt.isVisible().catch(() => false)) {
    const card = await opt.evaluate(b => (b.closest('.card') ?? b.parentElement).innerText).catch(() => '')
    await record(`decision ${card.split('\n')[0].slice(0, 30)}`, card)
    await opt.click().catch(() => {}); await pause(400)
    // a follow-up (a confirm) in the same card
    return true
  }
  return false
}

let taps = 0, stuck = 0, matches = 0, lastKey = '', pickedFor = ''
const traps = []
const results = []
const t0 = Date.now()
while (taps < MAXTAPS) {
  const s = await st()
  if (s.noGame) { note('no game open'); break }
  if (s.season > US || (s.season === US && s.week >= UW)) break
  const key = `${s.season}:${s.week}:${s.screen}:${await page.locator('.masthead .date').innerText().catch(() => '')}:${s.played}`
  if (key === lastKey) stuck++; else stuck = 0
  lastKey = key
  if (stuck === 10) {
    const p = await shot(`${TAG}-trap-${traps.length}`)
    const btn = await page.locator('.continue-btn').innerText().catch(() => '(none)')
    traps.push({ at: key, btn, shot: p, text: (await page.locator('.content').innerText().catch(() => '')).slice(0, 300) })
    note(`  TRAP at ${key} button "${btn}" ${p}`)
  }
  if (stuck > 25) { note('  giving up: the game will not move'); break }

  // a live match: play it
  if (s.live) {
    const lm = await store(() => !!window.rugbyStore.getState().liveMatch?.done)
    if (!lm) {
      matches++
      const watch = WATCH && matches % WATCH === 0
      const log = await playLive(page, { watch, tag: `${TAG}-match${matches}`, maxMs: watch ? 400000 : 90000 })
      note(`  match ${matches} (${watch ? 'watched' : 'skipped'}) ${log.score} calls ${log.calls.length} breaks ${log.intervals} injuries ${log.injurySheets} ${Math.round(log.ms / 1000)}s`)
      results.push(log)
    }
    const c = page.locator('button', { hasText: /^Continue to results$/ }).first()
    if (await c.isVisible().catch(() => false)) { await c.click().catch(() => {}); await pause(800); continue }
    await store(() => window.rugbyStore.getState().finishMatch?.())
    await pause(800)
    continue
  }
  if (await clearVeil()) continue
  if (await clearScreen(s.screen)) continue

  // the talk before a match
  if (await page.locator('.talk-modal').isVisible().catch(() => false)) {
    await record('talk', await page.locator('.talk-modal').innerText())
    await page.locator('.talk-modal .speech-tile').first().click().catch(() => {})
    await pause(600)
    const tf = page.locator('text="Take the field"')
    if (await tf.isVisible().catch(() => false)) { await record('take-the-field', await page.locator('body').innerText()); await tf.click() }
    await pause(800)
    continue
  }
  // the Annual between seasons has its own door (App.tsx hides Continue)
  if (s.screen === 'annual' || s.screen === 'seasonreview') {
    await record(`screen ${s.screen} s${s.season}`, await page.locator('.content').innerText().catch(() => ''))
    // the whole page, for the report
    await page.screenshot({ path: `/tmp/qa-shots/qa-${TAG}-${s.screen}-s${s.season}-full.png`, fullPage: true }).catch(() => {})
    const b = page.locator('.content .btn.gold').last()
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await pause(800); continue }
  }
  const label = (await page.locator('.continue-btn').innerText().catch(() => '')).trim()
  if (!label) { await store(() => window.rugbyStore.getState().home()); await pause(300); continue }
  if (stuck >= 1 && await answerGate()) continue
  // a manager picks his side in the week of a match: the assistant's Best XV
  if (/matchday|kick off/i.test(label) && pickedFor !== `${s.season}:${s.week}` && !process.env.QA_NOPICK) {
    pickedFor = `${s.season}:${s.week}`
    await store(() => window.rugbyStore.getState().go('squad')); await pause(500)
    const best = page.locator('button', { hasText: /^Best XV$/ }).first()
    if (await best.isVisible().catch(() => false)) await best.click().catch(() => {})
    await pause(300)
    await store(() => window.rugbyStore.getState().home()); await pause(300)
    continue
  }
  if (stuck >= 3) await record(`gate ${label}`, `${label} on ${s.screen}: ${(await page.locator('.content').innerText().catch(() => '')).slice(0, 400)}`)
  // a gate the desk names: go where it says and answer what is there
  taps++
  const before = Date.now()
  await page.click('.continue-btn', { timeout: 4000 }).catch(() => {})
  await pause(450)
  const ms = Date.now() - before
  if (ms > 3000) note(`  slow tap ${ms}ms at ${key}`)
  if (taps % 25 === 0) note(`tap ${taps} season ${s.season} week ${s.week} ${s.screen} played ${s.played} (${Math.round((Date.now() - t0) / 1000)}s)`)
}
const end = await st()
note(`END season ${end.season} week ${end.week} screen ${end.screen}, ${taps} taps, ${matches} matches, ${traps.length} traps, ${Math.round((Date.now() - t0) / 1000)}s`)
writeFileSync(`/tmp/qa-work/season-${TAG}.json`, JSON.stringify({ seen: [...seen.entries()], traps, results, errors }, null, 1))
await done(browser, errors)
