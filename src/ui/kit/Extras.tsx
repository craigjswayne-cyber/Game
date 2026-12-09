import type { ReactNode } from 'react'
import { t } from '../../game/i18n'
import '../styles/s9-common.css'
import '../styles/kit.css'

/** Segmented tabs (the stage 9 `.tab-bar.seg9`): detail that is a different subject goes behind one. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: {
  /** `n`: a count after the word (something waiting on that tab); left out or 0, none */
  tabs: { id: T; label: string; n?: number }[]
  value: T
  onChange: (id: T) => void
  /** what the tabs choose between, read aloud */
  label?: string
}) {
  return (
    <div className="tab-bar seg9" role="tablist" aria-label={label}>
      {tabs.map(x => (
        <button key={x.id} type="button" role="tab" aria-selected={x.id === value} className={x.id === value ? 'active' : ''} onClick={() => onChange(x.id)}>{x.label}{x.n ? <> <b className="k-n tab-n">{x.n}</b></> : null}</button>
      ))}
    </div>
  )
}

/** The closed section a screen may end with: reading (Notes) or rarely used actions (More). */
export function Notes({ title, open, children }: { title?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="k-sec k-notes" open={open}>
      <summary className="k-h"><span>{title ?? t('kit.notes')}</span><span className="k-notes-v" aria-hidden>›</span></summary>
      <div className="k-notes-b">{children}</div>
    </details>
  )
}

/**
 * A broadcast band for a moment: a result, a signing, a trophy, a board
 * verdict. The crest, one word, one line. Rare, so it lands; one a visit.
 */
export function Band({ crest, word, line, tone }: { crest?: ReactNode; word: ReactNode; line?: ReactNode; tone?: 'gold' | 'danger' }) {
  return (
    <div className={`k-band${tone ? ' ' + tone : ''}`}>
      {crest}
      <span className="k-band-t"><b>{word}</b>{line != null && <span>{line}</span>}</span>
    </div>
  )
}
