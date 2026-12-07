// Översätter det ni själva skrivit (namn, steg, kategorier) när appen visas på ett annat språk.
// Översättningarna hämtas från funktionen "oversatt" hos Google och sparas i telefonen.
import { useEffect, useState } from 'react'
import { lang } from './i18n'
import type { State } from './types'

const KEY = `axel-app-tr-${lang}`
let cache: Record<string, string> = (() => {
  if (lang === 'sv') return {}
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
})()

let overrides: Record<string, string> = {}

/** Visar texten på valt språk: egen rättad översättning först, sedan Googles, annars som den skrevs. */
export function tr(text?: string): string {
  if (!text) return ''
  return overrides[text] ?? cache[text] ?? text
}

/** Googles förslag på ett annat språk (används i formuläret för att rätta översättningar). */
export async function suggest(text: string, to: 'en' | 'de' | 'es'): Promise<string | undefined> {
  try {
    const { callTranslate } = await import('./firebase')
    return (await callTranslate([text], to))[text]
  } catch {
    return undefined
  }
}

function textsOf(state: State): string[] {
  const out = new Set<string>()
  for (const a of state.activities) {
    out.add(a.name)
    out.add(a.category)
    for (const s of a.steps) {
      out.add(s.text)
      if (s.detail) out.add(s.detail)
      if (s.reminderText) out.add(s.reminderText)
    }
  }
  return [...out].filter((t) => t.trim())
}

let running = false
const failedAt = new Map<string, number>()

/** Ser till att allt som visas finns översatt. Ritar om appen när nya översättningar kommit. */
export function useTranslations(state: State, signedIn: boolean) {
  const [, setVersion] = useState(0)
  if (lang !== 'sv') overrides = state.settings.translations?.[lang] ?? {}
  useEffect(() => {
    if (lang === 'sv' || !signedIn || running) return
    const missing = textsOf(state).filter((t) => !(t in cache) && Date.now() - (failedAt.get(t) ?? 0) > 10 * 60_000)
    if (!missing.length) return
    running = true
    ;(async () => {
      try {
        const { callTranslate } = await import('./firebase')
        for (let i = 0; i < missing.length; i += 100) {
          const batch = missing.slice(i, i + 100)
          const result = await callTranslate(batch, lang)
          cache = { ...cache, ...result }
          localStorage.setItem(KEY, JSON.stringify(cache))
          setVersion((v) => v + 1)
        }
      } catch {
        // Översättningen är inte igång (t.ex. innan Blaze-planen). Då visas texten på svenska.
        for (const t of missing) failedAt.set(t, Date.now())
      } finally {
        running = false
      }
    })()
  }, [state, signedIn])
}
