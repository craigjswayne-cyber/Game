// Probe: MOVE PACKS (2.0, owner 6 Dec 2026, src/game/movepacks.ts).
//
// "Offer packs of different moves so you can upgrade", earned in play and
// never sold. This holds the road from a pack's rule to its moves being run
// in a match, end to end, with the MOVE_PACKS flag off and on:
//
//   1. FLAG OFF: nothing happens. No record is made, a pack move in a slot is
//      no call, and the Playbook's list is the library as it was.
//   2. THE RULES: a pack starts locked, opens the week its rule is met, opens
//      once, and stays open when the coach goes. Every kind of rule reads the
//      career (a coach's badge, a season's style, a trophy, a Test job).
//   3. IN THE MATCH: an earned move in the playbook is called, drilled and
//      named by the commentary, and its clip has a track to play. AI clubs
//      never call or drill a pack move.
//   4. THE SAVE: the record survives a save and load, and a damaged one is
//      mended.
//   5. EVERY LANGUAGE: each pack and each of its moves in all six.
//
// Run: npx vite-node scripts/packsprobe.ts
import { readFileSync } from 'node:fs'
import { newGame } from '../src/game/newgame'
import { beginMatch, playHalf } from '../src/game/matchEngine'
import { mulberry32 } from '../src/game/rng'
import { MOVES, MOVE_BY_ID, PACK_MOVES, callsOf, drillMovesWeek, drilledOf, movesFor } from '../src/game/moves'
import { playbookOf } from '../src/game/playbook'
import {
  MOVE_PACKS, migrateMovePacks, movePacksOn, notePackSeason, packEarned, packsWeek, ruleMet, ruleText, setMovePacksFlag, unseenPacks,
} from '../src/game/movepacks'
import { migrate } from '../src/game/save'
import { TRACKS } from '../src/ui/clipPlays'
import { planFor } from '../src/ui/MovePreview'
import type { GameState } from '../src/game/model'
import { ok, done } from './lib/probe'

const PACK = MOVE_PACKS[0]
const ids = PACK_MOVES.map(m => m.id)
const fresh = (seed = 4100): GameState => newGame('leicester', 'Packs', seed)

// ------------------------------------------------------------------ 1
setMovePacksFlag(false)
{
  const g = fresh()
  ok(!movePacksOn(), 'the flag is off by default')
  g.staff.attack = 3
  g.clubs[g.userClubId].tactic.moveMain = 'mv_skip'
  ok(packsWeek(g).length === 0 && g.movePacks === undefined, 'flag off: no pack is earned and no record is made')
  ok(callsOf(g, g.clubs[g.userClubId]).main === undefined, 'flag off: a pack move in a slot is no call')
  ok(movesFor(g) === MOVES, 'flag off: the Playbook lists the library as it was')
  ok(ids.every(id => !MOVES.some(m => m.id === id)) && ids.every(id => !!MOVE_BY_ID[id]),
    'pack moves are kept out of the library and known by id')
}

// ------------------------------------------------------------------ 2
setMovePacksFlag(true)
{
  const g = fresh()
  g.staff.attack = 1
  ok(packsWeek(g).length === 0 && !packEarned(g, PACK.id), 'flag on: the pack starts locked')
  ok(!!g.movePacks?.packs[PACK.id]?.rule, 'its rule is recorded with the career')
  g.clubs[g.userClubId].tactic.moveMain = 'mv_skip'
  ok(callsOf(g, g.clubs[g.userClubId]).main === undefined, 'a locked pack move is not called')
  ok(ruleText(PACK.rule).length > 10, `the rule reads in plain words ("${ruleText(PACK.rule)}")`)
  g.staff.attack = 3
  const got = packsWeek(g)
  ok(got.length === 1 && got[0] === PACK.id && packEarned(g, PACK.id), 'a gold-badge attack coach earns it')
  ok(unseenPacks(g).length === 1, 'and the Playbook has a moment to show')
  ok(packsWeek(g).length === 0, 'it is earned once')
  g.staff.attack = 0
  packsWeek(g)
  ok(packEarned(g, PACK.id), 'and kept when the coach goes')
  ok(callsOf(g, g.clubs[g.userClubId]).main === 'mv_skip', 'an earned pack move is called')
  ok(ids.every(id => movesFor(g).some(m => m.id === id)), 'and its moves join the Playbook')

  // every kind of rule reads the career
  const h = fresh(4101)
  ok(!ruleMet(h, { kind: 'style', atk: 'width', seasons: 1 }), 'style rule: unmet with no season finished')
  h.clubs[h.userClubId].tactic.atkStyle = 'width'
  notePackSeason(h)
  ok(ruleMet(h, { kind: 'style', atk: 'width', seasons: 1 }) && !ruleMet(h, { kind: 'style', atk: 'width', seasons: 2 }),
    'style rule: one season finished playing Width counts once')
  ok(!ruleMet(h, { kind: 'trophy' }), 'trophy rule: unmet with none won')
  const anyComp = Object.keys(h.comps)[0]
  h.mgr.trophies.push({ compId: anyComp, season: 0, clubId: h.userClubId })
  ok(ruleMet(h, { kind: 'trophy' }), 'trophy rule: met by a trophy')
  ok(!ruleMet(h, { kind: 'test' }), 'Test rule: unmet without a national job')
  h.natConfidence = 60
  ok(ruleMet(h, { kind: 'test' }), 'Test rule: met in a national job')
  ok(ruleMet(h, { kind: 'any', of: [{ kind: 'test' }, { kind: 'coach', role: 'defence', level: 3 }] })
    && !ruleMet(h, { kind: 'all', of: [{ kind: 'test' }, { kind: 'trophy', count: 5 }] }), 'rules nest with any and all')
}

