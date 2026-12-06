import type { CSSProperties, ReactNode } from 'react'
import '../styles/kit.css'

export interface SceneFact {
  value: ReactNode
  label?: ReactNode
  tone?: 'gold' | 'danger'
}

export interface SceneHeaderProps {
  /** the crest (or flag, or disc) at the left */
  crest?: ReactNode
  /** the club or the place: one or two words, set in capitals by CSS */
  title: ReactNode
  /** one quiet line under the title */
  sub?: ReactNode
  /** up to three figures at the right; more are dropped */
  facts?: SceneFact[]
  /** what sits behind the band: the 3D canvas, a picture, the sky. Left out,
   *  the band is flat glass on the page (lighter graphics, no WebGL) */
  backdrop?: ReactNode
  /** the height of the scene in CSS pixels when there is a backdrop */
  height?: number
  /** more glass over the scene, under the band: set at the foot */
  children?: ReactNode
  className?: string
}

/**
 * THE SCENE HEADER (lifted from Home's ground scene, HomeScene.tsx and
 * Home.tsx's .hs-head). A band of glass with the crest, the title and up to
 * three figures, which can sit over a 3D or picture backdrop. Layout only:
 * the screen brings the backdrop (and fetches its own world code), so nothing
 * here imports three.js and the kit stays in the offline bundle.
 */
export function SceneHeader({ crest, title, sub, facts, backdrop, height, children, className }: SceneHeaderProps) {
  const bare = backdrop == null
  return (
    <section className={`k-scene${bare ? ' bare' : ''}${className ? ' ' + className : ''}`} data-scene-header
      style={!bare && height ? { '--k-scene-h': `${height}px` } as CSSProperties : undefined}>
      {!bare && <div className="k-scene-back" data-world aria-hidden="true">{backdrop}</div>}
      <div className="k-scene-over">
        <div className="k-glass k-scene-head">
          <span className="k-scene-who">
            {crest}
            <span className="k-scene-names"><b>{title}</b>{sub != null && <span>{sub}</span>}</span>
          </span>
          {facts && facts.length > 0 && (
            <span className="k-scene-figs">
              {facts.slice(0, 3).map((f, i) => (
                <span key={i} className="k-scene-fig"><b className={f.tone}>{f.value}</b>{f.label != null && <span>{f.label}</span>}</span>
              ))}
            </span>
          )}
        </div>
        {children != null && <div className="k-scene-foot">{children}</div>}
      </div>
    </section>
  )
}
