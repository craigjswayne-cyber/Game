/**
 * THE MENU KIT'S GALLERY (dev only: kit-gallery.html, which no build takes as
 * an input). Every part of the kit on one page, at phone width, for a person
 * to look at and for scripts/kitprobe.mjs to measure.
 *
 *   ?skin=midnight|heritage|stealth|tour   the skin to wear (default: none)
 *   ?day=1                                 day mode
 *   ?lang=fr|es|it|ja|af                   the language of the help text
 *   ?motion=0                              the game's motion setting off
 *
 * The captions are plain English on purpose: this page is never shipped.
 */
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../tokens.css'
import '../../theme.css'
import { ensureLang, setLang, t, type Lang } from '../../../game/i18n'
import { Crest } from '../../crest'
import {
  Band, Bar, CrestRow, DiscRow, Figure, FigureRow, Help, Meter, Notes, Pips, RatingStrip, Ring, RingRow,
  SceneHeader, Section, Sheet, StatGrid, Strip, Tabs, TagRow, Timeline,
} from '../index'

const q = new URLSearchParams(location.search)
const skin = q.get('skin')
const day = q.get('day') === '1'
const lang = (q.get('lang') ?? 'en') as Lang
if (q.get('motion') !== '0') document.documentElement.dataset.motion = 'on'

const CLUBS = [
  { id: 'northampton', short: 'Northampton', colors: ['#0a5a36', '#111111'] as [string, string] },
  { id: 'bath', short: 'Bath', colors: ['#1d4f91', '#111111'] as [string, string] },
  { id: 'leicester', short: 'Leicester', colors: ['#0b6b3a', '#c8102e'] as [string, string] },
  { id: 'gloucester', short: 'Gloucester', colors: ['#c8102e', '#ffffff'] as [string, string] },
  { id: 'exeter', short: 'Exeter', colors: ['#111111', '#ffffff'] as [string, string] },
  { id: 'sale', short: 'Sale', colors: ['#1c2a5b', '#ffffff'] as [string, string] },
]
const money = (v: number) => `£${Math.round(v / 1000)}k`

