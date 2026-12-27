// The Test windows and the national squads. Split out of season.ts, which
// re-exports the public parts.
import type { Competition, GameState, Player } from '../model'
import { W, genderOf } from '../gender'
import { closeTour, islesCoach, isleTour } from '../isles'
import { windowSpans } from '../calendar'
import { buildPlayer } from '../attributes'
import { NAT_DEPTH, NAT_SQUAD_FLOOR, NAT_SQUAD_SIZE, squadSizeOf, homeBased, clubQuotaLeft, conflictedClub, federationList, federationPick, releaseClubDuty, withFrontRow, nationByCode, nationNameIn, nationVars, regenName, worldNames } from '../nations'
import { isMyClub } from '../model'
import { clamp, hashString, mulberry32, type Rng } from '../rng'
import { tIn } from '../i18n'
import { natCalled, natOmitted } from '../confidence'
import { natStrength } from '../natrank'
import { openNatWindow, reviewNatWindow } from '../natwin'
import { natFormReport } from '../natform'

// ------------------------------------------------------------------
// Internationals
// ------------------------------------------------------------------

export interface Window { start: number; end: number; nations: string[]; size: number; id?: string }

/** Call-up windows for the competitions that actually exist this season.
 *  Exported for the country desk: call-up and drop need the window's squad
 *  cap, and the screen needs to know whether a window is open at all. */
export function activeWindows(state: GameState): Window[] {
  // THE SPANS COME FROM calendar.ts (1.6.5). They used to be computed here as
  // "first fixture week minus one", which put the summer camps in week 43 -
  // the finals week - so every finalist's internationals left the week before
  // the final. Each competition's span is now declared once, next to the
  // weeks it plays, with the invariant that checks the two agree.
  const gender = genderOf(state)
  const nationsOf: Record<string, (c: Competition) => string[]> = {
    trc: () => ['NZL', 'RSA', 'AUS', 'ARG'],
    aut: () => ['ENG', 'FRA', 'IRE', 'SCO', 'WAL', 'ITA', 'NZL', 'RSA', 'AUS', 'ARG', 'FIJ', 'JPN'],
    sn: () => ['ENG', 'FRA', 'IRE', 'SCO', 'WAL', 'ITA'],
  }
  const out: Window[] = []
  for (const id of ['wc', 'trc', 'pnc', 'nc', 'aut', 'sn', W + 'sn', W + 'p4', W + 'aut', W + 'sum', 'tour', 'lions', W + 'lions']) {
    const comp = state.comps[id]
    if (!comp) continue
    // the Nations Trophy is away twice a season, November and July: two windows
    for (const span of windowSpans(id, gender)) {
      out.push({ id, start: span[0], end: span[1], nations: (nationsOf[id] ?? (c => c.teamIds))(comp), size: squadSizeOf(id, gender) })
    }
  }
  return out
}

