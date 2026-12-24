// The managerial merry-go-round: vacancies, applications, resignations.
// The job market - wait for the right job, or take what's available.

import type { Club, GameState } from './model'
import { genderOf, staffGender, subjectVar } from './gender'
import { absWeek, fmtMoney, mgrReputation, poss, weeksBetween100, stamp100 } from './model'
import { leaguePos, sortTable } from './schedule'
import { autoSelect } from './matchEngine'
import { clamp, hashString, mulberry32, type Rng } from './rng'
import { nationByCode, regenName } from './nations'
import { inheritStaff } from './staff'
import { newCoachPhilosophy, seedPhilosophies } from './philosophy'
import { t, tIn, type Vars } from './i18n'
import { telling } from './tellings'
import { historyLeaveJob, historyTakeJob } from './history'
import { arcAfterMove, arcBeforeMove, arcLeaveJob } from './arc'
import { coachAppoint, coachSacked } from './rivalcoach'
import { mgrTraits, traitLine, type Trait } from './repute'
import { jobProfile, type JobProfile } from './chairman'
import { fileHeldNews } from './heldnews'
import { openingWageBudget } from './grants'
import { newClubDeals } from './commercial'

/**
 * ---- THE THREE MONTHS AFTER THEY SACK YOU ----
 *
 * Owner, 1.7.0: "if fired by a club - you should be instantly dismissed if you
 * apply for the job again within a 3 month period."
 *
 * A board that has just written a manager a cheque to leave does not shortlist
 * him in the spring, and until now nothing stopped it: the club you were sacked
 * from opens as a vacancy within five weeks of the dismissal (sackManager
 * pushes it there itself), and the Job Centre rolled it at whatever your
 * reputation bought. So a career could end at Leicester in October and restart
 * at Leicester in November, with the same squad, the same board and the same
 * confidence number that had just sacked you.
 *
 * Thirteen weeks is three months at this calendar's 48-week season. Within
 * them the answer is no before the dice are reached - not a low chance, a
 * refusal - and the card says so rather than reading "Long shot", because a
 * long shot invites a tap and this one can never land.
 *
 * A RESIGNATION IS NOT A SACKING. Walking out is a decision the manager made,
 * and a board that never pushed him has nothing to be sore about, so resignJob
 * writes no row and a club you left can take you back next week.
 */
export const SACK_COOLOFF = 13

/** Weeks still to run on a club's cold spell, 0 if there is none. */
export function sackCooloff(state: GameState, clubId: string): number {
  const rows = (state.sackedBy ?? []).filter(r => r.clubId === clubId)
  if (!rows.length) return 0
  // the most recent dismissal is the one that counts: sacked twice by the same
  // board, the second cheque restarts the clock rather than running out on the
  // first one's schedule
  const last = Math.max(...rows.map(r => r.at))
  const gone = absWeek(state.season, state.week) - last
  return gone >= SACK_COOLOFF ? 0 : SACK_COOLOFF - gone
}

/** Chance an application succeeds, from reputation vs club stature.
 *
 *  THE SECOND CHANCE. Reputation alone made the market a snob: a manager who
 *  resigned early carried a reputation near the floor, so even a modest second
 *  division board rolled him at twenty percent and the Job Centre read Long
 *  shot on every card (user: "ive resigned from a job and trying to get a job
 *  but no-one is interested - we need to make it so a lower level team will
 *  give a second chance"). An out-of-work manager is also a bargain, and a
 *  club with little standing is buying experience, not a name. So while
 *  unemployed, matches managed substitute for reputation and the smaller the
 *  club the more they substitute, with a floor so even a rookie gets a fair
 *  hearing from a modest board. Big clubs are unmoved: the floor and the
 *  bonus both scale to nothing as club stature rises, so a giant still says
 *  no politely. */
