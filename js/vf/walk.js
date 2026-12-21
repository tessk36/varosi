// Séta mód: útvonal-előnézet, állomáslap (háromszintű leírás, felolvasás, mini-feladat), befejezés.
// A GPS segít, nem kapu: az állomáslap bárhonnan olvasható, a közelben „meglátogatott” jelzést ad.
import { $, $$, esc, app, toast, onCleanup } from "../ui.js";
import { t, tx, pick, lang, prefs } from "./i18n.js";
import { loadPkg, icon, bottomBar, settingsItem, backLink, sheet, closeSheet, rich, plain, whoIds, langNote, sampleBadge,
  watchGps, distTo, fmtM, walkMin, gmapsLink, routeMap, store, setLast, bindWho, loadPeople, whoCard, armButton } from "./common.js";
import { player, prefetch } from "./tts.js";
import { routeLength } from "../geo.js";
import { DEMO } from "../api.js";

const key = id => `vf-walk-${id}`;
const getS = id => Object.assign({ visited: {}, quiz: {}, auto: {}, level: "short" }, store.get(key(id), {}));
const putS = (id, s) => store.set(key(id), s);
const SIM = () => DEMO || /[?&]sim\b/.test(location.hash) || store.get("kv-sim");
const mainStations = p => p.stations.filter(s => !s.extra);
const kmOf = p => routeLength(mainStations(p)) * 1.3 / 1000;
const kmTxt = v => v.toFixed(1).replace(".", lang() === "en" ? "." : ",");

/* ---------- közös: helyfüggő felolvasás és meglátogatás ---------- */
function geoEngine(p, onUpdate, currentIdx) {
  const gps = watchGps(me => {
    const s = getS(p.id);
    let changed = false;
    if (me) p.stations.forEach((st, i) => {
      const d = distTo(me, st);
      if (d <= (st.radius || 40) + Math.min(me.acc || 15, 15)) {
        if (!s.visited[st.id]) { s.visited[st.id] = Date.now(); changed = true; }
        if (prefs.get().read === "geo" && s.started && !s.auto[st.id]) {
          s.auto[st.id] = Date.now(); changed = true;
          putS(p.id, s);
          if (i !== currentIdx) { store.set("vf-autoplay", { id: p.id, i }); location.hash = `#/walk/${p.id}/${i + 1}`; return; }
          playStation(p, st, s.level, true);
        }
      }
    });
    if (changed) putS(p.id, s);
    onUpdate(me);
  });
  return gps;
}
function audioItem(p, st, level) {
  const obj = st[level] || st.medium || st.short;
  const pk = pick(obj);
  const l = pk.missing ? "hu" : lang();
  return { key: `${p.id}/${st.id}/${level}/${l}`, text: `${tx(st.name)}. ${plain(pk.text)}`, lang: l, url: st.audio?.[level]?.[l] || "" };
}
function playStation(p, st, level, auto = false) {
  player.play(audioItem(p, st, level));
  if (auto) toast(`${t("autoStarted")}: ${tx(st.name)}`, "ok");
}

/* ================= ÚTVONAL ================= */
export async function viewWalk(id) {
  const p = await loadPkg(id);
  const s = getS(id);
  const N = p.stations.length;
  const nav = bottomBar([
    { icon: "list", label: t("navStations"), act: "stations" },
    { icon: "download", label: t("navOffline"), act: "offline" },
    { icon: "info", label: t("navInfo"), act: "info" },
    settingsItem()
  ]);
  const firstOpen = Math.max(0, p.stations.findIndex(x => !s.visited[x.id] && !x.extra));
  app().innerHTML = `<div class="vf">
    <div class="vf-maphead"><div id="wMap" class="vf-map tall"></div>${backLink("#/")}</div>
    <main class="vf-main">
      <p class="vf-eyebrow">${esc(t("walk"))} ${p.sample ? sampleBadge() : ""}</p>
      <h1 class="vf-h1">${esc(tx(p.title))}</h1>
      <p class="lead">${esc(tx(p.subtitle))}</p>
      <div class="vf-pills"><span>${esc(t("hours", { h: p.hours }))}</span><span>${esc(t("stations", { n: mainStations(p).length }))}</span><span>${kmTxt(kmOf(p))} km</span></div>
      ${s.started ? `<a class="btn primary big vf-wide" href="#/walk/${id}/${firstOpen + 1}">${esc(t("resume"))} · ${esc(t("stationOf", { n: firstOpen + 1, N }))}</a>`
        : `<button class="btn primary big vf-wide" id="wStart">${esc(t("start"))}</button>`}
      <ol class="vf-stlist">${p.stations.map((st, i) => `<li class="${s.visited[st.id] ? "done" : ""}${st.extra ? " extra" : ""}"><a href="#/walk/${id}/${i + 1}"><span class="n">${i + 1}</span><span><b>${esc(tx(st.name))}</b><small>${esc(tx(st.short))}</small></span>${s.visited[st.id] ? icon("check") : ""}</a></li>`).join("")}</ol>
    </main>${nav}</div>`;
  const rm = routeMap($("#wMap"), p.stations, { done: st => !!s.visited[st.id], onPin: i => location.hash = `#/walk/${id}/${i + 1}` });
  geoEngine(p, me => rm?.me(me), -1);
  if ($("#wStart")) $("#wStart").onclick = () => {
    player.unlock();
    const st = getS(id); st.started = Date.now(); putS(id, st);
    location.hash = `#/walk/${id}/1`;
  };
  bindNav(p, s);
}

