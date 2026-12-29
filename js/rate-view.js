import { CURS, SYM, START, convert, evaluate, fmtAmount, fmtExpr, fmtNum, press, processLines, switchTo } from "./calc.js";

const NAME = { IDR: "印尼盾", TWD: "台幣", USD: "美金" };
const COMMON = [10000, 20000, 50000, 100000, 200000, 500000, 1000000];
const API = "https://open.er-api.com/v6/latest/USD"; // 免費，一天更新一次，條件是頁面上要附來源連結
const KEY = "bali2026_rate_v1";
const HOURS = 3600 * 1000;
const KEYS = [["C", "C", "clear", "清除"], ["back", "⌫", "op", "退格"], ["%", "%", "op", "百分比"], ["/", "÷", "op", "除"],
  ["7"], ["8"], ["9"], ["*", "×", "op", "乘"], ["4"], ["5"], ["6"], ["-", "−", "op", "減"], ["1"], ["2"], ["3"], ["+", "+", "op", "加"],
  ["000", "000", "small", "三個零"], ["0"], [".", ".", "", "小數點"], ["=", "=", "equals", "等於"]];

// 換分頁再回來，算到一半的還在
let calc = START;
let rates = { USD: 1, TWD: 33.031364, IDR: 18430.876768 }; // 從來沒連過網路時用的
let time = "2026-12-26T00:02:31Z";
let got = 0; // 上次抓到的時間；0 表示用的是內建匯率
let failed = false;
let fetching = false;
let loaded = false;
let toast = () => {};

const $ = (s) => document.querySelector(`#rate ${s}`);
const good = (r) => r?.TWD > 0 && r?.IDR > 0;

function loadSaved() {
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (good(v)) { rates = { USD: 1, TWD: v.TWD, IDR: v.IDR }; time = v.time; got = v.got; }
  } catch { /* 讀不到就用內建的 */ }
}

export async function refreshRate(manual) {
  if (fetching) return;
  fetching = true;
  paint();
  try {
    const res = await fetch(API, { signal: AbortSignal.timeout?.(9000) });
    const data = await res.json();
    if (!good(data.rates)) throw new Error("bad data");
    rates = { USD: 1, TWD: data.rates.TWD, IDR: data.rates.IDR };
    got = Date.now();
    const at = new Date(data.time_last_update_utc);
    time = (Number.isNaN(at.getTime()) ? new Date() : at).toISOString();
    failed = false;
    try { localStorage.setItem(KEY, JSON.stringify({ TWD: rates.TWD, IDR: rates.IDR, time, got })); } catch { /* 存不了就下次再抓 */ }
    if (manual) toast("匯率已更新");
  } catch {
    failed = true;
    if (manual) toast("抓不到新匯率，先用畫面上這個");
  }
  fetching = false;
  paint();
}

function paint() {
  if (!$("#expr")) return; // 已經換到別的分頁
  const old = failed || Date.now() - got > 24 * HOURS;
  $("#rateStatus").textContent = fetching ? "更新中" : !got ? "備用匯率" : old ? "上次的匯率" : "最新匯率";
  $("#rateStatus").classList.toggle("old", !fetching && old);
  $("#rateMain").textContent = `NT$1 = Rp ${fmtNum(rates.IDR / rates.TWD, 1)}`;
  $("#rateMeta").textContent = `US$1 = NT$${fmtNum(rates.TWD, 2)} · ${new Date(time).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })} 的匯率`;
  $("#expr").innerHTML = `<small>${SYM[calc.cur]}</small> ${fmtExpr(calc.expr)}`;
  const lines = processLines(calc.expr, calc.cur, rates);
  $("#process").textContent = lines.join("\n");
  // 算式變長就縮小字，鍵盤才不會被往下推
  $("#expr").style.fontSize = calc.expr.length > 9 ? `${Math.max(15, 28 - (calc.expr.length - 9) * 1.8)}px` : "";
  $("#process").style.fontSize = Math.max(0, ...lines.map((l) => l.length)) > 18 ? "11px" : "";
  const value = evaluate(calc.expr);
  for (const c of CURS) {
    const text = fmtAmount(convert(value, calc.cur, c, rates), c);
    const box = $(`#val-${c}`);
    box.innerHTML = `<small>${SYM[c]}</small> ${text}`;
    box.style.fontSize = text.length > 11 ? `${Math.max(14, 26 - (text.length - 11) * 1.8)}px` : "";
    box.closest(".cur").classList.toggle("on", c === calc.cur);
    $(`[data-switch="${c}"]`).setAttribute("aria-pressed", c === calc.cur);
  }
  document.querySelectorAll("#rate [data-amount]").forEach((row) => {
    for (const c of ["TWD", "USD"]) row.querySelector(`.${c}`).textContent = `${SYM[c]} ${fmtAmount(convert(Number(row.dataset.amount), "IDR", c, rates), c)}`;
  });
}