export function jobChance(state: GameState, clubId: string): number {
  const club = state.clubs[clubId]
  if (!club) return 0
  // a board that sacked you this season is not interviewing you (SACK_COOLOFF)
  if (sackCooloff(state, clubId) > 0) return 0
  const rep = mgrReputation(state)
  // THE SEAT YOU ARE SITTING IN IS THE LOUDEST LINE ON THE CV (owner, v1.1.12:
  // "if you are head coach of a national team and of a top team, other jobs a
  // lot below them should be 100% a chance not a long shot").
  //
  // jobChance read the manager's REPUTATION against the club's standing and
  // nothing else, and reputation is a slow, earned number: a coach appointed at
  // Northampton (rep 86) on day one still carries rep 22, so a rep 38
  // second-division board rolled him at 42% and the card said Outside shot. No
  // board on earth interviews the Northampton head coach for Sedgley Park and
  // wonders whether he is good enough - they wonder whether he is serious.
  //
  // So the post held SUBSTITUTES for reputation rather than adding to it - the
  // bigger of the club on your desk and the nation you coach, discounted by
  // twenty because holding a seat is not the same as having earned it. A Test
  // job is worth at least the standing of a very good club whichever nation it
  // is, which is what makes it the pinnacle rather than a badge. The
  // substitution only ever helps, so nothing below gets worse, and against a
  // club as big as your own it changes almost nothing: a giant still says no.
  const natRep = state.natTeam ? Math.max(80, nationByCode(state.natTeam)?.rep ?? 80) : 0
  const clubRep = state.unemployed ? 0 : (state.clubs[state.userClubId]?.rep ?? 0)
  const cv = Math.max(rep, Math.max(natRep, clubRep) - 20)
  let c = 0.92 - (club.rep - cv) / 32
  // FRESH SILVERWARE IS ITS OWN CV (user: "Ive just won the double with
  // Northampton - I shouldn't be a long shot for jobs like la rochelle").
  // Reputation already counts trophies, but slowly and forever; a board
  // filling a dugout TODAY cares most about what you lifted this season and
  // last. Each recent pot is worth thirteen points of chance, capped at two
  // pots - a double-winner walks into most interviews as the favourite.
  const fresh = state.mgr.trophies.filter(t => t.season >= state.season - 1).length
  c += Math.min(0.26, fresh * 0.13)
  if (state.unemployed) {
    // rep 70+ boards unmoved; rep 30 boards fully receptive
    const modesty = clamp((70 - club.rep) / 40, 0, 1)
    // two seasons in a dugout is proven enough for the lower leagues,
    // whatever the win rate was
    const experience = Math.min(1, state.mgr.m / 80)
    c += 0.35 * experience * modesty
    // the floor scales entirely with modesty: a rep 30 board takes the flyer
    // more often than not, a rep 50 second division board is a real chance
    // rather than a Long shot, and at rep 70+ the floor is zero so the giants
    // keep their cold shoulder (the probe caught a flat +0.18 leaking to
    // Leinster before the scaling)
    c = Math.max(c, modesty * 0.62)
  }
  // a board looking for exactly what the manager is known for (jobFit)
  if (jobFit(state, clubId)) c += JOB_FIT
  return clamp(c, 0.05, 0.95)
}

/**
 * ---- THE NAME THAT FITS THE JOB ----
 *
 * A manager's top trait (repute.ts) is what a board has heard of him, and a
 * club whose job is that trait's job listens a little harder: an academy club
 * to a youth developer, a club in trouble to a man who has turned one round,
 * a newcomer's money to a man known for spending it. Six points of chance,
 * no more, and the vacancy card says so.
 *
 * AND WHAT THE CLUB IS SHORT OF (1.8.5). Only youth, turnaround and spender
 * had a job, and a career rarely earns them: three careers of four seasons
 * the assistant ran earned "attack" and nothing else, so not one vacancy in
 * 146 fitted (and QA's thirty applications saw none). The traits a career
 * actually earns are its results, so a board short of what he is known for
 * listens too: a side scoring a sixth under its league's rate to a manager
 * known for points, one conceding a sixth over it to a manager known for
 * defence (four league matches in, so a fortnight's form is not a need).
 * The rest have a kind of job each: a giant, fallen or not, wants new
 * ideas, a club in trouble a hard hand, an academy a man the players
 * trust, a minnow its own kids, and a giant's money a man who spends it. scripts/jobfitprobe.ts holds the rate: a manager
 * known for something fits some vacancies, never most of them.
 */
export const JOB_FIT = 0.06
const FITS: Partial<Record<Trait, JobProfile[]>> = {
  youth: ['academy', 'minnow'], youthBacks: ['academy', 'minnow'], youthPack: ['academy', 'minnow'], youthIntl: ['academy', 'minnow'],
  turnaround: ['troubled', 'fallen'], spender: ['newcomer', 'giant'],
  innovator: ['fallen', 'giant'], tactician: ['fallen'], prudent: ['troubled', 'minnow'], hard: ['troubled'], players: ['academy'],
}
const YOUTH_TRAITS = new Set<Trait>(['youth', 'youthBacks', 'youthPack', 'youthIntl'])
/** At least three in ten of a club's seniors are 23 or under. */
function youngSquad(state: GameState, clubId: string): boolean {
  const sen = (state.clubs[clubId]?.players ?? []).map(id => state.players[id]).filter(p => p && !p.acad)
  return sen.length > 0 && sen.filter(p => p!.age <= 23).length / sen.length >= 0.3
}
/** a sixth either way of the league's rate is a need */
export const NEED = 1 / 6
/** league matches before a club's scoring is read as a need */
const NEED_FROM = 4