function bindNav(p, s, st) {
  $$(".vf-nav [data-act]").forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === "stations") sheet(t("navStations"), `<ol class="vf-stlist">${p.stations.map((x, i) => `<li class="${getS(p.id).visited[x.id] ? "done" : ""}"><a href="#/walk/${p.id}/${i + 1}" data-close><span class="n">${i + 1}</span><span><b>${esc(tx(x.name))}</b></span>${getS(p.id).visited[x.id] ? icon("check") : ""}</a></li>`).join("")}</ol>`,
      body => body.querySelectorAll("a").forEach(l => l.addEventListener("click", closeSheet)));
    if (a === "offline") sheet(t("navOffline"), `<p>${esc(t("offlineSoon"))}</p>`);
    if (a === "info") sheet(t("infoTitle"), `<p>${esc(tx(p.subtitle))}</p>
      <h3>${esc(t("accessible"))}</h3><p>${esc(tx(p.accessible))}</p>
      <h3>${esc(t("start_pt"))} / ${esc(t("end_pt"))}</h3><p>${esc(tx(p.stations[0].name))} → ${esc(tx(mainStations(p).at(-1).name))}</p>
      <h3>${esc(t("source"))}</h3><ul>${p.sources.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="vf-langnote">${esc(t("sampleLong"))}</p>`);
    if (a === "look") sheet(t("look"), lookHtml(st));
    if (a === "who") whoSheet(st);
    if (a === "task") taskSheet(p, st);
  });
}