export function manageInternationals(state: GameState, rng: Rng) {
  const wins = activeWindows(state)
  // CLOSES BEFORE OPENINGS (QA, 1.9.14). One window ending the week another
  // begins (the women's summer series into the Pacific Four, the men's
  // Championship into the autumn) ran in list order: the later window's
  // release wiped the squads the earlier one had just named, and the review
  // missed its window once the next one opened. Every close now runs first.
  for (const w of wins) {
    if (state.natTeam && w.nations.includes(state.natTeam) && state.week === w.end + 1 && !assistantWindow(state, w)) reviewNatWindow(state, w.start)
    if (state.week === w.end + 1) {
      if (state.natLineup && w.nations.includes(state.natLineup.team)) state.natLineup = null
      const returnedMine: string[] = []
      const lionsHome: Player[] = []
      for (const nat of w.nations) {
        // the coach's next camp already opened a week early on top of this
        // one (openUserCampAhead): the list on the desk is the new window's,
        // and this window's men were released when it opened
        if (nat === state.natTeam && state.natWin && state.natWin.nat === nat && state.natWin.season === state.season && state.natWin.start > w.end) continue
        // still wanted by another window that is running (the Isles tour's
        // host is also in the summer Tests, which close first): its squad
        // stays, or the 2nd and 3rd Tests were played against nobody
        if (wins.some(o => o !== w && o.nations.includes(nat) && state.week >= o.start && state.week <= o.end)) continue
        for (const id of state.natSquads[nat] ?? []) {
          const p = state.players[id]
          if (p) {
            p.natSquad = false
            // Test rugby empties the tank - returning internationals need
            // managing, not flogging
            p.cond = clamp(p.cond - 10, 20, 100)
            if (isMyClub(state, p.clubId)) {
              if (nat === 'LIO') lionsHome.push(p)
              else returnedMine.push(p.name)
            }
          }
        }
        if (nat === 'LIO') closeTour(state)
        delete state.natSquads[nat]
        if (nat === state.natTeam) { delete state.natSent; delete state.natFed; delete state.natSentLoss; delete state.natCallGain }
        if (nat === state.natOrphan) state.natOrphan = null
      }
      if (lionsHome.length) {
        // a tour changes a player: he comes home a bigger presence
        const comp = isleTour(state)
        const seriesWon = comp?.champion === 'LIO'
        for (const p of lionsHome) {
          p.morale = clamp(p.morale + 0.6, 1, 10)
          p.a.lea = clamp(p.a.lea + 1, 1, 20)
        }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
          subject: `The tourists come home${seriesWon ? ' as series winners' : ''}`,
          k: seriesWon ? 'news.lionsHomeWon' : 'news.lionsHome',
          v: {
            tour: comp?.name ?? 'the Isles tour',
            names: lionsHome.map(p => p.name).join(', '),
            him_k: lionsHome.length === 1 ? 'news.himOne' : 'news.himMany',
            come_k: lionsHome.length === 1 ? 'news.comesOne' : 'news.comeMany',
          },
          body: [
            `Back in club colours after ${comp?.name ?? 'the Isles tour'}: ${lionsHome.map(p => p.name).join(', ')}.`,
            seriesWon
              ? `A series win in the luggage, and the kind of standing money cannot buy. Expect ${lionsHome.length === 1 ? 'him' : 'them'} to walk taller here too.`
              : `Win or lose, a tour changes a player - ${lionsHome.length === 1 ? 'he comes' : 'they come'} back a bigger presence in this dressing room.`,
            `The medical staff still counsel care: a tour summer empties the tank like nothing else.`,
          ].join(' '),
          playerId: lionsHome[0].id,
        })
      }
      if (returnedMine.length) {
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'injury', read: false,
          subject: `Internationals return - leggy`,
          body: `Back in club colours: ${returnedMine.join(', ')}. The medical staff's advice is blunt: Test rugby empties the tank, and none of them are at full freshness this week. Rotate or risk it - your call.`,
          k: 'news.intlBack',
          v: { names: returnedMine.join(', ') },
        })
      }
    }
  }
  for (const w of wins) {
    // the coach's window as a campaign (1.9.14, natwin.ts): the union's
    // target when camp opens, its review when the window closes (above)
    if (state.natTeam && w.nations.includes(state.natTeam) && state.week === w.start && !assistantWindow(state, w)) openNatWindow(state, w)
    if (state.week === w.start && !(state.natEarly ?? '').split(',').includes(`${state.season}:${w.id}`)) callUps(state, w, rng)
  }
  // the form book (1.9.19, natform.ts): a monthly letter to a national coach
  // on how his players are getting on, in the weeks he does not have them
  if (state.natTeam) {
    const nat = state.natTeam
    natFormReport(state, wins.some(w => w.nations.includes(nat) && state.week >= w.start - 1 && state.week <= w.end + 1))
  }
}

/** A thin nation's pool topped up to `target` with generated players
 *  (natGen: they stay in the pool for later windows). Rated from the women's
 *  ranking in a women's world, the men's reputation otherwise (QA, 1.9.15:
 *  women's Canada, third in the world, was topped up with players rated 40). */