/** What a club's league form says it is short of: points, or a defence (the
 *  further off the league's rate, when both). */
export function clubNeed(state: GameState, clubId: string): 'attack' | 'defence' | null {
  const club = state.clubs[clubId]
  const table = club ? state.comps[club.leagueId]?.table : undefined
  if (!table) return null
  const row = table.find(r => r.teamId === clubId)
  const p = table.reduce((s, r) => s + r.p, 0)
  if (!row || row.p < NEED_FROM || !p) return null
  const lg = table.reduce((s, r) => s + r.pf, 0) / p
  if (!lg) return null
  const short = 1 - (row.pf / row.p) / lg, leak = (row.pa / row.p) / lg - 1
  if (short >= NEED && short >= leak) return 'attack'
  if (leak >= NEED) return 'defence'
  return null
}

/** Whether a trait fits this club's job: its kind, or what it is short of. */
export function traitFits(state: GameState, clubId: string, trait: Trait): boolean {
  const prof = jobProfile(state, clubId)
  // A MINNOW WANTS ITS OWN KIDS, so it has to have some (1.8.15). Every small
  // club read as a youth job, and vacancies lean to struggling clubs, so once
  // teenagers grew more slowly (ageing.ts youthPace) the minnows that open
  // jobs became most of the market: a youth developer fitted 59% of vacancies
  // (scripts/jobfitprobe.ts). A minnow is a youth job when young men are a
  // real part of its squad: three in ten of its seniors 23 or under, about
  // the world's top third. An academy club always is.
  if (prof === 'minnow' && YOUTH_TRAITS.has(trait)) return youngSquad(state, clubId)
  if (FITS[trait]?.includes(prof)) return true
  return (trait === 'attack' || trait === 'defence') && clubNeed(state, clubId) === trait
}

/** The vacancy card's line for a fit: what the club is short of, when that
 *  is the reason, else the kind of job. */
export function jobFitLine(state: GameState, clubId: string, trait: Trait): string {
  if (FITS[trait]?.includes(jobProfile(state, clubId))) return 'arc.jobFit'
  return trait === 'attack' ? 'arc.jobFitAttack' : trait === 'defence' ? 'arc.jobFitDefence' : 'arc.jobFit'
}

/** The manager's top trait, when it is what this club's job wants. */
export function jobFit(state: GameState, clubId: string): Trait | null {
  const top = mgrTraits(state)[0]
  return top && traitFits(state, clubId, top.id) ? top.id : null
}

/**
 * ---- THE JOB CENTRE BADGE ----
 *
 * Owner, 1.9.13: "fix the job notification coming up all the time". Two
 * feedback reports from managers in work showed the Job Centre opened 18 and
 * 13 times in a season. The game keeps two to four vacancies open at all
 * times (refreshVacancies), and the badge counted every one not answered, so
 * a manager with a job saw a red number on World nearly every week, and only
 * turning each job down one by one would clear it.
 *
 * In work, the badge is news: a vacancy he has not seen yet. Opening the Job
 * Centre marks every one on it seen (markJobsSeen), and the next sacking
 * somewhere lights it again. Out of work, the jobs are the point, so it counts
 * every open one he has not answered, as before.
 */
export function jobBadge(state: GameState): number {
  return state.vacancies.filter(v => !v.passed && !v.applied && (state.unemployed || !v.seen)).length
}

/** The Job Centre is open: everything on it has been seen. True when anything changed. */
export function markJobsSeen(state: GameState): boolean {
  let changed = false
  for (const v of state.vacancies) if (!v.seen) { v.seen = true; changed = true }
  return changed
}

