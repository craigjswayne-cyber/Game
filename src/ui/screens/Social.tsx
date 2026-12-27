import { useStore } from '../../store'
import { SEASON_WEEKS, weekDate } from '../../game/model'
import { socialFeed } from '../../game/social'
import { t } from '../../game/i18n'

/** The social feed (game/social.ts): invented voices on real events. */
export default function Social() {
  const game = useStore(s => s.game)!
  const go = useStore(s => s.go)
  const posts = socialFeed(game)
  if (!posts.length) return <div className="muted" style={{ padding: 14 }} data-social-empty>{t('social.empty')}</div>
  return (
    <div data-social>
      {posts.map(p => (
        <div key={p.id} className="news-item open">
          <div className="when">
            <b>{p.who}</b> · {p.outlet ?? t('social.supporter')} · {weekDate(Math.floor((p.at - 1) / SEASON_WEEKS), ((p.at - 1) % SEASON_WEEKS) + 1)}
          </div>
          <div className="body">{t(p.k, p.v)}</div>
          {p.playerId != null && game.players[p.playerId] && (
            <button className="muted" style={{ minHeight: 40, fontWeight: 600, color: 'var(--info)' }} onClick={() => go('player', p.playerId!)}>
              {t('world.prView', { player: game.players[p.playerId].name })}
            </button>
          )}
        </div>
      ))}
      <div className="spacer" />
    </div>
  )
}
