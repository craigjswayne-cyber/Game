// Holds a textharvest.ts harvest to the facts (QA audit 16 Dec 2026, TEXT area).
//   node scripts/textfacts.mjs /tmp/textharvest-<label>.json
// Prints every contradiction it finds (MAJ-1 press cards, MAJ-2 report opener,
// N2 weather) and the repetition counts (N3), and exits 1 on a contradiction.
import { readFileSync } from 'node:fs'
const file = process.argv[2]
const H = JSON.parse(readFileSync(file, 'utf8'))
let bad = 0
const fail = (what) => { bad++; if (bad <= 400) console.log('  CONTRADICTION ' + what) }

// ---- MAJ-2: the report's opener against the score path ----
function path(m) {
  const usHome = m.us === m.home
  const pts = [{ min: 0, d: 0 }]
  let last = 0
  for (const e of m.ev) {
    const d = usHome ? e.hs - e.as : e.as - e.hs
    if (d !== last) { pts.push({ min: e.min, d }); last = d }
  }
  const final = usHome ? m.hs - m.as : m.as - m.hs
  const maxDef = Math.max(0, ...pts.map(p => -p.d)), maxLead = Math.max(0, ...pts.map(p => p.d))
  const behindEver = pts.some(p => p.d < 0), aheadEver = pts.some(p => p.d > 0)
  const firstLead = pts.find(p => p.d > 0)?.min ?? 99
  const levelAfterLead = pts.some(p => p.min > firstLead && p.d <= 0)
  const lateDoubt = pts.some(p => p.min >= 70 && Math.abs(p.d) <= 7) || (pts.filter(p => p.min < 70).slice(-1)[0] && Math.abs(pts.filter(p => p.min < 70).slice(-1)[0].d) <= 7)
  // the minute the side took the result's lead for good
  let decided = 0
  for (let i = pts.length - 1; i >= 0; i--) { if (Math.sign(pts[i].d) !== Math.sign(final)) { decided = pts[i + 1]?.min ?? 0; break } }
  const htD = [...pts].filter(p => p.min <= 40).slice(-1)[0].d
  return { final, maxDef, maxLead, behindEver, aheadEver, firstLead, levelAfterLead, lateDoubt, decided, htD }
}
const CLAIMS = {
  'news.mrRout1': p => !p.behindEver && p.htD >= 8, // out of sight early, never let up
  'news.mrRout2': p => !p.behindEver && !p.levelAfterLead, // control first minute to last
  'news.mrComfort1': p => !p.behindEver, // control from the first scrum
  'news.mrComfort2': p => !p.behindEver && p.firstLead <= 25 && !p.levelAfterLead, // ahead early, managed it
  'news.mrNarrow1': p => p.lateDoubt, // nervy to the last whistle
  'news.mrNarrow3': p => p.lateDoubt, // down to the last few minutes
  'news.mrBeaten2': p => !p.aheadEver, // better in every department
  'news.mrBeaten3': p => !p.aheadEver, // second to everything
  'news.mrComeback1': p => p.final > 0 && p.maxDef >= 8,
  'news.mrComeback2': p => p.final > 0 && p.maxDef >= 8,
  'news.mrComeback3': p => p.final > 0 && p.maxDef >= 8,
  'news.mrLateWin1': p => p.final > 0 && p.decided >= 70,
  'news.mrLateWin2': p => p.final > 0 && p.decided >= 70,
  'news.mrThrown1': p => p.final < 0 && p.maxLead >= 8,
  'news.mrThrown2': p => p.final < 0 && p.maxLead >= 8,
  'news.mrLateLoss1': p => p.final < 0 && p.decided >= 70,
  'news.mrLateLoss2': p => p.final < 0 && p.decided >= 70,
  'news.mrDrawBack1': p => p.final === 0 && p.maxDef >= 8,
  'news.mrDrawPegged1': p => p.final === 0 && p.maxLead >= 8,
}
// and the story a report must not leave out: a comeback from two scores down
// read as anything but a comeback, a lead of two scores thrown away read as a
// plain defeat
const MUST = [
  [p => p.final > 0 && p.maxDef >= 8, k => /Comeback/.test(k), 'a win from 8+ down'],
  [p => p.final < 0 && p.maxLead >= 8, k => /Thrown/.test(k), 'a defeat from 8+ up'],
]
let reports = 0
const openerUse = {}
for (const m of H.matches) {
  if (!m.report) continue
  reports++
  const p = path(m)
  const k = m.report.opener
  openerUse[k] = (openerUse[k] ?? 0) + 1
  const c = CLAIMS[k]
  if (c && !c(p)) fail(`MAJ-2 ${m.career} s${m.season} w${m.week} ${m.home} ${m.hs}-${m.as} ${m.away}: "${m.report.text}" (path: max deficit ${p.maxDef}, max lead ${p.maxLead}, ahead from ${p.firstLead}', decided ${p.decided}')`)
  for (const [when, ok, what] of MUST) if (when(p) && !ok(k)) fail(`MAJ-2 ${m.career} s${m.season} w${m.week} ${m.home} ${m.hs}-${m.as} ${m.away}: ${what} reads "${m.report.text}"`)
}
console.log(`MAJ-2: ${reports} match reports checked against the score path`)

