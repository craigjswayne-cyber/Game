/**
 * ---- THE GAME IN MORE THAN ONE LANGUAGE ----
 *
 * A hand-rolled 150 lines rather than i18next, for the same reason the rest of
 * this project has no runtime dependency but React: the whole of what is needed
 * here is lookup, interpolation, a plural rule and a fallback, and a library
 * that does forty other things is forty other things to keep offline, audit and
 * ship. If this ever needs ICU message format or a translation-management
 * integration, swap it then - the call site is t('a.b.c', vars) either way.
 *
 * WHAT A KEY LOOKS LIKE. Namespace first, then the screen or system, then the
 * thing: 'menus.title.newCareer', 'match.commentary.highBallLost'. Named
 * placeholders, never positional, because a French or Japanese translator has
 * to be free to reorder the sentence:
 *
 *   "{player} calls for the high ball and loses it. {team} scramble."
 *
 * A POSITIONAL PLACEHOLDER WOULD LOCK THE WORD ORDER TO ENGLISH, which is the
 * single most common way a game gets localised badly.
 *
 * MISSING KEYS FALL BACK TO ENGLISH AND SAY SO in dev. They never render as a
 * raw key to a player: a French screen with one English line is a blemish, a
 * French screen reading 'menus.title.newCareer' is a bug report.
 */

import en from '../locales/en.json'

export type Lang = 'en' | 'fr' | 'es' | 'it' | 'ja' | 'af'

/** The languages offered, in the order the picker shows them. `label` is in the
 *  language itself, because somebody looking for French is looking for
 *  "Français" rather than for the French word an English speaker would use. */
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'it', label: 'Italiano', short: 'IT' },
  { code: 'ja', label: '日本語', short: 'JA' },
  { code: 'af', label: 'Afrikaans', short: 'AF' },
]

/** How each language writes 12345.67 - the tag handed to toLocaleString. */
const NUMBER_LOCALE: Record<Lang, string> = {
  en: 'en-GB', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', ja: 'ja-JP', af: 'af-ZA',
}

type Dict = Record<string, unknown>
/** English rides in the main bundle - it is the fallback for every missing
 *  key and the language of the save's paperwork (tIn('en')), so it can never
 *  be absent. EVERY OTHER LANGUAGE IS ITS OWN CHUNK, fetched when chosen:
 *  five static dictionaries took the bundle from 1.65MB to 2.8MB, which is a
 *  Japanese dictionary shipped to every French phone. Vite splits each
 *  import() below into a hashed asset; the web build's service worker caches
 *  all of them at install, so every language works offline. */
const DICTS: Partial<Record<Lang, Dict>> = { en: en as Dict }
const LOADERS: Record<Lang, () => Promise<{ default: unknown }>> = {
  en: () => Promise.resolve({ default: en }),
  fr: () => import('../locales/fr.json'),
  es: () => import('../locales/es.json'),
  it: () => import('../locales/it.json'),
  ja: () => import('../locales/ja.json'),
  af: () => import('../locales/af.json'),
}

/** Load a dictionary if it is not already here. Safe to race, safe offline:
 *  a fetch that fails leaves the game on the language it was on. */
export async function ensureLang(lang: Lang): Promise<boolean> {
  if (DICTS[lang]) return true
  try {
    DICTS[lang] = (await LOADERS[lang]()).default as Dict
    return true
  } catch {
    return false
  }
}

const STORAGE_KEY = 'rm-lang'

let current: Lang = 'en'
const listeners = new Set<() => void>()

/** Read the stored choice, or take the browser's hint the first time. */
export function initLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (LANGS.some(l => l.code === saved)) current = saved as Lang
    else {
      // no stored choice: honour the device, but only for a language we have
      const nav = (navigator.language || 'en').slice(0, 2).toLowerCase()
      current = LANGS.some(l => l.code === nav) ? (nav as Lang) : 'en'
    }
  } catch {
    current = 'en'
  }
  // set on the way out of both branches, so the very first paint carries the
  // right lang attribute for the screen reader and the hyphenation rules
  try { document.documentElement.lang = current } catch { /* no DOM in a probe */ }
  return current
}

export const getLang = (): Lang => current
/** The BCP 47 tag for the language on screen, for the toLocaleString calls
 *  the UI makes itself. With no argument they follow the DEVICE, so a French
 *  game on an English phone wrote 15,249 seats where every number that came
 *  through t() said 15 249 (UI QA, 1.8.0). */
