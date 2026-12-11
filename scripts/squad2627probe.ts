/**
 * ---- THE 2026-27 SQUADS ARE THE REAL ONES (1.9.21, Stage 3) ----
 *
 * A French player (Discord, 8 Dec 2026): "I'm with Bayonne and I love seeing
 * Marchois, Muscarditz, Fajardo, Scholtz etc. but they're not even there any
 * more ... I took UBB and I see Lesgourgues, he's at Biarritz now." Stage 3
 * read every Top 14 club's LNR squad page (and every Pro D2 one) on 10 Dec
 * 2026 and rebuilt the data from them (additions.ts LNR_2627, verified.ts).
 *
 * This holds the world the game builds to what those pages said: for each
 * club, men who are on its page and must be in its squad, and men who left
 * and must not be. A later data change that puts one back fails here.
 * The SPOT table is the same five a club that were checked against the
 * clubs' own websites where those could be read (docs/working-1.9.21.md).
 *
 * Run: npx vite-node scripts/squad2627probe.ts
 */
import { newGame } from '../src/game/newgame'
import { ok, done } from './lib/probe'

const g = newGame('bayonne', 'Squad 2026-27', 2627)
// a name can belong to two men (a Joe Edwards at Vannes and one in the
// Championship), so a name maps to every club it is built at
const clubsOf = new Map<string, string[]>()
for (const p of Object.values(g.players)) {
  const k = p.name.toLowerCase()
  clubsOf.set(k, [...(clubsOf.get(k) ?? []), p.clubId ?? 'free'])
}
const at = (name: string) => clubsOf.get(name.toLowerCase()) ?? []

