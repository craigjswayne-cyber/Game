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
 * FREE FOR EVERY PLAYER (Craig, 15 Dec 2026). 2.0 had made the styles a Pro
 * Manager perk (6 Dec); they are now everyone's: any manager in charge of a club
 * can choose and keep any style. The chooser is behind its own release switch,
 * R2.groundStyle (release2.ts): off, every ground is drawn as built and a save
 * keeps its choice untouched, so turning it on again brings the choice back.
 * The products phase.estate and phase.ground are off the shelf but not
 * touched here: an unused free build and a banked credit still build the
 * facilities exactly as sold.
 */
import type { EstateStyle, GameState } from './model'
import { R2 } from './release2'

/** the styles in the order the chooser shows them; standard first, the free default */
export const ESTATE_STYLES: readonly EstateStyle[] = ['standard', 'brick', 'timber', 'concrete']

export const isEstateStyle = (x: unknown): x is EstateStyle => typeof x === 'string' && (ESTATE_STYLES as readonly string[]).includes(x)

/** whether a style can be kept: every one, for every player (Craig, 15 Dec 2026) */
export function canKeepStyle(style: EstateStyle): boolean {
  return isEstateStyle(style)
}

/** the style a club's ground is drawn in: its own choice with the switch on,
 *  otherwise standard (the save keeps the choice either way) */
export function estateStyleOf(state: GameState, clubId: string): EstateStyle {
  if (!R2.groundStyle) return 'standard'
  const s = state.clubs[clubId]?.estateStyle
  return isEstateStyle(s) ? s : 'standard'
}

/** whether the manager can open the chooser now: behind the switch, any manager in
 *  charge of a club */
export function canChooseStyle(state: GameState): boolean {
  return R2.groundStyle && !state.unemployed && !!state.clubs[state.userClubId]
}

/** set the manager's own club's style. Standard clears the field, so the save
 *  holds nothing for a ground left as it was. Returns false if it cannot: not
 *  in charge, or not a style. */
export function setEstateStyle(state: GameState, style: EstateStyle): boolean {
  if (!canChooseStyle(state) || !isEstateStyle(style) || !canKeepStyle(style)) return false
  const club = state.clubs[state.userClubId]
  if (style === 'standard') delete club.estateStyle
  else club.estateStyle = style
  return true
}
