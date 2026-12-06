import type { State } from '../types'
import { addDays, diffDays, longDate, relativeDay, toDay } from '../dates'
import { HORIZON_DAYS } from '../engine'
import { fmtMin, needsAttention, plan, timeline } from '../engine'
import { PRIO, go } from './common'

const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }

interface Props {
  state: State
  today: string
  person: string
  date?: string
  update: (fn: (s: State) => State) => void
}

export function Today({ state, today, person, date, update }: Props) {
  const shown = date ?? today
  const offset = diffDays(shown, today)
  const isToday = offset === 0
  const day = offset >= 0 && offset < HORIZON_DAYS ? plan(state, today, offset + 1, person, nowMinutes())[offset] : { date: shown, items: [], minutes: 0 }
  const rest = day.items.filter((i) => !i.fixed)
  const now = isToday ? rest[0] : undefined
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const done = state.instances.filter((i) => i.status === 'done' && i.doneAt && toDay(new Date(i.doneAt)) === shown && actById.get(i.activityId)?.person === person)
  const attention = isToday ? needsAttention(state).filter((i) => actById.get(i.activityId)?.person === person) : []

  const notToday = (id: string) =>
    update((s) => ({
      ...s,
      instances: s.instances.map((i) => (i.id === id ? { ...i, moves: i.moves + 1, notBefore: addDays(today, 1), pinnedDay: undefined, notTodayAt: today } : i)),
    }))
  const doToday = (id: string) =>
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, moves: 0, pinnedDay: today, notBefore: undefined } : i)) }))
  const planIn = (id: string, date: string) =>
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, moves: 0, pinnedDay: date, notBefore: date } : i)) }))

  return (
    <div className="screen">
      <div className="day-nav">
        <button className="nav-arrow" aria-label="Föregående dag" onClick={() => go(offset - 1 === 0 ? '/' : `/dag/${addDays(shown, -1)}`)} disabled={offset <= -7}>‹</button>
        <div className="day-title">
          <h1 className="date">{longDate(shown)}</h1>
          {!isToday && <button className="link small" onClick={() => go('/')}>Tillbaka till idag</button>}
        </div>
        <button className="nav-arrow" aria-label="Nästa dag" onClick={() => go(offset + 1 === 0 ? '/' : `/dag/${addDays(shown, 1)}`)} disabled={offset >= HORIZON_DAYS - 1}>›</button>
      </div>

      {attention.map((i) => {
        const a = actById.get(i.activityId)!
        return (
          <div key={i.id} className="card warn">
            <p><strong>{a.name}</strong> har flyttats {i.moves} gånger.</p>
            <div className="row">
              <button className="btn" onClick={() => doToday(i.id)}>Gör den idag</button>
              <label className="btn ghost">
                Planera in den
                <input type="date" min={addDays(today, 1)} className="hidden-date" onChange={(e) => e.target.value && planIn(i.id, e.target.value)} />
              </label>
            </div>
          </div>
        )
      })}

      {(() => {
        const nowDate = new Date()
        const dayStart = toMinutes(state.settings.dayStart ?? '09:00')
        const startMin = isToday ? Math.max(dayStart, nowDate.getHours() * 60 + nowDate.getMinutes()) : dayStart
        const slots = timeline(day.items, startMin)
        const doneRows = done.map((i) => {
          const d = new Date(i.doneAt!)
          return { key: i.id, start: d.getHours() * 60 + d.getMinutes(), name: actById.get(i.activityId)?.name ?? '' }
        })
        type Row = { kind: 'slot'; start: number; slot: (typeof slots)[number] } | { kind: 'done'; start: number; key: string; name: string }
        const rows: Row[] = [
          ...slots.map((slot) => ({ kind: 'slot' as const, start: slot.start, slot })),
          ...doneRows.map((d) => ({ kind: 'done' as const, ...d })),
        ].sort((a, b) => a.start - b.start)
        if (rows.length === 0) return <p className="card">{isToday ? 'Inget planerat idag. Njut av dagen!' : offset < 0 ? 'Inget blev avbockat den här dagen.' : 'Inget planerat den här dagen.'}</p>
        return (
          <ol className="day">
            {rows.map((r) => {
              if (r.kind === 'done')
                return (
                  <li key={r.key} className="day-row done">
                    <span className="day-time">{fmtMin(r.start)}</span>
                    <span className="day-name">✓ {r.name}</span>
                  </li>
                )
              const { item, start, end } = r.slot
              const a = item.activity
              const isNow = now && item.instance.id === now.instance.id
              const cls = `day-row ${item.fixed ? 'fixed' : ''} ${isNow ? 'is-now' : ''} ${PRIO[a.priority].cls}-bar`
              if (isNow)
                return (
                  <li key={item.instance.id} className={cls}>
                    <span className="day-time">{fmtMin(start)}</span>
                    <div className="now-card">
                      <span className="now-label">Nu</span>
                      <span className="now-name">{a.name}</span>
                      <span className="muted">
                        Cirka {a.minutes} min, till {fmtMin(end)}
                        {item.instance.deadline && ` · Måste vara klar ${relativeDay(item.instance.deadline.date, today)}${item.instance.deadline.time ? ' ' + item.instance.deadline.time : ''}`}
                        {item.instance.date < today && ` · Uppskjuten från ${relativeDay(item.instance.date, today)}`}
                      </span>
                      <div className="row">
                        <button className="btn big go" onClick={() => go(`/a/${item.instance.id}`)}>Börja</button>
                        <button className="btn ghost big" onClick={() => notToday(item.instance.id)}>Inte idag</button>
                      </div>
                    </div>
                  </li>
                )
              return (
                <li key={item.instance.id} className={cls}>
                  <span className="day-time">{fmtMin(start)}</span>
                  <button className="day-name" onClick={() => go(`/a/${item.instance.id}`)}>
                    {item.fixed && <strong className="must-tag">Måste göras </strong>}
                    {a.name}
                    <span className="muted small"> · {item.fixed ? `till ${fmtMin(end)}` : `${a.minutes} min`}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        )
      })()}
    </div>
  )
}
