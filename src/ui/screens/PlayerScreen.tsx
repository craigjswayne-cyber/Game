import { feeSteps, stepFee, wageDown, wageStep } from '../../game/bidstep'
import { R2 } from '../../game/release2'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { scrollContentTo } from '../pageReset'
import AttrGrid, { bestInShirt } from '../AttrGrid'
import { ATTR_KEYS, POS_ORDER, SEASON_WEEKS, careerRows, careerTable, injuryRecord, kickRecord, fmtMoney, fmtWage, shownMoney, injuryDesc, type Attrs, type GameState, type Player, type Pos, type TrainingFocus, contractYear, seasonLabel } from '../../game/model'
import { liveRivalBid } from '../../game/rivalbids'
import { keepJoker, keepJokerTerms } from '../../game/joker'
import { agreeFee, agreePreContract, preContractWage, askingPrice, buyTerm, buyTermsDemand, floorPrice, pendingDeal, sellerWillingness, offerRenewalAt, renewalDemand, renewalDemandFor, renewalTerm, offerFreeAgent, freeAgentDemand, freeAgentTerm, FREE_TERMS, signOnTerms } from '../../game/ai'
import { openDate } from '../../game/window'
import { InjuryMark, PosBadge, SectionTitle, Stars, TwoStep, RewardedButton, spotNote } from '../components'
import { deskNat, natBarOf, natCallUp, natDrop, natWindow } from '../../game/country'
import { natQualifies } from '../../game/nations'
import { nationName } from '../../game/nations'
import { Flag } from '../flags'
import { effAt, fineAttr, firstProWage } from '../../game/attributes'
import { askedToStop, oddsWord, pushOnRetrain, retrainBlock, retrainOdds, retrainOf, retrainProgress, retrainTargets, retrainWeeks, startRetrain, stopRetrain } from '../../game/retrain'
import { devTarget } from '../../game/devtarget'
import { attrRange, fuzzedCa, knowledge, shownCa, paRange, persKnown, reportStage, seenValue, wonderkidKnown } from '../../game/scout'
import { benchNote, temperRead } from '../../game/temperament'
import { traitHints } from '../../game/formtraits'
import { confReport } from '../../game/confidence'
import { habitHint } from '../../game/habits'
import { playerStory } from '../../game/stories'
import { bondsLine } from '../../game/bonds'
import { canAgencyFile, canSecondOpinion } from '../../game/rewarded'
import { rewardedAvailable } from '../../game/monetise'
import { LOAN_BUY_MIN_WEEKS, LOAN_EARN_APPS, loanBuy, loanBuyOffer, loanHasOption, loanOut, loanOutBoost, loanRecall, loanSendBack } from '../../game/loans'
import { noteUse } from '../../game/usage'
import { releaseBlock, releaseCost, releasePlayer } from '../../game/release'
import { MARQUEE_SLOTS, marqueeOpen, swapMarquee, toggleMarquee, wageRoom } from '../../game/cap'
import { answerRequest, canAnswerRequest, canChat, chatBudget, armRoundPlayer, praisePlayer, warnPlayer } from '../../game/chats'
import { requestLocked, startPromise } from '../../game/handshake'
import { persName, posName, traitName, t, tIn, localeTag } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { driverLines, learningLines, monthKey, outlookLine, TL } from '../../game/devproject'
import { activeEntry } from '../../game/season'
import { focusIds } from '../../game/development'
import { armDebut, sendDown } from '../../game/acadcall'

/** The timeline's moment chips, in the order they read (devproject TL). */
const TL_KEYS: [number, string][] = [
  [TL.joined, 'dev.tlJoined'], [TL.debut, 'dev.tlDebut'], [TL.breakthrough, 'dev.tlBreakthrough'],
  [TL.stall, 'dev.tlStall'], [TL.injury, 'dev.tlInjury'], [TL.plan, 'dev.tlPlan'],
  [TL.up, 'dev.tlUp'], [TL.down, 'dev.tlDown'],
]
import ScoutReportCard from '../ScoutReport'
import { acc } from '../accent'

/** Set by the scout report's Make an offer (Scouting.tsx): the page opens
 *  scrolled to the deal, once. */
export const offerFocus: { id: number | null } = { id: null }
/** A caller that wants a man's page opened on a tab other than Profile (the
 *  scout sheet's Attributes button, 1.9.12): set before go('player', id). */
export const tabFocus: { id: number | null; tab: 'attrs' | 'career' } = { id: null, tab: 'attrs' }

/** the four attribute groups, as the grid heads them */
const ATTR_GROUPS: [string, (keyof Attrs)[]][] = [
  ['player.grpSetPiece', ['scr', 'lin', 'ruc', 'tac', 'str']],
  ['player.grpSkills', ['han', 'pas', 'kic', 'goa']],
  ['player.grpPhysical', ['pac', 'agi', 'sta']],
  ['player.grpMental', ['vis', 'dec', 'pos', 'wor', 'agg', 'lea']],
]
const SHIRT: Record<Pos, number> = { LP: 1, HK: 2, TP: 3, LK: 4, FL: 6, N8: 8, SH: 9, FH: 10, WG: 11, CE: 12, FB: 15 }

const signed = (x: number) => `${x >= 0 ? '+' : ''}${(Math.round(x * 10) / 10).toFixed(1)}`

