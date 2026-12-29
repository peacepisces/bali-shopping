import { DAYS, AREA_NAME } from "./trip.js";
import { routeForDay, productsForStore, storeStats, sortByDistance, isOpenAt, showPerishableTip } from "./logic.js";
import { createMap } from "./map.js";
import { esc, productRow } from "./products-view.js";

export let map = null;

const far = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
const hoursText = (h) => (!h ? "營業時間未確認" : h[1] === "24:00" ? "24 小時" : `${h[0]}–${h[1]}`);
const isPlace = (s) => !["shop", "coffee", undefined].includes(s.kind); // 吃的、按摩、景點，不賣清單上的東西
const navUrl = (s) => (s.lat === null ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}` : `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`);

export const withStats = (x, state) => {
  Object.assign(x, storeStats(x.store, state.products, state.list));
  x.active = isPlace(x.store) || x.sure + x.maybe > 0;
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

function nearItems(state) {
  return sortByDistance(state.stores.filter((s) => !s.offRoute || s.lat !== null), state.pos).map((x) => withStats({ ...x, open: isOpenAt(x.store, new Date()) }, state));
}

function dayRoute(state) {
  const { stops, others } = routeForDay(state.stores, state.date, state.places);
  let no = 0;
  stops.forEach((s) => { if (!s.meal) s.no = ++no; s.options.forEach((x) => withStats(x, state)); });
  stops.forEach((s) => s.items.forEach((x) => withStats(x, state)));
  others.forEach((x) => withStats(x, state));
  others.sort((a, b) => (a.slot.from > b.slot.from) - (a.slot.from < b.slot.from) || b.listed - a.listed || (a.open === false) - (b.open === false) || b.sure + b.maybe - a.sure - a.maybe);
  return { stops, others };
}

function storeBody(store, state) {
  const memo = store.memo && store.memo !== store.tip ? `<div class="memo"><b>💝 老婆的備註</b><p>${esc(store.memo)}</p></div>` : "";
  const nav = `<p class="muted">${esc(store.address)}</p><a class="btn main nav" target="_blank" rel="noopener" href="${esc(navUrl(store))}">導航（Google Maps）</a>`;
  if (isPlace(store)) return memo + nav;
  const { confirmed, maybe } = productsForStore(store, state.products, state.list, state.showAll);
  const part = (title, hint, ps) => (ps.length ? `<h4>${title}<span class="muted">${hint}</span></h4>${byCategory(ps, state)}` : "");
  const none = store.confirmed.length + store.maybe.length ? "這裡沒有你們標記想買的東西。切到「全部商品」可以看其他的。" : store.tip ? "必買清單裡沒有這家的商品，照老婆的備註逛就好。": "必買清單裡沒有這家的商品，順路逛逛就好。";
  return `${memo}<p>${esc(store.note)}${store.hours || store.note.includes("沒查到") ? "" : "營業時間沒查到，去之前先看 Google Maps。"}</p>${nav}
    ${part("確定有賣", "", confirmed)}${part("可能有賣", "依店家類型推測，以現場為準", maybe)}${confirmed.length + maybe.length ? "" : `<p class="muted none">${none}</p>`}`;
}

// 點這一站時地圖要放大的範圍
const stopPoints = (s) => [s.at, ...(s.items.length ? s.items : s.options).filter((x) => x.store.lat !== null).map((x) => [x.store.lat, x.store.lng])];

function stopHtml(s, state) {
  const options = s.options.map((x) => storeCard(x, state)).join("");
  if (s.meal) return `<section class="stop meal"><div class="stop-head"><b class="no">🍽️</b><span>${esc(s.name)}<small>口袋名單 ${s.options.length} 選 1</small></span></div>${options}</section>`;
  const text = `<b class="no">${s.no}</b><span><small>${s.when}</small>${esc(s.name)}</span>`;
  return `<section class="stop" data-stop="${s.no - 1}">${s.at ? `<button type="button" class="stop-head" data-action="stop">${text}<span class="see">看地圖</span></button>` : `<div class="stop-head">${text}</div>`}
    ${s.note ? `<p class="muted stop-note">${esc(s.note)}</p>` : ""}${s.items.map((x) => storeCard(x, state)).join("")}${s.items.length && options ? '<p class="muted stop-note">口袋名單，選一家：</p>' : ""}${options}</section>`;
}

function othersHtml(items, state) {
  let area = "";
  let listed = true;
  const twoAreas = new Set(items.map((x) => x.store.area)).size > 1;
  return items.map((x) => {
    const moved = x.store.area !== area;
    if (moved) listed = true;
    area = x.store.area;
    const extra = listed && !x.listed ? '<h4 class="extra">行程想逛的店</h4>' : "";
    listed = x.listed;
    return (moved && twoAreas ? `<h4 class="extra">${AREA_NAME[area]}</h4>` : "") + extra + storeCard(x, state);
  }).join("");
}

const fold = (key, label, open, html) => `<button type="button" class="fold" data-action="fold" data-fold="${key}" aria-expanded="${open}">${label}<span class="arrow" aria-hidden="true">▾</span></button>${open ? html : ""}`;

export function showStop(state, index) {
  map.showStop(stopPoints(dayRoute(state).stops.find((s) => s.no === index + 1)));
}

export function storeCard(item, state, days = []) {
  const { store, open, meters, active } = item;
  const on = state.openStore === store.id;
  const pocket = state.tab === "pocket";
  const hours = isPlace(store) || (pocket && !store.hours) ? "" : hoursText(store.hours);
  const status = open === false ? `<span class="tag shut">${state.pos ? "現在沒開" : "這時段沒開"}</span>` : "";
  const dist = meters != null ? `<span class="dist">${far(meters)}</span>・` : "";
  return `<article class="store ${open === false ? "is-shut" : ""}" data-store="${store.id}">
    <button type="button" class="store-head" data-action="store" aria-expanded="${on}"><span class="kind" aria-hidden="true">${store.icon}</span>
    <span class="store-text"><span class="brand">${esc(store.name)}</span>${dist || hours ? `<span class="muted">${dist}${hours || "直線距離"}</span>` : ""}${days.length ? `<span class="tags">${days.map((d) => `<span class="tag day-tag">${d}</span>`).join("")}</span>` : ""}${store.tip ? `<span class="wife-tip">💝 ${esc(store.tip)}</span>` : ""}${isPlace(store) || (pocket && !item.listed) ? "" : `<span class="has ${active ? "" : "quiet"}">${hasText(item)}</span>`}${status}${state.pos && store.offRoute ? '<span class="tag">不順路</span>' : ""}</span><span class="arrow" aria-hidden="true">▾</span></button>
    <div class="store-body">${on ? storeBody(store, state) : ""}</div></article>`;
}

// 兩個有地圖的分頁共用
export const mapHtml = (note) => `<p id="geo" role="status"></p><div id="mapBox"><div id="map"></div></div>
    <div class="map-foot"><button type="button" class="btn" data-action="locate">📍 找我附近的店</button><button type="button" class="btn" data-action="toggle-map"></button></div><p class="muted" id="mapNote">${note}</p>`;
export function mountMap(root, state, actions, hint) {
  map?.destroy();
  map = createMap(root.querySelector("#map"), actions.selectStore, (ok) => {
    const note = root.querySelector("#mapNote");
    if (note) note.textContent = ok ? hint : "地圖載入不了，清單仍可使用";
  });
  foldMap(root, state);
}

const HINT = "數字是當天的順序，點數字會放大；點圖示看能買什麼、吃什麼。";
export function renderNearby(root, state, actions) {
  root.innerHTML = `<div class="bar days" role="group" aria-label="選日期">${DAYS.map((d) => `<button type="button" class="btn day" data-date="${d.date}"><span>${d.label}</span><small>週${d.week}</small><small>${d.place}</small></button>`).join("")}</div>
    ${mapHtml(HINT)}
    <div id="nearList"></div>`;
  mountMap(root, state, actions, HINT);
  renderList(root, state);
}

export function foldMap(root, state) {
  root.querySelector("#mapBox").hidden = state.mapHidden;
  root.querySelector('[data-action="toggle-map"]').textContent = state.mapHidden ? "打開地圖" : "收起地圖";
  if (!state.mapHidden) map.reopen();
}

export function renderList(root, state) {
  const { stops, others } = state.pos ? { stops: [], others: nearItems(state) } : dayRoute(state);
  const planned = stops.flatMap((s) => s.items);
  const options = stops.flatMap((s) => s.options);
  const showOthers = !!state.pos || (state.folds.others ?? !planned.length); // 當天沒排採買時直接列出附近的店
  root.querySelectorAll("[data-date]").forEach((b) => { const on = !state.pos && b.dataset.date === state.date; b.setAttribute("aria-pressed", on); b.classList.toggle("on", on); });
  root.querySelector('[data-action="locate"]').classList.toggle("on", !!state.pos);

  const day = DAYS.find((d) => d.date === state.date);
  const pies = state.pos ? [] : state.products.filter((p) => showPerishableTip(p, state.date) && !state.list.skip[p.id] && !state.list.bought[p.id]);
  const tip = pies.length ? `<p class="tip warn">🥧 這兩天可以買了（效期短）：${pies.map((p) => esc(p.brand)).join("、")}</p>` : "";
  const route = state.pos ? "" : `<h2>${day.label} 週${day.week}<span>${day.title}</span></h2>`;
  const home = !state.pos && state.date >= "2027-01-04" ? '<button type="button" class="btn share" data-action="home-check">🧳 回家前檢查</button>' : "";
  const list = state.pos ? othersHtml(others, state) : `${stops.map((s) => stopHtml(s, state)).join("")}${planned.length ? "" : '<p class="tip">今天沒有排採買。要補貨的話，看下面附近的店。</p>'}
    ${fold("others", `附近其他店（${others.length} 家）`, showOthers, othersHtml(others, state))}`;
  const off = state.stores.filter((s) => s.offRoute && !(state.pos && s.lat !== null)).map((store) => withStats({ store, open: null }, state));
  root.querySelector("#nearList").innerHTML = `${route}${tip}${home}<div class="seg"><button type="button" class="btn ${state.showAll ? "" : "on"}" data-action="show-wanted" aria-pressed="${!state.showAll}">只看想買的</button><button type="button" class="btn ${state.showAll ? "on" : ""}" data-action="show-all" aria-pressed="${state.showAll}">全部商品</button></div>
    <div id="stores">${list}</div><section id="offroute">${fold("off", `不順路的店（${off.length} 家）`, state.folds.off, off.map((x) => storeCard(x, state)).join(""))}</section>`;

  // 有路線時地圖顯示整條路線；定位時是自己和最近三家店
  const shown = [...planned, ...options, ...(showOthers ? others : [])];
  const at = (x) => [x.store.lat, x.store.lng];
  const placed = shown.filter((x) => x.store.lat !== null);
  const marks = stops.filter((s) => s.at && s.no).map((s) => ({ ...s, near: stopPoints(s) }));
  map.setStores(shown, state.pos ? [[state.pos.lat, state.pos.lng], ...placed.slice(0, 3).map(at)] : [...marks.map((m) => m.at), ...placed.map(at)], marks);
  map.setPosition(state.pos);
  if (state.openStore) map.select(state.openStore);
}

export function openStore(root, state, scroll) {
  root.querySelectorAll("[data-store]").forEach((el) => {
    const on = el.dataset.store === state.openStore;
    const head = el.querySelector(".store-head");
    if ((head.getAttribute("aria-expanded") === "true") === on) return;
    head.setAttribute("aria-expanded", on);
    el.querySelector(".store-body").innerHTML = on ? storeBody([...state.stores, ...state.places].find((s) => s.id === el.dataset.store), state) : "";
  });
  map.select(state.openStore);
  if (scroll) root.querySelector(`[data-store="${state.openStore}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
}

export function updateStats(root, state, allPins) {
  const active = {};
  for (const store of state.stores) {
    const x = withStats({ store }, state);
    active[store.id] = allPins || x.active;
    const has = root.querySelector(`[data-store="${store.id}"] .has`);
    if (!has) continue;
    has.textContent = hasText(x);
    has.classList.toggle("quiet", !x.active);
  }
  map.setStates(active);
}
