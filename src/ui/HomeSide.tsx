import { useStore } from '../store'
import { t, ord } from '../game/i18n'
import { fmtMoney, formGuide, fxDate, newsSubject } from '../game/model'
import { sortTable } from '../game/schedule'
import { capBill } from '../game/cap'
import { userWageBudget } from '../game/grants'
import { inInbox, markRead } from '../game/days'
import { teamShort } from '../game/matchEngine'
import { Crest, CrestT, Jersey } from './components'
import { newsGlyph } from './glyphs'

/**
 * THE TABLET'S SECOND COLUMN ON HOME (2.0.0, Craig, 21 Dec: "richer Home (next
 * match card, form, table snippet, news, finances at a glance)"). The phone
 * reads these one door at a time; a tablet has the room to show them all at
 * once, each card still a door to its own screen. Only rendered on a tablet
 * (Home.tsx asks useTablet), so the phone's Home is the phone's Home.
 * Reads, never writes: nothing here changes the career except marking a story
 * read when it is opened, which is what the inbox itself does.
 */
export function HomeSide() {
  const game = useStore(s => s.game)!
  const { go, openInbox } = useStore.getState()
  const club = game.clubs[game.userClubId]
  if (!club || game.unemployed) return null
  const comp = game.comps[club.leagueId]
  const table = comp?.table?.length ? sortTable(comp.table) : []
  const started = table.some(r => r.p > 0)
  const me = table.findIndex(r => r.teamId === club.id)
  // five rows with us in them: two above, two below, held inside the table
  const from = Math.max(0, Math.min(me - 2, table.length - 5))
  const rows = me >= 0 ? table.slice(from, from + 5) : table.slice(0, 5)
  const form = formGuide(game, club.id, 5)
  const wages = capBill(game, club)
  const wBudget = Math.max(1, userWageBudget(game, club))
  const wPct = Math.min(100, Math.round((wages / wBudget) * 100))
  const next = game.fixtures.filter(f => !f.played && (f.homeId === club.id || f.awayId === club.id))
    .sort((a, b) => a.week - b.week || a.id - b.id)[0]
  const opp = next ? game.clubs[next.homeId === club.id ? next.awayId : next.homeId] : undefined
  const news = game.news.filter(n => inInbox(game, n)).sort((a, b) => b.id - a.id).slice(0, 4)
  return (
    <aside className="home-side" aria-label={t('home.tabSide')}>
      {/* WHO YOU ARE: the badge, the shirt, where you stand */}
      <button className="hs-card hs-club" onClick={() => go('club', club.id)}
        style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${club.colors[0]} 55%, var(--surface-2)) 0%, var(--surface-2) 70%)` }}>
        <span className="hs-crest"><Crest club={club} size={64} mr={0} /></span>
        <span className="hs-id">
          <b>{club.name}</b>
          <span className="hs-sub">{started && me >= 0 ? t('home.tabPos', { pos: ord(me + 1), n: table.length }) : comp?.name ?? ''}</span>
          <span className="hs-form" aria-label={t('home.wForm')}>
            {form.length ? form.map((r, i) => (
              <i key={i} className={`hs-f hs-f${r}`}>{t(r === 'W' ? 'common.w' : r === 'L' ? 'common.l' : 'common.d')}</i>
            )) : <span className="hs-sub">{t('home.noGames')}</span>}
          </span>
        </span>
        <span className="hs-kit"><Jersey club={club} size={54} /></span>
      </button>

      {/* THE NEXT MATCH, shirt against shirt */}
      {next && opp && (
        <button className="hs-card hs-next" onClick={() => go('squad')}
          style={{ background: `linear-gradient(100deg, color-mix(in srgb, ${game.clubs[next.homeId]?.colors[0] ?? club.colors[0]} 40%, var(--surface-2)) 0%, var(--surface-2) 45%, var(--surface-2) 55%, color-mix(in srgb, ${game.clubs[next.awayId]?.colors[0] ?? opp.colors[0]} 40%, var(--surface-2)) 100%)` }}>
          <div className="hs-head">{t('home.nextMatch')}<span>{fxDate(game.season, next)}</span></div>
          <div className="hs-vs">
            <span className="hs-side">{game.clubs[next.homeId] && <Jersey club={game.clubs[next.homeId]} size={58} />}<b>{teamShort(game, next.homeId)}</b></span>
            <span className="hs-v">{t('common.v')}</span>
            <span className="hs-side">{game.clubs[next.awayId] && <Jersey club={game.clubs[next.awayId]} size={58} />}<b>{teamShort(game, next.awayId)}</b></span>
          </div>
        </button>
      )}

      {/* THE TABLE, around us */}
      {rows.length > 0 && (
        <button className="hs-card hs-table" onClick={() => go('tables')}>
          <div className="hs-head">{t('home.tabTable')}<span>{comp?.short ?? ''}</span></div>
          <div className="hs-rows">
            <div className="hs-row hs-th"><span /><span /><span /><span className="hs-num">{t('tables.colP')}</span><span className="hs-num">{t('tables.colDiff')}</span><span className="hs-num">{t('squad.colPts')}</span></div>
            {rows.map(r => {
              const pos = table.indexOf(r) + 1
              return (
                <div key={r.teamId} className={`hs-row${r.teamId === club.id ? ' me' : ''}`}>
                  <span className="hs-pos">{started ? pos : '-'}</span>
                  <CrestT g={game} teamId={r.teamId} size={16} mr={0} />
                  <span className="hs-name">{teamShort(game, r.teamId)}</span>
                  <span className="hs-num">{r.p}</span>
                  <span className="hs-num">{r.pf - r.pa > 0 ? '+' : ''}{r.pf - r.pa}</span>
                  <b className="hs-num">{r.pts}</b>
                </div>
              )
            })}
          </div>
          {!started && <div className="hs-foot">{t('home.tabNoTable')}</div>}
        </button>
      )}

      {/* THE MONEY, at a glance */}
      <button className="hs-card hs-money" onClick={() => go('finances')}>
        <div className="hs-head">{t('home.dashFinances')}</div>
        <div className="hs-pair">
          <span><span className="hs-lbl">{t('home.tabBalance')}</span><b className={club.balance < 0 ? 'neg' : ''}>{fmtMoney(club.balance)}</b></span>
          <span><span className="hs-lbl">{t('home.tabBudget')}</span><b>{fmtMoney(club.budget)}</b></span>
        </div>
        <div className="hs-lbl hs-barlbl"><span>{t('transfers.wageRoom')}</span><span>{fmtMoney(wBudget - wages)}</span></div>
        <div className="hs-bar" role="img" aria-label={`${wPct}%`}><i style={{ width: `${wPct}%` }} className={wPct >= 98 ? 'full' : ''} /></div>
      </button>

      {/* THE NEWS, newest first */}
      <div className="hs-card hs-news">
        <div className="hs-head">{t('home.tabNews')}</div>
        {news.length === 0 && <div className="hs-foot">{t('inbox.nothingYet')}</div>}
        {news.map(n => (
          <button key={n.id} className={`hs-story${n.read ? '' : ' unread'}`}
            onClick={() => { markRead(game, n); useStore.setState(s => ({ inboxId: n.id, tick: s.tick + 1 })); void useStore.getState().persist(); go('inbox') }}>
            <span className="hs-ng">{newsGlyph(n.type)}</span>
            <span className="hs-subj">{newsSubject(n)}</span>
          </button>
        ))}
        <button className="btn ghost tiny hs-all" onClick={() => openInbox() }>{t('home.tabAllNews')}</button>
      </div>
    </aside>
  )
}
