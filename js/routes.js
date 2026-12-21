// Előre elkészített útvonalak és kérdésbank.
// Kérdésformátum: [téma, kérdés, [HELYES, rossz1, rossz2, rossz3], segítség]
// A helyes válasz itt mindig az első; játék létrehozásakor a rendszer összekeveri.
// FIGYELEM: a koordináták becsültek (±20–40 m). Esemény előtt mérjétek be őket a
// játékmester felületen a "Jelenlegi helyem" gombbal, a szobor mellett állva.

export const AGES = { kid: "Gyerek (8–12)", teen: "Tini (13–17)", adult: "Felnőtt" };
export const THEMES = { szobor: "Szobor", kornyek: "Környék", tortenelem: "Történelem", muveszet: "Művészet" };

export const KOLODKO_STATIONS = [
  {
    name: "Kermit, a béka", lat: 47.503833, lon: 19.050175,
    address: "Szabadság tér, kb. a 10-es szám vonalában, V. kerület",
    clue: "A miniszobrok 10–20 cm-esek. Nézzétek a tér padjait, korlátait, lábazatait, inkább alacsonyan.",
    story: "Kolodko Mihály szobrai titokban, engedély nélkül kerülnek ki a városba: ezt hívják gerillaszobrászatnak.",
    q: {
      kid: [
        ["szobor", "Milyen állat Kermit?", ["Béka", "Teknős", "Gyík", "Hal"], "Brekeg, és szeret a vízparton ülni."],
        ["kornyek", "Melyik nagy bank székháza áll ezen a téren?", ["Magyar Nemzeti Bank", "Malacpersely Bank", "Csokibank", "Mesebank"], "Ez a bank felel a forintért."],
        ["tortenelem", "Hogy hívják a teret, ahol most álltok?", ["Szabadság tér", "Kossuth tér", "Deák tér", "Hősök tere"], "Angolul freedom."],
        ["muveszet", "Melyik bábműsorból ismerjük Kermitet?", ["Muppet Show", "Mézga család", "Süsü, a sárkány", "Vuk"], "Miss Röfi is ott szerepel."]
      ],
      teen: [
        ["szobor", "Melyik híres bábcsapat tagja Kermit?", ["A Muppetok", "A Hupikék törpikék", "A Teletubbyk", "A Pokémonok"], "Miss Röfi, Fozzie medve és a többiek."],
        ["kornyek", "Melyik ország nagykövetsége található a Szabadság téren?", ["Amerikai Egyesült Államok", "Franciaország", "Japán", "Brazília"], "Csillagos-sávos zászló."],
        ["tortenelem", "Melyik ország háborús emlékműve áll obeliszkként a tér közepén?", ["Szovjetunió", "Németország", "Lengyelország", "Olaszország"], "Vörös csillag van rajta."],
        ["muveszet", "Ki alkotta meg Kermit figuráját?", ["Jim Henson", "Walt Disney", "Steven Spielberg", "Tim Burton"], "A Muppetok atyja, keresztneve Jim."]
      ],
      adult: [
        ["szobor", "Kolodko miniszobrai jellemzően milyen anyagból készülnek?", ["Bronzból", "Márványból", "Gipszből", "Fából"], "Fémöntvény, idővel patinásodik."],
        ["kornyek", "Ki tervezte a Szabadság téri Tőzsdepalotát és a vele szemközti Nemzeti Bank épületét?", ["Alpár Ignác", "Lechner Ödön", "Ybl Miklós", "Steindl Imre"], "Ő tervezte a Vajdahunyad várát is."],
        ["tortenelem", "Melyik amerikai elnök szobra áll 2011 óta a Szabadság téren?", ["Ronald Reagan", "John F. Kennedy", "George Washington", "Abraham Lincoln"], "Korábban színész volt."],
        ["muveszet", "Mit jelent a gerillaszobrászat, amivel Kolodkót jellemzik?", ["Engedély nélkül, titokban kihelyezett köztéri szobrokat", "Katonai témájú emlékműveket", "Dzsungelben készült faragásokat", "Csak éjjel látható fényszobrokat"], "Egyik nap még nincs ott, másnap már igen."]
      ]
    }
  },
  {
    name: "Holdjáró", lat: 47.505839, lon: 19.052156,
    address: "Hold utca 12., a Batthyány-örökmécses közelében",
    clue: "Hold alakú utcai oszlopot keressetek, a szobor annak a tetején áll.",
    story: "A holdjáró Pavlics Ferenc magyar születésű mérnök előtt tiszteleg, aki az Apollo-program holdjáróinak fejlesztésében dolgozott.",
    q: {
      kid: [
        ["szobor", "Milyen járművet ábrázol a szobor?", ["Holdjárót", "Tengeralattjárót", "Traktort", "Rollert"], "Nézzétek az utca nevét!"],
        ["kornyek", "Mi a neve az utcának, ahol álltok?", ["Hold utca", "Nap utca", "Csillag utca", "Bolygó utca"], "Éjjel világít az égen."],
        ["tortenelem", "Hogy hívják azt a ruhát, amiben az űrhajósok a Holdon sétálnak?", ["Szkafander", "Búvárruha", "Esőkabát", "Frakk"], "Sisak is tartozik hozzá."],
        ["muveszet", "Mire állította a szobrász a kis holdjárót?", ["Egy hold alakú oszlopra", "Egy kőoroszlánra", "Egy padra", "Egy szökőkútra"], "Pont olyan alakú, mint az utca névadója."]
      ],
      teen: [
        ["szobor", "Melyik magyar mérnök munkájára emlékeztet a holdjáró?", ["Pavlics Ferenc", "Puskás Tivadar", "Kandó Kálmán", "Bánki Donát"], "Keresztneve Ferenc."],
        ["kornyek", "Milyen piac működik a Hold utcában?", ["Belvárosi vásárcsarnok", "Nagy Vásárcsarnok", "Bolhapiac", "Halpiac a Duna-parton"], "Egy kisebb, régi csarnok, ma étkezőkkel."],
        ["tortenelem", "Melyik amerikai űrprogram űrhajósai vezettek holdjárót a Holdon?", ["Apollo", "Szojuz", "Gemini", "Vosztok"], "Görög isten neve."],
        ["muveszet", "Honnan származik Kolodko Mihály, a szobor alkotója?", ["Kárpátaljáról", "Erdélyből", "Felvidékről", "Burgenlandból"], "Ungvár a szülővárosa."]
      ],
      adult: [
        ["szobor", "A holdjáró melyik magyar születésű mérnök előtt tiszteleg?", ["Pavlics Ferenc", "Kármán Tódor", "Galamb József", "Jendrassik György"], "Az Apollo-program holdjáróin dolgozott."],
        ["kornyek", "Ki tervezte a Hold utcai Postatakarékpénztár szecessziós épületét?", ["Lechner Ödön", "Alpár Ignác", "Hauszmann Alajos", "Ybl Miklós"], "Az Iparművészeti Múzeumot is ő tervezte."],
        ["tortenelem", "Melyik évben használtak először holdjárót a Holdon?", ["1971", "1969", "1965", "1983"], "Két évvel az első holdralépés után."],
        ["muveszet", "Milyen díszítőmotívumok utalnak a takarékosságra a Postatakarékpénztár tetején?", ["Méhek és méhkaptárak", "Hangyabolyok", "Mókusok és diók", "Malacperselyek"], "Szorgalmas, gyűjtögető rovarok."]
      ]
    }
  },
  {
    name: "Usánkás béka", lat: 47.509253, lon: 19.045328,
    address: "Id. Antall József rakpart lépcsője, az Országháztól kissé északra",
    clue: "A rakpart kőlépcsőin üldögél. Fentről, a járdáról nehéz észrevenni; a gyalogátkelőhelyet jelző tábla jó tájékozódási pont.",
    story: "Kolodko korábbi usánkáját a Szabadság téren levették és a Dunába dobták. A béka azt mutatja, hogy az usánka békalábakon visszamászott a folyóból.",
    q: {
      kid: [
        ["szobor", "Milyen állatot ábrázol a szobor?", ["Békát", "Kacsát", "Halat", "Rákot"], "Brekeg."],
        ["kornyek", "Melyik folyó partján álltok?", ["Duna", "Tisza", "Rába", "Balaton"], "A leghosszabb folyónk, Budát és Pestet választja el."],
        ["tortenelem", "Mi az az usánka?", ["Füles szőrmesapka", "Csizma", "Kesztyű", "Sál"], "Télen a fejen hordják, a fülét is védi."],
        ["muveszet", "Honnan mászott elő a béka a szobor története szerint?", ["A Dunából", "Egy kútból", "Egy csatornából", "Egy erdőből"], "Nézzetek a víz felé."]
      ],
      teen: [
        ["szobor", "Mi van a béka fején?", ["Usánka", "Korona", "Baseballsapka", "Sisak"], "Orosz eredetű füles sapka."],
        ["kornyek", "Melyik nemzeti ereklyét őrzik 2000 óta az Országház kupolacsarnokában?", ["A Szent Koronát", "A Szent Jobbot", "Az aranybullát", "A Kossuth-címert"], "A koronázási jelvények egyike."],
        ["tortenelem", "Mire emlékeztet a közeli Cipők a Duna-parton emlékmű?", ["A nyilasok által 1944–45-ben a Dunába lőtt áldozatokra", "Az 1838-as árvízre", "A budapesti cipőgyárakra", "Az olimpiai úszókra"], "Holokauszt-emlékmű."],
        ["muveszet", "Mi történt Kolodko korábbi, a Szabadság térre kitett usánkájával?", ["Levették és a Dunába dobták", "Múzeumba került", "Elárverezték", "Elolvadt a napon"], "Ezért mászik ki most a folyóból."]
      ],
      adult: [
        ["szobor", "Mit üzen a szobor a legenda szerint?", ["A Dunába dobott usánka békalábakon visszamászott", "A Duna-parti békák védelmét", "Egy orosz meséből idéz", "Egy halászlé-receptet"], "Gondoljatok a korábbi usánka sorsára."],
        ["kornyek", "Mióta őrzik a Szent Koronát az Országházban?", ["2000 óta", "1990 óta", "1956 óta", "1867 óta"], "Az ezredforduló napján vitték át."],
        ["tortenelem", "Kik alkották a Cipők a Duna-parton emlékművet?", ["Can Togay és Pauer Gyula", "Kolodko Mihály és Rubik Ernő", "Varga Imre és Makovecz Imre", "Kő Pál és Melocco Miklós"], "Filmrendező és szobrász közös műve, 2005."],
        ["muveszet", "Mit helyezett el Kolodko a levert usánka helyén a szovjet emlékmű mögött?", ["Egy párnán fekvő apró baltát", "Egy virágcsokrot", "Egy kis zászlót", "Egy üres talapzatot"], "Az usánkát ezzel verték le."]
      ]
    }
  },
  {
    name: "Szomorú tank", lat: 47.505333, lon: 19.039586,
    address: "Bem rakpart 27., I. kerület (budai oldal)",
    clue: "A budai Bem rakparton, a Batthyány téri villamosmegálló közelében, a Kossuth-híd emlékköve mellett. A tenyérnyi tank a túlparti Országház felé néz. Átkelés: M2 Kossuth tér → Batthyány tér (1 megálló) vagy gyalog a Margit hídon.",
    story: "A tank az 1956-os forradalomra emlékeztet. Lekonyuló ágyúcsöve a forradalom leverését, végét jelképezi.",
    q: {
      kid: [
        ["szobor", "Merre lóg a kis tank ágyúcsöve?", ["Lefelé", "Felfelé", "Oldalra", "Nincs csöve"], "Szomorú tankról van szó."],
        ["kornyek", "Hogy hívják a hatalmas, kupolás épületet, ahol a parlament ülésezik?", ["Országház", "Operaház", "Nemzeti Múzeum", "Vigadó"], "Az ország háza."],
        ["tortenelem", "Mire emlékezünk minden év október 23-án?", ["Az 1956-os forradalomra", "Karácsonyra", "Húsvétra", "Anyák napjára"], "Nemzeti ünnep ősszel."],
        ["muveszet", "Mekkora nagyjából a kis tank?", ["Tenyérnyi", "Akkora, mint egy autó", "Mint egy ház", "Mint egy busz"], "Miniszobor."]
      ],
      teen: [
        ["szobor", "Melyik eseményre emlékeztet a szomorú tank?", ["Az 1956-os forradalomra", "Az 1848-as forradalomra", "A rendszerváltásra", "Az első világháborúra"], "Október 23."],
        ["kornyek", "Ki tervezte az Országházat?", ["Steindl Imre", "Ybl Miklós", "Lechner Ödön", "Hauszmann Alajos"], "Keresztneve Imre."],
        ["tortenelem", "Mi történt 1956. október 25-én a Kossuth téren?", ["Sortüzet nyitottak a tüntetőkre", "Királyt koronáztak", "Átadták az Országházat", "Rockkoncertet tartottak"], "Tragikus nap, véres csütörtöknek is nevezik."],
        ["muveszet", "Mit jelképez a lefelé lógó ágyúcső?", ["A forradalom leverését, végét", "A győzelmet", "Egy ünnepi díszlövést", "Egy műszaki hibát"], "Hogy érez a tank?"]
      ],
      adult: [
        ["szobor", "Melyik épület felé fordul a szomorú tank?", ["Az Országház felé", "A Bazilika felé", "A Nemzeti Bank felé", "A Duna felé"], "A törvényhozás épülete."],
        ["kornyek", "Melyik egykori híd emlékköve mellett áll a tank?", ["Kossuth híd", "Lánchíd", "Margit híd", "Erzsébet híd"], "Ideiglenes híd volt 1946 és 1960 között, a Parlament előtt."],
        ["tortenelem", "Melyik napon dördült el a Kossuth téri sortűz 1956-ban?", ["Október 25.", "Október 23.", "November 4.", "Október 6."], "Két nappal a forradalom kitörése után."],
        ["muveszet", "Melyik városban született Kolodko Mihály 1978-ban?", ["Ungváron", "Munkácson", "Lvivben", "Beregszászon"], "Kárpátalja megyeszékhelye."]
      ]
    }
  },
  {
    name: "Rubik-kocka", lat: 47.504777, lon: 19.039626,
    address: "Sztehlo Gábor rakpart lépcsője, a Vám utcával szemben",
    clue: "A tanktól kb. 60 méterre délre, a rakpartra levezető lépcső falában, egy kis fülkében. A túlparton az Országház látszik.",
    story: "A bűvös kockát Rubik Ernő találta fel 1974-ben. Kolodko kockája a budai parton áll, háttérben a Parlamenttel.",
    q: {
      kid: [
        ["szobor", "Hány színe van egy klasszikus Rubik-kockának?", ["6", "4", "8", "3"], "Ahány oldala van egy kockának."],
        ["kornyek", "Melyik hatalmas épületet látjátok a folyó túlpartján?", ["Az Országházat", "A Budai Várat", "Az Operaházat", "A Bazilikát"], "Kupolája és sok tornya van."],
        ["tortenelem", "Melyik országból származik a Rubik-kocka?", ["Magyarországról", "Japánból", "Amerikából", "Németországból"], "Egy budapesti feltaláló műve."],
        ["muveszet", "Hány kis négyzet van a Rubik-kocka egy oldalán?", ["9", "4", "16", "6"], "Három sor, három oszlop."]
      ],
      teen: [
        ["szobor", "Ki találta fel a bűvös kockát?", ["Rubik Ernő", "Neumann János", "Szent-Györgyi Albert", "Bíró László"], "A kocka viseli a nevét."],
        ["kornyek", "Kiről kapta nevét a Batthyány tér?", ["Batthyány Lajosról, az első felelős miniszterelnökről", "Egy budai polgármesterről", "Egy honfoglaló vezérről", "Egy szentről"], "1848-ban lett kormányfő."],
        ["tortenelem", "Melyik évben találta fel Rubik Ernő a kockát?", ["1974", "1956", "1989", "1999"], "A hetvenes évek közepén."],
        ["muveszet", "Mi volt a Rubik-kocka eredeti magyar neve?", ["Bűvös kocka", "Csoda kocka", "Színes kocka", "Okos kocka"], "Bűvészkedni kell vele."]
      ],
      adult: [
        ["szobor", "Mire szánta Rubik Ernő eredetileg a kockát?", ["Oktatási eszköznek a térlátás fejlesztésére", "Kaszinójátéknak", "Katonai rejtjelezőnek", "Reklámajándéknak"], "Akkor egyetemi oktató volt."],
        ["kornyek", "Milyen stílusú a Batthyány téri Szent Anna-templom?", ["Barokk", "Gótikus", "Román", "Szecessziós"], "18. századi, ívelt, gazdag díszítésű."],
        ["tortenelem", "Mikor végezték ki Batthyány Lajost?", ["1849. október 6.", "1848. március 15.", "1867. június 8.", "1956. október 23."], "Az aradi vértanúk napján, Pesten."],
        ["muveszet", "Melyik intézményben tanított Rubik Ernő, amikor a kockát megalkotta?", ["Iparművészeti Főiskola", "Műegyetem", "Képzőművészeti Főiskola", "ELTE"], "Ma Moholy-Nagy Művészeti Egyetem."]
      ]
    }
  },
  {
    name: "Kockásfülű nyúl", lat: 47.497583, lon: 19.038767,
    address: "Szent György tér, a Budavári Sikló felső állomása mellett",
    clue: "Fent a Várban, a Sikló felső állomásánál. A nyúl távcsővel néz le a városra. Felfelé: Sikló, lépcső vagy 16-os busz a Clark Ádám térről.",
    story: "A Kockásfülű nyúl magyar rajzfilmsorozat hőse. Kolodko szobra innen, a Sikló tetejéről távcsővel nézi a várost.",
    q: {
      kid: [
        ["szobor", "Milyen mintás a nyúl füle?", ["Kockás", "Csíkos", "Pöttyös", "Virágos"], "Benne van a nevében."],
        ["muveszet", "Mit tart a nyúl a szeméhez?", ["Távcsövet", "Szemüveget", "Répát", "Fényképezőgépet"], "Ezzel messzire lehet látni."],
        ["kornyek", "Mi visz fel a Clark Ádám térről a Várba, ide a nyúlhoz?", ["A Sikló", "A metró", "A hajó", "A libegő"], "Ferde pályán döcögő kis kocsi."],
        ["tortenelem", "Milyen legendás madár szobra áll a Vár peremén, a Sikló közelében?", ["Turul", "Sas", "Holló", "Gólya"], "A magyarok mondabeli madara."]
      ],
      teen: [
        ["szobor", "Honnan ismerős a Kockásfülű nyúl?", ["Magyar rajzfilmsorozatból", "Japán animéből", "Videojátékból", "Amerikai képregényből"], "Régi esti mese a tévében."],
        ["kornyek", "Melyik épület a köztársasági elnök hivatala a Sikló felső állomása mellett?", ["Sándor-palota", "Karmelita kolostor", "Budavári Palota", "Mátyás-templom"], "Egy grófi család nevét viseli."],
        ["tortenelem", "Mikor indult el a Budavári Sikló?", ["1870-ben", "1896-ban", "1920-ban", "1986-ban"], "Még Budapest egyesítése előtt."],
        ["muveszet", "Milyen stílusú a Budavári Palota mai főépülete?", ["Neobarokk", "Gótikus", "Bauhaus", "Szecessziós"], "Egy régi stílus 19. századi újrafogalmazása."]
      ],
      adult: [
        ["szobor", "Mit csinál a kockásfülű nyúl a Sikló tetején?", ["Távcsővel nézi a várost", "Répát eszik", "Integet a hajóknak", "Alszik"], "Kilátópont."],
        ["kornyek", "Mit jelöl a Clark Ádám téri kőszobor?", ["A hazai úthálózat 0 kilométerét", "A Duna vízszintjét", "Budapest földrajzi közepét", "A Lánchíd tervezőjének sírját"], "Innen mérik a távolságokat az országutakon."],
        ["tortenelem", "Ki kezdeményezte a Budavári Sikló megépítését?", ["Széchenyi Ödön", "Széchenyi István", "Kossuth Lajos", "Andrássy Gyula"], "A legnagyobb magyar fia."],
        ["muveszet", "Ki irányította a Budavári Palota 1890–1912 közötti bővítésének befejezését?", ["Hauszmann Alajos", "Steindl Imre", "Lechner Ödön", "Pollack Mihály"], "Ybl Miklós halála után vette át a munkát."]
      ]
    }
  },
  {
    name: "Ferenc József", lat: 47.486482, lon: 19.056189,
    address: "Szabadság híd, északi járda, a pesti oldali pillér mellett",
    clue: "A híd északi járdáján, a pesti oldalhoz közelebbi pillér melletti kis kiöblösödésben: a függőágy két lakattal van a korláthoz rögzítve. Lefelé a Várból: 19-es vagy 41-es villamos a Szent Gellért térig, vagy séta a Tabánon át.",
    story: "A Szabadság hidat 1896-ban, a millennium évében Ferenc József hídként adták át. A legenda szerint a császár maga verte be az utolsó, ezüst szegecset.",
    q: {
      kid: [
        ["szobor", "Kit ábrázol a szobor?", ["Ferenc József királyt", "Mátyás királyt", "Szent Istvánt", "Kossuth Lajost"], "Bajusza és szakálla van, a híd régen az ő nevét viselte."],
        ["kornyek", "Melyik hegy magasodik a híd budai vége fölött?", ["Gellért-hegy", "János-hegy", "Kékes", "Sas-hegy"], "Egy szent püspökről kapta a nevét."],
        ["tortenelem", "Milyen madarak ülnek a híd oszlopainak tetején?", ["Turulmadarak", "Galambok", "Sasok", "Pelikánok"], "Mondabeli magyar madár."],
        ["muveszet", "Milyen színűre festették a Szabadság hidat?", ["Zöldre", "Pirosra", "Kékre", "Sárgára"], "Mint a fű."]
      ],
      teen: [
        ["szobor", "Mi volt a Szabadság híd eredeti neve?", ["Ferenc József híd", "Erzsébet híd", "Lánchíd", "Fővám híd"], "A szobor is róla szól."],
        ["kornyek", "Melyik épület áll a híd pesti hídfőjénél, színes cseréptetővel?", ["Nagy Vásárcsarnok", "Nemzeti Múzeum", "Vigadó", "Keleti pályaudvar"], "Itt lehet paprikát és lángost venni."],
        ["tortenelem", "Melyik évfordulóra adták át a hidat 1896-ban?", ["A honfoglalás ezredik évfordulójára", "Az 1848-as forradalom 50. évfordulójára", "Budapest egyesítésére", "A kiegyezés 100. évfordulójára"], "Millennium."],
        ["muveszet", "Milyen mitikus madár ül a híd kapuinak tetején?", ["Turul", "Főnix", "Griff", "Sárkány"], "Árpád-házi monda madara."]
      ],
      adult: [
        ["szobor", "A legenda szerint mit vert be Ferenc József a hídba az átadáskor?", ["Az utolsó, ezüst szegecset", "Egy aranypénzt", "Egy emléktáblát", "Az első csavart"], "Kis fémelem, de nem vas."],
        ["kornyek", "Ki tervezte a Nagy Vásárcsarnokot?", ["Pecz Samu", "Ybl Miklós", "Alpár Ignác", "Hauszmann Alajos"], "A Fasori evangélikus templomot is ő tervezte."],
        ["tortenelem", "Melyik szent püspököt taszították le a legenda szerint a Gellért-hegyről?", ["Szent Gellértet", "Szent Adalbertet", "Szent Mórt", "Szent Asztrikot"], "Imre herceg nevelője volt."],
        ["muveszet", "Melyik manufaktúra díszítő tetőcserepei borítják a Nagy Vásárcsarnokot?", ["Zsolnay", "Herendi", "Hollóházi", "Ajkai"], "Pécsi porcelán- és kerámiagyár."]
      ]
    }
  }
];

