# Kolodko-vadászat – játékleírás és fejlesztői specifikáció

**Verzió:** 2026. december 20.
**Weboldal:** Netlify-on tárolt statikus webalkalmazás, Supabase (Postgres) háttérrel
**Nyelv:** magyar

---

## 1. A játék röviden

A Kolodko-vadászat GPS-alapú, kvízes városi csapatjáték. A csapatok Kolodko Mihály budapesti miniszobrait és más köztéri helyszíneket keresik meg. Minden állomáson csak akkor nyílik meg a kérdés, ha a csapat ténylegesen a helyszínen áll (alapból 10 méteres körzetben). Jó válasz után a csapat megkapja a következő címet. A végén eredménytábla és nyomtatható oklevél készül.

| Jellemző | Érték |
|---|---|
| Csapatok száma | 2–5 ajánlott (technikailag korlátlan) |
| Állomások száma | 5–10 ajánlott (legfeljebb 15) |
| Időtartam | kb. 1,5–3 óra az útvonaltól függően |
| Eszköz | csapatonként 1 okostelefon, böngészővel; app telepítése nem kell |
| Korosztályok | Gyerek (8–12), Tini (13–17), Felnőtt |
| Kérdéstémák | Szobor, Környék, Történelem, Művészet |

### Szereplők

- **Játékmester (GM):** megtervezi az útvonalat, létrehozza és elindítja a játékot, élőben követi a csapatokat, szükség esetén kézzel felold egy állomást, beállítja és kiadja az okleveleket.
- **Csapat:** telefonon csatlakozik a játékkóddal, végigjárja az állomásokat, válaszol a kérdésekre.
- **Közönség / kivetítő:** a nyilvános élő eredménytáblát nézi.

---

## 2. Játékmenet

### 2.1 Előkészítés (játékmester)

1. **Játékmester → Új játék összeállítása.**
2. **Kiindulás kiválasztása** (4 lehetőség):
   - *Sablonból:* 6 kész budapesti útvonal, előre megírt kérdésekkel.
   - *Település és kerület:* Budapestnél kerületválasztó, a kerület szobrai listában és „+” jelölőként a térképen. Más településnél a térkép odaugrik, és a helykereső használható.
   - *Üres térkép:* minden kattintás a térképen egy új állomás.
   - *Helykereső:* OpenStreetMap-kategóriák (szobrok, emlékművek, múzeumok, éttermek, kocsmák, színházak, parkok) a térkép közepe körül, vagy név/cím szerinti keresés.
3. **Állomások szerkesztése:** név, cím, koordináta (szövegként, tizedesvessző is jó), „Áthelyezés a térképen”, „Jelenlegi helyem” (bemérés a helyszínen), húzható jelölők, sorrend, törlés, keresési tipp, „Tudtad?” háttértörténet, kérdések (kézzel vagy AI-val).
4. **Start és cél** megadása (ugyanígy szerkeszthető).
5. **Beállítások:** játéknév (automatikus vagy kézi), korosztály, feloldási sugár, pontozás, oklevél.
6. **Létrehozás:** ellenőrzőlista, majd **Játék létrehozása** → játékkód és irányítópult.

### 2.2 Csatlakozás (csapat)

1. QR-kód beolvasása vagy a kezdőlapon a játékkód beírása.
2. Csapatnév, csapattagok (az oklevélre kerülnek), korosztály.
3. A csapat kap egy **4 jegyű visszalépési PIN-kódot**, ami a fejlécben látszik.
4. A start előtt a csapat a gyülekezőpontot látja; amint a játékmester elindítja a játékot, megjelenik az első állomás.

### 2.3 Egy állomás menete

```
Navigáció ──(≤ sugár + GPS-tűrés)──▶ Kérdés ──┬─ jó válasz ───────────▶ pont + „Tudtad?” ─▶ következő állomás
                                              ├─ rossz válasz ────────▶ helyes válasz megmutatása + ÚJ kérdés
                                              ├─ Segítség (1×) ───────▶ utalás megjelenik, pontlevonás
                                              └─ „Nem tudjuk” (2 lépés) ▶ 0 pont, helyes válasz + „Tudtad?” ─▶ tovább
```

