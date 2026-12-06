export function toDay(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: string, n: number): string {
  const d = parseDay(s)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 86400000)
}

/** 0 = måndag … 6 = söndag */
export function weekday(s: string): number {
  return (parseDay(s).getDay() + 6) % 7
}

export function startOfWeek(s: string): string {
  return addDays(s, -weekday(s))
}

const DAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag']
const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']

export const DAY_NAMES = DAYS

export function dayName(s: string): string {
  return DAYS[weekday(s)]
}

export function longDate(s: string): string {
  const d = parseDay(s)
  const name = dayName(s)
  return `${name[0].toUpperCase()}${name.slice(1)} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function relativeDay(s: string, today: string): string {
  const n = diffDays(s, today)
  if (n === 0) return 'idag'
  if (n === 1) return 'imorgon'
  if (n === -1) return 'igår'
  if (n > 1 && n < 7) return dayName(s)
  return longDate(s).toLowerCase()
}