/* ================= ÁLLOMÁS ================= */
export async function viewStation(id, n) {
  const p = await loadPkg(id);
  const i = Math.min(Math.max(0, n - 1), p.stations.length - 1);
  const st = p.stations[i];
  let s = getS(id);
  if (!s.started) { s.started = Date.now(); putS(id, s); }
  setLast({ mode: "walk", id, n: i, href: `#/walk/${id}/${i + 1}` });
  const N = p.stations.length;
  const next = p.stations[i + 1];
  const level = s.level || "short";
  const nav = bottomBar([
    { icon: "eye", label: t("navLook"), act: "look" },
    { icon: "user", label: t("navWho"), act: "who" },
    { icon: "task", label: t("navTask"), act: "task" },
    { icon: "map", label: t("navRoute"), href: gmapsLink(st) },
    settingsItem()
  ]);
  app().innerHTML = `<div class="vf vf-has-player">
    <div class="vf-maphead"><div id="sMap" class="vf-map"></div>${backLink(`#/walk/${id}`)}<span class="vf-here" id="sHere"></span></div>
    <main class="vf-main">
      <div class="vf-kick"><span class="vf-eyebrow">${esc(t("stationOf", { n: i + 1, N }))}</span><a class="small muted" href="#/walk/${id}">${esc(tx(p.title))}</a></div>
      <h1 class="vf-h2">${esc(tx(st.name))}</h1>
      ${p.sample ? sampleBadge() : ""}
      <div class="tabs vf-seg" role="tablist">${["short", "medium", "long"].map(l => `<button type="button" role="tab" data-lv="${l}" class="${l === level ? "on" : ""}" aria-selected="${l === level}">${esc(t(l))}</button>`).join("")}</div>
      <div id="sText" class="vf-text" aria-live="polite"></div>
      <p class="vf-src">${esc(t("source"))}: ${esc(st.source || "")}</p>
      <p class="small muted">${esc(t("tappable"))}</p>
      <div id="sVisit"></div>
      ${next ? `<a class="vf-next" href="#/walk/${id}/${i + 2}"><span>${esc(t("nextStop", { name: tx(next.name), m: walkMin(distTo(st, next)) }))}</span>${icon("back", "flip")}</a>`
        : `<p class="muted">${esc(t("lastStop"))}</p>`}
      ${!next || st.extra || i === mainStations(p).length - 1 ? `<a class="btn primary vf-wide" href="#/walk/${id}/done">${esc(t("finishWalk"))}</a>` : ""}
    </main>
    <div class="vf-player no-print" id="sPlayer"></div>
    ${nav}</div>`;
  const drawText = () => {
    const lv = getS(id).level || "short";
    const obj = st[lv] || st.medium || st.short;
    $("#sText").innerHTML = rich(pick(obj).text) + langNote(obj);
    if (prefs.get().read !== "off") { prefetch(audioItem(p, st, lv)); if (next) prefetch(audioItem(p, next, lv)); }
    $$("[data-lv]").forEach(b => { b.classList.toggle("on", b.dataset.lv === lv); b.setAttribute("aria-selected", b.dataset.lv === lv); });
    drawPlayer();
  };
  $$("[data-lv]").forEach(b => b.onclick = () => { const x = getS(id); x.level = b.dataset.lv; putS(id, x); if (player.state.key.startsWith(`${id}/${st.id}/`)) player.stop(); drawText(); });
  bindWho($("#sText"));

  // lejátszósáv
  const drawPlayer = () => {
    const ps = player.state, lv = getS(id).level || "short";
    const mine = ps.key === audioItem(p, st, lv).key;
    const playing = mine && ps.playing;
    const mode = prefs.get().read;
    const pct = mine && ps.dur ? Math.min(100, ps.pos / ps.dur * 100) : 0;
    const srcLabel = mine && ps.source ? ({ file: t("srcFile"), ai: t("srcAi"), browser: t("srcBrowser") }[ps.source] || "") : "";
    const mmss = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
    $("#sPlayer").innerHTML = `<button type="button" class="vf-play" id="pBtn" aria-label="${esc(playing ? t("pause") : t("play"))}">${icon(playing ? "pause" : "play")}</button>
      <div class="vf-pl-mid"><span>${esc(playing ? (getS(id).auto[st.id] && mode === "geo" ? t("autoStarted") : t("play")) : t("play"))}${mine && ps.dur ? ` · ${mmss(ps.pos)} / ${mmss(ps.dur)}` : ""}${srcLabel ? ` · ${esc(srcLabel)}` : ""}</span>
      <div class="vf-prog"><i style="width:${pct}%"></i></div></div>
      <button type="button" class="vf-mode" id="pMode" aria-label="${esc(t("readAloud"))}">${esc(t("ra_" + mode))}</button>`;
    $("#pBtn").onclick = () => { if (mine && ps.source) player.toggle(); else { player.unlock(); playStation(p, st, lv); } };
    $("#pMode").onclick = () => { const order = ["off", "manual", "geo"]; prefs.set({ read: order[(order.indexOf(mode) + 1) % 3] }); if (prefs.get().read === "off") player.stop(); drawPlayer(); };
  };
  const off = player.on(() => drawPlayer());
  onCleanup(() => { off(); });
  drawText();

  // meglátogatás és GPS
  const drawVisit = me => {
    s = getS(id);
    const d = distTo(me, st);
    $("#sHere").innerHTML = me ? (d <= (st.radius || 40) + 15 ? `<i class="dot ok"></i>${esc(t("here"))} · ${fmtM(d)}` : `<i class="dot"></i>${esc(t("away", { d: fmtM(d) }))}`) : `<i class="dot warn"></i>${esc(t("gpsOff"))}`;
    $("#sVisit").innerHTML = s.visited[st.id] ? `<p class="vf-ok">${icon("check")} ${esc(t("visited"))}</p>`
      : `<div class="row wrap-row"><button class="btn" id="vHere">${esc(t("imHere"))}</button>${SIM() ? `<button class="btn ghost" id="vSim">${esc(t("simHere"))}</button>` : ""}</div>`;
    if ($("#vHere")) $("#vHere").onclick = () => { player.unlock(); const x = getS(id); x.visited[st.id] = Date.now(); putS(id, x); drawVisit(gps.last); };
    if ($("#vSim")) $("#vSim").onclick = () => { player.unlock(); gps.simulate(st.lat + 0.00008, st.lon); };
    rm?.me(me);
  };
  const rm = routeMap($("#sMap"), p.stations, { current: i, focus: st, done: x => !!getS(id).visited[x.id], onPin: k => location.hash = `#/walk/${id}/${k + 1}` });
  const gps = geoEngine(p, drawVisit, i);
  drawVisit(null);
  // ha a helyfüggő felolvasás egy másik állomásról ide navigált
  const ap = store.get("vf-autoplay");
  if (ap && ap.id === id && ap.i === i) { store.del("vf-autoplay"); playStation(p, st, getS(id).level || "short", true); }
  bindNav(p, s, st);
  onCleanup(() => { if (!location.hash.startsWith(`#/walk/${id}/`)) player.stop(); });
}

