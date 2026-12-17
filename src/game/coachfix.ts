/**
 * ---- THE FIXES: what the assistant wants changed before next week ----
 *
 * User: "on coaches verdict it should outline what the two fixes would be etc so
 * the player can keep tweaking the tactics."
 *
 * The verdict said "Fine margins. Fix two moments and that is our game," which is
 * something a coach says on television, not something a manager can act on. It
 * named nothing, so the only way to improve was to guess which dial the engine
 * cared about. This turns the same match data into two specific instructions, and
 * every one of them points at a control that exists: a slider on the in-match
 * panel, a page on the Tactics screen, a shirt on Selection.
 *
 * Three rules the list obeys:
 *
 *   IT IS THE SAME NUMBERS THE SCREEN SHOWS. The unit percentages were computed
 *     inline in MatchDay and would have been recomputed here, which is how a
 *     verdict ends up saying 39% while the row above it says 44%. unitBattles is
 *     the one place that maths lives, and both read it.
 *
 *   NO RNG. Not the match stream, not a fresh one. This is a reading of a
 *     finished match, so the same match must always produce the same advice - and
 *     the live match rng is mid-stream at full time, so touching it would move
 *     every commentary line that follows.
 *
 *   ONE FIX PER SUBJECT. An empty tank at full time and an unused bench are the
 *     same complaint twice; a list of two that says one thing is a list of one.
 *     Candidates carry a tag and the best of each tag survives.
 *
 *   READ AT FULL TIME, NEVER WRITTEN DOWN. Only the TAGS reach the save
 *     (game.fixHw, so next week can mark the homework); every sentence is
 *     rebuilt from them each time the card renders, which is why a verdict
 *     written in English can be re-read in French. See docs/i18n.md.
 */
import type { GameState, Tactic } from './model'
import { MAX_SUBS, matchStats } from './matchEngine'
import type { LiveCtx, SideCtx } from './matchEngine'
import { t } from './i18n'
import { natPlanOf } from './natcamp'
import { LEVERS, WHY_MIN, buildEvidence, htHurt, pointsAfter, possPct, sidesOf, significance, type Follow } from './evidence'

/** MAX_SUBS as a word for prose, so the advice can never disagree with the
 *  engine's cap again. Falls back to digits if the cap ever outgrows the list. */
const capWord = () => MAX_SUBS <= 10 ? t(`coachfix.num${MAX_SUBS}`) : String(MAX_SUBS)

type UnitKey = 'scrum' | 'lineout' | 'breakdown'

interface UnitBattle {
  key: UnitKey
  label: string
  /** share of the contest won, 22-78 */
  pct: number
  /** a token, not a phrase: 'dominated' | 'edged' | 'even' | 'shaded' | 'bullied'.
   *  The screen builds the whole half-sentence from it, because 'we edged it' and
   *  'ils l'ont emporté de peu' do not put the subject in the same place. */
  verdict: string
}

/** keys, not words - MatchDay calls t() on them */
const UNIT_LABEL: Record<UnitKey, string> = {
  scrum: 'matchday.h2hScrum', lineout: 'matchday.h2hLineout', breakdown: 'matchday.h2hBreakdown',
}
const UNIT_LOWER: Record<UnitKey, string> = {
  scrum: 'coachfix.unitScrumLower', lineout: 'coachfix.unitLineoutLower', breakdown: 'coachfix.unitBreakdownLower',
}

/** A pack's strength across the ticks played so far, not just the last one.
 *  An AI side's units now follow its replacements (matchEngine fieldChanged),
 *  so reading them at full time judged the scrum on the eight who finished
 *  it: a side that shoved for an hour and then emptied a thin bench read as
 *  beaten. A match not yet started, or begun by an older build, falls back to
 *  the units as they stand. */
function overMatch(side: SideCtx, key: UnitKey): number {
  const a = side.setAcc
  return a && a.n > 0 ? a[key] / a.n : side.units[key]
}

/** The three set-piece contests, as percentages.
 *
 *  The per-fixture wobble is a hash of the fixture id, so the same edge reads
 *  differently week to week without ever being random. */
