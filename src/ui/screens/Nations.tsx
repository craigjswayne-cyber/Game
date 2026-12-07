import { useState } from 'react'
import { useStore } from '../../store'
import { sortTable, tableRule } from '../../game/schedule'
import { nationName, nationVars } from '../../game/nations'
import { Flag } from '../flags'
import { natRankOrder } from '../../game/natrank'
import { sinceLine } from './Agency'
import type { Competition, Fixture, GameState, TableRow } from '../../game/model'
import { ClubLink, CrestT, SectionTitle } from '../components'
import { answerIsles, islesCoach } from '../../game/isles'
import { weekDate, fixtureDate, MIDWEEK_OFF } from '../../game/model'
import { t, compLabel } from '../../game/i18n'
import { rowNavTr } from '../rowNav'
import { acc } from '../accent'
import { stageShort, stageName } from './Home'
import { deskNat } from '../../game/country'
import { TourOffice } from '../TourOffice'
import { natKit } from '../../data/natcolours'
import { Band, DiscRow, Figure, FigureRow, Notes, Section, Sheet, Tag, Timeline } from '../kit/index'
import '../styles/s9-common.css'
import '../styles/s9-tables.css'
import '../styles/s9-nations.css'

/** The place a nation held on the last published table, or its place now
 *  when that table had not ranked it yet (not a new entry, 1.8.2). */
const movedFrom = (prev: string[], code: string, i: number) => { const at = prev.indexOf(code); return prev.length && at >= 0 ? at - i : 0 }

/** The arrow by a place: how far a nation has moved since the last list. */
function Move({ by }: { by: number }) {
  if (!by) return null
  const label = t(by > 0 ? 'world.rankUp' : 'world.rankDown', { n: Math.abs(by) })
  return <span className={`lt9-mv ${by > 0 ? 'up' : 'down'}`} role="img" aria-label={label} title={label}>{by > 0 ? '▲' : '▼'}{Math.abs(by)}</span>
}

/** THE TEST RANKINGS, WITH THE REST OF INTERNATIONAL RUGBY (owner, 1.8.2).
 *  2.0 menus: a flag, a place and its move as an arrow, the points in the
 *  display face; your own nation a band. What moves the points is behind the
 *  "?" (help.world.rankings). */
function TestRankings({ game }: { game: GameState }) {
  const order = natRankOrder(game)
  const prevOrder = game.natRankPrev ?? []
  return (
    <Sheet className="n9w" data-n9w-rank>
      <Section title={t('world.agTestTitle')} help="world.rankings">
        <div className="tblwrap"><table className="dtable natranks n9w-ranks">
          <thead><tr><th>{t('tables.colRank')}</th><th>{t('world.natColNation')}</th><th className="num">{t('squad.colPts')}</th></tr></thead>
          <tbody>
            {order.map((code, i) => {
              const mine = game.natTeam === code
              return (
                <tr key={code} className={mine ? 'me' : undefined}>
                  <td className="num n9w-rk">{i + 1}<Move by={movedFrom(prevOrder, code, i)} /></td>
                  <td className="name"><span className="n9w-nat"><Flag code={code} size={18} /> <span>{nationName(code)}{mine ? t('world.agYou') : ''}</span></span></td>
                  <td className="num n9w-pts">{(game.natRank?.[code] ?? 0).toFixed(2)}</td>
                </tr>
              )
            })}
          </tbody>
        </table></div>
        <div className="n9w-foot">{sinceLine(game)}</div>
      </Section>
    </Sheet>
  )
}

/** A pool or a league of nations: the lead table's look (s9-tables.css .lt9),
 *  flags for crests. `through` marks the places that go on with a gold edge. */