function input(key) {
  const { error, ...next } = press(calc, key);
  if (error) return toast("算不出來，看一下算式是不是除以 0");
  calc = next;
  paint();
}

export function rateKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("a,.tabs button:not([aria-current])")) return;
  const key = { Enter: "=", Backspace: "back", Escape: "C" }[e.key] || e.key;
  if (!/^(\d|[-+*/%.=C]|back)$/.test(key)) return;
  e.preventDefault();
  input(key);
}

async function copy(cur) {
  const text = fmtAmount(convert(evaluate(calc.expr), calc.cur, cur, rates), cur);
  if (text === "—") return;
  try {
    await navigator.clipboard.writeText(text.replace(/,/g, "").replace("−", "-"));
    toast(`已複製 ${SYM[cur]} ${text}`);
  } catch { toast("這個瀏覽器不能複製"); }
}

export function renderRate(view, say) {
  toast = say;
  if (!loaded) loadSaved();
  view.innerHTML = `<div id="rate">
    <section class="rate-card"><div><b id="rateMain"></b><span id="rateStatus"></span><small id="rateMeta"></small></div><button type="button" class="btn" data-action="rate-refresh" aria-label="更新匯率">↻</button></section>
    <div class="calc-out"><div id="process" aria-live="polite"></div><div id="expr"></div></div>
    ${CURS.map((c) => `<div class="cur"><button type="button" data-switch="${c}" aria-label="用${NAME[c]}輸入"><span>${NAME[c]}<small>${c}</small></span><b id="val-${c}"></b></button><button type="button" class="copy" data-copy="${c}" aria-label="複製${NAME[c]}金額">⧉</button></div>`).join("")}
    <section class="keypad" aria-label="計算機鍵盤">${KEYS.map(([k, text = k, kind = "", label = ""]) => `<button type="button" class="${kind}" data-key="${k}"${label ? ` aria-label="${label}"` : ""}>${text}</button>`).join("")}</section>
    <section class="common"><h2>常用金額 <small>點一列帶入計算機</small></h2>${COMMON.map((n) => `<button type="button" data-amount="${n}"><b>Rp ${fmtNum(n, 0)}</b><span class="TWD"></span><span class="USD"></span></button>`).join("")}</section>
    <p class="muted">刷卡和換錢的匯率會差一點，以店家或銀行為準。</p><a class="source" href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a>
  </div>`;
  $(".keypad").parentElement.addEventListener("click", (e) => {
    const d = e.target.closest("button")?.dataset;
    if (!d) return;
    if (d.key) input(d.key);
    else if (d.copy) copy(d.copy);
    else if (d.switch && d.switch !== calc.cur) { calc = switchTo(calc, d.switch, rates); paint(); }
    else if (d.amount) { calc = { cur: "IDR", expr: d.amount, fresh: true }; paint(); scrollTo({ top: 0, behavior: "smooth" }); }
  });
  paint();
  if (Date.now() - got > 3 * HOURS) refreshRate();
}
