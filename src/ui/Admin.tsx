import { tr } from '../translate'
import { t } from '../i18n'
import { useState } from 'react'
import { disablePush, enablePush, pushOn } from '../push'
import type { Priority, State } from '../types'
import { addDays, startOfWeek } from '../dates'
import { needsAttention, plan, timeOf } from '../engine'
import { Icon, LangSwitch, PRIO, PrioDot, go, recurrenceText } from './common'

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
        <h1>{t('Admin')}</h1>
        <LangSwitch />
        <button className="link" onClick={() => go('/')}>{t('Axels vy ›')}</button>
      </div>
      <nav className="tabs">
        <button className={tab === 'oversikt' ? 'on' : ''} onClick={() => go('/asa')}>{t('Översikt')}</button>
        <button className={tab === 'alla' ? 'on' : ''} onClick={() => go('/asa/alla')}>{t('Alla aktiviteter')}</button>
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
        <h2>{t('Behöver ditt beslut')}</h2>
        {attention.length === 0 && <p className="muted">{t('Inget just nu.')}</p>}
        {attention.map((i) => {
          const a = actById.get(i.activityId)!
          return (
            <div key={i.id} className="card warn">
              <p><PrioDot p={a.priority} /> {t('{name} har flyttats {n} gånger.', { name: '\u0000', n: i.moves }).split('\u0000').map((part, k) => k === 0 ? part : <span key={k}><strong>{tr(a.name)}</strong>{part}</span>)}</p>
              <div className="row wrap">
                <button className="btn" onClick={() => patchInst(i.id, { moves: 0, pinnedDay: today, notBefore: undefined })}>{t('Gör den idag')}</button>
                <label className="btn ghost">{t('Planera in')}
                  <input type="date" min={addDays(today, 1)} className="hidden-date" onChange={(e) => e.target.value && patchInst(i.id, { moves: 0, pinnedDay: e.target.value, notBefore: e.target.value })} />
                </label>
                <select value={a.priority} onChange={(e) => { setPrio(a.id, Number(e.target.value) as Priority); patchInst(i.id, { moves: 0 }) }}>
                  {([1, 2, 3, 4, 5] as Priority[]).map((p) => <option key={p} value={p}>{t('Prioritet {n}', { n: p })}</option>)}
                </select>
                <button className="btn danger" onClick={() => patchInst(i.id, { status: 'removed' })}>{t('Ta bort')}</button>
              </div>
            </div>
          )
        })}
      </section>

      <section>
        <h2>{t('Axels dag idag')}</h2>
        <ul className="list">
          {todayPlan.items.map((it) => (
            <li key={it.instance.id} className="item">
              <PrioDot p={it.activity.priority} /> <Icon a={it.activity} />
              <span className="grow">{timeOf(it) && it.fixed ? `${timeOf(it)} ` : ''}{tr(it.activity.name)}</span>
              <span className="muted small">{t('kvar')}</span>
            </li>
          ))}
          {doneToday.map((i) => <li key={i.id} className="item done">✓ {tr(actById.get(i.activityId)?.name)}</li>)}
          {notToday.map((i) => <li key={i.id} className="item muted">{t('"Inte idag": {name}', { name: tr(actById.get(i.activityId)?.name) })}</li>)}
        </ul>
      </section>

      <section>
        <h2>{t('Den här veckan')}</h2>
        <p>{t('{done} gjorda uppgifter · {missed} missade', { done: doneWeek, missed: missedWeek })}</p>
      </section>

      <section>
        <h2>{t('Inställningar')}</h2>
        <label>{t('Dagen börjar kl.')}
          <input type="time" value={state.settings.dayStart ?? '09:00'}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, dayStart: e.target.value || '09:00' } }))} />
        </label>
        <label>{t('Dagen slutar kl.')}
          <input type="time" value={state.settings.dayEnd ?? '21:00'}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, dayEnd: e.target.value || '21:00' } }))} />
        </label>
        <p className="muted small">{t('Uppgifterna läggs i den lediga tiden mellan de här klockslagen, runt de fasta aktiviteterna.')}</p>
        <PushSetting />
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
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Sök, till exempel tvätta eller kök')} />
      {cats.map((c) => (
        <section key={c}>
          <h2>{tr(c)}</h2>
          <ul className="list">
            {list.filter((a) => a.category === c).sort((x, y) => x.priority - y.priority || x.name.localeCompare(y.name)).map((a) => (
              <li key={a.id} className={`admin-item ${a.paused ? 'paused' : ''}`}>
                <button className="item" onClick={() => go(`/asa/andra/${a.id}`)}>
                  <PrioDot p={a.priority} /> <Icon a={a} />
                  <span className="grow">{tr(a.name)}{a.paused && t(' (pausad)')}<br />
                    <span className="muted small">{PRIO[a.priority].label} · {a.minutes} min · {recurrenceText(a.recurrence)}{a.time ? ` · ${a.time}` : ''}{a.person !== 'Axel' ? ` · ${a.person}` : ''}</span>
                  </span>
                </button>
                <div className="row small-actions">
                  <button onClick={() => go(`/asa/kopiera/${a.id}`)}>{t('Kopiera')}</button>
                  <button onClick={() => patch(a.id, { paused: !a.paused })}>{a.paused ? t('Återuppta') : t('Pausa')}</button>
                  {confirm === a.id
                    ? <button className="danger" onClick={() => remove(a.id)}>{t('Ja, ta bort')}</button>
                    : <button onClick={() => setConfirm(a.id)}>{t('Ta bort')}</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button className="btn big full" onClick={() => go('/asa/ny')}>{t('+ Ny aktivitet')}</button>
    </>
  )
}

function PushSetting() {
  const [on, setOn] = useState(pushOn())
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <div className="push-setting">
      <div className="row space">
        <strong>🔔 {t('Påminnelser på den här telefonen')}: {on ? t('På') : t('Av')}</strong>
        <button className="btn ghost" disabled={busy} onClick={async () => {
          setBusy(true); setFailed(false)
          if (on) { await disablePush(); setOn(false) } else { const ok = await enablePush(); setOn(ok); setFailed(!ok) }
          setBusy(false)
        }}>{on ? t('Stäng av') : t('Slå på')}</button>
      </div>
      <p className="muted small">{failed ? t('Den här telefonen kan inte ta emot påminnelser. Lägg till appen på hemskärmen och försök igen.') : t('Påminnelser och larm kommer även när appen är stängd.')}</p>
    </div>
  )
}
