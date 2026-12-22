/**
 * ---- THE CORNER, HELD UP AND THE TMO (1.9.21, feedback of 11 Dec 2026) ----
 *
 * A player: "Genuinely completely remove the held up tries, they seem to be
 * so badly distributed and every single penalty lineout ends up being a
 * driving maul which seems to always fail ... the TMO check is always bad and
 * is always nothing to do with what's on the screen."
 *
 * Over AI matches (neither side the manager's), watched, this reports:
 *   - corner calls a match, how each was played (maul, off the top, peel)
 *     and what came of it (try, held up, "use it" and what followed, another
 *     penalty, the ball lost), and points per corner call against points per
 *     shot at goal (all shots, and those from inside the 22);
 *   - held-up tries a match, open play and maul;
 *   - TMO reviews and tries ruled out a match, by reason and by try origin,
 *     and that no reason is ever given for a try it cannot apply to;
 *   - that the clip of a reviewed try shows what the review is about (a maul
 *     for a maul, the corner for a touchline or a final pass, a kick for
 *     offside at the kick), and that a try ruled out is never a TRY line and
 *     never moves the score.
 *
 *   npx vite-node scripts/maulprobe.ts      (PROBE_QUICK=1: 300 matches; else 1,000)
 */
import { newGame } from '../src/game/newgame'
import { simMatch } from '../src/game/matchEngine'
import { SET_TAP } from '../src/game/match/kicking'
import { TMO_REASONS } from '../src/game/match/scoring'
import { mulberry32 } from '../src/game/rng'
import type { MatchEvent } from '../src/game/model'
import { buildClip, momentAt } from '../src/ui/highlight/build'
import { check, done, ok } from './lib/probe'

// 2000 MATCHES (2.0.0): tries from anywhere moved the stream, and at 1000 the held-up
// share came out 17.8% (its uniform draw a little lumpy, p 0.03); 2000 read 22.6%
// (the quick run too: at 300 matches, 86 mauls, one lumpy stretch read 10.5%)
const N = Number(process.env.MAUL_N ?? 2000)
const WORLDS: [string, number][] = [['bayonne', 11], ['toulouse', 22], ['leicester', 33], ['leinster', 44], ['northampton', 55]]

type Corner = { play: string; out: string; pts: number; up: number }
const corners: Corner[] = []
const posts: { up: number; pts: number }[] = []
SET_TAP.corner = r => corners.push({ play: r.play, out: r.out, pts: r.pts, up: r.up })
SET_TAP.posts = (_s, up, pts) => posts.push({ up, pts })

let n = 0, tries = 0
let heldOpen = 0, heldMaul = 0, heldUseIt = 0
let reviews = 0, ruledOut = 0, fwdReviews = 0, fwdOut = 0
const byReason: Record<string, [number, number]> = {}
const byFrom: Record<string, [number, number]> = {}
let misfit = 0, clipBad = 0, notryBad = 0, clipsChecked = 0
const bad: string[] = []
const colours = { home: ['#c00', '#fff'] as [string, string], away: ['#00c', '#fff'] as [string, string] }
const labels = { try: 'TRY', review: 'TMO', notry: 'NO TRY', good: 'GOOD', wide: 'WIDE', turnover: 'LOST', saved: 'SAVED', heldup: 'HELD UP' }

