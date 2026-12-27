import { useEffect, useMemo, useState } from 'react'
import { R2 } from '../../game/release2'
import { useStore } from '../../store'
import { CHALLENGES, LEAGUE_DEFS, mediaVerdict, challengesFor, resolveSquads, restampOpeningAim, wizardAim } from '../../game/newgame'
import { readMgrGender } from '../../store/skins'
import { dreamsFor, dreamTitle, type DreamContext } from '../../game/dream'
import { setAmbitions } from '../../game/ambitions'
import { COACHING_STYLES } from '../../game/tactics'
import type { RawClub } from '../../data/types'
import { ClubStars, Crest, Jersey } from '../components'
import { playerValue } from '../../game/attributes'
import { fmtMoney, seasonLabel } from '../../game/model'
import { t, localeTag, compLabel } from '../../game/i18n'
import { Glyph } from '../glyphs'
import { SUPPORTER_SKU, buyOwnable, proChallengesOpen, saveSlotLimit } from '../../game/monetise'
import { PRO_CHALLENGE_IDS, PRO_SEASONS, startProChallenge, type ProChallengeId } from '../../game/prochallenge'
import { OverwriteConfirm, SLOTS as SAVE_SLOTS, SavesUnread, slotName, useSaveList } from './Saves'
import { ProSlotSheet, slotLocked } from '../ProSlots'
import { rowNav } from '../rowNav'
import { setBackHandler } from '../backStack'
import { acc } from '../accent'
import { endingText } from '../purchase'
import { cleanName, MANAGER_NAME_MAX, normaliseName } from '../nameCase'

// Guided setup: STEP x OF 4, breadcrumbs, tile grids,
// a club detail panel, and a persistent bottom action bar.

/* Keys rather than words, in both of these, because the module is evaluated
   once and the language can change afterwards - see docs/i18n.md. */
const STEPS = ['wizard.stepCompetition', 'wizard.stepClub', 'wizard.stepManager', 'wizard.stepSummary']

const finances = (budget: number) =>
  budget >= 4_000_000 ? ['wizard.rich', 'var(--text-positive)']
    : budget >= 2_000_000 ? ['wizard.secure', 'var(--text-positive)']
    : budget >= 1_000_000 ? ['wizard.okay', 'var(--border-strong)']
    : ['wizard.tight', 'var(--danger)']

// judged inside the club's own league (mediaVerdict) - absolute reputation
// thresholds branded every English National One club "Relegation-zone rated",
// in a division that has no relegation

