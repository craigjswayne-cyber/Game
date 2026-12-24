// A-3 (2.0.1): a change still waiting on the save queue at kick-off reaches
// the disk, so closing the game mid-match cannot lose the week before it.
import { describe, expect, it } from 'vitest'
import { useStore } from '../src/store'
import { loadGame, saveGame } from '../src/game/save'
import { newGame } from '../src/game/newgame'
import { userMatchThisWeek } from '../src/game/season'

const idle = (ms: number) => new Promise(r => setTimeout(r, ms))

async function matchDay(slot: string, seed: number) {
  const fresh = newGame('leicester', 'Kick', seed)
  await saveGame(slot, fresh)
  useStore.getState().setGame((await loadGame(slot))!, slot)
  await useStore.getState().persistNow()
  await idle(50)
  const g = useStore.getState().game!
  g.annual = undefined
  for (let w = 0; w < 10 && !userMatchThisWeek(g); w++) g.week++
  expect(userMatchThisWeek(g)).toBeTruthy()
  useStore.setState({ nav: [{ screen: 'matchday' }], resuming: false })
  g.managerName = 'Before kick-off'
  useStore.getState().touch()
}

describe('kick-off with a save still owed', () => {
  it('writes the career as it stood before the match', async () => {
    await matchDay('slot1', 9)
    useStore.getState().kickOff(undefined, 'full')
    expect(useStore.getState().liveMatch).toBeTruthy()
    await idle(100)
    expect((await loadGame('slot1'))?.managerName).toBe('Before kick-off')
    useStore.setState({ liveMatch: null, matchRec: null })
  })

  it('and on the assistant review card', async () => {
    await matchDay('slot2', 10)
    const fx = userMatchThisWeek(useStore.getState().game!)!
    useStore.getState().instantResult(undefined, true)
    expect(useStore.getState().liveMatch?.done).toBe(true)
    await idle(100)
    const disk = (await loadGame('slot2'))!
    expect(disk.managerName).toBe('Before kick-off')
    // the played match itself is not on disk until Continue
    expect(disk.fixtures.find(f => f.id === fx.id)?.played).toBe(false)
    useStore.setState({ liveMatch: null, matchRec: null })
  })
})