export function unitBattles(ctx: LiveCtx, mine: SideCtx, opp: SideCtx): UnitBattle[] {
  const keys: [UnitKey, number][] = [['scrum', 1], ['lineout', 2], ['breakdown', 3]]
  // THE SET PIECE IS READ OFF THE TABLE THE MANAGER SEES (1.8.15). This was
  // a paper read of the two packs plus a hashed wobble, printed as "Scrum:
  // 43% won" beside a stats table showing our scrum winning six to their four
  // (first-time-player pass). For scrum and lineout it is now the share of
  // all the set pieces in the match that we won - ours kept plus theirs
  // taken - from matchStats, the same numbers as the table. The breakdown has
  // no table line, so it keeps the read of the units.
  const st = matchStats(ctx)
  const me = mine === ctx.home ? 0 : 1, them = 1 - me
  const share = (won: [number, number], lost: [number, number]) => {
    const all = won[0] + won[1] + lost[0] + lost[1]
    return all >= 4 ? Math.round(((won[me] + lost[them]) / all) * 100) : null
  }
  const counted: Partial<Record<UnitKey, number | null>> = {
    // THE SCRUM ON OUR OWN BALL (overnight play test, Major 2): the share of all
    // scrums blamed the front row of a side that kept every feed it had but had
    // fewer of them ("38% won, bullied" with five of five kept). The scrum is now
    // judged on the share of our own feeds we kept.
    scrum: (() => {
      const feeds = st.scrumsWon[me] + st.scrumsLost[me]
      return feeds >= 3 ? Math.round((st.scrumsWon[me] / feeds) * 100) : null
    })(),
    lineout: share(st.lineoutsWon, st.lineoutsLost),
  }
  return keys.map(([key, salt]) => {
    const jit = ((((ctx.fx.id * 2654435761) >>> 0) + salt * 977) % 9) - 4
    const read = counted[key]
    const pct = read != null ? Math.max(22, Math.min(78, read))
      : Math.max(22, Math.min(78, Math.round(50 + (overMatch(mine, key) - overMatch(opp, key)) * 5.5 + jit)))
    const verdict = pct >= 57 ? 'dominated' : pct >= 52 ? 'edged' : pct > 48 ? 'even'
      : pct > 43 ? 'shaded' : 'bullied'
    return { key, label: UNIT_LABEL[key], pct, verdict }
  })
}

interface CoachFix {
  /** what happened, with the number that proves it */
  head: string
  /** the change, naming a real control */
  how: string
  /** which subject it belongs to, so the next verdict can mark the homework */
  tag: FixTag
}

export type FixTag = 'setpiece' | 'discipline' | 'attack' | 'territory' | 'kicking' | 'fitness' | 'admin'
type Tag = FixTag
interface Cand extends CoachFix { score: number }

/**
 * What to call each subject in a sentence.
 *
 * Deliberately the thing that was WRONG rather than the dial that fixes it: a
 * manager remembers being told his lineout was a shambles, not that candidate
 * tag 'setpiece' scored 4.4.
 */
export const FIX_LABEL: Record<FixTag, string> = {
  setpiece: 'coachfix.fixSetpiece',
  discipline: 'coachfix.fixDiscipline',
  attack: 'coachfix.fixAttack',
  territory: 'coachfix.fixTerritory',
  kicking: 'coachfix.fixKicking',
  fitness: 'coachfix.fixFitness',
  admin: 'coachfix.fixAdmin',
}

/**
 * Mark last week's homework.
 *
 * The audit's read was that the two fixes were a lecture rather than a loop: the
 * coach names two jobs, the manager does them or does not, and nothing ever
 * mentions it again. This is the other half. A subject the coach raised last time
 * and cannot raise now is FIXED - not because the manager necessarily did the
 * thing suggested, but because whatever he did, the number stopped screaming.
 * A subject still on the list is not.
 *
 * Never a reward or a penalty in the engine. The manager's league position is the
 * reward, and a board that hands out confidence for obeying its own coach would be
 * marking its own homework twice.
 */
