// End-to-end smoke test: drive the built app in mobile Chromium (landscape).
import { chromium } from 'playwright-core'
import { startPreview, until } from './lib/preview.mjs'
import { mkdirSync } from 'node:fs'
import { tapPast } from './lib/sheet.mjs'

const SHOTS = process.env.SHOTS_DIR || 'shots'
mkdirSync(SHOTS, { recursive: true })

const server = await startPreview(0, 2500)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 })

const errors = []
let fails = 0
const ok = (cond, what) => {
  console.log(`${cond ? '  ok  ' : 'FAIL  '}${what}`)
  if (!cond) fails++
}
/** what the store says the career actually is, for the milestones below */
const careerState = async () => page.evaluate(() => {
  const s = window.rugbyStore.getState()
  return {
    hasGame: !!s.game,
    club: s.game?.userClubId ?? null,
    week: s.game?.week ?? 0,
    season: s.game?.season ?? 0,
    played: s.game?.fixtures.filter(f => f.played).length ?? 0,
    squad: s.game ? (s.game.clubs[s.game.userClubId]?.players.length ?? 0) : 0,
    picked: s.game ? (s.game.clubs[s.game.userClubId]?.tactic.lineup ?? []).filter(x => x != null).length : 0,
  }
})
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push(String(e)))

