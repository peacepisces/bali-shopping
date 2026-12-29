import { isWanted, isWifePick } from "./logic.js";
import { NOTE_MAX } from "./share.js";
import { AREA_NAME, VERSION } from "./trip.js";
import { packOf } from "./home-view.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const TIERS = [["all", "全部"], ["wife", "💝 老婆想買"], ["wanted", "想買的全部"], ["left", "還沒買到"], ["bought", "已買到"], ["skip", "不買了"], ["must", "🔥 超高人氣必買"], ["popular", "👍 多人推薦"], ["pick", "✨ 在地特色精選"]];
const CHANNELS = [["all", "全部通路"], ["supermarket", "🛒 超市・超商"], ["specialty_or_large", "🏬 大超市或專賣店"], ["non_supermarket", "📍 專賣店・市集"]];
const CHANNEL_NAME = Object.fromEntries(CHANNELS);
const SORTS = [["wife", "老婆想買優先"], ["hot", "熱門優先"], ["price", "價格低到高"]];
export const DEFAULT_FILTERS = { tier: "all", channel: "all", category: "all", sort: "wife" };

export function productRow(p, state) {
  // 整份清單都是想買的時，不用每一列都再標一次
  const mixed = state.tab === "products" ? !["wife", "wanted", "left"].includes(state.filters.tier) : state.showAll;
  const price = p.priceIdrEstimate ? `<span class="price">約 NT$ ${Math.max(1, Math.round(p.priceIdrEstimate * state.rate))}</span>` : "";
  const bought = !!state.list.bought[p.id];
  const want = state.list.want[p.id];
  const wanted = isWanted(p, state.list);
  const skipped = !!state.list.skip?.[p.id];
  const note = state.list.note[p.id];
  return `<li class="row ${bought ? "bought" : ""}" data-product="${p.id}">
    <button type="button" class="row-main" data-action="detail">
      <img src="${p.image}" alt="" loading="lazy" width="76" height="76" />
      <span class="row-text"><span class="brand">${esc(p.brand)}${isWifePick(p, state.list) && mixed ? ' <span class="heart" role="img" aria-label="老婆想買">💝</span>' : ""}</span><span class="name">${esc(p.name)}</span>${price}
      <span class="tags">${p.tier === "must" ? '<span class="tag must">🔥 人氣</span>' : ""}${state.tab === "products" ? `<span class="tag">${CHANNEL_NAME[p.channelType]}</span><span class="tag">${esc(p.category)}</span>` : ""}${skipped ? '<span class="tag">不買了</span>' : ""}${want > 1 ? `<span class="tag">× ${want}</span>` : ""}</span><span class="note ${note ? "" : "empty-note"}" data-note>📝 ${note ? esc(note) : "寫備註"}</span></span>
    </button>
    ${mixed || state.tab === "products" ? `<button type="button" class="tick" data-action="want" aria-pressed="${wanted}" aria-label="想買 ${esc(p.name)}"><i>♥</i>想買</button>` : ""}
    <button type="button" class="tick" data-action="bought" aria-pressed="${bought}" aria-label="已買到 ${esc(p.name)}"><i>✓</i>買到</button>
  </li>`;
}

const tierOk = (tier, p, list) => {
  if (tier === "all") return true;
  if (tier === "wife") return isWifePick(p, list);
  if (tier === "skip") return !!list.skip?.[p.id];
  if (tier === "wanted") return isWanted(p, list);
  if (tier === "left") return isWanted(p, list) && !list.bought[p.id];
  if (tier === "bought") return !!list.bought[p.id];
  return p.tier === tier;
};

function filtered({ products, list, filters: f, search }) {
  const q = search.trim().toLowerCase();
  const rank = { must: 0, popular: 1, pick: 2 };
  const hot = (a, b) => rank[a.tier] - rank[b.tier] || b.sourceCount - a.sourceCount;
  return products
    .filter((p) => tierOk(f.tier, p, list))
    .filter((p) => f.channel === "all" || p.channelType === f.channel)
    .filter((p) => f.category === "all" || p.category === f.category)
    .filter((p) => !q || [p.brand, p.name, p.category, p.reason, p.tips, p.channel, list.note[p.id], isWifePick(p, list) ? "老婆" : ""].join(" ").toLowerCase().includes(q))
    .sort({ wife: (a, b) => isWifePick(b, list) - isWifePick(a, list) || hot(a, b), hot, price: (a, b) => (a.priceIdrEstimate ?? Infinity) - (b.priceIdrEstimate ?? Infinity) || hot(a, b) }[f.sort]);
}

