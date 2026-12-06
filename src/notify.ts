// Påminnelser. I version 1 kommer de när appen är öppen eller nyss använd.
// Med Firebase (nästa steg) skickas de till telefonen även när appen är stängd.
const scheduled = new Map<string, number>()

export async function askPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

async function show(title: string, body: string, url: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) reg.showNotification(title, { body, data: { url }, tag: url, icon: '/icon-192.png' })
  else new Notification(title, { body })
}

export function schedule(key: string, at: Date, title: string, body: string, url: string) {
  const ms = at.getTime() - Date.now()
  if (ms < -60_000 || ms > 24 * 3600_000) return
  if (scheduled.has(key)) return
  const t = window.setTimeout(() => { scheduled.delete(key); show(title, body, url) }, Math.max(0, ms))
  scheduled.set(key, t)
}

export function cancel(key: string) {
  const t = scheduled.get(key)
  if (t) { clearTimeout(t); scheduled.delete(key) }
}
