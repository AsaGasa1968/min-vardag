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

import { lang, locale, t } from './i18n'

const SV_DAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag']
const SV_MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
// 2024-01-01 var en måndag
const DAYS = lang === 'sv' ? SV_DAYS
  : SV_DAYS.map((_, i) => new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2024, 0, 1 + i)))
const MONTHS = lang === 'sv' ? SV_MONTHS
  : SV_MONTHS.map((_, i) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2024, i, 1)))

export const DAY_NAMES = DAYS

export function dayName(s: string): string {
  return DAYS[weekday(s)]
}

export function longDate(s: string): string {
  const d = parseDay(s)
  const name = dayName(s)
  const n = `${name[0].toUpperCase()}${name.slice(1)}`
  if (lang === 'en') return `${n} ${d.getDate()} ${MONTHS[d.getMonth()]}`
  if (lang === 'de') return `${n}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`
  if (lang === 'es') return `${n} ${d.getDate()} de ${MONTHS[d.getMonth()]}`
  return `${n} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function relativeDay(s: string, today: string): string {
  const n = diffDays(s, today)
  if (n === 0) return t('idag')
  if (n === 1) return t('imorgon')
  if (n === -1) return t('igår')
  if (n > 1 && n < 7) return lang === 'en' || lang === 'de' ? cap(dayName(s)) : dayName(s)
  return lang === 'en' || lang === 'de' ? longDate(s) : longDate(s).toLowerCase()
}

function cap(x: string) {
  return x[0].toUpperCase() + x.slice(1)
}
