# Városi felfedező · Kolodko-vadászat

> **Új (0.1.0):** a webapp kezdőlapja most a Városi felfedező: Séta, Rejtély és Vadászat. A Vadászat kezdőlapja a `#/hunt` címen van, minden más útvonala változatlan. Részletek, telepítés és a napi Supabase-ping beállítása: [VAROSI-FELFEDEZO.md](VAROSI-FELFEDEZO.md).

GPS-alapú, kvízes csapatépítő városi játék. A csapatok telefonról játszanak (app telepítése nélkül), a kérdés csak az állomás 10 méteres körzetében nyílik meg, jó válasz után jön a következő koordináta és cím. A játékmester élőben követi a csapatokat, a végén eredménytábla és nyomtatható oklevél van.

## Mit tud

- **Csapat app (telefon):** csatlakozás játékkóddal vagy QR-kóddal, térkép a céllal, távolság és irány, útvonal Google Mapsben, 10 m-es feloldás (GPS-pontossággal korrigálva, max. +15 m), 4 válaszos kvíz, egy segítség állomásonként, rossz válasz után új kérdés – és megmutatja az elrontott kérdés **helyes válaszát**. „Nem tudjuk a választ” gomb: 0 ponttal lezárja az állomást, megmutatja a jó választ és a „Tudtad?” történetet.
- **Kiesés elleni védelem:** a játék állása a szerveren van. Sárga „Nincs kapcsolat” sáv „Újracsatlakozás” gombbal, a net visszatérésekor magától szinkronizál. Minden csapat kap egy **4 jegyű PIN-t** (a fejlécben látszik, a játékmester is látja): Csatlakozás → „Visszalépés PIN-kóddal” (játékkód + csapatnév + PIN), akár másik telefonról.
- **Közeli helyek a térképen:** éttermek, kocsmák/bárok, kávézó-cukrászda-pékség-fagyizó, nyilvános WC (díj, akadálymentesség, pelenkázó), 300/500/800 m-es körzet, kapcsolók és távolság szerinti lista. 150 m mozgás után magától frissül. (OpenStreetMap / Overpass.)
- **Célképernyő:** helyezés, összpont, menetidő, végállomás; oklevél megnyitása/PDF; élő eredménytábla.
- **Útvonaltervező:** 4 kiindulás – *Sablonból* (6 kész budapesti útvonal, előre megírt kérdésekkel), *Település és kerület*, *Üres térkép*, *Helykereső* (OSM-kategória vagy név). A térkép mellett az állomáslista (mobilon a térkép felül ragad). Start és cél a lista elején/végén: koordináta szövegként (tizedesvessző is jó), „Áthelyezés a térképen”, „Jelenlegi helyem”, húzható jelölők. **Budapest térkép (54)** fül: kerületszűrő, keresés, „+” jelölők a térképen, duplikáció-szűrés. A játék neve automatikusan: cím · település, kerület · állomásszám · km. **CSV export és import.**
- **Irányítópult:** start/cél és állomások a térképen, csapatok PIN-nel, kihagyások/rossz válaszok, eredmények CSV, útvonal CSV, „Másolat szerkesztése”, oklevél-beállítások **élő előnézettel**.
- **Oklevél:** Arany/Ezüst/Bronz/Elismerő fokozat, különdíjak (Leggyorsabb csapat, Hibátlan kör, Segítség nélkül, Villámválaszok), pont, teljesített állomások, menetidő, dátum, település, kalligrafikus aláírás. 7 háttér, fekvő vagy álló A4, nyomtatás/PDF.
- **Katalógus:** 55 budapesti pont 11 kerületből, mindegyikhez kérdések (3 korosztály), a belvárosi 7 ponthoz 12-12. Áttekintés: `KERDESEK.md`.

### Koordináták
Mind az 55 pont koordinátája a kolodkostatues.hu interaktív térképéről származik (2026. november 15.). Az oldal 13 szobrot „eltűnt”-ként jelöl (például Himbálózó Vuk, Usánka, Felhúzható Trabant, Drón, Drakula, Piszoár, Atomfelhő); ezeket a tervező piros „eltűnt” címkével mutatja, és a sablonokban már nem szerepelnek. Bejáráskor a szobor mellett állva a „Jelenlegi helyem” gombbal tovább pontosíthatsz.

## Pontozás (alapértelmezés, a szerkesztőben átírható)

| Esemény | Pont |
|---|---|
| Jó válasz 1. / 2. / 3+. próbálkozásra | 10 / 6 / 3 |
| Segítség | −3 |
| Érkezési bónusz állomásonként (1., 2., 3. jól válaszoló csapat, **szerveridő** szerint) | +5 / +3 / +1 |
| Célba érési bónusz | +10 / +6 / +3 |
| „Nem tudjuk” (kihagyás) | 0 |

## 1. Kipróbálás (demó mód, 2 perc)

A `js/config.js` üresen hagyva az alkalmazás demó módban fut: minden adat csak az adott böngészőben tárolódik.

1. Töltsd fel a mappát a Netlify-ra (lásd 3. pont), vagy helyben: `python3 -m http.server` a mappában, majd `http://localhost:8000`.
2. Játékmester → Új játék → Sablonból → válassz egyet → Létrehozás fül → Játék létrehozása → Játék indítása.
3. Ugyanabban a böngészőben egy új fülön: Csatlakozás a kóddal. Demó módban van „Teszt: ugrás az állomáshoz” gomb, így otthonról is végigjátszható.

