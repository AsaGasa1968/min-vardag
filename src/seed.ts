import type { Activity, State } from './types'
import { addDays, toDay, weekday } from './dates'

const id = () => Math.random().toString(36).slice(2, 10)

/** Exempel att börja med. Åsa ändrar eller tar bort dem i sin del av appen. */
export function seedState(): State {
  const today = toDay(new Date())
  const nextWeekday = (w: number) => addDays(today, (w - weekday(today) + 7) % 7)
  const acts: Activity[] = [
    {
      id: id(), name: 'Löparkurs', category: 'Fritid', person: 'Axel', priority: 1, minutes: 90,
      startDate: nextWeekday(0), time: '18:00', recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Packa träningskläder och vattenflaska' },
        { id: id(), text: 'Gå hemifrån i god tid' },
      ],
    },
    {
      id: id(), name: 'Kör', category: 'Fritid', person: 'Axel', priority: 1, minutes: 120,
      startDate: nextWeekday(2), time: '18:30', recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Ta med noterna' },
      ],
    },
    {
      id: id(), name: 'Tvätta', category: 'Hem', person: 'Axel', priority: 2, minutes: 20,
      startDate: nextWeekday(3), recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Sortera tvätten', detail: 'Ljust för sig och mörkt för sig.' },
        { id: id(), text: 'Starta maskinen', detail: '40 grader för det mesta.', waitMinutes: 120 },
        { id: id(), text: 'Ta ut tvätten och häng den' },
      ],
    },
    {
      id: id(), name: 'Städa köket', category: 'Hem', person: 'Axel', priority: 3, minutes: 30,
      startDate: today, recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Plocka undan saker från köksbordet' },
        { id: id(), text: 'Lägg disken i diskmaskinen' },
        { id: id(), text: 'Torka köksbordet, spisen och diskbänken', detail: 'Ta fram trasan från skåpet under diskbänken. Blöt den med varmt vatten.' },
        { id: id(), text: 'Töm soporna' },
      ],
    },
    {
      id: id(), name: 'Handla', category: 'Ärenden', person: 'Axel', priority: 2, minutes: 45,
      startDate: today, recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Kolla vad som finns i kylen' },
        { id: id(), text: 'Skriv inköpslista' },
        { id: id(), text: 'Handla och packa upp hemma' },
      ],
    },
    {
      id: id(), name: 'Dammsuga', category: 'Hem', person: 'Axel', priority: 4, minutes: 30,
      startDate: today, recurrence: { kind: 'weekly' }, steps: [
        { id: id(), text: 'Plocka upp saker från golvet' },
        { id: id(), text: 'Dammsug alla rum' },
        { id: id(), text: 'Töm dammsugaren om den är full' },
      ],
    },
  ]
  return {
    activities: acts,
    instances: [],
    settings: {
      dailyMinutes: 90,
      categories: ['Hem', 'Mat', 'Personligt', 'Arbete', 'Fritid', 'Ärenden'],
      people: ['Axel', 'Åsa'],
    },
  }
}

export const newId = id