/** Keep a rolling set of 2-4 vacancies, biased towards struggling clubs. */
export function refreshVacancies(state: GameState, rng: Rng) {
  // expire stale vacancies (filled behind the scenes by a new name)
  state.vacancies = state.vacancies.filter(v => {
    const keep = state.week - v.week < 5 && state.clubs[v.clubId]
    // an offer outlives nothing: the club that made it has appointed somebody
    if (!keep && state.jobOffer?.clubId === v.clubId) {
      const c = state.clubs[v.clubId]
      state.jobOffer = null
      if (c) state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', 'news.jobWithdrawnSubj', { short: c.short }),
        body: tIn('en', 'news.jobWithdrawn', { club: c.name }),
        k: 'news.jobWithdrawn', v: { club: c.name, short: c.short },
      })
    }
    // the club he is out of work from appoints like any other: userClubId
    // still names it, and the old test left it without a coach until he
    // found another job
    if (!keep && state.clubs[v.clubId] && (v.clubId !== state.userClubId || state.unemployed)) {
      state.clubs[v.clubId].coachGender = staffGender(rng, genderOf(state))
      state.clubs[v.clubId].coach = regenName(rng, state.clubs[v.clubId].country, undefined, state.clubs[v.clubId].coachGender)
      // F23: the new man brings his own idea of how to play, which is why a club
      // you have had the measure of for three seasons can start kicking at you.
      newCoachPhilosophy(state, state.clubs[v.clubId])
      // a known coach out of work with this same idea of rugby may be the man
      // who walks in: the name changes, the dials do not (rivalcoach.ts)
      coachAppoint(state, state.clubs[v.clubId])
      coachAppointed(state, state.clubs[v.clubId])
    }
    return keep
  })

  if (state.vacancies.length >= 3) return
  // A MANAGER OUT OF WORK NEVER FINDS THE JOB CENTRE EMPTY (1.8.0). Vacancies
  // last five weeks and a new one opened 55% of weeks, so a run of misses left
  // nothing to apply for at all (chaosprobe caught it fifteen weeks after a
  // sack). The same one draw either way, so the stream does not shift.
  const roll = rng()
  if (roll > (state.unemployed ? 0.55 : 0.22) && !(state.unemployed && !state.vacancies.length)) return

  // struggling sides sack managers: weight by league position from the bottom
  const candidates: { clubId: string; w: number }[] = []
  for (const comp of Object.values(state.comps)) {
    if (comp.type !== 'league') continue
    const order = sortTable(comp.table).map(r => r.teamId)
    order.forEach((clubId, i) => {
      if (clubId === state.userClubId && !state.unemployed) return
      if (state.vacancies.some(v => v.clubId === clubId)) return
      const fromBottom = order.length - i
      candidates.push({ clubId, w: fromBottom <= 4 ? 5 : fromBottom <= 8 ? 2 : 0.4 })
    })
  }
  if (!candidates.length) return
  const total = candidates.reduce((s, c) => s + c.w, 0)
  let r = rng() * total
  for (const c of candidates) {
    r -= c.w
    if (r <= 0) {
      state.vacancies.push({ clubId: c.clubId, week: state.week })
      const club = state.clubs[c.clubId]
      // A coach's NAME is data; "their head coach" is a sentence. The two
      // cannot share a variable, or a French reader gets "Setagaya se sépare
      // de their head coach" - which is exactly what they got.
      const exCoach = club.coach ?? tIn('en', 'news.theirHeadCoach')
      const coachK = club.coach ? 'news.coachNamed' : 'news.theirHeadCoach'
      coachSacked(state, club) // the man, remembered (rivalcoach.ts)
      club.coach = undefined
      const pos = sortTable(state.comps[club.leagueId]?.table ?? []).findIndex(x => x.teamId === c.clubId) + 1
      // eleven sackings a season across the world, so the story is told three
      // ways in turn (tellings.ts); the no-table version keeps its one wording
      const k = pos <= 0 ? 'news.coachOutPoor' : telling(state, 'news.coachOut')
      const v = { short: club.short, club: club.name, coach: exCoach, coach_k: coachK, pos_o: pos }
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
        subject: tIn('en', `${k}Subj`, v),
        body: tIn('en', k, v),
        k, v,
      })
      break
    }
  }

  // headhunters approach a good unemployed manager directly
  if (state.unemployed && state.vacancies.length && rng() < 0.35) {
    const v = state.vacancies[Math.floor(rng() * state.vacancies.length)]
    const club = state.clubs[v.clubId]
    if (club && mgrReputation(state) >= club.rep - 12) {
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
        subject: `${club.short} want to talk`,
        body: `Your phone rings: ${club.name} are keen on you for their vacant post. Apply from the Job Centre - the door is open.`,
        k: 'news.jobCall', v: { short: club.short, club: club.name },
      })
    }
  }

  // the tap on the shoulder: a bigger club with an empty dugout courts a
  // manager who is doing well WHERE HE IS - the oldest dilemma in the game
  if (!state.unemployed && state.week >= 4 && state.week <= 42 && rng() < 0.35) {
    const abs = state.season * 100 + state.week
    if (weeksBetween100(abs, state.courtedAt ?? -999) >= 12) {
      const mine = state.clubs[state.userClubId]
      const suitor = state.vacancies
        .map(v => state.clubs[v.clubId])
        .filter(c => c && c.id !== mine.id && c.rep >= mine.rep + 5 &&
          mgrReputation(state) >= c.rep - 10)
        .sort((a, b) => b.rep - a.rep)[0]
      if (suitor && mine.boardConfidence >= 55) {
        state.courtedAt = abs
        state.courtedBy = suitor.id
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
          subject: `${suitor.short} are watching you`,
          body: `The back pages have put your name at the top of ${poss(suitor.name)} shortlist for their empty dugout, and for once the back pages are right - their people have made discreet contact. A bigger club, a bigger budget, somebody else's project. Apply from the Job Centre if your head is turned; say nothing and the story dies by Friday. Your chairman has read the papers too, and he is watching how long you take to deny it.`,
          k: 'news.courted', v: { short: suitor.short, poss: poss(suitor.name) },
        })
      }
    }
  }
}

