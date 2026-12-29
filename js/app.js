import { pickDefaultDate, isWanted, isWifePick, setWanted, isInBali } from "./logic.js";
import { loadList, saveList, loadBackup, saveBackup } from "./list.js";
import { encodeList, decodeList, mergeList } from "./share.js";
import { renderProducts, renderRows, productRow, summaryHtml, updateTierCounts, detailSheet, moreSheet, shareSheet, receiveSheet, DEFAULT_FILTERS } from "./products-view.js";
import { renderNearby, renderList, openStore, updateStats, foldMap, showStop } from "./nearby-view.js";
import { renderRate, refreshRate, rateKey } from "./rate-view.js";
import { homeSheet } from "./home-view.js";
import { renderPocket, renderPocketList } from "./pocket-view.js";

const $ = (s) => document.querySelector(s);
const view = $("#view");
const sheet = $("#sheet");
let storage = null;
try { storage = window.localStorage; } catch { /* 瀏覽器封鎖儲存時，清單只留在這次開啟 */ }

const state = {
  tab: "nearby", date: pickDefaultDate(new Date()), showAll: false, pos: null, openStore: null, mapHidden: false, folds: {},
  list: loadList(storage), backup: loadBackup(storage), products: [], stores: [], places: [], pocketArea: null, pocketKind: "all", avoidList: [],
  filters: { ...DEFAULT_FILTERS }, search: "", rate: 0.00179,
};
let sheetHtml = null; // 目前開啟面板的產生函式
let opener = null;
let locating = 0; // 定位途中改選日期或分頁時，作廢那次定位
let today = state.date;

function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("on"), 2600);
}

