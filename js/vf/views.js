// Városi felfedező – kezdőlap, első indítás, beállítások, ajánló, kódos belépés.
import { $, $$, esc, app, toast } from "../ui.js";
import { t, tx, prefs, LANGS, STYLES, APP_NAME } from "./i18n.js";
import { CATALOG, loadPkg, icon, bottomBar, settingsItem, topBar, backLink, store, sampleBadge, VF_VERSION } from "./common.js";
import { geminiTts, GEMINI_VOICES, GEMINI_MODEL, player } from "./tts.js";

const homeNav = active => bottomBar([
  { key: "home", icon: "home", label: t("navThemes"), href: "#/" },
  { key: "pick", icon: "star", label: t("navPick"), href: "#/pick" },
  { key: "code", icon: "qr", label: t("navCode"), href: "#/code" },
  { key: "settings", ...settingsItem() }
], active);

const MODE_ICON = { walk: "route", mystery: "search", hunt: "pin" };

/* ================= KEZDŐLAP ================= */
export async function viewVfHome(filter = "all") {
  if (!prefs.get().lang) { location.hash = "#/welcome"; return; }
  const pkgs = await Promise.all(CATALOG.map(c => loadPkg(c.id).catch(() => null)));
  const cards = pkgs.filter(Boolean).map(p => ({ mode: p.mode, href: `#/${p.mode}/${p.id}`, title: tx(p.title),
    meta: p.mode === "walk" ? [t("walk"), t("hours", { h: p.hours }), t("stations", { n: p.stations.filter(s => !s.extra).length })]
      : [t("mystery"), t("minutes", { m: p.minutes }), t("chapters", { n: p.chapters.length })], sample: p.sample }));
  cards.push({ mode: "hunt", href: "#/hunt", title: "Kolodko-vadászat", meta: [t("hunt"), t("huntSub")], tag: t("huntTeam") });
  const last = store.get("vf-last");
  let resume = "";
  if (last?.id) {
    const p = pkgs.find(x => x?.id === last.id);
    if (p) resume = `<a class="vf-resume" href="${esc(last.href)}">${icon("play")}<span><b>${esc(t("resume"))}: ${esc(tx(p.title))}</b>
      <small>${esc(last.mode === "walk" ? t("stationOf", { n: last.n + 1, N: p.stations.length }) : t("chapterOf", { n: last.n + 1, N: p.chapters.length }))}</small></span></a>`;
  }
  const draw = () => {
    const list = cards.filter(c => filter === "all" || c.mode === filter);
    $("#vfCards").innerHTML = list.map(c => `
      <a class="vf-card m-${c.mode}" href="${c.href}">
        <div class="vf-card-top"><span class="vf-tag">${esc(c.tag || t(c.mode))}</span>${icon(MODE_ICON[c.mode], "big")}</div>
        <div class="vf-card-body"><h2>${esc(c.title)}</h2><p>${esc(c.meta.join(" · "))}</p>${c.sample ? sampleBadge() : ""}</div>
      </a>`).join("") + `<p class="vf-foot">${esc(t("moreSoon"))} ${esc(t("footFree"))}</p>`;
    $$("[data-f]").forEach(b => { b.classList.toggle("on", b.dataset.f === filter); b.setAttribute("aria-selected", b.dataset.f === filter); });
  };
  app().innerHTML = `<div class="vf">${topBar()}
    <main class="vf-main">
      <h1 class="vf-h1">${esc(t("tagline"))}</h1>
      ${resume}
      <div class="tabs vf-filter" role="tablist">${["all", "walk", "mystery", "hunt"].map(f => `<button type="button" role="tab" data-f="${f}">${esc(t(f))}</button>`).join("")}</div>
      <div id="vfCards" class="vf-cards"></div>
    </main>${homeNav("home")}</div>`;
  $$("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
  draw();
}

/* ================= ELSŐ INDÍTÁS ================= */
export function viewWelcome() {
  const p = prefs.get();
  let l = p.lang || (navigator.language || "hu").slice(0, 2); if (!LANGS[l]) l = "hu";
  let s = p.style;
  const draw = () => {
    prefs.set({ style: s }); // a stílus azonnal látszik
    app().innerHTML = `<div class="vf"><main class="vf-main vf-welcome">
      <span class="vf-logo big" aria-hidden="true"></span>
      <h1 class="vf-h1">${esc(tFor(l, "welcomeTitle"))}</h1>
      <div class="vf-langs">${Object.entries(LANGS).map(([k, v]) => `<button type="button" class="vf-opt${k === l ? " on" : ""}" data-l="${k}" aria-pressed="${k === l}"><b>${v}</b><small>${k.toUpperCase()}</small></button>`).join("")}</div>
      <p class="vf-eyebrow">${esc(tFor(l, "style"))}</p>
      <div class="vf-styles">${STYLES.map(k => styleTile(k, k === s, l)).join("")}</div>
      <p class="muted small">${esc(tFor(l, "laterNote"))}</p>
      <button class="btn primary big vf-wide" id="wGo">${esc(tFor(l, "next"))}</button>
    </main></div>`;
    $$("[data-l]").forEach(b => b.onclick = () => { l = b.dataset.l; draw(); });
    $$("[data-s]").forEach(b => b.onclick = () => { s = b.dataset.s; draw(); });
    $("#wGo").onclick = () => { prefs.set({ lang: l, style: s }); location.hash = "#/"; };
  };
  draw();
}
// az első indításkor a még el nem mentett nyelven kell mutatni
function tFor(l, k) { const save = prefs.get().lang; prefs.set({ lang: l }); const r = t(k); prefs.set({ lang: save }); return r; }
function styleTile(k, on, l) {
  const lab = l ? tFor(l, "st_" + k) : t("st_" + k);
  return `<button type="button" class="vf-style s-${k}${on ? " on" : ""}" data-s="${k}" aria-pressed="${on}">
    <span class="sw" aria-hidden="true"><i></i><i></i><i></i></span><b>${esc(lab)}</b>${l ? "" : `<small>${esc(t("st_" + k + "_d"))}</small>`}</button>`;
}

/* ================= BEÁLLÍTÁSOK ================= */
export function viewSettings() {
  const draw = () => {
    const p = prefs.get();
    app().innerHTML = `<div class="vf"><header class="vf-bar">${backLink("javascript:history.back()")}<h1>${esc(t("settings"))}</h1></header>
    <main class="vf-main">
      <section><p class="vf-eyebrow">${esc(t("style"))}</p><div class="vf-styles">${STYLES.map(k => styleTile(k, k === p.style)).join("")}</div></section>
      <section><p class="vf-eyebrow">${esc(t("lang"))}</p>
        <div class="tabs vf-seg" role="radiogroup">${Object.keys(LANGS).map(k => `<button type="button" role="radio" data-l="${k}" class="${k === (p.lang || "hu") ? "on" : ""}" aria-checked="${k === (p.lang || "hu")}" aria-label="${LANGS[k]}">${k.toUpperCase()}</button>`).join("")}</div></section>
      <section><p class="vf-eyebrow">${esc(t("readAloud"))}</p>
        <div class="tabs vf-seg" role="radiogroup">${["off", "manual", "geo"].map(k => `<button type="button" role="radio" data-r="${k}" class="${k === p.read ? "on" : ""}" aria-checked="${k === p.read}">${esc(t("ra_" + k))}</button>`).join("")}</div>
        <p class="muted small">${esc(t("ra_" + p.read + "_d"))}</p></section>
      <section class="vf-panel">
        <div class="vf-panel-h">${icon("key")}<h2>${esc(t("apiKey"))}</h2><span class="vf-status ${p.apiKey ? "ok" : ""}">${esc(p.apiKey ? t("isSet") : t("notSet"))}</span></div>
        <p class="small">${esc(t("keyIntro"))}</p>
        <label for="sProv">${esc(t("provider"))}</label>
        <select id="sProv"><option value="gemini">Google Gemini</option></select>
        <label for="sKey">${esc(t("key"))}</label>
        <div class="row"><input id="sKey" type="password" autocomplete="off" spellcheck="false" placeholder="${esc(p.apiKey ? "••••••••••••" + p.apiKey.slice(-4) : t("keyPh"))}"></div>
        <label for="sVoice">${esc(t("voice"))}</label>
        <select id="sVoice">${GEMINI_VOICES.map(v => `<option${v === p.voice ? " selected" : ""}>${v}</option>`).join("")}</select>
        <div class="row wrap-row"><button class="btn primary" id="sSave">${esc(t("save"))}</button>
          <button class="btn" id="sTest"${p.apiKey ? "" : " disabled"}>${icon("volume")} ${esc(t("test"))}</button>
          <button class="btn danger ghost" id="sDel"${p.apiKey ? "" : " disabled"}>${esc(t("del"))}</button></div>
        <p class="note">${esc(t("keyPrivacy"))} (${GEMINI_MODEL})</p>
      </section>
      <section class="vf-about"><p class="vf-eyebrow">${esc(t("about"))}</p>
        <p class="small muted">${esc(APP_NAME)} · ${esc(t("version"))} ${VF_VERSION} · Budapest · ${esc(t("footFree"))}</p>
        <p class="small muted">${esc(t("sampleLong"))}</p></section>
    </main>${bottomBar([{ key: "home", icon: "home", label: t("navThemes"), href: "#/" }, { key: "pick", icon: "star", label: t("navPick"), href: "#/pick" }, { key: "code", icon: "qr", label: t("navCode"), href: "#/code" }, { key: "settings", ...settingsItem() }], "settings")}</div>`;
    $$("[data-s]").forEach(b => b.onclick = () => { prefs.set({ style: b.dataset.s }); draw(); });
    $$("[data-l]").forEach(b => b.onclick = () => { prefs.set({ lang: b.dataset.l }); draw(); });
    $$("[data-r]").forEach(b => b.onclick = () => { prefs.set({ read: b.dataset.r }); draw(); });
    $("#sVoice").onchange = e => prefs.set({ voice: e.target.value });
    $("#sSave").onclick = () => {
      const v = $("#sKey").value.trim();
      if (v) { prefs.set({ apiKey: v, apiProvider: "gemini" }); toast(t("keySaved"), "ok"); draw(); }
    };
    $("#sDel").onclick = () => { prefs.set({ apiKey: "" }); toast(t("keyDeleted")); draw(); };
    $("#sTest").onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true;
      player.unlock();
      try {
        const blob = await geminiTts(t("keyOk"), prefs.get().lang || "hu", prefs.get().apiKey, prefs.get().voice, { noCache: true });
        new Audio(URL.createObjectURL(blob)).play().catch(() => {});
        toast(t("keyOk"), "ok");
      } catch (ex) { toast(t("keyBad", { e: ex.message }), "bad"); }
      btn.disabled = false;
    };
  };
  draw();
}

