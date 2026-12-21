// Adatréteg. Éles módban a Supabase RPC függvényeit hívja (supabase/schema.sql),
// demó módban ugyanezt a logikát a böngésző localStorage-ában futtatja.
import { CONFIG, DEMO } from "./config.js";
import { distance, tolerance } from "./geo.js";

/* ---------------- Supabase ---------------- */
// Csak a https://xxxx.supabase.co rész kell; ha a cím végén /rest/v1/ vagy más is van, levágjuk.
function baseUrl() {
  const raw = CONFIG.SUPABASE_URL.trim();
  try { return new URL(raw.startsWith("http") ? raw : `https://${raw}`).origin; }
  catch { return raw.replace(/\/(rest\/v1)?\/?$/, ""); }
}
async function rpc(fn, args) {
  const key = CONFIG.SUPABASE_ANON_KEY;
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  let res;
  const fail = (msg, kind) => Object.assign(new Error(msg), { kind });
  try {
    res = await fetch(`${baseUrl()}/rest/v1/rpc/${fn}`, {
      method: "POST", headers, body: JSON.stringify(args)
    });
  } catch {
    // a fetch akkor is elbukik, ha van internet, de a játékszerver nem válaszol (pl. szüneteltetett Supabase-projekt)
    if (navigator.onLine === false) throw fail("Nincs internetkapcsolat. Próbáljátok újra pár másodperc múlva.", "net");
    throw fail("A játékszerver most nem érhető el (az internet működik). Lehet, hogy a Supabase-projekt szünetel – szólj a játékmesternek.", "server");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status >= 500 || res.status === 404 && !data?.message) throw fail(`A játékszerver hibát adott (${res.status}). Lehet, hogy a Supabase-projekt szünetel – szólj a játékmesternek.`, "server");
    throw fail(data?.message || `Szerverhiba (${res.status}).`, "app");
  }
  return data;
}

const remote = {
  createGame: p => rpc("gm_create_game", { p }),
  gmStart: (code, secret) => rpc("gm_start", { p_code: code, p_secret: secret }),
  gmFinish: (code, secret) => rpc("gm_finish", { p_code: code, p_secret: secret }),
  gmUnlock: (code, secret, team) => rpc("gm_unlock", { p_code: code, p_secret: secret, p_team: team }),
  gmOverview: (code, secret) => rpc("gm_overview", { p_code: code, p_secret: secret }),
  gmSetCert: (code, secret, p) => rpc("gm_set_cert", { p_code: code, p_secret: secret, p }),
  join: (code, name, members, age) => rpc("team_join", { p_code: code, p_name: name, p_members: members, p_age: age }),
  recover: async (code, name, pin) => { const r = await rpc("team_recover", { p_code: code, p_name: name, p_pin: pin }); if (r?.error) throw new Error(r.error); return r; },
  skip: (token, qid) => rpc("team_skip", { p_token: token, p_question: qid }),
  state: token => rpc("team_state", { p_token: token }),
  checkin: (token, lat, lon, acc) => rpc("team_checkin", { p_token: token, p_lat: lat, p_lon: lon, p_acc: acc }),
  hint: token => rpc("team_hint", { p_token: token }),
  answer: (token, qid, idx) => rpc("team_answer", { p_token: token, p_question: qid, p_idx: idx }),
  board: code => rpc("board", { p_code: code })
};

/* ---------------- Demó (localStorage) ---------------- */
const KEY = "kv-demo-db";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { games: [], teams: [], events: [], seq: 1 }; } catch { return { games: [], teams: [], events: [], seq: 1 }; } };
const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* tele a tároló */ } };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const now = () => new Date().toISOString();
const fail = msg => { throw new Error(msg); };
const pt = (g, k, d) => g.settings?.points?.[k] ?? d;

