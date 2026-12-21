// Belépési pont: útválasztó, kezdőlap, csatlakozás, játékmester kezdőoldal
import { api, DEMO } from "./api.js";
import { AGES } from "./routes.js";
import { $, $$, esc, ls, app, runCleanups, header, dateHu } from "./ui.js";
import { viewPlay } from "./play.js";
import { viewEditor } from "./editor.js";
import { viewGmDash, viewBoard } from "./dash.js";
import { viewCert } from "./cert.js";
// Városi felfedező: új kezdőlap, Séta és Rejtély mód (a Vadászat útvonalai változatlanok)
import { applyPrefs, prefs } from "./vf/i18n.js";
import { viewVfHome, viewWelcome, viewSettings, viewPick, viewCode } from "./vf/views.js";
import { viewWalk, viewStation, viewWalkDone } from "./vf/walk.js";
import { viewMystery, viewChapter, viewMysteryDone } from "./vf/mystery.js";
import { closeSheet } from "./vf/common.js";

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, qs] = raw.split("?");
  return { parts: path.split("/").filter(Boolean), q: new URLSearchParams(qs || "") };
}
async function route() {
  runCleanups();
  closeSheet();
  window.scrollTo(0, 0);
  const { parts, q } = parseHash();
  const [a, b, c] = parts;
  document.body.classList.toggle("vf-body", !a || ["welcome", "settings", "pick", "code", "walk", "mystery"].includes(a));
  try {
    if (!a) return await viewVfHome();
    if (a === "welcome") return viewWelcome();
    if (a === "settings") return viewSettings();
    if (a === "pick") return await viewPick();
    if (a === "code") return viewCode();
    if (a === "walk" && b && c === "done") return await viewWalkDone(b);
    if (a === "walk" && b && c) return await viewStation(b, +c);
    if (a === "walk" && b) return await viewWalk(b);
    if (a === "mystery" && b && c === "done") return await viewMysteryDone(b);
    if (a === "mystery" && b && c) return await viewChapter(b, +c);
    if (a === "mystery" && b) return await viewMystery(b);
    if (a === "hunt") return viewHome();
    if (a === "join") return viewJoin(q.get("code") || "", q.get("tab") || "");
    if (a === "play") return viewPlay(q);
    if (a === "gm" && !b) return viewGmHome();
    if (a === "gm" && b === "new") return viewEditor();
    if (a === "gm") return viewGmDash(b);
    if (a === "board" && b) return viewBoard(b);
    if (a === "cert" && b && c) return viewCert(b, c);
    await viewVfHome();
  } catch (e) {
    console.error(e);
    app().innerHTML = header() + `<main class="wrap"><p class="error">${esc(e.message)}</p><a class="btn" href="#/">Kezdőlap</a></main>`;
  }
}
window.addEventListener("hashchange", route);
applyPrefs();

/* ================= KEZDŐLAP ================= */
function viewHome() {
  const team = ls.get("kv-team");
  app().innerHTML = header() + `
  <main class="wrap home">
    <a class="small" href="#/">← Városi felfedező</a>
    <section class="hero">
      <p class="eyebrow">Csapatépítő városi játék</p>
      <h1>Keressétek meg a város legkisebb szobrait.</h1>
      <p class="lead">GPS-alapú kvízes bejárás 2–5 csapatnak. A kérdés csak az állomás 10 méteres körzetében nyílik meg, jó válasz után jön a következő cím.</p>
    </section>
    ${team ? `<a class="resume" href="#/play"><span>Folytatás</span><b>${esc(team.name)}</b><span class="mono">${esc(team.code)}</span></a>` : ""}
    <section class="choices">
      <a class="choice" href="#/join"><span class="choice-k">Csapatoknak</span><h2>Csatlakozás</h2><p>Játékkóddal vagy QR-kóddal, telefonról, app nélkül. PIN-kóddal másik telefonról is visszaléphettek.</p></a>
      <a class="choice" href="#/gm"><span class="choice-k">Szervezőknek</span><h2>Játékmester</h2><p>Útvonal sablonból vagy a 54 budapesti Kolodko-pontból, indítás, élő követés, oklevél.</p></a>
      <form class="choice" id="boardForm"><span class="choice-k">Kivetítőre</span><h2>Eredménytábla</h2>
        <div class="row"><label class="sr" for="bcode">Játékkód</label><input id="bcode" placeholder="Játékkód" maxlength="5" autocomplete="off"><button class="btn">Megnyitás</button></div>
      </form>
    </section>
    ${DEMO ? `<p class="note">Demó módban minden adat csak ebben a böngészőben él. Próbáld ki: Játékmester → Új játék → Sablonból → Létrehozás, majd egy másik fülön csatlakozz csapatként. Éles játékhoz állítsd be a Supabase-t (README: Netlify „Snippet injection”).</p>` : ""}
  </main>`;
  $("#boardForm").addEventListener("submit", e => { e.preventDefault(); const c = $("#bcode").value.trim().toUpperCase(); if (c) location.hash = `#/board/${c}`; });
}

