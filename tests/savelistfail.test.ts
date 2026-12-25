/**
 * ---- AN UNREADABLE SAVE LIST IS NOT AN EMPTY ONE (2.0.2, HSMS-02) ----
 *
 * WebKit can drop the database connection ("Connection to Indexed Database
 * server lost"). listSaves must reject, never answer "no saves", and the next
 * call must open a fresh connection so Retry can work.
 */
import { afterAll, describe, expect, it } from 'vitest'
import { listSaves } from '../src/game/save'

let opens = 0
let lost = true
const ok = (result: unknown) => {
  const req = { result, onsuccess: null as null | (() => void), onerror: null }
  queueMicrotask(() => req.onsuccess?.())
  return req
}
;(globalThis as { indexedDB?: unknown }).indexedDB = {
  open() {
    opens++
    const dead = lost
    const db = {
      transaction() {
        if (dead) throw new Error('Connection to Indexed Database server lost')
        return { objectStore: () => ({ getAllKeys: () => ok([]) }) }
      },
      close() {},
    }
    return ok(db)
  },
}
afterAll(() => { delete (globalThis as { indexedDB?: unknown }).indexedDB })

describe('a save list that cannot be read', () => {
  it('rejects, and a retry opens a fresh connection', async () => {
    await expect(listSaves()).rejects.toThrow('server lost')
    lost = false
    await expect(listSaves()).resolves.toEqual([])
    expect(opens).toBe(2)
  })
})
