// Útvonaltervező: kiindulási mód → térkép + állomások egymás mellett → beállítások → létrehozás
import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { AGES, THEMES, CATEGORIES, CERT_BGS } from "./routes.js";
import { CATALOG, CATALOG_BY_ID, DISTRICTS, CONF_LABEL, GONE_LABEL, TEMPLATES, CITIES, catalogToStation } from "./catalog.js";
import { distance, routeLength, fmtDist } from "./geo.js";
import { $, $$, esc, ls, app, onCleanup, toast, header, confirmButton, shuffled, makeMap, pinIcon, parsePair, fmtCoord, toCsv, parseCsv, download, slug, km } from "./ui.js";
import { bgPicker } from "./cert.js";
import { overpass, nominatimNear, NOMINATIM_TERMS } from "./osm.js";

const DEF_POINTS = { first: 10, second: 6, later: 3, hint: -3, arrival: "5,3,1", finish: "10,6,3" };
const DEF_SIGNER = { name: "Tanyús István", title: "Játékmester" };
const MODES = {
  template: { label: "Sablonból", desc: "Kész útvonal, előre megírt kérdésekkel. Egy kattintás, és indulhat.", icon: "▦" },
  city: { label: "Település és kerület", desc: "Válaszd ki a várost és a kerületet, majd a listából vagy a térképről a szobrokat.", icon: "⌖" },
  empty: { label: "Üres térkép", desc: "Kattints a térképre oda, ahová állomást szeretnél. Teljesen szabad tervezés.", icon: "＋" },
  finder: { label: "Helykereső", desc: "Szobrok, múzeumok, éttermek, parkok keresése kategória vagy név szerint.", icon: "⌕" }
};

export function emptyDraft() {
  return { v: 2, mode: "", modeDetail: "", templateId: "", city: "Budapest", name: "", nameAuto: true, baseTitle: "Kolodko-vadászat",
    age_group: "adult", radius_m: 10, cert_bg: "klasszikus", cert_title: "Kolodko vadásztúra {év}", signer: { ...DEF_SIGNER },
    points: { ...DEF_POINTS }, start: { name: "Start", lat: "", lon: "", address: "" }, finish: { name: "Cél", lat: "", lon: "", address: "" }, stations: [] };
}
export function templateDraft(id) {
  const t = TEMPLATES.find(x => x.id === id);
  const d = emptyDraft();
  Object.assign(d, { mode: "template", modeDetail: t.name, templateId: t.id, baseTitle: "Kolodko-vadászat", city: t.city,
    start: { ...t.start }, finish: { ...t.finish },
    stations: t.ids.map(i => ({ ...catalogToStation(CATALOG_BY_ID[i]), district: CATALOG_BY_ID[i].district })) });
  return d;
}
// régi (v1) piszkozat átalakítása
function migrate(d) {
  if (!d) return null;
  if (d.v === 2) return d;
  const n = { ...emptyDraft(), ...d, v: 2, mode: d.stations?.length ? "empty" : "", nameAuto: !d.name };
  n.signer ||= { ...DEF_SIGNER }; n.points ||= { ...DEF_POINTS };
  return n;
}

const districtsOf = d => [...new Set(d.stations.map(s => s.district || CATALOG_BY_ID[s.catalogId]?.district).filter(Boolean))]
  .sort((a, b) => Object.keys(DISTRICTS).indexOf(a) - Object.keys(DISTRICTS).indexOf(b));
const pts = d => [d.start, ...d.stations, d.finish].filter(p => isFinite(+p?.lat) && isFinite(+p?.lon) && p.lat !== "" && p.lon !== "");
export function walkKm(d) { return routeLength(pts(d).map(p => ({ lat: +p.lat, lon: +p.lon }))) * 1.3; }

const hasPos = p => p && p.lat !== "" && p.lon !== "" && p.lat != null && isFinite(+p.lat) && isFinite(+p.lon);
// Visszaadja az állomások új sorrendjét (régi indexek tömbje), vagy null-t, ha nincs mit rendezni / nem változik.
// Rögzített végpontok: Start (ha van) és Cél (ha van). Legközelebbi szomszéd + 2-opt javítás.
export function orderStations(d) {
  const S = d.stations, st = hasPos(d.start) ? d.start : null, fi = hasPos(d.finish) ? d.finish : null;
  if (!st && !fi) return null;
  const idx = S.map((_, i) => i).filter(i => hasPos(S[i])), rest = S.map((_, i) => i).filter(i => !hasPos(S[i]));
  if (idx.length < 2) return null;
  const dist = (a, b) => distance(+a.lat, +a.lon, +b.lat, +b.lon);
  const from = st || fi, to = st ? fi : null; // ha csak Cél van, onnan visszafelé építjük, majd megfordítjuk
  let left = idx.slice(), path = [], cur = from;
  while (left.length) {
    let bk = 0; left.forEach((i, k) => { if (dist(cur, S[i]) < dist(cur, S[left[bk]])) bk = k; });
    cur = S[left[bk]]; path.push(left.splice(bk, 1)[0]);
  }
  const P = i => i === -1 ? from : i === -2 ? to : S[i];
  const full = [-1, ...path, ...(to ? [-2] : [])];
  const seg = (a, b) => (a === -2 || b === -2) && !to ? 0 : dist(P(a), P(b));
  for (let improved = true, guard = 0; improved && guard < 200; guard++) {
    improved = false;
    for (let a = 1; a < full.length - 1; a++) for (let b = a + 1; b < full.length - (to ? 1 : 0); b++) {
      const before = seg(full[a - 1], full[a]) + (b + 1 < full.length ? seg(full[b], full[b + 1]) : 0);
      const after = seg(full[a - 1], full[b]) + (b + 1 < full.length ? seg(full[a], full[b + 1]) : 0);
      if (after + 1e-6 < before) { full.splice(a, b - a + 1, ...full.slice(a, b + 1).reverse()); improved = true; }
    }
  }
  let order = full.filter(i => i >= 0);
  if (!st) order.reverse();
  order = [...order, ...rest];
  return order.every((v, k) => v === k) ? null : order;
}
export function autoName(d) {
  const ds = districtsOf(d);
  const where = [d.city || "", ds.length ? ds.length > 3 ? `${ds.length} kerület` : ds.map(x => x + ".").join(", ") + " ker." : ""].filter(Boolean).join(" ");
  const parts = [d.baseTitle || "Kolodko-vadászat", where, `${d.stations.length} állomás`, d.stations.length ? "kb. " + km(walkKm(d)) : ""].filter(Boolean);
  return parts.join(" · ");
}
export function gameMeta(d) { return { city: d.city || "", districts: districtsOf(d), stations: d.stations.length, km: +(walkKm(d) / 1000).toFixed(1) }; }