export const localeTag = (): string => NUMBER_LOCALE[current]

/**
 * ---- WHICH WORLD THE READER IS IN ----
 *
 * Owner, 7 Sep: "do the french spanish and italian gendered strings."
 *
 * "Player" has no gender, but the copy around it does: "he was promised", "his
 * agent", "a man short". French, Spanish and Italian go further - the noun
 * itself is gendered (joueur / joueuse), the article agrees with it (le / la),
 * the adjective agrees with it (blessé / blessée) - and a sentence rewritten to
 * dodge all of that reads like a legal notice. Every language needs a second
 * string, and this is how it is selected.
 *
 * A key may carry a sibling with an `_f` suffix. In a women's world t() looks
 * for the sibling first and falls back to the plain key; in a men's world the
 * sibling is never read. Fragments spliced in through `_k` and `_l` variables
 * go through the same lookup, so a composed story is feminine all the way
 * down. A language adds `_f` siblings only where its own text needs them, and
 * langparity treats them as optional rather than as keys every language owes.
 *
 * WHAT STAYS MASCULINE, ON PURPOSE. A string whose subject is the manager, a
 * coach, a scout, a referee or a bystander keeps its pronoun, because the game
 * genders its staff fifty-fifty in a women's world (gender.ts staffGender) and
 * has no per-person string to pick. scripts/womensvoice.ts counts what is left
 * and names it, so the gap is measured rather than forgotten.
 *
 * The world is set by the store whenever a career opens, from the save's own
 * gender, so a men's career loaded after a women's one reads as a men's career.
 */
export type World = 'm' | 'w'
let world: World = 'm'
export const setWorld = (g: World): void => { world = g }

/**
 * THE SECOND AXIS: WHO THE STRING IS ABOUT.
 *
 * `_f` answers "are the players women?". It says nothing about the manager,
 * whose fans say "give him two seasons", or about the scout who "files his
 * report", because the game genders those people one at a time - the manager
 * by a choice at career start, staff by a coin (gender.ts staffGender). So a
 * key may also carry a `_w` sibling, read when the SUBJECT of the string is a
 * woman, and a `_fw` sibling for the rare string about both.
 *
 * The subject is `vars.g` when the caller names one - a story about the scout
 * is filed with the scout's gender, and it stays in the save with the story -
 * and the manager's own gender otherwise, so the fan chatter and the CV lines
 * need no plumbing at all. Most specific sibling first:
 *
 *     women's world, woman subject   _fw  _f  _w  key
 *     women's world, man subject      _f  key
 *     men's world,   woman subject    _w  key
 *     men's world,   man subject      key
 */
let mgr: World = 'm'
export const setManagerGender = (g: World): void => { mgr = g }
/** Every suffix a key may carry; probes treat these keys as optional siblings. */
export const SIBLING = /_(f|w|fw)$/
export const baseKey = (key: string): string => key.replace(SIBLING, '')
const subjectOf = (vars?: Vars): World => (vars?.g === 'w' ? 'w' : vars?.g === 'm' ? 'm' : mgr)
// Most specific first, and the empty string last: every list ends at the base
// key, so a language that wrote no sibling for a line still renders the line.
const SUFFIX_FW = ['_fw', '_f', '_w', ''] as const
const SUFFIX_F = ['_f', ''] as const
const SUFFIX_W = ['_w', ''] as const
const SUFFIX_NONE = [''] as const
function suffixesFor(subject: World): readonly string[] {
  if (world === 'w') return subject === 'w' ? SUFFIX_FW : SUFFIX_F
  return subject === 'w' ? SUFFIX_W : SUFFIX_NONE
}

/** The feminine sibling of a key, if the world and the dictionary both have one. */
function lookupForWorld(dict: Dict | undefined, key: string, subject: World = mgr): unknown {
  for (const s of suffixesFor(subject)) {
    const v = lookup(dict, s ? `${key}${s}` : key)
    if (v !== undefined) return v
  }
  return undefined
}

export function setLang(lang: Lang): void {
  if (lang === current) return
  // a dictionary already here switches instantly; one that is not is fetched
  // first, and only a fetch that lands switches - offline with an uncached
  // language, the game stays legible in the language it was on
  if (DICTS[lang]) { commitLang(lang); return }
  void ensureLang(lang).then(okay => { if (okay) commitLang(lang) })
}

