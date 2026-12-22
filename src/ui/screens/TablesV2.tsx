// ---- THE TABLES PAGE, 2.0.0 (Craig, 16 Dec 00:13) ----
//
// "Build the table page so it's like the FM one. Select the league in a drop
// down and the information and stats are below. Adjust so it's very similar -
// follow the mechanic." References: shared/inspo/fm27-portal.png and
// fm27-table.jpg. The mechanic is FM's; the look is PHASE's (1.9.21 type,
// our colours, subtle boxes on what you tap):
//
//   1. one competition picker at the top, a dropdown, remembered between visits
//      (per club, so a new career opens on its own league);
//   2. the table under it: place, the move since last round (tables/movement.ts,
//      replayed from the results, nothing stored), crest, P W D L, points
//      difference, bonus points and points; your club picked out; coloured
//      bars on the left edge for what a place is worth at the end of the
//      season, with a key (tables/zones.ts, read off the game's own rules);
//   3. the competition's leaders under the table, one row a board with its
//      leader and the figure (tables/boards.ts); a tap opens the board in full.
//
// Changing the competition changes both. What 1.9.21's page offered and this
// one would otherwise lose stays: the knockout ties, the champion, the
// pundits' tip, and the ways on to fixtures and results, the internationals
// and the honours. Behind release2 tablesV2 (Tables.tsx): off, 1.9.21's page.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { formGuide, fxDate, type GameState } from '../../game/model'
import { useTablet } from '../tablet'
import { ClubLink, CrestT, SectionTitle } from '../components'
import { stageName } from './Home'
import { compLabel, ord, t } from '../../game/i18n'
import { rowNav, rowNavTr } from '../rowNav'
import { Veil } from '../Veil'
import { MIN_APPS_RATED, MIN_KICKS } from '../../game/leaders'
import { sortedGroup, tableGroups, tableMoves } from '../tables/movement'
import { zonesFor, type Zone } from '../tables/zones'
import { compBoards, type Board, type BoardRow } from '../tables/boards'
import '../styles/tables-v2.css'

const REMEMBER = 'rm-tables-comp'

/** Every competition with a table, grouped as the picker lists them. */
function pickable(game: GameState): { group: 'leagues' | 'cups' | 'intl'; ids: string[] }[] {
  const all = Object.values(game.comps).filter(c => c.table?.length)
  return ([['leagues', 'league'], ['cups', 'cup'], ['intl', 'intl']] as const)
    .map(([group, type]) => ({ group, ids: all.filter(c => c.type === type).map(c => c.id) }))
    .filter(g => g.ids.length)
}

function remembered(game: GameState): string | null {
  try {
    const raw = localStorage.getItem(REMEMBER)
    const v = raw ? JSON.parse(raw) as { club?: string; comp?: string } : null
    return v && v.club === game.userClubId && v.comp && game.comps[v.comp]?.table?.length ? v.comp : null
  } catch { return null }
}

