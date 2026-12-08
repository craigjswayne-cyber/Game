import type { Attrs, Club, GameState } from '../game/model'
import {
  ATK_STYLES, DEF_STYLES, MATCHUP, POD_SHAPES, STYLE_MOVES, STYLE_NEEDS, applyAtkStyle, applyDefStyle, applyPodShape, atkBeats, atkName, defBeats, defName,
  podDesc, podName, styleFitRel, stylesOf, type AtkStyle, type DefStyle,
} from '../game/styles'
import { MOVE_BY_ID } from '../game/moves'
import { userFixtureThisWeek } from '../game/season'
import { t } from '../game/i18n'
import { Choices, Line, Notes, Section, Sheet, Tag } from './kit/index'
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
  const atkFit = styleFitRel(atk, at), defFit = styleFitRel(def, at)
  const moves = STYLE_MOVES[atk].map(id => MOVE_BY_ID[id]).filter(Boolean).map(m => t(m.name))
  /** the chosen style in one line: its tag line, whether this XV suits it
   *  and how it sits against this week's opposition */
  const chosen = (id: AtkStyle | DefStyle, tag: string, fit: number, vs: React.ReactNode) => (
    <Line className="st-body" data-style-card={id}>
      <span className="st-tag">{tag}</span>
      <span className="tq-fitrow">{fitTag(fit)}{vs}</span>
    </Line>
  )

  /* ONE SHEET, TWO ROWS OF FIVE (the decluttered trial). Each picker is its
     five styles drawn as lines; the chosen one is green over a line, and one
     line under the row says what it is, whether this XV suits it and how it
     sits against this week's opposition. What it beats, what beats it, what
     it needs and the moves that belong to it are reading, so they are in
     Notes at the foot. */
  return <Sheet className="tq-sheet ln" data-tq="styles">
    <Section title={t('styles.atkHeading')} help="tactics.styles" more={toPlaybook ? { label: t('styles.openPlaybook'), onClick: toPlaybook } : undefined}>
      <Choices cols={5} className="routine-grid st-grid" role="radiogroup" aria-label={t('styles.atkHeading')}>
        {ATK_STYLES.map(id => (
          <button key={id} className={`speech-tile st-tile ln-choice${atk === id ? ' sel' : ''}`} role="radio" aria-checked={atk === id}
            data-style={id} onClick={() => { applyAtkStyle(tac, id); touch() }}>
            <StyleDiagram id={id} />
            <b>{t(atkName(id))}</b>
          </button>
        ))}
      </Choices>
      {chosen(atk, t(`styles.atk_${atk}Tag`), atkFit, theirs && vsLine(MATCHUP[atk][theirs.def], t(defName(theirs.def))))}
      {/* THE POD SHAPE (1.8.2 depth): the second decision inside a pod game,
          where the eight forwards stand; styles.ts POD_FX shifts the Pods
          style's effect a little each way, and the clip draws the shape */}
      {atk === 'pods' && (
        <div className="tq-pod" data-pod-shape={mine.pod ?? '1331'}>
          <div className="preset-row" role="radiogroup" aria-label={t('styles.podHeading')} style={{ alignItems: 'center', marginTop: 0 }}>
            <span className="ln-l">{t('styles.podHeading')}</span>
            {POD_SHAPES.map(id => (
              <button key={id} className={`preset-chip${(mine.pod ?? '1331') === id ? ' on' : ''}`} role="radio"
                aria-checked={(mine.pod ?? '1331') === id} data-pod={id} onClick={() => { applyPodShape(tac, id); touch() }}>
                {t(podName(id))}
              </button>
            ))}
          </div>
          <Line style={{ marginTop: 0 }}>{t(podDesc(mine.pod ?? '1331'))}</Line>
        </div>
      )}
    </Section>

    <Section title={t('styles.defHeading')}>
      <Choices cols={5} className="routine-grid st-grid" role="radiogroup" aria-label={t('styles.defHeading')}>
        {DEF_STYLES.map(id => (
          <button key={id} className={`speech-tile st-tile ln-choice${def === id ? ' sel' : ''}`} role="radio" aria-checked={def === id}
            data-style={id} onClick={() => { applyDefStyle(tac, id); touch() }}>
            <StyleDiagram id={id} />
            <b>{t(defName(id))}</b>
          </button>
        ))}
      </Choices>
      {/* the matchup read from their side: their attack into this defence */}
      {chosen(def, t(`styles.def_${def}Tag`), defFit, theirs && vsLine(-MATCHUP[theirs.atk][def], t(atkName(theirs.atk))))}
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
