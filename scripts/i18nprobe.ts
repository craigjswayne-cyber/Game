// Probe: the second language is a translation, not a half-finished one.
//
// Three things go wrong when a game is localised, and all three are silent:
//
//   1. A key is used in code and exists in no dictionary at all. English
//      renders 'menu.tagline' instead of a strapline, and nobody notices until
//      it is on a phone.
//   2. A key exists in English and not in French. The fallback hides it, so the
//      French title screen has one English line on it and the build is green.
//   3. A placeholder is dropped or misspelt in translation. "{manager}" becomes
//      "{mananger}", the fill leaves it as literal braces, and a French player
//      reads "Reprendre - {mananger}, Toulouse".
//
// None of those throws. All three are a bug report from a paying customer, so
// they are assertions here instead.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import en from '../src/locales/en.json'
import fr from '../src/locales/fr.json'
import es from '../src/locales/es.json'
import it from '../src/locales/it.json'
import ja from '../src/locales/ja.json'
import af from '../src/locales/af.json'
import { LANGS, ensureLang, tIn, type Lang, SIBLING, baseKey } from '../src/game/i18n'
import { ok, done } from './lib/probe'

type Dict = Record<string, unknown>
const DICTS: Record<string, Dict> = { en: en as Dict, fr: fr as Dict, es: es as Dict, it: it as Dict, ja: ja as Dict, af: af as Dict }

/** Every leaf path in a dictionary, ignoring the _meta block and flattening a
 *  plural entry to the key that holds it rather than to its forms. */
function leaves(d: Dict, prefix = ''): string[] {
  const out: string[] = []
  for (const [k, v] of Object.entries(d)) {
    if (!prefix && k === '_meta') continue
    const path = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') out.push(path)
    else if (v && typeof v === 'object') {
      const o = v as Dict
      if ('other' in o) out.push(path)             // a plural: one key, two forms
      else out.push(...leaves(o, path))
    }
  }
  return out
}

/** The {names} inside a string, or inside every form of a plural. */
function slots(d: Dict, key: string): Set<string> {
  let node: unknown = d
  for (const part of key.split('.')) node = (node as Dict)?.[part]
  const texts = typeof node === 'string'
    ? [node]
    : Object.values((node ?? {}) as Record<string, string>).filter(v => typeof v === 'string')
  const out = new Set<string>()
  // the three forms of one nation (nationVars: the name, with its article, and
  // capitalised) are one slot: a language picks the form its grammar needs,
  // "du Japon" and "de l'Angleterre" are not one pattern (1.9.15)
  for (const s of texts) for (const m of s.matchAll(/\{(\w+)\}/g)) // {x_of} and {x_on} are the {x_o} slot: a feminine ending, or none
    out.add(/^nation(The|Cap)?_k$/.test(m[1]) ? 'nation_k' : m[1].replace(/_o[fn]$/, '_o'))
  return out
}

// ---- what the code actually asks for -------------------------------------
const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.tsx?$/.test(name)) files.push(p)
  }
}
walk('src')

/** Comments stripped, because i18n.ts documents itself with example keys -
 *  t('menus.title.newCareer') and friends - and a probe that reports those as
 *  broken call sites is a probe nobody will keep. */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const used = new Set<string>()
