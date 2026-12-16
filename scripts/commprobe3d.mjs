// ---- THE COMMENTARY AGAINST THE PITCH (owner, 6 Dec 2026, item 4 of his phone notes:
// "check the commentary matches what is on the pitch: every line must describe the
// action being shown at that moment") ----
//
// Plays whole matches on the 3D test page (world-test.html, the same screen the game
// mounts) at speed, the assistant answering every call (?auto=1), and holds every line
// the commentary band showed against what was on the pitch when it showed it
// (screen.ts note: the band's line, each moment called, each band and notice):
//
//   a moment on the pitch, before it is decided: the line is its own build-up, the
//     engine's line for the same passage of play (same minute or the one before, after
//     the last moment, never a score or a card) or the screen's own "who is coming",
//     in the attacking side's colour; a kick at goal always names its kicker first
//   decided: the moment's own line (the try, the kick, the stop), the right side's
//     colour, never a line from further on in the match
//   the score on the board: the score before the moment until it is decided, the score
//     with it the instant it is (a kick as the ball crosses the posts), never early
//   the ends: a moment in the second half is drawn with the sides at their new ends
//   a try stopped: a notice, never the try band; a try: the band, never a notice
//   between moments: the newest line told, never one from ahead of the story
//   one line at a time: the band never holds more than one card
//
// Run (a dev server up): ORIGIN=http://127.0.0.1:5173 node scripts/commprobe3d.mjs [seeds]
import { chromium } from 'playwright-core'

const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:5173'
const SEEDS = (process.argv[2] ?? '4,8,14').split(',')
const EXTRA = process.env.EXTRA ?? ''
const EXE = process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome'
const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0, checked = 0
const flag = (seed, why, x) => { fails++; if (fails < 60) console.log(`FAIL  seed ${seed}: ${why}${x ? `  ${JSON.stringify(x).slice(0, 260)}` : ''}`) }

