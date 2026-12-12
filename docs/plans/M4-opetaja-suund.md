# M4 õpetaja: suund ja järjekord

**Olek:** kinnitatud (kasutaja 2026-12-04). Teostusplaani `M4-opetaja.md` kirjutab ehitaja selle suuna järgi mustandina, arhitekt otsustab ja kasutaja kinnitab.

## Kontekst

Kasutaja soovib rakendusse õpetajat. Õpetaja juhendab plaadi diagnoosimist ja remonti lihtsast keerulisemani: GND ja ühendused ilma toiteta, siis ohutuskontroll, siis toide sees, siis komponendid ja lõpuks diagnoos. Rakendus on nii tööriist kui ka remondiõpe. Kasutaja küsis: kas töövoog tuleb enne valmis teha ja kui palju peab valmis olema, et õpetaja ja töövoo tegemine segi ei läheks?

Codex Astra auditeeris plaani 2026-12-04 (`output/review/opetaja-audit.md`, kohalik fail, 17 leidu, neist 3 blokeerivat). Arhitekti otsused leidude kohta on allpool jaotises „Auditi leiud“.

## Vastus: kui palju peab valmis olema

**Kogu töövoogu pole vaja enne valmis ehitada.** Õpetaja suunab inimest, ise ta midagi ei tee: ta loeb projekti olekut ja kutsub tööriista omaniku „ava sellel sihil“ toimingu. Seepärast on **iga õppetunni sisseehitamise tingimus** kolm asja (leid 5):

1. Selle tunni töövoog on käsitsi läbitav.
2. Tööriista omanikul on avalik avamistoiming, mis avab tööriista õigel sihil.
3. Tunni tulemus on dokumendist kontrollitav.

**Segadust ennetavad reeglid:**
- **Sõltuvus käib ühes suunas.** `guide` loeb lepinguid; ükski töövoomoodul ei impordi `guide`-i. Seda tagab depcruise'i reegel ja üks negatiivne katse (leid 8).
- **Puuduv tööriist on töövoo kaart.** Sellist tööriista ei ehitata õpetaja sisse; see saab oma kaardi ja oma haru.
- **Ühiseid faile muudab korraga üks ehitaja.** Ühised registreerimised ja genereeritud API on ühe ehitaja töö. Ühe mooduli töövoo- ja tunnikaart ei käi paralleelselt (leid 16).
- **M3 väljalase on integratsioonipunkt,** et alus ei liiguks õpetaja ehitamise ajal.

## Järjekord

**1. M3 lõpetamine (töövoog)**
- M3-9: käsupalett. Ehituses.
- M3-13: kiirklahvide abi `?`. Rada A, mustandi kirjutab Codex.
- M3-14: „Mõõda uuesti“ taastab ka toiteoleku. Rada A, väga väike.
- M3-15: väljalase `v0.10.0`. Rada B.
- **Osa D** (kasutaja otsus, muudab O1 ja O7): GND-kandidaadi valija jääb Mõõda-ploki omanikule ja läheb õpetaja v1 GND-kaardile (leid 10). „Salvesta ja järgmine“ jääb ootenimekirja, kuni katse näitab vajadust. `v0.10.0` tuleb ilma osa D-ta.

