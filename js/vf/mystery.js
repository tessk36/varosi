// Rejtély mód: nyitó, fejezetek feladvánnyal, háromlépcsős segítség, nyomozónotesz, végkérdés, befejezés.
// Ebben a verzióban a válaszokat a böngésző ellenőrzi (mintatartalom); a szerveroldali ellenőrzés a Rejtély-pilot szakaszban jön.
import { $, $$, esc, app, toast } from "../ui.js";
import { t, tx } from "./i18n.js";
import { loadPkg, icon, bottomBar, settingsItem, backLink, sheet, closeSheet, rich, langNote, sampleBadge, watchGps, distTo, fmtM,
  routeMap, store, setLast, bindWho, loadPeople, whoCard, norm, armButton } from "./common.js";
import { certHtml, bindCert, rateHtml, bindRate } from "./walk.js";
import { routeLength } from "../geo.js";
import { DEMO } from "../api.js";

const key = id => `vf-mys-${id}`;
const getS = id => Object.assign({ unlocked: 0, solved: {}, hints: {}, wrong: {}, backup: {}, notes: [] }, store.get(key(id), {}));
const putS = (id, s) => store.set(key(id), s);
const SIM = () => DEMO || /[?&]sim\b/.test(location.hash) || store.get("kv-sim");

export function scoreOf(p, s) {
  const sc = p.scoring;
  let sum = 0;
  for (const c of p.chapters) {
    if (!s.solved[c.id] || c.final) continue;
    const h = s.hints[c.id] || 0;
    const hintCost = sc.hints.slice(0, h).reduce((a, b) => a + b, 0);
    sum += Math.max(0, sc.solve - hintCost - Math.min((s.wrong[c.id] || 0) * sc.wrong, sc.wrongMax));
  }
  if (s.final) sum += s.final.pts;
  return sum;
}
const kmTxt = p => (routeLength(p.chapters) * 1.3 / 1000).toFixed(1).replace(".", ",");

function castSheet(p) {
  loadPeople().then(people => sheet(t("cast"), p.cast.filter(x => people[x]).map(x => whoCard(people[x], x)).join("")));
}
function chaptersSheet(p) {
  const s = getS(p.id);
  sheet(t("chapters_t"), `<ol class="vf-stlist">${p.chapters.map((c, i) => {
    const open = i <= s.unlocked;
    return `<li class="${s.solved[c.id] ? "done" : ""}${open ? "" : " locked"}">${open ? `<a href="#/mystery/${p.id}/${i + 1}">` : `<span class="a">`}<span class="n">${i + 1}</span><span><b>${esc(tx(c.title))}</b><small>${esc(open ? tx(c.place) : t("locked"))}</small></span>${s.solved[c.id] ? icon("check") : ""}${open ? "</a>" : "</span>"}</li>`;
  }).join("")}</ol>`, body => body.querySelectorAll("a").forEach(a => a.addEventListener("click", closeSheet)));
}
function notesSheet(p) {
  const s = getS(p.id);
  sheet(t("notes"), s.notes.length ? `<ol class="vf-notes">${s.notes.map(n => `<li><small>${esc(n.ch)}</small><p>${esc(n.text)}</p></li>`).join("")}</ol>` : `<p class="muted">${esc(t("noNotes"))}</p>`);
}