for (const seed of SEEDS) {
  const page = await b.newPage({ viewport: { width: 384, height: 832 } })
  const errs = []
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)) })
  await page.goto(`${ORIGIN}/world-test.html?seed=${seed}&auto=1&speed=${process.env.SPEED ?? 3}&lite=1${EXTRA}`)
  await page.waitForSelector('.scorebug', { timeout: 60000 })
  const log = []
  const t0 = Date.now()
  let multi = 0
  // until the story has told the last line (the test page then goes round again)
  for (;;) {
    await page.waitForTimeout(250)
    const r = await page.evaluate(() => {
      const w = window.__world
      const cards = document.querySelectorAll('.feed > *').length
      return { log: w.feedLog(), at: w.touch.at(), len: w.touch.length(), cards }
    })
    log.push(...r.log)
    if (r.cards > 1) multi++
    if (r.at >= r.len - 1 || Date.now() - t0 > 600000) break
  }
  const f = await page.evaluate(() => window.__world.facts())
  const ev = f.events, ft = ev.findIndex(e => e.type === 'FT')
  const scoreTo = i => { let h = 0, a = 0; for (let k = 0; k <= i && k < ev.length && (ft < 0 || k <= ft); k++) { if (ev[k].team === f.homeId) h += ev[k].pts; else a += ev[k].pts } return `${h} – ${a}` }
  const sideTc = home => home ? f.tc.home : f.tc.away
  if (multi) flag(seed, `the band held more than one line ${multi} times`)
  // the ends
  f.clips.forEach((c, i) => {
    const sh = ev[c.at].min > 40
    if (c.secondHalf !== sh) flag(seed, `moment ${i} at ${ev[c.at].min}' drawn in the wrong half`, c)
    if (c.right !== (c.attackHome !== sh)) flag(seed, `moment ${i} runs the wrong way`, c)
  })
  let lastCall = -1
  for (const x of log) {
    checked++
    const c = x.ci >= 0 ? f.clips[x.ci] : null
    if (x.what === 'call') { lastCall = x.ci; continue }
    if (x.what === 'band') {
      if (!c || (c.kind !== 'try' && c.kind !== 'kick') || c.stop) flag(seed, `a band for a moment that is not a score`, { x, c })
      continue
    }
    if (x.what === 'notice') { if (!c || !c.stop) flag(seed, 'a no-try notice for a moment that is not a stop', { x, c }); continue }
    if (x.what !== 'line') continue
    const e = x.k >= 0 ? ev[x.k] : null
    if (x.mode === 'clip' && c) {
      const at = c.at, called = lastCall === x.ci
      if (!called) {
        const prevAt = x.ci > 0 ? f.clips[x.ci - 1].at : -1
        if (x.k >= 0) {
          if (c.kind === 'kick') flag(seed, 'a kick at goal opened with a line that is not its kicker', { k: x.k, text: x.text })
          if (!(x.k > prevAt && x.k < at)) flag(seed, 'build-up line from outside the passage of play', { ci: x.ci, at, k: x.k, text: x.text })
          else if (ev[x.k].min < ev[at].min - 1) flag(seed, 'build-up line minutes before the moment', { at, k: x.k, text: x.text })
          else if (['TRY', 'PEN', 'CON', 'DG', 'YC', 'RC'].includes(ev[x.k].type)) flag(seed, 'a score or a card as a build-up', { k: x.k, text: x.text })
        } else if (x.k > -1000 && !x.team.includes(sideTc(c.attackHome).split(';')[0])) flag(seed, 'build-up in the wrong side colour', { x, c })
        if (x.score !== scoreTo(at - 1)) flag(seed, 'score shown before the moment is decided', { want: scoreTo(at - 1), got: x.score, kind: c.kind, t: x.t, given: x.given })
      } else {
        const top = Math.max(at, c.stopLine ?? -1)
        if (x.k >= 0 && (x.k < at || x.k > top)) flag(seed, 'line after the call is not the moment', { at, k: x.k, text: x.text })
        // (2.0.0, release2 defHighlights: each of the defence's moments has a line of its own
        // too, held up, a turnover, an interception or a knock-on; never a TMO's no try)
        if (x.k <= -1000 && !['tackle', 'heldup', 'turnover', 'intercept', 'knockon'].includes(c.stop)) flag(seed, 'a defence\'s line for a moment that is not the defence\'s', { x })
        if (x.score !== scoreTo(top)) flag(seed, 'score after the call is not the moment\'s', { want: scoreTo(top), got: x.score })
        if (e && (c.kind === 'try' || c.kind === 'kick') && e.pts && e.team !== (c.attackHome ? f.homeId : f.awayId)) flag(seed, 'the scoring line names the other side', { x, c })
        if (c.kind === 'kick' && x.t > x.given + 0.35) flag(seed, 'the kick was told late', { t: x.t, given: x.given })
      }
    } else if (x.mode === 'story') {
      if (x.k > x.storyAt) flag(seed, 'a line from ahead of the story', { k: x.k, storyAt: x.storyAt, text: x.text })
      if (x.k >= 0 && x.k < x.storyAt - 5) flag(seed, 'a stale line between moments', { k: x.k, storyAt: x.storyAt })
    }
  }
  const kinds = f.clips.map(c => c.kind + (c.stop ? `/${c.stop}` : ''))
  console.log(`  seed ${seed}: ${log.length} things said, ${f.clips.length} moments (${kinds.join(' ')}), errors ${errs.length}`)
  for (const e of errs) { fails++; console.log(`FAIL  console: ${e}`) }
  await page.close()
}
await b.close()
console.log(fails ? `COMMPROBE3D FAILED: ${fails} mismatches in ${checked} checks` : `COMMPROBE3D PASSED: ${checked} checks, every line told the moment on the pitch`)
process.exit(fails ? 1 : 0)
