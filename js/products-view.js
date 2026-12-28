import { isWanted } from "./logic.js";
import { AREA_NAME } from "./trip.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const TIERS = [["all", "全部"], ["wife", "💝 老婆想買"], ["wanted", "想買的全部"], ["left", "還沒買到"], ["bought", "已買到"], ["must", "🔥 超高人氣"], ["popular", "👍 多人推薦"], ["pick", "✨ 在地特色"]];
const CHANNELS = [["all", "全部"], ["supermarket", "超市・超商"], ["specialty_or_large", "大超市或專賣店"], ["non_supermarket", "專賣店・市集"]];
const SORTS = [["wife", "老婆想買優先"], ["hot", "熱門優先"], ["price", "價格低到高"]];
export const DEFAULT_FILTERS = { tier: "all", channel: "all", category: "all", sort: "wife" };

export function productRow(p, state) {
  const bought = !!state.list.bought[p.id];
  const want = state.list.want[p.id];
  return `<li class="row ${bought ? "bought" : ""}" data-product="${p.id}">
    <button type="button" class="row-main" data-action="detail">
      <img src="${p.image}" alt="" loading="lazy" width="76" height="76" />
      <span class="row-text"><span class="brand">${esc(p.brand)}</span><span class="name">${esc(p.name)}</span>
      <span class="tags">${p.wifePick ? '<span class="tag wife">💝 老婆想買</span>' : ""}${p.tier === "must" ? '<span class="tag must">🔥 人氣</span>' : ""}${want > 1 ? `<span class="tag">× ${want}</span>` : ""}</span></span>
    </button>
    ${p.wifePick ? "" : `<button type="button" class="tick" data-action="want" aria-pressed="${!!want}" aria-label="想買 ${esc(p.name)}"><i>＋</i>想買</button>`}
    <button type="button" class="tick" data-action="bought" aria-pressed="${bought}" aria-label="已買到 ${esc(p.name)}"><i>✓</i>買到</button>
  </li>`;
}

function filtered({ products, list, filters: f, search }) {
  const q = search.trim().toLowerCase();
  const rank = { must: 0, popular: 1, pick: 2 };
  const hot = (a, b) => rank[a.tier] - rank[b.tier] || b.sourceCount - a.sourceCount;
  const tierOk = {
    all: () => true,
    wife: (p) => p.wifePick,
    wanted: (p) => isWanted(p, list),
    left: (p) => isWanted(p, list) && !list.bought[p.id],
    bought: (p) => list.bought[p.id],
  };
  return products
    .filter((p) => (tierOk[f.tier] || ((x) => x.tier === f.tier))(p))
    .filter((p) => f.channel === "all" || p.channelType === f.channel)
    .filter((p) => f.category === "all" || p.category === f.category)
    .filter((p) => !q || [p.brand, p.name, p.category, p.reason, p.tips, p.channel, p.wifePick ? "老婆" : ""].join(" ").toLowerCase().includes(q))
    .sort({ wife: (a, b) => b.wifePick - a.wifePick || hot(a, b), hot, price: (a, b) => (a.priceIdrEstimate ?? Infinity) - (b.priceIdrEstimate ?? Infinity) || hot(a, b) }[f.sort]);
}

export function summaryHtml({ products, list, rate }) {
  const wanted = products.filter((p) => isWanted(p, list));
  const left = wanted.filter((p) => !list.bought[p.id]);
  const priced = left.filter((p) => p.priceIdrEstimate);
  const idr = priced.reduce((n, p) => n + p.priceIdrEstimate * (list.want[p.id] || 1), 0);
  const none = left.length - priced.length;
  return `想買 <b>${wanted.length}</b> 項，還剩 <b>${left.length}</b> 項。剩下的約 <b>NT$ ${Math.round(idr * rate).toLocaleString()}</b>${none ? `<br><span class="muted">有 ${none} 項沒有價格，實際會更高</span>` : ""}`;
}

export function renderProducts(root, state) {
  const f = state.filters;
  const on = ["tier", "channel", "category"].filter((k) => f[k] !== "all").length;
  root.innerHTML = `<div class="bar"><input id="search" type="search" placeholder="找品牌或商品" aria-label="找品牌或商品" value="${esc(state.search)}" enterkeyhint="search" />
    <button type="button" class="btn ${on ? "on" : ""}" data-action="filter">篩選${on ? ` ${on}` : ""}</button><button type="button" class="btn" data-action="more">更多</button></div>
    <p id="summary">${summaryHtml(state)}</p><ul class="rows" id="rows"></ul>`;
  renderRows(root, state);
}

