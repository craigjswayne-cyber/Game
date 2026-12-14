import { useEffect, useState } from 'react'
import { R2 } from '../../game/release2'
import { useStore } from '../../store'
import { canDraw } from '../../world/device'
import { onMatchScreen, readMatchPrefs } from '../matchPrefs'
import { Live3D } from './matchday/Live3D'
import { userMatchThisWeek } from '../../game/season'
import { t } from '../../game/i18n'
import { Live } from './matchday/Live'
import { NationPreview } from './matchday/NationPreview'
import { Preview } from './matchday/Preview'

export default function MatchDay() {
  const game = useStore(s => s.game)!
  const live = useStore(s => s.liveMatch)
  const { back } = useStore.getState()
  // THE 2.0 SCREEN OR THE 1.9.20 ONE (stage 6). The ground when this phone can draw
  // it and the manager has not picked the classic screen in Match settings; the
  // classic screen for a match the assistant has already played (Instant Result's
  // full-time card) and whenever the ground cannot be drawn or fetched.
  // (release2.ts match3d off: 1.9.22's screen, always)
  const [classic, setClassic] = useState(() => !R2.match3d || readMatchPrefs().screen === 'classic' || !canDraw())
  useEffect(() => onMatchScreen(screen => setClassic(!R2.match3d || screen === 'classic' || !canDraw())), [])

  // ONE DECISION POINT, OR THE SCREEN LIES.
  //
  // This used to read the CLUB fixture first and fall back to the Test, while
  // store.kickOff and store.instantResult both read userMatchThisWeek, which
  // ranks the Test above it. So on a week holding both, this screen previewed
  // Northampton's Saturday and the button underneath played Scotland's (user:
  // "it showed my club game, I ran it and it played another international
  // game"). The preview and the kick-off now read the same function, so they
  // cannot disagree; the club game the assistant is taking is named below
  // rather than offered.
  const fx = live?.fixture ?? userMatchThisWeek(game)
  if (!fx) {
    return (
      <div className="title-screen">
        <div>{t('matchday.noFixture')}</div>
        <button className="btn gold" style={{ marginTop: 16 }} onClick={back}>{t('matchday.back')}</button>
      </div>
    )
  }
  if (live) return classic || (live.done && live.cursor >= live.events.length) ? <Live /> : <Live3D onFail={() => setClassic(true)} />
  const isClubMatch = fx.homeId === game.userClubId || fx.awayId === game.userClubId
  return isClubMatch ? <Preview fxId={fx.id} /> : <NationPreview fxId={fx.id} />
}

// The named exports this file has always had, so they stay importable from here.
export { SquadSheet, condWord } from './matchday/SquadSheet'
