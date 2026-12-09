/*
 * Offline support. Every request for one of the app's own files goes to the network first, so the app
 * is always the latest version when online, and a copy is kept. With no network, the kept copy is used,
 * so the installed app still opens. Reminders themselves live in the browser's storage, not here.
 */

const CACHE_NAME = "reminder-calendar-v1";

self.addEventListener("install", () => {
  // Take over right away instead of waiting for every open tab to close.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Remove copies kept by older versions of this file.
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Only the app's own files; fonts and other sites are left to the browser.
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached !== undefined) return cached;
        // Opening the app offline at any address shows the app's page, in the folder this file is in.
        if (request.mode === "navigate") {
          const page = await caches.match(new URL("./", self.location.href).href);
          if (page !== undefined) return page;
        }
        return Response.error();
      }),
  );
});
