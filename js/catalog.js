// Budapesti Kolodko-katalógus: 54 helyszín, kerületenként, automatikus kvízkérdésekkel.
// A nevek és a kerületi besorolás a kolodkostatues.hu/terkep listáját követik.
// Koordináták megbízhatósága (conf):
//   "forras"   – nyilvános forrásban közölt koordináta (Wikimedia Commons, Köztérkép, terepi blog, OSM), néhány méter
//   "becsult"  – cím / leírás alapján becsült, ±30–80 m: bejáráskor be kell mérni
//   "bizonytalan" – a pontos hely nem ismert, csak a kerület / környék
// Kérdésformátum: [koroszt, téma, kérdés, [HELYES, rossz1, rossz2, rossz3], segítség]
import { KOLODKO_STATIONS } from "./routes.js";

export const DISTRICTS = {
  "I": "I. kerület (Budavár–Víziváros–Tabán)",
  "II": "II. kerület (Margit-negyed–Víziváros–Pasarét)",
  "III": "III. kerület (Óbuda)",
  "V": "V. kerület (Belváros–Lipótváros)",
  "VI": "VI. kerület (Terézváros)",
  "VII": "VII. kerület (Erzsébetváros)",
  "VIII": "VIII. kerület (Józsefváros)",
  "IX": "IX. kerület (Ferencváros)",
  "XI": "XI. kerület (Újbuda)",
  "XIII": "XIII. kerület (Margitsziget–Vizafogó)",
  "XIV": "XIV. kerület (Városliget–Zugló)"
};

export const GONE_LABEL = "eltűnt – a kolodkostatues.hu szerint most nincs a helyén";
export const CONF_LABEL = { forras: "Forrásból", becsult: "Becsült – bemérendő", bizonytalan: "Bizonytalan hely – bemérendő" };

const GEN = (district) => [
  ["kid", "szobor", "Milyen anyagból készülnek Kolodko Mihály miniszobrai?", ["Bronzból", "Csokoládéból", "Papírból", "Jégből"], "Fém, idővel patinás lesz."],
  ["teen", "muveszet", "Hogyan nevezik azt, amikor egy szobrot engedély nélkül, titokban helyeznek ki?", ["Gerillaszobrászat", "Kőfaragás", "Freskófestés", "Origami"], "Egy katonai kifejezés van benne."],
  ["adult", "kornyek", `Melyik budapesti kerületben jártok most?`, [`${district}. kerület`, ...["I", "V", "VII", "XI", "XIII"].filter(d => d !== district).slice(0, 3).map(d => `${d}. kerület`)], "Nézzetek egy utcanévtáblát!"]
];

// A 7 részletesen kidolgozott belvárosi állomás (12-12 kérdés) a routes.js-ből jön.
const RICH = Object.fromEntries(KOLODKO_STATIONS.map(s => [s.name, s]));
function rich(id, name, district, extra = {}) {
  const s = RICH[name];
  const q = [];
  for (const [age, list] of Object.entries(s.q)) for (const [theme, text, options, hint] of list) q.push([age, theme, text, options, hint]);
  return { id, name, district, address: s.address, lat: s.lat, lon: s.lon, conf: "forras", clue: s.clue, story: s.story, q, ...extra };
}

const P = (id, name, district, address, lat, lon, conf, src, story, q, extra = {}) =>
  ({ id, name, district, address, lat, lon, conf, src, story, clue: extra.clue || "", q, ...extra });