function topUpPool(state: GameState, nat: string, pool: Player[], target: number, rng: Rng): void {
  const natRep = genderOf(state) === 'w' ? natStrength(state, nat) + 3 : nationByCode(nat)?.rep ?? 55
  const POS_CYCLE = ['LP', 'HK', 'TP', 'LK', 'LK', 'FL', 'FL', 'N8', 'SH', 'FH', 'CE', 'CE', 'WG', 'WG', 'FB'] as const
  // THE SHIRT THE POOL IS SHORTEST OF, NOT THE NEXT ONE ROUND (1.9.16). The
  // cycle started at loosehead whatever the country already had, so Tonga's
  // pool filled up without a scrum-half and Samoa's without a fly-half, and
  // a pool that was already full got nobody at all. Each generated man takes
  // the shirt furthest below its share, and a full pool with an empty shirt
  // (two wanted at half-back, full-back and hooker) still gets its man.
  const WANT: Record<string, number> = {}
  for (const pos of POS_CYCLE) WANT[pos] = (WANT[pos] ?? 0) + 1
  const KEY = ['SH', 'FH', 'FB', 'HK']
  const has = (pos: string) => pool.filter(p => p.pos === pos || (p.alt as string[]).includes(pos)).length
  const neediest = () => {
    const gap = KEY.find(pos => has(pos) < 2)
    if (gap) return gap
    return Object.keys(WANT).sort((x, y) => has(x) / WANT[x] - has(y) / WANT[y] || POS_CYCLE.indexOf(x as never) - POS_CYCLE.indexOf(y as never))[0]
  }
  let i = 0
  while ((pool.length < target || KEY.some(pos => has(pos) < 2)) && i < target + 12) {
    const pos = neediest() as typeof POS_CYCLE[number]
    const q = clamp(Math.round(natRep - 26 + rng() * 12), 40, 68)
    const hp = buildPlayer(
      {
        name: regenName(rng, nat, worldNames(state), genderOf(state)), pos,
        age: 22 + Math.floor(rng() * 9), nat, q,
        gk: (pos === 'FH') && rng() < 0.5,
      },
      null, state.seed + state.week * 131 + i * 17, state.season)
    hp.natGen = true
    state.players[hp.id] = hp
    pool.push(hp)
    i++
  }
}

/** One window's call-ups: every federation names its squad, the coach's
 *  nation's camp opens empty for the coach. */