// ---- MAJ-1: press questions with a card count ----
let cardQs = 0
for (const q of H.press) {
  if (!q.qk || !/^press\.cardsQ/.test(q.qk)) continue
  cardQs++
  const fxs = H.cards[q.career] ?? []
  const v = q.qv ?? {}
  const ref = v.fx != null ? fxs.find(f => f.id === v.fx) : null
  // the match it is about: named on the question, or else any competitive
  // match of the club's in the fortnight before it
  const cands = ref ? [ref] : fxs.filter(f => (f.season ?? q.season) === q.season && f.week <= q.week && q.week - f.week <= 2 && f.comp !== 'fr')
  const club = q.career === 'northampton' ? 'northampton' : q.career
  const okAny = cands.some(f => {
    if (f.comp === 'fr' || q.week - f.week > 2 || f.week > q.week) return false
    const ours = f.cards.filter(c => c.team === club)
    if (q.qk === 'press.cardsQ2') return q.playerId != null && ours.filter(c => c.pid === q.playerId).length === v.n && v.n >= 2
    if (q.qk === 'press.cardsQ1') return ours.length === v.n && (q.playerId == null || ours.some(c => c.pid === q.playerId))
    return ours.length === v.n
  })
  if (!okAny) fail(`MAJ-1 ${q.career} s${q.season} w${q.week} ${q.outlet}: "${q.q}"`)
}
// the same question about the same match, asked again in another week
const asked = new Map()
for (const q of H.press) {
  if (!q.qk || !/^press\.cardsQ/.test(q.qk)) continue
  const key = `${q.career}|${q.season}|${q.qv?.fx ?? '?'}|${q.playerId}|${q.qv?.n}`
  if (q.qv?.fx != null && asked.has(key)) fail(`MAJ-1 asked twice about the same match: ${key} (${asked.get(key)} and ${q.outlet})`)
  asked.set(key, q.outlet)
}
console.log(`MAJ-1: ${cardQs} card questions checked`)

// ---- N2: the sky's lines ----
let skyLines = 0
for (const m of H.matches) {
  // what the watcher has been told: rain falling, a drizzle, or neither (a
  // drizzle turning to a downpour is a real change; rain starting twice is not)
  let told = m.weather === 'Rain' || m.weather === 'Snow' ? 'rain' : 'dry'
  const at = e => `N2 ${m.career} s${m.season} w${m.week} (${m.weather}) ${e.min}': "${e.text}"`
  for (const e of m.ev) {
    if (!e.k?.startsWith('comm.sky')) continue
    skyLines++
    const k = e.k
    if (k === 'comm.skyRainClear') { if (told === 'dry') fail(`${at(e)} with no rain described`); told = 'dry' }
    if (k === 'comm.skyRainHeavy' || k === 'comm.skyRainStart') { if (told === 'rain') fail(`${at(e)} while it was already raining`); told = 'rain' }
    if (k === 'comm.skyDrizzle') { if (told !== 'dry') fail(`${at(e)}: a drizzle starting while rain was already falling`); told = 'drizzle' }
  }
}
console.log(`N2: ${skyLines} sky lines checked in ${H.matches.length} matches`)