function expandQuestions(stations) {
  const out = [];
  stations.forEach((s, i) => {
    for (const [age, list] of Object.entries(s.q)) {
      for (const [theme, text, options, hint] of list) {
        out.push({ station_ord: i + 1, age_group: age, theme, text, options: [...options], correct_idx: 0, hint });
      }
    }
  });
  return out;
}

export const ROUTES = [
  {
    id: "kolodko-belvaros",
    name: "Kolodko-vadászat – Belváros",
    category: "kolodko",
    start: { name: "Szent István-bazilika", lat: 47.5009, lon: 19.0539, address: "Szent István tér, V. kerület" },
    finish: { name: "Fővám tér, Nagy Vásárcsarnok", lat: 47.4870, lon: 19.0588, address: "Vámház körút 1–3." },
    stations: KOLODKO_STATIONS.map(({ q, ...s }) => s),
    questions: expandQuestions(KOLODKO_STATIONS)
  }
];

export const CATEGORIES = {
  kolodko: { label: "Kolodko-miniszobrok", query: 'nwr["artist_name"~"Kolodko",i]' },
  szobor: { label: "Köztéri szobrok", query: 'nwr["tourism"="artwork"]["artwork_type"~"statue|sculpture"]' },
  emlekmu: { label: "Emlékművek", query: 'nwr["historic"~"memorial|monument"]' },
  muzeum: { label: "Múzeumok", query: 'nwr["tourism"="museum"]' },
  etterem: { label: "Éttermek, kávézók", query: 'nwr["amenity"~"restaurant|cafe"]' },
  kocsma: { label: "Kocsmák (18+)", query: 'nwr["amenity"~"pub|bar"]' },
  szinhaz: { label: "Színházak", query: 'nwr["amenity"="theatre"]' },
  park: { label: "Parkok, kilátók", query: 'nwr["leisure"="park"]' }
};

// Oklevél hátterek. "img" nélküli = a beépített klasszikus keret. orient: "l" fekvő, "p" álló A4.
export const CERT_BGS = {
  klasszikus: { label: "Klasszikus", orient: "l" },
  pergamen: { label: "Pergamen", img: "img/cert/pergamen.jpg", orient: "l" },
  tekercs: { label: "Virágos tekercs (álló)", img: "img/cert/tekercs.jpg", orient: "p" },
  bankjegy: { label: "Bankjegy", img: "img/cert/bankjegy.svg", orient: "l" },
  lanchid: { label: "Lánchíd", img: "img/cert/lanchid.svg", orient: "l" },
  artdeco: { label: "Art deco éjkék", img: "img/cert/artdeco.svg", orient: "l" },
  patina: { label: "Patina", img: "img/cert/patina.svg", orient: "l" }
};