const dynamic = new Set<string>()
for (const f of files) {
  const src = code(readFileSync(f, 'utf8'))
  for (const m of src.matchAll(/\bt\(\s*'([\w.]+)'/g)) used.add(m[1])
  // t(`titles.${cur.screen}`) - the prefix is checkable even when the tail is
  // not, and an unknown prefix is as broken as an unknown key
  for (const m of src.matchAll(/\bt\(\s*`([\w.]*)\$\{/g)) dynamic.add(m[1])
  // AND ANY TEMPLATE LITERAL THAT LOOKS LIKE A KEY, wherever it sits.
  //
  // Three shapes have turned up so far and only the first was covered: a
  // fragment variable (`verdict_k: \`news.htGrade${grade}\``), a key built into
  // a local first (`const tailKey = \`news.${won ? 'aWonLine' : 'aLostLine'}
  // ${n}\``), and one assembled inside a map. Rather than chase the position,
  // match the VALUE: a backtick string whose first characters are a namespace
  // and a dot, followed by an interpolation, is a computed key.
  for (const m of src.matchAll(/`([a-z][\w]*\.[\w.]*)\$\{/gi)) dynamic.add(m[1])
}

const enKeys = new Set(leaves(en as Dict))
ok(used.size > 20, `the sweep found call sites at all (${used.size} static keys in ${files.length} files)`)

const orphans = [...used].filter(k => !enKeys.has(k))
ok(orphans.length === 0, `every key in the code is in en.json${orphans.length ? ': missing ' + orphans.slice(0, 6).join(', ') : ''}`)

// THE OTHER DIRECTION. A key in en.json that nothing asks for is either dead
// weight or - far more often - a replacement that was written into the
// dictionary and then never wired into the screen, which is how a half-done
// extraction passes every check above. Namespaces reached by a computed key are
// exempt, since their members are unreachable by a text search.
{
  // A computed prefix is a raw string, not a namespace path: t(`titles.${s}`)
  // gives "titles." and t(`squad.status${id}`) gives "squad.status", and the
  // second one reaches squad.statusKey without any dot after it. Both are
  // exempt by string prefix rather than by first segment.
  const blob = files.map(f => readFileSync(f, 'utf8')).join('\n')
  // Suffixes the code appends to a key it already has. Read out of the source
  // rather than listed by hand, so a new one cannot be forgotten.
  const SUFFIXED = [...new Set(
    [...blob.matchAll(/\$\{[^`{}]*\}([A-Za-z][\w]*)`/g)].map(m => m[1]),
  )].filter(sfx => sfx.length > 2)
  const idle = [...enKeys].filter(k => {
    if ([...dynamic].some(p => p && k.startsWith(p))) return false
    // A FEMININE SIBLING is read by t() in a women's world whenever its base key
    // is (i18n.ts setWorld); the string `key_f` appears nowhere in the code.
    if (SIBLING.test(k)) k = baseKey(k)
    // A news story's subject key is its body key with Subj on the end - see
    // newsSubject() in model.ts. Only the body key is ever written down, so the
    // subject is reachable exactly when its body is, and looking for it
    // literally finds nothing. Checked against the body rather than waved
    // through: a Subj with no story behind it is still dead weight.
    if (k.startsWith('news.') && k.endsWith('Subj')) {
      const body = k.slice(0, -4)
      return !blob.includes(`'${body}'`) && !blob.includes(`\`${body}`)
    }
    // A KEY BUILT BY PUTTING A SUFFIX ON ANOTHER ONE. The board objectives are
    // named `${def.text(state)}Head`, so objectives.triesHead is reachable
    // exactly when objectives.tries is - and no text search will ever find it,
    // because the string "objectives.triesHead" appears nowhere. Same shape as
    // the Subj rule above and checked the same way: the suffix is only a pass
    // if the key it hangs off is itself used.
    for (const suf of SUFFIXED) {
      if (!k.endsWith(suf)) continue
      const stem = k.slice(0, -suf.length)
      if (blob.includes(`'${stem}'`) || blob.includes(`\`${stem}`)) return false
    }
    return !blob.includes(`'${k}'`) && !blob.includes(`\`${k}`)
  })
  ok(idle.length === 0, `no key sits in en.json unused${idle.length ? ` (${idle.length}): ${idle.slice(0, 8).join(', ')}` : ''}`)
}

// a dynamic key's prefix must name a real namespace, or the whole family is dead
for (const prefix of dynamic) {
  const hit = prefix !== '' && [...enKeys].some(k => k.startsWith(prefix))
  ok(hit, `the computed key t(\`${prefix}\${...}\`) reaches keys that exist`)
}

// ---- and every language answers the same questions ------------------------
for (const { code, label } of LANGS) {
  if (code === 'en') continue
  const d = DICTS[code]
  const theirs = new Set(leaves(d))

  // `_f` siblings are optional per language - langparity checks the ones a language has
  const gaps = [...enKeys].filter(k => !SIBLING.test(k) && !theirs.has(k))
  ok(gaps.length === 0, `${label} has every key English has${gaps.length ? ` (${gaps.length} missing: ${gaps.slice(0, 6).join(', ')})` : ''}`)

  const stale = [...theirs].filter(k => !SIBLING.test(k) && !enKeys.has(k))
  ok(stale.length === 0, `${label} has no keys English has dropped${stale.length ? ': ' + stale.slice(0, 6).join(', ') : ''}`)

  const bad: string[] = []
  for (const k of enKeys) {
    if (SIBLING.test(k) || !theirs.has(k)) continue
    const a = slots(en as Dict, k)
    const b = slots(d, k)
    if (a.size !== b.size || [...a].some(x => !b.has(x))) bad.push(`${k} [${[...a]}] vs [${[...b]}]`)
  }
  ok(bad.length === 0, `${label} carries the same placeholders${bad.length ? ': ' + bad.slice(0, 4).join(' | ') : ''}`)

  // nothing renders as a raw key or an empty box.
  //
  // EXCEPT common.nothing, which is the ONE sanctioned empty string in the
  // game. A story writes `merc_k: merc ? 'news.wMerc1' : 'common.nothing'` so
  // that a clause either appears or does not, and the absent side has to render
  // as nothing at all. One key rather than a naming rule, because the first
  // attempt exempted every key ending None and there are already keys called
  // finishersNone and prepNone that mean "none" and say so out loud.
  const BLANK_OK = 'common.nothing'
  // A `_f` sibling has no English behind it to fall back on, so it is read
  // straight from this language's file: blank is the only way it can fail.
  const leafText = (k: string): string => {
    const v = k.split('.').reduce<unknown>((o, part) => (o && typeof o === 'object' ? (o as Dict)[part] : undefined), d)
    return typeof v === 'string' ? v : 'plural'
  }
  const blanks = [...theirs].filter(k =>
    k !== BLANK_OK && (SIBLING.test(k)
      ? leafText(k).trim() === ''
      : (tIn(code as Lang, k).trim() === '' || tIn(code as Lang, k) === k)))
  ok(blanks.length === 0, `${label} has no blank or unresolved strings${blanks.length ? ': ' + blanks.slice(0, 4).join(', ') : ''}`)
}

