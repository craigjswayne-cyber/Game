// 1.9.21's commentary feed, laid over the 3D match (release2 commentary1921).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../../../store'
import { eventText, type MatchEvent } from '../../../game/model'
import { natKit } from '../../../data/natcolours'
import { tokenColor } from '../../highlight/draw'
import { kitColours, kitInk, pageSpares } from '../../kit'
import { FEED_ROWS, useFeedGlide } from './feedGlide'

/**
 * THE CLASSIC SCREEN'S COMMENTARY ON THE GROUND (Craig, 15 Dec 2026: "I love the
 * commentary style in 1.9.21 so overlay that over the 2.0.0 dev style").
 *
 * This is Live.tsx's phone feed, line for line: the last five lines in a fixed
 * box, newest at the foot, the stack gliding up by the new line's height
 * (useFeedGlide), the current line in its side's kit with the text in whichever
 * ink reads on it, older lines in a dark box tinted with their side, dimming a
 * step each line they age; gold for a score, the card colours, the TMO, blue for
 * a penalty, on the minute; each line just its box, no outline (Craig, 15 Dec); and a try flashing in its colours the other way
 * round for a second. Same classes, same rules (copied into the shadow root as
 * world/match/comm1921.css).
 *
 * What it reads is the story's place (store liveMatch.cursor), which the ground
 * moves on as each line is told (Live3D onPassed), so the feed is exactly in step
 * with the scorebug and the moment on the pitch, and never ahead of either.
 *
 * It is drawn into the ground's own commentary band (`target`, the shadow root's
 * .feed), so it takes the band's place in the layout and goes wherever the band
 * goes: hidden under a sheet, the touchline, the walk-out and full time.
 */
export function Comm1921({ target }: { target: HTMLElement }) {
  const live = useStore(s => s.liveMatch)!
  const game = useStore(s => s.game)!
  const listRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const { ctx, fixture, cursor } = live
  const events = ctx.events

  // NO LOG ON THE GROUND (Craig, 16 Dec 08:21 and 08:37: "Remove commentary from the
  // half time bit"; "put it behind a button at full time ... Currently it's inconsistent
  // due to lines of text so you end up with a random line"). The feed is only ever the
  // live lines; at half time, the hour and full time it is hidden (comm1921.css), and
  // the whole match's commentary is a sheet behind a button in the full-time review
  // (Live3D.tsx).
  // the lines told so far that say something (a line the screen keeps silent is silent here too)
  const told: { e: MatchEvent; i: number }[] = []
  for (let i = 0; i < Math.min(cursor, events.length); i++) if (eventText(events[i])) told.push({ e: events[i], i })
  const rows = told.slice(-FEED_ROWS)
  const newest = told.length ? told[told.length - 1].i : -1

  // NO LINE CUT IN HALF, EVER: a line the fixed panel has no room for whole is not
  // shown (its resting place, without the glide, starts above the panel's top), so the
  // panel shows only whole lines, fewer of them when they run long. Worked out again
  // whenever the panel or the list changes size (Large commentary, the type size, a
  // font arriving, a turn of the phone), not only when a line is added.
  const markCut = () => {
    const list = listRef.current, box = boxRef.current
    if (!list || !box) return
    const room = box.clientHeight, h = list.offsetHeight
    for (const el of Array.from(list.children) as HTMLElement[]) el.classList.toggle('cut', room - h + el.offsetTop < -1)
  }
  useLayoutEffect(markCut)
  useEffect(() => {
    const list = listRef.current, box = boxRef.current
    if (!list || !box || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => markCut())
    ro.observe(box); ro.observe(list)
    return () => ro.disconnect()
  }, [])

  // A TRY FLASHES (Live.tsx): only a try line the story has just stepped onto
  const [flash, setFlash] = useState(-1)
  const flashFrom = useRef(cursor)
  useEffect(() => {
    const from = flashFrom.current
    flashFrom.current = cursor
    if (cursor <= from || cursor - from > 3) return
    for (let i = cursor - 1; i >= from; i--) if (events[i]?.type === 'TRY' && events[i].teamId) { setFlash(i); return }
  }, [cursor])
  useEffect(() => {
    if (flash < 0) return
    const timer = setTimeout(() => setFlash(-1), 1100)
    return () => clearTimeout(timer)
  }, [flash])

  useFeedGlide(listRef, told.length)

  const cls = (e: MatchEvent) =>
    e.fx === 'TMO' || e.fx === 'NOTRY' ? 'tmo'
      : e.type === 'TRY' || e.type === 'FT' || e.type === 'DG' ? 'big'
      : e.type === 'YC' ? 'card-y'
      : e.type === 'RC' ? 'card-r'
      : e.type === 'INJ' ? 'inj'
      : e.type === 'PEN' || e.k === 'comm.penTouchOwnHalf' || e.k === 'comm.penKickableAsk' ? 'pen' : ''
  const kits = kitColours(pageSpares(tokenColor),
    game.clubs[fixture.homeId]?.colors ?? natKit(fixture.homeId) ?? undefined,
    game.clubs[fixture.awayId]?.colors ?? natKit(fixture.awayId) ?? undefined)
  // JUST THE COLOUR BOX (Craig, 15 Dec 22:35: "The commentary box shouldn't have a black
  // outline - it should just be the colour box"): the newest line is its side's kit and
  // nothing round it; an older line is a dark box with a touch of its side's colour
  const lineStyle = (e: MatchEvent): React.CSSProperties | undefined => {
    if (!e.teamId) return undefined
    const [fill] = e.teamId === fixture.awayId ? kits.away : kits.home
    return { background: kitInk(fill).fill, color: kitInk(fill).ink }
  }
  const oldStyle = (e: MatchEvent): React.CSSProperties | undefined => {
    if (!e.teamId) return undefined
    const fill = (e.teamId === fixture.awayId ? kits.away : kits.home)[0]
    return { background: `color-mix(in srgb, ${fill} 16%, var(--c1921-box))` }
  }
  const flashStyle = (e: MatchEvent, i: number) => {
    if (i !== flash || !e.teamId) return undefined
    const fill = (e.teamId === fixture.awayId ? kits.away : kits.home)[0]
    return { '--flash-bg': kitInk(fill).ink, '--flash-fg': kitInk(fill).fill } as React.CSSProperties
  }

  return createPortal(
    <div className="comm-feed" aria-live="off" data-c1921 ref={boxRef}>
      <div className="comm-list" ref={listRef}>
        {rows.map(({ e, i }, j) => {
          const age = Math.min(rows.length - 1 - j, 3)
          return (
            <div key={i} data-k={i}
              className={`comm-line ${cls(e)}${e.teamId ? ' kit' : ''}${i === newest ? ' cur now-line fresh' : ` old a${Math.min(3, age)}`}${i === flash ? ' try-flash' : ''}`}
              style={{ ...(i === newest ? lineStyle(e) : oldStyle(e)), ...flashStyle(e, i) }}>
              <span className="min">{Math.min(80, e.min)}'</span>
              <span className="txt">{eventText(e)}</span>
            </div>
          )
        })}
      </div>
    </div>,
    target,
  )
}