function gmAuth(db, code, secret) {
  const g = db.games.find(x => x.code === String(code).trim().toUpperCase() && x.gm_secret === secret);
  return g || fail("Hibás játékkód vagy játékmester-kulcs.");
}
function teamBy(db, token) {
  return db.teams.find(t => t.token === token) || fail("Ismeretlen csapat. Csatlakozzatok újra a játékkóddal.");
}
// először a csapat korosztályának kérdései (csapatonként más sorrendben), aztán a többieké;
// rossz válasz után mindig egy MÁSIK kérdés jön (ugyanaz, mint a szerveren)
function currentQuestion(g, t) {
  const list = g.questions.filter(q => q.station_ord === t.current_ord)
    .sort((a, b) => ((b.age_group === t.age_group) - (a.age_group === t.age_group)) || ((a.id + t.q_offset) % 997 - (b.id + t.q_offset) % 997) || a.id - b.id);
  if (!list.length) return null;
  return list[t.tries % list.length];
}
const newPin = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");
function reveal(g, t, q, idx) {
  const s = g.stations.find(x => x.ord === t.current_ord);
  return { text: q.text, options: q.options, chosen_idx: idx, correct_idx: q.correct_idx, correct_text: q.options[q.correct_idx], story: s.story, station: s.name };
}
function advance(db, g, t, pts) {
  let fbonus = 0;
  if (t.current_ord >= g.stations.length) {
    const frank = db.teams.filter(x => x.game_id === g.id && x.finished_at).length;
    fbonus = (pt(g, "finish", [10, 6, 3]))[frank] ?? 0;
    t.finished_at = now();
    ev(db, g, t, "finish", { points: fbonus });
  }
  Object.assign(t, { score: t.score + pts + fbonus, current_ord: t.current_ord + 1, tries: 0, hint_used: false, arrived: false });
  return fbonus;
}
function stateOf(db, t) {
  const g = db.games.find(x => x.id === t.game_id);
  const res = {
    game: { code: g.code, name: g.name, status: g.status, radius_m: g.radius_m, station_count: g.stations.length,
      start_info: g.start_info, finish_info: g.finish_info, started_at: g.started_at },
    team: { id: t.id, name: t.name, members: t.members, age_group: t.age_group, score: t.score,
      current_ord: t.current_ord, finished: !!t.finished_at, finished_at: t.finished_at,
      arrived: t.arrived, hint_used: t.hint_used, tries: t.tries, pin: t.pin },
    station: null, question: null
  };
  if (g.status === "running" && !t.finished_at) {
    const s = g.stations.find(x => x.ord === t.current_ord);
    res.station = { ord: s.ord, name: s.name, lat: s.lat, lon: s.lon, address: s.address, clue: s.clue };
    if (t.arrived) {
      const q = currentQuestion(g, t);
      if (q) res.question = { id: q.id, text: q.text, options: q.options, theme: q.theme, story: s.story, hint: t.hint_used ? q.hint : null };
    }
  }
  return res;
}
function ev(db, g, t, kind, extra = {}) {
  db.events.push({ id: db.seq++, game_id: g.id, team_id: t.id, station_ord: t.current_ord, kind, points: 0, server_ts: now(), ...extra });
}
const wrap = fn => async (...a) => { const db = load(); const r = fn(db, ...a); save(db); return structuredClone(r); };