export function callUps(state: GameState, w: Window, _rng: Rng): void {
    // call-ups
    const userCalls: Player[] = []
    const lionsCalls: Player[] = []
    for (const nat of w.nations) {
      const HOME4 = ['ENG', 'IRE', 'SCO', 'WAL']
      // the user's own federation names its best REAL players, whatever
      // their age or rating - no floor keeps a young Scot at home while a
      // stand-in gets generated (user: "there should be no age limits or
      // restrictions on who should be picked"). AI nations keep the floor
      // so the wider Test world's squad quality is untouched.
      const usersNat = (nat === state.natTeam && !assistantWindow(state, w)) || (nat === 'LIO' && islesCoach(state))
      // the squad, plus the next men in behind it
      const target = w.size + NAT_DEPTH
      const real = Object.values(state.players)
        .filter(p => (nat === 'LIO' ? HOME4.includes(p.nat) : p.nat === nat) &&
          // England and France pick from their own leagues, and the
          // federation's own list obeys the rule the coach obeys
          // (country.ts homeBased) - one predicate, or the announcement
          // names men the screen then refuses to keep. A player generated
          // for an earlier window stays in the pool (1.9.15): he had no
          // club, so every window used to generate fifty strangers afresh.
          (p.clubId || p.natGen) && homeBased(state, p, nat) && !p.injury && !p.onLoan)
        .sort((a, b) => b.ca - a.ca)
      const ranked = real.filter(p => usersNat || p.ca >= 68)
      // REAL PLAYERS BEFORE INVENTED ONES (QA, 1.9.15). The AI bar of 68 left
      // 333 American club players at home and called up twenty-nine
      // strangers rated about 42 in their place: a thin pool is topped up
      // from the nation's real players below the bar first.
      if (!usersNat && ranked.length < w.size + NAT_DEPTH) ranked.push(...real.filter(p => p.ca < 68).slice(0, w.size + NAT_DEPTH - ranked.length))
        // READ THE POOL DEEPER THAN THE SQUAD. This used to cut at w.size,
        // which made the count below useless as a test of a country's depth:
        // every nation on earth, England included, looked exactly 32 men
        // deep. Cut at squad-plus-depth and the number means what the next
        // line asks it to mean - how many men this country can actually put
        // forward.
      const pool = ranked.slice(0, target)
      // EMERGING NATIONS NEED A SQUAD AND SOMEBODY TO FIGHT FOR IT.
      //
      // Our club world does not carry enough home-based Georgians or Uruguayans
      // to field a Test squad, so they are generated. The first version stopped
      // the moment the squad was full, and that is the whole of this bug: every
      // qualified man in the country was IN the squad, natEligible came back
      // empty, and the country desk said "Nobody left standing outside camp".
      // Drop a man and he was instantly the only alternative to himself.
      //
      // Owner: "its saying nobody is fighting to get into the squad... if I drop
      // one player then they are the only ones available - this shouldn't be the
      // case."
      //
      // So it generates a POOL rather than a squad: the 32 who travel plus a
      // further NAT_DEPTH who did not make it and are visible on the desk as the
      // next men in. Only the best w.size are capped; the rest stay in the world
      // uncapped and callable, which is what makes selection a decision.
      // Big nations are untouched - their natural pool already runs to hundreds.
      //
      // The trigger is the POOL, not the squad. It used to fire only when a
      // nation could not nearly fill its 23, which meant Argentina - who can
      // field 34 qualified men and not a soul more - never generated anybody
      // and had exactly two players outside a 32-man camp. Thin is thin
      // whether you are two short of a squad or two short of a contest.
      if (nat !== 'LIO' && (pool.length < target || ['SH', 'FH', 'FB', 'HK'].some(pos => pool.filter(p => p.pos === pos || (p.alt as string[]).includes(pos)).length < 2))) topUpPool(state, nat, pool, target, mulberry32(hashString(`${state.seed}:${state.season}:${w.start}:${nat}:pool`)))
      // THE BEST OF THEM TRAVEL; THE REST ARE THE NEXT MEN IN. Re-sorted
      // because the generated players were pushed on the end rather than
      // merged in rating order, and a squad that is not the best of its own
      // pool is not a selection.
      pool.sort((a, b) => b.ca - a.ca)
      // ---- THE COACH NAMES HIS OWN SQUAD ----
      //
      // Owner, v1.1.17: "dont auto pick the squad, it should be the coaches
      // job to pick them."
      //
      // Every nation's squad was assembled here, the user's included, and the
      // country desk was handed a finished list to fiddle with. That is the
      // wrong way round for the one job the international game is FOR: the
      // squad is the decision, and it was being made for him before he saw a
      // name.
      //
      // So his nation's camp opens EMPTY and waits. Everybody else's is
      // picked exactly as before - thirty other federations naming squads is
      // world simulation, not a decision anybody is taking. The pool is still
      // built either way, because it is what the desk offers him to pick
      // from, and because the men in it need to exist.
      //
      // The camp cannot stay empty forever: nameNatSquad below fills it from
      // this same pool if the coach has not named it by the time a Test
      // arrives, so a Test is never played with twelve men.
      if (nat === state.natTeam && !assistantWindow(state, w)) {
        // opened a week early (openUserCampAhead, 1.9.15): the coach has
        // already been naming it, so it is not emptied again here
        if (userCampOpen(state, w)) continue
        openUserCamp(state, nat, w)
        continue
      }
      // AND SO DOES HIS TOUR PARTY (owner, 21 Nov 2026: "yes it should open
      // empty... all players"). The four unions hand him the sheet: every
      // eligible man in the four countries, wherever he plays. It is held
      // open by the same rule as his country's camp (country.ts natShortfall)
      // and topped up by shirt if he never names it (fillShortNatSquad).
      if (nat === 'LIO' && islesCoach(state)) {
        if (state.natSquads['LIO']) continue
        state.natSquads['LIO'] = []
        const v = { n: NAT_SQUAD_FLOOR }
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
          subject: tIn('en', 'news.islesNameSubj', v), body: tIn('en', 'news.islesName', v), k: 'news.islesName', v,
        })
        continue
      }
      // the front row may come from below the depth cut: a third hooker is
      // picked before a twentieth back, however far down the list he sits
      // AND FROM BELOW THE RATING BAR (1.8.17). The pool only reads men rated
      // 68 and up, so a week with two hookers hurt left a country with one
      // fit hooker over the bar and a squad that could not name a legal 23
      // (frontrowsquadprobe: 4 of 182, once tiredness weighed more and the
      // knocks came a little more often). A federation calls up its next
      // fit front-rower whatever his rating rather than play uncontested;
      // they are only reached for when the squad is short.
      const frCover = Object.values(state.players)
        .filter(p => (nat === 'LIO' ? HOME4.includes(p.nat) : p.nat === nat) &&
          p.clubId && homeBased(state, p, nat) && !p.injury && !p.onLoan &&
          // any shirt, since 1.9.16 gave every shirt a floor (nations.ts):
          // Tonga's third scrum-half is below the bar too
          !ranked.includes(p))
        .sort((a, b) => b.ca - a.ca || a.id - b.id)
      const travelling = withFrontRow([...pool, ...ranked.slice(target), ...frCover], w.size)
      // THE LAST CAMP'S MEN GO HOME WHEN THE NEXT ONE IS NAMED OVER IT (1.9.16).
      // A window that opens the week another closes (the autumn Tests on the
      // heels of the southern championship) keeps the squad standing: the
      // release above skips a nation "still wanted by another window". The
      // new squad was then written over the old list, and a man in the old
      // one but not the new kept natSquad for the rest of the season: his
      // club could not pick him and no coach could call him up. Found by
      // tests/natsquadflag.test.ts: 14 men a season, among them Albornoz at
      // Toulon, Tupou at Racing and Snyman at Leinster, who are overseas and
      // so not in the home-based autumn party.
      const staying = new Set(travelling.map(p => p.id))
      for (const id of state.natSquads[nat] ?? []) {
        const old = state.players[id]
        if (old && !staying.has(id)) old.natSquad = false
      }
      state.natSquads[nat] = travelling.map(p => p.id)
      // confidence (2.0.3): the last squad's men left at home feel it, the
      // men named are lifted. Not the Isles party: nobody expects that call
      if (nat !== 'LIO') {
        natOmitted(state, nat, staying, q => !!q.clubId && !q.onLoan && homeBased(state, q, nat))
        for (const p of travelling) natCalled(state, p)
      }
      for (const p of travelling) {
        p.natSquad = true
        p.morale = clamp(p.morale + 0.5, 1, 10) // the proudest phone call in rugby
        if (nat === 'LIO') {
          // no - THIS is the proudest phone call in rugby
          p.lions = (p.lions ?? 0) + 1
          p.morale = clamp(p.morale + 0.5, 1, 10)
          if (isMyClub(state, p.clubId)) lionsCalls.push(p)
        } else if (isMyClub(state, p.clubId)) userCalls.push(p)
      }
      // the national coach announces HIS squad - a proper occasion
      if ((nat === state.natTeam && !assistantWindow(state, w)) || (nat === 'LIO' && islesCoach(state))) {
        const FWD = ['LP', 'HK', 'TP', 'LK', 'FL', 'N8']
        // the squad sheet is the men who TRAVEL - the pool now runs deeper
        // than the squad, and the next men in are not in the announcement
        const fwd = travelling.filter(p => FWD.includes(p.pos))
        const bks = travelling.filter(p => !FWD.includes(p.pos))
        const line = (p: Player) => `${p.name}${(p.caps ?? 0) > 0 ? ` (${p.caps})` : ' (uncapped)'}${p.clubId ? ` - ${state.clubs[p.clubId]?.short ?? ''}` : ''}`
        const newCaps = travelling.filter(p => (p.caps ?? 0) === 0).length
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
          subject: `Your ${nationNameIn('en', nat)} squad is announced`,
          k: 'news.natSquad',
          v: {
            ...nationVars(nat), n: travelling.length,
            caps_k: newCaps ? 'news.natSquadNew' : 'news.natSquadCapped', newCaps,
            fwd: fwd.map(line).join('; '), bks: bks.map(line).join('; '),
          },
          body: [
            `The federation has published your ${travelling.length}-man squad for the window. ${newCaps ? `${newCaps} uncapped name${newCaps > 1 ? 's' : ''} in the room.` : 'A fully capped group.'}`,
            `Forwards | ${fwd.map(line).join('; ')}`,
            `Backs | ${bks.map(line).join('; ')}`,
          ].join('\n'),
        })
      }
    }
    if (lionsCalls.length) {
      // the honour of a career deserves better than the generic list
      const tour = isleTour(state)?.name ?? 'the Isles tour'
      const names = lionsCalls.map(p => `${p.name}${(p.lions ?? 0) > 1 ? ` (tour number ${p.lions})` : ''}`).join(', ')
      state.news.push({
        id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
        subject: `THE TOUR: ${lionsCalls.length === 1 ? lionsCalls[0].name.split(' ').slice(-1)[0] : `${lionsCalls.length} of yours`} make the tour`,
        k: (state.season * 5 + state.week * 3) % 2 === 0 ? 'news.lionsCallA' : 'news.lionsCallB',
        v: {
          n: lionsCalls.length, names, tour,
          who: lionsCalls.length === 1 ? lionsCalls[0].name.split(' ').slice(-1)[0] : String(lionsCalls.length),
          subj_k: lionsCalls.length === 1 ? 'news.lionsSubjOne' : 'news.lionsSubjMany',
          is_k: lionsCalls.length === 1 ? 'news.isOne' : 'news.isMany',
          he_k: lionsCalls.length === 1 ? 'news.heOne' : 'news.heMany',
        },
        body: [
          (state.season * 5 + state.week * 3) % 2 === 0
            ? `The call every player in these islands dreams of: ${names} ${lionsCalls.length === 1 ? 'is' : 'are'} going on ${tour}. The whole club walks taller this morning.`
            : `The ${tour} squad is out, and the club's name is on it: ${names}. Training stopped for the announcement. Nobody minded.`,
          `${lionsCalls.length === 1 ? 'He' : 'They'} will be away for the tour window. Plan the run-in accordingly - and welcome back a Lion.`,
        ].join('\n'),
        playerId: lionsCalls[0].id,
      })
    }
    if (userCalls.length) {
      // several windows can open the same week - one combined item, not two
      const names = userCalls.map(p => `${p.name} (${p.nat})`).join(', ')
      const existing = state.news.find(n =>
        n.week === state.week && n.season === state.season && n.subject === 'International call-ups')
      if (existing) {
        existing.body += ` Also called up: ${names}.`
        // and the same names into the key's variables, or a French reader sees
        // the first window's list and never the second. The engine finds this
        // story by its English subject, which is why that stays put.
        if (existing.v) existing.v.names = `${existing.v.names}, ${names}`
      } else {
        state.news.push({
          id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
          subject: `International call-ups`,
          body: `The following players have been called up and will be unavailable during the international window: ${names}.`,
          k: 'news.callUps',
          v: { names },
        })
      }
    }
}

