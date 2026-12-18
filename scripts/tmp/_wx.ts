import { newGame } from '../../src/game/newgame'
import { groundYear, matchConditions } from '../../src/game/conditions'
import { venueOf, climateOf } from '../../src/game/geo'
import { fixtureDate } from '../../src/game/model'
const g = newGame('bath', 'W', 1234)
const snowAt: Record<string, string[]> = {}
const noVenue = new Set<string>()
for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
  ;(g as any).seed = 1000 + s
  for (const fx of g.fixtures) {
    const home = g.clubs[fx.homeId]; if (!home) continue
    const v = fx.venue ? venueOf(fx.venue.city, undefined) : venueOf(home.city, home.country)
    if (!v) noVenue.add(home.id + ':' + home.city + ':' + home.country)
    const w = matchConditions(g, fx)
    if (w === 'Snow') { const k = `${home.country} ${home.city}`; (snowAt[k] ??= []).push(String(fixtureDate(g, fx)).slice(4, 15) + ` lat ${v?.lat}`) }
  }
}
for (const [k, v] of Object.entries(snowAt)) console.log(k, v.length, v.slice(0, 4).join(' | '))
console.log('no venue', [...noVenue].slice(0, 30))
const countries = new Map<string, number>(); for (const c of Object.values(g.clubs)) countries.set((c as any).country, (countries.get((c as any).country) ?? 0) + 1)
console.log([...countries])