## 2. Éles mód: Supabase (ingyenes csomag elég)

1. Regisztrálj a [supabase.com](https://supabase.com) oldalon, hozz létre egy projektet (régió: Frankfurt / EU).
2. **SQL Editor** → illeszd be a `supabase/schema.sql` teljes tartalmát → **Run**.
3. **Project Settings → API**: másold ki a *Project URL*-t és az *anon* (vagy *publishable*) kulcsot. Ajánlott helye: Netlify → Site configuration → Build & deploy → Post processing → **Snippet injection** → *Before </head>*:
   `<script>window.KV_CONFIG = { SUPABASE_URL: "https://xxxx.supabase.co", SUPABASE_ANON_KEY: "..." };</script>`
   Így a kulcsokat egy újabb feltöltés sem írja felül. (Másik lehetőség: beírni őket a `js/config.js` fájlba.)
4. **Frissítéskor** (új verzió feltöltése után) futtasd újra a `supabase/schema.sql`-t: újrafuttatható, a meglévő játékokat megtartja, és hozzáadja az új mezőket/függvényeket (PIN, kihagyás, statisztika).
5. Kész: a csapatok, válaszok, időbélyegek a szerveren tárolódnak, több telefon között szinkronban.

A böngésző nem fér hozzá közvetlenül a táblákhoz. Minden a szerveroldali függvényeken megy át, amelyek a távolságot, a helyes választ és a pontokat számolják. A helyes válasz sosem kerül le a telefonra.

## 3. Feltöltés a Netlify-ra

**A) Gyors (fogd és vidd):** app.netlify.com → Add new site → Deploy manually → húzd rá a mappát. Minden működik, **kivéve az AI-kérdésgenerálást**, mert a fogd-és-vidd feltöltés nem telepít Netlify-függvényt.

**B) Ajánlott (AI-val együtt):** tedd fel a mappát egy GitHub-repóba → Netlify: Add new site → Import from Git. Vagy parancssorból: `npm i -g netlify-cli`, majd a mappában `netlify deploy --prod`.

Ezután: **Site configuration → Environment variables**:

| Változó | Kötelező | Mire jó |
|---|---|---|
| `ANTHROPIC_API_KEY` | AI-hoz igen | Claude API kulcs (console.anthropic.com) |
| `GM_KEY` | ajánlott | Jelszó, amit a szerkesztőben meg kell adni az AI használatához, hogy más ne generáltasson a kulcsoddal |
| `ANTHROPIC_MODEL` | nem | Alapértelmezés: `claude-sonnet-5-5` |

Utána indíts egy új telepítést (Deploys → Trigger deploy).

## Játéknap ellenőrzőlista

- **Előző nap járd be az útvonalat.** A koordináták becsültek (±20–40 m), a miniszobrokat időnként ellopják vagy áthelyezik. A szerkesztőben minden állomásnál a szobor mellett állva nyomd meg a „Jelenlegi helyem” gombot, utána hozd létre a játékot.
- Nézd át a kérdéseket (`KERDESEK.md`), és cseréld le, ami nem tetszik vagy nem stimmel.
- Csapatonként legyen egy feltöltött telefon és powerbank. A csapatkapitány telefonja legyen bejelentkezve.
- A startnál vetítsd ki vagy nyomtasd ki a QR-kódot az irányítópultról.
- Ha egy csapat 10 m-en belül van, de nem nyílik a kérdés (gyenge GPS a házak között), az irányítópulton a „Feloldás” gombbal átengedheted.
- A végén: Eredménytábla kivetítve, oklevelek az irányítópultról (Oklevél → Nyomtatás / PDF).

## Új útvonal, más kategória

Tervező → Hogyan kezdjük? → *Helykereső* (vagy *Település és kerület* → más település) → Pontok hozzáadása → Helykereső: kategória a térkép közepe körül, vagy név szerinti keresés → `+ Hozzáad`. Írj hozzájuk rövid háttértörténetet, majd **AI-kérdések generálása** (korosztályonként 4 kérdés a 4 témában), és a jó javaslatokat fogadd el. A kocsma kategóriát csak felnőtt játékhoz használd.

## Fájlok

```
index.html                    az alkalmazás (egyoldalas)
css/style.css                 megjelenés
js/config.js                  Supabase beállítások (window.KV_CONFIG; üres = demó mód)
js/catalog.js                 54 budapesti pont, kérdések, 6 sablon
js/routes.js                  a 7 belvárosi pont 84 kérdése, kategóriák, oklevél-hátterek
js/api.js                     adatréteg (Supabase vagy demó)
js/app.js                     útválasztó, kezdőlap, csatlakozás/PIN, Játékaim
js/play.js, js/poi.js         csapat nézet, közeli helyek
js/osm.js                     OpenStreetMap-lekérdezés (több Overpass-szerver + Nominatim tartalék)
js/editor.js                  útvonaltervező, CSV
js/dash.js, js/cert.js        irányítópult, eredménytábla, oklevél
js/ui.js, js/geo.js           segédek
supabase/schema.sql           adatbázis és szerverlogika (újrafuttatható)
netlify/functions/            AI-kérdésgenerálás
img/cert/                     oklevél-hátterek (fekvő és álló)
```
