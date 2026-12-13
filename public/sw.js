// Makes the app open instantly, even on a slow connection. Scores always come
// from the network (/api is never cached) so phones can't show stale results.
const CACHE = "gs-v2";
const PAGES = ["/", "/solo", "/leaderboard"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PAGES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function fill(req, res) {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // Sent here when a sign-in gate wants a fresh login: must reach the network.
  if (url.searchParams.has("signin")) return;

  // Build assets are content-hashed, so cache-first is safe.
  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico)$/.test(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => fill(req, res))));
    return;
  }

  // Pages: show the cached shell at once and refresh it in the background, so
  // a deploy lands on the next open. The shell holds no scores.
  if (req.mode === "navigate") {
    event.respondWith(
      caches.match(req).then((hit) => {
        const fresh = fetch(req)
          .then((res) => fill(req, res))
          .catch(() => hit || caches.match("/"));
        return hit || fresh;
      }),
    );
  }
});
