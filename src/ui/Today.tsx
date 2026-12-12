import { tr } from '../translate'
import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import type { Priority, State } from '../types'
import { addDays, diffDays, longDate, relativeDay, toDay } from '../dates'
import { HORIZON_DAYS } from '../engine'
import { fmtMin, isOptional, needsAttention, plan, timeline } from '../engine'
import type { PlannedItem } from '../engine'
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
      instances: s.instances.map((i) => (i.id !== id ? i : isOptional(s.activities.find((a) => a.id === i.activityId)) ? { ...i, status: 'removed' as const, notTodayAt: today } : { ...i, moves: i.moves + 1, notBefore: addDays(today, 1), pinnedDay: undefined, notTodayAt: today })),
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
  type Rect = { id: string; top: number; bottom: number; mid: number; child: boolean }
  type Drag = { id: string; startX: number; startY: number; dx: number; dy: number; mids: Rect[] }
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  dragRef.current = drag
  const press = useRef<{ id: string; x: number; y: number; timer: number } | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const suppressClick = useRef(false)
  const dropRef = useRef<(d: Drag) => void>(() => {})
  type Swipe = { id: string; x: number; dx: number }
  const [swipe, setSwipe] = useState<Swipe | null>(null)
  const swipeRef = useRef<Swipe | null>(null)
  swipeRef.current = swipe
  const [removed, setRemoved] = useState<{ id: string; name: string } | null>(null)
  const removeRef = useRef<(id: string) => void>(() => {})
  removeRef.current = (id: string) => {
    const it = day.items.find((x) => x.instance.id === id)
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, status: 'removed' } : i)) }))
    setRemoved({ id, name: tr(it?.activity.name) })
  }
  const undoRemove = (id: string) => {
    update((s) => ({ ...s, instances: s.instances.map((i) => (i.id === id ? { ...i, status: 'open' } : i)) }))
    setRemoved(null)
  }
  useEffect(() => {
    if (!removed) return
    const tm = setTimeout(() => setRemoved(null), 7000)
    return () => clearTimeout(tm)
  }, [removed])

  const targetIndex = (d: Drag) => {
    const me = d.mids.find((m) => m.id === d.id)!
    const center = me.mid + d.dy
    return d.mids.filter((m) => !m.child && m.id !== d.id && m.mid < center).length
  }
  // Släpps uppgiften mitt på en annan ruta läggs den i den rutan ("tillsammans med").
  const intoTarget = (d: Drag): string | undefined => {
    const me = d.mids.find((m) => m.id === d.id)!
    if (!me.child && slots.find((x) => x.item.instance.id === d.id)?.children) return undefined
    const center = me.mid + d.dy
    // En uppgift som redan ligger i en ruta stannar där så länge man drar inom rutan (byter bara plats).
    if (me.child) {
      const parentId = day.items.find((x) => x.instance.id === d.id)?.instance.withId
      const pr = d.mids.find((m) => m.id === parentId)
      if (pr && center > pr.top && center < pr.bottom) return pr.id
    }
    // Nära kanten = mellan två rutor (flytta i tid). Annars = in i rutan.
    const edge = (m: Rect) => Math.min((m.bottom - m.top) * 0.25, 14)
    const hit = d.mids.find((m) => !m.child && m.id !== d.id && center > m.top + edge(m) && center < m.bottom - edge(m))
    return hit?.id
  }

  dropRef.current = (d: Drag) => {
    const item = day.items.find((x) => x.instance.id === d.id)
    if (!item) return
    const fixed = item.fixed
    const into = intoTarget(d)
    if (into) {
      // Ordningen i rutan följer var man släpper: ovanför eller under de andra.
      const me = d.mids.find((m) => m.id === d.id)!
      const center = me.mid + d.dy
      const siblings = (slots.find((x) => x.item.instance.id === into)?.children ?? []).filter((c) => c.instance.id !== d.id)
      const pos = siblings.filter((c) => (d.mids.find((m) => m.id === c.instance.id)?.mid ?? -Infinity) < center).length
      const order = [...siblings.map((c) => c.instance.id)]
      order.splice(pos, 0, d.id)
      update((s) => ({
        ...s,
        instances: s.instances.map((i) => {
          if (i.id === d.id) return { ...i, withId: into, withOrder: order.indexOf(i.id), time: undefined, ...(fixed ? {} : { pinnedDay: shown, notBefore: undefined }) }
          return order.includes(i.id) ? { ...i, withOrder: order.indexOf(i.id) } : i
        }),
      }))
      return
    }
    const others = slots.filter((x) => x.item.instance.id !== d.id)
    const me = slots.find((x) => x.item.instance.id === d.id)
    const k = targetIndex(d)
    if (me && k === slots.indexOf(me)) return
    const prev = others[k - 1], next = others[k]
    const len = item.activity.minutes
    let at = prev ? prev.end + 10 : next ? next.start - len - 10 : me?.start ?? startMin
    at = Math.max(at, startMin)
    at = Math.ceil(at / 5) * 5
    update((s) => ({
      ...s,
      instances: s.instances.map((i) => (i.id === d.id ? { ...i, withId: undefined, time: fmtMin(at), ...(fixed ? {} : { pinnedDay: shown, notBefore: undefined }) } : i)),
    }))
  }

  useEffect(() => {
    const cancelPress = () => { if (press.current) { clearTimeout(press.current.timer); press.current = null } }
    const move = (e: PointerEvent) => {
      const d = dragRef.current
      if (d) { setDrag({ ...d, dx: Math.min(0, e.clientX - d.startX), dy: e.clientY - d.startY }); return }
      const sw = swipeRef.current
      if (sw) { setSwipe({ ...sw, dx: Math.min(0, e.clientX - sw.x) }); return }
      const p = press.current
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      // Svep åt vänster: tar bort uppgiften från dagen.
      if (dx < -12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        const id = p.id, x = p.x
        cancelPress()
        setSwipe({ id, x, dx })
        return
      }
      if (Math.hypot(dx, dy) > 8) cancelPress()
    }
    const up = (e: PointerEvent) => {
      cancelPress()
      const sw = swipeRef.current
      if (sw) {
        setSwipe(null)
        suppressClick.current = true
        setTimeout(() => { suppressClick.current = false }, 400)
        if (e.type === 'pointerup' && sw.dx < -110) removeRef.current(sw.id)
        return
      }
      const d = dragRef.current
      if (!d) return
      suppressClick.current = true
      setTimeout(() => { suppressClick.current = false }, 400)
      setDrag(null)
      // Uppgiften hålls in och dras åt vänster: ta bort den i stället för att flytta den.
      if (e.type === 'pointerup' && d.dx < -110 && Math.abs(d.dx) > Math.abs(d.dy)) { removeRef.current(d.id); return }
      if (e.type === 'pointerup') dropRef.current(d)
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
    const y = e.clientY, x = e.clientX
    const timer = window.setTimeout(() => {
      press.current = null
      const mids = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])].map((el) => {
        const r = el.getBoundingClientRect()
        return { id: el.dataset.slot!, top: r.top, bottom: r.bottom, mid: r.top + r.height / 2, child: el.dataset.child === '1' }
      })
      navigator.vibrate?.(30)
      setDrag({ id, startX: x, startY: y, dx: 0, dy: 0, mids })
    }, 450)
    press.current = { id, x: e.clientX, y, timer }
  }
  // Vanlig funktion (inte komponent) så att raderna inte byggs om mitt i en dragning.
  const renderKids = (kids?: PlannedItem[]) =>
    kids?.length ? (
      <ul className="group-kids">
        {kids.map((k) => (
          <li key={k.instance.id} className={`group-kid${drag?.id === k.instance.id ? ' dragging' : ''}`} {...dragProps(k.instance.id, true)}>
            <button onClick={() => open(k.instance.id)}>
              <PrioDot p={k.activity.priority} /> <Icon a={k.activity} /> {tr(k.activity.name)}{k.instance.note && ' 📝'}
            </button>
          </li>
        ))}
      </ul>
    ) : null
  const open = (id: string) => { if (!suppressClick.current) go(`/a/${id}`) }
  const target = drag ? targetIndex(drag) : -1
  const othersOrder = drag ? slots.filter((x) => x.item.instance.id !== drag.id).map((x) => x.item.instance.id) : []
  const dragProps = (id: string, child = false) => ({
    'data-slot': id,
    'data-child': child ? '1' : undefined,
    onPointerDown: (e: React.PointerEvent) => { e.stopPropagation(); startPress(e, id) },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    style: drag?.id === id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, opacity: Math.max(0.3, 1 + drag.dx / 300) }
      : swipe?.id === id ? { transform: `translateX(${swipe.dx}px)`, opacity: Math.max(0.3, 1 + swipe.dx / 300) } : undefined,
  })
  const leftOut = !!drag && drag.dx < -60 && Math.abs(drag.dx) > Math.abs(drag.dy)
  const into = drag && !leftOut ? intoTarget(drag) : undefined
  const dropCls = (id: string) => {
    if (!drag || drag.id === id) return drag?.id === id ? ' dragging' : ''
    if (leftOut) return ''
    if (into) return into === id ? ' drop-into' : ''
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
              <h2><Icon a={a} /> {tr(a.name)}</h2>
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
          return { key: i.id, start: d.getHours() * 60 + d.getMinutes(), name: tr(actById.get(i.activityId)?.name) }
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
              const { item, start, end, children: kids } = r.slot
              const a = item.activity
              const isNow = now && item.instance.id === now.instance.id
              const cls = `day-row ${item.fixed ? 'fixed' : ''} ${isNow ? 'is-now' : ''} ${PRIO[a.priority].cls}-bar${dropCls(item.instance.id)}`
              if (isNow)
                return (
                  <li key={item.instance.id} className={cls} {...dragProps(item.instance.id)}>
                    <span className="day-time">{fmtMin(start)}<span className="day-end">{fmtMin(end)}</span></span>
                    <div className="now-card">
                      <span className="now-label">{t('Nu')}</span>
                      <span className="now-name"><PrioDot p={a.priority} /> <Icon a={a} /> {tr(a.name)}</span>
                      {renderKids(kids)}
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
                  <div className={`day-group${kids?.length ? ' has-kids' : ''}`}>
                    <button className="day-name" onClick={() => open(item.instance.id)}>
                      <PrioDot p={a.priority} /> <Icon a={a} /> {tr(a.name)}{item.instance.note && <span className="note-mark" title={item.instance.note}> 📝</span>}
                    </button>
                    {renderKids(kids)}
                  </div>
                </li>
              )
            })}
          </ol>
        )
      })()}
      {removed && (
        <div className="toast">
          <span>{t('{name} togs bort.', { name: removed.name })}</span>
          <button onClick={() => undoRemove(removed.id)}>{t('Ångra')}</button>
        </div>
      )}
    </div>
  )
}
