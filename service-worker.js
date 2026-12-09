// Service worker de l'application Acrosport (PWA hors connexion).
// Incrémenter CACHE_VERSION à chaque modification de ce fichier ou du shell
// pour forcer la mise à jour du cache sur les appareils déjà installés.
const CACHE_VERSION = "acrosport-v10";
const START_URL = "./acrosport.html";
const APP_SHELL = [
  "./acrosport.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-512-maskable.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      // Chaque ressource est mise en cache séparément : l'échec d'une seule
      // (ex. réseau instable) ne doit pas empêcher l'installation du reste du shell.
      Promise.all(
        APP_SHELL.map((url) =>
          fetch(url).then((resp) => {
            if (resp && resp.ok) return cache.put(url, resp);
          }).catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('acrosport-') && k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  // Ne jamais intercepter les requêtes vers une autre origine (ex. synchronisation
  // Google Apps Script / Carnet de bord) : on laisse le navigateur les gérer normalement.
  if (new URL(req.url).origin !== self.location.origin) return;

  const isNavigation = req.mode === "navigate";

  // Stale-while-revalidate : on répond immédiatement avec le cache si disponible
  // (affichage instantané, fonctionne hors connexion), tout en rafraîchissant le
  // cache en arrière-plan dès que le réseau est disponible.
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((resp) => {
            if (resp && resp.ok) cache.put(req, resp.clone());
            return resp;
          })
          .catch(() => null);

        if (cached) {
          network; // rafraîchit sans bloquer la réponse
          return cached;
        }

        return network.then((resp) => {
          if (resp) return resp;
          // Hors connexion et rien en cache pour cette ressource précise :
          // pour une navigation, on retombe sur la page principale déjà en cache.
          if (isNavigation) return cache.match(START_URL);
          return Response.error();
        });
      })
    )
  );
});