- **Navigáció:** térkép a céllal és a csapat helyével, távolság, iránynyíl, GPS-pontosság, keresési tipp, „Útvonal (Google Térkép)”.
- **Feloldás:** automatikus, ha a csapat a körzetbe ér. Az „Itt vagyunk” gombbal kézzel is kérhető. Ha a GPS pontatlan, a játékmester az irányítópultról kézzel feloldhatja.
- **Kérdés:** 4 válaszlehetőség, csapatonként keverve.
- **Rossz válasz:** a sáv megmutatja az elrontott kérdést, a választott választ (áthúzva) és zölden: „A helyes válasz: …”. Utána **másik** kérdés jön ugyanarról a helyről.
- **„Nem tudjuk a választ”:** kétlépéses megerősítés után az állomás 0 ponttal lezárul, a helyes válasz ✓ jelet kap, megjelenik a „Tudtad?” történet, majd „Tovább a következő állomásra”.

### 2.4 Cél

Az utolsó állomás után megjelenik a célképernyő a pontszámmal, a célpont nevével és három gombbal:

1. **Eredmény és oklevél megtekintése:** helyezés, összpont, menetidő, célba érés ideje, végállomás, teljesített állomások.
2. **Oklevél megnyitása / PDF.**
3. **Élő eredménytábla.**

### 2.5 Lezárás

A játékmester a **Játék lezárása** gombbal befejezi a játékot. Szükség esetén újranyitható.

---

## 3. Pontozás

Az alapértékek játékonként módosíthatók.

| Esemény | Pont |
|---|---|
| Jó válasz 1. próbára | +10 |
| Jó válasz 2. próbára | +6 |
| Jó válasz 3. vagy későbbi próbára | +3 |
| Segítség kérése | −3 |
| Érkezési bónusz (az állomást 1. / 2. / 3.-ként lezáró csapat) | +5 / +3 / +1 |
| Célba érési bónusz (1. / 2. / 3. célba érő) | +10 / +6 / +3 |
| „Nem tudjuk” (kihagyás) | 0 |

- **Sorrend:** a szerver órája dönt (`clock_timestamp()`), a telefonok órája nem számít.
- **Helyezés:** pontszám szerint csökkenő; holtversenynél a korábbi célba érés, majd a több teljesített állomás dönt.

---

## 4. Kérdések

- **Formátum:** kérdés, 4 válasz (1 helyes), téma, korosztály, opcionális segítség.
- **Kiosztás:** először a csapat korosztályának kérdései jönnek (csapatonként más sorrendben), utánuk a többi korosztályé. Rossz válasz után mindig a következő, másik kérdés jön.
- **Biztonság:** a helyes válasz indexe soha nem jut el a csapat telefonjára, amíg a kérdés nyitott. A válaszok sorrendje létrehozáskor és megjelenítéskor is keveredik.
- **Forrás:**
  - a katalógus 55 pontjához előre megírt kérdések tartoznak (korosztályonként legalább 1, a belvárosi 7 ponthoz 12-12; összesen 228);
  - saját kérdés kézzel adható hozzá;
  - **AI-generálás** (Netlify Function + Anthropic API) állomásonként, korosztályonként 4 javaslat, amit a játékmester egyenként jóváhagy.
- A teljes kérdésbank áttekintése: `KERDESEK.md`.

---

## 5. Helyszínkatalógus és sablonok

### 5.1 Budapesti katalógus (55 pont, 11 kerület)

- **Koordináták:** a kolodkostatues.hu interaktív térképéről (2026. 11. 15.), egyes pontoknál a játékmester által adott CSV-vel ellenőrizve (eltérés < 1 m).
- **Mezők:** név, kerület, cím, koordináta, megbízhatóság, forrás, keresési tipp, „Tudtad?” történet, kérdések. Jelzők: *történeti pont*, *eltűnt*.
- **13 pont „eltűnt”:** a kolodkostatues.hu szerint jelenleg nincsenek a helyükön (például Himbálózó Vuk, Usánka, Felhúzható Trabant, Drón, Drakula, Piszoár, Atomfelhő). A tervező piros címkével jelöli, és létrehozás előtt figyelmeztet rájuk.

