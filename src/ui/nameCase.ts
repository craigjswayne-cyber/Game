import { localeTag } from '../game/i18n'

/** Upper-case the first letter of every word, leaving the rest as typed, so
 *  an inner capital such as McAllister's survives. */
export function capitaliseName(s: string, tag: string = localeTag()): string {
  return s.replace(/(^|[\s-])(\p{Ll})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(tag))
}

/**
 * THE NAME AS IT SHOULD READ, PUT RIGHT WHEN THE TYPING STOPS (Craig, 16 Dec
 * 2026, Samsung keyboard: "When entering name it is always full caps it should
 * be first letter cap and then lower case as default").
 *
 * The field used to rewrite its value through capitaliseName on every
 * keystroke. A controlled input changed under an Android keyboard restarts its
 * composition, and the keyboard read every rewrite as the start of a word and
 * stayed on shift, so the name came out in capitals. The field now leaves the
 * typing to the keyboard (autoCapitalize="words") and this runs when it loses
 * focus and when the career starts:
 *
 *   a name typed all in capitals (two letters or more) reads as a capital and
 *   then lower case in each word, hyphens and a one-letter prefix with an
 *   apostrophe included: "SEAN O'BRIEN-SMITH" is "Sean O'Brien-Smith";
 *   anything else keeps what the field always did: the first letter of each
 *   word up, the rest as typed, so "Craig McAllister" is left alone.
 */
export function normaliseName(s: string, tag: string = localeTag()): string {
  const letters = s.match(/\p{L}/gu) ?? []
  const shouting = letters.length > 1 && letters.every(ch => ch === ch.toLocaleUpperCase(tag) && ch !== ch.toLocaleLowerCase(tag))
  if (!shouting) return capitaliseName(s, tag)
  return s.toLocaleLowerCase(tag)
    // each word, and each part of a hyphenated one
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(tag))
    // O'Brien, D'Arcy: one letter before the apostrophe at the start of a part
    .replace(/(^|[\s-])(\p{L})(['’])(\p{L})/gu, (_, sep: string, a: string, ap: string, b: string) => sep + a + ap + b.toLocaleUpperCase(tag))
}

/** The longest manager name the game takes (2.0.1, B-4). */
export const MANAGER_NAME_MAX = 32

// what draws nothing or turns the text round: control and format characters
// (zero-width space, the direction overrides) and the Hangul fillers. Kept: the
// two joiners (emoji families, Persian) and the tag letters that spell the
// England, Scotland and Wales flags.
const UNSEEN = /(?![\u200C\u200D\u{E0020}-\u{E007F}])[\p{Cc}\p{Cf}\u115F\u1160\u3164\uFFA0]/gu

/** A manager name fit to store (2.0.1, B-4/B-5): no invisible or direction
 *  characters, no run of spaces, no longer than the cap, and empty when nothing
 *  in it would be seen. */
export function cleanName(s: string): string {
  const out = [...s.replace(UNSEEN, '').replace(/\s+/g, ' ').trim()].slice(0, MANAGER_NAME_MAX).join('').trim()
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out : ''
}
