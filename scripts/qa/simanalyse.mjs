// QA SIM: pool the simsoak.ts outputs for a preset and print tables.
// node scripts/qa/simanalyse.mjs step3 off   (reads /tmp/qa-sim/<preset>-*.json)
import { readFileSync, readdirSync } from 'node:fs'
const DIR = process.env.DIR ?? '/tmp/qa-sim'
const presets = process.argv.slice(2)
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN
const pct = (n, d) => d ? (100 * n / d).toFixed(1) + '%' : '-'
const f1 = x => Number.isFinite(x) ? x.toFixed(1) : '-'
const f2 = x => Number.isFinite(x) ? x.toFixed(2) : '-'

const LEAGUES = ['prem', 'top14', 'urc', 'srp', 'champ', 'prod2', 'jl1', 'natl1', 'cymru', 'mrc', 'w:pwr', 'w:e1', 'w:champ', 'w:pac', 'w:e2', 'w:celt']

function load(p) {
  return readdirSync(DIR).filter(f => f.startsWith(p + '-') && f.endsWith('.json')).map(f => ({ f, d: JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) }))
}

function matchStats(fx) {
  const n = fx.length
  const pts = mean(fx.map(f => f.hs + f.as)), tries = mean(fx.map(f => f.ht + f.at))
  const marg = fx.map(f => Math.abs(f.hs - f.as))
  const fav = fx.filter(f => Math.abs(f.hStr - f.aStr) >= 1.5)
  const favW = fav.filter(f => (f.hStr > f.aStr ? f.hs > f.as : f.as > f.hs)).length
  const big = fx.filter(f => Math.abs(f.hStr - f.aStr) >= 4)
  const bigUp = big.filter(f => (f.hStr > f.aStr ? f.hs < f.as : f.as < f.hs)).length
  const sc = {}
  for (const f of fx) { const k = `${Math.max(f.hs, f.as)}-${Math.min(f.hs, f.as)}`; sc[k] = (sc[k] ?? 0) + 1 }
  const topSc = Object.entries(sc).sort((a, b) => b[1] - a[1]).slice(0, 3)
  return {
    n, pts, tries, margin: mean(marg), m30: marg.filter(m => m >= 30).length / n, m7: marg.filter(m => m <= 7).length / n,
    draw: fx.filter(f => f.hs === f.as).length / n, home: fx.filter(f => f.hs > f.as).length / n,
    favN: fav.length, favW: favW / Math.max(1, fav.length), bigN: big.length, bigUp: bigUp / Math.max(1, big.length),
    topSc, distinctSc: Object.keys(sc).length,
    bp4: fx.filter(f => f.ht >= 4).length / n + fx.filter(f => f.at >= 4).length / n,
  }
}
const row = (label, s) => `| ${label} | ${s.n} | ${f1(s.pts)} | ${f2(s.tries)} | ${f1(s.margin)} | ${pct(s.m30 * s.n, s.n)} | ${pct(s.m7 * s.n, s.n)} | ${pct(s.draw * s.n, s.n)} | ${pct(s.home * s.n, s.n)} | ${pct(s.favW * s.favN, s.favN)} (${s.favN}) | ${pct(s.bigUp * s.bigN, s.bigN)} (${s.bigN}) | ${s.topSc.map(([k, v]) => `${k} x${v}`).join(', ')} |`

