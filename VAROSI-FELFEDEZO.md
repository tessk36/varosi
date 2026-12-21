# Városi felfedező – 0.1.0 (első verzió)

A Kolodko-vadászat webappja most három móddal indul: **Séta**, **Rejtély** és **Vadászat**. A Vadászat (játékmester, csapatok, irányítópult, oklevél) változatlanul működik, csak a kezdőlapja költözött a `#/hunt` címre. Minden régi link (`#/join?code=…`, `#/play`, `#/gm`, `#/board/KÓD`, `#/cert/…`) ugyanúgy működik.

> **Mintatartalom.** A Séta és a Rejtély szövegei a jóváhagyásra váró „Budapest sztori-séták” és a Rejtély-pilot terve alapján készültek. A felületen mindenhol „MINTA – a tartalom még nincs jóváhagyva” címke jelzi. Bejárás, második forrás és lektorálás előtt nem végleges. A koordináták becsültek (±20–40 m).

## Mit tud

| Terület | Ebben a verzióban |
|---|---|
| Kezdőlap | Cím, „Folytatás” sáv a félbehagyott sétához vagy rejtélyhez, szűrő (Mind / Séta / Rejtély / Vadászat), témakártyák. Alsó ikonsáv: Témák · Ajánló · Kód · Beállítások |
| Első indítás | Nyelv- és stílusválasztó, a stílus azonnal látszik |
| Négy nyelv | A Séta és a Rejtély felülete magyarul, angolul, németül és olaszul. A tartalomban hiányzó fordításnál a magyar szöveg jelenik meg, sárga jelzéssel; a gépi fordítást is jelzi |
| Három stílus | Patina (alapértelmezett), Papír, Éj. A Vadászat képernyői is követik |
| Séta | Útvonal-előnézet térképpel és állomáslistával; állomáslap Rövid / Közepes / Hosszú leírással, koppintható nevekkel („Ki kicsoda?”), forrással, „Ezt nézd meg” lappal, opcionális mini-feladattal, Google Maps útvonallal. A GPS nem kapu: 40 m-en belül „meglátogatott”, de minden lap otthonról is olvasható. „Itt vagyok” gomb kézi jelöléshez. Vége: oklevél (névvel, nyomtatható), összegzés, ajánlat a közeli Rejtélyre, 3 kérdéses értékelés |
| Felolvasás | Ki / Kézi / Helyfüggő (a Beállításokban és a lejátszósávon). Helyfüggő módban az állomás 30–40 m-es körzetébe érve magától indul, állomásonként egyszer; ha másik állomás lapja volt nyitva, odavált. Sorrend: saját kulcsos AI-hang → előre legyártott hangfájl → böngésző hangja. A „Séta indítása” gomb oldja fel a hangot mobilon, a képernyőt Wake Lock tartja ébren |
| Hangfájlok | Minden állomás minden meglévő szövegéhez van előre legyártott Piper-hangfájl: angolul en_US-ryan-high, németül de_DE-thorsten-high, olaszul it_IT-riccardo-x_low, magyarul hu_HU-imre-medium (tartalék, ha nincs Gemini-kulcs). A Vigadó téri hosszú magyar szöveg Gemini-hang. A még le nem fordított közepes és hosszú szövegek magyarul szólnak |
| Saját API-kulcs | Beállítások → Google Gemini kulcs (maszkolt mező, állapotjelzés, Törlés, Kipróbálás, hangválasztás). A kulcs csak a böngészőben tárolódik, a böngésző közvetlenül a Geminit hívja (`gemini-3.8-flash-tts`). A kész hangot a böngésző eltárolja, így egy szöveg csak egyszer kerül pénzbe. Ha a hívás nem sikerül, szó nélkül a hangfájl vagy a böngésző hangja jön |
| Rejtély | Nyitó (történet, „valós történet, elképzelt párbeszédek” jelzés), 6 fejezet: feladvány (választós vagy szöveges, ékezet- és kisbetű-független), háromlépcsős segítség (−10 / −25 / −50, a harmadik a megoldás), rossz válasz −5 (max. −20), „Nem találom a részletet” tartalékfeladat, „Ami valóban történt” forrással, nyom a noteszbe. Végkérdés 3 részből (+150 / +75 / +75), három befejezés (teljes / részleges / téves), oklevél, értékelés. Alsó sáv: Segítség · Notesz · Térkép · Történet · Beállítások |
| Ajánló | „Mit játsszak?”: három kérdés, szabályalapú ajánlás, AI nélkül |
| Kód | Vadászat-kód beírása → csatlakozás vagy eredménytábla |
| Supabase-ping | `netlify/functions/keepalive.mjs` naponta meghívja az új `ping()` szerverfüggvényt, amely egy heartbeat sort frissít (a játékadatokhoz nem nyúl). Tartalék: `.github/workflows/keepalive.yml` |

## Telepítés

