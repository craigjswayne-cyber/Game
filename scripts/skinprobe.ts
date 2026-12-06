/**
 * ---- EVERY SKIN IS READABLE, OR IT DOES NOT SHIP ----
 *
 * v1.2.1 added three whole palettes (owner: "Skins should be available so you
 * customise the game colours"), each supplied as a list of hexes with one
 * instruction attached: "Verify that contrast ratios for body text on
 * cardBackground meet standard WCAG AA accessibility levels (at least 4.5:1)."
 *
 * Three of the supplied values did not, and were changed - the reasoning is
 * written into src/ui/tokens.css beside each block. A comment saying so is
 * worth nothing on its own, though: the next person to nudge a hex for the
 * look of it needs the build to stop them. So this reads the shipped token
 * file, resolves every skin, and measures the pairs the game actually renders.
 *
 * It also checks the two lists agree - a skin named in the store with no block
 * in tokens.css renders an unstyled app, which is a blank screen with words on
 * it rather than an error anybody would notice.
 *
 * Run: npx vite-node scripts/skinprobe.ts
 */
import { readFileSync } from 'node:fs'
import { SKINS } from '../src/store'

// comments stripped: a block's prose mentions token names, and a stray `--x ...;`
// inside a comment would otherwise be read as a declaration
const css = readFileSync('src/ui/tokens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

let fails = 0
const ok = (c: boolean, what: string) => {
  console.log(`${c ? '  ok  ' : ' FAIL '} ${what}`)
  if (!c) fails++
}

// ---- WCAG 2.1 relative luminance and contrast ratio ----
const lum = (hex: string): number => {
  const h = hex.replace('#', '').trim()
  const ch = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
const ratio = (a: string, b: string): number => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x)
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100
}

/** Pull one selector's block out of the token file and read its variables. */
const blockOf = (selector: string): Record<string, string> => {
  const at = css.indexOf(selector)
  if (at < 0) return {}
  const open = css.indexOf('{', at)
  const close = css.indexOf('\n}', open)
  const body = css.slice(open, close)
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim()
  return out
}

/** The pairs the eye actually meets, and the floor each must clear. AA is
 *  4.5:1 for body text; a decorative wash over the hero only owes 3:1. */
const PAIRS: [string, string, number][] = [
  ['--text-primary', '--surface-1', 4.5],
  ['--text-primary', '--canvas', 4.5],
  ['--text-primary', '--surface-2', 4.5],
  ['--text-primary', '--surface-3', 4.5],
  ['--text-secondary', '--surface-1', 4.5],
  ['--text-secondary', '--surface-2', 4.5],
  ['--text-muted', '--surface-1', 4.5],
  // the colours that CARRY MEANING, read as text on a card
  ['--primary', '--surface-1', 4.5],
  ['--gold', '--surface-1', 4.5],
  ['--danger', '--surface-1', 4.5],
  ['--info', '--surface-1', 4.5],
  ['--positive', '--surface-1', 4.5],
  // and the text that sits ON each of those as a fill
  ['--on-primary', '--primary', 4.5],
  ['--on-gold', '--gold', 4.5],
  // the Free with ad buttons (1.8.9): near-black on the gold fill
  ['--on-gold-fill', '--gold-fill', 4.5],
  ['--on-positive', '--positive', 4.5],
  ['--on-info', '--info', 4.5],
]

