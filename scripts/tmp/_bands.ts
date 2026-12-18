import { newGame } from '../../src/game/newgame'
import { applyTeamTalk, applyPreTalk, beginMatch, paperOverall, playHalf, talkListen, type LiveCtx } from '../../src/game/matchEngine'
import { HT_TONES, PRE_TONES, bestTone, talkSetting } from '../../src/game/teamtalk'
import { processWeekAndAdvance, userFixtureThisWeek, weekRng } from '../../src/game/season'
import { setRelease2 } from '../../src/game/release2'
const mineOf = (ctx: LiveCtx) => ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
setRelease2({ talkReact: process.argv[2] === 'on' })
  interface Row { games: number; pts: number; tries: number; home: number; draw: number }
  const season = (club: string, seed: number): Row => {
    const g = newGame(club, 'Bands', seed)
    while (g.week < 36) {
      const fx = userFixtureThisWeek(g)
      if (fx) {
        const ctx = beginMatch(g, fx, weekRng(g), false)
        ctx.assistantSubs = true
        const mine = mineOf(ctx)
        const opp = mine === ctx.home ? ctx.away : ctx.home
        const big = !!fx.stage || ctx.derby
        const listen = talkListen(g)
        applyPreTalk(g, ctx, bestTone(PRE_TONES, g, mine.lineup.slice(0, 23),
          talkSetting(paperOverall(g, mine.teamId, mine.lineup), paperOverall(g, opp.teamId, opp.lineup), mine === ctx.home, big), fx.id, listen))
        playHalf(g, ctx)
        if (ctx.seg < 3) {
          const ids = mine.lineup.slice(0, 23).filter(id => id != null && (mine.onPitch.has(id) || !mine.ratings.has(id)))
          applyTeamTalk(g, ctx, bestTone(HT_TONES, g, ids,
            talkSetting(paperOverall(g, mine.teamId, mine.lineup), paperOverall(g, opp.teamId, opp.lineup), mine === ctx.home, big, mine.score - opp.score), fx.id, listen, mine.talkShift))
          playHalf(g, ctx)
        }
      }
      processWeekAndAdvance(g)
    }
    const played = g.fixtures.filter(f => f.played && g.comps[f.compId]?.type === 'league')
    const n = played.length
    return {
      games: n,
      pts: played.reduce((a, f) => a + f.homeScore + f.awayScore, 0) / n,
      tries: played.reduce((a, f) => a + f.homeTries + f.awayTries, 0) / n,
      home: played.filter(f => f.homeScore > f.awayScore).length / n,
      draw: played.filter(f => f.homeScore === f.awayScore).length / n,
    }
  }
const list = process.argv.slice(3).map(x => x.split(':'))
for (const [c, sd] of list) { const r = season(c, Number(sd)); console.log(process.argv[2], c, sd, r.games, r.pts.toFixed(3)) }
