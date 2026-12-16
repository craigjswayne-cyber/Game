// THE WORDS AROUND THE MATCHES, HARVESTED AND CHECKED AGAINST THE FACTS
// (QA audit 16 Dec 2026, TEXT area: MAJ-1, MAJ-2, N2, N3).
//
// Plays careers on the step 3 switches with every match of the manager's own
// watched (written line by line, as the match screen writes it), and keeps
// what a player reads: the commentary, the match report, the press room and
// the analyst's Friday read. Then holds the words to what happened:
//
//   MAJ-1  a press question that names a player with a card count: the count
//          is that player's own, in the match it names, and a competitive
//          match of the last fortnight
//   MAJ-2  the match report's opening line is true of the score path (who
//          led when, the biggest deficit, the late swing)
//   N2     the sky's lines: "cleared" only after rain was described, and the
//          heavens do not open twice without a clearing between
//   N3     how often the same line comes back: try lines across a career, the
//          lines of one match heard again in the next, the Friday read word
//          for word two weeks running
//
//   npx vite-node scripts/textharvest.ts [label] [careers] [weeks]
// Writes /tmp/textharvest-<label>.json and prints the counts.
import { writeFileSync } from 'node:fs'
import { newGame } from '../src/game/newgame'
import { processWeekAndAdvance, matchRng, userMatchThisWeek } from '../src/game/season'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { analystRead, analystClaim } from '../src/game/analyst'
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import { tIn, setLang } from '../src/game/i18n'
import type { GameState, MatchEvent } from '../src/game/model'

setRelease2(RELEASE2_PRESETS.step3)
// extra switches for a comparison run, e.g. TEXT_R2='{"commText":false}'
if (process.env.TEXT_R2) setRelease2(JSON.parse(process.env.TEXT_R2))
try { setLang('en') } catch { /* default */ }
const label = process.argv[2] ?? 'run'
const nCareers = Number(process.argv[3] ?? 3)
const nWeeks = Number(process.argv[4] ?? 40)
const CLUBS: [string, number][] = [['northampton', 7101], ['leicester', 7102], ['bath', 7103], ['exeter', 7104], ['sale', 7105], ['gloucester', 7106]]

type Match = { career: string; season: number; week: number; fxId: number; comp: string; home: string; away: string; us: string; weather?: string; hs: number; as: number;
  ev: { min: number; type: string; team: string; k?: string; w?: string; text: string; hs: number; as: number; pid?: number }[]; report?: { opener: string; text: string } }
type Press = { career: string; season: number; week: number; qk?: string; qv?: Record<string, unknown>; q: string; outlet: string; playerId?: number; id: number }
type Read = { career: string; season: number; week: number; opp: string; text: string }
const matches: Match[] = [], press: Press[] = [], reads: Read[] = []
const cards: Record<string, { id: number; season: number; week: number; comp: string; home: string; away: string; cards: { team: string; pid?: number; min: number }[] }[]> = {}

for (const [club, seed] of CLUBS.slice(0, nCareers)) {
  const g: GameState = newGame(club, 'Harvest', seed)
  const seenPress = new Set<number>()
  const seenFx = new Set<number>()
  for (let w = 0; w < nWeeks; w++) {
    const fx = userMatchThisWeek(g)
    if (fx && (fx.homeId === g.userClubId || fx.awayId === g.userClubId)) {
      const opp = fx.homeId === g.userClubId ? fx.awayId : fx.homeId
      const read = analystRead(g, opp)
      if (read) reads.push({ career: club, season: g.season, week: g.week, opp, text: analystClaim(read) })
      const ctx = beginMatch(g, fx, matchRng(g), true, g.userClubId)
      ctx.assistantSubs = true
      playHalf(g, ctx); playHalf(g, ctx)
      const newsBefore = new Set<number>()
      const rep = [...g.news].reverse().find(n => n.k === 'news.matchReport' && n.season === g.season && n.week === g.week)
      let report: Match['report']
      if (rep?.v) {
        const lines = JSON.parse(String((rep.v as Record<string, unknown>).lines_ll)) as { k: string }[]
        report = { opener: lines[0].k, text: tIn('en', lines[0].k, lines[0] as unknown as Record<string, string>) }
      }
      void newsBefore
      matches.push({
        career: club, season: g.season, week: g.week, fxId: fx.id, comp: fx.compId, home: fx.homeId, away: fx.awayId, us: g.userClubId,
        weather: fx.weather, hs: ctx.home.score, as: ctx.away.score,
        ev: (ctx.events as MatchEvent[]).map(e => ({
          min: e.min, type: e.type, team: e.teamId, k: e.k, text: e.text, hs: e.homeScore ?? 0, as: e.awayScore ?? 0, pid: e.playerId,
          // the wording: the key and any fragment it carries ({miss_k}, {ask_k})
          w: e.k ? [e.k, ...Object.entries(e.v ?? {}).filter(([n, x]) => n.endsWith('_k') && typeof x === 'string' && String(x).startsWith('comm.')).map(([, x]) => x)].join('+') : undefined,
        })),
        report,
      })
    }
    processWeekAndAdvance(g)
    for (const p of g.press) {
      if (seenPress.has(p.id)) continue
      seenPress.add(p.id)
      press.push({ career: club, season: p.season, week: p.week, qk: p.qk, qv: p.qv as Record<string, unknown>, q: p.qk ? tIn('en', p.qk, p.qv) : p.question, outlet: p.outlet, playerId: p.playerId, id: p.id })
    }
    // every watched match's cards, kept as the weeks go (a season's fixtures
    // are archived at the rollover), for the press checks
    for (const f of g.fixtures) {
      if (!f.played || !f.events?.length || seenFx.has(f.id)) continue
      seenFx.add(f.id)
      ;(cards[club] ??= []).push({
        id: f.id, season: g.season, week: f.week, comp: f.compId, home: f.homeId, away: f.awayId,
        cards: f.events.filter(e => e.type === 'YC' || e.type === 'RC').map(e => ({ team: e.teamId, pid: e.playerId, min: e.min })),
      })
    }
  }
}
writeFileSync(`/tmp/textharvest-${label}.json`, JSON.stringify({ matches, press, reads, cards }, null, 0))
console.log(`harvested ${matches.length} matches, ${press.length} press questions, ${reads.length} Friday reads -> /tmp/textharvest-${label}.json`)