/* ================= NYITÓ ================= */
export async function viewMystery(id) {
  const p = await loadPkg(id);
  const s = getS(id);
  app().innerHTML = `<div class="vf vf-dark">
    <header class="vf-hero">${backLink("#/")}<p class="vf-eyebrow">${esc(tx(p.kicker))}</p><h1 class="vf-h1">${esc(tx(p.title))}</h1>
      <div class="vf-pills"><span>${esc(t("minutes", { m: p.minutes }))}</span><span>${esc(t("chapters", { n: p.chapters.length }))}</span><span>${kmTxt(p)} km</span></div></header>
    <main class="vf-main">
      ${p.sample ? sampleBadge() : ""}
      <p class="lead">${esc(tx(p.lead))}</p>${langNote(p.lead)}
      <p class="muted">${esc(tx(p.intro))}</p>
      <p class="vf-callout">${icon("doc")}<span>${esc(t("realStory"))}</span></p>
      ${s.started ? `<a class="btn primary big vf-wide" href="#/mystery/${id}/${Math.min(s.unlocked, p.chapters.length - 1) + 1}">${esc(t("resume"))} · ${esc(t("chapterOf", { n: Math.min(s.unlocked, p.chapters.length - 1) + 1, N: p.chapters.length }))}</a>
        <button class="btn ghost" id="mRestart">${esc(t("restart"))}</button>`
        : `<button class="btn primary big vf-wide" id="mStart">${esc(t("startMystery"))}</button>`}
      <p class="small muted vf-center">${esc(t("startAt", { p: tx(p.startPlace) }))}</p>
    </main>${bottomBar([
      { icon: "users", label: t("navCast"), act: "cast" },
      { icon: "book", label: t("navChapters"), act: "chapters" },
      { icon: "doc", label: t("navRules"), act: "rules" },
      settingsItem()])}</div>`;
  if ($("#mStart")) $("#mStart").onclick = () => { const x = getS(id); x.started = Date.now(); putS(id, x); location.hash = `#/mystery/${id}/1`; };
  if ($("#mRestart")) armButton($("#mRestart"), t("restartQ"), () => { store.del(key(id)); store.del("vf-last"); viewMystery(id); });
  $$(".vf-nav [data-act]").forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === "cast") castSheet(p);
    if (a === "chapters") chaptersSheet(p);
    if (a === "rules") sheet(t("rules"), `<p>${esc(t("rulesText"))}</p><h3>${esc(t("source"))}</h3><ul>${p.sources.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="vf-langnote">${esc(t("sampleLong"))}</p>`);
  });
}