/**
 * THE OTHER HALF OF THE SACKING STORY (1.8.1). The inbox reported every club
 * that parted company with its coach and never said who came in, so a rival's
 * season read as a door that opened and nobody walked through. Only for the
 * manager's own league, where he will meet the new man, and only once a table
 * exists to say what he is taking on: a summer appointment is filed quietly.
 * Reads the appointment that has just happened; draws nothing.
 */
function coachAppointed(state: GameState, club: Club) {
  if (state.unemployed || !club.coach) return
  const league = state.clubs[state.userClubId]?.leagueId
  if (!league || club.leagueId !== league) return
  const pos = leaguePos(state.comps[league]?.table, club.id)
  if (pos <= 0) return
  const v = { short: club.short, club: club.name, coach: club.coach, pos_o: pos, ...subjectVar(club.coachGender) }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
    subject: tIn('en', 'news.coachInSubj', v),
    body: tIn('en', 'news.coachIn', v),
    k: 'news.coachIn', v,
  })
}

/** Apply for a vacancy. Returns the outcome message. */
export function applyForJob(state: GameState, clubId: string): string {
  const v = state.vacancies.find(x => x.clubId === clubId)
  const club = state.clubs[clubId]
  // the four sentences this function RETURNS land in a card on the Job Centre and
  // are never filed anywhere, so they follow the reader; the news items it pushes
  // are a career's paperwork and stay as written (docs/i18n.md)
  if (!v || !club) return t('world.jbFilled')
  if (v.applied) return t('world.jbPatient')
  // THE DOOR THEY SHOWED YOU IS STILL SHUT. No dice, no news item, and the
  // vacancy is NOT marked applied - the cold spell runs out inside the five
  // weeks a vacancy lives, so the manager can come back and apply properly
  // once it does rather than having burnt his one application on a refusal.
  const cold = sackCooloff(state, clubId)
  if (cold > 0) return t('world.jbSacked', { club: club.name, n: cold, weeks_k: cold === 1 ? 'count.weekOne' : 'count.weekMany' })
  v.applied = true
  // the club's own id and the season are in the seed: it was week and rep
  // alone, so two jobs at clubs of equal standing, applied for in the same
  // week, shared one roll - both yes or both no - and so did the same week of
  // every season
  const rng = mulberry32((state.seed ^ (state.season * 4099 + state.week * 31 + club.rep) ^ hashString(clubId)) >>> 0)
  if (rng() < jobChance(state, clubId)) {
    // AN OFFER, NOT AN APPOINTMENT (owner, v1.5.4: "if you apply for the job
    // you should have the option to accept or reject the offer rather than
    // just instantly going into it"). Applying used to move the manager's desk
    // mid-click: a speculative application at a club he was curious about
    // ended his career at the one he was building. The offer sits on the Job
    // Centre until it is answered, and it goes stale with its vacancy.
    state.jobOffer = { clubId, week: state.week }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: tIn('en', 'news.jobOfferedSubj', { short: club.short }),
      body: tIn('en', 'news.jobOffered', { club: club.name, stadium: club.stadium, budget: fmtMoney(club.budget) }),
      k: 'news.jobOffered', v: { club: club.name, short: club.short, stadium: club.stadium, budget: fmtMoney(club.budget) },
    })
    // WHY THEY WANT YOU (repute.ts): a club that offers a job says what it has
    // heard, and a manager with a name has one. Held, so no id is spent.
    const cite = offerCite(state)
    if (cite) {
      const v = { short: club.short, cite_k: cite.k, n: cite.v?.n ?? 0 }
      fileHeldNews(state, [{
        week: state.week, season: state.season, type: 'board', read: false,
        subject: tIn('en', 'arc.offerCiteSubj', v), body: tIn('en', 'arc.offerCite', v), k: 'arc.offerCite', v,
      }])
    }
    return t('world.jbOffered', { club: club.name })
  }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
    subject: `${club.short} go in a different direction`,
    body: `${club.name} thank you for your interest but have decided to pursue other candidates.`,
    k: 'news.jobRejected', v: { short: club.short, club: club.name },
  })
  return t('world.jbPassed', { club: club.short })
}