/** Tags that describe SOMETHING THE MANAGER DOES, not something the scoreboard
 *  shows. Silence does not prove these were done.
 *
 *  Every other tag is an outcome - the set piece held, the discipline improved,
 *  the kicks went over - and for those, the complaint not firing again IS the
 *  evidence, because the complaint measures the outcome directly.
 *
 *  'fitness' is not like that. Its label is "using the bench", and its
 *  complaint only speaks under conditions of its own (a fatigue gap, a certain
 *  number of changes). A match where those conditions simply never arose looked
 *  identical to a match where the manager had gone to his bench, so the card
 *  congratulated him either way. Reported from a real save: "I didn't make any
 *  subs and it said I completed my goal."
 *
 *  So this one asks for proof, and gets it from ctx.subsUsed. */
const ACTION_TAGS: ReadonlySet<FixTag> = new Set<FixTag>(['fitness'])

export function gradeFixes(
  prev: readonly FixTag[],
  now: readonly FixTag[],
  /** What the manager actually did this match. A tag in ACTION_TAGS cannot be
   *  graded as done without a true here; anything absent is treated as not
   *  done, which is the safe direction - a job wrongly still open costs a
   *  reminder, a job wrongly closed costs the card its credibility. */
  did: Partial<Record<FixTag, boolean>> = {},
): {
  fixed: FixTag[]
  missed: FixTag[]
} {
  const open = new Set(now)
  // 'admin' is the coach saying nothing broke, so it is never homework
  // (`tag`, not `t`: t() is the translator and a shadow here would be silent)
  const homework = prev.filter(tag => tag !== 'admin')
  const done = (tag: FixTag) =>
    !open.has(tag) && (!ACTION_TAGS.has(tag) || did[tag] === true)
  return {
    fixed: homework.filter(done),
    missed: homework.filter(tag => !done(tag)),
  }
}

/** MARK THE HOMEWORK AGAINST EVERY COMPLAINT THE MATCH STILL RAISES, not
 *  only the two that made the card (1.8.5, scripts/onestoryprobe.ts). A job
 *  is sorted when the coach would not raise it at all: graded against the
 *  two shown, the cards lost the second seat to the bench and were marked
 *  sorted in a match with a man in the bin. Using the bench still needs
 *  the two changes made (ACTION_TAGS). */
export function gradeHomework(
  game: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, tactic: Tactic | null, prev: readonly FixTag[],
  /** the card's own follow-up line on the last match, when it has one */
  follow?: Pick<Follow, 'cause' | 'trend'> | null,
): { fixed: FixTag[]; missed: FixTag[] } {
  const open = coachFixes(game, ctx, mine, opp, tactic, 99).map(f => f.tag)
  const g = gradeFixes(prev, open, { fitness: benchOn(ctx, mine) >= 2 })
  // ONE VERDICT ON THE SET PIECE (1.9.1, onestoryprobe). The fix reads the
  // share of the match's set pieces won and files a lost breakdown under the
  // same tag; the follow-up counts our own scrums and lineouts lost. So a card
  // could say "own scrums and lineouts lost: 6 to 2, improved" above "the set
  // piece is still not sorted". When the follow-up has judged the set piece,
  // the homework takes its word.
  if (follow?.cause === 'set' && prev.includes('setpiece')) {
    const sorted = follow.trend === 'improved' ? true : follow.trend === 'worse' ? false : null
    if (sorted != null) {
      const fixed: FixTag[] = g.fixed.filter(x => x !== 'setpiece'), missed: FixTag[] = g.missed.filter(x => x !== 'setpiece')
      ;(sorted ? fixed : missed).push('setpiece')
      return { fixed, missed }
    }
  }
  return g
}