/**
 * THE ISLES TOUR SQUAD LEAVES THE WEEK BEFORE ITS FIRST MATCH (QA, 1.9.15).
 * The tour's first week is a match week, and its call-ups ran while that week
 * settled: an Isles coach played the first provincial game with nobody in the
 * party (49-0). For the coach's tour only, the call-ups run at the end of the
 * week before, after that week's fixtures (the club finals keep their men).
 */
export function callUpsAhead(state: GameState, rng: Rng, ahead: 0 | 1 = 1): void {
  // THE OTHER SIDE NEEDS A SQUAD TOO (QA, 1.9.15). A window that opens on its
  // first Test (the summer tours, the Isles tour, the women's World Cup) had
  // its call-ups made while that week was settled, but the screen plays the
  // coach's match BEFORE the week settles: England met a Fiji with nobody in
  // it and won 71-0. Such a window, when it holds the coach's side, is called
  // up the week before instead, after that week's club games.
  const mine = state.natTeam
  const isles = islesCoach(state)
  const early: string[] = []
  for (const w of activeWindows(state)) {
    if (w.start !== state.week + ahead) continue
    const side = isles && w.nations.includes('LIO') ? 'LIO' : mine && w.nations.includes(mine) ? mine : null
    if (!side) continue
    const opensOnATest = state.fixtures.some(f => f.week === w.start && (f.homeId === side || f.awayId === side))
    if (side !== 'LIO' && !opensOnATest) continue
    early.push(`${state.season}:${w.id}`)
    callUps(state, w, rng)
  }
  if (early.length) state.natEarly = early.join(',')
}