export const CATALOG = [
  // ---------------- I. kerület ----------------
  P("nincskompot", "„Nincs kompót”", "I", "Várkert rakpart, a Várkert Bazár előtti szakasz, a rakpartfal mélyedésében", 47.49537, 19.04285, "forras", "bakancsban-ket-kereken.blog.hu",
    "Egy orosz katona benéz egy kis kamrába, ahol üres a befőttesüveg: „az oroszok már a spájzban vannak”.",
    [["kid", "szobor", "Mit keres a katona a kis kamrában (spájzban)?", ["Befőttet (kompótot)", "Labdát", "Kardot", "Macskát"], "Üvegben tartják, gyümölcsből készül."],
     ["teen", "kornyek", "Melyik épület előtti rakparton áll a szobor?", ["Várkert Bazár", "Gellért fürdő", "Parlament", "Nemzeti Színház"], "Az egykori Várkert, ma rendezvényhelyszín."],
     ["adult", "tortenelem", "Melyik szólásra utal a szobor?", ["„Az oroszok már a spájzban vannak”", "„Lassan járj, tovább érsz”", "„Egyszer volt Budán kutyavásár”", "„Nem mind arany, ami fénylik”"], "A kamra régi neve: spájz."]],
    { clue: "A felső rakparti sétány kőkorlátjának egyik mélyedésében, az Erzsébet híd és a Lánchíd között." }),
  P("lecso", "Lecsó, a gasztropatkány", "I", "Döbrentei tér, az Erzsébet híd budai hídfője, a járda kőmellvédje tövében", 47.49039, 19.04708, "forras", "bakancsban-ket-kereken.blog.hu; yourcityvisit.com",
    "A L'ecsó – Egy patkány a konyhában című rajzfilm főszereplőjére, Remyre utal, aki szakács szeretne lenni.",
    [["kid", "szobor", "Milyen állat a szobor?", ["Patkány", "Mókus", "Nyúl", "Sün"], "Egy rajzfilmben szakács lett belőle."],
     ["teen", "muveszet", "Melyik rajzfilm főszereplőjére utal a szobor?", ["L'ecsó – Egy patkány a konyhában", "Szilaj", "Szörny Rt.", "Shrek"], "Franciául ratatouille."],
     ["adult", "kornyek", "Melyik híd budai hídfőjénél áll?", ["Erzsébet híd", "Lánchíd", "Szabadság híd", "Margit híd"], "Fehér, karcsú függőhíd."]]),
  P("vuk", "Himbálózó Vuk", "I", "Az Erzsébet híd budai hídfője, a Gellért-hegy sziklafala, a 7-es busz megállója közelében", 47.48914, 19.04678, "forras", "bakancsban-ket-kereken.blog.hu; welovebudapest.com",
    "A kis róka, Vuk egy sziklafalba fúródott bombáról lóg le, fejmagasság felett.",
    [["kid", "szobor", "Milyen állat Vuk?", ["Róka", "Farkas", "Medve", "Nyúl"], "Vörös bundás, okos kis ragadozó."],
     ["teen", "muveszet", "Ki írta a Vuk című regényt?", ["Fekete István", "Molnár Ferenc", "Gárdonyi Géza", "Jókai Mór"], "A Tüskevár szerzője is."],
     ["adult", "szobor", "Mibe kapaszkodva lóg Vuk?", ["Egy sziklába fúródott bombába", "Egy faágba", "Egy kötélbe", "Egy lámpaoszlopba"], "Nézzetek fel a sziklafalra!"]],
    { clue: "Nézzetek fel: a sziklafalban, fejmagasság felett." }),
  rich("nyul", "Kockásfülű nyúl", "I"),
  P("kutyavasar", "„Egyszer volt Budán kutyavásár”", "I", "Batthyány utca 26. – Hattyú utca, a Vízivárosi Klub előtti kis park szegélykövein", 47.50718, 19.03148, "forras", "bakancsban-ket-kereken.blog.hu; welovebudapest.com",
    "Több kis kutyaszobor szóródik szét a park szegélykövein: a szólás szerint a sikert nem lehet kétszer ugyanúgy megismételni.",
    [["kid", "szobor", "Milyen állatok szobrai ezek?", ["Kutyák", "Macskák", "Lovak", "Kacsák"], "Ugatnak."],
     ["teen", "tortenelem", "Fejezd be a szólást: „Egyszer volt Budán…”", ["kutyavásár", "lóvásár", "dinnyeszüret", "farsang"], "Ugatós a vásár."],
     ["adult", "muveszet", "Mit jelent a szólás?", ["Ami egyszer sikerült, nem biztos, hogy újra sikerül", "Budán mindig olcsó a kutya", "A kutyák a legjobb barátaink", "Aki korán kel, aranyat lel"], "A gazdag ember másodszor pórul járt."]]),
  rich("tank", "Szomorú tank", "I"),
  rich("rubik", "Rubik-kocka", "I"),
  P("fokukac", "Főkukac", "I", "Bem rakpart 15., a Halász utcai villamosmegállónál, a rakpartfal kőperemén", 47.50260, 19.03996, "forras", "bakancsban-ket-kereken.blog.hu",
    "Kolodko első budapesti miniszobra (2016): A nagy ho-ho-ho-horgász rajzfilm optimista csalikukaca.",
    [["kid", "szobor", "Milyen állat Főkukac?", ["Kukac", "Hal", "Béka", "Csiga"], "A horgász csalija."],
     ["teen", "muveszet", "Melyik rajzfilmben szerepel Főkukac?", ["A nagy ho-ho-ho-horgász", "Mézga család", "Vízipók-csodapók", "Pom Pom meséi"], "Egy horgász és a hűséges csalija."],
     ["adult", "tortenelem", "Hányadik budapesti miniszobra volt Kolodkónak Főkukac?", ["Az első", "A tizedik", "Az ötödik", "Az utolsó"], "2016-ban jelent meg."]]),
  // ---------------- II. kerület ----------------
  P("mekkelek", "Mekk Elek, az ezermester", "II", "Széll Kálmán tér, a Vérmező utcába vezető lépcső kőkorlátjának tövében", 47.50683, 19.02545, "forras", "bakancsban-ket-kereken.blog.hu",
    "A bábfilm ügyetlen ezermester kecskéje „Moszkva tér” táblát tart: a tér 1951 és 2011 között ezt a nevet viselte.",
    [["kid", "szobor", "Milyen állat Mekk Elek?", ["Kecske", "Bárány", "Kutya", "Ló"], "Mek-mek!"],
     ["teen", "muveszet", "Mi Mekk Elek foglalkozása a mesében?", ["Ezermester", "Szakács", "Postás", "Orvos"], "Mindenhez ért… legalábbis szerinte."],
     ["adult", "tortenelem", "Mi volt a Széll Kálmán tér neve 1951 és 2011 között?", ["Moszkva tér", "Lenin tér", "Marx tér", "Sztálin tér"], "Ez áll a kecske tábláján."]]),
  P("empire", "Empire (II. Erzsébet királynő)", "II", "Millenáris park, II. kerület", 47.51080, 19.02830, "bizonytalan", "–",
    "Kolodko Mihály II. kerületi miniszobra.",
    GEN("II"), { clue: "A pontos helyet a játékmester méri be a bejáráskor." }),
  P("paddington", "Paddington és Mása medvéje", "II", "Medve utca – Vitéz utca sarka, egy fa körüli vasrácson", 47.50907, 19.03582, "forras", "bakancsban-ket-kereken.blog.hu",
    "A Medve utcában két híres mesemedve találkozik: Paddington és a Mása és a medve figurája.",
    [["kid", "szobor", "Milyen állat Paddington?", ["Medve", "Nyúl", "Macska", "Egér"], "Az utca nevében is benne van."],
     ["teen", "kornyek", "Melyik utcában áll a szobor?", ["Medve utca", "Nyúl utca", "Róka utca", "Farkas utca"], "Ugyanaz az állat, mint a szobor."],
     ["adult", "muveszet", "A mese szerint honnan érkezett Paddington Londonba?", ["Peruból", "Kanadából", "Ausztráliából", "Alaszkából"], "Dél-amerikai ország."]]),
  P("dron", "Drón / Svédcsavar", "II", "Bem rakpart, a Margit híd budai hídfőjéhez közeli szakasz", 47.51120, 19.03930, "becsult", "welovebudapest.com (leírás)",
    "2025-ben jelent meg a Bem rakparton; a rajongók drónként azonosították.",
    [["kid", "szobor", "Milyen repülő eszközre hasonlít a szobor?", ["Drónra", "Hőlégballonra", "Rakétára", "Sárkányrepülőre"], "Propellerei vannak, távirányítóval megy."],
     ["teen", "kornyek", "Melyik híd közelében áll?", ["Margit híd", "Erzsébet híd", "Szabadság híd", "Petőfi híd"], "A szigethez is ágazik."],
     ["adult", "kornyek", "Melyik rakparton található?", ["Bem rakpart", "Pesti alsó rakpart", "Belgrád rakpart", "Várkert rakpart"], "Egy lengyel tábornokról nevezték el."]]),
  P("trabant", "Felhúzható Trabant", "II", "A Margit híd budai hídfőjének északi oldala, az alsó rakpartra vezető rámpa tövében, kőmellvéden", 47.514958, 19.039956, "forras", "yourcityvisit.com; bakancsban-ket-kereken.blog.hu",
    "Mészkőből faragott, felhúzható játékautó – a fémszobrok között ritkaság.",
    [["kid", "szobor", "Milyen autót ábrázol a szobor?", ["Trabantot", "Ferrarit", "Tűzoltóautót", "Buszt"], "Kis keleti autó, „Trabi”."],
     ["teen", "szobor", "Miből készült ez a szobor a legtöbb Kolodko-művel ellentétben?", ["Mészkőből", "Bronzból", "Fából", "Műanyagból"], "Kőből faragták."],
     ["adult", "tortenelem", "Melyik országban gyártották a Trabantot?", ["Az NDK-ban", "Csehszlovákiában", "Lengyelországban", "A Szovjetunióban"], "Kelet-Németország."]]),
  P("aranka", "Aranka néni és Béla bácsi", "II", "Kelemen László utca 15., a Pasaréti tér felőli torkolat, egy kővirágon", 47.52347, 18.99302, "forras", "bakancsban-ket-kereken.blog.hu",
    "A pasaréti virágárus házaspár emlékére készült a II. kerület felkérésére.",
    [["kid", "szobor", "Mivel foglalkozott Aranka néni és Béla bácsi?", ["Virágot árultak", "Kenyeret sütöttek", "Cipőt javítottak", "Buszt vezettek"], "Szép és illatos portéka."],
     ["teen", "kornyek", "Melyik téren volt a virágos bódéjuk?", ["Pasaréti téren", "Moszkva téren", "Kossuth téren", "Deák téren"], "A II. kerület egyik csendes tere."],
     ["adult", "muveszet", "Kinek a felkérésére készült a szobor?", ["A II. kerületi önkormányzat", "A Fővárosi Állatkert", "Egy virágbolt-lánc", "A Magyar Posta"], "Nem gerillaakció volt."]]),
  // ---------------- III. kerület ----------------
  P("invino", "In vino veritas II.", "III", "Aquincumi katonai amfiteátrum, Nagyszombat utca – Pacsirtamező utca, az aréna kőperemén", 47.53254, 19.03871, "forras", "bakancsban-ket-kereken.blog.hu",
    "Egy római légiós, aki úgy tűnik, kicsit sokat ivott, és elfogyott a bora.",
    [["kid", "szobor", "Milyen katonát ábrázol a szobor?", ["Rómait", "Lovagot", "Huszárt", "Kalózt"], "Sisak, pajzs, légió."],
     ["teen", "muveszet", "Mit jelent: in vino veritas?", ["Borban az igazság", "Vízben az erő", "Jöttem, láttam, győztem", "Kocka el van vetve"], "Latin mondás a borról."],
     ["adult", "tortenelem", "Melyik ókori római város maradványainál áll?", ["Aquincum", "Savaria", "Sopianae", "Scarbantia"], "Óbudán volt, Pannonia Inferior székhelye."]]),
  // ---------------- V. kerület ----------------
  P("mrbean", "Mr. Bean mackója", "V", "Harmincad utca 6., az egykori brit nagykövetség oldalfalán, szemmagasság felett", 47.49740, 19.05260, "becsult", "welovebudapest.com (cím)",
    "Az épületben 70 évig a brit nagykövetség működött; a mackó a Brexitre is utal.",
    [["kid", "szobor", "Kinek a játékmackója ez?", ["Mr. Beané", "Micimackóé", "Paddingtoné", "Brumié"], "Vicces angol figura, alig beszél."],
     ["teen", "kornyek", "Melyik ország nagykövetsége működött ebben az épületben?", ["Egyesült Királyság", "Franciaország", "Olaszország", "Spanyolország"], "London a fővárosa."],
     ["adult", "tortenelem", "Melyik politikai eseményre utal a szobor?", ["A Brexitre", "A rendszerváltásra", "A NATO-csatlakozásra", "Az euró bevezetésére"], "Britannia kilépett az EU-ból."]],
    { clue: "Nézzetek fel: az egykori nagykövetség oldalfalán, ahol régen a névtábla volt." }),
  P("libido", "Libidó", "V", "Duna-korzó, a Lánchíd pesti hídfője közelében, a vaskerítés oszlopai között", 47.49830, 19.04750, "becsult", "hungaryunlocked.com; thecollector.com (leírás)",
    "Csontot rágó lufikutya, Jeff Koons lufiállatai előtt tisztelegve (2019).",
    [["kid", "szobor", "Mire hasonlít a kutya?", ["Lufiból hajtogatott állatra", "Plüssjátékra", "Kőszoborra", "Robotra"], "Születésnapi bulikon hajtogatják."],
     ["teen", "muveszet", "Melyik művész lufiállataira utal?", ["Jeff Koons", "Andy Warhol", "Banksy", "Picasso"], "Amerikai, tükrös acélszobrai híresek."],
     ["adult", "szobor", "Mit rág a lufikutya?", ["Csontot", "Labdát", "Papucsot", "Kolbászt"], "Klasszikus kutyacsemege."]]),
  P("piszkosfred", "Piszkos Fred, a kapitány", "V", "Széchenyi István tér, a Magyar Tudományos Akadémia épülete mellett", 47.50150, 19.04700, "becsult", "timeout.com (leírás)",
    "Rejtő Jenő ikonikus antihőse 2025 karácsonyán került az Akadémia mellé.",
    [["kid", "szobor", "Mi Piszkos Fred foglalkozása?", ["Hajóskapitány", "Pék", "Tanító", "Orvos"], "Hajót vezet."],
     ["teen", "muveszet", "Melyik író figurája Piszkos Fred?", ["Rejtő Jenő", "Jókai Mór", "Karinthy Frigyes", "Móricz Zsigmond"], "P. Howard álnéven is írt."],
     ["adult", "kornyek", "Melyik intézmény épülete mellett áll?", ["Magyar Tudományos Akadémia", "Magyar Nemzeti Bank", "Országház", "Nemzeti Múzeum"], "Széchenyi István alapította."]]),
  P("pinokkio", "Pinokkió", "V", "Széchenyi István tér", 47.49990, 19.04760, "becsult", "buddypest.com (helyszín)",
    "A hazudós fabáb, akinek megnő az orra.",
    [["kid", "szobor", "Mi történik Pinokkió orrával, ha hazudik?", ["Megnő", "Eltűnik", "Piros lesz", "Kék lesz"], "Egyre hosszabb lesz."],
     ["teen", "szobor", "Miből faragta Dzsepettó Pinokkiót?", ["Fából", "Kőből", "Agyagból", "Viaszból"], "Asztalosmunka."],
     ["adult", "muveszet", "Ki írta a Pinokkió kalandjai című könyvet?", ["Carlo Collodi", "Hans Christian Andersen", "Grimm testvérek", "Lewis Carroll"], "Olasz író."]]),
  P("penzfujo", "Pénzfújó ember", "V", "Szabadság tér, a Magyar Nemzeti Bank és a Hold utca sarkához közel", 47.50290, 19.05170, "becsult", "welovebudapest.com; timeout.com (leírás)",
    "A forint 80. születésnapjára (2026) került a Nemzeti Bank mellé.",
    [["kid", "szobor", "Mi a magyar pénz neve?", ["Forint", "Euró", "Dollár", "Korona"], "Rövidítése: Ft."],
     ["teen", "tortenelem", "Melyik évben vezették be a forintot?", ["1946", "1956", "1920", "1989"], "Röviddel a második világháború után."],
     ["adult", "tortenelem", "Melyik pénznemet váltotta fel a forint?", ["A pengőt", "A koronát", "A tallért", "A krajcárt"], "A világtörténelem legnagyobb inflációja kötődik hozzá."]]),
  rich("kermit", "Kermit, a béka", "V"),
  P("balta", "Kis Balta", "V", "Szabadság tér, a szovjet hősi emlékmű kerítésén, párnán", 47.50506, 19.05000, "forras", "bakancsban-ket-kereken.blog.hu (5 tizedesjegy)",
    "Az Usánka-szobrot 2019-ben baltával leverték; helyére Kolodko egy párnán fekvő kis baltát tett.",
    [["kid", "szobor", "Milyen szerszám fekszik a párnán?", ["Balta", "Kalapács", "Fűrész", "Ásó"], "Fát hasítanak vele."],
     ["teen", "tortenelem", "Mi állt korábban ezen a helyen?", ["Egy usánkát formázó szobor", "Egy virágtartó", "Egy lámpa", "Semmi"], "Füles szőrmesapka volt."],
     ["adult", "kornyek", "Melyik emlékmű kerítésén található?", ["A szovjet hősi emlékmű", "Reagan-szobor", "Nagy Imre-szobor", "Millenniumi emlékmű"], "Obeliszk vörös csillaggal."]]),
  rich("holdjaro", "Holdjáró", "V"),
  rich("usanka", "Usánkás béka", "V"),
  P("mokus", "Halott mókus", "V", "Falk Miksa utca – Szent István körút, a Columbo-szobor mögött, egy szemetes mellett", 47.51262, 19.04885, "forras", "runcity.org (Columbo-szobor); leírások",
    "Krétával körberajzolt mókus, kezében pisztollyal – a szomszédos Columbo nyomozó szobra „vizsgálja” az esetet.",
    [["kid", "szobor", "Milyen állat fekszik a földön?", ["Mókus", "Egér", "Nyúl", "Sündisznó"], "Diót gyűjt."],
     ["teen", "kornyek", "Melyik tévés nyomozó szobra áll mellette?", ["Columbo", "Sherlock Holmes", "Poirot", "Derrick"], "Gyűrött ballonkabátot hord."],
     ["adult", "kornyek", "Melyik színészre utal az utca és a Columbo-szobor kapcsolata?", ["Peter Falk", "Tony Curtis", "Lugosi Béla", "Bud Spencer"], "Az utca neve is Falk."]]),
  P("targoncas", "Targoncás", "V", "Szabadság tér, egy szobor talapzatánál", 47.50420, 19.05060, "becsult", "welovebudapest.com (leírás)",
    "Egy targoncás próbálja megemelni a Szabadság téri szobor talapzatát (2026).",
    [["kid", "szobor", "Milyen járművel dolgozik a figura?", ["Targoncával", "Biciklivel", "Rollerrel", "Traktorral"], "Raktárakban emel vele."],
     ["teen", "szobor", "Mit próbál megemelni a targoncás?", ["Egy szobor talapzatát", "Egy autót", "Egy fát", "Egy padot"], "Nézzetek a nagy szobor aljára!"],
     ["adult", "kornyek", "Melyik téren található?", ["Szabadság tér", "Kossuth tér", "Deák tér", "Vörösmarty tér"], "A Nemzeti Bank és az amerikai nagykövetség tere."]]),
  rich("ferenc", "Ferenc József", "V", { note: "A V. és IX. kerület határán, a Szabadság hídon" }),
  P("lisa", "Lisa Simpson mint Jeanne d'Arc", "V", "Eredetileg Jászai Mari tér; ma: Fővám tér 13., a villamosmegálló korlátjánál", 47.48477, 19.05910, "forras", "bakancsban-ket-kereken.blog.hu; yourcityvisit.com",
    "Lisa Simpson Jeanne d'Arc-ként egy oszlophoz kötözve – a meg nem értett okosság szimbóluma.",
    [["kid", "szobor", "Melyik rajzfilmcsalád tagja Lisa?", ["Simpson család", "Mézga család", "Flintstone család", "Addams család"], "Sárga bőrűek."],
     ["teen", "tortenelem", "Melyik történelmi szentként ábrázolja a szobor?", ["Jeanne d'Arc", "Szent Erzsébet", "Szent Margit", "Szent Ilona"], "Az orléans-i szűz."],
     ["adult", "kornyek", "Melyik egyetem épülete van a közelében?", ["Corvinus Egyetem", "ELTE", "Műegyetem", "Semmelweis Egyetem"], "Az egykori Fővámház."]],
    { historical: true, note: "Történeti pont: eredeti helyéről (Jászai Mari tér) áthelyezve" }),
  P("susu", "Süsü, a sárkány", "V", "Szabadság tér, a Magyar Televízió egykori székháza (Tőzsdepalota) mellett", 47.50470, 19.04960, "becsult", "welovebudapest.com (leírás)",
    "Süsü és megformálója, Bodrogi Gyula a régi tévészékház oldalánál.",
    [["kid", "szobor", "Hány feje van Süsünek?", ["Egy", "Kettő", "Három", "Hét"], "Ezért is különleges sárkány."],
     ["teen", "muveszet", "Ki játszotta Süsüt a bábfilmben?", ["Bodrogi Gyula", "Latinovits Zoltán", "Sinkovits Imre", "Kern András"], "Később ő lett a szobor párja is."],
     ["adult", "kornyek", "Melyik intézmény egykori székháza mellé került?", ["Magyar Televízió", "Magyar Rádió", "Nemzeti Bank", "Tőzsde"], "Innen sugározták a mesét is."]],
    { historical: true, note: "Történeti pont: jelenléte bizonytalan, ellenőrizendő" }),
  // ---------------- VI. kerület ----------------
  P("skala", "Skála Kópé / Wind of change", "VI", "Nyugati tér, a volt Skála Metró épülete előtt, egy virágágyás mellett (VI./XIII. határ)", 47.50970, 19.05560, "becsult", "welovebudapest.com (leírás)",
    "Az 1980-as évek Skála áruházának reklámfigurája, akinek „a szíve a vásárlóké” – ezért kívül dobog.",
    [["kid", "szobor", "Hol dobog a Kópé szíve?", ["A testén kívül", "A zsebében", "A fején", "Sehol"], "Jól látható, piros."],
     ["teen", "tortenelem", "Melyik áruház reklámfigurája volt Kópé?", ["Skála", "Corvin", "Centrum", "Fehérház"], "Az épület régi neve is ez."],
     ["adult", "tortenelem", "Melyik évtized reklámjaiban szerepelt?", ["1980-as évek", "1950-es évek", "2000-es évek", "1920-as évek"], "Az első magyar animációs reklám korszaka."]]),
  P("atomfelho", "Atomfelhő", "VI", "Bajza utca 35.", 47.50910, 19.07360, "becsult", "kolodkostatues.hu (cím)",
    "Gombafelhő alakú miniszobor a Bajza utcában.",
    [["kid", "szobor", "Mire hasonlít a szobor formája?", ["Gombára", "Fára", "Virágra", "Fagyira"], "Erdőben is nő ilyen alakú."],
     ["teen", "tortenelem", "Melyik ország nagykövetsége található a Bajza utca 35. alatt?", ["Oroszország", "Japán", "Kanada", "Brazília"], "Moszkva a fővárosa."],
     ["adult", "tortenelem", "Milyen veszélyre utal az atomfelhő?", ["Nukleáris háborúra", "Árvízre", "Földrengésre", "Szárazságra"], "Hirosima óta ismert jelkép."]]),
  // ---------------- VII. kerület ----------------
  P("herzl", "Herzl Tivadar", "VII", "Dohány utca 2., a zsinagóga előtti kerékpártároló közelében", 47.49595, 19.06025, "becsult", "streetartcities.com; leírások",
    "Herzl kerékpárral – egy régi fénykép nyomán, szülőháza helyén, a zsinagóga mellett.",
    [["kid", "szobor", "Milyen jármű áll Herzl mellett?", ["Kerékpár", "Roller", "Autó", "Ló"], "Két kereke van."],
     ["teen", "kornyek", "Melyik épület előtt áll?", ["Dohány utcai zsinagóga", "Szent István-bazilika", "Operaház", "Keleti pályaudvar"], "Európa legnagyobb zsinagógája."],
     ["adult", "tortenelem", "Minek a megalapítójaként ismert Herzl Tivadar?", ["A modern cionizmusnak", "A Magyar Tudományos Akadémiának", "Az olimpiai mozgalomnak", "A Vöröskeresztnek"], "Zsidó állam gondolata."]]),
  P("houdini", "Harry Houdini II.", "VII", "Király utca 11., a K11 kulturális központ", 47.498956, 19.058015, "forras", "kirandulastervezo.hu",
    "A világhírű szabadulóművész láncokban és lakatokkal – Budapesten született 1874-ben.",
    [["kid", "szobor", "Mivel van megkötözve Houdini?", ["Láncokkal", "Szalaggal", "Kötéllel", "Ragtapasszal"], "Fémből vannak, lakat zárja."],
     ["teen", "muveszet", "Mi volt Houdini mestersége?", ["Szabadulóművész", "Pék", "Festő", "Zeneszerző"], "Bármiből kiszabadult."],
     ["adult", "tortenelem", "Melyik városban született Harry Houdini?", ["Budapesten", "New Yorkban", "Bécsben", "Prágában"], "1874-ben, Weisz Erik néven."]]),
  P("seress", "Seress Rezső", "VII", "Akácfa utca 38., a Kispipa étterem homlokzata", 47.49920, 19.06560, "becsult", "Wikimedia Commons (cím)",
    "A Szomorú vasárnap szerzője a zongoránál, egykori törzshelye, a Kispipa előtt.",
    [["kid", "szobor", "Milyen hangszeren játszik?", ["Zongorán", "Gitáron", "Hegedűn", "Dobon"], "Fekete-fehér billentyűk."],
     ["teen", "muveszet", "Melyik világhírű dalt írta Seress Rezső?", ["Szomorú vasárnap", "Kék Duna keringő", "Csárdás", "Boci, boci tarka"], "Angolul: Gloomy Sunday."],
     ["adult", "kornyek", "Melyik étterem előtt áll a szobor?", ["Kispipa", "Gundel", "New York", "Rézkakas"], "Kis dohányzóeszköz a neve."]]),
  P("buvar", "Búvár és a kulcs", "VII", "Dohány utca – Osvát utca sarka, egy tűzcsap formájú talapzaton", 47.49830, 19.06900, "becsult", "welovebudapest.com (leírás)",
    "A legenda szerint Molnár Ferenc a New York kávéház kulcsát a Dunába dobta, hogy soha ne zárjon be; a búvár visszahozta.",
    [["kid", "szobor", "Mit tart a búvár a kezében?", ["Kulcsot", "Halat", "Kincsesládát", "Csillagot"], "Ajtót nyit vele."],
     ["teen", "kornyek", "Melyik kávéház kulcsáról szól a legenda?", ["New York", "Gerbeaud", "Centrál", "Hadik"], "Egy amerikai nagyvárosról kapta a nevét."],
     ["adult", "muveszet", "Ki dobta a legenda szerint a Dunába a kulcsot?", ["Molnár Ferenc", "Ady Endre", "Karinthy Frigyes", "Krúdy Gyula"], "A Pál utcai fiúk szerzője."]]),
  P("karatos", "A tizennégy karátos autó", "VII", "Hevesi Sándor tér, a Magyar Színház mellett, egy virágládán", 47.503475, 19.072763, "forras", "yourcityvisit.com",
    "Rejtő Jenő regényére utal; néhány helyen valódi aranyozás díszíti.",
    [["kid", "szobor", "Milyen fémmel díszítették az autót?", ["Arannyal", "Vassal", "Rézzel", "Ólommal"], "A legdrágább, sárga fém."],
     ["teen", "muveszet", "Melyik író regényének a címe A tizennégy karátos autó?", ["Rejtő Jenő", "Jókai Mór", "Mikszáth Kálmán", "Gárdonyi Géza"], "P. Howard."],
     ["adult", "kornyek", "Melyik színház mellett áll?", ["Magyar Színház", "Vígszínház", "Nemzeti Színház", "Operaház"], "Hevesi Sándor téri teátrum."]]),
  P("szenes", "Szenes Hanna", "VII", "Erzsébetváros", 47.50554, 19.07177, "forras", "bakancsban-ket-kereken.blog.hu",
    "A második világháborús hősnő ejtőernyővel ugrott le Jugoszláviában, hogy segítse a nácikkal szembeni ellenállást.",
    [["kid", "szobor", "Mivel ugrott ki Szenes Hanna a repülőből?", ["Ejtőernyővel", "Sárkányrepülővel", "Lufival", "Esernyővel"], "Lassan ereszkedik."],
     ["teen", "tortenelem", "Melyik háborúban harcolt?", ["A második világháborúban", "Az első világháborúban", "A krími háborúban", "1848–49-ben"], "1939–1945."],
     ["adult", "tortenelem", "Melyik ország területére ugrott le?", ["Jugoszlávia", "Lengyelország", "Görögország", "Ausztria"], "Délszláv állam volt."]]),
  P("garfield", "Garfield", "VII", "Dembinszky utca 2., az Állatorvostudományi Egyetem hátsó kerítésén", 47.504375, 19.076053, "forras", "yourcityvisit.com",
    "A lusta macska 45. születésnapjára (2023) került az állatorvosi egyetem kerítésére.",
    [["kid", "szobor", "Milyen állat Garfield?", ["Macska", "Kutya", "Egér", "Róka"], "Narancssárga csíkos."],
     ["teen", "muveszet", "Melyik ételt szereti Garfield a legjobban?", ["Lasagnét", "Spenótot", "Halat", "Répát"], "Olasz rakott tészta."],
     ["adult", "kornyek", "Melyik egyetem kerítésén található?", ["Állatorvostudományi Egyetem", "Műegyetem", "Corvinus", "ELTE"], "Itt tanulnak a leendő állatdokik."]]),
  P("noe", "Noé bárkája", "VII", "Bethlen Gábor tér, az Állatorvostudományi Egyetem mellett", 47.5035898, 19.0789125, "forras", "OpenStreetMap",
    "A bárka kis lyukán benézve szivárványszínűek az ablakok: az özönvíz végét jelzik.",
    [["kid", "szobor", "Ki építette a bárkát?", ["Noé", "Mózes", "Dávid", "Ádám"], "Minden állatból kettőt vitt magával."],
     ["teen", "szobor", "Milyen jelenséget idéznek a színes ablakok?", ["Szivárványt", "Villámot", "Napfogyatkozást", "Sarki fényt"], "Eső után jelenik meg."],
     ["adult", "kornyek", "Melyik egyetem mellett áll?", ["Állatorvostudományi Egyetem", "Semmelweis Egyetem", "Testnevelési Egyetem", "Zeneakadémia"], "Állatokkal foglalkozik."]]),
  P("micimacko", "Micimackó", "VII", "Damjanich utca 27.", 47.507691, 19.078645, "forras", "yourcityvisit.com",
    "Karinthy Frigyes születésnapjára került ki – „Csacsi öreg medvém”.",
    [["kid", "szobor", "Milyen állat Micimackó?", ["Medve", "Malac", "Tigris", "Szamár"], "Imádja a mézet."],
     ["teen", "muveszet", "Ki fordította le magyarra a Micimackót?", ["Karinthy Frigyes", "Kosztolányi Dezső", "Arany János", "Weöres Sándor"], "Az Így írtok ti szerzője."],
     ["adult", "muveszet", "Kinek a becenevéből kapta a nevét Micimackó?", ["Karinthy Emíliáé („Mici”)", "Karinthy Frigyesé", "A. A. Milne lányáé", "Egy kiadói szerkesztőé"], "A fordító testvére segített."]]),
  P("rothmiksa", "Róth Miksa", "VII", "Nefelejcs utca, a Róth Miksa Emlékház környéke", 47.50345, 19.08114, "forras", "kolodkostatues.hu/terkep",
    "A világhírű üvegfestő és mozaikművész emlékére; műhelye és otthona ma emlékház.",
    [["kid", "szobor", "Milyen anyagból készít képeket egy mozaikművész?", ["Apró színes darabkákból", "Hóból", "Homokból", "Fonalból"], "Kirakósra hasonlít."],
     ["teen", "muveszet", "Mi volt Róth Miksa mestersége?", ["Üvegfestő és mozaikművész", "Szobrász", "Zeneszerző", "Építész"], "Ablakok és csillogó falképek."],
     ["adult", "muveszet", "Melyik híres budapesti épület üvegablakai fűződnek Róth Miksa nevéhez?", ["Az Országház", "A Keleti pályaudvar", "A Nyugati pályaudvar", "A Vígszínház"], "A Duna-parton áll, Steindl Imre tervezte."]]),
  // ---------------- VIII. kerület ----------------
  P("szurikata", "Szurikáta", "VIII", "Bókay János utca, a gyermekklinika közelében (a Semmelweis Klinikák metrómegálló mellett)", 47.48700, 19.08230, "becsult", "welovebudapest.com; retro.co.za (leírás)",
    "A beteg gyerekek napjait szépítő kis őrszem a gyermekklinika közelében.",
    [["kid", "szobor", "Hogyan figyel a szurikáta?", ["Két lábon állva", "Fejjel lefelé lógva", "A vízben úszva", "Fán ülve"], "Mint egy kis őrszem."],
     ["teen", "tortenelem", "Melyik földrészen élnek szurikáták a természetben?", ["Afrikában", "Ausztráliában", "Európában", "Dél-Amerikában"], "Kalahári."],
     ["adult", "kornyek", "Milyen intézmény közelében áll?", ["Gyermekklinika", "Állatkert", "Pályaudvar", "Színház"], "Beteg gyerekeket gyógyítanak itt."]]),
  P("delorean", "Előre a múltba / DeLorean Trabant", "VIII", "Keleti pályaudvar környéke", 47.50020, 19.08300, "becsult", "welovebudapest.com; dailynewshungary.com (leírás)",
    "Kisautó, melynek mozgó tetejét bárki lenyithatja – a „Vissza a jövőbe” címére játszik rá.",
    [["kid", "kornyek", "Melyik pályaudvarnál áll?", ["Keleti", "Nyugati", "Déli", "Kelenföldi"], "Ahol a nap felkel."],
     ["teen", "muveszet", "Melyik filmre utal a szobor címe?", ["Vissza a jövőbe", "Csillagok háborúja", "Jurassic Park", "Mátrix"], "Időutazás egy sportautóval."],
     ["adult", "muveszet", "Milyen márkájú autó volt az időgép a filmben?", ["DeLorean", "Ferrari", "Porsche", "Lamborghini"], "Szárnyas ajtók, rozsdamentes acél."]]),
  // ---------------- IX. kerület ----------------
  P("magyarsarga", "Magyar Sárga (Simpson-figura)", "V", "Jászai Mari tér környéke", 47.48720, 19.05900, "becsult", "welovebudapest.com (leírás)",
    "Egy olyan közlekedési eszköznek állít emléket, amely kb. 100 éve tűnt el Budapestről.",
    [["kid", "kornyek", "Melyik híd közelében áll?", ["Szabadság híd", "Margit híd", "Árpád híd", "Megyeri híd"], "Zöld színű, turulmadarak vannak rajta."],
     ["teen", "tortenelem", "Minek állít emléket a szobor?", ["Egy régi közlekedési eszköznek", "Egy hajónak", "Egy írónak", "Egy állatnak"], "Utasokat szállított."],
     ["adult", "tortenelem", "Körülbelül mennyi ideje tűnt el Budapestről ez a közlekedési eszköz?", ["100 éve", "10 éve", "500 éve", "50 éve"], "Egy évszázad."]]),
  P("fules", "Füles (fejhallgató) a Müpánál", "IX", "Müpa, a főlépcső korlátjának alsó végén, a fémcsőhöz rögzítve", 47.47003, 19.07190, "forras", "bakancsban-ket-kereken.blog.hu",
    "Egy fejhallgató a zene palotájánál.",
    [["kid", "szobor", "Mit ábrázol a szobor?", ["Fejhallgatót", "Szemüveget", "Kalapot", "Mobiltelefont"], "Zenét hallgatunk vele."],
     ["teen", "kornyek", "Melyik kulturális intézmény mellett áll?", ["Müpa", "Operaház", "Vigadó", "Zeneakadémia"], "Művészetek Palotája."],
     ["adult", "szobor", "Mihez rögzítették a szobrot?", ["A lépcső korlátjához", "Egy fához", "Egy padhoz", "Egy lámpához"], "Fogódzkodni szoktunk benne."]]),
  // ---------------- XI. kerület ----------------
  P("yoda", "Yoda mester", "XI", "Szent Gellért tér, az M4 metró mozgólépcsőinél (felső szint)", 47.483426, 19.053980, "forras", "yourcityvisit.com; bakancsban-ket-kereken.blog.hu",
    "A zöld Jedi-mester a 4-es metró állomásán, a Műegyetem közelében. Föld alatt a GPS gyenge lehet.",
    [["kid", "szobor", "Milyen színű Yoda?", ["Zöld", "Kék", "Piros", "Sárga"], "Mint a béka."],
     ["teen", "muveszet", "Melyik filmsorozat szereplője Yoda?", ["Csillagok háborúja", "Harry Potter", "A Gyűrűk Ura", "Star Trek"], "Jedik és fénykardok."],
     ["adult", "kornyek", "Melyik metróvonal állomásán van?", ["M4", "M1", "M2", "M3"], "A legújabb, zöld vonal."]],
    { clue: "A metró föld alatt: a feloldáshoz álljatok a lejárat tetején, vagy kérjétek a játékmestert." }),
  P("hanti", "Lábnyom / Hanti vadász", "XI", "A Rákóczi híd budai hídfője közelében, egy nagyobb kő tetején", 47.46950, 19.06080, "becsult", "welovebudapest.com; timeout.com (leírás)",
    "Egy hanti vadász a vállán elejtett szarvassal – a hantik távoli nyelvrokonaink.",
    [["kid", "szobor", "Mit cipel a vadász a vállán?", ["Szarvast", "Halat", "Fát", "Hátizsákot"], "Agancsa van."],
     ["teen", "tortenelem", "Melyik népcsoportba tartoznak a hantik?", ["Obi-ugor", "Germán", "Szláv", "Török"], "Rokonaink az Ob folyó mentén."],
     ["adult", "tortenelem", "Mit jelent a „hanti” szó a nyelvükön?", ["Ember", "Vadász", "Folyó", "Erdő"], "Sok nép így nevezi magát."]]),
  P("leofred", "Leó és Fred", "XI", "Kopaszi-gát, egy betonfalon", 47.46450, 19.06300, "becsult", "welovebudapest.com (leírás)",
    "Egy oroszlán és idomárja – retró magyar rajzfilmhősök.",
    [["kid", "szobor", "Milyen állat Leó?", ["Oroszlán", "Tigris", "Medve", "Elefánt"], "Az állatok királya."],
     ["teen", "muveszet", "Mi Fred foglalkozása a mesében?", ["Idomár", "Orvos", "Szakács", "Rendőr"], "Cirkuszban dolgozik az állattal."],
     ["adult", "kornyek", "Melyik szabadidőparkban áll a szobor?", ["Kopaszi-gát", "Margitsziget", "Városliget", "Népliget"], "Egykori ipari terület, ma kikötő és park."]]),
  // ---------------- XIII. kerület ----------------
  P("buddhapsi2", "Buddhapsi II.", "XIII", "Margit híd", 47.51450, 19.04720, "becsult", "kolodkostatues.hu (helyszín)",
    "A név a Budapest és a Buddha szavak összevonása.",
    [["kid", "kornyek", "Melyik híd közelében található?", ["Margit híd", "Lánchíd", "Erzsébet híd", "Petőfi híd"], "Középen a szigetre is ágazik."],
     ["teen", "muveszet", "Milyen két szó rejlik a szobor nevében?", ["Buddha és Budapest", "Buda és Pest", "Bud és Spencer", "Bús és Hapsi"], "Egy keleti vallásalapító és a főváros."],
     ["adult", "kornyek", "Melyik sziget kapcsolódik a Margit hídhoz?", ["Margitsziget", "Csepel-sziget", "Óbudai-sziget", "Szentendrei-sziget"], "Árpád-házi királylányról kapta nevét."]]),
  P("uzenet", "„Üzenet” hadihajó", "XIII", "Duna-part, a gyepből kiálló kőujj tetején", 47.52700, 19.05200, "bizonytalan", "444.hu (leírás)",
    "Fehér kőujj hegyén egyensúlyozó bronz hadihajó Putyinnal – a Kígyó-sziget védőinek üzenetére utal (2022).",
    [["kid", "szobor", "Mi áll a kőujj hegyén?", ["Egy hadihajó", "Egy madár", "Egy autó", "Egy virág"], "A vízen jár."],
     ["teen", "szobor", "Miből faragták a nagy ujjat?", ["Kőből", "Fából", "Jégből", "Üvegből"], "Fehér, kemény anyag."],
     ["adult", "tortenelem", "Melyik sziget védőinek üzenetére utal a szobor?", ["Kígyó-sziget", "Krím", "Csepel-sziget", "Szicília"], "Fekete-tengeri kis sziget, 2022."]],
    { clue: "A pontos helyet a játékmester méri be a bejáráskor." }),
  P("buddhapsi1", "BuddHapsi I.", "XIII", "Margitsziget, a Monspart Sarolta futókör mellett", 47.51800, 19.04550, "becsult", "kolodkostatues.hu (helyszín)",
    "A Buddhapsi-szobrok első darabja a margitszigeti futókörnél.",
    [["kid", "kornyek", "Melyik szigeten volt a szobor?", ["Margitszigeten", "Csepel-szigeten", "Hajógyári-szigeten", "Népszigeten"], "A Margit hídról is elérhető."],
     ["teen", "kornyek", "Kiről nevezték el a margitszigeti futókört?", ["Monspart Sarolta", "Egerszegi Krisztina", "Puskás Ferenc", "Papp László"], "Tájfutó világbajnoknő."],
     ["adult", "kornyek", "Körülbelül milyen hosszú a margitszigeti futókör?", ["5,3 km", "1 km", "10 km", "21 km"], "Kicsit több mint öt kilométer."]],
    { historical: true, note: "Történeti pont: jelenléte ellenőrizendő" }),
  // ---------------- XIV. kerület ----------------
  P("dracula", "Lugosi Béla mint Dracula", "XIV", "Városliget, Vajdahunyad vára, Kós Károly sétány 1.", 47.51520, 19.08260, "becsult", "kolodkostatues.hu (cím)",
    "A Vajdahunyad vára Drakula grófra és a filmen őt játszó Lugosi Bélára emlékezik.",
    [["kid", "szobor", "Milyen lény Drakula?", ["Vámpír", "Szellem", "Sárkány", "Boszorkány"], "Fokhagymától fél."],
     ["teen", "muveszet", "Melyik magyar színész játszotta Drakulát 1931-ben?", ["Lugosi Béla", "Kabos Gyula", "Jávor Pál", "Tony Curtis"], "Lugosról származott."],
     ["adult", "kornyek", "Melyik épületnél található?", ["Vajdahunyad vára", "Széchenyi fürdő", "Műcsarnok", "Néprajzi Múzeum"], "Erdélyi vár másolata a Városligetben."]]),
  P("piszoar", "Piszoár / R. Mutt 1917", "XIV", "Városliget, a Vajdahunyad vára árkát körülvevő falon (Winston Churchill sétány)", 47.51510, 19.08150, "becsult", "budapestflow.com; xpatloop.com (leírás)",
    "Marcel Duchamp híres, 1917-es Forrás című műve (egy aláírt piszoár) előtti tisztelgés.",
    [["kid", "szobor", "Milyen tárgyat ábrázol a szobor?", ["Piszoárt", "Kancsót", "Vázát", "Kalapot"], "Fürdőszobai tárgy."],
     ["teen", "muveszet", "Melyik művész alkotására utal?", ["Marcel Duchamp", "Salvador Dalí", "Frida Kahlo", "Claude Monet"], "Francia, a „ready-made” atyja."],
     ["adult", "muveszet", "Milyen aláírás szerepel a szobron?", ["R. Mutt 1917", "M. D. 1917", "J. Koons 1990", "A. W. 1962"], "Az eredeti mű álnéven készült."]]),
  P("zsigmondy", "Zsigmondy Vilmos", "XIV", "Széchenyi fürdő, a főbejárat közelében", 47.51870, 19.08250, "becsult", "welovebudapest.com (leírás)",
    "A bányamérnök fúrta a városligeti artézi kutat, amely a Széchenyi fürdőt ma is ellátja.",
    [["kid", "kornyek", "Melyik fürdő mellett áll?", ["Széchenyi fürdő", "Gellért fürdő", "Rudas fürdő", "Lukács fürdő"], "Sárga épület a Városligetben."],
     ["teen", "tortenelem", "Mit fúrt Zsigmondy Vilmos a Városligetben?", ["Artézi kutat", "Metróalagutat", "Olajkutat", "Bányaaknát"], "Meleg víz tört fel belőle."],
     ["adult", "tortenelem", "Mi volt Zsigmondy Vilmos foglalkozása?", ["Bányamérnök", "Építész", "Orvos", "Festő"], "A föld mélyével foglalkozott."]]),
  P("bubo", "Gyógyuló nyúl és Dr. Bubó", "XIV", "Bethesda utca 12., a Bethesda Gyermekkórház közelében", 47.51230, 19.09450, "becsult", "kolodkostatues.hu (cím)",
    "A mesebeli bagolydoktor és egy gyógyuló nyuszi a gyermekkórház mellett.",
    [["kid", "szobor", "Milyen állat Dr. Bubó?", ["Bagoly", "Holló", "Gólya", "Sas"], "Éjjel huhog."],
     ["teen", "muveszet", "Mi Dr. Bubó foglalkozása a mesében?", ["Orvos", "Tanár", "Rendőr", "Szakács"], "Gyógyítja az erdő lakóit."],
     ["adult", "kornyek", "Melyik kórház mellett áll?", ["Bethesda Gyermekkórház", "Szent János Kórház", "Honvédkórház", "Péterfy Kórház"], "Az utca is ugyanezt a nevet viseli."]])
];


