// Városi felfedező – közös elemek: csomagok betöltése, ikonok, alsó ikonsáv, lap (sheet), GPS, szövegformázás.
import { esc, ls, onCleanup } from "../ui.js";
import { t, tx, pick, lang, APP_NAME, LANGS } from "./i18n.js";
import { distance } from "../geo.js";

export const VF_VERSION = "0.1.0";

/* ---------- csomagok ---------- */
// A kezdőlap katalógusa. A tartalom a data/<id>.json fájlban van.
export const CATALOG = [
  { id: "pesti-klasszikus", mode: "walk" },
  { id: "arviz-1838", mode: "mystery" }
];
const cache = {};
export async function loadJson(name) {
  if (!cache[name]) cache[name] = fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(`data/${name}.json: ${r.status}`); return r.json(); });
  try { return await cache[name]; } catch (e) { delete cache[name]; throw e; }
}
export const loadPkg = id => loadJson(id);
export const loadPeople = () => loadJson("kikicsoda").then(d => d.people);

/* ---------- szöveg ---------- */
// {{azonosító|Megjelenő név}} → koppintható név a „Ki kicsoda?” kártyához
export function rich(text) {
  return esc(text).replace(/\{\{([\w-]+)\|([^}]+)\}\}/g, (_, id, name) => `<button type="button" class="who" data-who="${id}">${name}</button>`)
    .split(/\n{2,}/).map(p => `<p>${p}</p>`).join("");
}
export const plain = text => String(text || "").replace(/\{\{[\w-]+\|([^}]+)\}\}/g, "$1");
export const whoIds = text => [...String(text || "").matchAll(/\{\{([\w-]+)\|/g)].map(m => m[1]);
// hiányzó fordítás / gépi fordítás jelzése
export function langNote(obj) {
  const p = pick(obj);
  if (p.missing) return `<p class="vf-langnote">${esc(t("noTranslation", { lang: t("lang_missing") }))}</p>`;
  if (p.machine && obj && obj._machine !== false) return `<p class="vf-langnote">${esc(t("machine"))}</p>`;
  return "";
}
export const sampleBadge = () => `<span class="vf-sample" title="${esc(t("sampleLong"))}">${esc(t("sample"))}</span>`;

/* ---------- ikonok (vonalas SVG) ---------- */
const P = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h3v3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3 0 4 1.5 4.7 4"/>',
  task: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.01"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  notes: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  summary: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  route: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M6 8.5c0 3 2 4.5 6 4.5s6 1.5 6 4.5"/><path d="M15 20c1.5 0 3-.8 3-2.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  volume: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'
};
export const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ""}</svg>`;

/* ---------- váz ---------- */
// items: [{ icon, label, href } vagy { icon, label, act }]
export function bottomBar(items, active = "") {
  return `<nav class="vf-nav no-print" aria-label="${esc(APP_NAME)}">${items.map((it, i) => {
    const on = it.key && it.key === active ? " on" : "";
    const inner = `${icon(it.icon)}<span>${esc(it.label)}</span>`;
    return it.href ? `<a class="vf-nav-i${on}" href="${it.href}"${on ? ' aria-current="page"' : ""}>${inner}</a>`
      : `<button type="button" class="vf-nav-i${on}" data-act="${esc(it.act)}" data-i="${i}">${inner}</button>`;
  }).join("")}</nav>`;
}
export const settingsItem = () => ({ icon: "gear", label: t("navSettings"), href: "#/settings" });
export function topBar() {
  return `<header class="vf-top no-print"><a class="vf-brand" href="#/"><span class="vf-logo" aria-hidden="true"></span><span>${esc(APP_NAME)}</span></a>
    <a class="vf-langchip" href="#/settings" aria-label="${esc(t("lang"))}: ${esc(LANGS[lang()])}">${lang().toUpperCase()}</a></header>`;
}
export function backLink(href, label = t("back")) {
  return `<a class="vf-back" href="${href}" aria-label="${esc(label)}">${icon("back")}</a>`;
}

/* ---------- alsó lap (sheet) ---------- */
export function sheet(title, html, onMount) {
  closeSheet();
  const wrap = document.createElement("div");
  wrap.className = "vf-sheet-wrap";
  wrap.innerHTML = `<div class="vf-sheet-bg" data-close></div>
    <section class="vf-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header><h2>${esc(title)}</h2><button type="button" class="vf-iconbtn" data-close aria-label="${esc(t("close"))}">${icon("x")}</button></header>
      <div class="vf-sheet-body">${html}</div>
    </section>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", closeSheet));
  const onKey = e => { if (e.key === "Escape") closeSheet(); };
  document.addEventListener("keydown", onKey);
  wrap._off = () => document.removeEventListener("keydown", onKey);
  wrap.querySelector(".vf-sheet header button").focus({ preventScroll: true });
  if (onMount) onMount(wrap.querySelector(".vf-sheet-body"));
  bindWho(wrap);
  return wrap;
}
export function closeSheet() {
  document.querySelectorAll(".vf-sheet-wrap").forEach(w => { w._off?.(); w.remove(); });
}

