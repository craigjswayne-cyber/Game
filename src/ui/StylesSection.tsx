import { useState } from 'react'
import type { Attrs, Club, GameState } from '../game/model'
import {
  ATK_PRESET, ATK_STYLES, DEF_PRESET, DEF_STYLES, MATCHUP, POD_SHAPES, STYLE_MOVES, STYLE_NEEDS, applyAtkStyle, applyDefStyle, applyPodShape, atkBeats, atkName, defBeats, defName,
  podDesc, podName, styleFitRel, stylesOf, type AtkStyle, type DefStyle,
} from '../game/styles'
import { MOVE_BY_ID } from '../game/moves'
import { userFixtureThisWeek } from '../game/season'
import { t } from '../game/i18n'
import { DotMeter, Line, Notes, RadioRow, Section, Sheet, Tag } from './kit/index'
import { StyleDiagram } from './tacticsArt'

/**
 * THE ATTACK AND DEFENCE STYLES (1.8.2, owner: "5 attack and 5 defence
 * styles in Tactics, shown visually"), the Game Plan tab's opening view.
 *
 * Two pickers, each five drawn tiles and one card under them for the style
 * that is picked: what it is, what it beats and what beats it (straight off
 * the matchup table), what it needs from the men in the shirts and whether
 * this XV has it, how it sits against this week's opposition, and for an
 * attack which of the called moves belong to it. A tap sets the style and
 * its levers (styles.ts ATK_PRESET / DEF_PRESET); the dials themselves stay
 * on the Fine Tune view and move freely afterwards.
 */
const BRK_LABEL = 'tactics.sliderContest'