### 5.2 Sablonok (csak meglévő szobrokkal)

| Sablon | Állomás | Start → Cél |
|---|---|---|
| Belváros – a Duna két partja | 7 | Szent István-bazilika → Fővám tér |
| Lipótváros és Belváros – 10 szobor | 10 | Jászai Mari tér → Vörösmarty tér |
| Budai rakpart és a Vár | 10 | Széll Kálmán tér → Döbrentei tér |
| Erzsébetváros (VII.) | 10 | Astoria → Keleti pályaudvar |
| Városliget és Erzsébetváros | 8 | Hősök tere → Keleti pályaudvar |
| Gellért-hegy és Ferencváros | 8 | Döbrentei tér → Kopaszi-gát |

**Automatikus játéknév:** `Cím · Település Kerület(ek) · N állomás · kb. X km`. A km a gyalogos út becslése: légvonal × 1,3.

---

## 6. Funkciók részletesen

### 6.1 Csapatnézet (telefon)

| Funkció | Leírás |
|---|---|
| Fejléc | csapatnév, állomás (n/N), pont, PIN |
| Térkép | cél jelölő a feloldási körrel, saját hely a pontossági körrel; az első GPS-jelnél mindkettő látszik |
| Közeli helyek | éttermek (terrakotta), kocsmák/bárok/sörözők (borostyán), kávézó/cukrászda/pékség/fagyizó/büfé (kávébarna), nyilvános WC (kék); kategóriakapcsolók számlálóval; 300/500/800 m sugár; összecsukható lista távolság szerint; felugró kártya névvel, távolsággal, címmel, nyitvatartással (WC-nél díj, akadálymentesség, pelenkázó) és „Útvonal ide (Google Térkép)” linkkel; 150 m mozgás után magától frissül |
| Kapcsolatvédelem | sárga sáv „Újracsatlakozás” gombbal. Megkülönbözteti, hogy a telefonnak nincs internete, vagy a játékszerver nem válaszol. Netvisszatéréskor és az alkalmazásra visszaváltáskor magától szinkronizál. Első betöltési hibánál a bejelentkezés megmarad, az „Újracsatlakozás most” az elsődleges gomb |
| Visszalépés | Csatlakozás → „Visszalépés PIN-kóddal” (játékkód + csapatnév + PIN), akár másik telefonról. 10 hibás PIN után zárol (a játékmester látja a PIN-t). Foglalt csapatnévnél egy kattintással a PIN-es fülre visz |
| Képernyő ébren tartása | Wake Lock, ahol a böngésző támogatja |
| Teszt mód | `#/play?sim` vagy demó mód: „Teszt: ugrás az állomáshoz” |

### 6.2 Útvonaltervező

- **Elrendezés:**
  - asztali gépen a térkép bal oldalon (ragadós), mellette a fülek: Állomások, Pontok hozzáadása, Beállítások, Létrehozás;
  - mobilon a térkép felül ragad, a fülek alatta;
  - a kiindulási panel választás után összecsukódik.
- **Kattintási módok a térkép fölött:** Böngészés, + Állomás, Start, Cél. A „Kolodko-pontok (+)” kapcsoló a katalógus jelölőit mutatja.
- **Állomáskártyák:** összecsukhatók; a fejlécben címkék (becsült / eltűnt / kézzel igazítva) és kérdésszám korosztályonként.
- **Ellenőrzőlista:**
  - 5–10 állomás;
  - minden állomásnak van kérdése;
  - minden koordináta megvan;
  - start és cél megadva;
  - van neve a játéknak;
  - figyelmeztetés az eltűnt és a becsült helyekre.
