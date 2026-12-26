/** Whether kick-off stops for the "Are you ready?" card. The no-speech note is
 *  listed on it, but does not raise it: it is only there after Say nothing, or
 *  in the render before a chosen tone has landed, and either way the card would
 *  ask him again about the tap he has just made. */
export function needsReadyCheck(warnings: { quiet?: boolean }[]): boolean {
  return warnings.some(w => !w.quiet)
}