function commitLang(lang: Lang): void {
  current = lang
  try { localStorage.setItem(STORAGE_KEY, lang) } catch { /* private mode */ }
  // the <html lang> matters to a screen reader and to line breaking
  try { document.documentElement.lang = lang } catch { /* no DOM in a probe */ }
  for (const fn of listeners) fn()
}

/** Subscribe to language changes (the store re-renders the tree on one). */
export function onLangChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function lookup(dict: Dict | undefined, key: string): unknown {
  let node: unknown = dict
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return node
}

/**
 * The ending on an ordinal, in a given language.
 *
 * ENGLISH PICKS ON THE LAST DIGIT - 1st, 22nd, 33rd - with the 11th-to-13th
 * exception. FRENCH DOES NOT: only 1 takes "er", and 21 is "21e", not "21er".
 * Applying the English rule to French produced exactly that, on the half-term
 * report card and everywhere ord() was already used.
 *
 * So which rule to use is itself a property of the language and lives in the
 * dictionary: _meta.ordByDigit is set for English and empty for French.
 */
function ordSuffix(n: number, lang: Lang = current, fem = false): string {
  const d = DICTS[lang] ?? DICTS.en!
  const byDigit = !!lookup(d, '_meta.ordByDigit')
  const abs = Math.abs(n)
  let key = 'common.ordN'
  if (lookup(d, '_meta.ordRule') === 'af') {
    // AFRIKAANS ENDS ON THE LAST WORD OF THE NUMBER: eerste, agtste and every
    // ten from twintigste up take "ste", so 21ste and 100ste; the rest take
    // "de" (tweede, derde, elfde, negentiende). ord1 carries "ste", ordN "de".
    const v = abs % 100
    key = v === 0 || v >= 20 || v === 1 || v === 8 ? 'common.ord1' : 'common.ordN'
  } else if (byDigit) {
    const v = abs % 100
    const d = v > 10 && v < 14 ? 0 : abs % 10
    key = d === 1 ? 'common.ord1' : d === 2 ? 'common.ord2' : d === 3 ? 'common.ord3' : 'common.ordN'
  } else if (abs === 1) {
    key = 'common.ord1'
  }
  // A FEMININE NOUN takes its own ending where the language has one (ord1F,
  // ordNF: 5.ª temporada, 5ª stagione, 1re place); ord2 and ord3 are English
  // only and fall through to the plain key
  const s = (fem ? lookup(DICTS[lang], `${key}F`) : undefined) ?? lookup(DICTS[lang], key) ?? lookup(DICTS.en, key)
  return typeof s === 'string' ? s : ''
}

/** Filled into {braces}. Numbers are localised; everything else is inserted as
 *  given, because a club name is a club name in any language. */
export type Vars = Record<string, string | number>

/** One dictionary entry rendered: a plain string, or a { one, other } plural
 *  picked on vars.n. Shared by t() and by the _l list fragments, which is the
 *  whole point - a fragment inside a list gets the same plural rules as a
 *  sentence, and "1 semaine" against "2 semaines" is exactly the case that
 *  showed the list path had quietly skipped them. */
/** Each language's own line between one and many, in ONE place (1.8.1). t()
 *  carried a second copy that knew only French and English, so Japanese took
 *  the singular at n = 1 at the top level and never inside a list fragment:
 *  the same entry could read two ways depending on which path drew it.
 *
 *  Japanese has no grammatical plural, but its dictionary carries eighteen
 *  hand-written `one` forms that say something the `other` cannot ("1週間の
 *  安静、次戦は欠場" rather than "about {n} weeks"). The top level, which
 *  draws nearly every string, has always shown them at n = 1, so that is the
 *  rule both paths now keep: French counts 0 as singular, everyone else
 *  splits at exactly one. */
function isOne(lang: Lang, n: number): boolean {
  return lang === 'fr' ? Math.abs(n) < 2 : n === 1
}

function render(entry: unknown, vars: Vars | undefined, lang: Lang): string | null {
  if (typeof entry === 'string') return fill(entry, vars, lang)
  if (entry && typeof entry === 'object' && 'other' in (entry as object)) {
    const forms = entry as { one?: string; other: string }
    const n = Number(vars?.n ?? 0)
    // each language's own line between one and many: see isOne
    return fill(isOne(lang, n) && forms.one ? forms.one : forms.other, vars, lang)
  }
  return null
}