const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` })

// the Wire interstitial shows this week's stories full screen - step past it
/** A bid for one of your players blocks Continue (10E), so the walk has to
 *  answer them like a manager would rather than sitting on a screen it cannot
 *  leave. Rejects everything: the point of the test is that the gate opens. */
const clearOffers = async () => {
  for (let i = 0; i < 12; i++) {
    if (await page.locator('text=Get On With The Week').count()) {
      await page.click('text=Get On With The Week')
      await page.waitForTimeout(300)
      return true
    }
    const rej = page.locator('.btn.danger >> text=Reject')
    if (await rej.count()) {
      offersAnswered++
      await rej.first().click()
      await page.waitForTimeout(200)
      continue
    }
    return false
  }
  return false
}
let offersAnswered = 0

const clearWire = async () => {
  for (let i = 0; i < 40; i++) {
    if (await page.locator('text=On to the week').count()) {  // sentence case since 2.0.0
      await page.click('text=On to the week')  // sentence case since 2.0.0
      await page.waitForTimeout(250)
      return
    }
    if (await page.locator('text="Next story"').count()) {  // sentence case since 2.0.0
      await page.click('text="Next story"')  // sentence case since 2.0.0
      await page.waitForTimeout(120)
      continue
    }
    return
  }
}

/** Play a full interactive match from the preview screen. */
async function playMatch(speech = 'Calm the nerves') {
  await page.locator('text="Kick off"').first().click()  // sentence case since 2.0.0
  // Kick off opens the dressing room first now (feedback 9-1: "the team talk
  // should come as you press kick off"), and choosing a speech in there is what
  // carries on down the tunnel.
  try {
    await page.locator('.talk-modal').waitFor({ timeout: 3000 })
    await page.click(`.talk-modal .speech-tile >> text=${speech}`)
    // with a clean sheet the room's answer comes straight up (2.0.2, C1-03)
    await page.locator('.talk-heard .btn.gold').click({ timeout: 4000 }).catch(() => {})
  } catch { /* no dressing room - a talk was already given */ }
  // a clean team sheet skips the ready-check modal entirely
  try {
    await page.locator('text="Take the field"').waitFor({ timeout: 2500 })  // sentence case since 2.0.0
    await page.click('text="Take the field"'); await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})  // sentence case since 2.0.0
  } catch { /* no modal - straight to the tunnel */ }
  await page.waitForSelector('.scoreboard', { timeout: 15000 })
  await skipTo('Start second half')  // sentence case since 2.0.0
  await tapPast(page, 'text="Start second half"')  // sentence case since 2.0.0
  await page.waitForTimeout(300)
  await skipTo('Play the final quarter')  // sentence case since 2.0.0
  await tapPast(page, 'text="Play the final quarter"')  // sentence case since 2.0.0
  await page.waitForTimeout(300)
  await skipTo('Continue to results')  // sentence case since 2.0.0
}

/**
 * Skip on to a break, answering whatever stops the clock on the way. A bad
 * injury holds the match until a man is named (the 1.9.1 wait), and a kickable
 * penalty asks the touchline: both used to leave this waiting for a break that
 * could not come, which read as a flaky timeout about one run in five.
 */
async function skipTo(label) {
  const until = Date.now() + 40000
  while (Date.now() < until) {
    if (await page.locator(`text=${label}`).first().isVisible().catch(() => false)) return
    if (await page.locator('.sheet-col').first().isVisible().catch(() => false)) {
      // arm a man who is on, then take a bench option, then close the sheet
      await page.locator('.sheet-col >> nth=0').locator('.sheet-row:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
      await page.locator('.sheet-col >> nth=1').locator('.sheet-row:not([disabled])').first().click({ timeout: 3000 }).catch(() => {})
      await page.locator('.btn', { hasText: /Back to the match|Done|Close/ }).first().click({ timeout: 3000 }).catch(() => {})  // sentence case since 2.0.0
    } else if (await page.locator('.btn', { hasText: 'Take the points' }).first().isVisible().catch(() => false)) {  // sentence case since 2.0.0
      await page.locator('.btn', { hasText: 'Take the points' }).first().click().catch(() => {})  // sentence case since 2.0.0
    } else {
      await page.click('.speed-controls [data-ctl=skip]', { timeout: 2000 }).catch(() => {})
    }
    await page.waitForTimeout(250)
  }
  await page.waitForSelector(`text=${label}`, { timeout: 1000 })
}

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY', { timeout: 15000 })
  await shot('01-title')

  // New career
  // ---- MILESTONES. This walk had no assertions at all: it clicked its way
  // through the whole game, printed what it saw, and then exited 0 from a
  // finally block - so even the catch that prints "E2E FAILED" still reported
  // success to suite.sh. A flow test that cannot fail is a walkthrough with a
  // log, and this one has been green through every regression this session.
  //
  // The milestones below are the flow the brief cares about: a career is
  // created, a side is picked, a match is played to a result, the week
  // advances, the inbox serves, and a reload comes back to the same career.
  await page.click('text=New Career')
  await page.waitForSelector('text=English Premier Division')
  await page.click('text=English Premier Division')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')  // sentence case since 2.0.0
  await shot('02-newgame')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Test Gaffer')
  await page.click('.speech-tile >> text=Forward dominance')  // sentence case since 2.0.0
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i') // sentence case since 2.0.0
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  // the box swallows its own taps now, so a click on the veil's centre lands on
  // the box and does nothing. Use the button a real thumb would use.
  await page.click('.tut-close .btn')
  {
    const s = await careerState()
    ok(s.hasGame && !!s.club, `a career was created (${s.club})`)
    ok(s.squad >= 30, `and it has a squad to pick from (${s.squad} players)`)
  }

  // ---- the opening sequence, in order ----
  // A new manager is introduced by four letters and nothing may jump the queue
  // (user: "it has already shared a scout report so you wouldnt see it. can we do
  // a welcome, a fan response, squad assessment, coaching team"). The inbox reads
  // oldest unread first, so the id order IS the reading order.
  // the News rail button serves the oldest unread and then the next, so tapping it
  // four times walks the opening sequence in the order it is meant to be read
  const opening = []
  for (let i = 0; i < 4; i++) {
    await page.click('.bottom-nav button[title="News"]')
    await page.waitForSelector('.reader', { timeout: 15000 })
    // the next letter is up when the subject changes (or 3 s, and the order check says why)
    await until(page, prev => { const t = document.querySelector('.reader h2')?.textContent ?? ''; return t !== '' && t !== prev }, opening.at(-1) ?? '', 3000)
    opening.push((await page.locator('.reader h2').innerText()).trim())
  }
  console.log(`opening inbox: ${opening.map(x => `"${x.slice(0, 34)}"`).join(' > ')}`)
  const wantOpen = [/Welcome to Leicester/i, /terraces|faithful|support/i, /assistant/i, /backroom staff/i]
  wantOpen.forEach((re, i) => {
    if (!opening[i] || !re.test(opening[i])) {
      throw new Error(`opening letter ${i + 1} should match ${re}, got "${opening[i] ?? '(missing)'}"`)
    }
  })
  await page.click('.back-btn')
  await shot('03-inbox')

  // Squad
  await page.click('.bottom-nav button[title="Team"]')
  await page.waitForSelector('.dtable')
  await page.click('.tab-bar >> text=Info')
  await page.waitForTimeout(300)
  await shot('04-squad')

  // Player profile (first row)
  await page.click('.dtable tbody tr >> nth=0')
  await page.waitForSelector('.tab-bar')
  await page.click('.tab-bar >> text=Attributes')
  await page.waitForSelector('text=Set piece & contact')  // sentence case since 2.0.0
  await shot('05-player')
  await page.click('.back-btn')

  // Team opens on the team sheet now (25B: "Selection should be the team
  // section"), and the how-we-play screen is plain Tactics.
  await page.click('.bottom-nav button[title="Team"]')
  await page.waitForSelector('text=Starting XV')
  await shot('06-selection')
  if (await page.locator('text=In-Form XV').count()) throw new Error('In-Form XV button is back')
  await page.click('text=Best XV')
  await until(page, () => {
    const g = window.rugbyStore.getState().game
    return (g?.clubs[g.userClubId]?.tactic.lineup ?? []).filter(x => x != null).length >= 15
  }, null, 3000)
  {
    const s = await careerState()
    ok(s.picked >= 15, `Best XV filled the team sheet (${s.picked} shirts named)`)
  }
  await page.waitForTimeout(200)
  await page.click('.bottom-nav button[title="Tactics"]')
  await page.waitForSelector('.form-pitch')
  await shot('06-tactics')
  await page.click('.tab-bar >> text=Game Plan')
  // THE GAME PLAN OPENS ON THE STYLES (1.8.2): five attacks and five
  // defences, drawn. Picking one must stick, and the dials it set must be on
  // the Fine tune view, which is where Quick game plans now live.
  await page.waitForSelector('[data-plan-sub="styles"]')
  await page.click('[data-style="width"]')
  await page.click('[data-style="blitz"]')
  {
    const picked = await page.$$eval('.st-tile[aria-checked="true"]', bs => bs.map(b => b.dataset.style))
    ok(picked.includes('width') && picked.includes('blitz'), `the attack and defence styles are picked on a tap (${picked.join(', ')})`)
    const card = await page.$$eval('[data-style-card]', cs => cs.map(c => c.dataset.styleCard))
    ok(card.join() === 'width,blitz', `each picker explains the style it has picked (${card.join(', ')})`)
  }
  await page.click('[data-plan-sub="tune"]')
  await page.waitForSelector('text=Quick game plans')  // sentence case since 2.0.0
  await shot('06b-game-plan-tune')
  await page.click('[data-plan-sub="styles"]')
  await shot('06c-game-plan-styles')
  // the opposition read and its counter plan live on the Prep tab since 1.6.5
  // (the game plan tab was three screenfuls deep with them)
  await page.click('.tab-bar >> text=Prep')
  await page.waitForSelector('text=Match Preparation')

  // THE COUNTER PLAN SAYS IT IS SET (owner, v1.1.15: "again when pressing set
  // the counter plan it actions but doesnt become unclickable"). Since 1.8.3
  // (owner: "Prep page - simplify") the counter is one of the response plan
  // chips rather than a button of its own: a tap must put its dials on the
  // club, mark that chip and only that chip, and say in one line what it set.
  {
    const chip = page.locator('[data-plan="counter"]')
    ok(await chip.count() > 0, 'the prep page offers the counter plan as a chip')
    if (await chip.count()) {
      await chip.first().click()
      await page.waitForTimeout(250)
      const on = await page.$$eval('[data-plan][aria-checked="true"]', bs => bs.map(b => b.dataset.plan))
      ok(on.join() === 'counter', `pressing it marks that plan and no other (${on.join(', ')})`)
      ok(await page.locator('[data-plan-on="counter"]').count() === 1, 'and one line says what it set')
    }
    // STACKED, WITH A FIFTH (round 6, owner: "make these options stacked and
    // throw in an additional option"): one full-width option a plan, one
    // under the next, each its name and a grey line; starve them of ball
    // always among them
    const boxes = await page.$$eval('.plan-stack [data-plan]', bs => bs.map(b => {
      const r = b.getBoundingClientRect(), p = b.parentElement.getBoundingClientRect()
      return { id: b.dataset.plan, x: r.left, y: r.top, h: r.height, w: r.width, pw: p.width, sub: !!b.querySelector('.opt-detail')?.textContent?.trim() }
    }))
    ok(boxes.length >= 3 && boxes.some(b => b.id === 'starve'), `the plans include starve them of ball (${boxes.map(b => b.id).join(', ')})`)
    ok(boxes.every((b, i) => Math.abs(b.w - b.pw) < 2 && Math.abs(b.x - boxes[0].x) < 1 && (i === 0 || b.y >= boxes[i - 1].y + boxes[i - 1].h - 1)) && boxes.every(b => b.sub),
      'stacked: each full width, one under the next, with its grey line')
    // the reading sits behind the one info button, closed until asked for
    ok(await page.locator('.opp-report').count() === 0, 'the opposition report is folded away by default')
    await page.click('[data-prep-info]')
    await page.waitForSelector('.opp-report')
    ok(true, 'the info button opens the opposition report')
  }

  // Club submenu -> Team Report
  await page.click('.bottom-nav button[data-group="more"]')
  await page.waitForSelector('.submenu')
  await shot('06b-club-menu')
  await page.click('.submenu-item >> text=Team Report')
  await page.waitForSelector('text=Where We Stand')
  // (squad depth is the Squad screen's; the report no longer repeats it)
  await page.waitForSelector('text=Age Profile')
  await shot('06c-team-report')

  // Club submenu -> Medical centre
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Medical centre')  // sentence case since 2.0.0
  await page.waitForSelector('text=Treatment room')  // sentence case since 2.0.0
  await shot('06d-medical')

  // Club submenu -> Club Information (dressing room mood board)
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Club Information')
  await page.waitForSelector('text=Dressing Room')
  await shot('06e-club-info')

  // World submenu -> Competitions
  await page.click('.bottom-nav button[data-group="more"]')
  await page.waitForSelector('.submenu')
  await page.click('.submenu-item >> text=Competitions')
  await page.waitForSelector('.dtable')
  await shot('07-tables')

  // The news reader, from the rail. There was a separate World > The Rugby Wire
  // screen here; it was a second browser over the same news array and has been
  // merged into this one, so gossip arrives in the same queue as everything else.
  await page.click('.bottom-nav button[title="News"]')
  await page.waitForSelector('.reader')
  await shot('07b-news')

  // Manager submenu -> Profile
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Manager Profile')
  await page.waitForSelector('text=Coaching Specialities')
  await shot('07c-profile')

  // Manager submenu -> Save/Load
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Save / Load Game')
  await page.waitForSelector('text=Save Slots')
  await page.click('button.slot-act >> text=/^Save$/ >> nth=0')
  await page.waitForSelector('text=Career saved')
  await shot('07d-saves')

  // Club submenu -> Transfers
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Transfer centre')  // sentence case since 2.0.0
  await page.waitForSelector('.xfer-d2')
  await shot('08-transfers')
  await page.click('.tab-bar >> text=Shortlist')
  await shot('08b-shortlist')
  await page.click('.tab-bar >> text=Market')

  // ---- Continue walks the week a day at a time ----
  // The button reads Continue on the bulletin days and Matchday on the day the
  // game actually falls, so the walk to kick-off is a handful of taps, not one.
  // Bounded so a stuck flow fails the test rather than hanging it.
  const bulletins = []
  for (let tap = 0; tap < 8; tap++) {
    const label = (await page.locator('.continue-btn').innerText()).trim()
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(450)
    await clearOffers()
    const day = await page.evaluate(() => document.querySelector('.day-head .dh-day')?.textContent ?? null)
    if (day) { bulletins.push(day); continue }
    if (await page.locator('text=Kick off').count()) break  // sentence case since 2.0.0
    // not a bulletin and not the match: something else took the screen
    if (label === 'Matchday') break
  }
  console.log(`walked to kick-off through: ${bulletins.length ? bulletins.join(' > ') : '(no bulletins)'}`)
  if (!bulletins.length) throw new Error('Continue reached the match without a single day bulletin')
  if (new Set(bulletins).size !== bulletins.length) throw new Error(`a day repeated itself: ${bulletins.join(', ')}`)
  await page.waitForSelector('text=Kick off', { timeout: 15000 })  // sentence case since 2.0.0
  await shot('09-matchday-preview')
  await playMatch()
  await shot('10-fulltime')
  await page.click('text=Continue to results')  // sentence case since 2.0.0
  await page.waitForSelector('text=This Week\'s Results', { timeout: 10000 })
  await page.click('text=Back to the dressing room')  // sentence case since 2.0.0
  await page.waitForTimeout(300)
  await shot('11-wire-story')
  await clearOffers()
    await clearWire()
  await page.waitForSelector('.continue-btn', { timeout: 15000 })
  await shot('11-after-match')
  // the inbox reads one message at a time now (10D): the mail icon serves the
  // next unread, and the arrows recall the last twenty
  await page.click('.bottom-nav button[title="News"]')
  await page.waitForSelector('.reader', { timeout: 15000 })
  await shot('11b-inbox')
  const firstSubject = await page.locator('.reader h2').innerText()
  await page.click('.bottom-nav button[title="News"]')
  // the next unread is up when the subject changes; "all read" leaves it, so 2 s at most
  await until(page, prev => (document.querySelector('.reader h2')?.textContent ?? '') !== prev, firstSubject, 2000)
  const secondSubject = await page.locator('.reader h2').innerText()
  // the middle of the bar: Next unread (with the count) while mail is left, else the position (2.0.0)
  const posDbg = await page.locator('.reader-pos, .reader-next').first().innerText()
  console.log(`inbox queue: "${firstSubject.slice(0, 40)}" then "${secondSubject.slice(0, 40)}" | pos: ${posDbg}`)
  if (firstSubject === secondSubject) {
    const pos = await page.locator('.reader-pos, .reader-next').first().innerText()
    // .reader-pos is uppercased by CSS, and innerText returns what is rendered
    if (!/all read/i.test(pos)) throw new Error('the mail icon did not advance to the next unread')
  }
  // and back through the recall window
  await page.click('.reader-bar >> text=◀')
  await page.waitForTimeout(200)
  await shot('11c-inbox-recall')
  await page.click('.bottom-nav button[title="Home"]')

  // burn through several weeks (mix of matchday + blank weeks)
  for (let i = 0; i < 8; i++) {
    await page.click('.continue-btn', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(500)
    await clearOffers()
    await clearWire()
    const kick = page.locator('text="Kick off"')  // sentence case since 2.0.0
    if (await kick.count()) {
      await playMatch()
      await page.click('text=Continue to results')  // sentence case since 2.0.0
      await page.waitForSelector("text=This Week's Results", { timeout: 10000 })
      await page.click('text=Back to the dressing room')  // sentence case since 2.0.0
      await page.waitForTimeout(300)
      await clearOffers()
    await clearWire()
    }
  }
  await shot('12-weeks-later')

  // ---- the inbox cue serves, and the reader has a table of contents ----
  // (user: "it often says 9 messages in inbox, click on it and nothing shows
  // up"). Tapping the Home cue must open an UNREAD story - it used to
  // navigate bare and land on whatever old story the reader last held.
  await page.click('.bottom-nav button[title="Home"]')
  await page.waitForTimeout(300)
  // the cue is the desk's mail line now (1.8.2, game/desk.ts): "5 stories to read"
  const cue = page.locator('.desk-link[data-kind="mail"]')
  if (await cue.count()) {
    const cueText = await cue.innerText()
    const promised = parseInt(/(\d+)/.exec(cueText)?.[1] ?? '0', 10)
    await cue.click()
    try {
      await page.waitForSelector('.reader', { timeout: 10000 })
    } catch (e) {
      const mast = await page.evaluate(() => document.querySelector('.masthead h1')?.textContent ?? '(no masthead)')
      const bodyTop = await page.evaluate(() => document.body.innerText.slice(0, 400))
      console.log(`CUE DEBUG: after tap, screen is "${mast}"; page starts:\n${bodyTop}`)
      await shot('12z-cue-debug')
      throw e
    }
    const pos = await page.locator('.reader-pos, .reader-next').first().innerText()
    console.log(`inbox cue promised ${promised} unread; reader header: "${pos}"`)
    // serving the first one leaves promised-1 behind; a stale already-read
    // story leaves all of them and this line still says the full count
    // (Next unread carries the count in brackets, 2.0.0)
    const leftBehind = parseInt((/\((\d+)\)/.exec(pos) ?? /(\d+) unread/i.exec(pos))?.[1] ?? '0', 10)
    if (promised > 0 && leftBehind !== promised - 1) {
      throw new Error(`the cue promised ${promised} unread but the tap served none of them (reader says ${leftBehind})`)
    }
    // The table-of-contents list under the reader was removed at the user's
    // request (19D: "remove also in your inbox too") - the reader is one
    // story and its arrows again, so the only thing to hold here is that the
    // cue actually served the queue, asserted above.
    await shot('12z-inbox-reader')
    await page.click('.bottom-nav button[title="Home"]')
    await page.waitForTimeout(200)
  } else {
    console.log('inbox cue not on screen this run (all read) - list checked via inboxprobe')
  }

  // Team of the Week (magazine dream team)
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Team of the Week')
  await page.waitForSelector('text=DREAM TEAM')
  await shot('12b-dreamteam')

  // Scouting Agency world rankings
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Scouting Agency')
  await page.waitForSelector('text=Senior Rankings: World')
  await page.click('.tab-bar >> text=Wonderkids')
  await page.waitForSelector('text=Wonderkid Watch: World')
  await shot('12c-agency')
  // the Test rankings live with International Rugby now (1.8.2)
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=International Rugby')
  await page.click('.tab-bar >> text=Test Nations')
  await page.waitForSelector('text=Test Rankings: World')
  await shot('12d-nations')

  // press room via Club submenu
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Press Room')
  await page.waitForTimeout(400)
  await shot('13-press')

  // ---- a reload lands back in the career, not on the title screen
  // (user: "when you refresh the page it kicks you out to the main menu - dont
  // have it do that, have it stay on the page"). The bookmark is the last screen
  // visited, so this reload has to come back to the Press Room.
  await page.reload()
  await page.waitForSelector('.bottom-nav', { timeout: 15000 })
  const resumed = await page.evaluate(() => document.querySelector('.masthead h1')?.textContent ?? '')
  console.log(`reload resumed on: "${resumed}"`)
  if (/RUGBY MANAGER/i.test(resumed) || !resumed) throw new Error('a reload dropped the manager on the title screen')
  await shot('14-resumed')

  // ---- and the title screen is still reachable on purpose, which is the only
  // way to start a second career now that a refresh no longer gets you there
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Main Menu')
  await page.waitForSelector('text=Load Career', { timeout: 15000 })
  await page.click('text=Load Career')
  await page.click('text=Test Gaffer')
  await page.waitForSelector('.continue-btn', { timeout: 15000 })
  await shot('14-loaded-save')

  // ---- the rail is in the order the user asked for: news first, then home,
  // then the pre-match hub, the manager, and the wider world
  const rail = await page.evaluate(() =>
    [...document.querySelectorAll('.bottom-nav button')].map(b => b.getAttribute('title')))
  const wantHead = ['News', 'Home', 'Team', 'Tactics', 'More']
  const railOk = wantHead.every((t, i) => rail[i] === t)
  console.log(`rail order: ${rail.join(' > ')}`)
  if (!railOk) throw new Error(`rail order wrong: expected ${wantHead.join(', ')}`)
  if (rail.length !== wantHead.length) throw new Error(`rail has ${rail.length} buttons, expected ${wantHead.length}`)

  // ---- and the title screen's Continue tile stays on one line (user:
  // "'continue - <manager>, northampton saints' should be on one line").
  // Height is the honest measure. scrollWidth has a floor of clientWidth, so
  // comparing the two can only ever catch overflow, never a snug fit - and with
  // white-space: nowrap there is no overflow to catch. One line of this text is
  // about 22px; a wrap would be 40-plus.
  await page.click('.bottom-nav button[data-group="more"]')
  await page.click('.submenu-item >> text=Main Menu')
  await page.waitForSelector('.continue-tile', { timeout: 15000 })
  const ct = await page.evaluate(() => {
    const l = document.querySelector('.ct-line')
    const lh = parseFloat(getComputedStyle(l).lineHeight) || 20
    return { text: l.textContent, h: Math.round(l.getBoundingClientRect().height), lh: Math.round(lh) }
  })
  console.log(`continue tile: "${ct.text}" is ${ct.h}px tall (one line is about ${ct.lh}px)`)
  if (ct.h > ct.lh * 1.6) throw new Error(`the Continue tile wrapped (${ct.h}px)`)

  {
    const s = await careerState()
    ok(s.played >= 1, `at least one fixture was played to a result (${s.played} played)`)
    ok(s.week > 1 || s.season > 0, `the week advanced (season ${s.season}, week ${s.week})`)
  }

  console.log(`offers answered during the walk: ${offersAnswered}`)
  console.log('E2E FLOW COMPLETE')
} catch (e) {
  await shot('99-failure')
  console.error('E2E FAILED:', e.message)
  fails++
} finally {
  console.log('console errors:', errors.length ? errors.slice(0, 10) : 'none')
  // A CONSOLE ERROR IS A FAILURE. The walk collected them and printed them for
  // somebody to read, which meant nobody did.
  if (errors.length) {
    console.error(`FAIL  ${errors.length} console error(s) during the walk`)
    fails++
  }
  await browser.close()
  server.stop()
  console.log(fails
    ? `E2E FAILED (${fails})`
    : 'E2E PASSED: a career is created, a side picked, a match played, the week advanced')
  process.exit(fails ? 1 : 0)
}
