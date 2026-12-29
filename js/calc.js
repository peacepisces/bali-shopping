// 匯率計算機的算式與換算，不碰畫面。rates 都是「1 美金等於多少」
export const CURS = ["IDR", "TWD", "USD"];
export const SYM = { IDR: "Rp", TWD: "NT$", USD: "US$" };
export const START = { cur: "IDR", expr: "0", fresh: true }; // fresh：下一個數字會重新開始，不接在後面

const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const convert = (value, from, to, rates) => (value / rates[from]) * rates[to];

export function fmtNum(value, dec) {
  if (!Number.isFinite(value)) return "—";
  const [int, frac] = Math.abs(value).toFixed(dec).split(".");
  return (value < 0 ? "−" : "") + group(int) + (frac ? `.${frac}` : "");
}
export function fmtAmount(value, cur) {
  const abs = Math.abs(value);
  if (cur === "IDR") return fmtNum(value, abs > 0 && abs < 10 ? 2 : 0);
  if (cur === "USD") return fmtNum(value, abs > 0 && abs < 0.01 ? 4 : 2);
  return fmtNum(value, abs >= 10000 ? 0 : 2);
}
export const fmtExpr = (expr) => expr
  .replace(/(\d+)((?:\.\d*)?)/g, (_, int, frac) => group(int) + frac)
  .replace(/[-+*/]/g, (op) => ` ${{ "-": "−", "+": "+", "*": "×", "/": "÷" }[op]} `).trim();

// 先乘除後加減；「a + b%」是加上 a 的百分之 b；最後多按的運算符號先不算
export function evaluate(expr) {
  const tokens = expr.replace(/(\d|\.|%)[-+*/]$/, "$1").match(/(?:^-)?[\d.]+%?|[-+*/]/g) || [];
  if (!/\d/.test(tokens[0] || "")) return NaN;
  const num = (t) => parseFloat(t) / (t.endsWith("%") ? 100 : 1);
  const terms = [{ op: "+", value: num(tokens[0]), pct: tokens[0].endsWith("%") }];
  for (let i = 1; i + 1 < tokens.length; i += 2) {
    const op = tokens[i], t = tokens[i + 1], last = terms[terms.length - 1];
    if (op === "*" || op === "/") { last.value = op === "*" ? last.value * num(t) : last.value / num(t); last.pct = false; }
    else terms.push({ op, value: num(t), pct: t.endsWith("%") });
  }
  return terms.reduce((sum, { op, value, pct }, i) => {
    const v = pct && i ? sum * value : value;
    return op === "+" ? sum + v : sum - v;
  }, 0);
}

function plain(value, cur) {
  const s = String(Number(value.toFixed(cur === "IDR" ? 0 : 2)));
  return s === "-0" ? "0" : s;
}

// 按一個鍵，回傳新的狀態
export function press(state, key) {
  const { cur, expr, fresh } = state;
  const to = (e, f = false) => ({ cur, expr: e, fresh: f });
  const last = expr.match(/\d+(?:\.\d*)?%?$/)?.[0];
  if (key === "C") return to("0", true);
  if (key === "back") { const e = expr.slice(0, -1); return to(!e || e === "-" ? "0" : e); }
  if (/^\d+$/.test(key)) {
    const digits = key === "000" ? "0" : key;
    if (fresh || expr === "0") return to(digits);
    if (!last) return to(expr + digits);
    if (last.endsWith("%") || last.length + key.length > 15) return state;
    return last === "0" ? to(expr.slice(0, -1) + digits) : to(expr + key);
  }
  if (key === ".") {
    if (fresh) return to("0.");
    if (!last) return to(`${expr}0.`);
    return /[.%]/.test(last) ? state : to(`${expr}.`);
  }
  if (key === "%") return last && !last.endsWith("%") ? to(`${expr}%`) : state;
  if (key === "=") {
    const v = evaluate(expr);
    return Number.isFinite(v) ? to(plain(v, cur), true) : { ...state, error: true };
  }
  if (expr === "-" || (expr === "0" && fresh && key === "-")) return to("-");
  return to(/[-+*/]$/.test(expr) ? expr.slice(0, -1) + key : expr + key);
}

export function switchTo(state, cur, rates) {
  const v = evaluate(state.expr);
  return { cur, expr: Number.isFinite(v) ? plain(convert(v, state.cur, cur, rates), cur) : "0", fresh: true };
}

// 有加減時，把每一段各自換成另外兩種貨幣，例如「182+36 TWD」
export function processLines(expr, cur, rates) {
  const parts = expr.match(/^-?[^-+]+|[-+][^-+]*/g) || [];
  if (parts.length < 2) return [];
  let before = 0;
  let sofar = "";
  const steps = parts.map((part, i) => {
    sofar += part;
    if (i && part.length === 1) return { op: part, value: null }; // 這一段還沒輸入
    const total = evaluate(sofar);
    const value = i ? Math.abs(total - before) : total;
    before = total;
    return { op: i ? part[0] : "", value };
  });
  return CURS.filter((c) => c !== cur).map((c) => `${steps.map(({ op, value }) => {
    if (value === null) return op;
    const v = convert(value, cur, c, rates);
    return op + fmtNum(v, c === "IDR" || (c === "TWD" && Math.abs(v) >= 10) ? 0 : 2);
  }).join("")} ${c}`);
}
