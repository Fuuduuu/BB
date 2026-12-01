# M2.4 vastuvõtt ja suitsukatse

Kaart [M2-4-8](../tasks/M2-4-8.md), haru `codex/m2-4`, alus `6f780e1`. Tööpuu `C:/Users/TRUMPIT/.codex/worktrees/bb-m2-4/BB`. Ehitaja katsed kasutavad sünteetilisi projekte ja fotosid.

## Vastuvõtt

| Tingimus | Tõend |
|---|---|
| Töövoo sammud 6–9 ja ühine U1 valik | `full_flow_steps_6_to_9` |
| Ühes vaates loodud ühendus on teises vaates nähtav | `both_views_share_connections` |
| Haru säilitab teise vaate tee ja Undo taastab mõlemad | [M2-4-4](../tasks/M2-4-4.md) |
| Ortogonaalsed juhtmed, silt, toitesümbolid ja mõõtmine skeemilt | [M2-4-5](../tasks/M2-4-5.md), [M2-4-6](../tasks/M2-4-6.md) ja [M2-4-7](../tasks/M2-4-7.md) |
| Komponendid, jalad, infomull ja teek | [M2-4-2](../tasks/M2-4-2.md), [M2-4-2b](../tasks/M2-4-2b.md), [M2-4-2c](../tasks/M2-4-2c.md) ja [M2-4-3](../tasks/M2-4-3.md) |
| 300 sümbolit ja 1000 kahe käänupunktiga juhet | Tauri jõudlusmõõtmine |
| Juhe, paigutatud liitepunkt ja võrgusilt säilivad failis | `release_document_v090_keeps_wires_and_labels` ja Rusti väljalaskefailide taasavamise test |
| Kasutaja saab oma projekti koopial skeemi joonistada ja mõõta | [Suitsukatse](#kasutaja-suitsukatse) 6/6 läbitud |

## Automaatsed tõendid

Raja B täisring andis `ok: true` ja `missing: []`. Läbis 1829/1829 ühiktesti, 62/62 brauseritesti, 108/110 Rusti testi ja 3/3 kaarditesti. Rustis jäi 2 testi vahele. Läbisid API, vormingu, katvuse ja Tauri debug-kooste kontrollid. Raport põhikaustas `output\review-card\M2-4-8-qntrW9\summary.json`. Tööpuu `output/playwright/m2-4-8/comparison-candidate.json` seob kontrolli lähteseisu ja failide SHA-256-ga.

Võrdluskandidaadi commit on `d8d9abc`. [GitHubi CI jooks 46294835673](https://github.com/Fuuduuu/BB/actions/runs/46294835673) läbis kõik tööharu kontrollid.

## Näidisfail ja katse-EXE

Tauri `0.9.0` kasutajaliidesest loodud `v0.9.0.pcbk` avati uuesti ning SQLite’i tervikluskontroll läbis. Projekt sisaldab sünteetilist fotot, R1.2, U1.1 ja C1.1 juurde viivaid skeemijuhtmeid, liitepunkti koordinaatidel (205,74, 101,60) ning 5V rolliga silti `VSUP` liitepunkti küljes. JSON eraldati samast salvestatud failist.

| Fail | Suurus | SHA-256 |
|---|---:|---|
| `apps/desktop/src-tauri/tests/fixtures/v0.9.0.pcbk` | 61 440 baiti | `805d975244947e1508b1f7520ff014b17d948f8f5c8a01fa3ba012be831532d6` |
| `packages/domain/src/__fixtures__/releases/v0.9.0.document.json` | 5 773 baiti | `5b74432c06d3b9faface3a6e5409f551d5bcde107c2305043567cb486ceead40` |
| `%TEMP%/bb-m2-4-katse/pcbk-m2-4-katse.exe` | 19 511 808 baiti | `23debc4b2f3a6f97794308a21cf097bccba95cf92cb7c070ac8cd45e19cf9153` |

Katse-EXE koostati `pnpm tauri build --debug --no-bundle` abil. Kooste kasutab eraldi rakendusetunnust `ee.pcbkaardistaja.desktop.m24acceptance` ja vaikekausta `%TEMP%/bb-m2-4-katse/`. Näidisprojekti loomine kasutajaliideses kinnitas vaikekausta. Ajutine seadistus rakendati ainult katse-EXE koostele. Ekraanipilt ja taasavamise protokoll on tööpuu kaustas `output/playwright/m2-4-8/` failides `release-v090-native.png` ja `fixture-proof.json`.

### M2-4-12 tavarakenduse katse-EXE

- Fail `C:/Users/TRUMPIT/AppData/Local/Temp/bb-m2-4-12-katse/pcbk-m2-4-12-katse.exe`, 19 515 904 baiti. SHA-256 `3cce337b8da008bc0dbd38d5bd97dd7a3f41a37682caf64b206f0b6d7b08b4b3`.
- Haru `codex/m2-4`, lähtecommit `dcc9da55e63914f706e2e9971bcd642cd0bba3c3`. Kooste eel ja järel kontrollitud viis tööpuufaili vastavad manifestile `C:/Users/TRUMPIT/.codex/worktrees/bb-m2-4/BB/output/playwright/m2-4-12/repair-round/native-selected/source.json`.
- `pnpm tauri build --debug --no-bundle` ehitas pakitud töölauarakenduse. Ajutine Tauri koosseadistus määras binaari nime ja eraldi rakendusetunnuse `ee.pcbkaardistaja.desktop.m2412acceptance`. EXE ja sünteetiline katsekoopia asuvad kaustas `%TEMP%/bb-m2-4-12-katse/`. M2-4-8 EXE SHA-256 klapib ülaloleva tabeliga.
- Käivituskatse läbis pakitud WebView’s `http://tauri.localhost/`. Avanes 300 komponendiga sünteetilise `.pcbk` koopia ning 4000 × 3000 foto dekodeerus. Foto, jalad, rajad ja näidud olid lohistuse eelvaates nähtavad. U31 liikus ekraanil 72 px paremale ja 50 px alla. Üks `Ctrl+Z` taastas algasendi. Pärast faili sulgemist olid päevikus üks `items.translate` ja üks Undo ning SQLite’i tervikluskontroll andis `ok`.
- Käivituskatse protokoll `output/playwright/m2-4-12/normal-exe/final-smoke/smoke-result.json` ja samas kaustas pildid enne lohistust, eelvaates ning pärast Undo-d.
- **Kasutaja lohistuskatse, 30.11.2026.** Komponent läks oma plaadil esimese katsega paika ja kasutaja jäi lohistuse kiirusega rahule. Ta kinnitas eraldi ka 1,13 s valmimisaja sobivuse v0.9.0 jaoks. [Kaardi jõudlusotsus](../tasks/M2-4-12.md#kasutaja-katse-ja-väljalaskeotsus)

## v0.9.0 lõppkandidaat

30.11.2026 ehitati lõppkandidaat haru `codex/m2-4` puhtalt commit’ilt `faf97e6ea13b95f8a05aa6364a19120b4d4b051c`. Viie M2-4-12 faili SHA-256 väärtused kattuvad kasutajakatse aluseks olnud manifestiga. [Lähtecommit](https://github.com/Fuuduuu/BB/commit/faf97e6ea13b95f8a05aa6364a19120b4d4b051c) · [GitHubi CI jooks 46477692632](https://github.com/Fuuduuu/BB/actions/runs/46477692632)

- Tavarakenduse kooste `pnpm tauri build --debug --no-bundle`, rakendusetunnus `ee.pcbkaardistaja.desktop.v090candidate`.
- Katse-EXE `C:/Users/TRUMPIT/AppData/Local/Temp/bb-v090-loppkandidaat-faf97e6/pcbk-v090-loppkandidaat.exe`, 19 515 904 baiti, SHA-256 `3fc63ed4912919f397a648c353260562de0f57dd528809b0d3c6913282f980cf`. Mõlema varasema katse-EXE kontrollsumma klapib. Tööpuu kooste- ja räsitõend `output/playwright/v090-loppkandidaat-faf97e6/candidate-manifest.json`.
- Sünteetiline käivituskatse läbis. Pakitud WebView avas 300 komponendiga projekti koopia ja 4000 × 3000 foto. U31 liikus 72 × 50 ekraanipikslit ning üks `Ctrl+Z` taastas asendi. Salvestise päevikus oli üks `items.translate` ja üks Undo. SQLite’i tervikluskontroll andis `ok`. Pildid ja protokoll `output/playwright/v090-loppkandidaat-faf97e6/smoke-2ca78eee/`.
- Puhta lõpptipu raja B raport `output/review-card/M2-4-12-R8m9IY/summary.json` andis `ok: true`, `missing: []`. 1838/1838 ühiktesti, 65/65 brauseritesti, 108/110 Rusti testi (2 senist vahelejättu) ja 5/5 kaarditesti. Läbisid M2-4-8 `full_flow_steps_6_to_9` ja `both_views_share_connections` ning v0.9.0 SQLite’i ja JSON-i näidisfailide katsed.

Kolm kehtivat Tauri jõudlusjooksu samal commit’il, seeme 127 ja 1280 × 800 kliendiala. Kõigis jooksudes oli 300 sümbolit ja 1000 skeemijuhet. Lohistatava sümboliga oli seotud 20 juhet. Mõlemas vaates oli 115 eelvaatekaadrit ja vabastamisel revisjon +1. Ühtegi jooksu ei jäetud välja. Tööpuu koond `output/playwright/v090-loppkandidaat-faf97e6/native/native-acceptance-summary.json`.

| Mõõt (fps) | Kolm jooksu | Mediaan | Piir ja tulemus |
|---|---:|---:|---|
| Plaadi panoraam | 56,29 / 56,11 / 56,76 | 56,29 | ≥ 56,9293, **täitmata** |
| Plaadi suum | 56,09 / 56,55 / 57,59 | 56,55 | ≥ 58,20, **täitmata** |
| Plaadi lohistus | 40,94 / 40,04 / 40,22 | 40,22 | ≥ 41,322, **täitmata** |
| Skeemi panoraam | 56,68 / 57,77 / 57,48 | 57,48 | ≥ 57, täidetud |
| Skeemi suum | 55,97 / 56,06 / 55,97 | 55,97 | ≥ 57, **täitmata** |
| Skeemi lohistus | 54,12 / 53,86 / 52,73 | 53,86 | ≥ 45, täidetud |

`failedBudgets: ["board.pan", "board.zoom", "board.drag", "schematic.zoom"]`. Plaadi lohistusele kehtib varasem v0.9.0 jõudluserand.

| Plaadi ajamõõt | v0.8.0 | M2-4-8 | Lõppkandidaat | Muutus v0.8.0-st |
|---|---:|---:|---:|---:|
| Töölaud ja foto | 997,6 ms | 1164,0 ms | 1084,0 ms | **+8,66%** |
| Suumi rahunemise pikim kaader | 66,7 ms | 83,4 ms | 70,1 ms | **+5,10%** |
| Avamine | 164,2 ms | 179,9 ms | 164,2 ms | 0,00% |
| Salvestamine | 113,8 ms | 120,9 ms | 110,5 ms | −2,90% |

Töölaua ja foto 1084,0 ms jääb alla 1500 ms eelarve ning kasutaja varem kinnitatud 1132,5 ms mõõdu. Suumi rahunemise 70,1 ms on kolme jooksu pikimate üksikkaadrite mediaan.

**Vaate nihutamise ja suumi kasutajaproov läbis 30.11.2026.** Proovi lähtefail oli 300 komponendiga `v090-sunteetiline-2ca78eee.pcbk`. Katses nihutatakse plaati tühiku ja lohistusega ning suumitakse rattaga plaadi ja skeemi jala juurde ja tagasi. Vaadeldakse ka jala püsimist kursori all ja pildi käitumist pärast viimast rattasammu. Kasutaja koondhinnang lõppkandidaadile `faf97e6` oli „all pass“. Selle põhjal on v0.9.0 jaoks vastu võetud plaadi panoraami (56,29 fps), plaadi suumi (56,55 fps), skeemi suumi (55,97 fps) ja suumi rahunemise (+5,10%) kõrvalekalded. Edasiste võrdluste aluseks jäävad tabelites toodud piirid ja tegelikud mõõdud.

[Kasutaja täielik suitsukatse](#kasutaja-suitsukatse) läbis. Kasutaja kinnitas 01.12.2026 haru `codex/m2-4` liitmise `main`-i ja annoteeritud sildi `v0.9.0` avaldamise. [Sünteetiline töölauakatse](#sünteetiline-töölauakatse) on tehtud. Enne M3 on ootel tehniku tähelepanekud ja 50 jala ajavõtt füüsiliste sondidega.

## v0.9.0 avaldamise seis

01.12.2026 avaldas kasutaja ühe atomaarse push’iga GitHubis haru `main` ja annoteeritud sildi `v0.9.0`. Mõlemad osutavad liitmiscommit’ile `dbdfda45deb94c8ea9c2cdc2af3a65590cb9de6b`, mis sisaldab katsetatud tippu `faf97e6`. [Main-haru CI](https://github.com/Fuuduuu/BB/actions/runs/46708886202) · [Sildi ja MSI avaldamise CI](https://github.com/Fuuduuu/BB/actions/runs/46708884591)

Mõlemad CI jooksud läbisid. Sildi töövoog avaldas Windows x64 paigaldaja `PCB.Kaardistaja_0.9.0_x64_et-EE.msi`. GitHubi avaldatud SHA-256 on `13d6e8e508cedb4c7581d35c8b2f59eec56921913c565251ab4d35af02f7afbc`. [Ametlik MSI](https://github.com/Fuuduuu/BB/releases/download/v0.9.0/PCB.Kaardistaja_0.9.0_x64_et-EE.msi) · [Väljalaske leht](https://github.com/Fuuduuu/BB/releases/tag/v0.9.0)

Allalaaditud MSI on põhikaustas `output/release/v0.9.0/`. Faili suurus oli 300 781 568 baiti ja selle SHA-256 kattus GitHubis avaldatuga. MSI andmebaasis olid tootenimi „PCB Kaardistaja“, versioon `0.9.0` ja keel eesti (1061). Kontroll hõlmas faili ja paketi andmeid. Paigalduskatse jäi tegemata.

Kohalikul liitmistipu kontrollil läbisid 65 brauseritesti eraldi käivitatud Vite serveriga, 108 Rusti testi (2 jäeti vahele) ning vormingu ja API kontrollid. Nii `pnpm check` kui ka katvuse jooks andsid 1835/1838. Kolm tööriistatesti peatusid Windowsi kataloogilingi loomisel veaga `EPERM`. Käivitatava koodi erinevus kandidaadist oli tühi ja [kandidaadi CI](https://github.com/Fuuduuu/BB/actions/runs/46477692632) läbis.

GitHubi Windowsi keskkonnas läbisid nii `main`-i kui ka sildi kontrollid. Sildi jooksus läbisid `pnpm check` ja katvus kumbki 1838/1838 ühiktesti. Läbisid 65/65 brauseritesti ja 108 Rusti testi (2 jäeti vahele), vormingukontroll ja Clippy. [Main-haru kontrollid](https://github.com/Fuuduuu/BB/actions/runs/46708886202/job/142862565908) · [Sildi kontrollid](https://github.com/Fuuduuu/BB/actions/runs/46708884591/job/142862562083)

Kohaliku kooste optimeeritud Windows x64 rakendus on põhikaustas `output/release/v0.9.0/pcbk-desktop-v0.9.0-x64.exe`. Kontrolliti failiversiooni 0.9.0 ja SHA-256 räsi. Kohalik MSI koostamine peatus WiX-i kontrollis `ICE09`. Samas kaustas asuv `bb-v0.9.0-dbdfda4.bundle` sisaldab liitmiscommit’i ja annoteeritud silti. Kasutaja avaldas need Git-koopiast `%TEMP%/bb-release-v090-dca0bb76`.

## Tauri jõudlus

`pnpm perf:native -- --out output/playwright/m2-4-8/native` tegi kolm kehtivat jooksu seemnega 127 ja 1280 × 800 kliendialaga. Kõik kolm läbisid esimesel katsel. Proov kinnitas enne ajastamist 300 komponenti, 3000 jalga, 1000 plaadirada, 300 skeemisümbolit ning 1000 joonistatud ja salvestatud kahe käänupunktiga skeemijuhet. Plaadi ja skeemi joonistused on samadel ühendustel. Sisendis oli ka 2000 mõõtmist ja 12 nimetatud võrku. Käskude ajastamisel oli ankru võrgus 51 jalga.

Lohistatava sümboli küljes oli 20 juhet. Iga lohistuse 120 kaadrist 115 olid eelvaatekaadrid. Vabastamisel salvestus üks käsk ja revisjon kasvas ühe võrra.

Kooste lähtus `6f780e1` tööpuust koos M2-4-8 muudatustega. Versioon `0.9.0`, proovi tunnus `ee.pcbkaardistaja.perf.m24`, proovi EXE SHA-256 `7d073f5d4419defb0abf7a2493412766d34c3ac32c8e232770fef182cc0ca029`. Algandmed ja koond `native-acceptance-summary.json` asuvad tööpuus `output/playwright/m2-4-8/native/`.

### Plaat

FPS-i piir on 97% [v0.8.0 mediaanist](M2-3-uleandmine.md#plaat). Töölaua ja foto valmimise piir on varasema katse 1500 ms.

| Mõõt | v0.8.0 mediaan | Kolm jooksu | Mediaan | Piir |
|---|---:|---:|---:|---|
| Töölaud ja foto valmis | 997,60 ms | 1164,80 / 1164,00 / 1132,20 ms | 1164,00 ms | < 1500 ms, täidetud |
| Panoraam | 58,69 fps | 57,45 / 58,69 / 58,69 fps | 58,69 fps | ≥ 56,93 fps, täidetud |
| Rattasuum | 60,00 fps | 60,00 / 60,00 / 60,00 fps | 60,00 fps | ≥ 58,20 fps, täidetud |
| Komponendi lohistus | 42,60 fps | 34,78 / 34,78 / 35,29 fps | 34,78 fps | ≥ 41,32 fps, **täitmata** |
| Suumi rahunemise pikim kaader | 66,70 ms | 100,00 / 83,40 / 83,30 ms | 83,40 ms | Võrdluseks |
| `project_open` | 164,20 ms | 178,80 / 182,40 / 179,90 ms | 179,90 ms | Võrdluseks |
| `project_save` | 113,80 ms | 120,90 / 122,00 / 116,00 ms | 120,90 ms | Võrdluseks |

### Skeem

v0.8.0 skeemi mediaanid annavad tausta kergema koormusega, kus oli 300 sümbolit.

| Mõõt | v0.8.0 mediaan | Kolm jooksu | Mediaan | Piir |
|---|---:|---:|---:|---|
| Panoraam | 59,34 fps | 60,00 / 59,66 / 60,00 fps | 60,00 fps | ≥ 57,00 fps, täidetud |
| Rattasuum | 58,06 fps | 60,00 / 60,00 / 60,00 fps | 60,00 fps | ≥ 57,00 fps, täidetud |
| Sümboli lohistus koos juhtmetega | 58,53 fps | 34,28 / 34,29 / 33,03 fps | 34,28 fps | ≥ 45,00 fps, **täitmata** |

### Käsud ja tuletised

Ajad on millisekundites. Igas jooksus mõõdeti iga käsku viis korda. Tabelis on jooksude mediaanide mediaanid.

| Käsk | Valideerimine | Tuletised | Valideerimine + tuletised | Kogu käsk |
|---|---:|---:|---:|---:|
| `items.translate.board` | 8,70 | 0,10 | 8,70 | 10,40 |
| `items.translate.schematic` | 9,10 | 9,60 | 19,60 | 26,50 |
| `connections.add` | 9,40 | 8,30 | 18,20 | 27,40 |
| `beep.record` | 9,40 | 12,00 | 21,00 | 35,70 |

| Tuletis | `items.translate` plaadil | `items.translate` skeemil | `connections.add` | `beep.record` |
|---|---:|---:|---:|---:|
| `connectionLevels` | 0,00 | 2,90 | 2,70 | 2,60 |
| `nets` | 0,00 | 6,00 | 5,10 | 7,40 |
| `pinReadings` | 0,00 | 0,00 | 0,00 | 1,40 |
| `unplacedBoard` | 0,00 | 0,00 | 0,00 | 0,00 |
| `unplacedSchematic` | 0,00 | 0,00 | 0,00 | 0,00 |

### Arhitekti vaatamiseks

Kolme jooksu mediaan ületab kaadrieelarvet lohistamisel mõlemas vaates. Eraldi WebView2 CDP profiil mõõtis ühe lohistuse kummaski vaates. Profiili koormus langetas näidu plaadil 32,73 fps-ni ja skeemil 32,28 fps-ni. Tulemused jäävad kolme põhimõõtmise mediaanist välja.

| Vaade | Vahele jäänud kaadrid | p95 kaader | JavaScript | Stiil ja paigutus | PrePaint/Paint | Kihtide koostamine | Prügikoristus |
|---|---:|---:|---:|---:|---:|---:|---:|
| Plaat | 101/219 | 33,4 ms | 8,13 ms | 2,09 ms | 12,29 ms | 6,54 ms | 0,18 ms |
| Skeem | 103/223 | 33,5 ms | 21,87 ms | 1,14 ms | 1,24 ms | 4,77 ms | 0,56 ms |

Viimased viis veergu näitavad põhiniidi keskmist registreeritud aega ühe mõõdetud kaadri kohta. Plaadil kulub kõige rohkem värvimisele ja kihtide koostamisele. Skeemil kulub kõige rohkem JavaScriptile. Sealt kogunes 120 kaadri peale kaasava ajana mõõtemärkide kihile 334,78 ms, ühenduste kihile 319,38 ms ja sümbolite kihile 37,63 ms. Juhtmete kiht käib igal lohistuskaadril läbi 1000 joonistust, kuigi lohistatava sümboliga liigub 20 juhet. Kaadrijaotus ja toorprofiil asuvad tööpuus `output/playwright/m2-4-8/native-diagnostic/`.

Ajamõõtude kasv v0.8.0-ga võrreldes on töölaua ja foto valmimisel 16,7%, suumi rahunemise pikimal kaadril 25,0%, faili avamisel 9,6% ning salvestamisel 6,2%. Kõik neli ületavad 3% suhtelise halvenemise. Kaardi automaatkoond rakendab 3% alampiiri FPS-ile ning kasutab valmimisajal varasemat 1500 ms eelarvet. Jõudlustabel jääb parandusringi võrdlusaluseks.

## Teadaolevad piirid

- **M2-4-12, 30.11.2026.** Valitud tööpuuseisu kolmes kehtivas lõppjooksus oli plaadi lohistus 40,45 / 37,70 / 33,80 fps (mediaan 37,70, siht 41,322). Skeemi mediaan oli 58,06 fps (siht 45). Töölaua ja foto 1132,5 ms täidab 1500 ms eelarve, kuid ületab v0.8.0 mediaani 13,52%. Raja B täisring läbis. Ülalolevad M2-4-8 tabelid ja tolle katse-EXE räsi kirjeldavad varasemat võrdlusalust. [Lõppjooksud ja paariskatsed](../tasks/M2-4-12.md#plaadi-parandusringi-üleandmine)
- [Parandusringi plaan](M2-4-gemini-parandusring.md) seob kontrollitud leiud kaartide ja lõppkandidaadi vastuvõtuga.
- Tehniku tööriistaotsingud, sondi käest panemised ja 50 jala tegelik tööaeg on mõõtmata.

## Kasutaja suitsukatse

**Tulemus 30.11.2026.** Kasutaja kinnitas lõppkandidaadi `faf97e6` kõigi kuue sammu kohta „all pass“. Allpool on projektikoopial tehtava suitsukatse sammud.

1. Käivita katse-EXE. Ava v0.8.0 projekti katsekoopia ning kontrolli, et foto, komponendid, skeem ja varasemad näidud on alles.
2. Tõmba skeemil `W`-ga kahe käänupunktiga juhe ja lisa sellele haru. Vaata teises vaates sama ühenduse õhujoont. Joonista plaadil rada ja vaata selle õhujoont skeemil. Kontrolli üht `Ctrl+Z` sammu.
3. Lisa skeemil `L`-ga kahele eraldi võrgule rollid GND ja 5V. Vaata maandusmärki ja toitenoolt ning kontrolli salvestamise ja uuesti avamise järel nime, rolli ja ankrut.
4. Vali skeemil jalg, ava `M`-iga Mõõda, vali must sond ja salvesta näit. Vaheta vaadet poolelioleva teise näiduga. Proovi `B`-ga üht piiksuvat ja üht mittepiiksuvat paari ning kontrolli näite ja ühendusi.
5. Kasuta oma fotoga koopial uut korpuste ja jalgade kujundust, NC-risti, infomulli ning teegi ikoone. Vaata heledat ja tumedat teemat ning märgi, mida on fotolt raske lugeda.
6. Sulge ja ava katsekoopia uuesti. Kontrolli juhtmeid, liitepunkti, silte ja mõõtmisi ning pane kirja kasutatud versioon ja sisendseade.

## Töölauakatse lähteprojekti ettevalmistus

Valmista katsetajale eraldi koopiad. [15 minuti juhend ja 50 jala ajavõtt](M2-4-toolauakatse.md) ütleb, mida katsetajale ette lugeda ja mida kirja panna.

1. **Paigutamine.** Impordi uude projekti loetava märgistusega katsefoto. Jäta katsetajale kümnele detailile vaba ala, nende seas ühele tundmatule ja kahele testpunktile. Paiguta üks loetava korpuse märgistusega detail ette.
2. **Ühine mõõtmiste lähtepilt.** Tee eraldi projekt kuue 10-jalalise pinnireaga J1–J6. Aseta read plaadil eraldi ja jäta pinna ümber suumimiseks ruumi. Tee sellest enne mõõtmist eraldi koopiad pinge, võrguleiu ja 50 jala katseks. Kasuta `J6.1` kõigi mõõtmiste musta sondina.
3. **Pinge ja kordus.** Jäta pingekatse koopias `J1.1`–`J1.10` ja `J2.1`–`J2.5` ühenduste ning näitudeta. Valmista ette 15 väärtust, näiteks 3,26 V ja kordusnäiduks `J1.1`-l 3,27 V. Kontrolli pärast katset 16 kirjet ja 15 eraldi jalga.
4. **5 V võrgu leidmine.** Seo omaette koopias `J2.1`, `J3.1` ja `J4.1` klahviga `C` üheks võrguks. Vali skeemil `J2.1` ja vajuta `L`. Salvesta nimi `TOIDE_5V` ning roll 5V. Salvesta `J3.1`-le 4,98 V näit `J6.1` suhtes. Hoia võrgu kolme liikme ja näiduga jala võrdlusvastus katse lõpuni eraldi.
5. **50 jalga.** Kasuta ühendusteta koopiat. Sihtmärgid on J1–J5 kõik jalad järjest. Sünteetilise kaardi paarisnumbriga jalad piiksuvad ja paaritud ei piiksu. Võrdlus on 50 õiget jalapaari, neist 25 ühendust. Käivita stopper esimesse sihtjalga liikudes ja peata 50. salvestusel.

Ehitaja kasutas lähteandmete kontrolliks sünteetilist kuue pinnireaga dokumenti. Mootorisse salvestus 16 pingekirjet 15 jalale, nimega 5 V võrgus oli kolm õiget liiget ja `J3.1`-l 4,98 V. 50 läbivuskirjest tekkis 25 ühendust ning iga kirje viitas õigele paarile. Logi ja kontrollvastused asuvad tööpuus `output/playwright/m2-4-8/workshop-preflight.log` ning `workshop-answer-key.json`.

| Kasutaja katse | Tulemus |
|---|---|
| Suitsukatse | 6/6 läbitud kasutaja kinnitusel, 30.11.2026 |
| Paigutamise, mõõtmise ja 5 V võrgu leidmise kasutusmugavus | Tehniku tähelepanekud ootel |
| 50 jala aeg, vale sihtjala näidud ja valed ühendused füüsiliste sondidega | Mõõtmata |

## Sünteetiline töölauakatse

30.11.2026 prooviti commit’i `faf97e6` veebikoostes nelja töövoogu. Playwright kasutas eraldatud Chromiumi seansse, sünteetilisi plaate ning hiirt ja klaviatuuri. Tõendid on põhikaustas `output/workshop-faf97e6/`.

| Töövoog | Tulemus |
|---|---|
| Paigutamine ja rajad | Eelpaigutatud U1 kõrvale lisati kümme komponenti, nende seas tundmatu X1 ning kaks testpunkti. Pärast taasavamist olid alles kõik 11 komponenti ning pealmise kihi rajad R1.1–R2.1 ja R4.1–R5.1. |
| Pingeseeria ja kümme piiksu | Pärast taasavamist oli 15 jalal 16 õiget pingekirjet. J1.1 mõlemad näidud (3,26 ja 3,27 V) säilisid. Must sond oli kogu seeria J6.1. Kümnest läbivusmõõtmisest tekkis täpselt viis oodatud ühendust. |
| 5 V võrgu lugemine | Plaadivaatest avati „Võrgud“ ja „TOIDE_5V“. Kahe klõpsuga jõuti paneelini, kus olid kõik kolm liiget (J2.1, J3.1 ja J4.1) ja J3.1 näit 4,98 V musta sondi J6.1 suhtes. |
| 50 jala piiksumine | Pärast taasavamist olid õiged kõik 50 jalapaari ja läbivustulemust ning täpselt 25 ühendust. Valel jalal kirjeid, puuduvaid ja üleliigseid ühendusi oli 0. Esimesest sihtimisest 50. kirje tuvastamiseni brauseri püsimälus kulus automaatikal 2,58 s. |

Ajavõtul oli must sond ette valitud ning skript klõpsas nähtavate jalgade keskpunktidele. Alla 120 sekundi eesmärk käib tehniku kohta ja hõlmab ka järgmise jala leidmist ning füüsilise sondi liigutamist.

**Foto märgistuse loetavus.** U1 tähis kattis fotole trükitud kirja `7C18` nii algvaates kui ka 2,77-kordsel suurendusel. Oodatud teksti teadmata sai kuvatõmmiselt kindlalt välja lugeda alguse `7` ja lõpu `8`. Mõlemad lõiked ja alusfoto on tõendikaustas `placement/`. See on M3 puhta foto piilumise konkreetne vastuvõtunäide.

Praeguses versioonis saab sama kirja lugeda lohistuse eelvaates. Vali `V`, hoia hiirenuppu U1 kerel all ja lohista kere kirja pealt kõrvale. Kogu `7C18` tuli nähtavale. `Esc` enne hiirenupu vabastamist taastas U1 algasendi. Dokumendi sisu kattus enne lohistust, eelvaate ajal ja pärast katkestust ning Undo nupp püsis väljas. Tõend on `placement/package-mark-peek.json`.

Töölauarakenduses avatavad lähtefailid asuvad tõendikaustas `projects/`. Tee pingete ja piiksumise jaoks koopiad failist `01-50-jala-ajavott.pcbk`, milles on kuus 10-jalalist pistikut ning mõõtmiste ja ühenduste arv on null. Võrgu lugemise jaoks kasuta `02-5v-vorguotsing.pcbk`. Mõlemad avanesid kandidaadi Rusti salvestuskihis ja läbisid SQLite’i ning domeenimudeli tervikluskontrollid.
