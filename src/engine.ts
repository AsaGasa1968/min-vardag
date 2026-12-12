import type { Activity, Instance, State } from './types'
import { addDays, diffDays, parseDay, weekday } from './dates'

// Hur långt fram appen planerar: drygt tre månader.
export const HORIZON_DAYS = 100

/** Alla datum då en aktivitet inträffar mellan from och to (inklusive). */
export function occurrences(a: Activity, from: string, to: string): string[] {
  const out: string[] = []
  const r = a.recurrence
  if (r.kind === 'none') {
    if (a.startDate >= from && a.startDate <= to) out.push(a.startDate)
    return out
  }
  if (r.kind === 'monthly') {
    const start = parseDay(a.startDate)
    for (let k = 0; k < 600; k++) {
      const d = new Date(start.getFullYear(), start.getMonth() + k, start.getDate())
      if (d.getDate() !== start.getDate()) continue // t.ex. 31:a i en kort månad
      const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (s > to) break
      if (s >= from) out.push(s)
    }
    return out
  }
  if (r.kind === 'weekdays') {
    let d = a.startDate > from ? a.startDate : from
    while (d <= to) {
      if (r.days.includes(weekday(d))) out.push(d)
      d = addDays(d, 1)
    }
    return out
  }
  const step = r.kind === 'daily' ? 1 : r.kind === 'weekly' ? 7 : r.kind === 'biweekly' ? 14 : Math.max(1, r.days)
  let k = Math.max(0, Math.ceil(diffDays(from, a.startDate) / step))
  for (;;) {
    const d = addDays(a.startDate, k * step)
    if (d > to) break
    if (d >= from) out.push(d)
    k++
  }
  return out
}

function deadlineFor(a: Activity, date: string) {
  if (!a.deadline) return undefined
  const offset = diffDays(a.deadline.date, a.startDate)
  return { date: addDays(date, Math.max(0, offset)), time: a.deadline.time }
}

/**
 * Skapar instanser för de kommande två veckorna.
 * När en återkommande uppgift får en ny dag och den förra inte är gjord
 * blir den förra "missad": det blir helt enkelt en ny tvättdag.
 */
export function generate(state: State, today: string): State {
  const instances = [...state.instances]
  const byId = new Map(instances.map((i) => [i.id, i]))
  const to = addDays(today, HORIZON_DAYS - 1)
  for (const a of state.activities) {
    if (a.paused) continue
    for (const date of occurrences(a, today, to)) {
      const id = `${a.id}:${date}`
      if (byId.has(id)) continue
      const inst: Instance = { id, activityId: a.id, date, deadline: deadlineFor(a, date), status: 'open', moves: 0, doneSteps: [], timers: {} }
      instances.push(inst)
      byId.set(id, inst)
    }
  }
  // Ersätt äldre öppna förekomster när en ny har kommit fram (date <= today).
  const latestArrived = new Map<string, string>()
  for (const i of instances) {
    if (i.date <= today && i.status !== 'removed') {
      const cur = latestArrived.get(i.activityId)
      if (!cur || i.date > cur) latestArrived.set(i.activityId, i.date)
    }
  }
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const result = instances.map((i) => {
    const a = actById.get(i.activityId)
    if (!a || i.status !== 'open') return i
    if (a.recurrence.kind === 'none') return i
    const latest = latestArrived.get(i.activityId)
    if (latest && i.date < latest) return { ...i, status: 'missed' as const }
    return i
  })
  // Den nya förekomsten tar över hur många gånger den gamla flyttats, så att varningen finns kvar.
  const carried = new Map<string, number>()
  for (const i of result) {
    const before = instances.find((x) => x.id === i.id)!
    if (i.status === 'missed' && before.status === 'open') carried.set(i.activityId, Math.max(carried.get(i.activityId) ?? 0, i.moves))
  }
  const withMoves = result.map((i) =>
    i.status === 'open' && carried.has(i.activityId) && i.date === latestArrived.get(i.activityId)
      ? { ...i, moves: Math.max(i.moves, carried.get(i.activityId)!) }
      : i,
  )
  return { ...state, instances: withMoves }
}

/**
 * Körs när en ny dag börjar. Uppgifter som var planerade en tidigare dag
 * och inte blev gjorda räknas som flyttade en gång.
 */
/** Grönt (prioritet 4): görs om det blir av, annars planeras det inte om. */
export const isOptional = (a?: Activity) => !!a && a.priority === 4