/**
 * Top a short Test squad up to the floor, from the men actually available.
 *
 * Only ever the USER's nation - everyone else's is picked in full by
 * manageInternationals. Only ever when a Test for that nation falls this week,
 * because until then the empty sheet IS the job and filling it would be the
 * auto-pick the owner asked us to stop doing.
 */
/** THE ASSISTANT'S WINDOW (QA, 1.9.15). While the coach is away with the
 *  Isles XV, his own country's window that summer is his assistant's: the
 *  federation picks it, and it carries no campaign, target or review of his. */
export function assistantWindow(state: GameState, w: Window): boolean {
  if (!islesCoach(state) || w.nations.includes('LIO')) return false
  return activeWindows(state).some(o => o.nations.includes('LIO') && o.start <= w.end && w.start <= o.end)
}

/** The coach's camp for this window is already open (natWin for this window,
 *  and a squad list on the desk). */
function userCampOpen(state: GameState, w: Window): boolean {
  const nat = state.natTeam
  return !!nat && !!state.natSquads[nat] && !!state.natWin && state.natWin.nat === nat &&
    state.natWin.season === state.season && state.natWin.start === w.start
}

/** The coach's nation's camp opens EMPTY and waits for the coach (v1.1.17):
 *  the federation's own list kept as the yardstick, his own club's men the
 *  federation would take released to it, and the summons in the inbox. */