/** What a club offering the manager work says it knows him for, if anything. */
export function offerCite(state: GameState): { k: string; v?: { n: number } } | null {
  const top = mgrTraits(state)[0]
  return top ? traitLine(top) : null
}

/**
 * ---- THE OFFER ON THE TABLE ----
 *
 * Yes moves the desk; no leaves it where it is and the club appoints somebody
 * else, because an offer a manager can hold open forever is not a decision.
 * Either answer clears it.
 */
export function answerJobOffer(state: GameState, accept: boolean): string {
  const offer = state.jobOffer
  if (!offer) return t('world.jbNoOffer')
  const club = state.clubs[offer.clubId]
  const still = state.vacancies.some(x => x.clubId === offer.clubId)
  state.jobOffer = null
  if (!club || !still) return t('world.jbTooLate')
  if (!accept) {
    state.vacancies = state.vacancies.filter(x => x.clubId !== offer.clubId)
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'general', read: false,
      subject: tIn('en', 'news.jobDeclinedSubj', { short: club.short }),
      body: tIn('en', 'news.jobDeclined', { club: club.name, manager: state.managerName }),
      k: 'news.jobDeclined', v: { club: club.name, manager: state.managerName },
    })
    return t('world.jbDeclined', { club: club.short })
  }
  return takeJob(state, offer.clubId)
}

