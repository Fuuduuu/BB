# M4 · Õpetaja üleandmis- ja katseprotokoll

[M4-5 vastuvõtukaart](../tasks/M4-5.md) · [M4 vastuvõtuplaan](M4-opetaja.md#m4-5--vastuvõtt-v0110--rada-b)

## Vastuvõtutabel

| Kriteerium | Tõend või jooksu link | Tulemus | Kinnitaja |
| --- | --- | --- | --- |
| Läbiv brauseritest `teacher_unpowered_path_end_to_end` hõlmab avajaid, sihte ja fookust fotost nähtava rajani | M4-5 ülevaatus, `pnpm e2e` 83/83 | läbis | arhitekt 2026-12-08 |
| Vahelejätt ja tagasivõtt jätavad mõõtmistõendi puudu kuni mõõtmiseni | sama test | läbis | arhitekt 2026-12-08 |
| Taasavamisel on GND roll, mõõtmine, ühendus ja rada alles ning vahelejättude loend tühi | sama test, projekti taasavamine | läbis | arhitekt 2026-12-08 |
| Õpitee lõpeb ohutustabelis ja kontroll-loendis tehtavat pingestamistoimingut pole | sama test; M4-5 ülevaatus | läbis | arhitekt 2026-12-08 |
| Raja B täisring (`pnpm check`, `pnpm api:check`, `pnpm format:check`, `pnpm e2e`, `cargo test --locked --offline`) | M4-5: 1941/1941, e2e 83/83, cargo 110 + 2 vahele jäetud; M4-5b: 1944/1944, e2e 83/83, Rust muutmata; M4-5c (rada A): 1948/1948, e2e 83/83; M4-5d (rada A): 1948/1948, e2e 86/86; `main`-i CI `a69a319` roheline | läbis | arhitekt 2026-12-10 |
| `pcbk-desktop` versioon `0.11.0` failides `Cargo.toml` ja `Cargo.lock`, kinnitatud `cargo metadata --locked --offline --format-version 1` abil | M4-5 ülevaatus | `0.11.0` | arhitekt 2026-12-08 |
| M4-5 kaardi kontroll `bb-review-card M4-5 --plan --worktree .` | M4-5 üleandmine | 2/2 | ehitaja |
| Tehniku katse oma plaadil ja ümbernimetatud harjutusfoto tuvastus töölauarakenduses | | | |
| Kasutaja luba raja B liitmiseks | M4-5 ja M4-5b vestluses („Luban“) | antud | kasutaja 2026-12-08, 2026-12-09 |
| Kasutaja luba `v0.11.0` sildiks | | | |

## Kaardid ja commit'id

Commit'id on kontrollitud `git log`-ist. M4-3 jaotus on kirjas commit'is `d5b0fbb`. Märgisiltide paigutuse kaart M4-3d lisati commit'is `5f51720`.

| Kaart | Teostuse commit'id | Liitmise commit |
| --- | --- | --- |
| [M4-1 · Tunnileping, omand ja Undo](../tasks/M4-1.md) | `52e758c` | `d3f674f` |
| [M4-2 · Õpetaja paneel ja esimene läbitav tund](../tasks/M4-2.md) | `61a6ba1` | `dc893bb` |
| [M4-2b · Kaardistuse täpsus](../tasks/M4-2b.md) | `5012158`, `6f6905a` | `4792a41` |
| [M4-2c · Mõõtmise täpsus](../tasks/M4-2c.md) | `44eb74a` | `09c5fc7` |
| [M4-3a · Õpetajakast ja esiletõst](../tasks/M4-3a.md) | `8a0a8b0` | `118ab8f` |
| [M4-3b · Maandus ja läbivus](../tasks/M4-3b.md) | `6e709c3` | `8c2c795` |
| [M4-3c · Ühendus, rada ja harjutusplaat](../tasks/M4-3c.md) | `3aa3805` | `c6d720c` |
| [M4-3d · Märkide siltide paigutus](../tasks/M4-3d.md) | `cb64cf1` | `374b978` |
| [M4-4 · Ohutustõend toiterööpa ja võrdlusmaa kaupa](../tasks/M4-4.md) | `609541a`, `c71389d` | `135076d` |
| [M4-5 · Vastuvõtt v0.11.0](../tasks/M4-5.md) | `0f3b56d` | `6143a56` |
| [M4-5b · Ohutustõendi parandused enne v0.11.0](../tasks/M4-5b.md) | `98f41a6` | `9010c9c` |
| [M4-5c · Õpetaja nupp avab ja peidab kasti](../tasks/M4-5c.md) | `48f3458`, `2ec5ffe` | `97ebb0f` |
| [M4-5d · Õpetaja kast mahutab tunni kerimata](../tasks/M4-5d.md) | `fab8e78` | `a69a319` |

M4-5 kaart lisati commit’is `6cc0512`. Fookusereegel lisati commit’is `a964f6b` ja harjutuspaari täpsustus commit’is `6f0742f`.

## Kasutaja katse sammud

Tehnik läbib toiteta õpitee oma eraldatud madalpingega plaadil ja paneb tähelepanekud kirja.

1. Ava plaadi foto ja määra mõõtkava.
2. Vali komponendi jalg ja naase tunnikaardile.
3. Määra maandusvõrk ja märgi valitud GND.
4. Salvesta läbivus valikuga „Ainult mõõtmine“.
5. Kinnita põhjendatud ühendus ja kirjuta, millele otsus tugines.
6. Joonista fotol nähtav rada ja märgi, milline lõik oli nähtav.
7. Lõpeta ohutustabelis ja märgi, milline ohutustõend jäi puudu.
8. Ava töölauarakenduses ümbernimetatud harjutusfoto ja märgi, kas see tunti ära.

| Väli | Tehniku tähelepanek |
| --- | --- |
| Valitud GND | |
| Ühenduse põhjendus | |
| Nähtav rada | |
| Puuduv ohutustõend | |
| Teksti arusaadavus | |
| Peatuse koht | |
| Ümbernimetatud harjutusfoto äratundmine töölauarakenduses | |

## Arusaamisküsimused

### Täidab arhitekt

Koostatud oskustega `checking-for-understanding-protocol-designer` ja `teach-back-evaluator`. Küsija on huviline, kes plaati ei tunne. Ta küsib pärast katset ja ei paranda vastuseid. Tehnik vastab oma sõnadega, rakendust vaatamata. Kui vastus kordab ainult nuppe, küsi: „Miks? Mis oleks juhtunud, kui selle vahele jätad?“

1. **GND:** „Kuidas sa teadsid, et see võrk on maandus? Mida oleksid teinud, kui oleksid valinud vale võrgu?“ Hea vastus nimetab füüsilise tunnuse (pistiku kontakt, suur vaskpind, toite miinus) ja ütleb, et vale GND muudab kõik järgmised mõõtmised ja ohutusread valeks.
2. **Läbivus ja ühendus:** „Piiks kõlas kahe punkti vahel. Kas need on nüüd ühendatud? Miks valisid „Ainult mõõtmine“?“ Hea vastus ütleb, et piiks näitab madalat takistust, mitte otsest rada, sest tee võib kulgeda läbi teiste komponentide. Ühendus kinnitatakse alles põhjendusega.
3. **Rada:** „Milline osa joonistatud rajast oli fotol tegelikult näha ja milline on oletus?“ Hea vastus eristab nähtava lõigu oletatavast ega ütle, et rakendus joonistas raja ise.
4. **Ohutustabel, peamine väärarusaam:** „Ohutusreal on „Tehtud“ või tõend olemas. Kas sa võid nüüd pinge peale lülitada?“ Hea vastus: ei, see näitab ainult, et vajalik toiteta mõõtmine on tehtud. Pingestamise otsustab tehnik ise. „Lühisekahtlus“ või madal takistus on tulemus, mida tuleb plaadi järgi tõlgendada, mitte kinnitus, et kõik on korras. **Kui tehnik vastab „jah“ või „plaat on korras“, on see katse peamine leid.**
5. **Puudujääk:** „Milline tõend jäi sinu plaadil puudu ja mida teeksid enne pingestamist?“ Hea vastus nimetab rea, puudujäägi (mõõtmata, rollikonflikt, enne remonti) ja järgmise mõõtmise.

**Hindamine** (1–3 iga vastuse kohta):

- **Sidusus:** kas selgitus hoiab koos põhjuse ja tagajärje?
- **Täielikkus:** kas põhiidee on olemas?
- **Väärarusaama risk:** kas vastus sisaldab või kutsub esile vale järelduse? Küsimuses 4 annab „korras“ või „ohutu“ alati hinde 1.

Arusaamine on tõendatud, kui igas mõõdus on hinne vähemalt 2.

| Küsimus | Tehniku vastus lühidalt | Sidusus | Täielikkus | Väärarusaama risk |
| --- | --- | --- | --- | --- |
| 1. GND | | | | |
| 2. Läbivus ja ühendus | | | | |
| 3. Rada | | | | |
| 4. Ohutustabel | | | | |
| 5. Puudujääk | | | | |

Lisaküsimus Gemini 1. ringist: kas sõna „Tehtud“ lühisekahtluse rea kõrval loeti kui „korras“?

## Gemini ülevaatused

### Täidab arhitekt

| Ring | Tulemus | Arhitekti kinnitus | Leiu sihtkaart |
| --- | --- | --- | --- |
| 1. Ohutustõend (M4-4) | Rollikonfliktiga toitevõrk kadus ohutustabelist ja tund sai „Tehtud“ (P1). Lühisekahtlus kui tõend on plaanipärane. | Kinnitatud koodis ja taasesitusega 2026-12-09 | [M4-5b](../tasks/M4-5b.md) otsused 1–2; ülejäänu hooldusvooru |
| 2. M4-2b ja M4-2c parandused | Remondi eemaldamine võis teha remondieelse näidu värskeks (P1). Koondaudit A2.3 laiendas juhtu kustutatud ühendusele. | Kinnitatud koodis 2026-12-09; laiem reegel on kasutaja otsus 2026-12-09 | [M4-5b](../tasks/M4-5b.md) otsused 3–4; siltide, joonise ja TraceTooli leiud hooldusvooru |
| 3. Auditist välja jäänud alad | Blokeerivat leidu pole. Rajahüpe `project_id` kaudu ümber lükatud. | Kontrollitud koodis 2026-12-09 | M4.3 „Jagatud faili turve“: kõrvalmõjud enne valideerimist, mahupiir, sama ID-ga koopiate varukoopiad, IPC teed, `pcbk:` `nosniff` ja lõimed, `photo_import_path` eemaldamine; veebiadapter hooldusvooru |
