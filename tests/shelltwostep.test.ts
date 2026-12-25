import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

// C1-08 to C1-11: the one-tap commitments that cannot be taken back take two taps
const src = (f: string) => readFileSync(`src/ui/screens/${f}.tsx`, 'utf8')
describe('two-tap commitments', () => {
  it.each([
    ['PlayerScreen', /onConfirm=\{\(\) => \{ setMsg\(agreePreContract\(/],
    ['Training', /confirm=\{t\('training\.appointConfirm'/],
    ['Home', /onConfirm=\{\(\) => \{ arrangeFriendly\(/],
    ['Fixtures', /onConfirm=\{\(\) => \{ setFrMsg\(arrangeMidweekFriendly\(/],
    ['Tactics', /onConfirm=\{snapshot\}/],
  ])('%s', (f, re) => expect(src(f)).toMatch(re))

  it('has the new words in all six languages', () => {
    for (const l of ['en', 'fr', 'es', 'it', 'ja', 'af']) {
      const d = JSON.parse(readFileSync(`src/locales/${l}.json`, 'utf8'))
      for (const k of ['home.friendlyConfirm', 'fixtures.friendlyConfirm', 'tacticsScreen.planOverConfirm',
        'training.appointConfirm', 'player.preContractWage', 'player.preContractConfirm']) {
        const [a, b] = k.split('.')
        expect(d[a]?.[b], `${l} ${k}`).toBeTruthy()
      }
    }
  })
})
