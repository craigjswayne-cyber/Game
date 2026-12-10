import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { type GameState, type Player } from '../game/model'
import { Flag } from './flags'
import { t } from '../game/i18n'
import { condBand } from '../game/condition'
import { Glyph } from './glyphs'
import { surname } from '../game/surname'
import { rewardedCapped, showRewarded, type RewardedPlace } from '../game/monetise'
// the store, for ClubLink's one job: opening a club. store.ts imports nothing
// from ui/, so this direction is the only one and there is no cycle.
import { useStore } from '../store'


/**
 * ---- FWDS & BCKS, THE STUDIO (1.8.0) ----
 *
 * The company behind the game, from the owner's artwork: a black rounded
 * square with a white keyline, FWDS over BCKS with an ampersand between two
 * rules. Drawn in markup rather than shipped as an image so it is sharp at
 * every size and weighs nothing. The label is for screen readers; the letters
 * themselves are decoration.
 */
export function StudioMark({ size = 44 }: { size?: number }) {
  return (
    <span className="studio-mark" role="img" aria-label="FWDS & BCKS" style={{ '--sm': `${size}px` } as CSSProperties}>
      <b aria-hidden>FWDS</b>
      <i aria-hidden><span />&amp;<span /></i>
      <b aria-hidden>BCKS</b>
    </span>
  )
}

/**
 * ---- AN ON/OFF SWITCH (1.8.0) ----
 *
 * Owner, with FM26's match settings on screen: "I like the toggle on/off
 * option". A real switch rather than a button whose label flips, so the state
 * reads at a glance and the tap target is the whole row. role="switch" with
 * aria-checked is what a screen reader expects of one.
 */
