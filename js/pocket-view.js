import { DAYS } from "./trip.js";
import { daysOf, sortByDistance } from "./logic.js";
import { map, mapHtml, mountMap, storeCard, withStats } from "./nearby-view.js";

const AREAS = [["canggu", "長谷"], ["ubud", "烏布"], ["out", "山區"]];
const KINDS = [["all", "全部"], ["shop", "🛍️ 買東西"], ["coffee", "☕ 咖啡豆"], ["eat", "🍽️ 吃的"], ["spa", "💆 按摩"], ["see", "📷 景點"], ["money", "💱 換錢"]];
const HINT = "點圖示看老婆寫的備註。圖示疊在一起時，點一下會先放大。";

const inPocket = (state) => [...state.stores, ...state.places].filter((s) => s.pocket);
const areaOf = (state) => state.pocketArea || DAYS.find((d) => d.date === state.date).slots[0].area;

export function renderPocket(root, state, actions) {
  const all = inPocket(state);
  root.innerHTML = `<div class="bar areas" role="group" aria-label="選地區">${AREAS.map(([v, t]) => `<button type="button" class="btn" data-area="${v}">${t}<small>${all.filter((s) => s.area === v).length}</small></button>`).join("")}</div>
    <div class="pocket-title"><h2>💝 老婆的口袋名單</h2><p class="muted">${all.length} 個想去的地方，附上老婆寫的備註</p></div>
    <div id="kinds"></div><div class="pocket-map">${mapHtml(HINT)}</div><div id="pocketList"></div>`;
  mountMap(root, state, actions, HINT);
  renderPocketList(root, state);
}

export function renderPocketList(root, state) {
  const near = !!state.pos;
  const area = areaOf(state);
  const here = inPocket(state).filter((s) => near || s.area === area);
  const count = (k) => here.filter((s) => k === "all" || s.kind === k).length;
  const kind = count(state.pocketKind) ? state.pocketKind : "all"; // 這區沒有這一種時，直接看全部
  root.querySelectorAll("[data-area]").forEach((b) => { const on = !near && b.dataset.area === area; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  root.querySelector('[data-action="locate"]').classList.toggle("on", near);
  root.querySelector("#kinds").innerHTML = `<div class="chip-row" role="group" aria-label="種類">${KINDS.filter(([v]) => count(v)).map(([v, t]) => `<button type="button" class="chip ${v === kind ? "on" : ""}" data-kind="${v}" aria-pressed="${v === kind}">${t}<b>${count(v)}</b></button>`).join("")}</div>`;

  const shown = here.filter((s) => kind === "all" || s.kind === kind);
  const items = (near ? sortByDistance(shown, state.pos) : shown.map((store) => ({ store }))).map((x) => withStats({ ...x, open: null }, state));
  const cards = (xs) => xs.map((x) => storeCard(x, state, daysOf(x.store.id))).join("");
  root.querySelector("#pocketList").innerHTML = near || kind !== "all" ? cards(items)
    : KINDS.map(([v, t]) => { const own = items.filter((x) => x.store.kind === v).sort((a, b) => !!b.store.tip - !!a.store.tip); return own.length ? `<h3>${t}<span class="muted">${own.length} 個</span></h3>${cards(own)}` : ""; }).join("");

  const at = (x) => [x.store.lat, x.store.lng];
  map.setStores(items.map((x) => ({ ...x, active: true })), near ? [[state.pos.lat, state.pos.lng], ...items.slice(0, 3).map(at)] : items.map(at));
  map.setPosition(state.pos);
  if (items.some((x) => x.store.id === state.openStore)) map.select(state.openStore);
}
