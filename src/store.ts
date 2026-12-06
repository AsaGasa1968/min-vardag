import { useCallback, useEffect, useState } from 'react'
import type { State } from './types'
import { refresh } from './engine'
import { toDay } from './dates'
import { seedState } from './seed'

// Version 1 sparar i telefonen. Nästa steg byter detta mot Firebase,
// så att Axels och Åsas telefoner delar samma information.
const KEY = 'axel-app-state-v1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as State
  } catch {
    /* börja om */
  }
  return seedState()
}

export function useStore() {
  const [today, setToday] = useState(() => toDay(new Date()))
  const [state, setState] = useState<State>(() => refresh(load(), toDay(new Date())))

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  // Ny dag medan appen är öppen: planera om.
  useEffect(() => {
    const t = setInterval(() => {
      const d = toDay(new Date())
      if (d !== today) {
        setToday(d)
        setState((s) => refresh(s, d))
      }
    }, 60_000)
    return () => clearInterval(t)
  }, [today])

  const update = useCallback(
    (fn: (s: State) => State) => setState((s) => refresh(fn(s), toDay(new Date()))),
    [],
  )
  return { state, today, update }
}
