import { DAYS, AREA_NAME } from "./trip.js";
import { storesForDay, productsForStore, storeStats, sortByDistance, isOpenAt, showPerishableTip } from "./logic.js";
import { createMap } from "./map.js";
import { esc, productRow } from "./products-view.js";

let map = null;

const far = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
const hoursText = (h) => (!h ? "營業時間未確認" : h[1] === "24:00" ? "24 小時" : `${h[0]}–${h[1]}`);
const slotText = ({ from, to }) => (from === "00:00" ? (to === "24:00" ? "全天" : `${to} 前`) : `${from} 後`);
const navUrl = (s) => (s.lat === null ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}` : `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`);

const withStats = (x, state) => {
  Object.assign(x, storeStats(x.store, state.products, state.list));
  x.active = x.sure + x.maybe > 0;
  return x;
};

function hasText({ listed, wanted, sure, maybe }) {
  if (!listed) return "不在必買清單，順路逛逛";
  if (!wanted) return "沒有你們標記想買的";
  if (!sure && !maybe) return "✓ 想買的都買到了";
  return `想買的：${[sure && `確定有 ${sure} 樣`, maybe && `可能有 ${maybe} 樣`].filter(Boolean).join("、")}`;
}

function byCategory(ps, state) {
  const cats = [...new Set(ps.map((p) => p.category))];
  if (cats.length < 2) return `<ul class="rows">${ps.map((p) => productRow(p, state)).join("")}</ul>`;
  return cats.map((c) => { const own = ps.filter((p) => p.category === c); return `<h5>${esc(c)}<span class="muted">${own.length} 樣</span></h5><ul class="rows">${own.map((p) => productRow(p, state)).join("")}</ul>`; }).join("");
}

function currentItems(state) {
  const { stores, pos, date } = state;
  const items = pos
    ? sortByDistance(stores.filter((s) => !s.offRoute || s.lat !== null), pos).map((x) => ({ ...x, open: isOpenAt(x.store, new Date()) }))
    : storesForDay(stores, date);
  items.forEach((x) => withStats(x, state));
  if (!pos) items.sort((a, b) => (a.slot.from > b.slot.from) - (a.slot.from < b.slot.from) || b.listed - a.listed || (a.open === false) - (b.open === false) || b.sure + b.maybe - a.sure - a.maybe);
  return items;
}

function storeBody(store, state) {
  const { confirmed, maybe } = productsForStore(store, state.products, state.list, state.showAll);
  const part = (title, hint, ps) => (ps.length ? `<h4>${title}<span class="muted">${hint}</span></h4>${byCategory(ps, state)}` : "");
  const none = store.confirmed.length + store.maybe.length ? "這裡沒有你們標記想買的東西。切到「全部商品」可以看其他的。" : "必買清單裡沒有這家的商品，順路逛逛就好。";
  return `<p>${esc(store.note)}</p><p class="muted">${esc(store.address)}</p><a class="btn main nav" target="_blank" rel="noopener" href="${esc(navUrl(store))}">導航（Google Maps）</a>
    ${part("確定有賣", "", confirmed)}${part("可能有賣", "依店家類型推測，以現場為準", maybe)}${confirmed.length + maybe.length ? "" : `<p class="muted none">${none}</p>`}`;
}

function storeCard(item, state) {
  const { store, open, meters, active } = item;
  const on = state.openStore === store.id;
  const status = open === false ? `<span class="tag shut">${state.pos ? "現在沒開" : "這時段沒開"}</span>` : "";
  const dist = meters != null ? `<span class="dist">${far(meters)}</span>・` : "";
  return `<article class="store ${open === false ? "is-shut" : ""}" data-store="${store.id}">
    <button type="button" class="store-head" data-action="store" aria-expanded="${on}"><span class="kind" aria-hidden="true">${store.icon}</span>
    <span class="store-text"><span class="brand">${esc(store.name)}</span><span class="muted">${dist}${hoursText(store.hours)}</span><span class="has ${active ? "" : "quiet"}">${hasText(item)}</span>${status}${state.pos && store.offRoute ? '<span class="tag">不順路</span>' : ""}</span><span class="arrow" aria-hidden="true">▾</span></button>
    <div class="store-body">${on ? storeBody(store, state) : ""}</div></article>`;
}

export function renderNearby(root, state, actions) {
  map?.destroy();
  root.innerHTML = `<div class="bar days"><button type="button" class="btn" data-action="locate">📍 我附近</button>
    ${DAYS.map((d) => `<button type="button" class="btn day" data-date="${d.date}"><span>${d.label}（${d.week}）</span><small>${d.place}</small></button>`).join("")}</div>
    <p id="geo" role="status"></p><div id="mapBox"><div id="map"></div></div>
    <div class="map-foot"><span class="muted" id="mapNote">圖示代表店的種類，點一下看能買什麼。疊在一起會先放大。</span><button type="button" class="btn" data-action="toggle-map"></button></div>
    <div id="nearList"></div>`;
  map = createMap(root.querySelector("#map"), actions.selectStore, (ok) => {
    const note = root.querySelector("#mapNote");
    if (note) note.textContent = ok ? "圖示代表店的種類，點一下看能買什麼。疊在一起會先放大。" : "地圖載入不了，清單仍可使用";
  });
  foldMap(root, state);
  renderList(root, state);
  root.querySelector(".day[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" });
}

export function foldMap(root, state) {
  root.querySelector("#mapBox").hidden = state.mapHidden;
  root.querySelector('[data-action="toggle-map"]').textContent = state.mapHidden ? "打開地圖" : "收起地圖";
  if (!state.mapHidden) map.reopen();
}

export function renderList(root, state) {
  const items = currentItems(state);
  root.querySelectorAll("[data-date]").forEach((b) => { const on = !state.pos && b.dataset.date === state.date; b.setAttribute("aria-pressed", on); b.classList.toggle("on", on); });
  root.querySelector('[data-action="locate"]').classList.toggle("on", !!state.pos);

  const pies = state.pos ? [] : state.products.filter((p) => showPerishableTip(p, state.date) && !state.list.bought[p.id]);
  const tip = pies.length ? `<p class="tip warn">🥧 這兩天可以買了（效期短）：${pies.map((p) => esc(p.brand)).join("、")}</p>` : "";
  let area = "";
  let listed = true;
  const cards = items.map((x) => {
    const head = !state.pos && x.store.area !== area ? `<h3>${AREA_NAME[x.store.area]}<span class="muted">${slotText(x.slot)}</span></h3>` : "";
    if (x.store.area !== area) listed = true;
    area = x.store.area;
    const extra = !state.pos && listed && !x.listed ? "<h4 class=\"extra\">行程想逛的店</h4>" : "";
    listed = x.listed;
    return head + extra + storeCard(x, state);
  }).join("");
  const off = state.stores.filter((s) => s.offRoute && !(state.pos && s.lat !== null)).map((store) => withStats({ store, open: null }, state));
  root.querySelector("#nearList").innerHTML = `${tip}<div class="seg"><button type="button" class="btn ${state.showAll ? "" : "on"}" data-action="show-wanted" aria-pressed="${!state.showAll}">只看想買的</button><button type="button" class="btn ${state.showAll ? "on" : ""}" data-action="show-all" aria-pressed="${state.showAll}">全部商品</button></div>
    <div id="stores">${cards}</div><section id="offroute"><h3>不順路的店</h3>${off.map((x) => storeCard(x, state)).join("")}</section>`;

  // 地圖只拉近到最相關的範圍，不然店家會擠成一團：定位時是自己和最近三家店，換區那天是第一個地區
  const placed = items.filter((x) => x.store.lat !== null).map((x) => x.store);
  const near = state.pos ? [state.pos, ...placed.slice(0, 3)] : placed.filter((s) => s.area === items[0].store.area);
  const focus = near.map((p) => [p.lat, p.lng]);
  map.setStores(items, focus);
  map.setPosition(state.pos);
  if (state.openStore) map.select(state.openStore);
}

export function openStore(root, state, scroll) {
  root.querySelectorAll("#stores [data-store], #offroute [data-store]").forEach((el) => {
    const on = el.dataset.store === state.openStore;
    const head = el.querySelector(".store-head");
    if ((head.getAttribute("aria-expanded") === "true") === on) return;
    head.setAttribute("aria-expanded", on);
    el.querySelector(".store-body").innerHTML = on ? storeBody(state.stores.find((s) => s.id === el.dataset.store), state) : "";
  });
  map.select(state.openStore);
  if (scroll) root.querySelector(`[data-store="${state.openStore}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
}

export function updateStats(root, state) {
  const active = {};
  for (const store of state.stores) {
    const x = withStats({ store }, state);
    active[store.id] = x.active;
    const has = root.querySelector(`[data-store="${store.id}"] .has`);
    if (!has) continue;
    has.textContent = hasText(x);
    has.classList.toggle("quiet", !x.active);
  }
  map.setStates(active);
}