/** One line of English for a grade, or null when there is nothing to report. */
export function gradeLine(fixed: readonly FixTag[], missed: readonly FixTag[]): string | null {
  // `tag`, not `t`: t() is the translator
  const list = (ts: readonly FixTag[]) => ts.map(tag => t(FIX_LABEL[tag])).join(t('coachfix.gradeJoin'))
  // the labels are written to sit mid-sentence ("we asked about the set piece"),
  // so one that opens a sentence needs its capital. Caught by fixprobe reading
  // its own output: "two things. the set piece is sorted."
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  if (fixed.length && missed.length) {
    return t('coachfix.gradeBoth', { fixed: cap(list(fixed)), missed: cap(list(missed)) })
  }
  if (fixed.length) {
    return fixed.length > 1
      ? t('coachfix.gradeAllDone', { fixed: list(fixed) })
      : t('coachfix.gradeOneDone', { fixed: cap(list(fixed)) })
  }
  if (missed.length) {
    return missed.length > 1
      ? t('coachfix.gradeBothMissed', { missed: cap(list(missed)) })
      : t('coachfix.gradeOneMissed', { missed: list(missed) })
  }
  return null
}

/**
 * Up to `want` things to change, worst first.
 *
 * Always returns something. A side that won by thirty still has a next opponent,
 * and "nothing to fix" teaches the manager that the panel is decoration.
 */
/** EVERY BENCH SHIRT THAT TOOK THE FIELD (1.8.15). ctx.subsUsed counts the
 *  manager's tactical changes only, so a match with three men on for injuries
 *  and head assessments told him "No replacements used out of eight" under a
 *  header reading five changes left (first-time-player pass). Fresh legs are
 *  fresh legs whoever sent them on. */
function benchOn(ctx: LiveCtx, mine: SideCtx): number {
  const played = mine.lineup.slice(15).filter(id => id != null && mine.ratings.has(id)).length
  return Math.max(ctx.subsUsed, played)
}

const NAT_HOW: Record<string, string> = {
  'coachfix.howScrum': 'coachfix.nat_howScrum',
  'coachfix.howLineout': 'coachfix.nat_howLineout',
  'coachfix.howBreakdown': 'coachfix.nat_howBreakdown',
  'coachfix.howBreakdownSel': 'coachfix.nat_howBreakdownSel',
  'coachfix.attHowWide': 'coachfix.nat_attHowWide',
  'coachfix.discHowLow': 'coachfix.nat_discHowLow',
  'coachfix.lateHowMany': 'coachfix.nat_lateHowMany',
  'coachfix.tankHow': 'coachfix.nat_tankHow',
  'coachfix.teeHow': 'coachfix.nat_teeHow',
  'coachfix.terrHowElse': 'coachfix.nat_terrHowElse',
  'coachfix.wonHow': 'coachfix.nat_wonHow',
  'coachfix.lostHow': 'coachfix.nat_lostHow',
}

