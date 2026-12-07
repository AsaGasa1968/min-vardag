// Webbpush: påminnelser och larm som kommer även när appen är stängd.
// Själva utskicket görs av funktionen "skickaLarm" hos Google varje minut.
const FLAG = 'axel-app-push'
const SYNC = 'axel-app-push-sync'

function keyBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const pushWanted = () => localStorage.getItem(FLAG) !== 'off'
export const pushOn = () => pushSupported() && Notification.permission === 'granted' && localStorage.getItem(FLAG) === 'on'

/** Slår på påminnelser på den här telefonen. Måste anropas efter ett tryck (för tillståndsfrågan). */
export async function enablePush(): Promise<boolean> {
  if (!pushSupported()) return false
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return false
  try {
    const { callPush } = await import('./firebase')
    const reg = await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      const { publicKey } = (await callPush({ op: 'nyckel' })) as { publicKey: string }
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
    }
    await callPush({ op: 'prenumerera', sub: sub.toJSON() })
    localStorage.setItem(FLAG, 'on')
    return true
  } catch {
    return false
  }
}

export async function disablePush() {
  localStorage.setItem(FLAG, 'off')
  try {
    const { callPush } = await import('./firebase')
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub) {
      await callPush({ op: 'avprenumerera', sub: sub.toJSON() })
      await sub.unsubscribe()
    }
  } catch { /* */ }
}

/** Ser till att prenumerationen finns kvar (t.ex. efter att telefonen förnyat den). */
export async function refreshPush() {
  if (pushSupported() && Notification.permission === 'granted' && pushWanted()) await enablePush()
}

export interface Larm { id: string; at: number; title: string; body: string; url: string; alarm?: boolean }

/** Skickar listan med kommande larm till Google, bara när den har ändrats. */
export async function syncAlarms(list: Larm[]) {
  const sig = JSON.stringify(list.map((l) => [l.id, l.at, l.title, l.body, l.alarm ? 1 : 0]).sort())
  if (localStorage.getItem(SYNC) === sig) return
  try {
    const { callPush } = await import('./firebase')
    await callPush({ op: 'synka', larm: list })
    localStorage.setItem(SYNC, sig)
  } catch { /* försöker igen nästa gång */ }
}