function openUserCamp(state: GameState, nat: string, w: Window): void {
  // anybody still standing from the camp before goes home first (1.9.16, as above)
  for (const id of state.natSquads[nat] ?? []) { const old = state.players[id]; if (old) old.natSquad = false }
  state.natSquads[nat] = []
  state.natSent = []
  state.natSentLoss = {}
  state.natCallGain = {}
  state.natFed = { nat, ids: federationPick(state, nat, w.size).map(p => p.id) }
  releaseClubDuty(state, nat, w.size)
  const v = { ...nationVars(nat), n: NAT_SQUAD_FLOOR }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
    subject: tIn('en', 'news.natNameSubj', v),
    body: tIn('en', 'news.natName', v),
    k: 'news.natName', v,
  })
}

/**
 * THE CAMP OPENS THE WEEK BEFORE IT IS NEEDED (QA, 1.9.15).
 *
 * The call-ups run while a window's first week is settled, which is AFTER the
 * coach has played that week. For the summer windows, whose first week is
 * already a Test week (the tour, the Isles tour, the women's summer series
 * and Pacific Four), the coach's Test was played with nobody in the camp: all
 * twenty-three shirts empty and uncontested scrums from the first minute, and
 * still booked against the ranking. The autumn and the Northern
 * Championship had a camp week on paper that the coach never saw.
 *
 * So the COACH's camp opens at the end of the week before: after that week's
 * fixtures (a club final is never robbed of its players), and for his nation
 * only, which draws nothing from the world's random stream. `ahead` is 1 at
 * the end of a week, and 0 for the first week of a new season, which has no
 * week before it.
 */
export function openUserCampAhead(state: GameState, ahead: 0 | 1): void {
  const nat = state.natTeam
  if (!nat) return
  for (const w of activeWindows(state)) {
    if (w.start !== state.week + ahead || !w.nations.includes(nat)) continue
    if (assistantWindow(state, w)) continue
    if (userCampOpen(state, w)) continue
    // a window ending this week (the women's summer series into the Pacific
    // Four): review it and send its players home now, before the new camp
    // takes the desk, or the review and the release are lost under it
    const old = state.natWin
    if (old && old.nat === nat && old.season === state.season && old.end < w.start && !old.review) reviewNatWindow(state, old.start)
    if (state.natSquads[nat]) {
      for (const id of state.natSquads[nat]) {
        const p = state.players[id]
        if (!p) continue
        p.natSquad = false
        p.cond = clamp(p.cond - 10, 20, 100)
      }
    }
    if (!state.natTeam) return // the review can end the job
    // A THIN NATION'S POOL EXISTS BEFORE ITS CAMP (QA, 1.9.15). It was
    // generated as the window began, a week after this camp opens, so a
    // Canada coach named his squad from five men. Its own dice, so the
    // world's stream is not moved.
    const real = Object.values(state.players).filter(p => p.nat === nat && (p.clubId || p.natGen) &&
      homeBased(state, p, nat) && !p.injury && !p.onLoan)
    const want = w.size + NAT_DEPTH
    if (nat !== 'LIO' && real.length < want) topUpPool(state, nat, real, want, mulberry32(hashString(`${state.seed}:${state.season}:${w.start}:${nat}:pool`)))
    openNatWindow(state, w)
    openUserCamp(state, nat, w)
  }
}

/**
 * A UNION THAT LOST MEN TO THE TOUR CALLS UP COVER (1.9.16). The Isles coach
 * names his party from the four unions' own camps (country.ts), so each of
 * them is made back up to a touring squad from its next men, by shirt. Only
 * while he holds the tour; nobody else's squad is touched.
 */
function refillUnions(state: GameState): void {
  if (!islesCoach(state) || !state.natSquads['LIO']) return
  const NEED: Record<string, number> = { LP: 3, HK: 3, TP: 3, LK: 3, FL: 3, N8: 1, SH: 2, FH: 2, CE: 3, WG: 3, FB: 1 }
  for (const nat of HOME4_NAT) {
    const named = state.natSquads[nat]
    if (!named) continue
    const w = activeWindows(state).find(o => o.nations.includes(nat) && state.week >= o.start && state.week <= o.end)
    if (!w) continue
    const want = Math.min(w.size, NAT_SQUAD_FLOOR + 5)
    const left = Object.values(state.players)
      .filter(p => p.nat === nat && p.clubId && homeBased(state, p, nat) && !p.injury && !p.natSquad && !p.onLoan)
      .sort((a, b) => b.ca - a.ca || a.id - b.id)
    while (named.length < want && left.length) {
      const room = named.map(id => state.players[id]).filter((q): q is Player => !!q)
      let i = left.findIndex(p => room.filter(q => q.pos === p.pos).length < (NEED[p.pos] ?? 0))
      if (i < 0) i = 0
      const p = left.splice(i, 1)[0]
      named.push(p.id)
      p.natSquad = true
    }
  }
}

