/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'
declare const self: ServiceWorkerGlobalScope

// Nya versioner tar över direkt, så att man inte behöver stänga appen.
self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// Tryck på en påminnelse öppnar rätt aktivitet.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data?.url as string) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          ;(c as WindowClient).navigate(new URL(url, self.location.origin).href)
          return (c as WindowClient).focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})

// Påminnelse eller larm från Google när appen är stängd.
self.addEventListener('push', (event) => {
  let d: { title?: string; body?: string; url?: string; alarm?: boolean; tag?: string } = {}
  try { d = event.data?.json() ?? {} } catch { /* */ }
  const opts: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: d.body,
    data: { url: d.url || '/' },
    tag: d.tag || d.url,
    icon: '/icon-192.png',
    requireInteraction: !!d.alarm,
    renotify: true,
    vibrate: d.alarm ? [1000, 400, 1000, 400, 1000, 400, 1000, 400, 1000] : [300, 150, 300],
  }
  event.waitUntil(self.registration.showNotification(d.alarm ? `⏰ ${d.title ?? ''}` : d.title ?? '', opts))
})
