import { useState } from 'react'
import type { Priority, State } from '../types'
import { addDays, startOfWeek } from '../dates'
import { needsAttention, plan } from '../engine'
import { PRIO, PrioDot, go, recurrenceText } from './common'

interface Props {
  state: State
  today: string
  tab: 'oversikt' | 'alla'
  update: (fn: (s: State) => State) => void
}

export function Admin({ state, today, tab, update }: Props) {
  return (
    <div className="screen">
      <div className="row space">
        <h1>Åsas del</h1>
        <button className="link" onClick={() => go('/')}>Axels vy ›</button>
      </div>
      <nav className="tabs">
        <button className={tab === 'oversikt' ? 'on' : ''} onClick={() => go('/asa')}>Översikt</button>
        <button className={tab === 'alla' ? 'on' : ''} onClick={() => go('/asa/alla')}>Alla aktiviteter</button>
      </nav>
      {tab === 'oversikt' ? <Overview state={state} today={today} update={update} /> : <AllActivities state={state} update={update} />}
    </div>
  )
}

function Overview({ state, today, update }: Omit<Props, 'tab'>) {
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const attention = needsAttention(state)
  const todayPlan = plan(state, today, 1, 'Axel')[0]
  const doneToday = state.instances.filter((i) => i.status === 'done' && i.doneAt?.startsWith(today))
  const notToday = state.instances.filter((i) => i.notTodayAt === today)
  const week = startOfWeek(today)
  const doneWeek = state.instances.filter((i) => i.status === 'done' && i.doneAt && i.doneAt.slice(0, 10) >= week).length
  const missedWeek = state.instances.filter((i) => i.status === 'missed' && i.date >= addDays(week, -7) && i.date < today).length

  const patchInst = (id: string, patch: object) => update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const setPrio = (activityId: string, p: Priority) => update((s) => ({ ...s, activities: s.activities.map((a) => (a.id === activityId ? { ...a, priority: p } : a)) }))

  return (
    <>
      <section>
        <h2>Behöver ditt beslut</h2>
        {attention.length === 0 && <p className="muted">Inget just nu.</p>}
        {attention.map((i) => {
          const a = actById.get(i.activityId)!
          return (
            <div key={i.id} className="card warn">
              <p><PrioDot p={a.priority} /> <strong>{a.name}</strong> har flyttats {i.moves} gånger.</p>
              <div className="row wrap">
                <button className="btn" onClick={() => patchInst(i.id, { moves: 0, pinnedDay: today, notBefore: undefined })}>Gör den idag</button>
                <label className="btn ghost">Planera in
                  <input type="date" min={addDays(today, 1)} className="hidden-date" onChange={(e) => e.target.value && patchInst(i.id, { moves: 0, pinnedDay: e.target.value, notBefore: e.target.value })} />
                </label>
                <select value={a.priority} onChange={(e) => { setPrio(a.id, Number(e.target.value) as Priority); patchInst(i.id, { moves: 0 }) }}>
                  {([1, 2, 3, 4, 5] as Priority[]).map((p) => <option key={p} value={p}>Prioritet {p}</option>)}
                </select>
                <button className="btn danger" onClick={() => patchInst(i.id, { status: 'removed' })}>Ta bort</button>
              </div>
            </div>
          )
        })}
      </section>

      <section>
        <h2>Axels dag idag</h2>
        <ul className="list">
          {todayPlan.items.map((it) => (
            <li key={it.instance.id} className="item">
              <PrioDot p={it.activity.priority} />
              <span className="grow">{it.activity.time && it.fixed ? `${it.activity.time} ` : ''}{it.activity.name}</span>
              <span className="muted small">kvar</span>
            </li>
          ))}
          {doneToday.map((i) => <li key={i.id} className="item done">✓ {actById.get(i.activityId)?.name}</li>)}
          {notToday.map((i) => <li key={i.id} className="item muted">"Inte idag": {actById.get(i.activityId)?.name}</li>)}
        </ul>
      </section>

      <section>
        <h2>Den här veckan</h2>
        <p>{doneWeek} gjorda uppgifter · {missedWeek} missade</p>
      </section>

      <section>
        <h2>Inställningar</h2>
        <label>Dagen börjar kl.
          <input type="time" value={state.settings.dayStart ?? '09:00'}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, dayStart: e.target.value || '09:00' } }))} />
        </label>
        <label>Dagen slutar kl.
          <input type="time" value={state.settings.dayEnd ?? '21:00'}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, dayEnd: e.target.value || '21:00' } }))} />
        </label>
        <p className="muted small">Uppgifterna läggs i den lediga tiden mellan de här klockslagen, runt de fasta aktiviteterna.</p>
      </section>
    </>
  )
}

