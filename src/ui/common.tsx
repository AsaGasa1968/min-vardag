import type { Priority, Recurrence } from '../types'
import { DAY_NAMES } from '../dates'

export const PRIO: Record<Priority, { label: string; cls: string }> = {
  1: { label: 'Måste göras', cls: 'p1' },
  2: { label: 'Mycket viktigt', cls: 'p2' },
  3: { label: 'Viktigt', cls: 'p3' },
  4: { label: 'Mindre viktigt', cls: 'p4' },
  5: { label: 'Lägst prioritet', cls: 'p5' },
}

export function PrioDot({ p }: { p: Priority }) {
  return <span className={`dot ${PRIO[p].cls}`} title={`Prioritet ${p}: ${PRIO[p].label}`} />
}

export function recurrenceText(r: Recurrence): string {
  switch (r.kind) {
    case 'none': return 'En gång'
    case 'daily': return 'Varje dag'
    case 'weekly': return 'Varje vecka'
    case 'biweekly': return 'Varannan vecka'
    case 'monthly': return 'Varje månad'
    case 'weekdays': return r.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ')
    case 'interval': return `Var ${r.days}:e dag`
  }
}

export function go(path: string) {
  location.hash = path
}
