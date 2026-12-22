// ---- THE COMMENTARY BANK IMPORTER (2.0.1 prep, docs/commentary-bank.md) ----
//
// Craig will write new commentary lines from transcriptions of recent matches,
// in our own words, in a spreadsheet with three columns: tag, line_en, notes.
// This checks such a CSV against the English bank and, with --write, adds the
// lines to it.
//
//   npx tsx scripts/importcomm.ts                      its own check (the suite runs this): every bank key
//                                                      is in all six locales, and a sample CSV is judged right
//   npx tsx scripts/importcomm.ts --inventory          the tags, their banks and counts (markdown)
//   npx tsx scripts/importcomm.ts lines.csv            check only: errors and warnings, nothing written
//   npx tsx scripts/importcomm.ts lines.csv --write    check, then add every line to en.json and its bank
//
// A tag is a numbered family of keys in the locale's "comm" section (comm.try1,
// comm.try2, ... is the tag "try") that a bank in src/game/match/lines.ts picks
// from. A new line becomes the family's next key (comm.try27) and is added to
// the bank array that holds the family's last key, so the engine can pick it.
//
// Checked, as errors (nothing is written while any remain):
//   the tag is known and has a bank in lines.ts (a family picked in code needs code)
//   the line is not empty and not already in the bank
//   every {placeholder} is one the family's own lines already use (the code fills
//     only those: a {minute} the code never passes would print as {minute})
//   at most 200 characters (the longest line in the game is 219; most are under 100)
//   no em or en dashes, no "--" (the house style: commas, full stops, colons)
// and as warnings: over 140 characters, American spellings, straight double quotes
// (a quote from a broadcast should be rewritten, not quoted).
//
// After --write: the five other locales need the same keys before langparity
// passes (the new keys are listed), and resultsgolden moves on purpose (a bigger
// bank changes which line the same dice pick, so the hashed text changes; no
// result does), so re-record it and say so.
import { readFileSync, writeFileSync } from 'node:fs'

const EN = 'src/locales/en.json'
const LINES = 'src/game/match/lines.ts'
const LANGS = ['en', 'fr', 'es', 'it', 'af', 'ja'] as const
const MAX = 200, LONG = 140

type Dict = Record<string, unknown>
const comm = (lang: string): Record<string, string> => {
  const d = JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8')) as Dict
  return (d.comm ?? {}) as Record<string, string>
}

/** the numbered families: tag -> its keys, in number order */
function families(c: Record<string, string>): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const k of Object.keys(c)) {
    const m = /^(.*?)(\d+)$/.exec(k)
    if (!m) continue
    const list = out.get(m[1]) ?? []
    list.push(k)
    out.set(m[1], list)
  }
  for (const list of out.values()) list.sort((a, b) => Number(/\d+$/.exec(a)![0]) - Number(/\d+$/.exec(b)![0]))
  return out
}

/** the banks in lines.ts: export name -> the keys in it, with where its literal ends */
function banks(src: string): { name: string; keys: string[]; end: number }[] {
  const out: { name: string; keys: string[]; end: number }[] = []
  const re = /export const (\w+)(?:: [^=]+)? = \[/g
  for (let m; (m = re.exec(src));) {
    let depth = 1, i = re.lastIndex
    while (depth && i < src.length) { if (src[i] === '[') depth++; else if (src[i] === ']') depth--; i++ }
    const body = src.slice(re.lastIndex, i - 1)
    out.push({ name: m[1], keys: [...body.matchAll(/'comm\.([\w]+)'/g)].map(x => x[1]), end: i - 1 })
  }
  return out
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1])

/** the bank a family's lines are picked from: the one holding its last key */
function bankOf(tag: string, keys: string[], bs: ReturnType<typeof banks>) {
  const short = keys.map(k => k)
  for (let i = short.length - 1; i >= 0; i--) {
    const b = bs.find(x => x.keys.includes(short[i]))
    if (b) return b
  }
  return undefined
}

// ---- the inventory -------------------------------------------------------------
function inventory() {
  const src = readFileSync(LINES, 'utf8')
  const bs = banks(src)
  const per = Object.fromEntries(LANGS.map(l => [l, families(comm(l))])) as Record<string, Map<string, string[]>>
  const en = comm('en')
  const rows: string[] = []
  for (const [tag, keys] of [...per.en.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const b = bankOf(tag, keys, bs)
    if (!b) continue
    const ph = [...new Set(keys.flatMap(k => placeholders(en[k] ?? '')))].sort()
    rows.push(`| ${tag} | ${b.name} | ${LANGS.map(l => per[l].get(tag)?.length ?? 0).join(' / ')} | ${ph.map(p => `{${p}}`).join(' ') || '(none)'} |`)
  }
  console.log('| tag | bank (lines.ts) | lines en / fr / es / it / af / ja | placeholders its lines use |')
  console.log('|---|---|---|---|')
  for (const r of rows) console.log(r)
  const other = [...per.en.keys()].filter(t => !bankOf(t, per.en.get(t)!, bs)).length
  console.log(`\n${rows.length} tags with a bank; ${other} more numbered families are picked in code (not importable without code).`)
}

// ---- the CSV ---------------------------------------------------------------------
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') q = false
      else cell += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some(c => c.trim())) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some(c => c.trim())) rows.push(row)
  return rows
}

