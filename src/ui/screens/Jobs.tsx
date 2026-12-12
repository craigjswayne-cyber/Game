import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { fmtMoney, mgrReputation, type Club } from '../../game/model'
import { jobChance, jobFit, jobFitLine, markJobsSeen, offerCite, sackCooloff } from '../../game/jobs'
import { aimLadder, boardTarget, chooseAim, jobProfile } from '../../game/chairman'
import { squadValue } from '../../game/analysis'
import { leaguePos } from '../../game/schedule'
import { Crest } from '../components'
import { ord, t, compLabel } from '../../game/i18n'
import { Bar, Help, Notes, Reading, Section, Sheet, Tag, Timeline } from '../kit/index'
import { MkHead } from '../marketParts'
import '../styles/s9-transfers.css'

/** The reply slot for a tap whose card is no longer in the pile. Falling back
 *  above the list is right (the card it belongs on is gone) but the thumb that
 *  tapped Apply on the fifth vacancy is 900px below it - which is how "You're
 *  in. Welcome to Gloucester RFC." rendered off-screen: a HIRE removes the
 *  vacancy from the pile, so the one sentence of the career you most want to
 *  read fell into this slot and out of sight (replyreach.mjs caught it on the
 *  seeds where the last application succeeds). The answer follows the reader:
 *  when it cannot land beside the button, it brings the screen to itself. */
function FallbackReply({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => { ref.current?.scrollIntoView({ block: 'center' }) }, [text])
  return (
    <div ref={ref} className="mk-reply sheet-log jb-fallback">{text}</div>
  )
}

