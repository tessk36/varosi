// Oklevél: fokozat, különdíjak, háttér- és tájolásváltás, nyomtatás
import { api } from "./api.js";
import { CERT_BGS } from "./routes.js";
import { $, esc, app, onCleanup, dateHu, duration } from "./ui.js";

const PORTRAIT_IMG = { bankjegy: "img/cert/bankjegy-p.svg", lanchid: "img/cert/lanchid-p.svg", artdeco: "img/cert/artdeco-p.svg", patina: "img/cert/patina-p.svg" };

export function bgPicker(name, current) {
  return `<div class="bgpick" role="radiogroup" aria-label="Oklevél háttere">${Object.entries(CERT_BGS).map(([k, v]) => `
    <label class="bgopt"><input type="radio" name="${name}" value="${k}" ${k === (current || "klasszikus") ? "checked" : ""}>
      <span class="bgthumb ${v.orient === "p" ? "p" : ""} ${v.img ? "" : "k"}" style="${v.img ? `background-image:url('${v.img}')` : ""}"></span>${esc(v.label)}</label>`).join("")}</div>`;
}
export function certTitle(game, team) {
  const when = team?.finished_at || game.finished_at || game.started_at || Date.now();
  const raw = (game.cert_title || "").trim() || game.name;
  return raw.replace(/\{év\}/gi, new Date(when).getFullYear()).replace(/\{dátum\}/gi, dateHu(when));
}
export const orientOf = (bg, pref) => bg === "tekercs" ? "portrait" : (pref === "portrait" || pref === "landscape") ? pref : (CERT_BGS[bg]?.orient === "p" ? "portrait" : "landscape");

// fokozat a helyezés alapján (csak célba ért csapatnak)
export function grade(i, t) {
  if (!t.finished_at) return { key: "elismero", label: "Elismerő oklevél", award: "Részvételért" };
  return [{ key: "arany", label: "Arany oklevél", award: "I. helyezés" }, { key: "ezust", label: "Ezüst oklevél", award: "II. helyezés" }, { key: "bronz", label: "Bronz oklevél", award: "III. helyezés" }][i]
    || { key: "elismero", label: "Elismerő oklevél", award: `${i + 1}. helyezés` };
}
// különdíjak az eredménytábla statisztikáiból
export function specialAwards(teams, t, game) {
  const fin = teams.filter(x => x.finished_at);
  const out = [];
  if (!t.finished_at) return out;
  const dur = x => new Date(x.finished_at) - new Date(game.started_at || x.created_at);
  if (fin.length > 1 && fin.every(x => dur(t) <= dur(x))) out.push("Leggyorsabb csapat");
  if (!t.wrongs && !t.skips && !t.hints) out.push("Hibátlan kör");
  else if (!t.hints && !t.skips) out.push("Segítség nélkül");
  const ft = Math.max(...teams.map(x => x.first_try || 0));
  if (teams.length > 1 && ft > 0 && t.first_try === ft && !out.includes("Hibátlan kör")) out.push("Villámválaszok");
  return out.slice(0, 2);
}

export function certHtml(game, t, i, teams, opt = {}) {
  const bg = CERT_BGS[opt.bg] ? opt.bg : CERT_BGS[game.cert_bg] ? game.cert_bg : "klasszikus";
  const orient = orientOf(bg, opt.orient ?? game.cert_orient);
  const gr = grade(i, t), awards = specialAwards(teams, t, game);
  const n = game.station_count, done = t.done ?? (t.finished_at ? n : Math.max(0, Math.min(t.current_ord - 1, n)));
  const img = orient === "portrait" && PORTRAIT_IMG[bg] ? `style="background-image:url('${PORTRAIT_IMG[bg]}')"` : "";
  const signer = opt.signer || game.signer || {};
  return `<article class="cert ${orient}" data-bg="${esc(bg)}" data-grade="${gr.key}" ${img}>
      <div class="cert-in">
        <p class="cert-k">${esc(gr.label)}</p>
        <p class="cert-game">${esc(certTitle({ ...game, cert_title: opt.title ?? game.cert_title }, t))}</p>
        <h1 class="cert-team">${esc(t.name)}</h1>
        ${t.members ? `<p class="cert-mem">${esc(t.members)}</p>` : ""}
        <div class="seal ${gr.key}" aria-hidden="true"><span>${t.finished_at && i < 3 ? ["I", "II", "III"][i] : "★"}</span></div>
        <p class="cert-award">${esc(gr.award)}</p>
        ${awards.length ? `<p class="cert-special">${awards.map(a => `<span>${esc(a)}</span>`).join("")}</p>` : ""}
        <dl class="cert-stats"><div><dt>Pontszám</dt><dd>${t.score}</dd></div><div><dt>Állomások</dt><dd>${done} / ${n}</dd></div><div><dt>Menetidő</dt><dd>${duration(game.started_at || t.created_at, t.finished_at)}</dd></div><div><dt>Helyezés</dt><dd>${i + 1}. / ${teams.length}</dd></div></dl>
        <div class="cert-foot"><span>${esc(game.city || "Budapest")}, ${dateHu(t.finished_at || game.finished_at || game.started_at)}</span>
          <span class="sig"><span class="sig-name">${esc(signer.name || "Tanyús István")}</span><span class="sig-title">${esc(signer.title || "Játékmester")}</span></span></div>
      </div>
    </article>`;
}

export async function viewCert(code, teamId) {
  app().innerHTML = `<main class="certwrap"><p class="muted pad">Oklevél betöltése…</p></main>`;
  let b;
  try { b = await api.board(code); } catch (e) { app().innerHTML = `<main class="wrap"><p class="error">${esc(e.message)}</p><a class="btn" href="#/">Kezdőlap</a></main>`; return; }
  const i = b.teams.findIndex(t => t.id === teamId);
  if (i < 0) { app().innerHTML = `<main class="wrap"><p class="error">Ez a csapat nem található a játékban.</p></main>`; return; }
  const t = b.teams[i];
  let bg = CERT_BGS[b.game.cert_bg] ? b.game.cert_bg : "klasszikus", orient = orientOf(bg, b.game.cert_orient);
  app().innerHTML = `<main class="certwrap">
    <div class="no-print certbar">
      <label class="small">Háttér <select id="cbg">${Object.entries(CERT_BGS).map(([k, v]) => `<option value="${k}" ${k === bg ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
      <label class="small">Tájolás <select id="cor"><option value="landscape">Fekvő A4</option><option value="portrait">Álló A4</option></select></label>
      <button class="btn primary" id="print">Nyomtatás / PDF mentése</button>
      <a class="btn ghost" href="#/board/${code}">Eredménytábla</a>
    </div>
    <div id="certSlot" class="certslot"></div>
    <p class="no-print note">Tipp: a nyomtatási ablakban válaszd a „Mentés PDF-ként” célt, a margót állítsd „Nincs”-re, és kapcsold be a „Háttérgrafikák” opciót.</p></main>`;
  const ps = document.createElement("style"); document.head.appendChild(ps); onCleanup(() => ps.remove());
  function draw() {
    orient = orientOf(bg, orient);
    $("#cor").value = orient; $("#cor").disabled = bg === "tekercs";
    $("#certSlot").innerHTML = certHtml(b.game, t, i, b.teams, { bg, orient });
    ps.textContent = `@page { size: A4 ${orient}; margin: 0; }`;
  }
  $("#cbg").onchange = e => { bg = e.target.value; if (bg === "tekercs") orient = "portrait"; draw(); };
  $("#cor").onchange = e => { orient = e.target.value; draw(); };
  $("#print").onclick = () => window.print();
  draw();
}
