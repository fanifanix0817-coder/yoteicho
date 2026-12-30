/* 予定帳のオフラインキャッシュ（Service Worker）
   build.js がキャッシュ名とプリキャッシュ一覧を差し込んで dist/public/sw.js を生成する。
   ・アプリの静的ファイルはバージョン付きキャッシュで丸ごと保持し、オフラインでも即座に開けるようにする
   ・Gist 同期（api.github.com 等）や GET 以外は一切キャッシュせず素通りさせる */
const CACHE_NAME = __CACHE_NAME__;
const FONT_CACHE = "yoteicho-fonts-v1";
const PRECACHE_URLS = __PRECACHE_URLS__;
const FONT_ORIGINS = new Set(["https://fonts.googleapis.com", "https://fonts.gstatic.com"]);

const scopeUrl = (p) => new URL(p, self.registration.scope).href;

/* Safari 等ではリダイレクト済みレスポンスを SW からナビゲーション応答として返せないため、素のレスポンスへ整える */
async function cleanResponse(res) {
  if (!res.redirected) return res;
  const body = await res.arrayBuffer();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers(res.headers),
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        PRECACHE_URLS.map(async (rel) => {
          const url = scopeUrl(rel);
          const res = await fetch(new Request(url, { cache: "reload" }));
          if (!res.ok) throw new Error("Precache failed: " + rel + " (" + res.status + ")");
          const clean = await cleanResponse(res);
          await cache.put(url, clean.clone());
          if (rel === "index.html") await cache.put(scopeUrl("./"), clean);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("yoteicho-") && k !== CACHE_NAME && k !== FONT_CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  /* Google Fonts（一度オンラインで取得できたらオフラインでも同じ書体を保ち、未取得時はすぐシステムフォントへフォールバック） */
  if (FONT_ORIGINS.has(url.origin)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(FONT_CACHE);
        const hit = await cache.match(req);
        if (hit) {
          if (url.origin === "https://fonts.googleapis.com") {
            event.waitUntil(
              fetch(req)
                .then((res) => (res && (res.ok || res.type === "opaque") ? cache.put(req, res) : null))
                .catch(() => {}),
            );
          }
          return hit;
        }
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === "opaque")) await cache.put(req, res.clone());
          return res;
        } catch (e) {
          return Response.error();
        }
      })(),
    );
    return;
  }

  /* 他オリジン（GitHub API など）やスコープ外・sw.js 自身は素通り */
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.pathname === new URL("sw.js", self.registration.scope).pathname) return;

  /* 画面遷移（ページ本体の読み込み）：キャッシュ済みの index.html を即返す */
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const hit = (await cache.match(scopeUrl("index.html"))) || (await cache.match(scopeUrl("./")));
        if (hit) return hit;
        return fetch(req);
      })(),
    );
    return;
  }

  /* 同一オリジンの静的ファイル（CSS・JS・manifest・アイコン等）：キャッシュ優先 */
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) await cache.put(req, res.clone());
        return res;
      } catch (e) {
        const fb = await cache.match(req, { ignoreSearch: true });
        if (fb) return fb;
        return Response.error();
      }
    })(),
  );
});
