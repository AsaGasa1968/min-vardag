import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import type { State } from './types'
import { refresh } from './engine'
import { addDays, toDay } from './dates'
import { migrate, seedState } from './seed'
import { saveState, watchState, watchUser } from './firebase'

const CACHE = 'axel-app-state-v1'

function cached(): State | null {
  try {
    const raw = localStorage.getItem(CACHE)
    return raw ? (JSON.parse(raw) as State) : null
  } catch {
    return null
  }
}

/** Tar bort gamla avklarade uppgifter så att dokumentet inte växer för evigt. */
function prune(s: State, today: string): State {
  const limit = addDays(today, -60)
  return { ...s, instances: s.instances.filter((i) => i.status === 'open' || i.date >= limit) }
}

// Bara för skärmbilder och tester: VITE_DEMO=1 kör utan inloggning, med data i telefonen.
const DEMO = import.meta.env.VITE_DEMO === '1'

export type SyncStatus = 'loading' | 'signed-out' | 'ready' | 'denied' | 'error'

export function useStore() {
  const [today, setToday] = useState(() => toDay(new Date()))
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<SyncStatus>(DEMO ? 'ready' : 'loading')
  const [state, setState] = useState<State>(() => refresh(migrate(cached() ?? seedState()).state, toDay(new Date())))
  const fromServer = useRef(false)
  const loaded = useRef(false)

  useEffect(() => (DEMO ? undefined : watchUser((u) => { setUser(u); if (!u) setStatus('signed-out') })), [])

  useEffect(() => {
    if (!user) return
    loaded.current = false
    setStatus('loading')
    return watchState(
      (remote) => {
        const d = toDay(new Date())
        if (remote) {
          const m = migrate(remote)
          if (m.changed) {
            saveState(refresh(m.state, d)) // sparas, och kommer tillbaka hit som en uppdatering
          } else {
            fromServer.current = true
            setState(refresh(remote, d))
          }
        } else {
          // Första gången: lägg upp det som finns i telefonen (eller exemplen).
          saveState(refresh(migrate(cached() ?? seedState()).state, d))
        }
        loaded.current = true
        setStatus('ready')
      },
      (e) => setStatus((e as { code?: string }).code === 'permission-denied' ? 'denied' : 'error'),
    )
  }, [user])

  // Spara: i telefonen direkt, i Firebase strax efter en ändring.
  useEffect(() => {
    localStorage.setItem(CACHE, JSON.stringify(state))
    if (fromServer.current) { fromServer.current = false; return }
    if (!user || !loaded.current) return
    const t = setTimeout(() => saveState(prune(state, toDay(new Date()))).catch(() => setStatus('error')), 400)
    return () => clearTimeout(t)
  }, [state, user])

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
  return { state, today, update, user, status }
}
