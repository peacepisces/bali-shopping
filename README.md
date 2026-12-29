# 峇里島必買圖鑑

手機用的購物清單：依日期或所在位置，看附近哪家店買得到想買的東西。

- 商品：`data/products.json`，圖片在 `images/`
- 店家：`data/stores.json`（`confirmed` 確定有賣、`maybe` 可能有賣）
- 吃的、按摩、景點：`data/places.json`
- 每天的地區與時段：`js/trip.js`

改完推上 `main`，網站幾分鐘後更新。換掉同名圖片時，把 `sw.js` 的 `VERSION` 加 1。

地圖：Leaflet、© OpenStreetMap 貢獻者。

每次改版：更新 `CHANGELOG.md` 和 `js/trip.js` 的 `VERSION`，並加上同名標籤（例如 `git tag v1.2`）。
