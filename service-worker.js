/* ==========================================
   MAX BUBBLE STICK
   Dealer Price Manager V4 - OFFLINE
========================================== */

const CACHE_NAME = "dealer-price-manager-v4-offline-1";

const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./config.js",
    "./manifest.json",
    "./logo.png",
    "./assets/logo.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.map(key => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    // The live Google Apps Script database is handled by script.js.
    // We do not replace it with a stale service-worker response.
    if (url.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        caches.match(event.request).then(cached => {

            if (cached) {
                return cached;
            }

            return fetch(event.request)
                .then(networkResponse => {

                    if (
                        networkResponse &&
                        networkResponse.status === 200
                    ) {

                        const clone =
                            networkResponse.clone();

                        caches.open(CACHE_NAME)
                            .then(cache =>
                                cache.put(
                                    event.request,
                                    clone
                                )
                            );

                    }

                    return networkResponse;

                })
                .catch(() =>
                    caches.match("./index.html")
                );

        })
    );

});