/** FRENCH ELIDES before a vowel: "de Antoine" is d'Antoine, "que Élodie" is
 *  qu'Élodie. The sentence cannot know the name, so it is settled here, once
 *  the value is in. H and Y are left alone: aspirate or not is per name. The
 *  letter before is captured, not looked behind for: older iOS has no
 *  lookbehind and would refuse the whole script. */
const ELIDE = /(^|[^\p{L}])([Dd]|[Qq]u)e \{(\w+)\}/gu
const VOWEL_FIRST = /^[aàâeéèêëiîïoôuûùœ]/i

function fill(text: string, vars?: Vars, lang: Lang = current): string {
  if (!vars) return text
  const value = (whole: string, name: string): string => {
    // AN ENGLISH POSSESSIVE STAYS IN ENGLISH (1.7.4). The gossip column stores
    // shortPoss as "Bath's" (model.poss), and every other language was
    // printing it as it came: "le nouveau maillot Bath's", "Bath'sの". Each
    // translation already places the club name where the possessive goes, so
    // outside English it is the name in that language's own possessive: "de
    // Bath", "Bath se", and the bare name where the sentence brings its own
    // ("di {shortPoss}", "{shortPoss}の").
    if (name === 'shortPoss' && lang !== 'en' && vars.short != null) {
      const club = String(vars.short)
      return lang === 'fr' ? (VOWEL_FIRST.test(club) ? `d'${club}` : `de ${club}`) : lang === 'af' ? `${club} se` : club
    }
    // A LIST OF COMPETITIONS, marked by _cl: a JSON array of English names,
    // each put into the reader's language and joined the way that language
    // lists things ("the Premiership and the Cup", "la Premiership et la
    // Coupe"). A save written before a line used it carries the English
    // string under the bare name, so that is read when the _cl one is absent.
    if (name.endsWith('_cl')) {
      const raw = vars[name] ?? vars[name.slice(0, -3)]
      if (raw == null) return whole
      try {
        const names = JSON.parse(String(raw)) as string[]
        if (!Array.isArray(names)) return String(raw)
        const labels = names.map(n => compLabel(n, lang) ?? n)
        if (labels.length < 2) return labels[0] ?? ''
        const sep = (lookup(DICTS[lang], 'common.listSep') ?? ', ') as string
        const and = (lookup(DICTS[lang], 'common.listAnd') ?? lookup(DICTS.en, 'common.listAnd') ?? ' and ') as string
        return labels.slice(0, -1).join(sep) + and + labels[labels.length - 1]
      } catch { return String(raw) }
    }
    // A ROW LIST A SAVE FILED UNDER AN OLDER NAME (1.8.2). The backroom and
    // scouting stories now set their lists one to a line ({men_ll}, {list_ll});
    // a story filed before carries the same list as men_l, or as a plain
    // string under the bare name, and reads it rather than printing a hole.
    // A TEAM THAT IS A NATION, marked by a _n twin holding its code (1.8.5).
    // The story stores the English name under the plain variable, as data
    // that does not change with the screen; the reader's language names the
    // country here. A save from before keeps whatever it stored.
    const code = vars[`${name}_n`]
    if (typeof code === 'string') {
      const own = lookup(DICTS[lang], `nation.${code}`) ?? lookup(DICTS.en, `nation.${code}`)
      if (typeof own === 'string') return own
    }
    // A WHOLE SENTENCE FRAGMENT, marked by a _j twin: a JSON { k, ...vars }
    // rendered in the reader's language (1.8.5), for a line that has its own
    // variables and so cannot ride a _k. The plain variable holds the English
    // as data; a save from before has only that, and reads it.
    const frag = vars[`${name}_j`]
    if (typeof frag === 'string') {
      try {
        const o = JSON.parse(frag) as { k?: unknown } & Vars
        if (o && typeof o.k === 'string') {
          const { k, ...fv } = o
          const own = lookupForWorld(DICTS[lang], k, subjectOf(fv as Vars))
          const txt = own ?? lookupForWorld(DICTS.en, k, subjectOf(fv as Vars))
          const out = render(txt, fv as Vars, own === undefined ? 'en' : lang)
          if (out != null) return out
        }
      } catch { /* a mangled fragment falls through to the stored English */ }
    }
    // {x_of} is {x_o} beside a feminine noun and {x_on} is the same number
    // with no ending at all (a Japanese count is not a rank, 位). Both read the
    // value the story filed as x_o, so saves from before need nothing new.
    const form = /_o[fn]$/.test(name) ? name.slice(-1) : ''
    const v = vars[name] ?? (form ? vars[name.slice(0, -1)] : undefined) ?? (name.endsWith('_ll')
      ? (vars[name.slice(0, -1)] != null ? vars[name.slice(0, -1)] : vars[name.slice(0, -3)])
      : undefined)
    if (v == null) return whole
    // A VARIABLE THAT IS ITSELF A KEY, marked by a _k suffix on its name.
    //
    // News stories are saved as a key plus variables, and some of those
    // variables are fragments of the sentence that vary - "sky-high: silverware
    // is demanded" against "modest: steady the ship". Storing the English
    // fragment would put English back inside a French paragraph, which is the
    // exact bug this whole mechanism exists to remove; giving every combination
    // its own key would multiply four stories into forty.
    //
    // So a `_k` variable holds a key and is looked up in the reader's language
    // on the way in. One level only - a fragment cannot carry fragments - which
    // keeps this a substitution rather than a template language. Fragments go
    // through lookupForWorld like the story itself, so a women's career gets
    // the `_f` sibling of "Player of the Month" and not just of the headline.
    if (name.endsWith('_k') && typeof v === 'string') {
      const own = lookupForWorld(DICTS[lang], v, subjectOf(vars))
      const frag = own ?? lookupForWorld(DICTS.en, v, subjectOf(vars))
      // a competition's English name travels in comp_k on some stories; an
      // English fallback takes the English plural line, as it does in t()
      return render(frag, vars, own === undefined ? 'en' : lang) ?? compLabel(v, lang)
    }
    // A LIST OF TRANSLATED FRAGMENTS, marked by a _l suffix.
    //
    // Several stories name a group of players and say something about each -
    // "Dupont (FL), rusty for 2 weeks". The clause is per-man, so it cannot be
    // hoisted out of the list into the sentence around it, and a plain joined
    // string freezes whatever language it was built in.
    //
    // So a _l variable holds a JSON array of { k, ...vars } objects: each is
    // rendered like any other key, in the reader's language, and they are joined
    // with the list separator that language uses. Malformed JSON renders as the
    // raw string rather than throwing, because this is a save file and a save
    // file outlives the code that wrote it.
    // AN ORDINAL, marked by _o. English needs 1st/2nd/3rd/4th picked per number
    // and French answers 1er then e for everything else, so this cannot be
    // formatted before the story is filed - the reader's language decides it.
    // Dropping the suffix entirely was the first attempt and it made the
    // English worse ("League: 4"), which is not a trade this change may make.
    if (form === 'n') return String(v)
    if (name.endsWith('_o') || form === 'f') {
      const num = Number(v)
      if (Number.isFinite(num)) return `${num}${ordSuffix(num, lang, form === 'f')}`
    }
    // _ll joins one to a line instead - a power-rankings table, a squad list,
    // anything that is a column rather than a sentence. Checked FIRST, because
    // '_ll' also ends with '_l'.
    if ((name.endsWith('_ll') || name.endsWith('_l')) && typeof v === 'string') {
      try {
        const items = JSON.parse(v) as { k: string; [x: string]: string | number }[]
        if (!Array.isArray(items)) return v
        const sep = name.endsWith('_ll') ? '\n' : (lookup(DICTS[lang], 'common.listSep') ?? ', ') as string
        return items.map(it => {
          // a row names its own subject when it has one, else the list's
          const sub = subjectOf(it.g !== undefined ? (it as Vars) : vars)
          const frag = lookupForWorld(DICTS[lang], it.k, sub) ?? lookupForWorld(DICTS.en, it.k, sub)
          return render(frag, it as Vars, lang) ?? it.k
        }).join(sep)
      } catch { return v }
    }
    if (typeof v === 'string' && COMP_VARS.has(name)) return compLabel(v, lang)
    if (name === 'host' && typeof v === 'string' && TOUR_HOST[v]) return tourHost(v, lang)
    // A YEAR IS NOT A QUANTITY (1.8.4 RC): "until the end of 2,027" was a
    // contract year put through the thousands separator. {until} carries the
    // same contract year in the transfer and renewal stories ("until 2,029",
    // release QA after 1.8.16).
    if ((name === 'year' || name === 'until') && typeof v === 'number') return String(v)
    return typeof v === 'number' ? v.toLocaleString(NUMBER_LOCALE[lang]) : String(v)
  }
  const elided = lang !== 'fr' ? text : text.replace(ELIDE, (_m, before: string, stem: string, name: string) => {
    const v = value(`{${name}}`, name)
    return `${before}${stem}${VOWEL_FIRST.test(v) ? "'" : 'e '}${v}`
  })
  return elided.replace(/\{(\w+)\}/g, value)
}