// ---- the two things a fill has to get right -------------------------------
{
  const line = tIn('fr', 'menu.continue', { manager: 'A. Gaffer', club: 'RC Toulouse' })
  ok(line.includes('A. Gaffer') && line.includes('RC Toulouse'), `French interpolates: "${line}"`)
  ok(!/\{\w+\}/.test(line), 'and leaves no unfilled braces behind')
  // a number goes through the locale, so a French screen reads 12 000 rather
  // than 12,000 - the sort of thing that reads as a decimal point to a player
  const wk = tIn('fr', 'menu.savedAt', { season: '2026/27', week: 12000 })
  ok(wk.includes('12') && !wk.includes('12,000'), `French formats numbers its own way: "${wk}"`)
}

// ---- English is a test selector as well as a string -----------------------
//
// Forty browser harnesses find buttons with text=New Career and the like. If a
// tidy-up ever rewords the English side of the dictionary, those go red with a
// timeout and no clue why - so the handful the harnesses depend on are pinned.
{
  const PINNED: [string, string][] = [
    // sentence case since 2.0.0 (owner rule, 6 Dec): text= and has-text ignore
    // case, and the harnesses that matched these exactly now match without case
    ['menu.newCareer', 'New career'],
    ['menu.loadCareer', 'Load career'],
    ['nav.home', 'Home'],
    ['titles.squad', 'Team'],
    ['groups.handbook', "The manager's handbook"],
    ['groups.bug', 'Report a bug'],
    // the new-career wizard, which every browser harness walks through before
    // it can measure anything at all
    ['wizard.confirm', 'Confirm'],
    ['wizard.startCareer', 'Start career'],
    ['wizard.namePlaceholder', 'e.g. A. Gaffer'],
    ['wizard.starPlayer', 'Star player'],  // sentence case since 2.0.0
    ['selection.bestXV', 'Best XV'],
    ['tacticsScreen.tabPrep', 'Prep'],
    // sentence case since the page audit (21 Dec): every harness selects these
    // with text= or has-text, which ignore case, so the pin follows the case
    ['tacticsScreen.tabPlan', 'Game plan'],
    ['groups.tactics', 'Tactics'],
    // match day, which half the harnesses have to walk through to reach a
    // second season: the tunnel, the touchline and the way back out
    ['matchday.kickOff', 'Kick off'],  // sentence case since 2.0.0
    ['matchday.takeField', 'Take the field'],  // sentence case since 2.0.0
    ['matchday.spCalm', 'Calm the nerves'],
    ['matchday.sayNothing', 'Say nothing. Straight out.'],
    ['matchday.startSecondHalf', 'Start second half'],  // sentence case since 2.0.0
    ['matchday.playFinalQuarter', 'Play the final quarter'],  // sentence case since 2.0.0
    ['matchday.continueToResults', 'Continue to results'],  // sentence case since 2.0.0
    ['matchday.matchDaySquad', 'Match-day squad'],  // sentence case since 2.0.0
    ['matchday.optPosts', 'Take the points'],  // sentence case since 2.0.0
    ['matchday.quickPlans', 'Quick game plans'],  // sentence case since 2.0.0
    ['matchday.matchSettings', 'Match settings'],  // sentence case since 2.0.0
    ['matchday.spdFast', 'Fast'],
    ['matchday.stakes', 'The stakes'],  // sentence case since 2.0.0
    ['matchday.storySoFar', 'The story so far'],  // sentence case since 2.0.0
    ['dayroom.treatmentRoom', 'Treatment room'], // sentence case (page audit, 21 Dec)
  ]
  for (const [k, want] of PINNED) {
    ok(tIn('en', k) === want, `en.${k} is still "${want}" (browser harnesses select on it)`)
  }
}

// ONE PLURAL RULE ON BOTH PATHS (1.8.1, manual section 1 tester note 6). A
// { one, other } entry drawn at the top level and the same entry drawn as a
// _k fragment inside another string took different forms in Japanese: t()
// picked `one` at n = 1, render() never did. news.terracesSubj is "{head_k}"
// in every language, so it draws its fragment through render().
{
  // the dictionaries are lazy chunks: load them, or this measures the fallback
  for (const lang of ['ja', 'fr'] as Lang[]) ok(await ensureLang(lang), `${lang} dictionary loads`)
  for (const lang of ['ja', 'en', 'fr'] as Lang[]) {
    for (const n of [0, 1, 2]) {
      const top = tIn(lang, 'dayroom.drawTies', { n })
      const frag = tIn(lang, 'news.terracesSubj', { head_k: 'dayroom.drawTies', n })
      ok(top === frag, `${lang} n=${n}: a plural reads the same at the top level and as a fragment ("${top}")`)
    }
  }
}

done('I18N PROBE', 'both languages answer every question the code asks', { exit: true, blank: false })
