const cacheName = "finance-pwa-HASH";
const files = [
  "./",
  "index.html",
  "app.js",
  "core.js",
  "finance.js",
  "db.js",
  "style.css",
  "manifest.webmanifest",
  "icon.svg",
  "import.js",
  "preview.js",
  "vendor/pdf.min.mjs",
  "vendor/pdf.worker.min.mjs",
  "vendor/exceljs.min.js",
];
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(files.map(path => new Request(path, { cache: "reload" })))));
self.onmessage = (e) => {
  if (e.data?.type === "SKIP_WAITING") e.waitUntil(self.skipWaiting());
};
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (let k of await caches.keys())
        if (k.startsWith("finance-pwa-") && k !== cacheName)
          await caches.delete(k);
      await clients.claim();
    })(),
  );
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (c) =>
            (await c.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
};
