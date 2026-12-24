// 2.0.1 (I-5): a match finished on the way back in leaves its result for Home
// to show, not only a note in the inbox.
import { describe, expect, it } from 'vitest'
import { useStore } from '../src/store'
import { loadGame, saveGame } from '../src/game/save'
import { newGame } from '../src/game/newgame'
import { userMatchThisWeek } from '../src/game/season'

const idle = (ms: number) => new Promise(r => setTimeout(r, ms))

describe('a match left running', () => {
  it('is played out on load and its result kept for Home', async () => {
    await saveGame('slot1', newGame('leicester', 'Card', 21))
    useStore.getState().setGame((await loadGame('slot1'))!, 'slot1')
    await idle(50)
    const g = useStore.getState().game!
    g.annual = undefined
    for (let w = 0; w < 10 && !userMatchThisWeek(g); w++) g.week++
    const fx = userMatchThisWeek(g)!
    useStore.setState({ nav: [{ screen: 'matchday' }], resuming: false })
    useStore.getState().touch()
    await useStore.getState().persistNow()
    useStore.getState().kickOff(undefined, 'full')
    await idle(150)
    // the app is closed here: what is on disk is all that is left
    useStore.setState({ liveMatch: null, matchRec: null, game: null })
    useStore.getState().setGame((await loadGame('slot1'))!, 'slot1')
    for (let i = 0; i < 100 && useStore.getState().resuming; i++) await idle(100)
    const s = useStore.getState()
    const done = s.game!.fixtures.find(f => f.id === fx.id)!
    expect(done.played).toBe(true)
    expect(s.playedOut).toMatchObject({
      seed: s.game!.seed, season: s.game!.season, week: s.game!.week,
      home: fx.homeId, away: fx.awayId, hs: done.homeScore, as: done.awayScore,
    })
    s.clearPlayedOut()
    expect(useStore.getState().playedOut).toBeNull()
  }, 60_000)
})