- **CSV export/import** (7. fejezet).
- **Piszkozat:** a böngészőben automatikusan mentődik. Megnyitáskor a katalóguspontok a legfrissebb koordinátát kapják, kivéve a kézzel bemért állomásokat.

### 6.3 Játékmester irányítópult

- Állapot (Előkészítés / Fut / Lezárva), Indítás / Lezárás / Újranyitás (kétlépéses megerősítéssel).
- QR-kód és csatlakozási link, játékmester-kulcs (más eszközhöz).
- Statisztika: csapatok, célba értek, állomások, kérdések, indulás, eltelt idő.
- **Csapatlista:** név, tagok, korosztály, **PIN**, állomás, állapot (úton / kérdésnél / célban), rossz válaszok és kihagyások, pont, utolsó jel, kézi feloldás, oklevél.
- **Térkép:** start (S), állomások a körrel, cél (C), útvonal, a csapatok utolsó helye.
- Eseménynapló (szerveridővel).
- **Exportok:** eredmények CSV, útvonal CSV; „Másolat szerkesztése” (új játék ugyanebből az útvonalból).
- **Oklevél-beállítások élő előnézettel:** felirat (`{év}`, `{dátum}`), aláíró neve és beosztása, település, tájolás, háttér. Mentés, és „Teljes méretben”.
- 5 másodpercenként frissül.

### 6.4 Eredménytábla (kivetítő)

`#/board/KÓD`: helyezés, haladási sáv, célba érés ideje és menetidő, kihagyások, pont, eltelt idő. 5 másodpercenként frissül, nem kell hozzá belépés.

### 6.5 Oklevél

- **Fokozat:** Arany (1.), Ezüst (2.), Bronz (3.), Elismerő (a többi, illetve aki nem ért célba).
- **Különdíjak** (legfeljebb 2): Leggyorsabb csapat, Hibátlan kör (nincs rossz válasz, kihagyás, segítség), Segítség nélkül, Villámválaszok (a legtöbb első próbás találat).
- **Tartalom:** felirat, csapatnév, tagok, pecsét, helyezés, pontszám, állomások (n/N), menetidő, település, dátum, kalligrafikus aláírás (Great Vibes betűtípus) névvel és beosztással.
- **7 háttér:** Klasszikus, Pergamen, Virágos tekercs (csak álló), Bankjegy, Lánchíd, Art deco éjkék, Patina. Fekvő és álló A4 is választható; az SVG-háttereknek külön álló változatuk van.
- **Nyomtatás / PDF:** böngésző nyomtatási ablaka. A vezérlősáv nem nyomtatódik; `@page` A4, margó nélkül.

---

## 7. CSV-formátum (útvonal)

Pontosvesszővel tagolt, UTF-8 BOM-mal (Excelben közvetlenül megnyitható). Importáláskor a vessző és a tabulátor is elfogadott.

```
típus;név;szélesség;hosszúság;cím;keresési tipp;történet;korosztály;téma;kérdés;helyes válasz;rossz 1;rossz 2;rossz 3;segítség
START;Szent István-bazilika;47.500900;19.053900;Szent István tér
ÁLLOMÁS;Kermit, a béka;47.503860;19.050220;Szabadság tér;…;…
KÉRDÉS;;;;;;;Felnőtt;Szobor;Milyen állat…?;Béka;Teknős;Gyík;Csiga;Zöld és brekeg
CÉL;Fővám tér;47.487000;19.058800;Vámház körút 1–3.
```

- A `KÉRDÉS` sorok a felettük álló `ÁLLOMÁS`-hoz tartoznak.
- Egyszerű lista is beolvasható: `név; szélesség; hosszúság; cím`.
- A katalógusponttól 25 m-en belüli állomás automatikusan megkapja a katalógus kerületét és jelzőit.

Az eredmények CSV oszlopai: helyezés, csapat, tagok, pont, teljesített állomás, célba érés, menetidő, segítség, rossz válasz, kihagyás, PIN.

---

## 8. Technikai architektúra

