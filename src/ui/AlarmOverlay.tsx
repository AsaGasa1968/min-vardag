import { useEffect, useRef, useState } from 'react'
import type { State } from '../types'
import { t } from '../i18n'
import { tr } from '../translate'
import { Icon } from './common'

// Larm: när väntetiden för ett steg med larm är slut ringer appen tills någon stänger av larmet.
let ctx: AudioContext | null = null
function audio() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
// Webbläsare tillåter ljud först efter ett tryck, så ljudet "låses upp" vid första trycket.
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => audio(), { once: true })

function ring() {
  const c = audio()
  const now = c.currentTime
  for (let i = 0; i < 4; i++) {
    const o = c.createOscillator(), g = c.createGain()
    o.type = 'square'
    o.frequency.value = i % 2 ? 880 : 1320
    g.gain.setValueAtTime(0.0001, now + i * 0.25)
    g.gain.exponentialRampToValueAtTime(0.5, now + i * 0.25 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.25 + 0.22)
    o.connect(g).connect(c.destination)
    o.start(now + i * 0.25)
    o.stop(now + i * 0.25 + 0.24)
  }
  navigator.vibrate?.([600, 200, 600])
}

export function AlarmOverlay({ state, update }: { state: State; update: (fn: (s: State) => State) => void }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 5000)
    return () => clearInterval(iv)
  }, [])
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const now = Date.now()
  let active: { instId: string; stepId: string; title: string; text: string; a: State['activities'][number] } | undefined
  for (const i of state.instances) {
    if (i.status !== 'open') continue
    const a = actById.get(i.activityId)
    if (!a) continue
    for (const [stepId, ends] of Object.entries(i.timers)) {
      const step = a.steps.find((s) => s.id === stepId)
      const at = new Date(ends).getTime()
      if (!step?.alarm || i.alarmsOff?.includes(stepId) || at > now || now - at > 6 * 3600_000) continue
      const next = a.steps[a.steps.indexOf(step) + 1]
      active = { instId: i.id, stepId, a, title: tr(a.name), text: tr(step.reminderText) || (next ? tr(next.text) : t('Nu är det klart')) }
    }
  }
  const ringRef = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!active) return
    ring()
    ringRef.current = window.setInterval(ring, 2000)
    return () => clearInterval(ringRef.current)
  }, [active?.instId, active?.stepId]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!active) return null
  const { instId, stepId } = active
  const off = () =>
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === instId ? { ...i, alarmsOff: [...(i.alarmsOff ?? []), stepId] } : i)) }))
  return (
    <div className="alarm-bg" role="alertdialog" aria-modal="true">
      <div className="alarm">
        <div className="alarm-bell">⏰</div>
        <h2><Icon a={active.a} /> {active.title}</h2>
        <p className="alarm-text">{active.text}</p>
        <button className="btn big go full" onClick={() => { off(); location.hash = `#/a/${instId}` }}>{t('Stäng av larmet')}</button>
      </div>
    </div>
  )
}