/* ---------- Ki kicsoda? ---------- */
export async function showWho(id) {
  const people = await loadPeople().catch(() => ({}));
  const p = people[id];
  if (!p) return;
  sheet(t("navWho"), whoCard(p, id));
}
export function whoCard(p, id) {
  return `<article class="vf-who" data-id="${esc(id)}"><h3>${esc(p.name)}${p.years ? ` <span class="muted">(${esc(p.years)})</span>` : ""}</h3>
    <p>${esc(tx(p.text))}</p>${langNote(p.text)}
    <p class="vf-src">${esc(t("source"))}: Budapest sztori-séták, Ki kicsoda? · ${esc(t("sample"))}</p></article>`;
}
export function bindWho(root) {
  root.addEventListener("click", e => {
    const b = e.target.closest(".who");
    if (b) { e.preventDefault(); showWho(b.dataset.who); }
  });
}

/* ---------- GPS ---------- */
// Egy figyelő a nézet élettartamára. A szimulált hely (teszt) felülírja a valódit.
export function watchGps(onPos) {
  let sim = null, last = null, wid = null;
  const emit = p => { last = p; onPos(p); };
  if (navigator.geolocation) {
    try {
      wid = navigator.geolocation.watchPosition(
        pos => { if (!sim) emit({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }); },
        () => { if (!sim) emit(null); },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    } catch { emit(null); }
  } else emit(null);
  let wake;
  if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { wake = w; }).catch(() => {});
  onCleanup(() => { if (wid != null) navigator.geolocation.clearWatch(wid); wake?.release?.(); });
  return {
    simulate(lat, lon) { sim = { lat, lon, acc: 5, sim: true }; emit(sim); },
    get last() { return last; }
  };
}
export const distTo = (me, s) => me ? distance(me.lat, me.lon, s.lat, s.lon) : null;
export const fmtM = m => m == null ? "–" : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", lang() === "en" ? "." : ",")} km`;
export const walkMin = m => Math.max(1, Math.round(m * 1.3 / 75)); // 4,5 km/h, légvonal × 1,3
export const gmapsLink = s => `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${s.lat},${s.lon}`;

/* ---------- térkép ---------- */
export function routeMap(el, stations, opts = {}) {
  if (!window.L) { el.classList.add("vf-map-off"); return null; }
  const map = L.map(el, { zoomControl: false, attributionControl: true, tap: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
  const main = stations.filter(s => !s.extra);
  L.polyline(main.map(s => [s.lat, s.lon]), { color: getComputedStyle(document.documentElement).getPropertyValue("--patina").trim() || "#2f7266", weight: 4, dashArray: "2 9", lineCap: "round" }).addTo(map);
  stations.forEach((s, i) => {
    const cls = ["vf-pin", s.extra ? "extra" : "", opts.current === i ? "cur" : "", opts.done?.(s) ? "done" : ""].join(" ");
    const m = L.marker([s.lat, s.lon], { icon: L.divIcon({ className: cls, html: `<span>${i + 1}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }), keyboard: true, title: tx(s.name) }).addTo(map);
    if (opts.onPin) m.on("click", () => opts.onPin(i));
  });
  const b = L.latLngBounds(stations.map(s => [s.lat, s.lon]));
  if (opts.focus) map.setView([opts.focus.lat, opts.focus.lon], 17); else map.fitBounds(b, { padding: [28, 28] });
  let meM = null, meC = null;
  const c = map.getContainer();
  c.focus = function () { HTMLElement.prototype.focus.call(this, { preventScroll: true }); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(el); onCleanup(() => ro.disconnect()); }
  onCleanup(() => { try { map.off(); map.remove(); } catch { /* */ } });
  return {
    map,
    me(p) {
      if (!p) return;
      if (!meM) {
        meC = L.circle([p.lat, p.lon], { radius: p.acc || 10, weight: 0, fillOpacity: .15 }).addTo(map);
        meM = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "vf-me", html: "<span></span>", iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false }).addTo(map);
      } else { meM.setLatLng([p.lat, p.lon]); meC.setLatLng([p.lat, p.lon]).setRadius(p.acc || 10); }
    }
  };
}

/* ---------- állapot ---------- */
export const store = {
  get: (k, d) => ls.get(k, d),
  set: (k, v) => ls.set(k, v),
  del: k => ls.del(k)
};
export function setLast(o) { ls.set("vf-last", Object.assign({ at: Date.now() }, o)); }
// kétlépéses megerősítés felugró ablak nélkül
export function armButton(btn, armedLabel, action) {
  let armed = false, timer; const orig = btn.innerHTML;
  btn.addEventListener("click", () => {
    if (!armed) { armed = true; btn.textContent = armedLabel; btn.classList.add("armed"); timer = setTimeout(() => { armed = false; btn.innerHTML = orig; btn.classList.remove("armed"); }, 4000); return; }
    clearTimeout(timer); action();
  });
}
// szöveges válasz összevetése: kisbetű, ékezet és írásjel nélkül
export const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
