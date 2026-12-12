import { tr } from '../translate'
import { useEffect, useRef, useState } from 'react'
import type { State } from '../types'
import { addDays, relativeDay } from '../dates'
import { askPermission, cancel, schedule } from '../notify'
import { enablePush, pushOn, pushWanted } from '../push'
import { isOptional } from '../engine'
import { Icon, PRIO, go, hasNotes } from './common'
import { longDate } from '../dates'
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
  // Anteckningen sparas en stund efter att man slutat skriva, och när man lämnar fältet.
  const [note, setNote] = useState(inst?.note ?? '')
  const saveNote = () => {
    if (!inst || (inst.note ?? '') === note) return
    const id = inst.id, value = note
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, note: value || undefined } : i)) }))
  }
  const saveRef = useRef(saveNote)
  saveRef.current = saveNote
  useEffect(() => {
    const tm = setTimeout(() => saveRef.current(), 800)
    return () => clearTimeout(tm)
  }, [note])
  useEffect(() => () => saveRef.current(), [])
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
      if (await askPermission()) { if (pushWanted() && !pushOn()) enablePush() }
      const next = act.steps[act.steps.indexOf(step) + 1]
      schedule(`${inst.id}:${stepId}`, ends, tr(act.name), tr(step.reminderText) || (next ? tr(next.text) : t('Nu är det klart')), `#/a/${inst.id}`)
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
        const alarmsOff = checking ? i.alarmsOff : i.alarmsOff?.filter((x) => x !== stepId)
        return { ...i, timers, alarmsOff, doneSteps: checking ? [...i.doneSteps, stepId] : i.doneSteps.filter((x) => x !== stepId) }
      }),
    }))
  }

  const finish = () => {
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === inst.id ? { ...i, status: 'done', doneAt: new Date().toISOString() } : i)) }))
    go('/')
  }
  const notToday = () => {
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id !== inst.id ? i : isOptional(s.activities.find((a) => a.id === i.activityId)) ? { ...i, status: 'removed' as const, notTodayAt: today } : { ...i, moves: i.moves + 1, notBefore: addDays(today, 1), pinnedDay: undefined, notTodayAt: today })) }))
    go('/')
  }

  return (
    <div className="screen">
      <button className="link" onClick={() => go('/')}>{t('‹ Idag')}</button>
      <h1 className={`title ${PRIO[act.priority].cls}-text`}><Icon a={act} /> {tr(act.name)}</h1>
      <p className="muted">
        {t('Cirka {n} min', { n: act.minutes })}
        {act.priority === 1 && (inst.time ?? act.time) && ` · ${t('kl. {t}', { t: inst.time ?? act.time! })}`}
        {inst.deadline && ` · ${t('Måste vara klar {when}', { when: relativeDay(inst.deadline.date, today) + (inst.deadline.time ? ' ' + inst.deadline.time : '') })}`}
      </p>

      {hasNotes(act) && (
        <section className="notes">
          <label>{t('Det här vill jag ta upp')}
            <textarea rows={5} value={note} placeholder={t('Skriv här vad ni ska prata om eller vad som ska tas upp.')}
              onChange={(e) => setNote(e.target.value)} onBlur={saveNote} />
          </label>
          {(() => {
            const earlier = state.instances
              .filter((i) => i.activityId === act.id && i.id !== inst.id && i.note && i.date < inst.date)
              .sort((x, y) => y.date.localeCompare(x.date)).slice(0, 5)
            if (!earlier.length) return null
            return (
              <details className="earlier">
                <summary>{t('Tidigare anteckningar')}</summary>
                {earlier.map((i) => <p key={i.id}><strong>{longDate(i.date)}</strong><br />{i.note}</p>)}
              </details>
            )
          })()}
        </section>
      )}

      <ol className="steps">
        {act.steps.map((st) => {
          const checked = inst.doneSteps.includes(st.id)
          const timer = inst.timers[st.id]
          const waiting = timer && new Date(timer).getTime() > Date.now()
          return (
            <li key={st.id} className={checked ? 'checked' : ''}>
              <div className="step-row">
                <input type="checkbox" checked={checked} onChange={() => toggle(st.id)} aria-label={tr(st.text)} />
                <button className="step-text" onClick={() => setOpen(open === st.id ? null : st.id)}>
                  {tr(st.text)}
                  {(st.detail || st.waitMinutes) && <span className="muted small"> {open === st.id ? '▾' : '▸'}</span>}
                </button>
              </div>
              {open === st.id && (
                <div className="detail">
                  {st.detail && <p>{tr(st.detail)}</p>}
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