// ------------------------------------------------------------------ 3
{
  let named = 0
  for (let seed = 1; seed <= 8 && !named; seed++) {
    const g = fresh(4200 + seed)
    g.staff.attack = 3
    packsWeek(g)
    const club = g.clubs[g.userClubId]
    club.tactic.moveMain = 'mv_skip'
    club.tactic.moveAlt = 'mv_dummyswitch'
    const pb = playbookOf(club)
    for (const id of ids) pb.drilled[id] = 92
    const fx = g.fixtures.find(f => (f.homeId === g.userClubId || f.awayId === g.userClubId) && g.clubs[f.homeId] && g.clubs[f.awayId])!
    const ctx = beginMatch(g, fx, mulberry32(77 + seed), true)
    playHalf(g, ctx); playHalf(g, ctx)
    const txt = JSON.stringify(ctx.events)
    if (txt.includes('moves.say.mv_skip') || txt.includes('moves.say.mv_dummyswitch')) named++
  }
  ok(named > 0, 'in a match the commentary names an earned pack move')

  const g = fresh(4300)
  g.staff.attack = 3
  packsWeek(g)
  const club = g.clubs[g.userClubId]
  club.tactic.moveMain = 'mv_skip'
  const before = drilledOf(g, club, 'mv_skip')
  for (let w = 0; w < 4; w++) drillMovesWeek(g, club, true)
  ok(drilledOf(g, club, 'mv_skip') > before, 'a called pack move is drilled like any other')
  const ai = Object.values(g.clubs).filter(c => c.id !== g.userClubId)
  for (const c of ai) drillMovesWeek(g, c, false)
  ok(ai.every(c => ids.every(id => playbookOf(c).drilled[id] === undefined)), 'AI clubs never drill a pack move')
  ok(ai.every(c => {
    const k = callsOf(g, c)
    return ![k.lineout, k.scrum, k.shape, k.main, k.alt, k.red, k.pen].some(x => x && ids.includes(x))
  }), 'AI clubs never call a pack move')
  ok(ids.every(id => !!TRACKS[id] && !!planFor(id)), 'every pack move has its runs for the preview and the clip')
}

// ------------------------------------------------------------------ 4
{
  const g = fresh(4400)
  g.staff.attack = 3
  packsWeek(g)
  const back = migrate(JSON.parse(JSON.stringify(g)) as GameState)
  ok(packEarned(back, PACK.id), 'an earned pack survives a save and load')
  const bad = fresh(4401)
  ;(bad as unknown as Record<string, unknown>).movePacks = { packs: { [PACK.id]: { rule: { kind: 'nonsense' }, got: 'yesterday' }, gone: 7 }, seasons: [{ season: 'x' }] }
  migrateMovePacks(bad)
  const r = bad.movePacks!
  ok(r.v === 1 && r.packs[PACK.id]?.rule.kind === PACK.rule.kind && r.packs[PACK.id].got === undefined
    && !('gone' in r.packs) && r.seasons.length === 0, 'a damaged record is mended, not half-read')
  const once = JSON.stringify(r)
  migrateMovePacks(bad)
  ok(JSON.stringify(bad.movePacks) === once, 'and mending it twice changes nothing')
  const old = fresh(4402)
  migrateMovePacks(old)
  ok(old.movePacks === undefined, 'a save from before packs gets no record until one is needed')
}

// ------------------------------------------------------------------ 5
{
  const LANGS = ['en', 'fr', 'es', 'it', 'ja', 'af']
  const load = (l: string) => JSON.parse(readFileSync(`src/locales/${l}.json`, 'utf8')) as Record<string, unknown>
  const get = (d: Record<string, unknown>, k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown>)?.[p], d)
  const keys = [...MOVE_PACKS.flatMap(p => [p.name, p.desc]), ...PACK_MOVES.flatMap(m => [m.name, m.desc, m.say])]
  const dicts = LANGS.map(load)
  ok(dicts.every(d => keys.every(k => typeof get(d, k) === 'string' && (get(d, k) as string).length > 0)), 'every pack and pack move is written in all six languages')
  ok(dicts.slice(1).every(d => keys.filter(k => k.endsWith('Desc')).every(k => get(d, k) !== get(dicts[0], k))), 'and translated, not copied')
}

setMovePacksFlag(null)
done('MOVE PACKS PROBE', 'packs are earned in play, kept, called, drilled, named, saved and written in six languages; AI clubs never use them', { exit: true })
