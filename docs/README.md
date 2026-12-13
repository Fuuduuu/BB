# PCB Kaardistaja: ehituse dokumentatsioon

**PCB Kaardistaja** (töönimi) on kohalik töölaua-äpp elektroonika parandajale. Kui plaadi skeemi pole, kaardistab ta plaadi foto põhjal komponendid, jalad ja ühendused, annab võrkudele rolli (GND, 5 V, 12 V …), kirjutab üles oma mõõtmised ja jõuab lõpuks valmis skeemi ning remondiraportini.

Need dokumendid on ehituse alus. Kui kood ja dokumendid lähevad lahku, otsustab inimene, kumb muutub. Vaikimisi parandatakse koodi.

## AI lühike stardikomplekt

Alusta [AGENTS-ist](../AGENTS.md), seejärel loe [STATUS](STATUS.md), [WORKFLOW](WORKFLOW.md) ja [SKILLS](SKILLS.md). Claude-arhitekt loeb enne neid [ARHITEKT](ARHITEKT.md)-i. Need annavad jooksva seisu, töövõtted, mälu käsitluse ning enne töö alustamist vajalike oskuste valiku.

[Rollijaotus ja töö üleandmise järjekord](07-teekaart.md#rollid) on teekaardil.

Allolevad 01–08 on toote ja ehituse teemade omanikud. Loe neist ainult praeguse ülesandega seotud osi; arhitektuuri ADR-i või pika ülevaatuse lugemine on vajaduspõhine. Jooksev tööseis asub ainult STATUS-es.

Kui BB MCP on seansis saadaval, kasuta jaotiste lugemiseks ja ühisteks kontrollideks [serveri tööriistu](../tools/mcp-bb/README.md); tööjärjekord ja piirangud on [WORKFLOW-s](WORKFLOW.md#bb-mcp-ühised-repo-tööriistad). Vajadusel saab samu faile lugeda otse.

## Toote ja ehituse dokumendikaart

| # | Dokument | Mida see otsustab |
|---|---|---|
| 01 | [Põhimõtted](01-pohimotted.md) | Kellele äpp on, mis on tähtis, mida v1 teeb ja mida mitte, sõnastik |
| 02 | [Kasutaja teekond](02-kasutaja-teekond.md) | Kogu töövoog äpi avamisest kuni mõõtmiste ja valmis skeemini: ekraan ekraani haaval |
| 03 | [Arhitektuur](03-arhitektuur.md) | Tehnoloogia, kihid, moodulisüsteem, käsud ja tagasivõtmine, salvestus, AI liides, testimine |
| 04 | [Andmemudel](04-andmemudel.md) | Kõik andmeobjektid, väljad, ühikud, projekti fail, versioonid, hindamisreeglid |
| 05 | [Moodulid](05-moodulid.md) | Iga mooduli vastutus, tööriistad, paneelid ja käsud; uue mooduli mall |
| 06 | [Kasutajaliides](06-kasutajaliides.md) | Paigutus, värvid, jalgade ja võrkude tähistus, klahvid, tekstid, tühjad olekud |
| 07 | [Teekaart](07-teekaart.md) | Verstapostid M0–M6 ja iga verstaposti „valmis kui“ tingimused |
| 08 | [BenchBeepi õppetunnid](08-benchbeepi-opetused.md) | Mis vanast projektist võetakse üle ja mida enam kunagi ei korrata |

## Töö dokumendid

| Kus | Mis | Kes kirjutab |
|---|---|---|
| [STATUS](STATUS.md) | jooksev seis ja järgmine samm | iga tegija töö lõpus |
| [plans/](plans/) | verstaposti teostusplaan (ülesannete järjekord, ühised piirangud, vastuvõtt) | arhitekt |
| [tasks/](tasks/README.md) | ühe ülesande kaart koos otsuste, testide ja üleandmisega | arhitekt kirjutab, ehitaja täidab üleandmise |
| [api/](api/) | koodist genereeritud avalike liideste kokkuvõte (`pnpm api`), ära muuda käsitsi | tööriist |

Verstapostide koondüleandmised: [M0](plans/M0-uleandmine.md), [M1.1](plans/M1-1-uleandmine.md), [M1.2](plans/M1-2-uleandmine.md) ja [M1.3](plans/M1-3-uleandmine.md). [M1 ja edasiste tööde ülevaatuspakett](review/2026-11-09-m1-ja-edasine-ulevaatuspakett.md) on ajalooline lähtematerjal. Neid ei loeta vaikimisi.

Otsused: [ADR-002 TypeScript + Tauri](adr/ADR-002-typescript-tauri.md) (kehtiv), [ADR-003 frontend ja backend eraldi](adr/ADR-003-frontend-backend.md) (kehtiv), [ADR-004 Plaat ja Skeem ühel mudelil](adr/ADR-004-kaks-vaadet-ja-uhendused.md) (kehtiv), [ADR-005 tuuma ja moodulite piir](adr/ADR-005-tuuma-ja-moodulite-piir.md) (kehtiv, teostus M2.1 alguses), [ADR-006 õpetaja omab õppekava](adr/ADR-006-opetaja-omab-oppekava.md) (kehtiv, M4), [ADR-007 AI kasutaja enda vestluses](adr/ADR-007-ai-kasutaja-enda-vestluses.md) (kehtiv, M6), [ADR-001 Flutter](adr/ADR-001-keel-ja-platvorm.md) (asendatud).

Kasutaja tellitud [Codexi iseseisev tervikettepanek](review/2026-11-07-codex-tervikplaan.md): foto → komponendid → muudetav skeem → mõõtmised → märgistatud rajad. Uuring ja soovitus; ei asenda vastuvõetud otsuseid ega muuda 01–08 automaatselt.

[M1.3 mõõtmise ja moodulite skeemid](review/2026-11-15-m1-3-mootmise-skeemid.md) näitavad sondide töövoogu ning J29 tähise ja näidu kattumist. Kaasas on M1-3-10 arhitektuuriotsuse ettepanek Claude’ile.

[M1.3 arhitektuuri ülevaatus](review/2026-11-15-m1-3-arhitektuuri-ulevaatus.md) käsitleb moodulite piire, fotoimpordi seanssi ja vaate salvestamist. Iga leiu juures on koodikoht ja paranduse vastuvõtukatse.

[M1.3 tööpinna disainiülevaatus](review/2026-11-15-m1-3-disaini-ulevaatus.md) näitab korpuse valikut, pinge sisestamist ja viie mõõtmise ajalugu. Mõõtmispaneeli ettepanekut saab kõrvutada praeguse vaatega mõlemas teemas.

## Lähtematerjal

- Veebiprototüüp: [prototype/PCB-Kaardistaja.html](../prototype/PCB-Kaardistaja.html), lähtekood [prototype/src/](../prototype/src/). Sealt porditakse korpuste generaatorid (`prototype/src/js/01-footprints.js`), joonistusloogika (`prototype/src/js/03-render.js`), eksport (`prototype/src/js/06-io.js`) ja visuaalne keel (`prototype/src/app.css` tokenid). Prototüübi läheduse põhjal võrke arvutavat `getNets`-i (`prototype/src/js/02-state.js`) uude äppi **ei porta**; seda kasutatakse ainult prototüübi impordi võrdluseks ([ADR-004](adr/ADR-004-kaks-vaadet-ja-uhendused.md)). Prototüüp on käitumise ja geomeetria allikas, mitte uue äpi tuum. Uue äpi kood (`apps/`, `packages/`) on prototüübist eraldi.
- BenchBeep (`C:\dev\TraceBench`): ainult ideed ja õppetunnid, mitte lõplik tõde. Vt [08](08-benchbeepi-opetused.md).

## Kolm reeglit, mis kehtivad kõikjal

1. **Kasutaja mugavus ja lihtsus on kõige tähtsam.** Iga uus nupp, väli või samm peab end ära teenima.
2. **Iga võimalus on eraldi moodul.** Moodul lisatakse ühe reaga registrisse; ühtegi „kõik ühes failis“ ekraani ei tehta.
3. **Äpp töötab täielikult ilma AI ja internetita.** AI on hiljem lisanduv abiline, kes pakub, aga ei otsusta.