// ---- Koordináták a kolodkostatues.hu/terkep interaktív térképéről (2026-11-15) ----
// [szélesség, hosszúság, eltűnt?] – „eltűnt”: az oldal szerint a szobor jelenleg nincs a helyén.
const SITE = {
  mrbean: [47.49749, 19.05147], libido: [47.4973026, 19.0474179], piszkosfred: [47.5001854, 19.045869], pinokkio: [47.50084, 19.04615],
  targoncas: [47.50319, 19.0506, 1], houdini: [47.49893, 19.05804], nincskompot: [47.4953764, 19.0428844], penzfujo: [47.50341, 19.05247],
  susu: [47.50366, 19.04969, 1], kermit: [47.50386, 19.05022], herzl: [47.4958, 19.05942], usanka: [47.50927, 19.04532, 1],
  balta: [47.50508, 19.04998], nyul: [47.497571, 19.0387709], lecso: [47.4904623, 19.0470156], holdjaro: [47.50585, 19.05218],
  fokukac: [47.50263, 19.03996], vuk: [47.48915, 19.04688, 1], rubik: [47.50476, 19.03967], tank: [47.50538, 19.03958],
  seress: [47.4998269, 19.0658947], ferenc: [47.48628, 19.05576], skala: [47.50988, 19.05623], buvar: [47.498994, 19.0707656],
  lisa: [47.48476, 19.0591], yoda: [47.48347, 19.0539], mokus: [47.51263, 19.04893], paddington: [47.50907, 19.03589],
  magyarsarga: [47.51298, 19.04778, 1], kutyavasar: [47.5072082, 19.0315324], dron: [47.51207, 19.03953, 1], karatos: [47.50372, 19.07253],
  szenes: [47.50554, 19.07176], buddhapsi2: [47.51442, 19.04327], buddhapsi1: [47.51566, 19.04422, 1], trabant: [47.51496, 19.03995, 1],
  garfield: [47.50438, 19.07608], mekkelek: [47.50682, 19.02545], atomfelho: [47.51222, 19.07112, 1], noe: [47.50374, 19.07904],
  delorean: [47.50013, 19.08146, 1], micimacko: [47.50762, 19.07873], empire: [47.5118373, 19.0237566, 1], szurikata: [47.48417, 19.0786],
  zsigmondy: [47.51743, 19.08262], dracula: [47.5147, 19.08242, 1], piszoar: [47.51654, 19.08202, 1], hanti: [47.46977, 19.0639],
  fules: [47.47005, 19.07188], bubo: [47.51745, 19.08758], leofred: [47.4654642, 19.062775], invino: [47.53261, 19.03868],
  uzenet: [47.53623, 19.0579], aranka: [47.52344, 18.99302], rothmiksa: [47.50345, 19.08114]
};
for (const p of CATALOG) {
  const v = SITE[p.id]; if (!v) continue;
  p.lat = v[0]; p.lon = v[1]; p.conf = "forras"; p.src = "kolodkostatues.hu/terkep"; if (v[2]) p.gone = true;
}

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map(p => [p.id, p]));

