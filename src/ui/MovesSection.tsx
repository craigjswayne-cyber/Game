import { useEffect, useState } from 'react'
import type { Club, GameState } from '../game/model'
import { MOVE_BY_ID, isPackMove, isPenCall, isRedCall, isStrike, mixOf, movesFor, type Move } from '../game/moves'
import {
  MOVE_PACKS, markPacksSeen, movePacksOn, packEarned, packsWeek, ruleProgress, ruleText, unseenPacks, type MovePack,
} from '../game/movepacks'
import { seasonLabel } from '../game/model'
import { t } from '../game/i18n'
import { useStore } from '../store'
import { Section, Sheet, Tag } from './kit/index'
import { MOVE_DIAGRAMS, MoveDiagram } from './tacticsArt'
import MovePreview from './MovePreview'
import { FAMILIES, coachRead, familyOf, riskLines, whenLine, whoLine } from './moveNotes'

/**
 * THE PLAYBOOK, on the Set Piece tab's Moves view (1.8.1 moves, 1.8.2
 * playbook, game/moves.ts and game/armsrace.ts; redrawn for 2.0).
 *
 * Five slots: the base shape for open phases, the primary and the secondary
 * strike off first-phase ball, the red-zone play for their 22, and (round 6,
 * owner: "Penalty tap options should be a new slot on what to do in a
 * penalty situation") the tap play the side runs when it takes a quick tap.
 * Whether it taps at all is still the kickable-penalty call on the Kicking
 * view.
 *
 * PREVIEW, THEN PICK THE SLOT (owner: "You should be able to select which of
 * the moves goes where, like the main menu save option"): the slots sit at
 * the top as the board's five rows; under them the moves, by family; tap one
 * and it plays on a loop on the tactics board (MovePreview, the highlight
 * clip's own runs), with what it is for, when it works, what it risks, who
 * runs it and what the assistant makes of it this week (moveNotes.ts).
 * "Add to playbook" opens the slots as a list in the save-slot picker's
 * look, each saying what it holds now; one the move cannot go in is there
 * but greyed, and a tap on any other puts the move there, replacing what
 * was. A move already in the playbook offers "Remove from playbook" instead.
 * How well the side knows a move is not shown at all: familiarity, and what
 * a half-learnt move costs on the day, are left to the matches to teach
 * (owner).
 *
 * EVERY SLOT TAKES A TAP (round 6, owner: "I can't tap Open-Play Call"). A
 * filled slot previews its move, and an empty one narrows the moves below to
 * the ones that fit it; the move picked from there goes straight in with one
 * tap.
 *
 * MOVE PACKS (2.0, game/movepacks.ts; behind the MOVE_PACKS flag): under the
 * moves, the packs. A locked one says what earns it in plain words, and
 * nothing else: no price, no timer. An earned one's moves are in the list
 * above with the rest, and the first time the Playbook opens after one is
 * earned a quiet card at the top says so.
 */

type Slot = 'shape' | 'main' | 'alt' | 'red' | 'pen'
type SlotKey = 'moveShape' | 'moveMain' | 'moveAlt' | 'moveRed' | 'movePen'
type SlotDef = [Slot, string, SlotKey, (m: Move) => boolean]
const SLOTS: SlotDef[] = [
  ['shape', 'moves.shape', 'moveShape', m => m.group === 'shape'],
  ['main', 'moves.offLineout', 'moveMain', m => isStrike(m.id)],
  ['alt', 'moves.offScrum', 'moveAlt', m => isStrike(m.id)],
  ['red', 'moves.slotRed', 'moveRed', m => isRedCall(m.id)],
  ['pen', 'moves.slotPen', 'movePen', m => isPenCall(m.id)],
]
const MIXES: [number, string][] = [[80, 'moves.mixLean'], [67, 'moves.mixTwo'], [50, 'moves.mixEven']]

const packOf = (id: string): MovePack | undefined => MOVE_PACKS.find(p => p.moves.includes(id))