export function rollover(state: State, today: string): State {
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  return {
    ...state,
    instances: state.instances.map((i) => {
      if (i.status !== 'open') return i
      const a = actById.get(i.activityId)
      // Inte särskilt viktigt och dagen är förbi: släpps, ingen omplanering och ingen varning.
      if (isOptional(a) && (i.pinnedDay ?? i.date) < today) return { ...i, status: 'missed' as const }
      if (!i.plannedDate || i.plannedDate >= today) return i
      if (a?.priority === 1) return { ...i, status: 'missed' as const }
      // "Inte idag" har redan räknats som en flytt.
      const alreadyCounted = i.notTodayAt === i.plannedDate
      return { ...i, moves: i.moves + (alreadyCounted ? 0 : 1), plannedDate: undefined, pinnedDay: i.pinnedDay && i.pinnedDay < today ? undefined : i.pinnedDay }
    }),
  }
}

export interface PlannedItem {
  instance: Instance
  activity: Activity
  fixed: boolean
  urgent: boolean
}

export interface DayPlan {
  date: string
  items: PlannedItem[]
  minutes: number
}

function isUrgent(i: Instance, day: string): boolean {
  if (i.pinnedDay === day) return true
  return !!i.deadline && i.deadline.date <= addDays(day, 1)
}

/**
 * Planeringsmotorn:
 * 1. Prioritet 1 på sin bestämda dag och tid.
 * 2. Uppgifter med deadline idag eller imorgon (och de man valt att göra idag).
 * 3. Prioritet 2 → 5.
 * 4. Vid samma prioritet: den som väntat längst först.
 * 5. Det som inte får plats flyttas fram.
 */
export function plan(state: State, today: string, days = HORIZON_DAYS, person?: string, nowMin?: number): DayPlan[] {
  const dayStart = toMin(state.settings.dayStart ?? '09:00')
  const dayEnd = toMin(state.settings.dayEnd ?? '21:00')
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  const pool = state.instances.filter((i) => {
    const a = actById.get(i.activityId)
    return i.status === 'open' && a && !a.paused && (!person || a.person === person)
  })
  const assigned = new Set<string>()
  const out: DayPlan[] = []
  for (let n = 0; n < days; n++) {
    const day = addDays(today, n)
    const fixed = pool
      .filter((i) => actById.get(i.activityId)!.priority === 1 && i.date === day)
      .sort((x, y) => (x.time ?? actById.get(x.activityId)!.time ?? '').localeCompare(y.time ?? actById.get(y.activityId)!.time ?? ''))
    // Uppgifterna får plats i den lediga tiden mellan dagens början och slut, runt de fasta aktiviteterna.
    const startMin = n === 0 && nowMin !== undefined ? Math.max(dayStart, nowMin) : dayStart
    let used = 0
    const items: PlannedItem[] = fixed.map((i) => ({ instance: i, activity: actById.get(i.activityId)!, fixed: true, urgent: false }))
    const candidates = pool
      .filter((i) => {
        const a = actById.get(i.activityId)!
        if (a.priority === 1 || assigned.has(i.id)) return false
        const earliest = [i.date, i.notBefore ?? i.date, i.pinnedDay ?? i.date].sort().at(-1)!
        // Grönt planeras bara på sin egen dag.
        if (isOptional(a)) return (i.pinnedDay ?? i.date) === day
        return earliest <= day
      })
      // Samma aktivitet bara en gång per dag: en uppskjuten "Städa köket" slås ihop med dagens.
      // Den nyaste förekomsten behålls, den äldre visas inte längre.
      .filter((i, _, all) => {
        const newer = all.find((x) => x.activityId === i.activityId && x.id !== i.id && x.date > i.date)
        if (newer) { assigned.add(i.id); return false }
        return true
      })
      .sort((x, y) => {
        const ux = isUrgent(x, day), uy = isUrgent(y, day)
        if (ux !== uy) return ux ? -1 : 1
        if (ux && uy) {
          const dx = x.deadline?.date ?? day, dy = y.deadline?.date ?? day
          if (dx !== dy) return dx.localeCompare(dy)
        }
        const px = actById.get(x.activityId)!.priority, py = actById.get(y.activityId)!.priority
        if (px !== py) return px - py
        if (x.date !== y.date) return x.date.localeCompare(y.date) // väntat längst
        if (x.moves !== y.moves) return y.moves - x.moves
        return actById.get(x.activityId)!.name.localeCompare(actById.get(y.activityId)!.name)
      })
    let taken = 0
    for (const i of candidates) {
      const a = actById.get(i.activityId)!
      const urgent = isUrgent(i, day)
      const candidate: PlannedItem = { instance: i, activity: a, fixed: false, urgent }
      const placed = timeline([...items, candidate], startMin).find((x) => x.item === candidate)
      // Ligger den i en annan uppgifts ruta tar den ingen egen tid.
      const fits = !placed || placed.end <= dayEnd
      // Brådskande tas alltid med. Annars i tur och ordning tills dagen är full;
      // en ensam lång uppgift får ändå plats om dagen annars är tom.
      if (urgent || fits || taken === 0) {
        items.push(candidate)
        assigned.add(i.id)
        used += a.minutes
        taken++
      } else {
        break
      }
    }
    out.push({ date: day, items, minutes: used })
  }
  return out
}

