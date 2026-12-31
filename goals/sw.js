const CACHE_NAME = "goals-2027-pwa-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./data.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function dataUrl() {
  return new URL("./data.json", self.location.href).href;
}

function isDataRequest(url) {
  try {
    return url.origin === self.location.origin && url.pathname === new URL(dataUrl()).pathname;
  } catch {
    return false;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // data.json: 항상 네트워크 우선 + 캐시 무시. 오프라인 실패 시에만 캐시로 fallback.
  if (isDataRequest(url)) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            const canonical = new Request(dataUrl());
            caches.open(CACHE_NAME).then((cache) => cache.put(canonical, copy));
          }
          return response;
        })
        .catch(() => caches.match(dataUrl()).then((cached) => {
          if (cached) return cached;
          return new Response(JSON.stringify({ error: "offline" }), {
            status: 504,
            statusText: "Offline",
            headers: { "Content-Type": "application/json; charset=utf-8" }
          });
        }))
    );
    return;
  }

  // 정적 파일: 기존처럼 캐시 우선.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("", { status: 504, statusText: "Offline" });
        });
    })
  );
});