for (const [club, seed] of WORLDS) {
  const g = newGame(club, 'Maul', seed)
  const fxs = g.fixtures.filter(f => g.clubs[f.homeId] && g.clubs[f.awayId] && !f.stage && f.compId !== 'fr'
    && f.homeId !== g.userClubId && f.awayId !== g.userClubId).slice(0, Math.ceil(N / WORLDS.length))
  fxs.forEach((fx, i) => {
    const ev: MatchEvent[] = simMatch(g, fx, mulberry32(seed * 9311 + i), true).events
    n++
    ev.forEach((e, j) => {
      const k = e.k ?? ''
      if (e.type === 'TRY') tries++
      if (k === 'comm.maulHeldUp') heldMaul++
      // the goal-line siege's held-up ends are held-up tries in open play too
      // (release2 goalSiege, 16 Dec: it shares out the try chance near the line)
      if (/^comm\.heldUp\d$/.test(k) || /^comm\.siegeHeld\d$/.test(k)) {
        // a held-up in the phase after a maul that stalled is the "use it" play's
        if (ev.slice(Math.max(0, j - 3), j).some(x => /^comm\.maulUseIt\d$/.test(x.k ?? ''))) heldUseIt++
        else heldOpen++
      }
      const rv = /^comm\.tmoReview(Fwd)?(\d)$/.exec(k)
      if (!rv) return
      const fwd = !!rv[1]
      const q = fwd ? 'fwd' : rv[2]
      const from = String(e.v?.from ?? 'unknown')
      const verdict = ev[j + 1]
      const out = verdict?.fx === 'NOTRY'
      if (fwd) { fwdReviews++; if (out) fwdOut++ } else { reviews++; if (out) ruledOut++ }
      ;(byReason[q] ??= [0, 0])[0]++; if (out) byReason[q][1]++
      ;(byFrom[from] ??= [0, 0])[0]++; if (out) byFrom[from][1]++
      // a reason the try's origin cannot have
      const allowed = TMO_REASONS[from]
      if (!fwd && (!allowed || !allowed.includes(Number(q)))) { misfit++; if (bad.length < 6) bad.push(`reason ${q} for a ${from} try`) }
      if (fwd && from !== 'unknown' && !['phase', 'kick', 'useit', 'top', 'tap', 'lineout', 'scrum'].includes(from)) { misfit++; if (bad.length < 6) bad.push(`forward pass for a ${from} try`) }
      // the verdict: a try ruled out is a SUB line and leaves the score
      if (out) {
        if (verdict.type === 'TRY' || verdict.homeScore !== e.homeScore || verdict.awayScore !== e.awayScore) {
          notryBad++; if (bad.length < 6) bad.push(`ruled-out try at ${verdict.min}' is a ${verdict.type} line or moved the score`)
        }
      }
      // the clip of the moment shows what the review is about
      if (!verdict) return
      const kind = momentAt(ev, j + 1, fx.homeId, 'key')
      if (kind !== 'try' && kind !== 'notry') { clipBad++; if (bad.length < 6) bad.push(`no clip for the verdict after ${k}`); return }
      const spec = buildClip(ev, j + 1, kind, fx.homeId, () => undefined, colours, labels, () => 'Name')
      clipsChecked++
      const why: string[] = []
      if ((from === 'maul' || from === 'peel') && spec.style !== 'maul') why.push(`a ${from} try drawn as ${spec.style}`)
      if (spec.style === 'maul' && ['2', '3', '4', '5', '6', 'fwd'].includes(q)) why.push(`reason ${q} on a maul clip`)
      if ((q === '3' || q === '4') && spec.style !== 'move' && Math.min(spec.finish.y, 70 - spec.finish.y) > 10) why.push(`reason ${q} finished ${spec.finish.y.toFixed(0)} m in from touch`)
      if (q === '5' && !['chip', 'grubber', 'crossfield'].includes(spec.style)) why.push(`offside at the kick on a ${spec.style} clip`)
      if (spec.reviewLine !== j) why.push('the review is not in the clip')
      if (why.length) { clipBad++; if (bad.length < 6) bad.push(why.join('; ')) }
    })
  })
}

const pct = (a: number, b: number) => b ? `${(100 * a / b).toFixed(1)}%` : '-'
const per = (a: number) => (a / n).toFixed(3)
console.log(`\n${n} AI matches, ${tries} tries (${(tries / n).toFixed(2)} a match)`)