/** Sparar vilken dag varje uppgift är planerad på, så att en flytt kan upptäckas imorgon. */
export function withPlannedDates(state: State, plans: DayPlan[]): State {
  const map = new Map<string, string>()
  for (const p of plans) for (const it of p.items) map.set(it.instance.id, p.date)
  return {
    ...state,
    instances: state.instances.map((i) => (i.status === 'open' ? { ...i, plannedDate: map.get(i.id) } : i)),
  }
}

export function refresh(state: State, today: string): State {
  const s = generate(rollover(state, today), today)
  return withPlannedDates(s, plan(s, today))
}

export function needsAttention(state: State): Instance[] {
  const actById = new Map(state.activities.map((a) => [a.id, a]))
  return state.instances.filter((i) => i.status === 'open' && i.moves >= 2 && actById.get(i.activityId)?.priority !== 1 && !isOptional(actById.get(i.activityId)))
}

export interface Slot {
  item: PlannedItem
  start: number // minuter efter midnatt
  end: number
  children?: PlannedItem[] // uppgifter som görs tillsammans med den här (t.ex. handla med Kathrin)
}

/** Klockslaget för en uppgift: det man dragit den till, annars aktivitetens eget. */
export const timeOf = (i: PlannedItem) => i.instance.time ?? i.activity.time

function toMin(t: string) { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const fmtMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/**
 * Lägger ut dagens uppgifter på klockan, som i en almanacka.
 * Prioritet 1 ligger på sin tid; övriga läggs i ordning i luckorna, med 10 minuters paus emellan.
 */
export function timeline(all: PlannedItem[], startMin: number, pause = 10): Slot[] {
  // Uppgifter som lagts i en annan uppgifts ruta tar ingen egen tid.
  const ids = new Set(all.map((i) => i.instance.id))
  const isChild = (i: PlannedItem) => !!i.instance.withId && i.instance.withId !== i.instance.id && ids.has(i.instance.withId)
  const children = all.filter(isChild)
  const items = all.filter((i) => !isChild(i))
  const start0 = Math.ceil(startMin / 5) * 5
  // 1. Prioritet 1 ligger alltid på sin tid.
  const busy: Slot[] = items
    .filter((i) => i.fixed && timeOf(i))
    .map((i) => ({ item: i, start: toMin(timeOf(i)!), end: toMin(timeOf(i)!) + i.activity.minutes }))
  const clashWith = (from: number, len: number) => busy.find((f) => from < f.end + pause && from + len + pause > f.start)
  const firstFree = (from: number, len: number) => {
    let c = from
    for (let guard = 0; guard < 100; guard++) {
      const clash = clashWith(c, len)
      if (!clash) return c
      c = clash.end + pause
    }
    return c
  }
  // 2. Uppgifter med ett önskat klockslag (t.ex. städa köket 19:00) läggs så nära den tiden som möjligt.
  const timed = items.filter((i) => !i.fixed && timeOf(i)).sort((x, y) => toMin(timeOf(x)!) - toMin(timeOf(y)!))
  for (const it of timed) {
    const at = firstFree(Math.max(toMin(timeOf(it)!), start0), it.activity.minutes)
    busy.push({ item: it, start: at, end: at + it.activity.minutes })
  }
  // 3. Övriga uppgifter fyller luckorna i tur och ordning.
  let cursor = start0
  for (const it of items.filter((i) => !i.fixed && !timeOf(i))) {
    cursor = firstFree(cursor, it.activity.minutes)
    busy.push({ item: it, start: cursor, end: cursor + it.activity.minutes })
    cursor += it.activity.minutes + pause
  }
  for (const b of busy) {
    const kids = children.filter((c) => c.instance.withId === b.item.instance.id).sort((x, y) => (x.instance.withOrder ?? 0) - (y.instance.withOrder ?? 0))
    if (kids.length) b.children = kids
  }
  return busy.sort((a, b) => a.start - b.start)
}