```
Telefon / böngésző (statikus SPA, Netlify)
   │  POST /rest/v1/rpc/<függvény>   (apikey: publishable kulcs)
   ▼
Supabase PostgREST ──▶ Postgres: SECURITY DEFINER függvények (minden játéklogika itt)
   
Böngésző ──▶ OpenStreetMap csempék (térkép)
Böngésző ──▶ Overpass API (4 szerver párhuzamosan) ──tartalék──▶ Nominatim  (helykereső, közeli helyek)
Böngésző ──▶ /.netlify/functions/generate-quiz ──▶ Anthropic API  (opcionális AI-kérdések)
```

### 8.1 Frontend

- Vanilla JavaScript ES modulok, hash-alapú útválasztás, build lépés nélkül.
- Helyben tárolt könyvtárak: Leaflet 1.9.4, qrcode-generator 1.4.4, Great Vibes betűtípus. PWA manifest.

| Útvonal | Nézet |
|---|---|
| `#/` | kezdőlap |
| `#/join?code=KÓD&tab=pin` | csatlakozás / visszalépés |
| `#/play` | csapatnézet |
| `#/gm` | Játékaim |
| `#/gm/new` | útvonaltervező |
| `#/gm/KÓD` | irányítópult |
| `#/board/KÓD` | eredménytábla |
| `#/cert/KÓD/CSAPATID` | oklevél |

| Fájl | Szerep |
|---|---|
| `index.html`, `css/style.css` | váz és megjelenés (világos/sötét téma, nyomtatási stílusok) |
| `js/config.js` | Supabase URL és publishable kulcs; `window.KV_CONFIG` felülírhatja; üresen demó mód |
| `js/api.js` | adatréteg: távoli RPC vagy helyi demó (localStorage `kv-demo-db`, azonos logikával) |
| `js/app.js` | útválasztó, kezdőlap, csatlakozás/PIN, Játékaim |
| `js/play.js`, `js/poi.js`, `js/osm.js` | csapatnézet, közeli helyek, OSM-lekérdezés tartalékkal |
| `js/editor.js` | útvonaltervező, CSV |
| `js/dash.js`, `js/cert.js` | irányítópult, eredménytábla, oklevél |
| `js/catalog.js`, `js/routes.js` | 55 pont, sablonok, kérdések, kategóriák, oklevél-hátterek |
| `js/ui.js`, `js/geo.js` | segédfüggvények, térkép, távolság (haversine) |
| `supabase/schema.sql` | adatbázis és szerverlogika (újrafuttatható) |
| `netlify/functions/generate-quiz.mjs` | AI-kérdésgenerálás |

**Helyben tárolt adatok (localStorage):**

| Kulcs | Tartalom |
|---|---|
| `kv-team` | csapat tokenje, kódja, neve |
| `kv-gm` | játékmester játéklistája kulcsokkal |
| `kv-draft` | útvonal-piszkozat |
| `kv-poi` | közeli helyek beállításai |
| `kv-ai-key` | AI-kulcs |

### 8.2 Adatbázis

| Tábla | Fő mezők |
|---|---|
| `games` | id, code (5 karakter), gm_secret, name, age_group, radius_m, status (draft/running/finished), settings (jsonb: points, cert_title, cert_bg, cert_orient, signer, city, districts, km, template), start_info, finish_info, időbélyegek |
| `stations` | game_id, ord, name, lat, lon, address, clue, story |
| `questions` | id, game_id, station_ord, age_group, theme, text, options (jsonb), correct_idx, hint |
| `teams` | id, game_id, token, name (játékon belül egyedi, kis/nagybetűtől függetlenül), members, age_group, current_ord, q_offset, tries, hint_used, arrived, score, last_lat/lon/acc/ts, finished_at, **pin**, **pin_fails** |
| `events` | game_id, team_id, station_ord, kind (arrive / answer / hint / skip / manual_unlock / finish), question_id, correct, points, lat/lon/acc, server_ts |

