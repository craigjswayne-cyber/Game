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
 * THE STORE SIDE WAITS on one more answer from the owner. Until then the
 * chooser sits behind ESTATE_STYLE_FLAG and, with the flag on, is open to
 * everyone for testing. The products phase.estate and phase.ground are not
 * touched here: they still build the facilities exactly as sold.
 */
import type { EstateStyle, GameState } from './model'

/** THE FLAG. On: the chooser is on Infrastructure for everyone, and a chosen
 *  style shows in the ground. Off: no chooser, and every ground is drawn
 *  standard whatever a save holds (nothing is deleted, so turning it back on
 *  brings the choice back). The store wiring replaces this with an entitlement
 *  test (see canChooseStyle). */
export const ESTATE_STYLE_FLAG = true

/** the styles in the order the chooser shows them; standard first, the free default */
export const ESTATE_STYLES: readonly EstateStyle[] = ['standard', 'brick', 'timber', 'concrete']

export const isEstateStyle = (x: unknown): x is EstateStyle => typeof x === 'string' && (ESTATE_STYLES as readonly string[]).includes(x)

/** the style a club's ground is drawn in: its own choice with the flag on, otherwise standard */
export function estateStyleOf(state: GameState, clubId: string): EstateStyle {
  if (!ESTATE_STYLE_FLAG) return 'standard'
  const s = state.clubs[clubId]?.estateStyle
  return isEstateStyle(s) ? s : 'standard'
}

/** whether the manager can choose his ground's style now: behind the flag, any
 *  manager in charge of a club. The store wiring adds the entitlement here. */
export function canChooseStyle(state: GameState): boolean {
  return ESTATE_STYLE_FLAG && !state.unemployed && !!state.clubs[state.userClubId]
}

/** set the manager's own club's style. Standard clears the field, so the save
 *  holds nothing for a ground left as it was. Returns false if it cannot. */
export function setEstateStyle(state: GameState, style: EstateStyle): boolean {
  if (!canChooseStyle(state) || !isEstateStyle(style)) return false
  const club = state.clubs[state.userClubId]
  if (style === 'standard') delete club.estateStyle
  else club.estateStyle = style
  return true
}