export function fillShortNatSquad(state: GameState) {
  refillUnions(state)
  // not gated on employment: a coach between club jobs still has a country,
  // and its camp opens empty for him like anyone's (see natSquadHold)
  // the tour party on an Isles tour (1.9.16): it opens empty for him too
  const nat = islesCoach(state) && state.natSquads['LIO'] ? 'LIO' : state.natTeam ?? state.natOrphan
  if (!nat) return
  const playing = state.fixtures.some(f =>
    !f.played && f.week === state.week && (f.homeId === nat || f.awayId === nat))
  if (!playing) return
  // (a club coach's due men went to camp when the window opened, 9.10. They
  // are not topped up again here: an AI federation picks once, at the start,
  // and a man who comes off the treatment table mid-window stays with his club)
  const size = activeWindows(state).find(w =>
    w.nations.includes(nat) && state.week >= w.start && state.week <= w.end)?.size ?? NAT_SQUAD_SIZE
  const named = state.natSquads[nat] ?? []
  // FIT MEN, NOT NAMES (1.9.16). Twenty-three named and two of them hurt in
  // camp is twenty-one, and the Test was played with holes on the bench: the
  // union sends injury cover, as a union does.
  const fit = named.filter(id => state.players[id] && !state.players[id].injury)
  if (fit.length >= NAT_SQUAD_FLOOR || named.length >= size) return
  const inCamp = new Set(named)
  const candidates = Object.values(state.players)
    .filter(p => !inCamp.has(p.id) && (nat === 'LIO' ? HOME4_NAT.includes(p.nat) : p.nat === nat) &&
      // the tour takes from the unions' own camps (country.ts inOwnUnionCamp)
      p.clubId && homeBased(state, p, nat) && !p.injury && (!p.natSquad || (nat === 'LIO' && (state.natSquads[p.nat] ?? []).includes(p.id))))
    .sort((a, b) => b.ca - a.ca)
  // the top-up obeys the same club quota the coach does (9.10), or naming a
  // short squad would let the federation's top-up do the raiding for him
  const fed = conflictedClub(state) ? federationList(state, nat, size) : []
  // A 23 THAT CAN FILL A TEAM SHEET (1.9.16). The top-up was the best by
  // rating and nothing else, so a camp left unnamed could be made up to 23
  // with no second scrum-half or no lock for the bench. Each place goes to
  // the best man in a shirt the room is still short of, and only then to
  // the best man left.
  const NEED: Record<string, number> = { LP: 2, HK: 2, TP: 2, LK: 3, FL: 2, N8: 1, SH: 2, FH: 2, CE: 2, WG: 2, FB: 1 }
  const spare: Player[] = []
  const left = [...candidates]
  while (spare.length < Math.min(NAT_SQUAD_FLOOR - fit.length, size - named.length) && left.length) {
    const room = [...fit.map(id => state.players[id]), ...spare]
    const short = (pos: string) => room.filter(q => q.pos === pos).length < (NEED[pos] ?? 0)
    const ok = (p: Player) => clubQuotaLeft(state, nat, size, [...named, ...spare.map(q => q.id)], p.clubId!, fed) > 0
    let i = left.findIndex(p => short(p.pos) && ok(p))
    if (i < 0) i = left.findIndex(ok)
    if (i < 0) break
    spare.push(left.splice(i, 1)[0])
  }
  if (!spare.length) return
  for (const p of spare) {
    if (nat === 'LIO' && p.natSquad) state.natSquads[p.nat] = (state.natSquads[p.nat] ?? []).filter(id => id !== p.id)
    named.push(p.id)
    p.natSquad = true
  }
  state.natSquads[nat] = named
  if (nat === 'LIO') refillUnions(state)
  const v = { ...nationVars(nat), n: spare.length }
  state.news.push({
    id: state.nextId++, week: state.week, season: state.season, type: 'intl', read: false,
    subject: tIn('en', 'news.natFilledSubj', v),
    body: tIn('en', 'news.natFilled', v),
    k: 'news.natFilled', v,
  })
}

const HOME4_NAT = ['ENG', 'IRE', 'SCO', 'WAL']
