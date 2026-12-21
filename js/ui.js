// Közös felületi segédek
import { DEMO } from "./api.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } }
};
export const app = () => $("#app");

let cleanups = [];
export const onCleanup = f => cleanups.push(f);
export function runCleanups() { cleanups.forEach(f => { try { f(); } catch { /* */ } }); cleanups = []; }

export const timeHu = t => t ? new Date(t).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "–";
export const dateHu = t => new Date(t || Date.now()).toLocaleDateString("hu-HU", { year: "numeric", month: "long", day: "numeric" });
export function duration(a, b) {
  if (!a || !b) return "–";
  const m = Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} óra ${m % 60} perc` : `${m} perc`;
}
export function ago(t) {
  if (!t) return "még nem";
  const s = Math.round((Date.now() - new Date(t)) / 1000);
  return s < 60 ? `${s} mp-e` : s < 3600 ? `${Math.round(s / 60)} perce` : `${Math.round(s / 3600)} órája`;
}
export const km = m => (m / 1000).toFixed(1).replace(".", ",") + " km";

export function toast(msg, kind = "") {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const t = document.createElement("div");
  t.className = `toast ${kind}`; t.textContent = msg; t.setAttribute("role", "status");
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3800);
}
export function header(extra = "") {
  return `<header class="top no-print"><div class="top-in">
    <a class="brand" href="#/hunt"><span class="brand-mark" aria-hidden="true"></span><span class="brand-txt">Kolodko-vadászat</span></a>
    <div class="top-r">${DEMO ? `<span class="pill warn" title="Nincs Supabase beállítva: az adatok csak ebben a böngészőben tárolódnak.">Demó mód</span>` : ""}${extra}</div>
  </div></header>`;
}
// kétlépéses megerősítés (nincs felugró ablak)
export function confirmButton(btn, label, action) {
  let armed = false, timer;
  const orig = btn.innerHTML;
  btn.addEventListener("click", async () => {
    if (!armed) { armed = true; btn.innerHTML = label; btn.classList.add("armed"); timer = setTimeout(() => { armed = false; btn.innerHTML = orig; btn.classList.remove("armed"); }, 4000); return; }
    clearTimeout(timer); armed = false; btn.innerHTML = orig; btn.classList.remove("armed");
    await action();
  });
}
export function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// "47,50123" és "47.50123" is elfogadott; "47.5, 19.04" párost is szétszed
export function parseNum(v) {
  if (typeof v === "number") return v;
  const n = parseFloat(String(v ?? "").trim().replace(/\s/g, "").replace(",", "."));
  return isFinite(n) ? n : NaN;
}
export function parsePair(v) {
  const m = String(v || "").trim().match(/^(-?\d+(?:[.,]\d+)?)\s*[;,\s]\s*(-?\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = parseNum(m[1]), lon = parseNum(m[2]);
  return isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
export const fmtCoord = v => isFinite(+v) && v !== "" && v != null ? (+v).toFixed(6) : "";

/* ---------- CSV ---------- */
export function toCsv(rows) {
  const cell = v => { const s = String(v ?? ""); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n");
}
export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 1)[0] || "";
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : (first.includes("\t") ? "\t" : ",");
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ""));
}
// letöltés: Blob + ideiglenes link (a játék saját oldalán fut, nem artifact-keretben)
export function download(name, text, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const slug = s => String(s || "jatek").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 50);

/* ---------- térkép ---------- */
export function makeMap(el, center = [47.4979, 19.0402], zoom = 15) {
  if (!window.L) { el.innerHTML = `<p class="muted pad">A térkép nem töltődött be (nincs internet?).</p>`; return null; }
  const map = L.map(el, { zoomControl: true, attributionControl: true, tap: false }).setView(center, zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  // a Leaflet zoom-animáció időzítője eltávolítás után is lefuthat: ilyenkor ne csináljon semmit
  onCleanup(() => { try { map._animatingZoom = false; map.stop(); map.off(); map.remove(); } catch { /* */ } });
  // Mobilon a térképre koppintáskor a Leaflet fókuszt ad a térképnek, amitől a böngésző (ragadós térképnél)
  // elugrott a lap aljára – a koppintás így máshová ment. A fókusz görgetés nélkül történik.
  const c = map.getContainer();
  c.focus = function () { HTMLElement.prototype.focus.call(this, { preventScroll: true }); };
  // ha a konténer mérete változik (fül váltás, mobil forgatás), a térkép újraszámol
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(el); onCleanup(() => ro.disconnect()); }
  return map;
}
export const pinIcon = (label, kind = "") => window.L && L.divIcon({ className: `pin ${kind}`, html: `<span>${esc(label)}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });
export function startFinishMarkers(layer, start, finish) {
  if (!window.L || !layer) return;
  if (isFinite(start?.lat) && isFinite(start?.lon)) L.marker([start.lat, start.lon], { icon: pinIcon("S", "end start") }).bindTooltip("Start: " + esc(start.name || "")).addTo(layer);
  if (isFinite(finish?.lat) && isFinite(finish?.lon)) L.marker([finish.lat, finish.lon], { icon: pinIcon("C", "end finish") }).bindTooltip("Cél: " + esc(finish.name || "")).addTo(layer);
}