function render() {
  document.querySelectorAll("[data-tab]").forEach((b) => (b.dataset.tab === state.tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  document.body.dataset.view = state.tab;
  if (state.tab === "products") renderProducts(view, state);
  else if (state.tab === "rate") renderRate(view, toast);
  else if (state.tab === "pocket") renderPocket(view, state, actions);
  else renderNearby(view, state, actions);
}

// 勾選後只換掉那一列，畫面不會跳動
function refreshRow(id) {
  if (!saveList(storage, state.list)) toast("這支手機無法儲存勾選，關掉網頁後會消失");
  const p = state.products.find((x) => x.id === id);
  view.querySelectorAll(`[data-product="${id}"]`).forEach((row) => {
    const action = row.contains(document.activeElement) && document.activeElement.dataset.action;
    const box = document.createElement("ul");
    box.innerHTML = productRow(p, state);
    const next = box.firstElementChild;
    row.replaceWith(next);
    if (action) next.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
  });
}

function refresh(id) {
  refreshRow(id);
  if (state.tab !== "products") updateStats(view, state, state.tab === "pocket");
  else updateTierCounts(view, state);
  const sum = $("#summary");
  if (sum) sum.innerHTML = summaryHtml(state);
  if (sheetHtml) $("#sheetBody").innerHTML = sheetHtml();
}

const actions = {
  setBought(id, on) { on ? (state.list.bought[id] = true) : delete state.list.bought[id]; refresh(id); },
  toggleWant(id) {
    const p = state.products.find((x) => x.id === id);
    const on = !isWanted(p, state.list);
    state.list = setWanted(p, state.list, on);
    if (p.wifePick) toast(on ? "已放回想買清單" : "已移到「不買了」，隨時可以放回來");
    refresh(id);
  },
  setQty(id, qty) { state.list.want[id] = qty; refresh(id); },
  // 打字時不重畫面板，注音選字才不會中斷
  setNote(id, text) { text.trim() ? (state.list.note[id] = text) : delete state.list.note[id]; refreshRow(id); },
  selectStore(id) { state.openStore = id; openStore(view, state, true); },
};

function locate() {
  const say = (text) => { const g = $("#geo"); if (g) g.textContent = text; };
  const fail = () => say("無法取得位置。請確認手機有開定位並允許這個網頁使用，或先用日期看。");
  if (!navigator.geolocation) return fail();
  const turn = ++locating;
  say("定位中…");
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (turn !== locating) return;
    const pos = { lat: coords.latitude, lng: coords.longitude };
    if (!isInBali(pos)) return say("你目前不在峇里島，先用日期看要去的店。");
    state.pos = pos;
    state.openStore = null;
    say("由近到遠，距離是直線距離。");
    (state.tab === "pocket" ? renderPocketList : renderList)(view, state);
  }, () => turn === locating && fail(), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
}

function openSheet(html) {
  opener = document.activeElement;
  sheetHtml = html;
  $("#sheetBody").innerHTML = html();
  $(".sheet-box").scrollTop = 0;
  sheet.classList.add("open");
  document.body.classList.add("locked");
  history.pushState({ sheet: true }, "");
  $(".sheet-x").focus({ preventScroll: true });
}
// 上一個、下一個照打開時畫面上的順序；中途改勾選也不會跳號
let around = [];
let current = null;
let moved = false; // 看過別的商品，關掉時清單要停在最後那一項
function openProduct(id) {
  around = [...new Set([...view.querySelectorAll("[data-product]")].map((r) => r.dataset.product))];
  current = id;
  moved = false;
  openSheet(() => detailSheet(state.products.find((p) => p.id === current), state, around));
}
function step(by) {
  const id = around[around.indexOf(current) + by];
  if (!id) return;
  current = id;
  $("#sheetBody").innerHTML = sheetHtml();
  $(".sheet-box").scrollTop = 0;
  moved = true;
}
// 在圖片上左右滑也能換；從螢幕邊緣開始的是手機的返回手勢，不處理
let swipe = null;
sheet.addEventListener("touchstart", (e) => {
  const { clientX: x, clientY: y } = e.touches[0];
  swipe = e.touches.length === 1 && e.target.closest(".photo") && x > 24 && x < innerWidth - 24 ? { x, y } : null;
}, { passive: true });
sheet.addEventListener("touchend", (e) => {
  if (!swipe) return;
  const dx = e.changedTouches[0].clientX - swipe.x;
  const dy = e.changedTouches[0].clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
}, { passive: true });
sheet.addEventListener("touchcancel", () => { swipe = null; });
// 從「更多」進來時換掉內容就好，按返回一樣是關掉面板
function openHome() {
  const html = () => homeSheet(state);
  if (!sheetHtml) return openSheet(html);
  sheetHtml = html;
  $("#sheetBody").innerHTML = html();
  $(".sheet-box").scrollTop = 0;
}
function hideSheet() {
  if (!sheetHtml) return;
  sheetHtml = null;
  sheet.classList.remove("open");
  document.body.classList.remove("locked");
  if (sheet.contains(document.activeElement)) document.activeElement.blur();
  const row = moved && view.querySelector(`[data-product="${current}"]`);
  if (row) {
    opener = row.querySelector('[data-action="detail"]');
    requestAnimationFrame(() => row.isConnected && row.scrollIntoView({ block: "center" })); // 等瀏覽器還原捲動位置之後
  }
  moved = false;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  showNext();
}
const closeSheet = () => sheetHtml && history.back();
addEventListener("popstate", hideSheet);
addEventListener("keydown", (e) => { if (sheetHtml) { if (e.key === "Escape") closeSheet(); } else if (state.tab === "rate") rateKey(e); });

function openRate() {
  state.tab = "rate";
  render();
  addEventListener("popstate", () => setTimeout(() => scrollTo(0, 0), 60), { once: true }); // 瀏覽器會還原原本的捲動位置
  closeSheet();
}

// 用 LINE 開連結時改用手機平常的瀏覽器，勾選才會存在同一個地方
const listLink = () => `${location.origin}${location.pathname}?openExternalBrowser=1#list=${encodeList(state.list)}`;

async function sendLink() {
  try {
    await navigator.share({ title: "峇里島購物清單", url: listLink() });
  } catch (e) {
    if (e.name !== "AbortError") copyLink();
  }
}
async function copyLink() {
  try {
    await navigator.clipboard.writeText(listLink());
    toast("已複製，到 LINE 貼給對方");
  } catch {
    $("#linkBox").hidden = false;
    $("#link").select();
  }
}

let incoming = null;
function receiveList() {
  const text = location.hash.match(/^#list=(.*)/)?.[1];
  if (text === undefined) return;
  history.replaceState(null, "", location.pathname); // 重新整理時不再問一次
  incoming = decodeList(text, state.products);
  if (!incoming) return toast("連結不完整，請對方再傳一次");
  openSheet(() => receiveSheet(state, incoming));
}
addEventListener("hashchange", () => state.products.length && receiveList());

function useList(list, backup, text) {
  state.list = list;
  state.backup = backup;
  saveBackup(storage, backup);
  const saved = saveList(storage, list);
  state.tab = "products";
  render();
  closeSheet();
  toast(saved ? text : "這支手機無法儲存勾選，關掉網頁後會消失");
}

function exportCsv() {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["想買", "數量", "已買到", "老婆想買", "分類", "品牌", "商品", "價格參考", "哪裡買", "怎麼認", "注意", "備註"], ...state.products.map((p) => {
    const w = isWanted(p, state.list);
    return [w ? "V" : "", w ? state.list.want[p.id] || 1 : "", state.list.bought[p.id] ? "V" : "", isWifePick(p, state.list) ? "V" : "", p.category, p.brand, p.name, p.priceDisplay, p.channel, p.tips, p.warning, state.list.note[p.id]];
  })];
  const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: "bali-shopping.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-tab],[data-filter],[data-date],[data-area],[data-kind],[data-action]");
  if (!el) return;
  const d = el.dataset;
  if (d.tab) { locating++; state.tab = d.tab; render(); scrollTo(0, 0); return; }
  if (d.filter) { state.filters[d.filter] = d.value; renderRows(view, state); el.scrollIntoView({ inline: "nearest", block: "nearest" }); return; }
  if (d.area) { locating++; state.pocketArea = d.area; state.pos = null; state.openStore = null; $("#geo").textContent = ""; renderPocketList(view, state); return; }
  if (d.kind) { state.pocketKind = d.kind; state.openStore = null; renderPocketList(view, state); const chip = $(`[data-kind="${d.kind}"]`); chip.focus({ preventScroll: true }); chip.scrollIntoView({ inline: "nearest", block: "nearest" }); return; }
  if (d.date) { locating++; state.date = d.date; state.pos = null; state.openStore = null; state.folds = {}; $("#geo").textContent = ""; renderList(view, state); return; }
  const id = d.id || el.closest("[data-product]")?.dataset.product;
  const qty = state.list.want[id] || 0;
  ({
    detail: () => { openProduct(id); if (e.target.closest("[data-note]")) { $("#note").focus(); $("#note").scrollIntoView({ block: "center" }); } },
    bought: () => actions.setBought(id, !state.list.bought[id]),
    want: () => actions.toggleWant(id),
    plus: () => actions.setQty(id, (qty || 1) + 1),
    less: () => actions.setQty(id, Math.max(1, (qty || 1) - 1)),
    "to-filters": () => scrollTo({ top: 0, behavior: "smooth" }),
    more: () => openSheet(() => moreSheet(state)),
    prev: () => step(-1),
    next: () => step(1),
    "home-check": openHome,
    "open-rate": openRate,
    "rate-refresh": () => refreshRate(true),
    close: closeSheet,
    locate,
    store: () => { const s = el.closest("[data-store]").dataset.store; state.openStore = state.openStore === s ? null : s; openStore(view, state);
      const card = el.closest("[data-store]"); // 收起很長的店時，回到那張店卡
      if (!state.openStore && card.getBoundingClientRect().top < 80) card.scrollIntoView({ block: "start" }); },
    stop: () => { if (state.mapHidden) { state.mapHidden = false; foldMap(view, state); } showStop(state, Number(el.closest("[data-stop]").dataset.stop)); $("#mapBox").scrollIntoView({ block: "center", behavior: "smooth" }); },
    fold: () => { const key = d.fold; state.folds[key] = el.getAttribute("aria-expanded") !== "true"; renderList(view, state); view.querySelector(`[data-fold="${key}"]`).focus({ preventScroll: true }); },
    top: () => scrollTo({ top: 0, behavior: "smooth" }),
    "show-all": () => { state.showAll = true; renderList(view, state); },
    "show-wanted": () => { state.showAll = false; renderList(view, state); },
    "toggle-map": () => { state.mapHidden = !state.mapHidden; foldMap(view, state); },
    share: () => openSheet(() => shareSheet(state, listLink(), !!navigator.share)),
    "send-link": sendLink,
    "copy-link": copyLink,
    "take-list": () => useList(mergeList(state.list, incoming), state.list, "已套用。要復原，按「更多」"),
    "undo-list": () => useList({ want: {}, bought: {}, skip: {}, note: {}, ...state.backup }, null, "已復原"),
    csv: exportCsv,
    print: () => print(),
    clear: () => { if (confirm("確定清除所有勾選，恢復成最初的老婆想買清單？備註會保留。")) { state.list = { want: {}, bought: {}, skip: {}, note: state.list.note }; saveList(storage, state.list); render(); toast("已清除"); } },
  })[d.action]?.();
});