export function coachFixes(
  game: GameState, ctx: LiveCtx, mine: SideCtx, opp: SideCtx, tactic: Tactic | null, want = 2,
): CoachFix[] {
  const c: Cand[] = []
  // A TEST SIDE HAS NO ROLES TAB (QA, 1.9.15). The national coach has his
  // XV, the national plan's four dials, a captain and a camp focus, so every
  // fix that pointed at a club screen says the same thing in those terms
  const national = !game.clubs[mine.teamId]
  const H = (k: string) => (national ? NAT_HOW[k] ?? k : k)
  const dials: { aggression: number; style: number; kicking: number } | null = tactic ?? (national ? natPlanOf(game) : null)
  const units = unitBattles(ctx, mine, opp)
  const poss = possPct(ctx, mine)
  const margin = mine.score - opp.score
  const cards = ctx.events.filter(e => (e.type === 'YC' || e.type === 'RC') && e.teamId === mine.teamId)
  // ONE DIAL, ONE WAY (1.8.5, scripts/onestoryprobe.ts). What the half-time
  // chip asked of a dial (evidence.ts LEVERS), and whether Physicality is
  // already a problem today, so no fix sends a dial back the other way: the
  // breakdown's "push Physicality up" sat beside the cards' "pull it under
  // fifty", and after the chip's "bring Physicality down"; the territory
  // fix's "bring Kicking down" after the chip's "push Kicking up".
  const fresh = benchOn(ctx, mine)
  const htLever = LEVERS[htHurt(ctx.htEv) ?? 'read']
  const ev = buildEvidence(game, ctx)
  const physCosts = cards.length > 0 || htLever?.dial === 'aggression'
    || (!!ev && significance(ev).pen <= -WHY_MIN)

  // ---- the set piece: the worst of the three, if it actually lost ------------
  const worst = [...units].sort((a, b) => a.pct - b.pct)[0]
  if (worst && worst.pct < 49) {
    const how: Record<UnitKey, string> = {
      scrum: 'coachfix.howScrum', lineout: 'coachfix.howLineout', breakdown: 'coachfix.howBreakdown',
    }
    c.push({
      tag: 'setpiece', score: (50 - worst.pct) * 2.2,
      head: t('coachfix.spHead', {
        unit: t(worst.label), pct: worst.pct,
        verdict: t(worst.verdict === 'bullied' ? 'coachfix.spBullied' : 'coachfix.spShaded'),
      }),
      how: t(H(worst.key === 'breakdown' && physCosts ? 'coachfix.howBreakdownSel' : how[worst.key])),
    })
  }

  // ---- discipline: cards are the most expensive thing on this list -----------
  const sendings = cards.filter(e => e.type === 'RC')
  const reds = sendings.length
  const yellows = cards.length - reds
  if (cards.length) {
    // name him. "Ten minutes a man short" is a statistic; "Curtis Langdon spent
    // ten minutes in the bin" is a selection decision the manager can make.
    //
    // AND NAME THE RIGHT HIM. This took the first card of the afternoon and put
    // that name into whichever sentence the match called for, so an early yellow
    // followed by somebody else's red printed "Tom Lockett sent off" about a man
    // who finished the game. The subject of the sentence is the man it is about:
    // the one sent off when there was a sending-off, the one binned otherwise.
    // Found by scripts/journeyprobe.ts reading the verdict back against the
    // cards the commentary actually showed.
    const subject = sendings[0] ?? cards[0]
    const who = subject.playerId != null ? game.players[subject.playerId]?.name : undefined
    c.push({
      tag: 'discipline', score: reds * 62 + yellows * 24,
      head: reds
        ? (who ? t('coachfix.discRedWho', { player: who }) : t('coachfix.discRed'))
        : yellows === 1
          ? (who ? t('coachfix.discYcWho', { player: who }) : t('coachfix.discYc'))
          : t('coachfix.discYcMany', { n: yellows, mins: yellows * 10 }),
      how: dials && dials.aggression >= 55
        ? t('coachfix.discHowHigh', { n: dials.aggression })
        : t(H('coachfix.discHowLow')),
    })
  }

  // ---- all the ball, none of the points --------------------------------------
  if (poss >= 53 && mine.tries <= 1) {
    c.push({
      tag: 'attack', score: (poss - 50) * 1.4 + (2 - mine.tries) * 9,
      head: t(mine.tries === 1 ? 'coachfix.attHeadOne' : 'coachfix.attHeadNone', { poss }),
      how: dials && dials.style <= 45
        ? t('coachfix.attHowNarrow', { n: dials.style })
        : t(H('coachfix.attHowWide')),
    })
  }

  // ---- starved of it instead -------------------------------------------------
  if (poss <= 44) {
    c.push({
      tag: 'territory', score: (48 - poss) * 1.8,
      head: t('coachfix.terrHead', { poss }),
      // kicking pushed up at the break to get out of our own 22, as the chip
      // asked: the trade is named, not undone
      how: dials && dials.kicking >= 55
        ? t(htLever?.dial === 'kicking' ? 'coachfix.terrHowTrade' : 'coachfix.terrHowKick', { n: dials.kicking })
        : t(H('coachfix.terrHowElse')),
    })
  }

  // ---- the last twenty ------------------------------------------------------
  // the opposition's points after the hour, for spotting a side that empties
  const lateAgainst = pointsAfter(ctx, opp, 60)
  if (lateAgainst >= 10) {
    c.push({
      tag: 'fitness', score: lateAgainst * 2.4,
      head: t('coachfix.lateHead', { n: lateAgainst }),
      how: fresh <= 2
        ? t('coachfix.lateHowFew', {
          changes: fresh === 0 ? t('coachfix.lateNone') : t('coachfix.lateSome', { n: fresh }),
        })
        : t(H('coachfix.lateHowMany')),
    })
  }

  // ---- the tee ---------------------------------------------------------------
  const myTries = ctx.events.filter(e => e.type === 'TRY' && e.teamId === mine.teamId).length
  const myCons = ctx.events.filter(e => e.type === 'CON' && e.teamId === mine.teamId).length
  const missed = Math.max(0, myTries - myCons)
  if (missed >= 2 || (missed === 1 && Math.abs(margin) <= 2)) {
    c.push({
      tag: 'kicking', score: missed * 11 + (Math.abs(margin) <= 2 ? 12 : 0),
      head: missed === 1 ? t('coachfix.teeHeadOne') : t('coachfix.teeHeadMany', { n: missed }),
      how: t(H('coachfix.teeHow')),
    })
  }

  // ---- the tank at full time, RELATIVE TO THEIRS -----------------------------
  //
  // This one took two goes, and both misses are worth recording because they are
  // the same mistake at different sizes.
  //
  // The first cut read the absolute number, and eighty minutes drains everyone:
  // "the fifteen finished on 2% in the tank" was true in all fourteen matches the
  // probe played and sat at the top of every list. The second cut compared it to
  // the opposition's tank, which was better but still fired twelve times in
  // fourteen, because a side that empties its bench is ALWAYS fresher at the end
  // than one that does not. It was measuring the bench, and the bench already has
  // its own entry two blocks down.
  //
  // So this only speaks when the manager HAS emptied his bench and the gap is
  // still stark. Then it is a genuine third finding: not "use your replacements"
  // but "your squad cannot last eighty minutes."
  const tankOf = (side: SideCtx) => {
    const on = [...side.onPitch]
    return on.length ? on.reduce((s, id) => s + (side.energy.get(id) ?? 100), 0) / on.length : 100
  }
  const tank = tankOf(mine)
  const theirTank = tankOf(opp)
  // Three or more used, against a bench of eight rather than the old five: the
  // complaint is about a manager who HAS gone to his bench and is still being
  // out-run, not about one who has barely started.
  if (fresh >= 3 && theirTank - tank >= 20) {
    c.push({
      tag: 'fitness', score: (theirTank - tank) * 1.1,
      head: t('coachfix.tankHead', { subs: fresh, mine: Math.round(tank), theirs: Math.round(theirTank) }),
      how: t(H('coachfix.tankHow')),
    })
  }

  // ---- the bench you paid for -----------------------------------------------
  // The count comes from MAX_SUBS, not prose. This line said "out of five" for
  // two rounds after the bench grew to eight (F4), because the number lived in a
  // sentence where no compiler could see it. Found by the RC battery, not a
  // player, which is pure luck: the advice was telling a manager he had five
  // changes when three more sat behind them.
  // AND THE ADVICE HAS TO MATCH THE MEASUREMENT. This told the manager to empty
  // the bench - all eight changes - and emptying the bench measured 2.5 points a
  // match WORSE than making none. A hint system that recommends a loss is worse
  // than no hint system, because the player trusts it. The engine's freshness
  // band has been widened so the changes are worth making; the number it names
  // is now the number that wins.
  if (fresh < 2) {
    c.push({
      // the score stays where it was: this candidate shares its 'fitness' tag
      // with the late-points complaint and loses the seat to it whenever the
      // opposition scored after the hour, so dropping it made the bench line
      // stop surfacing at all (fixprobe, eight matches, never seen)
      tag: 'fitness', score: 16 - fresh * 5,
      // the head keeps 'out of ${CAP_WORD}' deliberately: the cap derives from
      // MAX_SUBS so the sentence cannot drift from the real bench size the way
      // 'out of five' did for two rounds after the bench grew to eight, and
      // scripts/fixprobe.ts holds it there by reading the sentence back
      head: t(fresh === 0 ? 'coachfix.benchHeadNone' : 'coachfix.benchHeadOne', { cap: capWord() }),
      how: t('coachfix.benchHow', { cap: capWord() }),
    })
  }

  // ---- the admin nobody has done, which is always worth saying --------------
  if (tactic) {
    const roles = (tactic.roles ?? []).filter(Boolean).length
    if (roles < 4) {
      c.push({
        tag: 'admin', score: 9 - roles,
        head: roles === 0 ? t('coachfix.rolesHeadNone') : t('coachfix.rolesHeadSome', { n: roles }),
        how: t('coachfix.rolesHow'),
      })
    }
    if (!(tactic.kickers ?? []).filter(Boolean).length) {
      c.push({
        tag: 'kicking', score: 7,
        head: t('coachfix.kickOrderHead'),
        how: t('coachfix.kickOrderHow'),
      })
    }
    if (!tactic.bench) {
      c.push({
        tag: 'admin', score: 6,
        head: t('coachfix.splitHead'),
        how: t('coachfix.splitHow'),
      })
    }
  }

  // ---- and if the side genuinely did its job, say what to protect -----------
  c.push(margin > 0 ? {
    tag: 'admin', score: 3,
    head: t('coachfix.wonHead'),
    how: t(H('coachfix.wonHow'), {
      unit: t(UNIT_LOWER[units.slice().sort((a, b) => b.pct - a.pct)[0].key]),
    }),
  } : {
    tag: 'admin', score: 3,
    head: t('coachfix.lostHead'),
    how: t(H('coachfix.lostHow')),
  })

  // best of each subject, then the two worst problems on the list
  const byTag = new Map<Tag, Cand>()
  for (const cand of c) {
    const held = byTag.get(cand.tag)
    if (!held || cand.score > held.score) byTag.set(cand.tag, cand)
  }
  return [...byTag.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, want)
    .map(({ head, how, tag }) => ({ head, how, tag }))
}

