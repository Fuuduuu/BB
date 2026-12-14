# 07 · Teekaart

Iga verstapost lõpeb töötava ja paigaldatava äpiga. Järgmist verstaposti ei alustata enne, kui eelmise „valmis kui“ tingimused on päris äpis läbi proovitud ja kasutuskatse on tehtud ([03 § 12](03-arhitektuur.md#kohustuslikud-invariandid)). Iga verstaposti jaoks tehakse enne ehitust eraldi detailne teostusplaan (`docs/plans/Mx-*.md`, ülesanded koos testidega). Mitme kuu kõigi funktsioonide koodi ja teste ette ei kirjutata.

Järjekord ([ADR-004](adr/ADR-004-kaks-vaadet-ja-uhendused.md)):

| Verstapost | Kasutaja saab |
|---|---|
| M0 | projekti ja ühe komponendi, tagasivõtmise, sulgemise ja taasavamise |
| M1 | foto, komponendid fotol ja esimese mõõtmise |
| M2 | ühendused, võrgud ja muudetava skeemi (neli osa: M2.1–M2.4) |
| M3 | mõõtmise täisvoo ja remondi |
| M4 | ekspordi, impordi, automaatpaigutuse abilise ja v1.0 väljalaske (kolm osa: M4.1–M4.3) |

Kasutamise järjekord (foto → komponendid → skeem → mõõtmine → rajad) ei pea olema sama mis arendamise järjekord: parandaja saab mõõta juba M1-s ja kahe vaate koostöö kontrollitakse M2-s.

## Rollid

Kasutaja otsus 2026-11-07: **Codex ehitab, Claude on arhitekt.**

| Roll | Teeb | Ei tee |
|---|---|---|
| **Arhitekt** (Claude) | hoiab arhitektuuri ja andmemudelit (ADR-id, 03–05) ning dokumentide kooskõla; kirjutab enne iga verstaposti teostusplaani (`docs/plans/Mx-*.md`: ülesanded, failid, liidesed, invariandid, kontrollid, vastuvõtt); vaatab ehitaja iga muudatuse enne commiti üle (kihipiirid, invariandid, testid, plaanist kõrvalekalded) ja annab otsuse **„sobib“** või **„vajab parandust“** koos põhjustega | ei kirjuta rakenduse koodi, kui kasutaja seda eraldi ei palu |
| **Ehitaja** (Codex) | teeb plaani järgi koodi ja testid väikeste terviklike sammudena; jooksutab kontrollid (`pnpm check`, `cargo test`, Tauri suitsutest); kirjutab üleandmise: mis tehtud, millised kontrollid päriselt läbisid, mis jäi pooleli | ei muuda arhitektuuri, andmemudelit ega lepingut omal käel; kõrvalekalle või avastatud probleem tuleb arhitektile ettepanekuna |
| **Kasutaja** | kinnitab ADR-id ja verstapostid, teeb visuaalse vastuvõtu ja kasutuskatse, annab loa commitiks ja pushiks | — |

Töö käik: arhitekti plaan → arhitekti [ülesandekaart](tasks/README.md) → ehitaja samm → ehitaja kontrollid ja üleandmine → arhitekti ülevaatus → parandused → kasutaja loal commit. Kaks AI-d ei kirjuta samal ajal samu faile.

## M0 · Vundament ja esimene komponent

**Olek: valmis ja avaldatud** versioonina `v0.1.0` (2026-11-09). Tõendid: [M0 kaardid](tasks/README.md), CI ja kasutaja suitsukontroll ([STATUS](STATUS.md)).

**Eeltingimused arendusmasinas** (kõik olemas, kontrollitud 2026-11-07; täpsed versioonid on failis `docs/STATUS.md`):
- Node.js LTS ja Corepack koos pnpm-iga;
- Rust (`rustup`, stable, MSVC host) koos `rustfmt`-i ja `clippy`-ga;
- Windowsi C++ Build Tools 2022 ja Windows SDK;
- WebView2 runtime;
- Tauri CLI 2; keskkonnakontroll `pnpm tauri info` läbis.

**Sisu:**
- pnpm monorepo, Vite, React, TS strict, Tauri 2;
- paketid `domain`, `contracts`, `engine`, `client`, `ui`, `adapters` ja sõltuvusreeglid ([03 § 2](03-arhitektuur.md#2-kihid));
- sünkroonne dokumendimootor koos käskude, invariantide kontrolli, tagasivõtmise ja omandikontrolliga (kehtib ka väljalaskes);
- sügavalt külmutatud hetktõmmis koos `sessionId`-ga;
- `ProjectService` ja `SaveCoordinator`: ajastus ja maksimaalne ooteaeg, `base_rev` võrdlus, vaade eraldi, sulgemise voog;
- SQLite projekti fail koos eksklusiivse lukuga, üks äpi eksemplar ja `.pcbk` failiseos;
- täis- ja dokumendikoopiad koos taastamisega, kahetasemeline `ErrorBoundary` ja diagnostika eksport;
- avaleht ja uue plaadi dialoog, disainisüsteemi põhikomponendid, i18n, GitHub Actions CI.

M0 ehitab **ühe päris mooduli**, `components`, läbi kõigi kolme osa: komponent ilma fotota (tähis, tüüp, märgistus, väärtus, jalad), nimetamine, tagasi/uuesti. Näidismoodulit ega teiste moodulite tühje kaustu ei tehta.

**Valmis kui:**
- [x] `pnpm check` on roheline (tsc, eslint, dependency-cruiser, failipikkus, Vitest, Playwright, cargo test).
- [x] CI kukub, kui `features/*/ui` impordib `engine`-it; mootori testid jooksevad Node'is ilma DOM-ita.
- [x] Uus plaat → lisa komponent → nimeta → `Ctrl+Z` / `Ctrl+Y` → sulge → ava viimastest: komponent, nimi ja vaade on alles. Sama UI töötab nii `apps/web` kui ka `apps/desktop` all; erinev on ainult salvestuse adapter.
- [x] Fail `.pcbk` avaneb ka pärast äpi jõuga sulgemist (kirjutamise ajal tapetud protsess).
- [x] Kui projekti fail muutub kirjutuskaitstuks või ketas saab täis, tuleb punane riba. Akna sulgemine ei kaota muudatusi ilma „Sulge salvestamata“ kinnituseta ja „Salvesta mujale…“ loob koopia, kus on samad andmed ([03 § 9](03-arhitektuur.md#salvestuse-vastutaja-savecoordinator-moodul-project)).
- [x] Sama faili teine avamine toob ette olemasoleva akna. Teise protsessi poolt lukustatud fail annab teate „Fail on avatud mujal“ ega riku midagi (kaks päris protsessi).
- [x] `project_save` ei kirjuta, kui failis pole oodatud `base_rev` (`cargo test`). Vana `sessionId`-ga vastus ja sündmus jäetakse kõrvale (mootori test).
- [x] Käsk, mis muudab välja väljaspool oma `owns` ja `alsoWrites` loendit või rikub invarianti, lükatakse tagasi ka väljalaske ehituses. Dokument, ajalugu ja salvestusjärjekord jäävad muutmata.
- [x] Tagasivõtmine suurendab `rev`-i ja salvestus kirjutab taastatud sisu.
- [x] Ainult vaate muutus (M0-s paneelide laius ja avatus ning vahekaart; suum ja kihid lisanduvad lõuendiga M1-s) säilib sulgemisel ilma ühegi dokumendikäsuta. Pidev töö ei lükka salvestamist edasi kauem kui 10 s.
- [x] Täisvarukoopia tekib enne migratsiooni (testmigratsiooniga). Taastamine avalehelt uude faili on läbi proovitud.
- [x] CI ehitab `.msi` paigaldaja.

## M1 · Foto, komponendid ja esimene mõõtmine

M1 jaguneb neljaks osaks. Iga osa võetakse eraldi vastu ja esimene läbiv töövoog ei oota ära kõiki korpusi.

### M1.1 · Komponent fotol ja mõõtmine
**Olek: valmis ja avaldatud** versioonina `v0.1.1` (2026-11-10). Tõendid: [plaani vastuvõtutabel](plans/M1-1-louend-ja-mootmine.md#m11-vastuvõtt-tingimus--tõend) ja kasutaja suitsukontroll 11/11 ([STATUS](STATUS.md)).

_M1.1 töötab virtuaalsel tööpinnal ilma fotota ([03 § 7.1](03-arhitektuur.md#71-koordinaadid)); foto tuleb M1.2-s. Lõuendi stseeniteisendus (`PhotoRef.transform`, M1.1-s identne) ja tekstide vastuteisendus on M1.1-s olemas, et M1.2 ei kirjutaks lõuendit ümber._

**Sisu:**
- 5 põhikorpust: kahejalgne chip (takisti/kondensaator), SOT-23, SOIC-8, TO-220 ja pinnirida;
- plaadipaigutus, paigutus ja liigutamine (eelvaade `SessionStore`'is, mootorisse üks käsk);
- tundmatu komponent alana (`X1`, tüüp „Muu“, jalad käsitsi);
- jalad ja nende olekud, tähis fotol koos lohistatava sildiga;
- **minimaalne mõõtmine**: `Measurement` mudel, `measurements.add`/`remove` ja lihtne Mõõda-plokk:
  - punane ja must sond;
  - pinge, väärtus ja `Enter`;
  - mustand sondipaari kaupa;
  - toite algolek „Teadmata“;
  - `Alt+↓` järgmisele jalale.

**Valmis kui:**
- [x] **Esimene läbiv töövoog** päris äpis: loo projekt → lisa komponent → vali jalg → salvesta mõõtmine → sulge → ava uuesti. Mõõtmine on alles samal jalal.
- [x] Jalale kirjutatud, aga salvestamata väärtus ei salvestu teisele jalale minnes (`Alt+↓` või klõps); `Tab` ei muuda Kohta; tagasi tulles on väärtus alles ([03 § 5](03-arhitektuur.md#5-olek-kolm-eraldi-hoidlat)).
- [x] Musta sondi valib kasutaja. M1.1-s kattis GND-jala soovitust testisisend. Päris võrgurollist soovituse loomine on [M3 vastuvõtus](#m3--mõõtmise-täisvoog-ja-remont).
- [x] Uue komponendi väärtus ja märgistus on tühjad.
- [x] Lohistamine `Esc`-iga või `pointercancel`-iga ei jäta dokumenti, ajalukku ega salvestusse jälge.

### M1.2 · Foto ja kalibreerimine
**Olek: valmis ja avaldatud** versioonina `v0.2.0` (2026-11-14). Tõendid: [plaani vastuvõtutabel](plans/M1-2-foto-ja-kalibreerimine.md#m12-vastuvõtt-tingimus--tõend) ja kaardi [M1-2-9](tasks/M1-2-9.md) ülevaatus.

**Sisu:**
- terviklik foto import Rustis (failist ja kleepimisel baitidest, EXIF, kuvamisvariant, `pcbk://photo`);
- nähtavus ja kontrast, pööramine ja peegeldamine kogu stseenile;
- kalibreerimine;
- **varajane jõudlusproov** päris Tauri aknas tiheda sünteetilise plaadiga (sildid, valik, foto);
- **sünteetilise plaadi generaator** (`tooling/fixtures`): ehitab suure dokumendi tavaliste käskudega; seda kasutavad jõudlusproov ning M2–M3 testid;
- foto lohistamine avalehele loob uue plaadi selle fotoga ([02 § 1](02-kasutaja-teekond.md#1-äpi-avamine-avaleht));
- **faili tunnus `meta.file_id`**: varukoopiad seotakse failiga, taastatud fail ja täielik koopia saavad uue tunnuse ([03 § 9](03-arhitektuur.md#9-salvestus-ja-projekti-fail));
- foto ekspordi proov PNG-sse (kuidas fotobaidid frontendini jõuavad) ja otsus, kas töölaua suitsukontrolli viis põhivoogu automatiseeritakse.

**Valmis kui:**
- [x] Esimene komponent on paigas kõige rohkem 3 tegevusega pärast foto valimist.
- [x] Portreefoto, millel on EXIF-pööre, on lõuendil ja ekspordis ühtemoodi õigetpidi.
- [x] Foto pööramine ja peegeldamine ei muuda jalgade asendit foto suhtes (invariantsustest kõigi 8 teisendusega).
- [x] 48 MP foto avaneb ilma, et kuvatakse üle 12 MP pilti; „Salvesta mujale…“ koopia avaneb koos originaalfotoga.
- [x] Katkenud foto import ei jäta dokumenti viidet puuduvale fotole. _(Protsessi katkestamise integratsioonitest on lahtine, vt [M1.4 plaan](plans/M1-4-suurus-joondus-joudlus.md#mis-jääb-järgmistesse-plaanidesse).)_
- [x] Jõudlusproovi tulemus on kirja pandud: kas SVG kannab välja või kavandatakse jalgadele Canvas-kiht.
- [x] Taastatud ja algne sama `project_id`-ga fail ei sega teineteise varukoopiaid (eri `file_id`); dokumendikoopia taastub ainult oma faili aluse peale.
- [x] Foto lohistamine avalehele avab uue plaadi selle fotoga.

### M1.3 · Korpuste teek
**Olek: valmis ja avaldatud** versioonina `v0.3.0` (2026-11-17). Tegelik sisu oli laiem (tööpind, valik ja mõõtmise loetavus): [plaan ja vastuvõtutabel](plans/M1-3-toopind-ja-korpused.md#m13-vastuvõtt-tingimus--tõend). Ehitaja sünteetiline suitsukatse läbis 10/12 täielikult; kasutaja oma fotoga kontroll jäi vahele ([STATUS](STATUS.md)).

**Sisu:** kõik ~40 korpust prototüübist (samad arvud), sh **punktkomponendid** (testpunkt, via, padjand, ava), ja korpuse vahetus koos jalgade vastavusega ([04 › Kustutamise reeglid](04-andmemudel.md#kustutamise-reeglid)). Via on vajalik M2.1 kihireegli jaoks.

**Valmis kui:**
- [x] SOIC-8 jalg 1 on (−2,775; −1,905) mm ja jalg 8 (2,775; −1,905) mm. QFP-44 jalg 12 on alumisel küljel (ühiktest).
  SOIC-8 x-koordinaadi absoluutväärtus 2,775 mm tuleb prototüübi `gSop` valemist `3,9 / 2 + 1,55 / 2 + 0,05`.
- [x] SOIC-8 → SOIC-14 vahetus hoiab jalad 1–8 seotuna (sama `uid`); SOIC-14 → SOIC-8 küsib kinnitust ja loetleb kaduvate jalgade mõju; nende jalgade mõõtmised muutuvad ajaloolisteks. SOIC-8 → SOIC-14 tagasi ei aktiveeri vanu mõõtmisi (uus `uid`), aga `Ctrl+Z` aktiveerib.

### M1.4 · Suurus ja joondus
**Olek: valmis ja avaldatud** versioonina `v0.4.0` (2026-11-19). Tõendid ja kasutaja suitsukatse (12/12 oma tiheda plaadi fotoga) on [M1.4 üleandmises](plans/M1-4-uleandmine.md). Dubleerimine liikus M2-sse; menüü „kustuta“ on „Eemalda paigutus plaadilt“ ([M1-4-9](tasks/M1-4-9.md)).

**Sisu:** suuruse muutmine käepidemetega ja numbritega, kahe jala joondus, oma jalad, jõudluseelarve, paremklõpsu kontekstimenüü baas ([06 › Hiir ja puude](06-kasutajaliides.md#hiir-ja-puude)): komponent (pööra, pool, dubleeri, kustuta), jalg (mõõda, nimeta, NC), tühi ala (lisa komponent siia); hilisemad osad lisavad oma kirjed.

**Valmis kui:**
- [x] [02 § 16](02-kasutaja-teekond.md#16-vastuvõtustsenaarium-e2e-test-plaat-algusest-lõpuni) sammud 1–5 lähevad läbi (E2E `full_flow_steps_1_to_5`).
- [x] Kahe jala joondus taastab teadaoleva asendi täpsusega < 0,01 px ja < 0,01° ([M1-4-6](tasks/M1-4-6.md)).
- [x] Jõudluseelarve on täidetud ([03 § 7.3](03-arhitektuur.md#73-kihid-ja-jõudlus)): Tauri proovis pan 59,3, suum 60,0, lohistus 50,7 fps, avamine 714,5 ms ([M1-4-11](tasks/M1-4-11.md)).
- [x] Paremklõps komponendil, jalal ja tühjal alal avab menüü, mille kirjed teevad sama, mis klahvid ja tööriistad; `Esc` sulgeb menüü ilma muutuseta ([M1-4-9](tasks/M1-4-9.md)).

## M2 · Ühendused, võrgud ja muudetav skeem

M2 jaguneb neljaks osaks. Iga osa võetakse eraldi vastu ja neid ehitatakse järjest: võrgud plaadil, siis mõõtmisest tulenev tase, siis skeemi sümbolid ja paigutus, siis skeemi juhtmed ja sildid.

### M2.1 · Ühendused ja võrgud plaadil
**Olek: valmis ja avaldatud** versioonina `v0.5.0` (2026-11-20). Tõendid, jõudlus ja kasutaja suitsukatsed (12/12 ja väljalaske-eelne 6/6 oma plaadi fotoga) on [M2.1 üleandmises](plans/M2-1-uleandmine.md). Astra [sõltumatu ülevaatuse](review/2026-11-20-m2-1-ulevaatus-8a2304d.md) P1-leiud parandati kaartidega [M2-1-12](tasks/M2-1-12.md)–[M2-1-14](tasks/M2-1-14.md); leiud 14–20 on M2.2-s.

**Sisu:** moodulid `connections` ja `nets`.
- **esmalt [ADR-005](adr/ADR-005-tuuma-ja-moodulite-piir.md):** olemasolevad üldkäsud, invariandid ja „paigutamata“ tuletis viiakse domeeni reegliteks ning valiku kehtivus registrisse; käitumine ei muutu;
- **ühendused ja liitepunktid:**
  - rada fotol kihiga, juhe, kiirühendus ja õhujoon;
  - haru loob liitepunkti, lahtine ots on liitepunkt;
  - „Joonista rada fotol“ olemasolevale ühendusele;
  - „Eemalda joonistus“ vs „Kustuta ühendus“;
  - raja silt (võrgu nimi) koos lohistatava nihkega;
- **võrgud** arvutatakse ainult ühendustest (ilma läheduseta) koos kihireegliga; rollid ja värvid, rollikonflikt, negatiivse läbivuse hoiatus, lühistatud komponendi hoiatus, „Ühenda võrguga…“, võrguloendi eksport;
- paremklõpsu menüü laieneb ühenduse tegevustega (alusta rada jalalt, kustuta ühendus);
- **raamvalik ja mitmikvalik** (`Shift`+klõps), mida kiirühendus vajab ([02](02-kasutaja-teekond.md)).

**Valmis kui:**
- [x] Kaks ristuvat rada ja raja ots 1 px kaugusel teisest rajast **ei** liitu. Haru tekib ainult liitepunktiga. Mõõtkava muutmine ei muuda ühtegi võrku. Pealmise ja alumise kihi rajad ühinevad ainult läbiva jala kaudu (ühiktestid).
- [x] Liitepunkti eemaldamine ei jäta võrgusildile katkist ankrut.
- [x] Kaks eraldi GND-nimega võrku jäävad eraldi; GND + 5V liitmine annab konflikti ja ei kirjuta rolli üle; tagasivõtmine taastab.
- [x] „Eemalda joonistus“ jätab ühenduse alles (õhujoonena); „Kustuta ühendus“ eemaldab selle; mõlemad on tagasivõetavad.
- [x] **Jõudlus:** sünteetiline plaat 300 komponendi, 3000 jala ja 1000 rajaga püsib [03 § 7.3](03-arhitektuur.md#73-kihid-ja-jõudlus) eelarves; võrkude arvutus käsu järel on mõõdetud ja kirja pandud. Lohistus jäi 40,68 fps-ni (eelarve 45), kasutaja aktsepteeris selle `v0.5.0` jaoks ([M2.1 üleandmine](plans/M2-1-uleandmine.md)).

### M2.2 · Piiksumisrežiim ja ühenduse tase
**Olek: valmis ja avaldatud** versioonina `v0.6.0` (2026-11-24), liidetud `3b5a65c`. Tõendid, jõudlus (viis piiri aktsepteeris kasutaja) ja kasutaja katse tulemus on [M2.2 üleandmises](plans/M2-2-uleandmine.md). Kasutaja tagasiside põhjal tulevad järgmisena korpuste graafika ja mõõtkava kontroll.

**Sisu:** piiksumisrežiim moodulis `measurements` (`beep.record`) ja ühenduse tase (`connectionLevels`).
- „Piiksub ja ühenda“ (`Enter`), „Ainult mõõtmine“ (`Shift+Enter`), „Ei piiksu“ (`N`); `Esc` katkestab;
- ühenduse tase arvutatakse mõõtmistest.

**Valmis kui:**
- [x] Piiksumisrežiimi „Piiksub ja ühenda“ on üks samm: `Ctrl+Z` eemaldab nii mõõtmise kui ka ühenduse. „Ainult mõõtmine“ ei muuda ühendusi. `Esc` ei salvesta midagi. Piiks 10 Ω takisti otste vahel ei liida võrke ilma kinnituseta; kui otsad satuvad siiski samasse võrku, tuleb hoiatus. _(E2E `beep_flow_end_to_end`.)_
- [x] Mõõdetud A–B ühenduse jagamine haruks jätab A–J ja J–B mõõdetuks. _(Sama E2E.)_
- [x] Mõõtmise kustutamine või remondist tulenev aegumine võtab ühenduselt ✓-märgi ära; uus tavaline läbivusmõõtmine samade jalgade vahel taastab selle ([04 › Ühenduse tase](04-andmemudel.md#ühenduse-tase-connectionlevels)). _(Kustutamine ja taastamine: sama E2E; remondist aegumine: `levels.test.ts`.)_
- [ ] 50 jala kaardistamine piiksumisrežiimis võtab alla 2 minuti **kasutuskatses**. _(Kasutuskatset ei tehtud; kasutaja otsustas avaldada `v0.6.0` ilma selleta, 2026-11-24.)_

### M2.2b · Korpuste kuju ja mõõtkava
**Olek: valmis ja avaldatud** versioonina `v0.7.0` (2026-11-26), liidetud `02ac941`. Vahevoor tuli kasutaja `v0.6.0` katsest: suurused polnud reaalsed ja korpuste graafika oli segane. Tõendid, jõudlus, näidisfailid ja kasutaja vastus on [M2.2b üleandmises](plans/M2-2b-uleandmine.md). Astra auditi parandused on kaartidel [M2-2b-6](tasks/M2-2b-6.md) ja [M2-2b-7](tasks/M2-2b-7.md).

**Sisu:** kalibreerimisaken [02 § 5](02-kasutaja-teekond.md#5-mõõtkava) järgi koos foto suurusega millimeetrites; mõõtkava teadaoleva korpuse joondusest; korpuste kuju (ümar, ovaalne, lameda küljega) ja polaarsuse märgid lõuendil ning teegi eelvaates.

**Valmis kui:**
- [x] Kalibreerimisaken näitab enne kinnitamist px/mm-i, µm/px-i ja foto suurust millimeetrites. _(E2E `scale_from_footprint_end_to_end`.)_
- [x] Vale mõõtkava avastab kahe jalaga joondus ja korpus parandab selle ühe tagasivõetava sammuna. _(Sama E2E; kehtivus ja oma jalad: M2-2b-7.)_
- [x] Elektrolüüt on ümar, dioodil on triip, mikroskeemil sälk ja polaarsel osal „+“; teegi eelvaade näitab sama kuju. _(M2-2b-3 ja M2-2b-4; märkide kontrast M2-2b-7.)_
- [x] Kasutaja tunneb oma plaadi fotol komponendid ära ja suurused vastavad fotole. _(Kasutaja vastas suitsukatse järel „korras“, 2026-11-25; samme eraldi ei raporteeritud.)_

### M2.3 · Skeemi sümbolid ja paigutus
**Olek: valmis ja avaldatud** versioonina `v0.8.0` (2026-11-28), liidetud `4ed9e25`. Kaardid [M2-3-1](tasks/M2-3-1.md)–[M2-3-7](tasks/M2-3-7.md); tõendid, jõudlus, näidisfail ja kasutaja suitsukatse on [M2.3 üleandmises](plans/M2-3-uleandmine.md). Kasutaja tähelepanekud (NC-tähis ja komponendi info jutumullina) lähevad järgmise verstaposti plaani.

**Sisu:** moodul `schematic`, esimene pool.
- **algab lõuendi taaskasutuse prooviga:** sama lõuend teise koordinaadistikuga (skeemi ruudustik) ilma lõuendi koodi kopeerimata;
- komponendi lisamine kummaski vaates ja „Plaadile/Skeemile paigutamata“ loendid;
- **sümbolid kõigile `ComponentKind` tüüpidele** (~23: takisti, kondensaator, diood, transistorid, IC-kast jt; sümbol tuleb tüübist, mitte korpusest), käsitsi paigutus ja pööramine, nummerdatud kast tundmatule korpusele, jalgade funktsiooni määramine;
- ühine valik ja „Näita teises vaates“.

**Valmis kui:**
- [x] Skeemil lisatud takisti paigutatakse hiljem fotole sama id-ga; tähise ümbernimetamine ei muuda ühendusi ega mõõtmisi. _(E2E `schematic_acceptance_end_to_end`.)_
- [x] Skeem kasutab sama lõuendi baasi ja tabamust nagu plaat (ühiskood, mitte koopia). _(M2-3-2 ja M2-3-4.)_
- [x] **Jõudlus:** 300 sümboliga skeem püsib [03 § 7.3](03-arhitektuur.md#73-kihid-ja-jõudlus) eelarves. _(Tauri mõõtmine M2-3-7: panoraam 59,34, suum 58,06, lohistus 58,53 fps.)_

### M2.4 · Skeemi juhtmed, sildid ja mõõtmine skeemilt
**Olek:** M2.4 on valmis ja avaldatud versioonina `v0.9.0` (2026-12-01, liidetud `dbdfda4`). GitHub avaldas Windows x64 MSI. Kasutaja läbis kõik kuus suitsukatse sammu. [Väljalase](https://github.com/Fuuduuu/BB/releases/tag/v0.9.0) · [Üleandmine](plans/M2-4-uleandmine.md#v090-avaldamise-seis)

**Sisu:** moodul `schematic`, teine pool.
- ühendusjooned ja liitepunktid skeemil, võrgusildid, toite- ja maandussümbolid;
- mõõtmine skeemilt;
- komponentide kujundus v2 lõuendil ja teegis, infomull ja selge NC-tähis ([kujundus v2](design/komponendid-v2/kujundus-v2.md), kasutaja M2.3 tähelepanekud).

Tekstimärkused (`textNotes`) ei kuulu M2-sse: neid omab moodul `dimensions` ja need tulevad M4.1-s.

**Parandusring enne v0.9.0 väljalaset.** [M2-4-8](tasks/M2-4-8.md) fikseeris võrdlusaluse. [M2-4-9](tasks/M2-4-9.md) parandas võrguhoiatuse ja Piiksu ankru. [M2-4-10](tasks/M2-4-10.md) parandas ühenduste geomeetriat. [M2-4-11](tasks/M2-4-11.md) andis igale eraldi joonistatud toite- või maandusrühmale märgi. [M2-4-12](tasks/M2-4-12.md) skeemi lohistus täidab jõudluspiiri, kasutaja võttis oma plaadi katse järel v0.9.0 jaoks vastu plaadi lohistuse ja valmimisaja kõrvalekalded. [Kontrollitud leiud ja vastuvõtt](plans/M2-4-gemini-parandusring.md)

**Valmis kui:**
- [x] Stsenaariumi sammud 6–9 läbisid M2.1–M2.4 ühise töövoo katses.
- [x] Ühes vaates loodud ühendus on teises vaates olemas.
- [x] „Eemalda joonistus“ säilitab ühenduse. „Kustuta ühendus“ eemaldab selle mõlemast vaatest. Mõlemad toimingud on tagasivõetavad.
- [x] Juhtmete geomeetria ja vaskkiht säilisid pärast taasavamist. Kandidaadi `faf97e6` raja B täisring, kahe vaate E2E ja kasutaja suitsukatse läbisid. Kolme Tauri jooksu lohistuse mediaan oli skeemil 53,86 fps (siht 45) ja plaadil 40,22 fps (siht 41,322). Kasutaja aktsepteeris v0.9.0 jaoks plaadi lohistuse, plaadi panoraami, suumi ning valmimisaja dokumenteeritud kõrvalekalded. [Tulemused ja erandid](plans/M2-4-uleandmine.md#v090-lõppkandidaat)

## M3 · Mõõtmise täisvoog ja remont

M3 tööjärje sisend on [M2.4 töölauakatse](plans/M2-4-toolauakatse.md). Teostusplaan: [M3 plaan](plans/M3-mootmise-taisvoog-ja-remont.md). Kasutajaga 2026-11-29 kokku lepitud töö:

- **GND-soovitus.** Mõõda-plokk pakub ühe klõpsuga konkreetset jalga konfliktita maandusrolliga võrgus. Tehnik kinnitab vastaspunkti. Eraldi maandusvõrgud jäävad valikus eristatavaks.
- **Ühe käega mõõtmine.** Proovi eraldi tegevust „Salvesta ja järgmine“. Tavaline `Enter` jätab sama jala kordusmõõtmiseks. Edasi liigutakse sama komponendi piires ainult õnnestunud salvestusel. Viimasel jalal jääb valik paigale. Salvestusvea korral säilivad jalg ja mustand. Võrdle aega ja valele jalale salvestatud kirjete arvu töölauakatse tulemustega.
- **Puhta foto piilumine pärast M2.4.** Plaadivaates saab tehnik hiire või klaviatuuriga ajutiselt näha foto märgistust ilma jooniste, näitude ja infomullita. Vabastamisel või akna fookuse kadudes taastub eelnev vaade täpselt: samad nähtavusseaded, valik, suum ja pooleliolev toiming. Piilumine ei lisa ajaloosammu. Tühik koos lohistamisega liigutab endiselt vaadet. [Töölauakatse näites](plans/M2-4-uleandmine.md#sünteetiline-töölauakatse) kattis tähis U1 korpuse kirja `7C18` ka suurendades. Piilumise ajal peab kogu kiri olema loetav.

**Sisu:** moodulid `measurements` (täiendus) ja `repair` ning logi vahekaart moodulis `project`.
- [Parandusringi](plans/M2-4-gemini-parandusring.md) järeltegevused on valiku ja suumi jõudluse mõõtmine (07), eeltoodud GND-soovituse vastuvõtt (08) ning esmakordse „Näita skeemil“ suumi ühtlustamine (13). Käänupunkti menüü (11) sõltub töölauakatse tulemusest.
- kiirsisestus kõigis režiimides koos „OL“-iga;
- `parseReading`;
- hindamine mõlema sondi järgi ja tolerantsi seade;
- ajaloolised mõõtmised („kontakt kustutatud“);
- mõõtmiste nimekiri ja filtrid, kahtlaste vaade;
- kahjustatud alad;
- remonditoimingud koos mõjuga (komponent, võrgud, kogu plaat, mitte midagi) ja aegumisega;
- käsupalett `Ctrl+K`: otsing eesti keeles üle kõigi registreeritud käskude ja tööriistade ([01 › põhimõte 7](01-pohimotted.md));
- kiirklahvide abi `?` (sama registri põhjal nagu käsupalett).

**Valmis kui:**
- [ ] Stsenaariumi sammud 10–11 lähevad läbi.
- [ ] *(Liigub M4 õpetaja v1 vastuvõttu, kasutaja 2026-12-04, [suund](plans/M4-opetaja-suund.md).)* Mõõda-ploki põhivoos saab tehnik valida päris maandusrolliga võrgu jala ühe klõpsuga. Katse katab ka kaks eraldi maandusvõrku ning juhu, kus nimega „GND“ võrgul puudub maandusroll. Uues seansis on must sond kuni kasutaja valikuni määramata.
- [ ] Kõik hindamise kontrollväärtused ([04](04-andmemudel.md#mõõtmiste-hindamine)) on testidega kaetud, sh must sond mujal kui GND-l (punane 5V, must 12V → −7 V on OK), dioodi ja „OL“ juhud ning kustutatud kontaktiga mõõtmine.
- [ ] 20 pinget järjest saab mõõta ainult klaviatuuriga (`Alt+↓`, number, `Enter`) ilma hiireta; fookus ja dialoogid on klaviatuuriga kasutatavad (Playwright).
- [ ] Mõõtmise koht, must sond ja sisestatud väärtus ei muutu tööriista, filtri, vahekaardi ega Plaat/Skeem vahetusel. Teisele jalale minnes ei salvestu eelmise jala väärtus uuele jalale (regressioonitest BenchBeepi BB-01, BB-04 ja BB-11 kohta).
- [ ] Rajaparandus valitud võrgule märgib selle võrgu mõõtmised „enne remonti“; komponendita remont nõuab mõju valikut.
- [ ] `Ctrl+K` leiab käsu eestikeelse nime järgi ja käivitab selle; kontekstiklahvid (nt piiksu nupud) ei ilmu paletis, kui konteksti pole.

## M4 · Eksport, import ja väljalase

M4 jaguneb kolmeks osaks; iga osa võetakse eraldi vastu. **v1.0 on M4.3 lõpus.**

### M4.0 · Õpetaja

Rakenduse õpetaja juhendab diagnoosi ja remonti lihtsast keerulisemani. v1 on toiteta õpitee kümnes tunnis silmaga ülevaatusest põhipunktideni ([kasutaja teekond § 3.1](02-kasutaja-teekond.md#31-õpetaja-järgmine-samm), [plaan](plans/M4-opetaja.md)). v2 lisab ohutustõendi, toite sees, komponendid ja diagnoosi. Asendab M4.1 juhendi. Järjekord, piirid ja ohutusreeglid: [M4 õpetaja suund](plans/M4-opetaja-suund.md) (kasutaja 2026-12-04). Väljalasked `v0.11.0` (v1) ja `v0.12.0` (v2).

**Hooldusvoor pärast `v0.11.0`-i, enne v2-te** (Gemini ringide 1–3 audit, kasutaja 2026-12-06; Astra koodiaudit, kasutaja 2026-12-12). Selle verstaposti ainus hooldusvoor. Astra lisas kaardid 1b, 2b ja 2c; leiu viide „5/01“ on osa 5 leid 01, kirjeldused on failis [Astra paigutus](review/2026-12-12-astra-koodiaudit-445221e.md). Iga väite kohta kirjutab ehitaja enne parandust kukkuva testi; mittekukkuv väide märgitakse ümberlükatuks.

**`v0.11.1` · H-4 · Käsk läheb õigele sihtmärgile** (rada A, enne hooldusvooru, kasutaja 2026-12-12). Tehnik kasutab `v0.11.0`-i ja need tekivad tavalise hiire või klaviatuuriga.
- Mitmikvaliku teise jala kontekstimenüü kasutab paremklõpsatud jalga, mitte valiku esimest (5/01).
- Lõuendi tööriista klahvid (`Delete`, nooled) ei tööta, kui fookus on paneeli nupul või vahekaardil (5/02).
- Kordusmõõtmine ei võta teise režiimi pooleli arvu: mustandi võtmes on ka režiim (4/01).
- Kordusmõõtmine lõpetab Piiksu sihi; lõuendi sondimärgid vastavad salvestatavale paarile (4/02).
- Sildivorm saadab ainult muutunud nime ja rolli; muutmata vormi salvestus ei kustuta liidetud võrgu teise sildi nime ega rolli (4/04).

**1 · Salvestuse vastupidavus** (rada B; kaardid [H-5](tasks/H-5.md) Rusti failitöö ja [H-6](tasks/H-6.md) projektivahetus, H-5 enne).
- Raske failitöö (avamine, salvestus, koopia, täisvarukoopia, taastamine, logi eksport) ei külmuta akent: `ipc.rs` käsud asünkroonseks nagu fotoimport, globaalne seansilukk ei ole kinni kogu `VACUUM INTO` aja.
- Salvestus töötab mälupulgal ja võrgukettal: `pending.rs` sulgeb kinnitatud sihtfaili enne asendamist, vale „kirjutuskaitstud“ teadet ei tule.
- Päästetee „Taaslae“ ei jäta faili lukku: Rusti seanss suletakse või orb vabastatakse uuel käivitusel.
- Windowsis võrreldakse failiteid tõstutundetult (juba avatud projekti uuesti avamine ei anna „lukus“, Gemini ring 2 nr 6).
- Adapter lisab faili viimaste projektide hulka alles pärast edukat valideerimist; `stale_rev` ei muutu `unknown`-iks, kui `actual_rev` puudub (Gemini ring 4c).
- Logisse läheb `Unknown` vea tegelik OS-i või SQLite'i kood ilma failiteeta.
- Akna miinimummõõt umbes 1024 × 600 (praegu 1100 × 700 nii `tauri.conf.json`-is kui `shell.css`-i `.pcbk-app`-il); paigutus kontrollitakse 1093 × 614 juures (1366 × 768 ekraan, 125 % skaleering).
- Astra: toiming seob kutsumise hetke seansi (1/01); loobumise ajal mootor käske vastu ei võta (1/02); A sulgemisviga ei varja B salvestusviga ja B esimene teavitus kasutab B fotohoidlat (1/05–06); loomise ja taaste veateade ütleb, kas fail loodi ja kus (6/07); asenduse kinnitus kontrollib ka faili identiteeti (6/03).

**1b · Varukoopiad** (rada B, Astra osa 6).
- Varukoopiate alus ja koristus ei sõltu faili muutmisajast: kella tagasinihke järel viitab dokumendikoopia fotoga täiskoopiale ja koristus ei kustuta uusimat täiskoopiat (6/01–02).
- Taaste kontrollib enne lõppfaili avaldamist, et kõik viidatud fotod on alusest olemas; puudumisel selge teade (6/01).
- Automaatse varukoopia tõrge jõuab kasutajani eraldi hoiatusena; põhifaili salvestus jääb kehtima (6/05).
- Negatiivne ajavahe ei lükka dokumendikoopiat edasi (6/06).

**2 · Lõuendi ja kesta vead** (rada A, Gemini ring 3).
- Foto piilumine (`S`) lohistamise ajal: nupu vabastamisel tühistatakse ka algse tööriista žest, eelvaade ei jää kursori külge (`Canvas.tsx`, `photo-peek.ts`).
- Klõps mitmikvaliku ühel objektil ilma lohistamata kitsendab valiku sellele objektile (`SelectTool.ts`).
- Faili avamise või salvestamise ajal ei käivitu üldised kiirklahvid ega avalehe foto lohistamine/kleepimine.
- Krahhi põhjus jõuab logisse (`ErrorBoundary` `componentDidCatch`, `onInternalError` koos lühikese sõnumiga).
- Kehtetu ekraanimaatriks ei viska püüdmata viga (`pointerWorld`); kontekstimenüü ei neela süsteemiklahve; `Esc` laseb tekstiväljal ja rippmenüül oma töö lõpetada.
- Veateade püsib kauem kui tavateade; päästekoopia korduskatse tunneb nimekonflikti `path_taken`.
- Ringist 4: joondus ja mõõtkava on üks Undo samm; „Eemalda käänupunkt“ annab tagasisidet; `WireTool` `Backspace` uuendab eelvaadet; mõõtkava väljal ja kahjustatud ala märkuses tühistab `Esc` pooleli teksti; korpuse parameetrid on eesti keeles; mõõtenäidu juhtjoon ei saa `NaN` koordinaate; kinnitusava jalad on teegis ja dialoogis ühtmoodi.
- Ringist 4b–4c: kahjustatud ala kustub `Delete`-ga; ajaloos on kuupäev, mitte ainult kellaaeg; foto lohistamise kiht reageerib ainult failidele; foto nupud on skeemivaates peidus; CSV ekspordis ei tõlgendata `+5V`, `-12V` ega `=…` nimesid valemina; tühja projektinime korral on failinimi „Nimetu“; veebirežiimis puuduv foto ei kukuta lõuendit.
- Astra: teine klõps algusjalal ei ühenda kõrvaljalaga ja kattuvate padjandite korral eelistatakse valitud kihti (3/01–02); pooleli joonistus või avatud sildivorm katkeb, kui dokument selle all muutub (3/03–04, 3/08, 3/11, 4/03); plaadiotsa ümberkinnitus ei jäta skeemijuhet diagonaaliks (3/07); kontekstimenüü sulgub dialoogi avanemisel (5/03); sildivormi paremklõps ja ratas ei lähe lõuendile (5/06); lõuendi fookus on nähtav (5/11); projekti vahetus lähtestab ootel sulgemise, veaoleku, lohistuse ja puuduva faili märke (5/07–10); joonduse mõõtkavaküsimus, QFN-i taaspaigutus ja ala juhtmejoonis (2/03–04, 2/07); väiksemad 3/10, 3/13, 5/12–14.

**2b · Mõõtmised, võrgud ja remont** (rada A, Astra osad 4 ja 7).
- Remondi lisamine ja eemaldamine kasutavad sama järjestusreeglit, kella tagasinihe ei taasta remondieelset näitu (4/05); tühi võrguloend remondil tõrjutakse (7/02).
- Jala ja võrgu ajaloos on aegunud ja kustutatud kontakti märgid (4/06); remondi mõjuarv loeb ainult kehtinud näidud (4/13).
- Piiksu kinnitus aegub uuema näidu järel (4/09); NC-märkega jala ühendamisel küsitakse „Jalg on märgitud NC. Eemaldan märke?“ (3/09, kasutaja 2026-12-12).
- Samanimelised rollid on eristatavad või keelatud (4/10); vaikerolli liiki ja pinget ei saa muuta (4/11).
- Remondilogi ei vii uuele samanimelisele jalale ja näitab mitut ankrut (4/12, 4/15).

**2c · Sama kihi ristumine** (rada A, kasutaja 2026-12-12).
- Raja joonistamine ja muutmine ei luba sama kihi ristumist: ka käänupunkt täpselt teise raja peal (3/05), käänu lohistamine ja eemaldamine, otsa liigutamine ning liitepunkti kinnitus (3/06).
- Komponendi nihutamine on lubatud; tekkinud ristumine saab nähtava konfliktimärgi (1/07).

**3 · Jõudlus tihedal plaadil** (rada A). Mõõdetakse enne ja pärast H-2 ja M3-15 sama 3000 jalaga plaadiga.
- Näidusiltide paigutus (H-2: 101 ms nähtavate tekstidega, käsust kaadrini 220 ms; piir 100 ms).
- Dokumendi täisvalideerimine ja kloonimine iga käsu järel (Gemini ring 2 nr 3).
- Tabamisindeksi ümberehitus suumi lõpus ja tühisel dokumendimuudatusel; rajad lahtritesse joonealgoritmiga (ring 3 nr 3).
- Mooduliregistri kloonimine renderdusel ja vaateoleku kopeerimine igal liigutuskaadril (ring 3 nr 2–3).
- Ringist 4: rajasiltide ja näidusiltide kattuvuskontroll ühise `ObstacleGrid`-iga; padjandistiili vahemälu võti; tühja valiku uus `Set` igal renderdusel; liitepunkti lohistamisel padjandite täisskann.

### M4.1 · Mõõtjooned, juhend ja automaatpaigutus
**Sisu:**
- moodul `dimensions` (`guide` tuleb M4.0 õpetajaga);
- mõõtjooned ja kontuur, valmiduse näitajad ja „Märgi kaardistus valmis“;
- tekstimärkused mõlemas vaates (`textNotes`, `notes.*`) koos mooduliga `dimensions`;
- skeemi **automaatpaigutus abilisena** (ELK-i proov 20–50 komponendiga, ainult paigutamata või valitud sümbolid); liigutus, pööre ja jala eemaldamine ei jäta eri võrkude skeemijuhtmeid kohakuti (Astra 1/09–10);
- seadete vaade: teema, varukoopiate asukoht ja kettakulu ([03 § 9](03-arhitektuur.md#9-salvestus-ja-projekti-fail)).

**Valmis kui:**
- [ ] Automaatpaigutus ei liiguta kasutaja paigutatud sümboleid; „Paiguta valik uuesti“ on tagasivõetav.
- [ ] Seadetes on näha varukoopiate asukoht ja nende kettakulu.

### M4.2 · Ekspordid, print ja import
**Sisu:**
- moodul `export`: kõik ekspordid, remondiraport, kaardi ja skeemi printimine;
- uuema äpiga tehtud faili vaatamine kirjutuskaitstult ja eksport ([03 § 9](03-arhitektuur.md#9-salvestus-ja-projekti-fail));
- prototüübi import koos kontrollnimekirjaga („Kontrolli neid ühenduskohti“).
- [Parandusringi](plans/M2-4-gemini-parandusring.md) järgi kontrolli käsitsi ümber nimetatud impordisildi päritolu (14) ja vii PNG arendusproovi geomeetria toetatud liidesele (16).

**Valmis kui:**
- [ ] SVG eksport on 1:1 (kontuur 76 mm + 2 × 5 mm varu → `width="86mm"`); kalibreerimata plaadi ekspordil on märge.
- [ ] CSV-d avanevad eestikeelses Excelis õigete veergudega.
- [ ] Oma eksport imporditakse tagasi ka pärast komponentide kustutamist; vigase viitega fail lükatakse tagasi ilma avatud projekti puudutamata.
- [ ] Prototüübi näidisprojekt (`PCB-Kaardistaja.html` → Salvesta) imporditakse koos kontrollnimekirjaga:
  - otsene jalaviide säilib;
  - sama kihi lähedane vaba ots ootab kinnitust;
  - eri kihtide kattumisest läbiviiku ei teki;
  - kasutaja näeb võrgu muutust enne lõpetamist.
- [ ] Uuema vorminguga fail avaneb ainult vaatamiseks ja ekspordiks; sinna midagi ei kirjutata.

### M4.3 · Näidisprojekt, avaleht ja väljalase v1.0
**Sisu:**
- avalehe „Näidisprojekt“: avaneb kirjutuskaitstud koopia näidisplaadist, esimene muudatus pakub „Salvesta oma koopiana“ ([02 § 1](02-kasutaja-teekond.md));
- avalehe kaartidel pisipilt ja edenemisriba;
- paigaldus ja allkirjastamine ([03 § 14](03-arhitektuur.md#14-paigaldus-ja-väljalase)).
- **Jagatud faili turve** (rada B, arhitektuurikontroll 2026-12-05): algfotolt eemaldatakse EXIF koos GPS-iga, pööramine säilib (praegu salvestab `storage/photos.rs` algbaidid muutmata); võõra `.pcbk` avamisel SQLite'i kaitserežiim (`DEFENSIVE`, `trusted_schema=OFF`) ja oodatud tabelite loend ilma päästikute ja vaadeteta; CI-sse `cargo audit` ja `pnpm audit`; diagnostikalogi ei sisalda kasutajanime ega täisteid; teksti- ja logieksport kirjutatakse atomaarselt (`PendingFile`); fotoimpordil keelatakse 0 × 0 mõõdud ja fail loetakse mahupiiranguga enne mällu võtmist (Gemini ring 1, kasutaja 2026-12-06). Gemini M4 ring 3 (2026-12-09, tulemus `output/gemini/m4-ring3-tulemus.md`): viimaste loendi kirje ning avamise ja migratsiooni varukoopia alles pärast valideerimist; `document`- ja `view`-JSON-i mahupiir enne lugemist; sama `project_id` ja `file_id`-ga failide ühine varukoopiarühm (`prune` võib kustutada teise faili koopia); IPC-teede karmistamine (UNC, seadmenimed, sümbollingid) käskudes `log_export`, `text_export`, `project_create` ja `project_copy`; `pcbk:` protokollile `nosniff`, maagiliste baitide kontroll ja lõimede piir; `recent_add` valideerimine Rustis. Astra koodiaudit (2026-12-12, [Astra paigutus](review/2026-12-12-astra-koodiaudit-445221e.md)): avamine kontrollib dokumenti sama reegliga kui käsk (läbivus pole korraga „OL“ ja piiks, negatiivne takistus, tolerants käsu piirides, vastuoluta kalibreering, aktiivne foto, raja otsad samal kihil, vorming 0, `1e308` mõõdud: 7/01, 7/03–04, 2/05, 1/04, 1/11–12, 2/09); jala eemaldamine vahetatud `padMap`-iga ei anna padjandile vale jalga, mudelisse tähis „padjand ilma jalata“ (1/03). Mustandi kirjutab Codex M4.3 alguses.
- Enne v1.0 otsustada (Gemini disainiülevaade 2026-12-05): koodi allkirjastamine (nt Azure Trusted Signing või EV-sertifikaat), WebView2 võrguühenduseta paigaldus, uuendused ainult kasutaja kinnitusega ja väljalülitatavad, juhend eelmisele versioonile naasmiseks, „Ekspordi diagnostika“ (versioonid ja viimased logiread, ilma fotodeta), HiDPI ja mitme monitori kontroll.
- Hiljemalt M4.3 salvestuskaardil kontrolli sama sekundi fotovarukoopia taastamist (09), faili ja kausta NTFS-õigusi tegelikul Windowsi kasutajakontol (10; sama sekundi fotovarukoopia parandatakse varem, hooldusvooru kaardil H-1) ning skeemivaate säilimist käsuga „Salvesta mujale…“ (15). [Kordusjuhud](plans/M2-4-gemini-parandusring.md)

**Valmis kui:**
- [ ] Terve [02 § 16](02-kasutaja-teekond.md#16-vastuvõtustsenaarium-e2e-test-plaat-algusest-lõpuni) läheb läbi (e2e `full-flow.spec.ts`).
- [ ] `.msi` paigaldub võrguühenduseta masinasse; `.pcbk` topeltklõps avab äpi; uue versiooni paigaldamine säilitab projektid ja varukoopiad.
- [ ] **Kiirem kui paber (kasutaja 2026-12-05, turuülevaade).** Inimkatse stopperiga: 10 komponendi ja nende jalgade kaardistamine fotolt; kirjas aeg ja klõpsude arv. Kui tulemus jääb alla kasutaja ootuse, tuleb enne v1.0 eraldi paranduskaart.
- [ ] **v1.0 väljalase:** `.msi` GitHubi Release'is ja kasutaja visuaalne vastuvõtt. Allkirjastamine on kasutaja otsus: kui koodiallkirjastamise sertifikaat on seadistatud, on `.msi` allkirjastatud; muidu on Release'i märge „allkirjastamata“ ja SmartScreeni hoiatus on teada piirang.

## M5 · Foto täiendused ja tahvel

**Sisu:**
- alumise poole foto koos 3–4 punktiga joondusega plaadi tööpinnale (`PhotoRef.toBoard`, afiinne);
- poole vahetus `Tab`-iga koos radadega ja läbipaistvusliugur pealmise ja alumise foto vahel („virtuaalne röntgen“);
- lisafoto kihina samale plaadile (nt termokaamera pilt, foto enne ja pärast remonti), sama joondusega;
- perspektiivi parandus (4 nurka);
- võrdluspildid komponendile;
- tahvli paigutus (Tauri Android).

**Valmis kui:** sama rada on näha mõlemal fotol õiges kohas; viltu tehtud telefonifoto saab sirgeks ja mõõtkava on pärast parandust ±1 % täpne.

## M6 · AI kasutaja enda vestluses

AI vestlus elab kasutaja oma AI äpis. Äpp annab sinna pildi ja teksti ning võtab vastu kleebitud ettepaneku ([ADR-007](adr/ADR-007-ai-kasutaja-enda-vestluses.md), [03 § 13](03-arhitektuur.md#13-ai-liides-hilisem)).

**Sisu (kaartide eelvaade):**
- **M6-1 · Kopeeri AI-le:** käsk ja kiirklahv panevad lõikelauale vaate PNG-pildi koos koordinaatvõrguga ja lühikese tekstiga (projekti märgis, komponendid, võrgu mõõdud). Põhineb M4.2 PNG-ekspordil.
- **M6-2 · Oskus:** `SKILL.md` koos näiteplokiga ja reeglitega. Väljalase lisab selle zip-failina, versioon on äpi versioon.
- **M6-3 · Kleebi ettepanek:** ploki `pcbk-ettepanek v1` kontroll ja kandidaatide kiht seansis. Igal kandidaadil on valikud „Jah / Muu komponent / Pole komponenti“.

**Eeltingimus:** M4 on vastu võetud.

**Valmis kui:**
- [ ] Kopeeritud pilt ja tekst kleepuvad Claude'i ja ChatGPT vestlusse.
- [ ] Oskus annab kahe päris plaadi fotol ploki, mille äpp vastu võtab.
- [ ] Mõõtmist või ühendust sisaldav plokk lükatakse tagasi dokumenti puutumata.
- [ ] Iga „Jah“ on üks tagasivõetav samm; „Pole komponenti“ ei jäta dokumenti jälge.

## Hiljem (pole ajastatud)

**Hooldusreeglid** (hooldusvooru osast 2 välja jäetud, kasutaja 2026-12-14). Need ei ole kasutajale nähtavad vead. Neid tehakse märkusena kaardil, mis neid faile niikuinii muudab. Ristmoodulilised eelvaate omanikud (`'components.scale'`, `'connections.schematicJunction'`) tulevad omaniku lepingust, mitte toorstringina. Tootekood ei impordi testikausta ega kasuta muutujaga `import()` (Astra 7/09). `.spec.ts` ühiktest käivitub või keelatakse (Astra 7/13). Seansipoodide ühine lähtestus projekti vahetusel on juba olemas (`UiRegistry`, M1.1).

**Esimene kandidaat pärast v1.0:** terve plaadi võrdlus. Ühe `.pcbk` mõõtmised salvestatakse võrdlusmalliks ja sama mudeli teise plaadi näitu võrreldakse sellega samal jalal ja võrgul (kasutaja 2026-12-05, turuülevaade). Ülejäänud: mõõteriista otseühendus (seriaal, Bluetooth), KiCadi netlist ja skeemi eksport, andmelehtede otsing, telefoni abirakendus pildistamiseks, jälitamine läbi jadamisi detailide (kaitse, 0 Ω takisti, pool) koos järgmise võrguga, mõõdetud näitude värvikaart kogu plaadil, automaatne uuendaja, varundus või sünk (eraldi ADR), mitme joonistuse tugi ühele ühendusele, manused (andmelehe joonis komponendile), AI otseühendus (MCP), äpi oma tekstituvastus (OCR) ja AI ettepanekud ühendustele ([ADR-007](adr/ADR-007-ai-kasutaja-enda-vestluses.md)).