/**
 * A COMPETITION'S NAME IN THE READER'S LANGUAGE.
 *
 * state.comps[id].name and .short are English, built once and saved, and news
 * stories carry them as plain variables - so the French Team of the Week read
 * "FRENCH ELITE 2" above "ÉQUIPE TYPE". Rather than migrate every save and
 * every stored story, the English name is the key: compName.* (by id) and
 * compShort.* (by distinct short) hold it in en.json, and this looks the
 * English string up and answers in `lang`. Anything it does not recognise - a
 * club name, a fallback already in the reader's language - comes back as
 * given. The tour's name carries its host, which is a nation and is localised
 * as one.
 */
let COMP_INDEX: Map<string, string> | null = null
const TOUR_NAME = /^(Women's )?British & Irish Isles Tour of (.+)$/
const TOUR_HOST: Record<string, string> = { 'New Zealand': 'NZL', 'South Africa': 'RSA', Australia: 'AUS' }
function compIndex(): Map<string, string> {
  if (!COMP_INDEX) {
    const idx = new Map<string, string>()
    const add = (ns: string, key: (k: string) => string) => {
      const d = lookup(DICTS.en, ns)
      if (!d || typeof d !== 'object') return
      for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
        if (typeof v === 'string' && !v.includes('{')) idx.set(v, key(k))
      }
    }
    // shorts first, so a full name that equals a short (Continental Cup) is
    // answered as the full name
    add('compShort', k => `compShort.${k}`)
    add('compName', k => `compName.${k}`)
    COMP_INDEX = idx
  }
  return COMP_INDEX
}
const tourHost = (host: string, lang: Lang): string => {
  const code = TOUR_HOST[host]
  const s = code ? lookup(DICTS[lang], `nation.${code}`) ?? lookup(DICTS.en, `nation.${code}`) : undefined
  return typeof s === 'string' ? s : host
}
export function compLabel(name: string, lang?: Lang): string
export function compLabel(name: string | undefined | null, lang?: Lang): string | undefined
export function compLabel(name: string | undefined | null, lang: Lang = current): string | undefined {
  if (!name) return name ?? undefined
  // a story filed before 1.9.15 carries the name with its article ("The
  // Southern Championship"): read it as the name without
  const key = compIndex().get(name) ?? compIndex().get(name.replace(/^The /, ''))
  if (key) {
    const s = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key)
    return typeof s === 'string' ? s : name
  }
  const m = TOUR_NAME.exec(name)
  if (m) {
    const k = m[1] ? 'compName.w_lions' : 'compName.lions'
    const s = lookup(DICTS[lang], k) ?? lookup(DICTS.en, k)
    return typeof s === 'string' ? s.replace('{host}', tourHost(m[2], lang)) : name
  }
  return name
}
/** Variables that carry a competition's English name into a sentence. */
const COMP_VARS = new Set(['comp', 'league', 'tour', 'comp_k'])