/* ================= AJÁNLÓ: „Mit játsszak?” ================= */
export async function viewPick() {
  const W = await loadPkg("pesti-klasszikus"), M = await loadPkg("arviz-1838");
  const a = { i: "", tm: "", w: "" };
  const Q = [["i", "pickQ1", ["sights", "story", "game"], "pi_"], ["tm", "pickQ2", ["short", "mid", "long"], "pt_"], ["w", "pickQ3", ["alone", "family", "group"], "pw_"]];
  const draw = () => {
    const r = recommend(a, W, M);
    app().innerHTML = `<div class="vf">${topBar()}<main class="vf-main">
      <h1 class="vf-h1">${esc(t("pickTitle"))}</h1>
      ${Q.map(([k, q, opts, pre]) => `<fieldset class="vf-q"><legend>${esc(t(q))}</legend><div class="vf-chips">${opts.map(o => `<button type="button" class="vf-chip${a[k] === o ? " on" : ""}" data-k="${k}" data-v="${o}" aria-pressed="${a[k] === o}">${esc(t(pre + o))}</button>`).join("")}</div></fieldset>`).join("")}
      ${r ? `<a class="vf-card m-${r.mode} vf-pick" href="${r.href}"><div class="vf-card-top"><span class="vf-tag">${esc(t("pickResult"))}</span>${icon(MODE_ICON[r.mode], "big")}</div>
        <div class="vf-card-body"><h2>${esc(r.title)}</h2><p>${esc(r.why)}</p></div></a>` : ""}
    </main>${homeNav("pick")}</div>`;
    $$("[data-k]").forEach(b => b.onclick = () => { a[b.dataset.k] = b.dataset.v; draw(); });
  };
  draw();
}
// szabályalapú ajánlás, AI nélkül
function recommend(a, W, M) {
  if (!a.i || !a.tm || !a.w) return null;
  if (a.i === "game" || a.w === "group" && a.i !== "sights") return { mode: "hunt", href: "#/hunt", title: "Kolodko-vadászat", why: t("huntIntro") };
  if (a.i === "story" && a.tm !== "short") return { mode: "mystery", href: "#/mystery/arviz-1838", title: tx(M.title), why: `${t("mystery")} · ${t("minutes", { m: M.minutes })} · ${t("chapters", { n: M.chapters.length })}` };
  return { mode: "walk", href: "#/walk/pesti-klasszikus", title: tx(W.title), why: `${t("walk")} · ${t("hours", { h: W.hours })} · ${tx(W.subtitle)}` };
}

/* ================= KÓD ================= */
export function viewCode() {
  app().innerHTML = `<div class="vf">${topBar()}<main class="vf-main">
    <h1 class="vf-h1">${esc(t("codeTitle"))}</h1>
    <p class="muted">${esc(t("codeIntro"))}</p>
    <form id="cForm" class="form"><label for="cCode">${esc(t("navCode"))}</label>
      <input id="cCode" class="mono big" maxlength="5" autocomplete="off" placeholder="${esc(t("codePh"))}" required>
      <div class="row wrap-row"><button class="btn primary" value="join">${esc(t("join"))}</button><button class="btn" value="board">${esc(t("board"))}</button></div></form>
    <p class="note">${esc(t("huntIntro"))}</p>
    <a class="btn ghost" href="#/hunt">${esc(t("huntOpen"))}</a>
  </main>${homeNav("code")}</div>`;
  $("#cForm").addEventListener("submit", e => {
    e.preventDefault();
    const c = $("#cCode").value.trim().toUpperCase(); if (!c) return;
    location.hash = e.submitter?.value === "board" ? `#/board/${c}` : `#/join?code=${encodeURIComponent(c)}`;
  });
}
