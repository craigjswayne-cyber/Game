/**
 * ---- A DAMAGED SAVE SAYS SO (2.0.2, HSMS-04 and C1-07) ----
 *
 * openSave tells a damaged save from an empty slot, and says when the career
 * it hands back is the earlier spare copy.
 */
import { describe, expect, it } from 'vitest'
import { newGame } from '../src/game/newgame'
import { _rawPutForProbe, openSave, saveGame } from '../src/game/save'

const broken = { meta: { slot: 'x' }, state: { nonsense: true } }

describe('opening a slot', () => {
  it('tells an empty slot from a damaged one with no spare', async () => {
    expect((await openSave('dnone')).from).toBe('empty')
    await _rawPutForProbe('dbad', broken)
    expect(await openSave('dbad')).toEqual({ from: 'damaged', game: null })
  })

  it('says when the spare copy was opened, and when it was saved', async () => {
    const before = Date.now()
    await saveGame('dspare', newGame('leicester', 'Dee', 7))
    expect((await openSave('dspare')).from).toBe('main')
    await _rawPutForProbe('dspare', broken)
    const o = await openSave('dspare')
    expect(o.from).toBe('spare')
    expect(o.from === 'spare' && o.spareAt >= before).toBe(true)
    expect(o.game?.managerName).toBe('Dee')
  }, 60_000)
})
