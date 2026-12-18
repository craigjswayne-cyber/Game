import { newGame } from '../../src/game/newgame'
import { beginMatch, talkListen, paperOverall } from '../../src/game/matchEngine'
import { PRE_TONES, baseState, roomMood, roomVerdict, talkReads, talkSetting } from '../../src/game/teamtalk'
import { mulberry32 } from '../../src/game/rng'
const clubs = ['newcastle','bath','leicester','coventry','sale','exeter']
const agg: Record<string, any> = {}
let rooms = 0, frRooms = 0, nervFr = 0, nervLg = 0, menFr = 0, menLg = 0
for (const c of clubs) {
  let g: any
  try { g = newGame(c, 'M', 777) } catch { continue }
  const fxs = g.fixtures.filter((f: any) => (f.homeId === g.userClubId || f.awayId === g.userClubId) && g.clubs[f.homeId] && g.clubs[f.awayId]).slice(0, 30)
  for (const fx of fxs) {
    const ctx = beginMatch(g, fx, mulberry32(fx.id), true)
    const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
    const opp = mine === ctx.home ? ctx.away : ctx.home
    const s = talkSetting(paperOverall(g, mine.teamId, mine.lineup), paperOverall(g, opp.teamId, opp.lineup), mine === ctx.home, !!fx.stage || ctx.derby, undefined, fx.compId === 'fr')
    const ids = mine.lineup.slice(0, 23)
    const fr = fx.compId === 'fr'
    rooms++; if (fr) frRooms++
    for (const id of ids) { if (id == null) continue; const p = g.players[id]; const m = roomMood(baseState(g, p, s, fx.id), p); if (fr) { menFr++; if (m.k==='mood.nervous'||m.k==='mood.lowConfidence') nervFr++ } else { menLg++; if (m.k==='mood.nervous'||m.k==='mood.lowConfidence') nervLg++ } }
    for (const tn of PRE_TONES) {
      const reads = talkReads(g, ids, s, tn, fx.id, talkListen(g))
      const a = agg[tn] ??= { good: 0, mixed: 0, bad: 0, up: 0, flat: 0, down: 0, nervCalm: [0,0,0] }
      a[roomVerdict(reads)]++
      const nv = reads.filter(r => r.before < -0.3).length / reads.length
      if (nv >= 0.4) { a.nerv ??= {}; a.nerv[roomVerdict(reads)] = (a.nerv[roomVerdict(reads)] ?? 0) + 1 }
      for (const r of reads) { a[r.dir>0?'up':r.dir<0?'down':'flat']++; if (tn==='calm' && r.before < -0.3) a.nervCalm[r.dir+1]++ }
    }
  }
}
console.log({ rooms, frRooms, nervShareFr: (nervFr/menFr).toFixed(3), nervShareLg: (nervLg/menLg).toFixed(3) })
console.log(JSON.stringify(agg, null, 1))
