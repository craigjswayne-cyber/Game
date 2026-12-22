// The Test rankings against World Rugby's own figures (1.9.21, Stage 3).
//
// Discord, 8 Dec 2026: "the World Rugby ranking is calculated a bit strangely,
// like France losing 2 matches but going up places". natrank.ts is checked
// here against the official method and the official table.
import { describe, expect, it } from 'vitest'
import { HOME_EDGE, rankExchange, updateNatRank, natRankOrder } from '../src/game/natrank'
import type { Fixture, GameState } from '../src/game/model'

describe('the points exchange', () => {
  it("reproduces World Rugby's worked example under the old home rule", () => {
    // Wales 76.92 v Scotland 76.36 in Cardiff, 14 Feb 2004, won 23-10: with
    // the home side treated as three points better the gap is 3.56, and the
    // sides exchange 0.64 (world.rugby/rankings/explanation, as reproduced by
    // ultimaterugby.com). A 30-10 win would have been 0.96.
    expect(rankExchange(76.92, 76.36, 23, 10, false, 3)).toBeCloseTo(0.644, 3)
    expect(rankExchange(76.92, 76.36, 30, 10, false, 3)).toBeCloseTo(0.966, 3)
    // a draw: the better side (with the allowance) gives 0.36, a Scotland win 1.36
    expect(rankExchange(76.92, 76.36, 10, 10, false, 3)).toBeCloseTo(-0.356, 3)
    expect(rankExchange(76.92, 76.36, 10, 23, false, 3)).toBeCloseTo(-1.356, 3)
  })

  it('has no home allowance from 1 July 2026', () => {
    expect(HOME_EDGE).toBe(0)
  })

  it('lands on the official table after the weekend of 13-15 November 2026', () => {
    // World Rugby's rankings API, date 2026-11-16: points before (previousPts)
    // and after (pts), four decimals. Chile is CHI there, CHL in the game.
    const T: Record<string, [number, number]> = {
      RSA: [93.0918, 91.5316], NZL: [92.6462, 90.6462], FRA: [87.4898, 89.0500], IRE: [88.7005, 88.7005],
      ENG: [86.9949, 86.9949], SCO: [84.4050, 85.2760], AUS: [83.1154, 82.2443], ARG: [81.6192, 82.0876],
      WAL: [77.3691, 79.3691], FIJ: [77.7897, 77.7897], ITA: [76.3036, 75.8351], JPN: [75.2498, 75.2498],
      GEO: [73.9440, 74.2325], USA: [67.8009, 68.3889], POR: [70.5246, 68.2430], SAM: [65.3142, 67.5958],
      CHI: [65.8099, 67.0015], ESP: [67.7254, 66.5339], TGA: [65.8672, 65.5787], URU: [64.8555, 65.1723],
      CAN: [62.2861, 63.3755], ROU: [61.7205, 61.1326], HKG: [59.5486, 58.4592], ZIM: [58.0239, 57.7071],
    }
    // the official match feed for those days (home side first, as listed;
    // Hong Kong v Canada was in France and Zimbabwe v Uruguay in England)
    const R: [string, number, number, string][] = [
      ['FRA', 21, 19, 'RSA'], ['ITA', 14, 19, 'ARG'], ['GEO', 55, 31, 'TGA'], ['HKG', 17, 38, 'CAN'],
      ['WAL', 35, 28, 'NZL'], ['POR', 5, 36, 'SAM'], ['ZIM', 15, 20, 'URU'], ['ESP', 20, 25, 'CHI'],
      ['ROU', 24, 53, 'USA'], ['ENG', 78, 15, 'JPN'], ['IRE', 43, 15, 'FIJ'], ['SCO', 15, 12, 'AUS'],
    ]
    const now: Record<string, number> = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[0]]))
    for (const [h, hs, as, a] of R) {
      const d = rankExchange(now[h], now[a], hs, as, false)
      now[h] += d
      now[a] -= d
    }
    for (const [code, [, after]] of Object.entries(T)) expect(now[code]).toBeCloseTo(after, 2)
    // and the old three-point allowance would NOT have landed there: France's
    // home win over South Africa was worth 1.56, not 1.26
    expect(rankExchange(T.FRA[0], T.RSA[0], 21, 19, false, 3)).toBeCloseTo(1.26, 2)
  })

  it('never pays a loser or charges a winner, and is zero-sum', () => {
    for (let h = 40; h <= 100; h += 7.3) for (let a = 40; a <= 100; a += 6.1) {
      for (const [hs, as] of [[30, 10], [12, 10], [10, 12], [3, 40], [9, 9]]) {
        const d = rankExchange(h, a, hs, as, false)
        if (hs > as) expect(d).toBeGreaterThanOrEqual(0)
        if (hs < as) expect(d).toBeLessThanOrEqual(0)
        expect(Math.abs(d)).toBeLessThanOrEqual(3) // 2 x 1.5 outside a World Cup
      }
    }
  })
})

describe('a side can climb after losing', () => {
  it('when the sides above it lose more than it does', () => {
    // The player's France: two narrow defeats by better-rated sides cost
    // little (a defeat by a side ten points better costs nothing at all),
    // while Ireland and England above lose to sides far below them and give
    // away most of two points each. France goes up two places, having lost
    // twice. This is the official system working, not a bug.
    const state = { natRank: { NZL: 92, IRE: 88.4, ENG: 87.9, FRA: 87.6, RSA: 93, ITA: 76, WAL: 77 }, players: {}, clubs: {} } as unknown as GameState
    const fx = (homeId: string, homeScore: number, awayScore: number, awayId: string) =>
      ({ homeId, awayId, homeScore, awayScore, compId: 'aut', played: true }) as Fixture
    const before = natRankOrder(state).indexOf('FRA')
    const fra0 = state.natRank!.FRA
    updateNatRank(state, fx('FRA', 20, 23, 'RSA'))
    updateNatRank(state, fx('NZL', 25, 22, 'FRA'))
    updateNatRank(state, fx('IRE', 13, 18, 'ITA'))
    updateNatRank(state, fx('ENG', 17, 21, 'WAL'))
    expect(state.natRank!.FRA).toBeLessThan(fra0)
    expect(natRankOrder(state).indexOf('FRA')).toBeLessThan(before)
  })
})