/** Names that were looked up and were not there. Read by scripts/i18nprobe.ts,
 *  and printed once each in dev so a missing key is noticed rather than
 *  silently papered over by the English fallback. */
export const missing = new Set<string>()

/**
 * The whole API.
 *
 * `t('menus.title.newCareer')` - plain.
 * `t('squad.count', { n: 3 })` - interpolated.
 * `t('squad.injured', { n })` with a value shaped `{ one, other }` - plural.
 */
export function t(key: string, vars?: Vars): string {
  const subject = subjectOf(vars)
  let entry = lookupForWorld(DICTS[current] ?? DICTS.en!, key, subject)
  // the plural line follows the dictionary the words came from: an English
  // fallback inside a Japanese game still says "1 week", not "1 weeks"
  let from: Lang = DICTS[current] ? current : 'en'
  if (entry === undefined && current !== 'en') {
    from = 'en'
    if (!missing.has(key)) {
      missing.add(key)
      if (import.meta.env?.DEV) console.warn(`[i18n] ${current} is missing "${key}", falling back to English`)
    }
    entry = lookupForWorld(DICTS.en, key, subject)
  }
  if (entry === undefined) {
    // English itself does not have it: that is a bug in the code, not in a
    // translation, and it must be loud rather than rendered
    missing.add(key)
    if (import.meta.env?.DEV) console.error(`[i18n] no such key "${key}"`)
    return key
  }
  // plural: { one, other }. English splits at n === 1, and French keeps the
  // singular for 0 as well ("0 blessure"): isOne.
  if (typeof entry === 'object' && entry !== null && 'other' in (entry as object)) {
    const forms = entry as { one?: string; other: string }
    const n = Number(vars?.n ?? 0)
    return fill(isOne(from, n) && forms.one ? forms.one : forms.other, vars)
  }
  if (typeof entry !== 'string') return key
  return fill(entry, vars)
}

