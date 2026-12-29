// 離線支援。換掉同名圖片時，把 VERSION 加 1，手機才會重新下載。
const PREFIX = "bali-2026-";
const VERSION = "v1";
const CACHE = PREFIX + VERSION;
const SHELL = ["./", "css/style.css", "vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.js", "js/app.js", "js/calc.js", "js/home-view.js", "js/list.js", "js/logic.js", "js/map.js", "js/nearby-view.js", "js/pocket-view.js", "js/products-view.js", "js/rate-view.js", "js/share.js", "js/trip.js", "data/products.json", "data/stores.json", "data/places.json"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" })));
    const { products } = await (await cache.match("data/products.json")).json();
    await Promise.allSettled(products.map((p) => cache.add(p.image))); // 少一張圖不影響離線使用
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // 同網址下還有別的網站，只清自己的舊快取
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// 不讓瀏覽器自己再留一份，避免更新後新舊檔案混用
function noStore(res) {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

let slowUntil = 0; // 訊號差時只等一次，接下來半分鐘直接用存好的版本

// 先用了舊資料，新的晚到而且內容不同時，通知畫面換掉
async function tellIfNew(fresh, saved) {
  const res = await fresh;
  if (!res.ok || (await res.text()) === (await saved.text())) return;
  for (const page of await self.clients.matchAll({ type: "window" })) page.postMessage("new-data");
}

async function networkFirst(e) {
  const { request } = e;
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  const fresh = fetch(request.url, { cache: "no-cache" }).then(async (res) => {
    if (res.ok) await cache.put(request.url.split(/[?#]/)[0], res.clone());
    return res;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  const late = () => { if (request.url.includes("/data/")) e.waitUntil(tellIfNew(fresh.then((r) => r.clone()), saved.clone()).catch(() => {})); return noStore(saved); };
  if (Date.now() < slowUntil) return late();
  const slow = new Promise((resolve) => setTimeout(resolve, 3000, "slow"));
  try {
    const res = await Promise.race([fresh, slow]);
    if (res === "slow") { slowUntil = Date.now() + 30000; return late(); }
    if (res.ok) return noStore(res);
  } catch { /* 沒有網路 */ }
  return noStore(saved);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(url.pathname.endsWith(".webp") ? cacheFirst(e.request) : networkFirst(e));
});
