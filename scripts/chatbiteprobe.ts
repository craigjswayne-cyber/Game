/**
 * ---- A CHAT THAT BITES (release2 chatsBite, owner 18 Dec) ----
 *
 * Every man in a new world's league is called in, each kind of chat, over
 * ten weeks in form and ten out of it, on a copy so nothing carries over. The properties:
 *
 *   - each chat can land well or badly, for every character
 *   - character sets the odds: a Loyal man takes praise better than a
 *     Mercenary, a Professional takes a quiet word better than a hothead,
 *     and a hothead takes an arm round best of all
 *   - form matters: a quiet word to a man in form lands badly far more often
 *   - the effect is big enough to see: form moves 0.4 to 0.8 either way
 *   - the same chat in the same week lands the same way (no re-roll on reload)
 *   - with the switch off the chats are the fixed ones, as 1.9.22
 *
 *   VITE_RELEASE2=step3 npx vite-node scripts/chatbiteprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { setRelease2 } from '../src/game/release2'
import { armRoundPlayer, praisePlayer, warnPlayer, chatOdds } from '../src/game/chats'
import type { GameState, Player } from '../src/game/model'
import { check, done } from './lib/probe'

const g0 = newGame('leicester', 'Chat', 4242)
const lg = g0.clubs[g0.userClubId].leagueId
const men = Object.values(g0.players).filter(p => p.clubId && g0.clubs[p.clubId].leagueId === lg && !p.acad)
type K = 'praise' | 'warn' | 'arm'
const fns: Record<K, (s: GameState, p: Player) => string> = { praise: praisePlayer, warn: warnPlayer, arm: armRoundPlayer }

function run(on: boolean) {
  setRelease2({ chatsBite: on })
  const out: Record<string, { n: number; good: number; df: number[]; dm: number[] }> = {}
  for (const fm of [6.0, 7.2]) for (let wk = 1; wk <= 10; wk++) for (const k of ['praise', 'warn', 'arm'] as K[]) {
    const g = structuredClone(g0); g.week = wk; g.userClubId = g0.userClubId
    for (const p0 of men) {
      const p = g.players[p0.id]
      g.clubs[g.userClubId].players.includes(p.id) || (p.clubId = g.userClubId)
      g.chatWk = undefined; p.lastChatWk = undefined; p.form = fm
      const f0 = p.form, m0 = p.morale
      fns[k](g, p)
      const key = `${k}|${p.pers}|${f0 >= 6.8 ? 'in' : 'out'}`
      const o = (out[key] ??= { n: 0, good: 0, df: [], dm: [] })
      o.n++; if (p.form - f0 + (p.morale - m0) * 0.3 > 0) o.good++
      o.df.push(p.form - f0); o.dm.push(p.morale - m0)
    }
  }
  return out
}
const on = run(true)
const share = (k: string) => { const o = on[k]; return o ? o.good / o.n : NaN }
const rows = Object.keys(on).sort()
for (const k of rows) { const o = on[k]; console.log(`  ${k.padEnd(30)} n ${String(o.n).padStart(4)}  lands well ${(100 * o.good / o.n).toFixed(0).padStart(3)}%`) }
const both = rows.filter(k => on[k].n >= 20).every(k => on[k].good > 0 && on[k].good < on[k].n)
check(both, 'every chat with every character can go either way')
check(share('praise|Loyal|in') > share('praise|Mercenary|in') + 0.2, `praise: Loyal ${share('praise|Loyal|in').toFixed(2)} over Mercenary ${share('praise|Mercenary|in').toFixed(2)}`)
check(share('warn|Professional|out') > share('warn|Temperamental|out') + 0.3, `quiet word: Professional ${share('warn|Professional|out').toFixed(2)} over Temperamental ${share('warn|Temperamental|out').toFixed(2)}`)
check(share('warn|Professional|in') < share('warn|Professional|out') - 0.25, `a quiet word to a man in form lands badly far more often`)
const allDf = Object.values(on).flatMap(o => o.df.map(Math.abs))
check(Math.min(...allDf) >= 0.39 && Math.max(...allDf) <= 0.81, `form moves 0.4 to 0.8 either way (${Math.min(...allDf).toFixed(2)} to ${Math.max(...allDf).toFixed(2)})`)
// the same chat in the same week, twice
setRelease2({ chatsBite: true })
const a = structuredClone(g0), b = structuredClone(g0)
const id = men[0].id
a.players[id].clubId = a.userClubId; b.players[id].clubId = b.userClubId
check(praisePlayer(a, a.players[id]) === praisePlayer(b, b.players[id]) && a.players[id].form === b.players[id].form, 'the same chat in the same week lands the same way')
check(chatOdds({ pers: 'Temperamental', form: 6 } as Player, 'arm') > chatOdds({ pers: 'Mercenary', form: 6 } as Player, 'arm'), 'a hothead takes an arm round better than a mercenary')
// off
const off = run(false)
const offDf = Object.values(off).flatMap(o => o.df.map(Math.abs))
check(Math.max(...offDf) <= 0.31, `switch off: the fixed chats, form moves at most 0.3 (${Math.max(...offDf).toFixed(2)})`)
done('CHAT BITE PROBE', 'a word in the office can make or break a man')