**2. M4 · Õpetaja v1, toiteta õpe ja ohutustõend (`v0.11.0`).** Umbes 5 kaarti *(muudetud 2026-12-11: v1 õpitee on kümme toiteta tundi ja ohutustõendi UI tuleb toitega tasemele, vt [plaan M4-5i–M4-5k](M4-opetaja.md#m4-5i--toiteta-õpitee-tööpingi-järjekorras--rada-a))*:
1. **Leping, omand ja Undo (rada B).**
   - ~~Lepingu `LessonSpec` ja `UiModule.guideSteps` asukoht on `@pcbk/ui`.~~ Asendatud: [ADR-006](../adr/ADR-006-opetaja-omab-oppekava.md) (2026-12-05), õppekava ja `LessonSpec` on `guide`-is, tööriistad annavad lugejad ja avamistoimingud koostest.
   - Mootori ja UI paar `guide` omab ainult välja `guide`; käsud `guide.skip` ja `guide.unskip` muudavad ainult `guide.skipped`.
   - Tunni ID-d on stabiilsed; edenemine arvutatakse `Snapshot`-ist ja püsivat uut välja ei lisata (leiud 6–8).
   - Testitakse Undo-d, uuesti avamist ja kirjutuskaitset.
   - Depcruise'i reegel keelab töövoomoodulitel importida `guide`-i.
2. **Paneel ja esimene läbitav tund (rada A).**
   - Paneel asub pesas `contextPinned`; ülaribal on edenemine ja klaviatuuriga tee jooksva tunni juurde.
   - Kui sihtmärk valitakse, jäävad tunni „Miks“ ja „Kuidas“ nähtavale (leid 15).
   - Õppimise edenemine on lahus kaardistuse valmidusest.
   - Tase 1: foto, mõõtkava, komponendid ja jalad.
3. **Toiteta töö ja GND (rada A).**
   - Esimese GND-võrdluspunkti määrab tehnik. Edasi pakub Mõõda-ploki ühine valija jalgu konfliktita maandusrolliga võrgus. Eraldi maad jäävad valikuteks (leid 10).
   - Tunnid õpetavad kõigepealt „Ainult mõõtmine“ (`Shift+Enter`) ja seejärel, millal on õige „Piiksub ja ühenda“ (leid 11).
   - Edenemine käib võrgu kaupa: kogu plaadi kaardistamine ja kõigi õhujoonte rajaks joonistamine ei ole tunni lõpetamise tingimus.
   - Avamine käib omanike avamistoimingute kaudu (leid 9).
4. **Ohutustõend (rada B, leiud 1–4).**
   - Toiterööbaste ja nende võrdlusmaa kaupa näitab tunnirida mõõdetud väärtust ja puuduvat tõendit: mõõtmata, `OL`, roll puudu, rollikonflikt, lühisekahtlus.
   - Tõend valitakse mõõtmise ID järgi (`measurementVerdicts`), mitte jala järgi.
   - Hinnang `none` ei ole tõend.
   - **Vahelejätmine ei ava pingestatud haru.**
   - Õpetaja ei soovita kunagi „pane toide peale“: otsus jääb tehnikule.
   - Pingestamise eelne kontroll-loend on staatiline tekst:
     - kas plaat on teadaoleva, eraldatud madalpinge alalisvooluga;
     - kas toiteallikas on õige ning pinge ja voolupiir seatud;
     - kas polaarsus on õige;
     - kas nähtavaid kahjustusi pole;
     - kas salvestatud energia on ohutu.
   - Kui toide on tundmatu või võrgupinge, lõpeb juhendatud haru enne pingestamist.
5. **Vastuvõtt `v0.11.0` (rada B).**
   - Ohutusotsust testitakse puhta reeglitabeliga: puuduv mõõtmine, `OL`, konflikt, vahelejätmine, remont, sama jala kaks eri vastasjalga.
   - Üks läbiv sünteetiline õpitee e2e-na.
   - Kasutaja katse päris plaadiga: GND, ühendused ja rajad.

**3. M4b · Õpetaja v2: toide sees, komponendid, diagnoos (`v0.12.0`).** Umbes 3 sisukaarti ja vastuvõtt.
- **Toide sees:** pingestatud tunnid avanevad ainult tehniku seansikinnitusega, mida ei salvestata. Kinnitus aegub, kui projekt avatakse uuesti, tehakse remont või muutub ühendus või roll.
- **Komponendid:** juhendina, mitte otsusena (leid 12):
  - diood mõlemas suunas, koos `OL`-iga;
  - kaitsme läbivus;
  - toiterööpa takistus kondensaatori juures;
  - regulaatori IN, OUT, GND ja oodatav pinge kinnitab tehnik andmelehe järgi.
- **Diagnoos:** ahel sümptom → hüpotees (vabatekstina) → oodatav näit → mõõtmine → remont → korduskatse (leiud 13–14). Uus näit üksi diagnoosi ei lõpeta.
- **Mudelimuudatused tulevad eraldi kaartidena ja ainult vajaduse ilmnemisel:** rajapunkti mõõteankur, tüübitud jalafunktsioonid, hüpoteesi seos tõendiga.

## Auditi leiud: mida võtame ja mida mitte

- **Võtame:** 1–10, 12–17.
- **Võtame osaliselt, leid 11:** „Ainult mõõtmine“ õpetatakse enne „Piiksub ja ühenda“-t. Astra soovitas ka piirata taseme 2 tulemuseks ühe vooluahela; seda ei võta. Kasutaja eesmärk on kaardistada terve plaat, alustades GND-st. Seepärast arvutatakse edenemine võrgu kaupa ja kogu plaadi kaardistamine ei ole kohustuslik.
- **Astra küsimuste vastused:**
  1. v1 sihtrühm on teadaoleva, eraldatud madalpinge alalisvooluga plaat. Muul juhul lõpeb juhend enne pingestamist.
  2. Kinnitus on seansipõhine ja aegub nagu ülal kirjeldatud.
  3. GND-valija omanik on Mõõda-plokk. Osa D edasilükkamise otsustab kasutaja selle plaani kinnitamisega.
  4. Õppimise edenemine on võrgu ja tunni kaupa ja jääb lahus kaardistuse valmidusest. Hüpotees on v2-s vabatekst.

## Muudetavad failid

- **v1 kood:**
  - ~~`packages/ui/src/shell/UiRegistry.ts`: `LessonSpec`, `guideSteps`;~~ (ADR-006: ei muudeta)
  - uus moodul `packages/features/guide/`;
  - registreerimine failides `packages/features/engine.ts` ja `ui.ts`; muudatused `composition.ts`-is (`UI_ONLY_MODULES`) ja `RESERVED_FIELDS`-is;
  - `.dependency-cruiser.cjs`: uus reegel;
  - tunnid ja avamistoimingud moodulites `photo`, `components`, `connections`, `nets` ja `measurements`.
- **Taaskasutus:**
  - `resolveNets` ja `describeNets` (`packages/domain/src/rules/`);
  - `evaluate` ja `evaluationContext` (`packages/domain/src/measure/evaluate.ts`);
  - derive `measurementVerdicts` (`packages/features/measurements/engine/derive.ts`);
  - `useSessionStore` (`packages/ui/src/shell/session-store.ts`);
  - pesad `contextPinned` ja `topBar`.
- **Dokumendid:** `docs/plans/M4-opetaja.md` (uus; mustandi kirjutab Codex selle plaani järgi), `docs/07-teekaart.md` (M4.1 juhend asendub õpetajaga), `docs/05-moodulid.md` (`guide`), `docs/02-kasutaja-teekond.md` § 3.1, `docs/plans/M3-…` (O1, O7, osa D).

## Kohe pärast kinnitamist

1. Uuendan dokumendid ja teen commit'i `main`-i: M3 plaan (O1, O7, osa D), teekaart ja `05`.
2. Codexile kaks ülesannet: M3-13 ja M3-14 kaardimustandid; M4 plaani mustand `output/plan-draft/M4-opetaja.md`.
3. Arhitekt otsustab mustandi `Lahtine:` read ja salvestab plaani. Tundide sisutekstid kinnitab kasutaja kui remonditehnik.

## Kontroll

- **Iga kaart:** rajal A kaardi testid ja `pnpm check`; rajal B täisring.
- **Õpetaja v1:**
  - ohutusreegli tabelitest;
  - üks sünteetiline õpitee e2e-na (siht, fookus, tagasitee, vahelejätmine ja selle tagasivõtmine);
  - depcruise'i negatiivne näide.
- **Kasutaja katse `v0.11.0`-ga:** õpetaja juhatab GND-st ühenduste ja radadeni ning peatub ohutustõendi juures. *(2026-12-11: peatub toiteta õpitee lõpus või pideva piiksu korral tunnis 5.)*
