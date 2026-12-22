// Probe: the language picker is where it was asked for, and it actually works.
//
// A language switch is the easiest feature in a game to ship broken, because
// every part of it fails quietly:
//
//   the picker renders but the tree does not re-render, so the screen stays
//   English until you navigate;
//   the choice is not persisted, so the game forgets on the next launch;
//   <html lang> stays "en", so a screen reader reads French with an English
//   voice and the browser hyphenates it wrongly;
//   the translated words are longer than the English ones and the bottom nav,
//   which fits six labels at 412px in English, overflows.
//
// All four are checked here against a real build, because none of them can be
// seen from the source.
//
// The picker's POSITION is an assertion too: it was asked for on the title
// screen, below the text size control. That is a product decision (it has to be
// answerable before a career exists), so it is pinned rather than left to the
// next person tidying the menu.
import { chromium } from 'playwright-core'
import { startPreview, done } from './lib/preview.mjs'
import { writeSync } from 'node:fs'
import { answerSheet } from './lib/sheet.mjs'

const say = (s) => writeSync(1, s + '\n')
let fails = 0
const ok = (c, what) => { say(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }

const server = await startPreview(0, 3000)
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 412, height: 780 }, locale: 'en-GB' })
page.setDefaultTimeout(8000)
await page.addInitScript(() => localStorage.setItem('rm-night', '1'))
const errs = []
page.on('pageerror', e => errs.push(e.message))
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })

const box = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }
}, sel)

