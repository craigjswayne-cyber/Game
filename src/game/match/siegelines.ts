// The goal-line siege's lines, as the pictures and the highlights read them
// (match/siege.ts writes them; defmoments.ts and highlight/build.ts read them).
// Nothing else here, so the screens can read a siege without the engine.

export type SiegeOut = 'try' | 'heldup' | 'knock' | 'touch' | 'turn' | 'jackal' | 'pen'

/** the lines a siege writes, for the pictures and the highlights (build.ts,
 *  defmoments.ts): a phase, its start and how it ended */
export const SIEGE_PHASE = /^comm\.siege(Pick|Carry|Wide|Wave|Start|Tap|Retap)\d$/
export const SIEGE_END = /^comm\.siege(Held|Knock|Touch|Turn|Jackal|Pen)\d$/
export const SIEGE_TRY = /^comm\.trySiege(Wide|Short)?\d$/
/** what a siege's ending line says it was */
export function siegeEndOf(k: string | undefined): Exclude<SiegeOut, 'try'> | null {
  const m = /^comm\.siege(Held|Knock|Touch|Turn|Jackal|Pen)\d$/.exec(k ?? '')
  if (!m) return null
  return ({ Held: 'heldup', Knock: 'knock', Touch: 'touch', Turn: 'turn', Jackal: 'jackal', Pen: 'pen' } as const)[m[1] as 'Held']
}

