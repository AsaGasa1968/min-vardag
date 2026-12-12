import { describe, expect, it } from 'vitest'
import type { Activity, State } from './types'
import { generate, needsAttention, plan, refresh } from './engine'

const base = (over: Partial<Activity>): Activity => ({
  id: over.name!, name: over.name!, category: 'Hem', person: 'Axel', priority: 3, minutes: 30,
  startDate: '2026-12-09', recurrence: { kind: 'none' }, steps: [], ...over,
})
// dayEnd styr hur mycket som får plats: uppgifterna läggs från 09:00 med 10 minuters paus.
const state = (activities: Activity[], dayEnd = '21:00'): State => ({
  activities, instances: [], settings: { dayStart: '09:00', dayEnd, categories: [], people: ['Axel'] },
})
const names = (s: State, day: string) => plan(s, day, 3)[0].items.map((i) => i.activity.name)

describe('planeringsmotorn', () => {
  it('samma prioritet: den som väntat längst kommer först', () => {
    // Onsdag: Handla och Tvätta (2), Dammsuga (4). Bara Handla hinns.
    let s = generate(state([
      base({ name: 'Handla', priority: 2 }),
      base({ name: 'Tvätta', priority: 2, minutes: 15 }),
      base({ name: 'Dammsuga', priority: 4 }),
      base({ name: 'Diska', priority: 2, startDate: '2026-12-10' }),
    ], '09:55'), '2026-12-09')
    expect(names(s, '2026-12-09')).toEqual(['Handla', 'Tvätta'])
    s = refresh(s, '2026-12-09')
    s.instances = s.instances.map((i) => (i.activityId === 'Handla' ? { ...i, status: 'done' } : i))
    s = refresh(s, '2026-12-10')
    expect(names(s, '2026-12-10')[0]).toBe('Tvätta')
    expect(s.instances.find((i) => i.activityId === 'Tvätta')!.moves).toBe(1)
  })

  it('prioritet 1 ligger fast och resten flyttas', () => {
    const s = generate(state([
      base({ name: 'Tandläkare', priority: 1, time: '14:00', minutes: 60 }),
      base({ name: 'Handla', priority: 2 }),
      base({ name: 'Dammtorka', priority: 5, minutes: 20 }),
    ], '09:45'), '2026-12-09')
    const p = plan(s, '2026-12-09', 2)
    expect(p[0].items.map((i) => i.activity.name)).toEqual(['Tandläkare', 'Handla'])
    expect(p[1].items.map((i) => i.activity.name)).toEqual(['Dammtorka'])
  })

  it('deadline imorgon går före högre prioritet', () => {
    const s = generate(state([
      base({ name: 'Handla', priority: 2 }),
      base({ name: 'Arbetskläder', priority: 4, deadline: { date: '2026-12-10' } }),
    ], '09:30'), '2026-12-09')
    expect(names(s, '2026-12-09')).toEqual(['Arbetskläder'])
  })

  it('flyttad två gånger ger en varning', () => {
    let s = generate(state([base({ name: 'Städa köket' })]), '2026-12-09')
    s = refresh(s, '2026-12-09')
    s = refresh(s, '2026-12-10')
    s = refresh(s, '2026-12-11')
    expect(needsAttention(s).length).toBe(1)
  })

  it('missad vecka blir en ny tvättdag', () => {
    let s = generate(state([base({ name: 'Tvätta', priority: 2, recurrence: { kind: 'weekly' }, startDate: '2026-12-03' })]), '2026-12-03')
    s = refresh(s, '2026-12-03')
    s = refresh(s, '2026-12-10')
    const open = s.instances.filter((i) => i.status === 'open' && i.date <= '2026-12-10')
    expect(open.map((i) => i.date)).toEqual(['2026-12-10'])
    expect(s.instances.find((i) => i.date === '2026-12-03')!.status).toBe('missed')
  })

  it('återkommande vissa veckodagar', () => {
    const s = generate(state([base({ name: 'Kör', priority: 1, time: '18:30', recurrence: { kind: 'weekdays', days: [2] }, startDate: '2026-12-01' })]), '2026-12-07')
    expect(s.instances.map((i) => i.date).slice(0, 2)).toEqual(['2026-12-09', '2026-12-16'])
    expect(s.instances.at(-1)!.date).toBe('2027-03-10') // drygt tre månader fram
  })
})

import { timeline } from './engine'
describe('dagsplanering med tider', () => {
  it('lägger uppgifter runt en fast tid', () => {
    const s = generate(state([
      base({ name: 'Tandläkare', priority: 1, time: '10:00', minutes: 60 }),
      base({ name: 'Handla', priority: 2, minutes: 45 }),
      base({ name: 'Städa', priority: 3, minutes: 30 }),
    ], '21:00'), '2026-12-09')
    const t = timeline(plan(s, '2026-12-09', 1)[0].items, 9 * 60)
    expect(t.map((x) => [x.item.activity.name, x.start])).toEqual([
      ['Handla', 540], ['Tandläkare', 600], ['Städa', 670],
    ])
  })
})