function NatTable({ game, rows, through }: { game: GameState; rows: TableRow[]; through?: (r: TableRow, i: number) => boolean }) {
  return (
    <div className="lt9 n9w-table"><div className="tblwrap fitwrap"><table className="dtable ltable fit">
      <colgroup><col width="36" /><col /><col width="24" /><col width="24" /><col width="40" /><col width="26" /><col width="40" /></colgroup>
      <thead><tr><th>{t('tables.colRank')}</th><th>{t('world.natColNation')}</th><th className="num">{t('tables.colP')}</th><th className="num">{t('common.w')}</th><th className="num">{t('tables.colDiff')}</th><th className="num">{t('tables.colBP')}</th><th className="num">{t('squad.colPts')}</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.teamId} className={`${game.natTeam === r.teamId ? 'me' : ''}${through?.(r, i) ? ' z-po' : ''}`}>
            <td className="num lt9-rank">{i + 1}</td>
            <td className="name"><span className="n9w-nat"><Flag code={r.teamId} size={18} /> <span>{nationName(r.teamId)}</span></span></td>
            <td className="num">{r.p}</td>
            <td className="num">{r.w}</td>
            <td className="num">{r.pf - r.pa > 0 ? '+' : ''}{r.pf - r.pa}</td>
            <td className="num">{r.bp}</td>
            <td className="num lt9-pts">{r.pts}</td>
          </tr>
        ))}
      </tbody>
    </table></div></div>
  )
}

