const CACHE_NAME = "opennow-shell-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.filter((name) => name.startsWith("opennow-shell-") && name !== CACHE_NAME).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Do not store API or authentication responses in the offline cache.
  const privatePrefixes = ["/api", "/auth", "/oauth", "/health"];
  if (privatePrefixes.some((prefix) => url.pathname === prefix || url.pathname.startsWith(prefix + "/"))) return;
  const isNavigation = request.mode === "navigate";
  const isBuiltAsset = url.pathname.startsWith("/assets/");
  if (!isNavigation && !isBuiltAsset) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;
      if (isNavigation) {
        const cachedShell = await caches.match("/");
        if (cachedShell) return cachedShell;
      }
      return new Response("OpenNOW is offline.", { status: 503, statusText: "Service Unavailable", headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
  })());
});
