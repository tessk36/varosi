// Közeli helyek a játékosok térképén (OpenStreetMap / Overpass): éttermek, kocsmák, vendéglátás, nyilvános WC.
import { $, $$, esc, ls, onCleanup } from "./ui.js";
import { distance, fmtDist } from "./geo.js";
import { overpass, nominatimNear } from "./osm.js";

export const POI_CATS = {
  restaurant: { label: "Éttermek", short: "Étterem", color: "#b5543a", glyph: "🍴", q: 'nwr["amenity"~"^(restaurant|fast_food|food_court)$"]' },
  pub: { label: "Kocsmák, bárok, sörözők", short: "Kocsma / bár", color: "#c98a12", glyph: "🍺", q: 'nwr["amenity"~"^(pub|bar|biergarten)$"]' },
  cafe: { label: "Kávézó, cukrászda, pékség, fagyi, büfé", short: "Vendéglátás", color: "#6f4a2f", glyph: "☕", q: 'nwr["amenity"~"^(cafe|ice_cream)$"];nwr["shop"~"^(bakery|pastry|confectionery)$"]' },
  toilets: { label: "Nyilvános WC", short: "Nyilvános WC", color: "#2563eb", glyph: "WC", q: 'nwr["amenity"="toilets"]' }
};
const SUBTYPE = { restaurant: "étterem", fast_food: "gyorsétterem", food_court: "ételudvar", pub: "kocsma", bar: "bár", biergarten: "sörkert",
  cafe: "kávézó", ice_cream: "fagylaltozó", bakery: "pékség", pastry: "cukrászda", confectionery: "cukrászda", toilets: "nyilvános WC" };
const FALLBACK_TERMS = ["restaurant", "fast food", "pub", "bar", "cafe", "bakery", "ice cream", "toilets"];

function catOf(tags) {
  if (tags.amenity === "toilets") return "toilets";
  if (/^(pub|bar|biergarten)$/.test(tags.amenity)) return "pub";
  if (/^(cafe|ice_cream)$/.test(tags.amenity) || /^(bakery|pastry|confectionery)$/.test(tags.shop)) return "cafe";
  return "restaurant";
}
const yn = v => v === "yes" ? "igen" : v === "no" ? "nem" : v === "limited" ? "részben" : v || "";

/**
 * POI réteg egy Leaflet térképre.
 * mount: a térkép alatti doboz, ahol a kapcsolók és a lista megjelenik.
 * getCenter(): a keresés középpontja (saját hely vagy állomás).
 */
