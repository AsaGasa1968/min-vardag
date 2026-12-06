import { useState } from 'react'
import type { User } from 'firebase/auth'
import { login, logout } from '../firebase'
import type { SyncStatus } from '../store'

export function Login({ status, user }: { status: SyncStatus; user: User | null }) {
  const [err, setErr] = useState('')
  if (status === 'loading') return <div className="screen"><p className="muted">Laddar…</p></div>
  if (status === 'denied')
    return (
      <div className="screen">
        <h1>Min vardag</h1>
        <p>Kontot {user?.email} har inte tillgång till appen.</p>
        <button className="btn big full" onClick={() => logout()}>Logga in med ett annat konto</button>
      </div>
    )
  return (
    <div className="screen">
      <h1>Min vardag</h1>
      <p>Logga in med ditt Google-konto för att se dagens planering.</p>
      {err && <p className="error">{err}</p>}
      <button className="btn big full go" onClick={() => login().catch((e) => setErr(`Inloggningen misslyckades (${e.code ?? e.message}).`))}>Logga in med Google</button>
    </div>
  )
}
