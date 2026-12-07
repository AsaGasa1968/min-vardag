import { t } from '../i18n'
import { useState } from 'react'
import type { User } from 'firebase/auth'
import { login, logout } from '../firebase'
import type { SyncStatus } from '../store'
import { LangSwitch } from './common'

export function Login({ status, user }: { status: SyncStatus; user: User | null }) {
  const [err, setErr] = useState('')
  if (status === 'loading') return <div className="screen"><p className="muted">{t('Laddar…')}</p></div>
  if (status === 'denied')
    return (
      <div className="screen">
        <div className="row space"><h1>Min vardag</h1><LangSwitch /></div>
        <p>{t('Kontot {email} har inte tillgång till appen.', { email: user?.email ?? '' })}</p>
        <button className="btn big full" onClick={() => logout()}>{t('Logga in med ett annat konto')}</button>
      </div>
    )
  return (
    <div className="screen">
      <div className="row space"><h1>Min vardag</h1><LangSwitch /></div>
      <p>{t('Logga in med ditt Google-konto för att se dagens planering.')}</p>
      {err && <p className="error">{err}</p>}
      <button className="btn big full go" onClick={() => login().catch((e) => setErr(t('Inloggningen misslyckades ({code}).', { code: e.code ?? e.message })))}>{t('Logga in med Google')}</button>
    </div>
  )
}