/** The appointment itself: everything that changes when a manager walks in. */
function takeJob(state: GameState, clubId: string): string {
  const club = state.clubs[clubId]
  {
    // hired!
    const oldClubId = state.userClubId
    // any bid still waiting on the old desk is not this manager's to answer
    state.offers = []
    // loan-ins belong to the OLD project - send them home
    for (const p of Object.values(state.players)) {
      if (p.loanFrom && p.clubId === oldClubId && state.clubs[p.loanFrom]) {
        const oldClub = state.clubs[oldClubId]
        oldClub.players = oldClub.players.filter(id => id !== p.id)
        oldClub.tactic.lineup = oldClub.tactic.lineup.map(id => (id === p.id ? null : id))
        state.clubs[p.loanFrom].players.push(p.id)
        p.clubId = p.loanFrom
        p.loanFrom = null
        // the rest of the loan's paperwork goes with it, as the end date and
        // the wage share do in loans.returnLoanIn: a man back home carrying
        // either reads as half on loan to anything that asks (round 183)
        p.loanUntil = undefined
        p.loanShare = undefined
        p.loanCa = undefined
      }
    }
    arcBeforeMove(state, clubId) // the era at the old club is told (erastory.ts)
    if (!state.unemployed && oldClubId !== clubId) {
      // walking out - old club becomes vacant
      state.vacancies.push({ clubId: oldClubId, week: state.week })
    }
    state.userClubId = clubId
    state.unemployed = false
    historyTakeJob(state, oldClubId) // the old club remembers how you left (history.ts)
    club.coach = undefined
    // F23: the previous coach's standing instruction is not yours, so it comes
    // off the club the moment you walk in and the dials on your tactics screen
    // are only ever what you set them to.
    //
    // The seed call is for the club you have LEFT (or were sacked by, which is
    // where userClubId sits while you are out of work). It has been carrying
    // your dials, and nothing else would ever take them off it: refreshVacancies
    // deliberately does not appoint over the top of userClubId.
    club.philosophy = undefined
    seedPhilosophies(state)
    state.vacancies = state.vacancies.filter(x => x.clubId !== clubId)
    club.boardConfidence = 66
    // a new manager walks in to the board's usual headroom on the bill as it
    // stands, not to a figure set for some other season's squad
    club.wageBudget = Math.max(club.wageBudget, openingWageBudget(state, club))
    state.devFocus = []
    state.intakeClass = null // the class previewed at the old club stays there
    state.newOwnerUntil = null // the old club's owner is not your problem now
    state.derbyBook = {} // new town, new rivals, blank ledger
    state.vsBook = {} // and a blank book against everyone else too
    state.gateRecord = null // a new ground sets its own bar
    state.tryOfSeason = null // the old club keeps its own best try
    // THE OLD CLUB'S BUILDERS FINISH WITHOUT YOU (1.9.4 audit). They were
    // simply sent home: the old club had paid its share and never got the
    // building or the seats. The slot is the career's, so it is cleared for
    // the new desk, and what the old club paid for opens there now.
    const oldClub = state.clubs[oldClubId]
    if (oldClub && oldClubId !== clubId) {
      const fb = state.facilityBuild
      if (fb) oldClub.facilities = { ...(oldClub.facilities ?? {}), [fb.id]: Math.max(fb.level, oldClub.facilities?.[fb.id] ?? 0) }
      if (state.stadiumBuild) oldClub.capacity += state.stadiumBuild.seats
    }
    state.facilityBuild = null
    state.stadiumBuild = null
    // and what the old chairman promised is the old club's: a building he
    // agreed to pay for, his ring-fenced backroom pot and his grace on the
    // sack were the career's, so they paid for a new club's estate and staff
    state.boardGrant = undefined
    state.staffRoom = undefined
    state.boardGrace = undefined
    state.facilityAskCooldown = 0 // a new board hears you out fresh
    state.boardAsks = undefined // and holds none of the old board's grudges
    state.fundsAskedSeason = undefined // the funds ask resets with the desk
    state.wageAskedSeason = undefined // and so does the wage ask (1.9.19)
    state.dealEndedSeason = undefined // and a new commercial department may end a deal of its own
    // and the sponsors are the club's, not the manager's (commercial.ts)
    if (oldClubId !== clubId) newClubDeals(state)
    // a new club, a new backroom: the department here is what it is
    state.staffSalt = (state.staffSalt ?? 0) + 1
    inheritStaff(state)
    state.expandedSeason = undefined // a new ground, a new planning application
    state.decisions = [] // a fresh ledger at a new club
    state.commission = null // the old club's scout finishes his brief for them
    state.scoutFinds = null
    state.tenureStart = state.season // the clock on your era starts today
    state.boardFloorWeeks = 0 // and the old board's patience does not follow you
    for (const id of club.players) {
      const p = state.players[id]
      if (p) p.sc = 100
    }
    club.tactic.lineup = autoSelect(state, club.players.map(id => state.players[id]).filter(Boolean))
    // 'I am going nowhere', he said. The quote travels better than the van
    const brokeVow = (state.vowedAt ?? 0) > 0 &&
      weeksBetween100(stamp100(state), state.vowedAt ?? 0) <= 10 && oldClubId !== clubId
    if (brokeVow) {
      club.boardConfidence = clamp(club.boardConfidence - 8, 0, 100)
      state.vowedAt = 0
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'gossip', read: false,
        subject: `'I am going nowhere' - a quote that aged badly`,
        body: `Every paper runs the same clip: ${state.managerName}, weeks ago, hand on heart, going nowhere. The move is done and nobody can undo it, but your new board noted how cheaply the last promise was sold, and the away end has a new song ready for your return.`,
        k: 'news.brokeVow', v: { manager: state.managerName },
      })
    }
    state.news.push({
      id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
      subject: `Appointed: ${state.managerName} takes over at ${club.name}`,
      body: `A new chapter. The board expects steady progress, the dressing room is watching, and the ${club.stadium} faithful will judge you soon enough. Your transfer budget is ${fmtMoney(club.budget)}.`,
      k: 'news.appointed',
      v: { manager: state.managerName, club: club.name, stadium: club.stadium, budget: fmtMoney(club.budget) },
    })
    arcAfterMove(state) // and a new one opened
    return t('world.jbHired', { club: club.name })
  }
}

/** Walk away from the current job. */

