import { scrollContentTo } from './pageReset'

/**
 * A HELD WEEK, ON THE SCREEN THAT HOLDS IT. The masthead's button names the
 * desk that is waiting (desk.ts continueHold) and takes the manager there. Once
 * he is there, another tap had nothing to do and said nothing: now it brings the
 * choices into view and lights them.
 */
const HOLD_SCREEN: Record<string, string> = { offers: 'offers', press: 'press', board: 'finances', squad: 'country' }

export function holdIsHere(kind: string, screen: string): boolean {
  return HOLD_SCREEN[kind] === screen
}

export function showAnswer(): void {
  const find = () => document.querySelector<HTMLElement>('main.content [data-answer]')
  const light = () => {
    const el = find()
    if (!el) return
    scrollContentTo(el)
    el.classList.remove('answer-pulse')
    void el.offsetWidth // a second tap pulses again
    el.classList.add('answer-pulse')
    el.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
  }
  if (find()) { light(); return }
  // the choices are on another tab of this screen (Finances, The Board)
  document.querySelector<HTMLElement>('main.content [data-answer-tab]')?.click()
  requestAnimationFrame(light)
}