/** club: [men who must be there], [men who must not be] (LNR, 10 Dec 2026) */
const SPOT: Record<string, [string[], string[]]> = {
  bayonne: [['Ignacio Calles', 'Swan Cormenier', 'Lasha Macharashvili', 'Giovanni Habel-Kuffner', 'Killian Geraci'], ['Denis Marchois', 'Peio Muscarditz', 'Brandon Fajardo', 'Pieter Scholtz', 'Pascal Cotet']],
  toulouse: [['Teddy Thomas', 'Georges-Henri Colombe', 'Thomas Lacombre', 'Antoine Dupont', 'Tommaso Menoncello'], ["David Ainu'u", 'Naoto Saito']],
  bordeaux: [['Joseph Laharrague', 'Lasha Pkhakadze', 'Carlü Sadie', 'Matthieu Jalibert', 'Temo Matiu'], ['Yann Lesgourgues', 'Matéo Garcia']],
  la_rochelle: [['Nolann Le Garrec', 'Karl Sorin', 'Quentin Lespiaucq', 'Valentin Bouju', 'Aleksandre Kuntelia'], ['Uini Atonio', 'Brice Dulin', 'Teddy Iribaren']],
  clermont: [['Selevasio Tolofua', 'Anthime Hemery', 'Sacha Lotrian', 'Harry Plummer', "Ofa Tu'ungafasi"], ['Kevin Viallard', 'Thibault Debaes', 'Tani Vili']],
  toulon: [['Matéo Garcia', 'Mathieu Smaili', 'Owen Sorhaindo', 'Jérémy Sinzelle', 'Léo Ametlla'], ['Facundo Isa', 'Jiuta Wainiqolo']],
  racing92: [['Lekima Tagitagivalu', 'Fabien Sanconnie', 'Benjamin Boudou', 'Selestino Ravutaumada', 'Jonny Hill'], ['Nolann Le Garrec', 'Tristan Tedder']],
  stade_francais: [['Lucas Peyresblanques', 'Thierry Paiva', 'Sergo Abramishvili', 'Tani Vili', 'Fabrice Metz'], ['Clément Castets', 'Telusa Veainu']],
  castres: [['Mate Gurtskaia', 'Veresa Tuqovu', 'Baptiste Cope', 'Gauthier Maravat', 'Quentin Walcker'], ['Julius Nostadt', 'Ryno Pieterse']],
  lyon: [['Jiuta Wainiqolo', 'Sam Simmonds', 'Thomas Marceline', 'Iosefo Masi', 'Adrien Séguret'], ['Sébastien Taofifenua', 'Yanis Charcosset']],
  montpellier: [['Maël Moustin', 'Donovan Taofifenua', 'Luca Tabarot', 'Ricky Riccitelli', 'Stuart Hogg'], ['Paul Willemse', 'Mickaël Capelli']],
  pau: [['Facundo Isa', 'Thomas Laclayat', 'Hugo Parrou', 'Mickaël Capelli', 'Thomas Jolmes'], ["Siegfried Fisi'ihoi", 'Ignacio Calles']],
  perpignan: [['Tristan Tedder', 'Mathys Lotrian', 'Giorgi Tetrashvili', 'Noe Della Schiava', 'Jonny Gray'], ['Nephi Leatigaga', 'Karlen Asieshvili', 'Benjamin Urdapilleta']],
  vannes: [['Hugo Djehi', 'Nick Schonert', 'Eric Marks', 'Dave Cherry', 'Joe Edwards'], []],
  // where the reported men went, in the Pro D2 (prod2.lnr.fr, 10 Dec 2026)
  biarritz: [['Yann Lesgourgues', 'Dorian Laborde', 'Mathieu Acebes'], []],
  agen: [['Denis Marchois', 'Peio Muscarditz'], []],
  brive: [['Gauthier Doubrère', 'Yanis Charcosset', 'Konstantine Mikautadze'], []],
  // the Premiership (premrugby.com squad pages and club profiles, 10 Dec 2026).
  // Fin Smith opens at Northampton (reported a free agent at the start of a
  // v1.9.20 career; Northampton's page lists him, rugbydatabase has him playing
  // for them on 24 Oct 2026)
  northampton: [['Fin Smith', 'Alex Mitchell', 'Henry Pollock', 'Tommy Freeman', 'Fraser Dingwall'], []],
  harlequins: [['George Furbank', 'Marcus Smith', 'James Lang', 'Pedro Delgado', 'Lucas Friday'], []],
  exeter: [['Joseph Dweba', 'Carwyn Tuipulotu', 'Bachuki Tchumbadze', 'Henry Slade', 'Ben Coen'], []],
  leicester: [['Richie Asiata', 'Ale Loman', 'Ollie Chessum', 'Will Wand', 'Jack van Poortvliet'], []],
  saracens: [['Maro Itoje', 'Owen Farrell', 'Finn Keylock', 'Vilikesa Nairau', 'Fergus Burke'], ['Ollie Hoskins', 'Kapeli Pifeleti']],
  sale: [['George Ford', 'Ralph McEachran', 'JJ Scheepers', 'Tom Roebuck', 'Ben Curry'], ['Tom Ellis']],
  newcastle: [['Ollie Leatherbarrow', 'Brett Connon', 'Christian Wade', 'George McGuigan', 'Tom Christie'], ['Greg Peterson']],
  bath: [['Arthur Green', 'Scott Kirk', 'Finn Russell', 'Ben Spencer', 'Will Stuart'], []],
  // the URC (stats.unitedrugby.com squad pages, 10 Dec 2026)
  bulls: [['Sti Sithole', 'Embrose Papier', 'Canan Moodie'], ['Jannes Kirsten', 'Simphiwe Matanzima', 'Corne Beets']],
  sharks: [['Simphiwe Matanzima', 'Suleiman Hartzenberg', 'Eben Etzebeth'], ['Bongi Mbonambi', 'Eduan Keyter']],
  stormers: [['Bongi Mbonambi', 'Siya Kolisi', 'Damian Willemse'], ['Leon Lyons', 'Suleiman Hartzenberg']],
  ospreys: [['Efan Daniel', 'Kieran Hardy', 'Tom Rogers'], ['Max Nagy', 'Will Griffiths']],
  cardiff: [['George Nott', 'Ioan Lloyd', 'Josh Adams'], ['Owen Lane', 'Kirby Myhill', 'Efan Daniel']],
  edinburgh: [["Piers O'Conor", 'Riley Higgins', 'Darcy Graham'], []],
  ulster: [['Jacob Stockdale', 'Mike Lowry', 'David McCann', 'Jake Flannery'], ['Andrew Warwick', 'Aidan Morgan']],
  munster: [['Tadhg Beirne', 'Jack Crowley', 'Craig Casey'], ['Billy Burns']],
}

for (const [club, [inn, out]] of Object.entries(SPOT)) {
  for (const n of inn) ok(at(n).includes(club), `${n} is at ${club} (built at ${at(n).join(', ') || 'nowhere'})`)
  for (const n of out) ok(!at(n).includes(club), `${n} has left ${club}`)
}

// every Top 14 squad is mostly real men: the shirts the generator fills are
// the Espoirs the pages also list, not the first team
for (const club of Object.values(g.clubs).filter(c => c.leagueId === 'top14')) {
  const seniors = club.players.map(id => g.players[id]).filter(p => p && !p.acad)
  const real = seniors.filter(p => p.real)
  ok(real.length >= 30, `${club.id}: ${real.length} real seniors of ${seniors.length} (30 or more)`)
}

done('SQUAD 2026-27 PROBE', 'the squads are the clubs\' own 2026-27 ones')
