# BB: jooksev seis ja üleandmine

Uuendatud: **2026-12-11**. See fail on lühike hetkeseis, kuni 80 rida. Ajalugu on Git-is, kaartidel ja verstapostide üleandmistes ([docs/README](README.md)); enne lühendamist oli täistekst commit'is `d5b0fbb`. Kontrolli väiteid Git-i vastu.

## Rollid

Claude on arhitekt ja Codex on ehitaja; tööriistu ehitab ka Astra põhikaustas (`tooling/`). [Tööjaotus](07-teekaart.md#rollid) ja [töövõte](WORKFLOW.md).

## Avaldatud

| Versioon | Verstapost | Kuupäev | Märkus |
|---|---|---|---|
| [`v0.11.1`](https://github.com/Fuuduuu/BB/releases/tag/v0.11.1) | Parandusväljalase: käsk läheb õigele sihtmärgile | 2026-12-12 | [H-4](tasks/H-4.md) vastu võetud `08a68f9`, liitmine ja silt `98774f7` |
| [`v0.11.0`](https://github.com/Fuuduuu/BB/releases/tag/v0.11.0) | M4 õpetaja: toiteta õpitee | 2026-12-12 | [M4-5](tasks/M4-5.md) vastu võetud `0f3b56d`, silt M4-5m liitmisel `d2bc031` |
| [`v0.10.0`](https://github.com/Fuuduuu/BB/releases/tag/v0.10.0) | M3 mõõtmine ja remont | 2026-12-05 | [M3-15](tasks/M3-15.md) vastu võetud `64e516c` |
| [`v0.9.0`](https://github.com/Fuuduuu/BB/releases/tag/v0.9.0) | M2.4 skeemi juhtmed, sildid, mõõtmine skeemilt | 2026-12-01 | liidetud `dbdfda4`, suitsukatse 6/6 ([üleandmine](plans/M2-4-uleandmine.md#v090-avaldamise-seis)) |
| `v0.8.0` | M2.3 skeemi sümbolid ja paigutus | 2026-11-28 | liidetud `4ed9e25` |
| `v0.7.0` | M2.2b korpuste kuju ja mõõtkava | 2026-11-26 | liidetud `02ac941` |
| `v0.6.0` | M2.2 piiksumisrežiim ja ühenduse tase | 2026-11-24 | liidetud `3b5a65c` |
| `v0.5.0` | M2.1 ühendused ja võrgud plaadil | 2026-11-20 | liidetud `92f001c` |
| `v0.4.0` | M1.4 suurus, joondus, oma jalad, jõudlus | 2026-11-19 | liidetud `7e37c59` |
| `v0.3.0` | M1.3 tööpind, valik, korpuste teek | 2026-11-17 | liidetud `6fa7a85` |
| `v0.2.0` | M1.2 foto ja kalibreerimine | 2026-11-14 | |
| `v0.1.1` | M1.1 komponent fotol ja mõõtmine | 2026-11-10 | |
| `v0.1.0` | M0 vundament | 2026-11-09 | |

Iga verstaposti tõendid on teekaardi olekureal ([07](07-teekaart.md)) ja plaani vastuvõtutabelis.

## Praegu: M4 õpetaja

[M4 plaan](plans/M4-opetaja.md). Enne M4-t vastu võetud: M3 (`v0.10.0`), hooldusvoor H-1 ja H-2, kujundusvoor K-1 ja K-2; üksikasjad on kaartidel.

- Vastu võetud: [M4-1](tasks/M4-1.md) `d3f674f` (tunnileping, vahelejätt), [M4-2](tasks/M4-2.md) `61a6ba1` (tunnikaart, harjutusplaat, esimene tund), [M4-2b](tasks/M4-2b.md) `5012158` (kaardistuse täpsus), [M4-2c](tasks/M4-2c.md) `44eb74a` (mõõtmise täpsus), [H-3](tasks/H-3.md) `11b679b` (kaks E2E testi stabiilseks, main-i CI roheline), [M4-3a](tasks/M4-3a.md) `8a0a8b0` (õpetajakast vahekaartide kohal, vihjeredel, „Kas see?“ kinnitus, merevaigused märgid), [M4-3b](tasks/M4-3b.md) `6e709c3` (maandus- ja läbivustund, maandusvalija, punane ja must sondimärk), [M4-3c](tasks/M4-3c.md) `3aa3805` (ühenduse ja raja tund, harjutusfoto tuvastus sisu järgi, generaator `tooling/` all), [M4-3d](tasks/M4-3d.md) `cb64cf1` (märkide sildid väldivad tähiseid ja jalanumbreid, juhtjoon), [M4-4](tasks/M4-4.md) `c71389d` (Ohutustõend: toiterööbas × maa tabel, rööbastevaheline lühisekahtlus, kontroll-loend ilma pingestamiseta), [M4-5](tasks/M4-5.md) `0f3b56d` (läbiv õpetaja test, fookus tunni lõpetamisel, katseprotokolli vorm, versioon 0.11.0), [M4-5b](tasks/M4-5b.md) `98f41a6` (rollikonfliktiga toitevõrk ohutustabelis, remondi eemaldamise laiem aegumisreegel), [M4-5c](tasks/M4-5c.md) `2ec5ffe` (Õpetaja nupp avab ja peidab kasti, peidetud navigaatoriga avab esimene vajutus), [M4-5d](tasks/M4-5d.md) `fab8e78` (Õpetaja kast mahutab tunni kerimata ka pika Teegi kõrval), [M4-5f](tasks/M4-5f.md) `4d7665b` (toitepesa kere laius, pikkus ja jalgade vahe muudetavad, vana fail muutumatu), [M4-5e](tasks/M4-5e.md) `eb830b1` (mõõtkavatund, pööramise rida, äratundmise mull), [M4-5i](tasks/M4-5i.md) `28e1381` (9 toiteta tundi tööpingi järjekorras), [M4-5h](tasks/M4-5h.md) `afccf00` (toitepunkt Teegis märgiga +, − või muu; Õpetaja eelistab pistikut, toitepunktide paar ei lõpeta tunde 7–8), [M4-5j](tasks/M4-5j.md) `be5a39e` (ohutu ettevalmistus, pidev piiks peatab toiteta õpitee, pistiku polaarsus nimedest, lõpus tehtud ja vahele jäetud), [M4-5k](tasks/M4-5k.md) `cc66910` (tund 0 silmaga ülevaatus, kahtlase koha meeldetuletus tunnis 4, 10 tundi), [M4-5l](tasks/M4-5l.md) `1b8ca31` (T5 peatus: näidud aja järgi, iga teadaolev + ja − paar), [M4-5m](tasks/M4-5m.md) `d2bc031` (toitepunkti märk järgib tüüpi, teegivorm näitab aktiivset paigutust), [H-4](tasks/H-4.md) `98774f7` (paremklõpsatud jalg, paneeli fookus peatab lõuendi klahvid, režiim mõõtmise mustandis, kordusmõõtmine lõpetab Piiksu, muutmata sildivorm ei kirjuta), [H-5](tasks/H-5.md) `5a43afd` (failitöö eraldi lõimel ja seansi kaupa lukus, asendus sulgeb käepideme ja kontrollib faili identiteeti, Windowsi tee tõstutundetu, tundmatu vea kood logis), [H-6](tasks/H-6.md) `eb4cfc0` (projektitoiming seotud algse seansiga, loobumine tõrjub käsud, A sulgemisviga eraldi teade, „Taaslae“ vabastab vanad seansid, hiline loomise või taaste viga ütleb asukoha, aken 1024 × 600), [H-7](tasks/H-7.md) `6f72fbf` (varukoopiad püsivad kella tagasinihkel, viited kaitsevad taastatavaid koopiaid koristuse eest, taaste keeldub puuduva fotoga, varunduse viga hoiatab salvestust katkestamata), [H-8](tasks/H-8.md) `f46dd23` (piilumise ajal vabastatud osuti tühistab algse žesti, klõps mitmikvalikus jätab ühe objekti, vigane ekraanimaatriks ei murra lõuendit, käetööriist nihutab vaadet nooltega 40 px).
- 2026-12-07: [tunni kujundusreeglid](plans/M4-opetaja.md#tunni-kujundusreeglid--m4-3-m4-4-ja-v2) R1–R5 kinnitatud. M4-2 inimkatse: esimene tund sobib. Õpetaja kasti kujundus kinnitatud ([disainilõuend](https://claude.ai/artifact/BgHvmrHenxkSarWPVXvfCf)).
- 2026-12-13: [ADR-007](adr/ADR-007-ai-kasutaja-enda-vestluses.md): AI töötab kasutaja enda vestluses. Äpp kopeerib pildi ja teksti ning võtab vastu kleebitud komponendiettepaneku, mille iga kandidaadi kasutaja kinnitab. M6 on kolm kaarti; eeltingimus on M4 vastuvõtt.
- M4-3 jagati kolmeks raja A kaardiks: [M4-3a](tasks/M4-3a.md) kast ja esiletõst, M4-3b maandus ja läbivus koos sondimärkidega, M4-3c ühendus, rada ja harjutusplaadi tuvastus.

**Järgmine:** hooldusvooru osa 2 „Lõuendi ja kesta vead“ (rada A, Gemini ring 3): [H-9](tasks/H-9.md) ühenduste joonistamine. Ülejäänud leiud jagunevad kaartideks H-10 kesta klaviatuur, vormid ja fookus, H-11 projektivahetus ja failitoimingud, H-12 joondus ja korpused ning H-13 tagasiside, foto ja eksport (kaardid kirjutamata). Osad 1 ja 1b (H-5, H-6, H-7) ning H-8 on tehtud. Teekaardi hooldusvoor, kuhu kanti Astra koodiauditi leiud ([paigutus](review/2026-12-12-astra-koodiaudit-445221e.md), kasutaja 2026-12-12). [Plaani](plans/M4-opetaja.md#m4-5--vastuvõtt-v0110--rada-b) ringid 1–3 tehti 2026-12-09; nende leiud parandas M4-5b või on teekaardis. M4 dokumendid on seotud (`a7124db`). Veaotsingu tunnid 10–14 on plaanimisel.

## Lahtised tööd järgmistele kaartidele

- M4-5 suitsuloendisse töölauarakenduses ümbernimetatud harjutusfoto äratundmine (fotoprotokolli kaudu räsi, M4-3c).
- M3 osa D lükkus edasi (kasutaja 2026-12-04). Ootel on [tehniku töölauakatse](plans/M2-4-toolauakatse.md) päris sondidega ja 50 jala ajavõtt.
- Salvestuse kaart, hiljemalt M4.3: leid 13 (algfaili taastamine), salvestuse leiud 04–06, lühinimega tee normaliseerimine (`absolute()`, M2-1-12).
- M4 kaartidesse: paari tõend mõõtmise ID-ga (M4-3, M4-4) ja „Ava“ ühine muster. Failide jagamine, API kitsendamine ja nimed tehakse siis, kui faili niikuinii muudetakse.
- Astra [arhitektuuriauditi](review/2026-11-27-arhitektuuri-audit-cbd4d42.md) ülejäänud leiud on auditi triaažis.
- Astra tööriistad: leid 25 (kaardikontroll ei tohi nõutud testi vaikselt välja jätta), seejärel 26–30. `pnpm proof M1-3-10 --worktree` J29 kontroll salvestab `main`-is 0/8 fototeisendust.

## Kehtivad otsused, mis pole veel koodis näha

- Failivorming ei muutu ilma kasutaja loata (M1.3 O2).
- SVG jääb lõuendi aluseks; jalgade Canvas-kihti ei tehta ([M1-4-11](tasks/M1-4-11.md)).
- PNG-eksport (M4) komponeeritakse veebivaates; fotoprotokoll saab tootmises oma päritolu CORS-päise.
- Windowsi eelkontroll jääb kasutaja suitsuloendiks; uut automaatikat ei lisata.
- `Tab` liigub vormis; järgmine jalg on `Alt+↓` (kasutaja 2026-11-15). Pööramine on `R`/`Shift+R` (02 § 16 ja § 6.2, O2).
- Ehitaja teeb commit'i ja push'i oma harule koos üleandmisega ning liidab arhitekti otsuse järel ([reeglid 11 ja 13](tasks/README.md#reeglid), `pnpm bb-merge`). Raja A liitmine ja dokumentide commit'id `main`-i on alalise loaga; raja B liitmine ja silt vajavad kasutaja luba ([ARHITEKT §6](ARHITEKT.md#6-commit-liitmine-väljalase)). Ainult dokumente muutev push CI-d ei käivita ([TOOL-3](tasks/TOOL-3.md)).
- Ehitaja kohandab olemasolevat testi mehaaniliselt küsimata ning teeb otsuste kaardi, commit'i sõnumi mustandi ja versiooni tõstmise ise ([reeglid 9–10](tasks/README.md#reeglid)).

## Kasutaja otsustada

- Koodiallkirjastamine enne laiemat jagamist (v1.0 tingimuslik, A2).
- Jõudluskaart: tihedal plaadil käsust kaadrini 220/121 ms, piir 100 ms ([H-2](tasks/H-2.md)); mõõtmisel arvesta M4-3d jalanumbrite takistusi.
- ARHITEKT §7 saab tööpuu-seansi lõksu (md-auditi ettepanek 2026-11-17).
- Koristamiseks (kasutaja võib kustutada): `%TEMP%\bb-m2-1-katse\`, `%TEMP%\bb-m1-4-katse\` (pärast varukoopia kontrolli), `%TEMP%\bb030-m1411\`, `%TEMP%\bb-m1-3-katse\v0.2.0-worktree\` ja `%TEMP%\bb-m1-2-katse\v0.1.1-worktree\`.

## Tööriistad

- [`pnpm bb-review-card <ID>`](tasks/README.md#kaardi-ülevaatus-ühe-käsuga) seob kaardi testinimed käigu tulemustega; `pnpm bb-merge <ID>` teeb vastuvõtu kahe käsuga ([TOOL-2](tasks/TOOL-2.md)).
- Oskused: [salvestuse ülevaatus](../tools/skills/bb-review-storage/SKILL.md) ja [foto ja lõuendi joondus](../tools/skills/bb-check-canvas/SKILL.md); valik [SKILLS-is](SKILLS.md).
- [BB MCP server](../tools/mcp-bb/README.md): Git-i ja seisu vaade, dokumentide lugemine ja kontroll. Dokumendikontroll pole CI-s; käivita `bb_check_docs` pärast dokumentide muutmist.
- CI (`.github/workflows/ci.yml`): `check`, `coverage`, `format:check`, e2e, Rusti `fmt`/`test`/`clippy`; `main` ja `v*` siltidel ka `.msi` ja Release. `gh` on sisse logitud.

## Arenduskeskkond

- Node.js **26.13.0**, pnpm **12.18.0** (täpne versioon on lukustatud projektis), Rust **1.99.1** MSVC koos `rustfmt`-i ja `clippy`-ga, Windows SDK **10.0.26100.0**, WebView2 **157.0.4341.42**, Playwright **1.65.0** Chromium.
- Eraldi Python **3.13.17**; Codexi ja Claude'i `bb` server kasutab seda.
- Põhikausta `cargo test` võib SQLite'i kompileerimisel kukkuda (`cl.exe` D8050); Rusti kontrolli Codexi tööpuus ([ARHITEKT §7](ARHITEKT.md)).
- Gemini CLI `0.67.0` leiab BB MCP seadistuse, kuid kausta usaldamine ja sisselogimine on kasutaja teha.
