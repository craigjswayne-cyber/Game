// A MATCH WATCHED TO THE WHISTLE IS NOT "PLAYED OUT" (QA audit N5, 16 Dec 2026).
//
// Closing the app on the full-time review filed "The match was left running
// at 80'. Your assistant saw it out from there..." although the manager had
// watched every minute. The record of such a match replays to the whistle;
// resumeLiveMatch now files the story only when the replay stops short of it
// (resume.ts watchedToWhistle). This replays one match recorded at full time
// and one recorded at half time and holds the rule to both.
//
// Run: npx vite-node scripts/playedoutprobe.ts
import { newGame } from '../src/game/newgame'
import { userMatchThisWeek } from '../src/game/season'
import { replayMatch, watchedToWhistle, type MatchResume } from '../src/game/resume'
import { RELEASE2_PRESETS, setRelease2 } from '../src/game/release2'
import { ok, done } from './lib/probe'

setRelease2(RELEASE2_PRESETS.step3)
const g = newGame('northampton', 'Probe', 4242)
const fx = userMatchThisWeek(g)!
const rec = (tick: number): MatchResume => ({
  v: 1, pre: structuredClone(g), stream: 'match', fxId: fx.id, userSideId: g.userClubId, preTalk: null,
  mode: 'full', tick, cursor: 9999, cmds: [], seed: g.seed, saveName: g.saveName,
} as unknown as MatchResume)
const full = replayMatch(structuredClone(g), rec(20))
ok(!!full, 'a record at the whistle replays')
ok(!!full && full.ctx.seg >= 3, `it replays to full time (segment ${full?.ctx.seg})`)
ok(!!full && watchedToWhistle(full.ctx), 'a match watched to the whistle files no "played out" story')
const half = replayMatch(structuredClone(g), rec(10))
ok(!!half && half.ctx.seg < 3, `a record at half time stops short of the whistle (segment ${half?.ctx.seg})`)
ok(!!half && !watchedToWhistle(half.ctx), 'and a match left at half time is still played out, with its story')
done('PLAYED-OUT STORY', 'only a match left before the whistle is reported as played out by the assistant')
