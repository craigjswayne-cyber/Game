import { newGame } from '../../src/game/newgame'
import { processWeekAndAdvance } from '../../src/game/season'
import { tIn } from '../../src/game/i18n'
const g = newGame('newcastle', 'H', 21)
while (g.week < 40) { g.clubs[g.userClubId].boardConfidence = 60; processWeekAndAdvance(g) }
const seen = new Map<string, number[]>()
for (const n of g.news) { const s = n.k ? tIn('en', `${n.k}Subj`, n.v ?? {}) : n.subject; const key = s && !s.endsWith('Subj') ? s : n.subject; (seen.get(key) ?? seen.set(key, []).get(key)!).push(n.week) }
const rep = [...seen].filter(([, w]) => w.length >= 3).sort((a, b) => b[1].length - a[1].length)
for (const [s, w] of rep.slice(0, 15)) console.log(w.length, JSON.stringify(w), s.slice(0, 90))
const deskish = g.news.filter(n => n.type === 'general' || n.type === 'gossip')
console.log('general/gossip items', deskish.length)
