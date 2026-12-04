# M3 · Mõõtmise täisvoog ja remont: teostusplaan

**Olek:** kinnitatud 2026-12-03. Kasutaja kinnitas soovitused O1–O7 („Jah, kinnitan“). Kaardid kirjutatakse vahetult enne iga ülesannet ([snaipriülesanded](../tasks/README.md)). Hetkeseis on [STATUS-es](../STATUS.md).

**Eesmärk:** tehnik mõõdab pinget, takistust, dioodi ja läbivust ainult klaviatuuriga. Äpp hindab iga pinget mõlema sondi järgi ja värvib jala. Kahtlased mõõtmised on ühes vaates. Remonditoiming märgib mõjutatud mõõtmised „enne remonti“, et tehnik teaks, mida uuesti mõõta. Iga käsu leiab `Ctrl+K`-ga eesti keeles, ja `?` näitab kõiki kiirklahve.

**Alus:** `main` `0a4e6a9`. Iga kaart saab oma haru `codex/m3-<n>` `origin/main`-ist ([kaartide reegel 11](../tasks/README.md#reeglid)).

**Sisend:**
- [07 › M3](../07-teekaart.md#m3--mõõtmise-täisvoog-ja-remont) koos „Valmis kui“ loendiga;
- [02 § 11](../02-kasutaja-teekond.md#11-vigade-otsing-ja-remont) ja [02 § 16](../02-kasutaja-teekond.md#16-vastuvõtustsenaarium-e2e-test-plaat-algusest-lõpuni) sammud 10–11;
- [04 › Mõõtmiste hindamine](../04-andmemudel.md#mõõtmiste-hindamine) koos kontrollväärtustega;
- [M2.4 töölauakatse](M2-4-toolauakatse.md) (ülesannete 9–10 sisend);
- [parandusringi](M2-4-gemini-parandusring.md) leiud 07, 08 ja 11; [arhitektuuriauditi](../review/2026-11-27-arhitektuuri-audit-cbd4d42.md#arhitekti-triaaž-2026-11-27) leiud 05 ja 07.

**Failivorming ei muutu.** Kõik väljad on vormingus v1 olemas:
- `Measurement.mode` on üks neljast: `voltage`, `resistance`, `diode`, `continuity`;
- `Measurement` kannab ka `overload`, `beep`, `power` ja `staleByRepairId`;
- `measureSettings` sisaldab `voltageTolerancePct` ja `voltageToleranceMinV`;
- `repairs[]` (`RepairAction`) koos mõjuga (`affects`);
- `areas` (`DamageArea`);
- progressi loendur `suspectMeasurements`.

## Juba tehtud

M3 kaardid [M3-0](../tasks/M3-0.md)–[M3-5](../tasks/M3-5.md) on `main`-is. Need on kasutaja tagasiside tööpinnalt (suum, sentimeetrid, infomull, teema, kompaktne paneel, foto piilumine), mitte selle plaani ülesanded. Teekaardi „Puhta foto piilumine“ on [M3-5](../tasks/M3-5.md)-ga tehtud.

## Tegelik lähtekoht

Kontrollitud `main`-is `0a4e6a9`.

- **Mõõda-plokis on ainult kaks režiimi.** `MeasureBlock.tsx` salvestab `voltage` ja `continuity`; takistust ja dioodi kasutajaliides ei paku.
- **`parseReading` loeb ainult pinget** (`packages/domain/src/measure/reading.ts`, `ReadingMode = 'voltage'`). Koma, kordajad `m`/`k`/`M` ja kuju `4k7` töötavad. `OL` ja oomi ühik puuduvad.
- **Hindamist pole.** `evaluate` ja `latestVerdicts` puuduvad. `pinReadings` annab jala viimase pinge, kuid mitte hinnangut. Näidupillil (`ReadingLabels.tsx`) hinnanguvärvi pole.
- **Mõõtmiste nimekiri** (`MeasurementList.tsx`, 75 rida) on ajajärjestuses ja kustutamisega, aga ilma filtrite ja kahtlaste vaateta.
- **Remonti pole.** Moodulit `repair` pole, ning `repairs[]` ja `areas` jäävad tühjaks. Logi vahekaarti pole.
- **Käsuregistrit pole.** `ToolSpec` ja `ContextMenuItemSpec` kannavad eestikeelset nime, mooduli `KeySpec` ja kesta `SHELL_KEYS` mitte. `Ctrl+K` ja `?` on vabad.

## Kavandatud otsused

1. **Üks parser kolmele väärtusega režiimile.** `parseReading(text, mode)` loeb pinget, takistust ja dioodi 04 reeglite järgi. Takistus aktsepteerib ühikut `Ω`/`ohm`, diood ja pinge `V`. `OL` annab takistusel ja dioodil `{ overload: true }`. Läbivusel väärtust pole (piiks jah/ei), seega see parserit ei kasuta. Mõõda-plokk ja import kasutavad sama parserit.
2. **Hinnang on tuletis, mitte andmed.** `evaluate` ja `latestVerdicts` on puhtad funktsioonid domeenis (`packages/domain/src/measure`), mida ei salvestata. Hinnang järgib täpselt 04 tabelit ja kontrollväärtusi. Jala värv tuleb jala viimasest kehtivast hinnangust; `none` jätab jala neutraalseks.
3. **Kiirsisestus kõigis režiimides.** Mõõda-ploki režiimivalik on klaviatuuriga. `Enter` salvestab, `Alt+↓` liigub järgmisele jalale ja sisestusväli saab fookuse. Mustand, must sond ja koht püsivad tööriista, filtri, vahekaardi ning Plaat/Skeem vahetusel (07 „Valmis kui“ ja BenchBeepi BB-01, BB-04, BB-11).
4. **Remont on üks käsk ja üks ajaloosamm.** `repair.add` lisab `RepairAction`-i ja seab mõjupiirkonna kehtivatele mõõtmistele `staleByRepairId`. Mõju on komponent, valitud võrgud, kogu plaat või mitte midagi. Remondi kustutamine (`Ctrl+Z` või „Kustuta remont“) eemaldab `staleByRepairId` samadelt mõõtmistelt. Aegunud mõõtmine jääb alles, sellel on silt „enne remonti“ ja hinnang `none`.
5. **Käsuregister kogub olemasolevad nimed.** Palett ja `?` loevad ühest registrist:
   - tööriistad (`ToolSpec.label`) aktiivses vaates;
   - kontekstimenüü käsud (`ContextMenuItemSpec`), mille `available` on praeguse valiku jaoks tõene;
   - kesta käsud (võta tagasi, tee uuesti, vaate vahetus, teema, piilumine);
   - mooduli klahvid, millel on uus valikuline väli `title`. *Täpsustus 2026-12-03 ([M3-9](../tasks/M3-9.md)): esimene palett võtab tööriistad, valiku toimingud ja vaate vahetuse; `KeySpec` ei muutu, sest klahvil pole kontekstikontrolli ja samad käsud on toimingutena olemas.*

   Ilma nimeta klahv paletti ei ilmu. Kontekstita käsk (näiteks piiksu nupud väljaspool piiksurežiimi) paletti ei ilmu.

```mermaid
flowchart LR
  M["Mõõtmine salvestatud"] --> E["evaluate: roll, nominalV, tolerants, mõlemad sondid"]
  E --> V{"Hinnang"}
  V -- "ok / low / high / short" --> P["Jala värv ja nimekirja märk"]
  V -- none --> N["Neutraalne"]
  R["repair.add mõjuga"] --> S["Mõjupiirkonna mõõtmistel staleByRepairId"]
  S --> N
  S --> U["Pakutakse uut mõõtmist"]
```

## Kasutaja otsused enne ehitust

- **O1 · Järjekord.** Esmalt mõõtmise tuum (osa A), siis käsupalett (osa B), siis remont (osa C). Osa D (GND-soovitus ja „Salvesta ja järgmine“) algab alles töölauakatse tulemuse järel. *Soovitus: jah. Hinnang on M3 tuum, ja palett ning remont ei sõltu katsest.* **Muudetud 2026-12-04 (kasutaja):** osa D ei kuulu M3-sse. GND-valija läheb [õpetaja](M4-opetaja-suund.md) v1 GND-kaardile, „Salvesta ja järgmine“ jääb ootenimekirja.
- **O2 · Hindamine täpselt 04 järgi.** V1 hindab ainult alalispinget toitega ja vastaspunktiga. Takistus, diood ja läbivus annavad ainult lühisekahtluse. Värvid: `ok` roheline, `low` ja `high` punane, `short` oranž kahtlus, `none` neutraalne. Kõik olemasolevad tokenid mõlemas teemas. *Soovitus: jah. Äpp ei oleta, kus must sond oli, ja lühis on alati kahtlus.*
- **O3 · Tolerants projekti seadetes.** Vaikimisi 10 % ja vähemalt 0,1 V (väljad on failis olemas). Muutus arvutab kõik hinnangud kohe ümber ja on üks ajaloosamm. *Soovitus: jah.*
- **O4 · Käsupaleti sisu ja otsing.** Register otsuse 5 järgi. Otsing on tõstutundetu ja diakriitikast sõltumatu: „o“ leiab ka „õ“ ja „ö“, „u“ leiab „ü“, „a“ leiab „ä“. Iga rea juures on kiirklahv, kui see on. `Enter` käivitab, `Esc` sulgeb ilma jäljeta. *Soovitus: jah. Eesti klaviatuurita sülearvutil peab „Ühenda“ leiduma ka „uhenda“ järgi.*
- **O5 · Kiirklahvide abi `?`.** Modaalaken, kus on kõik registri kiirklahvid rühmade kaupa: kest, plaat, skeem ja mõõtmine. Avaneb ainult siis, kui fookus pole sisestusväljal. *Soovitus: jah.*
- **O6 · Remondi aegumine.** Otsuse 4 järgi. Komponendi vahetus muudab aegunuks selle komponendi jalgade ja nende võrkude mõõtmised. Rajaparandus muudab aegunuks valitud võrkude mõõtmised. Komponendita remont nõuab mõju valikut. Kahjustatud ala on ristkülik või ellips fotol koos tekstiga, ja see ei muuda midagi aegunuks. Logi vahekaart projektimoodulis näitab remonte ja kahjustatud alasid ajajärjestuses. *Soovitus: jah. Nii ütlevad 02 § 11 ja stsenaariumi samm 11.*
- **O7 · Väljalase.** M3 lõpus tuleb `v0.10.0` koos suitsukatsega oma plaadiga. Väljalase ootab osa D, ehk tehniku töölauakatse peab olema tehtud enne osa C lõppu. Kui katse jääb tegemata, läheb osa D M3.x-i ja `v0.10.0` tuleb ilma selleta. *Soovitus: oota osa D ära. Teekaardi „Valmis kui“ nõuab GND-soovitust.* **Muudetud 2026-12-04 (kasutaja):** `v0.10.0` tuleb ilma osa D-ta; GND-valija tingimus liigub õpetaja v1 vastuvõttu.

## Globaalsed piirangud

Kehtivad M2.4 piirangud:
- strict TS;
- failid ≤ 400 rida;
- sõltuvusreeglid;
- tekstid `i18n/et.ts`-is;
- kümnendkoma;
- iga kaart kontrollitakse käsuga `pnpm bb-review-card <ID> --plan`;
- uusi sõltuvusi ei lisata ilma kasutaja loata;
- Codex kasutab ainult sünteetilisi projekte ja fotosid.

Nimega testid on kaardi loendi järgi ja lisateste ei tehta. Rajad:
- **rada B:** ülesanded 2, 7 ja 11 (hindamise reeglid, remondi andmed, vastuvõtt);
- **rada A:** ülesanded 1, 3–6 ja 8–10.

## Ülesanded

**Osa A · Mõõtmise tuum**

1. **`parseReading` kõigile režiimidele** (rada A, otsus 1).
   - `ReadingMode` on `voltage`, `resistance` või `diode` ([M3-6](../tasks/M3-6.md)). Takistus `10k`, `4k7`, `10 kΩ`, `2,2 M`; diood `0,62`, `620 mV`; `OL` suur- või väiketähtedega.
   - Vigane sisend annab `null` 04 reeglite järgi (`3 5 V`, `1 000`).
   - `formatReading` kuvab oomid ja `OL`.
2. **Hindamine ja jala hinnang** (rada B, otsus 2, O2).
   - `evaluate(m, nets, settings)` ja `latestVerdicts(doc)` domeenis. Kõik 04 kontrollväärtused on testides, sh must sond mujal kui GND-l, maa ja maa vahel infovihjega, ning „Sondid võivad olla vahetuses“.
   - Kustutatud kontaktiga ja aegunud mõõtmine annavad `none`.
   - Kaart [M3-7](../tasks/M3-7.md). Progressi hetkeseisu (`ProgressSnapshot`, sh `suspectMeasurements`) koodis veel ei arvutata; kahtlaste arv tuleb ülesande 4 vaatesse hinnangutest.
3. **Kiirsisestus kõigis režiimides** (rada A, otsus 3).
   - Mõõda-plokk pakub takistust ja dioodi, ning `OL`-i kahes viimases.
   - Režiimi saab valida klaviatuuriga. 20 pinget järjest ainult klaviatuuriga (`Alt+↓`, number, `Enter`) läbib Playwrighti.
   - Koht, must sond ja mustand püsivad vahetustel; eelmise jala väärtus ei salvestu uuele jalale (BB-01, BB-04, BB-11 regressioon).
4. **Hinnang ekraanil, nimekiri ja tolerants** (rada A, O2, O3). Kasutaja 2026-12-03: ülesannete 3 ja 4 nähtav tuum (takistus, diood, `OL`, hinnang pillil ja nimekirjas) on koos kaardil [M3-8](../tasks/M3-8.md) (rada B, sest käsu leping muutub). Filtrid, kahtlaste vaade, tolerantsi seade, 20 pinge klaviatuurikatse ja vahetuste regressioon on kaardil [M3-10](../tasks/M3-10.md). Eraldi projekti seadete vaadet pole, seega tolerants (failis projekti seade) on Mõõtmiste vahekaardis.
   - Jala pill ja skeemi olekumärk värvuvad hinnangu järgi. Mõõtmise real on hinnang ja vihje.
   - Nimekirjas on filtrid režiimi, hinnangu ja komponendi järgi ning vaade „Kahtlased“. Kustutatud kontaktiga mõõtmine kannab silti „kontakt kustutatud“.
   - Tolerantsi seade on projekti seadetes ja arvutab hinnangud kohe ümber.

**Osa B · Käsupalett ja kiirklahvid**

5. **Käsuregister ja `Ctrl+K`** (rada A, otsus 5, O4).
   - `KeySpec` saab valikulise `title` välja; registrist tuleb käskude loend aktiivse vaate ja valiku järgi.
   - Palett leiab käsu eestikeelse nime järgi, diakriitikast sõltumatult, ja käivitab selle. Kontekstita käsk ei ilmu.
6. **Kiirklahvide abi `?`** (rada A, O5). Sama register, rühmad, sulgub `Esc`-iga.

**Osa C · Remont**

7. **Remonditoiming ja aegumine** (rada B, otsus 4, O6).
   - Moodul `repair`: käsud `repair.add` ja `repair.remove`. Mõju komponent, võrgud, kogu plaat või mitte midagi.
   - Mõjupiirkonna mõõtmised saavad `staleByRepairId` samas ajaloosammus. Üks `Ctrl+Z` taastab mõlemad.
   - Komponendi kontekstimenüüs ja võrgu omadustes on „Märgi remont“. Aegunud mõõtmise juures pakutakse „Mõõda uuesti“.
8. **Kahjustatud alad ja logi** (rada A, O6).
   - Tööriist joonistab fotole ristküliku või ellipsi koos tekstiga (`areas`).
   - Logi vahekaart näitab remonte ja kahjustatud alasid ajajärjestuses. Klõps valib asja lõuendil.
   - Kaart [M3-12](../tasks/M3-12.md). Logi on remondimoodulis, sest see näitab ainult remondimooduli andmeid. Alal pole ajatemplit, seega alad on eraldi rühmas massiivi järjekorras.

**Osa D · Töölauakatse järel** — *edasi lükatud 2026-12-04: ülesanne 9 → [õpetaja v1](M4-opetaja-suund.md), ülesanne 10 → ootenimekiri. M3 lõpetavad M3-13 (`?` abi), M3-14 („Mõõda uuesti“ taastab toiteoleku) ja M3-15 (`v0.10.0`).*

9. **GND-soovitus** (rada A, parandusringi leid 08).
   - Mõõda-plokk pakub ühe klõpsuga jalga konfliktita maandusrolliga võrgus. Eraldi maandusvõrgud on eristatavad. Nimega „GND“ ilma maandusrollita võrku ei pakuta. Uues seansis on must sond kuni valikuni määramata.
10. **„Salvesta ja järgmine“** (rada A).
    - Eraldi tegevus liigub sama komponendi järgmisele jalale ainult õnnestunud salvestusel. Viimasel jalal jääb valik paigale. Vea korral säilivad jalg ja mustand. Tavaline `Enter` jääb samale jalale.
    - Kaardile läheb võrdlus töölauakatse ajaga ja valele jalale salvestatud kirjetega.
    - Käänupunkti menüü (leid 11) lisatakse siia ainult siis, kui töölauakatse seda nõuab.
    - [Läbimängu](M3-toolauakatse.md) leiud 2026-12-04, otsustatakse koos töölauakatse tulemusega: „Mõõda uuesti“ ei taasta toite olekut (pinge järel tuleb „Sees“ uuesti valida); piiksujadas jääb järgmine sihtjalg omaduste paneeli taha, kuni vajutad „Sobita“.

**Osa E · Vastuvõtt**

11. **Vastuvõtt `v0.10.0`** (rada B, O7).
    - Stsenaariumi sammud 10–11 e2e-na (`full_flow_steps_10_to_11`).
    - Valiku ja suumi jõudlus Tauris ühe ajavõrdlejaga (auditi leid 07, parandusringi leid 07). Tabamisindeks ainult geomeetria muutusel, kui mõõtmine seda nõuab (auditi leid 05).
    - Raja B täisring, versiooni tõstmine, kasutaja suitsukatse oma plaadiga: hinnangud, remont ja palett.

## M3 vastuvõtt: tingimus → tõend

| Tingimus | Tõend |
|---|---|
| Stsenaariumi sammud 10–11 lähevad läbi | ülesanne 11, `full_flow_steps_10_to_11` |
| Kõik 04 hindamise kontrollväärtused on testidega kaetud | ülesanne 2 |
| 20 pinget ainult klaviatuuriga; fookus ja dialoogid on klaviatuuriga kasutatavad | ülesanne 3, Playwright |
| Koht, must sond ja väärtus püsivad vahetustel; väärtus ei lähe teisele jalale | ülesanne 3 |
| Kahtlaste vaade ja filtrid; „kontakt kustutatud“ | ülesanne 4 |
| Rajaparandus märgib võrgu mõõtmised „enne remonti“; komponendita remont nõuab mõju | ülesanne 7 |
| `Ctrl+K` leiab ja käivitab käsu eesti nime järgi; kontekstita käsku pole | ülesanne 5 |
| `?` näitab kõiki kiirklahve samast registrist | ülesanne 6 |
| GND-soovitus päris maandusrolliga, kaks maandusvõrku, „GND“ ilma rollita | ülesanne 9 |
| Valiku ja suumi jõudlus on mõõdetud ja eelarves | ülesanne 11, Tauri mõõtmine |
| Kasutaja mõõdab ja märgib remondi oma plaadil | kasutaja suitsukatse |

## Mis jääb järgmistesse plaanidesse

- **Salvestuse kaart, hiljemalt M4.3:** salvestuse leiud 04–06, lühinimega tee normaliseerimine ja Astra M2.2b leid 13 (algfaili taastamine).
- **M4:** automaatpaigutus (ELK), tekstimärkused, PNG-eksport ning foto ja lõuendi ühine teisendustabel (leid 18).
- **Hiljem, eraldi otsusega:** vahelduvpinge ja dioodi automaatdiagnoos (04: V1 hindab ainult alalispinget).
- **Astra tööriistad:** leid 25, seejärel 26–30; `pnpm proof M1-3-10` J29 kontroll praeguses `main`-is.