// Egy katalóguspont állomássá alakítása (kérdésekkel)
export function catalogToStation(p) {
  return {
    name: p.name, lat: p.lat, lon: p.lon, address: p.address, clue: p.clue || "", story: p.story || "",
    catalogId: p.id, conf: p.conf, gone: !!p.gone,
    questions: p.q.map(([age_group, theme, text, options, hint]) => ({ age_group, theme, text, options: [...options], correct_idx: 0, hint }))
  };
}

// ---------------- Sablonok (előre generált kérdésekkel) ----------------
const S = (name, lat, lon, address) => ({ name, lat, lon, address });
// Csak olyan szobrok, amelyek a kolodkostatues.hu szerint most is a helyükön vannak.
export const TEMPLATES = [
  { id: "belvaros", name: "Belváros – a Duna két partja", desc: "A klasszikus útvonal: Szabadság tér, Parlament környéke, budai rakpart, Vár, Szabadság híd.",
    city: "Budapest", districts: ["V", "I"],
    start: S("Szent István-bazilika", 47.5009, 19.0539, "Szent István tér, V. kerület"),
    finish: S("Fővám tér, Nagy Vásárcsarnok", 47.4870, 19.0588, "Vámház körút 1–3."),
    ids: ["kermit", "balta", "holdjaro", "tank", "rubik", "nyul", "ferenc"] },
  { id: "v10", name: "Lipótváros és Belváros – 10 szobor", desc: "Gyalog a Falk Miksa utcától a Nyugatin és a Szabadság téren át a Vörösmarty térig.",
    city: "Budapest", districts: ["V", "VI"],
    start: S("Jászai Mari tér", 47.5130, 19.0490, "Jászai Mari tér, V. kerület"),
    finish: S("Vörösmarty tér", 47.4964, 19.0505, "Vörösmarty tér, V. kerület"),
    ids: ["mokus", "skala", "holdjaro", "penzfujo", "kermit", "balta", "piszkosfred", "pinokkio", "libido", "mrbean"] },
  { id: "buda", name: "Budai rakpart és a Vár", desc: "Széll Kálmán tértől a Margit hídon és a Bem rakparton át a Döbrentei térig.",
    city: "Budapest", districts: ["I", "II", "XIII"],
    start: S("Széll Kálmán tér", 47.5075, 19.0256, "Széll Kálmán tér, II. kerület"),
    finish: S("Döbrentei tér", 47.4910, 19.0455, "Döbrentei tér, I. kerület"),
    ids: ["mekkelek", "kutyavasar", "paddington", "buddhapsi2", "tank", "rubik", "fokukac", "nyul", "nincskompot", "lecso"] },
  { id: "erzsebetvaros", name: "Erzsébetváros (VII.)", desc: "Zsinagógától a Keletiig: Herzl, Houdini, Seress, Búvár, Róth Miksa és társaik.",
    city: "Budapest", districts: ["VII"],
    start: S("Astoria", 47.4940, 19.0605, "Astoria, V./VII. kerület határa"),
    finish: S("Keleti pályaudvar", 47.5003, 19.0838, "Baross tér, VIII. kerület"),
    ids: ["herzl", "houdini", "seress", "buvar", "karatos", "szenes", "garfield", "micimacko", "noe", "rothmiksa"] },
  { id: "varosliget", name: "Városliget és Erzsébetváros", desc: "Széchenyi fürdő és Dr. Bubó után vissza a VII. kerületbe, a Keletiig.",
    city: "Budapest", districts: ["XIV", "VII"],
    start: S("Hősök tere", 47.5149, 19.0778, "Hősök tere, XIV. kerület"),
    finish: S("Keleti pályaudvar", 47.5003, 19.0838, "Baross tér, VIII. kerület"),
    ids: ["zsigmondy", "bubo", "micimacko", "garfield", "szenes", "karatos", "noe", "rothmiksa"] },
  { id: "gellert", name: "Gellért-hegy és Ferencváros", desc: "Döbrentei tértől a Szabadság hídon át a Müpáig és a Kopaszi-gátig.",
    city: "Budapest", districts: ["I", "XI", "V", "IX"],
    start: S("Döbrentei tér", 47.4910, 19.0455, "Döbrentei tér, I. kerület"),
    finish: S("Kopaszi-gát", 47.4640, 19.0640, "Kopaszi-gát, XI. kerület"),
    ids: ["nincskompot", "lecso", "yoda", "ferenc", "lisa", "fules", "hanti", "leofred"] }
];

export const CITIES = {
  Budapest: { lat: 47.4979, lon: 19.0402, zoom: 13, catalog: true }
};