export function renderRows(root, state) {
  const items = filtered(state);
  root.querySelector("#rows").innerHTML = items.map((p) => productRow(p, state)).join("") || '<li class="empty">找不到符合的商品，換個關鍵字或清除篩選看看。</li>';
}

export function filterSheet({ products, filters }) {
  const cats = [["all", "全部"], ...[...new Set(products.map((p) => p.category))].map((c) => [c, c])];
  const group = (key, title, opts) => `<h3>${title}</h3><div class="chips">${opts.map(([v, t]) => `<button type="button" class="btn ${filters[key] === v ? "on" : ""}" aria-pressed="${filters[key] === v}" data-filter="${key}" data-value="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
  return `<h2>篩選</h2>${group("tier", "推薦", TIERS)}${group("channel", "哪裡買", CHANNELS)}${group("category", "種類", cats)}${group("sort", "排序", SORTS)}
    <div class="acts"><button type="button" class="btn" data-action="reset-filter">清除篩選</button><button type="button" class="btn main" data-action="close">看結果</button></div>`;
}

export function detailSheet(p, state) {
  const { list, stores } = state;
  const bought = !!list.bought[p.id];
  const wanted = isWanted(p, list);
  const at = (key) => stores.filter((s) => s[key].includes(p.id)).map((s) => `<li>${esc(s.name)}<span class="muted">（${AREA_NAME[s.area]}）</span></li>`).join("");
  const sure = at("confirmed");
  const maybe = at("maybe");
  return `<h2>${esc(p.brand)}</h2><p>${esc(p.name)}</p><img class="photo" src="${p.image}" alt="${esc(p.brand)} ${esc(p.name)} 包裝" />
    <p><b>${esc(p.priceDisplay)}</b></p>${p.priceTwdNote ? `<p class="muted">${esc(p.priceTwdNote)}</p>` : ""}
    <div class="acts"><button type="button" class="btn ${bought ? "on" : "main"}" data-action="bought" data-id="${p.id}" aria-pressed="${bought}">${bought ? "✓ 已買到" : "買到了"}</button>
    ${p.wifePick ? "" : `<button type="button" class="btn ${wanted ? "on" : ""}" data-action="want" data-id="${p.id}" aria-pressed="${wanted}">${wanted ? "✓ 想買" : "＋ 想買"}</button>`}
    ${wanted ? `<span class="qty"><button type="button" data-action="less" data-id="${p.id}" aria-label="減少數量">−</button><output>${list.want[p.id] || 1}</output><button type="button" data-action="plus" data-id="${p.id}" aria-label="增加數量">＋</button></span>` : ""}</div>
    ${p.warning ? `<p class="warn">⚠️ ${esc(p.warning)}</p>` : ""}
    <h3>怎麼認</h3><p>${esc(p.tips)}</p><h3>為什麼推薦</h3><p>${esc(p.reason)}</p>
    <h3>哪裡買</h3><p class="muted">${esc(p.channel)}</p>${sure ? `<p><b>確定有賣</b></p><ul>${sure}</ul>` : ""}${maybe ? `<p><b>可能有賣</b></p><ul>${maybe}</ul>` : ""}${sure || maybe ? "" : "<p>行程附近沒有找到固定販售的店。</p>"}
    <h3>推薦來源</h3><p class="muted">${esc(p.sources.join("、"))}</p>`;
}

export function moreSheet({ avoidList, rate }) {
  return `<h2>更多</h2><h3>印尼盾換台幣</h3><div class="rate"><label for="idr">Rp</label><input id="idr" type="number" inputmode="numeric" min="0" step="1000" value="100000" /><b id="twd">≈ NT$ ${Math.round(100000 * rate)}</b></div>
    <div class="rate" style="margin-top:8px"><label for="rate">匯率</label><input id="rate" type="number" inputmode="decimal" min="0" step="0.00001" value="${rate}" /></div>
    <h3>清單</h3><div class="chips"><button type="button" class="btn" data-action="csv">匯出表格</button><button type="button" class="btn" data-action="print">列印</button><button type="button" class="btn" data-action="clear">清除所有勾選</button></div>
    <h3>避雷清單</h3><ul>${avoidList.map((a) => `<li><b>${esc(a.item)}</b><br><span class="muted">${esc(a.reason)}</span></li>`).join("")}</ul>`;
}
