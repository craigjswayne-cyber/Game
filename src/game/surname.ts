// THE SURNAME, WHOLE (bug audit, 6 Dec 2026).
//
// Every short form of a name took the last word: half time printed "Jack van
// Poortvliet" as "Poortvliet", "Faf de Klerk" as "Klerk", "Nolann Le Garrec"
// as "Garrec". The particle is part of the surname in French, Dutch and
// Afrikaans (and Italian and Portuguese: "Di Bartolomeo", "Da Silva"), so a
// short form keeps it. Mac and Mc are written joined to the name already
// ("McReight"), so they need nothing here.
//
// A leaf module: the UI and the game both read it, and it imports nothing.

/** Words that belong to the surname after them, compared lower-cased:
 *  van, van der, van den, de, de la, du, le, la, des, di, da, dos, von... */
const PARTICLES = new Set([
  'van', 'von', 'der', 'den', 'de', 'del', 'della', 'des', 'du', 'di', 'da', 'dos', 'das',
  'le', 'la', 'les', 'ten', 'ter', "d'", 'st', 'st.',
  // and the ones the data carries from elsewhere: Te Kanawa, Ah Kuoi, Ben Alla
  'te', 'ah', 'ben',
])

/** "Jack van Poortvliet" -> "van Poortvliet", "Josh van der Flier" -> "van der
 *  Flier", "Nolann Le Garrec" -> "Le Garrec", "Ellis Genge" -> "Genge". The
 *  first word is always the given name, so a one- or two-word name never
 *  loses its last word, and a particle is only ever read as one when a
 *  given name stands before it. */
export function surname(name: string): string {
  const parts = (name ?? '').trim().split(/\s+/)
  if (parts.length < 2) return parts[0] ?? ''
  let i = parts.length - 1
  while (i > 1 && PARTICLES.has(parts[i - 1].toLowerCase())) i--
  return parts.slice(i).join(' ')
}
