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
