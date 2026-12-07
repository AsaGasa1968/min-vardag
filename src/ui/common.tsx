import type { Activity, Priority, Recurrence } from '../types'
import { iconOf } from '../icons'
import { DAY_NAMES } from '../dates'
import { useState } from 'react'
import { LANGS, lang, setLang, t } from '../i18n'

export const PRIO: Record<Priority, { label: string; cls: string }> = {
  1: { label: t('Måste göras'), cls: 'p1' },
  2: { label: t('Mycket viktigt'), cls: 'p2' },
  3: { label: t('Viktigt'), cls: 'p3' },
  4: { label: t('Mindre viktigt'), cls: 'p4' },
  5: { label: t('Lägst prioritet'), cls: 'p5' },
}

export function PrioDot({ p }: { p: Priority }) {
  return <span className={`dot ${PRIO[p].cls}`} title={`${t('Prioritet {n}', { n: p })}: ${PRIO[p].label}`} />
}

export function recurrenceText(r: Recurrence): string {
  switch (r.kind) {
    case 'none': return t('En gång')
    case 'daily': return t('Varje dag')
    case 'weekly': return t('Varje vecka')
    case 'biweekly': return t('Varannan vecka')
    case 'monthly': return t('Varje månad')
    case 'weekdays': return r.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ')
    case 'interval': return t('Var {n}:e dag', { n: r.days })
  }
}

export function go(path: string) {
  location.hash = path
}

/** Liten flaggknapp som öppnar en lista med språk. */
export function LangSwitch() {
  const [open, setOpen] = useState(false)
  const cur = LANGS.find((l) => l.code === lang)!
  return (
    <div className="lang">
      <button className="lang-btn" aria-label={t('Språk')} onClick={() => setOpen(!open)}>{cur.flag}</button>
      {open && (
        <div className="lang-menu">
          {LANGS.map((l) => (
            <button key={l.code} className={l.code === lang ? 'on' : ''} onClick={() => (l.code === lang ? setOpen(false) : setLang(l.code))}>
              <span className="flag">{l.flag}</span> {l.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Icon({ a }: { a: Activity }) {
  return <span className="icon-sym" aria-hidden="true">{iconOf(a)}</span>
}

/** Har aktiviteten ett anteckningsfält? Terapi har det automatiskt. */
export const hasNotes = (a: Activity) => a.notes ?? /terapi/i.test(a.category)