export function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`toggle-row${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {sub && <span className="toggle-sub">{sub}</span>}
      </span>
      <span className="toggle" aria-hidden><i /></span>
    </button>
  )
}

/**
 * ---- THE PHASE RUGBY BALL ----
 *
 * The mark is the ball, tilted, white leather with a heavy keyline, sitting inside
 * a pale ring on the brand blue. It replaced a shield with goalposts and initials
 * on it, which was three ideas fighting for 64 pixels and unreadable at rail size.
 *
 * It was crimson and gold for one afternoon, matching the artwork it came from,
 * until the user asked for blue, white and grey back. The SHAPE is the logo; the
 * colours belong to the palette, and a crimson roundel on a navy masthead is two
 * brands arguing.
 *
 * Drawn rather than shipped as an image, for two reasons that both matter on a
 * phone: it is a few hundred bytes inside the bundle instead of a request, and it
 * stays sharp at every size from the 20px masthead to the 512px install icon.
 *
 * The two hooks inside the ball are the light catching the leather, not seams.
 * They are what makes it read as a ball at 20px, where actual lacing turns to mud.
 */
export function BrandMark({ size = 64, inverse = false }: { size?: number; inverse?: boolean }) {
  // THE BADGE WEARS THE SKIN (owner, v1.5.4: "can we make it so the background
  // behind the rugby ball on the front page changes colour with the skins?").
  // It was painted from the green ramp, which is one palette written once and
  // never redefined per skin - so a manager in Tactical Midnight or on tour got
  // a cyan or red title screen with a green disc sitting in the middle of it.
  // --primary is the skin's own accent and --on-primary is the colour that
  // reads on top of it, both of which every skin in tokens.css defines, so the
  // badge now changes with the paint and the keyline stays legible on it.
  const disc = inverse ? 'var(--primary-pressed)' : 'var(--primary)'
  const ring = 'var(--prop-white)'
  const line = 'var(--on-primary)'
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden style={{ flexShrink: 0 }}>
      <circle cx="32" cy="32" r="32" fill={disc} />
      <circle cx="32" cy="32" r="26" fill="none" stroke={ring} strokeWidth="3.4" />
      {/* the ball: an ellipse rotated off the horizontal, keylined in deep navy */}
      <g transform="rotate(-32 32 32)">
        <ellipse cx="32" cy="32" rx="16.2" ry="22.6" fill={line} />
        <ellipse cx="32" cy="32" rx="13.6" ry="20.0" fill="var(--prop-white)" />
        {/* the light on the leather: one hook top-left, one bottom-right */}
        <path d="M31.4 12.4 C24.4 18.6 22.0 25.8 22.6 33.6 C24.4 26.6 26.4 20.4 33.2 13.8 Z" fill={line} />
        <path d="M32.6 51.6 C39.6 45.4 42.0 38.2 41.4 30.4 C39.6 37.4 37.6 43.6 30.8 50.2 Z" fill={line} />
      </g>
    </svg>
  )
}

/**
 * ---- A STORY, IN PARAGRAPHS ----
 *
 * User: "news graphics seem so messy, tidy them up. use paragraphs."
 *
 * Splitting on newlines is not enough, because most stories do not have any. The
 * engine writes them as one block and lets them wrap, so a five-name scouting
 * round-up arrives as eight unbroken lines. Rendering that as a single <p> is
 * honest to the source and unreadable on a phone.
 *
 * So: honour the newlines where they exist, and where a block is long, break it at
 * sentence ends into paragraphs of a few sentences each. Splitting on ". " before a
 * capital keeps initials and abbreviations together, and the grouping means a
 * two-sentence story is left alone rather than being chopped into stubs.
 *
 * This is presentation only. It reads the body and never rewrites it: every
 * character of the original survives, in order.
 */
export function paragraphs(body: string): string[] {
  const blocks = (body ?? '').split('\n').map(t => t.trim()).filter(Boolean)
  const out: string[] = []
  for (const block of blocks) {
    if (block.length <= 220) { out.push(block); continue }
    // sentence ends: . ! or ? then a space then something that starts a sentence
    const parts = block.split(/(?<=[.!?])\s+(?=[A-Z0-9"'\u00c0-\u017f])/)
    let buf = ''
    // never break inside a quotation: an agent's two sentences are one voice,
    // and splitting them left a dangling opening mark on one paragraph and the
    // closing mark on the next (1.8.4 Phase 7)
    const open = (s: string) => ((s.match(/"/g) ?? []).length % 2 === 1)
      || (s.match(/[«“]/g) ?? []).length > (s.match(/[»”]/g) ?? []).length
    for (const part of parts) {
      buf = buf ? `${buf} ${part}` : part
      if (buf.length >= 150 && !open(buf)) { out.push(buf); buf = '' }
    }
    if (buf) {
      // a short tail joins the paragraph before it rather than sitting alone
      if (out.length && buf.length < 60) out[out.length - 1] += ` ${buf}`
      else out.push(buf)
    }
  }
  return out.length ? out : ['']
}

/**
 * A section heading, with an optional right-hand slot for the one action that
 * belongs to the section.
 *
 * The slot exists because a lone button on its own row costs 36px of a 390px
 * screen for a single word. Auto-Pick Best XV belongs to the Starting XV, so
 * it sits on the Starting XV's heading.
 */
export function SectionTitle({ children, sub, right, help }: { children: ReactNode; sub?: string; right?: ReactNode; help?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="section-title">
      <span>{children}{help && <HelpButton open={open} onToggle={() => setOpen(o => !o)} />}</span>
      {sub && <span className="sub">{sub}</span>}
      {right && <span className="sect-act">{right}</span>}
      {help && open && <span className="help-text">{help}</span>}
    </div>
  )
}

/**
 * HOW TO, ON ASK (1.9.2, owner: "show once then move hints to a question
 * mark"). Instructions that used to sit permanently under a heading or a
 * panel ("tap a player, tap another to swap") live behind a small "?" now:
 * a manager who knows the screen sees the screen, and one who does not taps.
 */
export function HelpButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`help-q${open ? ' on' : ''}`} aria-expanded={open}
      aria-label={t('common.howThisWorks')} onClick={e => { e.stopPropagation(); onToggle() }}><HelpGlyph /></button>
  )
}

/**
 * THE "?" ITSELF, DRAWN (Craig, 10 Dec: "the ? is not perfectly central in the
 * circle [...] It should be perfectly positioned"). A typed "?" sits where the
 * font's ascender and baseline put it, which is a pixel or so off the middle
 * of the circle and different again in each fallback face. This is Barlow
 * Bold's own question mark as a shape, in a square whose middle is the middle
 * of the glyph's ink (x 28 to 492, y -2 to 710 in the font's units, so the
 * centre is 260, 354), and the square fills the circle: the mark is in the
 * middle at any size, in any language. scripts/helpcentre.mjs measures it.
 */
function HelpGlyph() {
  return (
    <svg className="help-g" viewBox="-470 -1084 1460 1460" aria-hidden="true" focusable="false">
      <path transform="scale(1 -1)" fill="currentColor" d={HELP_Q} />
    </svg>
  )
}
const HELP_Q = 'M173 234V266Q173 316 198.5 346.5Q224 377 272 411Q311 438 330 459Q349 480 349 510Q349 542 325 561.5Q301 581 262 581Q220 581 194.5 560Q169 539 169 506V490Q169 479 157 479L40 484Q35 484 31.5 487.5Q28 491 28 496V506Q28 566 58 612.5Q88 659 141.5 684.5Q195 710 265 710Q333 710 384.5 685.5Q436 661 464 617Q492 573 492 515Q492 471 476.5 439.5Q461 408 439 388Q417 368 383 344Q347 319 330 301Q313 283 313 257V234Q313 229 309.5 225.5Q306 222 301 222H185Q180 222 176.5 225.5Q173 229 173 234ZM160 77Q160 111 182 133Q204 155 239 155Q274 155 295.5 133.5Q317 112 317 77Q317 43 295 20.5Q273 -2 239 -2Q205 -2 182.5 20.5Q160 43 160 77Z'

/** A "?" with its instruction underneath when opened, for anywhere that is not a heading. */
export function HelpTip({ text, className }: { text: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`help-tip${className ? ` ${className}` : ''}`}>
      <HelpButton open={open} onToggle={() => setOpen(o => !o)} />
      {open && <span className="help-text">{text}</span>}
    </div>
  )
}

/**
 * A control block that stays put while a long list scrolls underneath it.
 *
 * The squad runs to nearly five screenfuls, so the view tabs and the filter
 * chips were three flicks away from whoever you were looking at: to switch to
 * the Stats columns you scrolled back to the top, and to come back you
 * scrolled down again. The chips wrap on a narrow phone, so the block's height
 * cannot be a constant - it publishes itself as --stickyh, which the table's
 * own sticky column header sits directly beneath.
 */
export function StickyControls({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const publish = () => root.style.setProperty('--stickyh', `${el.offsetHeight}px`)
    publish()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => { ro.disconnect(); root.style.removeProperty('--stickyh') }
  }, [])
  return <div className="sticky-controls" ref={ref}>{children}</div>
}

const FORWARD = new Set(['LP', 'HK', 'TP', 'LK', 'FL', 'N8'])

export function PosBadge({ pos }: { pos: string }) {
  return <span className={`pos-badge${FORWARD.has(pos) ? '' : ' back'}`}>{pos}</span>
}

/** THE FORM TREND (1.8.2, game/formtraits.ts formTrend): rising, steady or
 *  falling over his last ten marks. Owner: "put a green up arrow / red arrow
 *  to the left of their rating", so the arrow sits OUTSIDE the pill, on its
 *  left, green for rising and red for falling. Steady or no trend (under four
 *  marks) draws nothing, but the slot is still reserved whenever a trend is
 *  asked for, so every pill in a column starts at the same x. */
/** Condition as a colour: fit, carrying it, or tired (85 and 68, the Squad
 *  fitness ring's own bands, so a man reads the same colour on every list).
 *  The figure beside it always carries the number; the colour only agrees. */
export function condColour(v: number): string {
  const band = condBand(v)
  return band === 'fit' ? 'var(--text-positive)' : band === 'knock' ? 'var(--gold)' : 'var(--danger)'
}

/** A condition figure in its colour (owner, 1.9.4: the Selection list's %
 *  was plain text, so a tired starter did not stand out among fifteen). */
export function CondPct({ v }: { v: number }) {
  return <span className="cond-pct" style={{ color: condColour(v) }}>{Math.round(v)}%</span>
}

export function FormPill({ v, trend }: { v: number; trend?: 'up' | 'flat' | 'down' | null }) {
  const bg = v >= 7.5 ? 'var(--text-positive)' : v >= 6 ? 'var(--primary-pressed)' : v >= 4.5 ? 'var(--border-strong)' : 'var(--text-negative)'
  // each band's own ink, so the figure clears 4.5:1 on its fill in every
  // palette (white on the night greens was 2.3 to 4.3:1); the grey band keeps
  // the stylesheet's ink, which the day theme darkens
  const ink = v >= 7.5 ? 'var(--on-positive)' : v >= 6 ? 'var(--on-primary-pressed)' : v >= 4.5 ? undefined : 'var(--on-danger)'
  // the grey band is marked so the day theme can ink it dark: white on its
  // light grey was under 2:1 (UI QA, 1.8.0)
  const mid = v < 6 && v >= 4.5
  const label = trend ? t(trend === 'up' ? 'common.formRising' : trend === 'down' ? 'common.formFalling' : 'common.formSteady') : undefined
  const pill = (
    <span className={`form-pill${mid ? ' mid' : ''}`} style={{ background: bg, color: ink }} title={label} aria-label={label ? `${v.toFixed(1)}, ${label}` : undefined}>
      {v.toFixed(1)}
    </span>
  )
  if (trend === undefined) return pill
  return (
    <span className="form-trend">
      <span className={`ft-arrow${trend === 'up' || trend === 'down' ? ` ${trend}` : ''}`} aria-hidden>
        {trend === 'up' && <svg viewBox="0 0 8 10" width="8" height="10"><path d="M4 1L7.5 6H5v3H3V6H.5z" fill="currentColor" /></svg>}
        {trend === 'down' && <svg viewBox="0 0 8 10" width="8" height="10"><path d="M4 9L7.5 4H5V1H3v3H.5z" fill="currentColor" /></svg>}
      </span>
      {pill}
    </span>
  )
}

export function Nat({ code }: { code: string }) {
  return <Flag code={code} />
}

/** A player's overall ability as a number out of 99 (owner, 18 Oct 2026:
 *  "lets update them to number out of 99"). It was five stars in half steps,
 *  which read like a review site and threw away most of the scale: ability
 *  runs from about 32 to 96 across the world, and the stars showed eleven
 *  values. The number is the ability itself, clamped to 1-99, banded by
 *  colour so a list still scans at a glance: 85+ gold (the best in the game),
 *  75+ green (international class), 60+ plain, below that muted. The name is
 *  kept so every screen that showed stars shows this. */
export function Stars({ ca }: { ca: number | null }) {
  // null: another club's man nobody has scouted yet (scoutknow.ts CA_KNOW)
  if (ca == null) return <span className="ovr ovr-low" title={t('player.unscoutedAbility')}>?</span>
  const n = Math.max(1, Math.min(99, Math.round(ca)))
  const tone = n >= 85 ? 'elite' : n >= 75 ? 'good' : n >= 60 ? 'mid' : 'low'
  return <span className={`ovr ovr-${tone}`}>{n}</span>
}

/**
 * Club reputation, in stars, over the range the world actually uses.
 *
 * The old form was `Math.round(rep / 20)` with a floor of one, and it was
 * measured before this replaced it: the world's clubs run from 38 (Esher) to
 * 93 (Toulouse), and that formula rendered the whole of it as FOUR values.
 * Every National One club read a flat two stars, every Pacific club a flat
 * four, and Esher against Newcastle - a hammering by any honest reckoning -
 * came out two against three. The owner put it plainly: "Esher on 2 stars
 * against Newcastle doesn't sound too much but they would get hammered."
 *
 * So the real span is mapped onto ten half-star steps instead of four whole
 * ones. Esher shows half a star and Newcastle two and a half; Leicester four,
 * Toulouse five. The numbers underneath are untouched - rep drives budgets,
 * transfer willingness and the AI's whole economy, and the fault was never in
 * the data, only in a display that threw five sixths of it away.
 */
const REP_FLOOR = 36
const REP_CEIL = 94

function clubStars(rep: number): number {
  const n = Math.round(((rep - REP_FLOOR) / (REP_CEIL - REP_FLOOR)) * 10) / 2
  return Math.max(0.5, Math.min(5, n))
}

export function ClubStars({ rep, size = 12 }: { rep: number; size?: number }) {
  const n = clubStars(rep)
  const full = Math.floor(n)
  const half = n - full >= 0.5
  // the same fixed-width cells as Stars above, and for the same reason: a
  // half glyph is narrower than a star and a column of them wanders
  return (
    <span title={`${n} / 5`} style={{ color: 'var(--gold)', fontSize: size }}>
      {Array.from({ length: 5 }, (_, i) => {
        const lit = i < full
        const isHalf = i === full && half
        // a half is the next star half lit, not a "½" glyph in the middle of
        // the row (QA, 6 Dec 2026: 1.5 read as "★½★★★")
        if (isHalf) return (
          <span key={i} style={{ display: 'inline-block', width: '1em', textAlign: 'center', position: 'relative', color: 'var(--text-muted)' }}>
            ★
            <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: '50%', overflow: 'hidden', color: 'var(--gold)', textAlign: 'left' }}>
              <span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>★</span>
            </span>
          </span>
        )
        return (
          <span key={i} style={{ display: 'inline-block', width: '1em', textAlign: 'center',
            color: lit ? undefined : 'var(--text-muted)' }}>
            ★
          </span>
        )
      })}
    </span>
  )
}

/** THE LITTLE RED SYMBOL (owner, 1.9.16: "they should have an injured symbol
 *  next to their name when selecting squads so you know ... a little red
 *  symbol"). A red medical cross, with the weeks out beside it when asked.
 *  Colour is never the only signal: the cross is a shape and it is labelled. */
export function InjuryMark({ p, week, weeks = true }: { p: Player; week: number; weeks?: boolean }) {
  if (!p.injury) return null
  const n = Math.max(1, p.injury.until - week)
  return (
    <span data-injury-mark title={t('common.injTag', { n })} aria-label={t('common.injTag', { n })}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 6, color: 'var(--text-negative)', fontWeight: 700, fontSize: '0.6875rem', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden focusable="false">
        <rect x="0" y="0" width="12" height="12" rx="3" fill="var(--danger)" />
        <path d="M6 2.6v6.8M2.6 6h6.8" stroke="var(--on-danger)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {weeks && <span aria-hidden>{t('common.injTag', { n })}</span>}
    </span>
  )
}

export function availabilityTag(p: Player, week: number): { txt: string; color: string } | null {
  if (p.injury) return { txt: t('common.injTag', { n: Math.max(1, p.injury.until - week) }), color: 'var(--text-negative)' }
  if (p.bans > 0) return { txt: t('common.banTag', { n: p.bans }), color: 'var(--text-negative)' }
  if (p.natSquad) return { txt: t('common.intlTag'), color: 'var(--gold)' }
  if ((p.rust ?? 0) > 0) return { txt: t('medical.rusty', { n: p.rust ?? 0 }), color: 'var(--gold)' }
  // A man here on loan is not unavailable, and since 1.8.9 the tables say so
  // by colouring his NAME (LoanName below) rather than with a LOAN word after
  // it (owner: "Messy names over two lines. If loan make their name a
  // different colour").
  return null
}

/** A player's name, in the loan colour when he is here on loan (1.8.9). The
 *  colour is a token (--loan) set for every theme and skin; the status stays
 *  in the text for a screen reader. `className` lets a table make it the one
 *  part of the row that gives way to an ellipsis. */
export function LoanName({ p, className = '', style, short = false }: { p: Player; className?: string; style?: CSSProperties; short?: boolean }) {
  const loan = !!p.loanFrom
  return (
    <span className={`${className}${loan ? ' nm-loan' : ''}`.trim() || undefined} style={style} title={short ? p.name : undefined}>
      {short ? shortName(p.name) : p.name}{loan && <span className="sr-only"> ({t('common.onLoanSr')})</span>}
    </span>
  )
}

/** "Charlie Ewels" as "C. Ewels", "Jack van Poortvliet" as "J. van
 *  Poortvliet": the initial and the whole surname (surname.ts), for a table
 *  too narrow for the full name (QA, 6 Dec 2026: at 384px the squad read
 *  "Charlie Ew..." and "Sam Unde..."). A single name stays whole. */
export function shortName(name: string): string {
  const parts = (name ?? '').trim().split(/\s+/)
  return parts.length < 2 ? name : `${parts[0][0]}. ${surname(name)}`
}

/** The one line under a table that explains the loan colour, shown only when
 *  a loan man is in it. Worded without naming the colour, because a skin
 *  changes it; the swatch shows it. */
export function LoanKey({ show }: { show: boolean }) {
  if (!show) return null
  return <div className="loan-key"><span className="loan-swatch" aria-hidden="true" />{t('common.loanKey')}</div>
}

/** A small icon beside a name that carries meaning (injured, on the list,
 *  the scout's focus): the job an emoji used to do, drawn as a glyph at the
 *  text's own size in a token colour (owner, 27 Sep 2026: "icons instead of
 *  emojis"). The title is the word for a reader who cannot see the icon. */
export function Mark({ name, color, title }: { name: string; color?: string; title?: string }) {
  return <span className="mark" style={color ? { color } : undefined} title={title} aria-label={title}><Glyph name={name} /></span>
}

export function AvailTag({ p, g }: { p: Player; g: GameState }) {
  // `tag`, not `t`: t() is the translator
  const tag = availabilityTag(p, g.week)
  if (!tag) return null
  return <span style={{ color: tag.color, fontWeight: 700, fontSize: '0.6875rem' }}>{tag.txt}</span>
}



import { Crest } from './crest'
export { Crest }

/** Crest by team id - clubs get shields, nations fall back to flags. */
export function CrestT({ g, teamId, size = 16, mr }: { g: GameState; teamId: string; size?: number; mr?: number }) {
  const c = g.clubs[teamId]
  if (!c) return <span style={{ marginRight: mr ?? 5 }}><Flag code={teamId} size={Math.round(size * 0.7)} /></span>
  return <Crest club={c} size={size} mr={mr} />
}

/**
 * A CLUB'S NAME, AND A WAY IN (owner, v1.1.17: "any time a clubs name is
 * featured anywhere in the game (outside of game time) you should be able to
 * click it and be taken through to their squad").
 *
 * Club names are printed all over this game - league tables, fixtures, the
 * market, the rankings, a player's profile - and every one of them was a dead
 * end. The screen to answer "who have they got?" already exists and already
 * takes any club id; nothing was pointing at it.
 *
 * Rendered as a span rather than a <button> on purpose: these sit inside table
 * cells and sentences that are already tappable rows, and nesting a button in a
 * row that navigates elsewhere is how you get two destinations under one thumb.
 * The tap is stopped from bubbling so the row's own job is not stolen either.
 *
 * OUTSIDE OF GAME TIME is his rule, and it is the right one: nothing on the
 * live match screen links anywhere, because a tap during eighty minutes should
 * never take you off the pitch.
 */
export function ClubLink({ g, clubId, children }: {
  g: GameState; clubId: string | null | undefined; children?: React.ReactNode
}) {
  const go = useStore(s => s.go)
  const club = clubId ? g.clubs[clubId] : null
  const label = children ?? club?.short ?? ''
  if (!club) return <>{label}</>
  return (
    <span className="club-jump" role="link" tabIndex={0}
      onClick={e => { e.stopPropagation(); go('club', club.id) }}
      onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); go('club', club.id) } }}>
      {label}
    </span>
  )
}



/**
 * A BUTTON THAT ASKS ONCE (owner, v1.2.7: "no confirmation on irreversible
 * moves - accepting a bid, loaning out and transfer-listing all happen on one
 * tap"). Resign and ending a sponsor deal already worked this way, each with
 * its own pair of useState flags; this is that pattern as one component so the
 * five new sites do not grow five more copies.
 *
 * First tap arms it: the label changes to the confirm wording and the colour
 * to danger. Second tap fires. Four seconds without the second tap, or a tap
 * anywhere else on the page, and it stands down on its own - so a thumb that
 * slipped is never left holding a live "Confirm" three screens later.
 */
export function TwoStep({ label, confirm, onConfirm, className = 'btn', style, disabled, title }: {
  label: ReactNode; confirm: ReactNode; onConfirm: () => void
  className?: string; style?: React.CSSProperties; disabled?: boolean; title?: string
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const off = () => setArmed(false)
    const timer = setTimeout(off, 4000)
    // the next tap ANYWHERE that is not this button stands it down; the
    // listener is added on the next tick so the arming tap itself does not
    // count as that tap
    const tick = setTimeout(() => document.addEventListener('pointerdown', off, { once: true }), 0)
    return () => { clearTimeout(timer); clearTimeout(tick); document.removeEventListener('pointerdown', off) }
  }, [armed])
  return (
    <button
      className={armed ? `${className.replace(/\b(ghost|gold)\b/g, '').trim()} danger armed` : className}
      style={style} disabled={disabled} title={title}
      aria-pressed={armed}
      onPointerDown={e => { if (armed) e.stopPropagation() }}
      onClick={e => { e.stopPropagation(); if (armed) { setArmed(false); onConfirm() } else setArmed(true) }}
    >{armed ? confirm : label}</button>
  )
}

/**
 * ---- A BUTTON THAT SAYS IT IS WORKING ----
 *
 * Four screens offer a rewarded spot, and all four used to fire showRewarded()
 * straight off the tap with nothing on screen until it resolved. Fetching an ad
 * takes a second or three, so the button sat there looking dead, and the player
 * did what anyone does with a dead button: tapped it again. Reported from a live
 * save: "click ask the agency for a file and it doesnt do anything - a couple of
 * repeated taps and it loads an ad."
 *
 * The bridge now keeps a spot loaded (packaging/shell/ads-bridge.js), which
 * fixes the wait. This fixes the rest of it: while the call is in flight the
 * button says so and refuses further taps, so a slow network reads as loading
 * rather than as a broken control - and two taps can never spend two spots.
 *
 * One component rather than the same three lines copied into four screens,
 * because the four had already drifted: two stopped propagation and two did not.
 */
/** What to tell the player when a spot paid nothing: closed early, today's
 *  ten spent (1.9.6: that used to read as a passing shortage), or no advert. */
export function spotNote(out: 'completed' | 'skipped' | 'unavailable'): string {
  return t(out === 'skipped' ? 'till.spotSkipped' : rewardedCapped() ? 'till.spotCapped' : 'till.spotUnavailable')
}

export function RewardedButton({ place, label, onDone, className = 'btn ghost block', style }: {
  place: RewardedPlace
  label: ReactNode
  onDone: (out: 'completed' | 'skipped' | 'unavailable') => void
  className?: string
  style?: CSSProperties
}) {
  const [busy, setBusy] = useState(false)
  // GOLD AND BLACK, EVERYWHERE (owner, 1.8.9, of "Ask the agency": "should
  // be gold and black like the store"). Every rewarded button wears .spot-ad
  // whatever the caller's size class, so they read as one kind of thing. The
  // gold box is the whole signal: the "(Free with ad)" tag came off every label
  // in 1.8.12 (owner: "just leave it distinct with gold box").
  return (
    <button className={`${className} spot-ad`} style={style} disabled={busy}
      onClick={e => {
        e.stopPropagation()
        if (busy) return
        setBusy(true)
        void showRewarded(place).then(out => { setBusy(false); onDone(out) })
      }}>
      {busy ? t('till.spotLoading') : label}
    </button>
  )
}