function lookHtml(st) {
  const fam = st.families ? `<h3>${esc(t("families"))}</h3><p>${esc(tx(st.families))}</p>${langNote(st.families)}` : "";
  const vis = st.visitors ? `<h3>${esc(t("visitors"))}</h3><p>${esc(tx(st.visitors))}</p>${langNote(st.visitors)}` : "";
  return `<p class="vf-look">${esc(tx(st.look))}</p>${langNote(st.look)}${fam}${vis}`;
}
async function whoSheet(st) {
  const people = await loadPeople().catch(() => ({}));
  const ids = [...new Set(["short", "medium", "long"].flatMap(l => Object.values(st[l] || {}).flatMap(whoIds)))];
  sheet(t("navWho"), ids.length ? ids.filter(x => people[x]).map(x => whoCard(people[x], x)).join("") : `<p class="muted">–</p>`);
}
function taskSheet(p, st) {
  const q = st.quiz; if (!q) { sheet(t("task"), `<p class="muted">–</p>`); return; }
  const draw = body => {
    const s = getS(p.id), res = s.quiz[st.id];
    const right = q.options.find(o => o.id === q.answer);
    body.innerHTML = `<p class="small muted">${esc(t("taskOpt"))}</p><h3>${esc(tx(q.q))}</h3>${langNote(q.q)}
      <div class="vf-answers">${q.options.map((o, k) => `<button type="button" class="vf-ans${res && o.id === q.answer ? " right" : ""}${res === "bad:" + o.id ? " wrong" : ""}" data-o="${o.id}"${res ? " disabled" : ""}><span class="k">${"ABCD"[k]}</span><span>${esc(tx(o.t))}</span></button>`).join("")}</div>
      ${res ? `<p class="${res === "ok" ? "vf-ok" : "vf-bad"}">${esc(res === "ok" ? t("correct") : t("wrong") + " " + t("answerWas", { a: tx(right.t) }))}</p>` : ""}`;
    body.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      const x = getS(p.id); x.quiz[st.id] = b.dataset.o === q.answer ? "ok" : "bad:" + b.dataset.o; putS(p.id, x); draw(body);
    });
  };
  sheet(t("task"), "", draw);
}

