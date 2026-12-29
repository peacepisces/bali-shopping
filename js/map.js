// 地圖載不出來時所有方法都不做事，清單照常使用
const NOOP = { showStop() {}, setStores() {}, setStates() {}, setPosition() {}, select() {}, reopen() {}, destroy() {} };

export function createMap(el, onSelect, onStatus) {
  const L = window.L;
  if (!L) { onStatus(false); return NOOP; }
  const touch = matchMedia("(pointer: coarse)").matches;
  const map = L.map(el, { dragging: !touch, scrollWheelZoom: false, doubleClickZoom: false, zoomControl: true, zoomSnap: 0.25 }).setView([-8.58, 115.2], 11);
  map.attributionControl.setPrefix(false);
  let loaded = false;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' })
    .on("tileload", () => { if (!loaded) { loaded = true; onStatus(true); } })
    .on("tileerror", () => { if (!loaded) onStatus(false); })
    .addTo(map);
  let pins = new Map();
  let me = null;
  let focus = [];
  let route = L.layerGroup().addTo(map);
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
  const icon = (pin) => L.divIcon({ className: "pin-wrap", iconSize: [44, 44], html: `<span class="pin k-${pin.kind} ${pin.active ? "" : "quiet"} ${pin.on ? "on" : ""}" data-pin="${pin.id}">${pin.icon}</span>` });
  const draw = (pin) => pin.marker.setIcon(icon(pin)).setZIndexOffset(pin.on ? 1000 : pin.active ? 100 : 0);
  return {
    // stops：[{ at, no, near }]，near 是點下去要放大的範圍；同一個地點的號碼寫在一起
    setStores(items, points, stops = []) {
      route.clearLayers();
      if (stops.length > 1) L.polyline(stops.map((s) => s.at), { className: "route", color: "#b0431f", weight: 4, dashArray: "2 9", interactive: false }).addTo(route);
      for (const at of new Set(stops.map((s) => s.at))) {
        const same = stops.filter((s) => s.at === at);
        const no = same.map((s) => s.no).join("・");
        L.marker(at, { icon: L.divIcon({ className: "pin-wrap", iconSize: [44, 44], iconAnchor: [22, 48], html: `<span class="stop-pin" data-stop-pin>${no}</span>` }), title: same.map((s) => s.name).join("、"), alt: `第 ${no} 站`, zIndexOffset: 500 })
          .addTo(route).on("click", () => fit(same.flatMap((s) => s.near), 16));
      }
      pins.forEach((p) => p.marker.remove());
      pins = new Map();
      for (const { store, active } of items) {
        if (store.lat === null) continue;
        const pin = { id: store.id, icon: store.icon, kind: store.kind || "shop", active, on: false };
        pin.marker = L.marker([store.lat, store.lng], { icon: icon(pin), title: store.name, alt: store.name }).addTo(map).on("click", () => tap(pin));
        draw(pin);
        pins.set(store.id, pin);
      }
      focus = points;
      fit(focus, 16);
    },
    showStop(points) { fit(points, 16); },
    setStates(active) { pins.forEach((p) => { if (p.id in active && p.active !== active[p.id]) { p.active = active[p.id]; draw(p); } }); },
    setPosition(pos) {
      me?.remove();
      me = pos ? L.circleMarker([pos.lat, pos.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#2b7de9", fillOpacity: 1 }).addTo(map) : null;
    },
    select(id) {
      pins.forEach((p) => { if (p.on !== (p.id === id)) { p.on = p.id === id; draw(p); } });
      if (pins.has(id)) map.panTo(pins.get(id).marker.getLatLng(), { animate: false });
    },
    reopen() { map.invalidateSize({ animate: false }); fit(focus, 16); },
    destroy() { map.remove(); },
  };
}
