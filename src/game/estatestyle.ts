/**
 * THE ESTATE IN YOUR CLUB'S STYLE (2.0, owner's decision 6 Dec 2026).
 *
 * The Estate becomes a looks-only architecture set for the 3D ground: the
 * manager chooses how his club's buildings are built. A style changes
 * materials, roofs and trims only (world/style.ts draws them). It never
 * touches a facility level, the seats, a match, the books or the board, so
 * nothing the engine reads can move: resultsgolden cannot see it.
 *
 * The choice is kept on the club (Club.estateStyle), so going back to a club
 * brings back how it was built. A save from before it reads as 'standard', the
 * ground as it has always been drawn. AI clubs keep the standard look.
 *
 * PART OF PRO MANAGER (owner's decision, 6 Dec 2026, 14:21). The styles fold
 * into Pro Manager and The Estate stops being a product. So:
 *   - every manager can open the chooser and see each style live in the
 *     picture; keeping one other than As built needs the styles (stylesOwned);
 *   - As built is free, always, and can always be kept;
 *   - a style already saved stays in the save whatever happens, but it is drawn
 *     only while the styles are owned. Lose Pro (a refund, a cleared cache) and
 *     the ground is drawn as built; restore it and the choice comes back.
 *   - old buyers of phase.estate own the styles too, for styles only
 *     (docs: /home/claude/shared/estate-options.md, "Honouring existing buyers").
 * The products phase.estate and phase.ground are off the shelf but not
 * touched here: an unused free build and a banked credit still build the
 * facilities exactly as sold.
 */
import type { EstateStyle, GameState } from './model'
import { ESTATE_SKU, hasSupporter, hasEntitlement, tillOpen } from './monetise'

/** THE FLAG. On: the chooser is on Infrastructure for everyone to look at, and a
 *  chosen style shows in the ground while the styles are owned (stylesOwned).
 *  Off: no chooser, and every ground is drawn standard whatever a save holds
 *  (nothing is deleted, so turning it back on brings the choice back). */
export const ESTATE_STYLE_FLAG = false

/** the styles in the order the chooser shows them; standard first, the free default */
export const ESTATE_STYLES: readonly EstateStyle[] = ['standard', 'brick', 'timber', 'concrete']

export const isEstateStyle = (x: unknown): x is EstateStyle => typeof x === 'string' && (ESTATE_STYLES as readonly string[]).includes(x)

/** WHETHER THE STYLES ARE THIS PLAYER'S. Pro Manager (either Pro product, or the
 *  paid edition, through hasSupporter), or an old receipt for phase.estate. Where
 *  there is no till (the web build) they are open: a lock nobody can lift is not
 *  an offer, the same rule as the Pro challenges (monetise.proChallengesOpen). */
export function stylesOwned(): boolean {
  return !tillOpen() || hasSupporter() || hasEntitlement(ESTATE_SKU)
}

/** whether a style can be kept: As built always, the others with the styles */
export function canKeepStyle(style: EstateStyle): boolean {
  return style === 'standard' || stylesOwned()
}

/** the style a club's ground is drawn in: its own choice with the flag on and
 *  the styles owned, otherwise standard (the save keeps the choice either way) */
export function estateStyleOf(state: GameState, clubId: string): EstateStyle {
  if (!ESTATE_STYLE_FLAG || !stylesOwned()) return 'standard'
  const s = state.clubs[clubId]?.estateStyle
  return isEstateStyle(s) ? s : 'standard'
}

/** whether the manager can open the chooser now: behind the flag, any manager in
 *  charge of a club. Everyone can look; keeping a style is canKeepStyle. */
export function canChooseStyle(state: GameState): boolean {
  return ESTATE_STYLE_FLAG && !state.unemployed && !!state.clubs[state.userClubId]
}

/** set the manager's own club's style. Standard clears the field, so the save
 *  holds nothing for a ground left as it was. Returns false if it cannot: not
 *  in charge, not a style, or a style other than As built without the styles. */
export function setEstateStyle(state: GameState, style: EstateStyle): boolean {
  if (!canChooseStyle(state) || !isEstateStyle(style) || !canKeepStyle(style)) return false
  const club = state.clubs[state.userClubId]
  if (style === 'standard') delete club.estateStyle
  else club.estateStyle = style
  return true
}
