/**
 * DISC COLOURS (2.0, owner 5 Dec 2026).
 *
 * Every side wears its real-life colours. The pitch is always green, and no
 * team is ever drawn in the pitch's colour: "If green flip to secondary
 * colour." So a club whose main colour is green plays in a disc filled with
 * its second colour, with the green kept as the ring. When the two sides on
 * the pitch still look alike, the away side swaps to its second colour too
 * (the kit-clash rule from 25 Nov 2026: a colour swap, no away kits).
 */

export type Kit = { fill: string; ring: string; ink: string }

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6)
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)]
}

function hsl([r, g, b]: [number, number, number]): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === R ? ((G - B) / d + (G < B ? 6 : 0)) : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [h * 60, s, l]
}

/** how far apart two colours look (the "redmean" weighting, 0 to about 765) */
export function colourDistance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b)
  const rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db)
}

/** a colour a player would call green: the pitch's family */
export function isGreen(hex: string): boolean {
  const [h, s, l] = hsl(rgb(hex))
  return h >= 75 && h <= 185 && s >= 0.22 && l >= 0.1 && l <= 0.8
}

/** white or near-black, whichever reads on the fill */
export function inkOn(fill: string): string {
  const [r, g, b] = rgb(fill)
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#14201b' : '#ffffff'
}

/** the ring: the other kit colour, unless it vanishes against the fill */
function ringFor(fill: string, other: string): string {
  if (colourDistance(fill, other) > 120) return other
  return inkOn(fill) === '#ffffff' ? '#ffffff' : '#14201b'
}

function kitOf(colors: [string, string]): Kit {
  const [a, b] = colors
  const fill = isGreen(a) && !isGreen(b) ? b : a
  const other = fill === a ? b : a
  return { fill, ring: ringFor(fill, other), ink: inkOn(fill) }
}

/** one side's disc on its own, before any clash with the other side is settled */
export const discKit = (colors: [string, string]): Kit => kitOf(colors)

/** the two sides' discs for one match, home first */
export function matchKits(home: [string, string], away: [string, string]): { home: Kit; away: Kit } {
  const h = kitOf(home)
  let a = kitOf(away)
  if (colourDistance(h.fill, a.fill) < 140) {
    // the away side changes: its second colour, unless that is green or the home colour too
    const alt = away[1] === a.fill ? away[0] : away[1]
    if (!isGreen(alt) && colourDistance(h.fill, alt) >= 140) a = { fill: alt, ring: ringFor(alt, a.fill), ink: inkOn(alt) }
    else {
      const plain = inkOn(h.fill) === '#ffffff' ? '#f4f1ea' : '#1b1f24'
      a = { fill: plain, ring: a.fill, ink: inkOn(plain) }
    }
  }
  return { home: h, away: a }
}

/** the referee's puck: a loud colour that is far from both sides' kits and the
 *  grass, so he stands out but never reads as a player (owner, 5 Dec) */
export function refColour(home: Kit, away: Kit): string {
  const options = ['#ffe11a', '#ff3fa4', '#19e3ff', '#ff7a12', '#b45cff']
  const score = (c: string) => Math.min(...[home.fill, home.ring, away.fill, away.ring, '#62a046'].map(k => colourDistance(c, k)))
  // referee yellow first, as on TV; the next loud colour only if a kit is too close to it
  return options.find(c => score(c) >= 220) ?? options.reduce((best, c) => score(c) > score(best) ? c : best)
}

/** THE TEAMS' COLOURS IN THE STATS (owner, 5 Dec: "team colours should be in
 *  the stats colours, or secondary if they clash"): each side's kit colour,
 *  its second colour when the first would vanish on the dark glass, and the
 *  away side's other colour (or white) when the two bars would look alike. */
/** A TEST'S COLOURS ON THE DARK GLASS (review, 6 Dec 2026). The club rule
 *  above swaps a dark first colour for the second and then, when the two sides
 *  read alike, falls back to plain white or grey: New Zealand (black) against
 *  England (white) came out white against grey, neither of them England's.
 *  A Test keeps each nation's own shirt colour as the fill, as the scorebug's
 *  dot does, and a shirt too dark for the glass carries its second colour as
 *  the edge round it, again as the dot does with its ring. The two fills never
 *  read alike: matchKits has already changed the away shirt if they would.
 *  `edge` is the side's readable colour, for lines, type and stripes. */
export function testColours(kits: { home: Kit; away: Kit }): { home: { fill: string; edge: string }; away: { fill: string; edge: string } } {
  const lum = (hex: string) => { const [r, g, b] = rgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b }
  // a shirt too dark for the glass panel is lifted to a mid tone, so a black
  // side still reads as a bar against the panel and against a white side
  const lift = (hex: string) => { const [r, g, b] = rgb(hex); const m = (v: number) => Math.round(v + (255 - v) * 0.36).toString(16).padStart(2, '0'); return `#${m(r)}${m(g)}${m(b)}` }
  const side = (k: Kit) => {
    if (lum(k.fill) < 40) { const f = lift(k.fill); return { fill: f, edge: f } }
    return { fill: k.fill, edge: lum(k.fill) >= 60 || lum(k.ring) < lum(k.fill) ? k.fill : k.ring }
  }
  return { home: side(kits.home), away: side(kits.away) }
}

export function statColours(kits: { home: Kit; away: Kit }): { home: string; away: string } {
  const lum = (hex: string) => { const [r, g, b] = rgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b }
  const onGlass = (k: Kit) => (lum(k.fill) >= 60 || lum(k.ring) < lum(k.fill) ? k.fill : k.ring)
  const home = onGlass(kits.home)
  let away = onGlass(kits.away)
  if (colourDistance(home, away) < 130) {
    const other = away === kits.away.fill ? kits.away.ring : kits.away.fill
    away = colourDistance(home, other) >= 130 && lum(other) >= 60 ? other : colourDistance(home, '#f4f1ea') >= 130 ? '#f4f1ea' : '#8a96a3'
  }
  return { home, away }
}
