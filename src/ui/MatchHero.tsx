import type { HTMLAttributes } from 'react'
import { Crest, type CrestClub } from './crest'
import { t } from '../game/i18n'

/** A club colour deep enough to carry white text. A club that plays in black
 *  or white leads with its second colour, or the card would say nothing about
 *  who is playing. */
export function ground(colors: [string, string]): string {
  const rgb = (hex: string) => {
    const h = hex.replace('#', '')
    const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h
    return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16))
  }
  const chroma = (c: number[]) => Math.max(...c) - Math.min(...c)
  const lum = (c: number[]) => {
    const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [a, b] = colors.map(rgb)
  let c = chroma(a) >= 30 || chroma(b) < 30 ? a : b
  while (lum(c) > 0.085) c = c.map(v => Math.floor(v * 0.9))
  return `rgb(${c.join(',')})`
}

export interface HeroSide { club: CrestClub; name: string; where: string }

export function MatchHero({ kicker, home, away, line, button, door }: {
  kicker: string; home: HeroSide; away: HeroSide; line: string; button: string
  door: HTMLAttributes<HTMLDivElement>
}) {
  const a = ground(home.club.colors), b = ground(away.club.colors)
  const side = (s: HeroSide) => (
    <div className="mh-side">
      <Crest club={s.club} size={62} mr={0} />
      <span className="mh-name">{s.name}</span>
      <span className="mh-where">{s.where}</span>
    </div>
  )
  return (
    <div className="desk-match match-hero" {...door}
      style={{ background: `linear-gradient(100deg, ${a} 0%, ${a} 22%, ${b} 78%, ${b} 100%)` }}>
      <div className="mh-kicker">{kicker}</div>
      <div className="mh-sides">
        {side(home)}
        <span className="mh-v">{t('common.v')}</span>
        {side(away)}
      </div>
      <div className="mh-line">{line}</div>
      <div className="mh-go">{button}</div>
    </div>
  )
}
