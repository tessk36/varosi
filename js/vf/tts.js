// Felolvasás. Sorrend:
//   1. saját API-kulcs (Gemini TTS) – ha a Beállításokban meg van adva; a kész hang a böngészőben gyorsítótárba kerül
//   2. előre legyártott hangfájl (Piper minden nyelven; a Vigadó téri hosszú magyar szöveg Gemini)
//   3. a böngésző hangja (Web Speech API)
// Ha az 1. nem sikerül (nincs net, lejárt kulcs, kvóta), szó nélkül a 2–3. jön.
import { prefs } from "./i18n.js";

export const GEMINI_MODEL = "gemini-3.8-flash-tts";
export const GEMINI_VOICES = ["Charon", "Kore", "Puck", "Aoede", "Orus", "Leda", "Fenrir", "Zephyr"];
const BCP = { hu: "hu-HU", en: "en-GB", de: "de-DE", it: "it-IT" };

const audio = new Audio();
audio.preload = "auto";
let listeners = new Set();
let state = { playing: false, source: "", key: "", pos: 0, dur: 0 };
let speechTimer = null;
const emit = () => listeners.forEach(f => { try { f(state); } catch { /* */ } });
const set = o => { state = Object.assign({}, state, o); emit(); };
audio.addEventListener("timeupdate", () => set({ pos: audio.currentTime, dur: audio.duration || 0 }));
audio.addEventListener("ended", () => set({ playing: false, pos: 0 }));
audio.addEventListener("pause", () => set({ playing: false }));
audio.addEventListener("play", () => set({ playing: true }));

export const player = {
  on(f) { listeners.add(f); f(state); return () => listeners.delete(f); },
  get state() { return state; },
  // mobilon a hang csak koppintás után szólhat: az „Indítás” gomb ezzel oldja fel
  unlock() {
    try { audio.src = SILENT; const p = audio.play(); p?.then(() => audio.pause()).catch(() => {}); } catch { /* */ }
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch { /* */ }
  },
  stop() {
    try { audio.pause(); } catch { /* */ }
    try { window.speechSynthesis?.cancel(); } catch { /* */ }
    clearInterval(speechTimer);
    set({ playing: false, pos: 0, key: "" });
  },
  toggle() {
    if (state.source === "browser") { if (state.playing) player.stop(); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  },
  // item: { key, text, lang, url }
  async play(item) {
    player.stop();
    set({ key: item.key, source: "", playing: true, pos: 0, dur: 0 });
    const p = prefs.get();
    if (p.apiKey) {
      try {
        const blob = await geminiTts(item.text, item.lang, p.apiKey, p.voice);
        if (state.key !== item.key) return;
        return playUrl(URL.createObjectURL(blob), "ai");
      } catch (e) { console.warn("AI-hang nem sikerült, tartalék jön:", e.message); }
    }
    if (item.url) {
      try { return await playUrl(item.url, "file"); } catch (e) { console.warn("Hangfájl nem szól:", e.message); }
    }
    speak(item.text, item.lang);
  }
};

// Ha van saját Gemini-kulcs, a hangot előre, a háttérben legyártja (és eltárolja), így a lejátszás azonnal indul.
// Csak a megnyitott állomást és a következőt kéri le, egy szöveg egyszer kerül pénzbe.
const pending = new Set();
export function prefetch(item) {
  const p = prefs.get();
  if (!p.apiKey || !item?.text || pending.has(item.key)) return;
  pending.add(item.key);
  geminiTts(item.text, item.lang, p.apiKey, p.voice).catch(e => console.warn("AI-hang előtöltés nem sikerült:", e.message)).finally(() => pending.delete(item.key));
}

async function playUrl(url, source) {
  audio.src = url;
  set({ source });
  await audio.play();
}
function speak(text, lang) {
  if (!window.speechSynthesis) { set({ playing: false, source: "none" }); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP[lang] || "hu-HU";
  const v = speechSynthesis.getVoices().find(x => x.lang?.toLowerCase().startsWith(u.lang.slice(0, 2).toLowerCase()));
  if (v) u.voice = v;
  u.rate = 0.97;
  u.onend = u.onerror = () => { clearInterval(speechTimer); set({ playing: false, pos: 0 }); };
  set({ source: "browser", playing: true, dur: Math.max(5, text.split(/\s+/).length / 2.4) });
  const t0 = Date.now();
  speechTimer = setInterval(() => set({ pos: (Date.now() - t0) / 1000 }), 500);
  speechSynthesis.speak(u);
}

/* ---------- Gemini TTS (saját kulccsal, közvetlenül a böngészőből) ---------- */
const CACHE = "vf-tts-v1";
async function hash(s) {
  try {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  } catch { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h >>> 0); }
}
async function cacheGet(k) { try { const c = await caches.open(CACHE); const r = await c.match(`/vf-tts/${k}`); return r ? await r.blob() : null; } catch { return null; } }
async function cachePut(k, blob) { try { const c = await caches.open(CACHE); await c.put(`/vf-tts/${k}`, new Response(blob, { headers: { "Content-Type": "audio/wav" } })); } catch { /* */ } }

export async function geminiTts(text, lang, key, voice = "Charon", { noCache = false } = {}) {
  const k = await hash([GEMINI_MODEL, voice, lang, text].join("|"));
  if (!noCache) { const hit = await cacheGet(k); if (hit) return hit; }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45000);
  let res;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }
      })
    });
  } finally { clearTimeout(timer); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  const part = data?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
  if (!part) throw new Error("A válaszban nincs hang.");
  const bytes = Uint8Array.from(atob(part.inlineData.data), c => c.charCodeAt(0));
  // egyszeri hívásnál WAV jön (RIFF fejléccel); ha nyers PCM, becsomagoljuk
  const isWav = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const blob = new Blob([isWav ? bytes : wav(bytes, 24000)], { type: "audio/wav" });
  if (!noCache) cachePut(k, blob);
  return blob;
}
function wav(pcm, rate) {
  const h = new DataView(new ArrayBuffer(44));
  const w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); h.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt ");
  h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, rate, true);
  h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, "data"); h.setUint32(40, pcm.length, true);
  return new Blob([h.buffer, pcm]);
}
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
