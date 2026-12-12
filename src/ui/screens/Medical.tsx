import { AdPlaceMark } from '../FloorAd'
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { fmtMoney, fmtWage, inRedZone, injuryDesc, type Player } from '../../game/model'
import { SPECIALIST_FEE, cottonWool, specialistConsult } from '../../game/medical'
import { jokerCandidates, jokerFor, jokerOpen, jokerWage, signMedicalJoker } from '../../game/joker'
import { shownCa } from '../../game/scout'
import { HEAD_INJURIES, canPlayThrough, flareChance, playThrough, restKnock, weeksLeft } from '../../game/knock'
import { canPhysioFavour } from '../../game/rewarded'
import { rewardedAvailable } from '../../game/monetise'
import '../styles/s9-medical.css'
import { RewardedButton, spotNote, Stars } from '../components'
import FullFitness from '../FullFitness'
import { Bar, Help, Notes, Section, Sheet } from '../kit/index'
import { t } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Veil } from '../Veil'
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
  /** the facts each heading used to carry under it, gathered into Notes at
   *  the foot of the sheet (only for the sections on screen) */
  const notes: { title: string; sub: string }[] = []
  const section = (title: string, sub: string | undefined, rows: Player[], render: (p: Player) => Row, count?: number) => {
    if (rows.length === 0) return null
    if (sub) notes.push({ title, sub })
    return (
      /* A MAN A ROW (2.0, the approved list look): his name bold, his
         position and what is wrong under it, his time out as the figure on
         the right in its colour role, his way back as a thin line, and his
         doors as words in the action colour. No boxes and no discs. */
      <Section className="ln-group med9-sec" title={title} right={count != null ? String(count) : undefined}>
        <div className="med-list">
          {rows.map(p => {
            const { pill, info, extra, act, note, back } = render(p)
            const acts = (act ?? []).filter(Boolean)
            return (
              <div key={p.id} className="med-card med9-row" {...rowNav(() => go('player', p.id))}>
                <div className="med-head">
                  <span className="med9-text">
                    <span className="med-name">{p.name}</span>
                    <span className="med-info">{t(`pos.${p.pos}`)}{info != null && info !== '' && <> · {info}</>}</span>
                  </span>
                  {pill && <span className={`med-pill k-n ${pill.tone}`}>{pill.text}</span>}
                </div>
                {/* his way back: the share of the lay-off already done */}
                {back != null && <Bar className="med9-back" value={back * 100} tone="action" title={pill?.text} />}
                {extra && <div className="med-extra">{extra}</div>}
                {acts.length > 0
                  ? <div className="med-acts">{acts}</div>
                  : note && <div className="med-note">{note}</div>}
                {msg?.id === p.id && <div className="med-msg" role="status">{msg.text}</div>}
              </div>
            )
          })}
        </div>
      </Section>
    )
  }
  // the lead figure, read off the same lists as the rows below
  const outN = injured.length + banned.length
  const allClear = !injured.length && !rusty.length && !banned.length && !tired.length && !loaded.length && !away.length && !knocks.length

  return (
    <>
      {/* THE ROOM ON ONE SHEET (2.0, the approved menu look): the counts as
          three figures, the physio's line under them, his report, then a
          group a section, each man a row. No boxes; the quiet facts each
          heading carried are in Notes at the foot. */}
      <Sheet className="med9-sheet ln">
      <Section className="med9-top">
        {/* ONE FIGURE (12 Dec, Craig's fix 1 mockup): how many cannot play,
            because that is the number the week is picked around. Doubtful and
            at risk were figures beside it; each is its own group below, so
            the counts said the lists twice. */}
        <div className="med9-one" data-med-out={outN}>
          <b className={`k-n${outN ? ' danger' : ''}`}>{outN}</b>
          <span>{t('medical.n9Unavailable')}</span>
          <Help id="medical.lead" />
        </div>
        {/* a vacant post keeps its words: that line is the only place the
            room says where to hire one */}
        <div className={'med-staff med9-staff' + (game.staff.physio === 0 ? ' wrap' : '')}>
          <b>{game.staffPeople?.physio
            ? t('medical.physioNamed', { name: game.staffPeople.physio.name })
            : t('medical.headPhysio')}</b>
          {game.staff.physio === 0
            ? t('medical.physioVacant')
            : t('medical.physioShorter', { pct: game.staff.physio * 12 })}
        </div>
      </Section>

      {/* a search box is for a long list: under seven men it was a half-width
          box in the way. Kept while something is typed, so it can be cleared. */}
      {(hurtCount > 6 || !!q) && (
        <div className="med-search med9-search">
          <input placeholder={t('medical.findPlayer')} aria-label={t('medical.findPlayer')} value={query}
            onChange={e => setQuery(e.target.value)} />
        </div>
      )}

      {/* THE TREATMENT TABLE IS WHERE YOU WANT A FIT SQUAD, not two menus away
          in a shop (owner: "ok put the full fitness on the medical screen,
          country desk but also keep in store"). The card hides itself where
          there is no till and where there is nobody to heal, so a quiet room
          stays quiet. */}
      <FullFitness />

      {allClear && (
        <div className="med9-clear">
          <b>{t(q ? 'medical.nothingOnHim' : 'medical.quietRoom')}</b>
          <span>{t(q ? 'medical.nothingOnHimSub' : 'medical.quietRoomSub')}</span>
        </div>
      )}

      {section(t('medical.treatmentRoom'), undefined, injured, p => {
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
          // what is wrong, in red, as the mockup has it (12 Dec)
          info: <span className="neg">{upFirst(injuryDesc(p.injury!))}</span>,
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
      }, injured.length)}

      {section(t('medical.returning'), t('medical.returningSub'), rusty, p => ({
        // the word is in capitals for the status chips elsewhere; here it
        // sits in a sentence-case line
        info: <span className="gold">{sentence(t('medical.rusty', { n: p.rust ?? 0 }))}</span>,
        act: [game.cottonWk !== game.season * 100 + game.week && (
          <button key="wool" className="btn ghost rowact"
            onClick={e => { e.stopPropagation(); setMsg({ id: p.id, text: cottonWool(game, p.id) }); touch() }}>
            {t('medical.cottonWool')}
          </button>
        )],
      }))}

      {/* the physio's read of who is next to break down, under the men
          already in the room (12 Dec: the screen opens on who is out) */}
      <PhysioReportCard />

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
        info: <span className="gold">{t(p.onLoan ? 'medical.onLoan' : 'medical.intlDuty')}</span>,
      }))}
      {notes.length > 0 && (
        <Notes>
          {notes.map(n => <p key={n.title}><b>{n.title}.</b> {n.sub}</p>)}
        </Notes>
      )}
      </Sheet>
      {/* the floor of the Medical Centre (owner, 1.9.17) */}
      <AdPlaceMark place="medical-foot" />
      <div className="spacer" />
      {jokerHurt && (
        <Veil onClose={() => setJokerHurt(null)}>
          <div className="grab" />
          <div className="med9-joker">
          {/* the joker's rule is a "?" beside the title (MENUS-DIRECTION 4) */}
          <div className="med9-jhead">
            <h3>{t('medical.jokerTitle', { hurt: jokerHurt.name })}</h3>
            <Help id="medical.joker" />
          </div>
          {(() => {
            const pool = jokerCandidates(game, jokerHurt)
            if (!pool.length) return <div className="med9-jnone">{t('medical.jokerNone')}</div>
            return (
              <div className="med9-jlist">
                {pool.map(c => (
                  <div key={c.id} className="med9-jrow" data-joker-cand={c.id}>
                    <span className="med9-jtext">
                      <b>{c.name}</b>
                      <span>{t(`pos.${c.pos}`)} · {c.age}</span>
                    </span>
                    <Stars ca={shownCa(game, c)} />
                    <button className="btn med9-jsign"
                      onClick={() => {
                        const r = signMedicalJoker(game, jokerHurt.id, c.id)
                        setMsg({ id: jokerHurt.id, text: r.msg })
                        setJokerHurt(null)
                        touch()
                      }}>
                      {t('medical.jokerSign', { wage: fmtWage(jokerWage(c)) })}
                    </button>
                  </div>
                ))}
              </div>
            )
          })()}
          <button className="btn ghost block med9-jclose" onClick={() => setJokerHurt(null)}>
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
    /* the physio's report as a group of the sheet: his advice, the one
       button that takes it, and the men he is worried about as rows, their
       risk the word on the right in its colour */
    <Section className="ln-group physio-report" data-testid="physio-report" title={t('medical.reportTitle', { who })}>
      <div className="med9-rec">
        {t(`medical.rec${r.recommend[0].toUpperCase()}${r.recommend.slice(1)}`)}
      </div>
      {r.recommend !== load && (
        <button className="btn ghost med9-setload"
          onClick={() => { noteUse('physio'); game.trainLoad = r.recommend; touch() }}>
          {t('medical.setLoad', { load_k: loadKey(r.recommend) })}
        </button>
      )}
      {r.rows.length > 0 && (
        <div className="physio-rows">
          {r.rows.slice(0, 6).map(x => (
            <div key={x.p.id} className="physio-row med9-row" {...rowNav(() => go('player', x.p.id))}>
              <div className="med-head">
                <span className="med9-text">
                  <span className="med-name">{x.p.name}</span>
                  <span className="med-info">{x.why.map(w => t(`medical.why_${w}`)).join(', ')}</span>
                </span>
                <span className={`med9-risk ${x.tier === 'high' ? 'long' : 'mid'}`}>{t(x.tier === 'high' ? 'medical.riskHigh' : 'medical.riskRaised')}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

/** a line in sentence case: the first letter up, the rest down */
const sentence = (s: string) => s ? s[0].toLocaleUpperCase() + s.slice(1).toLocaleLowerCase() : s

/** the first letter up: a complaint is stored as it reads mid-sentence */
const upFirst = (s: string) => s ? s[0].toLocaleUpperCase() + s.slice(1) : s