export default function TablesV2({ initial }: { initial?: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const groups = pickable(game)
  const ids = groups.flatMap(g => g.ids)
  const userLeague = game.clubs[game.userClubId]?.leagueId
  const [compId, setCompId] = useState(() =>
    (initial && game.comps[initial]?.table?.length ? initial : null) ?? remembered(game)
      ?? (userLeague && ids.includes(userLeague) ? userLeague : ids[0]))
  const [open, setOpen] = useState(false)
  const choose = (id: string) => {
    setCompId(id)
    setOpen(false)
    try { localStorage.setItem(REMEMBER, JSON.stringify({ club: game.userClubId, comp: id })) } catch { /* private mode: not remembered */ }
  }
  // a way in that names a competition (a result's "view competition") wins
  useEffect(() => { if (initial && game.comps[initial]?.table?.length) setCompId(initial) }, [initial])
  // Escape closes the list, as it closes a sheet
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [open])

  const comp = game.comps[compId]
  if (!comp) return null
  const ko = game.fixtures.filter(f => f.compId === compId && f.stage).sort((a, b) => a.week - b.week)
  const label = (id: string) => compLabel(game.comps[id]?.name) ?? game.comps[id]?.name ?? id
  const groupLabel = { leagues: t('tables.v2Leagues'), cups: t('tables.v2Cups'), intl: t('tables.internationals') }

  return (
    <div className="tv2">
      <div className="tv2-pick">
        <button className={`tv2-drop${open ? ' open' : ''}`} aria-haspopup="listbox" aria-expanded={open}
          aria-label={`${t('tables.v2Comp')}: ${label(compId)}`} onClick={() => setOpen(o => !o)}>
          <span className="tv2-drop-name">{label(compId)}</span>
          <svg className="tv2-chev" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        {open && (
          <>
            {/* a tap anywhere off the list closes it; Escape does too (above) */}
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a tap-outside backdrop; Escape closes the list */}
            <div className="tv2-back" onClick={() => setOpen(false)} />
            <div className="tv2-menu" role="listbox" aria-label={t('tables.v2Comp')}>
              {groups.map(g => (
                <div key={g.group} className="tv2-menu-group">
                  <div className="tv2-menu-head">{groupLabel[g.group]}</div>
                  {g.ids.map(id => (
                    <button key={id} role="option" aria-selected={id === compId}
                      className={`tv2-opt${id === compId ? ' sel' : ''}`} onClick={() => choose(id)}>
                      <span className="tv2-opt-name">{label(id)}</span>
                      {game.comps[id].teamIds.includes(game.userClubId) && <CrestT g={game} teamId={game.userClubId} size={16} mr={0} />}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      {comp.champion && <div className="tv2-meta">{t('fixtures.champions', { club: teamShort(game, comp.champion) })}</div>}
      <CompTable compId={compId} />
      {ko.length > 0 && (
        <>
          <SectionTitle>{t('tables.knockoutStages')}</SectionTitle>
          <div className="tblwrap"><table className="dtable"><tbody>
            {ko.map(f => (
              <tr key={f.id}>
                <td className="muted">{stageName(f.stage!)}</td>
                <td className="name"><CrestT g={game} teamId={f.homeId} size={15} /><ClubLink g={game} clubId={f.homeId}>{teamShort(game, f.homeId)}</ClubLink> {t('common.v')} <CrestT g={game} teamId={f.awayId} size={15} /><ClubLink g={game} clubId={f.awayId}>{teamShort(game, f.awayId)}</ClubLink></td>
                <td className="num">{f.played ? `${f.homeScore}-${f.awayScore}` : fxDate(game.season, f)}</td>
              </tr>
            ))}
          </tbody></table></div>
        </>
      )}
      <Leaders compId={compId} />
      <div className="tv2-links">
        <button className="tv2-link" onClick={() => go('fixtures')}>{t('tables.v2Fixtures')}</button>
        <button className="tv2-link" onClick={() => go('nations')}>{t('tables.internationals')}</button>
        <button className="tv2-link" onClick={() => go('history')}>{t('tables.honours')}</button>
      </div>
      <div className="spacer" />
    </div>
  )
}

const ZONE_KEY: Record<Zone, string> = {
  cup: '', shield: '', up: 'tables.v2ZoneUp', down: 'tables.v2ZoneDown', downPlayoff: 'tables.v2ZoneDownPlayoff',
}
const CUT_KEY = {
  playoffs: 'tables.v2CutPlayoffs', playoffsUp: 'tables.v2CutPlayoffsUp', playoffsBar: 'tables.v2CutPlayoffsBar', playoffsAcc: 'tables.v2CutPlayoffsAcc',
  R16: 'tables.v2CutR16', QF: 'tables.v2CutQF', SF: 'tables.v2CutSF',
} as const

function Move({ n }: { n: number | undefined }) {
  if (n == null || n === 0) {
    return <span className="tv2-mv same" title={n == null ? undefined : t('tables.v2Same')} aria-label={n == null ? undefined : t('tables.v2Same')}>–</span>
  }
  const up = n > 0
  const words = t(up ? 'tables.v2Up' : 'tables.v2Down', { n: Math.abs(n) })
  return (
    <span className={`tv2-mv ${up ? 'up' : 'down'}`} title={words} role="img" aria-label={words}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d={up ? 'M2 7l3-3 3 3' : 'M2 3l3 3 3-3'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/**
 * THE TABLE SCROLLS SIDEWAYS WHEN IT HAS TO (Craig, 16 Dec 08:40, big text on
 * a small phone: "as long as it's scrollable"). Every column stays; place,
 * arrow, crest and name are pinned on the left so a row is always known, and
 * the figures slide under them. The points are pinned on the right the same
 * way (QA MIN-2: "names and points stay visible"), with a fade just inside
 * them while there is more, and a shadow on the pinned edge says the figures
 * have moved. At ordinary
 * sizes the table fits and nothing scrolls.
 */
function SideScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ more: false, moved: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const more = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      const moved = el.scrollLeft > 2
      // the fade sits just inside the pinned points column (QA MIN-2)
      const pin = el.querySelector<HTMLElement>('thead th:last-child')?.offsetWidth ?? 0
      // only when it moves: a write restyles the table, so an unchanged
      // width written on every read paid for a second layout (snappy pass)
      const box = el.parentElement
      if (box && box.style.getPropertyValue('--tv2-pin') !== `${pin}px`) box.style.setProperty('--tv2-pin', `${pin}px`)
      setEdge(e => (e.more === more && e.moved === moved ? e : { more, moved }))
    }
    read()
    el.addEventListener('scroll', read, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null
    ro?.observe(el)
    return () => { el.removeEventListener('scroll', read); ro?.disconnect() }
  }, [])
  return (
    <div className={`tv2-scroll${edge.more ? ' more' : ''}${edge.moved ? ' moved' : ''}`}>
      <div ref={ref} className="tblwrap tv2-wrap">{children}</div>
    </div>
  )
}

/** The table, in its pools when it has them, with the bars and the key. */
function CompTable({ compId }: { compId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  // the whole table on a tablet (2.0.0): points for and against, tries, the last five
  const wide = useTablet()
  const comp = game.comps[compId]
  const played = game.fixtures.reduce((n, f) => n + (f.played && f.compId === compId ? 1 : 0), 0)
  // replayed when a result lands, not on every paint
  const moves = useMemo(() => tableMoves(game, comp), [game, compId, played, game.week, game.season])
  // no bars before a ball is kicked: an alphabetical table earns nobody a place
  const started = comp.table.some(r => r.p > 0)
  const zones = started ? zonesFor(game, compId) : { at: () => null, cut: 0, cutKind: null, present: [] as Zone[] }
  const pooled = !!comp.pools?.length
  const zoneName = (z: Zone) => z === 'cup' ? label(game, 'cc') : z === 'shield' ? label(game, 'chc') : t(ZONE_KEY[z])
  return (
    <>
      {tableGroups(comp).map((group, gi) => {
        const rows = sortedGroup(comp, comp.table, group)
        return (
          <div key={gi}>
            {pooled && <div className="tv2-pool">{t('tables.v2Pool', { n: gi + 1 })}</div>}
            <SideScroll><table className={`dtable fit tv2-table${wide ? ' lt-wide' : ''}`}>
              <thead>
                <tr><th className="num c-pos">{t('tables.colRank')}</th><th className="c-mv" /><th>{t('tables.colTeam')}</th><th className="num c-n">{t('tables.colP')}</th><th className="num c-n">{t('common.w')}</th>
                  <th className="num c-n tv2-d">{t('common.d')}</th><th className="num c-n">{t('common.l')}</th>
                  {wide && <><th className="num c-pd">{t('tables.colPF')}</th><th className="num c-pd">{t('tables.colPA')}</th><th className="num c-n">{t('tables.colTF')}</th></>}
                  <th className="num c-pd">{t('tables.colDiff')}</th>
                  <th className="num c-bp tv2-bp">{t('tables.colBP')}</th><th className="num c-pts">{t('squad.colPts')}</th>
                  {wide && <th className="lt-formh">{t('tables.colForm5')}</th>}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const z = zones.at(i, rows.length)
                  const me = r.teamId === game.userClubId
                  const cls = [me ? 'tv2-me' : '', z ? `z-${z}` : '', zones.cut && i === zones.cut - 1 && i < rows.length - 1 ? 'tv2-cut' : ''].filter(Boolean).join(' ')
                  const pd = r.pf - r.pa
                  return (
                    <tr key={r.teamId} className={cls || undefined}
                      {...(game.clubs[r.teamId] ? rowNavTr(() => go('club', r.teamId)) : {})}>
                      <td className="num tv2-pos">{i + 1}</td>
                      <td className="tv2-mvc"><Move n={r.p > 0 ? moves?.get(r.teamId) : undefined} /></td>
                      <td className="name"><span className="tv2-team"><CrestT g={game} teamId={r.teamId} size={17} /><span className="tv2-tn">{teamShort(game, r.teamId)}</span></span></td>
                      <td className="num">{r.p}</td>
                      <td className="num">{r.w}</td>
                      <td className="num tv2-d">{r.d}</td>
                      <td className="num">{r.l}</td>
                      {wide && <><td className="num muted">{r.pf}</td><td className="num muted">{r.pa}</td><td className="num muted">{r.tf}</td></>}
                      <td className="num">{pd > 0 ? `+${pd}` : pd}</td>
                      <td className="num tv2-bp">{r.bp}</td>
                      <td className="num tv2-pts">{r.pts}</td>
                      {wide && <td className="lt-form">{formGuide(game, r.teamId, 5, true).map((f, k) => <i key={k} className={`hs-f hs-f${f}`}>{t(f === 'W' ? 'common.w' : f === 'L' ? 'common.l' : 'common.d')}</i>)}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table></SideScroll>
          </div>
        )
      })}
      {(zones.present.length > 0 || zones.cutKind) && (
        <div className="tv2-key">
          {zones.present.map(z => <span key={z} className="tv2-key-i"><i className={`z-${z}`} />{zoneName(z)}</span>)}
          {zones.cutKind && <span className="tv2-key-i"><i className="cut" />{t(CUT_KEY[zones.cutKind])}</span>}
        </div>
      )}
      {comp.teamIds.includes(game.userClubId) && game.preds?.[game.userClubId] != null && comp.id === game.clubs[game.userClubId]?.leagueId && (
        <div className="tv2-meta">{t('tables.punditsPredicted', { place: ord(game.preds[game.userClubId]) })}</div>
      )}
    </>
  )
}

const label = (game: GameState, id: string) => compLabel(game.comps[id]?.name) ?? game.comps[id]?.name ?? id

const BOARD_NAME: Record<Board['id'], string> = {
  rating: 'tables.v2B_rating', tries: 'tables.v2B_tries', points: 'tables.v2B_points', tackles: 'tables.v2B_tackles',
  tackleRate: 'tables.v2B_tackleRate', kickers: 'tables.v2B_kickers', motm: 'tables.v2B_motm', drops: 'tables.v2B_drops',
  cards: 'tables.v2B_cards', teamTries: 'tables.v2B_teamTries', defence: 'tables.v2B_defence',
}
/** what a full board is measured on, under its name in the sheet */
function boardSub(id: Board['id']): string | undefined {
  switch (id) {
    case 'rating': return t('tables.v2Sub_rating', { n: MIN_APPS_RATED })
    case 'kickers': return t('tables.topKickersSub', { n: MIN_KICKS })
    case 'tackleRate': return t('tables.tackleRateSub')
    case 'cards': return t('tables.disciplineSub')
    case 'defence': return t('tables.bestDefenceSub')
    default: return undefined
  }
}
function value(id: Board['id'], r: BoardRow): { big: string; small?: string } {
  switch (id) {
    case 'rating': return { big: r.n.toFixed(2) }
    case 'kickers': case 'tackleRate': return { big: `${r.n}%`, small: `${r.line!.made}/${r.line!.att}` }
    case 'cards': return { big: t('tables.cardLine', { y: r.y ?? 0, r: r.r ?? 0 }) }
    case 'defence': return { big: r.n.toFixed(1) }
    default: return { big: String(r.n) }
  }
}

/** The competition's leaders: a row a board, FM's "Player Stats" panel. */
function Leaders({ compId }: { compId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const [sheet, setSheet] = useState<Board['id'] | null>(null)
  const boards = compBoards(game, compId).filter(b => b.rows.length)
  const shown = sheet ? boards.find(b => b.id === sheet) : null
  // the whole row opens the board (Craig, 16 Dec 08:40: "opens the full list
  // of stats"); the players are reached from the list
  const who = (r: BoardRow) => (
    <span className="tv2-who">
      {r.teamId && <CrestT g={game} teamId={r.teamId} size={15} />}
      <span className="tv2-pl">{r.p ? r.p.name : r.teamId ? teamShort(game, r.teamId) : ''}</span>
    </span>
  )
  return (
    <>
      <SectionTitle>{t('tables.v2Stats')}</SectionTitle>
      {boards.length === 0
        ? <div className="tv2-empty">{t('tables.v2NoStats')}</div>
        : (
          <div className="tv2-leads">
            {boards.map(b => {
              const top = b.rows[0]
              const v = value(b.id, top)
              return (
                <div key={b.id} className="tv2-lead" data-board={b.id} {...rowNav(() => setSheet(b.id))}>
                  <div className="tv2-lead-l">
                    <div className="tv2-lead-name">{t(BOARD_NAME[b.id])}</div>
                    {who(top)}
                  </div>
                  <div className="tv2-lead-v">{v.big}{v.small && <span className="tv2-small">{v.small}</span>}</div>
                </div>
              )
            })}
          </div>
        )}
      {shown && (
        <Veil onClose={() => setSheet(null)} boxClassName="modal tv2-sheet" role="dialog" label={t(BOARD_NAME[shown.id])}>
          <div className="grab" />
          <div className="tv2-sheet-head">
            <div>
              <div className="tv2-sheet-title">{t(BOARD_NAME[shown.id])}</div>
              <div className="tv2-sheet-sub">{label(game, compId)}{boardSub(shown.id) ? ` · ${boardSub(shown.id)}` : ''}</div>
            </div>
            <button className="btn ghost tv2-close" onClick={() => setSheet(null)}>{t('matchday.close')}</button>
          </div>
          <div className="tv2-sheet-list">
            <table className="dtable"><tbody>
              {shown.rows.map((r, i) => {
                const v = value(shown.id, r)
                const open = () => { setSheet(null); if (r.p) go('player', r.p.id); else if (r.teamId && game.clubs[r.teamId]) go('club', r.teamId) }
                return (
                  <tr key={r.p?.id ?? r.teamId ?? i} className={r.teamId === game.userClubId ? 'tv2-me' : undefined} {...rowNavTr(open)}>
                    <td className="num muted tv2-rank">{i + 1}</td>
                    <td className="name">
                      <span className="tv2-team">{r.teamId && <CrestT g={game} teamId={r.teamId} size={15} />}<span className="tv2-tn">{r.p ? r.p.name : r.teamId ? teamShort(game, r.teamId) : ''}</span></span>
                    </td>
                    <td className="num"><span className="tv2-sheet-v">{v.small && <span className="tv2-small">{v.small}</span>}<b>{v.big}</b></span></td>
                  </tr>
                )
              })}
            </tbody></table>
          </div>
        </Veil>
      )}
    </>
  )
}
