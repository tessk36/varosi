// Játékmester irányítópult és nyilvános eredménytábla
import { api } from "./api.js";
import { AGES, CERT_BGS } from "./routes.js";
import { CATALOG } from "./catalog.js";
import { distance } from "./geo.js";
import { $, $$, esc, ls, app, onCleanup, toast, header, confirmButton, makeMap, pinIcon, startFinishMarkers, timeHu, duration, ago, toCsv, download, slug } from "./ui.js";
import { bgPicker, certHtml, orientOf } from "./cert.js";
import { routeCsv, emptyDraft } from "./editor.js";

const KIND = { arrive: "megérkezett", answer: "válaszolt", hint: "segítséget kért", skip: "kihagyta (0 pont)", manual_unlock: "kézi feloldás", finish: "célba ért" };

function overviewToDraft(o) {
  const g = o.game, d = emptyDraft();
  Object.assign(d, { mode: "empty", modeDetail: `másolat: ${g.code}`, name: g.name + " (másolat)", nameAuto: false, city: g.settings?.city || "Budapest",
    age_group: g.age_group, radius_m: g.radius_m, cert_bg: g.settings?.cert_bg || "klasszikus", cert_title: g.settings?.cert_title || "",
    signer: g.settings?.signer || d.signer, start: { ...d.start, ...(g.start_info || {}) }, finish: { ...d.finish, ...(g.finish_info || {}) } });
  const p = g.settings?.points; if (p) d.points = { ...d.points, ...p, arrival: (p.arrival || []).join(","), finish: (p.finish || []).join(",") };
  d.stations = o.stations.map(s => {
    const c = CATALOG.find(x => distance(x.lat, x.lon, s.lat, s.lon) < 25);
    return { name: s.name, lat: s.lat, lon: s.lon, address: s.address || "", clue: s.clue || "", story: s.story || "", catalogId: c?.id, district: c?.district, conf: c?.conf,
      questions: (o.questions || []).filter(q => q.station_ord === s.ord).map(({ station_ord, ...q }) => q) };
  });
  return d;
}