/* ================= FEJEZET ================= */
export async function viewChapter(id, n) {
  const p = await loadPkg(id);
  let s = getS(id);
  if (!s.started) { s.started = Date.now(); putS(id, s); }
  const i = Math.min(Math.max(0, n - 1), p.chapters.length - 1);
  if (i > s.unlocked) { location.hash = `#/mystery/${id}/${s.unlocked + 1}`; return; }
  const c = p.chapters[i];
  setLast({ mode: "mystery", id, n: i, href: `#/mystery/${id}/${i + 1}` });
  const N = p.chapters.length;
  let useBackup = !!s.backup[c.id];

  const render = () => {
    s = getS(id);
    const solved = s.solved[c.id];
    const task = useBackup ? c.backup : c.task;
    const h = s.hints[c.id] || 0;
    app().innerHTML = `<div class="vf">
      <header class="vf-chbar">${backLink(`#/mystery/${id}`)}<div><span>${esc(t("chapterOf", { n: i + 1, N }))}</span>
        <div class="vf-seg-prog">${p.chapters.map((x, k) => `<i class="${s.solved[x.id] ? "done" : k === i ? "cur" : ""}"></i>`).join("")}</div></div>
        <b class="vf-score">${esc(t("points", { p: scoreOf(p, s) }))}</b></header>
      <main class="vf-main">
        <h1 class="vf-h2">${esc(tx(c.title))}</h1>
        <p class="small muted">${icon("pin")} ${esc(tx(c.place))} · <span id="cHere"></span></p>
        <div class="vf-text">${rich(tx(c.story))}</div>${langNote(c.story)}
        ${c.final ? finalHtml(p, c, s) : `
        <section class="vf-task">
          <p class="vf-eyebrow">${esc(useBackup ? t("backupTask") : `${t("mysteryK")} · ${tx(task.kind || {})}`)}</p>
          <h2>${esc(tx(task.q))}</h2>
          ${task.sampleNote && !useBackup ? `<p class="vf-langnote">${esc(tx(task.sampleNote))}</p>` : ""}
          ${solved ? "" : task.type === "choice"
            ? `<div class="vf-answers">${task.options.map((o, k) => `<button type="button" class="vf-ans" data-o="${o.id}"><span class="k">${"ABCD"[k]}</span><span>${esc(tx(o.t))}</span></button>`).join("")}</div>`
            : `<form class="row" id="tForm"><label class="sr" for="tIn">${esc(t("answer"))}</label><input id="tIn" autocomplete="off" placeholder="${esc(t("answerPh"))}" required><button class="btn primary">${esc(t("check"))}</button></form>`}
          ${h && !useBackup ? `<ol class="vf-hints">${c.task.hints.slice(0, h).map(x => `<li>${esc(tx(x))}</li>`).join("")}</ol>` : ""}
          ${solved ? "" : useBackup ? "" : `<button class="btn vf-wide" id="tHint"${h >= 3 ? " disabled" : ""}>${icon("bulb")} ${esc(h >= 3 ? t("noHints") : t("hintsLeft", { n: 3 - h }))}${h < 3 ? ` <small class="muted">(−${p.scoring.hints[h]})</small>` : ""}</button>`}
        </section>
        ${solved ? `<section class="vf-facts"><p class="vf-ok">${icon("check")} ${esc(t("solved"))}</p><h2>${esc(t("realFacts"))}</h2><div class="vf-text">${rich(tx(c.facts))}</div><p class="vf-src">${esc(t("source"))}: ${esc(c.source)}</p>
          ${c.clue ? `<p class="vf-callout">${icon("notes")}<span><b>${esc(t("clueGot"))}:</b> ${esc(tx(c.clue))}</span></p>` : ""}
          <a class="btn primary big vf-wide" href="#/mystery/${id}/${i + 2}">${esc(t("continue"))}</a></section>`
        : useBackup ? "" : `<button type="button" class="linkish vf-center" id="tBackup">${esc(t("cantFind"))}</button>`}`}
        ${SIM() ? `<button class="btn ghost small" id="cSim">${esc(t("simHere"))}</button>` : ""}
      </main>${bottomBar([
        { icon: "bulb", label: t("navHint"), act: "hint" },
        { icon: "notes", label: t("navNotes"), act: "notes" },
        { icon: "map", label: t("navMap"), act: "map" },
        { icon: "bookmark", label: t("navStory"), act: "story" },
        settingsItem()])}</div>`;
    bindWho(app());
    $$("button.vf-ans").forEach(b => b.onclick = () => answer(b.dataset.o, b));
    if ($("#tForm")) $("#tForm").addEventListener("submit", e => { e.preventDefault(); answer($("#tIn").value); });
    if ($("#tHint")) $("#tHint").onclick = hint;
    if ($("#tBackup")) $("#tBackup").onclick = () => { const x = getS(id); x.backup[c.id] = true; putS(id, x); useBackup = true; render(); };
    if ($("#cSim")) $("#cSim").onclick = () => gps.simulate(c.lat + 0.00005, c.lon);
    if (c.final) bindFinal(p, c);
    $$(".vf-nav [data-act]").forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === "hint") { if (c.final) chaptersSheet(p); else { document.querySelector("#tHint")?.scrollIntoView({ behavior: "smooth", block: "center" }); document.querySelector("#tHint")?.focus(); } }
      if (a === "notes") notesSheet(p);
      if (a === "story") sheet(tx(p.title), `<p class="lead">${esc(tx(p.lead))}</p><p>${esc(tx(p.intro))}</p><p class="vf-callout">${esc(t("realStory"))}</p>`);
      if (a === "map") sheet(t("navMap"), `<div id="shMap" class="vf-map tall"></div><p><a class="btn" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${c.lat},${c.lon}" target="_blank" rel="noopener">${icon("map")} Google Maps</a></p>`,
        body => setTimeout(() => routeMap(body.querySelector("#shMap"), p.chapters.slice(0, getS(id).unlocked + 1), { current: i, focus: c, done: x => !!getS(id).solved[x.id] }), 30));
    });
    drawHere(gps?.last);
  };
  function wrongTry(b) {
    const x = getS(id); x.wrong[c.id] = (x.wrong[c.id] || 0) + 1; putS(id, x);
    toast(`${t("wrong")} −${p.scoring.wrong}`, "bad");
    if (b) { b.classList.add("wrong"); b.disabled = true; }
    $(".vf-score").textContent = t("points", { p: scoreOf(p, getS(id)) });
  }
  function answer(v, b) {
    const task = useBackup ? c.backup : c.task;
    const ok = task.type === "choice" ? task.answer.includes(v) : task.answer.some(a => norm(a) === norm(v));
    if (!ok) return wrongTry(b);
    const x = getS(id);
    x.solved[c.id] = Date.now();
    x.unlocked = Math.max(x.unlocked, i + 1);
    if (c.clue && !x.notes.some(nn => nn.id === c.id)) x.notes.push({ id: c.id, ch: `${i + 1}. ${tx(c.title)}`, text: tx(c.clue) });
    putS(id, x);
    toast(`${t("correct")} +${p.scoring.solve}`, "ok");
    render();
  }
  function hint() {
    const x = getS(id); const h = x.hints[c.id] || 0; if (h >= 3) return;
    x.hints[c.id] = h + 1; putS(id, x); render();
    document.querySelector(".vf-hints li:last-child")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const drawHere = me => {
    const el = $("#cHere"); if (!el) return;
    const d = distTo(me, c);
    el.textContent = me ? (d <= c.radius + 15 ? t("here") : t("away", { d: fmtM(d) })) : t("gpsOff");
  };
  let gps = null;
  render();
  gps = watchGps(drawHere);
}

