/* ==========================================
   MAX BUBBLE STICK
   Dealer Price Manager V4
   Service Worker
========================================== */

const CACHE_NAME = "dealer-price-manager-v4";

const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./config.js",
    "./manifest.json"
];

/* ------------------------------
   INSTALL
------------------------------- */

self.addEventListener("install", event => {

    event.waitUntil(

        caches.open(CACHE_NAME)

        .then(cache => {

            return cache.addAll(FILES_TO_CACHE);

        })

    );

    self.skipWaiting();

});

/* ------------------------------
   ACTIVATE
------------------------------- */

self.addEventListener("activate", event => {

    event.waitUntil(

        caches.keys()

        .then(keys => {

            return Promise.all(

                keys.map(key => {

                    if (key !== CACHE_NAME) {

                        return caches.delete(key);

                    }

                })

            );

        })

    );

    self.clients.claim();

});

/* ------------------------------
   FETCH
------------------------------- */

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    event.respondWith(

        caches.match(event.request)

        .then(response => {

            if (response) {

                return response;

            }

            return fetch(event.request)

            .then(networkResponse => {

                if (

                    networkResponse &&

                    networkResponse.status === 200

                ) {

                    const clone = networkResponse.clone();

                    caches.open(CACHE_NAME)

                    .then(cache => {

                        cache.put(event.request, clone);

                    });

                }

                return networkResponse;

            });

        })

        .catch(() => {

            return caches.match("./index.html");

        })

    );

});