export default function Jobs() {
  const game = useStore(s => s.game)!
  const applyJob = useStore(s => s.applyJob)
  const answerJobOffer = useStore(s => s.answerJobOffer)
  const passJob = useStore(s => s.passJob)
  const resign = useStore(s => s.resign)
  const touch = useStore(s => s.touch)
  // OPENED IS SEEN (1.9.13, jobs.ts jobBadge): the badge on World clears the
  // moment the Job Centre is open, and a vacancy posted later lights it again
  useEffect(() => { if (markJobsSeen(game)) touch() }, [game, game.vacancies.length, touch])
  // KEYED TO THE ROW THAT ASKED. This used to be a bare string rendered in one
  // card above the vacancy list, so applying for the fifth job printed the
  // club's answer several hundred pixels above the thumb that tapped Apply -
  // the off-screen reply bug hireprobe.mjs was built for, in a second place.
  const [msg, setMsg] = useState<{ key: string; text: string } | null>(null)
  const [confirmResign, setConfirmResign] = useState(false)

  const [showPassed, setShowPassed] = useState(false)

  const rep = mgrReputation(game)
  const vacancies = game.vacancies
    .map(v => ({ v, club: game.clubs[v.clubId] }))
    .filter(x => x.club)
    .sort((a, b) => b.club.rep - a.club.rep)
  // TURNED DOWN MEANS GONE FROM THE PILE (user: "when you reject it, remove it
  // from the pile"). It used to sink to the bottom at 55% opacity, on the grounds
  // that hiding it would make Reconsider unreachable - which was true of hiding it
  // outright, and is not a reason to leave a dead card in a list you are reading to
  // find work. So the card leaves the pile on the tap, and one quiet line at the
  // foot of the list gets it back: a club you would not touch in October can look
  // different in March, and a mistap should not cost you the job.
  const open = vacancies.filter(x => !x.v.passed)
  const turned = vacancies.filter(x => x.v.passed)

  // every sentence the cards used to print, kept for the Notes at the foot
  const notes: ReactNode[] = []

  /** THE BOARD'S AIM ON THE TABLE (2.0 menus): the league as a line, first
   *  on the left; the gold mark is the finish the board would ask for
   *  (chairman.ts), the ring where the club stands once a round is played. */
  const aimStrip = (club: Club, mine?: boolean) => {
    const ladder = aimLadder(game, club.leagueId)
    const n = Math.max(2, ladder[ladder.length - 1].pos + 1)
    const aim = mine ? boardTarget(game, club.id) : chooseAim(game, club.id)
    const pos = leaguePos(game.comps[club.leagueId]?.table, club.id)
    return (
      <div className="jb-aim" title={t(aim.text)}>
        <span className="jb-aim-l">{t('world.jbAimL')}</span>
        <Timeline label={t('world.jbAimL')} now={pos > 0 ? (pos - 1) / (n - 1) : undefined}
          points={[{ at: (aim.pos - 1) / (n - 1), label: t('world.jbOfN', { pos: ord(aim.pos), n }), tone: 'gold', big: true, show: true }]} />
      </div>
    )
  }
  // the club in one quiet line, not three figures (12 Dec, fix 1)
  const clubFigures = (club: Club) => (
    <div className="jb-facts" data-jb-facts>
      {t('world.jbClubRepL')} <b>{club.rep}</b> · {t('world.jbSquadL')} <b>{fmtMoney(squadValue(game, club.id))}</b> · {t('transfers.budget')} <b className="gold">{fmtMoney(club.budget)}</b>
    </div>
  )

  const jobCard = ({ v, club }: typeof vacancies[number]) => {
    const chance = jobChance(game, club.id)
    // THE CLUB THAT SACKED YOU (jobs.ts SACK_COOLOFF). Applying here can only
    // be refused for three months, so the card says so and the button goes -
    // "Long shot" beside a live Apply invites a tap that can never land.
    const cold = sackCooloff(game, club.id)
    const fit = jobFit(game, club.id)
    // the odds as the word the card always gave, in its colour, read off
    // four bands (12 Dec, fix 2: it was set in a ring)
    const band = chance > 0.75 ? 4 : chance > 0.5 ? 3 : chance > 0.3 ? 2 : 1
    const word = t(band === 4 ? 'world.jbExcellent' : band === 3 ? 'world.jbGood' : band === 2 ? 'world.jbOutsideShot' : 'world.jbLongShot')
    if (cold === 0 && fit) notes.push(<><b>{club.short}</b>: {t(jobFitLine(game, club.id, fit))}</>)
    return (
      <div className={`jb-job${v.passed ? ' passed' : ''}`} key={club.id}>
        <div className="jb-head">
          <Crest club={club} size={36} mr={0} />
          <span className="jb-name">
            <b>{club.name}</b>
            <span className="k-tags">
              <Tag>{compLabel(game.comps[club.leagueId]?.short) ?? ''}</Tag>
              {/* whether what he is known for is what it wants (jobs.ts jobFit) */}
              {cold === 0 && fit && <span className="k-tag jb-fit job-fit" title={t(jobFitLine(game, club.id, fit))}>{t('world.jbFitTag')}</span>}
            </span>
          </span>
          {/* THE ODDS BEFORE THE ANSWER (1.8.6): the one fact that decides it */}
          {cold === 0 && (
            /* the word in its colour, no ring round it (12 Dec, fix 2) */
            <Reading className="jb-odds" value={word} word label={t('world.jbOddsL')} title={`${t('world.jbProspects')}${word}`}
              tone={chance > 0.65 ? 'action' : chance > 0.35 ? 'gold' : 'danger'} />
          )}
        </div>
        {/* "unlikely", never the count (1.9.4, owner): the wait still holds in
            jobs.ts, so the old job cannot simply be taken back */}
        {cold > 0 && <div className="jb-shut">{t('world.jbShutDoor')}</div>}
        {/* WHAT KIND OF JOB (chairman.ts): read from the club, one line */}
        <div className="jb-voice job-profile">{t(`arc.profile.${jobProfile(game, club.id)}`)}</div>
        {clubFigures(club)}
        {aimStrip(club)}
        <div className="btn-row">
          {/* TURNING IT DOWN IS AN ANSWER. The badge on the rail counts jobs he
              has not answered, and before this there was no way to answer one
              except by applying for it - so the red dot sat there for a job he
              had no interest in. */}
          {!v.applied && (
            <button className="btn ghost mk-quiet"
              onClick={() => {
                // READ IT BEFORE THE CALL. passJob writes v.passed straight onto the
                // vacancy in game state, and `v` here is that same object - so a
                // ternary after the call read the value the call had just written and
                // the confirmation was always the opposite of what you did. Turning a
                // club down answered "Back on the list: you would consider Northampton
                // Saints after all." Caught in a screenshot, not by a test, which is
                // why the probe now asserts the sentence.
                const wasPassed = !!v.passed
                passJob(club.id, !wasPassed)
                setMsg({
                  key: club.id,
                  text: t(wasPassed ? 'world.jbBackOnList' : 'world.jbTurnedDown', { club: club.name }),
                })
              }}>
              {t(v.passed ? 'world.jbPutBack' : 'world.jbNotInterested')}
            </button>
          )}
          {cold === 0 && (
            <button className="btn gold mk-go jb-apply" disabled={!!v.applied}
              onClick={() => setMsg({ key: club.id, text: applyJob(club.id) })}>
              {t(v.applied ? 'world.jbApplied' : 'world.jbApply')}
            </button>
          )}
        </div>
        {msg?.key === club.id && <div className="mk-reply sheet-log">{msg.text}</div>}
      </div>
    )
  }

  // THE OFFER, AT THE TOP OF THE PAGE. An application that succeeds no longer
  // moves the desk on the click (v1.5.4): the club makes an offer and it sits
  // here, above everything, until it is answered. No means they appoint
  // somebody else, which is why the "?" beside it says so before the tap
  // rather than after it.
  const offer = game.jobOffer && game.clubs[game.jobOffer.clubId]
    ? game.clubs[game.jobOffer.clubId] : null
  const cite = offer ? offerCite(game) : null
  const pct = game.mgr.m ? Math.round((game.mgr.w / game.mgr.m) * 100) : 0
  const openCards = open.map(jobCard)
  const turnedCards = showPassed ? turned.map(jobCard) : null

  notes.unshift(<>
    {t('world.jbYourRep')}<b>{rep}/95</b>
    {t(game.mgr.trophies.length === 1 ? 'world.jbRepBuiltOne' : 'world.jbRepBuilt', {
      m: game.mgr.m,
      matches_k: game.mgr.m === 1 ? 'count.matchOne' : 'count.matchMany',
      pct,
      n: game.mgr.trophies.length,
    })}
  </>)
  if (game.unemployed) notes.push(t('world.jbPressContinue'))
  // The international route existed and was invisible (user: "you cant
  // manage international sides?" - you can, the phone just had not rung).
  // The rule is on the bar in the lead, behind the "?" and here.
  if (!game.natTeam) notes.push(t('world.jbUnions', { at: 64, rest: rep >= 64 ? t('world.jbQualify') : t('world.jbMoreToGo', { n: 64 - rep }) }))
  if (offer) notes.push(<>{t('world.jbOfferHead', { club: offer.name })}. {t('world.jbOfferBody', { club: offer.short, stadium: offer.stadium, budget: fmtMoney(offer.budget) })}</>)

  return (
    <>
      {/* THE HEAD (2.0): reputation and what it is built on, as one quiet
          line (12 Dec, fix 1: they were four figures), and the bar to the
          test the unions set */}
      <MkHead className="jb-head9" data-jb-lead
        state={<span className="mk-state">{t(game.unemployed ? (game.natTeam ? 'world.jbNoClubJob' : 'world.jbBetweenJobs') : 'world.jbMarket')}</span>}
        help={<Help id="jobs.reputation" />}>
        <div className="mk-sub jb-rec" data-jb-rec>
          <span>{t('world.jbRepL')} <b>{rep}/95</b> · {t('world.jbMatchesL')} <b>{game.mgr.m}</b> · {t('world.jbWonL')} <b>{pct}%</b> · {t('world.jbTrophiesL')} <b className={game.mgr.trophies.length ? 'gold' : undefined}>{game.mgr.trophies.length}</b></span>
        </div>
        {!game.natTeam && <Bar className="jb-test" label={t('world.jbTestBar')} value={rep} max={95} tick={64} figure={64} tone="info" />}
      </MkHead>
      {offer && (
        <Sheet className="mk-sheet jb-sheet job-offer ln">
          <Section>
            <div className="mk-head-top">
              <span className="mk-state gold">{t('world.jbOfferTag')}</span>
              <Help id="jobs.offer" />
            </div>
            <div className="jb-job">
              <div className="jb-head" title={t('world.jbOfferHead', { club: offer.name })}>
                <Crest club={offer} size={44} mr={0} />
                <span className="jb-name"><b>{offer.name}</b><small>{offer.stadium}</small></span>
              </div>
              <div className="jb-voice">{t(`arc.profile.${jobProfile(game, offer.id)}`)}</div>
              {cite && <div className="jb-voice">{t('arc.offerHeard', { cite_k: cite.k, n: cite.v?.n ?? 0 })}</div>}
              {clubFigures(offer)}
              {aimStrip(offer)}
              <div className="btn-row">
                <button className="btn ghost mk-out job-decline" onClick={() => setMsg({ key: 'offer', text: answerJobOffer(false) })}>
                  {t('world.jbDecline')}
                </button>
                <button className="btn gold mk-go job-accept" onClick={() => setMsg({ key: 'offer', text: answerJobOffer(true) })}>
                  {t('world.jbAccept')}
                </button>
              </div>
              {msg?.key === 'offer' && <div className="mk-reply sheet-log">{msg.text}</div>}
            </div>
          </Section>
        </Sheet>
      )}
      <Sheet className="mk-sheet jb-sheet ln">
        <Section className="ln-group" title={t('world.jbVacancies')} help={open.length ? 'jobs.vacancy' : undefined}
          right={open.length === 1 ? t('world.jbOneJob') : t('world.jbNJobs', { n: open.length })}>
          {/* THE REPLY LANDS ON THE ROW THAT ASKED (scripts/replyreach.mjs holds
              that rule across the game), so the confirmation renders inside the
              club's own row - EXCEPT when the tap is the one that removes the
              row from the list. Turning down your only vacancy sends it behind
              the turned-down line and used to take the sentence with it, so you
              tapped and the screen said nothing. When the club it refers to is no
              longer in the pile, and only then, it falls back to the list. */}
          {msg && !(msg.key === 'offer' && offer) && !open.some(o => o.v.clubId === msg.key) && !(showPassed && turned.some(o => o.v.clubId === msg.key)) && <FallbackReply text={msg.text} />}
          {open.length === 0 && <div className="mk-empty">{t(turned.length ? 'world.jbNothingLeft' : 'world.jbNothingOpen')}</div>}
          {openCards}
          {turned.length > 0 && (
            <button className="btn ghost block mk-quiet jb-turned" onClick={() => setShowPassed(!showPassed)}>
              {showPassed ? t('world.jbHideTurned') : t('world.jbShowTurned', { n: turned.length })}
            </button>
          )}
          {turnedCards}
        </Section>

        {!game.unemployed && (
          <Section className="ln-group" title={t('world.jbYourPosition')}>
            <div className="jb-job">
              <div className="jb-head">
                <Crest club={game.clubs[game.userClubId]} size={36} mr={0} />
                <span className="jb-name"><b>{game.clubs[game.userClubId].name}</b></span>
              </div>
              {aimStrip(game.clubs[game.userClubId], true)}
              {!confirmResign ? (
                <button className="btn ghost block mk-act warn" onClick={() => setConfirmResign(true)}>
                  {t('world.jbResignFrom', { club: game.clubs[game.userClubId].short })}
                </button>
              ) : (
                <div className="btn-row">
                  <button className="btn danger mk-out warn" onClick={() => { resign(); setConfirmResign(false) }}>
                    {t('world.jbConfirmWalk')}
                  </button>
                  <button className="btn ghost mk-quiet" onClick={() => setConfirmResign(false)}>{t('world.jbStay')}</button>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* every sentence the cards used to print, closed until asked for */}
        <Notes>{notes.map((l, i) => <p key={i}>{l}</p>)}</Notes>
      </Sheet>
      <div className="spacer" />
    </>
  )
}
