const KEY = "bali2026_list_v4";
const OLD_KEY = "bali_supermarket_checklist_v3";
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function read(storage, key) {
  try {
    const v = JSON.parse(storage.getItem(key) || "null");
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

export function loadList(storage) {
  const saved = read(storage, KEY);
  if (saved) return { want: isObj(saved.want) ? saved.want : {}, bought: isObj(saved.bought) ? saved.bought : {}, skip: isObj(saved.skip) ? saved.skip : {} };
  return { want: read(storage, OLD_KEY) || {}, bought: {}, skip: {} };
}

export function saveList(storage, list) {
  try {
    storage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
