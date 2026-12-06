import { AdPlaceMark } from '../FloorAd'
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { fmtMoney, fmtWage, inRedZone, injuryDesc, type Player } from '../../game/model'
import { SPECIALIST_FEE, cottonWool, specialistConsult } from '../../game/medical'
import { jokerCandidates, jokerFor, jokerOpen, jokerWage, signMedicalJoker, weeksOut } from '../../game/joker'
import { shownCa } from '../../game/scout'
import { HEAD_INJURIES, canPlayThrough, flareChance, playThrough, restKnock, weeksLeft } from '../../game/knock'
import { canPhysioFavour } from '../../game/rewarded'
import { rewardedAvailable } from '../../game/monetise'
import '../styles/s9-medical.css'
import { HelpTip, PosBadge, SectionTitle, RewardedButton, spotNote, Stars } from '../components'
import FullFitness from '../FullFitness'
import { Disc } from '../Disc'
import { t } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Veil } from '../Veil'
import { acc } from '../accent'
import { physioReport } from '../../game/physio'
import { loadOf } from '../../game/retrain'
import { noteUse } from '../../game/usage'

/** The Medical Centre: who's out, who's rusty, who's running on fumes. */
export default function Medical() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const touch = useStore.getState().touch
  const rewardPhysio = useStore(s => s.rewardPhysio)
  // KEYED TO THE MAN, not to the page. A specialist consult on the eighth name
  // in a long treatment room used to answer in a banner at the top of the
  // screen - the same class of bug the coach market had, where the reply to
  // your tap renders somewhere you are not looking and the button reads as
  // dead. The line now lands in his own row.
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null)
  const [query, setQuery] = useState('')
  /** the injured man a medical joker is being chosen for (joker.ts) */
  const [jokerHurt, setJokerHurt] = useState<Player | null>(null)
  const club = game.clubs[game.userClubId]
  const q = query.trim().toLowerCase()
  const squad = club.players.map(id => game.players[id]).filter((p): p is Player => !!p)
    .filter(p => !q || p.name.toLowerCase().includes(q) || p.pos.toLowerCase() === q)

  /** everyone in the treatment room, whatever is typed in the search box */
  const hurtCount = club.players.filter(id => game.players[id]?.injury).length
  const injured = squad.filter(p => p.injury).sort((a, b) => (a.injury!.until) - (b.injury!.until))
  const rusty = squad.filter(p => !p.injury && (p.rust ?? 0) > 0)
  const banned = squad.filter(p => p.bans > 0)
  const tired = squad.filter(p => !p.injury && p.cond < 62).sort((a, b) => a.cond - b.cond)
  const loaded = squad.filter(p => !p.injury && inRedZone(p)).sort((a, b) => b.stats.mins - a.stats.mins)
  const away = squad.filter(p => p.natSquad || p.onLoan)
  /** playing through a knock (knock.ts) */
  const knocks = squad.filter(p => !!p.knock)

  // Standing on this page IS reading the notification (13E), so the rail badge
  // clears here rather than counting injured men forever. Not filtered by the
  // search box: the badge is about the treatment room, not about whatever is
  // currently typed into it.
  // Runs once per visit, not once per render. Written without a dependency array
  // first, which self-terminated only because the second pass found nothing fresh
  // to mark - the next person to add a condition inside it would have got an
  // infinite render loop for free. Flagged in the studio audit as my own trap.
  useEffect(() => {
    let fresh = 0
    for (const id of club.players) {
      const inj = game.players[id]?.injury
      if (inj && !inj.seen) { inj.seen = true; fresh++ }
    }
    if (fresh) touch()
  }, [])

  // empty sections say nothing at all - six headers of "nobody" was noise.
  // ONE CARD A MAN, THREE LINES AT MOST (owner, round 2: "treatment room looks
  // super messy"). The table put a stack of buttons in a right-hand column,
  // so a row with none left its divider stopping half way and the rows with
  // some floated out of line. Now: who he is and when he is back; what is
  // wrong, on one line; and the buttons, side by side and the same width,
  // only when there are any. A card with no buttons can carry a short note
  // saying why (a head injury) instead of leaving a gap.
  type Row = { pill?: { text: string; tone: 'short' | 'mid' | 'long' }; info: React.ReactNode; extra?: React.ReactNode; act?: React.ReactNode[]; note?: string; back?: number }
  const section = (title: string, sub: string | undefined, rows: Player[], render: (p: Player) => Row) =>
    rows.length === 0 ? null : (
      <>
        {/* a section's line says why it exists, so it lives behind its "?" */}
        <SectionTitle help={sub}>{title}</SectionTitle>
        <div className="med-list">
          {rows.map(p => {
            const { pill, info, extra, act, note, back } = render(p)
            const acts = (act ?? []).filter(Boolean)
            return (
              <div key={p.id} className="card med-card" {...rowNav(() => go('player', p.id))}>
                <div className="med-head">
                  <Disc colors={kit} num={p.pos} size={30} label={p.pos} />
                  <span className="med-name">{p.name}</span>
                  {pill && <span className={`med-pill ${pill.tone}`}>{pill.text}</span>}
                </div>
                {info != null && <div className="med-info">{info}</div>}
                {/* his way back: the share of the lay-off already done */}
                {back != null && <div className="med9-back" role="img" aria-label={pill?.text}><i style={{ width: `${Math.round(back * 100)}%` }} /></div>}
                {extra && <div className="med-extra">{extra}</div>}
                {acts.length > 0
                  ? <div className="med-acts">{acts}</div>
                  : note && <div className="med-note">{note}</div>}
                {msg?.id === p.id && <div className="med-msg">{msg.text}</div>}
              </div>
            )
          })}
        </div>
      </>
    )
  // the lead's three figures, read off the same lists as the rows below
  const outN = injured.length + banned.length
  const doubtN = knocks.length + rusty.length
  const riskN = physioReport(game).rows.length
  const kit = club.colors
  const allClear = !injured.length && !rusty.length && !banned.length && !tired.length && !loaded.length && !away.length && !knocks.length

  return (
    <>
      {/* one line, a square bar flush to the edge (owner, round 2: "square
          left bars everywhere"). A vacant post keeps its wrap: that line is
          the only place the room says where to hire one. */}
      {/* THE ROOM AT A GLANCE (2.0 stage 9): the counts as big figures, the
          physio's line under them. A vacant post still says where to hire. */}
      <div className="p9 med9-top">
        {/* three figures (MENUS-DIRECTION 6): out today, doubtful for the
            weekend, at risk on the physio's read */}
        <div className="stats9">
          <div><span className="lab9">{t('medical.n9Out')}</span><b className={`big9${outN ? ' bad' : ''}`}>{outN}</b></div>
          <div><span className="lab9">{t('medical.n9Doubtful')}</span><b className={`big9${doubtN ? ' gold' : ''}`}>{doubtN}</b></div>
          <div><span className="lab9">{t('medical.n9AtRisk')}</span><b className={`big9${riskN ? ' gold' : ''}`}>{riskN}</b></div>
        </div>
        <div className={'med-staff med9-staff' + (game.staff.physio === 0 ? ' wrap' : '')}>
          <b>{game.staffPeople?.physio
            ? t('medical.physioNamed', { name: game.staffPeople.physio.name })
            : t('medical.headPhysio')}</b>
          {game.staff.physio === 0
            ? t('medical.physioVacant')
            : t('medical.physioShorter', { pct: game.staff.physio * 12 })}
        </div>
      </div>

      {/* a search box is for a long list: under seven men it was a half-width
          box in the way. Kept while something is typed, so it can be cleared. */}
      {(hurtCount > 6 || !!q) && (
        <div className="med-search">
          <input className="inline-input" placeholder={t('medical.findPlayer')} aria-label={t('medical.findPlayer')} value={query}
            onChange={e => setQuery(e.target.value)} />
        </div>
      )}

      {/* THE TREATMENT TABLE IS WHERE YOU WANT A FIT SQUAD, not two menus away
          in a shop (owner: "ok put the full fitness on the medical screen,
          country desk but also keep in store"). The card hides itself where
          there is no till and where there is nobody to heal, so a quiet room
          stays quiet. */}
      <FullFitness />

      <PhysioReportCard />

      {allClear && (
        <div className="card center bar-sq" style={{ ...acc('var(--text-positive)') }}>
          <h3 style={{ fontSize: '1rem' }}>{t(q ? 'medical.nothingOnHim' : 'medical.quietRoom')}</h3>
          <div className="meta">{t(q ? 'medical.nothingOnHimSub' : 'medical.quietRoomSub')}</div>
        </div>
      )}

      {section(`${t('medical.treatmentRoom')} (${injured.length})`, undefined, injured, p => {
        /* ---- TWO DOORS, AND ONLY EVER ONE OF THEM IS A DECISION ----
           Owner, 1.5.8: the paid consult sat next to the free watch-an-ad
           button doing the same job. It nearly did. specialistConsult takes a
           fifth off the remaining lay-off with no ceiling; physioFavour takes
           the same fifth capped at two weeks - so below thirteen weeks out
           they are IDENTICAL, and the game was charging fifty thousand pounds
           for the version with an emoji on it.
           The arithmetic is now on the buttons, and the fee only appears where
           it actually buys something the favour cannot. Where no provider
           exists - the web build, an offline phone - the fee is the only door
           and shows at every length, which is why the gate reads the favour's
           availability rather than the weeks alone. */
        const left = Math.max(1, p.injury!.until - game.week)
        const feeCut = Math.max(1, Math.round(left * 0.2))
        const favourCut = Math.min(2, feeCut)
        const favourOn = rewardedAvailable('medical') && canPhysioFavour(game, p.id)
        const feeOn = !p.specialist && p.injury!.until - game.week >= 3 && (!favourOn || feeCut > favourCut)
        const cover = jokerFor(game, p.id)
        // the return pill: next week reads as good news, a month or more as bad
        const tone = left <= 1 ? 'short' : left <= 3 ? 'mid' : 'long'
        const total = Math.max(left, p.injury!.weeks ?? left)
        return {
          back: (total - left) / total,
          pill: { text: t('common.weeksOut', { n: left }), tone },
          info: injuryDesc(p.injury!),
          extra: cover && <span className="gold">{t('medical.jokerCovered', { name: cover.name })}</span>,
          // PLAY THROUGH IT is never offered on a head injury, and the room
          // says so rather than leaving the button to go missing
          note: HEAD_INJURIES.has(p.injury!.dk ?? '') ? t('medical.knockHead') : undefined,
          act: [
          /* the sponsor's consultant (v1.1.0): the same door with the fee
              replaced by a watched spot - only where a provider exists, and
              only while the week's ledger allows it (rewarded.ts). It is
              listed FIRST now: free before paid is the honest order, and the
              owner's note was that the two read as interchangeable. */
          favourOn && (
            <RewardedButton key="favour" place="medical" label={t('till.physioCut', { n: favourCut })}
              className="btn ghost rowact"
              onDone={out => {
                if (out === 'completed') setMsg({ id: p.id, text: rewardPhysio(p.id) ?? t('till.favourGone') })
                else setMsg({ id: p.id, text: spotNote(out) })
              }} />
          ),
          feeOn && (
            <button key="fee" className="btn gold rowact"
              onClick={e => { e.stopPropagation(); setMsg({ id: p.id, text: specialistConsult(game, p.id) }); touch() }}>
              {t('medical.specialistCut', { n: feeCut, fee: fmtMoney(SPECIALIST_FEE) })}
            </button>
          ),
          /* PLAY THROUGH IT (knock.ts): the last weeks of a lay-off can be
              played on, at a risk the button states. */
          canPlayThrough(game, p) && (
            <button key="knock" className="btn ghost rowact"
              onClick={e => {
                e.stopPropagation()
                const r = playThrough(game, p.id)
                setMsg({ id: p.id, text: t(r.k, r.v) })
                touch()
              }}>
              {t('medical.knockBtn', { pct: Math.round(flareChance(weeksLeft(game, p)) * 100) })}
            </button>
          ),
          /* THE MEDICAL JOKER (joker.ts): a long lay-off can be covered by one
              short-term signing whose wage sits outside the cap */
          !cover && jokerOpen(game, p) && (
            <button key="joker" className="btn ghost rowact"
              onClick={e => { e.stopPropagation(); setJokerHurt(p) }}>
              {t('medical.jokerBtn')}
            </button>
          ),
          ],
        }
      })}

      {section(t('medical.knockTitle'), t('medical.knockSub'), knocks, p => ({
        info: <span className="gold">{t('medical.knockRow', { n: Math.max(0, p.knock!.until - game.week), pct: Math.round(flareChance(p.knock!.early) * 100) })}</span>,
        act: [
          <button key="rest" className="btn ghost rowact"
            onClick={e => {
              e.stopPropagation()
              const r = restKnock(game, p.id)
              setMsg({ id: p.id, text: t(r.k, r.v) })
              touch()
            }}>
            {t('medical.knockRest')}
          </button>,
        ],
      }))}

      {section(t('medical.redZone'), t('medical.redZoneSub'), loaded, p => ({
        info: <span className="neg">{t('medical.minsThisSeason', { mins: p.stats.mins })}</span>,
      }))}

      {section(t('medical.returning'), t('medical.returningSub'), rusty, p => ({
        info: <span className="gold">{t('medical.rusty', { n: p.rust ?? 0 })}</span>,
        act: [game.cottonWk !== game.season * 100 + game.week && (
          <button key="wool" className="btn ghost rowact"
            onClick={e => { e.stopPropagation(); setMsg({ id: p.id, text: cottonWool(game, p.id) }); touch() }}>
            {t('medical.cottonWool')}
          </button>
        )],
      }))}

      {section(t('medical.suspended'), t('medical.suspendedSub'), banned, p => ({
        info: <span className="neg">{t('medical.banMatches', { n: p.bans })}</span>,
      }))}

      {/* The figure is honest for a STARTER and overstates the problem for a
          replacement: benchTank() floors every man who comes off the bench at
          60% however tired the training ground says he is, because he has spent
          the hour sitting down (matchEngine.ts). Saying "consider resting" flat
          out told half a squad something untrue, so the line now names who it
          is actually talking to. */}
      {/* one line a man (owner, 1.8.12): position and name on the left, the
          figure on the right where the other sections keep their pill */}
      {section(t('medical.onFumes'), t('medical.onFumesSub'), tired, p => ({
        pill: { text: `${Math.round(p.cond)}%`, tone: p.cond < 50 ? 'long' : 'mid' },
        info: null,
      }))}

      {section(t('medical.awayFromClub'), t('medical.awayFromClubSub'), away, p => ({
        info: <span className="gold" style={{ textTransform: 'uppercase' }}>{t(p.onLoan ? 'medical.onLoan' : 'medical.intlDuty')}</span>,
      }))}
      {/* the floor of the Medical Centre (owner, 1.9.17) */}
      <AdPlaceMark place="medical-foot" />
      <div className="spacer" />
      {jokerHurt && (
        <Veil onClose={() => setJokerHurt(null)}>
          <div className="grab" />
          <div style={{ padding: '0 16px' }}>
          {/* the joker's rule is a "?" beside the title (MENUS-DIRECTION 4) */}
          <div className="med9-jhead">
            <h3 style={{ fontSize: '1rem', margin: '2px 0 6px' }}>{t('medical.jokerTitle', { hurt: jokerHurt.name })}</h3>
            <HelpTip text={t('medical.jokerExplain', { n: weeksOut(game, jokerHurt), hurt: jokerHurt.name })} />
          </div>
          {(() => {
            const pool = jokerCandidates(game, jokerHurt)
            if (!pool.length) return <div className="meta">{t('medical.jokerNone')}</div>
            return (
              <div className="tblwrap">
                <table className="dtable"><tbody>
                  {pool.map(c => (
                    <tr key={c.id}>
                      <td><PosBadge pos={c.pos} /></td>
                      <td className="name">{c.name} <span className="muted">{c.age}</span></td>
                      <td><Stars ca={shownCa(game, c)} /></td>
                      <td>
                        <button className="btn gold rowact"
                          onClick={() => {
                            const r = signMedicalJoker(game, jokerHurt.id, c.id)
                            setMsg({ id: jokerHurt.id, text: r.msg })
                            setJokerHurt(null)
                            touch()
                          }}>
                          {t('medical.jokerSign', { wage: fmtWage(jokerWage(c)) })}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
            )
          })()}
          <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => setJokerHurt(null)}>
            {t('medical.jokerClose')}
          </button>
          </div>
        </Veil>
      )}
    </>
  )
}

/**
 * THE PHYSIO'S REPORT (1.9.13, game/physio.ts, owner's round): who
 * is closest to breaking down and why, and the training load the physio
 * would set this week, with the button to set it. Hidden while every senior
 * is fine, so a quiet room stays quiet.
 */
function PhysioReportCard() {
  const game = useStore(s => s.game)!
  const touch = useStore(s => s.touch)
  const go = useStore(s => s.go)
  const r = physioReport(game)
  const load = loadOf(game)
  if (!r.rows.length && r.recommend === load) return null
  const who = game.staffPeople?.physio ? t('medical.physioNamed', { name: game.staffPeople.physio.name }) : t('medical.headPhysio')
  const loadKey = (l: string) => `training.load${l[0].toUpperCase()}${l.slice(1)}`
  return (
    <div className="card physio-report" style={{ ...acc('var(--gold)') }} data-testid="physio-report">
      <div className="fact-label">{t('medical.reportTitle', { who })}</div>
      <div className="meta" style={{ marginTop: 2 }}>
        {t(`medical.rec${r.recommend[0].toUpperCase()}${r.recommend.slice(1)}`)}
      </div>
      {r.recommend !== load && (
        <button className="btn ghost block" style={{ marginTop: 8 }}
          onClick={() => { noteUse('physio'); game.trainLoad = r.recommend; touch() }}>
          {t('medical.setLoad', { load_k: loadKey(r.recommend) })}
        </button>
      )}
      {r.rows.length > 0 && (
        <div className="physio-rows" style={{ marginTop: 8 }}>
          {r.rows.slice(0, 6).map(x => (
            <div key={x.p.id} className="physio-row" {...rowNav(() => go('player', x.p.id))}>
              <span className={`med-pill ${x.tier === 'high' ? 'long' : 'mid'}`}>{t(x.tier === 'high' ? 'medical.riskHigh' : 'medical.riskRaised')}</span>
              <span className="med-name">{x.p.name}</span>
              <span className="meta muted">{x.why.map(w => t(`medical.why_${w}`)).join(', ')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
