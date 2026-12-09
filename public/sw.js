const CACHE_NAME = "indomilk-app-v1";

// Install
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

// Activate
self.addEventListener("activate", (event) => {
  event.waitUntil(
    self.clients.claim()
  );
});

// Network handling
self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Hanya halaman navigasi, bukan API atau upload
  if (
    request.method !== "GET" ||
    request.mode !== "navigate"
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, copy);
          });
        }

        return response;
      })
      .catch(async () => {
        return (
          await caches.match(request) ||
          await caches.match("/")
        );
      })
  );
});