/* ---------- CSV ---------- */
const CSV_HEAD = ["típus", "név", "szélesség", "hosszúság", "cím", "keresési tipp", "történet", "korosztály", "téma", "kérdés", "helyes válasz", "rossz 1", "rossz 2", "rossz 3", "segítség"];
export function routeCsv(d) {
  const rows = [CSV_HEAD];
  const P = (k, p) => [k, p.name || "", fmtCoord(p.lat), fmtCoord(p.lon), p.address || ""];
  rows.push(P("START", d.start));
  d.stations.forEach(s => {
    rows.push([...P("ÁLLOMÁS", s), s.clue || "", s.story || ""]);
    (s.questions || []).forEach(q => {
      const wrong = q.options.filter((_, j) => j !== q.correct_idx);
      rows.push(["KÉRDÉS", "", "", "", "", "", "", q.age_group, q.theme || "", q.text, q.options[q.correct_idx], ...wrong.slice(0, 3), q.hint || ""]);
    });
  });
  rows.push(P("CÉL", d.finish));
  return toCsv(rows);
}
const AGE_IN = v => { v = String(v || "").toLowerCase(); return /gy|kid/.test(v) ? "kid" : /tin|teen/.test(v) ? "teen" : "adult"; };
const THEME_IN = v => { v = String(v || "").toLowerCase(); return Object.entries(THEMES).find(([k, l]) => k === v || l.toLowerCase() === v)?.[0] || "szobor"; };
export function importCsv(text, d) {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error("Üres fájl.");
  const num = v => parseFloat(String(v || "").replace(",", "."));
  let body = rows;
  if (!isFinite(num(rows[0][2])) && !isFinite(num(rows[0][1]))) body = rows.slice(1); // fejléc
  const typed = body.some(r => /^(START|ÁLLOMÁS|ALLOMAS|KÉRDÉS|KERDES|CÉL|CEL)$/i.test((r[0] || "").trim()));
  const out = { start: null, finish: null, stations: [] };
  let qn = 0;
  for (const r of body) {
    if (typed) {
      const k = (r[0] || "").trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const p = { name: (r[1] || "").trim(), lat: num(r[2]), lon: num(r[3]), address: (r[4] || "").trim() };
      if (k === "START") out.start = p;
      else if (k === "CEL") out.finish = p;
      else if (k === "ALLOMAS") { if (!isFinite(p.lat) || !isFinite(p.lon)) throw new Error(`Hibás koordináta: „${p.name}”.`); out.stations.push({ ...p, clue: r[5] || "", story: r[6] || "", questions: [] }); }
      else if (k === "KERDES") {
        const st = out.stations[out.stations.length - 1]; if (!st) continue;
        const opts = [r[10], r[11], r[12], r[13]].map(x => (x || "").trim()).filter(Boolean);
        if (!r[9]?.trim() || opts.length < 2) continue;
        st.questions.push({ age_group: AGE_IN(r[7]), theme: THEME_IN(r[8]), text: r[9].trim(), options: opts, correct_idx: 0, hint: (r[14] || "").trim() }); qn++;
      }
    } else {
      // egyszerű lista: név; szélesség; hosszúság; cím
      const lat = num(r[1]), lon = num(r[2]);
      if (isFinite(lat) && isFinite(lon)) out.stations.push({ name: (r[0] || "").trim() || `Állomás ${out.stations.length + 1}`, lat, lon, address: (r[3] || "").trim(), clue: "", story: "", questions: [] });
    }
  }
  if (!out.stations.length) throw new Error("Nem találtam állomást a fájlban. Oszlopok: típus; név; szélesség; hosszúság; cím …");
  out.stations.forEach(s => { const c = CATALOG.find(p => distance(p.lat, p.lon, s.lat, s.lon) < 25); if (c) { s.catalogId = c.id; s.district = c.district; s.conf = c.conf; } });
  d.stations = out.stations;
  if (out.start) d.start = out.start;
  if (out.finish) d.finish = out.finish;
  d.mode ||= "empty"; d.modeDetail = "CSV-import";
  return { n: out.stations.length, q: qn };
}