function Gallery() {
  const [tab, setTab] = useState<'kit' | 'screen'>('kit')
  const [picked, setPicked] = useState('')
  return (
    <div className={`app${day ? '' : ' night'}${skin ? ` skin-${skin}` : ''}`} data-kit-gallery>
      <main className="content">
        <SceneHeader
          backdrop={<div data-kit-sky style={{ background: 'var(--backdrop)' }} />}
          height={150}
          crest={<Crest club={CLUBS[0]} size={26} mr={0} />}
          title="Northampton" sub="Premier Division"
          facts={[{ value: '£1.2m', label: 'Balance', tone: 'gold' }, { value: '3rd', label: 'Place' }, { value: '71', label: 'Board' }]} />
        <Tabs tabs={[{ id: 'kit', label: 'Every part' }, { id: 'screen', label: 'A screen' }]} value={tab} onChange={setTab} label="Gallery" />

        {tab === 'kit' && <>
          <Band crest={<Crest club={CLUBS[0]} size={46} mr={0} />} word="Signed" line="Fly-half, three years, from Bath" tone="gold" />
          <Sheet data-kit-sheet>
            <Section title="Figures" help="player.ability" right={<>avg <b className="k-n">7.2</b></>}>
              <FigureRow>
                <Figure size="lg" value={82} label="Ability" help="player.ability" />
                <Figure value={7.4} format={v => v.toFixed(1)} trend="up" label="Form" />
                <Figure value={420000} format={money} tone="gold" label="Value" />
                <Figure value="78-86" label="Ceiling" unsure />
              </FigureRow>
            </Section>
            <Section title="Rings" help="player.sharpness">
              <RingRow>
                <Ring pct={0.94} centre="94%" label="Fitness" tone="action" />
                <Ring pct={0.62} centre="62%" label="Sharpness" tone="gold" help="player.sharpness" />
                <Ring pct={0.4} centre="Low" word label="Morale" tone="danger" />
              </RingRow>
            </Section>
            <Section title="Bars" more={{ label: 'All', onClick: () => setTab('screen') }}>
              <Bar label="Set piece" value={84} tone="action" />
              <Bar label="Attack" value={66} tone="info" />
              <Bar label="Defence" value={48} />
              <Bar label="Kicking" value={55} to={72} />
              <Bar label="Wage budget" value={212} max={240} tick={240} tone="gold" figure="£212k" />
              <Bar value={30} tone="danger" />
            </Section>
            <Section title="Rating strip" help="player.form">
              <RatingStrip ratings={[6.4, 7.1, 5.8, 7.6, 8.2, 6.9, 7.5]} label="Last ten ratings" />
            </Section>
            <Section title="Strip">
              <Strip label="Gates" items={[{ v: 0.5, label: '9k' }, { v: 0.8, label: '13k', tone: 'hi' }, { v: 0.3, label: '6k', tone: 'lo' }]} slots={6} />
            </Section>
            <Section title="Meter and pips" help="infra.levels">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 18px' }}>
                <Meter label="Gym" level={3} />
                <Meter label="Training pitch" level={1} next />
                <Meter label="Club shop" level={5} tone="gold" />
                <Meter label="Recovery" level={0} help="infra.levels" />
              </div>
              <div style={{ marginTop: 12, width: 120 }}><Pips n={2} of={5} label="Badge" /></div>
            </Section>
            <Section title="Timeline">
              <Timeline label="Season" now={0.45} from="Sep" to="Jun" points={[
                { at: 0.05, label: 'Won 24-10' }, { at: 0.15, label: 'Lost 9-13', tone: 'danger' }, { at: 0.3, label: 'Cup', tone: 'info', show: true },
                { at: 0.62, label: 'Window', tone: 'gold', show: true }, { at: 0.97, label: 'Final', tone: 'gold', big: true, show: true },
              ]} />
            </Section>
            <Section title="Tags">
              <TagRow tags={[{ text: 'Key player' }, { text: 'Transfer listed', tone: 'gold' }, { text: 'Suspended 2', tone: 'danger' }, { text: 'Academy', tone: 'info' }]} />
            </Section>
            <Section title="Disc row" right={picked}>
              <DiscRow size={30} max={8} onPick={id => setPicked(`#${id}`)} items={Array.from({ length: 11 }, (_, i) => ({ id: i + 1, num: i + 1, colors: CLUBS[0].colors, name: `Shirt ${i + 1}` }))} />
              <div style={{ height: 10 }} />
              <DiscRow items={[9, 10, 12].map(n => ({ id: n, num: n, colors: CLUBS[3].colors, name: `Shirt ${n}`, caption: ['Mitchell', 'Smith', 'Lawrence'][[9, 10, 12].indexOf(n)] }))} />
            </Section>
            <Section title="Crest row">
              <CrestRow size={30} onPick={id => setPicked(id)} items={CLUBS.map((c, i) => ({ ...c, name: c.short, caption: ['24-10', '9-13', '31-28', '17-17', '40-7', '12-19'][i] }))} />
            </Section>
            <Section title="Stat grid">
              <StatGrid items={[{ n: 14, l: 'Apps' }, { n: 12, l: 'Starts' }, { n: '7.12', l: 'Avg' }, { n: 6, l: 'Tries' }, { n: '21/26', l: 'Cons 81%' }, { n: 2, l: 'Yellows', tone: 'danger' }]} />
            </Section>
            <Section title="Help as a sheet">
              <span style={{ display: 'inline-flex', alignItems: 'center', marginTop: 14 }}>{t('help.finances.wageCap.title')}<Help id="finances.wageCap" mode="sheet" /></span>
            </Section>
            <Notes>
              <p>The words that used to sit on the screen live here, closed, one tap away.</p>
            </Notes>
          </Sheet>
        </>}

        {tab === 'screen' && (
          <Sheet data-kit-screen>
            <Section title="Wage budget" help="finances.wageCap">
              <FigureRow>
                <Figure size="lg" value={28000} format={money} unit="/wk" label="Room" />
                <Figure value={212000} format={money} label="Bill" />
                <Figure value={240000} format={money} label="Budget" />
              </FigureRow>
              <div style={{ height: 10 }} />
              <Bar value={212} max={240} tick={240} tone="action" />
            </Section>
            <Section title="Marquee" help="finances.marquee" right="1 of 2">
              <DiscRow items={[{ id: 10, num: 10, colors: CLUBS[0].colors, name: 'Smith', caption: 'Smith' }]} />
            </Section>
            <Section title="Board" help="finances.boardAim">
              <RingRow>
                <Ring pct={0.71} centre="71" label="Confidence" tone="action" />
                <Ring pct={0.5} centre="3rd" label="Place" />
                <Ring pct={0.85} centre="Top 4" word label="Aim" tone="gold" />
              </RingRow>
            </Section>
            <Section title="Sponsors">
              <Timeline label="Shirt deal" now={0.35} from="2026" to="2029" points={[{ at: 0, label: 'Signed' }, { at: 1, label: 'Ends', tone: 'gold', big: true }]} />
            </Section>
          </Sheet>
        )}
        <div className="spacer" />
      </main>
    </div>
  )
}

void ensureLang(lang).then(() => {
  setLang(lang)
  createRoot(document.getElementById('root')!).render(<StrictMode><Gallery /></StrictMode>)
})
