// 地圖載不出來時所有方法都不做事，清單照常使用
const NOOP = { setStores() {}, setCounts() {}, setPosition() {}, select() {}, reopen() {}, destroy() {} };

export function createMap(el, onSelect, onStatus) {
  const L = window.L;
  if (!L) { onStatus(false); return NOOP; }
  const touch = matchMedia("(pointer: coarse)").matches;
  const map = L.map(el, { dragging: !touch, scrollWheelZoom: false, doubleClickZoom: false, zoomControl: true }).setView([-8.58, 115.2], 11);
  map.attributionControl.setPrefix(false);
  let loaded = false;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' })
    .on("tileload", () => { if (!loaded) { loaded = true; onStatus(true); } })
    .on("tileerror", () => { if (!loaded) onStatus(false); })
    .addTo(map);
  let pins = new Map();
  let me = null;
  let focus = [];
  const fit = (pts, maxZoom) => { if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom, animate: false }); };
  // 標記疊在一起時先放大，免得點到旁邊的店
  const tap = (pin) => {
    const at = (p) => map.latLngToContainerPoint(p.marker.getLatLng());
    const group = [...pins.values()].filter((p) => at(p).distanceTo(at(pin)) < 28);
    if (group.length > 1 && map.getZoom() < 18) {
      const before = map.getZoom();
      fit(group.map((p) => p.marker.getLatLng()), 18);
      if (map.getZoom() <= before) map.setView(pin.marker.getLatLng(), before + 1, { animate: false });
    } else onSelect(pin.id);
  };
  const icon = (id, count, on) => L.divIcon({ className: "pin-wrap", iconSize: [44, 44], html: `<span class="pin ${count ? "" : "zero"} ${on ? "on" : ""}" data-pin="${id}">${count}</span>` });
  const draw = (pin, count, on) => {
    pin.count = count;
    pin.on = on;
    pin.marker.setIcon(icon(pin.id, count, on)).setZIndexOffset(on ? 1000 : count * 10);
  };
  return {
    setStores(items, points) {
      pins.forEach((p) => p.marker.remove());
      pins = new Map();
      for (const { store, count } of items) {
        if (store.lat === null) continue;
        const marker = L.marker([store.lat, store.lng], { icon: icon(store.id, count, false), title: store.name, alt: `${store.name}，${count} 項想買` }).addTo(map).on("click", () => tap(pins.get(store.id)));
        pins.set(store.id, { id: store.id, marker, count, on: false });
      }
      focus = points;
      fit(focus, 16);
    },
    setCounts(counts) { pins.forEach((p) => { if (p.count !== counts[p.id]) draw(p, counts[p.id], p.on); }); },
    setPosition(pos) {
      me?.remove();
      me = pos ? L.circleMarker([pos.lat, pos.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#2b7de9", fillOpacity: 1 }).addTo(map) : null;
    },
    select(id) {
      pins.forEach((p) => { if (p.on !== (p.id === id)) draw(p, p.count, p.id === id); });
      if (pins.has(id)) map.panTo(pins.get(id).marker.getLatLng(), { animate: false });
    },
    reopen() { map.invalidateSize({ animate: false }); fit(focus, 16); },
    destroy() { map.remove(); },
  };
}