document.addEventListener("input", (e) => {
  if (e.target.id === "sort") { state.filters.sort = e.target.value; renderRows(view, state); }
  if (e.target.id === "note") actions.setNote(e.target.dataset.id, e.target.value);
  if (e.target.id === "search") { state.search = e.target.value; renderRows(view, state); }
});

// 手機常把網頁留在背景，回來時若已換日就跳到當天
function checkDay() {
  const now = pickDefaultDate(new Date());
  if (document.visibilityState !== "visible" || now === today) return;
  today = now;
  state.date = now;
  state.folds = {};
  if (state.tab === "nearby" && state.stores.length) renderList(view, state);
}
// 往下看時不出現，往上滑才出現，停兩秒就收起來，免得擋住清單
let lastY = 0;
let topTimer;
addEventListener("scroll", () => {
  const up = scrollY < lastY;
  lastY = scrollY;
  $("#top").hidden = !up || scrollY < 900;
  clearTimeout(topTimer);
  topTimer = setTimeout(() => { $("#top").hidden = true; }, 2000);
}, { passive: true });
document.addEventListener("visibilitychange", checkDay);
addEventListener("pageshow", checkDay);

const fetchData = async () => {
  const texts = await Promise.all(["data/products.json", "data/stores.json", "data/places.json"].map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.text(); }));
  return { key: texts.join(""), parts: texts.map((t) => JSON.parse(t)) };
};
let shown = ""; // 畫面上用的是哪一份資料
let next = null; // 晚到的新資料，等使用者打完字、關掉面板再換
function useData({ key, parts: [data, stores, places] }) {
  if (!shown) state.rate = data.meta.defaultIdrToTwd;
  shown = key;
  Object.assign(state, { products: data.products, avoidList: data.avoidList, stores, places });
}
function showNext() {
  if (!next || sheetHtml || document.activeElement?.matches("input,select,textarea")) return;
  const first = !shown;
  const y = scrollY;
  useData(next);
  next = null;
  if (first || state.tab === "products") render();
  else if (state.tab !== "rate") (state.tab === "pocket" ? renderPocketList : renderList)(view, state);
  scrollTo(0, y);
  toast("商品清單已更新");
}
async function checkData() {
  try {
    const got = await fetchData();
    if (got.key !== shown) { next = got; showNext(); }
  } catch { /* 沒有網路，繼續用現在的 */ }
}
document.addEventListener("focusout", () => setTimeout(showNext));

let loaded;
const ready = new Promise((resolve) => { loaded = resolve; });
const worker = navigator.serviceWorker;
if (worker) {
  worker.addEventListener("message", (e) => e.data === "new-data" && ready.then(checkData));
  if (worker.controller) worker.addEventListener("controllerchange", () => ready.then(checkData)); // 網站剛更新完
}

try {
  useData(await fetchData());
  render();
  receiveList();
} catch {
  view.innerHTML = '<p class="empty">資料載入失敗。請確認網路後重新整理。</p>';
}
document.body.dataset.ready = "1";
loaded();
worker?.register("sw.js").catch(() => {});
