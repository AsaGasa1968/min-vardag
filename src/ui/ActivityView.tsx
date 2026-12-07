import { useEffect, useState } from 'react'
import type { State } from '../types'
import { addDays, relativeDay } from '../dates'
import { askPermission, cancel, schedule } from '../notify'
import { Icon, PRIO, go } from './common'
import { locale, t } from '../i18n'

interface Props {
  state: State
  today: string
  instanceId: string
  update: (fn: (s: State) => State) => void
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

export function ActivityView({ state, today, instanceId, update }: Props) {
  const inst = state.instances.find((i) => i.id === instanceId)
  const act = inst && state.activities.find((a) => a.id === inst.activityId)
  const [open, setOpen] = useState<string | null>(null)
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(iv)
  }, [])

  if (!inst || !act) return <div className="screen"><p>{t('Hittade inte uppgiften.')}</p><button className="btn" onClick={() => go('/')}>{t('Tillbaka')}</button></div>

  const toggle = async (stepId: string) => {
    const step = act.steps.find((s) => s.id === stepId)!
    const checking = !inst.doneSteps.includes(stepId)
    if (checking && step.waitMinutes) {
      const ends = new Date(Date.now() + step.waitMinutes * 60_000)
      await askPermission()
      const next = act.steps[act.steps.indexOf(step) + 1]
      schedule(`${inst.id}:${stepId}`, ends, act.name, step.reminderText || (next ? next.text : t('Nu är det klart')), `#/a/${inst.id}`)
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
      <button className="link" onClick={() => go('/')}>{t('‹ Idag')}</button>
      <h1 className={`title ${PRIO[act.priority].cls}-text`}><Icon a={act} /> {act.name}</h1>
      <p className="muted">
        {t('Cirka {n} min', { n: act.minutes })}
        {act.priority === 1 && (inst.time ?? act.time) && ` · ${t('kl. {t}', { t: inst.time ?? act.time! })}`}
        {inst.deadline && ` · ${t('Måste vara klar {when}', { when: relativeDay(inst.deadline.date, today) + (inst.deadline.time ? ' ' + inst.deadline.time : '') })}`}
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
                  {st.waitMinutes && <p className="muted small">{t('När du bockar av det här steget får du en påminnelse efter {n} minuter.', { n: st.waitMinutes })}</p>}
                </div>
              )}
              {timer && (
                <p className={`timer ${waiting ? '' : 'ready'}`}>
                  {waiting ? t('Klart kl. {t}. Du får en påminnelse.', { t: clock(timer) }) : t('Väntetiden är slut – dags för nästa steg!')}
                </p>
              )}
            </li>
          )
        })}
      </ol>

      {inst.status === 'open' && (
        <div className="row bottom">
          <button className="btn big go" onClick={finish}>{t('Klar')}</button>
          {act.priority !== 1 && <button className="btn ghost big" onClick={notToday}>{t('Inte idag')}</button>}
        </div>
      )}
      {inst.status === 'done' && <p className="muted">{t('✓ Klar')}</p>}
    </div>
  )
}
