# BB: jooksev seis ja üleandmine

Uuendatud: **2026-12-01**. See fail on lühike hetkeseis, kuni 80 rida. Ajalugu on Git-is, kaartidel ja verstapostide üleandmistes ([docs/README](README.md)). Kontrolli väiteid Git-i vastu.

## Rollid

Claude on arhitekt ja Codex on ehitaja; tööriistu ehitab ka Astra põhikaustas (`tooling/`). [Tööjaotus](07-teekaart.md#rollid) ja [töövõte](WORKFLOW.md).

## Avaldatud

| Versioon | Verstapost | Kuupäev | Märkus |
|---|---|---|---|
| [`v0.10.0`](https://github.com/Fuuduuu/BB/releases/tag/v0.10.0) | M3 mõõtmine ja remont | 2026-12-05 | [M3-15](tasks/M3-15.md) vastu võetud `64e516c`, v0.10.0 välja antud. |
| [`v0.9.0`](https://github.com/Fuuduuu/BB/releases/tag/v0.9.0) | M2.4 skeemi juhtmed, võrgusildid ja mõõtmine skeemilt | 2026-12-01 | Liidetud `dbdfda4`. Main-haru ja sildi CI läbisid. Windows x64 MSI on avaldatud ja kasutaja suitsukatse läbis 6/6. [Üleandmine](plans/M2-4-uleandmine.md#v090-avaldamise-seis) |
| `v0.8.0` | M2.3 skeemi sümbolid ja paigutus | 2026-11-28 | liidetud `4ed9e25`, silt `v0.8.0`; memo-parandus tõstis skeemi lohistuse 58,53 fps-ni ja kõik seitse jõudluspiiri täitusid; näidisfail `v0.8.0`; kasutaja suitsukatse „Kõik toimis“, kaks tähelepanekut (NC-tähis, komponendi info) M2.4 plaani |
| `v0.7.0` | M2.2b korpuste kuju ja mõõtkava | 2026-11-26 | liidetud `02ac941`, versioon `419ab44`, silt `v0.7.0`; Astra auditi parandused M2-2b-6–7; näidisfailid `v0.6.0` ja `v0.7.0`; kasutaja vastas suitsukatse järel „korras“, samme ja 50 jala aega ei raporteeritud |
| `v0.6.0` | M2.2 piiksumisrežiim ja ühenduse tase | 2026-11-24 | liidetud `3b5a65c`, silt `v0.6.0`; viis jõudluspiiri aktsepteeris kasutaja; kasutaja katse oma fotoga andis tagasiside suuruste ja korpuste graafika kohta, piiksu samme ja kasutuskatset ei raporteeritud |
| `v0.5.0` | M2.1 ühendused ja võrgud plaadil | 2026-11-20 | liidetud `92f001c`, silt `v0.5.0`; Astra sõltumatu ülevaatuse parandused M2-1-12–14; kasutaja suitsukatsed 12/12 ja 6/6 oma plaadi fotoga |
| `v0.4.0` | M1.4 suurus, joondus, oma jalad ja jõudlus | 2026-11-19 | liidetud `7e37c59`, silt `v0.4.0`; kasutaja suitsukatse 12/12 oma tiheda plaadi fotoga |
| `v0.3.0` | M1.3 tööpind, valik, korpuste teek | 2026-11-17 | liidetud `6fa7a85`, silt `a995825`; kasutaja oma fotoga kontroll jäi vahele, ehitaja sünteetiline suitsukatse 10/12 |
| `v0.2.0` | M1.2 foto ja kalibreerimine | 2026-11-14 | |
| `v0.1.1` | M1.1 komponent fotol ja mõõtmine | 2026-11-10 | |
| `v0.1.0` | M0 vundament | 2026-11-09 | |

Iga verstaposti tõendid on teekaardi olekureal ([07](07-teekaart.md)) ja plaani vastuvõtutabelis.

## M2.4 väljalase ja M3 ettevalmistus

**Järgmine samm enne M3.** Tehnik proovib mõõtmist päris sondidega ning võtab 50 jala kaardistamise aja. [Töölauakatse juhend](plans/M2-4-toolauakatse.md)

**Ehitajakatse (kasutaja 2026-12-01).** Astra ehitab raja A kaardi [M3-0](tasks/M3-0.md) (esimene „Näita skeemil“ sobitab suumi, leid 13) harus `astra/m3-0`. Arhitekti ülevaatus 2026-12-01: **sobib**, esimesel katsel ja 13 minutiga. Vastu võetud `0fba2cf`, haru CI roheline, liidetud `main`-i `048f883` (kasutaja luba 2026-12-01).

**Kasutaja tagasiside tööpinnalt (2026-12-01).** Kaks raja A kaarti, mida saab ehitada korraga, sest neil pole ühiseid faile: [M3-1](tasks/M3-1.md) kalibreerimine sentimeetrites ja [M3-2](tasks/M3-2.md) infomull hõljumisel, kompaktne ja poolläbipaistev. M3-2 (Astra, haru `astra/m3-2`): arhitekti ülevaatus 2026-12-02 **sobib**, esimesel katsel ja umbes 5 minutiga. Vastu võetud `0f5ce02`, haru CI roheline, liidetud `main`-i `a383344` (kasutaja luba 2026-12-02). M3-1 (Sol, haru `codex/m3-1`): arhitekti ülevaatus 2026-12-02 **sobib**, esimesel katsel. Vastu võetud `b69340f`, haru CI roheline, liidetud `main`-i `421e57c` (kasutaja luba 2026-12-02).

**Teemakaart (kasutaja 2026-12-02).** [M3-3](tasks/M3-3.md) kuld-must tume teema, rada A: arhitekti ülevaatus 2026-12-02 **sobib**, kasutaja kinnitas kujunduse. Vastu võetud `5003473`, haru CI roheline, liidetud `main`-i selle liitmise commit'iga (kasutaja luba 2026-12-02). [M3-4](tasks/M3-4.md) kompaktne vasak paneel (Sol, rada A): üks parandusring (240 px tihedustesti ootused), vastu võetud `cff6635`, haru CI roheline, kasutaja kinnitas kujunduse, liidetud `main`-i käsuga `pnpm bb-merge` (2026-12-03). [M3-5](tasks/M3-5.md) puhas foto piilumine `S`-klahvi või nupuga (rada A): arhitekti ülevaatus 2026-12-03 **sobib** esimesel katsel, vastu võetud `af2a340`, haru CI roheline, liidetud käsuga `pnpm bb-merge` raja A alalise loaga.

**M3 plaan (2026-12-03).** [Teostusplaan](plans/M3-mootmise-taisvoog-ja-remont.md) on kinnitatud (kasutaja 2026-12-03, O1–O7): 11 ülesannet viies osas (mõõtmise tuum, käsupalett, remont, töölauakatse järel, vastuvõtt `v0.10.0`). Osa D algab pärast tehniku töölauakatset, mis peab olema tehtud enne osa C lõppu. [M3-6](tasks/M3-6.md) (`parseReading` takistusele, dioodile ja `OL`-ile, rada A): arhitekti ülevaatus 2026-12-03 **sobib** esimesel katsel, vastu võetud `976e3e7`, haru CI roheline, liidetud käsuga `pnpm bb-merge` raja A alalise loaga. [M3-7](tasks/M3-7.md) (hindamine 04 järgi, rada B): **sobib** esimesel katsel, vastu võetud `25bdee9`, haru CI roheline, liidetud kasutaja loaga. [M3-8](tasks/M3-8.md) (takistus, diood ja hinnang ekraanil, rada B): **sobib** esimesel katsel, vastu võetud `129946e`, haru CI roheline, liidetud kasutaja loaga. [M3-10](tasks/M3-10.md) (filtrid, kahtlased, tolerants, 20 pinget klaviatuuriga, rada B): **sobib**, vastu võetud `186104b`, liidetud kasutaja loaga. [M3-11](tasks/M3-11.md) (remonditoiming ja mõõtmiste aegumine, rada B): **sobib** esimesel katsel, vastu võetud `7c0c6bd`, liidetud kasutaja loaga. Kasutaja 2026-12-04: osa D lükkub edasi, M3 lõpetavad M3-13…15; järgmine on [M4 õpetaja](plans/M4-opetaja-suund.md). [M3-12](tasks/M3-12.md) (kahjustatud alad ja remondilogi, rada A): **sobib** esimesel katsel, vastu võetud `3e3f734`, liitis ehitaja reegli 13 järgi.

2026-12-04: [M3-14](tasks/M3-14.md) vastu võetud: „Mõõda uuesti“ taastab mõõtmise toiteoleku.

2026-12-05: [M3-9](tasks/M3-9.md) vastu võetud: käsupalett `Ctrl+K` plaadil ja skeemil.

2026-12-05: [M3-13](tasks/M3-13.md) vastu võetud: kiirklahvide abi `?` plaadil ja skeemil.

2026-12-05: [M3-16](tasks/M3-16.md) vastu võetud: valik suurel plaadil ei ehita tabamisindeksit (mediaan 63,4 ms).

2026-12-05: [H-1](tasks/H-1.md) vastu võetud `34c9ff0`.

H-2 vastu võetud (`5fc2a08`): vigase projekti teade, avamise logi, AltGr, võrgukirjeldus mõõtmisel üks kord. Tihedal plaadil käsust kaadrini 220/121 ms (piir 100 ms); jõudluskaart on ettepanekuna kasutaja otsustada.

K-1 vastu võetud (`e011bf9`): graafiitteema, eraldi fookustoken, türkiissinine valik, soe skeemipaber.

K-2 vastu võetud (`2787294`): üks vasakpaneel Teek · Plaat · Valitud, lõuend mõõtmisel ja remondil +324 px. Kujundusvoor lõpetatud.

M4-1 vastu võetud (`d3f674f`): õpetaja moodul, tunnileping, tagasivõetav vahelejätt, sõltuvusreegel.

M4-2 vastu võetud (`61a6ba1`): õpetaja tunnikaart „Valitud“ all, paletipanus, harjutusplaat ja esimene tund kuni J1 jalani; kasutaja kinnitas kujunduse. Järgmised: M4-2b, M4-2c ja M4-2 inimkatse. Enne M4-3 mustandit kirjutab arhitekt plaani tunni kujundusreeglid. Enne `v0.11.0` silti teeb Gemini kolm ringi ([M4 plaan, M4-5](plans/M4-opetaja.md#m4-5--vastuvõtt-v0110--rada-b)).

M4-2b vastu võetud (`5012158`): võrgusilt säilib asendussõlmel, jalakaart puhastub, piiks tõendab teed üle vahejala, küljevahetuse sõlm skeemi jala otsas, raja alustus ja vale kihi hoiatus, eemaldamine ja area vahetus ei jäta nähtamatut joonist. Järgmised: M4-2c ja M4-2 inimkatse.

H-3 vastu võetud (`11b679b`): kaks E2E testi ootavad stabiilset paigutust ja salvestuse lõppu; main-i CI taas roheline.

M4-2c vastu võetud (`44eb74a`): must sond valib jala ka sildi, käepideme või käänupunkti alt, võrgu vahekaart näitab takistust ja dioodi, näit loeb 10K, 4K7 ja 4R7 ning pinge ja dioodi k/M on vigased, remondi eemaldamine jätab mõõtmise aegunuks, kui hilisem remont seda endiselt mõjutab. Järgmine: M4-2 inimkatse, siis tunni kujundusreeglid ja M4-3.

Tunni kujundusreeglid kinnitatud (kasutaja 2026-12-07, [M4 plaan](plans/M4-opetaja.md#tunni-kujundusreeglid--m4-3-m4-4-ja-v2)): tunnikaardi teksti piirid, vihjeredel küsimus → koht → vastus, „Kuidas“ kahaneb kolmel tasemel, põhjendamisküsimus tunni lõpus ja M4-2 nelja märkuse lahendused. M4-2 inimkatse (kasutaja 2026-12-07): esimene tund sobib, takerdumiskohti ei teatatud. Järgmine: Codexi M4-3 kaardimustand.

**Hooldusvoor enne M4-1 (kasutaja 2026-12-05).** Arhitektuuri tervisekontroll (Codex, `fbe2469`) ja Gemini disainiülevaade: arhitektuur on terve, 400 rea piir ei ole läbiv probleem. Pärast `v0.10.0`-i tulevad kaks kaarti, seejärel M4-1. **H-1 · Andmete kaitse (rada B):** samal sekundil lisatud foto jõuab varukoopiasse (auditi leid 09; impordi → sulge kohe → taasta), taastamise dialoog eelistab sama `file_id`-ga koopiat ja märgib teised eraldi, salvestuse lühike kordus Windowsi faililukustuse korral (kontrollida SQLite'iga vajadust), CI kontrollib kõigi väljalaskefailide dokumente, failiteed täpitähtede, tühikute ja pika teega. **H-2 · Veateated, klaviatuur, kordustöö (rada A):** vigane BB-fail ja võõras fail eristuvad ning põhjus jõuab logisse, AltGr ei käivita `Ctrl` kiirklahve, võrgud arvutatakse mõõtmise kohta üks kord koos ümberarvutuste loenduri testiga, ühekordne mõõtmine suurel plaadil (mõõtmise lisamine ja mõõtesiltide paigutus; piiri ületamisel eraldi kaart). M4 kaartidesse: paari tõend mõõtmise ID-ga (M4-3/M4-4) ja „Ava“ ühine muster (M4-2). Failide jagamine, API kitsendamine ja nimed tehakse siis, kui faili niikuinii muudetakse.

**Kujundusvoor pärast H-2-te, enne M4-2-te (kasutaja 2026-12-05).** Kaks raja A kaarti, kumbki kasutaja visuaalse vastuvõtuga. **K-1 · Graafiithall teema:** messingukarva rõhk aktiivsele tööriistale, türkiissinine valitud kontaktile (eristub plaadi kuldsetest padjanditest), skeemi soe paberitoon heledas teemas; eelvaated „Helipult A4“ (Codex 2026-12-05, avaleht, plaat, mõõtmine, skeem, remont). **K-2 · Üks paneel vasakul:** parem kontekstipaneel kolib vasakule, vahekaardid „Teek · Plaat · Valitud“; lõuendil valimine ei vaheta vahekaarti (täpp „Valitud“ peal), jalal `M` avab „Valitud“ ja Mõõda-ploki. K-2 peab olema enne M4-2-te, sest õpetaja paneel tuleb samasse paneeli. Kasutaja kinnitas mõlemad eelvaated 2026-12-05 (`output/mockup/k2/`, mõõtmisel ja remondil lõuend +269 px) kahe täpsustusega: ühise paneeli vaikelaius on sama mis praegusel vasakul paneelil (plaadivaade ei kaota ruumi) ja valitud jala mõõtmised jäävad Mõõda-ploki alla „Valitud“ vahekaardil. Kaardimustandid K-1 ja K-2 kirjutab Codex.

**Töövoog (kasutaja 2026-12-02).** Ehitaja teeb commit'i ja push'i oma harule koos kaardi üleandmisega, et haru CI jookseks ülevaatuse ajal ([reegel 11](tasks/README.md#reeglid)). Vastuvõtt on üks liitmise commit `main`-is: kood, ülevaatus, kaardi päis ja STATUS. Raja A liitmine on alalise loaga ([ARHITEKT §6](ARHITEKT.md#6-commit-liitmine-väljalase)). Kehtib alates M3-5-st ja tööriistakaartidest; M3-4 lõpetatakse vana korra järgi. [TOOL-3](tasks/TOOL-3.md) (CI ei käivitu ainult dokumente muutva push'i peale) on vastu võetud `456d808` ja liidetud raja A alalise loaga, haru CI roheline. Filter töötab: ainult dokumente muutva commit'i `08e622e` push ei käivitanud CI-d (2026-12-03). [TOOL-2](tasks/TOOL-2.md) (`pnpm bb-merge`, vastuvõtt kahe käsuga) on vastu võetud `ab7e72d` pärast üht parandusringi ja liidetud raja A alalise loaga.

- M2.3 on liidetud `main`-i `4ed9e25` (2026-11-28) ja avaldatud sildiga `v0.8.0`. Kaardid [M2-3-1](tasks/M2-3-1.md)–[M2-3-7](tasks/M2-3-7.md), jõudlus, näidisfail ja kasutaja suitsukatse on [M2.3 üleandmises](plans/M2-3-uleandmine.md). `main`-is läbisid `pnpm check` 1782/1782, vorming, API ja E2E 51/51; Rusti kood on sama mis harus (108/110). Sildi CI jooks oli push'i järel pooleli; tulemust arhitekt ei näinud.
- [M2.4 plaan](plans/M2-4-skeemi-juhtmed-ja-sildid.md) on kinnitatud (kasutaja 2026-11-28, O1–O7). Kaart [M2-4-1](tasks/M2-4-1.md) (rada B, haru `codex/m2-4`) on vastu võetud `6d6370a` (2026-11-28): kihireegel, tootmise tüübiprojekt ja ühine võrguinfo. Täisring läbis (1787 Vitesti, 51 E2E, 108/110 Rusti). Kaart [M2-4-2](tasks/M2-4-2.md) (rada A: komponent ja jalad kujunduses v2, selge NC) on vastu võetud `1a8a4af` (2026-11-28; 1791 Vitesti, 52 E2E). Kasutaja kinnitas kujunduse („Kinnitan nii“, kere täide 62 %). Kaart [M2-4-2b](tasks/M2-4-2b.md) (näidupillid jala real, 16 px tähis, „?“ märk) on vastu võetud `d29c461` (2026-11-28; 1796 Vitesti, 53 E2E; kasutaja kinnitas kujunduse). Kaart [M2-4-2c](tasks/M2-4-2c.md) (rada A: infomull plaadil ja skeemil, kursori jälgimine, moodulite HUD) on vastu võetud `6aab7c2` (2026-11-28; 1800 Vitesti, 54 E2E; kasutaja kinnitas kujunduse). M2.4 ülesanne 2 on valmis. Kaart [M2-4-3](tasks/M2-4-3.md) (rada A: teegi ikoonid, mõõduread, nummerdatud eelvaade) on vastu võetud `35d0c2e` (2026-11-28; 1804 Vitesti, 55 E2E; kasutaja kinnitas kujunduse). Kasutaja tähelepanekute osa (ülesanded 2–3) on valmis. Kaart [M2-4-4](tasks/M2-4-4.md) (rada B: ühendused skeemil ja plaadi haru, leid 03) on vastu võetud `69b20da` (2026-11-29; 1809 Vitesti, 56 E2E, 108/110 Rusti). Kaart [M2-4-5](tasks/M2-4-5.md) (rada B: skeemi juhtmetööriist, kahe vaate haru ja ühenduse esiletõst) on vastu võetud `f716a2b` (2026-11-29; Astra otsus „sobib“, 1816 Vitesti, 57 E2E, 108/110 Rusti). Kaart [M2-4-5b](tasks/M2-4-5b.md) (rada B: juhtmete muutmine skeemil) on vastu võetud `2553ea5` (2026-11-29; Astra otsus „sobib“, 1820 Vitesti, 58 E2E, 108/110 Rusti; kasutaja proovis ja kinnitas „Jah, sobib“). Enne M2-4-6 tõstis [CI ajapiiri parandus](plans/M2-4-ilma-arhitektita.md#arhitekti-korraldus-ci-roheliseks-2026-11-29-kasutaja-nõusolek) ainult testi `synthetic_board_is_deterministic_for_seed` ajapiiri 5 s pealt 30 s peale (`5f60c42`, Astra otsus „sobib“). `pnpm check` ja `pnpm coverage` läbisid mõlemad 1820 testi. [CI jooks 46261304802](https://github.com/Fuuduuu/BB/actions/runs/46261304802) läbis kõik tööharu kontrollid, sh vormingu, E2E, Rusti vormingu, Rusti testid ja Clippy. Kaart [M2-4-6](tasks/M2-4-6.md) (rada A: skeemi võrgusildid ning toite- ja maandussümbolid) on vastu võetud `097ea59` (2026-11-29; Astra otsus „sobib“, 1824 Vitesti, 59 E2E). [CI jooks 46267673266](https://github.com/Fuuduuu/BB/actions/runs/46267673266) läbis kõik tööharu kontrollid, sh katvuse, E2E, Rusti testid ja Clippy. Kaart [M2-4-7](tasks/M2-4-7.md) (rada A: mõõtmine ja piiks skeemilt) on vastu võetud `6f780e1` (2026-11-29; Astra otsus „sobib“, 1828 Vitesti, 60 E2E). [CI jooks 46285035232](https://github.com/Fuuduuu/BB/actions/runs/46285035232) läbis kõik tööharu kontrollid. Rustis läbis 108 testi ja 2 jäid vahele. Kuni arhitekti kasutusmaht taastub, ehitab Codex ja kontrollib Astra ([töökord](plans/M2-4-ilma-arhitektita.md)). Kasutaja kinnitas liitmise ja sildi 2026-12-01. Plaanis on kaheksa ülesannet: ettevalmistus (leiud 04, 09, 10), komponendi kujundus v2 koos infomulli ja NC-ga, teegi ikoonid, ühendused ja kahe vaate haru (leid 03), juhtmed `W`, sildid ja toitesümbolid, mõõtmine skeemilt ning vastuvõtt `v0.9.0`. Kasutaja M2.3 suitsukatse tähelepanekud ([tulemus](plans/M2-3-uleandmine.md#suitsukatse-tulemus)) lahendab [komponentide kujundus v2](design/komponendid-v2/kujundus-v2.md), mille kasutaja võttis plaani 2026-11-28: näidud jäävad lõuendile pillidena, detailinfo on mullis ja NC on mõlemas vaates selge.
- [M2-4-8](tasks/M2-4-8.md) on Astra kontrollitud parandusringi võrdluskandidaat. Võrdluskandidaadi commit on `d8d9abc`. [GitHubi CI jooks 46294835673](https://github.com/Fuuduuu/BB/actions/runs/46294835673) läbis kõik tööharu kontrollid. Raja B täisring läbis (1829/1829 ühiktesti, 62/62 brauseritesti, 108/110 Rusti testi ja 3/3 kaarditesti). Lohistuse mediaan jäi plaadil 34,78 fps (piir 41,32) ja skeemil 34,28 fps (piir 45). [Tõendid ja katsed](plans/M2-4-uleandmine.md). [M2-4-9](tasks/M2-4-9.md) läbis Astra ülevaatuse ja raja B täisringi (1832 ühiktesti, 63 E2E, 108 Rusti testi, kaks vahele jäetud). Commit `f9c60d5` on tööharus. [GitHubi CI jooks 46299401235](https://github.com/Fuuduuu/BB/actions/runs/46299401235) läbis kõik tööharu kontrollid. [M2-4-10](tasks/M2-4-10.md) läbis tööpuus Astra ülevaatuse. Täisringis 1836/1836 ühiktesti, 64/64 brauseritesti, 108/110 Rusti testi (2 vahele jäetud) ja 5/5 kaarditesti. Sünteetiline projekt avanes Tauris õigete juhtmeotste ja alumise vaskkihiga. Commit `1a89cc5` on tööharus. [GitHubi CI jooks 46305135662](https://github.com/Fuuduuu/BB/actions/runs/46305135662) läbis kõik tööharu kontrollid. [M2-4-11](tasks/M2-4-11.md) läbis Astra sõltumatu ülevaatuse. Commit `dcc9da5` on harus `codex/m2-4`. [GitHubi CI jooks 46310080293](https://github.com/Fuuduuu/BB/actions/runs/46310080293) läbis kõik tööharu kontrollid. Raja A täisring läbis (1838/1838 ühiktesti, 65/65 brauseritesti ja 3/3 kaarditesti). Igal eraldi joonistatud toite- või maandusrühmal on oma märk. Silt ja märk järgivad lohistuse eelvaadet. [M2-4-12](tasks/M2-4-12.md) on vastu võetud `faf97e6`. [GitHubi CI jooks 46477692632](https://github.com/Fuuduuu/BB/actions/runs/46477692632) läbis kõik tööharu kontrollid. [Plaadi parandusring](tasks/M2-4-12.md#plaadi-parandusringi-üleandmine) kinnitas komponendikihi taaskasutuse kasu. Tauri lõppjooksude lohistuse mediaan skeemil 58,06 fps (piir 45) ja plaadil 37,70 fps (piir 41,322), puudu 3,63 fps. Raja B täisring läbis (1838/1838 ühiktesti, 65/65 brauseritesti, 108/110 Rusti testi ja 5/5 kaarditesti). Kasutaja sai komponendi oma plaadil esimesel katsel paika. Plaadi lohistuse ja 1132,5 ms valmimisaja erand kehtib v0.9.0 jaoks. [Otsus](tasks/M2-4-12.md#kasutaja-katse-ja-väljalaskeotsus) [Kontrollitud leiud ja tööjärg](plans/M2-4-gemini-parandusring.md)
- [v0.9.0 lõppkandidaat](plans/M2-4-uleandmine.md#v090-lõppkandidaat) on ehitatud puhtalt commit’ilt `faf97e6`. Raja B täisring, M2-4-8 mõlemad kahe vaate testid ja sünteetiline EXE suitsukatse läbisid. Kolme kehtiva Tauri jooksu mediaan oli plaadi lohistusel 40,22 fps ja skeemi lohistusel 53,86 fps. Kasutaja kinnitas 30.11.2026 plaadi nihutamise, mõlema vaate suumi ja suumi rahunemise proovi tulemusega „all pass“. Nende mõõtude kõrvalekalded on v0.9.0 jaoks vastu võetud. Kasutaja kinnitas ka [kuue sammu suitsukatse](plans/M2-4-uleandmine.md#kasutaja-suitsukatse) läbimist. Kasutaja kinnitas 2026-12-01 haru `codex/m2-4` liitmise `main`-i ja `v0.9.0` sildi avaldamise.
- [Sünteetilises töölauakatses](plans/M2-4-uleandmine.md#sünteetiline-töölauakatse) säilisid paigutused, rajad ja kordusnäit. 50 piiksuga saadi 50 õiget kirjet ja 25 oodatud ühendust. Enne M3 on ootel [tehniku töölauakatse](plans/M2-4-toolauakatse.md) ja ajavõtt füüsiliste sondidega. GND-soovitus, ühe käega mõõtmine ja foto piilumine on [teekaardil](07-teekaart.md#m3--mõõtmise-täisvoog-ja-remont).
- Leid 13 (algfaili taastamine) läheb järgmisele salvestuse kaardile.
- Lahtine: salvestuse leiud 04–06 ning lühinimega tee normaliseerimine (`absolute()`, M2-1-12 CI järelparandus) järgmisele salvestuse kaardile, hiljemalt M4.3.
- Astra [arhitektuuriaudit](review/2026-11-27-arhitektuuri-audit-cbd4d42.md) tipul `cbd4d42` (kasutaja tellis selle 2026-11-27 verstaposti keskel erandina) andis 22 leidu: 1 P1, 15 P2 ja 6 P3. Ümberehitust ei tule. P1 ja leiud 01, 02, 06 ja 17 parandati M2.3-s ([üleandmine](plans/M2-3-uleandmine.md)); ülejäänud leidude sihtkohad (M2.4, M3, salvestuse kaart) on auditi triaažis.
- Pärast M2.4 tuleb eraldi teemakaart: kuld-must tume teema Astra prototüübist (kasutaja 2026-11-28). Tingimused on failis [teema must ja kuld](design/teema-must-kuld/teema-must-kuld.md).
- Astra tööriistad: leid 25 (kaardikontroll ei tohi nõutud testi vaikselt välja jätta), seejärel 26–30. Lisaks: `pnpm proof M1-3-10 --worktree` J29 kontroll salvestab praeguses `main`-is 0/8 fototeisendust (leitud M3-3-s, kordub vana paletiga).
- 02 § 16 ja § 6.2 kasutavad pööramiseks `R`/`Shift+R`-i (O2). 03 § 7.3 kirjeldab M1-4-10 sildi külje valikut.

## Kehtivad otsused, mis pole veel koodis näha

- Failivorming ei muutu ilma kasutaja loata (M1.3 O2).
- SVG jääb lõuendi aluseks. M1.4 kordusmõõtmine täitis eelarve, seega jalgade Canvas-kihti ei tehta ([M1-4-11](tasks/M1-4-11.md)).
- PNG-eksport (M4) komponeeritakse veebivaates; fotoprotokoll saab tootmises oma päritolu CORS-päise.
- Windowsi eelkontroll jääb kasutaja suitsuloendiks; uut automaatikat ei lisata.
- `Tab` liigub vormis; järgmine jalg on `Alt+↓` (kasutaja 2026-11-15).
- Koodi commit, silt ja liitmine vajavad kasutaja luba sammu kaupa; dokumentide commit'id `main`-i on alalise loaga; push käib commit'iga kaasas ([ARHITEKT §6](ARHITEKT.md)).
- Ehitaja kohandab olemasolevat testi mehaaniliselt küsimata ning teeb otsuste kaardi, commit'i sõnumi mustandi ja versiooni tõstmise ise ([kaartide reeglid 9–10](tasks/README.md#reeglid), kasutaja 2026-11-27).
- Lahtised tööd järgmistele verstapostidele on M1.4 plaani jaotises „Mis jääb järgmistesse plaanidesse“.

## Kasutaja otsustada

- Otsust vajab: koodiallkirjastamine enne laiemat jagamist (v1.0 tingimuslik, A2).
- Otsust vajab: ARHITEKT §7 saab tööpuu-seansi lõksu (md-auditi ettepanek 2026-11-17). `@`-import on tehtud: CLAUDE.md laadib ARHITEKT-i seansi algul (kasutaja 2026-12-03).
- Koristamiseks (kasutaja võib kustutada): `%TEMP%\bb-m2-1-katse\`, `%TEMP%\bb-m1-4-katse\` (pärast varukoopia kontrolli), `%TEMP%\bb030-m1411\`, `%TEMP%\bb-m1-3-katse\v0.2.0-worktree\` ja `%TEMP%\bb-m1-2-katse\v0.1.1-worktree\`.

## Tööriistad

- [`pnpm bb-review-card <ID>`](tasks/README.md#kaardi-ülevaatus-ühe-käsuga) seob kaardi testinimed käigu tulemustega; [`pnpm proof M1-3-10`](tasks/README.md#m1-3-10-brauseritõend) kordab näitude brauserikatset mõlemas teemas.
- J29 tõend mõõdab nähtavust SVG nähtava konteineri järgi, nii et servapuhver seda ei lõdvenda (Astra 2026-11-17, `tooling/proof/proof.test.ts`).
- Oskused: [salvestuse ülevaatus](../tools/skills/bb-review-storage/SKILL.md) ja [foto ja lõuendi joondus](../tools/skills/bb-check-canvas/SKILL.md); valik [SKILLS-is](SKILLS.md).
- [BB MCP server](../tools/mcp-bb/README.md): Git-i ja seisu vaade, dokumentide lugemine ja kontroll. Dokumendikontroll pole CI-s; käivita `bb_check_docs` pärast dokumentide muutmist.
- CI (`.github/workflows/ci.yml`): `check`, `coverage`, `format:check`, e2e, Rusti `fmt`/`test`/`clippy`; `main` ja `v*` siltidel ka `.msi` ja Release. `gh` on sisse logitud.

## Arenduskeskkond

- Node.js **26.13.0**, npm **11.20.0**, Corepack **0.36.0**, pnpm **12.18.0** (täpne versioon on lukustatud projektis).
- Rust/Cargo **1.99.1** (`stable-x86_64-pc-windows-msvc`) koos `rustfmt`-i ja `clippy`-ga; C++ Build Tools 2022, Windows SDK **10.0.26100.0**, WebView2 **157.0.4341.42**.
- Eraldi Python **3.13.17**; Codexi ja Claude'i `bb` server kasutab seda.
- Playwright **1.65.0** Chromium ja Playwright CLI **0.1.23**.
- Põhikausta `cargo test` võib SQLite'i kompileerimisel kukkuda (`cl.exe` D8050); Rusti kontrolli Codexi tööpuus ([ARHITEKT §7](ARHITEKT.md)).
- Gemini CLI `0.67.0` leiab BB MCP seadistuse, kuid kausta usaldamine ja sisselogimine on kasutaja teha.