export default function MovesSection({ game, club, touch }: { game: GameState; club: Club; touch: () => void }) {
  const [pick, setPick] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  /** the empty slot last tapped: the moves below are the ones that fit it */
  const [want, setWant] = useState<Slot | null>(null)
  // the packs' own bookkeeping is saved, but it is not a change to the plan,
  // so it goes through the store's touch and not the board's
  const save = useStore(s => s.touch)
  // a coach hired this morning earns his pack now, not at the end of the week
  useEffect(() => { if (packsWeek(game).length) save() }, [game, save])
  const fresh = unseenPacks(game)

  const wantS = want ? SLOTS.find(s => s[0] === want) ?? null : null
  const tac = club.tactic
  const all = movesFor(game)
  const known = new Set(all.map(m => m.id))
  const current = (key: SlotKey, fits: (m: Move) => boolean) => {
    const id = tac[key]
    return id && MOVE_BY_ID[id] && known.has(id) && fits(MOVE_BY_ID[id]) ? id : null
  }
  const inBook = new Set(SLOTS.map(([, , k, f]) => current(k, f)).filter((x): x is string => !!x))

  const m = pick ? MOVE_BY_ID[pick] : null
  const both = !!current('moveMain', SLOTS[1][3]) && !!current('moveAlt', SLOTS[2][3])
  const mix = mixOf(tac)

  // the board is at the top of the sheet, so a move tapped far down the list
  // brings the board back into view: the tap is answered where it is drawn
  const choose = (id: string) => {
    setPick(id); setChoosing(false)
    requestAnimationFrame(() => document.querySelector('.mv-card .mv-preview')?.scrollIntoView({ block: 'nearest' }))
  }
  const place = (s: SlotDef) => {
    if (!m || !s[3](m)) return
    tac[s[2]] = m.id
    setChoosing(false)
    setWant(null)
    touch()
  }
  const remove = () => {
    if (!m) return
    for (const [, , k] of SLOTS) if (tac[k] === m.id) tac[k] = undefined
    setChoosing(false)
    touch()
  }
  /** a filled slot previews its move; an empty one shows what fits it */
  const tapSlot = (s: SlotDef, c: string | null) => {
    if (c) { setWant(null); choose(c); return }
    setWant(want === s[0] ? null : s[0])
    setPick(null)
    setChoosing(false)
  }
  const shown = wantS ? all.filter(wantS[3]) : all
  const read = m ? coachRead(game, club, m.id) : null
  const mPack = m && isPackMove(m.id) ? packOf(m.id) : undefined

  // the still on the board before anything is picked: the first move in the
  // playbook, or the first there is; a tap sets it running
  const stillId = [...inBook, ...all.map(o => o.id)].find(id => MOVE_DIAGRAMS.includes(id)) ?? null

  /* ONE SHEET (2.0 menus). The lead is the board: the picked move running on
     the grass, or a still of the first move in the playbook until one is
     picked. Under it the five slots as rows, then the moves by family. What
     a move is for stays on the screen with the assistant's verdict; when it
     works, what it risks and who runs it are a tap away in the move's own
     notes. The hints are the "?" (help.tactics.playbook). */
  return <Sheet className="tq-sheet ln" data-tq="moves">
    {fresh.length > 0 && (
      <Section className="pk-moment" role="status" data-pack-moment={fresh.map(p => p.id).join(' ')}
        title={<Tag tone="gold">{t('packs.momentTitle')}</Tag>}>
        {fresh.map(p => (
          <div key={p.id} className="pk-moment-line">
            {t('packs.momentBody', { pack: t(p.name), moves: p.moves.map(id => t(MOVE_BY_ID[id]?.name ?? id)).join(', ') })}
          </div>
        ))}
        <button className="btn ghost pk-ok" data-act="pack-seen" onClick={() => { markPacksSeen(game); save() }}>{t('packs.momentOk')}</button>
      </Section>
    )}

    <Section className="mv-card" title={t('moves.heading')} help="tactics.playbook" data-choosing={choosing ? '1' : undefined}>
      {m ? <div className="mv-preview" data-pick={m.id}>
        <div className="mv-board"><MovePreview id={m.id} /></div>
        <div className="mv-head">
          <b>{t(m.name)}</b>
          {inBook.has(m.id) && <Tag tone="gold">{t('plays.inBook')}</Tag>}
        </div>
        {mPack && <span className="mv-from" data-from-pack={mPack.id}>{t('plays.fromPack', { pack: t(mPack.name) })}</span>}
        <div className="tq-lead-d mv-does">{t(m.desc)}</div>
        {read && <div className="tq-lead-d mv-coach" data-coach={read.tone}><b>{read.verdict}</b></div>}
        <details className="tq-more">
          <summary>{t('kit.notes')}<span aria-hidden="true">›</span></summary>
          <dl className="mv-facts">
            <div><dt>{t('plays.labWhen')}</dt><dd>{whenLine(m)}</dd></div>
            <div><dt>{t('plays.labRisk')}</dt><dd>{[...riskLines(m), t('plays.riskDrill')].join(' ')}</dd></div>
            <div><dt>{t('plays.labWho')}</dt><dd>{whoLine(m)}</dd></div>
            {read && <div><dt>{t('plays.labCoach')}</dt><dd>{read.fit}{read.vs ? ` ${read.vs}` : ''}</dd></div>}
          </dl>
        </details>
        {inBook.has(m.id)
          ? <button className="btn ghost block" data-act="remove" onClick={remove}>{t('moves.remove')}</button>
          : wantS && wantS[3](m) && !choosing
            // picked from an empty slot's list: straight into that slot
            ? <button className="btn gold block" data-act="put" data-slot={wantS[0]} onClick={() => place(wantS)}>{t('moves.addTo', { slot: t(wantS[1]) })}</button>
            : choosing
              ? <>
                {/* THE SLOT PICKER, in the look of the main menu's saves: one
                    row a slot, what it holds under its name */}
                <div className="mv-slots">
                  {SLOTS.map(s => {
                    const [slot, heading, k, f] = s
                    const c = current(k, f)
                    return (
                      <button key={slot} className="btn mv-slot" data-slot={slot} data-filled={c ?? ''}
                        disabled={!f(m)} onClick={() => place(s)}>
                        <b>{t(heading)}</b>
                        <span>{c ? t(MOVE_BY_ID[c].name) : t('moves.none')}</span>
                      </button>
                    )
                  })}
                </div>
                <button className="btn ghost block" data-act="cancel" onClick={() => setChoosing(false)}>{t('player.cancel')}</button>
              </>
              : <button className="btn gold block" data-act="add" onClick={() => setChoosing(true)}>{t('moves.add')}</button>}
      </div> : !wantS && stillId && (
        <button className="mv-hint tq-still" data-still={stillId} aria-label={t(MOVE_BY_ID[stillId].name)} onClick={() => choose(stillId)}>
          <MoveDiagram id={stillId} />
          <span className="tq-still-n">{t(MOVE_BY_ID[stillId].name)}</span>
        </button>
      )}

      {/* THE FIVE SLOTS, as the board's rows: what each holds, at a glance */}
      <div className="mv-calls">
        {SLOTS.map(s => {
          const [slot, heading, k, f] = s
          const c = current(k, f)
          const on = c ? c === pick : want === slot
          return (
            <button key={slot} className={`preset-chip mv-callchip${on ? ' on' : ''}${c ? ' filled' : ''}`}
              data-call={slot} data-filled={c ?? ''} aria-pressed={on}
              onClick={() => tapSlot(s, c)}>
              <b>{t(heading)}</b>
              <span>{c ? t(MOVE_BY_ID[c].name) : t('moves.none')}</span>
            </button>
          )
        })}
      </div>
      {both && <div className="tq-lead-d mv-mixlabel">{t('moves.mixLabel', { pct: mix })}</div>}
      {both && <div className="preset-row mv-chips mv-mix">
        {MIXES.map(([v, k]) => (
          <button key={v} className={`preset-chip${mix === v ? ' on' : ''}`} aria-pressed={mix === v} data-mix={v}
            onClick={() => { tac.moveMix = v; touch() }}>{t(k)}</button>
        ))}
      </div>}

      {wantS && <div className="mv-want" data-want={wantS[0]}>
        <span className="meta">{t('moves.pickFor', { slot: t(wantS[1]) })}</span>
        <button className="preset-chip" data-act="all" onClick={() => setWant(null)}>{t('moves.showAll')}</button>
      </div>}
      {/* THE MOVES, BY FAMILY: the shapes, the strikes, the plays for their
          line and the quick taps, each a row with what it beats */}
      <div className="mv-chips mv-families">
      {FAMILIES.map(([fam, label]) => {
        const rows = shown.filter(o => familyOf(o) === fam)
        if (!rows.length) return null
        return (
          <div key={fam} className="mv-family" data-family={fam}>
            <div className="fact-label mv-famlabel">{t(label)}</div>
            <div className="mv-list">
              {rows.map(o => (
                <button key={o.id} className={`mv-row${pick === o.id ? ' on' : ''}${inBook.has(o.id) ? ' mv-in' : ''}`}
                  aria-pressed={pick === o.id} data-move={o.id} onClick={() => choose(o.id)}>
                  {/* the name alone: when it works is in the move's own notes */}
                  <b>{t(o.name)}</b>
                </button>
              ))}
            </div>
          </div>
        )
      })}
      </div>
    </Section>

    {movePacksOn() && <PacksList game={game} />}
  </Sheet>
}