// ---- N3: repetition ----
const byCareer = {}
for (const m of H.matches) (byCareer[m.career] ??= []).push(m)
const tryKeys = {}, allKeys = {}
let carried = 0, carriedOf = 0
for (const [c, ms] of Object.entries(byCareer)) {
  let prev = null
  for (const m of ms) {
    const ks = m.ev.filter(e => e.k && e.k.startsWith('comm.')).map(e => e.w ?? e.k)
    for (const e of m.ev) if (e.type === 'TRY' && e.k) { const kk = `${c}|${e.k}`; tryKeys[kk] = (tryKeys[kk] ?? 0) + 1 }
    for (const k of ks) { const kk = `${c}|${k}`; allKeys[kk] = (allKeys[kk] ?? 0) + 1 }
    if (prev) { const s = new Set(prev); const u = [...new Set(ks)]; carriedOf += u.length; carried += u.filter(k => s.has(k)).length }
    prev = ks
  }
}
const tries = Object.values(tryKeys)
const triesTotal = tries.reduce((a, b) => a + b, 0)
const worst = Object.entries(tryKeys).sort((a, b) => b[1] - a[1]).slice(0, 5)
// try lines heard in a window of 7 consecutive matches more than twice
let hot = 0
for (const ms of Object.values(byCareer)) {
  for (let i = 0; i + 7 <= ms.length; i++) {
    const cnt = {}
    for (const m of ms.slice(i, i + 7)) for (const e of m.ev) if (e.type === 'TRY' && e.k) cnt[e.k] = (cnt[e.k] ?? 0) + 1
    hot = Math.max(hot, ...Object.values(cnt))
  }
}
const triesOnly = H.matches.flatMap(m => m.ev.filter(e => e.type === 'TRY' && e.k).map(e => `${m.career}|${m.season}|${m.week}|${e.k}`))
// a try line repeated from the previous match of the same career
let tryCarried = 0, tryN = 0
for (const ms of Object.values(byCareer)) for (let i = 1; i < ms.length; i++) {
  const prev = new Set(ms[i - 1].ev.filter(e => e.type === 'TRY').map(e => e.k))
  for (const e of ms[i].ev) if (e.type === 'TRY' && e.k) { tryN++; if (prev.has(e.k)) tryCarried++ }
}
let sameRead = 0, readPairs = 0
const readsBy = {}
for (const r of H.reads) (readsBy[r.career] ??= []).push(r)
// the read without the man he names: the QA case was the same two sentences
// against Cape Town and Kobe, a different man each time
const bare = t => t.replace(/, and .+? is the one to test/, '')
for (const rs of Object.values(readsBy)) for (let i = 1; i < rs.length; i++) { readPairs++; if (bare(rs[i].text) === bare(rs[i - 1].text)) sameRead++ }
const distinctReads = new Set(H.reads.map(r => bare(r.text))).size
console.log(`N3: ${triesTotal} try lines; most-used try line in one career: ${worst.map(([k, n]) => `${k.split('|')[1]} x${n}`).join(', ')}`)
console.log(`N3: most times one try line was heard in any 7 matches running: ${hot}`)
console.log(`N3: try lines heard again from the match before: ${tryCarried} of ${tryN} (${(100 * tryCarried / Math.max(1, tryN)).toFixed(1)}%)`)
console.log(`N3: distinct commentary keys of a match heard in the match before: ${carried} of ${carriedOf} (${(100 * carried / Math.max(1, carriedOf)).toFixed(1)}%)`)
console.log(`N3: Friday read word for word the same as the week before: ${sameRead} of ${readPairs}; ${distinctReads} different reads in ${H.reads.length}`)
// the lines the UX run named: how many times each, per career, per 7 matches
const named = { 'comm.try8': 'grubber try', 'comm.pbpRed8': 'squeeze through a gap', 'comm.conWide': 'conversion wide', 'comm.penKickableAsk': 'penalty call', 'comm.tryIntercept3': 'picked off try' }
for (const [k, label] of Object.entries(named)) {
  let worst7 = 0, sameWording7 = 0
  for (const ms of Object.values(byCareer)) for (let i = 0; i + 7 <= ms.length; i++) {
    const evs = ms.slice(i, i + 7).flatMap(m => m.ev.filter(e => e.k === k))
    worst7 = Math.max(worst7, evs.length)
    const by = {}
    for (const e of evs) by[e.w ?? e.k] = (by[e.w ?? e.k] ?? 0) + 1
    sameWording7 = Math.max(sameWording7, ...Object.values(by), 0)
  }
  console.log(`N3: "${label}" (${k}): at most ${worst7} times in any 7 matches running, ${sameWording7} of them in the same words`)
}
console.log('openers used: ' + Object.entries(openerUse).sort().map(([k, n]) => `${k.replace('news.mr', '')} ${n}`).join(', '))
console.log(bad ? `\n${bad} contradiction(s)` : '\nNo contradictions.')
process.exit(bad ? 1 : 0)