function AllActivities({ state, update }: Omit<Props, 'tab' | 'today'>) {
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const list = state.activities.filter((a) => a.name.toLowerCase().includes(q.toLowerCase()) || a.category.toLowerCase().includes(q.toLowerCase()))
  const cats = [...new Set(list.map((a) => a.category))].sort()
  const patch = (id: string, p: object) => update((s) => ({ ...s, activities: s.activities.map((a) => (a.id === id ? { ...a, ...p } : a)) }))
  const remove = (id: string) =>
    update((s) => ({ ...s, activities: s.activities.filter((a) => a.id !== id), instances: s.instances.filter((i) => i.activityId !== id || i.status === 'done') }))

  return (
    <>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök, till exempel tvätta eller kök" />
      {cats.map((c) => (
        <section key={c}>
          <h2>{c}</h2>
          <ul className="list">
            {list.filter((a) => a.category === c).sort((x, y) => x.priority - y.priority || x.name.localeCompare(y.name)).map((a) => (
              <li key={a.id} className={`admin-item ${a.paused ? 'paused' : ''}`}>
                <button className="item" onClick={() => go(`/asa/andra/${a.id}`)}>
                  <PrioDot p={a.priority} />
                  <span className="grow">{a.name}{a.paused && ' (pausad)'}<br />
                    <span className="muted small">{PRIO[a.priority].label} · {a.minutes} min · {recurrenceText(a.recurrence)}{a.time ? ` · ${a.time}` : ''}{a.person !== 'Axel' ? ` · ${a.person}` : ''}</span>
                  </span>
                </button>
                <div className="row small-actions">
                  <button onClick={() => go(`/asa/kopiera/${a.id}`)}>Kopiera</button>
                  <button onClick={() => patch(a.id, { paused: !a.paused })}>{a.paused ? 'Återuppta' : 'Pausa'}</button>
                  {confirm === a.id
                    ? <button className="danger" onClick={() => remove(a.id)}>Ja, ta bort</button>
                    : <button onClick={() => setConfirm(a.id)}>Ta bort</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button className="btn big full" onClick={() => go('/asa/ny')}>+ Ny aktivitet</button>
    </>
  )
}

export function Pin({ state, update, onOk }: { state: State; update: Props['update']; onOk: () => void }) {
  const [v, setV] = useState('')
  const [err, setErr] = useState('')
  const isNew = !state.settings.pin
  const submit = () => {
    if (v.length < 4) return setErr('Minst fyra siffror.')
    if (isNew) { update((s) => ({ ...s, settings: { ...s.settings, pin: v } })); onOk(); return }
    if (v === state.settings.pin) onOk()
    else setErr('Fel kod.')
  }
  return (
    <div className="screen">
      <button className="link" onClick={() => go('/')}>‹ Axels vy</button>
      <h1>Åsas del</h1>
      <p>{isNew ? 'Välj en kod så att bara du kommer åt den här delen.' : 'Skriv din kod.'}</p>
      <input type="password" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} autoFocus />
      {err && <p className="error">{err}</p>}
      <button className="btn big full" onClick={submit}>{isNew ? 'Spara kod' : 'Öppna'}</button>
    </div>
  )
}