console.log(`\nCORNER CALLS: ${corners.length} (${per(corners.length)} a match)`)
const plays = [...new Set(corners.map(c => c.play))]
for (const p of plays) {
  const cs = corners.filter(c => c.play === p)
  const outs: Record<string, number> = {}
  for (const c of cs) outs[c.out] = (outs[c.out] ?? 0) + 1
  console.log(`  ${p.padEnd(5)} ${String(cs.length).padStart(5)} (${pct(cs.length, corners.length)}), ${(cs.reduce((s, c) => s + c.pts, 0) / cs.length).toFixed(2)} pts a call: `
    + Object.entries(outs).sort((a, b) => b[1] - a[1]).map(([o, c]) => `${o} ${c} (${pct(c, cs.length)})`).join(', '))
}
const cornerPts = corners.reduce((s, c) => s + c.pts, 0) / Math.max(1, corners.length)
const postsPts = posts.reduce((s, c) => s + c.pts, 0) / Math.max(1, posts.length)
const close = posts.filter(p => p.up >= 78)
const postsClose = close.reduce((s, c) => s + c.pts, 0) / Math.max(1, close.length)
const tryOuts = corners.filter(c => c.out === 'try' || c.out === 'useit-try').length
console.log(`  points per corner call ${cornerPts.toFixed(2)} (a try from ${pct(tryOuts, corners.length)} of calls)`)
console.log(`  points per shot at goal ${postsPts.toFixed(2)} (${posts.length} shots), inside the 22 ${postsClose.toFixed(2)} (${close.length})`)
const mauls = corners.filter(c => c.play === 'maul')
const mHeld = mauls.filter(c => c.out === 'heldup').length
console.log(`  mauls held up over the line: ${mHeld} of ${mauls.length} (${pct(mHeld, mauls.length)})`)

console.log(`\nHELD UP a match: open play ${per(heldOpen)}, maul ${per(heldMaul)}, after "use it" ${per(heldUseIt)}, all ${per(heldOpen + heldMaul + heldUseIt)}`)

console.log(`\nTMO: ${per(reviews)} reviews a match, ${per(ruledOut)} tries ruled out; forward pass ${per(fwdReviews)} checked, ${per(fwdOut)} ruled out; all ruled out ${per(ruledOut + fwdOut)}`)
console.log('  by reason (reviews, ruled out): ' + Object.entries(byReason).sort().map(([q, [a, b]]) => `${q} ${a}/${b}`).join(', '))
console.log('  by origin (reviews, ruled out): ' + Object.entries(byFrom).sort().map(([q, [a, b]]) => `${q} ${a}/${b}`).join(', '))
console.log(`  clips checked ${clipsChecked}`)
for (const b of bad) console.log(`  ! ${b}`)

const plain = corners.length ? mauls.length / corners.length : 0
check(corners.length > n * 0.15, 'corner calls are made (more than one in seven matches)', () => `${corners.length}`)
check(plain >= 0.5 && plain <= 0.85, 'most corner calls are a maul, not all of them', () => pct(mauls.length, corners.length))
check(plays.includes('top') && plays.includes('peel'), 'the corner is also played off the top and with a peel')
const mh = mauls.length ? mHeld / mauls.length : 0
check(mh >= 0.17 && mh <= 0.33, 'a maul is held up over the line about 3 times in 12', () => pct(mHeld, mauls.length))
const useIt = mauls.filter(c => c.out.startsWith('useit')).length
check(useIt > mauls.length * 0.1, 'a stalled maul is used: the ball goes out to the backs', () => `${useIt} of ${mauls.length}`)
check(Math.abs(cornerPts - postsClose) < 1.6, 'the corner and the posts are both live options (within 1.6 points a call from inside the 22)',
  () => `${cornerPts.toFixed(2)} v ${postsClose.toFixed(2)}`)
const held = (heldOpen + heldMaul + heldUseIt) / n
check(held >= 0.25 && held <= 0.55, 'held-up tries are occasional: one every two to three matches', () => held.toFixed(3))
const out = (ruledOut + fwdOut) / n
check(out >= 0.12 && out <= 0.3, 'about 0.2 tries a match ruled out by the TMO', () => out.toFixed(3))
check((reviews + fwdReviews) / n <= 1.15, 'TMO try reviews no more often than before (1.07 a match)', () => per(reviews + fwdReviews))
ok(misfit === 0, `no review reason given for a try it cannot apply to (${misfit})`)
ok(notryBad === 0, `a try ruled out is never a TRY line and never moves the score (${notryBad})`)
check(clipsChecked > 50 && clipBad === 0, `the clip shows what the review is about (${clipBad} of ${clipsChecked} wrong)`)
done('MAUL PROBE', 'the corner has options, held-up tries are occasional, and the TMO checks what was shown')