describe('önskat klockslag', () => {
  it('lägger städa köket på kvällen när det har en tid', () => {
    const s = generate(state([
      base({ name: 'Laga middag', priority: 2, time: '17:00', minutes: 60 }),
      base({ name: 'Städa köket', priority: 3, time: '18:00', minutes: 30 }),
      base({ name: 'Dammsuga', priority: 4, minutes: 30 }),
    ]), '2026-12-09')
    const t = timeline(plan(s, '2026-12-09', 1)[0].items, 9 * 60)
    expect(t.map((x) => [x.item.activity.name, x.start])).toEqual([
      ['Dammsuga', 540], ['Laga middag', 1020], ['Städa köket', 1090],
    ])
  })
})

describe('samma aktivitet två gånger', () => {
  it('en uppskjuten städa köket slås ihop med nästa dags', () => {
    let s = generate(state([base({ name: 'Städa köket', recurrence: { kind: 'daily' }, startDate: '2026-12-09' })]), '2026-12-09')
    s = refresh(s, '2026-12-09')
    // "Inte idag" på onsdagens
    s.instances = s.instances.map((i) => (i.date === '2026-12-09' ? { ...i, moves: 1, notBefore: '2026-12-10', notTodayAt: '2026-12-09' } : i))
    const p = plan(s, '2026-12-09', 3)
    expect(p[1].items.map((i) => i.activity.name)).toEqual(['Städa köket'])
    expect(p[2].items.map((i) => i.activity.name)).toEqual(['Städa köket'])
    // Nästa dag: den gamla blir ersatt, men flytten räknas med.
    s = refresh(s, '2026-12-10')
    const open = s.instances.filter((i) => i.status === 'open' && i.date <= '2026-12-10')
    expect(open.length).toBe(1)
    expect(open[0].moves).toBeGreaterThanOrEqual(1)
  })
})

describe('dra en uppgift till en ny tid', () => {
  it('flyttar både vanliga uppgifter och prioritet 1 just den dagen', () => {
    let s = generate(state([
      base({ name: 'Löpning', priority: 1, time: '18:00', minutes: 60 }),
      base({ name: 'Dammsuga', priority: 4, minutes: 30 }),
    ]), '2026-12-09')
    s.instances = s.instances.map((i) => (i.activityId === s.activities[0].id ? { ...i, time: '10:00' } : { ...i, time: '12:00', pinnedDay: '2026-12-09' }))
    const t = timeline(plan(s, '2026-12-09', 1)[0].items, 9 * 60)
    expect(t.map((x) => [x.item.activity.name, x.start])).toEqual([['Löpning', 600], ['Dammsuga', 720]])
  })
})

import { guessIcon } from './icons'
describe('symboler', () => {
  it('gissar en passande symbol utifrån namnet', () => {
    expect(['Löparkurs', 'Kör', 'Tvätta', 'Städa köket', 'Handla', 'Dammsuga', 'Dammtorka', 'SBH', 'Laga middag', 'Städa badrum', 'Rengöra rakapparaten'].map((n) => guessIcon(n)))
      .toEqual(['🏃', '🎤', '🧺', '🧽', '🛒', '🧹', '🪶', '🏫', '🍳', '🛁', '🪒'])
  })
})

describe('tillsammans med', () => {
  it('en uppgift i en annan uppgifts ruta tar ingen egen tid', () => {
    let s = generate(state([
      base({ name: 'Kathrin', priority: 1, time: '10:00', minutes: 60 }),
      base({ name: 'Handla', priority: 3, minutes: 45 }),
    ]), '2026-12-09')
    const kat = s.instances.find((i) => i.activityId === s.activities[0].id)!
    s = { ...s, instances: s.instances.map((i) => (i.id === kat.id ? i : { ...i, withId: kat.id, pinnedDay: '2026-12-09' })) }
    const t = timeline(plan(s, '2026-12-09', 1)[0].items, 9 * 60)
    expect(t.map((x) => [x.item.activity.name, x.start, x.children?.map((c) => c.activity.name)])).toEqual([['Kathrin', 600, ['Handla']]])
  })
})

describe('grönt behöver inte planeras om', () => {
  it('en grön uppgift som inte blev gjord släpps i stället för att flyttas', () => {
    let s = generate(state([
      base({ name: 'Spela piano', priority: 4, recurrence: { kind: 'none' }, startDate: '2026-12-09' }),
      base({ name: 'Handla', priority: 2, recurrence: { kind: 'none' }, startDate: '2026-12-09' }),
    ]), '2026-12-09')
    s = refresh(s, '2026-12-09')
    s = refresh(s, '2026-12-10')
    const names = plan(s, '2026-12-10', 3).flatMap((d) => d.items.map((i) => i.activity.name))
    expect(names).toEqual(['Handla'])
    expect(s.instances.find((i) => i.activityId === s.activities[0].id)!.status).toBe('missed')
    expect(needsAttention(s)).toEqual([])
  })
})