/** The packs: earned ones say when, locked ones what earns them. */
function PacksList({ game }: { game: GameState }) {
  const earned = MOVE_PACKS.filter(p => packEarned(game, p.id)).length
  return (
    <Section title={t('packs.heading')} help="tactics.packs" right={<><b>{earned}</b> / {MOVE_PACKS.length}</>}>
      <div className="pk-list" data-packs>
        {MOVE_PACKS.map(p => {
          const got = packEarned(game, p.id)
          const when = game.movePacks?.packs[p.id]?.got
          const prog = got ? null : ruleProgress(game, p.rule)
          return (
            <div key={p.id} className={`pk-card${got ? ' earned' : ' locked'}`} data-pack={p.id} data-earned={got ? '1' : '0'} title={t(p.desc)}>
              <div className="pk-top">
                <b>{t(p.name)}</b>
                <span className="pk-state"><Tag tone={got ? 'gold' : undefined}>{t(got ? 'packs.earned' : 'packs.locked')}</Tag></span>
              </div>
              <div className="pk-moves">{p.moves.map(id => t(MOVE_BY_ID[id]?.name ?? id)).join(' · ')}</div>
              {got
                ? <div className="pk-rule">{t('packs.earnedIn', { season: seasonLabel(when?.season ?? game.season) })}</div>
                : <div className="pk-rule">
                  <span>{t('packs.sentence', { text: ruleText(p.rule) })}</span>
                  {prog && <span className="pk-prog">{prog}</span>}
                </div>}
            </div>
          )
        })}
      </div>
      <details className="tq-more">
        <summary>{t('kit.notes')}<span aria-hidden="true">›</span></summary>
        {MOVE_PACKS.map(p => <p key={p.id}><b>{t(p.name)}.</b> {t(p.desc)}</p>)}
      </details>
    </Section>
  )
}
