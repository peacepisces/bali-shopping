import { isWanted, lastChance, pickDefaultDate } from "./logic.js";
import { esc } from "./products-view.js";

// 商品的 pack：checked 放托運、hand 手提、look 看成分、here 在當地喝完；沒寫就是都可以
const PACK = {
  look: ["🔍 先看成分，有肉就別帶", "含肉塊、肉乾的不能帶回台灣。"],
  checked: ["🧳 放托運", "液體和膏狀物。單瓶 100ml 以下也能手提，但要全部裝進一個 1 公升夾鏈袋。"],
  hand: ["🤲 手提，別壓到", "容易碎，也放不久，回家先吃。"],
  here: ["🥤 在峇里島喝完", "很重，不用帶回家。"],
  any: ["👌 托運、手提都可以", "易碎的夾在衣服中間。"],
};
export const packOf = (p) => PACK[p.pack || "any"][0];
const packKey = (p) => p.pack || "any";

const check = (p, on) => `<li><button type="button" class="check" data-action="bought" data-id="${p.id}" aria-pressed="${on}"><i>✓</i><span><b>${esc(p.brand)}</b> ${esc(p.name)}${on && p.packNote ? `<small>${esc(p.packNote)}</small>` : ""}</span></button></li>`;
const checks = (ps, on) => `<ul class="checks">${ps.map((p) => check(p, on)).join("")}</ul>`;

function leftHtml(ps, stores) {
  if (!ps.length) return "<p>✓ 想買的都買到了。</p>";
  const today = pickDefaultDate(new Date());
  const groups = new Map();
  for (const p of ps) {
    const v = lastChance(p.id, stores, today);
    const far = stores.filter((s) => s.offRoute && [...s.confirmed, ...s.maybe].includes(p.id)).map((s) => s.name);
    const title = v ? `${v.day.label} ${v.store.name}` : far.length ? `不順路：${far.join("、")}` : "行程附近沒找到固定賣的店";
    const g = groups.get(title) || { title, order: v ? `${v.day.date}${v.planned ? 0 : 1}` : "9", planned: v?.planned, sure: [], maybe: [] };
    (v && !v.sure ? g.maybe : g.sure).push(p);
    groups.set(title, g);
  }
  return [...groups.values()].sort((a, b) => (a.order > b.order) - (a.order < b.order)).map((g) => `<h4>${esc(g.title)}${g.planned === false ? '<span class="muted">在附近，沒排進路線</span>' : ""}</h4>
    ${g.sure.length ? checks(g.sure, false) : ""}${g.maybe.length ? `<p class="muted">可能有賣，以現場為準：</p>${checks(g.maybe, false)}` : ""}`).join("");
}

function packHtml(ps) {
  if (!ps.length) return '<p class="muted">標成「買到」的商品會出現在這裡，告訴你要放托運還是手提。</p>';
  return Object.entries(PACK).map(([key, [title, hint]]) => {
    const own = ps.filter((p) => packKey(p) === key);
    return own.length ? `<section data-pack="${key}"><h4>${title}</h4><p class="muted">${hint}</p>${checks(own, true)}</section>` : "";
  }).join("");
}

const RULES = `<h4>❌ 不能帶</h4><ul>
    <li><b>含肉的東西</b>：肉乾、肉鬆、香腸、有肉塊的零食，真空包裝也不行。印尼有非洲豬瘟，帶豬肉製品第一次就罰 20 萬元，再犯 100 萬元；其他肉類罰 1 萬到 100 萬元。</li>
    <li><b>新鮮水果</b>，還有種子、活的植物和泥土。</li></ul>
  <h4>✅ 可以帶，不用申報</h4><ul>
    <li>沒有肉塊的泡麵，沒有肉的餅乾和蛋糕</li><li>果醬、烘焙咖啡豆、茶葉、熟的堅果和花生</li><li>加工過的乾蝦餅</li></ul>
  <h4>⚖️ 每人的量</h4><ul>
    <li>農產和水產品合計 6 公斤，其中茶葉、熟花生各 1 公斤</li><li>酒 1.5 公升免稅（滿 18 歲）</li><li>成藥每種 12 盒，合計 36 盒</li></ul>
  <h4>🧴 手提的液體</h4><p>每瓶 100ml 以下，全部裝進一個 1 公升的透明夾鏈袋。果醬、乳液、磨砂膏也算。精油和含酒精的酊劑，先問航空公司能不能托運。</p>
  <h4>🤔 不確定的時候</h4><p>入境時走紅線主動申報、問檢疫人員，或先丟進機場的農畜產品棄置箱。不要直接走出去。</p>
  <p class="muted">2026/12/29 查的，以官方最新公告為準：<a target="_blank" rel="noopener" href="https://www.aphia.gov.tw/ws.php?id=16354">防檢署</a>　<a target="_blank" rel="noopener" href="https://law-out.mof.gov.tw/LawContent.aspx?id=FL006260">海關限量</a></p>`;

export function homeSheet({ products, stores, list }) {
  const left = products.filter((p) => isWanted(p, list) && !list.bought[p.id]);
  const got = products.filter((p) => list.bought[p.id]);
  return `<h2>🧳 回家前檢查</h2><p class="muted">點一下就能標成買到，再點一次取消。</p>
    <h3>1. 還沒買到（${left.length}）</h3><div id="homeLeft">${leftHtml(left, stores)}</div>
    <h3>2. 打包（${got.length}）</h3><div id="homePack">${packHtml(got)}</div>
    <h3>3. 帶回台灣的規定</h3><div id="homeRules">${RULES}</div>`;
}
