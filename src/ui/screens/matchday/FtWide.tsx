// Full time on a tablet on its side: the match flow, the player of the match and the key moments.

import { useEffect, useState, type RefObject } from 'react'
import { useStore } from '../../../store'
import { t } from '../../../game/i18n'
import { teamShort } from '../../../game/matchEngine'
import type { GameState, MatchEvent } from '../../../game/model'
import { PosBadge, CrestT } from '../../components'
import { Glyph } from '../../glyphs'
import { CountUp } from '../../CountUp'
import { tokenColor } from '../../HighlightClip'
import { kitColours, pageSpares } from '../../kit'
import { natKit } from '../../../data/natcolours'
import { flowHtml, inkOn, FLOW_CSS } from '../../../world/match/flow'

/**
 * FULL TIME AS ITS OWN PAGE ON A TABLET (2.0.0, Craig, 21 Dec 23:15: "treat the
 * iPad/tablets as its own separate model ... a big full-time screen"). Over the
 * 1.9.20 review the tablet puts the story of the afternoon: the match flow with
 * every score and card where it happened, the player of the match with his mark,
 * and the key moments in order with the score as it stood after each. Words and
 * pictures only, read from the match as it was played.
 */

/** A TABLET, EITHER WAY UP: the screen's own flag for one on its side (screen.ts sets
 *  .wide on the host), or a page at least 700 px across upright. A phone is neither. */
export function useWide(host: RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const el = host.current
    if (!el) return
    const mq = typeof matchMedia === 'function' ? matchMedia('(min-width: 700px) and (min-height: 700px)') : null
    const read = () => setWide(el.classList.contains('wide') || !!mq?.matches)
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { attributes: true, attributeFilter: ['class'] })
    mq?.addEventListener?.('change', read)
    return () => { mo.disconnect(); mq?.removeEventListener?.('change', read) }
  }, [host])
  return wide
}

const sideKit = (g: GameState, id: string): string[] | undefined => g.clubs[id]?.colors ?? natKit(id) ?? undefined
const POINTS: Partial<Record<MatchEvent['type'], number>> = { TRY: 5, CON: 2, PEN: 3, DG: 3 }

export function FtStory() {
  const game = useStore(s => s.game)!
  const live = useStore(s => s.liveMatch)!
  const ctx = live.ctx
  const homeId = live.fixture.homeId, awayId = live.fixture.awayId
  const kits = kitColours(pageSpares(tokenColor), sideKit(game, homeId), sideKit(game, awayId))
  const colour = (id: string) => (sideKit(game, id) ? (id === homeId ? kits.home : kits.away)[0] : tokenColor('--text-muted'))
  const events = ctx.events
  const words = { try: t('world.bandTry'), pen: t('world.kickPen'), drop: t('world.kickDrop'), yc: t('world.cardYellow'), rc: t('world.cardRed'), label: t('world.flowLabel') }
  const flow = flowHtml(events, events.length - 1,
    { id: homeId, colour: colour(homeId), name: teamShort(game, homeId) },
    { id: awayId, colour: colour(awayId), name: teamShort(game, awayId) }, words, true)

  // the player of the match, with the mark the record keeps (finalR once filed)
  const motm = ctx.motmId != null ? game.players[ctx.motmId] : null
  const motmSide = motm ? [ctx.home, ctx.away].find(s => (s.finalR ?? s.ratings).has(motm.id)) : undefined
  const motmR = motm && motmSide ? Math.min(10, Math.max(1, (motmSide.finalR ?? motmSide.ratings).get(motm.id)!)) : null

  // the key moments in order: tries (with their conversion), kicks at goal and cards,
  // each with the score as it stood after it
  let h = 0, a = 0
  const rows: { e: MatchEvent; score: string; conv: boolean }[] = []
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    // a penalty try has no scorer and no kick: seven (walkout.ts pointsOf); extra time's
    // lines carry the running score themselves (settleKnockout)
    const pts = e.type === 'TRY' && e.playerId == null ? 7 : POINTS[e.type] ?? 0
    if (typeof e.homeScore === 'number' && typeof e.awayScore === 'number') { h = e.homeScore; a = e.awayScore }
    else if (pts) { if (e.teamId === homeId) h += pts; else if (e.teamId === awayId) a += pts }
    if (e.type === 'CON') { const last = rows[rows.length - 1]; if (last?.e.type === 'TRY' && last.e.teamId === e.teamId) { last.conv = true; last.score = `${h}–${a}` } continue }
    if (e.type === 'TRY' || e.type === 'PEN' || e.type === 'DG' || e.type === 'YC' || e.type === 'RC') rows.push({ e, score: `${h}–${a}`, conv: false })
  }
  const what = (e: MatchEvent, conv: boolean) => e.type === 'TRY' ? (conv ? `${words.try} + ${t('world.kickCon').toLocaleLowerCase()}` : words.try)
    : e.type === 'PEN' ? words.pen : e.type === 'DG' ? words.drop : e.type === 'YC' ? words.yc : words.rc

  return (
    <div className="ft-story" data-ft-story>
      <style>{FLOW_CSS}</style>
      <div className="ft-flow card">
        <h3>{t('world.flowLabel')}</h3>
        <div dangerouslySetInnerHTML={{ __html: flow }} />
      </div>
      {motm && motmR != null && (
        <div className="ft-motm card" data-ft-motm>
          <em>{t('world.ftMotm')}</em>
          <div className="ft-motm-row">
            {motmSide && <CrestT g={game} teamId={motmSide.teamId} size={44} mr={0} />}
            <div className="ft-motm-who">
              <b>{motm.name}</b>
              <span><PosBadge pos={motm.pos} /> {motmSide ? teamShort(game, motmSide.teamId) : ''}</span>
            </div>
            <div className="ft-motm-r"><Glyph name="star" /><CountUp value={motmR} from={0} exact format={v => v.toFixed(1)} /></div>
          </div>
        </div>
      )}
      <div className="ft-moments card" data-ft-moments>
        <h3>{t('world.ftMoments')}</h3>
        <ol style={{ gridTemplateRows: `repeat(${Math.max(1, Math.ceil(rows.length / 2))}, auto)` }}>
          {rows.map(({ e, score, conv }, i) => (
            <li key={i} className={`ftm ${e.type.toLowerCase()}${e.teamId === homeId ? ' home' : ' away'}`} style={{ ['--c' as string]: colour(e.teamId), ['--k' as string]: inkOn(colour(e.teamId)) }}>
              <span className="ftm-min">{Math.min(80, e.min)}'</span>
              <i className="ftm-ico" aria-hidden="true">{e.type === 'TRY' ? <Glyph name="ball" /> : e.type === 'PEN' || e.type === 'DG' ? <Glyph name="posts" /> : null}</i>
              <span className="ftm-txt"><b>{e.playerName ?? teamShort(game, e.teamId)}</b><small>{what(e, conv)}</small></span>
              <span className="ftm-score">{e.type === 'YC' || e.type === 'RC' ? '' : score}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