try {
  await page.goto(`${server.origin}/`)
  await page.waitForSelector('text=RUGBY')

  // ---- it is on the title screen, below the buttons -----------------------
  //
  // It used to be checked as sitting UNDER the text size row. v1.2.3 moved
  // text size to Settings, so the anchor is the menu it now follows: language
  // is the last thing on the screen, and it is the last thing on purpose.
  ok(await page.locator('.lang-row').count() === 1, 'the language row is on the title screen')
  ok(await page.locator('.text-scale-row').count() === 0, 'and the text size control has gone to Settings')
  const menu = await box('.menu-btns')
  const lang = await box('.lang-row')
  say(`  the menu ends at ${Math.round(menu?.bottom ?? -1)}px, language starts at ${Math.round(lang?.top ?? -1)}px`)
  ok(!!menu && !!lang && lang.top >= menu.bottom, 'and it sits below the menu buttons')
  ok(!!lang && lang.left >= 0 && lang.right <= 412, 'the row fits a 412px screen')

  // ---- and it is ON SCREEN on the smallest phone --------------------------
  //
  // A setting nobody scrolls to is a setting nobody has. 360x640 is the floor
  // this game supports, and the title screen is the one place where everything
  // has to fit at once: wordmark, four buttons, text size, language, the
  // unofficial line. If the picker slips under the fold there, the first
  // report will be "there is no language choice" - which is what it looks
  // like from the outside.
  {
    const small = await browser.newPage({ viewport: { width: 360, height: 640 }, locale: 'en-GB' })
    await small.addInitScript(() => localStorage.setItem('rm-night', '1'))
    await small.goto(`${server.origin}/`)
    await small.waitForSelector('.lang-row')
    const r = await small.evaluate(() => {
      const b = document.querySelector('.lang-row').getBoundingClientRect()
      return { bottom: b.bottom, left: b.left, right: b.right }
    })
    say(`  on a 360x640 phone the row ends at ${Math.round(r.bottom)}px of 640`)
    ok(r.bottom <= 640, 'the picker is above the fold on the smallest supported phone')
    ok(r.left >= 0 && r.right <= 360, 'and inside a 360px screen')
    await small.close()
  }

  // six languages in one dropdown (v1.2.0: the owner asked for "a drop down
  // menu" and five names never fit a phone as buttons), each written in its
  // own language - somebody hunting for theirs scans for the word they use
  const options = await page.locator('.lang-select option').allInnerTexts()
  ok(options.length === 6, `six languages are offered (${options.length}: ${options.join(', ')})`)
  for (const name of ['English', 'Français', 'Español', 'Italiano', '日本語', 'Afrikaans']) {
    ok(options.includes(name), `${name} is named in its own language`)
  }

  // a tap target you can hit, despite the small type
  const hit = await page.evaluate(() => {
    const el = document.querySelector('.lang-select')
    const r = el.getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height) }
  })
  say(`  language dropdown hit area: ${hit.w}x${hit.h}`)
  ok(hit.w >= 44 && hit.h >= 24, 'the dropdown is big enough to tap (native pickers open full-screen on a phone)')

  // ---- English first, then the switch -------------------------------------
  ok((await page.locator('.tagline').innerText()).includes('NO EXCUSES'), 'it opens in English on an en-GB device') // "Eighty minutes. No excuses." (owner, 15 Dec)
  ok(await page.getAttribute('html', 'lang') === 'en', 'and stamps <html lang="en">')

  await page.selectOption('.lang-select', 'fr')
  // the French dictionary is a chunk fetched on first use (v1.2.0): wait for it
  // to land rather than for a fixed 250ms, which a loaded runner can miss
  await page.waitForFunction(() => document.documentElement.lang === 'fr', null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(100)
  const fr = await page.locator('.tagline').innerText()
  say(`  tagline after the switch: "${fr}"`)
  ok(fr.includes('AUCUNE EXCUSE'), 'the strapline is French straight away, with no navigation needed')
  ok(await page.locator('text=Nouvelle carrière').count() === 1, 'and so is the New Career button')
  ok(await page.getAttribute('html', 'lang') === 'fr', 'the document says lang="fr", so a screen reader changes voice')
  ok(await page.locator('.lang-select').inputValue() === 'fr', 'the picker shows which language is on')

  // ---- the longer language, at the largest type ----------------------------
  //
  // The two controls stack: "Nouvelle carrière" is six characters longer than
  // "New Career", and a player who has already asked for 1.3x type is the one
  // who finds the overflow. textscale.mjs measures this screen in English only.
  // The setting is written where the app reads it and the page reloaded,
  // rather than clicked: the control that used to be on this screen moved to
  // Settings in v1.2.3, and what is being measured here is the SCREEN at 1.3x,
  // not the button. textscale.mjs owns the button.
  await page.evaluate(() => localStorage.setItem('rm-zoom', '1.3'))
  await page.reload()
  await page.waitForSelector('.tagline')
  await page.waitForTimeout(300)
  // the zoom has to have actually landed, or the overflow check below is a
  // measurement of nothing dressed up as a pass
  const zoom = await page.evaluate(() => document.documentElement.style.zoom)
  ok(zoom === '1.3', `the 1.3x type setting took (zoom: ${zoom || 'none'})`)
  const over = await page.evaluate(() => {
    // zoom scales the layout, so compare against the document rather than a
    // hard 412: innerWidth is already in zoomed units
    const w = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.title-screen *')]
      .filter(el => el.getBoundingClientRect().right > w + 1)
      .map(el => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30))
    return { w, wide, scrollOver: document.documentElement.scrollWidth - w }
  })
  say(`  French at 1.3x type: viewport ${over.w}, overflow ${over.scrollOver}px`)
  ok(over.scrollOver <= 1, `nothing runs off the title screen in French at 1.3x${over.wide.length ? ': ' + over.wide.slice(0, 3).join(', ') : ''}`)
  await page.evaluate(() => localStorage.setItem('rm-zoom', '1'))
  await page.reload()
  await page.waitForSelector('.tagline')
  await page.waitForTimeout(250)

  // ---- and it is remembered ------------------------------------------------
  await page.reload()
  await page.waitForSelector('.tagline')
  ok((await page.locator('.tagline').innerText()).includes('AUCUNE EXCUSE'), 'the choice survives a reload')
  ok(await page.getAttribute('html', 'lang') === 'fr', 'including the lang attribute on the very first paint')

  // ---- a French career: the chrome is translated and still fits ------------
  await page.click('text=Nouvelle carrière')
  await page.waitForSelector('[data-league="prem"]')

  // The wizard is the first minute of the game, so it is the worst place to
  // leave English lying about. Competition and club names are data and stay as
  // they are; everything the wizard says for itself should have changed.
  // v1.5.4: the first hint on this screen is "which game", and the competition
  // hint is the one under it - so the check reads the whole screen's hints
  // rather than assuming which one comes first.
  const hints = (await page.locator('.wizard-hint').allInnerTexts()).join(' | ')
  ok(hints.includes('compétition'), `the wizard opens in French (${hints})`)
  // the French asks "Rugby masculin ou féminin" (language QA pass): "Quel jeu" read as "which video game"
  ok(/Quel jeu|jeu|rugby masculin/i.test(hints), 'including the question it now asks first')
  // innerText, not textContent: these read back through the stylesheet, and
  // the masthead and the fact labels are both text-transform: uppercase - so
  // the assertion has to be case-blind or it is testing the CSS. (The accent
  // surviving that transform is worth seeing: ÉTAPE, not ETAPE.)
  const stepLine = await page.locator('.masthead .date').innerText()
  say(`  step counter: "${stepLine}"`)
  ok(/^étape/i.test(stepLine), 'the step counter is French')
  ok(await page.locator('.action-bar >> text=Confirmer').count() === 1, 'and the forward button says Confirmer')

  // a gated step must still say what it wants, in French
  await page.click('[data-league="prem"]')
  await page.waitForSelector('.club-tile')
  await page.click('.tile >> text=Northampton')
  await page.waitForSelector('text=Joueur vedette')
  const facts = await page.locator('.detail-panel .fact-grid label').allInnerTexts()
  say(`  club facts in French: ${facts.join(' | ')}`)
  const lower = facts.map(f => f.toLowerCase())
  ok(lower.includes('réputation') && lower.includes('stade'), 'the club panel labels are French')
  ok(facts.some(f => f.includes('É') || f.includes('É'.toLowerCase())), 'and accents survive the uppercase transform')
  const factClip = await page.evaluate(() => [...document.querySelectorAll('.detail-panel .fact-grid label')]
    .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent.trim()))
  ok(factClip.length === 0, `no club fact label is cut off${factClip.length ? ': ' + factClip.join(', ') : ''}`)

  await page.click('.action-bar >> text=Confirmer')
  // the placeholder is translated too, so a French probe cannot use the
  // English selector every other harness uses. It is matched on the name
  // rather than the whole string because French typography puts a
  // non-breaking space before the colon ("ex. : A. Martin"), which an
  // exact attribute selector typed with an ordinary space never finds.
  await page.getByPlaceholder(/A\. Martin/).fill('Le Gaffer')
  // the coaching philosophies come from game/tactics.ts, so this is French now
  // too - every other harness picks the same tile by its English name
  await page.click('.speech-tile >> text=Domination des avants')
  await page.click('.action-bar >> text=Confirmer')
  ok(await page.locator('text="Démarrer la carrière"').count() === 1, 'the last button of the wizard is French')
  await page.click('text="Démarrer la carrière"')
  await page.waitForSelector('.tut-box')
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')

  // ---- Home, the screen a manager sees every week --------------------------
  //
  // The dashboard is the densest thing in the game outside match day: four
  // half-width hub widgets and four half-width dash panels, all of them sized
  // for English words. "Transfer budget" becomes "Budget transferts" and
  // "confidence" becomes "confiance"; either can push a panel out of its row.
  const hub = await page.locator('.hub-widget label').allInnerTexts()
  say(`  hub widgets in French: ${hub.join(' | ')}`)
  ok(hub.some(h => h.toLowerCase().includes('forme')), 'the hub widgets are French')
  // the desk's rows (1.8.2): the league position is the season row now
  const desk = await page.locator('.desk-row .dr-l').allInnerTexts()
  say(`  desk rows in French: ${desk.join(' | ')}`)
  ok(desk.some(h => h.toLowerCase().includes('saison')), 'the desk rows are French')

  const dashHeads = await page.locator('.dash-head').allInnerTexts()
  say(`  dash panels in French: ${dashHeads.join(' | ')}`)
  ok(dashHeads.length > 2, `the dashboard rendered (${dashHeads.length} panels)`)
  ok(dashHeads.some(h => h.toLowerCase().includes('calendrier')), 'and its panel headings are French')

  const homeOverflow = await page.evaluate(() => {
    const w = document.documentElement.clientWidth
    const bad = []
    for (const el of document.querySelectorAll('.hub-widget span, .hub-widget label, .dash-head, .dash-line span, .dash-line b, .desk-row .dr-l, .desk-row .dr-t, .desk-sub')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0) continue
      // clipped by its own box, or hanging off the screen
      if (el.scrollWidth > el.clientWidth + 1 || r.right > w + 1) {
        bad.push((el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24))
      }
    }
    return { w, bad, docOver: document.documentElement.scrollWidth - w }
  })
  ok(homeOverflow.bad.length === 0, `nothing on the dashboard is cut off in French${homeOverflow.bad.length ? ': ' + homeOverflow.bad.slice(0, 5).join(', ') : ''}`)
  ok(homeOverflow.docOver <= 1, `and Home does not scroll sideways (${homeOverflow.docOver}px over)`)

  // no English left where a French sentence should be. Club, competition and
  // player names are data and stay as they are; these are the ones the screen
  // says for itself, and they are the ones that betray a missed extraction.
  const leftovers = await page.evaluate(() => {
    const words = ['Fixtures', 'Finances Balance', 'Wage room', 'confidence', 'Transfer budget', 'unread message', 'Season Objectives', 'Next match']
    const text = document.querySelector('.content')?.innerText ?? ''
    return words.filter(w => text.includes(w))
  })
  ok(leftovers.length === 0, `no English left on Home${leftovers.length ? ': ' + leftovers.join(', ') : ''}`)

  const labels = await page.locator('.bottom-nav .nlbl').allInnerTexts()
  say(`  bottom nav in French: ${labels.join(' | ')}`)
  ok(labels.some(l => l.startsWith('Accueil')), 'the nav rail is in French')

  // THE OVERFLOW CHECK. Six labels at 412px, and French is the longer language.
  const rail = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('.bottom-nav .nlbl')) {
      const r = el.getBoundingClientRect()
      out.push({ text: el.textContent.trim(), clipped: el.scrollWidth > el.clientWidth + 1, right: r.right, left: r.left })
    }
    return out
  })
  const clipped = rail.filter(r => r.clipped)
  ok(clipped.length === 0, `no nav label is cut off${clipped.length ? ': ' + clipped.map(c => c.text).join(', ') : ''}`)
  ok(rail.every(r => r.left >= -0.5 && r.right <= 412.5), 'and the rail stays inside the screen')

  // The submenu carries the longest text in the chrome - eleven destinations,
  // and "Infrastructures du club" against "Club Infrastructure". Opened by the
  // caret, not by position: the rail's labels are translated, so a title=
  // selector would be an English assumption hiding inside a French test.
  await page.locator('.bottom-nav button[data-group]').first().click()
  await page.waitForSelector('.submenu')
  // the menu slides in; measured mid-flight it reports left: -37 and fails a
  // check that has nothing to do with the language it is in
  await page.waitForTimeout(500)
  const items = await page.locator('.submenu-item').allInnerTexts()
  say(`  submenu in French: ${items.slice(0, 4).map(s => s.replace(/\s+/g, ' ').trim()).join(' | ')}`)
  ok(items.length > 5, `the submenu opened and is populated (${items.length} items)`)
  ok(items.some(i => i.includes('Infrastructures')), 'and its items are translated')
  const menuOverflow = await page.evaluate(() => {
    const el = document.querySelector('.submenu')
    const r = el.getBoundingClientRect()
    // a translated label that wraps is not a failure; one that leaves the
    // screen, or that gets clipped by its own row, is
    const clipped = [...document.querySelectorAll('.submenu-item')]
      .filter(i => i.scrollWidth > i.clientWidth + 1)
      .map(i => i.textContent.replace(/\s+/g, ' ').trim())
    return { w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), over: r.left < -0.5 || r.right > 412.5, clipped }
  })
  ok(!menuOverflow.over, `the submenu fits the screen in French (${menuOverflow.w}px wide, ${menuOverflow.left}..${menuOverflow.right})`)
  ok(menuOverflow.clipped.length === 0, `no submenu item is cut off${menuOverflow.clipped.length ? ': ' + menuOverflow.clipped.join(', ') : ''}`)

  // ---- the weekly loop: Team, then the treatment room ----------------------
  //
  // The squad tables are the tightest layout in the game: fixed colgroups down
  // to 26px, with headings that are already abbreviations in English. "Sél" for
  // "Pkd" and "CJ" for "YC" have to fit the same columns, and a heading that
  // wraps costs a row on every one of 42 players.
  await page.locator('.submenu-veil').click({ position: { x: 5, y: 5 } })
  await page.locator('.bottom-nav button[title="Équipe"]').click()
  await page.waitForSelector('.tab-bar')
  const tabs = await page.locator('.tab-bar button').allInnerTexts()
  say(`  squad tabs in French: ${tabs.join(' | ')}`)
  ok(tabs.some(x => x.toLowerCase().includes('composition')), 'the squad tabs are French')

  // the team sheet itself
  const sheetHeads = await page.locator('.section-title').allInnerTexts()
  ok(/xv de départ/i.test(sheetHeads.join(' ')), `the team sheet is French (${sheetHeads[0]?.replace(/\s+/g, ' ').trim()})`)

  // MEASURED AGAINST ENGLISH, NOT AGAINST ZERO.
  //
  // The first version of this asserted that no heading in the squad table
  // clips, and it went red on "Mor" - which clips in English too, in a 26px
  // column, and has done since the column was written. That is a real layout
  // bug and it is not this feature's, so an absolute assertion here would
  // either be permanently red or force an unrelated fix into a translation
  // commit. What this probe owns is the DIFFERENCE: a heading that the longer
  // language breaks and English does not.
  const squadHeadings = async () => {
    // General, second since Depth moved to the Team Report (round 4)
    await page.locator('.tab-bar button').nth(1).click()
    await page.waitForSelector('.dtable thead')
    await page.waitForTimeout(200)
    return page.evaluate(() => {
      const out = { clipped: [], text: [], over: document.documentElement.scrollWidth - document.documentElement.clientWidth }
      for (const th of document.querySelectorAll('.dtable thead th')) {
        const label = th.textContent.replace(/[▾▴]/g, '').trim()
        out.text.push(label)
        // width, not height: these headings are `white-space: nowrap`, so a
        // long one overflows its column rather than wrapping
        if (th.scrollWidth > th.clientWidth + 1) out.clipped.push(label)
      }
      return out
    })
  }
  const frCols = await squadHeadings()
  say(`  general columns (fr): ${frCols.text.join(' | ')}`)
  ok(frCols.over <= 1, `the squad table does not scroll sideways in French (${frCols.over}px over)`)

  // back to English on the same career, to see which of those clip anyway
  await page.evaluate(() => localStorage.setItem('rm-lang', 'en'))
  await page.reload()
  await page.waitForSelector('.bottom-nav', { timeout: 15000 })
  await page.click('.bottom-nav button[title="Team"]')
  await page.waitForSelector('.tab-bar')
  const enCols = await squadHeadings()
  say(`  general columns (en): ${enCols.text.join(' | ')}`)
  if (enCols.clipped.length) say(`  (already clipped in English, not this feature's: ${enCols.clipped.join(', ')})`)

  // same position, so compare by index rather than by label
  const newlyClipped = frCols.text
    .map((label, i) => ({ label, i }))
    .filter(({ label, i }) => frCols.clipped.includes(label) && !enCols.clipped.includes(enCols.text[i]))
    .map(({ label, i }) => `${label} (was ${enCols.text[i]})`)
  ok(newlyClipped.length === 0, `no column heading is broken by French that English fits${newlyClipped.length ? ': ' + newlyClipped.join(', ') : ''}`)
  ok(enCols.over <= 1, `and the English table is still clean too (${enCols.over}px over)`)

  // put it back for the rest of the run
  await page.evaluate(() => localStorage.setItem('rm-lang', 'fr'))
  await page.reload()
  await page.waitForSelector('.bottom-nav', { timeout: 15000 })

  // the treatment room, whose section subtitles are full sentences
  await page.locator('.bottom-nav button[data-group]').first().click()
  await page.waitForSelector('.submenu')
  await page.locator('.submenu-item', { hasText: 'Infirmerie' }).click()
  // the search box only shows with more than six men injured (1.8.2), so
  // wait for the physio line instead. The staff card by its own class: the
  // physio's report (1.9.13) is a card with a .meta line above the rest, so
  // "the first .meta on the page" stopped meaning the header.
  await page.waitForSelector('.card.med-staff')
  const physio = await page.locator('.card.med-staff').first().innerText()
  say(`  medical header: "${physio.replace(/\s+/g, ' ').trim().slice(0, 70)}"`)
  ok(/kiné|blessé|blessures|poste vacant/i.test(physio), 'the medical header is French')
  if (await page.locator('.inline-input').count())
    ok(await page.getAttribute('.inline-input', 'placeholder') === 'Chercher un joueur…', 'and so is the search placeholder')

  // ---- Tactics, whose words nearly all come from the engine's own tables ----
  //
  // Roles, presets, set-piece routines, bench splits, finisher briefs, the
  // opposition philosophy and the analyst's read all live in src/game/*.ts as
  // label tables. Those are the ones that silently stay English, because the
  // screen renders whatever the table holds and no screen-level sweep can see
  // it. So this walks the tabs and looks at what the tables produced.
  await page.click('.bottom-nav button[title="Tactique"]')
  await page.waitForSelector('.tab-bar')
  const tTabs = await page.locator('.tab-bar button').allInnerTexts()
  say(`  tactics tabs: ${tTabs.join(' | ')}`)
  ok(tTabs.some(x => /conquête/i.test(x)), 'the tactics tabs are French')

  // a role sheet: the names and descriptions come from game/roles.ts
  await page.locator('.form-chip').first().click()
  await page.waitForSelector('.modal .club-pick')
  const roleNames = await page.locator('.modal .club-pick .cname').allInnerTexts()
  say(`  role options: ${roleNames.join(' | ')}`)
  ok(roleNames.some(r => /naturel/i.test(r)), 'the role sheet is French')
  ok(!roleNames.some(r => /^(Scrummager|Mobile prop|Jackal|Playmaker)$/i.test(r)), 'and no role kept its English name')  // sentence case since 2.0.0
  await page.locator('.modal-veil').click({ position: { x: 5, y: 5 } }).catch(() => {})
  await page.waitForTimeout(300)

  // the set-piece routines, from game/playbook.ts
  await page.locator('.tab-bar button', { hasText: 'Conquête' }).click()
  await page.waitForSelector('.routine-grid')
  const routines = await page.locator('.routine-grid .speech-tile b').allInnerTexts()
  say(`  set-piece calls: ${routines.slice(0, 4).join(' | ')}`)
  ok(!routines.some(r => /^(Front ball|Middle jump|Hold and feed|Hard shove)$/i.test(r)), 'the set-piece playbook is French')  // sentence case since 2.0.0

  // the bench splits and finisher briefs, from game/bench.ts
  await page.locator('.tab-bar button', { hasText: 'Banc' }).click()
  await page.waitForSelector('.routine-grid')
  const splits = await page.locator('.routine-grid .speech-tile b').allInnerTexts()
  say(`  bench splits: ${splits.join(' | ')}`)
  ok(!splits.some(x => /^(Five and three|Six and two|Four and four)$/i.test(x)), 'the bench splits are French')  // sentence case since 2.0.0

  // the week's preparation, from game/analyst.ts
  await page.locator('.tab-bar button', { hasText: 'Prépa' }).click()
  await page.waitForTimeout(300)
  const prepChips = await page.locator('.preset-chip').allInnerTexts()
  say(`  prep options: ${prepChips.join(' | ')}`)
  ok(!prepChips.some(x => /Attacking shapes|Defensive drills|Conditioning|Recovery week/i.test(x)), 'the preparation options are French')  // sentence case since 2.0.0

  // the sliders and the opposition read, from game/tactics.ts and philosophy.ts
  await page.locator('.tab-bar button', { hasText: 'Plan de jeu' }).click()
  // the styles view first (1.8.2): drawn, named and explained in French
  await page.waitForSelector('[data-plan-sub="styles"]')
  {
    const styleText = await page.locator('.content').innerText()
    const eng = ['Attack Style', 'Defence Style', 'Kick and chase', 'Choke tackle', 'Strong against', 'Your XV']  // sentence case since 2.0.0
      .filter(w => styleText.includes(w))
    ok(eng.length === 0, `the attack and defence styles are French${eng.length ? ': ' + eng.join(', ') : ''}`)
  }
  await page.click('[data-plan-sub="tune"]')
  await page.waitForSelector('.slider-row')
  const sliderText = await page.locator('.slider-row').first().innerText()
  say(`  first dial: "${sliderText.replace(/\s+/g, ' ').trim().slice(0, 90)}"`)
  ok(!/Forwards \/ pick-and-go|Expansive \/ wide/i.test(sliderText), 'the dials are French')
  const planText = await page.locator('.content').innerText()
  // sentence case since 2.0.0: the English plan names matched without case
  const engleft = ['All-out attack', 'Shut up shop', 'Keep it tight', 'Kick the corners', 'With the ball', 'Without the ball']
    .filter(w => planText.toLowerCase().includes(w.toLowerCase()))
  ok(engleft.length === 0, `no English game plan left${engleft.length ? ': ' + engleft.join(', ') : ''}`)

  // ---- the day room and match day, the two longest screens in the game -----
  //
  // Between them they hold the week's bulletin, the whole pre-match briefing,
  // the tunnel, the touchline and full time. Almost none of it is a label: it is
  // sentences the screen builds at render out of the assistant, the analyst, the
  // table and the referee, which is exactly the kind of text that stays English
  // without anybody noticing. So the walk goes all the way to a final whistle.
  //
  // The match COMMENTARY is English on purpose - it is written into the report
  // the save keeps (docs/i18n.md) - so nothing here reads the ticker.
  const walkTo = async (stop, max = 40) => {
    for (let i = 0; i < max; i++) {
      if (await page.locator(stop).count()) return true
      if (await page.locator('.wire-body').count()) {
        // Continue handed us the morning's paper: read to the end of the queue
        await page.locator('.btn-row .btn.gold').last().click().catch(() => {})
      } else if (await page.locator('.continue-btn').count()) {
        await page.locator('.continue-btn').click().catch(() => {})
      } else break
      await page.waitForTimeout(220)
    }
    return (await page.locator(stop).count()) > 0
  }

  ok(await walkTo('.day-head'), 'Continue reaches a day bulletin')
  if (await page.locator('.day-head').count()) {
    const head = (await page.locator('.day-head').innerText()).replace(/\s+/g, ' ')
    say(`  day room: "${head.slice(0, 80)}"`)
    ok(/Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi/i.test(head), 'the day is named in French')
    ok(/semaine/i.test(head), 'and so is the week line')  // the head is uppercased by CSS
    const dayText = await page.locator('.content, .day-head').first().innerText().catch(() => '')
    const dayEng = ['The review', 'The morning papers', 'On the wire', 'Treatment room', 'The market',  // sentence case since 2.0.0
      'The boardroom', 'The training ground', 'Tomorrow', 'Continue']
      // whole words: the French Continue is "Continuer", which contains it
      .filter(w => new RegExp(`\\b${w}\\b`).test(dayText))
    ok(dayEng.length === 0, `no English left in the day room${dayEng.length ? ': ' + dayEng.join(', ') : ''}`)
    const next = await page.locator('.day-next').innerText().catch(() => '')
    ok(/Continuer/.test(next), `and its own Continue is French ("${next.trim()}")`)
  }

  ok(await walkTo('.mday-head', 60), 'and the week walks on to a match')
  if (await page.locator('.mday-head').count()) {
    const mTabs = await page.locator('.tab-bar button').allInnerTexts()
    say(`  match-day tabs: ${mTabs.join(' | ')}`)
    ok(mTabs.some(x => /Équipe/i.test(x)) && mTabs.some(x => /Causerie/i.test(x)) && mTabs.some(x => /Avant-match/i.test(x)),
      'the match-day tabs are French')
    const kickBtn = await page.locator('.continue-btn').innerText().catch(() => '')
    ok(/Coup d'envoi/i.test(kickBtn), `the kick-off button is French ("${kickBtn.trim()}")`)

    // the briefing tab is the sentence-heavy one: stakes, referee, opposition,
    // the assistant's plan, all of them assembled rather than looked up
    // 'Avant-match', not 'Briefing': the tab was an untranslated anglicism
    // until the v1.1.1 French pass, and this selector only ever matched
    // BECAUSE of that bug - the fix renamed the tab and broke the click
    // (suite3, 26 Aug). Selecting the French word also makes this line an
    // assertion of its own.
    await page.locator('.tab-bar button', { hasText: 'Avant-match' }).click()
    await page.waitForTimeout(400)
    const brief = await page.locator('main.content').innerText()
    const briefEng = ['The stakes', 'The Whistle', 'The finishers', 'Head to Head', "Assistant's game plan",  // sentence case since 2.0.0
      'The opposite number', 'Danger man', 'The book on them', 'Partnerships', 'has the appointment']  // sentence case since 2.0.0
      .filter(w => brief.includes(w))
    ok(briefEng.length === 0, `no English left in the briefing${briefEng.length ? ': ' + briefEng.join(', ') : ''}`)
    ok(/Face à face|Mêlée|Touche/i.test(brief), 'and the head-to-head bars are French')

    // down the tunnel: the dressing room, then whatever the ready check says
    await page.locator('.continue-btn').click()
    await page.waitForTimeout(500)
    if (await page.locator('.talk-modal').count()) {
      const tiles = await page.locator('.talk-modal .speech-tile b').allInnerTexts()
      say(`  dressing room: ${tiles.join(' | ')}`)
      ok(!tiles.some(x => /Calm the nerves|Light the fuse|Nobody rates us|I expect a win/i.test(x)),
        'the team talk is French')
      await page.locator('.talk-modal .btn.ghost.block').click()
      await page.waitForTimeout(500)
    }
    if (await page.locator('.modal .btn.gold').count() && !(await page.locator('.live-wrap').count())) {
      const ready = await page.locator('.modal').innerText()
      ok(!/Are you ready for the game\?|Not yet|Take the field/i.test(ready), 'the ready check is French')  // sentence case since 2.0.0
      await page.locator('.modal .btn.gold').click()
      await page.waitForTimeout(600)
    }

    ok(await page.locator('.live-wrap').count() > 0, 'and the match starts')
    if (await page.locator('.live-wrap').count()) {
      // the controls are icons since 1.8.0: what is read is what a screen
      // reader says for each
      const caps = await page.locator('.speed-controls .btn').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label') ?? ''))
      say(`  touchline controls: ${caps.join(' | ')}`)
      // 'Pause' is not on the list: it is the same word in both languages, so it
      // is no evidence either way
      ok(caps.every(Boolean) && !caps.some(x => /^(Resume|Skip)$|^Match-day squad|^Match settings/i.test(x)), 'the touchline controls are French')
      const l10 = await page.locator('.l10-label').innerText().catch(() => '')
      ok(!/PENALTIES/i.test(l10), `and the possession strip is French ("${l10}")`)

      // THE COMMENTARY. Eighty minutes of it is the most-read prose in the game
      // and it was English for every reader until it was keyed, so a live line
      // is read off the screen and checked rather than taken on trust. The
      // words below are ones no French commentary line contains and several
      // English ones do; the stored English behind the event is untouched and
      // deliberately so, which is exactly why looking at the SCREEN is the only
      // check worth making here.
      const commEng = /\b(TRY!|Kick-off!|Half-time|Full-time|Yellow card|RED CARD|comes on|Drop goal!|the crowd|penalty)\b/i
      //
      // WATCH, DO NOT TOUCH. The first version of this clicked the first
      // touchline button when no line had appeared yet, to hurry the match
      // along. That button is Pause. On a slow run it toggled the match to a
      // stop, so no commentary ever arrived, the match never reached full time
      // and the click after it timed out - three failures downstream of one
      // impatient line, and it passed when run alone because the commentary
      // usually beat it. The match plays itself; this waits.
      let commSeen = ''
      for (let i = 0; i < 20 && !commSeen; i++) {
        const lines = await page.locator('.tick-event .txt, .now-line .txt').allInnerTexts().catch(() => [])
        commSeen = lines.filter(Boolean).join(' \u00b7 ')
        if (!commSeen) await page.waitForTimeout(400)
      }
      say(`  commentary: "${commSeen.slice(0, 120)}${commSeen.length > 120 ? '...' : ''}"`)
      ok(commSeen.length > 0, 'the commentary is on screen')
      ok(!commEng.test(commSeen), `the commentary is French${commEng.test(commSeen) ? ` - found "${(commSeen.match(commEng) ?? [''])[0]}"` : ''}`)

      // to full time: Skip, and press through half-time and the hour
      // full time is the way on to the results: the stamp went on 17 Dec
      for (let i = 0; i < 60 && !(await page.locator('.ft-continue').count()); i++) {
        // the injury-wait sheet (1.9.1) holds the match until it is answered
        await answerSheet(page)
        const skip = page.locator('.speed-controls [data-ctl=skip]')
        if (await skip.count()) await skip.first().click({ timeout: 3000 }).catch(() => {})
        else if (await page.locator('.panel-area .btn.gold').count()) {
          await page.locator('.panel-area .btn.gold').first().click({ timeout: 3000 }).catch(() => {})
        }
        await page.waitForTimeout(700)
      }
      ok(await page.locator('.ft-continue').count() > 0, 'the match reaches full time')
      // the full-time report, in French (the victory/defeat stamp went on 17 Dec)
      if (await page.locator('.ft-continue').count()) {
        const report = await page.locator('.panel-area').innerText()
        const ftEng = ["Coach's verdict", 'The unit battles', 'Star player', 'Match Stats',  // sentence case since 2.0.0
          'Continue to results', 'Player ratings', 'The two fixes', 'The fix']  // sentence case since 2.0.0
          .filter(w => report.includes(w))
        ok(ftEng.length === 0, `no English left in the full-time report${ftEng.length ? ': ' + ftEng.join(', ') : ''}`)
      }
    }
  }

  // ---- About & legal, which is the page a store reviewer opens -----------
  //
  // It carries the unofficial statement, the privacy line and the contact
  // address - the three sentences that have to be right in every language the
  // listing claims, because a French listing with an English legal page is a
  // French listing that has not been translated.
  {
    // out of the match first: full time is a panel with no navigation on it, so
    // the way back to the rest of the game is the button that leaves
    for (let i = 0; i < 6 && !(await page.locator('.bottom-nav').count()); i++) {
      const out = page.locator('.btn.gold.block')
      if (await out.count()) await out.last().click().catch(() => {})
      await page.waitForTimeout(700)
    }
    ok(await page.locator('.bottom-nav').count() > 0, 'the match hands back to the rest of the game')
    await page.locator('.bottom-nav button[data-group]').first().click()
    await page.waitForSelector('.submenu')
    await page.waitForTimeout(500)
    const about = page.locator('.submenu-item', { hasText: 'propos' })
    ok(await about.count() === 1, 'the About page has a French door in the Manager menu')
    if (await about.count()) {
      await about.click()
      await page.waitForTimeout(500)
      const text = await page.locator('main.content').innerText()
      say(`  about: "${text.replace(/\s+/g, ' ').slice(0, 80)}"`)
      ok(/non officiel/i.test(text), 'the unofficial statement is in French')
      ok(/collecte rien/i.test(text), 'and so is the line about what the game collects')
      const eng = ['Unofficial, and independent', 'Your data', 'Read the privacy policy', 'Say something', 'This build']
        .filter(w => text.includes(w))
      ok(eng.length === 0, `no English left on the legal page${eng.length ? ': ' + eng.join(', ') : ''}`)
    }
  }

  ok(errs.length === 0, `no console errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) {
  say('PROBE THREW: ' + (e?.message ?? e))
  fails++
  await page.screenshot({ path: '/tmp/langprobe-fail.png' }).catch(() => {})
} finally {
  await browser.close().catch(() => {})
  server.stop()
}

say(fails ? `\nLANG PROBE FAILED (${fails})` : '\nLANG PROBE PASSED: the switch is where it was asked for, it works, and French still fits')
done(fails)
