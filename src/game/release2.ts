/**
 * ---- WHAT 2.0.0 SWITCHES ON (Craig, 14 Dec 2026) ----
 *
 * "Step by step so nothing ruins the game." 2.0.0 is 1.9.22 plus a few parts of
 * the 2.0 work, and each part has one switch here. Set one to false and the
 * game is 1.9.22 again in that respect, with no other change to the code:
 *
 *   match3d        the 3D match in the club's own ground (Live3D, the match
 *                  settings choice, the Test walk-out on the ground, upright
 *                  only on phones, count-ups and haptics on the match screens,
 *                  2.0's goal-kick and change-of-ends highlight clips).
 *                  Off: 1.9.22's match screen, exactly.
 *   matchRules     2.0's conditions engine: the day through the match (rain,
 *                  wind with the ends, light, dew, mud, frost, fog), the wind
 *                  reader at the tee, kicks off the upright, the weather at
 *                  the gate, grass sides away on plastic, pitch inspections
 *                  and rearranged games, whose front row ran out. Off: every
 *                  result is main's to the bit (scripts/release2probe.ts).
 *   grounds3d      the club's 3D grounds on Infrastructure. Off: the campus map.
 *   facilityRules  2.0's facility detail on Infrastructure: what the ground is,
 *                  the next rung of each building and the builders' weeks.
 *                  (The levels, costs, build times and effects themselves are
 *                  1.9.21's in both: 2.0 did not change them.)
 *   fixSaveWarn    M3: a named warning before a save goes over another career
 *   fixStartCond   M8: a new career's squad starts back from the summer
 *   fixPhilClash   M2: a plan against the philosophy confuses the side
 *   fixFloat       M12: the board minds the red, not the float
 *   fixFreeAgent   M13: free agents show £0 wherever a value is listed
 *   fixAcademyStep C1: Academy only drops "Sign a player" from pre-season
 *   brand          the new logo and the coach's office title art. Off: 1.9.22's
 *                  badge and words and its title art.
 *
 * SAVES. Nothing here changes what a save can hold: a career played with a
 * switch on loads and plays on with it off (a rearranged game is still played,
 * a chosen philosophy is kept and simply not charged). The migrations in
 * save.ts always run.
 *
 * A switch is read where the behaviour happens, every time, so a probe can turn
 * one off at run time (setRelease2). The development server also reads
 * localStorage 'phase.r2' (JSON, e.g. {"match3d":false}) so a screen can be
 * checked both ways; a built game ignores it.
 */
export interface Release2 {
  match3d: boolean
  matchRules: boolean
  grounds3d: boolean
  facilityRules: boolean
  fixSaveWarn: boolean
  fixStartCond: boolean
  fixPhilClash: boolean
  fixFloat: boolean
  fixFreeAgent: boolean
  fixAcademyStep: boolean
  brand: boolean
}

/** THE SWITCHES FOR THE BUILD. Change a value here to take a part out of 2.0.0. */
export const RELEASE2_DEFAULTS: Readonly<Release2> = {
  match3d: true,
  matchRules: true,
  grounds3d: true,
  facilityRules: true,
  fixSaveWarn: true,
  fixStartCond: true,
  fixPhilClash: true,
  fixFloat: true,
  fixFreeAgent: true,
  fixAcademyStep: true,
  brand: true,
}

/** the switches as the game reads them */
export const R2: Release2 = { ...RELEASE2_DEFAULTS }

/** for probes: set some switches (the rest keep their values); returns the old ones */
export function setRelease2(p: Partial<Release2>): Release2 {
  const old = { ...R2 }
  Object.assign(R2, p)
  return old
}
/** every switch off: 1.9.22 */
export const ALL_OFF: Release2 = Object.fromEntries(Object.keys(RELEASE2_DEFAULTS).map(k => [k, false])) as unknown as Release2

// the development server's own override, for checking a screen both ways (typed
// loosely: vite.config.ts reads this file too, where there is no DOM)
try {
  const dev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV
  const ls = (globalThis as unknown as { localStorage?: { getItem(k: string): string | null } }).localStorage
  const raw = dev && ls ? ls.getItem('phase.r2') : null
  if (raw) Object.assign(R2, JSON.parse(raw) as Partial<Release2>)
} catch { /* no storage, or not JSON: the build's switches */ }