**Jogosultság:** minden táblán RLS, az `anon` és `authenticated` szerepkörtől minden jog visszavonva. Csak a felsorolt függvények hívhatók.

### 8.3 Szerverfüggvények (RPC)

| Függvény | Ki hívja | Feladat |
|---|---|---|
| `gm_create_game(p)` | GM | játék, állomások, kérdések létrehozása → kód + kulcs |
| `gm_start`, `gm_finish` | GM | indítás / lezárás (kód + kulcs) |
| `gm_unlock(code, secret, team)` | GM | állomás kézi feloldása |
| `gm_overview(code, secret)` | GM | játék, állomások, kérdések, csapatok PIN-nel, események |
| `gm_set_cert(code, secret, p)` | GM | oklevél-beállítások |
| `team_join(code, name, members, age)` | csapat | csatlakozás → token + PIN |
| `team_recover(code, name, pin)` | csapat | visszalépés PIN-nel |
| `team_state(token)` | csapat | aktuális állapot |
| `team_checkin(token, lat, lon, acc)` | csapat | helyjelentés, feloldás: `távolság ≤ sugár + min(pontosság, 15 m)` |
| `team_hint(token)` | csapat | segítség |
| `team_answer(token, question, idx)` | csapat | válasz → pont, bónuszok, helyes válasz megmutatása |
| `team_skip(token, question)` | csapat | „Nem tudjuk” → 0 pont, helyes válasz, továbblépés |
| `board(code)` | bárki | nyilvános eredménytábla statisztikával |

### 8.4 Telepítés és frissítés

1. **Netlify:** a kicsomagolt `kolodko-vadaszat` mappa feltöltése (Deploys → drag & drop). A Supabase-beállítások a `js/config.js`-ben vannak.
2. **Supabase:** SQL Editor → `supabase/schema.sql` futtatása. Új adatbázis-funkció esetén újra kell futtatni; a meglévő adatok megmaradnak.
3. **AI (opcionális):** Netlify Git/CLI telepítés kell hozzá (a drag & drop nem telepít függvényt), valamint `ANTHROPIC_API_KEY` és opcionálisan `GM_KEY` környezeti változó.

---

## 9. Ismert korlátok és üzemeltetési tudnivalók

| Téma | Tudnivaló | Teendő |
|---|---|---|
| **Supabase Free csomag** | a projekt kb. 7 nap kis forgalom után **automatikusan szünetel**; ilyenkor a játék azt írja: „A játékszerver nem válaszol” | Supabase Dashboard → projekt → **Resume project** (pár perc); játéknap előtt 1–2 nappal nézd meg |
| Overpass API | a nyilvános szerverek gyakran túlterheltek (406/502/504) | a program 4 szervert próbál, majd a Nominatim tartalékra vált; ott kevesebb találat lehet |
| GPS | városban ±5–30 m; metróban/aluljáróban rossz | a feloldás a pontossággal korrigál (max. +15 m); kézi feloldás az irányítópultról |
| Eltűnt szobrok | a miniszobrokat ellopják, áthelyezik | bejárás a játék előtt; a katalógus jelzi a kolodkostatues.hu szerint eltűnteket |
| Játékmester-lista | a Játékaim lista böngészőnként tárolódik | más eszközön: kód + játékmester-kulcs |
| Létrehozott játék | az útvonala utólag nem módosítható | „Másolat szerkesztése” → új játék |
| Kérdések száma | a legtöbb pontnál korosztályonként 1 kérdés | rossz válasz után a következő korosztály kérdése jön; bővíthető kézzel vagy AI-val |

---

## 10. Adatvédelem

- A helyadatot csak a játék ideje alatt, csapatszinten tárolja a rendszer (utolsó hely és eseményenként), személyes azonosító nélkül.
- A csapattagok neve csak akkor kerül tárolásra, ha megadják (az oklevélhez).
- A publishable (anon) kulcs nyilvános lehet, a jogosultságot a szerverfüggvények ellenőrzik. A service_role (secret) kulcs soha nem kerülhet a csomagba.