export function summaryHtml({ products, list, rate }) {
  const wanted = products.filter((p) => isWanted(p, list));
  const left = wanted.filter((p) => !list.bought[p.id]);
  const priced = left.filter((p) => p.priceIdrEstimate);
  const idr = priced.reduce((n, p) => n + p.priceIdrEstimate * (list.want[p.id] || 1), 0);
  const none = left.length - priced.length;
  return `想買 <b>${wanted.length}</b> 項，還剩 <b>${left.length}</b> 項。剩下的約 <b>NT$ ${Math.round(idr * rate).toLocaleString()}</b>${none ? `<br><span class="muted">有 ${none} 項沒有價格，實際會更高</span>` : ""}`;
}

function chipRow(key, label, opts, count) {
  return `<div class="chip-row" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" class="chip" data-filter="${key}" data-value="${esc(v)}">${esc(t)}<b>${count(v)}</b></button>`).join("")}</div>`;
}

export function renderProducts(root, state) {
  const { products, list, filters } = state;
  const cats = [["all", "全部種類"], ...[...new Set(products.map((p) => p.category))].map((c) => [c, c])];
  const number = (key) => (v) => products.filter((p) => v === "all" || p[key] === v).length;
  root.innerHTML = `<div class="bar"><input id="search" type="search" placeholder="找品牌或商品" aria-label="找品牌或商品" value="${esc(state.search)}" enterkeyhint="search" />
    <button type="button" class="btn" data-action="to-filters">篩選</button><button type="button" class="btn" data-action="more">更多</button></div>
    <div id="filters">${chipRow("tier", "推薦", TIERS, (v) => products.filter((p) => tierOk(v, p, list)).length)}${chipRow("channel", "通路", CHANNELS, number("channelType"))}${chipRow("category", "種類", cats, number("category"))}</div>
    <p id="summary">${summaryHtml(state)}</p><button type="button" class="btn share" data-action="share">📤 把清單傳給對方</button>
    <div class="shown"><span id="shown"></span><select id="sort" aria-label="排序">${SORTS.map(([v, t]) => `<option value="${v}" ${filters.sort === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <ul class="rows" id="rows"></ul>`;
  renderRows(root, state);
}

export function renderRows(root, state) {
  const items = filtered(state);
  root.querySelectorAll("[data-filter]").forEach((b) => { const on = state.filters[b.dataset.filter] === b.dataset.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  root.querySelector("#shown").textContent = `顯示 ${items.length} / ${state.products.length} 項`;
  root.querySelector("#rows").innerHTML = items.map((p) => productRow(p, state)).join("") || '<li class="empty">找不到符合的商品。換個關鍵字，或把上面三排都選「全部」。</li>';
}

export function updateTierCounts(root, state) {
  root.querySelectorAll('[data-filter="tier"]').forEach((b) => { b.querySelector("b").textContent = state.products.filter((p) => tierOk(b.dataset.value, p, state.list)).length; });
}

export function detailSheet(p, state, ids = []) {
  const { list, stores } = state;
  const bought = !!list.bought[p.id];
  const wanted = isWanted(p, list);
  const at = (key) => stores.filter((s) => s[key].includes(p.id)).map((s) => `<li>${esc(s.name)}<span class="muted">（${AREA_NAME[s.area]}）</span></li>`).join("");
  const sure = at("confirmed");
  const maybe = at("maybe");
  return `<h2>${esc(p.brand)}</h2><p>${esc(p.name)}</p><img class="photo" src="${p.image}" alt="${esc(p.brand)} ${esc(p.name)} 包裝" />
    <p><b>${esc(p.priceDisplay)}</b></p>${p.priceTwdNote ? `<p class="muted">${esc(p.priceTwdNote)}</p>` : ""}
    <div class="acts"><button type="button" class="btn ${bought ? "on" : "main"}" data-action="bought" data-id="${p.id}" aria-pressed="${bought}">${bought ? "✓ 已買到" : "買到了"}</button>
    <button type="button" class="btn ${wanted ? "on" : ""}" data-action="want" data-id="${p.id}" aria-pressed="${wanted}">${wanted ? "♥ 想買" : "♡ 想買"}</button>
    ${wanted ? `<span class="qty"><button type="button" data-action="less" data-id="${p.id}" aria-label="減少數量">−</button><output>${list.want[p.id] || 1}</output><button type="button" data-action="plus" data-id="${p.id}" aria-label="增加數量">＋</button></span>` : ""}</div>
    <label class="note-label" for="note">📝 備註</label><textarea id="note" data-id="${p.id}" rows="3" maxlength="${NOTE_MAX}" placeholder="例如：買兩包、要無香的、幫誰買">${esc(list.note[p.id])}</textarea>
    ${p.warning ? `<p class="warn">⚠️ ${esc(p.warning)}</p>` : ""}
    <h3>怎麼認</h3><p>${esc(p.tips)}</p><h3>為什麼推薦</h3><p>${esc(p.reason)}</p>
    <h3>哪裡買</h3><p class="muted">${esc(p.channel)}</p>${sure ? `<p><b>確定有賣</b></p><ul>${sure}</ul>` : ""}${maybe ? `<p><b>可能有賣</b></p><ul>${maybe}</ul>` : ""}${sure || maybe ? "" : "<p>行程附近沒有找到固定販售的店。</p>"}
    <h3>帶回台灣</h3><p>${packOf(p)}${p.packNote ? `<br><span class="muted">${esc(p.packNote)}</span>` : ""}</p>
    <h3>推薦來源</h3><p class="muted">${esc(p.sources.join("、"))}</p>${stepHtml(ids, p.id)}`;
}

// 面板最下面的上一個、下一個
function stepHtml(ids, id) {
  const i = ids.indexOf(id);
  if (i < 0 || ids.length < 2) return "";
  return `<div class="step"><button type="button" class="btn" data-action="prev" ${i ? "" : "disabled"}>‹ 上一個</button><span>${i + 1} / ${ids.length}</span><button type="button" class="btn" data-action="next" ${i < ids.length - 1 ? "" : "disabled"}>下一個 ›</button></div>`;
}

const countText = ({ products, list }) => `想買 ${products.filter((p) => isWanted(p, list)).length} 項、已買到 ${Object.keys(list.bought).length} 項、備註 ${Object.keys(list.note).length} 則`;

export function shareSheet(state, link, canSend) {
  return `<h2>把清單傳給對方</h2><p>會傳：<b>${countText(state)}</b></p><p class="muted">對方打開連結、按「套用」就會看到。之後再改，要再傳一次。</p>
    <div class="acts">${canSend ? '<button type="button" class="btn main" data-action="send-link">用 LINE 等 App 傳送</button>' : ""}<button type="button" class="btn ${canSend ? "" : "main"}" data-action="copy-link">複製連結</button></div>
    <div id="linkBox" hidden><p class="muted">無法自動複製，請長按下面的連結複製：</p><input id="link" readonly aria-label="清單連結" value="${esc(link)}" /></div>`;
}

export function receiveSheet({ products }, theirs) {
  return `<h2>收到一份清單</h2><p><b>${countText({ products, list: theirs })}</b></p>
    <ul><li>想買的和數量：換成這一份</li><li>已買到的：和你的合在一起</li><li>備註：以這一份為準，沒寫的保留你的</li></ul>
    <div class="acts"><button type="button" class="btn main" data-action="take-list">套用</button><button type="button" class="btn" data-action="close">先不要</button></div>`;
}

export function moreSheet({ avoidList, rate, backup }) {
  return `<h2>更多</h2><button type="button" class="btn share" data-action="home-check">🧳 回家前檢查</button><h3>印尼盾換台幣</h3><div class="rate"><label for="idr">Rp</label><input id="idr" type="number" inputmode="numeric" min="0" step="1000" value="100000" /><b id="twd">≈ NT$ ${Math.round(100000 * rate)}</b></div>
    <div class="rate" style="margin-top:8px"><label for="rate">匯率</label><input id="rate" type="number" inputmode="decimal" min="0" step="0.00001" value="${rate}" /></div>
    <h3>哪裡買比較便宜</h3><ul id="priceTips"><li><b>機場通常比較貴</b>：有旅客看到同款巧克力是超市的 2 倍（2018 年），先在市區買齊。</li><li><b>超市比超商貴一點</b>：同樣幾樣日用品，Pepito 比 Indomaret 貴約 13%（2023 年）。</li><li><b>烏布和長谷</b>：沒查到哪邊比較貴。</li><li>商品上的價格多半是印尼全國或網購價，峇里島現場可能貴一點。</li></ul>
    <h3>清單</h3><div class="chips"><button type="button" class="btn" data-action="csv">匯出表格</button><button type="button" class="btn" data-action="print">列印</button><button type="button" class="btn" data-action="clear">清除所有勾選</button>${backup ? '<button type="button" class="btn" data-action="undo-list">復原到套用對方清單之前</button>' : ""}</div>
    <h3>避雷清單</h3><ul>${avoidList.map((a) => `<li><b>${esc(a.item)}</b><br><span class="muted">${esc(a.reason)}</span></li>`).join("")}</ul><p class="muted" style="margin-top:18px">版本 ${VERSION}</p>`;
}
