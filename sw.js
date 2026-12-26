const CACHE_NAME = "learning-training-v41";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=41",
  "./app.js?v=41",
  "./typing.js?v=41",
  "./assets/typing-monsters-v2.png",
  "./kanji-data.js?v=41",
  "./handwriting.js?v=41",
  "./handwriting-data.js?v=41",
  "./handwriting-model.js?v=41",
  "./manifest.webmanifest",
  "./icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});