export default function Nations() {
  const game = useStore(s => s.game)!
  const go = useStore(st => st.go)
  // THE WOMEN'S TESTS HAVE TABS TOO (QA, 1.9.15). The list named the men's
  // ids only, so a women's career saw its World Championship and nothing else
  const tabs = ([
    ['wc', 'world.natWc'], ['sn', 'world.natSn'], ['w:sn', 'world.natSn'], ['trc', 'world.natTrc'], ['w:p4', 'world.natP4'],
    ['pnc', 'world.natPnc'], ['nc', 'world.natNc'], ['aut', 'world.natAut'], ['w:aut', 'world.natAut'], ['tour', 'world.natTour'], ['w:sum', 'world.natTour'],
    ['lions', 'world.natLions'], ['w:lions', 'world.natLions'],
  ] as const).filter(([id]) => game.comps[id])
  // a provincial side on the Isles tour is a club, not a nation (QA, 1.9.15:
  // the tour's results read "blues v LIO")
  const side = (id: string) => game.clubs[id]
    ? <>{game.clubs[id].name}</>
    : <>{id === 'LIO' ? t('isles.short') : nationName(id)}</>
  const mark = (id: string) => game.clubs[id] ? <CrestT g={game} teamId={id} size={20} mr={0} /> : <Flag code={id} size={18} />
  const touch = useStore(s => s.touch)
  const [compId, setCompId] = useState<string>(tabs[0]?.[0] ?? 'rank')
  const comp = game.comps[compId]

  // ON TOUR THE SIDE HE COACHES IS THE TOUR PARTY (1.9.16). This panel went on
  // saying "You coach England" over England's camp all summer, while the
  // card above it said his assistant had England.
  const myNat = deskNat(game) ?? undefined
  const mySquad = myNat ? (game.natSquads[myNat] ?? []).map(id => game.players[id]).filter(Boolean) : []
  // no rating floor: the user's federation calls its best REAL players,
  // whatever their age or number - the preview must agree with the rule
  const myPool = myNat && !mySquad.length
    ? Object.values(game.players).filter(p => p.nat === myNat && p.clubId).sort((a, b) => b.ca - a.ca).slice(0, 26)
    : []

  return (
    <>
      {/* ---- THE LETTER FROM THE FOUR UNIONS ----
          Offer only: there is no button anywhere that asks for this job. The
          panel appears when they have written, and disappears once he answers.
          While he is on tour it stays, saying what he took on. */}
      {(game.isles?.season === game.season || islesCoach(game)) && (() => {
        const open = game.isles?.answer === 'open'
        const took = game.isles?.answer === 'yes'
        // THE BIGGEST LETTER IN THE GAME (1.9.16). It used to read "You meet
        // every condition the four unions set" over two grey buttons, which
        // is how a settings page talks. Gold, the tour's name, and what
        // saying yes costs.
        return (
          <div className={`card${open ? ' isles-invite' : ''}`} data-isles={game.isles?.answer ?? 'tour'} style={{ ...acc(open ? 'var(--gold)' : 'var(--primary)') }}>
            <SectionTitle sub={compLabel(game.comps['lions']?.name ?? game.comps['w:lions']?.name)}>{t('isles.title')}</SectionTitle>
            {open && <div className="isles-invite-head">{t('isles.inviteHead')}</div>}
            <div className="meta" style={{ padding: '0 10px 8px' }}>
              {open ? t('isles.inviteBody') : took ? t('isles.took') : t('isles.passed')}
            </div>
            {open && (
              <div className="btn-row" style={{ padding: '0 10px 10px' }}>
                <button className="btn ghost" onClick={() => { answerIsles(game, false); touch() }}>{t('isles.decline')}</button>
                <button className="btn gold" style={{ flex: 1.6 }} onClick={() => { answerIsles(game, true); touch() }}>{t('isles.accept')}</button>
              </div>
            )}
          </div>
        )
      })()}
      <TourOffice />
      {/* and when there is a tour on that he is NOT part of, the panel says
          which condition he has not met - a locked door with no sign on it is
          just a missing feature */}
      {/* only for a coach of one of the four unions it picks from (1.9.14): the
          international stage shows itself to the men and women who hold it */}
      {/* A SECRET UNTIL THE PAPERS NAME HIM (owner, 21 Nov 2026: "This should
          be a secret level that appears"). The card that told any coach of
          the four unions which condition he had not met gave the job away to
          people nowhere near it. It shows only while he is in the race. */}
      {game.islesRace?.season === game.season && !game.islesRace.out && game.isles?.season !== game.season && (
        <div className="card isles-invite" data-isles-race={game.islesRace.stage} style={{ ...acc('var(--gold)') }}>
          <SectionTitle sub={compLabel(game.comps['lions']?.name ?? game.comps['w:lions']?.name)}>{t('isles.title')}</SectionTitle>
          <div className="meta" style={{ padding: '0 10px 10px' }}>
            {t(`isles.race_${game.islesRace.stage}`, { rival: game.clubs[game.islesRace.rivals[0]]?.coach ?? '' })}
          </div>
        </div>
      )}
      {/* THE LEAD (2.0 menus). With a Test job: the flag, the world ranking as
          the big figure, and the squad as discs in the nation's colours (the
          list of names is in Notes). Without one: the three sides at the top
          of the world. Under either, the Test year on one line. */}
      <Sheet className="n9w n9w-lead" data-n9w-lead>
        {myNat ? (() => {
          const order = natRankOrder(game)
          const rank = order.indexOf(myNat) + 1
          const men = (mySquad.length ? mySquad : myPool).slice(0, 26)
          const kit = natKit(myNat) ?? undefined
          return (
            <Section>
              <div className="n9w-who">
                <Flag code={myNat} size={34} />
                <span><b>{myNat === 'LIO' ? t('isles.title') : nationName(myNat)}</b>
                  <span>{myNat === 'LIO' ? t('isles.short') : t('world.natYouCoach', { nat: nationName(myNat), ...nationVars(myNat) })}</span></span>
                <Tag tone={mySquad.length ? 'gold' : undefined}>{t(mySquad.length ? 'world.natTagCamp' : 'world.natTagBetween')}</Tag>
              </div>
              {rank > 0 && (
                <FigureRow>
                  <Figure size="lg" value={rank} label={t('world.natFigRank')} still />
                  <Figure value={(game.natRank?.[myNat] ?? 0).toFixed(2)} label={t('world.natFigPts')} />
                  <Figure value={men.length} label={t(mySquad.length ? 'world.natFigCamp' : 'world.natFigLikely')} still />
                </FigureRow>
              )}
              <DiscRow className="n9w-squad" size={26} items={men.map(p => ({ id: p.id, num: p.pos, colors: kit, club: p.clubId ? game.clubs[p.clubId] : undefined, name: p.name }))}
                onPick={id => go('player', Number(id))} />
              <Notes title={t('world.natSquadList')}>
                <p>{mySquad.length ? t('world.natWindowOpen', { n: mySquad.length }) : t('world.natBetween')}</p>
                <div className="tblwrap" style={{ marginTop: 6 }}><table className="dtable"><tbody>
                  {men.map(p => (
                    <tr key={p.id} {...rowNavTr(() => go('player', p.id))}>
                      <td className="muted">{p.pos}</td>
                      <td className="name">{p.name}</td>
                      <td className="muted">{p.clubId ? <ClubLink g={game} clubId={p.clubId} /> : ''}</td>
                      <td className="num">{p.age}</td>
                    </tr>
                  ))}
                </tbody></table></div>
              </Notes>
            </Section>
          )
        })() : (() => {
          const order = natRankOrder(game).slice(0, 3)
          const prev = game.natRankPrev ?? []
          return (
            <Section title={t('world.agTestTitle')}>
              <div className="n9w-podium">
                {order.map((code, i) => (
                  <div key={code} className={i === 0 ? 'first' : ''}>
                    <Flag code={code} size={i === 0 ? 34 : 24} />
                    <b className="k-n">{i + 1}<Move by={movedFrom(prev, code, i)} /></b>
                    <span>{nationName(code)}</span>
                    <span className="k-n">{(game.natRank?.[code] ?? 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )
        })()}
        {(() => {
          // THE TEST YEAR AS A CALENDAR: a bar for each tournament from its
          // first weekend to its last, one line down the page for today. The
          // tabs below open a tournament.
          const runs = tabs.map(([id, name]) => {
            const wks = game.fixtures.filter(f => f.compId === id).map(f => f.week)
            return wks.length ? { id: id as string, name: name as string, from: Math.min(...wks), to: Math.max(...wks) } : null
          }).filter((x): x is { id: string; name: string; from: number; to: number } => !!x).sort((a, b) => a.from - b.from)
          if (!runs.length) return null
          const end = Math.max(...game.fixtures.map(f => f.week), 2)
          const at = (w: number) => Math.max(0, Math.min(100, ((w - 1) / (end - 1)) * 100))
          return (
            <Section title={t('world.natCalendar')} right={`${weekDate(game.season, 1).slice(0, -5)} - ${weekDate(game.season, end).slice(0, -5)}`}>
              <div className="n9w-cal" data-n9w-cal>
                {runs.map(c => (
                  <div key={c.id} className={`n9w-run${c.to < game.week ? ' done' : c.from <= game.week ? ' live' : ''}`}
                    title={`${weekDate(game.season, c.from).slice(0, -5)} - ${weekDate(game.season, c.to).slice(0, -5)}`}>
                    <span>{t(c.name)}</span>
                    <span className="n9w-lane"><i style={{ left: `${at(c.from)}%`, width: `max(6px, ${at(c.to) - at(c.from)}%)` }} /><u style={{ left: `${at(game.week)}%` }} /></span>
                    <span className="k-n">{weekDate(game.season, c.from).slice(0, -5)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )
        })()}
      </Sheet>
      <div className="tab-bar seg9">
        {tabs.map(([id, name]) => (
          <button key={id} className={id === compId ? 'active' : ''} onClick={() => setCompId(id)}>{t(name)}</button>
        ))}
        <button className={compId === 'rank' ? 'active' : ''} onClick={() => setCompId('rank')}>{t('world.agTestNations')}</button>
      </div>
      {compId === 'rank' && <TestRankings game={game} />}
      {comp && compId !== 'rank' && <Tournament game={game} comp={comp} side={side} mark={mark} />}
      <div className="spacer" />
    </>
  )
}

/**
 * ONE TOURNAMENT (2.0 menus). A title won opens with the match's band. Then
 * one sheet: the tournament's weeks on a line, its pools or its table with the
 * places that go through marked on the edge (the rule behind the "?"), the
 * knockouts a round at a time with the winner in the full ink, and every
 * result and fixture by date with the score in the display face.
 */
function Tournament({ game, comp, side, mark }: { game: GameState; comp: Competition; side: (id: string) => React.ReactNode; mark: (id: string) => React.ReactNode }) {
  const pools = comp.pools && comp.pools.length >= 2 ? comp.pools : null
  const all = game.fixtures.filter(f => f.compId === comp.id).sort((a, b) => a.week - b.week || a.id - b.id)
  const ko = all.filter(f => f.stage)
  // A WORLD CHAMPIONSHIP IS POOLS AND A BRACKET (QA, 1.9.15), not one table
  // of twenty-four: a pool each, the two going through marked, and the
  // knockouts as they are drawn
  const through = new Set(ko.filter(f => f.stage === ko[0]?.stage).flatMap(f => [f.homeId, f.awayId]))
  // THE NATIONS TROPHY (1.9.15): two pools that only play each other, a
  // champion in each, so the pools are named for where they are and the
  // leader of each is the one marked
  const nc = comp.id === 'nc'
  const ncChamps = game.history.filter(h => h.season === game.season && h.compId === 'nc').map(h => h.champion)
  const champ = nc ? (ncChamps.length ? t('world.natNcChamps', { a: nationName(ncChamps[0]), b: nationName(ncChamps[1] ?? ncChamps[0]) }) : null)
    : comp.champion ? nationName(comp.champion) : null
  const list = pools ? all.filter(f => !f.stage) : all
  const weeks = [...new Set(all.map(f => f.week))]
  const w0 = weeks[0] ?? 1, w1 = Math.max(weeks[weeks.length - 1] ?? 2, w0 + 1)
  const at = (w: number) => (w - w0) / (w1 - w0)
  const date = (f: Fixture) => f.midweek ? fixtureDate(game.season, f.week, f.id, MIDWEEK_OFF) : weekDate(game.season, f.week).slice(0, -5)
  const tie = (f: Fixture, dim: boolean) => {
    const hw = f.played && f.homeScore > f.awayScore, aw = f.played && f.awayScore > f.homeScore
    const mine = !!game.natTeam && (f.homeId === game.natTeam || f.awayId === game.natTeam)
    return (
      <div key={f.id} className={`t9-fx ko${mine ? ' me' : ''}`}>
        <span className={`t9-h${dim && f.played && !hw ? ' out' : ''}`}>{side(f.homeId)}</span>
        {mark(f.homeId)}
        {f.played ? <span className="t9-sc k-n">{f.homeScore}-{f.awayScore}</span> : <span className="t9-v">{t('common.v')}</span>}
        {mark(f.awayId)}
        <span className={`t9-a${dim && f.played && !aw ? ' out' : ''}`}>{side(f.awayId)}</span>
      </div>
    )
  }
  const poolHelp = nc ? 'world.poolNc' : pools?.length === 6 ? 'world.pool6' : 'world.pool4'
  return (
    <>
      {champ && (
        <Band tone="gold" crest={comp.champion && !nc ? <Flag code={comp.champion} size={30} /> : undefined}
          word={nc ? compLabel(comp.name) : t('week.colChampions')} line={nc ? champ : `${champ} · ${compLabel(comp.name)}`} />
      )}
      <Sheet className="n9w" data-n9w-comp={comp.id}>
        <Section title={compLabel(comp.name)} help={pools ? poolHelp : undefined}>
          {weeks.length > 1 && (
            <Timeline label={compLabel(comp.name) ?? ''} now={game.week >= w0 && game.week <= w1 ? at(game.week) : undefined}
              from={weekDate(game.season, w0).slice(0, -5)} to={weekDate(game.season, w1).slice(0, -5)}
              points={weeks.map(w => { const fx = all.filter(f => f.week === w); return { at: at(w), label: `${weekDate(game.season, w).slice(0, -5)}${fx[0]?.stage ? ` ${stageShort(fx[0].stage)}` : ''}`, big: !!fx[0]?.stage, tone: fx.every(f => f.played) ? 'action' as const : undefined } })} />
          )}
          {pools ? pools.map((pool, pi) => (
            <div key={pi} className="n9w-pool">
              <div className="t9-shead"><span>{nc ? t(pi === 0 ? 'world.natNcPoolA' : 'world.natNcPoolB') : t('world.natPool', { p: String.fromCharCode(65 + pi) })}</span></div>
              <NatTable game={game} rows={sortTable(comp.table.filter(r => pool.includes(r.teamId)))}
                through={(r, i) => through.size ? through.has(r.teamId) : i < (nc ? 1 : 2)} />
            </div>
          )) : comp.table.length > 0 && <NatTable game={game} rows={sortTable(comp.table, tableRule(comp.id))} />}
        </Section>
        {pools && ko.length > 0 && (
          <Section title={t('world.natKnockouts')}>
            {/* A ROUND AT A TIME, THE WINNER IN THE FULL INK (1.9.16): sixteen
                results in one list read as a fixture dump, not a bracket */}
            {ko.filter((f, i) => ko.findIndex(x => x.stage === f.stage) === i).map(first => (
              <div key={first.stage} className="t9-stage" data-ko-round={first.stage}>
                <div className="t9-shead"><span>{stageName(first.stage!)}</span><span className="muted">{date(first)}</span></div>
                {ko.filter(f => f.stage === first.stage).map(f => tie(f, true))}
              </div>
            ))}
          </Section>
        )}
        <Section title={t('world.natResults')}>
          {[...new Set(list.map(f => f.week))].map(w => {
            const fx = list.filter(f => f.week === w)
            return (
              <div key={w} className="t9-stage">
                <div className="t9-shead"><span>{date(fx[0])}</span>{fx[0].stage ? <span className="muted">{stageName(fx[0].stage)}</span> : null}</div>
                {fx.map(f => tie(f, false))}
              </div>
            )
          })}
        </Section>
      </Sheet>
    </>
  )
}
