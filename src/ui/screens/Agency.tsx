import type { ReactNode } from 'react'
import { useVisitState } from '../visitState'
import { useStore } from '../../store'
import { clubCode, fmtMoney } from '../../game/model'
import type { GameState, Player } from '../../game/model'
import { agencyKids, agencySeniors } from '../../game/agency'
import { seenValue } from '../../game/scout'
import { ClubLink, CrestT, Nat } from '../components'
import { posName, t } from '../../game/i18n'
import { surname } from '../../game/surname'
import { rowNavTr } from '../rowNav'
import { Disc } from '../Disc'
import { DiscRow, Notes, Section, Sheet, Tabs } from '../kit/index'
import '../styles/s9-transfers.css'

/** The Scouting Agency: monthly world rankings, FM-style. */
/** What the movement arrows are measured from.
 *
 *  These tables are the CURRENT standings, recomputed every week; the snapshot
 *  behind the arrows only republishes every four (season.ts). Saying "since
 *  last month" while showing today's order is how the two ended up reading as
 *  out of sync, so the screen now names the week it is comparing against. */
export function sinceLine(game: GameState): string {
  const at = game.agency?.at
  if (!at) return t('world.agFirstList')
  const same = at.season === game.season
  return t(same ? 'world.agSinceThis' : 'world.agSinceLast', { week: at.week })
}

/** THE MOVEMENT CELL SAYS HOW FAR, OR NOTHING (1.8.1, UI sweep: "the
 *  movement column is mostly a lone dot"). Values and ratings move slowly, the
 *  snapshot only republishes every four weeks, so most rows hold their place
 *  and the column was a stripe of grey dots that said nothing, while the few
 *  rows that did move said only which way. A mover now shows how many places
 *  it climbed or fell, and a row that held still is left blank, so the eye
 *  goes straight to the ones that changed. With no earlier list to compare
 *  against (a first list) nothing is marked at all, rather than every row
 *  claiming to be a new entry. */
function moveMark(from: number, to: number, compared: boolean): ReactNode {
  if (compared && from < 0) return <span style={{ color: 'var(--info)' }}>★</span>
  if (compared && from > to) return <span style={{ color: 'var(--text-positive)' }}>▲{from - to}</span>
  if (compared && from >= 0 && from < to) return <span style={{ color: 'var(--text-negative)' }}>▼{to - from}</span>
  return null
}
export function MoveCell({ from, to, compared }: { from: number; to: number; compared: boolean }) {
  return <td className="rk-move" style={{ fontSize: '0.6875rem', whiteSpace: 'nowrap' }}>{moveMark(from, to, compared)}</td>
}

/**
 * 2.0 MENUS (7 Dec 2026). It was a plain table of twenty. It is the agency's
 * file on one sheet: the top three large (rank, disc, name, value in gold,
 * movement), your own players in the list as a row of discs, and the rest as
 * rows of disc, name and value. Every row is still the door to the player and
 * the club's letters still open the club. The two sentences that explained
 * the lists are behind the "?" and in Notes.
 */
export default function Agency() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const [tab, setTab] = useVisitState<'seniors' | 'kids'>('tab', 'seniors')

  const list = tab === 'seniors' ? agencySeniors(game) : agencyKids(game)
  const prev = tab === 'seniors' ? (game.agency?.seniors ?? []) : (game.agency?.kids ?? [])

  const compared = prev.length > 0
  const colours = (p: Player) => (p.clubId ? game.clubs[p.clubId]?.colors : undefined)
  const mine = list.map((p, i) => ({ p, i })).filter(x => x.p.clubId === game.userClubId)

  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'seniors', label: t('world.agWorldRankings') },
        { id: 'kids', label: t('world.agWonderkids') },
      ]} />
      <Sheet className="mk-sheet ag-sheet">
        <Section title={t(tab === 'seniors' ? 'world.agSeniorTitle' : 'world.agKidTitle')} help="agency.rankings">
          {/* the top three, large */}
          <div className="ag-top">
            {list.slice(0, 3).map((p, i) => (
              <button key={p.id} type="button" className={`ag-pod${p.clubId === game.userClubId ? ' me' : ''}`} title={p.name} onClick={() => go('player', p.id)}>
                <span className="ag-pod-r"><b className="k-n">{i + 1}</b><i>{moveMark(prev.indexOf(p.id), i, compared)}</i></span>
                <Disc colors={colours(p)} num={p.pos} size={48} label={posName(p.pos)} />
                <span className="ag-pod-n">{surname(p.name)}</span>
                <small><Nat code={p.nat} />{clubCode(game.clubs[p.clubId!]?.short ?? '')}{tab === 'kids' ? ` · ${p.age}` : ''}</small>
                <b className="k-n ag-val">{fmtMoney(seenValue(game, p))}</b>
              </button>
            ))}
          </div>
        </Section>

        {mine.length > 0 && (
          <Section title={t('world.agYours')} right={<b className="k-n">{mine.length}</b>}>
            <DiscRow size={34} onPick={id => go('player', id as number)}
              items={mine.map(({ p, i }) => ({ id: p.id, num: p.pos, colors: colours(p), name: p.name, caption: `${i + 1} · ${surname(p.name)}` }))} />
          </Section>
        )}

        <Section className="ag-rest">
          <div className="tblwrap"><table className="dtable ranks">
            {/* No High column. It shadowed the rank number one cell to its left and
                cost the width that pushed Club off a portrait screen (user: "we dont
                want a high column"). The movement arrow already tells the story. */}
            <thead className="sr-only"><tr><th>{t('tables.colRank')}</th><th></th><th>{t('squad.colPos')}</th><th>{t('squad.colName')}</th><th>{t('transfers.colClub')}</th><th className="num">{t('squad.colValue')}</th></tr></thead>
            <tbody>
              {list.map((p, i) => {
                if (i < 3) return null
                const me = p.clubId === game.userClubId
                return (
                  <tr key={p.id} {...rowNavTr(() => go('player', p.id))} className={me ? 'me' : undefined}>
                    <td className="num ag-rank">{i + 1}</td>
                    <MoveCell from={prev.indexOf(p.id)} to={i} compared={compared} />
                    <td className="has-disc"><Disc colors={colours(p)} num={p.pos} size={30} label={posName(p.pos)} /></td>
                    <td className="name">
                      <span className="mk-nm">{p.name}</span>
                      <small className="mk-nm-sub"><Nat code={p.nat} />{tab === 'kids' ? `${p.age}` : ''}</small>
                    </td>
                    {/* THREE LETTERS, NOT ELEVEN (owner, v1.1.17). clubCode is
                        the same code the crest beside it draws and the
                        touchline paints, so the badge and the text agree. */}
                    <td className="muted ag-club"><CrestT g={game} teamId={p.clubId!} size={15} /><ClubLink g={game} clubId={p.clubId}>{clubCode(game.clubs[p.clubId!]?.short ?? '')}</ClubLink></td>
                    <td className="num ag-val">{fmtMoney(seenValue(game, p))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        </Section>

        <Notes>
          <p className="ag-note">{t(tab === 'seniors' ? 'world.agSeniorSub' : 'world.agKidSub')}</p>
          <p>{sinceLine(game)}{t('world.agFoot')}</p>
        </Notes>
      </Sheet>
      <div className="spacer" />
    </>
  )
}
