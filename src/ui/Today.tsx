import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import type { Priority, State } from '../types'
import { addDays, diffDays, longDate, relativeDay, toDay } from '../dates'
import { HORIZON_DAYS } from '../engine'
import { fmtMin, needsAttention, plan, timeline } from '../engine'
import { Icon, PRIO, PrioDot, go, hasNotes } from './common'

const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
const toMinutes = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }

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
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const remove = (id: string) =>
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, status: 'removed' } : i)) }))
  // Ny prioritet: räknaren nollställs och uppgiften planeras om efter den nya prioriteten.
  const setPrio = (id: string, activityId: string, p: Priority) =>
    update((s) => ({
      ...s,
      activities: s.activities.map((a) => (a.id === activityId ? { ...a, priority: p } : a)),
      instances: s.instances.map((i) => (i.id === id ? { ...i, moves: 0 } : i)),
    }))
  const planIn = (id: string, date: string) =>
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, moves: 0, pinnedDay: date, notBefore: date } : i)) }))

  // Rita om varje minut så att "Nu" följer klockan.
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 60_000)
    const vis = () => { if (!document.hidden) tick((n) => n + 1) }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis) }
  }, [])
  const nowDate = new Date()
  const dayStart = toMinutes(state.settings.dayStart ?? '09:00')
  const startMin = isToday ? Math.max(dayStart, nowDate.getHours() * 60 + nowDate.getMinutes()) : dayStart
  const slots = timeline(day.items, startMin)
  // "Nu" är det som pågår enligt klockan just nu, till exempel SBH.
  // Pågår inget är det nästa uppgift om den börjar inom en kvart.
  const nowM = nowDate.getHours() * 60 + nowDate.getMinutes()
  const nowSlot = !isToday ? undefined
    : slots.find((x) => x.start <= nowM && nowM < x.end) ?? slots.find((x) => !x.item.fixed && x.start >= nowM && x.start - nowM <= 15)
  const now = nowSlot?.item

  // Håll ner en uppgift en stund och dra den upp eller ner för att ändra tiden.
  type Drag = { id: string; startY: number; dy: number; mids: { id: string; mid: number }[] }
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  dragRef.current = drag
  const press = useRef<{ id: string; x: number; y: number; timer: number } | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const suppressClick = useRef(false)
  const dropRef = useRef<(d: Drag) => void>(() => {})

  const targetIndex = (d: Drag) => {
    const me = d.mids.find((m) => m.id === d.id)!
    const center = me.mid + d.dy
    return d.mids.filter((m) => m.id !== d.id && m.mid < center).length
  }

  dropRef.current = (d: Drag) => {
    const others = slots.filter((x) => x.item.instance.id !== d.id)
    const me = slots.find((x) => x.item.instance.id === d.id)
    if (!me) return
    const k = targetIndex(d)
    const oldK = slots.indexOf(me)
    if (k === oldK) return
    const prev = others[k - 1], next = others[k]
    const len = me.item.activity.minutes
    let at = prev ? prev.end + 10 : next ? next.start - len - 10 : me.start
    at = Math.max(at, startMin)
    at = Math.ceil(at / 5) * 5
    const fixed = me.item.fixed
    update((s) => ({
      ...s,
      instances: s.instances.map((i) => (i.id === d.id ? { ...i, time: fmtMin(at), ...(fixed ? {} : { pinnedDay: shown, notBefore: undefined }) } : i)),
    }))
  }

  useEffect(() => {
    const cancelPress = () => { if (press.current) { clearTimeout(press.current.timer); press.current = null } }
    const move = (e: PointerEvent) => {
      const d = dragRef.current
      if (d) { setDrag({ ...d, dy: e.clientY - d.startY }); return }
      const p = press.current
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancelPress()
    }
    const up = () => {
      cancelPress()
      const d = dragRef.current
      if (!d) return
      suppressClick.current = true
      setTimeout(() => { suppressClick.current = false }, 400)
      setDrag(null)
      dropRef.current(d)
    }
    const touchMove = (e: TouchEvent) => { if (dragRef.current) e.preventDefault() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('touchmove', touchMove, { passive: false })
    return () => {
      cancelPress()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('touchmove', touchMove)
    }
  }, [])

  const startPress = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return
    const y = e.clientY
    const timer = window.setTimeout(() => {
      press.current = null
      const mids = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])].map((el) => {
        const r = el.getBoundingClientRect()
        return { id: el.dataset.slot!, mid: r.top + r.height / 2 }
      })
      navigator.vibrate?.(30)
      setDrag({ id, startY: y, dy: 0, mids })
    }, 450)
    press.current = { id, x: e.clientX, y, timer }
  }
  const open = (id: string) => { if (!suppressClick.current) go(`/a/${id}`) }
  const target = drag ? targetIndex(drag) : -1
  const othersOrder = drag ? slots.filter((x) => x.item.instance.id !== drag.id).map((x) => x.item.instance.id) : []
  const dragProps = (id: string) => ({
    'data-slot': id,
    onPointerDown: (e: React.PointerEvent) => startPress(e, id),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    style: drag?.id === id ? { transform: `translateY(${drag.dy}px)` } : undefined,
  })
  const dropCls = (id: string) => {
    if (!drag || drag.id === id) return drag?.id === id ? ' dragging' : ''
    const idx = othersOrder.indexOf(id)
    if (idx === target) return ' drop-before'
    if (target === othersOrder.length && idx === othersOrder.length - 1) return ' drop-after'
    return ''
  }

  return (
    <div className="screen">
      <div className="day-nav">
        <button className="nav-arrow" aria-label={t('Föregående dag')} onClick={() => go(offset - 1 === 0 ? '/' : `/dag/${addDays(shown, -1)}`)} disabled={offset <= -7}>‹</button>
        <div className="day-title">
          <label className="date-pick">
            <h1 className="date">{longDate(shown)} <span className="cal">📅</span></h1>
            <input type="date" className="hidden-date" min={addDays(today, -7)} max={addDays(today, HORIZON_DAYS - 1)} value={shown}
              onChange={(e) => e.target.value && go(e.target.value === today ? '/' : `/dag/${e.target.value}`)} />
          </label>
          {!isToday && <button className="link small" onClick={() => go('/')}>{t('Tillbaka till idag')}</button>}
        </div>
        <button className="nav-arrow" aria-label={t('Nästa dag')} onClick={() => go(offset + 1 === 0 ? '/' : `/dag/${addDays(shown, 1)}`)} disabled={offset >= HORIZON_DAYS - 1}>›</button>
      </div>

      {attention[0] && (() => {
        // Har något skjutits upp två gånger måste Axel bestämma sig direkt.
        const i = attention[0]
        const a = actById.get(i.activityId)!
        return (
          <div className="modal-bg" role="dialog" aria-modal="true">
            <div className="modal">
              <h2><Icon a={a} /> {a.name}</h2>
              <p>{t('Den här har skjutits upp {n} gånger. Vad vill du göra?', { n: i.moves })}</p>
              <button className="btn big go full" onClick={() => doToday(i.id)}>{t('Gör den idag')}</button>
              <label className="btn big ghost full">
                {t('Planera in en annan dag')}
                <input type="date" min={addDays(today, 1)} className="hidden-date" onChange={(e) => e.target.value && planIn(i.id, e.target.value)} />
              </label>
              <label className="modal-field">{t('Ändra prioritet')}
                <select value={a.priority} onChange={(e) => setPrio(i.id, a.id, Number(e.target.value) as Priority)}>
                  {([2, 3, 4, 5] as Priority[]).map((p) => <option key={p} value={p}>{p} – {PRIO[p].label}</option>)}
                </select>
              </label>
              {confirmRemove === i.id
                ? <button className="btn big danger full" onClick={() => remove(i.id)}>{t('Ja, ta bort')}</button>
                : <button className="btn big ghost full" onClick={() => setConfirmRemove(i.id)}>{t('Ta bort den')}</button>}
            </div>
          </div>
        )
      })()}

      {(() => {
        const doneRows = done.map((i) => {
          const d = new Date(i.doneAt!)
          return { key: i.id, start: d.getHours() * 60 + d.getMinutes(), name: actById.get(i.activityId)?.name ?? '' }
        })
        type Row = { kind: 'slot'; start: number; slot: (typeof slots)[number] } | { kind: 'done'; start: number; key: string; name: string }
        const rows: Row[] = [
          ...slots.map((slot) => ({ kind: 'slot' as const, start: slot.start, slot })),
          ...doneRows.map((d) => ({ kind: 'done' as const, ...d })),
        ].sort((a, b) => a.start - b.start)
        if (rows.length === 0) return <p className="card">{isToday ? t('Inget planerat idag. Njut av dagen!') : offset < 0 ? t('Inget blev avbockat den här dagen.') : t('Inget planerat den här dagen.')}</p>
        return (
          <ol className={`day${drag ? ' is-dragging' : ''}`} ref={listRef}>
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
              const cls = `day-row ${item.fixed ? 'fixed' : ''} ${isNow ? 'is-now' : ''} ${PRIO[a.priority].cls}-bar${dropCls(item.instance.id)}`
              if (isNow)
                return (
                  <li key={item.instance.id} className={cls} {...dragProps(item.instance.id)}>
                    <span className="day-time">{fmtMin(start)}<span className="day-end">{fmtMin(end)}</span></span>
                    <div className="now-card">
                      <span className="now-label">{t('Nu')}</span>
                      <span className="now-name"><PrioDot p={a.priority} /> <Icon a={a} /> {a.name}</span>
                      <span className="muted">
                        {item.fixed && t('Pågår till {t}', { t: fmtMin(end) })}
                        {item.instance.deadline && t('Måste vara klar {when}', { when: relativeDay(item.instance.deadline.date, today) + (item.instance.deadline.time ? ' ' + item.instance.deadline.time : '') })}
                        {item.instance.date < today && `${item.instance.deadline ? ' · ' : ''}${t('Uppskjuten från {when}', { when: relativeDay(item.instance.date, today) })}`}
                      </span>
                      <div className="row">
                        {item.fixed
                          ? (a.steps.length > 0 || hasNotes(a)) && <button className="btn big go" onClick={() => open(item.instance.id)}>{t('Öppna')}</button>
                          : <>
                            <button className="btn big go" onClick={() => open(item.instance.id)}>{t('Börja')}</button>
                            <button className="btn ghost big" onClick={() => !suppressClick.current && notToday(item.instance.id)}>{t('Inte idag')}</button>
                          </>}
                      </div>
                    </div>
                  </li>
                )
              return (
                <li key={item.instance.id} className={cls} {...dragProps(item.instance.id)}>
                  <span className="day-time">{fmtMin(start)}<span className="day-end">{fmtMin(end)}</span></span>
                  <button className="day-name" onClick={() => open(item.instance.id)}>
                    <PrioDot p={a.priority} /> <Icon a={a} /> {a.name}{item.instance.note && <span className="note-mark" title={item.instance.note}> 📝</span>}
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
