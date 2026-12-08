import type { ReactNode } from 'react'
import { useStore } from '../../store'
import { teamShort } from '../../game/matchEngine'
import { MIN_KICKS, seasonBoards, type StatRow, type TeamRow } from '../../game/leaders'
import { ClubLink, CrestT } from '../components'
import { Disc } from '../Disc'
import { t } from '../../game/i18n'
import { rowNav } from '../rowNav'
import { Bar, Section, Sheet } from '../kit/index'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'

/** One line of a board: who, the figure as it is printed, and the number the
 *  bar is drawn from. */
export interface BoardRow {
  key: string | number
  /** the man's disc or the club's crest, at the lead's size and at a row's */
  mark: (size: number) => ReactNode
  name: string
  /** the club under a man's name */
  sub?: ReactNode
  /** the figure as printed ("12", "7.85", "12/15 (80%)") */
  text: string
  /** what the bar measures */
  n: number
  me?: boolean
  onPick?: () => void
}

/**
 * A LEADER BOARD (2.0 menus): the top man as his disc beside one big figure,
 * the rest as bars measured against him. Shared by the Stats tab and the
 * Competitions screen, so a board reads the same in both. `base` is where the
 * bars start from (a match rating never falls far under 5, so its bars are
 * drawn from 5 and the gaps can be seen).
 */
export function LeaderBoard({ title, rows, right, help, base = 0, wide }: { title: string; rows: BoardRow[]; right?: ReactNode; help?: string; base?: number; wide?: boolean }) {
  if (!rows.length) return null
  const [top, ...rest] = rows
  const max = Math.max(...rows.map(r => r.n)) - base
  return (
    <Section title={title} right={right} help={help} className={`ss9-board${wide ? ' wide' : ''}`} data-ss9-board>
      <div className={`ss9-top${top.me ? ' me' : ''}`} {...(top.onPick ? rowNav(top.onPick) : {})}>
        {top.mark(44)}
        <span className="ss9-who"><b>{top.name}</b>{top.sub != null && <span>{top.sub}</span>}</span>
        <span className="ss9-n k-n">{top.text}</span>
      </div>
      {rest.map((r, i) => (
        <div key={r.key} className={`ss9-row${r.me ? ' me' : ''}`} {...(r.onPick ? rowNav(r.onPick) : {})}>
          <span className="ss9-rk k-n">{i + 2}</span>
          {r.mark(24)}
          <Bar value={Math.max(0, r.n - base)} max={max || 1} figure={r.text}
            label={<>{r.name}{r.sub != null && <span className="ss9-sub"> {r.sub}</span>}</>} />
        </div>
      ))}
    </Section>
  )
}

/** The Fixtures screen's Stats tab (1.9.13, game/leaders.ts): the season's
 *  leaders for the clubs in one competition. A board with nobody on it is left
 *  out, so two rounds in the page is short rather than a stack of headings
 *  over nothing (the Team of the Week's rule, UI QA 1.8.0). */
export default function SeasonStats({ compId }: { compId: string }) {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const b = seasonBoards(game, compId)

  const man = (r: StatRow, text: string, n = r.n): BoardRow => ({
    key: r.p.id, name: r.p.name, text, n, me: r.p.clubId === game.userClubId,
    mark: size => <Disc club={r.p.clubId ? game.clubs[r.p.clubId] : undefined} num={r.p.pos} size={size} label={r.p.pos} />,
    sub: r.p.clubId ? <ClubLink g={game} clubId={r.p.clubId}>{teamShort(game, r.p.clubId)}</ClubLink> : undefined,
    onPick: () => go('player', r.p.id),
  })
  const side = (r: TeamRow): BoardRow => ({
    key: r.teamId, name: teamShort(game, r.teamId), text: String(r.n), n: r.n, me: r.teamId === game.userClubId,
    mark: size => <CrestT g={game} teamId={r.teamId} size={size} mr={0} />,
    onPick: game.clubs[r.teamId] ? () => go('club', r.teamId) : undefined,
  })
  const count = (rows: StatRow[]) => rows.map(r => man(r, String(r.n)))
  const line = (rows: StatRow[]) => rows.map(r => man(r, t('player.kickLine', { ...r.line! }), r.line!.pct))

  const empty = !b.tries.length && !b.points.length && !b.tackles.length && !b.teamTries.length
  // YOUR SEASON IN THE 22 (1.9.13, rugby's xG: finalize.ts state.in22). Your
  // own matches only: the visits are read from a match's lines, and only the
  // manager's matches keep them. Drawn as the match draws its stats: your
  // figure, the word, theirs, over one bar split between the two.
  const z = game.in22?.season === game.season && game.in22.m > 0 ? game.in22 : null
  const per = (p: number, v: number) => (v ? p / v : 0)
  const duel = (label: string, mine: number, theirs: number, dp = 0) => (
    <div className="ss9-duel">
      <div className="ss9-duel-t"><b className="k-n">{mine.toFixed(dp)}</b><span>{label}</span><b className="k-n">{theirs.toFixed(dp)}</b></div>
      <div className="ss9-duel-b" aria-hidden="true"><i style={{ width: `${mine + theirs ? (mine / (mine + theirs)) * 100 : 50}%` }} /><i /></div>
    </div>
  )
  const in22 = z && (
    <Section title={t('tables.in22Title')} right={`${t('tables.colYou')} · ${t('tables.colOpp')}`} className="in22-table" data-ss9-22>
      {duel(t('matchday.st22'), z.v, z.ov)}
      {duel(t('matchday.stPerVisit'), per(z.p, z.v), per(z.op, z.ov), 1)}
    </Section>
  )
  if (empty) return in22 ? <Sheet className="ss9">{in22}</Sheet> : <div className="card muted">{t('tables.statsNone')}</div>
  // the rules that sat under every heading ("all comps, this season", "made
  // against missed", "a red counting double") are behind one "?" on the first
  // board (help.tables.boards); the kickers' floor stays as a short reading
  return (
    <Sheet className="ss9" data-ss9>
      {in22}
      <LeaderBoard title={t('tables.topTryScorers')} rows={count(b.tries)} help="tables.boards" />
      <LeaderBoard title={t('tables.topPointsScorers')} rows={count(b.points)} />
      <LeaderBoard title={t('tables.topTacklers')} rows={count(b.tackles)} />
      <LeaderBoard title={t('tables.tackleRate')} rows={line(b.tackleRate)} wide />
      <LeaderBoard title={t('tables.topKickers')} rows={line(b.kickers)} right={t('tables.minKicks', { n: MIN_KICKS })} wide />
      <LeaderBoard title={t('world.dtRatings')} rows={b.rating.map(r => man(r, r.n.toFixed(2)))} base={5} />
      <LeaderBoard title={t('tables.motmAwards')} rows={count(b.motm)} />
      <LeaderBoard title={t('tables.dropGoals')} rows={count(b.drops)} />
      <LeaderBoard title={t('tables.discipline')} rows={b.cards.map(r => man(r, t('tables.cardLine', { y: r.y ?? 0, r: r.r ?? 0 })))} wide />
      <LeaderBoard title={t('tables.teamTries')} rows={b.teamTries.map(side)} />
      <LeaderBoard title={t('tables.bestDefence')} rows={b.defence.map(side)} />
    </Sheet>
  )
}
