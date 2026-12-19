// ---- THE LIGHT THROUGH A MATCH (owner, 6 Dec 2026, item 6 of his phone notes: lighting
// "must feel authentic, not random ... and not change randomly between moments of the
// same match") ----
//
// Opens the 3D test page on a spread of days (a summer evening into night, autumn rain,
// a wet winter afternoon into dusk, a clear midwinter afternoon, a spring afternoon), on
// the club's own ground and on a small one, and walks the sky through every playing
// minute, reading the light as it is set (view.ts lightNow, sunOnScreen):
//
//   no jump from one minute to the next in the exposure, the sun, the sky light, the
//     shade or the floodlights (a squall or the dusk comes on over minutes)
//   the sun moves steadily across the picture, never from one end of the ground to the other
//   the sun only goes down while it throws a shadow (the shadows lengthen, never swing back)
//   after dark the floodlights are on, and the sun casts no shadow
//
// Run (a dev server up): ORIGIN=http://127.0.0.1:5173 node scripts/lightprobe3d.mjs
import { chromium } from 'playwright-core'

const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:5173'
const EXE = process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome'
const DAYS = (process.env.FX ?? '0,2,4,6,8,9,10').split(',')
const GROUNDS = ['', '&cap=1500']
const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
const ok = (c, what) => { if (!c) { fails++; console.log(`FAIL  ${what}`) } }
// the biggest step allowed between two playing minutes (the interval is fifteen minutes on the clock)
const STEP = { exposure: 0.12, sun: 0.75, sky: 0.16, shade: 0.16, spots: 110 }
for (const fx of DAYS) for (const gr of GROUNDS) {
  const page = await b.newPage({ viewport: { width: 384, height: 832 } })
  const errs = []
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)) })
  await page.goto(`${ORIGIN}/world-test.html?seed=4&fx=${fx}&lite=1${gr}`)
  await page.waitForSelector('.scorebug', { timeout: 60000 })
  await page.waitForTimeout(800)
  const rows = await page.evaluate(() => {
    const w = window.__world; w.pause(true)
    const out = []
    for (let m = 1; m <= 80; m++) { w.minute(m); out.push({ m, ...w.view.lightNow(), s: w.view.sunOnScreen(), day: w.plan.ticks[Math.max(0, Math.min(19, Math.floor((m - 1) / 4)))].day }) }
    w.minute(null)
    return { out, timeline: w.timeline, ko: w.plan.ko, sunset: w.plan.sunset, look: document.querySelector('.match').className }
  })
  const name = `day ${fx}${gr ? ' small ground' : ''} (ko ${rows.ko.toFixed(2)}, sunset ${rows.sunset.toFixed(2)})`
  ok(rows.timeline, `${name}: the day follows the match`)
  const worst = { exposure: 0, sun: 0, sky: 0, shade: 0, spots: 0 }
  let flips = 0, rise = 0
  for (let i = 1; i < rows.out.length; i++) {
    const a = rows.out[i - 1], c = rows.out[i]
    const half = a.m === 40   // the interval: a quarter of an hour passes between two minutes
    for (const k of Object.keys(STEP)) {
      const d = Math.abs(c[k] - a[k])
      if (!half) worst[k] = Math.max(worst[k], d)
      if (!half && d > STEP[k]) ok(false, `${name}: ${k} jumps ${a[k].toFixed(2)} to ${c[k].toFixed(2)} at ${c.m}'`)
    }
    // while it still throws a shadow (after dark the one direct light is the moon's)
    if (c.shade > 0.08 && a.shade > 0.08 && c.s.alt > a.s.alt + 0.004) rise++
    // its place on the picture moves a little each minute, never across the ground
    if (!half && c.shade > 0.08 && a.shade > 0.08 && c.s.front && a.s.front && Math.abs(c.s.x - a.s.x) > 0.12) flips++
  }
  ok(rise === 0, `${name}: the sun only goes down (${rise} rises)`)
  ok(flips === 0, `${name}: the sun never jumps across the picture (${flips} jumps)`)
  const last = rows.out[rows.out.length - 1]
  if (last.day < 0.1) { ok(last.spots > 50, `${name}: the floodlights are on after dark (${last.spots.toFixed(0)})`); ok(last.shade < 0.05, `${name}: no sun shadow after dark`) }
  console.log(`  ${name}: exposure ${rows.out[0].exposure.toFixed(2)} to ${last.exposure.toFixed(2)}, biggest steps ${Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}, errors ${errs.length}`)
  for (const e of errs) ok(false, `console: ${e}`)
  await page.close()
}
await b.close()
console.log(fails ? `LIGHTPROBE3D FAILED: ${fails}` : 'LIGHTPROBE3D PASSED: the light moves with the day and never jumps between moments')
process.exit(fails ? 1 : 0)