export default function StylesSection({ game, club, touch, toPlaybook }: { game: GameState; club: Club; touch: () => void; toPlaybook?: () => void }) {
  const tac = club.tactic
  const mine = stylesOf(game, club)!
  const fx = userFixtureThisWeek(game)
  const oppId = fx ? (fx.homeId === club.id ? fx.awayId : fx.homeId) : null
  const opp = oppId ? game.clubs[oppId] : undefined
  const theirs = opp ? stylesOf(game, opp) : null
  const at = (shirt: number, a: keyof Attrs) => {
    const id = tac.lineup[shirt - 1]
    const p = id != null ? game.players[id] : undefined
    return p ? p.a[a] : null
  }
  const needs = (id: AtkStyle | DefStyle) => STYLE_NEEDS[id].map(n => t('moves.needPart', {
    shirts: n.shirts.join('/'),
    attrs: n.attrs.map(a => t(`attrs.${a}`)).join(', '),
  })).join(' · ')
  const fitTag = (fit: number) => (
    <span data-style-fit={fit.toFixed(2)}>
      <Tag tone={fit < -0.1 ? 'danger' : undefined}>{t(fit > 0.1 ? 'styles.fitGood' : fit < -0.1 ? 'styles.fitPoor' : 'styles.fitOk')}</Tag>
    </span>
  )
  const vsLine = (m: number, style: string) => opp && (
    <span className={`tq-vs${m < 0 ? ' bad' : m > 0 ? ' good' : ''}`} data-style-vs={m > 0 ? 'good' : m < 0 ? 'bad' : 'even'}>
      {t(m > 0 ? 'styles.vsGood' : m < 0 ? 'styles.vsBad' : 'styles.vsEven', { team: opp.short, style })}
    </span>
  )

  const atk = mine.atk, def = mine.def
  const ab = atkBeats(atk), db = defBeats(def)
  const moves = STYLE_MOVES[atk].map(id => MOVE_BY_ID[id]).filter(Boolean).map(m => t(m.name))
  /* HOW WE PLAY, AS THE APPROVED BOARD HAS IT (StyleB, Craig 8 Dec 22:17).
     One side at a time (attack, defence). The styles are a radio list, each
     with its tag line; a tap previews one, drawn in lines with its name, what
     it is, whether this XV suits it and how it sits against this week's
     opposition, and three dot meters for the dials it sets. "Use this style"
     puts it on (styles.ts applyAtkStyle / applyDefStyle, as a tap did
     before). What it beats, what beats it, what it needs and the moves that
     belong to it are in Notes. */
  const [side, setSide] = useState<'atk' | 'def'>('atk')
  const [peek, setPeek] = useState<string | null>(null)
  const cur = side === 'atk' ? atk : def
  const shown = (peek && (side === 'atk' ? (ATK_STYLES as readonly string[]) : (DEF_STYLES as readonly string[])).includes(peek) ? peek : cur)
  const isAtk = side === 'atk'
  const sA = shown as AtkStyle, sD = shown as DefStyle
  const fit = isAtk ? styleFitRel(sA, at) : styleFitRel(sD, at)
  const lvl = (v: number) => Math.max(0, Math.min(4, Math.round(v / 25))) + 1
  const dots: [string, number, 'action' | 'info' | 'gold' | 'danger'][] = isAtk
    ? [[t('tactics.sliderTempo'), ATK_PRESET[sA].tempo, 'danger'], [t('tactics.sliderStyle'), ATK_PRESET[sA].style, 'info'], [t('tactics.sliderKicking'), ATK_PRESET[sA].kicking, 'action']]
    : [[t('tactics.sliderDefLine'), DEF_PRESET[sD].defLine, 'danger'], [t('tactics.sliderDefWidth'), DEF_PRESET[sD].defWidth, 'info'], [t(BRK_LABEL), DEF_PRESET[sD].ruckContest, 'gold']]
  const apply = () => { if (isAtk) applyAtkStyle(tac, sA); else applyDefStyle(tac, sD); setPeek(null); touch() }

  return <Sheet className="tq-sheet ln" data-tq="styles">
    <div className="tq-side" role="tablist" aria-label={t('styles.viewStyles')}>
      {(['atk', 'def'] as const).map(k => (
        <button key={k} role="tab" aria-selected={side === k} className={side === k ? 'on' : ''} data-style-side={k}
          onClick={() => { setSide(k); setPeek(null) }}>{t(k === 'atk' ? 'styles.sideAtk' : 'styles.sideDef')}</button>
      ))}
    </div>
    <Section title={t(isAtk ? 'styles.atkHeading' : 'styles.defHeading')} help="tactics.styles"
      more={isAtk && toPlaybook ? { label: t('styles.openPlaybook'), onClick: toPlaybook } : undefined}>
      <div className="ln-radios st-grid" role="radiogroup" aria-label={t(isAtk ? 'styles.atkHeading' : 'styles.defHeading')}>
        {(isAtk ? ATK_STYLES : DEF_STYLES).map(id => (
          <RadioRow key={id} on={shown === id} className={`st-tile${cur === id ? ' cur' : ''}`} data-style={id} data-in-use={cur === id ? '1' : undefined}
            aria-checked={cur === id}
            name={<>{t(isAtk ? atkName(id as AtkStyle) : defName(id as DefStyle))}{cur === id && <small className="st-inuse"> · {t('styles.inUse')}</small>}</>}
            tag={t(isAtk ? `styles.atk_${id}Tag` : `styles.def_${id}Tag`)}
            onClick={() => setPeek(id === cur ? null : id)} />
        ))}
      </div>
    </Section>
    <Section className="st-preview" data-style-card={cur} data-style-shown={shown}>
      <span className="st-prev-l">{t('styles.preview')}</span>
      <div className="st-prev-art"><StyleDiagram id={shown} /></div>
      <b className="st-prev-n">{t(isAtk ? atkName(sA) : defName(sD))}</b>
      <p className="st-prev-d">{t(isAtk ? `styles.atk_${sA}Desc` : `styles.def_${sD}Desc`)}</p>
      <span className="tq-fitrow">{fitTag(fit)}{theirs && (isAtk ? vsLine(MATCHUP[sA][theirs.def], t(defName(theirs.def))) : vsLine(-MATCHUP[theirs.atk][sD], t(atkName(theirs.atk))))}</span>
      <b className="st-prev-h">{t(isAtk ? 'tacticsScreen.withTheBall' : 'tacticsScreen.withoutTheBall')}</b>
      <div className="st-prev-dots">{dots.map(([l, v, tone]) => <DotMeter key={l} label={l} level={lvl(v)} tone={tone} />)}</div>
      {shown !== cur
        ? <button className="btn primary block st-use" data-act="use-style" onClick={apply}>{t('styles.useStyle')}</button>
        : isAtk && atk === 'pods' && (
          /* THE POD SHAPE (1.8.2 depth): the second decision inside a pod
             game, where the eight forwards stand */
          <div className="tq-pod" data-pod-shape={mine.pod ?? '1331'}>
            <div className="preset-row" role="radiogroup" aria-label={t('styles.podHeading')} style={{ alignItems: 'center', marginTop: 0, justifyContent: 'center' }}>
              <span className="ln-l">{t('styles.podHeading')}</span>
              {POD_SHAPES.map(id => (
                <button key={id} className={`preset-chip${(mine.pod ?? '1331') === id ? ' on' : ''}`} role="radio"
                  aria-checked={(mine.pod ?? '1331') === id} data-pod={id} onClick={() => { applyPodShape(tac, id); touch() }}>
                  {t(podName(id))}
                </button>
              ))}
            </div>
            <Line style={{ marginTop: 0, textAlign: 'center' }}>{t(podDesc(mine.pod ?? '1331'))}</Line>
          </div>
        )}
    </Section>
    <Notes>
      <p><b>{t(atkName(atk))}.</b> {t(`styles.atk_${atk}Desc`)}</p>
      <p data-beats="atk">{t('styles.beats', { list: ab.beats.map(d => t(defName(d))).join(', ') })}</p>
      <p>{t('styles.weak', { list: ab.weak.map(d => t(defName(d))).join(', ') })}</p>
      <p>{t('styles.needs', { list: needs(atk) })}</p>
      <p>{moves.length ? t('styles.movesFit', { moves: moves.join(', ') }) : t('styles.movesKick')}</p>
      <p><b>{t(defName(def))}.</b> {t(`styles.def_${def}Desc`)}</p>
      <p data-beats="def">{t('styles.beats', { list: db.beats.map(a => t(atkName(a))).join(', ') })}</p>
      <p>{t('styles.weak', { list: db.weak.map(a => t(atkName(a))).join(', ') })}</p>
      <p>{t('styles.needs', { list: needs(def) })}</p>
    </Notes>
  </Sheet>
}