/** The era as a story stores it (1.8.5 save QA): the English line under the
 *  plain name, as data, and the line itself as a key and its variables under
 *  a _j twin so the reader's language tells it (i18n fill). eraSummary used
 *  to be rendered in the screen's language and saved, so a career sacked in
 *  French carried a French sentence inside every later English reading. */
function eraVars(state: GameState): { era: string; era_j?: string } {
  const e = eraParts(state)
  return e ? { era: tIn('en', e.k, e.v), era_j: JSON.stringify({ k: e.k, ...e.v }) } : { era: '' }
}

function eraParts(state: GameState): { k: string; v: Vars } | null {
  const club = state.clubs[state.userClubId]
  if (!club) return null
  const tenure = state.season - (state.tenureStart ?? state.season) + 1
  const era = (state.annals ?? []).filter(a => a.clubName === club.name).slice(-tenure)
  let w = era.reduce((s, a) => s + a.overall.w, 0)
  let l = era.reduce((s, a) => s + a.overall.l, 0)
  let cups = era.reduce((s, a) => s + a.trophies.length, 0)
  // the current part-season is part of the story too
  for (const f of state.fixtures) {
    if (!f.played || (f.homeId !== club.id && f.awayId !== club.id)) continue
    const us = f.homeId === club.id ? f.homeScore : f.awayScore
    const them = f.homeId === club.id ? f.awayScore : f.homeScore
    if (us > them) w++
    else if (us < them) l++
  }
  const legend = (state.legendOf ?? []).includes(club.id)
  return { k: 'reply.eraInNumbers', v: {
    n: tenure, seasons_k: tenure === 1 ? 'count.seasonOne' : 'count.seasonMany',
    w, wins_k: w === 1 ? 'count.winOne' : 'count.winMany',
    l, defeats_k: l === 1 ? 'count.defeatOne' : 'count.defeatMany',
    cups, cups_k: cups === 1 ? 'count.trophyOne' : 'count.trophyMany',
    legend_k: legend ? 'reply.legendStays' : 'common.nothing',
  } }
}

export function resignJob(state: GameState) {
  const club = state.clubs[state.userClubId]
  arcLeaveJob(state, 'walked')
  historyLeaveJob(state, 'walked')
  state.unemployed = true
  // bids for the old club's players die with the job - they were addressed to
  // the manager of that club, and answering one from a new desk sold Alex
  // Mitchell out of Northampton while the user managed somewhere else
  // (round 25, from a screenshot)
  state.offers = []
  state.vacancies.push({ clubId: club.id, week: state.week })
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: `${state.managerName} resigns at ${club.name}`,
    body: `You clear your desk on your own terms. ${eraVars(state).era} The rumour mill starts turning immediately - where next?`,
    k: 'news.resigned', v: { manager: state.managerName, club: club.name, ...eraVars(state) },
  })
}

/** The board's side of the same door. One template for every dismissal,
 *  whatever earned it - the collapsed-confidence sack in season.ts and the
 *  pushed-once-too-often sack of the board-request escalation both come
 *  through here, so the mechanics (offers die with the job, the vacancy
 *  opens, the letter lands) can never drift apart between reasons. `k` names
 *  the letter; `extraV` adds anything its text needs beyond the standard
 *  club/manager/era. */
export function sackManager(state: GameState, k: string, extraV: Record<string, string | number> = {}) {
  const club = state.clubs[state.userClubId]
  arcLeaveJob(state, 'sacked')
  historyLeaveJob(state, 'sacked')
  state.unemployed = true
  // and the board remembers for three months (SACK_COOLOFF). Written here
  // rather than at either call site, for the same reason the rest of the
  // mechanics are: there is no route out of a job that can forget to do it.
  ;(state.sackedBy ??= []).push({ clubId: club.id, at: absWeek(state.season, state.week) })
  // bids for the old club's players go with the job (see resignJob)
  state.offers = []
  state.vacancies.push({ clubId: club.id, week: state.week })
  const v = { club: club.name, manager: state.managerName, ...eraVars(state), ...extraV }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'board', read: false,
    subject: tIn('en', `${k}Subj`, v), body: tIn('en', k, v),
    k, v,
  })
  // AND SAY IT OUT LOUD (v1.2.1). The letter above is the record; this is the
  // moment. The app draws a breaking-news card over whatever screen the
  // manager is on and holds him there until he has given the cameras a line -
  // see GameState.sacked. Every dismissal in the game comes through this
  // function, so there is no route out of a job that can forget to announce
  // itself.
  state.sacked = { club: club.name, k, v, said: null }
}