for (const P of presets) {
  const runs = load(P)
  console.log(`\n\n=========== PRESET ${P}: ${runs.length} careers: ${runs.map(r => `${r.d.meta.CLUB}${r.d.meta.NAT ? '/' + r.d.meta.NAT : ''}(${r.d.seasons.length}s, ${Math.round(r.d.meta.secs)}s)`).join(', ')}`)
  const allSeasons = runs.flatMap(r => r.d.seasons.map(s => ({ ...s, run: r.d.meta })))
  const lgFx = allSeasons.flatMap(s => s.fixtures.filter(f => LEAGUES.includes(f.c) && !f.st))
  console.log('\n### Matches (league rounds, all careers and seasons)\n')
  console.log('| set | n | pts | tries | margin | 30+ | <=7 | draws | home W | fav wins (1.5+ CA gap) | upsets (4+ CA gap) | top scorelines |\n|---|---|---|---|---|---|---|---|---|---|---|---|')
  console.log(row('all leagues', matchStats(lgFx)))
  for (const L of LEAGUES) { const x = lgFx.filter(f => f.c === L); if (x.length) console.log(row(L, matchStats(x))) }
  const men = lgFx.filter(f => !f.c.startsWith('w:')), wom = lgFx.filter(f => f.c.startsWith('w:'))
  if (wom.length) { console.log(row('men', matchStats(men))); console.log(row('women', matchStats(wom))) }
  const ko = allSeasons.flatMap(s => s.fixtures.filter(f => f.st && !['BAR', 'ACC'].includes(f.st)))
  console.log(row('knockouts', matchStats(ko)))
  const intl = allSeasons.flatMap(s => s.fixtures.filter(f => !LEAGUES.includes(f.c) && !f.st && f.c !== 'fr'))
  console.log(row('cups+Tests (non-league, non-KO)', matchStats(intl)))
  console.log(`knockouts settled by tries/kicks: ${ko.filter(f => f.dec).length} of ${ko.length}; extra time ${ko.filter(f => f.aet).length}`)

  // weather
  const wx = {}
  for (const f of lgFx) wx[f.wx ?? '?'] = (wx[f.wx ?? '?'] ?? 0) + 1
  console.log('\n### Weather (league rounds)\n', Object.entries(wx).map(([k, v]) => `${k} ${pct(v, lgFx.length)}`).join(', '))
  const byWx = {}
  for (const f of lgFx) (byWx[f.wx ?? '?'] ??= []).push(f)
  for (const [k, v] of Object.entries(byWx)) { const s = matchStats(v); console.log(`  ${k}: n ${s.n} pts ${f1(s.pts)} tries ${f2(s.tries)} draws ${pct(s.draw * s.n, s.n)} fav ${pct(s.favW * s.favN, s.favN)}`) }
  // weather by month-ish
  const wk = {}
  for (const f of lgFx) { const b = f.w <= 8 ? 'w1-8' : f.w <= 16 ? 'w9-16' : f.w <= 24 ? 'w17-24' : f.w <= 32 ? 'w25-32' : 'w33+'; (wk[b] ??= {}); wk[b][f.wx] = (wk[b][f.wx] ?? 0) + 1 }
  console.log('  by week band:', JSON.stringify(wk))

  // postponements
  const pp = allSeasons.flatMap(s => s.fixtures.filter(f => f.pp != null).map(f => ({ ...f, season: s.season, run: s.run.CLUB })))
  const allClubFx = allSeasons.flatMap(s => s.fixtures.filter(f => LEAGUES.includes(f.c)))
  console.log(`\n### Postponements: ${pp.length} of ${allClubFx.length} league fixtures (${pct(pp.length, allClubFx.length)}); frozen ${pp.filter(f => f.ppw === 'frozen').length}, waterlogged ${pp.filter(f => f.ppw === 'waterlogged').length}; midweek ${pp.filter(f => f.mid).length}`)
  const ppLg = {}
  for (const f of pp) ppLg[f.c] = (ppLg[f.c] ?? 0) + 1
  console.log('  by league', JSON.stringify(ppLg), ' from weeks', JSON.stringify(pp.map(f => `${f.pp}->${f.w}`).slice(0, 40)))
  // completeness: league round count per league per season
  const incomplete = []
  for (const s of allSeasons) {
    const byL = {}
    for (const f of s.fixtures) if (LEAGUES.includes(f.c) && !f.st) byL[f.c] = (byL[f.c] ?? 0) + 1
    for (const [L, n] of Object.entries(byL)) {
      const teams = Object.values(s.endClubs ?? {}).filter(c => c.lg === L).length
      // expected double round robin unless league uses a single (checked below by modal)
      ;(incomplete).push({ L, n, teams, season: s.season, run: s.run.CLUB })
    }
  }
  const modal = {}
  for (const x of incomplete) { (modal[x.L] ??= {}); modal[x.L][x.n] = (modal[x.L][x.n] ?? 0) + 1 }
  console.log('  league-round fixtures per league-season (count: seasons):', JSON.stringify(modal))

  // cards
  const cards = allSeasons.filter(s => s.cards)
  const clubMatches = s => s.fixtures.filter(f => f.c !== 'fr' && (s.endClubs?.[f.h] || s.endClubs?.[f.a])).length
  const yc = cards.reduce((a, s) => a + s.cards.yc, 0), rc = cards.reduce((a, s) => a + s.cards.rc, 0), cm = cards.reduce((a, s) => a + clubMatches(s), 0)
  console.log(`\n### Cards (player season stats, club competitive matches): YC/match ${f2(yc / cm)}, RC/match ${(rc / cm).toFixed(3)} over ${cm} matches`)
  const um = allSeasons.flatMap(s => s.userMatches)
  const uYC = um.reduce((a, m) => a + m.ev.filter(e => e[1] === 'YC').length, 0), uRC = um.reduce((a, m) => a + m.ev.filter(e => e[1] === 'RC').length, 0)
  console.log(`  manager's matches (events): YC/match ${f2(uYC / um.length)}, RC/match ${(uRC / um.length).toFixed(3)} over ${um.length}; matches with 2+ cards one side ${um.filter(m => [0, 1].some(sd => m.ev.filter(e => e[1] === 'YC' && e[2] === sd).length >= 2)).length}`)

  // late drama, manager's matches
  let lateLC = 0, lateWin = 0, decided75 = 0, comeback10 = 0, n = 0
  for (const m of um) {
    let h = 0, a = 0, lead = 0, leadAt70 = null, lastLead = 0, max10 = [0, 0]
    const ptsOf = { TRY: 5, CON: 2, PEN: 3, DG: 3 }
    for (const [min, typ, side] of m.ev) {
      if (!ptsOf[typ]) continue
      if (min > 70 && leadAt70 == null) leadAt70 = Math.sign(h - a)
      const prevLead = Math.sign(h - a)
      if (side === 0) h += ptsOf[typ]; else a += ptsOf[typ]
      const nl = Math.sign(h - a)
      if (min > 70 && nl !== 0 && prevLead !== 0 && nl !== prevLead) lateLC++
      if (min >= 75 && prevLead !== nl && nl !== 0) decided75++
      max10[0] = Math.max(max10[0], a - h); max10[1] = Math.max(max10[1], h - a)
    }
    if (h !== m.hs || a !== m.as) { /* event sum mismatch (penalty tries etc) */ }
    n++
    const winner = Math.sign(m.hs - m.as)
    if ((winner > 0 && max10[0] >= 10) || (winner < 0 && max10[1] >= 10)) comeback10++
  }
  console.log(`\n### Late drama (manager's ${n} matches): lead changes after 70' ${lateLC} (${pct(lateLC, n)} of matches), lead taken at 75'+ ${decided75} (${pct(decided75, n)}), winners who trailed by 10+ ${comeback10} (${pct(comeback10, n)})`)

  // kicking
  const kicks = runs.flatMap(r => r.d.kicks)
  const kb = {}
  for (const k of kicks) { const b = k.dist < 22 ? '<22' : k.dist < 30 ? '22-29' : k.dist < 40 ? '30-39' : k.dist < 50 ? '40-49' : '50+'; (kb[b] ??= [0, 0]); kb[b][0]++; kb[b][1] += k.made }
  console.log(`\n### Penalty goals by distance from the posts (field position only, width not exposed by the hook): ${kicks.length} kicks, ${pct(kicks.reduce((s, k) => s + k.made, 0), kicks.length)} made`)
  console.log('  ' + ['<22', '22-29', '30-39', '40-49', '50+'].map(b => `${b}: ${kb[b] ? pct(kb[b][1], kb[b][0]) + ' of ' + kb[b][0] : '-'}`).join('  '))
  const kw = {}
  for (const k of kicks) { (kw[k.wx] ??= [0, 0]); kw[k.wx][0]++; kw[k.wx][1] += k.made }
  console.log('  by forecast: ' + Object.entries(kw).map(([w, v]) => `${w} ${pct(v[1], v[0])} of ${v[0]}`).join('  '))
  const uMiss = um.reduce((a, m) => a + m.misses, 0)

  // injuries
  const inj = allSeasons.flatMap(s => s.injuries)
  const clubSeasons = allSeasons.reduce((a, s) => a + Object.keys(s.endClubs ?? {}).length, 0)
  const byK = {}
  for (const i of inj) byK[i.dk] = (byK[i.dk] ?? 0) + 1
  const wks = inj.map(i => i.weeks).sort((a, b) => a - b)
  console.log(`\n### Injuries: ${inj.length} new spells, ${f1(inj.length / clubSeasons)} per club-season; weeks median ${wks[wks.length >> 1]}, mean ${f1(mean(wks))}, p90 ${wks[Math.floor(wks.length * 0.9)]}, max ${wks[wks.length - 1]}`)
  console.log('  by type: ' + Object.entries(byK).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.replace('injury.', '')} ${pct(v, inj.length)}`).join(', '))
  const uInj = inj.filter(i => i.user)
  console.log(`  manager's club: ${uInj.length} spells over ${allSeasons.filter(s => !s.run.NAT).length} seasons`)
  const injWx = {}
  for (const i of inj) if (i.wx) injWx[i.wx] = (injWx[i.wx] ?? 0) + 1
  const clubWxMatches = {}
  for (const f of allSeasons.flatMap(s => s.fixtures)) if (f.wx) clubWxMatches[f.wx] = (clubWxMatches[f.wx] ?? 0) + 2
  console.log('  spells per team-match by that week\'s forecast: ' + Object.entries(injWx).map(([k, v]) => `${k} ${f2(v / (clubWxMatches[k] ?? 1))}`).join(', '))
  const pmc = {}
  for (const s of allSeasons) for (const x of s.postMatchCond) (pmc[x.wx] ??= []).push(x.cond)
  console.log('  XV condition straight after the week, by forecast: ' + Object.entries(pmc).map(([k, v]) => `${k} ${f1(mean(v))} (n${v.length})`).join(', '))

  // starting condition
  for (const r of runs) {
    const w = r.d.startCond.world, c = w.map(x => x[0]).sort((a, b) => a - b), sh = w.map(x => x[1]).sort((a, b) => a - b)
    console.log(`  start cond ${r.d.meta.CLUB}: cond p10/50/90 ${c[Math.floor(c.length * .1)]}/${c[c.length >> 1]}/${c[Math.floor(c.length * .9)]} sharp ${sh[Math.floor(sh.length * .1)]}/${sh[sh.length >> 1]}/${sh[Math.floor(sh.length * .9)]}`)
    break
  }

  // moves and squads
  console.log('\n### Squads and moves per season (world)')
  for (const r of runs) for (const s of r.d.seasons) {
    const k = {}
    for (const m of s.moves) k[m.kind] = (k[m.kind] ?? 0) + 1
    const mins = Object.values(s.squadMin), maxs = Object.values(s.squadMax)
    const u = r.d.meta.finalUser
    const fa = s.faCountWeekly
    const ec = s.endClubs ?? {}
    const red = Object.entries(ec).filter(([, c]) => c.bal < 0)
    const overW = Object.entries(ec).filter(([, c]) => c.wb > 0 && c.wages > c.wb * 1.0)
    const ex = s.expiry ? { ...s.expiry, stayedCa: undefined, freeCa: undefined, freeAge: undefined } : null
    console.log(`  ${r.d.meta.CLUB} s${s.season}: expiry ${JSON.stringify(ex)} FA ${JSON.stringify(s.fa)} players ${s.players}\n     ${JSON.stringify(k)} | squad min ${Math.min(...mins)} max ${Math.max(...maxs)} (clubs <30 at some point: ${mins.filter(x => x < 30).length}, >55: ${maxs.filter(x => x > 55).length}) | FA pool ${Math.min(...fa)}-${Math.max(...fa)} | loans ${Math.max(...s.loansActive)} | clubs in red at end ${red.length} | over wage budget ${overW.length} | coach changes ${s.coachChanges.length} | contracts ${JSON.stringify(s.contracts)}`)
  }
  // transfer fee-free FA quality
  // rep drift
  const drift = []
  for (const r of runs) for (let i = 0; i + 1 < r.d.seasons.length; i++) { const a = r.d.seasons[i].startClubs, b = r.d.seasons[i + 1].startClubs; for (const id of Object.keys(a)) if (b[id]) drift.push(b[id].rep - a[id].rep) }
  console.log(`\n### Reputation drift per club-season: mean ${f2(mean(drift))}, mean |d| ${f2(mean(drift.map(Math.abs)))}, min ${Math.min(...drift)}, max ${Math.max(...drift)}`)

  // promotions
  console.log('\n### League moves')
  for (const r of runs) console.log(`  ${r.d.meta.CLUB}: ` + r.d.movesLg.map(m => `s${m.season} ${m.club} ${m.from}->${m.to}`).join('; '))
  for (const r of runs) for (const s of r.d.seasons) {
    const bar = s.fixtures.filter(f => f.st === 'BAR' && f.c === 'prem'), acc = s.fixtures.filter(f => f.st === 'ACC')
    console.log(`  ${r.d.meta.CLUB} s${s.season}: prem play-off ${bar.map(f => `${f.h} ${f.hs}-${f.as} ${f.a} (CA ${f1(f.hStr)} v ${f1(f.aStr)})`).join(' ') || 'none'} | access ${acc.map(f => `${f.h} ${f.hs}-${f.as} ${f.a} (CA ${f1(f.hStr)} v ${f1(f.aStr)})${f.dec ? ' ' + f.dec : ''}`).join(' ') || 'none'}`)
  }
  // champions
  console.log('\n### Champions')
  const champs = {}
  for (const s of allSeasons) for (const c of s.champions ?? []) (champs[c.compId] ??= []).push(c.champion)
  for (const [k, v] of Object.entries(champs)) console.log(`  ${k}: ${v.join(', ')}`)

  // manager
  console.log('\n### The manager, week by week')
  for (const r of runs) {
    const w = r.d.seasons.flatMap(s => s.userWeekly.map(x => ({ ...x, s: s.season })))
    const clashW = w.filter(x => x.clash > 0).length, oppC = w.filter(x => (x.oppClash ?? 0) > 0)
    const sigs = [...new Set(w.map(x => x.clashSig).filter(Boolean))]
    console.log(`  ${r.d.meta.CLUB}${r.d.meta.NAT ? '/' + r.d.meta.NAT : ''}: board ${w.filter((_, i) => i % 8 === 0).map(x => x.board).join(' ')} | unemployed weeks ${w.filter(x => x.unemployed).length} | sackedBy ${JSON.stringify(r.d.meta.sackedBy)} | morale ${f1(mean(w.map(x => x.morale)))} (min ${f1(Math.min(...w.map(x => x.morale)))}) | weeks with own clash ${clashW} sigs ${JSON.stringify(sigs)} max ${f2(Math.max(0, ...w.map(x => x.clash)))} | opp clash weeks ${oppC.length} mean ${f2(mean(oppC.map(x => x.oppClash)))} | wantsOut max ${Math.max(...w.map(x => x.wantsOut))} | natOut max ${Math.max(0, ...w.map(x => x.natOut ?? 0))} | bal end ${f1((w[w.length - 1]?.bal ?? 0) / 1e6)}M`)
  }
}