function finalHtml(p, c, s) {
  if (s.final) {
    return `<section class="vf-facts"><p class="vf-eyebrow">${esc(t("end_" + s.final.ending))}</p><div class="vf-text">${rich(tx(c.endings[s.final.ending]))}</div>
      <p class="vf-src">${esc(t("source"))}: ${esc(c.source)}</p>
      <a class="btn primary big vf-wide" href="#/mystery/${p.id}/done">${esc(t("mysteryDone"))}</a></section>`;
  }
  return `<section class="vf-task"><p class="vf-eyebrow">${esc(t("finalQ"))}</p>
    ${c.finalQs.map((q, k) => `<fieldset class="vf-q"><legend>${k + 1}. ${esc(tx(q.q))} <small class="muted">(+${p.scoring.final[k]})</small></legend>
      <div class="vf-answers">${q.options.map((o, j) => `<label class="vf-ans radio"><input type="radio" name="fq${k}" value="${o.id}"><span class="k">${"ABCD"[j]}</span><span>${esc(tx(o.t))}</span></label>`).join("")}</div></fieldset>`).join("")}
    <button class="btn primary big vf-wide" id="fSend" disabled>${esc(t("finalSend"))}</button></section>`;
}
function bindFinal(p, c) {
  const btn = $("#fSend"); if (!btn) return;
  const vals = () => c.finalQs.map((_, k) => document.querySelector(`input[name="fq${k}"]:checked`)?.value);
  $$('.vf-q input[type="radio"]').forEach(r => r.onchange = () => { btn.disabled = vals().some(v => !v); });
  btn.onclick = () => {
    const v = vals();
    const right = c.finalQs.map((q, k) => v[k] === q.answer);
    const pts = right.reduce((a, ok, k) => a + (ok ? p.scoring.final[k] : 0), 0);
    const ending = right.every(Boolean) ? "full" : right[0] ? "partial" : "wrong";
    const x = getS(p.id); x.final = { answers: v, right, pts, ending, at: Date.now() }; x.solved[c.id] = Date.now(); putS(p.id, x);
    location.hash = `#/mystery/${p.id}/done`;
  };
}

/* ================= BEFEJEZÉS ================= */
export async function viewMysteryDone(id) {
  const p = await loadPkg(id);
  const s = getS(id);
  if (!s.final) { location.hash = `#/mystery/${id}`; return; }
  store.del("vf-last");
  const c = p.chapters.at(-1);
  const hints = Object.values(s.hints).reduce((a, b) => a + b, 0);
  const wrong = Object.values(s.wrong).reduce((a, b) => a + b, 0);
  app().innerHTML = `<div class="vf"><main class="vf-main">
    <p class="vf-eyebrow">${esc(t("mysteryDone"))} · ${esc(t("end_" + s.final.ending))}</p>
    <h1 class="vf-h1">${esc(tx(p.title))}</h1>
    <div class="vf-text">${rich(tx(c.endings[s.final.ending]))}</div>
    ${certHtml(s.name, tx(p.title), t("certSolved"), "Budapest", `<p class="vf-cert-pts">${esc(t("score"))}: ${scoreOf(p, s)}</p>`)}
    <div class="vf-stats" id="mSum"><div><b>${scoreOf(p, s)}</b><span>${esc(t("score"))}</span></div><div><b>${hints}</b><span>${esc(t("hint"))}</span></div><div><b>${wrong}</b><span>${esc(t("wrongs"))}</span></div></div>
    ${rateHtml(id)}
    <a class="btn vf-wide" href="#/">${esc(t("backThemes"))}</a>
  </main>${bottomBar([
    { icon: "download", label: t("navCert"), act: "cert" },
    { icon: "summary", label: t("navSummary"), act: "sum" },
    { icon: "star", label: t("navRate"), act: "rate" },
    { icon: "home", label: t("navThemes"), href: "#/" }])}</div>`;
  bindCert(id, s, key);
  bindRate(id);
  $$(".vf-nav [data-act]").forEach(b => b.onclick = () => document.querySelector({ cert: ".vf-cert", sum: "#mSum", rate: "#vfRate" }[b.dataset.act])?.scrollIntoView({ behavior: "smooth", block: "center" }));
}