const local = {
  createGame: wrap((db, p) => {
    if (!p.name?.trim()) fail("Adj nevet a játéknak.");
    if (!p.stations?.length || p.stations.length > 15) fail("Az állomások száma 1 és 15 között lehet.");
    let code;
    do { code = Array.from({ length: 5 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join(""); }
    while (db.games.some(g => g.code === code));
    const g = {
      id: uuid(), code, gm_secret: uuid().replace(/-/g, "").slice(0, 24), name: p.name.trim(),
      age_group: p.age_group || "adult", radius_m: Math.max(3, p.radius_m || 10), status: "draft",
      settings: p.settings || {}, start_info: p.start_info, finish_info: p.finish_info,
      created_at: now(), started_at: null, finished_at: null,
      stations: p.stations.map(s => ({ ...s })),
      questions: (p.questions || []).map(q => ({ ...q, id: db.seq++ }))
    };
    db.games.push(g);
    return { code: g.code, secret: g.gm_secret };
  }),
  gmStart: wrap((db, code, secret) => { const g = gmAuth(db, code, secret); g.status = "running"; g.started_at ||= now(); g.finished_at = null; return { ok: true }; }),
  gmFinish: wrap((db, code, secret) => { const g = gmAuth(db, code, secret); g.status = "finished"; g.finished_at = now(); return { ok: true }; }),
  gmUnlock: wrap((db, code, secret, teamId) => {
    const g = gmAuth(db, code, secret);
    const t = db.teams.find(x => x.id === teamId && x.game_id === g.id && !x.finished_at) || fail("A csapat nem található vagy már célba ért.");
    t.arrived = true; ev(db, g, t, "manual_unlock"); return { ok: true };
  }),
  gmSetCert: wrap((db, code, secret, p) => {
    const g = gmAuth(db, code, secret);
    g.settings = { ...(g.settings || {}), cert_bg: String(p.cert_bg || "klasszikus").slice(0, 30), cert_title: String(p.cert_title || "").slice(0, 80),
      cert_orient: ["portrait", "landscape"].includes(p.cert_orient) ? p.cert_orient : "", city: String(p.city || g.settings?.city || "Budapest").slice(0, 40),
      signer: { name: String(p.signer?.name || "").slice(0, 40), title: String(p.signer?.title || "").slice(0, 40) } };
    return { ok: true };
  }),
  gmOverview: wrap((db, code, secret) => {
    const g = gmAuth(db, code, secret);
    const { gm_secret, id, questions: qs, stations, ...game } = g;
    const questions = qs.map(({ id: _i, ...q }) => q);
    const counts = {};
    questions.forEach(q => { counts[q.station_ord] = (counts[q.station_ord] || 0) + 1; });
    const teams = db.teams.filter(t => t.game_id === g.id)
      .sort((a, b) => b.score - a.score || (a.finished_at || "z").localeCompare(b.finished_at || "z"))
      .map(({ token, game_id, q_offset, pin_fails, ...t }) => t);
    const events = db.events.filter(e => e.game_id === g.id).slice(-60).reverse()
      .map(e => ({ kind: e.kind, station_ord: e.station_ord, correct: e.correct ?? null, points: e.points, server_ts: e.server_ts, team: db.teams.find(t => t.id === e.team_id)?.name }));
    return { game, stations, questions, question_counts: counts, teams, events };
  }),
  join: wrap((db, code, name, members, age) => {
    const g = db.games.find(x => x.code === String(code).trim().toUpperCase()) || fail("Nincs ilyen játékkód.");
    if (g.status === "finished") fail("Ez a játék már véget ért.");
    if (!name?.trim()) fail("Add meg a csapat nevét.");
    if (db.teams.some(t => t.game_id === g.id && t.name.toLowerCase() === name.trim().toLowerCase())) fail("Ez a csapatnév már foglalt ebben a játékban.");
    const t = { id: uuid(), game_id: g.id, token: uuid(), name: name.trim(), members, age_group: age || g.age_group,
      current_ord: 1, q_offset: Math.floor(Math.random() * 1000), tries: 0, pin: newPin(), pin_fails: 0, hint_used: false, arrived: false, score: 0,
      last_lat: null, last_lon: null, last_ts: null, finished_at: null, created_at: now() };
    db.teams.push(t);
    return { token: t.token, ...stateOf(db, t) };
  }),
  recover: wrap((db, code, name, pin) => {
    const g = db.games.find(x => x.code === String(code).trim().toUpperCase()) || fail("Nincs ilyen játékkód.");
    const t = db.teams.find(x => x.game_id === g.id && x.name.toLowerCase() === String(name).trim().toLowerCase()) || fail("Nincs ilyen nevű csapat ebben a játékban.");
    if (t.pin_fails >= 10) fail("Túl sok hibás PIN. Kérjétek a játékmestert: ő látja a csapat PIN-kódját.");
    if (t.pin !== String(pin).trim()) { t.pin_fails++; return { error: "Hibás PIN-kód." }; }
    t.pin_fails = 0;
    return { token: t.token, ...stateOf(db, t) };
  }),
  skip: wrap((db, token, qid) => {
    const t = teamBy(db, token), g = db.games.find(x => x.id === t.game_id);
    if (g.status !== "running") fail("A játék jelenleg nem fut.");
    if (t.finished_at) fail("Már célba értetek.");
    if (!t.arrived) fail("Előbb érjetek az állomáshoz.");
    const q = currentQuestion(g, t);
    if (!q || q.id !== qid) fail("Ez a kérdés már nem aktuális, frissítsd az oldalt.");
    const rev = reveal(g, t, q, null);
    ev(db, g, t, "skip", { question_id: q.id });
    const fb = advance(db, g, t, 0);
    return { skipped: true, finish_bonus: fb, reveal: rev, ...stateOf(db, t) };
  }),
  state: wrap((db, token) => stateOf(db, teamBy(db, token))),
  checkin: wrap((db, token, lat, lon, acc) => {
    const t = teamBy(db, token), g = db.games.find(x => x.id === t.game_id);
    Object.assign(t, { last_lat: lat, last_lon: lon, last_ts: now() });
    if (g.status !== "running" || t.finished_at) return stateOf(db, t);
    const s = g.stations.find(x => x.ord === t.current_ord);
    const d = distance(lat, lon, s.lat, s.lon), tol = tolerance(g.radius_m, acc);
    if (d <= tol && !t.arrived) { t.arrived = true; ev(db, g, t, "arrive", { lat, lon, acc }); }
    return { ...stateOf(db, t), distance: Math.round(d * 10) / 10, tolerance: tol };
  }),
  hint: wrap((db, token) => {
    const t = teamBy(db, token), g = db.games.find(x => x.id === t.game_id);
    if (g.status === "running" && t.arrived && !t.finished_at && !t.hint_used) {
      const pen = pt(g, "hint", -3); t.hint_used = true; t.score += pen; ev(db, g, t, "hint", { points: pen });
    }
    return stateOf(db, t);
  }),
  answer: wrap((db, token, qid, idx) => {
    const t = teamBy(db, token), g = db.games.find(x => x.id === t.game_id);
    if (g.status !== "running") fail("A játék jelenleg nem fut.");
    if (t.finished_at) fail("Már célba értetek.");
    if (!t.arrived) fail("Előbb érjetek az állomáshoz.");
    const q = currentQuestion(g, t);
    if (!q || q.id !== qid) fail("Ez a kérdés már nem aktuális, frissítsd az oldalt.");
    const rev = reveal(g, t, q, idx);
    if (idx === q.correct_idx) {
      const base = t.tries === 0 ? pt(g, "first", 10) : t.tries === 1 ? pt(g, "second", 6) : pt(g, "later", 3);
      const arank = new Set(db.events.filter(e => e.game_id === g.id && e.station_ord === t.current_ord && e.kind === "answer" && e.correct).map(e => e.team_id)).size;
      const bonus = (pt(g, "arrival", [5, 3, 1]))[arank] ?? 0;
      ev(db, g, t, "answer", { question_id: q.id, correct: true, points: base + bonus });
      const fbonus = advance(db, g, t, base + bonus);
      return { correct: true, points: base, bonus, rank: arank + 1, finish_bonus: fbonus, reveal: rev, ...stateOf(db, t) };
    }
    ev(db, g, t, "answer", { question_id: q.id, correct: false });
    t.tries += 1;
    const { story, ...r2 } = rev;
    return { correct: false, reveal: r2, ...stateOf(db, t) };
  }),
  board: wrap((db, code) => {
    const g = db.games.find(x => x.code === String(code).trim().toUpperCase()) || fail("Nincs ilyen játékkód.");
    const teams = db.teams.filter(t => t.game_id === g.id)
      .sort((a, b) => b.score - a.score || (a.finished_at || "z").localeCompare(b.finished_at || "z") || b.current_ord - a.current_ord)
      .map(t => {
        const E = db.events.filter(e => e.team_id === t.id);
        const wrongSt = new Set(E.filter(e => e.kind === "answer" && !e.correct).map(e => e.station_ord));
        return { id: t.id, name: t.name, members: t.members, score: t.score, current_ord: t.current_ord, finished_at: t.finished_at, created_at: t.created_at,
          done: Math.min(t.current_ord - 1, g.stations.length), hints: E.filter(e => e.kind === "hint").length,
          wrongs: E.filter(e => e.kind === "answer" && !e.correct).length, skips: E.filter(e => e.kind === "skip").length,
          first_try: E.filter(e => e.kind === "answer" && e.correct && !wrongSt.has(e.station_ord)).length };
      });
    return { game: { code: g.code, name: g.name, status: g.status, station_count: g.stations.length, started_at: g.started_at, finished_at: g.finished_at, signer: g.settings?.signer || null, cert_title: g.settings?.cert_title || "", cert_bg: g.settings?.cert_bg || "klasszikus", cert_orient: g.settings?.cert_orient || "", city: g.settings?.city || "Budapest", finish_name: g.finish_info?.name || "" }, teams };
  })
};

export const api = DEMO ? local : remote;
export { DEMO };
