import { useState } from 'react'
import { useStore } from '../../store'
import { SEASON_WEEKS, contractYear, fmtMoney, fmtWage, shownMoney } from '../../game/model'
import { counterIncomingOffer, respondToOffer } from '../../game/ai'
import { CrestT, Stars, TwoStep } from '../components'
import { statusOf } from '../../game/gametime'
import { today } from '../../game/days'
import { posName, t } from '../../game/i18n'
import { surname } from '../../game/surname'
import { Band, Bar, DiscRow, Figure, FigureRow, Help, Notes, Section, Sheet, Tag } from '../kit/index'
import { Door, Steps, Versus, Who, windowClock } from '../marketParts'

/** A bid for one of your players, and you are answering it now (feedback 10E).
 *
 *  Offers used to sit in a section of the transfer market and lapse in silence
 *  after two weeks. So the single most consequential decision in a season - is
 *  this man for sale - could be missed entirely by a manager who never opened that
 *  tab, and the game would quietly answer it for him.
 *
 *  Continue now stops here instead. One bid at a time, the context you need to
 *  judge it, and no way past without an answer. The week does not move until the
 *  desk is clear, which is also how a real director of rugby's week works.
 *
 *  2.0 MENUS (7 Dec 2026). It was a card of sentences. It is one sheet: the
 *  two crests with the fee between them in gold, the man as a door to his
 *  page, the days left to answer, the bid against his value on a bar, his
 *  cover as discs, the bid's state in three steps and the three answers.
 *  Every sentence the card printed is in Notes at the foot; the rule (the
 *  week waits, a bid dies when the window shuts) is behind the "?". */
