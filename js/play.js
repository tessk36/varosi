// Csapat játék nézet: navigáció, kvíz, kihagyás, visszacsatlakozás, közeli helyek, célképernyő
import { api, DEMO } from "./api.js";
import { THEMES } from "./routes.js";
import { distance, tolerance, fmtDist, bearing } from "./geo.js";
import { $, $$, esc, ls, app, onCleanup, toast, header, confirmButton, shuffled, makeMap, pinIcon, timeHu, duration } from "./ui.js";
import { poiLayer } from "./poi.js";

export function viewPlay(q) {
  const team = ls.get("kv-team");
  if (!team) { location.hash = "#/join"; return; }
  const sim = DEMO || q.has("sim") || ls.get("kv-sim");
  if (q.has("sim")) ls.set("kv-sim", true);

  app().innerHTML = header(`<span class="pill pin-pill" id="pinPill" title="Visszalépési PIN: ezzel másik telefonról is folytathatjátok" hidden></span><button class="btn ghost small" id="leave">Kilépés</button>`) + `
  <div class="offline" id="offline" role="alert" hidden>
    <span id="offlineMsg"></span>
    <button class="btn small" id="reconnect">Újracsatlakozás</button>
  </div>
  <main class="play">
    <div class="hud">
      <div><span class="muted small">Csapat</span><b id="hTeam">${esc(team.name)}</b></div>
      <div><span class="muted small">Állomás</span><b id="hSt" class="num">–</b></div>
      <div><span class="muted small">Pont</span><b id="hScore" class="num">–</b></div>
    </div>
    <div class="play-grid">
      <div id="pmap" class="pmap"></div>
      <section id="panel" class="panel" aria-live="polite"><p class="muted">Kapcsolódás a játékhoz…</p></section>
      <div id="poi" class="poicol"></div>
    </div>
  </main>`;
  confirmButton($("#leave"), "Biztos? Kilépés", async () => { ls.del("kv-team"); location.hash = "#/"; });

  let st = null, me = null, simOn = false, sig = "", busy = false, lastCheck = 0, flash = null, fitted = "", revealView = null, finishOpen = false, offline = false;
  const order = {};
  const map = makeMap($("#pmap"));
  let meMarker, meCircle, tMarker, tCircle;
  const poi = poiLayer(map, $("#poi"), () => me ? { lat: me.lat, lon: me.lon } : st?.station ? { lat: st.station.lat, lon: st.station.lon } : st?.game.start_info?.lat ? { lat: st.game.start_info.lat, lon: st.game.start_info.lon } : null);

  /* ---------- kapcsolat ---------- */
  function setOffline(v, kind = "net", msg = "") {
    offline = v;
    if (v) $("#offlineMsg").innerHTML = kind === "server"
      ? `<b>A játékszerver nem válaszol.</b> A telefon interneten van, a hiba a szerver oldalán van – szóljatok a játékmesternek. A játék állása nem veszett el.`
      : `<b>Nincs internetkapcsolat.</b> A játék állása a szerveren biztonságban van, semmi nem veszett el.`;
    $("#offline").hidden = !v;
    document.body.classList.toggle("is-offline", v);
  }
  $("#reconnect").onclick = async () => { $("#reconnect").disabled = true; await poll(true); $("#reconnect").disabled = false; if (!offline) toast("Újra kapcsolódtatok.", "ok"); };
  const onOnline = () => poll(true), onOffline = () => setOffline(true, "net");
  window.addEventListener("online", onOnline); window.addEventListener("offline", onOffline);
  onCleanup(() => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); });
  const onVis = () => { if (document.visibilityState === "visible") poll(true); };
  document.addEventListener("visibilitychange", onVis); onCleanup(() => document.removeEventListener("visibilitychange", onVis));
  const isNet = e => e.kind === "net" || e.kind === "server";
  const offlineFrom = e => setOffline(true, e.kind);

  /* ---------- térkép ---------- */
  function placeTarget(lat, lon, label, kind, radius) {
    if (!map) return;
    const ll = [lat, lon];
    if (!tMarker) { tMarker = L.marker(ll, { icon: pinIcon(label, kind), zIndexOffset: 1000 }).addTo(map); tCircle = L.circle(ll, { radius: radius || 10, color: "#2f7266", weight: 2, fillOpacity: .12 }).addTo(map); }
    else { tMarker.setLatLng(ll).setIcon(pinIcon(label, kind)); tCircle.setLatLng(ll).setRadius(radius || 10); }
    const key = `${lat},${lon}`;
    if (fitted !== key) {
      fitted = key;
      if (me) map.fitBounds(L.latLngBounds([ll, [me.lat, me.lon]]).pad(0.3), { maxZoom: 18 });
      else map.setView(ll, 17);
      poi.refresh();
    }
  }
  function placeMe() {
    if (!map || !me) return;
    const ll = [me.lat, me.lon];
    if (!meMarker) {
      meMarker = L.circleMarker(ll, { radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).addTo(map);
      meCircle = L.circle(ll, { radius: me.acc || 10, color: "#2563eb", weight: 1, fillOpacity: .08 }).addTo(map);
      // első helyadat: a térkép mutassa a csapatot és a célt is
      if (tMarker) map.fitBounds(L.latLngBounds([ll, tMarker.getLatLng()]).pad(0.3), { maxZoom: 18 });
    } else { meMarker.setLatLng(ll); meCircle.setLatLng(ll).setRadius(me.acc || 10); }
    poi.refresh();
  }

  /* ---------- megjelenítés ---------- */
  const signature = () => [st?.game.status, st?.team.current_ord, st?.team.arrived, st?.question?.id, st?.question?.hint, st?.team.finished, flash ? flash.id : 0, revealView ? revealView.id : 0, finishOpen].join("|");

  function render(force = false) {
    if (!st) return;
    const g = st.game, t = st.team;
    $("#hScore").textContent = t.score;
    $("#hSt").textContent = t.finished ? "Cél" : `${Math.min(t.current_ord, g.station_count)}/${g.station_count}`;
    const pp = $("#pinPill"); if (t.pin) { pp.textContent = `PIN ${t.pin}`; pp.hidden = false; }
    if (g.status === "running" && st.station && !revealView) placeTarget(st.station.lat, st.station.lon, st.station.ord, "", g.radius_m);
    else if (t.finished && g.finish_info?.lat) placeTarget(g.finish_info.lat, g.finish_info.lon, "C", "end finish", 25);
    else if (!t.finished && g.start_info?.lat && g.status === "draft") placeTarget(g.start_info.lat, g.start_info.lon, "S", "end start", 25);
    updateDistance();
    const s = signature();
    if (!force && s === sig) return;
    sig = s;
    const p = $("#panel");
    if (revealView) return renderReveal(p);
    if (t.finished) return renderFinish(p);
    if (g.status === "draft") {
      p.innerHTML = `<p class="eyebrow">Várakozás a startra</p><h2>Hamarosan indul a játék</h2>
        <p>Gyülekező: <b>${esc(g.start_info?.name || "a játékmesternél")}</b>${g.start_info?.address ? `, ${esc(g.start_info.address)}` : ""}.</p>
        <p class="muted">Amint a játékmester elindítja, itt megjelenik az első állomás. Az oldal magától frissül.</p>
        ${pinBox()}
        <div class="gpsline" id="gpsline"></div>`;
      updateDistance(); return;
    }
    if (g.status === "finished") {
      p.innerHTML = `<h2>A játék véget ért</h2><p>A játékmester lezárta a játékot.</p>
        <div class="actions"><a class="btn primary" href="#/cert/${g.code}/${t.id}">Oklevél megnyitása</a><a class="btn" href="#/board/${g.code}">Élő eredménytábla</a></div>`;
      return;
    }
    if (st.question) return renderQuiz(p);
    renderNav(p);
  }

  const pinBox = () => st?.team.pin ? `<p class="pinbox"><span class="eyebrow">Visszalépési PIN</span><b class="mono">${esc(st.team.pin)}</b><span class="small muted">Ha lemerül vagy cserélni kell a telefont: Csatlakozás → „Visszalépés PIN-kóddal”, játékkód + csapatnév + ez a PIN.</span></p>` : "";

  function flashHtml() {
    if (!flash) return "";
    if (flash.ok) return `<div class="flash ok"><b>Helyes! +${flash.points} pont${flash.bonus ? `, +${flash.bonus} érkezési bónusz (${flash.rank}. csapat)` : ""}</b>
      ${flash.story ? `<p><span class="eyebrow">Tudtad?</span> ${esc(flash.story)}</p>` : ""}</div>`;
    const r = flash.reveal;
    return `<div class="flash bad"><b>Nem talált – itt egy új kérdés ugyanerről a helyről.</b>
      ${r ? `<p class="small">Az előző kérdés: <i>${esc(r.text)}</i></p>
      ${r.chosen_idx != null ? `<p class="small">A ti válaszotok: <s>${esc(r.options[r.chosen_idx])}</s></p>` : ""}
      <p class="rightans">A helyes válasz: <b>${esc(r.correct_text)}</b></p>` : ""}</div>`;
  }

  function renderNav(p) {
    const s = st.station;
    const gm = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}&travelmode=walking`;
    p.innerHTML = `${flash?.ok ? flashHtml() : ""}
      <p class="eyebrow">${s.ord}. állomás · következő cél</p>
      <h2>${esc(s.name)}</h2>
      <p class="addr">${esc(s.address || "")}</p>
      <p class="mono coords">${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}</p>
      <div class="bigdist"><span id="dist">–</span><span class="arrow" id="arrow" aria-hidden="true">↑</span></div>
      <div class="gpsline" id="gpsline"></div>
      ${s.clue ? `<p class="clue"><span class="eyebrow">Keresési tipp</span> ${esc(s.clue)}</p>` : ""}
      <div class="actions">
        <button class="btn primary" id="here">Itt vagyunk</button>
        <a class="btn" href="${gm}" target="_blank" rel="noopener">Útvonal (Google Térkép)</a>
        ${sim ? `<button class="btn ghost" id="simgo">Teszt: ugrás az állomáshoz</button>` : ""}
      </div>
      <p class="note">A kérdés az állomás ${st.game.radius_m} méteres körzetében nyílik meg. Ha a GPS pontatlan, kérjétek a játékmestert, hogy oldja fel.</p>`;
    $("#here").onclick = () => { if (!me) return toast("Még nincs GPS-jel. Engedélyezd a helymeghatározást.", "bad"); doCheckin(true); };
    if ($("#simgo")) $("#simgo").onclick = () => { simOn = true; me = { lat: s.lat + 0.00003, lon: s.lon, acc: 5 }; placeMe(); doCheckin(true); };
    updateDistance();
  }

  function renderQuiz(p) {
    const qq = st.question, s = st.station;
    if (!order[qq.id]) order[qq.id] = shuffled(qq.options.map((_, i) => i));
    p.innerHTML = `${flash && !flash.ok ? flashHtml() : ""}
      <p class="eyebrow">${s.ord}. állomás · ${esc(THEMES[qq.theme] || "Kvíz")}${st.team.tries ? ` · ${st.team.tries + 1}. kérdés` : ""}</p>
      <h2>${esc(s.name)}</h2>
      <p class="qtext">${esc(qq.text)}</p>
      <div class="opts">${order[qq.id].map((i, n) => `<button class="opt" data-i="${i}"><span class="opt-k">${"ABCD"[n]}</span>${esc(qq.options[i])}</button>`).join("")}</div>
      ${qq.hint ? `<p class="hintbox"><span class="eyebrow">Segítség</span> ${esc(qq.hint)}</p>`
                : st.team.hint_used ? "" : `<button class="btn ghost" id="hint">Segítség kérése (pontlevonással)</button>`}
      <button class="btn ghost skipbtn" id="skip">Nem tudjuk a választ</button>`;
    $$(".opt", p).forEach(b => b.onclick = () => answer(+b.dataset.i, b));
    if ($("#hint")) confirmButton($("#hint"), "Biztos? Pontot veszítetek", async () => { try { st = await api.hint(team.token); render(); } catch (e) { toast(e.message, "bad"); } });
    confirmButton($("#skip"), "Mutasd a jót és menjünk tovább (0 pont)", skip);
  }

  function renderReveal(p) {
    const r = revealView, last = st.team.finished;
    p.innerHTML = `<p class="eyebrow">${esc(r.station || "")} · lezárva 0 ponttal</p>
      <h2>A helyes válasz</h2>
      <p class="qtext">${esc(r.text)}</p>
      <div class="opts">${r.options.map((o, i) => `<div class="opt ${i === r.correct_idx ? "good" : "dim"}" aria-disabled="true"><span class="opt-k">${i === r.correct_idx ? "✓" : ""}</span>${esc(o)}</div>`).join("")}</div>
      ${r.story ? `<p class="clue"><span class="eyebrow">Tudtad?</span> ${esc(r.story)}</p>` : ""}
      <button class="btn primary big" id="next">${last ? "Eredmény és oklevél" : "Tovább a következő állomásra"}</button>`;
    $("#next").onclick = () => { revealView = null; flash = null; if (last) finishOpen = true; render(true); window.scrollTo({ top: 0, behavior: "smooth" }); };
  }

  async function renderFinish(p) {
    const g = st.game, t = st.team;
    p.innerHTML = `<div class="finish"><p class="eyebrow">Célba értetek</p><h2>Gratulálunk, ${esc(t.name)}!</h2>
      <p class="bigscore num">${t.score} <span>pont</span></p>
      ${g.finish_info?.name ? `<p>Gyertek a célponthoz: <b>${esc(g.finish_info.name)}</b>${g.finish_info.address ? `, ${esc(g.finish_info.address)}` : ""}.</p>` : ""}
      <div class="actions col">
        <button class="btn primary" id="resBtn" aria-expanded="${finishOpen}">Eredmény és oklevél megtekintése</button>
        <div id="result" class="result" ${finishOpen ? "" : "hidden"}><p class="muted small">Betöltés…</p></div>
        <a class="btn" href="#/cert/${g.code}/${t.id}">Oklevél megnyitása / PDF</a>
        <a class="btn ghost" href="#/board/${g.code}">Élő eredménytábla</a>
      </div></div>`;
    $("#resBtn").onclick = () => { finishOpen = !finishOpen; $("#result").hidden = !finishOpen; $("#resBtn").setAttribute("aria-expanded", finishOpen); sig = signature(); };
    try {
      const b = await api.board(g.code);
      const i = b.teams.findIndex(x => x.id === t.id), me2 = b.teams[i];
      const box = $("#result"); if (!box) return;
      const allIn = b.teams.every(x => x.finished_at);
      box.innerHTML = `<dl class="kv big">
        <dt>Helyezés</dt><dd>${i + 1}. / ${b.teams.length}${allIn ? "" : ` <span class="small muted">(végleges, ha mindenki célba ért)</span>`}</dd>
        <dt>Összpont</dt><dd>${me2.score}</dd>
        <dt>Menetidő</dt><dd>${duration(b.game.started_at, me2.finished_at)}</dd>
        <dt>Célba érés</dt><dd>${timeHu(me2.finished_at)}</dd>
        <dt>Végállomás</dt><dd>${esc(g.finish_info?.name || b.game.finish_name || "–")}</dd>
        <dt>Teljesítve</dt><dd>${me2.done ?? b.game.station_count}/${b.game.station_count} állomás</dd></dl>`;
    } catch { const box = $("#result"); if (box) box.innerHTML = `<p class="note">Az eredmény most nem tölthető be. Próbáljátok újra.</p>`; }
  }

  /* ---------- műveletek ---------- */
  async function answer(idx, btn) {
    if (busy) return; busy = true;
    $$(".opt").forEach(b => b.disabled = true);
    btn.classList.add("chosen");
    const story = st.question.story;
    try {
      const r = await api.answer(team.token, st.question.id, idx);
      if (navigator.vibrate) navigator.vibrate(r.correct ? [60, 40, 60] : 200);
      flash = r.correct ? { ok: true, id: Date.now(), points: r.points, bonus: r.bonus, rank: r.rank, story: r.reveal?.story || story } : { ok: false, id: Date.now(), reveal: r.reveal };
      btn.classList.add(r.correct ? "good" : "wrong");
      if (!r.correct && r.reveal) $$(".opt").forEach(b => { if (+b.dataset.i === r.reveal.correct_idx) b.classList.add("good"); });
      await new Promise(res => setTimeout(res, r.correct ? 700 : 1400));
      st = r; render(true);
      setOffline(false);
    } catch (e) { toast(e.message, "bad"); $$(".opt").forEach(b => b.disabled = false); if (isNet(e)) offlineFrom(e); }
    busy = false;
  }
  async function skip() {
    if (busy || !st?.question) return; busy = true;
    try {
      const r = await api.skip(team.token, st.question.id);
      revealView = { ...r.reveal, id: Date.now() }; flash = null;
      st = r; render(true);
    } catch (e) { toast(e.message, "bad"); if (isNet(e)) offlineFrom(e); }
    busy = false;
  }

  function updateDistance() {
    const gl = $("#gpsline");
    if (gl) gl.innerHTML = me ? `<span class="dot ${me.acc <= 15 ? "ok" : "warn"}"></span>GPS pontosság: ±${Math.round(me.acc)} m${simOn ? " (szimulált)" : ""}` : `<span class="dot warn"></span>GPS-jel keresése… Engedélyezd a helymeghatározást.`;
    if (!st?.station || !me) return;
    const d = distance(me.lat, me.lon, st.station.lat, st.station.lon);
    const el = $("#dist"); if (el) el.textContent = fmtDist(d);
    const ar = $("#arrow"); if (ar) ar.style.transform = `rotate(${bearing(me.lat, me.lon, st.station.lat, st.station.lon)}deg)`;
  }

  async function doCheckin(force) {
    if (!me || busy) return;
    lastCheck = Date.now(); busy = true;
    try {
      const wasArrived = st?.team.arrived;
      st = await api.checkin(team.token, me.lat, me.lon, me.acc);
      setOffline(false);
      if (!wasArrived && st.team.arrived) { flash = null; if (navigator.vibrate) navigator.vibrate([100, 50, 100]); toast("Megérkeztetek! Itt a kérdés.", "ok"); }
      else if (force && !st.team.arrived && st.distance != null) toast(`Még ${fmtDist(Math.max(0, st.distance - st.tolerance))} hiányzik a feloldásig.`);
      render();
    } catch (e) { if (force) toast(e.message, "bad"); if (isNet(e)) offlineFrom(e); }
    busy = false;
  }

  function onPos(pos) {
    if (simOn) return;
    me = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy };
    placeMe(); updateDistance();
    if (st?.game.status === "running" && st.station && !st.team.arrived && !offline) {
      const d = distance(me.lat, me.lon, st.station.lat, st.station.lon);
      if (d <= tolerance(st.game.radius_m, me.acc) && Date.now() - lastCheck > 3000) doCheckin(false);
    }
  }
  if ("geolocation" in navigator) {
    const wid = navigator.geolocation.watchPosition(onPos, err => {
      const gl = $("#gpsline"); if (gl) gl.innerHTML = `<span class="dot bad"></span>Nincs helyadat: ${esc(err.message || "engedélyezd a böngészőben")}.`;
    }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
    onCleanup(() => navigator.geolocation.clearWatch(wid));
  }

  function renderLoadError(msg) {
    // első betöltés sikertelen: a bejelentkezést NEM töröljük, az újracsatlakozás az elsődleges művelet
    $("#panel").innerHTML = `<p class="eyebrow">Kapcsolódási hiba</p><h2>Nem sikerült elérni a játékot</h2>
      <p>${esc(msg)}</p><p class="muted">A csapat (${esc(team.name)}, ${esc(team.code)}) állása a szerveren van, semmi nem veszett el.</p>
      <div class="actions"><button class="btn primary big" id="retryNow">Újracsatlakozás most</button></div>`;
    $("#retryNow").onclick = () => poll(true);
  }

  async function poll(force = false) {
    if (busy && !force) return;
    try {
      if (me && st?.game.status === "running" && !st.team.finished && !revealView) { lastCheck = Date.now(); st = await api.checkin(team.token, me.lat, me.lon, me.acc); }
      else st = await api.state(team.token);
      setOffline(false);
      render(force);
    } catch (e) {
      if (/Ismeretlen csapat/.test(e.message)) { ls.del("kv-team"); toast("A csapat nem található ebben a játékban.", "bad"); location.hash = "#/join"; return; }
      // csak valódi kapcsolati / szerverhiba esetén jelenik meg a sáv; egyéb hibát üzenetként mutatunk
      if (isNet(e)) offlineFrom(e); else if (force) toast(e.message, "bad");
      if (!st) renderLoadError(e.message);
    }
  }
  poll();
  const iv = setInterval(() => poll(), 10000);
  onCleanup(() => clearInterval(iv));
  let wake;
  if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { wake = w; }).catch(() => {});
  onCleanup(() => wake?.release?.());
}
