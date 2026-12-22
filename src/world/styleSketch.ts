// EACH STYLE'S OWN BUILDING, FOR THE CHOOSER'S CHIPS (QA MIN-11, ui/GroundView.tsx).
// Material colours, as world/style.ts KITS draws them (and the standard cladding
// of world/facilities.ts). Kept here, importing nothing, so the menu can draw a
// small elevation of each style without loading the 3D code.
import type { EstateStyle } from '../game/model'

/** walls, plinth, window and door trim, roof (or a flat roof's fascia), and the
 *  roof's rise in a 40x24 sketch (0: flat behind a fascia) */
export const STYLE_SKETCH: Record<EstateStyle, { wall: string; base: string; trim: string; roof: string; rise: number }> = {
  standard: { wall: '#c3c6c4', base: '#8d887e', trim: '#aeb2b1', roof: '#6f757c', rise: 3 },
  brick: { wall: '#9a5844', base: '#5f3a32', trim: '#ece6d9', roof: '#5c646e', rise: 8 },
  timber: { wall: '#35322e', base: '#6a5448', trim: '#b78d5e', roof: '#596066', rise: 7 },
  concrete: { wall: '#c3beb3', base: '#8d887e', trim: '#4c5359', roof: '#dcd8ce', rise: 0 },
}
