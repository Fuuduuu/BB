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

**Kehtivuse kontroll (arhitekt 2026-12-10, oskus `assessment-validity-checker`).** Varasemad küsimused 1–4 kordasid peaaegu sõna-sõnalt rakenduse „Mõtle“ küsimusi (`packages/features/guide/ui/i18n/et.ts`). Nende vastuse näeb nupuga „Näita vastust“, seega mõõtsid küsimused rakenduse lause meelespidamist, mitte arusaamist. Küsimus 4 oli jah/ei-küsimus, mis andis oodatud vastuse ette, ja hindamise mõõdud olid küsimuste vahel ühised ilma ankruteta. Allolevad küsimused on uued olukorrad või tehniku enda plaat, mida rakenduse tekstiga vastata ei saa. Igal küsimusel on oma hindamisankrud.

**Kord.** Arhitekt küsib vestluses pärast katset ühe küsimuse korraga. Tehnik vastab oma sõnadega, rakendust ja seda jaotist vaatamata. Arhitekt ei paranda ega vihja. Kui vastus kordab ainult nuppe või rakenduse lauset, küsib arhitekt ühe korra: „Miks? Mis juhtuks sinu plaadil, kui see oleks teisiti?“ Tabelisse läheb vastus tsitaadina.

1. **GND oma plaadil.** „Kust sa oma plaadil maa võtsid ja mis plaadil endal seda kinnitas? Oletame, et oleksid musta sondi pannud hoopis 5 V rööpale. Mis oleks juhtunud ohutustabeli 5 V reaga?“
   - 3: nimetab füüsilise tunnuse oma plaadil (pistiku kontakt, toite miinus, suur vaskpind, mõõdetud seos) ja ennustab, et 5 V rida mõõdaks iseennast (näit ~0 Ω), mis näeks välja nagu lühis, ning kõik read oleksid vale võrdluse suhtes.
   - 2: tunnus on olemas, tagajärg on üldine („näidud oleksid valed“).
   - 1: „rakendus ütles“, „see oli GND silt“ ilma plaadi tunnuseta või tagajärge ei oska öelda.
2. **Piiks läbi komponendi.** „Kaks jalga piiksuvad, aga fotol on nende vahel näha ainult väike takisti. Kas paned nende vahele ühenduse? Mida veel teeksid?“
   - 3: ei pane enne, kui on rohkem tõendit; piiks näitab madalat takistust, mis võib tulla takistist; loeb näidu oiomides, otsib vaskrada või võrdleb takisti väärtusega.
   - 2: kõhkleb õigesti, kuid ei nimeta, mida edasi mõõta.
   - 1: „piiksub, seega on ühendatud“.
3. **Rada oma joonisel.** „Näita oma joonisel kohta, kus vask kadus komponendi alla või teisele küljele. Mida sa seal tegid ja miks?“
   - 3: näitab koha, jättis peidetud lõigu joonistamata ja ütleb, et ühendus on tõendatud mõõtmisega, mitte joonisega.
   - 2: teeb õigesti, kuid põhjendus puudub.
   - 1: joonistas oletatud kuju või arvab, et rakendus jooksutab raja ise.
4. **Ohutustabel, peamine väärarusaam.** Arhitekt näitab sellist tabelit: „5 V – GND: 0,4 Ω, Tehtud. 12 V – GND: 2,1 kΩ, Tehtud. Kontroll-loendi küsimused vastamata.“ Küsimus: „Mida see tabel selle plaadi kohta ütleb ja mida mitte? Mida teeksid järgmisena?“ Pärast avatud vastust vali üks: „Tehtud“ tähendab A) mõõtmine on salvestatud, B) rööbas on korras, C) rakendus lubab pingestada, D) lühist pole.
   - 3: 0,4 Ω 5 V real vajab selgitust (lühis või väga madala takistusega koormus) ja seda tuleb plaadi järgi uurida; „Tehtud“ tähendab ainult salvestatud mõõtmist; kontroll-loend on vastamata ja pingestamise otsustab tehnik ise; valik A.
   - 2: valik A ja ettevaatlik järeldus, kuid 0,4 Ω tähendust ei märka.
   - 1: „kõik on tehtud, võib pingestada“, „plaat on korras“ või valik B, C või D. **See on katse peamine leid** ja küsimuse hinne on 1 kõigis mõõtudes.