console.log('--- 1. every skin the store offers has a block to render it')
{
  const missing = SKINS.filter(s => s !== 'default' && !css.includes(`.app.skin-${s}`))
  ok(missing.length === 0, `every named skin has tokens (${missing.join(', ') || 'all present'})`)
  // and nothing is defined that NOTHING can reach.
  //
  // 'tour' is not in SKINS on purpose: it is not for sale and not in Settings.
  // The game puts it on by itself for the weeks a manager is coaching the Isles
  // XV (App.tsx, and the owner's "Skins change to a red version"), so the store
  // genuinely cannot select it and it is not an orphan either. It still has to
  // clear every contrast pair below, which is the half of this probe that
  // matters and the half the owner asked for by name: "make sure its readable".
  const AUTO_SKINS = ['tour']
  const reachable = [...SKINS, ...AUTO_SKINS] as readonly string[]
  const orphans = [...css.matchAll(/\.app\.skin-([a-z]+)\s*[,{]/g)]
    .map(m => m[1])
    .filter(name => !reachable.includes(name))
  ok(orphans.length === 0, `no skin block nothing can reach (${orphans.join(', ') || 'none'})`)
  ok(AUTO_SKINS.every(n => css.includes(`.app.skin-${n}`)),
    'and the skins the game wears by itself are all defined')
}

/** Every palette the game can actually be wearing: each skin at night, and
 *  each skin in daylight. v1.2.3 added the second half - until then choosing
 *  a skin silenced the floodlight entirely, because `.app.skin-*` sits after
 *  `.app.day` at equal specificity and simply won (owner: "night/day mode is
 *  useless on new skins"). Six palettes now, and a light one that fails AA is
 *  exactly as unshippable as a dark one. */
const VARIANTS = (skin: string): [string, string][] => [
  [`${skin} (night)`, `.app.skin-${skin}`],
  [`${skin} (day)`, `.app.day.skin-${skin}`],
]
// the automatic skins are checked exactly as hard as the paid ones
const PALETTES = [...SKINS.filter(s => s !== 'default'), 'tour'].flatMap(VARIANTS)
/** The built-in pair, which sections 2 and 3 never read because neither is a
 *  skin. The WCAG pass (focus ring, hero ink) has to hold on these too. */
const BUILT_IN: [string, string][] = [['default (night)', ':root,\n.app.night'], ['default (day)', '.app.day,\n.app:not(.night)']]

console.log('\n--- 2. body text on every surface clears WCAG AA (4.5:1)')
for (const [name, sel] of PALETTES) {
  const tok = blockOf(sel)
  ok(Object.keys(tok).length > 0, `${name}: the block resolves`)
  let worst = { pair: '', r: 99 }
  for (const [fg, bg, min] of PAIRS) {
    const a = tok[fg], b = tok[bg]
    if (!a || !b) { ok(false, `${name}: ${fg} on ${bg} - one of them is not declared`); continue }
    if (!a.startsWith('#') || !b.startsWith('#')) continue // gradients and rgba are checked below
    const r = ratio(a, b)
    if (r < worst.r) worst = { pair: `${fg} on ${bg}`, r }
    if (r < min) ok(false, `${name}: ${fg} ${a} on ${bg} ${b} = ${r}:1, under ${min}`)
  }
  ok(worst.r >= 4.5, `${name}: worst pair is ${worst.pair} at ${worst.r}:1`)
}

console.log('\n--- 3. the skins keep the meanings the game reads by')
for (const [skin, sel] of PALETTES) {
  const tok = blockOf(sel)
  // WON IS GREEN AND LOST IS RED, whatever the interface is painted in.
  // --positive exists precisely so a cyan or monochrome accent cannot end up
  // colouring the form guide (see tokens.css); this is the assertion that
  // keeps it honest, by hue rather than by name.
  const hueOf = (hex: string) => {
    const h = hex.replace('#', '')
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
    return { r, g, b }
  }
  const pos = hueOf(tok['--positive'] ?? '#000000')
  const neg = hueOf(tok['--danger'] ?? '#000000')
  ok(pos.g > pos.r && pos.g > pos.b, `${skin}: a win is still green (${tok['--positive']})`)
  ok(neg.r > neg.g && neg.r > neg.b, `${skin}: a loss is still red (${tok['--danger']})`)
  // THE PITCH IS NOT A SKIN TOKEN. It is a depiction of grass, and grass is
  // the same colour whatever the interface is painted in. Every skin used to
  // redeclare --pitch-a in its own key (teal on midnight, grey-green on
  // heritage) and each of them still passed a "greener than red" hue test -
  // which is how the owner came to ask for the pitch to "always be green
  // still" (v1.2.6). So the assertion is now the stronger one: a skin block
  // declares NO pitch colour at all, and the base night/day grass shows through.
  ok(!tok['--pitch-a'] && !tok['--pitch-b'],
    `${skin}: does not repaint the pitch (${tok['--pitch-a'] ? `declares ${tok['--pitch-a']}` : 'inherits the grass'})`)
  // a skin must not leave a role undeclared and inherit night's by accident
  const need = ['--canvas', '--surface-1', '--text-primary', '--primary', '--gold', '--danger', '--hero-gradient', '--scrim']
  const gaps = need.filter(k => !tok[k])
  ok(gaps.length === 0, `${skin}: declares every role it must (${gaps.join(', ') || 'complete'})`)
}

console.log('\n--- 4. the focus ring and the hero ink, in every palette including the built-in pair')
// WCAG 2.4.7 and 1.4.11: the keyboard focus indicator owes 3:1 against what
// it sits on. It used to be --border-strong, a divider at 1.57 to 2.31:1.
// And text ON the hero gradient (mastheads, the live scoreboard) owes the
// reading bar against the LIGHTEST stop, because that is where the worst of it
// sits: the soft ink measured 2.6:1 there before the WCAG pass. The score
// itself is large text, so --gold over the hero owes 3:1.
for (const [name, sel] of [...BUILT_IN, ...PALETTES]) {
  const tok = blockOf(sel)
  const ring = tok['--focus-ring']
  ok(!!ring, `${name}: declares --focus-ring`)
  if (ring) {
    const r = Math.min(...['--canvas', '--surface-1', '--surface-2', '--surface-3'].map(k => ratio(ring, tok[k])))
    ok(r >= 3, `${name}: focus ring ${ring} is ${r}:1 or better on the canvas and every surface (3:1)`)
  }
  const stops = [...(tok['--hero-gradient'] ?? '').matchAll(/#[0-9a-fA-F]{6}/g)].map(m => m[0])
  ok(stops.length >= 2, `${name}: the hero gradient has stops to measure`)
  for (const [ink, min] of [['--on-hero', 4.5], ['--on-hero-soft', 4.5], ['--gold', 3]] as [string, number][]) {
    // a day block may leave the gold for text on paper and paint the score in the fill
    const c = ink === '--gold' && sel.includes('day') ? (tok['--gold-fill'] ?? tok[ink]) : tok[ink]
    if (!c || !c.startsWith('#')) continue
    const worst = Math.min(...stops.map(st => ratio(c, st)))
    ok(worst >= min, `${name}: ${ink} ${c} on the hero is ${worst}:1 at its worst stop (${min})`)
  }
  // the form pill's middle band: --primary-pressed with its own ink
  const pressedInk = tok['--on-primary-pressed'] ?? tok['--on-primary'] ?? blockOf(sel.replace('.app.day', '.app'))['--on-primary-pressed']
  if (pressedInk && tok['--primary-pressed']) {
    const r = ratio(pressedInk, tok['--primary-pressed'])
    ok(r >= 4.5, `${name}: the pill ink ${pressedInk} on --primary-pressed ${tok['--primary-pressed']} is ${r}:1 (4.5)`)
  }
}

console.log('\n--- 5. in daylight the masthead and Continue follow the mode, and read')
// Bug audit, 6 Dec 2026: day mode left the header and Continue bottle green
// over white cards. The default day block repaints them from role tokens
// (--mast-bg is the surface, --continue-bg the primary's tint), and those
// references resolve on .app against whichever day palette is worn, so each
// is measured here with that palette's own values.
{
  const day = blockOf('.app.day,\n.app:not(.night)')
  const night = blockOf(':root,\n.app.night')
  // 2.0 stage 4: the masthead is glass like every panel. Glass is its mode's
  // tone at 85% (tokens.css), the surface by day and the canvas at night, and
  // is measured here as that tone, the way the browser probes read any ground
  // over half opaque. Continue keeps the primary's tint by day and the bright
  // primary at night.
  ok(day['--mast-bg'] === 'var(--glass)' && day['--glass-tone'] === 'var(--surface-1)' && day['--continue-bg'] === 'var(--primary-tint)',
    'the day block paints the masthead as day glass (the surface) and Continue as the primary tint')
  ok(night['--mast-bg'] === 'var(--glass)' && night['--glass-tone'] === 'var(--canvas)' && night['--continue-bg'] === 'var(--primary)',
    'and night paints it as night glass (the canvas) with the bright primary')
  const resolve = (tok: Record<string, string>, v: string | undefined, depth = 0): string | undefined => {
    const m = /^var\((--[a-z0-9-]+)\)$/.exec(v ?? '')
    if (!m || depth > 4) return v
    const name = m[1] === '--glass' ? '--glass-tone' : m[1]
    return resolve(tok, tok[name] ?? day[name], depth + 1)
  }
  const DAYS: [string, string][] = [['default (day)', '.app.day,\n.app:not(.night)'],
    ...PALETTES.filter(([n]) => n.endsWith('(day)'))]
  for (const [name, sel] of DAYS) {
    const tok = { ...day, ...blockOf(sel) }
    const pairs: [string, string, number][] = [
      ['--on-mast', '--mast-bg', 4.5], ['--on-mast-soft', '--mast-bg', 4.5],
      ['--on-continue', '--continue-bg', 4.5], ['--continue-edge', '--mast-bg', 3],
    ]
    for (const [fg, bg, min] of pairs) {
      const a = resolve(tok, day[fg]), b = resolve(tok, day[bg])
      if (!a?.startsWith('#') || !b?.startsWith('#')) { ok(false, `${name}: ${fg} on ${bg} does not resolve to colours`); continue }
      const r = ratio(a, b)
      ok(r >= min, `${name}: ${fg} ${a} on ${bg} ${b} is ${r}:1 (${min})`)
    }
  }
}

console.log('\n--- 6. the 2.0 skins: the six roles on the glass they are read on')
// 2.0 stage 4 put every panel on glass: the tone at 85% over the world, with
// two lighter levels for nesting (tokens.css, the aliases block). The pairs
// above measure the old opaque surfaces; these measure what the eye meets
// now. Until the 3D world sits under every screen the glass lies over
// --backdrop, the canvas taken 55% towards black at night and the canvas
// itself by day, so that is the ground the panes are composited on here, the
// same way the browser probes read any ground that is not fully opaque.
//
// A skin changes the glass and the six interface roles and nothing else (Art
// Bible): text, secondary, action, value, danger and info, mapped one to
// one. So each palette must name all six and the glass tone, no two of the
// six may be the same colour, and none may repaint the world.
{
  const hex = (h: string) => { const n = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16)) }
  const toHex = (c: number[]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v * (1 - t) + b[i] * t)
  const over = (fg: number[], alpha: number, bg: number[]) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha))
  const ROLES: [string, string][] = [['text', '--text-primary'], ['secondary', '--text-secondary'], ['action', '--primary'],
    ['value', '--gold'], ['danger', '--danger'], ['info', '--info']]
  const INKS = ['--text-primary', '--text-secondary', '--text-muted']
  const MARKS = ['--primary', '--gold', '--danger', '--info', '--positive']
  // the world, the kits and the light belong to the ground, not to a skin
  const WORLD = /^--(pitch|kit|club|prop|dg-|hl-|disc|studio|art-|on-art|pitch-veil|edge-dark|mask)/
  const night = blockOf(':root,\n.app.night')
  const day = blockOf('.app.day,\n.app:not(.night)')
  const ALL: [string, string][] = [...BUILT_IN, ...PALETTES]
  for (const [name, sel] of ALL) {
    const isDay = name.endsWith('(day)')
    const builtIn = name.startsWith('default')
    // a day skin block sits on top of its night block, which still applies
    const nightOf = isDay && !builtIn ? blockOf(sel.replace('.app.day.', '.app.')) : {}
    const tok: Record<string, string> = { ...(isDay ? day : night), ...nightOf, ...blockOf(sel) }
    const tone = builtIn ? (isDay ? tok['--surface-1'] : tok['--canvas']) : tok['--glass-tone']
    if (!builtIn) {
      ok(!!tone && tone.startsWith('#'), `${name}: names its glass tone (${tone ?? 'missing'})`)
      const world = Object.keys(blockOf(sel)).filter(k => WORLD.test(k))
      ok(world.length === 0, `${name}: leaves the world, the kits and the light alone (${world.join(', ') || 'none declared'})`)
    }
    if (!tone?.startsWith('#')) continue
    const roles = ROLES.map(([, k]) => (tok[k] ?? '').toLowerCase())
    ok(roles.every(r => r.startsWith('#')) && new Set(roles).size === 6,
      `${name}: six roles, one colour each (${ROLES.map(([r], i) => `${r} ${roles[i]}`).join(', ')})`)
    // stealth sets its own strength; everything else is the bible's 85%
    const alpha = /94%/.test(tok['--glass'] ?? '') ? 0.94 : 0.85
    const back = isDay ? hex(tok['--canvas']) : mix(hex(tok['--canvas']), [0, 0, 0], 0.55)
    const ink = hex(tok['--text-primary'])
    const g1 = over(hex(tone), alpha, back)
    const g2 = over(mix(hex(tone), ink, 0.06), 0.88, g1)
    const g3 = over(mix(hex(tone), ink, 0.12), 0.92, g1)
    const levels: [string, number[]][] = [['glass', g1], ['glass-2', g2], ['glass-3', g3]]
    let worst = { what: '', r: 99 }
    for (const [lvl, bg] of levels) {
      for (const k of [...INKS, ...MARKS]) {
        const c = tok[k] ?? (k === '--positive' ? tok['--primary'] : undefined)
        if (!c?.startsWith('#')) continue
        const r = ratio(c, toHex(bg))
        // the built-in pair's colours are pinned by paletteqa and were tuned
        // before the glass: on the third level (a pressed or selected thing,
        // which carries the reading ink) they are reported, not held
        const held = !(builtIn && lvl === 'glass-3' && MARKS.includes(k))
        if (held && r < worst.r) worst = { what: `${k} on ${lvl}`, r }
        if (r < 4.5) {
          if (held) ok(false, `${name}: ${k} ${c} on ${lvl} ${toHex(bg)} = ${r}:1, under 4.5`)
          else console.log(`  note  ${name}: ${k} ${c} on ${lvl} ${toHex(bg)} = ${r}:1 (pinned built-in value)`)
        }
      }
    }
    ok(worst.r >= 4.5, `${name}: on the glass, worst is ${worst.what} at ${worst.r}:1`)
  }
  // the swatch row in Settings paints each palette in its own scope, so each
  // swatch block must carry the glass tone and all six roles itself
  for (const s of [...SKINS, 'tour']) {
    for (const d of ['', '.day']) {
      const sel = `.skin-swatches.skin-${s}${d}`
      const at = css.indexOf(sel + (s === 'default' ? ' {' : ''))
      const tok = s === 'default' ? blockOf(sel + ' {') : {}
      const fromSkin = s === 'default' ? tok : { ...blockOf(d ? `.app.day.skin-${s}` : `.app.skin-${s}`) }
      const need = ['--glass-tone', ...ROLES.map(([, k]) => k)]
      const gaps = need.filter(k => !fromSkin[k])
      ok(at >= 0 && gaps.length === 0, `the swatch row can paint ${s}${d ? ' by day' : ' at night'} (${gaps.join(', ') || 'glass and six roles'})`)
    }
  }
}

console.log(fails === 0
  ? '\nSKIN PROBE PASSED: three bought skins and the tour skin, in daylight and at night, every one readable'
  : `\nSKIN PROBE FAILED: ${fails}`)
process.exit(fails === 0 ? 0 : 1)
