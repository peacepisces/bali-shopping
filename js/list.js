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
  if (saved) return { want: isObj(saved.want) ? saved.want : {}, bought: isObj(saved.bought) ? saved.bought : {}, skip: isObj(saved.skip) ? saved.skip : {}, note: isObj(saved.note) ? saved.note : {} };
  return { want: read(storage, OLD_KEY) || {}, bought: {}, skip: {}, note: {} };
}

// 套用對方的清單前先留一份，才能復原
const BACKUP_KEY = "bali2026_list_before_share";
export const loadBackup = (storage) => (storage ? read(storage, BACKUP_KEY) : null);
export function saveBackup(storage, list) {
  try {
    list ? storage.setItem(BACKUP_KEY, JSON.stringify(list)) : storage.removeItem(BACKUP_KEY);
  } catch { /* 存不了就只能這次復原 */ }
}

export function saveList(storage, list) {
  try {
    storage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
