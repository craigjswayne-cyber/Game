// A CARDS QUESTION IS ABOUT ONE MAN'S OWN CARDS, IN THE LAST MATCH (QA audit
// MAJ-1, 16 Dec 2026).
//
// The UX run was asked "Henry Pollock in the book again: 3 cards in one
// afternoon" in week 6, about a week 3 friendly in which Pollock had one of
// the side's three yellows, and the same question came back the next week
// under another outlet. This builds that week and the cases around it, asks
// the press room many times on different dice (media.ts generatePress), and
// holds every cards question that comes out to the facts:
//
//   A  the QA case: three yellows for three men in a friendly three weeks
//      back, nothing since: no cards question at all
//   B  this week's league match, one man carded twice and another once:
//      "in the book again" names the man with two, and says two
//   C  this week, three men carded once each: the team's three, and nobody is
//      "in the book again"
//   D  last week's match, already asked about: not asked again
//   E  the outlet of a question about a match is the same in any week
//
// Run: npx vite-node scripts/presscardsprobe.ts
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { generatePress } from '../src/game/media'
import { mulberry32 } from '../src/game/rng'
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import type { GameState, MatchEvent, PressItem } from '../src/game/model'
import { ok, done } from './lib/probe'

setRelease2(RELEASE2_PRESETS.step3)
const base = newGame('northampton', 'Probe', 5151)
while (base.week < 6) processWeekAndAdvance(base)
const club = base.userClubId
const mine = base.fixtures.filter(f => f.homeId === club || f.awayId === club)
const xv = base.clubs[club].players.slice(0, 3).map(id => base.players[id])
const card = (p: { id: number; name: string }, min: number, type: 'YC' | 'RC' = 'YC'): MatchEvent =>
  ({ min, type, teamId: club, playerId: p.id, playerName: p.name, text: '' } as MatchEvent)

function ask(setup: (g: GameState) => void, trials = 120): PressItem[] {
  const out: PressItem[] = []
  for (let s = 0; s < trials; s++) {
    const g = structuredClone(base)
    for (const f of g.fixtures) if (f.homeId === club || f.awayId === club) f.events = []
    g.press = []
    // a different world's dice each time: the chance of a question the old
    // room never drew comes off the world and the week, not the stream
    g.seed = 7000 + s
    // the press room sits in the week the match was played (season.ts runs
    // generatePress after the week's matches)
    g.week = thisWeek.week
    setup(g)
    generatePress(g, mulberry32(1000 + s))
    out.push(...g.press.filter(p => p.id !== 1 && (p.qk ?? '').startsWith('press.cardsQ')))
  }
  return out
}
const fxOf = (g: GameState, pred: (f: GameState['fixtures'][number]) => boolean) =>
  g.fixtures.find(f => (f.homeId === club || f.awayId === club) && f.played && pred(f))

const thisWeek = mine.filter(f => f.played && f.compId !== 'fr').sort((x, y) => y.week - x.week)[0]
// A: the QA case
const friendly = mine.filter(f => f.compId === 'fr' && f.played).sort((x, y) => y.week - x.week)[0]
ok(!!friendly, `a played friendly to card (week ${friendly?.week})`)
const a = ask(g => { g.week = base.week; const f = fxOf(g, x => x.id === friendly!.id)!; f.events = [card(xv[0], 11), card(xv[1], 59), card(xv[2], 78)] })
ok(a.length === 0, `A: three men's yellows in a friendly three weeks back are not asked about (${a.length} questions)`)

// B, C: this week's competitive match
ok(!!thisWeek, `a played competitive match to card (week ${thisWeek?.week})`)
const b = ask(g => { const f = fxOf(g, x => x.id === thisWeek.id)!; f.events = [card(xv[0], 20), card(xv[1], 40), card(xv[0], 70)] })
ok(b.length > 0, `B: a man carded twice is asked about (${b.length} questions in 120 rooms)`)
ok(b.every(q => q.qk !== 'press.cardsQ2' || (q.playerId === xv[0].id && q.qv?.n === 2)), 'B: "in the book again" names the man carded twice, with his own two')
ok(b.every(q => q.qv?.fx === thisWeek.id), 'B: every question carries the match it is about')
ok(b.some(q => q.qk === 'press.cardsQ2'), 'B: and "in the book again" is the question asked')
const c = ask(g => { const f = fxOf(g, x => x.id === thisWeek.id)!; f.events = [card(xv[0], 20), card(xv[1], 40), card(xv[2], 70)] })
ok(c.length > 0, `C: three men carded once each is asked about (${c.length})`)
ok(c.every(q => q.qk !== 'press.cardsQ2'), 'C: nobody is "in the book again" for a single card')
ok(c.every(q => q.qv?.n === 3), 'C: the count is the side\'s three')
ok(c.every(q => q.qk !== 'press.cardsQ1' || [xv[0].id, xv[1].id, xv[2].id].includes(q.playerId!)), 'C: the man named "among them" was carded in that match')

// D: asked already
const d = ask(g => {
  const f = fxOf(g, x => x.id === thisWeek.id)!
  f.events = [card(xv[0], 20), card(xv[0], 70)]
  g.press.push({ id: 1, week: g.week - 1, season: g.season, outlet: 'The Sunday Scrum', question: '', qk: 'press.cardsQ2', qv: { fx: f.id, n: 2 }, playerId: xv[0].id, options: [], answered: true } as unknown as PressItem)
})
ok(d.length === 0, `D: a match already asked about is not asked about again (${d.length})`)

// E: the same match, asked in two different weeks, wears one masthead
const outletIn = (week: number) => {
  for (let s = 0; s < 200; s++) {
    const g = structuredClone(base)
    for (const f of g.fixtures) if (f.homeId === club || f.awayId === club) f.events = []
    g.press = []
    g.seed = 9000 + s
    const f = fxOf(g, x => x.id === thisWeek.id)!
    f.events = [card(xv[0], 20), card(xv[0], 70)]
    g.week = week
    f.week = week - 1
    generatePress(g, mulberry32(5000 + s))
    const q = g.press.find(p => p.qk === 'press.cardsQ2')
    if (q) return q.outlet
  }
  return null
}
const o1 = outletIn(thisWeek.week + 1), o2 = outletIn(thisWeek.week + 2)
ok(o1 != null && o1 === o2, `E: the question about one match keeps its outlet from week to week (${o1} / ${o2})`)
done('PRESS CARDS', 'a cards question counts the named man\'s own cards, in the club\'s last competitive match, once')
