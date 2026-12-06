import { useEffect, useState } from 'react'
import type { State } from '../types'
import { addDays, relativeDay } from '../dates'
import { askPermission, cancel, schedule } from '../notify'
import { PRIO, go } from './common'

interface Props {
  state: State
  today: string
  instanceId: string
  update: (fn: (s: State) => State) => void
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
}

export function ActivityView({ state, today, instanceId, update }: Props) {
  const inst = state.instances.find((i) => i.id === instanceId)
  const act = inst && state.activities.find((a) => a.id === inst.activityId)
  const [open, setOpen] = useState<string | null>(null)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  if (!inst || !act) return <div className="screen"><p>Hittade inte uppgiften.</p><button className="btn" onClick={() => go('/')}>Tillbaka</button></div>

  const toggle = async (stepId: string) => {
    const step = act.steps.find((s) => s.id === stepId)!
    const checking = !inst.doneSteps.includes(stepId)
    if (checking && step.waitMinutes) {
      const ends = new Date(Date.now() + step.waitMinutes * 60_000)
      await askPermission()
      const next = act.steps[act.steps.indexOf(step) + 1]
      schedule(`${inst.id}:${stepId}`, ends, act.name, step.reminderText || (next ? next.text : 'Nu är det klart'), `#/a/${inst.id}`)
      update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === inst.id ? { ...i, doneSteps: [...i.doneSteps, stepId], timers: { ...i.timers, [stepId]: ends.toISOString() } } : i)) }))
      return
    }
    if (!checking) cancel(`${inst.id}:${stepId}`)
    update((s) => ({
      ...s,
      instances: s.instances.map((i) => {
        if (i.id !== inst.id) return i
        const timers = { ...i.timers }
        if (!checking) delete timers[stepId]
        return { ...i, timers, doneSteps: checking ? [...i.doneSteps, stepId] : i.doneSteps.filter((x) => x !== stepId) }
      }),
    }))
  }

  const finish = () => {
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === inst.id ? { ...i, status: 'done', doneAt: new Date().toISOString() } : i)) }))
    go('/')
  }
  const notToday = () => {
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === inst.id ? { ...i, moves: i.moves + 1, notBefore: addDays(today, 1), pinnedDay: undefined, notTodayAt: today } : i)) }))
    go('/')
  }

  return (
    <div className="screen">
      <button className="link" onClick={() => go('/')}>‹ Idag</button>
      <h1 className={`title ${PRIO[act.priority].cls}-text`}>{act.name}</h1>
      <p className="muted">
        Cirka {act.minutes} min
        {act.priority === 1 && act.time && ` · kl. ${act.time}`}
        {inst.deadline && ` · Måste vara klar ${relativeDay(inst.deadline.date, today)}${inst.deadline.time ? ' ' + inst.deadline.time : ''}`}
      </p>

      <ol className="steps">
        {act.steps.map((st) => {
          const checked = inst.doneSteps.includes(st.id)
          const timer = inst.timers[st.id]
          const waiting = timer && new Date(timer).getTime() > Date.now()
          return (
            <li key={st.id} className={checked ? 'checked' : ''}>
              <div className="step-row">
                <input type="checkbox" checked={checked} onChange={() => toggle(st.id)} aria-label={st.text} />
                <button className="step-text" onClick={() => setOpen(open === st.id ? null : st.id)}>
                  {st.text}
                  {(st.detail || st.waitMinutes) && <span className="muted small"> {open === st.id ? '▾' : '▸'}</span>}
                </button>
              </div>
              {open === st.id && (
                <div className="detail">
                  {st.detail && <p>{st.detail}</p>}
                  {st.waitMinutes && <p className="muted small">När du bockar av det här steget får du en påminnelse efter {st.waitMinutes} minuter.</p>}
                </div>
              )}
              {timer && (
                <p className={`timer ${waiting ? '' : 'ready'}`}>
                  {waiting ? `Klart kl. ${clock(timer)}. Du får en påminnelse.` : 'Väntetiden är slut – dags för nästa steg!'}
                </p>
              )}
            </li>
          )
        })}
      </ol>

      {inst.status === 'open' && (
        <div className="row bottom">
          <button className="btn big go" onClick={finish}>Klar</button>
          {act.priority !== 1 && <button className="btn ghost big" onClick={notToday}>Inte idag</button>}
        </div>
      )}
      {inst.status === 'done' && <p className="muted">✓ Klar</p>}
    </div>
  )
}