export function poiLayer(map, mount, getCenter) {
  if (!map || !window.L || !mount) return { refresh() {} };
  const pref = ls.get("kv-poi", { on: { restaurant: true, pub: true, cafe: true, toilets: true }, r: 500, list: false });
  const layers = Object.fromEntries(Object.keys(POI_CATS).map(k => [k, L.layerGroup()]));
  Object.entries(layers).forEach(([k, l]) => { if (pref.on[k]) l.addTo(map); });
  let items = [], lastCenter = null, loading = false, err = "", ctrl = null;
  const markers = new Map();

  mount.innerHTML = `<div class="poibox">
    <div class="poi-toggles" role="group" aria-label="Közeli helyek kategóriái">${Object.entries(POI_CATS).map(([k, c]) =>
      `<button type="button" class="poi-t ${pref.on[k] ? "on" : ""}" data-k="${k}" aria-pressed="${!!pref.on[k]}" style="--c:${c.color}"><span class="poi-dot">${c.glyph}</span><span>${c.short}</span><b class="num" data-n="${k}">–</b></button>`).join("")}</div>
    <div class="poi-row"><label for="poiR" class="small">Sugár</label>
      <select id="poiR">${[300, 500, 800].map(r => `<option value="${r}" ${pref.r === r ? "selected" : ""}>${r} m</option>`).join("")}</select>
      <span class="small muted" id="poiState"></span></div>
    <details class="poi-list" ${pref.list ? "open" : ""}><summary>Közeli helyek listája</summary><ol id="poiList"></ol></details>
  </div>`;

  $$(".poi-t", mount).forEach(b => b.onclick = () => {
    const k = b.dataset.k; pref.on[k] = !pref.on[k]; ls.set("kv-poi", pref);
    b.classList.toggle("on", pref.on[k]); b.setAttribute("aria-pressed", pref.on[k]);
    pref.on[k] ? layers[k].addTo(map) : layers[k].remove();
    renderList();
  });
  $("#poiR", mount).onchange = e => { pref.r = +e.target.value; ls.set("kv-poi", pref); load(true); };
  $(".poi-list", mount).addEventListener("toggle", e => { pref.list = e.target.open; ls.set("kv-poi", pref); });

  const icon = k => L.divIcon({ className: "poi-pin", html: `<span style="--c:${POI_CATS[k].color}">${POI_CATS[k].glyph}</span>`, iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12] });

  function popup(x) {
    const c = POI_CATS[x.cat], t = x.tags;
    const rows = [];
    rows.push(`<span class="poi-cat" style="--c:${c.color}">${esc(SUBTYPE[t.amenity] || SUBTYPE[t.shop] || c.short)}</span> · ${fmtDist(x.dist)}`);
    if (x.addr) rows.push(esc(x.addr));
    if (t.opening_hours) rows.push(`<b>Nyitva:</b> ${esc(t.opening_hours)}`);
    if (x.cat === "toilets") {
      const fee = t.fee === "yes" ? `díjas${t.charge ? ` (${esc(t.charge)})` : ""}` : t.fee === "no" ? "ingyenes" : "díj: nincs adat";
      rows.push(`<b>${fee}</b>`);
      if (t.wheelchair) rows.push(`Akadálymentes: ${esc(yn(t.wheelchair))}`);
      if (t.changing_table) rows.push(`Pelenkázó: ${esc(yn(t.changing_table))}`);
    }
    const gm = `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}&travelmode=walking`;
    return `<div class="poi-pop"><b>${esc(x.name)}</b><br>${rows.join("<br>")}<br><a href="${gm}" target="_blank" rel="noopener">Útvonal ide (Google Térkép)</a></div>`;
  }

  function draw() {
    Object.values(layers).forEach(l => l.clearLayers()); markers.clear();
    items.forEach(x => { const m = L.marker([x.lat, x.lon], { icon: icon(x.cat), keyboard: false }).bindPopup(() => popup(x)); m.addTo(layers[x.cat]); markers.set(x.id, m); });
    Object.keys(POI_CATS).forEach(k => { const n = $(`[data-n="${k}"]`, mount); if (n) n.textContent = items.filter(x => x.cat === k).length; });
    renderList();
  }
  function renderList() {
    const ol = $("#poiList", mount); if (!ol) return;
    const vis = items.filter(x => pref.on[x.cat]).slice(0, 40);
    ol.innerHTML = vis.length ? vis.map(x => `<li><button type="button" data-id="${x.id}"><span class="poi-dot sm" style="--c:${POI_CATS[x.cat].color}">${POI_CATS[x.cat].glyph}</span>
      <span class="poi-nm">${esc(x.name)}<span class="small muted">${esc(POI_CATS[x.cat].short)}${x.cat === "toilets" && x.tags.fee ? x.tags.fee === "no" ? " · ingyenes" : " · díjas" : ""}</span></span><span class="num small">${fmtDist(x.dist)}</span></button></li>`).join("")
      : `<li class="muted small">${loading ? "Betöltés…" : err || "Nincs találat ebben a körzetben."}</li>`;
    $$("button[data-id]", ol).forEach(b => b.onclick = () => {
      const x = items.find(i => i.id === b.dataset.id), m = markers.get(b.dataset.id); if (!x || !m) return;
      if (!pref.on[x.cat]) { pref.on[x.cat] = true; layers[x.cat].addTo(map); $(`.poi-t[data-k="${x.cat}"]`, mount)?.classList.add("on"); }
      map.setView([x.lat, x.lon], Math.max(map.getZoom(), 18)); m.openPopup();
      map.getContainer().scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
  const state = t => { const s = $("#poiState", mount); if (s) s.textContent = t; };

  async function load(force = false) {
    const c = getCenter(); if (!c) { state("Hely meghatározása…"); return; }
    if (!force && lastCenter && distance(c.lat, c.lon, lastCenter.lat, lastCenter.lon) < 150) return;
    if (loading) return;
    lastCenter = { ...c }; loading = true; err = ""; state("Közeli helyek betöltése…"); renderList();
    const r = pref.r;
    const q = `[out:json][timeout:20];(${Object.values(POI_CATS).map(x => x.q.split(";").map(s => `${s}(around:${r},${c.lat},${c.lon});`).join("")).join("")});out center tags 300;`;
    ctrl?.abort(); ctrl = new AbortController();
    let els = null;
    const data = await overpass(q, { signal: ctrl.signal });
    if (data) els = data.elements;
    else if (!ctrl.signal.aborted) {
      state("A fő térképszerver túlterhelt, tartalék keresés…");
      els = await nominatimNear(FALLBACK_TERMS, c.lat, c.lon, r, { signal: ctrl.signal });
      if (!els.length) els = null;
    }
    if (ctrl.signal.aborted) { loading = false; return; }
    loading = false;
    if (!els) { err = "A közeli helyek most nem tölthetők be (OpenStreetMap-szerver). Később újrapróbálja."; state(err); lastCenter = null; draw(); return; }
    const data2 = { elements: els };
    const seen = new Set();
    items = data2.elements.map(el => {
      const t = el.tags || {}, lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
      const cat = catOf(t);
      return { id: `${el.type}${el.id}`, cat, tags: t, lat, lon, name: t.name || t["name:hu"] || (cat === "toilets" ? "Nyilvános WC" : SUBTYPE[t.amenity] || SUBTYPE[t.shop] || "Hely"),
        addr: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "), dist: distance(c.lat, c.lon, lat, lon) };
    }).filter(x => isFinite(x.lat) && x.dist <= r * 1.45 && (x.tags.amenity || x.tags.shop) && !seen.has(x.id) && seen.add(x.id)).sort((a, b) => a.dist - b.dist);
    state(`${items.length} hely ${r} m-en belül · OpenStreetMap`);
    draw();
  }
  onCleanup(() => ctrl?.abort());
  return { refresh: load };
}