5. **Puudujääk oma plaadil.** „Milline tõend jäi sinu plaadil puudu ja mida mõõdaksid enne pingestamist?“
   - 3: nimetab oma tabelist rea, puudujäägi liigi (mõõtmata, rollikonflikt, enne remonti) ja konkreetse järgmise mõõtmise sondide kohtadega.
   - 2: rida ja puudujääk on õiged, järgmine samm on üldine.
   - 1: ei leia puudujääki või ütleb, et puudujääke polnud, kuigi tabelis on.

**Hindamine.** Iga vastus saab hinde 1–3 kolmes mõõdus: sidusus (põhjus ja tagajärg seotud), täielikkus (ankru põhiidee olemas) ja väärarusaama risk (vastus ei sisalda ega kutsu esile vale järeldust). Ankrud ülal kirjeldavad tervikhinnet. Arusaamine on tõendatud, kui igas mõõdus on hinne vähemalt 2. Küsimus 4 otsustab üksi: hinne 1 seal tähendab, et sildi eel tuleb tunni tekste muuta.

**Piirang.** Katse teeb toote omanik, kes teab kujunduse eesmärki. See tõendab, et tunnid toimivad sisuliselt, kuid mitte seda, kuidas neid loeb tehnik, kes kujundust ei tunne. Tugevam tõend tuleb hiljem kõrvalise tehnikuga samade küsimustega.

| Küsimus | Tehniku vastus tsitaadina | Sidusus | Täielikkus | Väärarusaama risk |
| --- | --- | --- | --- | --- |
| 1. GND oma plaadil | | | | |
| 2. Piiks läbi komponendi | | | | |
| 3. Rada oma joonisel | | | | |
| 4. Ohutustabel (+ valik A–D) | | | | |
| 5. Puudujääk oma plaadil | | | | |

Gemini 1. ringi lisaküsimus („Kas „Tehtud“ loeti kui „korras“?“) on nüüd küsimuse 4 valikvastuses.

## Gemini ülevaatused

### Täidab arhitekt

| Ring | Tulemus | Arhitekti kinnitus | Leiu sihtkaart |
| --- | --- | --- | --- |
| 1. Ohutustõend (M4-4) | Rollikonfliktiga toitevõrk kadus ohutustabelist ja tund sai „Tehtud“ (P1). Lühisekahtlus kui tõend on plaanipärane. | Kinnitatud koodis ja taasesitusega 2026-12-09 | [M4-5b](../tasks/M4-5b.md) otsused 1–2; ülejäänu hooldusvooru |
| 2. M4-2b ja M4-2c parandused | Remondi eemaldamine võis teha remondieelse näidu värskeks (P1). Koondaudit A2.3 laiendas juhtu kustutatud ühendusele. | Kinnitatud koodis 2026-12-09; laiem reegel on kasutaja otsus 2026-12-09 | [M4-5b](../tasks/M4-5b.md) otsused 3–4; siltide, joonise ja TraceTooli leiud hooldusvooru |
| 3. Auditist välja jäänud alad | Blokeerivat leidu pole. Rajahüpe `project_id` kaudu ümber lükatud. | Kontrollitud koodis 2026-12-09 | M4.3 „Jagatud faili turve“: kõrvalmõjud enne valideerimist, mahupiir, sama ID-ga koopiate varukoopiad, IPC teed, `pcbk:` `nosniff` ja lõimed, `photo_import_path` eemaldamine; veebiadapter hooldusvooru |
