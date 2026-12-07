import { tr, useTranslations } from './translate'
import { t } from './i18n'
import { useEffect, useState } from 'react'
import { useStore } from './store'
import { plan, timeOf } from './engine'
import { schedule } from './notify'
import { Today } from './ui/Today'
import { Week } from './ui/Week'
import { ActivityView } from './ui/ActivityView'
import { ActivityForm } from './ui/ActivityForm'
import { Admin } from './ui/Admin'
import { LangSwitch, go } from './ui/common'
import { Login } from './ui/Login'

function useRoute() {
  const [hash, setHash] = useState(() => location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => { setHash(location.hash.slice(1) || '/'); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash.split('/').filter(Boolean)
}

export default function App() {
  const { state, today, update, user, status } = useStore()
  useTranslations(state, status === 'ready')
  const route = useRoute()

  // Påminnelser: 1 timme och 30 minuter före prioritet 1, och när en väntetid är slut.
  useEffect(() => {
    const day = plan(state, today, 1, 'Axel')[0]
    for (const it of day.items) {
      const time = timeOf(it)
      if (it.fixed && time) {
        const [h, m] = time.split(':').map(Number)
        for (const [before, text] of [[60, t('Om 1 timme')], [30, t('Om 30 minuter')]] as const) {
          const at = new Date(); at.setHours(h, m - before, 0, 0)
          schedule(`p1:${it.instance.id}:${time}:${before}`, at, `${tr(it.activity.name)} ${t('kl. {t}', { t: time })}`, text, `#/a/${it.instance.id}`)
        }
      }
    }
    const actById = new Map(state.activities.map((a) => [a.id, a]))
    for (const i of state.instances) {
      if (i.status !== 'open') continue
      for (const [stepId, ends] of Object.entries(i.timers)) {
        const a = actById.get(i.activityId)
        if (!a) continue
        const idx = a.steps.findIndex((s) => s.id === stepId)
        const next = a.steps[idx + 1]
        schedule(`${i.id}:${stepId}`, new Date(ends), tr(a.name), tr(a.steps[idx]?.reminderText) || (next ? tr(next.text) : t('Nu är det klart')), `#/a/${i.id}`)
      }
    }
  }, [state, today])

  if (status !== 'ready' && (status === 'signed-out' || status === 'denied' || !user)) return <Login status={status} user={user} />

  const [first, second, third] = route
  if (first === 'a' && second) return <ActivityView state={state} today={today} instanceId={decodeURIComponent(second)} update={update} />
  if (first === 'asa') {
    if (second === 'ny') return <ActivityForm key="ny" state={state} today={today} update={update} />
    if (second === 'andra' && third) return <ActivityForm key={third} state={state} today={today} activityId={third} update={update} />
    if (second === 'kopiera' && third) return <ActivityForm key={'k' + third} state={state} today={today} copyFrom={third} update={update} />
    return <Admin state={state} today={today} tab={second === 'alla' ? 'alla' : 'oversikt'} update={update} />
  }
  const tab = first === 'vecka' ? 'vecka' : 'idag'
  return (
    <>
      {first === 'vecka'
        ? <Week state={state} today={today} person="Axel" week={second} />
        : <Today key={second ?? 'idag'} state={state} today={today} person="Axel" date={first === 'dag' ? second : undefined} update={update} />}
      <nav className="tabbar">
        <button className={tab === 'idag' ? 'on' : ''} onClick={() => go('/')}>{t('Dag')}</button>
        <button className={tab === 'vecka' ? 'on' : ''} onClick={() => go('/vecka')}>{t('Vecka')}</button>
        <button className="tab-admin" onClick={() => go('/asa')}>{t('Admin')}</button>
        <LangSwitch />
      </nav>
    </>
  )
}
