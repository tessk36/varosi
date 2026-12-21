// AI kvízgenerálás a Claude API-val.
// Netlify környezeti változók (Site configuration → Environment variables):
//   ANTHROPIC_API_KEY  – kötelező
//   GM_KEY             – ajánlott: ezt a jelszót kell megadni a játékmester felületen
//   ANTHROPIC_MODEL    – nem kötelező, alapértelmezés: claude-sonnet-5-5

const AGE_TEXT = {
  kid: "8–12 éves gyerekek: rövid, egyszerű kérdések, sok szemmel látható dolog a helyszínen, játékos hangnem",
  teen: "13–17 éves fiatalok: iskolai tudásra épülő, de érdekes kérdések",
  adult: "felnőttek: részletesebb történelmi, építészeti, művészeti tudás"
};
const THEME_TEXT = {
  szobor: "magáról a szoborról / látnivalóról",
  kornyek: "a közvetlen környékről (épületek, utcák, terek, ami onnan látszik)",
  tortenelem: "a helyhez kötődő történelemről",
  muveszet: "a művészetről, az alkotóról, az építészetről"
};

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8" }
});

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Csak POST kérés támogatott." }, 405);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json({ error: "Hiányzik az ANTHROPIC_API_KEY környezeti változó a Netlify beállításokban." }, 500);
  if (process.env.GM_KEY && req.headers.get("x-gm-key") !== process.env.GM_KEY) {
    return json({ error: "Hibás vagy hiányzó AI-kulcs. Add meg a GM_KEY értékét a szerkesztő alján." }, 401);
  }

  let body;
  try { body = await req.json(); } catch { return json({ error: "Hibás kérés." }, 400); }
  const { station = {}, age = "adult", themes = Object.keys(THEME_TEXT), count = 4 } = body;
  if (!station.name) return json({ error: "Hiányzik az állomás neve." }, 400);
  const n = Math.min(Math.max(+count || 4, 1), 8);
  const themeList = themes.filter(t => THEME_TEXT[t]);

  const system = `Magyar nyelvű városi kincsvadász-játékhoz írsz feleletválasztós kvízkérdéseket.
Szabályok:
- Csak jól ismert, ellenőrizhető tényekre építs. Ha bizonytalan vagy egy adatban (évszám, név), inkább kérdezz olyasmit, amit biztosan tudsz, vagy amit a helyszínen meg lehet figyelni.
- Pontosan 4 válaszlehetőség, ebből pontosan 1 helyes. A rossz válaszok legyenek hihetőek, de egyértelműen rosszak.
- A segítség (hint) rávezet, de nem mondja ki a választ.
- A kérdések témái egyenletesen oszoljanak el a kért témák között.
- Csak a kért JSON-tömböt add vissza, magyarázat nélkül.`;

  const prompt = `Helyszín: ${station.name}
Cím: ${station.address || "–"}
Koordináta: ${station.lat ?? "–"}, ${station.lon ?? "–"} (Budapest)
Háttér: ${station.story || "–"}

Célközönség: ${AGE_TEXT[age] || AGE_TEXT.adult}
Témák: ${themeList.map(t => `"${t}" = ${THEME_TEXT[t]}`).join("; ")}

Írj ${n} kérdést. Formátum (JSON-tömb):
[{"theme":"szobor","text":"…?","options":["…","…","…","…"],"correct_idx":0,"hint":"…"}]
A helyes válasz helye (correct_idx) változzon a kérdések között.`;

  let res, data;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 2500,
        system,
        messages: [{ role: "user", content: prompt }]
      })
    });
    data = await res.json();
  } catch {
    return json({ error: "Nem sikerült elérni az AI szolgáltatást." }, 502);
  }
  if (!res.ok) return json({ error: data?.error?.message || `AI-hiba (${res.status}).` }, 502);

  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  const match = text.match(/\[[\s\S]*\]/);
  let items;
  try { items = JSON.parse(match ? match[0] : text); } catch { return json({ error: "Az AI válasza nem volt értelmezhető. Próbáld újra." }, 502); }

  const questions = (Array.isArray(items) ? items : [])
    .filter(q => q && typeof q.text === "string" && Array.isArray(q.options) && q.options.length === 4 &&
      Number.isInteger(q.correct_idx) && q.correct_idx >= 0 && q.correct_idx < 4)
    .map(q => ({
      theme: THEME_TEXT[q.theme] ? q.theme : themeList[0] || "szobor",
      text: q.text.trim(),
      options: q.options.map(o => String(o).trim()),
      correct_idx: q.correct_idx,
      hint: String(q.hint || "").trim()
    }));
  if (!questions.length) return json({ error: "Az AI nem adott használható kérdést. Próbáld újra, vagy bővítsd a háttérleírást." }, 502);
  return json({ questions });
};
