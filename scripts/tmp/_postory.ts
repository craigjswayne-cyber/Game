import { readFileSync } from 'node:fs'
import { processWeekAndAdvance } from '../../src/game/season'
import { tIn } from '../../src/game/i18n'
for (const i of [0, 1, 2, 3]) {
  for (const side of ['top', 'chal']) {
    const g = JSON.parse(readFileSync(`/home/claude/ppcache/s${i}.json`, 'utf8'))
    const bar = g.fixtures.find((f: any) => f.compId === 'prem' && f.stage === 'BAR')
    const top = g.clubs[bar.homeId].leagueId === 'prem' ? bar.homeId : bar.awayId
    const chal = top === bar.homeId ? bar.awayId : bar.homeId
    g.userClubId = side === 'top' ? top : chal
    const n0 = g.news.length
    processWeekAndAdvance(g)
    console.log('played', g.fixtures.find((f: any) => f.id === bar.id).played, 'week', g.week, 'bar week', bar.week)
    const s = g.news.filter((x: any) => x.week === 42).filter((x: any) => x.k?.startsWith('news.po'))
    console.log(i, side, s.map((x: any) => `${tIn('en', x.k + 'Subj', x.v)} | ${tIn('en', x.k, x.v)}`).join(' || ') || 'NONE')
  }
}