/* ================= NÉZET ================= */
export function viewEditor() {
  let d = migrate(ls.get("kv-draft")) || emptyDraft();
  // a katalógusból jött (és kézzel nem bemért) állomások a legfrissebb koordinátát kapják
  d.stations.forEach(s => { const c = CATALOG_BY_ID[s.catalogId]; if (c && !["kezi", "bemert"].includes(s.conf)) Object.assign(s, { lat: c.lat, lon: c.lon, conf: c.conf, gone: !!c.gone }); });
  // Automatikus sorrend: minden mentés előtt a Start és a Cél közötti legrövidebb gyalogút szerint rendez
  // (új állomás, törlés, áthelyezés után is). A kézi ↑/↓ kikapcsolja; az Állomások fülön visszakapcsolható.
  const saveD = () => {
    if (d.autoOrder !== false) {
      const perm = orderStations(d);
      if (perm) {
        const inv = new Map(perm.map((old, neu) => [old, neu]));
        const remapSet = S => new Set([...S].map(k => typeof k === "number" && inv.has(k) ? inv.get(k) : k));
        d.stations = perm.map(i => d.stations[i]);
        openSt = remapSet(openSt); openQ = remapSet(openQ);
        aiReview = Object.fromEntries(Object.entries(aiReview).map(([k, v]) => [inv.get(+k) ?? k, v]));
      }
    }
    ls.set("kv-draft", d);
  };
  let tab = d.mode ? "stations" : "stations", addTab = "catalog", clickMode = d.mode === "empty" ? "station" : "none", pendingMove = null;
  let startOpen = !d.mode, startMode = d.mode || "", openSt = new Set(), openQ = new Set(), aiReview = {};
  let catFilter = { district: "", q: "", onMap: false, auto: true }, finderRes = [];

  app().innerHTML = header(`<a class="btn ghost small" href="#/gm">Játékaim</a>`) + `
  <main class="wrap wide ed2">
    <div class="ed-head"><div><p class="eyebrow">Játékmester · útvonaltervező</p><h1>Új játék</h1><p class="autoname" id="autoname"></p></div></div>
    <section class="startpanel card" id="startPanel"></section>
    <div class="ws">
      <div class="ws-map">
        <div class="maptools">
          <div class="seg" role="group" aria-label="Kattintás a térképen">
            ${[["none", "Böngészés"], ["station", "+ Állomás"], ["start", "Start"], ["finish", "Cél"]].map(([k, l]) => `<button type="button" data-click="${k}">${l}</button>`).join("")}
          </div>
          <label class="chk small"><input type="checkbox" id="showCat"> Kolodko-pontok (+)</label>
        </div>
        <div class="emapwrap"><div id="emap" class="emap"></div><div class="mapbanner" id="mapBanner" hidden></div></div>
        <p class="sumline small" id="sumline"></p>
      </div>
      <div class="ws-side">
        <div class="tabs" role="tablist">
          ${[["stations", "Állomások"], ["add", "Pontok hozzáadása"], ["settings", "Beállítások"], ["create", "Létrehozás"]].map(([k, l]) => `<button role="tab" type="button" data-tab="${k}" id="tab-${k}">${l}</button>`).join("")}
        </div>
        <div id="side" class="side" role="tabpanel"></div>
      </div>
    </div>
  </main>`;

  /* ---------- térkép ---------- */
  const map = makeMap($("#emap"), [47.499, 19.048], 14);
  const layer = map ? L.layerGroup().addTo(map) : null;
  const catLayer = map ? L.layerGroup() : null;
  $("#showCat").checked = catFilter.onMap;
  function drawMap(fit = false) {
    renderSummary();
    if (!map) return;
    layer.clearLayers();
    const P = pts(d);
    if (P.length > 1) L.polyline(P.map(p => [+p.lat, +p.lon]), { color: "#8a5a2b", weight: 3, dashArray: "6 6", opacity: .8, interactive: false }).addTo(layer);
    const drag = (m, target) => {
      m.on("dragend", () => { const ll = m.getLatLng(); setPos(target, ll.lat, ll.lng); });
      if (typeof target !== "number") m.on("click", e => { if (pendingMove != null || clickMode !== "none") map.fire("click", { latlng: e.originalEvent ? map.mouseEventToLatLng(e.originalEvent) : e.latlng }); });
      return m;
    };
    if (isFinite(+d.start.lat) && d.start.lat !== "") drag(L.marker([+d.start.lat, +d.start.lon], { icon: pinIcon("S", "end start"), draggable: true, zIndexOffset: 500 }).bindTooltip("Start: " + esc(d.start.name)).addTo(layer), "start");
    if (isFinite(+d.finish.lat) && d.finish.lat !== "") drag(L.marker([+d.finish.lat, +d.finish.lon], { icon: pinIcon("C", "end finish"), draggable: true, zIndexOffset: 500 }).bindTooltip("Cél: " + esc(d.finish.name)).addTo(layer), "finish");
    d.stations.forEach((s, i) => {
      const m = L.marker([+s.lat, +s.lon], { icon: pinIcon(i + 1, (s.gone || CATALOG_BY_ID[s.catalogId]?.gone) ? "gone" : s.conf && !["forras", "bemert", "kezi"].includes(s.conf) ? "est" : ""), draggable: true, zIndexOffset: 600 }).bindTooltip(esc(s.name)).addTo(layer);
      L.circle([+s.lat, +s.lon], { radius: +d.radius_m || 10, color: "#2f7266", weight: 1, fillOpacity: .1, interactive: false }).addTo(layer);
      m.on("click", e => {
        // áthelyezés / lerakás közben a jelölőre koppintás is a térképre koppintásnak számít
        if (pendingMove != null || clickMode !== "none") { map.fire("click", { latlng: e.originalEvent ? map.mouseEventToLatLng(e.originalEvent) : e.latlng }); return; }
        tab = "stations"; openSt.add(i); renderSide(); setTimeout(() => $(`#st-${i}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 30); });
      drag(m, i);
    });
    drawCatalog();
    if (fit && P.length) map.fitBounds(L.latLngBounds(P.map(p => [+p.lat, +p.lon])).pad(0.15), { maxZoom: 17 });
  }
  function drawCatalog() {
    if (!catLayer) return;
    catLayer.clearLayers();
    if (!catFilter.onMap) { catLayer.remove(); return; }
    catLayer.addTo(map);
    const used = new Set(d.stations.map(s => s.catalogId).filter(Boolean));
    catalogFiltered().filter(p => !used.has(p.id)).forEach(p => {
      const html = `<div class="poi-pop"><b>${esc(p.name)}</b><br><span class="small">${esc(DISTRICTS[p.district])}</span><br><span class="small">${esc(p.address)}</span>${p.conf !== "forras" ? `<br><span class="small warntext">${CONF_LABEL[p.conf]}</span>` : ""}${p.gone ? `<br><span class="small warntext">${GONE_LABEL}</span>` : ""}<br><button type="button" class="btn small primary" data-addcat="${p.id}">+ Hozzáadás az útvonalhoz</button></div>`;
      L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "addpin", html: `<span>+</span>`, iconSize: [22, 22], iconAnchor: [11, 11] }) })
        .on("click", e => {
          if (pendingMove != null || clickMode !== "none") return map.fire("click", { latlng: e.originalEvent ? map.mouseEventToLatLng(e.originalEvent) : e.latlng });
          L.popup({ offset: [0, -8] }).setLatLng([p.lat, p.lon]).setContent(html).openOn(map);
        })
        .addTo(catLayer);
    });
  }
  if (map) {
    map.on("popupopen", e => { const b = e.popup.getElement()?.querySelector("[data-addcat]"); if (b) b.onclick = () => { addCatalog(b.dataset.addcat); map.closePopup(); }; });
    map.on("click", e => {
      const lat = e.latlng.lat, lon = e.latlng.lng;
      if (pendingMove != null) { const t = pendingMove; pendingMove = null; showBanner(); setPos(t, lat, lon); toast(t === "start" ? "Start áthelyezve." : t === "finish" ? "Cél áthelyezve." : `${t + 1}. állomás áthelyezve.`, "ok"); return; }
      if (clickMode === "station") { d.stations.push({ name: `Új állomás ${d.stations.length + 1}`, lat: +lat.toFixed(6), lon: +lon.toFixed(6), address: "", clue: "", story: "", questions: [] }); openSt = new Set([d.stations.length - 1]); toast(`${d.stations.length}. állomás hozzáadva.`); saveD(); tab = "stations"; renderSide(); drawMap(); }
      else if (clickMode === "start" || clickMode === "finish") { setPos(clickMode, lat, lon); toast(clickMode === "start" ? "Start beállítva." : "Cél beállítva.", "ok"); setClick("none"); }
    });
  }
  function setPos(target, lat, lon) {
    const o = target === "start" || target === "finish" ? d[target] : d.stations[target];
    if (!o) return;
    o.lat = +(+lat).toFixed(6); o.lon = +(+lon).toFixed(6);
    if (typeof target === "number") { o.conf = "kezi"; }
    saveD(); drawMap(); renderSide();
  }
  function setClick(m) { clickMode = m; $$("[data-click]").forEach(b => b.classList.toggle("on", b.dataset.click === m)); $("#emap").classList.toggle("crosshair", m !== "none"); }
  $$("[data-click]").forEach(b => b.onclick = () => { pendingMove = null; showBanner(); setClick(b.dataset.click); });
  $("#showCat").onchange = e => { catFilter.onMap = e.target.checked; catFilter.auto = false; drawCatalog(); };
  function showBanner() {
    const b = $("#mapBanner");
    if (pendingMove == null) { b.hidden = true; $("#emap").classList.toggle("crosshair", clickMode !== "none"); return; }
    const what = pendingMove === "start" ? "a Start" : pendingMove === "finish" ? "a Cél" : `a(z) ${pendingMove + 1}. állomás`;
    b.innerHTML = `<span>Koppints a térképre ${what} új helyéhez</span><button type="button" class="btn small" id="cancelMove">Mégse</button>`;
    b.hidden = false; $("#emap").classList.add("crosshair");
    $("#cancelMove").onclick = () => { pendingMove = null; showBanner(); };
    const r = $("#emap").getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) $(".ws-map").scrollIntoView({ block: "nearest" });
  }

  function renderSummary() {
    const n = d.stations.length, w = walkKm(d), mins = Math.round(w / 1000 / 4.5 * 60 + n * 8);
    if (d.nameAuto) d.name = autoName(d);
    $("#autoname").textContent = d.name || "Válassz kiindulást, és add hozzá az állomásokat.";
    $("#sumline").innerHTML = `<b>${n}</b> állomás <span class="${n && (n < 5 || n > 10) ? "warntext" : ""}">(5–10 ajánlott)</span> · gyalog kb. <b>${km(w)}</b> · kb. <b>${Math.floor(mins / 60)} ó ${mins % 60} p</b> · ${d.stations.reduce((a, s) => a + (s.questions?.length || 0), 0)} kérdés`;
    const tb = $("#tab-stations"); if (tb) tb.textContent = `Állomások (${n})`;
  }

  /* ---------- kiindulási panel ---------- */
  function renderStart() {
    const p = $("#startPanel");
    if (!startOpen) {
      p.className = "startpanel card tight collapsed";
      p.innerHTML = `<div class="row between wrap-row"><span><span class="muted small">Kiindulás:</span> <b>${esc(MODES[d.mode]?.label || "–")}</b>${d.modeDetail ? ` · ${esc(d.modeDetail)}` : ""}</span>
        <button type="button" class="btn small ghost" id="reopen">Másik kiindulás</button></div>`;
      $("#reopen").onclick = () => { startOpen = true; startMode = ""; renderStart(); };
      return;
    }
    p.className = "startpanel card";
    p.innerHTML = `<div class="row between wrap-row"><h2 class="h3">Hogyan kezdjük?</h2>${d.mode ? `<button type="button" class="btn small ghost" id="closeStart">Bezárás</button>` : ""}</div>
      <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button type="button" class="mode ${startMode === k ? "on" : ""}" data-mode="${k}"><span class="mode-i" aria-hidden="true">${m.icon}</span><b>${m.label}</b><span class="small muted">${m.desc}</span></button>`).join("")}</div>
      <div id="modeBody"></div>`;
    if ($("#closeStart")) $("#closeStart").onclick = () => { startOpen = false; renderStart(); };
    $$("[data-mode]", p).forEach(b => b.onclick = () => { startMode = b.dataset.mode; if (startMode === "empty" || startMode === "finder") applyMode(startMode); else renderStart(); });
    const body = $("#modeBody");
    if (startMode === "template") {
      body.innerHTML = `<div class="tpls">${TEMPLATES.map(t => {
        const td = templateDraft(t.id), q = td.stations.reduce((a, s) => a + s.questions.length, 0);
        return `<article class="tpl"><div><b>${esc(t.name)}</b><p class="small muted">${esc(t.desc)}</p>
          <p class="small"><span class="chip">${t.ids.length} állomás</span> <span class="chip">kb. ${km(walkKm(td))}</span> <span class="chip t">${q} kérdés</span> <span class="chip">${t.districts.map(x => x + ".").join(", ")} ker.</span></p></div>
          <button type="button" class="btn small primary" data-tpl="${t.id}">Ezt választom</button></article>`;
      }).join("")}</div>
      ${d.stations.length ? `<p class="note">A sablon lecseréli a mostani ${d.stations.length} állomást.</p>` : ""}`;
      $$("[data-tpl]", body).forEach(b => b.onclick = () => {
        const keep = { age_group: d.age_group, radius_m: d.radius_m, cert_bg: d.cert_bg, cert_title: d.cert_title, signer: d.signer, points: d.points };
        d = { ...templateDraft(b.dataset.tpl), ...keep };
        startOpen = false; openSt = new Set(); openQ = new Set(); aiReview = {}; tab = "stations"; setClick("none");
        saveD(); renderAll(true); toast(`Sablon betöltve: ${d.stations.length} állomás, ${d.stations.reduce((a, s) => a + s.questions.length, 0)} előre megírt kérdés.`, "ok");
      });
    } else if (startMode === "city") {
      const cities = Object.keys(CITIES);
      body.innerHTML = `<div class="grid2">
        <div class="fld"><label for="cityIn">Település</label><input id="cityIn" list="cityList" value="${esc(d.city || "Budapest")}" placeholder="pl. Budapest, Szeged"><datalist id="cityList">${cities.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
        <div class="fld"><span class="lbl">&nbsp;</span><button type="button" class="btn" id="cityGo">Kiválasztás</button></div></div>
        <div id="distBox"></div>`;
      const showDist = () => {
        const isBp = /^budapest$/i.test($("#cityIn").value.trim());
        $("#distBox").innerHTML = isBp ? `<p class="lbl">Kerület (több is választható)</p><div class="chips">${Object.entries(DISTRICTS).map(([k, v]) => {
          const n = CATALOG.filter(p => p.district === k).length;
          return `<button type="button" class="chipbtn" data-dist="${k}" title="${esc(v)}">${k}. ker. <span class="muted">${n}</span></button>`; }).join("")}</div>
          <div class="row wrap-row"><button type="button" class="btn primary" id="distGo">Tovább a szobrokhoz</button><span class="note">Üres útvonallal indul; a kiválasztott kerületek szobrai a „Pontok hozzáadása” fülön és a térképen „+” jellel jelennek meg.</span></div>` : "";
        $$("[data-dist]").forEach(b => b.onclick = () => b.classList.toggle("on"));
        if ($("#distGo")) $("#distGo").onclick = () => {
          const ds = $$("[data-dist].on").map(b => b.dataset.dist);
          d.city = "Budapest"; catFilter.district = ds.length === 1 ? ds[0] : ""; catFilter.districts = ds;
          applyMode("city", ds.length ? ds.map(x => x + ".").join(", ") + " kerület" : "Budapest");
        };
      };
      $("#cityIn").oninput = showDist; showDist();
      $("#cityGo").onclick = async () => {
        const name = $("#cityIn").value.trim(); if (!name) return;
        if (/^budapest$/i.test(name)) { showDist(); return; }
        d.city = name;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=hu&q=${encodeURIComponent(name)}`, { headers: { "Accept-Language": "hu" } });
          const j = await r.json();
          if (j[0] && map) map.setView([+j[0].lat, +j[0].lon], 15);
        } catch { toast("A település helyét most nem találtam; mozgasd a térképet kézzel.", "bad"); }
        addTab = "finder"; applyMode("city", name);
      };
    } else body.innerHTML = "";
  }
  function applyMode(mode, detail = "") {
    if (d.mode && d.mode !== mode && d.stations.length && mode !== "finder" && mode !== "empty") { /* megtartjuk az állomásokat */ }
    d.mode = mode; d.modeDetail = detail || (mode === "empty" ? "kattintás a térképen" : mode === "finder" ? "OpenStreetMap-keresés" : "");
    if (mode !== "template") { d.templateId = ""; }
    startOpen = false;
    if (mode === "empty") { setClick("station"); tab = "stations"; toast("Kattints a térképre: minden kattintás egy új állomás."); }
    else if (mode === "city") { setClick("none"); tab = "add"; addTab = d.city === "Budapest" ? "catalog" : "finder"; }
    else if (mode === "finder") { setClick("none"); tab = "add"; addTab = "finder"; }
    saveD(); renderAll(mode === "city" && d.city === "Budapest" ? "catalog" : false);
  }

  /* ---------- oldalsáv ---------- */
  function renderAll(fit) { renderStart(); renderSide(); drawMap(false); if (fit === true) drawMap(true); else if (fit === "catalog" && map) { const P = catalogFiltered(); if (P.length) map.fitBounds(L.latLngBounds(P.map(p => [p.lat, p.lon])).pad(0.1)); } }
  function renderSide() {
    // a „+” jelölők maguktól csak a Budapest-lista mellett látszanak (amíg kézzel át nem kapcsolod)
    if (catFilter.auto) {
      const want = tab === "add" && addTab === "catalog";
      if (want !== catFilter.onMap) { catFilter.onMap = want; $("#showCat").checked = want; setTimeout(drawCatalog); }
    }
    $$("[data-tab]").forEach(b => { b.setAttribute("aria-selected", b.dataset.tab === tab); b.classList.toggle("on", b.dataset.tab === tab); });
    const s = $("#side");
    if (tab === "stations") s.innerHTML = stationsTab();
    else if (tab === "add") s.innerHTML = addTabHtml();
    else if (tab === "settings") s.innerHTML = settingsTab();
    else s.innerHTML = createTab();
    bindSide();
    renderSummary();
  }
  $$("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; renderSide(); $("#side").scrollTop = 0; });

  const fld = (path, label, val, extra = "") => {
    const id = "f_" + path.replace(/\W/g, "_");
    return `<div class="fld"><label for="${id}">${label}</label><input id="${id}" data-path="${path}" value="${esc(val ?? "")}" ${extra}></div>`;
  };
  const coordFld = (target, p) => `<div class="fld"><label for="co_${target}">Koordináta (szélesség, hosszúság)</label>
    <input id="co_${target}" class="mono" data-coord="${target}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${p.lat !== "" && p.lat != null ? `${fmtCoord(p.lat)}, ${fmtCoord(p.lon)}` : ""}" placeholder="47.497900, 19.040200"></div>`;
  const posBtns = target => `<div class="row wrap-row"><button type="button" class="btn small" data-move="${target}">Áthelyezés a térképen</button><button type="button" class="btn small ghost" data-here="${target}">Jelenlegi helyem</button></div>`;

  function endCard(k) {
    const p = d[k], lbl = k === "start" ? "Start" : "Cél", open = openSt.has(k);
    return `<article class="st card tight endcard" id="st-${k}">
      <button type="button" class="st-head" data-open="${k}" aria-expanded="${open}"><span class="pin static end ${k}"><span>${k === "start" ? "S" : "C"}</span></span>
        <span class="st-t"><b>${lbl}: ${esc(p.name || "–")}</b><span class="small muted">${p.lat !== "" ? `${fmtCoord(p.lat)}, ${fmtCoord(p.lon)}` : "nincs megadva"}${p.address ? " · " + esc(p.address) : ""}</span></span><span class="caret" aria-hidden="true">▾</span></button>
      ${open ? `<div class="st-body"><div class="grid2">${fld(k + ".name", "Név", p.name, 'maxlength="60"')}${fld(k + ".address", "Cím", p.address, 'maxlength="120"')}</div>${coordFld(k, p)}${posBtns(k)}</div>` : ""}
    </article>`;
  }
  function qCount(s) { const c = { kid: 0, teen: 0, adult: 0 }; (s.questions || []).forEach(q => { c[q.age_group] = (c[q.age_group] || 0) + 1; }); return c; }
  function stationCard(s, i) {
    const c = qCount(s), open = openSt.has(i), p = `stations.${i}`;
    const goneP = (s.gone || CATALOG_BY_ID[s.catalogId]?.gone) ? `<span class="pill bad" title="${GONE_LABEL}">eltűnt</span>` : "";
    const conf = goneP + (s.conf === "becsult" || s.conf === "bizonytalan" ? `<span class="pill warn" title="A koordinátát bejáráskor be kell mérni">${s.conf === "becsult" ? "becsült hely" : "bizonytalan hely"}</span>` : s.conf === "kezi" ? `<span class="pill">kézzel igazítva</span>` : "");
    return `<article class="st card tight" id="st-${i}">
      <div class="st-row"><button type="button" class="st-head" data-open="${i}" aria-expanded="${open}"><span class="pin static"><span>${i + 1}</span></span>
        <span class="st-t"><b>${esc(s.name)}</b><span class="small muted">${[s.district ? s.district + ". ker." : "", esc(s.address || "")].filter(Boolean).join(" · ")}</span></span></button>
        <span class="st-act"><button type="button" class="icon" data-act="up" data-i="${i}" aria-label="Feljebb" ${i === 0 ? "disabled" : ""}>↑</button><button type="button" class="icon" data-act="down" data-i="${i}" aria-label="Lejjebb" ${i === d.stations.length - 1 ? "disabled" : ""}>↓</button><button type="button" class="icon danger" data-act="del" data-i="${i}" aria-label="Törlés">✕</button></span></div>
      <div class="st-meta">${conf}<span class="qc">${Object.entries(c).map(([k, v]) => `<span class="chip ${v ? "" : "empty"}" title="${AGES[k]}">${k === "kid" ? "Gyerek" : k === "teen" ? "Tini" : "Felnőtt"} ${v}</span>`).join("")}</span></div>
      ${open ? `<div class="st-body">
        <div class="grid2">${fld(p + ".name", "Név", s.name, 'maxlength="80"')}${fld(p + ".address", "Cím", s.address, 'maxlength="160"')}</div>
        ${coordFld(i, s)}${posBtns(i)}
        ${fld(p + ".clue", "Keresési tipp a csapatoknak", s.clue)}
        ${fld(p + ".story", "Háttértörténet („Tudtad?” – a jó válasz vagy kihagyás után jelenik meg)", s.story)}
        <div class="row wrap-row"><button type="button" class="btn small" data-act="toggleq" data-i="${i}">${openQ.has(i) ? "Kérdések elrejtése" : `Kérdések (${s.questions.length})`}</button>
          <button type="button" class="btn small ghost" data-act="ai" data-i="${i}">AI-kérdések generálása</button></div>
        ${aiReview[i] ? aiReviewHtml(i, aiReview[i]) : ""}
        ${openQ.has(i) ? questionsHtml(s, i) : ""}</div>` : ""}
    </article>`;
  }
  function stationsTab() {
    return `<div class="stations">
      <label class="chk small"><input type="checkbox" id="autoOrder" ${d.autoOrder !== false ? "checked" : ""}> Automatikus sorrend (Starttól a Célig a legrövidebb úton)</label>
      ${endCard("start")}
      ${d.stations.map(stationCard).join("") || `<div class="empty card tight"><p><b>Még nincs állomás.</b></p><p class="small muted">Válassz sablont fent, vagy a „Pontok hozzáadása” fülön a Budapest-listából, vagy a térkép fölötti „+ Állomás” gombbal kattints a térképre.</p><button type="button" class="btn small" data-tab-go="add">Pontok hozzáadása</button></div>`}
      ${endCard("finish")}
      <div class="row wrap-row"><button type="button" class="btn small" data-act="add" data-i="0">+ Üres állomás a térkép közepére</button>
        ${d.stations.length ? `<button type="button" class="btn small ghost" id="closeAll">Mind összecsuk</button>` : ""}</div>
    </div>`;
  }
  function questionsHtml(s, i) {
    return `<div class="qlist">${s.questions.map((q, k) => `<div class="qitem"><div class="row between"><span><span class="chip">${AGES[q.age_group] || q.age_group}</span> <span class="chip t">${THEMES[q.theme] || q.theme || ""}</span></span><button type="button" class="icon danger" data-act="delq" data-i="${i}" data-k="${k}" aria-label="Kérdés törlése">✕</button></div>
      <p><b>${esc(q.text)}</b></p><ol class="olist">${q.options.map((o, j) => `<li class="${j === q.correct_idx ? "correct" : ""}">${esc(o)}</li>`).join("")}</ol>${q.hint ? `<p class="note">Segítség: ${esc(q.hint)}</p>` : ""}</div>`).join("")}
      <form class="addq card tight" data-i="${i}"><h4>Új kérdés</h4>
        <div class="grid2"><select name="age" aria-label="Korosztály">${Object.entries(AGES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select><select name="theme" aria-label="Téma">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
        <input name="text" placeholder="Kérdés" required>
        ${[0, 1, 2, 3].map(j => `<label class="optrow"><input type="radio" name="c" value="${j}" ${j === 0 ? "checked" : ""} aria-label="Ez a helyes válasz"><input name="o${j}" placeholder="${j === 0 ? "Helyes válasz (vagy jelöld a kört)" : `${j + 1}. válasz`}" required></label>`).join("")}
        <input name="hint" placeholder="Segítség (utalás)">
        <button class="btn small">Kérdés hozzáadása</button></form></div>`;
  }
  function aiReviewHtml(i, rev) {
    if (rev.loading) return `<p class="note">AI dolgozik: ${esc(rev.loading)}</p>`;
    if (rev.error) return `<p class="error">${esc(rev.error)}</p>`;
    return `<div class="aireview card tight"><h4>AI-javaslatok (${rev.items.length}) – jelöld ki, amit elfogadsz</h4>
      ${rev.items.map((q, k) => `<label class="airow"><input type="checkbox" data-ai="${i}" data-k="${k}" checked><span><span class="chip">${AGES[q.age_group]}</span> <span class="chip t">${THEMES[q.theme] || q.theme}</span> <b>${esc(q.text)}</b><br><span class="small">✔ ${esc(q.options[q.correct_idx])} · ✗ ${q.options.filter((_, j) => j !== q.correct_idx).map(esc).join(" · ")}</span></span></label>`).join("")}
      <div class="row"><button type="button" class="btn small primary" data-act="aiaccept" data-i="${i}">Kijelöltek hozzáadása</button><button type="button" class="btn small ghost" data-act="aidrop" data-i="${i}">Elvetés</button></div></div>`;
  }

  function catalogFiltered() {
    const q = catFilter.q.trim().toLowerCase();
    const ds = catFilter.district ? [catFilter.district] : (catFilter.districts?.length ? catFilter.districts : null);
    return CATALOG.filter(p => (!ds || ds.includes(p.district)) && (!q || (p.name + " " + p.address).toLowerCase().includes(q)));
  }
  function addTabHtml() {
    const sub = [["catalog", `Budapest térkép (${CATALOG.length})`], ["finder", "Helykereső"], ["click", "Kattintás"]];
    let body = "";
    if (addTab === "catalog") {
      const used = new Set(d.stations.map(s => s.catalogId).filter(Boolean));
      const list = catalogFiltered();
      const byD = {};
      list.forEach(p => (byD[p.district] ||= []).push(p));
      body = `<div class="grid2"><div class="fld"><label for="cDist">Kerület</label><select id="cDist"><option value="">${catFilter.districts?.length > 1 ? "A kiválasztott kerületek" : "Összes kerület"}</option>${Object.entries(DISTRICTS).map(([k, v]) => `<option value="${k}" ${catFilter.district === k ? "selected" : ""}>${esc(v)} (${CATALOG.filter(p => p.district === k).length})</option>`).join("")}</select></div>
        <div class="fld"><label for="cQ">Keresés</label><input id="cQ" type="search" value="${esc(catFilter.q)}" placeholder="pl. béka, Rejtő, Vár"></div></div>
        <p class="note">${list.length} pont. A koordináták a kolodkostatues.hu térképéről származnak. <span class="pill bad">eltűnt</span> = az oldal szerint a szobor most nincs a helyén. Minden ponthoz előre megírt kérdések tartoznak.</p>
        <div class="catlist">${Object.entries(byD).map(([k, ps]) => `<h4 class="cathead">${esc(DISTRICTS[k])}</h4>${ps.map(p => `<div class="catrow ${used.has(p.id) ? "used" : ""}">
          <span class="catinfo"><b>${esc(p.name)}</b>${p.historical ? ` <span class="pill">történeti</span>` : ""}${p.gone ? ` <span class="pill bad" title="${GONE_LABEL}">eltűnt</span>` : ""}${p.conf !== "forras" ? ` <span class="pill warn">${p.conf === "becsult" ? "becsült" : "bizonytalan"}</span>` : ""}<br><span class="small muted">${esc(p.address)}</span></span>
          ${used.has(p.id) ? `<button type="button" class="btn small ghost" data-rmcat="${p.id}" title="Eltávolítás az útvonalról">✓ Útvonalon</button>` : `<button type="button" class="btn small" data-addcat="${p.id}">+ Hozzáad</button>`}</div>`).join("")}`).join("") || `<p class="muted small">Nincs találat.</p>`}</div>`;
    } else if (addTab === "finder") {
      body = `<form id="nameForm" class="row"><label class="sr" for="nmQ">Hely vagy cím</label><input id="nmQ" placeholder="Hely vagy cím, pl. Operaház"><button class="btn">Keresés</button></form>
        <form id="catForm" class="card tight"><p class="lbl">Kategória a térkép közepe körül</p>
          <div class="row"><select id="cat" aria-label="Kategória">${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select>
          <select id="catR" aria-label="Sugár"><option value="400">400 m</option><option value="800" selected>800 m</option><option value="1500">1,5 km</option></select><button class="btn">Keresés</button></div></form>
        <div id="catRes" class="catlist">${finderRows()}</div>`;
    } else {
      body = `<div class="card tight"><p><b>Kattintásos tervezés</b></p><p class="small">Kapcsold be a térkép fölött a <b>„+ Állomás”</b> módot, és minden kattintás egy új állomás lesz a lista végén. A <b>Start</b> és <b>Cél</b> gombbal a kiinduló- és végpontot teheted le. Bármelyik jelölőt elhúzhatod.</p>
        <button type="button" class="btn small primary" id="clickOn">„+ Állomás” mód bekapcsolása</button></div>`;
    }
    return `<div class="subtabs">${sub.map(([k, l]) => `<button type="button" data-sub="${k}" class="${addTab === k ? "on" : ""}">${l}</button>`).join("")}</div>${body}`;
  }
  const finderRows = () => finderRes.map((x, k) => `<div class="catrow"><span class="catinfo"><b>${esc(x.name)}</b><br><span class="small muted">${x.dist != null ? fmtDist(x.dist) + " · " : ""}${esc(x.address || "")}</span></span>${x.added ? `<span class="small">✓</span>` : `<button type="button" class="btn small" data-fk="${k}">+ Hozzáad</button>`}</div>`).join("");

  function settingsTab() {
    return `<section class="card tight"><h3 class="h3">Alapadatok</h3>
      <div class="fld"><label for="f_name">Játék neve</label><div class="row"><input id="f_name" data-path="name" value="${esc(d.name)}" maxlength="90" ${d.nameAuto ? "readonly" : ""}>
        <label class="chk small"><input type="checkbox" id="nameAuto" ${d.nameAuto ? "checked" : ""}> automatikus</label></div>
        <span class="note">Automatikusan: cím · település, kerület · állomásszám · gyalogos km.</span></div>
      ${fld("baseTitle", "Cím a név elején", d.baseTitle, 'maxlength="40"')}
      <div class="grid3">${fld("city", "Település", d.city, 'maxlength="40"')}
        <div class="fld"><label for="f_age">Korosztály (alapértelmezés)</label><select id="f_age" data-path="age_group">${Object.entries(AGES).map(([k, v]) => `<option value="${k}" ${d.age_group === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        ${fld("radius_m", "Feloldási sugár (m)", d.radius_m, 'inputmode="numeric"')}</div></section>
    <details class="card tight"><summary>Pontozás</summary>
      <div class="grid3">${fld("points.first", "Jó válasz 1. próbára", d.points.first, 'inputmode="numeric"')}${fld("points.second", "2. próbára", d.points.second, 'inputmode="numeric"')}${fld("points.later", "3. vagy később", d.points.later, 'inputmode="numeric"')}
      ${fld("points.hint", "Segítség", d.points.hint, 'inputmode="numeric"')}${fld("points.arrival", "Érkezési bónusz (1., 2., 3.)", d.points.arrival)}${fld("points.finish", "Célba érési bónusz", d.points.finish)}</div>
      <p class="note">„Nem tudjuk” kihagyás: 0 pont, a csapat továbbmegy.</p></details>
    <details class="card tight"><summary>Oklevél</summary>
      ${fld("cert_title", "Felirat ({év} = évszám, {dátum} = a nap dátuma; üresen a játék neve)", d.cert_title, 'maxlength="80"')}
      <div class="grid2">${fld("signer.name", "Aláíró", d.signer.name, 'maxlength="40"')}${fld("signer.title", "Beosztás", d.signer.title, 'maxlength="40"')}</div>
      <div class="fld"><span class="lbl">Háttér</span>${bgPicker("edBg", d.cert_bg)}</div>
      <p class="note">Előnézet és módosítás a létrehozás után az irányítópulton is.</p></details>`;
  }
  function checks() {
    const n = d.stations.length, out = [];
    out.push([n >= 5 && n <= 10, `${n} állomás (5–10 kell)`]);
    const noQ = d.stations.filter(s => !s.questions?.length).length;
    out.push([!noQ, noQ ? `${noQ} állomásnak nincs kérdése` : "Minden állomásnak van kérdése"]);
    const badC = d.stations.filter(s => !isFinite(+s.lat) || !isFinite(+s.lon) || s.lat === "").length;
    out.push([!badC, badC ? `${badC} állomás koordinátája hiányzik` : "Koordináták rendben"]);
    out.push([d.start.lat !== "" && d.finish.lat !== "", d.start.lat !== "" && d.finish.lat !== "" ? "Start és cél megadva" : "Add meg a startot és a célt (Állomások fül)"]);
    out.push([!!d.name.trim(), d.name.trim() ? "Van neve a játéknak" : "Adj nevet a játéknak"]);
    const est = d.stations.filter(s => s.conf === "becsult" || s.conf === "bizonytalan").length;
    const gone = d.stations.filter(s => s.gone || CATALOG_BY_ID[s.catalogId]?.gone).map(s => s.name);
    return { list: out, est, gone, ok: out.every(x => x[0]) };
  }
  function createTab() {
    const c = checks();
    return `<section class="card tight"><h3 class="h3">Ellenőrzés</h3>
      <ul class="checks">${c.list.map(([ok, t]) => `<li class="${ok ? "ok" : "bad"}">${ok ? "✓" : "✕"} ${esc(t)}</li>`).join("")}
      ${c.gone.length ? `<li class="warn">! Eltűnt szobor (kolodkostatues.hu): ${esc(c.gone.join(", "))} – bejáráskor ellenőrizd, vagy cseréld le</li>` : ""}
      ${c.est ? `<li class="warn">! ${c.est} állomás helye becsült – bejáráskor mérjétek be („Jelenlegi helyem”)</li>` : ""}</ul>
      <p class="autoname">${esc(d.name)}</p>
      <p class="error" id="cerr" hidden></p>
      <button type="button" class="btn primary big" id="create" ${c.ok ? "" : "disabled"}>Játék létrehozása</button></section>
    <section class="card tight"><h3 class="h3">CSV</h3>
      <p class="note">Excelben szerkeszthető (pontosvesszővel tagolt). Sorok: START, ÁLLOMÁS, alatta a KÉRDÉS sorai, CÉL. Egyszerű „név; szélesség; hosszúság; cím” lista is beolvasható.</p>
      <div class="row wrap-row"><button type="button" class="btn small" id="csvOut">Útvonal exportálása (CSV)</button>
        <label class="btn small ghost filebtn">CSV importálása<input type="file" id="csvIn" accept=".csv,text/csv,.txt"></label></div>
      ${d.stations.length ? `<p class="note">Az import lecseréli a mostani ${d.stations.length} állomást.</p>` : ""}</section>
    <details class="card tight"><summary>AI-kérdésgenerálás kulcsa</summary>
      <p class="note">Az állomáskártyán az „AI-kérdések generálása” gomb a Netlify-függvényt hívja (ANTHROPIC_API_KEY kell). A sablonok kérdései már elő vannak készítve.</p>
      <div class="fld"><label for="aikey">GM_KEY (ha beállítottad)</label><input id="aikey" type="password" autocomplete="off" value="${esc(ls.get("kv-ai-key", ""))}"></div></details>
    <div class="row wrap-row"><button type="button" class="btn small ghost danger" id="clearAll">Minden törlése, újrakezdés</button></div>`;
  }

  /* ---------- események ---------- */
  function bindSide() {
    const s = $("#side");
    $$("[data-path]", s).forEach(inp => {
      const commit = () => {
        const p = inp.dataset.path; let v = inp.value;
        if (/^(radius_m|points\.(first|second|later|hint))$/.test(p)) v = v === "" ? "" : +String(v).replace(",", ".");
        const ks = p.split("."), last = ks.pop(); ks.reduce((o, k) => o[k], d)[last] = v;
        if (p === "name") d.nameAuto = false;
        saveD();
        if (/radius|name|city|baseTitle|start\.|finish\./.test(p)) drawMap();
        if (/^stations\.\d+\.name$/.test(p) || /^(start|finish)\.(name|address)$/.test(p)) renderSide();
      };
      inp.addEventListener("change", commit);
      if (inp.tagName === "INPUT" && /^(baseTitle|city)$/.test(inp.dataset.path)) inp.addEventListener("input", commit);
    });
    $$("[data-coord]", s).forEach(inp => inp.addEventListener("change", () => {
      const t = inp.dataset.coord, target = /^\d+$/.test(t) ? +t : t;
      const pr = parsePair(inp.value);
      if (!pr) { inp.classList.add("bad"); toast("Formátum: 47.497900, 19.040200 (tizedesvessző is jó: 47,4979; 19,0402)", "bad"); return; }
      inp.classList.remove("bad"); setPos(target, pr.lat, pr.lon);
      if (map) map.setView([pr.lat, pr.lon], Math.max(map.getZoom(), 17));
    }));
    $$("[data-move]", s).forEach(b => b.onclick = () => { const t = b.dataset.move; pendingMove = /^\d+$/.test(t) ? +t : t; showBanner(); });
    $$("[data-here]", s).forEach(b => b.onclick = () => { const t = b.dataset.here; hereTo(/^\d+$/.test(t) ? +t : t); });
    $$("[data-open]", s).forEach(b => b.onclick = () => {
      const k = /^\d+$/.test(b.dataset.open) ? +b.dataset.open : b.dataset.open;
      openSt.has(k) ? openSt.delete(k) : openSt.add(k); renderSide();
      const p = typeof k === "number" ? d.stations[k] : d[k];
      if (openSt.has(k) && map && p?.lat !== "" && isFinite(+p?.lat)) map.panTo([+p.lat, +p.lon]);
    });
    if ($("#autoOrder")) $("#autoOrder").onchange = e => { d.autoOrder = e.target.checked; saveD(); renderSide(); drawMap(); if (d.autoOrder) toast("Az állomások sorrendje a Start és a Cél között automatikusan rendeződik.", "ok"); };
    if ($("#closeAll")) $("#closeAll").onclick = () => { openSt = new Set(); renderSide(); };
    $$("[data-tab-go]", s).forEach(b => b.onclick = () => { tab = b.dataset.tabGo; renderSide(); });
    $$("[data-act]", s).forEach(b => b.onclick = () => stationAction(b.dataset.act, +b.dataset.i, b));
    $$("form.addq", s).forEach(f => f.onsubmit = e => { e.preventDefault(); addQuestion(+f.dataset.i, f); });
    // pontok hozzáadása
    $$("[data-sub]", s).forEach(b => b.onclick = () => { addTab = b.dataset.sub; renderSide(); });
    if ($("#cDist")) $("#cDist").onchange = e => { catFilter.district = e.target.value; if (e.target.value) catFilter.districts = []; renderSide(); drawCatalog(); const P = catalogFiltered(); if (map && P.length) map.fitBounds(L.latLngBounds(P.map(p => [p.lat, p.lon])).pad(0.1)); };
    if ($("#cQ")) { let tmr; $("#cQ").oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { catFilter.q = e.target.value; const pos = e.target.selectionStart; renderSide(); drawCatalog(); const n = $("#cQ"); n.focus(); n.setSelectionRange(pos, pos); }, 250); }; }
    $$("[data-addcat]", s).forEach(b => b.onclick = () => addCatalog(b.dataset.addcat));
    $$("[data-rmcat]", s).forEach(b => confirmButton(b, "Eltávolítod?", async () => { d.stations = d.stations.filter(x => x.catalogId !== b.dataset.rmcat); openSt = new Set(); saveD(); renderSide(); drawMap(); }));
    if ($("#clickOn")) $("#clickOn").onclick = () => { setClick("station"); toast("Kattints a térképre az új állomásokhoz."); $(".ws-map").scrollIntoView({ behavior: "smooth" }); };
    if ($("#catForm")) $("#catForm").onsubmit = catSearch;
    if ($("#nameForm")) $("#nameForm").onsubmit = nameSearch;
    $$("[data-fk]", s).forEach(b => b.onclick = () => { const x = finderRes[+b.dataset.fk]; d.stations.push({ name: x.name, lat: +x.lat.toFixed(6), lon: +x.lon.toFixed(6), address: x.address || "", clue: "", story: x.desc || "", questions: [] }); x.added = true; saveD(); renderSide(); drawMap(); toast(`${d.stations.length}. állomás: ${x.name} – kérdést az Állomások fülön adhatsz hozzá.`); });
    // beállítások
    if ($("#nameAuto")) $("#nameAuto").onchange = e => { d.nameAuto = e.target.checked; if (d.nameAuto) d.name = autoName(d); saveD(); renderSide(); };
    $$('input[name="edBg"]', s).forEach(r => r.onchange = () => { d.cert_bg = r.value; saveD(); });
    // létrehozás
    if ($("#create")) $("#create").onclick = create;
    if ($("#csvOut")) $("#csvOut").onclick = () => download(`${slug(d.name)}-utvonal.csv`, routeCsv(d));
    if ($("#csvIn")) $("#csvIn").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const r = importCsv(await f.text(), d); d.nameAuto = true; openSt = new Set(); saveD(); tab = "stations"; startOpen = false; renderAll(true); toast(`Beolvasva: ${r.n} állomás, ${r.q} kérdés.`, "ok"); }
      catch (err) { toast(err.message, "bad"); }
    };
    if ($("#aikey")) $("#aikey").onchange = e => ls.set("kv-ai-key", e.target.value);
    if ($("#clearAll")) confirmButton($("#clearAll"), "Biztos? Minden törlődik", async () => { d = emptyDraft(); startOpen = true; startMode = ""; openSt = new Set(); openQ = new Set(); aiReview = {}; setClick("none"); saveD(); renderAll(false); });
  }

  function addCatalog(id) {
    const p = CATALOG_BY_ID[id]; if (!p) return;
    if (d.stations.some(s => s.catalogId === id)) return toast("Ez a pont már az útvonalon van.");
    if (d.stations.length >= 15) return toast("Legfeljebb 15 állomás lehet.", "bad");
    d.stations.push({ ...catalogToStation(p), district: p.district });
    if (!d.mode) { d.mode = "city"; d.modeDetail = "Budapest"; startOpen = false; renderStart(); }
    if (d.start.lat === "" && d.stations.length === 1) Object.assign(d.start, { name: "Start", lat: +(p.lat + 0.0008).toFixed(6), lon: p.lon, address: "" });
    saveD(); renderSide(); drawMap();
    toast(`${d.stations.length}. állomás: ${p.name} (${p.q.length} kérdés)`, "ok");
  }

  function hereTo(target) {
    if (!navigator.geolocation) return toast("Ez az eszköz nem ad helyadatot.", "bad");
    toast("Helymeghatározás…");
    navigator.geolocation.getCurrentPosition(p => {
      setPos(target, p.coords.latitude, p.coords.longitude);
      if (typeof target === "number") d.stations[target].conf = p.coords.accuracy <= 15 ? "bemert" : "kezi";
      saveD(); renderSide();
      toast(`Bemérve, pontosság ±${Math.round(p.coords.accuracy)} m.`, p.coords.accuracy <= 10 ? "ok" : "");
    }, e => toast("Nincs helyadat: " + e.message, "bad"), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  function stationAction(act, i, btn) {
    const S = d.stations;
    if ((act === "up" || act === "down") && d.autoOrder !== false) { d.autoOrder = false; toast("Kézi sorrend: az automatikus rendezést kikapcsoltam (az Állomások fülön visszakapcsolható)."); }
    if (act === "up" && i > 0) { [S[i - 1], S[i]] = [S[i], S[i - 1]]; openSt = new Set(); }
    else if (act === "down" && i < S.length - 1) { [S[i + 1], S[i]] = [S[i], S[i + 1]]; openSt = new Set(); }
    else if (act === "del") { if (!btn.classList.contains("armed")) { btn.classList.add("armed"); btn.textContent = "Törlöd?"; setTimeout(() => { if (btn.isConnected) { btn.classList.remove("armed"); btn.textContent = "✕"; } }, 3000); return; } S.splice(i, 1); openSt = new Set(); openQ = new Set(); aiReview = {}; }
    else if (act === "add") { const c = map ? map.getCenter() : { lat: 47.4979, lng: 19.0402 }; S.push({ name: `Új állomás ${S.length + 1}`, lat: +c.lat.toFixed(6), lon: +c.lng.toFixed(6), address: "", clue: "", story: "", questions: [] }); openSt = new Set([S.length - 1]); }
    else if (act === "toggleq") openQ.has(i) ? openQ.delete(i) : openQ.add(i);
    else if (act === "delq") S[i].questions.splice(+btn.dataset.k, 1);
    else if (act === "ai") return generateAI(i);
    else if (act === "aidrop") delete aiReview[i];
    else if (act === "aiaccept") {
      const keep = $$(`[data-ai="${i}"]`).filter(c => c.checked).map(c => aiReview[i].items[+c.dataset.k]);
      S[i].questions.push(...keep); delete aiReview[i]; openQ.add(i);
      toast(`${keep.length} kérdés hozzáadva.`, "ok");
    }
    saveD(); renderSide(); drawMap();
  }
  function addQuestion(i, f) {
    const fd = new FormData(f);
    d.stations[i].questions.push({ age_group: fd.get("age"), theme: fd.get("theme"), text: fd.get("text").trim(),
      options: [0, 1, 2, 3].map(j => fd.get("o" + j).trim()), correct_idx: +fd.get("c"), hint: fd.get("hint").trim() });
    saveD(); renderSide(); toast("Kérdés hozzáadva.", "ok");
  }
  async function generateAI(i) {
    const s = d.stations[i];
    const ages = [d.age_group, ...Object.keys(AGES).filter(a => a !== d.age_group)];
    aiReview[i] = { loading: "indul…", items: [] }; renderSide();
    const items = [];
    try {
      for (let k = 0; k < ages.length; k++) {
        aiReview[i].loading = `${AGES[ages[k]]} (${k + 1}/${ages.length})`; renderSide();
        const res = await fetch(CONFIG.AI_ENDPOINT, {
          method: "POST", headers: { "Content-Type": "application/json", "x-gm-key": ls.get("kv-ai-key", "") },
          body: JSON.stringify({ station: { name: s.name, address: s.address, story: s.story, lat: s.lat, lon: s.lon }, age: ages[k], themes: Object.keys(THEMES), count: 4 })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || (res.status === 404 ? "Az AI-funkció nem érhető el. Netlify-on Git vagy CLI telepítés kell hozzá (a fogd-és-vidd feltöltés nem telepít függvényt)." : `AI-hiba (${res.status}).`));
        items.push(...data.questions.map(q => ({ ...q, age_group: ages[k] })));
      }
      aiReview[i] = { items };
    } catch (e) { aiReview[i] = { error: e.message }; }
    renderSide();
  }

  async function catSearch(e) {
    e.preventDefault(); if (!map) return;
    const c = map.getCenter(), key = $("#cat").value, cat = CATEGORIES[key], r = +$("#catR").value;
    const btn = e.submitter; if (btn) btn.disabled = true;
    $("#catRes").innerHTML = `<p class="note">Keresés az OpenStreetMapben…</p>`;
    const toRow = el => ({ name: el.tags?.name || el.tags?.["name:hu"] || el.tags?.artwork_subject || "", lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon,
      address: [el.tags?.["addr:street"], el.tags?.["addr:housenumber"]].filter(Boolean).join(" "), desc: el.tags?.description || el.tags?.inscription || "" });
    let rows = null, via = "";
    const data = await overpass(`[out:json][timeout:20];(${cat.query}(around:${r},${c.lat},${c.lng}););out center 60;`);
    if (data) rows = data.elements.map(toRow);
    else {
      // az Overpass-szerverek túlterheltek → tartalék keresés
      $("#catRes").innerHTML = `<p class="note">A fő keresőszerver most túlterhelt, tartalék keresés (Nominatim)…</p>`;
      rows = (await nominatimNear(NOMINATIM_TERMS[key] || [cat.label], c.lat, c.lng, r)).map(toRow); via = " · tartalék keresés";
    }
    if (btn) btn.disabled = false;
    finderRes = rows.filter(x => isFinite(x.lat) && x.name).map(x => ({ ...x, dist: distance(c.lat, c.lng, x.lat, x.lon) })).filter(x => x.dist <= r * 1.45).sort((a, b) => a.dist - b.dist).slice(0, 40);
    if (!finderRes.length) { $("#catRes").innerHTML = `<p class="note">Nincs találat${via}. Mozgasd a térképet, növeld a sugarat, vagy keress név szerint fent.</p>`; return; }
    renderSide();
    if (via) toast(`${finderRes.length} találat (tartalék keresés – kevesebb lehet a szokásosnál).`);
  }
  async function nameSearch(e) {
    e.preventDefault();
    const q = $("#nmQ").value.trim(); if (!q) return;
    const c = map?.getCenter();
    $("#catRes").innerHTML = `<p class="note">Keresés…</p>`;
    try {
      const vb = c ? `&viewbox=${c.lng - .15},${c.lat + .1},${c.lng + .15},${c.lat - .1}` : "";
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=10&countrycodes=hu${vb}&q=${encodeURIComponent(q)}`, { headers: { "Accept-Language": "hu" } });
      const j = await res.json();
      finderRes = j.map(x => ({ name: x.name || x.display_name.split(",")[0], lat: +x.lat, lon: +x.lon, address: x.display_name.split(",").slice(1, 3).join(",").trim(), dist: c ? distance(c.lat, c.lng, +x.lat, +x.lon) : null }));
      if (!finderRes.length) { $("#catRes").innerHTML = `<p class="note">Nincs találat.</p>`; return; }
      renderSide();
      if (map) map.fitBounds(L.latLngBounds(finderRes.map(x => [x.lat, x.lon])).pad(0.2), { maxZoom: 17 });
    } catch { $("#catRes").innerHTML = `<p class="error">A keresés most nem elérhető.</p>`; }
  }

  async function create() {
    const err = $("#cerr"); err.hidden = true;
    const c = checks();
    if (!c.ok) { err.innerHTML = c.list.filter(x => !x[0]).map(x => esc(x[1])).join("<br>"); err.hidden = false; return; }
    const nums = v => String(v).split(/[,; ]+/).filter(Boolean).map(Number).filter(n => !isNaN(n));
    const meta = gameMeta(d);
    const payload = {
      name: d.name.trim(), age_group: d.age_group, radius_m: +d.radius_m || 10,
      settings: { cert_bg: d.cert_bg || "klasszikus", cert_title: (d.cert_title || "").trim(), signer: { name: (d.signer?.name || "").trim(), title: (d.signer?.title || "").trim() },
        city: d.city || "", districts: meta.districts, km: meta.km, template: d.templateId || "",
        points: { first: +d.points.first, second: +d.points.second, later: +d.points.later, hint: +d.points.hint, arrival: nums(d.points.arrival), finish: nums(d.points.finish) } },
      start_info: { ...d.start, lat: +d.start.lat, lon: +d.start.lon }, finish_info: { ...d.finish, lat: +d.finish.lat, lon: +d.finish.lon },
      stations: d.stations.map((s, i) => ({ ord: i + 1, name: s.name, lat: +s.lat, lon: +s.lon, address: s.address, clue: s.clue, story: s.story })),
      questions: d.stations.flatMap((s, i) => s.questions.map(q => {
        // a helyes válasz pozícióját összekeverjük, hogy a hálózati forgalomból se legyen kitalálható
        const ord = shuffled(q.options.map((_, j) => j));
        return { station_ord: i + 1, age_group: q.age_group, theme: q.theme, text: q.text, hint: q.hint, options: ord.map(j => q.options[j]), correct_idx: ord.indexOf(q.correct_idx) };
      }))
    };
    const btn = $("#create"); btn.disabled = true; btn.textContent = "Létrehozás…";
    try {
      const r = await api.createGame(payload);
      const list = ls.get("kv-gm", []); list.push({ code: r.code, secret: r.secret, name: payload.name, created: new Date().toISOString(), ...meta }); ls.set("kv-gm", list);
      location.hash = `#/gm/${r.code}`;
    } catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = "Játék létrehozása"; }
  }

  setClick(clickMode);
  renderStart(); renderSide(); drawMap(true);
  if (!d.stations.length && map) map.setView([47.499, 19.048], 13);
}