1. **Supabase:** SQL Editor → futtasd a `supabase/vf-ping.sql` tartalmát (vagy a teljes, frissített `supabase/schema.sql`-t, amely a végén ugyanezt tartalmazza; újrafuttatható, a meglévő játékokat megtartja). Ez hozza létre a `heartbeat` táblát és a `ping()` függvényt.
2. **Netlify:** Git-es vagy CLI-s telepítés kell (`netlify deploy --prod`), mert a fogd-és-vidd feltöltés nem telepít függvényt; enélkül a napi ping nem fut. A ping a `js/config.js` Supabase-címét és kulcsát használja; felülírható a `SUPABASE_URL` és `SUPABASE_ANON_KEY` környezeti változóval.
3. **Ellenőrzés:** Netlify → Functions → `keepalive` → futtatás; a naplóban `keepalive: 200 {"ok": true, …}` jelenik meg.
4. **Tartalék (nem kötelező):** ha a projekt GitHubon van, a repó titkai közé add meg a `SUPABASE_URL` és `SUPABASE_ANON_KEY` értéket; a GitHub Actions naponta ugyanezt hívja.

A Séta és a Rejtély nem használ adatbázist ebben a verzióban, így a Supabase-hez nyúlás nélkül is kipróbálható.

## Kipróbálás otthonról

- Helyben: a mappában `python3 -m http.server`, majd `http://localhost:8000`.
- Demó módban (üres `js/config.js`) vagy a cím végére írt `?sim`-mel (pl. `#/walk/pesti-klasszikus/3?sim`) megjelenik a „Teszt: odaérek” gomb: ezzel a helyfüggő felolvasás és a „meglátogatott” jelzés is kipróbálható.

## Fájlok (újak és változások)

```
index.html                     cím, vf.css, Fraunces betűtípus (Papír stílus)
css/vf.css                     három stílus, alsó ikonsáv, Séta/Rejtély nézetek
js/app.js                      útválasztó: új kezdőlap (#/), Vadászat kezdőlap: #/hunt
js/ui.js                       a Vadászat fejlécének logója a #/hunt-ra visz
js/vf/i18n.js                  felületi szövegek 4 nyelven, nyelv- és stílusbeállítás
js/vf/common.js                csomagbetöltés, ikonok, alsó sáv, lapok, GPS, térkép, „Ki kicsoda?”
js/vf/views.js                 kezdőlap, első indítás, Beállítások, Ajánló, Kód
js/vf/walk.js                  Séta mód, oklevél, értékelés
js/vf/mystery.js               Rejtély mód
js/vf/tts.js                   felolvasás (Gemini saját kulccsal, hangfájl, böngészőhang)
data/pesti-klasszikus.json     Séta-csomag (MINTA)
data/arviz-1838.json           Rejtély-csomag (MINTA)
data/kikicsoda.json            „Ki kicsoda?” kártyák 4 nyelven (MINTA)
audio/pesti-klasszikus/        a Vigadó téri szöveg hangfájljai (hu, en, de, it)
supabase/vf-ping.sql           heartbeat tábla + ping() (a schema.sql végén is)
netlify/functions/keepalive.mjs  napi ping (ütemezett függvény)
.github/workflows/keepalive.yml  tartalék napi ping
```

## Csomagformátum röviden

Egy csomag egy JSON-fájl a `data/` mappában, és a `js/vf/common.js` `CATALOG` listájában szerepel. Minden szöveges mező nyelvenkénti objektum (`{"hu": "…", "en": "…"}`); ami hiányzik, magyarul jelenik meg, jelzéssel. A szövegben a `{{azonosító|Név}}` jelölés koppintható „Ki kicsoda?” kártyát ad (`data/kikicsoda.json`). Hangfájl állomásonként, szintenként és nyelvenként adható meg (`audio.long.hu`).

## Ismert korlátok, következő lépések

| Téma | Most | Következő szakasz |
|---|---|---|
| Rejtély válaszellenőrzése | A böngésző ellenőrzi (a válasz a csomagban van) | Szerveroldali `solo_start` / `team_solve` a Supabase-ben, a Vadászat mintájára |
| Állapot és PIN | A haladás a böngészőben tárolódik; másik telefonon nem folytatható | Egyéni játék a szerveren, PIN-es folytatással |
| Értékelés, statisztika | Az értékelés az eszközön marad | Anonim statisztika a szerveren (indítás, befejezés, lemorzsolódás) |
| Offline | Az „Offline” gomb csak tájékoztat | PWA: szövegek, hangfájlok, térképcsempék előre letöltése |
| Vadászat nyelve | Csak magyar | Négy nyelv a Vadászat felületén is |
| Hangfájlok | Csak a Vigadó téri hosszú szöveghez | Gyártás a jóváhagyott szövegekből (magyarul Gemini, többi nyelven Piper) |
| App neve | „Városi felfedező” munkacím (`js/vf/i18n.js`, `APP_NAME`) | Végleges név |
