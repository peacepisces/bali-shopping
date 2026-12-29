import { DAYS } from "./trip.js";

// 截圖裡的商品（wifePick）預設想買，取消的記在 list.skip
export const isWifePick = (p, list) => p.wifePick && !list.skip?.[p.id];
export const isWanted = (p, list) => !!(isWifePick(p, list) || list.want[p.id]);

export function setWanted(p, list, on) {
  const want = { ...list.want };
  const skip = { ...list.skip };
  if (on) {
    delete skip[p.id];
    if (!p.wifePick) want[p.id] ||= 1;
  } else {
    delete want[p.id];
    if (p.wifePick) skip[p.id] = true;
  }
  return { ...list, want, skip };
}

export function pickDefaultDate(now) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return DAYS.some((d) => d.date === today) ? today : DAYS[0].date;
}

export function storesForDay(stores, date) {
  const day = DAYS.find((d) => d.date === date);
  return day.slots.flatMap((slot) =>
    stores
      .filter((s) => !s.offRoute && s.area === slot.area)
      .map((store) => ({ store, slot, open: store.hours ? store.hours[0] < slot.to && store.hours[1] > slot.from : null }))
  );
}

// 把當天的店分成「順路的」（依路線順序）和其他
export function routeForDay(stores, date, places = []) {
  const all = storesForDay(stores, date);
  const stops = DAYS.find((d) => d.date === date).stops.map((stop) => ({ ...stop, items: (stop.stores || []).map((id) => all.find((x) => x.store.id === id)).filter(Boolean), options: (stop.picks || []).map((id) => places.find((x) => x.id === id)).filter(Boolean).map((store) => ({ store, open: null })) }));
  const planned = new Set(stops.flatMap((s) => s.items));
  return { stops, others: all.filter((x) => !planned.has(x)) };
}

// 這個地點排在哪幾天，例如「12/31 早餐」
export const daysOf = (id) => DAYS.flatMap((d) => d.stops.filter((s) => [s.stores, s.picks, s.spots].some((x) => x?.includes(id))).map((s) => `${d.label} ${s.when}`));

// 今天之後，最後一次能買到的店：先找排進路線的，再找附近的；確定有賣的優先
export function lastChance(id, stores, date) {
  const visits = DAYS.filter((d) => d.date >= date).reverse().flatMap((day) => {
    const { stops, others } = routeForDay(stores, day.date);
    const mark = (planned) => (x) => ({ day, store: x.store, planned, open: x.open });
    return [...stops.flatMap((s) => s.items).map(mark(true)), ...others.map(mark(false))].filter((x) => x.open !== false);
  });
  const find = (key, planned) => visits.find((v) => v.planned === planned && v.store[key].includes(id));
  const v = find("confirmed", true) || find("maybe", true) || find("confirmed", false) || find("maybe", false);
  return v ? { day: v.day, store: v.store, planned: v.planned, sure: v.store.confirmed.includes(id) } : null;
}

export function productsForStore(store, products, list, showAll) {
  const pick = (ids) =>
    products
      .filter((p) => ids.includes(p.id) && (showAll || isWanted(p, list)))
      .sort((a, b) => !!list.bought[a.id] - !!list.bought[b.id] || isWanted(b, list) - isWanted(a, list));
  return { confirmed: pick(store.confirmed), maybe: pick(store.maybe.filter((id) => !store.confirmed.includes(id))) };
}

// listed：必買清單裡有沒有這家的商品；sure、maybe：還沒買到的想買商品數
export function storeStats(store, products, list) {
  const { confirmed, maybe } = productsForStore(store, products, list, false);
  const left = (ps) => ps.filter((p) => !list.bought[p.id]).length;
  return { listed: store.confirmed.length + store.maybe.length > 0, wanted: confirmed.length + maybe.length, sure: left(confirmed), maybe: left(maybe) };
}

export function distanceMeters(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export function sortByDistance(stores, pos) {
  return stores
    .map((store) => ({ store, meters: store.lat === null ? null : distanceMeters(pos, store) }))
    .sort((a, b) => (a.meters ?? Infinity) - (b.meters ?? Infinity));
}

export const isInBali = (pos) => pos.lat > -8.9 && pos.lat < -8 && pos.lng > 114.4 && pos.lng < 115.8;

export const showPerishableTip = (product, date) => product.perishable && date >= "2027-01-04" && date <= "2027-01-05";

export function isOpenAt(store, now) {
  if (!store.hours) return null;
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return store.hours[0] <= t && t < store.hours[1];
}
