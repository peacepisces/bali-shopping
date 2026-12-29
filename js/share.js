// 把清單放進連結的 # 後面。這段不會送到伺服器，只有拿到連結的人看得到。
export const NOTE_MAX = 200;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// 商品 id 的短代號，讓連結短一點
export function shortId(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36).padStart(4, "0").slice(-4);
}

export function encodeList({ want, bought, skip, note }) {
  const short = (o) => Object.fromEntries(Object.entries(o).map(([id, v]) => [shortId(id), v]));
  const text = JSON.stringify({ v: 1, w: short(want), b: Object.keys(bought).map(shortId), s: Object.keys(skip).map(shortId), n: short(note) });
  const bin = Array.from(new TextEncoder().encode(text), (x) => String.fromCharCode(x)).join("");
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// 連結不完整或不是我們的格式時回傳 null；不認得的商品略過
export function decodeList(text, products) {
  try {
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (data?.v !== 1) return null;
    const list = { want: {}, bought: {}, skip: {}, note: {} };
    const has = (v, k) => Array.isArray(v) && v.includes(k);
    for (const { id } of products) {
      const k = shortId(id);
      const qty = isObj(data.w) && Number(data.w[k]);
      if (qty >= 1) list.want[id] = Math.min(999, Math.floor(qty));
      if (has(data.b, k)) list.bought[id] = true;
      if (has(data.s, k)) list.skip[id] = true;
      const n = isObj(data.n) && data.n[k];
      if (typeof n === "string" && n.trim()) list.note[id] = n.slice(0, NOTE_MAX);
    }
    return list;
  } catch {
    return null;
  }
}

// 想買的照對方；買到的合在一起；備註以對方為準，對方沒寫的保留自己的
export const mergeList = (mine, theirs) => ({
  want: { ...theirs.want },
  skip: { ...theirs.skip },
  bought: { ...mine.bought, ...theirs.bought },
  note: { ...mine.note, ...theirs.note },
});
