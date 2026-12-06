import { useState } from 'react'
import type { Activity, Priority, Recurrence, State, Step } from '../types'
import { DAY_NAMES } from '../dates'
import { newId } from '../seed'
import { PRIO, go } from './common'

interface Props {
  state: State
  today: string
  activityId?: string
  copyFrom?: string
  update: (fn: (s: State) => State) => void
}

type RecKind = Recurrence['kind']

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const endTime = (start: string, minutes: number) => {
  const e = toMin(start) + minutes
  return `${String(Math.floor(e / 60) % 24).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`
}

export function ActivityForm({ state, today, activityId, copyFrom, update }: Props) {
  const existing = state.activities.find((a) => a.id === (activityId ?? copyFrom))
  const [a, setA] = useState<Activity>(() =>
    existing
      ? { ...structuredClone(existing), ...(copyFrom ? { id: newId(), name: `${existing.name} (kopia)` } : {}) }
      : { id: newId(), name: '', category: state.settings.categories[0] ?? 'Hem', person: 'Axel', priority: 3, minutes: 30, startDate: today, recurrence: { kind: 'none' }, steps: [] },
  )
  const [newCat, setNewCat] = useState('')
  const [error, setError] = useState('')
  const [minutesText, setMinutesText] = useState(() => String(a.minutes))
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((x) => ({ ...x, [k]: v }))

  const setRecKind = (kind: RecKind) => {
    const r: Recurrence = kind === 'weekdays' ? { kind, days: [] } : kind === 'interval' ? { kind, days: 3 } : { kind }
    set('recurrence', r)
  }
  const setStep = (id: string, patch: Partial<Step>) => set('steps', a.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const moveStep = (idx: number, dir: -1 | 1) => {
    const steps = [...a.steps]
    const j = idx + dir
    if (j < 0 || j >= steps.length) return
    ;[steps[idx], steps[j]] = [steps[j], steps[idx]]
    set('steps', steps)
  }

  const save = () => {
    if (!a.name.trim()) return setError('Skriv ett namn.')
    if (!(Number(minutesText) > 0)) return setError('Skriv hur många minuter det tar.')
    if (a.recurrence.kind === 'interval' && !(a.recurrence.days > 0)) return setError('Skriv hur många dagar det ska gå mellan gångerna.')
    if (a.priority === 1 && !a.time) return setError('Prioritet 1 behöver ett klockslag.')
    if (a.recurrence.kind === 'weekdays' && a.recurrence.days.length === 0) return setError('Välj minst en veckodag.')
    const clean: Activity = { ...a, name: a.name.trim(), steps: a.steps.filter((s) => s.text.trim()) }
    update((s) => {
      const isNew = !s.activities.some((x) => x.id === clean.id)
      // Kommande förekomster som inte påbörjats skapas om med de nya uppgifterna.
      const instances = s.instances.filter(
        (i) => !(i.activityId === clean.id && i.status === 'open' && i.date >= today && i.doneSteps.length === 0),
      )
      const categories = s.settings.categories.includes(clean.category) ? s.settings.categories : [...s.settings.categories, clean.category]
      return {
        ...s,
        settings: { ...s.settings, categories },
        instances,
        activities: isNew ? [...s.activities, clean] : s.activities.map((x) => (x.id === clean.id ? clean : x)),
      }
    })
    go('/asa/alla')
  }

  return (
    <div className="screen form">
      <button className="link" onClick={() => go('/asa/alla')}>‹ Alla aktiviteter</button>
      <h1>{activityId ? 'Ändra aktivitet' : 'Ny aktivitet'}</h1>

      <fieldset>
        <legend>1. Vad ska göras?</legend>
        <label>Namn<input value={a.name} onChange={(e) => set('name', e.target.value)} placeholder="Städa köket" /></label>
        <label>Kategori
          <select value={a.category} onChange={(e) => set('category', e.target.value)}>
            {[...new Set([...state.settings.categories, a.category])].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="row">
          <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Ny kategori" />
          <button className="btn ghost" type="button" onClick={() => { if (newCat.trim()) { set('category', newCat.trim()); setNewCat('') } }}>Lägg till</button>
        </div>
        <label>Vem gäller den?
          <select value={a.person} onChange={(e) => set('person', e.target.value)}>
            {state.settings.people.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>2. Hur viktigt är det?</legend>
        <div className="prio-buttons">
          {([1, 2, 3, 4, 5] as Priority[]).map((p) => (
            <button key={p} type="button" className={`prio ${PRIO[p].cls} ${a.priority === p ? 'selected' : ''}`} onClick={() => set('priority', p)}>
              {p} – {PRIO[p].label}
            </button>
          ))}
        </div>
        {a.priority === 1 && <p className="muted small">Prioritet 1 flyttas aldrig automatiskt.</p>}
      </fieldset>

      <fieldset>
        <legend>3. Hur lång tid tar det?</legend>
        <label>Beräknad tid (minuter)<input type="number" inputMode="numeric" min={1} value={minutesText} onChange={(e) => {
          setMinutesText(e.target.value)
          const m = Number(e.target.value)
          if (m > 0) set('minutes', m)
        }} /></label>
        <p className="muted small">Räkna bara tiden Axel själv arbetar. Väntetid läggs på stegen nedan.</p>
      </fieldset>

      <fieldset>
        <legend>4. När ska det göras?</legend>
        <label>Datum (tidigast)<input type="date" value={a.startDate} onChange={(e) => set('startDate', e.target.value)} /></label>
        <div className="row">
          <label className="grow">{a.priority === 1 ? 'Börjar kl.' : 'Helst kl. (valfritt)'}<input type="time" value={a.time ?? ''} onChange={(e) => set('time', e.target.value || undefined)} /></label>
          {a.time && (
            <label className="grow">Slutar kl.
              <input type="time" value={endTime(a.time, a.minutes)} onChange={(e) => {
                const m = toMin(e.target.value) - toMin(a.time!)
                if (m > 0) { set('minutes', m); setMinutesText(String(m)) }
              }} />
            </label>
          )}
        </div>
        {a.priority !== 1 && <p className="muted small">Med ett klockslag läggs uppgiften på den tiden i dagen, till exempel städa köket efter middagen. Utan klockslag väljer appen tid.</p>}
        <label>Återkommer
          <select value={a.recurrence.kind} onChange={(e) => setRecKind(e.target.value as RecKind)}>
            <option value="none">Inte återkommande</option>
            <option value="daily">Varje dag</option>
            <option value="weekly">Varje vecka</option>
            <option value="biweekly">Varannan vecka</option>
            <option value="monthly">Varje månad</option>
            <option value="weekdays">Vissa veckodagar</option>
            <option value="interval">Eget intervall</option>
          </select>
        </label>
        {a.recurrence.kind === 'weekdays' && (
          <div className="weekdays">
            {DAY_NAMES.map((d, i) => {
              const r = a.recurrence as { kind: 'weekdays'; days: number[] }
              const on = r.days.includes(i)
              return (
                <label key={d} className="check">
                  <input type="checkbox" checked={on} onChange={() => set('recurrence', { kind: 'weekdays', days: on ? r.days.filter((x) => x !== i) : [...r.days, i].sort() })} />
                  {d.slice(0, 3)}
                </label>
              )
            })}
          </div>
        )}
        {a.recurrence.kind === 'interval' && (
          <label>Var
            <input type="number" inputMode="numeric" min={1} value={a.recurrence.days || ''} onChange={(e) => set('recurrence', { kind: 'interval', days: Number(e.target.value) || 0 })} /> dag
          </label>
        )}
        <div className="radio">
          <label className="check"><input type="radio" checked={!a.deadline} onChange={() => set('deadline', undefined)} /> Ingen deadline</label>
          <label className="check"><input type="radio" checked={!!a.deadline} onChange={() => set('deadline', { date: a.startDate })} /> Deadline</label>
        </div>
        {a.deadline && (
          <>
            <label>Senast datum<input type="date" min={a.startDate} value={a.deadline.date} onChange={(e) => set('deadline', { ...a.deadline!, date: e.target.value })} /></label>
            <div className="radio">
              <label className="check"><input type="radio" checked={!a.deadline.time} onChange={() => set('deadline', { date: a.deadline!.date })} /> Bara datumet är viktigt</label>
              <label className="check"><input type="radio" checked={!!a.deadline.time} onChange={() => set('deadline', { ...a.deadline!, time: '18:00' })} /> Tiden är viktig</label>
            </div>
            {a.deadline.time && <label>Senast kl.<input type="time" value={a.deadline.time} onChange={(e) => set('deadline', { ...a.deadline!, time: e.target.value })} /></label>}
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>5. Checklista</legend>
        <ol className="edit-steps">
          {a.steps.map((st, idx) => (
            <li key={st.id}>
              <div className="row">
                <input className="grow" value={st.text} onChange={(e) => setStep(st.id, { text: e.target.value })} placeholder="Vad ska göras i det här steget?" />
                <button type="button" className="icon" onClick={() => moveStep(idx, -1)} aria-label="Flytta upp">↑</button>
                <button type="button" className="icon" onClick={() => moveStep(idx, 1)} aria-label="Flytta ner">↓</button>
                <button type="button" className="icon" onClick={() => set('steps', a.steps.filter((x) => x.id !== st.id))} aria-label="Ta bort steg">✕</button>
              </div>
              <textarea value={st.detail ?? ''} onChange={(e) => setStep(st.id, { detail: e.target.value || undefined })} placeholder="Detaljerad instruktion (valfritt)" rows={2} />
              <label className="inline">Väntetid efter steget, med påminnelse (minuter)
                <input type="number" inputMode="numeric" min={0} value={st.waitMinutes ?? ''} onChange={(e) => setStep(st.id, { waitMinutes: Number(e.target.value) || undefined })} placeholder="0" />
              </label>
              {st.waitMinutes ? (
                <label className="inline">Text i påminnelsen
                  <input value={st.reminderText ?? ''} onChange={(e) => setStep(st.id, { reminderText: e.target.value || undefined })} placeholder="Nu är det dags att hänga tvätten" />
                </label>
              ) : null}
            </li>
          ))}
        </ol>
        <button type="button" className="btn ghost" onClick={() => set('steps', [...a.steps, { id: newId(), text: '' }])}>+ Lägg till steg</button>
      </fieldset>

      {error && <p className="error">{error}</p>}
      <button className="btn big full" onClick={save}>Spara aktivitet</button>
    </div>
  )
}
