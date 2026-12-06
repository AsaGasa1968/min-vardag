import type { State } from '../types'
import { addDays, longDate, relativeDay } from '../dates'
import { needsAttention, plan } from '../engine'
import { PrioDot, go } from './common'

interface Props {
  state: State
  today: string
  person: string
  update: (fn: (s: State) => State) => void
}

export function Today({ state, today, person, update }: Props) {
  const day = plan(state, today, 1, person)[0]
  const fixed = day.items.filter((i) => i.fixed)
  const rest = day.items.filter((i) => !i.fixed)
  const now = rest[0]
  const later = rest.slice(1)
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const done = state.instances.filter((i) => i.status === 'done' && i.doneAt?.startsWith(today) && actById.get(i.activityId)?.person === person)
  const attention = needsAttention(state).filter((i) => actById.get(i.activityId)?.person === person)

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
      <h1 className="date">{longDate(today)}</h1>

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

      {fixed.length > 0 && (
        <section className="must">
          <h2>Måste göras idag</h2>
          {fixed.map((it) => (
            <button key={it.instance.id} className="must-item" onClick={() => go(`/a/${it.instance.id}`)}>
              <span className="time">{it.activity.time}</span> {it.activity.name}
            </button>
          ))}
        </section>
      )}

      {now ? (
        <section className="card now">
          <h2>Nu</h2>
          <p className="now-name"><PrioDot p={now.activity.priority} /> {now.activity.name}</p>
          <p className="muted">
            Cirka {now.activity.minutes} min
            {now.instance.deadline && ` · Måste vara klar ${relativeDay(now.instance.deadline.date, today)}${now.instance.deadline.time ? ' ' + now.instance.deadline.time : ''}`}
            {now.instance.date < today && ` · Uppskjuten från ${relativeDay(now.instance.date, today)}`}
          </p>
          <div className="row">
            <button className="btn big go" onClick={() => go(`/a/${now.instance.id}`)}>Börja</button>
            <button className="btn ghost big" onClick={() => notToday(now.instance.id)}>Inte idag</button>
          </div>
        </section>
      ) : (
        <section className="card now"><h2>Nu</h2><p>Inget mer att göra idag. Bra jobbat!</p></section>
      )}

      {later.length > 0 && (
        <section>
          <h2>Resten av dagen</h2>
          <ul className="list">
            {later.map((it) => (
              <li key={it.instance.id}>
                <button className="item" onClick={() => go(`/a/${it.instance.id}`)}>
                  <PrioDot p={it.activity.priority} />
                  <span className="grow">
                    {it.activity.name}
                    {it.instance.date < today && <span className="muted small"> · uppskjuten från {relativeDay(it.instance.date, today)}</span>}
                  </span>
                  <span className="muted small">{it.activity.minutes} min</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <section>
          <h2>Klart idag</h2>
          <ul className="list done">
            {done.map((i) => <li key={i.id} className="item">✓ {actById.get(i.activityId)?.name}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