export default function PlayerScreen({ playerId }: { playerId: number }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  useEffect(() => {
    if (offerFocus.id !== playerId) return
    offerFocus.id = null
    // inside the game's own column only: scrollIntoView moves every ancestor,
    // and WebKit will move the document (pageReset.ts)
    const id = window.setTimeout(() => scrollContentTo(document.getElementById('deal-desk')), 60)
    return () => window.clearTimeout(id)
  }, [playerId])
  const [msg, setMsgRaw] = useState<string | null>(null)
  /**
   * Say something back, WHERE THE MANAGER IS LOOKING.
   *
   * Reported from live play: "there was no conclusion to the negotiations when I
   * met him at his ask." The engine had concluded it perfectly - the player
   * signed - and the sentence saying so was rendered in a card near the top of a
   * page whose contract controls are at the bottom. He tapped Offer, the panel
   * closed, and nothing within a screenful of his thumb changed. Every action on
   * this page had the same fault: the answer arrived somewhere he could not see.
   */
  const msgRef = useRef<HTMLDivElement>(null)
  const setMsg = (text: string | null) => {
    setMsgRaw(text)
    if (text) requestAnimationFrame(() => msgRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }
  // the conclusion of the contract talks, shown inside the talks card
  const [talkOutcome, setTalkOutcome] = useState<string | null>(null)
  const [chatMsg, setChatMsg] = useState<string | null>(null)
  // what the chat did to him, shown under his reply (release2 chatsBite)
  const [chatFx, setChatFx] = useState<{ m: number; f: number } | null>(null)
  const chat = (fn: (g: typeof game, q: typeof p) => string) => {
    const m0 = p.morale, f0 = p.form
    setChatMsg(fn(game, p))
    setChatFx(R2.chatsBite ? { m: p.morale - m0, f: p.form - f0 } : null)
    noteUse('chat'); touch()
  }
  const [natMsg, setNatMsg] = useState<string | null>(null)
  const [talkSigned, setTalkSigned] = useState(false)
  const [bidding, setBidding] = useState(false)
  const [bid, setBid] = useState(0)
  const [counter, setCounter] = useState<number | null>(null)
  // stage 2 of the 8D flow: fee agreed, personal terms on the table
  const [termsFee, setTermsFee] = useState<number | null>(null)
  const [wage, setWage] = useState(0)
  const [signOn, setSignOn] = useState(0)
  const [promiseMin, setPromiseMin] = useState(false)
  const [asMarquee, setAsMarquee] = useState(false)
  const [negotiating, setNegotiating] = useState(false)
  /** The wage box holds TEXT, not a number.
   *
   *  As a number it round-tripped through Number(e.target.value) on every
   *  keystroke, so clearing the box gave Number('') === 0, the input redrew as
   *  "0", and the next digit landed after it: type 4000 into an empty box and
   *  you got "04000" (user: "when i manually type a number, i remove the number
   *  and type and a 0 always comes up first"). Keeping the raw string means an
   *  empty box stays empty and only the offer button parses it. */
  const [wageText, setWageText] = useState('0')
  const wageOffer = Math.max(0, Math.round(Number(wageText) || 0))
  const [wageCounter, setWageCounter] = useState<number | null>(null)
  /** the length on the table in free-agent talks (1.9.14) */
  const [faYears, setFaYears] = useState(2)
  /** the length on the table for a man being bought; null is his own choice (ai.buyTerm) */
  const [buyYears, setBuyYears] = useState<number | null>(null)
  /** the length on the table when renewing one of his own men (1.9.17) */
  const [rnYears, setRnYears] = useState(2)
  const [compare, setCompare] = useState(false)
  // another club's man: his development card is folded (1.8.2 trim, see below)
  const [devOpen, setDevOpen] = useState(false)
  // three pages instead of one long scroll (user: fewer scrolls, more pages)
  const [ptab, setPtab] = useState<'profile' | 'attrs' | 'career' | 'notes'>(() => {
    if (tabFocus.id !== playerId) return 'profile'
    tabFocus.id = null
    return tabFocus.tab
  })

  const p = game.players[playerId]
  if (!p) return <div className="muted" style={{ padding: 14 }}>{t('player.gone')}</div>

  const club = p.clubId ? game.clubs[p.clubId] : null
  // a manager out of a club job manages nobody's players (QA, 1.9.15: a
  // nation-only coach could still demote and talk to his old club's squad)
  const mine = !game.unemployed && p.clubId === game.userClubId
  const avg = p.stats.apps ? (p.stats.ratingSum / p.stats.apps) : 0
  const ask = club && !mine ? askingPrice(game, p) : 0
  const natOnly = !!game.unemployed && !!game.natTeam
  const know = knowledge(game, p)
  const shortlisted = game.shortlist.includes(p.id)
  const toggleShortlist = useStore(s => s.toggleShortlist)
  const rewardAgency = useStore(s => s.rewardAgency)
  const rewardOpinion = useStore(s => s.rewardOpinion)

  /* FOUR HONEST GROUPS (1.9.0). There were three, and the third was called
     Physical while holding positioning, work rate and leadership; Skills held
     vision and decisions, and aggression sat with the scrum. A manager reading
     the headings to find what a man's body can do was reading the wrong six.
     Tackling stays with the contact work (model.ts: `tac` is tackling, a
     collision skill, not a tactical one). */
  // one-tap comparison: this man against your best in the same shirt
  const rival = !mine ? bestInShirt(game, p) : null

  // his shirt: where he sits on the sheet, or the number of his position
  const seat = club ? club.tactic.lineup.indexOf(p.id) : -1
  const shirt = seat >= 0 && seat < 23 ? seat + 1 : SHIRT[p.pos]

  return (
    <>
      {/* THE HEADER (2.0.0): who he is on his club's card with his shirt
          number, then the four figures that decide whether you pick him */}
      <div className="pp-hero">
        <div className="pp-who">
          <h3>{p.name}</h3>
          <div className="pp-line">
            {posName(p.pos)}
            {p.alt.length > 0 && <span>{t('player.alsoPlays', { pos: p.alt.join(', ') })}</span>}
            {club && <> · <button className="club-link" onClick={() => go('club', club.id)}>{club.short}</button></>}
          </div>
          <div className="pp-sub">
            <Flag code={p.nat} /> {t('player.natLine', { country: nationName(p.nat), age: p.age })}
            {(p.caps ?? 0) > 0 ? ` · ${p.caps} ${t('player.caps')}` : ''}
            {p.intl ? t('player.international') : ''}{p.youth ? t('player.academyGrad') : ''}
          </div>
          {p.injury && (
            <div data-injury-top className="pp-inj">
              <InjuryMark p={p} week={game.week} weeks={false} />
              <span>{t('player.injuredChip', { desc: injuryDesc(p.injury), n: Math.max(0, p.injury.until - game.week) })}</span>
            </div>
          )}
        </div>
        <b className="pp-num" aria-hidden="true">{shirt}</b>
      </div>
      <div className="stat-three pp-tiles">
        <div title={t('player.overallTitle')}><b>{shownCa(game, p) == null ? '?' : Math.round(fuzzedCa(game, p))}{shownCa(game, p) != null && know < 95 && <small> ?</small>}</b><span>{t('transfers.colAbility')}</span></div>
        <div><b>{p.form.toFixed(1)}</b><span>{t('transfers.colForm')}</span></div>
        {!natOnly && <div title={t('player.valueTitle')}><b className="gold">{fmtMoney(seenValue(game, p))}{!mine && know < 95 && (p.clubId != null || !R2.fixFreeAgent) && <small> ?</small>}</b><span>{t('player.value')}</span></div>}
        {p.age <= 23 && (() => {
          const r = paRange(game, p)
          return <div title={t(mine ? 'dev.ceilingStaffTitle' : 'player.ceilingTitle')}><b>{r ? (r[0] === r[1] ? r[0] : `${r[0]}-${r[1]}`) : '?'}</b><span>{t('player.ceiling')}</span></div>
        })()}
      </div>
      <div className="tab-bar pp-tabs">
        {([['profile', 'player.tabProfile'], ['attrs', 'player.tabAttributes'], ['career', 'player.tabCareer'], ['notes', 'player.tabNotes']] as const).map(([k, l]) => (
          <button key={k} className={ptab === k ? 'active' : ''} onClick={() => setPtab(k)}>{t(l)}</button>
        ))}
      </div>
      {ptab === 'notes' && <>
      {/* ---- what this man is, in one sentence, before any numbers ----
          The profile opened with a wall of eighteen chips, all the same size and
          weight, so the two facts that actually decide whether you pick him -
          how good he is and whether he is fit - had no more prominence than his
          sign-on perks (user: "player profiles need work. they should be
          clearer"). The verdict line reads them out loud first, and every chip
          below now carries a plain-language title so a long-press explains it. */}
      <div className="card" style={{ ...acc(p.injury || p.bans > 0 ? 'var(--danger)' : p.form >= 7 ? 'var(--text-positive)' : 'var(--gold)') }}>
        <div className="meta" style={{ fontSize: '0.8125rem', lineHeight: 1.5 }}>{verdictLine(game, p, mine)}</div>
      </div>

        {/* HIS STORY WITH YOU (1.8.4, stories.ts): one to three lines for the
            few men who have one, read from what the save already holds */}
        {(() => {
          const story = playerStory(game, p)
          if (!story.length) return null
          return (
            <div className="player-story" style={{ marginTop: 8, paddingTop: 6, padding: '6px 14px' }}>
              {story.map(l => <div key={l.why} className="meta" style={{ fontStyle: 'italic' }}>{t(l.k, l.v)}</div>)}
            </div>
          )
        })()}
      {/* THE READ AND THE CHARACTER, SIDE BY SIDE WHERE THERE IS ROOM (1.9.0):
          stacked they made a scouted man's page 3.15 screenfuls deep on a
          landscape phone (scrollaudit holds it under 3); abreast they cost
          one card's height. On a portrait phone the pair simply stacks. */}
      <div className="read-pair">
      {/* ---- HIS NERVE, AND HIS MINUTES (1.8.0, E7 + E8) ----
          The hidden consistency and big-match traits in plain words, as sure
          as the club's knowledge of him (game/temperament.ts): nothing for
          another club's man until a detailed report, hedged until the full
          file; your own after some matches for you or a good analyst. And the
          growth cost of sitting out, which the game charged and never said. */}
      {(() => {
        const tr = temperRead(game, p)
        const bn = benchNote(game, p)
        // the hidden form tendencies, in plain words at the same thresholds
        // (formtraits.ts): never a name for them
        const hints = traitHints(game, p)
        // and at most one plain line about a secret habit (habits.ts), for
        // his own staff only once they know him fully: never a name for it
        const habit = habitHint(game, p)
        if (habit) hints.push(habit)
        if (!tr.lines.length && !bn && !hints.length) return null
        return (
          <div className="card temper-card">
            <div className="fact-label">{t(mine ? 'player.readStaff' : 'player.readScouts')}</div>
            {tr.lines.map(l => <div key={l.k} className="meta">{t(l.k, l.v)}</div>)}
            {hints.map(k => <div key={k} className="meta">{t(k)}</div>)}
            {bn && <div className="meta bench-note">{t(bn.k, bn.v)}</div>}
          </div>
        )
      })()}

      {/* ---- HIS CHARACTER (1.9.0) ----
          The signature trait and the personality have driven the match engine
          and the office for many releases (attributes.ts deriveTrait, matchEngine.ts,
          ai.ts, talkback.ts) and no screen ever named either, so a Hot Head's
          cards and a Mercenary's wage demand arrived as surprises. Named here
          with one line each on what it actually does, gated like the temper
          card above: the trait once a detailed report is in (tape shows how a
          man plays), the personality only with the full file (persKnown, who
          a man is takes the longest). Your own men are fully known. */}
      {(() => {
        const st = mine ? 3 : reportStage(game, p)
        const traitKnown = st >= 2
        const persSeen = mine || persKnown(game, p)
        return (
          <div className="card temper-card char-card" data-testid="char-card">
            <div className="fact-label">{t('player.character')}</div>
            {traitKnown
              ? p.trait
                ? <div className="meta" data-testid="char-trait"><b>{traitName(p.trait)}</b>{' · '}{t(`traitFx.${p.trait}`)}</div>
                : <div className="meta" data-testid="char-trait">{t('player.charNoTrait')}</div>
              : <div className="meta muted" data-testid="char-trait-hidden">{t('player.charTraitUnknown')}</div>}
            {persSeen
              ? <div className="meta" data-testid="char-pers"><b>{persName(p.pers)}</b>{' · '}{t(`persFx.${p.pers}`)}</div>
              : <div className="meta muted" data-testid="char-pers-hidden">{t('player.charPersUnknown')}</div>}
          </div>
        )
      })()}
      </div>

      {/* ---- DEVELOPMENT AS A PROJECT (1.8.2, devproject.ts) ----
          What the staff believe about how he is developing, in plain words:
          their estimate of his ceiling (a band until about 23), how the
          season is going against it, what they have learned about how he
          learns, what is helping or holding him back this month, and his
          programme. Never a hidden number. Another club's man gets only
          what a full scouting file says, and gets it folded: the card is
          mostly about your own players, and with the scout report above it
          his page ran past three screenfuls on a landscape phone
          (scrollaudit). A full-width row keeps the 44px tap floor. */}
      {(() => {
        const band = mine && p.age <= 23 ? paRange(game, p) : null
        const out = outlookLine(game, p, band)
        const learn = learningLines(game, p, !mine && reportStage(game, p) >= 3)
        const drv = driverLines(game, p)
        const entry = mine ? activeEntry(game, p.id) : null
        const focused = mine && focusIds(game).includes(p.id)
        if (!band && !out && !learn.length && !drv.length && !entry && !focused) return null
        const focusName = (f: TrainingFocus) => t(`training.focus${f[0].toUpperCase()}${f.slice(1)}`)
        const toggle = !mine && (
          <button className="btn ghost block" aria-expanded={devOpen} data-dev-toggle
            onClick={() => setDevOpen(v => !v)}>
            {t(devOpen ? 'dev.hideCard' : 'dev.showCard')}
          </button>
        )
        if (!mine && !devOpen) return toggle
        return (
          <>
          {toggle}
          <div className="card dev-card">
            <div className="fact-label">{t('dev.cardLabel')}</div>
            {band && (
              <div className="meta" title={t('dev.ceilingStaffTitle')}>
                {t('dev.ceilingStaff')} <b>{band[0] === band[1] ? band[0] : `${band[0]}-${band[1]}`}</b>
                {/* A SECOND OPINION (1.8.2, rewarded.ts): one step narrower, on
                    this line rather than a block of its own, once a season */}
                {rewardedAvailable('opinion') && canSecondOpinion(game, p.id) && (
                  <>{' '}<RewardedButton place="opinion" className="btn ghost tiny spot" style={{ marginLeft: 2, verticalAlign: 'baseline' }} label={t('till.watchOpinion')}
                    onDone={out => {
                      if (out === 'completed') setMsg(t(rewardOpinion(p.id) ? 'till.opinionDone' : 'till.favourGone', { name: p.name }))
                      else setMsg(spotNote(out))
                    }} /></>
                )}
              </div>
            )}
            {out && <div className="meta"><b>{t(out.k, out.v)}</b></div>}
            {learn.map(l => <div key={l.k} className="meta">{t(l.k, l.v)}</div>)}
            {drv.map(l => <div key={l.k} className="meta muted">{t(l.k, l.v)}</div>)}
            {entry && (
              <div className="meta" style={{ marginTop: 3 }}>
                {entry.plan2
                  ? t('dev.planTwo', { plan: focusName(entry.plan), plan2: focusName(entry.plan2), n: entry.pts ?? 0 })
                  : t('dev.planOne', { plan: focusName(entry.plan), n: entry.pts ?? 0 })}
                {' '}{t(monthKey(game, p))}
              </div>
            )}
            {focused && <div className="meta">{t('dev.onFocus')}</div>}
          </div>
          </>
        )
      })()}

      {/* ---- WHO HE IS CLOSE TO (bonds.ts): one line, no new screen ---- */}
      {(() => {
        const b = bondsLine(game, p)
        if (!b) return null
        const names = (ps: Player[]) => ps.map(x => x.name).join(t('common.listSep'))
        return (
          <div className="card bonds-card">
            <div className="fact-label">{t('player.bondsLabel')}</div>
            {b.voice && <div className="meta">{t('player.bondsVoice')}</div>}
            {b.close.length > 0 && <div className="meta">{t('player.bondsClose', { names: names(b.close) })}</div>}
            {b.clash.length > 0 && <div className="meta">{t('player.bondsClash', { names: names(b.clash) })}</div>}
          </div>
        )
      })()}

      {/* ---- THE RECORD (owner, v1.2.7) ----
          One form pill and one last rating could not answer the question a
          manager actually asks - "is he declining or did he have a bad week" -
          and one current injury could not tell an injury-hit man from an unlucky
          one. The last ten ratings, oldest first, and every injury this career. */}
      {((p.ratings?.length ?? 0) > 0 || (p.injLog?.length ?? 0) > 0) && (
        <div className="card record-card">
          {(p.ratings?.length ?? 0) > 0 && (() => {
            const rs = p.ratings!
            const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
            const recent = avg(rs.slice(-3))
            const before = rs.length > 3 ? avg(rs.slice(0, -3)) : recent
            const trend = rs.length < 4 ? 'player.trendEarly' : recent - before > 0.35 ? 'player.trendUp' : before - recent > 0.35 ? 'player.trendDown' : 'player.trendLevel'
            return (
              <>
                <div className="fact-label">{t('player.formHistory')}</div>
                <div className="rating-run" aria-label={t('player.formHistory')}>
                  {rs.map((r, i) => (
                    <span key={i} className={`rating-dot ${r >= 7.5 ? 'hi' : r < 6 ? 'lo' : ''}`} title={r.toFixed(1)}>{r.toFixed(1)}</span>
                  ))}
                </div>
                <div className="meta" style={{ marginTop: 3 }}>{t(trend, { n: rs.length, avg: avg(rs).toFixed(1) })}</div>
              </>
            )
          })()}
          {(p.injLog?.length ?? 0) > 0 && (() => {
            // the whole record, packed and whole (injuryRecord); the last
            // three named below are always whole (injLog)
            const log = injuryRecord(p)
            const weeks = log.reduce((s, e) => s + e.weeks, 0)
            const seasons = Math.max(1, game.season - log[0].s + 1)
            const perSeason = weeks / seasons
            const read = perSeason >= 10 ? 'player.injHeavy' : perSeason >= 5 ? 'player.injWatch' : 'player.injSound'
            return (
              <>
                <div className="fact-label" style={{ marginTop: (p.ratings?.length ?? 0) > 0 ? 8 : 0 }}>{t('player.injuryRecord')}</div>
                <div className="meta">{t('player.injuryTally', { n: log.length })}, {t('player.injuryWeeksOut', { n: weeks })} · <b>{t(read)}</b></div>
                <div className="meta muted" style={{ fontSize: '0.75rem' }}>
                  {p.injLog!.slice(-3).reverse().map((e, i) => (
                    <span key={i}>{i > 0 ? ' · ' : ''}{injuryDesc({ desc: e.dk, dk: e.dk })} ({t('player.injWeeks', { n: e.weeks })})</span>
                  ))}
                </div>
              </>
            )
          })()}
        </div>
      )}

      </>}
      {ptab === 'profile' && <>
      {/* WHAT HE NEEDS FROM YOU (2.0.3, devtarget.ts): your own young men only */}
      {!natOnly && (() => {
        const tg = devTarget(game, p)
        if (!tg) return null
        return (
          <div className="card dev-target" data-dev-target>
            <div className="fact-label">{t('devTarget.label')}</div>
            {tg.starts && (
              <div className="dt-bar">
                <i><i style={{ width: `${Math.min(100, Math.round(tg.starts.n / tg.starts.of * 100))}%` }} /></i>
                <b>{t('devTarget.count', tg.starts)}</b>
              </div>
            )}
            {tg.lines.map(l => <div key={l.k} className={`meta${l.tone ? ` dt-${l.tone}` : ''}`}>{t(l.k, l.v)}</div>)}
          </div>
        )
      })()}
      <div className="card pp-gauges">
        <div title={t('player.fitnessTitle')}>
          <b className={p.cond >= 90 ? 'good' : p.cond >= 72 ? 'gold' : 'bad'}>{Math.round(p.cond)}</b><span>{t('player.fitness')}</span>
          <i><i style={{ width: `${Math.round(p.cond)}%` }} /></i>
        </div>
        <div title={t('player.sharpnessTitle')}>
          <b className={p.sharp >= 80 ? 'good' : p.sharp >= 55 ? 'gold' : 'bad'}>{Math.round(p.sharp)}</b><span>{t('player.sharpness')}</span>
        </div>
        <div title={t('player.moraleTitle')}>
          <b className={p.morale >= 6 ? 'good' : p.morale >= 5 ? 'gold' : 'bad'}>{moraleWord(p.morale)}</b><span>{t('player.morale')}</span>
        </div>
      </div>
      {R2.confidence && (() => {
        const c = confReport(game, p)
        const tone = c.value >= 58 ? 'good' : c.value > 42 ? 'gold' : 'bad'
        return (
          <div className="card pp-groups" data-confidence>
            <div className="pp-groups-head"><b>{t('conf.title')}</b><b className={tone}>{t(`conf.${c.band}`)}</b></div>
            <div className="pp-bar"><span>{t('conf.outOf')}</span><i><i style={{ width: `${c.value}%` }} /></i><b>{c.value}</b></div>
            {c.reasons.map(r => (
              <div key={r.k} className="meta" data-conf-reason={r.k}>
                <b className={r.up ? 'good' : 'bad'} aria-hidden="true">{r.up ? '▲' : '▼'}</b> {t(r.k, r.v)}
              </div>
            ))}
            {!c.reasons.length && <div className="meta muted">{t('conf.none')}</div>}
            <div className="meta muted">{t('conf.note')}</div>
          </div>
        )
      })()}
      <div className="card pp-groups">
        <div className="pp-groups-head"><b>{t('player.attributes')}</b><button onClick={() => setPtab('attrs')}>{t('player.allAttrs')} ›</button></div>
        {ATTR_GROUPS.map(([title, keys]) => {
          // on the 1 to 100 scale the grid shows, as the club reads them
          const rs = keys.map(k => { const n = ATTR_KEYS.indexOf(k); const [a, b] = attrRange(game, p, k); return [fineAttr(p.id, n, a), fineAttr(p.id, n, b)] })
          const lo = Math.round(rs.reduce((x, r) => x + r[0], 0) / rs.length)
          const hi = Math.round(rs.reduce((x, r) => x + r[1], 0) / rs.length)
          return (
            <div className="pp-bar" key={title}>
              <span>{t(title)}</span><i><i style={{ width: `${Math.round((lo + hi) / 2)}%` }} /></i><b>{lo === hi ? lo : `${lo}-${hi}`}</b>
            </div>
          )
        })}
      </div>
      <div className="card pp-money">
        {!natOnly && <div title={t('player.wageTitle')}><b>{fmtWage(p.wage)}<small>{t('common.perWeek')}</small></b><span>{t('player.wage')}</span></div>}
        {/* the month too (1.9.17): every deal runs to the end of June */}
        <div title={t('player.contractToTitle')}>
          <b className={p.contractEnds <= game.season ? 'bad' : ''}>{new Intl.DateTimeFormat(localeTag(), { month: 'short', year: 'numeric' }).format(new Date(contractYear(p.contractEnds), 5, 30))}</b><span>{t('player.contractTo')}</span>
        </div>
        {mine && !natOnly && !negotiating && !p.acad && !p.onLoan && !p.loanFrom && (
          <button className="btn ghost pp-talks" aria-label={t('player.openContractTalks')} onClick={() => {
            setRnYears(renewalTerm(p))
            setNegotiating(true); setWageText(String(Math.round(renewalDemand(p) * 0.9 / 50) * 50))
            setWageCounter(null); setTalkOutcome(null); setTalkSigned(false)
            window.setTimeout(() => scrollContentTo(document.getElementById('deal-desk')), 60)
          }}>{t('player.talksShort')}</button>
        )}
      </div>

      {/* ---- THE CALL, FROM HIS OWN PAGE (owner, 1.9.16: "you should also be
          able to call up from inside people's profiles") ----
          A national coach reads a man's page to decide on him, then had to go
          back to the desk and find him again in a list of two thousand. The
          same two functions the desk calls, so every rule there holds here,
          and a man who cannot be called says why. Only while a window is open
          and only for a man who qualifies for the coach's side. */}
      {(() => {
        const nat = deskNat(game)
        if (!nat || !natWindow(game) || !natQualifies(p, nat)) return null
        const inSquad = (game.natSquads[nat] ?? []).includes(p.id)
        const bar = inSquad ? null : natBarOf(game, p)
        return (
          <div className="card" data-nat-call style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: '0.875rem' }}>{t(inSquad ? 'player.natDeskIn' : 'player.natDeskOut')}</b>
              {bar && <div className="meta" style={{ color: 'var(--text-negative)' }}>{t(bar === 'injured' ? 'legacy.coBarInjured' : bar === 'abroad' ? 'legacy.coBarAbroad' : 'legacy.coBarNoClub')}</div>}
              {natMsg && <div className="meta" style={{ color: 'var(--text-negative)' }}>{natMsg}</div>}
            </div>
            {!bar && (
              <button className={`btn ${inSquad ? 'ghost' : 'gold'}`} data-nat-call-btn style={{ minHeight: 44 }}
                onClick={() => { setNatMsg((inSquad ? natDrop : natCallUp)(game, p.id)); void useStore.getState().persist(); touch() }}>
                {t(inSquad ? 'legacy.coDrop' : 'legacy.coCallUp')}
              </button>
            )}
          </div>
        )
      })()}

      {!mine && (
        <div className="meta" style={{ padding: '2px 16px 4px', fontSize: '0.75rem' }}>
          <Glyph name="agency" /> {t(`scoutStage.${reportStage(game, p)}`)}
        </div>
      )}
      {/* what the staff believe (recruit.ts): strengths, fit, agent, rival talk */}
      {!mine && <ScoutReportCard game={game} p={p} onMsg={setMsg} />}
      <div className="chips">
        {!mine && <span className="chip" style={know < 55 ? { color: 'var(--gold)' } : undefined}>
          {t('player.scouted')} <b>{Math.round(know)}%</b></span>}
        {(p.wantsDeal ?? 0) > 0 && <span className="chip" style={{ borderColor: 'var(--gold)', color: 'var(--gold)', fontWeight: 700 }}>
          {t('player.agentWantsTerms')}</span>}
        {(p.wantsOut ?? 0) > 0 && <span className="chip" style={{ borderColor: 'var(--text-negative)', color: 'var(--text-negative)', fontWeight: 700 }}
          title={t(p.reqWhy === 'mood' ? 'player.transferRequestMoodTitle' : 'player.transferRequestTitle')}>
          {t(requestLocked(p) ? 'player.transferRequestLocked' : 'player.transferRequest')}</span>}
        {p.bans > 0 && <span className="chip" style={{ color: 'var(--text-negative)' }}>{t(p.bans === 1 ? 'player.suspendedChipOne' : 'player.suspendedChip', { n: p.bans })}</span>}
        {p.acad && <span className="chip" style={{ color: 'var(--info)', fontWeight: 700 }}>{t('player.academySquad')}</span>}
        {p.natSquad && <span className="chip">{t('player.onIntlDuty')}</span>}
        {/* where he is, not only that he is away (1.9.17, a player's report) */}
        {!mine && p.loanFrom && game.clubs[p.loanFrom] && <span className="chip" style={{ color: 'var(--gold)' }}>{t('player.onLoanFrom', { club: game.clubs[p.loanFrom].short })}</span>}
        {p.onLoan && <span className="chip" style={{ color: 'var(--gold)' }}>{p.loanClub && game.clubs[p.loanClub] ? t('player.onLoanAt', { club: game.clubs[p.loanClub].short }) : t('player.awayOnLoan')}</span>}
        {p.transferListed && <span className="chip" style={{ color: 'var(--gold)' }}>{t('player.transferListed')}</span>}
      </div>

      {/* AN AGREED DEAL WAITING ON THE WINDOW (1.8.15, owner: "if a transfer is
          happening it should be added to their profile"). A signing or a sale
          agreed while the window was shut: who, for what, and the day it goes
          through. Nothing is paid until then. An agreed deal stands: the
          owner ruled on 4 Dec that the manager cannot call one off (1.9.20). */}
      {(() => {
        const d = pendingDeal(game, p.id)
        if (!d) return null
        const to = d.kind === 'buy' ? game.clubs[game.userClubId] : game.clubs[d.clubId]
        return (
          <div className="card" data-deal={d.kind} style={{ ...acc('var(--gold)') }}>
            <div className="meta" style={{ fontWeight: 600 }}>
              {t('player.dealPendingBuy', { club: to?.short ?? '', fee: fmtMoney(d.fee), ...openDate(game) })}
            </div>
          </div>
        )
      })()}

      {/* THE OFFICE (audit 20D). Players used to knock on the manager's door;
          the manager could never knock back. Two conversations a week, one per
          man: praise the form or have the quiet word. The outcome is his
          personality's, not a dice roll - see chats.ts. Not for a scholar:
          canChat never lets him in, and the card told the manager his week's
          conversations were used up when they were not (1.8.4 RC). */}
      {mine && !p.onLoan && !p.acad && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <div className="fact-label">{t('player.theOffice')}</div>
          {chatMsg
            ? <>
                <div className="meta" style={{ fontStyle: 'italic' }}>{chatMsg}</div>
                {chatFx && (
                  <div className="meta" style={{ marginTop: 4, fontWeight: 600, color: chatFx.m + chatFx.f >= 0 ? 'var(--text-positive)' : 'var(--text-negative)' }}>
                    {t('player.chatEffect', { m: signed(chatFx.m), f: signed(chatFx.f) })}
                  </div>
                )}
              </>
            : canChat(game, p)
              ? <div className="meta muted">{t(chatBudget(game) === 1 ? 'player.callHimInOne' : 'player.callHimIn', { n: chatBudget(game) })}</div>
              : <div className="meta muted">{t(p.lastChatWk === game.season * SEASON_WEEKS + game.week ? 'player.spokenAlready' : 'player.noConversations')}</div>}
          {!chatMsg && canChat(game, p) && (
            <div className="btn-row" style={{ marginTop: 6 }}>
              <button className="btn ghost" style={{ flex: 1 }}
                title={t(p.form >= 6.8 ? 'player.praiseTitleGood' : 'player.praiseTitleBad')}
                onClick={() => chat(praisePlayer)}>{t('player.praiseForm')}</button>
              <button className="btn ghost" style={{ flex: 1 }}
                title={t(p.form < 6.8 ? 'player.warnTitleGood' : 'player.warnTitleBad')}
                onClick={() => chat(warnPlayer)}>{t('player.quietWord')}</button>
              {/* the safe word for a bad run (1.9.13, chats.ts armRoundPlayer) */}
              <button className="btn ghost" style={{ flex: 1 }} title={t('player.armRoundTitle')}
                onClick={() => chat(armRoundPlayer)}>{t('player.armRound')}</button>
            </div>
          )}
        </div>
      )}
      </>}

      {ptab === 'attrs' && rival && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div className="fact-label">{t('player.compare')}</div>
            <div className="meta">
              {t('player.yourBest', { pos: p.pos })}<b>{rival.name}</b> {t('player.rivalMeta', { ca: Math.round(rival.ca), age: rival.age, wage: fmtWage(rival.wage) })}
              {compare ? t('player.shownBeside') : ''}
            </div>
          </div>
          <button className={`btn ${compare ? 'gold' : 'ghost'}`} onClick={() => setCompare(!compare)}>
            {t(compare ? 'player.comparing' : 'player.compareBtn')}
          </button>
        </div>
      )}
      {ptab === 'attrs' && <>
      <SectionTitle sub={compare && rival ? t('player.attrsSubCompare', { name: rival.name.split(' ').slice(-1)[0] }) : t('player.attrsSub')}>{t('player.attributes')}</SectionTitle>
      <AttrGrid game={game} p={p} rival={compare ? rival : null} />
      {/* HIS RATING IN OTHER SHIRTS (player report, 1.9.8: "pouvoir
          visualiser dans l'onglet caractéristiques d'un joueur ses niveaux
          généraux aux autres postes où il pourrait jouer"). The figure the
          team sheet uses (attributes.effAt): his own shirt, the ones he is
          listed for, and their neighbours; a position outside his family is
          a last resort and left off. Read through the scouts like his main
          rating, so an unscouted man stays "?". */}
      {(() => {
        const seen = mine ? p.ca : shownCa(game, p)
        const at = POS_ORDER
          .map(pos => ({ pos, f: effAt(p, pos) / Math.max(1, p.ca) }))
          .filter(x => x.f > 0.6)
          .sort((a, b) => b.f - a.f || POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos))
        return <>
          <SectionTitle sub={t('player.byPositionSub')}>{t('player.byPosition')}</SectionTitle>
          <div className="chips by-pos">
            {at.map(x => (
              <span className="chip" key={x.pos} title={posName(x.pos)}>
                <PosBadge pos={x.pos} /> <Stars ca={seen == null ? null : seen * x.f} />
              </span>
            ))}
          </div>
          {mine && !p.acad && <RetrainBox p={p} />}
        </>
      })()}

      </>}
      {ptab === 'career' && <>
      <SectionTitle sub={t('player.avgRating', { n: avg ? avg.toFixed(2) : '-' })}>{t('player.thisSeason')}</SectionTitle>
      <div className="chips">
        <span className="chip">{t('player.apps')} <b>{p.stats.apps}</b> {t('player.appsStarts', { n: p.stats.starts })}</span>
        <span className="chip">{t('player.tries')} <b>{p.stats.tries}</b></span>
        <span className="chip">{t('player.points')} <b>{p.stats.points}</b></span>
        {/* MADE FROM TAKEN, AND THE RATE (1.9.12, player report: "transformations
            tentées et réussies ainsi que le % de réussite"). A season from
            before attempts were counted shows the made count alone until a
            kick is counted (kickRecord). */}
        {(() => {
          const kr = kickRecord(p.stats)
          return <>
            <span className="chip">{t('player.cons')} <b>{kr.con ? t('player.kickLine', { ...kr.con }) : p.stats.cons}</b></span>
            <span className="chip">{t('player.pens')} <b>{kr.pen ? t('player.kickLine', { ...kr.pen }) : p.stats.pens}</b></span>
          </>
        })()}
        {p.stats.tkl != null && <span className="chip">{t('player.tackles')} <b>{p.stats.tkl}</b></span>}
        {p.stats.drops > 0 && <span className="chip">{t('player.drops')} <b>{p.stats.drops}</b></span>}
        <span className="chip">{t('player.yellows')} <b>{p.stats.yc}</b></span>
        <span className="chip">{t('player.reds')} <b>{p.stats.rc}</b></span>
        {p.stats.motm > 0 && <span className="chip">{t('player.motm')} <b>{p.stats.motm}</b></span>}
        {(p.lions ?? 0) > 0 && <span className="chip">{t('player.lions')}{(p.lions ?? 0) > 1 ? <b> ×{p.lions}</b> : null}</span>}
        {(p.wcWins ?? 0) > 0 && <span className="chip">{t('player.wcWinner')}{(p.wcWins ?? 0) > 1 ? <b> ×{p.wcWins}</b> : null}</span>}
        {p.lastR != null && <span className="chip">{t('player.lastMatch')} <b>{Math.min(10, Math.max(1, p.lastR)).toFixed(1)}</b></span>}
        {(p.ca - (p.ca0 ?? p.ca)) !== 0 && (mine || reportStage(game, p) >= 2) && (
          <span className="chip">{t('player.development')} <b style={{ color: p.ca > (p.ca0 ?? p.ca) ? 'var(--text-positive)' : 'var(--text-negative)' }}>
            {p.ca > (p.ca0 ?? p.ca) ? '▲' : '▼'} {Math.abs(p.ca - (p.ca0 ?? p.ca))}
          </b></span>
        )}
        {wonderkidKnown(game, p) && <span className="chip" style={{ borderColor: 'var(--gold)' }}><Glyph name="star" /> <b>{t('player.wonderkid')}</b></span>}
        {(p.poty ?? 0) > 0 && (
          <span className="chip" style={{ borderColor: 'var(--gold)' }}>
            <Glyph name="award" /> <b>{t('player.worldPoty')}{(p.poty ?? 0) > 1 ? ` ×${p.poty}` : ''}</b>
          </span>
        )}
        {p.retiring && !p.farewell && (
          <span className="chip" style={{ borderColor: 'var(--danger)' }} title={t('player.retiringTitle')}>
            <Glyph name="press" /> <b>{t('player.retiringSummer')}</b>
          </span>
        )}
        {(game.pledges ?? []).some(pl => pl.playerId === p.id) && !(game.preContracts ?? []).some(x => x.playerId === p.id) && (
          <span className="chip" style={{ borderColor: 'var(--gold)' }} title={t(startPromise(game, p) ? 'player.promiseStartTitle' : 'player.promiseTitle')}>
            <Glyph name="handshake" /> <b>{t(startPromise(game, p) ? 'player.promiseStart' : 'player.promiseMade')}</b>
          </span>
        )}
        {(() => {
          const pc = (game.preContracts ?? []).find(x => x.playerId === p.id)
          if (!pc) return null
          const to = game.clubs[pc.toClubId]
          const incoming = pc.toClubId === game.userClubId
          return (
            <span className="chip" style={{ borderColor: incoming ? 'var(--gold)' : 'var(--danger)' }}>
              <Glyph name="pen" /> <b>{t('player.preContract', { club: to?.short ?? '?' })}</b>
            </span>
          )
        })()}
      </div>

      </>}
      {/* ---- THE DEVELOPMENT TIMELINE (1.8.2, devproject.ts seasonReview) ----
          Season by season while he has been the manager's: his rating at the
          end of it and the moments that shaped it. Written compactly on the
          player at each season's end; the current season is the last row. */}
      {ptab === 'career' && (mine || (p.tl?.length ?? 0) > 0) && (
        <>
          <SectionTitle sub={t('dev.tlSub')}>{t('dev.timeline')}</SectionTitle>
          <div className="card dev-timeline">
            {(p.tl ?? []).map(([s, r, f]) => (
              <div key={s} className="tl-row">
                <span className="tl-season">{seasonLabel(s)}</span>
                <b className="tl-rating">{r}</b>
                <span className="tl-moments">{TL_KEYS.filter(([bit]) => f & bit).map(([, k]) => <span key={k} className="chip tl-chip">{t(k)}</span>)}</span>
              </div>
            ))}
            {mine && (
              <div className="tl-row tl-now">
                <span className="tl-season">{t('dev.tlNow')}</span>
                <b className="tl-rating">{p.ca}</b>
                <span className="tl-moments" />
              </div>
            )}
            {!(p.tl?.length) && <div className="meta muted" style={{ fontSize: '0.75rem' }}>{t('dev.tlEmpty')}</div>}
          </div>
        </>
      )}
      {ptab === 'career' && (p.career.length > 0 || (p.hist?.apps ?? 0) > 0) && (
        <>
          <SectionTitle>{t('player.career')}</SectionTitle>
          <div className="tblwrap"><table className="dtable">
            <thead><tr><th>{t('player.colSeason')}</th><th>{t('player.colClub')}</th><th className="num">{t('club.colApps')}</th><th className="num">{t('club.colTries')}</th><th className="num">{t('squad.colPts')}</th></tr></thead>
            <tbody>
              {[...careerTable(p)].reverse().map((c, i) => (
                <tr key={i}>
                  <td>{seasonLabel(c.season)}</td>
                  <td>{game.clubs[c.clubId]?.short ?? c.clubId}</td>
                  <td className="num">{c.apps}</td>
                  <td className="num">{c.tries}</td>
                  <td className="num">{c.points}</td>
                </tr>
              ))}
              {(p.hist?.apps ?? 0) > 0 && (
                <tr className="muted">
                  <td>{t('player.pre2025')}</td>
                  <td>{p.exClub && game.clubs[p.exClub] ? t('player.inclClub', { club: game.clubs[p.exClub].short, apps: p.exApps ?? 0 }) : t('player.earlierCareer')}</td>
                  <td className="num">{p.hist!.apps}</td>
                  <td className="num">{p.hist!.tries}</td>
                  <td className="num">{p.hist!.points}</td>
                </tr>
              )}
              <tr style={{ fontWeight: 700 }}>
                <td>{t('player.total')}</td>
                <td className="muted">{t('player.inclThisSeason')}</td>
                <td className="num">{careerRows(p).reduce((s, c) => s + c.apps, 0) + p.stats.apps + (p.hist?.apps ?? 0)}</td>
                <td className="num">{careerRows(p).reduce((s, c) => s + c.tries, 0) + p.stats.tries + (p.hist?.tries ?? 0)}</td>
                <td className="num">{careerRows(p).reduce((s, c) => s + c.points, 0) + p.stats.points + (p.hist?.points ?? 0)}</td>
              </tr>
            </tbody>
          </table></div>
        </>
      )}

      {msg && <div ref={msgRef} className="card" style={{ ...acc('var(--gold)') }}>
        {msg}
        {counter != null && (
          <button className="btn gold" style={{ marginTop: 8, width: '100%' }} onClick={() => {
            const r = agreeFee(game, p.id, counter)
            noteUse('bid')
            setMsg(r.msg); setCounter(r.counter ?? null)
            if (r.ok) { setTermsFee(counter); setWage(buyTermsDemand(game, p, buyTerm(p))); setBuyYears(null); setSignOn(0); setPromiseMin(false) }
            touch()
          }}>{t('player.meetTheirPrice', { fee: fmtMoney(counter) })}</button>
        )}
      </div>}

      {termsFee != null && (
        <div className="card" style={{ ...acc('var(--gold)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t('player.personalTerms', { fee: fmtMoney(termsFee) })}</h3>
          <div className="meta" style={{ margin: '4px 0' }}>{t('player.campOpensAt')}<b>{fmtWage(buyTermsDemand(game, p, buyYears ?? buyTerm(p)))}{t('common.perWeek')}</b>{t('player.campOpensRest')}</div>
          {/* THE LENGTH OF THE DEAL (1.9.18). A player: no way to choose the
              years for a bought man, as there is for a free agent or a
              renewal. The same three buttons, with what each length costs. */}
          <div className="fa-talks">
          <div className="fact-label" style={{ marginTop: 8 }}>{t('player.faLength')}</div>
          <div className="pp-opts" role="radiogroup" aria-label={t('player.faLength')}>
            {FREE_TERMS.map(y => (
              <button key={y} type="button" className={`pp-opt${(buyYears ?? buyTerm(p)) === y ? ' sel' : ''}`} role="radio" aria-checked={(buyYears ?? buyTerm(p)) === y} data-buy-term={y}
                onClick={() => { setBuyYears(y); setWage(buyTermsDemand(game, p, y)) }}>
                <b>{t('player.faYears', { n: y })}</b><small>{t('player.faAsks', { wage: fmtWage(buyTermsDemand(game, p, y)) })}</small>
              </button>
            ))}
          </div>
          </div>
          {/* a rival that agreed the same fee (rivalbids.ts): who, and what they offer */}
          {(() => {
            const rb = liveRivalBid(game, p.id)
            return rb ? <div className="meta" style={{ margin: '4px 0' }}>{t('player.rivalBidLine', { club: game.clubs[rb.clubId]?.short ?? '', wage: fmtWage(rb.wage) })}</div> : null
          })()}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <span className="fact-label" style={{ width: 84 }}>{t('player.wagePerWeek')}</span>
            <button className="btn ghost stepper" onClick={() => { setWage(wageDown(wage)) }}>−</button>
            <b data-buy-wage style={{ minWidth: 76, textAlign: 'center' }}>{fmtWage(wage)}</b>
            <button className="btn ghost stepper" onClick={() => { setWage(wage + wageStep(wage)) }}>+</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <span className="fact-label" style={{ width: 84 }}>{t('player.signOn')}</span>
            <button className="btn ghost stepper" onClick={() => { setSignOn(Math.max(0, signOn - 25_000)) }}>−</button>
            <b style={{ minWidth: 76, textAlign: 'center' }}>{fmtMoney(signOn)}</b>
            <button className="btn ghost stepper" onClick={() => { setSignOn(signOn + 25_000) }}>+</button>
          </div>
          <label className="check-row">
            <input type="checkbox" checked={promiseMin} onChange={e => setPromiseMin(e.target.checked)} />
            {t('player.promiseFirstTeam')}
          </label>
          {/* a marquee slot can be promised at the table (owner, v1.2.8: the
              cap refusal pointed at a button that only exists once he is yours) */}
          {(() => {
            const free = MARQUEE_SLOTS - (game.clubs[game.userClubId].marquee ?? []).length
            return free > 0 ? (
              <label className="check-row">
                <input type="checkbox" checked={asMarquee} onChange={e => setAsMarquee(e.target.checked)} />
                {t(free === 1 ? 'player.signAsMarqueeOne' : 'player.signAsMarquee', { n: free })}
              </label>
            ) : null
          })()}
          <div className="btn-row" style={{ marginTop: 8 }}>
            <button className="btn ghost" onClick={() => { setTermsFee(null); setMsg(t('player.walkedAway')) }}>{t('player.walkAway')}</button>
            <button className="btn gold" style={{ flex: 1.6 }} onClick={() => {
              const r = signOnTerms(game, p.id, termsFee, wage, signOn, promiseMin, asMarquee, false, buyYears ?? buyTerm(p))
              setMsg(r.msg)
              if (r.ok) setTermsFee(null)
              touch()
            }}>{t('player.agreeTerms')}</button>
          </div>
        </div>
      )}

      {/* ---- ON LOAN FROM: TERMINATE, OR BUY ----
          Owner, 7 Sep: "you should also do a loan to buy scheme where if things
          go well you can offer to buy the player at the value." It only appears
          on a player who is actually here on loan, and it says what it would
          cost BEFORE you press anything - including when the answer is going to
          be no, because "they will not sell him" is information you want while
          there is still time to plan around it. */}
      {mine && p.loanFrom && (() => {
        const buy = loanBuyOffer(game, p.id)
        if (!buy) return null
        const parentShort = game.clubs[p.loanFrom]?.short ?? ''
        return (
          <div className="card loan-in-card" style={{ ...acc('var(--gold)'), marginTop: 10 }}>
            <div className="fact-label">{t('player.onLoanFrom', { club: parentShort })}</div>
            {/* TERMINATE IT (1.9.12, player report: "il n'est pas possible de
                mettre fin à un prêt en cours"; owner: "needs to be an option to
                terminate the loan deal"). First on the card, not under the buy
                option. loanSendBack holds the four-week floor and says so. */}
            <div className="meta" style={{ margin: '4px 0 6px' }}>
              {t('player.loanSendBackLine', { player: p.name, club: parentShort })}
            </div>
            <TwoStep className="btn ghost block loan-terminate" label={t('player.loanSendBack')}
              confirm={t('player.loanSendBackConfirm', { club: parentShort })}
              onConfirm={() => { setMsg(loanSendBack(game, p.id).msg); touch() }} />
            <div className="meta" style={{ margin: '12px 0 6px' }}>
              {/* AN OPTION, OR EARNED (1.9.13, loans.ts loanHasOption) */}
              {loanHasOption(game, p)
                ? t('player.loanBuyLine', { fee: fmtMoney(buy.fee), n: LOAN_BUY_MIN_WEEKS })
                : t('player.loanBuyEarnLine', { player: p.name, club: parentShort, fee: fmtMoney(buy.fee) })}
            </div>
            {!loanHasOption(game, p) && (
              <div className="meta muted" style={{ margin: '0 0 6px' }}>{t('player.loanAppsLine', { apps: p.loanApps ?? 0, n: LOAN_EARN_APPS })}</div>
            )}
            {buy.ok ? (
              <TwoStep className="btn block" label={t('player.loanBuy', { fee: fmtMoney(buy.fee) })}
                confirm={t('player.loanBuyConfirm')}
                onConfirm={() => {
                  const r = loanBuy(game, p.id)
                  setMsg(t(r.k, { player: p.name, fee: fmtMoney(r.fee), club: parentShort }))
                  touch()
                }} />
            ) : (
              <div className="muted" style={{ fontSize: '0.75rem' }}>
                {t(buy.k, { fee: fmtMoney(buy.fee), club: parentShort, player: p.name, apps: p.loanApps ?? 0, n: LOAN_EARN_APPS })}
              </div>
            )}
          </div>
        )
      })()}

      {/* NOT A LOANEE (1.9.13, owner: "ive taken someone on loan but I can also
          send that player then on loan again"). loanOut refuses him, but the
          button was offered all the same. He is not ours to lend, send down
          or re-sign: his own card above is where his loan is run. */}
      {mine && !p.onLoan && !p.loanFrom && p.age <= 23 && !game.clubs[game.userClubId].tactic.lineup.slice(0, 15).includes(p.id) && (
        <TwoStep className="btn ghost block" label={t('player.sendOnLoan')} confirm={t('player.sendOnLoanConfirm')}
          onConfirm={() => { const r = loanOut(game, p.id); setMsg(r.msg); if (r.ok) noteUse('loan'); touch() }} />
      )}
      {/* the loan is visible from here too (16B, user: "there should be a
          report on how they are doing... they should also be able to be
          recalled at any point"). The verdict mirrors the loan-watch postcard's
          own deterministic roll, so the page and the letters agree. */}
      {/* THE MEDICAL JOKER'S OTHER ENDING (1.9.17): a full contract, offered
          here from the day he arrives, and not only a goodbye in the inbox */}
      {mine && p.joker != null && (() => {
        const hurt = game.players[p.joker]
        const terms = keepJokerTerms(game, p)
        return (
          <div className="card" data-joker-card style={{ ...acc('var(--gold)') }}>
            <div className="meta">{t('player.jokerCard', { hurt: hurt?.name ?? '' })}</div>
            <button className="btn gold block" data-joker-keep style={{ marginTop: 8 }} onClick={() => { setMsg(keepJoker(game, p.id).msg); touch() }}>
              {t('player.jokerKeep', { wage: fmtWage(terms.wage), until: String(contractYear(terms.until)) })}
            </button>
          </div>
        )
      })()}
      {mine && p.onLoan && (() => {
        const boost = loanOutBoost(game, p)
        const verdict = t(p.ca >= p.pa ? 'player.loanHisLevel'
          : boost >= 4 ? 'player.loanFirstName'
          : boost === 3 ? 'player.loanGrowing'
          : 'player.loanSteady')
        return (
          <div className="card" style={{ ...acc('var(--gold)') }}>
            <div className="fact-label">{p.loanClub && game.clubs[p.loanClub] ? t('player.onLoanAt', { club: game.clubs[p.loanClub].name }) : t('player.outOnLoan')}</div>
            <div className="meta" style={{ marginTop: 4 }}>{verdict}</div>
            <div className="meta" style={{ marginTop: 4 }}>
              {t('player.loanRecallNote')}
            </div>
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => {
              setMsg(loanRecall(game, p.id).msg)
              touch()
            }}>{t('player.recallFromLoan')}</button>
          </div>
        )
      })()}
      {/* SAID BEFORE THE BUTTON, NOT AFTER (1.9.19, player report: three men
          up from the academy and the wage limit 3.8k in the red). An academy
          man sits outside the wage budget and a first-team man does not, and
          the button never said so: it re-prices him and adds him to the bill
          with no check. It still does not refuse, because the manager may
          mean it; it says what it costs. A returning senior never left the
          bill, so there is nothing to say for him. */}
      {mine && p.acad && !p.demoted && (() => {
        const club = game.clubs[game.userClubId]
        const over = club ? firstProWage(p.ca, p.age) - wageRoom(game, club) : 0
        return over > 0 && Number.isFinite(over)
          ? <div className="meta" data-promote-over style={{ margin: '6px 0', fontWeight: 700, color: 'var(--gold)' }}>
              {t('player.promoteOverBudget', { wage: fmtWage(firstProWage(p.ca, p.age)), over: fmtWage(over) })}
            </div>
          : null
      })()}
      {mine && p.acad && (
        <button className="btn gold block" onClick={() => {
          const returning = !!p.demoted
          p.acad = false
          p.demoted = false
          if (!returning) {
            // promoted by hand is still a graduate of your academy
            p.homegrown = true
            p.gradClub ??= game.userClubId
            p.gradS ??= game.season
            // a first-team player is paid like one: the rollover graduation path
            // has always re-priced the development deal, and this button did not,
            // which made hand-promotion a free-labour loophole (audit 16D).
            // A RETURNING senior keeps his contract: he never stopped being paid
            // like a first-teamer (the cap never stopped counting him either).
            p.wage = firstProWage(p.ca, p.age)
            // and his first senior game is an academy debut (acadcall.ts armDebut)
            armDebut(p)
            // a save holds the English and the key: the inbox renders the
            // key in the reader's language (docs/i18n.md)
            const v = { player: p.name, age: p.age }
            game.news.push({
              id: game.nextId++, week: game.week, season: game.season, type: 'youth', read: true,
              subject: tIn('en', 'news.handPromotedSubj', v),
              body: tIn('en', 'news.handPromoted', v),
              k: 'news.handPromoted', v,
              playerId: p.id,
            })
          }
          p.morale = Math.min(10, p.morale + 1)
          setMsg(t('player.promotedMsg', { name: p.name }))
          touch()
        }}>{t('player.promoteFirstTeam')}</button>
      )}
      {/* SENT DOWN, AT ANY AGE (owner, v1.1.18: "You should be able to demote a
          player down from the main squad - regardless of age"). The flag pair
          matters: acad moves him to the academy list, demoted keeps the salary
          cap counting him (cap.ts) and the season-end academy sweep off him
          (rollover.ts) - without it, demotion is a cap dodge and a free
          release. He is not pleased about it, which is the point of morale.
          Since 1.9.6 a lad of our own academy, 19 or under, goes back as a
          scholar instead (acadcall.ts sendDown). */}
      {mine && !p.acad && !p.onLoan && !p.loanFrom && (
        <button className="btn ghost block" onClick={() => {
          const back = sendDown(game, p) === 'academy'
          const club = game.clubs[game.userClubId]
          club.tactic.lineup = club.tactic.lineup.map(id => (id === p.id ? null : id))
          if (club.tactic.kickers) club.tactic.kickers = club.tactic.kickers.map(id => (id === p.id ? null : id))
          if (club.captain === p.id) club.captain = null
          if (club.vice === p.id) club.vice = null
          p.morale = Math.max(0, p.morale - 2)
          game.news.push({
            id: game.nextId++, week: game.week, season: game.season, type: 'youth', read: true,
            subject: tIn('en', back ? 'news.backToAcademySubj' : 'news.sentDownSubj', { name: p.name }),
            body: tIn('en', back ? 'news.backToAcademy' : 'news.sentDown', { name: p.name, age: p.age }),
            k: back ? 'news.backToAcademy' : 'news.sentDown', v: { name: p.name, age: p.age },
            playerId: p.id,
          })
          setMsg(t(back ? 'player.backToAcademyMsg' : 'player.sentDownMsg', { name: p.name }))
          touch()
        }}>{t('player.sendDown')}</button>
      )}
      {mine && !p.acad && (() => {
        const club = game.clubs[game.userClubId]
        const marquee = club.marquee ?? []
        const isMarquee = marquee.includes(p.id)
        // the list is lodged in the window (cap.ts marqueeOpen): outside it the
        // page says why rather than offering a button that cannot work
        if (!marqueeOpen(game)) return <div className="meta muted" style={{ margin: '12px 14px' }}>{t('player.marqueeLocked')}</div>
        // BOTH SLOTS TAKEN (1.9.14, player feedback: "I can't change my
        // Marquee Players"): this page showed nothing at all, and the only way
        // was to find one of the two and remove him first. It says so, and
        // offers the swap with either.
        if (!isMarquee && marquee.length >= MARQUEE_SLOTS) return (
          <div className="marquee-swap" data-marquee-swap style={{ margin: '12px 14px' }}>
            <div className="meta muted">{t('player.marqueeFull')}</div>
            {/* one row, side by side: the player page is held to three
                screens on a phone (scrollaudit) */}
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              {marquee.map(id => {
                const o = game.players[id]
                if (!o) return null
                return (
                  <button key={id} className="btn ghost" style={{ flex: 1, minWidth: 0 }} onClick={() => {
                    if (!swapMarquee(game, id, p.id)) return
                    setMsg(t('player.marqueeSwapped', { name: p.name, out: o.name }))
                    touch()
                  }}>{t('player.marqueeSwap', { out: o.name })}</button>
                )
              })}
            </div>
          </div>
        )
        return (
          <button className={`btn ${isMarquee ? '' : 'ghost'} block`} onClick={() => {
            if (!toggleMarquee(game, p.id)) return
            setMsg(isMarquee
              ? t('player.marqueeLost', { name: p.name })
              : t(2 - marquee.length - 1 === 1 ? 'player.marqueeGivenOne' : 'player.marqueeGiven', { name: p.name, n: 2 - marquee.length - 1 }))
            touch()
          }}>
            {isMarquee ? t('player.marqueeRemove') : t(2 - marquee.length === 1 ? 'player.marqueeDesignateOne' : 'player.marqueeDesignate', { n: 2 - marquee.length })}
          </button>
        )
      })()}
      {/* The praise/quiet-word buttons that used to sit here were the OLD
          talk economy - per-player cooldown, no weekly budget, so a manager
          could praise his whole in-form squad every week for free morale.
          The office block above (canChat/praisePlayer/warnPlayer) is the one
          conversation system now: two chats a week, squad-wide, and the words
          keep their value (v1.1.4). */}
      <div id="deal-desk" />
      {natOnly ? null : mine ? (
        <>
          {negotiating && (
            <div className="card">
              <h3>{t('player.contractTalks', { name: p.name.split(' ').slice(-1)[0] })}</h3>
              {/* THE TALKS ANSWER THEMSELVES, IN THE CARD.
                  The outcome used to go only to the message card at the top of
                  this page, so meeting a player's asking wage looked like nothing
                  at all: the panel closed and the sentence explaining that he had
                  signed was several screenfuls above the thumb that tapped. */}
              {talkOutcome ? (
                <>
                  <div className="sheet-casualty" style={{ borderLeftColor: talkSigned ? 'var(--text-positive)' : 'var(--text-negative)' }}>
                    <Glyph name={talkSigned ? 'pen' : 'talk'} /> {talkOutcome}
                  </div>
                  {talkSigned
                    ? <div className="meta">{t('player.heIsOn', { wage: fmtWage(p.wage), year: String(contractYear(p.contractEnds)) })}</div>
                    : null}
                  <div className="btn-row" style={{ margin: '10px 0 0' }}>
                    {!talkSigned && (
                      <button className="btn" onClick={() => setTalkOutcome(null)}>{t('player.keepTalking')}</button>
                    )}
                    <button className="btn ghost" onClick={() => {
                      setNegotiating(false); setWageCounter(null); setTalkOutcome(null); setTalkSigned(false)
                    }}>{t(talkSigned ? 'player.done' : 'player.leaveItThere')}</button>
                  </div>
                  {!talkSigned && wageCounter != null && (
                    <button className="btn gold" style={{ marginTop: 8, width: '100%' }} onClick={() => {
                      const r = offerRenewalAt(game, p.id, wageCounter, rnYears)
                      noteUse('renew')
                      setMsg(r.msg); setTalkOutcome(r.msg); setTalkSigned(r.ok)
                      setWageCounter(r.counter ?? null); setWageText(String(wageCounter)); touch()
                    }}>{t('player.meetTheirNumber', { wage: fmtWage(wageCounter) })}</button>
                  )}
                </>
              ) : (
                <>
                  <div className="meta">{t('player.campWants', { demand: fmtWage(renewalDemandFor(p, rnYears)), wage: fmtWage(p.wage) })}</div>
                  {/* THE LENGTH, AS WITH A FREE AGENT (1.9.17). Only lengths
                      that run past the deal he already has: a new contract
                      is never shorter than the old one. */}
                  {(() => {
                    const opts = FREE_TERMS.filter(y => game.season + y > p.contractEnds || y === renewalTerm(p))
                    if (opts.length < 2) return null
                    return (
                      <div className="fa-talks">
                        <div className="fact-label" style={{ marginTop: 8 }}>{t('player.faLength')}</div>
                        <div className="pp-opts" role="radiogroup" aria-label={t('player.faLength')}>
                          {opts.map(y => (
                            <button key={y} type="button" className={`pp-opt${rnYears === y ? ' sel' : ''}`} role="radio" aria-checked={rnYears === y} data-rn-term={y}
                              onClick={() => { setRnYears(y); setWageText(String(Math.round(renewalDemandFor(p, y) * 0.9 / 50) * 50)) }}>
                              <b>{t('player.faYears', { n: y })}</b><small>{t('player.faAsks', { wage: fmtWage(renewalDemandFor(p, y)) })}</small>
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })()}
                  <input className="inline-input" type="text" inputMode="numeric" value={wageText} aria-label={t('player.yourOfferWage')}
                    onChange={e => setWageText(e.target.value.replace(/[^0-9]/g, ''))} />
                  <div className="btn-row" style={{ margin: '10px 0 0' }}>
                    <button className="btn gold" onClick={() => {
                      const r = offerRenewalAt(game, p.id, wageOffer, rnYears)
                      noteUse('renew')
                      setMsg(r.msg); setTalkOutcome(r.msg); setTalkSigned(r.ok)
                      setWageCounter(r.counter ?? null); touch()
                    }}>{t('player.offerWage', { amount: wageOffer.toLocaleString(localeTag()) })}</button>
                    <button className="btn ghost" onClick={() => { setNegotiating(false); setWageCounter(null) }}>{t('player.walkAwayCaps')}</button>
                  </div>
                </>
              )}
            </div>
          )}
          {/* ---- ANSWERING THE LETTER ----
              Owner: "when someone makes a transfer request the user should have
              the ability to accept or reject this - causing a morale impact on
              camp/the player." The chip above said a request had been handed in
              and there was nothing to do about it but pick him or sell him.
              Both answers cost something, and chats.answerRequest says what. */}
          {canAnswerRequest(game, p) && (
            <div className="card" style={{ ...acc('var(--text-negative)'), marginBottom: 8 }}>
              <div className="fact-label">{t('player.requestAnswerTitle')}</div>
              <div className="meta">{t('player.requestAnswerSub')}</div>
              <div className="btn-row" style={{ margin: '10px 0 0' }}>
                <TwoStep className="btn ghost" label={t('player.requestGrant')} confirm={t('player.requestGrant')}
                  onConfirm={() => { setMsg(answerRequest(game, p, true)); touch() }} />
                <TwoStep className="btn" label={t('player.requestRefuse')} confirm={t('player.requestRefuse')}
                  onConfirm={() => { setMsg(answerRequest(game, p, false)); touch() }} />
              </div>
            </div>
          )}
          <div className="btn-row">
            {/* NOT A LOANEE (1.9.12, player report: "il est possible de les
                mettre sur la liste des transferts, ce qui ne devrait pas être
                possible"). He belongs to his parent club; only they can sell
                him, and no bid ever came for a listed loanee anyway. A listing
                carried from before this can still be taken off. */}
            {p.transferListed
              ? <button className="btn ghost" onClick={() => { p.transferListed = false; setMsg(t('player.unlistedMsg', { name: p.name })); touch() }}>{t('player.unlist')}</button>
              : !p.loanFrom && <TwoStep className="btn danger" label={t('player.transferList')} confirm={t('player.transferListConfirm')}
                  onConfirm={() => { p.transferListed = true; setMsg(t('player.listedMsg', { name: p.name })); touch() }} />}
          </div>
          {/* RELEASE (owner, v1.2.7): pay off what is left and let him go.
              Refuses for the reasons releaseBlock names, and says which. */}
          {(() => {
            const block = releaseBlock(game, p.id)
            const cost = releaseCost(game, p.id)
            return (
              // the page gutter, like every button above it: this one ran
              // edge to edge at 412 and 360 (1.8.4 Phase 7)
              <div style={{ margin: '8px 14px 0' }}>
                <TwoStep className="btn ghost block" style={{ margin: 0, width: '100%' }} disabled={!!block}
                  title={block ? t(`player.release${block[0].toUpperCase()}${block.slice(1)}`, { name: p.name, n: 24 }) : undefined}
                  label={t('player.release', { cost: fmtMoney(cost) })} confirm={t('player.releaseConfirm', { cost: fmtMoney(cost) })}
                  onConfirm={() => { const r = releasePlayer(game, p.id); setMsg(t(r.k, r.v)); touch() }} />
                {block && <div className="meta muted" style={{ fontSize: '0.75rem', marginTop: 3 }}>{t(`player.release${block[0].toUpperCase()}${block.slice(1)}`, { name: p.name, n: 24 })}</div>}
              </div>
            )
          })()}
        </>
      ) : club ? (
        <>
          <button className={`btn ${shortlisted ? '' : 'ghost'} block`} onClick={() => toggleShortlist(p.id)}>
            {t(shortlisted ? 'player.onShortlist' : 'player.shortlistScout')}
          </button>
          {/* the agency's file (v1.1.0): what weeks of scout attention learn,
              shared for a watched spot - once per player a season, three a
              week, and only where a provider exists (rewarded.ts) */}
          {rewardedAvailable('scouting') && canAgencyFile(game, p.id) && (
            <RewardedButton place="scouting" label={t('till.watchAgency')}
              onDone={out => {
                if (out === 'completed') setMsg(rewardAgency(p.id) ? t('till.agencyDone', { name: p.name }) : t('till.favourGone'))
                else setMsg(spotNote(out))
              }} />
          )}
          {/* once a fee is agreed the table is about terms, not the fee */}
          {p.loanFrom ? <div className="meta muted" style={{ margin: '6px 14px' }}>{t('reply.onLoanParent')}</div>
            : termsFee != null || pendingDeal(game, p.id) ? null : !bidding
            ? <>
              {p.contractEnds <= game.season && game.week >= 25 && !(game.preContracts ?? []).some(x => x.playerId === p.id) && (
                // two taps, the wage on both: it binds, and nothing cancels it
                <TwoStep className="btn gold block"
                  label={`${t('player.agreePreContract')} · ${t('player.preContractWage', { wage: fmtWage(preContractWage(p)) })}`}
                  confirm={t('player.preContractConfirm', { wage: fmtWage(preContractWage(p)) })}
                  onConfirm={() => { setMsg(agreePreContract(game, p.id).msg); touch() }} />
              )}
              {/* NOT A BUTTON THAT CANNOT WORK (1.8.15): over the budget it
                  used to stay live and answer with a refusal; now it is
                  disabled and its own label says by how much, in the figures
                  printed on the page */}
              <button className="btn gold block" disabled={ask > game.clubs[game.userClubId].budget} onClick={() => {
                const r = agreeFee(game, p.id, ask)
                noteUse('bid')
                setMsg(r.msg); setCounter(r.counter ?? null)
                if (r.ok) { setTermsFee(ask); setWage(buyTermsDemand(game, p, buyTerm(p))); setBuyYears(null); setSignOn(0); setPromiseMin(false) }
                touch()
              }}>
                {ask > game.clubs[game.userClubId].budget
                  ? t('player.askOverBudget', { ask: fmtMoney(ask), amount: fmtMoney(shownMoney(ask) - shownMoney(game.clubs[game.userClubId].budget)) })
                  : t('player.offerAskingPrice', { fee: fmtMoney(ask) })}
              </button>
              {/* WHERE THE SELLING CLUB STANDS.
                  Asked in live play: "would they ever accept under?" They would,
                  but only when something weakens their hand, and there was no way
                  to know which players those were without bidding blind. So say
                  it: how far they might come down, and why. A club with no reason
                  to sell says so too, which saves a pointless negotiation. */}
              {(() => {
                const w = sellerWillingness(game, p)
                return (
                  <div className="card" style={{ marginTop: 4 }}>
                    <div className="fact-label">{t('player.whereTheyStand', { club: club.short })}</div>
                    {/* THE RIVAL PREMIUM COMES FIRST (v1.1.3): a floor above
                        the asking price reads as a bug until the reason is on
                        the page, and "they would listen below the ask" would
                        be a lie when the league premium has pushed the floor
                        over it - so that line only renders when it is true. */}
                    {w.premium > 0 && (
                      <div className="meta">
                        {t(w.premium >= 0.35 ? 'player.sellRival' : 'player.sellSameLeague', { club: club.short })}
                      </div>
                    )}
                    {w.premium > 0 ? (
                      <>
                        <div className="meta">
                          {t('player.itWouldTake')}<b>{fmtMoney(floorPrice(game, p))}</b>.
                        </div>
                        {w.reasons.map((r, i) => { const s = t(r.k, r.v); return <div className="meta muted" key={i}>· {s.charAt(0).toUpperCase()}{s.slice(1)}</div> })}
                      </>
                    ) : w.discount > 0 ? (
                      <>
                        <div className="meta">
                          {t('player.wouldListen')}<b>{fmtMoney(floorPrice(game, p))}</b>.
                        </div>
                        {w.reasons.map((r, i) => { const s = t(r.k, r.v); return <div className="meta muted" key={i}>· {s.charAt(0).toUpperCase()}{s.slice(1)}</div> })}
                      </>
                    ) : (
                      <div className="meta">
                        {t('player.noReasonToSell')}
                      </div>
                    )}
                  </div>
                )
              })()}
              <button className="btn ghost block" style={{ marginTop: 4 }} onClick={() => { setBidding(true); setBid(ask) }}>
                {t('player.haggle')}
              </button>
            </>
            : (
              <div className="card">
                <h3 style={{ fontSize: '1rem' }}>{t('player.yourOffer', { club: club.short })}</h3>
                <div className="meta">{t('player.askAndBudget', { ask: fmtMoney(ask), budget: fmtMoney(game.clubs[game.userClubId].budget) })}</div>
                {floorPrice(game, p) < ask - feeSteps(ask)[0] && (
                  <div className="meta muted">{t('player.asLowAs', { floor: fmtMoney(floorPrice(game, p)) })}</div>
                )}
                {/* THE STEPPER IS A GRID, NOT A ROW (user, on a 412px phone:
                    "the reduce or plus 500 go off the screen and dont fit in
                    the box"). Five items on one nowrap flex line - two minus
                    buttons, the fee, two plus buttons - measured 398px of
                    content inside a 336px card, so -500k rendered at x=-19 and
                    +500k ran off the right. The fee gets its own line, where it
                    wants to be big anyway, and the four steps share four equal
                    columns that cannot outgrow the card. scripts/bidprobe.mjs
                    measures it at 360, the narrowest phone supported. */}
                <div className="bid-step">
                  <b className="bid-amt">{fmtMoney(bid)}</b>
                  {/* steps sized to the asking price, and a minus that can only
                      go down (1.9.16, bidstep.ts): minus 100k on a 30k man used
                      to RAISE the bid to 100k */}
                  {(() => {
                    const [small, big] = feeSteps(ask)
                    return [-big, -small, small, big].map(d => (
                      <button key={d} className="btn ghost" data-step={d} onClick={() => setBid(stepFee(bid, d, ask))}>
                        {d < 0 ? '−' : '+'}{fmtMoney(Math.abs(d))}
                      </button>
                    ))
                  })()}
                </div>
                <div className="btn-row">
                  <button className="btn ghost" onClick={() => setBidding(false)}>{t('player.cancel')}</button>
                  <button className="btn gold" style={{ flex: 1.6 }} onClick={() => {
                    const r = agreeFee(game, p.id, bid)
                    noteUse('bid')
                    setMsg(r.msg); setCounter(r.counter ?? null); setBidding(false)
                    if (r.ok) { setTermsFee(bid); setWage(buyTermsDemand(game, p, buyTerm(p))); setBuyYears(null); setSignOn(0); setPromiseMin(false) }
                    touch()
                  }}>{t('player.submitBid')}</button>
                </div>
              </div>
            )}
        </>
      ) : (
        <>
          {/* A FREE AGENT CAN BE WATCHED TOO (player report, 1.9.5: "faire
              évaluer par un recruteur les agents libres ou [...] avoir leur
              dossier"). Since 1.9.6 his rating is "?" until scouted, and the
              shortlist and the agency's file were only offered for a man at
              a club, so a free agent could only be signed blind. The engine
              never minded: weeklyScouting and agencyFile take any man. */}
          <button className={`btn ${shortlisted ? '' : 'ghost'} block`} onClick={() => toggleShortlist(p.id)}>
            {t(shortlisted ? 'player.onShortlist' : 'player.shortlistScout')}
          </button>
          {rewardedAvailable('scouting') && canAgencyFile(game, p.id) && (
            <RewardedButton place="scouting" label={t('till.watchAgency')}
              onDone={out => {
                if (out === 'completed') setMsg(rewardAgency(p.id) ? t('till.agencyDone', { name: p.name }) : t('till.favourGone'))
                else setMsg(spotNote(out))
              }} />
          )}
          {/* FREE-AGENT TALKS (1.9.14, player feedback: "You currently can't
              negotiate with free agents on wages. Be good to add in!"). The
              button used to sign him at his asking wage for two years. It now
              opens talks: pick a length (each shows what he asks for it), offer
              a wage, or sign at his asking in one tap. Every guard is the
              engine's (offerFreeAgent). */}
          {!negotiating ? (
            <button className="btn gold block" data-fa-open onClick={() => {
              const y = freeAgentTerm(p)
              setFaYears(y); setNegotiating(true)
              setWageText(String(Math.round(freeAgentDemand(p, y) * 0.9 / 50) * 50))
              setWageCounter(null); setTalkOutcome(null); setTalkSigned(false)
              // the talks open below the thumb: bring them up to it
              window.setTimeout(() => document.querySelector('[data-fa-talks]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60)
            }}>{t('player.signFreeAgent')}</button>
          ) : (() => {
            const asking = freeAgentDemand(p, faYears)
            const offer = (wage: number) => {
              const r = offerFreeAgent(game, p.id, wage, faYears)
              noteUse('bid') // a signing, as a transfer bid is
              if (r.ok) { setNegotiating(false); setTalkOutcome(null); setWageCounter(null); setMsg(r.msg) }
              else { setTalkOutcome(r.msg); setWageCounter(r.counter ?? null) }
              touch()
            }
            return (
              <div className="card fa-talks" data-fa-talks>
                <h3>{t('player.contractTalks', { name: p.name.split(' ').slice(-1)[0] })}</h3>
                {talkOutcome ? (
                  <>
                    <div className="sheet-casualty" data-fa-outcome style={{ borderLeftColor: 'var(--text-negative)' }}>
                      <Glyph name="talk" /> {talkOutcome}
                    </div>
                    <div className="btn-row" style={{ margin: '10px 0 0' }}>
                      <button className="btn" onClick={() => setTalkOutcome(null)}>{t('player.keepTalking')}</button>
                      <button className="btn ghost" onClick={() => { setNegotiating(false); setWageCounter(null); setTalkOutcome(null) }}>{t('player.leaveItThere')}</button>
                    </div>
                    {wageCounter != null && (
                      <button className="btn gold" data-fa-meet style={{ marginTop: 8, width: '100%' }} onClick={() => offer(wageCounter)}>
                        {t('player.meetTheirNumber', { wage: fmtWage(wageCounter) })}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="fact-label">{t('player.faLength')}</div>
                    <div className="pp-opts" role="radiogroup" aria-label={t('player.faLength')}>
                      {FREE_TERMS.map(y => (
                        <button key={y} type="button" className={`pp-opt${faYears === y ? ' sel' : ''}`} role="radio" aria-checked={faYears === y} data-fa-term={y}
                          onClick={() => { setFaYears(y); setWageText(String(Math.round(freeAgentDemand(p, y) * 0.9 / 50) * 50)) }}>
                          <b>{t('player.faYears', { n: y })}</b><small>{t('player.faAsks', { wage: fmtWage(freeAgentDemand(p, y)) })}</small>
                        </button>
                      ))}
                    </div>
                    <input className="inline-input" type="text" inputMode="numeric" value={wageText} aria-label={t('player.yourOfferWage')} data-fa-wage
                      onChange={e => setWageText(e.target.value.replace(/[^0-9]/g, ''))} />
                    <div className="btn-row" style={{ margin: '10px 0 0' }}>
                      <button className="btn gold" data-fa-offer onClick={() => offer(wageOffer)}>{t('player.offerWage', { amount: wageOffer.toLocaleString(localeTag()) })}</button>
                      <button className="btn ghost" onClick={() => { setNegotiating(false); setWageCounter(null) }}>{t('player.walkAwayCaps')}</button>
                    </div>
                    <button className="btn fa-asking" data-fa-asking onClick={() => offer(asking)}>{t('player.faSignAsking', { wage: fmtWage(asking) })}</button>
                  </>
                )}
              </div>
            )
          })()}
        </>
      )}
      <div className="spacer" />
    </>
  )
}

/** LEARN A NEW SHIRT (1.9.10, retrain.ts): the manager's own players only.
 *  Each shirt in the picker carries the coaches' read of the odds, and the
 *  reason it cannot start, when it cannot, is said beside the button. */
function RetrainBox({ p }: { p: Player }) {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const targets = retrainTargets(p)
  // open on a shirt he could actually learn (retrainMix blocks the big jumps)
  const [to, setTo] = useState<Pos>(targets.find(pos => retrainOdds(game, p, pos, false) > 0) ?? targets[0] ?? p.pos)
  const cur = retrainOf(game, p.id)
  if (cur) {
    const { done, of } = retrainProgress(game, cur)
    return (
      <div className="card retrain-row">
        <b>{t('training.retrainTitle')}</b>
        <div className="meta">{t('training.retrainProgress', { pos_k: `pos.${cur.to}`, done, of })} · {t(oddsWord(cur.odds))}</div>
        {askedToStop(cur) && <div className="meta">{t('training.retrainAsked', { player: p.name })}</div>}
        <button className="btn ghost" onClick={() => { stopRetrain(game, p.id); touch() }}>{t('training.retrainStop')}</button>
        {askedToStop(cur) && <button className="btn ghost" onClick={() => { pushOnRetrain(game, p.id); touch() }}>{t('training.retrainPushOn')}</button>}
      </div>
    )
  }
  if (!targets.length) return null
  const pick = targets.includes(to) ? to : targets[0]
  const block = retrainBlock(game, p, pick)
  return (
    <div className="card retrain-pick">
      <label htmlFor="retrain-to" className="fact-label">{t('training.retrainAs')}</label>
      <select id="retrain-to" className="inline-input" value={pick} onChange={e => setTo(e.target.value as Pos)}>
        {targets.map(pos => <option key={pos} value={pos}>{posName(pos)} · {t(oddsWord(retrainOdds(game, p, pos, false)))}</option>)}
      </select>
      <button className="btn gold" disabled={!!block} onClick={() => { if (startRetrain(game, p.id, pick, false)) { noteUse('retrain'); touch() } }}>
        {t('training.retrainStart', { n: retrainWeeks(p, pick) })}
      </button>
      {block && <div className="meta muted">{t(block)}</div>}
    </div>
  )
}

function moraleWord(m: number): string {
  return t(m >= 8.5 ? 'player.moraleSuperb' : m >= 7.5 ? 'player.moraleVeryGood' : m >= 6 ? 'player.moraleGood'
    : m >= 5 ? 'player.moraleFair' : m >= 3.5 ? 'player.moralePoor' : 'player.moraleVeryPoor')
}

/**
 * The one-sentence verdict at the top of a profile.
 *
 * Reads the same state the chips below do, but in the order a coach would say it
 * out loud: what he is, whether you can pick him, and the one thing about him
 * that matters this week. Nothing here is invented - every clause is a fact from
 * his own record.
 */
function verdictLine(game: GameState, p: Player, mine: boolean): string {
  const ca = Math.round(fuzzedCa(game, p))
  const know = knowledge(game, p)
  const unseen = shownCa(game, p) == null
  const standard = unseen ? t('player.vUnseen') : t(ca >= 85 ? 'player.vStar'
    : ca >= 75 ? 'player.vFirstChoice'
    : ca >= 65 ? 'player.vSolid'
    : ca >= 55 ? 'player.vFiller'
    : 'player.vFuture')
  const bits: string[] = []
  bits.push(t('player.vOpening', {
    age: p.age, pos: posName(p.pos).toLowerCase(), standard,
    caveat: !mine && !unseen && know < 60 ? t('player.vCaveat') : '',
  }))
  if (p.injury) {
    const wks = Math.max(0, p.injury.until - game.week)
    bits.push(t(wks === 1 ? 'player.vInjuredOne' : 'player.vInjured', { desc: injuryDesc(p.injury).toLowerCase(), n: wks }))
  } else if (p.bans > 0) {
    bits.push(t(p.bans === 1 ? 'player.vSuspendedOne' : 'player.vSuspended', { n: p.bans }))
  } else if (p.natSquad) {
    bits.push(t('player.vAway'))
  } else if (p.onLoan) {
    bits.push(t('player.vOnLoan'))
  } else if (p.cond < 72) {
    bits.push(t('player.vUnfit', { pct: Math.round(p.cond) }))
  } else {
    bits.push(t('player.vFit'))
  }
  if (mine) {
    if (p.contractEnds <= game.season) bits.push(t('player.vExpiring'))
    else if ((p.wantsOut ?? 0) > 0) bits.push(t('player.vWantsOut'))
    else if ((p.wantsDeal ?? 0) > 0) bits.push(t('player.vWantsDeal'))
    else if (p.morale <= 4) bits.push(t('player.vUnhappy'))
    else if (p.form >= 7.5) bits.push(t('player.vInForm'))
  } else if (p.transferListed) {
    bits.push(t('player.vListed'))
  }
  // Every bit is a sentence of its own, and some open on a lower-case word
  // spliced in from elsewhere: the French opening is "{pos} de {age} ans",
  // and the position is lower-cased for the middle of a sentence. The capital
  // goes on here, once, rather than in six templates. Afrikaans starts a
  // sentence on 'n with the word after it capitalised ("'n Stut").
  return bits.map(sentenceStart).join(' ')
}

function sentenceStart(s: string): string {
  const up = (c: string) => c.toLocaleUpperCase(localeTag())
  if (s.startsWith("'n ") && s.length > 3) return "'n " + up(s.charAt(3)) + s.slice(4)
  return s ? up(s.charAt(0)) + s.slice(1) : s
}
