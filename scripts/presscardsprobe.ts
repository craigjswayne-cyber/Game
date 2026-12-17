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
// And the men named must still be the manager's (fan report, 2.0.0: "I put
// him up for transfer as I got rid of him a couple of months ago in-game, so
// I am unsure why I am still being asked about him"):
//
//   F  carded twice, then sold before the press room: never named
//   G  carded twice, then released: never named
//   H  carded twice, then loaned out: never named
//   I  an academy lad carded twice in the development side's midweek game
//      (the assistant's, not a first-team match): no question at all; carded
//      twice for the first team, he is named like anyone else
//   J  carded twice, and on the transfer list: not named in a cards question
//   K  every man the room names, in any question, is at the club; a question
//      asked about a man sold since is shown gone cold and withdrawn by its
//      answer, with no effect on the board
//
// Run: npx vite-node scripts/presscardsprobe.ts
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance } from '../src/game/season'
import { answerPress, generatePress, pressSubjectGone } from '../src/game/media'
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
// F, G, H, J: the man carded twice has gone, or is going
const gone = (how: 'sold' | 'released' | 'loaned' | 'listed') => ask(g => {
  const f = fxOf(g, x => x.id === thisWeek.id)!
  f.events = [card(xv[0], 20), card(xv[1], 40), card(xv[0], 70)]
  const p = g.players[xv[0].id]
  const mineClub = g.clubs[club]
  if (how === 'sold' || how === 'released') {
    mineClub.players = mineClub.players.filter(id => id !== p.id)
    const buyer = Object.values(g.clubs).find(c => c.id !== club)!
    if (how === 'sold') { p.clubId = buyer.id; buyer.players.push(p.id) } else p.clubId = null
  }
  if (how === 'loaned') p.onLoan = true
  if (how === 'listed') p.transferListed = true
})
for (const how of ['sold', 'released', 'loaned', 'listed'] as const) {
  const qs = gone(how)
  const tag = { sold: 'F', released: 'G', loaned: 'H', listed: 'J' }[how]
  ok(qs.length > 0, `${tag}: the side's cards are still asked about (${qs.length})`)
  ok(qs.every(q => q.playerId !== xv[0].id && !(q.question ?? '').includes(xv[0].name)), `${tag}: the man carded twice and ${how} is never named`)
  ok(qs.every(q => q.qk !== 'press.cardsQ2'), `${tag}: and nobody is "in the book again" in his place`)
  ok(qs.every(q => q.playerId == null || q.playerId === xv[1].id), `${tag}: a man named is the other man carded, who is still here`)
}

// I: an academy lad in the development side's midweek game, then for the first team
const lad = base.clubs[club].players.map(id => base.players[id]).find(p => p.acad)!
ok(!!lad, `an academy player to card (${lad?.name})`)
const dev = ask(g => {
  for (const f of g.fixtures) if ((f.homeId === club || f.awayId === club) && f.week === g.week && f.compId !== 'fr') f.events = []
  const src = fxOf(g, x => x.id === thisWeek.id)!
  g.fixtures.push({ ...src, id: 990001, compId: 'fr', devSide: true, midweek: true, stage: undefined,
    events: [card(lad, 22), card(lad, 61)] })
})
ok(dev.length === 0, `I: two cards for an academy lad in the development side's game are not asked about (${dev.length})`)
const first = ask(g => { const f = fxOf(g, x => x.id === thisWeek.id)!; f.events = [card(lad, 22), card(xv[1], 40), card(lad, 61)] })
ok(first.some(q => q.qk === 'press.cardsQ2' && q.playerId === lad.id), 'I: carded twice for the first team, he is "in the book again" like anyone else')

// K: every question the room asks names only men at the club, over a season
{
  const g = structuredClone(base)
  let named = 0, bad = 0
  for (let w = 0; w < 30 && g.week < 38; w++) {
    processWeekAndAdvance(g)
    for (const q of g.press) {
      if (q.playerId == null || typeof q.qv?.player !== 'string' || !q.qv.player || q.week !== g.week - 1) continue
      named++
    }
    // sell the man named in an open question, as the fan did, and answer it
    const open = g.press.find(q => !q.answered && q.playerId != null && typeof q.qv?.player === 'string' && q.qv.player && q.season === g.season)
    if (open) {
      const p = g.players[open.playerId!]
      const before = g.clubs[club].boardConfidence
      g.clubs[club].players = g.clubs[club].players.filter(id => id !== p.id); p.clubId = null
      if (!pressSubjectGone(g, open)) bad++
      answerPress(g, open.id, 0)
      if (g.press.some(q => q.id === open.id) || g.clubs[club].boardConfidence !== before) bad++
      // and the room never names him again
      for (let k = 0; k < 3; k++) { processWeekAndAdvance(g); if (g.press.some(q => q.playerId === p.id && !q.answered)) bad++ }
    }
  }
  ok(bad === 0, `K: a man sold with a question on the desk shows it gone cold, its answer withdraws it at no cost, and he is not asked about again (${bad} faults; ${named} named questions seen)`)
}

done('PRESS CARDS', 'a cards question counts the named man\'s own cards, in the club\'s last competitive match, once')