/** American spellings a British commentator would not use (warnings only) */
const US: [RegExp, string][] = [
  [/\bdefense\b/i, 'defence'], [/\boffense\b/i, 'offence'], [/\bcenter(s|ed|ing)?\b/i, 'centre'], [/\bcolor/i, 'colour'],
  [/\bfavor/i, 'favour'], [/\bhonor/i, 'honour'], [/\bneighbor/i, 'neighbour'], [/\bmeter(s)?\b/i, 'metre'],
  [/\b(real|organ|recogn|apolog|critic|penal|minim|maxim|capital)iz(e|es|ed|ing)\b/i, '-ise'], [/\bpracticed?\b/i, 'practise (verb)'],
  [/\banalyz/i, 'analyse'], [/\bfulfill\b/i, 'fulfil'], [/\btire(s|d)?\b/i, 'tyre / tired?'], [/\bsoccer\b/i, 'football'],
  [/\bfield goal\b/i, 'drop goal or penalty'],
]

function check(file: string, write: boolean, quiet = false): { errors: number; warnings: number; lines: number } {
  const raw = (file.startsWith('tag,') ? file : readFileSync(file, 'utf8')).replace(/^\uFEFF/, '')
  const rows = parseCsv(raw)
  const head = rows.shift()?.map(h => h.trim().toLowerCase()) ?? []
  const ti = head.indexOf('tag'), li = head.indexOf('line_en'), ni = head.indexOf('notes')
  if (ti < 0 || li < 0) { console.error('The first row must name the columns: tag, line_en, notes'); process.exit(1) }
  const enRaw = readFileSync(EN, 'utf8')
  const en = comm('en')
  const fams = families(en)
  const src = readFileSync(LINES, 'utf8')
  const bs = banks(src)
  const existing = new Set(Object.values(en).map(v => String(v).trim().toLowerCase()))
  let errors = 0, warnings = 0
  const adds: { tag: string; text: string; row: number }[] = []
  rows.forEach((r, n) => {
    const at = `row ${n + 2}`
    const tag = (r[ti] ?? '').trim().replace(/^comm\./, '').replace(/\d+$/, '')
    const text = (r[li] ?? '').trim()
    const err = (m: string) => { errors++; if (!quiet) console.log(`ERROR ${at} [${tag}] ${m}`) }
    const warn = (m: string) => { warnings++; if (!quiet) console.log(`warn  ${at} [${tag}] ${m}`) }
    if (!tag && !text) return
    const keys = fams.get(tag)
    if (!keys) return err(`unknown tag (see the tag table in docs/commentary-bank.md)`)
    if (!bankOf(tag, keys, bs)) return err(`this family is picked in code, not from a bank: it needs a code change, not an import`)
    if (!text) return err('empty line')
    if (existing.has(text.toLowerCase()) || adds.some(a => a.text.toLowerCase() === text.toLowerCase())) err('already in the bank')
    const allowed = new Set(keys.flatMap(k => placeholders(en[k] ?? '')))
    for (const p of placeholders(text)) if (!allowed.has(p)) err(`{${p}} is not filled for this tag (it can use: ${[...allowed].map(x => `{${x}}`).join(' ') || 'none'})`)
    if (/[{}]/.test(text.replace(/\{\w+\}/g, ''))) err('a brace that is not a placeholder')
    if (/[—–]|--/.test(text)) err('an em or en dash: use a comma, a full stop or a colon')
    if (text.length > MAX) err(`${text.length} characters (at most ${MAX})`)
    else if (text.length > LONG) warn(`${text.length} characters: long for the feed (most lines are under 100)`)
    for (const [re, uk] of US) if (re.test(text) && uk) warn(`American spelling? "${re.exec(text)![0]}" (British: ${uk})`)
    if (/"/.test(text)) warn('double quotes: a line quoted from a broadcast should be rewritten in our own words')
    if (ni >= 0 && /verbatim|word for word|copied/i.test(r[ni] ?? '')) warn('the notes say this is verbatim: rewrite it in our own words (docs/commentary-bank.md)')
    adds.push({ tag, text, row: n + 2 })
  })
  if (quiet) return { errors, warnings, lines: adds.length }
  console.log(`\n${adds.length} line${adds.length === 1 ? '' : 's'} read, ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}`)
  if (errors) { console.log('Nothing written: fix the errors first.'); process.exit(1) }
  if (!write) { console.log('Check only. Run again with --write to add them.'); return { errors, warnings, lines: adds.length } }

  // ---- write: en.json (after the family's last key) and the bank in lines.ts ----
  let enOut = enRaw, srcOut = src
  const newKeys: string[] = []
  const next = new Map<string, number>()
  for (const a of adds) {
    const keys = fams.get(a.tag)!
    const n = (next.get(a.tag) ?? Number(/\d+$/.exec(keys[keys.length - 1])![0])) + 1
    next.set(a.tag, n)
    const key = `${a.tag}${n}`
    const prev = `${a.tag}${n - 1}`
    // en.json: the new key straight after the one before it, in the same indent
    const m = new RegExp(`\\n( +)"${prev}": ("(?:[^"\\\\]|\\\\.)*")(,?)\\n`).exec(enOut)
    if (!m) { console.error(`could not find comm.${prev} in en.json`); process.exit(1) }
    const line = `\n${m[1]}"${prev}": ${m[2]},\n${m[1]}"${key}": ${JSON.stringify(a.text)}${m[3]}\n`
    enOut = enOut.slice(0, m.index) + line + enOut.slice(m.index + m[0].length)
    // lines.ts: after the previous key in the bank that holds it
    const lit = `'comm.${prev}'`
    const b = bs.find(x => x.keys.includes(prev)) ?? bankOf(a.tag, [...keys, ...newKeys.filter(k => k.startsWith(a.tag)).map(k => k)], bs)!
    const start = srcOut.indexOf(`export const ${b.name}`)
    const pos = srcOut.indexOf(lit, start)
    if (pos < 0) { console.error(`could not find ${lit} in ${b.name}`); process.exit(1) }
    // the same layout as the bank: one per line, or inline
    const after = srcOut.slice(pos + lit.length, pos + lit.length + 2)
    const insert = after.startsWith(',\n') ? `,\n  'comm.${key}'` : `, 'comm.${key}'`
    srcOut = srcOut.slice(0, pos + lit.length) + insert + srcOut.slice(pos + lit.length)
    b.keys.push(key)
    newKeys.push(key)
  }
  JSON.parse(enOut)
  writeFileSync(EN, enOut)
  writeFileSync(LINES, srcOut)
  console.log(`Added ${newKeys.length} lines to en.json and lines.ts: ${newKeys.map(k => `comm.${k}`).join(', ')}`)
  console.log('Next: the same keys in fr, es, it, af and ja (langparity), then npx tsx scripts/resultsgolden.ts --write (the picked text moves on purpose; no result does), commprobe.')
  return { errors, warnings, lines: adds.length }
}

// ---- its own check ------------------------------------------------------------------
function selftest() {
  let fails = 0
  const ok = (c: boolean, what: string) => { console.log(`${c ? '  ok  ' : 'FAIL  '}${what}`); if (!c) fails++ }
  const bs = banks(readFileSync(LINES, 'utf8'))
  const per = Object.fromEntries(LANGS.map(l => [l, comm(l)])) as Record<string, Record<string, string>>
  const bankKeys = [...new Set(bs.flatMap(b => b.keys))]
  ok(bankKeys.length > 300, `the banks in lines.ts read (${bs.length} banks, ${bankKeys.length} keys)`)
  for (const l of LANGS) {
    const missing = bankKeys.filter(k => typeof per[l][k] !== 'string')
    ok(!missing.length, `every bank key has a ${l} line${missing.length ? `: missing ${missing.slice(0, 5).join(', ')}` : ''}`)
  }
  const good = 'tag,line_en,notes\ntry,"{player} finds the gap off nine and nobody touches him.",\ndefHit,"{player} meets him behind the gain line.",\n'
  const g = check(good, false, true)
  ok(g.errors === 0 && g.lines === 2, `a good sheet passes (${g.errors} errors)`)
  const bad = 'tag,line_en,notes\ncon,"{player} adds the extras \u2014 sweet.",\ntry,"{minute} and {player} is over.",\nnothing,"Hello",\ndefHit,"Great defense from {player}.",\n'
  const b = check(bad, false, true)
  ok(b.errors === 3 && b.warnings >= 1, `a bad sheet is caught: a dash, an unfilled placeholder, an unknown tag (${b.errors} errors), and an American spelling warned (${b.warnings})`)
  if (fails) { console.log(`\nCOMMENTARY BANK CHECK FAILED: ${fails}`); process.exit(1) }
  console.log('\nCOMMENTARY BANK CHECK PASSED: every bank line is in six languages, and the importer judges a sheet right')
}

const args = process.argv.slice(2)
if (args.includes('--inventory')) inventory()
else if (args[0] && !args[0].startsWith('--')) check(args[0], args.includes('--write'))
else selftest()