export default function NewGame() {
  const start = useStore(s => s.start)
  const back = useStore(s => s.back)
  const claimSupporter = useStore(s => s.claimSupporter)
  const newGender = useStore(s => s.newGender)
  const setNewGender = useStore(s => s.setNewGender)
  const defs = useMemo(() => LEAGUE_DEFS(newGender), [newGender])
  // the squads the career will really have, transfers applied: the league
  // files alone are a window behind (owner, 18 Oct 2026: Tomos Williams shown
  // as Gloucester's star after he had signed for Saracens)
  const squads = useMemo(() => resolveSquads(defs), [defs])
  // the career's seed, drawn once here so the aim shown is the aim set (wizardAim)
  const [seed] = useState(() => (Math.random() * 2 ** 31) | 0)
  const challenges = useMemo(() => challengesFor(newGender), [newGender])
  const [step, setStep] = useState(0)
  const [leagueIdx, setLeagueIdx] = useState<number | null>(null)
  const [clubId, setClubId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [styleId, setStyleId] = useState('balanced')
  const [mgr, setMgr] = useState(() => readMgrGender())
  const [challengeId, setChallengeId] = useState<string | null>(null)
  // a Pro challenge laid over the club picked next (1.9.14, prochallenge.ts)
  const [proId, setProId] = useState<ProChallengeId | null>(null)
  const [isPro, setIsPro] = useState(() => proChallengesOpen())
  const [proMsg, setProMsg] = useState<string | null>(null)
  const [buying, setBuying] = useState(false)
  const pickPro = async (id: ProChallengeId) => {
    if (buying) return
    setProMsg(null)
    if (!isPro) {
      setBuying(true)
      setProMsg(t('till.asking'))
      const out = await buyOwnable(SUPPORTER_SKU)
      setBuying(false)
      // the store's own reason, unless he simply backed out (2.0.2, C1-13)
      if (out !== 'owned') { setProMsg(out === 'cancelled' ? t('pro.notBought') : endingText(out)); return }
      setProMsg(null)
      setIsPro(true)
      claimSupporter()
    }
    setChallengeId(null)
    setProId(id)
    setClubId(null)
    setLeagueIdx(null)
  }
  const [picked, setPicked] = useState<string[] | null>(null)
  /* A NEW CAREER NEVER LANDS ON AN OLD ONE (1.8.0). start() wrote to whichever
   * slot was last loaded or saved, so starting afresh from the menu silently
   * replaced the career you had been playing. It now takes that slot only if
   * it is empty, then the first empty one, and when all four are full it asks
   * which to replace rather than choosing for you. */
  const activeSlot = useStore(s => s.saveSlot)
  const { saves, failed: savesFailed, refresh } = useSaveList()
  const [pickSlot, setPickSlot] = useState<string | null>(null)
  // a locked slot was tapped (ProSlots.tsx); a purchase bumps tick, which unlocks them
  const [proGate, setProGate] = useState(false)
  useStore(s => s.tick)
  const usedSlots = new Set((saves ?? []).map(sv => sv.slot))
  // a new career that takes a used slot asks first, naming the career it
  // deletes (Craig, 12 Dec night, M3)
  const [askOver, setAskOver] = useState(false)
  // the free game keeps one career (monetise.saveSlotLimit): at the limit a
  // new career replaces one, it never takes an empty slot
  const limited = saveSlotLimit() < SAVE_SLOTS.length
  const atLimit = (saves ?? []).length >= saveSlotLimit()
  const freeSlot = atLimit ? null : !usedSlots.has(activeSlot) ? activeSlot : SAVE_SLOTS.find(sl => !usedSlots.has(sl)) ?? null
  // the tiles to replace from: the four slots, and an imported career too,
  // so a free player whose one career is an import can still replace it
  const pickSlots = [...SAVE_SLOTS, ...(saves ?? []).map(sv => sv.slot).filter(sl => !SAVE_SLOTS.includes(sl))]
  const targetSlot = saves == null ? null : freeSlot ?? pickSlot
  // the Manager's License (v1.1.0): offered here and only here, and only to
  // an owner - the receipt is bought on the Supporter page, the choice is made
  // per career, and it is never offered again once the career exists

  const league = leagueIdx != null ? defs[leagueIdx] : null
  const club: RawClub | null = clubId
    ? defs.flatMap(d => d.clubs).find(c => c.id === clubId) ?? null
    : null
  const challenge = challengeId ? CHALLENGES.find(c => c.id === challengeId) : null

  /* THE BOARD'S AIM ON THE SUMMARY (QA audit MAJ-3). Read off the career the
     button is about to start (newgame.ts wizardAim builds it on the same seed
     and choices), so it is the aim the welcome letter, Home and Finances will
     show. Built after the summary paints, not during it: a world takes a
     moment, and the line shows an ellipsis until it is there. */
  const [aimK, setAimK] = useState<string | null>(null)
  const aimFor = step === 3 && club ? `${club.id}|${seed}|${challengeId ?? ''}|${newGender}|${proId ?? ''}` : ''
  useEffect(() => {
    setAimK(null)
    if (!aimFor || !club) return
    const id = club.id
    const timer = setTimeout(() => {
      try {
        setAimK(wizardAim(id, seed, { challengeId: challengeId ?? undefined, gender: newGender, mgrGender: readMgrGender(), proId: proId ?? undefined }))
      } catch { setAimK(null) }
    }, 30)
    return () => clearTimeout(timer)
    // aimFor carries every choice the aim depends on
  }, [aimFor])

  /* THE DREAM (design review, wave 1): the last thing the wizard asks is the
     only thing it asks about YOU. What is offered depends on the club - a
     Championship side can dream of the top flight and a Premier Division side
     cannot - and the choice is required, because a career with no declared
     ambition is the exact hole this was built to close. */
  const dreamCtx: DreamContext | null = club && league
    ? { clubId: club.id, clubName: club.short ?? club.name, leagueId: league.id, rep: club.rep }
    : null
  const dreams = dreamCtx ? dreamsFor(dreamCtx) : []
  /* The first dream that applies is pre-selected rather than left blank: a
     required tap here would block the one button the whole wizard exists to
     reach, and a career with no ambition at all is the hole this closes. The
     default is club-appropriate (a Championship side is offered promotion
     first) and the tiles sit right under it, so changing it is one tap. */
  /* ONE DREAM (owner, round 8: "I was able to select two dreams"). A tap
     picks that one and only that one; the career is for a single dream. */
  const chosen = (picked ?? []).filter(id => dreams.some(d => d.id === id)).slice(0, 1)
  const ambitions = chosen.length ? chosen : dreams[0] ? [dreams[0].id] : []
  const toggleDream = (id: string) => setPicked([id])

  const pickChallenge = (id: string) => {
    const ch = CHALLENGES.find(c => c.id === id)!
    const li = defs.findIndex(d => d.clubs.some(c => c.id === ch.clubId))
    setChallengeId(id)
    setProId(null)
    setLeagueIdx(li)
    setClubId(ch.clubId)
    setStep(2)
  }

  const canNext = step === 0 ? leagueIdx != null : step === 1 ? clubId != null : step === 2 ? cleanName(name).length > 0 : targetSlot != null

  /* A GREYED BUTTON HAS TO SAY WHAT IT WANTS.
   *
   * Found by scripts/strangerpath.mjs, which walks the new-career path pressing
   * only the most obvious control on each screen and reports every point a
   * stranger would stall. On all three gated steps the forward button was
   * `disabled` with no title, no label and no message anywhere on the screen -
   * so a new player who scrolled past the name field met a dead Confirm on step
   * 3 of 4 with nothing telling them why. A gate is fine. A silent gate is
   * indistinguishable from a frozen game, and this one sits in the first minute
   * of the first session. */
  const needed = canNext ? null
    : step === 0 ? t('wizard.needCompetition')
    : step === 1 ? t('wizard.needClub')
    : step === 2 ? t('wizard.needName')
    : savesFailed ? null : t('wizard.needSlot')

  const next = () => {
    if (step < 3) { setStep(step + 1); return }
    if (!club || !targetSlot) return
    if (R2.fixSaveWarn && usedSlots.has(targetSlot) && !askOver) { setAskOver(true); return }
    setAskOver(false)
    useStore.getState().setSlot(targetSlot)
    // The origin tiles (18B's "Your Story") were cut at the user's request:
    // "this feature isnt too much of interest". Every career takes the
    // engine's default coach background.
    // The pronoun is asked on the profile step again (2.0.0), in place of the
    // card Home used to show, and stamped on the career as answered.
    start(club.id, normaliseName(cleanName(name)), challengeId ?? undefined, undefined, undefined, mgr, seed)
    useStore.getState().setMgrGender(mgr)
    // the Pro challenge goes on before anything else is saved
    // and the letters that quote the board's aim say the aim the sale leaves (QA MAJ-3)
    if (proId) { const g0 = useStore.getState().game; if (g0) { startProChallenge(g0, proId); restampOpeningAim(g0) } }
    // coaching philosophy shapes your starting game plan
    const g = useStore.getState().game
    const chosen = COACHING_STYLES.find(s => s.id === styleId)
    if (g && chosen) {
      Object.assign(g.clubs[g.userClubId].tactic, chosen.tactic)
      // and it stays the manager's (philclash.ts, Craig 12 Dec M2): a plan
      // that pulls against it later confuses the side for a few weeks
      g.mgrStyle = chosen.id
    }
    // the ambition is stamped on the save the moment the career begins, and
    // never moves again: it is what this save is FOR
    if (g && ambitions.length) setAmbitions(g, ambitions)
    // AND SAVED (1.9.1). start() has already asked for its first write, so
    // the plan and the ambition reached the disk only because that write
    // happened to wait a tick for the database. Marked here, they go in the
    // next write whatever its timing.
    if (g) void useStore.getState().persist()
  }
  const prev = () => {
    if (step === 0) { back(); return }
    if (challengeId && step === 2) { setChallengeId(null); setClubId(null); setLeagueIdx(null); setStep(0); return }
    setStep(step - 1)
  }
  // the phone's Back is this wizard's own back arrow until its first step
  useEffect(() => setBackHandler(() => {
    if (step === 0) return false
    prev()
    return true
  }))

  const squad = club ? squads.get(club.id) ?? club.players : []
  const starPlayer = [...squad].sort((a, b) => b.q - a.q)[0] ?? null

  return (
    <>
      {/* The four steps used to sit on their own row under the title, and on a
          landscape phone that row cost the league list an entry - three leagues
          showed and the fourth was cut off by the action bar. Landscape now runs
          them alongside the title instead, where there was nothing but space.
          The step number drops the step NAME with them: the lit crumb says it. */}
      <header className="masthead wizard-head">
        <div className="masthead-row">
          <button className="back-btn" onClick={prev} aria-label={t('common.backLabel')}><span aria-hidden="true">‹</span></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1>{t('wizard.title')}</h1>
            <div className="date">{t('wizard.step', { step: step + 1, total: 4 })}<span className="step-name"> · {t(STEPS[step])}</span></div>
          </div>
          <div className="step-meter"><i style={{ width: `${((step + 1) / 4) * 100}%` }} /></div>
        </div>
        {/* ---- the trail is what you have CHOSEN, not where you are ----
            It used to be four equal crumbs holding two different kinds of thing:
            the league and club you had picked, then the words MANAGER and
            SUMMARY, which are step names the line above already gives you. Four
            crumbs on 412px is about 76px each once the arrow notches are cut off
            them, and "Northampton" does not fit in 76px - so the one crumb
            carrying information you cannot get anywhere else was the one being
            truncated (user: "the team name dissapears at the top ... maybe remove
            the words manager from the list as not sure its needed. the step is").

            So the step names are gone. Step 3 of 4 - Manager and the meter beside
            it say where you are; these say what you have decided, and there are
            never more than three of them, which is what gives the club its room.
            Each one steps back to the screen that set it. */}
        {(() => {
          const trail = [
            league ? { label: compLabel(league.short), at: 0 } : null,
            club ? { label: club.short, at: 1 } : null,
            cleanName(name) ? { label: cleanName(name), at: 2 } : null,
          ].filter((x): x is { label: string; at: number } => !!x)
          if (!trail.length) return null
          return (
            <div className="crumbs">
              {trail.map((c, i) => (
                <span key={c.at} className={`crumb${i === trail.length - 1 ? ' on' : ' done'}`}
                  {...rowNav(() => setStep(c.at))}>
                  {c.label}
                </span>
              ))}
            </div>
          )
        })()}
      </header>

      <main className="content" style={{ paddingBottom: 150 }}>
        {step === 0 && (
          <>
            {/* compact rows, not tiles: every league and challenge on one
                screen with no scrolling (8-batch feedback) */}
            {/* WHICH GAME, asked here from v1.5.4 and on the title screen
                before that. It is the first thing the wizard asks because
                everything under it answers to it: the competition list, the
                clubs, the challenges and the world the save is stamped with.
                Changing it clears whatever was picked underneath, because a
                men's league index means nothing in the women's list.

                The two halves keep the .new-career-m / .new-career-w class
                names they had on the menu - scripts/womensui.mjs finds the
                women's game by class rather than by text, because the text
                would also match other lines on the screen. */}
            <div className="wizard-hint">{t('wizard.whichGame')}</div>
            <div className="game-pick" style={{ margin: '0 14px' }} role="radiogroup" aria-label={t('wizard.whichGame')}>
              {(['m', 'w'] as const).map(g => (
                <button key={g} type="button" role="radio" aria-checked={newGender === g}
                  className={`${g === 'w' ? 'new-career-w' : 'new-career-m'}${newGender === g ? ' sel' : ''}`}
                  onClick={() => {
                    if (newGender === g) return
                    setNewGender(g)
                    setLeagueIdx(null); setClubId(null); setChallengeId(null)
                  }}>
                  {t(g === 'w' ? 'wizard.gameWomen' : 'wizard.gameMen')}
                </button>
              ))}
            </div>
            <div className="wizard-hint" style={{ marginTop: 10 }}>{t('wizard.pickCompetition')}</div>
            <div style={{ padding: '0 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 6 }}>
              {defs.map((d, i) => (
                <button key={d.id} data-league={d.id} className={`club-pick${leagueIdx === i ? ' sel' : ''}`} style={{ margin: 0 }}
                  onClick={() => { setLeagueIdx(i); setClubId(null); setChallengeId(null); setStep(1) }}>
                  <span style={{ fontSize: '1rem', color: 'var(--gold)' }}><Glyph name="trophy" /></span>
                  <span className="cname">{compLabel(d.name)}</span>
                  <span className="muted">{t('wizard.clubCount', { n: d.clubs.length })}</span>
                </button>
              ))}
            </div>
            {/* The four challenges are each pinned to a specific men's club -
                Montauban, Newcastle, Munster, Cornwall - and none of those
                clubs exists in the women's world. Rendered there, every card
                would draw with no crest and pickChallenge would look its club
                up in a league list that does not contain it, set leagueIdx to
                -1 and take the wizard to a screen with no league on it. The
                women's game will have its own when it has the leagues to hang
                them on. */}
            {challenges.length > 0 && <>
            <div className="wizard-hint" style={{ marginTop: 10 }}>{t('wizard.orChallenge')}</div>
            <div style={{ padding: '0 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 6 }}>
              {challenges.map(ch => {
                const chClub = defs.flatMap(d => d.clubs).find(c => c.id === ch.clubId)
                return (
                  <button key={ch.id} className="card challenge-card" style={{ margin: 0 }} onClick={() => pickChallenge(ch.id)}>
                    {chClub && <Crest club={chClub} size={28} mr={10} />}
                    <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                      <b style={{ fontFamily: 'var(--serif)', fontSize: '0.875rem', color: 'var(--text-primary)' }}>{t(ch.title)}</b>
                      <span className="meta" style={{ fontSize: '0.75rem', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{t(ch.desc)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            </>}
            {/* PRO CHALLENGES (1.9.14): a rule over any club, picked next */}
            <div className="wizard-hint" style={{ marginTop: 10 }}>{t('pro.sectionTitle')}<span className="pro-badge">PRO</span></div>
            <div style={{ padding: '0 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 6 }} data-pro-challenges>
              {PRO_CHALLENGE_IDS.map(id => (
                <button key={id} type="button" className={`card challenge-card pro-card${proId === id ? ' sel' : ''}`} style={{ margin: 0 }} data-pro={id}
                  aria-pressed={proId === id} disabled={buying} aria-busy={buying} onClick={() => { void pickPro(id) }}>
                  <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <b style={{ display: 'block', fontFamily: 'var(--serif)', fontSize: '0.875rem', color: 'var(--text-primary)' }}>{t(`pro.${id}`)}{!isPro && <span className="pro-badge">PRO</span>}</b>
                    <span className="meta" style={{ display: 'block', fontSize: '0.75rem' }}>{t(`pro.${id}Desc`, { n: PRO_SEASONS[id] })}</span>
                  </span>
                </button>
              ))}
            </div>
            {proMsg && <div className="meta" style={{ padding: '6px 16px' }}>{proMsg}</div>}
            {proId && <div className="meta" style={{ padding: '6px 16px', fontWeight: 700 }} data-pro-picked>{t('pro.pickClub', { title: t(`pro.${proId}`) })}</div>}
          </>
        )}

        {step === 1 && league && (
          <>
            {/* No hint line here. The breadcrumb above already reads
                PREMIERSHIP > CLUB, so the sentence was 38px of a content area
                that is only about 160px tall once the browser's own toolbar and
                the action bar have taken their share - which is what clipped the
                second row of clubs and made the step look broken. */}
            {/* the badges and the club's card sit side by side in landscape:
                stacked, picking a club pushed its own detail below the fold */}
            {/* The split only exists once there is something to put in the other
                half. Before that it reserved the right-hand column anyway, so the
                badges were crushed into four columns down the left with half the
                screen blank - which is why a ten-club league needed a scroll and
                why "Northampton" came out as "Northamp...". */}
            <div className={club ? 'wiz-split' : ''}>
            <div className={`tile-grid club-tiles${club ? '' : ' wide'}`}>
              {[...league.clubs].sort((a, b) => b.rep - a.rep).map(c => (
                <button key={c.id} className={`tile club-tile${clubId === c.id ? ' sel' : ''}`}
                  style={{ '--c1': c.colors[0], '--c2': c.colors[1] } as React.CSSProperties}
                  onClick={() => { setClubId(c.id); if (c.id !== challenge?.clubId) setChallengeId(null) }}>
                  <Crest club={c} size={34} mr={0} />
                  <b>{c.short}</b>
                </button>
              ))}
            </div>
            {club && (
              <div className="card detail-panel">
                <div className="club-banner" style={{ background: club.colors[0], color: 'var(--prop-ink)' }}>
                  <Crest club={club} size={22} mr={8} />
                  <span style={{ flex: 1 }}>{club.name}</span>
                  <Jersey club={club} size={46} />
                </div>
                <div className="fact-grid">
                  <div><label>{t('wizard.reputation')}</label><ClubStars rep={club.rep} /></div>
                  <div><label>{t('wizard.finances')}</label><span style={{ color: finances(club.budget)[1], fontWeight: 700 }}>{t(finances(club.budget)[0])}</span></div>
                  <div><label>{t('wizard.starPlayer')}</label><span>{starPlayer?.name}</span></div>
                  <div><label>{t('wizard.stadium')}</label><span>{club.stadium} · {club.capacity.toLocaleString(localeTag())}</span></div>
                  <div><label>{t('wizard.mediaVerdict')}</label><span>{mediaVerdict(club, league ?? defs.find(d => d.clubs.some(c => c.id === club.id))!)}</span></div>
                  <div><label>{t('wizard.transferBudget')}</label><span>{fmtMoney(club.budget)}</span></div>
                  <div><label>{t('wizard.squadValue')}</label><span>{fmtMoney(squad.reduce((s, p) => s + playerValue(p.q, p.age, p.q), 0))}</span></div>
                  <div><label>{t('wizard.squadSize')}</label><span>{squad.length}</span></div>
                </div>
              </div>
            )}
            </div>
          </>
        )}

        {step === 2 && club && (
          <>
            <div className="wizard-hint">{t('wizard.profileAt', { club: club.name })}</div>
            {challenge && (
              <div className="card" style={{ ...acc('var(--gold)') }}>
                <h3 style={{ fontSize: '1rem' }}>{t('wizard.challengeAccepted', { title: t(challenge.title) })}</h3>
                <div className="meta">{t(challenge.desc)}</div>
              </div>
            )}
            {proId && (
              <div className="card" style={{ ...acc('var(--gold)') }} data-pro-banner>
                <h3 style={{ fontSize: '1rem' }}>{t('wizard.challengeAccepted', { title: t(`pro.${proId}`) })}<span className="pro-badge">PRO</span></h3>
                <div className="meta">{t(`pro.${proId}Desc`, { n: PRO_SEASONS[proId] })}</div>
              </div>
            )}
            {/* the name field and the philosophy tiles were one 385px card, so
                the tiles at the bottom of it sat below the fold on a phone */}
            <div className="wiz-split narrow-left">
            <div className="card">
              <label className="fact-label" htmlFor="mgr-name">{t('wizard.yourName')}</label>
              <input id="mgr-name" className="inline-input" placeholder={t('wizard.namePlaceholder')}
                autoCapitalize="words" autoComplete="off" maxLength={MANAGER_NAME_MAX}
                // the keyboard capitalises while typing; the name is put right
                // when the field loses focus and again when the career starts
                // (nameCase.ts: rewriting the value on every keystroke kept a
                // Samsung keyboard on shift, so names came out in capitals)
                value={name} onChange={e => setName(e.target.value)}
                onBlur={() => setName(n => normaliseName(n))}
                onFocus={e => {
                  // keep the field visible above the software keyboard
                  const el = e.target
                  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250)
                }} />
              {/* asked here, once, since 2.0.0: it was a card on Home */}
              <label className="fact-label" style={{ marginTop: 10, display: 'block' }}>{t('settings.pronoun')}</label>
              <div className="meta">{t('home.pronounLine')}</div>
              <div className="btn-row" style={{ marginTop: 8 }} role="group" aria-label={t('settings.pronoun')}>
                {(['m', 'w'] as const).map(g => (
                  <button key={g} type="button" className={`btn ghost pronoun-btn${mgr === g ? ' sel' : ''}`} style={{ flex: 1 }}
                    aria-pressed={mgr === g} onClick={() => setMgr(g)}>
                    {t(g === 'w' ? 'settings.pronounShe' : 'settings.pronounHe')}
                  </button>
                ))}
              </div>
              <label className="fact-label" style={{ marginTop: 10, display: 'block' }}>{t('wizard.club')}</label>
              <div className="meta">{club.name} · {compLabel(league?.name)}</div>
            </div>
            <div className="card">
              <label className="fact-label">{t('wizard.philosophy')}</label>
              <div className="speech-grid" style={{ padding: '6px 0 0' }}>
                {COACHING_STYLES.map(s => (
                  <button key={s.id} className={`speech-tile${styleId === s.id ? ' sel' : ''}`}
                    onClick={() => setStyleId(s.id)}>
                    <b>{t(s.name)}</b>
                    <span className="d">{t(s.desc)}</span>
                  </button>
                ))}
              </div>
            </div>
            </div>
          </>
        )}

        {step === 3 && club && league && (
          <>
            <div className="wizard-hint">{t('wizard.allSet')}</div>
            {savesFailed && <SavesUnread onRetry={() => void refresh()} />}
            {saves != null && (freeSlot ? (
              <div className="meta muted" style={{ margin: '0 0 8px' }}>{t('wizard.savesTo', { slot: slotName(freeSlot) })}</div>
            ) : (
              <div className="card">
                <label className="fact-label">{t(limited ? 'wizard.slotsFreeFull' : 'wizard.slotsFull')}</label>
                <div className="meta" style={{ marginBottom: 6 }}>{t(limited ? 'wizard.slotsFreeBlurb' : 'wizard.slotsFullBlurb')}</div>
                <div className="speech-grid" style={{ padding: 0 }}>
                  {pickSlots.map(sl => {
                    const sv = saves.find(x => x.slot === sl)
                    const locked = slotLocked(sl, saves)
                    return (
                      <button key={sl} className={`speech-tile${pickSlot === sl ? ' sel' : ''}${locked ? ' slot-pro' : ''}`} disabled={!sv && !locked}
                        data-locked={locked || undefined} onClick={() => locked ? setProGate(true) : setPickSlot(sl)}>
                        <b>{slotName(sl)}</b>
                        {sv && <span className="d">{sv.managerName} · {sv.club} · {seasonLabel(sv.season)}</span>}
                        {locked && <span className="d">{t('store.removeAds')}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="card detail-panel">
              <div className="club-banner" style={{ background: club.colors[0], color: 'var(--prop-ink)' }}>
                <Crest club={club} size={22} mr={8} />{club.name}
              </div>
              <div className="fact-grid">
                <div><label>{t('wizard.manager')}</label><span>{cleanName(name)}</span></div>
                <div><label>{t('wizard.competition')}</label><span>{compLabel(league.name)}</span></div>
                <div><label>{t('wizard.philosophyShort')}</label><span>{t(COACHING_STYLES.find(s => s.id === styleId)?.name ?? '')}</span></div>
                <div><label>{t('wizard.season')}</label><span>{seasonLabel(0)}</span></div>
                {challenge && <div><label>{t('wizard.challenge')}</label><span>{t(challenge.title)}</span></div>}
                {proId && <div><label>{t('wizard.challenge')}</label><span>{t(`pro.${proId}`)}</span></div>}
                <div><label>{t('wizard.objective')}</label><span data-wizard-aim={aimK ?? ''}>{aimK ? (() => { const s = t(aimK); return s.charAt(0).toLocaleUpperCase(localeTag()) + s.slice(1) })() : '…'}</span></div>
              </div>
            </div>
            <div className="card">
              <label className="fact-label">{t('wizard.yourDream')}</label>
              <div className="meta" style={{ marginBottom: 2 }}>
                {t('wizard.dreamBlurb')}
              </div>
              <div className="speech-grid" style={{ padding: '6px 0 0' }}>
                {dreams.map(d => (
                  <button key={d.id} className={`speech-tile${ambitions.includes(d.id) ? ' sel' : ''}`}
                    onClick={() => toggleDream(d.id)}>
                    <b>{dreamTitle(d, dreamCtx!)}</b>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </main>

      <div className="action-bar wiz-bar">
        {needed && <div className="wiz-need">{needed}</div>}
        <button className="btn ghost" onClick={prev}>{step === 0 ? t('wizard.mainMenu') : t('wizard.back')}</button>
        <button className="btn gold" style={{ flex: 1.6, fontSize: '1rem' }} disabled={!canNext} onClick={next}
          title={needed ?? undefined}>
          {step === 3 ? t('wizard.startCareer') : t('wizard.confirm')}
        </button>
      </div>
      {proGate && <ProSlotSheet onClose={() => setProGate(false)} />}
      {askOver && targetSlot && (() => {
        const meta = (saves ?? []).find(sv => sv.slot === targetSlot)
        return meta ? <OverwriteConfirm slot={targetSlot} meta={meta} onNo={() => setAskOver(false)} onYes={next} /> : null
      })()}
    </>
  )
}