export default function Offers({ focus }: { focus?: number }) {
  const game = useStore(s => s.game)!
  useStore(s => s.tick)
  const { touch, continueTap, go } = useStore.getState()
  // KEYED TO THE OFFER THAT WAS ANSWERED. As a bare string this rendered inside
  // EVERY offer card at once (the line lives in the per-offer body), so
  // rejecting the second bid printed "you turned it down" under the first and
  // third as well - three clubs appearing to have been answered by one tap.
  const [msg, setMsg] = useState<{ key: number; text: string } | null>(null)

  const pending = game.offers.filter(o => o.status === 'pending' && o.forUser)
  // arriving from a story about one bid (Inbox OfferAnswer), that bid is on top
  const o = pending.find(x => x.id === focus) ?? pending[0]

  // The desk is clear: press on with the week that was interrupted. This is the
  // only way out of the screen, which is the point of it.
  if (!o) {
    return (
      <>
        <Band word={t('world.ofDeskClear')} line={msg?.text ?? t('world.ofNothingWaiting')} />
        <div className="of-clear">
          <button className="btn gold block" onClick={() => continueTap()}>{t('world.ofGetOn')}</button>
        </div>
      </>
    )
  }

  const p = game.players[o.playerId]
  const bidder = game.clubs[o.fromClubId]
  const club = game.clubs[game.userClubId]
  if (!p || !bidder) {
    // a bid whose player or bidder has gone is not a decision, it is litter
    o.status = 'rejected'
    touch()
    return null
  }

  const st = statusOf(game, club, p)
  const cover = club.players
    .map(id => game.players[id])
    .filter(x => x && x.id !== p.id && (x.pos === p.pos || x.alt.includes(p.pos)))
    .sort((a, b) => b.ca - a.ca)
  const deadline = [7, 26, 27].includes(game.week)
  // the gap between the two figures on the page, not the two behind them
  const over = shownMoney(o.fee) - shownMoney(p.value)

  const answer = (key: number, fn: () => string) => { setMsg({ key, text: fn() }); touch() }

  // THE COUNTDOWN. A bid left alone lapses two weeks after it was made
  // (ai.ts), or on the Saturday the window shuts if that comes first.
  const clock = windowClock(game)
  const since = (game.week - o.week + SEASON_WEEKS) % SEASON_WEEKS
  const lapse = Math.max(0, (2 - since) * 7 + (5 - today(game)))
  const days = clock.open ? Math.min(lapse, clock.days) : lapse
  const n = pending.indexOf(o) + 1
  const status = t(`squad.status${st[0].toUpperCase()}${st.slice(1)}`)

  return (
    <>
      <Sheet className="mk-sheet of-sheet">
        <Section className="of-lead">
          <div className="mk-lead-top">
            <span className="mk-state gold">{t('world.ofBidOf', { n, total: pending.length })}</span>
            <Help id="offers.answer" />
          </div>
          {/* crest to crest, the fee between them, as the scoreboard sets two sides */}
          <div className="offer-head" title={t('world.ofBidLine', { club: bidder.name, fee: fmtMoney(o.fee) })}>
            <Versus big
              left={<><CrestT g={game} teamId={bidder.id} size={52} mr={0} /><small>{bidder.short}</small></>}
              mid={fmtMoney(o.fee)} sub={t('transfers.stepBid')}
              right={<><CrestT g={game} teamId={club.id} size={52} mr={0} /><small>{club.short}</small></>} />
          </div>
          <Door onGo={() => go('player', p.id)} title={t('world.ofViewProfile', { player: p.name })} className="of-man">
            <span className="mk-line">
              <Who game={game} p={p} size={40} sub={<>{posName(p.pos)} · {status}</>} />
              <span className="of-ca"><Stars ca={p.ca} /></span>
            </span>
          </Door>
        </Section>

        <Section>
          <FigureRow layout="grid" cols={3}>
            <Figure still value={days} tone={deadline ? 'danger' : undefined} label={t('transfers.bidDays')} />
            <Figure value={fmtMoney(p.value)} label={t('squad.colValue')} />
            <Figure value={`${over > 0 ? '+' : over < 0 ? '-' : ''}${fmtMoney(Math.abs(over))}`} trend={over > 0 ? 'up' : over < 0 ? 'down' : 'flat'}
              tone={over < 0 ? 'danger' : undefined} label={t(over > 0 ? 'world.ofOverL' : over < 0 ? 'world.ofUnderL' : 'world.ofAtL')} />
            <Figure value={fmtWage(p.wage)} unit={t('common.perWeek')} label={t('search.colWage')} />
            <Figure still value={contractYear(p.contractEnds)} label={t('search.colUntil')} />
            <Figure still value={p.age} label={t('squad.colAge')} />
          </FigureRow>
          {/* the bid against his value: the bar is the bid, the tick his value */}
          <Bar className="of-bar" value={shownMoney(o.fee)} max={Math.max(shownMoney(o.fee), shownMoney(p.value)) * 1.12} tick={shownMoney(p.value)}
            tone={over < 0 ? 'danger' : 'gold'} title={t('world.ofValuedAt', { value: fmtMoney(p.value) })} />
        </Section>

        <Section title={t('world.ofCoverL', { pos: p.pos })} right={<b className="k-n">{cover.length}</b>}>
          {cover.length === 0
            ? <Tag tone="danger">{t('world.ofNoCoverTag')}</Tag>
            : <DiscRow size={34} max={6} onPick={id => go('player', id as number)}
                items={cover.map(x => ({ id: x.id, num: x.pos, club, name: x.name, caption: surname(x.name) }))} />}
        </Section>

        <Section className="of-answer">
          <span className="mk-line of-state">
            <Steps tone="gold" at={o.countered ? 2 : 1} labels={[t('transfers.stepBid'), t('transfers.stepAsked'), t('transfers.stepAnswer')]} />
            {deadline && <Tag tone="danger">{t('transfers.tagDeadline')}</Tag>}
          </span>
          <div className="btn-row">
            <TwoStep className="btn gold" label={t('world.ofAccept', { fee: fmtMoney(o.fee) })} confirm={t('common.confirmSell')}
              onConfirm={() => answer(o.id, () => respondToOffer(game, o.id, true))} />
            <button className="btn ghost" disabled={!!o.countered}
              title={t(o.countered ? 'world.ofAskedTitle' : 'world.ofDemandTitle')}
              onClick={() => answer(o.id, () => counterIncomingOffer(game, o.id))}>
              {t(o.countered ? 'world.ofAlreadyAsked' : 'world.ofDemandMore')}
            </button>
            <button className="btn danger" onClick={() => answer(o.id, () => respondToOffer(game, o.id, false))}>
              {t('transfers.reject')}
            </button>
          </div>
          {msg?.key === o.id && <div className="mk-reply sheet-log">{msg.text}</div>}
        </Section>

        {/* every sentence the card used to print, closed until asked for */}
        <Notes>
          <p>{pending.length === 1 ? t('world.ofOneBid') : t('world.ofNBids', { n: pending.length })}{t('world.ofWeekWaits')}</p>
          <p>{t('world.ofBidLine', { club: bidder.name, fee: fmtMoney(o.fee) })} {t('world.ofForPlayer', { player: p.name })}.</p>
          <p>
            {t('world.ofValuedAt', { value: fmtMoney(p.value) })}
            <b>{over > 0 ? t('world.ofOver', { amount: fmtMoney(over) }) : over < 0 ? t('world.ofUnder', { amount: fmtMoney(-over) }) : t('world.ofExactly')}</b>
            {t('world.ofTheValuation')}<b>{status.toLowerCase()}</b>
            {t('world.ofOnWage', { wage: fmtWage(p.wage), year: contractYear(p.contractEnds) })}
          </p>
          <p>
            {cover.length === 0
              ? t('world.ofNoCover', { pos: p.pos })
              : t('world.ofCover', {
                  names: cover.slice(0, 2).map(x => x.name).join(', '),
                  more: cover.length > 2 ? t('world.ofAndMore', { n: cover.length - 2 }) : '',
                })}
          </p>
          {deadline && <p>{t('world.ofDeadline')}</p>}
        </Notes>
      </Sheet>
      <div className="spacer" />
    </>
  )
}