/**
 * A number with its ordinal ending: 1st, 2nd, 3rd, 11th - 1er, 2e, 11e.
 *
 * Deliberately NOT the same function as gossip.ordinal(), which the engine uses
 * inside stored news bodies. Those sentences are written once, in English, and
 * saved into the career; giving them French endings would produce "You finished
 * 3e" inside an otherwise English paragraph. This one is for the interface,
 * where the whole line is translated.
 *
 * The 11th-to-13th exception is an English rule and costs nothing elsewhere:
 * French answers "e" for all three anyway.
 */
export function ord(n: number): string {
  return `${n}${ordSuffix(n)}`
}

/** A position's full name, in the reader's language. model.POS_NAMES stays
 *  English because it is used inside stored news bodies. */
export const posName = (pos: string): string => t(`pos.${pos}`)

/** Values that are STORED in English - an attribute key, a personality, a trait
 *  name - shown in the reader's language. The stored value never changes: it is
 *  what the engine matches on and it is inside every save already. */
export const attrName = (k: string): string => t(`attrs.${k}`)

/**
 * ---- A NUMBER WITH A WORD ON IT (owner, v1.7.0) ----
 *
 * Competitor read: every attribute on their player page carries a word as
 * well as a figure - "Monumental 18", "Limited 4" - and the word is what
 * does the work. You know instantly that 18 is exceptional without having
 * been told the scale, and a page full of bare numbers only reads to
 * somebody who already knows the game reads out of twenty.
 *
 * Ours are shown out of a hundred (fineAttr), so these are nine bands across
 * that. SHORT ON PURPOSE: they sit beside the figure in a three-column grid
 * that becomes two columns on a phone, and a long word there would push the
 * attribute's own name off the row.
 */
const ATTR_BANDS: readonly (readonly [number, string])[] = [
  [94, 'attrBand.superb'], [85, 'attrBand.elite'], [75, 'attrBand.strong'],
  [65, 'attrBand.good'], [55, 'attrBand.solid'], [45, 'attrBand.fair'],
  [35, 'attrBand.modest'], [25, 'attrBand.weak'], [0, 'attrBand.poor'],
]

/** The word for an attribute shown out of a hundred. */
export const attrBand = (v: number): string =>
  t(ATTR_BANDS.find(([floor]) => v >= floor)?.[1] ?? 'attrBand.poor')

/** Which of the nine bands, 0 (poor) to 8 (superb), for colouring. */
export const attrBandIndex = (v: number): number => {
  const i = ATTR_BANDS.findIndex(([floor]) => v >= floor)
  return i < 0 ? 0 : ATTR_BANDS.length - 1 - i
}
export const persName = (p: string): string => t(`pers.${p}`)
export const traitName = (name: string): string => t(`traits.${name}`)

/** For a probe, or anything that needs a language it is not currently in. */
export function tIn(lang: Lang, key: string, vars?: Vars): string {
  const prev = current
  current = lang
  try { return t(key, vars) } finally { current = prev }
}
