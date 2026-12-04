// Service worker de l'application Acrosport (PWA).
// Le nom du cache inclut un numéro de version à incrémenter à chaque mise à jour
// publiée, pour que les tablettes/téléphones récupèrent automatiquement la nouvelle version.
const CACHE_VERSION = "acrosport-v1";
const APP_SHELL = [
  "./acrosport.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-512-maskable.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Page principale : on va chercher la dernière version sur le réseau si possible
// (pour avoir les dernières données/fonctionnalités), avec repli sur le cache hors-ligne.
// Reste (manifest, icônes) : cache d'abord, réseau en secours.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const isAppPage = req.mode === "navigate" || req.url.includes("acrosport.html");

  if (isAppPage) {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, resp.clone()));
          return resp;
        })
        .catch(() => caches.match(req).then((resp) => resp || caches.match("./acrosport.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});
