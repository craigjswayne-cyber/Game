// The kickable-penalty decision (the assistant's half-time word went, owner 20 Dec).

import { R2 } from '../../../game/release2'
import { useStore } from '../../../store'
import { goalKicker, teamShort } from '../../../game/matchEngine'
import { longKickAdj, markAdj, penMark } from '../../../game/match/kicking'
import { t } from '../../../game/i18n'
import { Glyph } from '../../glyphs'
import { acc } from '../../accent'
import { feel } from '../../audio'


/** A kickable penalty: posts, corner, or tap - your call, gaffer. */
export function DecisionPanel() {
  const game = useStore(s => s.game)!
  const live = useStore(s => s.liveMatch)!
  const { decide } = useStore.getState()
  const ctx = live.ctx
  const mine = ctx.home.teamId === ctx.userSideId ? ctx.home : ctx.away
  const opp = mine === ctx.home ? ctx.away : ctx.home
  const diff = mine.score - opp.score
  // whoever will actually take it: the first choice may be in the bin
  const kicker = goalKicker(game, mine)
  // where the referee's mark is: how far out, how far across (1.9.17)
  const d = ctx.decision
  const mark = penMark(ctx, mine, d?.wide ?? 0, d?.fld ?? ctx.field)
  const acrossM = Math.round(Math.abs(mark.wide))
  const adj = markAdj(mark) + longKickAdj(mark)
  const markLine = t(acrossM < 5 ? 'matchday.penMarkFront' : mark.wide < 0 ? 'matchday.penMarkLeft' : 'matchday.penMarkRight', { dist: mark.dist, wide: acrossM })
  const markWord = t(adj >= 0.04 ? 'matchday.penMarkEasy' : adj <= -0.1 ? 'matchday.penMarkHard' : 'matchday.penMarkFair')

  const options = [
    {
      id: 'posts' as const, icon: 'posts', name: t('matchday.optPosts'),
      desc: t(adj <= -0.1 ? 'matchday.optPostsDHard' : diff < 0 && diff >= -3 ? 'matchday.optPostsDLead' : 'matchday.optPostsD',
        { kicker: kicker ? kicker.name : t('matchday.yourKicker') }),
    },
    {
      id: 'corner' as const, icon: 'attack', name: t('matchday.optCorner'),
      desc: t('matchday.optCornerD'),
    },
    {
      id: 'tap' as const, icon: 'bolt', name: t('matchday.optTap'),
      desc: t('matchday.optTapD'),
    },
  ]

  return (
    <div className="card" data-pen-call style={{ margin: '12px 0', ...acc('var(--danger)') }}>
      <h3 style={{ fontSize: '1rem' }}>{t('matchday.penCall')}</h3>
      <div className="meta" style={{ marginBottom: 8 }}>
        {/* home first, as the scoreboard reads (QA MIN-3); "1 ahead" says whose call it is */}
        {t('matchday.penScore', { home: teamShort(game, ctx.home.teamId), hs: ctx.home.score, as: ctx.away.score, away: teamShort(game, ctx.away.teamId) })}
        {diff < 0 ? t('matchday.penBehind', { n: -diff }) : diff > 0 ? t('matchday.penAhead', { n: diff }) : t('matchday.penLevel')}
        {t('matchday.penMin', { min: ctx.lastMin })}
      </div>
      <div data-pen-mark style={{ fontSize: '0.8125rem', marginBottom: 8 }}>
        <b>{markLine}</b> {markWord}
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {options.map(o => (
          <button key={o.id} className="btn ghost" style={{ textAlign: 'left', padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center' }}
            onClick={() => { decide(o.id); if (R2.match3d) feel('decision') }}>
            <span style={{ fontSize: '1.25rem' }}><Glyph name={o.icon} /></span>
            <span>
              <b style={{ display: 'block', fontSize: '0.875rem' }}>{o.name}</b>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
