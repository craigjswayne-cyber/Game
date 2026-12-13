import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../../store'
import { CHALLENGES, LEAGUE_DEFS, mediaVerdict, challengesFor, resolveSquads, wizardAim, wizardPreview, type WizardPreview } from '../../game/newgame'
import { dreamsFor, dreamTitle, type DreamContext } from '../../game/dream'
import { setAmbitions } from '../../game/ambitions'
import { COACHING_STYLES } from '../../game/tactics'
import type { RawClub } from '../../data/types'
import { ClubStars, Crest } from '../components'
import { fmtMoney, seasonLabel } from '../../game/model'
import { t, localeTag, compLabel } from '../../game/i18n'
import { listSaves, type SaveMeta } from '../../game/save'
import { SUPPORTER_SKU, buyOwnable, proChallengesOpen, saveSlotLimit } from '../../game/monetise'
import { PRO_CHALLENGE_IDS, PRO_SEASONS, startProChallenge, type ProChallengeId } from '../../game/prochallenge'
import { OverwriteConfirm, SLOTS as SAVE_SLOTS, slotName } from './Saves'
import { rowNav } from '../rowNav'
import '../styles/s9-newgame.css'
import { acc } from '../accent'
import { reduceMotion } from '../../world/device'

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

/** one line under a list of competitions: the other game, as a plain link */
export function GameSwitch({ gender, onSwitch }: { gender: 'm' | 'w'; onSwitch: (g: 'm' | 'w') => void }) {
  const other = gender === 'w' ? 'm' : 'w'
  return (
    <button type="button" className={`game-switch new-career-${other}`} data-game={other}
      onClick={() => onSwitch(other)}>
      {t(other === 'w' ? 'wizard.gameWomen' : 'wizard.gameMen')}<span aria-hidden="true"> ›</span>
    </button>
  )
}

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
  const [challengeId, setChallengeId] = useState<string | null>(null)
  // a Pro challenge laid over the club picked next (1.9.14, prochallenge.ts)
  const [proId, setProId] = useState<ProChallengeId | null>(null)
  const [isPro, setIsPro] = useState(() => proChallengesOpen())
  const [proMsg, setProMsg] = useState<string | null>(null)
  const pickPro = async (id: ProChallengeId) => {
    setProMsg(null)
    if (!isPro) {
      const out = await buyOwnable(SUPPORTER_SKU)
      if (out !== 'owned') { setProMsg(t('pro.notBought')); return }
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
  const [saves, setSaves] = useState<SaveMeta[] | null>(null)
  const [pickSlot, setPickSlot] = useState<string | null>(null)
  // a new career that takes a used slot asks first, naming the career it
  // deletes (Craig, 12 Dec night, M3)
  const [askOver, setAskOver] = useState(false)
  useEffect(() => { void listSaves().then(setSaves).catch(() => setSaves([])) }, [])
  const usedSlots = new Set((saves ?? []).map(sv => sv.slot))
  // the free game keeps one career (monetise.saveSlotLimit): at the limit a
  // new career replaces one, it never takes an empty slot
  const limited = saveSlotLimit() < SAVE_SLOTS.length
  // with four slots, an imported career is a fifth key and does not fill one
  // (QA, 6 Dec 2026: "all four in use" with Slot D empty); the free game's one
  // career can be an import, so there it counts
  const atLimit = limited ? (saves ?? []).length >= saveSlotLimit() : SAVE_SLOTS.every(sl => usedSlots.has(sl))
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
  // the board's objective on the summary: the very career about to start,
  // built once on its own seed and challenge (newgame.ts wizardAim)
  // the budget and squad value on the club card, from the same career: built
  // a moment after the tap, so the tile lights at once and the figures follow
  const [preview, setPreview] = useState<(WizardPreview & { id: string }) | null>(null)
  useEffect(() => {
    if (!clubId) return
    const id = setTimeout(() => setPreview({ id: clubId, ...wizardPreview(clubId, seed, challengeId ?? undefined) }), 30)
    return () => clearTimeout(id)
  }, [clubId, seed, challengeId])
  const pv = preview && preview.id === clubId ? preview : null
  // the club's card comes into view when a tile is picked: at 384px it opens
  // below ten tiles with only its header showing (QA, 6 Dec 2026)
  useEffect(() => {
    if (step !== 1 || !clubId) return
    const id = setTimeout(() => document.querySelector('.wiz-split .detail-panel')?.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }), 60)
    return () => clearTimeout(id)
  }, [step, clubId])
  const aimKey = useMemo(() => (step === 3 && clubId ? wizardAim(defs, clubId, seed, challengeId ?? undefined) : ''),
    [step, clubId, defs, seed, challengeId])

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

  const canNext = step === 0 ? leagueIdx != null : step === 1 ? clubId != null : step === 2 ? name.trim().length > 0 : targetSlot != null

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
    : t('wizard.needSlot')

  const next = () => {
    if (step < 3) { if (step === 2) setName(n => capitaliseName(n.trim())); setStep(step + 1); return }
    if (!club || !targetSlot) return
    if (usedSlots.has(targetSlot) && !askOver) { setAskOver(true); return }
    setAskOver(false)
    useStore.getState().setSlot(targetSlot)
    // The origin tiles (18B's "Your Story") were cut at the user's request:
    // "this feature isnt too much of interest". Every career takes the
    // engine's default coach background.
    // The pronoun is not asked here any more (v1.5.3): Settings owns it, and
    // start() takes the device's last answer when nothing is passed.
    start(club.id, name.trim(), challengeId ?? undefined, undefined, undefined, undefined, seed)
    // the Pro challenge goes on before anything else is saved
    if (proId) { const g0 = useStore.getState().game; if (g0) startProChallenge(g0, proId) }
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
            name.trim() ? { label: name.trim(), at: 2 } : null,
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

      <main className="content s9f ng9" style={{ paddingBottom: 150 }}>
        {step === 0 && (
          <>
            {/* WHICH GAME, FIRST (Craig, 12 Dec night, M1: "Men's game / Women's
                game at the top, pick which side you manage, like 1.9.21"). The
                1.9.21 behaviour: two choices above everything, because the
                competitions, the clubs and the challenges all answer to it;
                changing it clears whatever was picked underneath, since a men's
                league index means nothing in the women's list. The
                .new-career-m / .new-career-w names stay for scripts/womensui.mjs. */}
            <div className="game-pick ng9-game" role="radiogroup" aria-label={t('wizard.whichGame')}>
              {(['m', 'w'] as const).map(g => (
                <button key={g} type="button" role="radio" aria-checked={newGender === g} data-game={g}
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
            {/* compact rows, not tiles: every league and challenge on one
                screen with no scrolling (8-batch feedback) */}
            <div className="wizard-hint">{t('wizard.competitions')}</div>
            <div className="ng9-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              {defs.map((d, i) => (
                <button key={d.id} data-league={d.id} className={`club-pick${leagueIdx === i ? ' sel' : ''}`} style={{ margin: 0 }}
                  onClick={() => { setLeagueIdx(i); setClubId(null); setStep(1) }}>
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
            <div className="wizard-hint">{t('wizard.challenges')}</div>
            <div className="ng9-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
              {challenges.map(ch => {
                const chClub = defs.flatMap(d => d.clubs).find(c => c.id === ch.clubId)
                return (
                  <button key={ch.id} className="card challenge-card" style={{ margin: 0 }} onClick={() => pickChallenge(ch.id)}>
                    {chClub && <Crest club={chClub} size={28} mr={10} />}
                    <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                      <b style={{ fontFamily: 'var(--serif)', fontSize: '0.9375rem', color: 'var(--text-primary)' }}>{t(ch.title)}</b>
                      <span className="meta" style={{ fontSize: '0.8125rem', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{t(ch.desc)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            </>}
            {/* PRO CHALLENGES (1.9.14): a rule over any club, picked next */}
            <div className="wizard-hint">{t('pro.sectionTitle')}<span className="pro-badge">PRO</span></div>
            <div className="ng9-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }} data-pro-challenges>
              {PRO_CHALLENGE_IDS.map(id => (
                <button key={id} type="button" className={`card challenge-card pro-card${proId === id ? ' sel' : ''}`} style={{ margin: 0 }} data-pro={id}
                  aria-pressed={proId === id} onClick={() => { void pickPro(id) }}>
                  <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <b style={{ display: 'block', fontFamily: 'var(--serif)', fontSize: '0.9375rem', color: 'var(--text-primary)' }}>{t(`pro.${id}`)}{!isPro && <span className="pro-badge">PRO</span>}</b>
                    <span className="meta" style={{ display: 'block', fontSize: '0.8125rem' }}>{t(`pro.${id}Desc`, { n: PRO_SEASONS[id] })}</span>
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
                  onClick={() => setClubId(c.id)}>
                  <Crest club={c} size={34} mr={0} />
                  <b>{c.short}</b>
                </button>
              ))}
            </div>
            {club && (
              <div className="card detail-panel ng9-club">
                {/* 2.0 stage 9: the crest with its kit disc and the name on the
                    glass, then the club as small facts */}
                <div className="ng9-id">
                  <span className="crest9"><Crest club={club} size={44} mr={0} /></span>
                  <div className="ng9-name"><h3>{club.name}</h3><div className="meta">{club.stadium} · {club.capacity.toLocaleString(localeTag())}</div></div>
                </div>
                {/* the money and the squad are facts in the grid with the
                    rest, not a row of big figures over it (12 Dec, fix 1) */}
                <div className="fact-grid" data-ng-facts>
                  <div><label>{t('wizard.transferBudget')}</label><span style={{ color: 'var(--gold)', fontWeight: 700 }}>{pv ? fmtMoney(pv.budget) : '…'}</span></div>
                  <div><label>{t('wizard.finances')}</label><span style={{ color: finances(pv?.budget ?? club.budget)[1], fontWeight: 700 }}>{pv ? t(finances(pv.budget)[0]) : '…'}</span></div>
                  <div><label>{t('wizard.squadValue')}</label><span>{pv ? fmtMoney(pv.squadValue) : '…'}</span></div>
                  <div><label>{t('wizard.squadSize')}</label><span>{squad.length}</span></div>
                  <div><label>{t('wizard.reputation')}</label><ClubStars rep={club.rep} /></div>
                  <div><label>{t('wizard.starPlayer')}</label><span>{starPlayer?.name}</span></div>
                  <div><label>{t('wizard.mediaVerdict')}</label><span>{mediaVerdict(club, league ?? defs.find(d => d.clubs.some(c => c.id === club.id))!)}</span></div>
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
                <h3 style={{ fontSize: '0.9375rem' }}>{t('wizard.challengeAccepted', { title: t(challenge.title) })}</h3>
                <div className="meta">{t(challenge.desc)}</div>
              </div>
            )}
            {proId && (
              <div className="card" style={{ ...acc('var(--gold)') }} data-pro-banner>
                <h3 style={{ fontSize: '0.9375rem' }}>{t('wizard.challengeAccepted', { title: t(`pro.${proId}`) })}<span className="pro-badge">PRO</span></h3>
                <div className="meta">{t(`pro.${proId}Desc`, { n: PRO_SEASONS[proId] })}</div>
              </div>
            )}
            {/* the name field and the philosophy tiles were one 385px card, so
                the tiles at the bottom of it sat below the fold on a phone */}
            <div className="wiz-split narrow-left">
            <div className="card">
              <label className="fact-label" htmlFor="mgr-name">{t('wizard.yourName')}</label>
              <input id="mgr-name" className="inline-input" placeholder={t('wizard.namePlaceholder')}
                autoCapitalize="words"
                // a name starts with a capital, whatever the keyboard did (owner,
                // 18 Oct 2026): the first letter of each word, the rest as typed,
                // so an inner capital such as McAllister's survives
                maxLength={NAME_MAX}
                value={name} onChange={e => setName(capitaliseFirst(e.target.value))}
                onBlur={() => setName(n => capitaliseName(n))}
                onFocus={e => {
                  // keep the field visible above the software keyboard
                  const el = e.target
                  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250)
                }} />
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
            {saves != null && (freeSlot ? (
              <div className="meta muted" style={{ margin: '0 16px 8px' }}>{t('wizard.savesTo', { slot: slotName(freeSlot) })}</div>
            ) : (
              <div className="card">
                <label className="fact-label">{t(limited ? 'wizard.slotsFreeFull' : 'wizard.slotsFull')}</label>
                <div className="meta" style={{ marginBottom: 6 }}>{t(limited ? 'wizard.slotsFreeBlurb' : 'wizard.slotsFullBlurb')}</div>
                <div className="speech-grid" style={{ padding: 0 }}>
                  {pickSlots.map(sl => {
                    const sv = saves.find(x => x.slot === sl)
                    return (
                      <button key={sl} className={`speech-tile${pickSlot === sl ? ' sel' : ''}`} disabled={!sv} onClick={() => setPickSlot(sl)}>
                        <b>{slotName(sl)}</b>
                        {sv && <span className="d">{sv.managerName} · {sv.club} · {seasonLabel(sv.season)}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="card detail-panel ng9-club">
              <div className="ng9-id">
                <span className="crest9"><Crest club={club} size={44} mr={0} /></span>
                <div className="ng9-name"><h3>{club.name}</h3><div className="meta">{compLabel(league.name)}</div></div>
              </div>
              <div className="fact-grid">
                <div><label>{t('wizard.manager')}</label><span>{name.trim()}</span></div>
                <div><label>{t('wizard.competition')}</label><span>{compLabel(league.name)}</span></div>
                <div><label>{t('wizard.philosophyShort')}</label><span>{t(COACHING_STYLES.find(s => s.id === styleId)?.name ?? '')}</span></div>
                <div><label>{t('wizard.season')}</label><span>{seasonLabel(0)}</span></div>
                {challenge && <div><label>{t('wizard.challenge')}</label><span>{t(challenge.title)}</span></div>}
                {proId && <div><label>{t('wizard.challenge')}</label><span>{t(`pro.${proId}`)}</span></div>}
                <div><label>{t('wizard.objective')}</label><span>{(() => { const s = t(aimKey); return s.charAt(0).toLocaleUpperCase(localeTag()) + s.slice(1) })()}</span></div>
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
        <button className="btn gold" style={{ flex: 1.6, fontSize: '0.9375rem' }} disabled={!canNext} onClick={next}
          title={needed ?? undefined}>
          {step === 3 ? t('wizard.startCareer') : t('wizard.confirm')}
        </button>
      </div>
      {askOver && targetSlot && (() => {
        const meta = (saves ?? []).find(sv => sv.slot === targetSlot)
        return meta ? <OverwriteConfirm slot={targetSlot} meta={meta} onNo={() => setAskOver(false)} onYes={next} /> : null
      })()}
    </>
  )
}

/** The longest manager's name the game takes (QA, 6 Dec 2026: 64 letters
 *  wrapped to three lines on the summary, Profile and Club). */
export const NAME_MAX = 30
/** Words that stay as typed after the first: "van der Merwe", "de Villiers",
 *  "the Third" (QA, 6 Dec 2026). */
const NAME_SMALL = new Set(['van', 'von', 'der', 'den', 'de', 'del', 'della', 'des', 'du', 'di', 'da', 'dos', 'das', 'le', 'la', 'les', 'ten', 'ter', 'the', 'of', 'and', 'y', 'e'])
/** Upper-case the first letter of every word, leaving the rest as typed; a
 *  particle after the first word keeps its small letter. Applied when the
 *  field is left and on Confirm; while typing only the first letter is
 *  raised, so "van" is not turned into "Van" a letter at a time. */
export function capitaliseName(s: string): string {
  let first = true
  return s.replace(/(^|[\s-])([^\s-]+)/gu, (_, sep: string, word: string) => {
    const keep = !first && NAME_SMALL.has(word)
    first = false
    return sep + (keep ? word : word.replace(/^\p{Ll}/u, ch => ch.toLocaleUpperCase(localeTag())))
  })
}
/** While typing: only the very first letter is raised. */
export function capitaliseFirst(s: string): string {
  return s.replace(/^(\s*)(\p{Ll})/u, (_, sp: string, ch: string) => sp + ch.toLocaleUpperCase(localeTag()))
}