/* ================= CSATLAKOZÁS / VISSZALÉPÉS ================= */
function viewJoin(code, tab) {
  let mode = tab === "pin" ? "pin" : "new";
  app().innerHTML = header() + `
  <main class="wrap narrow">
    <p class="eyebrow">Csapatoknak</p>
    <h1>Csatlakozás a játékhoz</h1>
    <div class="tabs two" role="tablist"><button type="button" role="tab" data-m="new">Új csapat</button><button type="button" role="tab" data-m="pin">Visszalépés PIN-kóddal</button></div>
    <form id="joinForm" class="form"></form>
  </main>`;
  const prev = { code, name: "" };
  function draw() {
    $$("[data-m]").forEach(b => { b.classList.toggle("on", b.dataset.m === mode); b.setAttribute("aria-selected", b.dataset.m === mode); });
    const f = $("#joinForm");
    f.innerHTML = `
      <label for="jcode">Játékkód</label>
      <input id="jcode" value="${esc(prev.code)}" maxlength="5" required autocomplete="off" class="mono big" placeholder="pl. K7QXM">
      <label for="jname">Csapatnév</label>
      <input id="jname" required maxlength="40" value="${esc(prev.name)}" placeholder="pl. Bronzbetyárok" autocomplete="off">
      ${mode === "new" ? `
      <label for="jmem">Csapattagok <span class="muted">(nem kötelező, az oklevélre kerül)</span></label>
      <input id="jmem" maxlength="200" placeholder="Anna, Bence, Csilla">
      <label for="jage">Korosztály</label>
      <select id="jage"><option value="">A játékmester beállítása szerint</option>${Object.entries(AGES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      <p class="note">A játék használja a telefon helyadatait. Ezeket csak a játék ideje alatt, csapatszinten tároljuk. Csatlakozás után kaptok egy 4 jegyű PIN-kódot: ezzel bármikor visszaléphettek, akár másik telefonról.</p>
      <button class="btn primary">Csatlakozás</button>` : `
      <label for="jpin">PIN-kód (4 számjegy)</label>
      <input id="jpin" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" class="mono big" placeholder="••••" autocomplete="one-time-code">
      <p class="note">A PIN a játék fejlécében látszik („PIN 1234”). Ha elfelejtettétek, a játékmester az irányítópulton látja.</p>
      <button class="btn primary">Visszalépés</button>`}
      <div class="error" id="jerr" hidden></div>`;
    const keep = () => { prev.code = $("#jcode").value; prev.name = $("#jname").value; };
    $("#jcode").oninput = keep; $("#jname").oninput = keep;
  }
  $$("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
  $("#joinForm").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = e.submitter; if (btn) btn.disabled = true;
    const err = $("#jerr"); err.hidden = true;
    try {
      const r = mode === "new"
        ? await api.join($("#jcode").value, $("#jname").value, $("#jmem").value, $("#jage").value)
        : await api.recover($("#jcode").value, $("#jname").value, $("#jpin").value);
      ls.set("kv-team", { token: r.token, code: r.game.code, name: r.team.name });
      location.hash = "#/play";
    } catch (ex) {
      err.innerHTML = esc(ex.message);
      if (/foglalt/.test(ex.message)) {
        err.innerHTML += `<br><button type="button" class="btn small" id="toPin">Ez a mi csapatunk – visszalépés PIN-kóddal</button>`;
        $("#toPin").onclick = () => { mode = "pin"; draw(); $("#jpin").focus(); };
      }
      err.hidden = false; if (btn) btn.disabled = false;
    }
  });
  draw();
}

/* ================= JÁTÉKMESTER: KEZDŐ ================= */
function viewGmHome() {
  const games = ls.get("kv-gm", []);
  const meta = g => [g.city, g.districts?.length ? g.districts.map(x => x + ".").join(", ") + " ker." : "", g.stations ? `${g.stations} állomás` : "", g.km ? `${String(g.km).replace(".", ",")} km` : ""].filter(Boolean).join(" · ");
  const draft = ls.get("kv-draft");
  app().innerHTML = header() + `
  <main class="wrap">
    <p class="eyebrow">Játékmester</p>
    <h1>Játékaim</h1>
    <div class="row wrap-row"><a class="btn primary" href="#/gm/new">${draft?.stations?.length ? `Tervezés folytatása (${draft.stations.length} állomás)` : "Új játék összeállítása"}</a></div>
    ${games.length ? `<ul class="gamelist">${games.slice().reverse().map(g => `<li><a href="#/gm/${g.code}"><span class="gl-main"><b>${esc(g.name)}</b>${meta(g) && !/állomás/.test(g.name) ? `<span class="small muted">${esc(meta(g))}</span>` : ""}</span><span class="mono">${g.code}</span><span class="muted small">${dateHu(g.created)}</span></a></li>`).join("")}</ul>`
      : `<p class="muted">Ezen az eszközön még nem hoztál létre játékot.</p>`}
    <form id="openForm" class="form card">
      <h2 class="h3">Meglévő játék megnyitása másik eszközről</h2>
      <label for="ocode">Játékkód</label><input id="ocode" maxlength="5" required class="mono">
      <label for="osec">Játékmester-kulcs</label><input id="osec" required class="mono">
      <button class="btn">Megnyitás</button>
    </form>
  </main>`;
  $("#openForm").addEventListener("submit", e => {
    e.preventDefault();
    const code = $("#ocode").value.trim().toUpperCase();
    const list = ls.get("kv-gm", []).filter(x => x.code !== code);
    list.push({ code, secret: $("#osec").value.trim(), name: code, created: new Date().toISOString() });
    ls.set("kv-gm", list); location.hash = `#/gm/${code}`;
  });
}

route();
