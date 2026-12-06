import type { GameState, Player } from '../game/model'
import { t } from '../game/i18n'
import { baseState, roomMood, type TalkSetting } from '../game/teamtalk'

/**
 * ---- HOW THE ROOM FEELS, BEFORE YOU SPEAK TO IT (1.8.0) ----
 *
 * The classic manager game puts the whole matchday squad in front of you
 * before the team talk: every name, what kind of person they are and how they
 * feel about the game. The talk used to open straight onto the tones with no
 * idea who was sitting in the room (owner, 26 Sep 2026, with FM26 mobile
 * screenshots: "integrate all the above so it has the depth").
 *
 * The mood is read from what the game already tracks - morale, form and
 * condition - so it is honest: a man who reads "nervous" really is low on
 * morale, and the tone you pick lands on exactly these numbers.
 */
export type Mood = { k: string; tone: 'good' | 'ok' | 'low' }

export function moodOf(p: Player, starting: boolean): Mood {
  if (p.cond < 72) return { k: 'mood.leggy', tone: 'low' }
  if (p.morale >= 8.5) return { k: 'mood.believes', tone: 'good' }
  if (p.morale >= 7.5 && p.form >= 6.5) return { k: 'mood.lookingForward', tone: 'good' }
  if (!starting && p.morale >= 6) return { k: 'mood.happySquad', tone: 'good' }
  if (p.morale >= 6.8) return { k: 'mood.eager', tone: 'good' }
  if (p.morale >= 5.2) return { k: 'mood.balanced', tone: 'ok' }
  if (p.morale >= 3.8) return { k: 'mood.nervous', tone: 'low' }
  return { k: 'mood.lowConfidence', tone: 'low' }
}

/**
 * With `room` set (the fixture's setting, teamtalk.ts) the mood is read
 * against the game in front of them, so a buoyant favourite reads "thinks
 * this one is already won" and a frightened underdog "nervous": exactly the
 * state the talk will be heard from, and the read the manager has to judge.
 */
/** fold (2.0 stage 9): the three counts as big figures, each player's mood
 *  one tap away under them, for the match day's Talk tab */
export function MoodTable({ game, lineup, room, fold }: { game: GameState; lineup: (number | null)[]; room?: { s: TalkSetting; fxId: number }; fold?: boolean }) {
  const rows = lineup.slice(0, 23)
    .map((id, i) => ({ id, i, p: id != null ? game.players[id] : undefined }))
    .filter((r): r is { id: number; i: number; p: Player } => r.id != null && !!r.p)
  if (!rows.length) return null
  const read = (p: Player, starting: boolean): Mood =>
    room ? roomMood(baseState(game, p, room.s, room.fxId), p) : moodOf(p, starting)
  const counts = { good: 0, ok: 0, low: 0 }
  for (const r of rows) counts[read(r.p, r.i < 15).tone]++
  const table = (
    <div className="tblwrap">
      <table className="dtable mood-table">
        <thead><tr><th>#</th><th>{t('mood.name')}</th><th>{t('mood.mood')}</th></tr></thead>
        <tbody>
          {rows.map(({ id, i, p }) => {
            const m = read(p, i < 15)
            return (
              <tr key={id} className={i >= 15 ? 'bench' : ''}>
                <td className="num">{i + 1}</td>
                <td className="nm">{p.name}</td>
                <td><span className={`mood-chip ${m.tone}`}>{t(m.k)}</span></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
  if (fold) return (
    <div className="p9 mood9">
      <div className="stats9">
        <div><span className="lab9">{t('mood.upFor9')}</span><b className={`big9${counts.good ? ' good' : ''}`}>{counts.good}</b></div>
        <div><span className="lab9">{t('mood.steady9')}</span><b className="big9">{counts.ok}</b></div>
        <div><span className="lab9">{t('mood.lift9')}</span><b className={`big9${counts.low ? ' bad' : ''}`}>{counts.low}</b></div>
      </div>
      <details className="d9">
        <summary className="more9">{t('mood.each9')}</summary>
        {table}
      </details>
    </div>
  )
  return (
    <div className="mood-wrap">
      <div className="mood-sum">
        {t('mood.summary', { good: counts.good, ok: counts.ok, low: counts.low })}
      </div>
      {table}
    </div>
  )
}