export function viewGmDash(code) {
  code = code.toUpperCase();
  const entry = ls.get("kv-gm", []).find(g => g.code === code);
  if (!entry) { location.hash = "#/gm"; toast("Add meg a játékmester-kulcsot a megnyitáshoz.", "bad"); return; }
  const joinUrl = `${location.origin}${location.pathname}#/join?code=${code}`;
  app().innerHTML = header(`<a class="btn ghost small" href="#/gm">Játékaim</a>`) + `
  <main class="wrap wide">
    <div class="dash-head">
      <div><p class="eyebrow">Játékmester · irányítópult</p><h1 id="gname">${esc(entry.name)}</h1>
        <div class="row wrap-row"><span class="code mono">${code}</span><span id="gstatus" class="pill">…</span></div></div>
      <div class="row wrap-row" id="gbtns"></div>
    </div>
    <div class="dash">
      <section class="card join-card">
        <div id="qr" class="qr" aria-label="QR-kód a csatlakozáshoz"></div>
        <div><h2 class="h3">Csatlakozás</h2><p class="small">Olvassák be a QR-kódot, vagy írják be a kódot a kezdőlapon.</p>
          <p class="mono small selectable">${esc(joinUrl)}</p>
          <button class="btn small ghost" id="copy">Link másolása</button>
          <details class="small"><summary>Játékmester-kulcs (más eszközhöz)</summary><p class="mono selectable">${esc(entry.secret)}</p></details></div>
      </section>
      <section class="card stats" id="stats"></section>
      <section class="card span2"><div class="row between wrap-row"><h2 class="h3">Csapatok</h2>
        <div class="row wrap-row"><button class="btn small ghost" id="resCsv">Eredmények (CSV)</button><button class="btn small ghost" id="routeCsv">Útvonal (CSV)</button><button class="btn small ghost" id="copyEdit">Másolat szerkesztése</button></div></div>
        <p class="note">A PIN-kóddal a csapat másik telefonról is visszaléphet (Csatlakozás → Visszalépés PIN-kóddal).</p>
        <div class="tbl" id="teams"></div></section>
      <section class="card"><h2 class="h3">Térkép</h2><div id="dmap" class="dmap"></div><p class="small muted"><span class="pin static end start"><span>S</span></span> start · <span class="pin static"><span>1</span></span> állomás · <span class="pin static end finish"><span>C</span></span> cél · kék: csapatok utolsó helye</p></section>
      <section class="card"><h2 class="h3">Események</h2><ul class="feed" id="feed"></ul></section>
      <form class="card span2" id="certForm">
        <div class="row between wrap-row"><h2 class="h3">Oklevél beállításai</h2><span class="note">{év} = évszám, {dátum} = a nap dátuma</span></div>
        <div class="certgrid">
          <div class="certfields">
            <div class="fld"><label for="cTitle">Felirat az oklevélen</label><input id="cTitle" maxlength="80" placeholder="pl. Kolodko vadásztúra nap 2026"></div>
            <div class="grid2"><div class="fld"><label for="cName">Aláíró neve</label><input id="cName" maxlength="40"></div>
            <div class="fld"><label for="cRole">Aláíró beosztása</label><input id="cRole" maxlength="40"></div></div>
            <div class="grid2"><div class="fld"><label for="cCity">Település az oklevélen</label><input id="cCity" maxlength="40"></div>
            <div class="fld"><label for="cOr">Tájolás</label><select id="cOr"><option value="">A háttér szerint</option><option value="landscape">Fekvő A4</option><option value="portrait">Álló A4</option></select></div></div>
            <div class="fld"><span class="lbl">Háttér</span><div id="cBg">${bgPicker("dashBg", "klasszikus")}</div></div>
            <div class="row wrap-row"><button class="btn primary">Mentés</button><a class="btn ghost" id="cLook" target="_blank" rel="noopener" hidden>Teljes méretben</a></div>
          </div>
          <div class="certprev"><p class="lbl">Élő előnézet <span class="muted" id="prevWho"></span></p><div id="certPrev"></div></div>
        </div>
      </form>
    </div>
  </main>`;
  if (window.qrcode) { const qr = window.qrcode(0, "M"); qr.addData(joinUrl); qr.make(); $("#qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
  $("#copy").onclick = async () => { try { await navigator.clipboard.writeText(joinUrl); toast("Link kimásolva.", "ok"); } catch { toast("Jelöld ki és másold kézzel."); } };

  const map = makeMap($("#dmap"));
  const layer = map ? L.layerGroup().addTo(map) : null;
  let fitted = false, lastStatus = "", certFilled = false, last = null, board = null;

  function previewData() {
    const g = last.game;
    const game = { name: g.name, station_count: last.stations.length, started_at: g.started_at || new Date(Date.now() - 95 * 60000).toISOString(), finished_at: g.finished_at,
      cert_title: $("#cTitle").value, city: $("#cCity").value || "Budapest", signer: { name: $("#cName").value, title: $("#cRole").value } };
    const teams = board?.teams?.length ? board.teams : [{ id: "x", name: "Minta csapat", members: "Anna, Bence, Csilla", score: 64, current_ord: last.stations.length + 1, done: last.stations.length, finished_at: new Date().toISOString(), hints: 0, wrongs: 1, skips: 0, first_try: 5 }];
    return { game, teams };
  }
  function renderPreview() {
    if (!last) return;
    const { game, teams } = previewData();
    const bg = $('input[name="dashBg"]:checked')?.value || "klasszikus";
    $("#certPrev").innerHTML = certHtml(game, teams[0], 0, teams, { bg, orient: $("#cOr").value || orientOf(bg, "") });
    $("#prevWho").textContent = board?.teams?.length ? `· ${teams[0].name}` : "· minta csapattal";
    $("#cOr").disabled = bg === "tekercs";
  }
  $("#certForm").addEventListener("input", renderPreview);
  $("#certForm").addEventListener("change", renderPreview);
  $("#certForm").addEventListener("submit", async e => {
    e.preventDefault();
    try {
      await api.gmSetCert(code, entry.secret, { cert_bg: $('input[name="dashBg"]:checked')?.value || "klasszikus", cert_title: $("#cTitle").value.trim(), cert_orient: $("#cOr").value, city: $("#cCity").value.trim(), signer: { name: $("#cName").value.trim(), title: $("#cRole").value.trim() } });
      toast("Oklevél beállításai mentve.", "ok");
    } catch (err) { toast(err.message, "bad"); }
  });

  function renderButtons(status) {
    if (status === lastStatus) return; lastStatus = status;
    const b = $("#gbtns");
    b.innerHTML = `${status === "draft" ? `<button class="btn primary" id="start">Játék indítása</button>` : ""}
      ${status === "running" ? `<button class="btn danger" id="finish">Játék lezárása</button>` : ""}
      ${status === "finished" ? `<button class="btn" id="restart">Újranyitás</button>` : ""}
      <a class="btn ghost" href="#/board/${code}" target="_blank" rel="noopener">Eredménytábla</a>`;
    if ($("#start")) confirmButton($("#start"), "Biztos? Indítás most", async () => { await act(() => api.gmStart(code, entry.secret)); toast("A játék elindult!", "ok"); });
    if ($("#finish")) confirmButton($("#finish"), "Biztos? Lezárás", async () => { await act(() => api.gmFinish(code, entry.secret)); });
    if ($("#restart")) confirmButton($("#restart"), "Biztos? Újranyitás", async () => { await act(() => api.gmStart(code, entry.secret)); });
  }
  async function act(fn) { try { await fn(); await load(); } catch (e) { toast(e.message, "bad"); } }

  $("#resCsv").onclick = async () => {
    try {
      const b = await api.board(code), n = b.game.station_count;
      const rows = [["helyezés", "csapat", "tagok", "pont", "teljesített állomás", "célba érés", "menetidő", "segítség", "rossz válasz", "kihagyás", "PIN"]];
      b.teams.forEach((t, i) => rows.push([i + 1, t.name, t.members || "", t.score, `${t.done ?? Math.min(t.current_ord - 1, n)}/${n}`, t.finished_at ? new Date(t.finished_at).toLocaleString("hu-HU") : "", duration(b.game.started_at, t.finished_at), t.hints ?? "", t.wrongs ?? "", t.skips ?? "", last?.teams.find(x => x.id === t.id)?.pin || ""]));
      download(`${slug(b.game.name)}-eredmenyek.csv`, toCsv(rows));
    } catch (e) { toast(e.message, "bad"); }
  };
  $("#routeCsv").onclick = () => { if (last) download(`${slug(last.game.name)}-utvonal.csv`, routeCsv(overviewToDraft(last))); };
  $("#copyEdit").onclick = () => { if (!last) return; ls.set("kv-draft", overviewToDraft(last)); location.hash = "#/gm/new"; toast("Másolat megnyitva a tervezőben. Mentés után új játékkódot kap."); };

  let iv;
  async function load() {
    let o;
    try { o = await api.gmOverview(code, entry.secret); }
    catch (e) {
      $("#gstatus").textContent = e.message;
      if (/Hibás játékkód/.test(e.message) && !$("#missing")) {
        clearInterval(iv);
        const box = document.createElement("section");
        box.id = "missing"; box.className = "card";
        box.innerHTML = `<h2 class="h3">Ez a játék nincs az adatbázisban</h2>
          <p>Valószínűleg még demó módban készült, ezért csak abban a böngészőben létezett. Az éles rendszerben hozz létre új játékot.
          Ha másik eszközön hoztad létre, a Játékmester oldalon a „Meglévő játék megnyitása” résznél add meg a kódot és a kulcsot.</p>
          <div class="row wrap-row"><button class="btn primary" id="mNew">Új játék létrehozása</button><button class="btn ghost" id="mDel">Eltávolítás a listából</button></div>`;
        $(".dash").before(box);
        $(".dash").hidden = true; $("#gbtns").hidden = true;
        $("#mNew").onclick = () => { location.hash = "#/gm/new"; };
        $("#mDel").onclick = () => { ls.set("kv-gm", ls.get("kv-gm", []).filter(x => x.code !== code)); location.hash = "#/gm"; };
      }
      return;
    }
    last = o;
    try { board = await api.board(code); } catch { /* */ }
    const g = o.game, n = o.stations.length;
    $("#gname").textContent = g.name;
    if (entry.name !== g.name || !entry.stations) {
      const list = ls.get("kv-gm", []), e2 = list.find(x => x.code === code);
      if (e2) { Object.assign(e2, { name: g.name, city: g.settings?.city || e2.city, districts: g.settings?.districts || e2.districts, stations: n, km: g.settings?.km ?? e2.km }); ls.set("kv-gm", list); Object.assign(entry, e2); }
    }
    if (!certFilled) {
      certFilled = true;
      $("#cTitle").value = g.settings?.cert_title || "";
      $("#cName").value = g.settings?.signer?.name || "Tanyús István";
      $("#cRole").value = g.settings?.signer?.title || "Játékmester";
      $("#cCity").value = g.settings?.city || "Budapest";
      $("#cOr").value = g.settings?.cert_orient || "";
      $("#cBg").innerHTML = bgPicker("dashBg", g.settings?.cert_bg);
    }
    renderPreview();
    const st = $("#gstatus"); st.textContent = { draft: "Előkészítés", running: "Fut", finished: "Lezárva" }[g.status]; st.className = `pill ${g.status === "running" ? "ok" : g.status === "finished" ? "" : "warn"}`;
    renderButtons(g.status);
    const fin = o.teams.filter(t => t.finished_at).length;
    $("#stats").innerHTML = `<dl class="kv big"><dt>Csapatok</dt><dd>${o.teams.length}</dd><dt>Célba ért</dt><dd>${fin}</dd><dt>Állomások</dt><dd>${n}</dd><dt>Kérdések</dt><dd>${(o.questions || []).length || Object.values(o.question_counts || {}).reduce((a, b) => a + b, 0)}</dd><dt>Indult</dt><dd>${timeHu(g.started_at)}</dd><dt>Eltelt</dt><dd>${g.started_at ? duration(g.started_at, g.finished_at || new Date()) : "–"}</dd></dl>`;
    const bt = Object.fromEntries((board?.teams || []).map(t => [t.id, t]));
    $("#teams").innerHTML = o.teams.length ? `<table><thead><tr><th>Csapat</th><th>PIN</th><th>Állomás</th><th>Állapot</th><th class="r">Pont</th><th>Utoljára</th><th></th></tr></thead><tbody>
      ${o.teams.map(t => `<tr><td><b>${esc(t.name)}</b><div class="small muted">${[esc(t.members || ""), AGES[t.age_group] || ""].filter(Boolean).join(" · ")}</div></td>
        <td class="mono">${esc(t.pin || "–")}</td>
        <td class="num">${t.finished_at ? "Cél" : `${Math.min(t.current_ord, n)}/${n}`}</td>
        <td>${t.finished_at ? `<span class="pill ok">Célban ${timeHu(t.finished_at)}</span>` : t.arrived ? `<span class="pill">Kérdésnél${t.tries ? ` · ${t.tries + 1}. kérdés` : ""}${t.hint_used ? " · segítség" : ""}</span>` : `<span class="pill warn">Úton</span>`}
          ${bt[t.id] && (bt[t.id].skips || bt[t.id].wrongs) ? `<div class="small muted">${bt[t.id].wrongs} rossz · ${bt[t.id].skips} kihagyás</div>` : ""}</td>
        <td class="num r"><b>${t.score}</b></td><td class="small">${ago(t.last_ts)}</td>
        <td class="r">${g.status === "running" && !t.arrived && !t.finished_at ? `<button class="btn small ghost" data-unlock="${t.id}">Feloldás</button>` : ""}
          <a class="btn small ghost" href="#/cert/${code}/${t.id}" target="_blank" rel="noopener">Oklevél</a></td></tr>`).join("")}</tbody></table>`
      : `<p class="muted pad">Még nem csatlakozott csapat. Mutasd meg nekik a QR-kódot.</p>`;
    $$("[data-unlock]").forEach(b => confirmButton(b, "Biztos?", async () => { await act(() => api.gmUnlock(code, entry.secret, b.dataset.unlock)); toast("Állomás feloldva a csapatnak.", "ok"); }));
    const look = $("#cLook");
    if (o.teams[0]) { look.href = `#/cert/${code}/${(board?.teams?.[0] || o.teams[0]).id}`; look.hidden = false; }
    $("#feed").innerHTML = o.events.length ? o.events.map(e => `<li><span class="mono small">${timeHu(e.server_ts)}</span> <b>${esc(e.team)}</b> ${KIND[e.kind] || e.kind}${e.station_ord ? ` · ${e.station_ord}. áll.` : ""}${e.kind === "answer" ? (e.correct ? ` <span class="okt">helyes</span>` : ` <span class="badt">rossz</span>`) : ""}${e.points ? ` <span class="num">${e.points > 0 ? "+" : ""}${e.points}</span>` : ""}</li>`).join("") : `<li class="muted">Még nincs esemény.</li>`;
    if (layer) {
      layer.clearLayers();
      const P = [g.start_info, ...o.stations, g.finish_info].filter(p => isFinite(p?.lat) && isFinite(p?.lon));
      if (P.length > 1) L.polyline(P.map(p => [p.lat, p.lon]), { color: "#8a5a2b", weight: 3, dashArray: "6 6", opacity: .7, interactive: false }).addTo(layer);
      startFinishMarkers(layer, g.start_info, g.finish_info);
      o.stations.forEach(s => { L.marker([s.lat, s.lon], { icon: pinIcon(s.ord) }).bindTooltip(esc(s.name)).addTo(layer); L.circle([s.lat, s.lon], { radius: g.radius_m, color: "#2f7266", weight: 1, fillOpacity: .1, interactive: false }).addTo(layer); });
      o.teams.filter(t => t.last_lat).forEach(t => L.marker([t.last_lat, t.last_lon], { icon: L.divIcon({ className: "teampin", html: `<span>${esc(t.name)}</span>`, iconSize: null }) }).addTo(layer));
      if (!fitted && P.length) { fitted = true; map.fitBounds(L.latLngBounds(P.map(s => [s.lat, s.lon])).pad(0.15)); }
    }
  }
  load();
  iv = setInterval(load, 5000);
  onCleanup(() => clearInterval(iv));
}

export function viewBoard(code) {
  code = code.toUpperCase();
  app().innerHTML = `<main class="board"><div class="board-in">
    <div class="board-head"><div><p class="eyebrow">Eredménytábla · <span class="mono">${code}</span></p><h1 id="bname">…</h1></div><div class="board-clock"><span class="muted small">Eltelt idő</span><b id="bclock" class="num">–</b></div></div>
    <ol class="rank" id="rank"></ol><p class="muted small">Frissül 5 másodpercenként. <a href="#/">Kezdőlap</a></p></div></main>`;
  let started = null, finishedAt = null;
  async function load() {
    try {
      const b = await api.board(code);
      started = b.game.started_at; finishedAt = b.game.finished_at; tick();
      $("#bname").textContent = b.game.name;
      const n = b.game.station_count;
      $("#rank").innerHTML = b.teams.length ? b.teams.map((t, i) => {
        const done = t.done ?? (t.finished_at ? n : Math.min(t.current_ord - 1, n));
        return `<li class="${i < 3 && b.teams.length > 1 ? "top" + (i + 1) : ""}"><span class="pos num">${i + 1}</span>
          <span class="who"><b>${esc(t.name)}</b><span class="bar" role="img" aria-label="${done} / ${n} állomás"><span style="width:${n ? done / n * 100 : 0}%"></span></span>
          <span class="small muted">${t.finished_at ? `Célban ${timeHu(t.finished_at)} · ${duration(started, t.finished_at)}` : `${done}/${n} állomás`}${t.skips ? ` · ${t.skips} kihagyás` : ""}</span></span>
          <span class="pts num">${t.score}</span></li>`;
      }).join("") : `<li class="empty">Még nincs csapat.</li>`;
    } catch (e) { $("#bname").textContent = e.message; }
  }
  const tick = () => { const el = $("#bclock"); if (el) el.textContent = started ? duration(started, finishedAt || new Date()) : "Nem indult el"; };
  load(); tick();
  const iv = setInterval(load, 5000), iv2 = setInterval(tick, 15000);
  onCleanup(() => { clearInterval(iv); clearInterval(iv2); });
}