/* ================= BEFEJEZÉS ================= */
export async function viewWalkDone(id) {
  const p = await loadPkg(id);
  const s = getS(id);
  if (!s.done) { s.done = Date.now(); putS(id, s); }
  store.del("vf-last");
  const main = mainStations(p);
  const visited = main.filter(x => s.visited[x.id]).length;
  const tasks = p.stations.filter(x => x.quiz);
  const okTasks = tasks.filter(x => s.quiz[x.id] === "ok").length;
  const nm = await loadPkg(p.nextMystery).catch(() => null);
  const nav = bottomBar([
    { icon: "download", label: t("navCert"), act: "cert" },
    { icon: "summary", label: t("navSummary"), act: "sum" },
    { icon: "star", label: t("navRate"), act: "rate" },
    { icon: "home", label: t("navThemes"), href: "#/" }
  ]);
  app().innerHTML = `<div class="vf"><main class="vf-main">
    <p class="vf-eyebrow">${esc(t("walkDoneK"))}</p>
    <h1 class="vf-h1">${esc(t("walkDone"))}</h1>
    ${certHtml(s.name, tx(p.title), t("certFor"), t("certWalk"))}
    <div class="vf-stats" id="wSum"><div><b>${visited}/${main.length}</b><span>${esc(t("statStations"))}</span></div><div><b>${kmTxt(kmOf(p))}</b><span>${esc(t("statKm"))}</span></div><div><b>${okTasks}/${tasks.length}</b><span>${esc(t("statTasks"))}</span></div></div>
    ${nm ? `<a class="vf-promo" href="#/mystery/${nm.id}">${icon("search")}<span><small>${esc(t("tryMystery"))}</small><b>${esc(tx(nm.title))}</b><small>${esc(t("startAt", { p: tx(nm.startPlace) }))}</small></span></a>` : ""}
    ${rateHtml(id)}
    <a class="btn vf-wide" href="#/">${esc(t("backThemes"))}</a>
  </main>${nav}</div>`;
  bindCert(id, s);
  bindRate(id);
  $$(".vf-nav [data-act]").forEach(b => b.onclick = () => {
    const tgt = { cert: ".vf-cert", sum: "#wSum", rate: "#vfRate" }[b.dataset.act];
    document.querySelector(tgt)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

/* ---------- oklevél és értékelés (a Rejtély is használja) ---------- */
export function certHtml(name, title, pre, post, extra = "") {
  const d = new Date().toLocaleDateString({ hu: "hu-HU", en: "en-GB", de: "de-DE", it: "it-IT" }[lang()], { year: "numeric", month: "long", day: "numeric" });
  return `<div class="vf-cert"><div class="vf-cert-in">
      <p class="vf-cert-k">${esc(t("certificate"))}</p>
      <p class="vf-cert-name" id="cName">${esc(name || "…")}</p>
      <p>${esc(pre)}</p><p class="vf-cert-title">${esc(title)}</p>
      <p class="small">${esc(post)} · ${esc(d)}</p>${extra}
      <span class="vf-seal" aria-hidden="true"></span></div></div>
    <div class="form no-print"><label for="cIn">${esc(t("nameForCert"))}</label>
      <div class="row"><input id="cIn" maxlength="60" placeholder="${esc(t("namePh"))}" value="${esc(name || "")}"><button class="btn" id="cPrint">${esc(t("print"))}</button></div></div>`;
}
export function bindCert(storeKey, s, keyFn = key) {
  $("#cIn").oninput = e => { $("#cName").textContent = e.target.value || "…"; const x = store.get(keyFn(storeKey), {}); x.name = e.target.value; store.set(keyFn(storeKey), x); };
  $("#cPrint").onclick = () => { try { window.print(); } catch { toast("A nyomtatás itt nem érhető el.", "bad"); } };
}
export function rateHtml(id) {
  const r = store.get("vf-rating-" + id, null);
  return `<section class="vf-panel" id="vfRate"><h2>${esc(t("rateTitle"))}</h2>
    <div class="vf-stars" role="radiogroup" aria-label="${esc(t("rateTitle"))}">${[1, 2, 3, 4, 5].map(k => `<button type="button" role="radio" data-star="${k}" aria-checked="${r?.stars === k}" aria-label="${k}" class="${r?.stars >= k ? "on" : ""}">${icon("star")}</button>`).join("")}</div>
    <label for="rLike">${esc(t("rateLiked"))}</label><textarea id="rLike" rows="2" maxlength="500">${esc(r?.liked || "")}</textarea>
    <label for="rDis">${esc(t("rateDisliked"))}</label><textarea id="rDis" rows="2" maxlength="500">${esc(r?.disliked || "")}</textarea>
    <button class="btn primary" id="rSend">${esc(t("rateSend"))}</button></section>`;
}
export function bindRate(id) {
  let stars = store.get("vf-rating-" + id, {})?.stars || 0;
  $$("[data-star]").forEach(b => b.onclick = () => { stars = +b.dataset.star; $$("[data-star]").forEach(x => { x.classList.toggle("on", +x.dataset.star <= stars); x.setAttribute("aria-checked", +x.dataset.star === stars); }); });
  // Az értékelés ebben a verzióban az eszközön marad; a szerveroldali anonim statisztika a következő szakaszban jön.
  $("#rSend").onclick = () => { store.set("vf-rating-" + id, { stars, liked: $("#rLike").value, disliked: $("#rDis").value, at: Date.now() }); toast(t("rateThanks"), "ok"); };
}
