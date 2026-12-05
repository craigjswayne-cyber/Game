// THE CLUB CREST, on its own (2.0): split out of components.tsx so the match
// world can draw it without pulling the whole interface in with it (the store,
// the monetisation module and every screen came along, tripling the bundle).
// components.tsx re-exports it, so every screen still imports it from there.
import { clubCode } from '../game/model'
import { kitPattern, type KitPattern } from '../game/kits'

export interface CrestClub {
  id: string
  short: string
  colors: [string, string]
}

const SHIELD = 'M12 1.5 L21.5 4.5 V13 C21.5 19 17.5 22.5 12 24.5 C6.5 22.5 2.5 19 2.5 13 V4.5 Z'
// inset line for the heraldic double border
const SHIELD_IN = 'M12 3.7 L19.6 6.1 V13 C19.6 17.7 16.4 20.6 12 22.3 C7.6 20.6 4.4 17.7 4.4 13 V6.1 Z'

/** Shield field decoration derived from how the club actually wears its colours. */
function CrestField({ pattern, c2 }: { pattern: KitPattern; c2: string }) {
  switch (pattern) {
    case 'hoops': return (<><rect x="0" y="7" width="24" height="4" fill={c2} /><rect x="0" y="15" width="24" height="4" fill={c2} /></>)
    case 'stripes': return (<><rect x="5" y="0" width="4" height="26" fill={c2} /><rect x="15" y="0" width="4" height="26" fill={c2} /></>)
    case 'quarters': return (<><rect x="12" y="0" width="12" height="13" fill={c2} /><rect x="0" y="13" width="12" height="13" fill={c2} /></>)
    case 'sash': return <path d="M-2 21 L26 7 L26 13 L-2 27 Z" fill={c2} />
    case 'halves': return <rect x="12" y="0" width="12" height="26" fill={c2} />
    default: return <rect x="0" y="0" width="24" height="7" fill={c2} />
  }
}

/**
 * Club crest: a heraldic shield generated from the club's kit pattern and
 * colours, with an enamelled sheen, a metallic gold ring, an inset hairline
 * and a condensed monogram. No PNG lookup - the old logos/<id>.png attempt
 * 404'd on every club (the folder ships empty) and left blank crests on slow
 * phones while the error event was pending.
 */
export function Crest({ club, size = 16, mr = 6 }: { club: CrestClub; size?: number; mr?: number }) {
  const pattern = kitPattern(club.id)
  const [c1, c2] = club.colors
  // A single initial cannot tell sixteen B clubs apart: Bath and Bristol both
  // read as a navy "B" in the club picker, and Sale and Saracens both as "S".
  // A three-letter code (BAT, BRI, SAL, SAR) takes the 101 clubs from 20
  // distinct labels to 89, and matches the touchline codes the pitch already
  // draws. Only at sizes with room for it: below 30px the crest always sits
  // beside the club's name in text, where one letter is plenty.
  const letters = club.short.replace(/[^A-Za-z]/g, '').toUpperCase()
  const wide = size >= 30
  // clubCode for the three-letter form, so the badge, the touchline and the team
  // sheet all show the same NOR
  const letter = wide ? clubCode(club.short) : (letters.slice(0, 1) || 'R')
  const clip = `crest-${club.id}`
  const gloss = `gloss-${club.id}`
  const gold = `gold-${club.id}`
  return (
    <svg
      viewBox="0 0 24 26"
      width={size}
      height={Math.round((size * 26) / 24)}
      style={{ verticalAlign: '-3px', marginRight: mr, flexShrink: 0 }}
      aria-hidden
    >
      <defs>
        <clipPath id={clip}><path d={SHIELD} /></clipPath>
        {/* Sheen only, no wash. The old gradient laid 26% black over the
            bottom half of every shield, which took the club's colour and
            greyed it - Bath's blue and Gloucester's cherry-and-white both
            arrived at the same muddy middle (user: "the colours should be
            clearer and more vivid"). A highlight in the top third reads as
            enamel without costing any saturation. */}
        <linearGradient id={gloss} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".34" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".08" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--gold-fill)" />
          <stop offset=".45" stopColor="var(--gold-fill)" />
          <stop offset="1" stopColor="var(--gold-fill)" />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill={c1} />
      <g clipPath={`url(#${clip})`}>
        <CrestField pattern={pattern} c2={c2} />
        <rect x="0" y="0" width="24" height="26" fill={`url(#${gloss})`} />
      </g>
      {/* A thinner ring and a thinner casing: between them they were eating
          4px of a 24px shield, so a third of the colour field was frame. */}
      <path d={SHIELD} fill="none" stroke="rgba(0,0,0,.34)" strokeWidth="1.8" />
      <path d={SHIELD} fill="none" stroke={`url(#${gold})`} strokeWidth="1.1" />
      <path d={SHIELD_IN} fill="none" stroke="rgba(255,255,255,.34)" strokeWidth=".55" />
      {/* The monogram asked for PT Sans Narrow, which this app never loads, so
          it fell back to whatever narrow face the phone had - one more reason
          the initials looked soft. It is the theme font now, heavier, larger,
          pure white, and outlined with a thin stroke rather than the fat one
          that was closing up the counters at 7px. */}
      <text
        x="12" y={wide ? 16.6 : 16.4} textAnchor="middle"
        fontFamily="'Barlow Semi Condensed', 'Arial Narrow', sans-serif"
        fontWeight="700" fontSize={wide ? 8.6 : 12.4} letterSpacing={wide ? '-.35' : '.1'}
        fill="var(--prop-white)" stroke="rgba(6,10,8,.9)" strokeWidth={wide ? 1.0 : 1.5}
        paintOrder="stroke"
        style={{ paintOrder: 'stroke' }}
      >{letter}</text>
    </svg>
  )
}