/**
 * THE HOMEWORK, SET ON EVERY MATCH (1.8.4). The two fixes became the
 * homework from inside the full-time card (a React effect), so a match the
 * assistant played, or one a reload played out, set none, and the next
 * match marked the homework from a game or more before. Set here instead,
 * from the same reading, wherever a match is filed (matchfindings
 * fileFindings), once per fixture. The full-time card reads it before the
 * filing replaces it, so it still marks the match before.
 */
export function fileHomework(state: GameState, ctx: LiveCtx): void {
  if (ctx.seg !== 3) return
  const s = sidesOf(ctx)
  if (!s) return
  if (state.fixHw?.fxId === ctx.fx.id && state.fixHw.season === state.season) return
  const tags = coachFixes(state, ctx, s.mine, s.opp, state.clubs[s.mine.teamId]?.tactic ?? null, 2).map(f => f.tag)
  // the homework before it, so the desk can say a job once rather than
  // every week it stays open (desk.ts threadRow); the homework this match
  // marked only (same season, same kind of match, homeworkFor)
  const test = !state.clubs[s.opp.teamId]
  const old = homeworkFor(state, ctx.fx.id, s.opp.teamId)
  state.fixHw = { fxId: ctx.fx.id, season: state.season, week: state.week, tags, test, was: old ? old.tags : [] }
}

/**
 * THE HOMEWORK THIS MATCH MARKS, or null. Set at the last full time within
 * four weeks of the same season, and of the same kind of match (1.8.5 trust
 * audit): "Since last match" compares a club match with the club match
 * before it and a Test with a Test (evidence.ts prevEvidence), and the
 * homework graded a club side's set piece against a Test fifteen the club
 * did not pick. A record from before the kind was kept is read as matching.
 */
export function homeworkFor(state: GameState, fxId: number, oppId: string): NonNullable<GameState['fixHw']> | null {
  const hw = state.fixHw
  if (!hw || hw.fxId === fxId || hw.season !== state.season || state.week - hw.week > 4 || state.week < hw.week) return null
  if (hw.test != null && hw.test !== !state.clubs[oppId]) return null
  return hw
}
