import { tr } from '../translate'
import { t } from '../i18n'
import type { State } from '../types'
import { addDays, diffDays, longDate, startOfWeek, toDay } from '../dates'
import { HORIZON_DAYS, fmtMin, plan, timeline } from '../engine'
import { Icon, PRIO, PrioDot, go } from './common'

const toMinutes = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }

interface Props {
  state: State
  today: string
  person: string
  week?: string // måndagen i veckan som visas
}

export function Week({ state, today, person, week }: Props) {
  const monday = week ?? startOfWeek(today)
  const lastDay = addDays(today, HORIZON_DAYS - 1)
  const plans = plan(state, today, Math.max(0, Math.min(HORIZON_DAYS, diffDays(addDays(monday, 6), today) + 1)), person, new Date().getHours() * 60 + new Date().getMinutes())
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const thisMonday = startOfWeek(today)
  const weekOffset = diffDays(monday, thisMonday) / 7
  const dayStart = toMinutes(state.settings.dayStart ?? '09:00')
  const now = new Date()

  return (
    <div className="screen">
      <div className="day-nav">
        <button className="nav-arrow" aria-label={t('Föregående vecka')} onClick={() => go(`/vecka/${addDays(monday, -7)}`)} disabled={weekOffset <= -1}>‹</button>
        <div className="day-title">
          <label className="date-pick">
            <h1 className="date">{t('Vecka {n}', { n: isoWeek(monday) })} <span className="cal">📅</span></h1>
            <input type="date" className="hidden-date" min={addDays(thisMonday, -7)} max={lastDay} value={monday}
              onChange={(e) => e.target.value && go(`/vecka/${startOfWeek(e.target.value)}`)} />
          </label>
          {weekOffset !== 0 && <button className="link small" onClick={() => go('/vecka')}>{t('Tillbaka till den här veckan')}</button>}
        </div>
        <button className="nav-arrow" aria-label={t('Nästa vecka')} onClick={() => go(`/vecka/${addDays(monday, 7)}`)} disabled={addDays(monday, 7) > lastDay}>›</button>
      </div>

      {Array.from({ length: 7 }, (_, n) => addDays(monday, n)).map((d) => {
        const offset = diffDays(d, today)
        const p = plans.find((x) => x.date === d)
        const start = offset === 0 ? Math.max(dayStart, now.getHours() * 60 + now.getMinutes()) : dayStart
        const slots = p ? timeline(p.items, start) : []
        const done = state.instances.filter((i) => i.status === 'done' && i.doneAt && toDay(new Date(i.doneAt)) === d && actById.get(i.activityId)?.person === person)
        return (
          <section key={d} className={`week-day ${offset === 0 ? 'is-today' : ''} ${offset < 0 ? 'past' : ''}`}>
            <button className="week-head" onClick={() => go(offset === 0 ? '/' : `/dag/${d}`)}>
              {longDate(d)}{offset === 0 && <span className="today-tag">{t('Idag')}</span>}
            </button>
            <ul className="week-items">
              {done.map((i) => <li key={i.id} className="done">✓ {tr(actById.get(i.activityId)?.name)}</li>)}
              {slots.map(({ item, start, end, children }) => [
                <li key={item.instance.id} className={`${item.fixed ? 'fixed' : ''} ${PRIO[item.activity.priority].cls}-bar`}>
                  <span className="week-time">{fmtMin(start)}–{fmtMin(end)}</span>
                  <PrioDot p={item.activity.priority} /> <Icon a={item.activity} /> {tr(item.activity.name)}
                </li>,
                ...(children ?? []).map((c) => (
                  <li key={c.instance.id} className="week-kid">
                    <PrioDot p={c.activity.priority} /> <Icon a={c.activity} /> {tr(c.activity.name)}
                  </li>
                )),
              ])}
              {done.length === 0 && slots.length === 0 && <li className="muted">{offset < 0 ? '–' : t('Inget planerat')}</li>}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function isoWeek(day: string): number {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const jan4 = new Date(d.getFullYear(), 0, 4)
  return 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7)
}
