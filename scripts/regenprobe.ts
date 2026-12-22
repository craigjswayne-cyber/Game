/**
 * ---- GENERATED YOUNGSTERS HAVE NAMES YOU CAN TELL APART (1.9.21, Stage 3) ----
 *
 * Discord, 8 Dec 2026: "the youngsters (regens) all have the same names, so
 * you get lost", and a prospect list "oddly full of Japanese names".
 *
 * Before 1.9.21 (measured the same way): 500 French names drew on 36 first
 * names and 36 surnames, the busiest surname 14 times; a 45-name list held 133
 * repeated surnames across eleven lists; the French clubs' youngsters in a new
 * world shared a surname with a team-mate 228 times; and 33 of the world's
 * hundred youngsters with the highest potential were Japanese, generated
 * League One men rated on their club's reputation alone.
 *
 * Holds: a club's new boys never share a surname with each other or with the
 * squad (regenName's `avoid`, nations.ts), the pools are wide, a French club's
 * boys are French, the women's game draws women's first names, and Japan's
 * share of the best prospects is in proportion.
 *
 * Run: npx vite-node scripts/regenprobe.ts
 */
import { newGame } from '../src/game/newgame'
import { clubSurnames, regenName, surnameOf, worldNames } from '../src/game/nations'
import { mulberry32 } from '../src/game/rng'
import { prospectsFor } from '../src/data/prospects'
import { ok, done } from './lib/probe'

const g = newGame('bayonne', 'Regen probe', 821)
const taken = worldNames(g)
const rng = mulberry32(8)
const count = (a: string[]) => { const m = new Map<string, number>(); for (const x of a) m.set(x, (m.get(x) ?? 0) + 1); return [...m.values()].sort((x, y) => y - x) }

// 500 boys for one French club, in eleven intakes of 45 (an academy's size),
// each intake named against the surnames already in it, as the game does
const names: string[] = []
let within = 0
for (let k = 0; k < 11; k++) {
  const intake: string[] = []
  const avoid = new Set<string>()
  for (let i = 0; i < 45 && names.length < 500; i++) {
    const n = regenName(rng, 'FRA', taken, 'm', avoid)
    avoid.add(surnameOf(n))
    intake.push(n)
    names.push(n)
  }
  within += intake.length - new Set(intake.map(surnameOf)).size
}
const s = count(names.map(surnameOf)), f = count(names.map(n => n.split(' ')[0]))
console.log(`500 French names: ${s.length} surnames (busiest ${s[0]}), ${f.length} first names (busiest ${f[0]}), ${within} repeats inside an intake of 45`)
ok(within === 0, `no surname twice in one intake of 45 (${within})`)
ok(s.length >= 150 && s[0] <= 8, `the surnames are spread (${s.length} different, the busiest ${s[0]} times in 500)`)
ok(f.length >= 80 && f[0] <= 15, `the first names are spread (${f.length} different, the busiest ${f[0]} times)`)
ok(new Set(names).size === names.length, 'no full name twice')

// the world as built: no club's academy repeats a surname, French clubs' boys are French
let clubRepeats = 0, frBoys = 0, frFrench = 0
for (const club of Object.values(g.clubs)) {
  // generated boys only: the real academy names planted from prospects.ts
  // (Bath's Logans, Northampton's Tonga'uihas) are brothers
  const planted = new Set(prospectsFor(club.id).map(x => x.name))
  const boys = club.players.map(id => g.players[id]).filter(p => p && p.youth && !p.real && !planted.has(p.name))
  clubRepeats += boys.length - new Set(boys.map(p => surnameOf(p.name))).size
  if (club.country === 'FRA') { frBoys += boys.length; frFrench += boys.filter(p => p.nat === 'FRA').length }
}
console.log(`new world: ${clubRepeats} repeated surnames among a club's youngsters; French clubs' youngsters ${frFrench} of ${frBoys} French`)
ok(clubRepeats === 0, `no club's youngsters share a surname (${clubRepeats})`)
ok(frBoys > 0 && frFrench / frBoys >= 0.9, `a French club's youngsters are French (${frFrench} of ${frBoys})`)

// the same intake as the game makes it, through clubSurnames
const bay = g.clubs.bayonne
const fresh = regenName(rng, 'FRA', taken, 'm', clubSurnames(g, bay))
ok(!clubSurnames(g, bay).has(surnameOf(fresh)), `a Bayonne intake boy is not a namesake of a Bayonne player (${fresh})`)

// prospects: the world's best hundred youngsters by potential
const youth = Object.values(g.players).filter(p => p.age <= 21).sort((a, b) => b.pa - a.pa).slice(0, 100)
const jpn = youth.filter(p => p.nat === 'JPN').length
console.log(`best 100 youngsters by potential: ${jpn} Japanese`)
ok(jpn <= 20, `Japanese youngsters are not a third of the best prospects (${jpn} of 100)`)

// the women's game draws women's first names
const w = newGame('w:saracens', 'Regen probe', 822, undefined, 'coach', 'w')
const wt = worldNames(w)
const wNames = Array.from({ length: 200 }, () => regenName(rng, 'FRA', wt, 'w'))
const menFirst = new Set(names.map(n => n.split(' ')[0]))
const clash = wNames.filter(n => menFirst.has(n.split(' ')[0]))
ok(clash.length === 0, `200 French women's names use no men's first name (${clash.slice(0, 3).join(', ') || 'none'})`)

done('REGEN PROBE', 'a club\'s youngsters can be told apart')
