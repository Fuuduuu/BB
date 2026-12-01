# Komponentide kujundus v2 — sisend arhitektile

**Kellele:** BB arhitekt (Claude). **Kust:** Cowork-seanss 2026-11-28, disainisüsteem „PCB Kaardistaja“ (artefakt https://claude.ai/artifact/83g6r2AMbP66zunxSppyvE), repo `main` @ `4ed9e25`.
**Staatus:** võetud [M2.4 plaani](../../plans/M2-4-skeemi-juhtmed-ja-sildid.md) 2026-11-28 (kasutaja: „Jah, võta“). Erinevused ja vastused lahtistele küsimustele on jaotises [Arhitekti otsused](#arhitekti-otsused-2026-11-28). Kus see dokument ja plaan lahknevad, kehtib plaan. docs/06 uuendatakse kaardiga.

Koodi ei muudetud. Kõik allolev kasutab **ainult olemasolevaid tokeneid** (`packages/ui/src/kit/tokens.css`); uusi tokeneid pole vaja.

## Viited selles kaustas

| Fail | Sisu |
|---|---|
| `viited/teek-ikoonid.html` + `-hele.png`, `-tume.png` | A: teegi 41 korpust, navigaatori rida, avatud kirje |
| `viited/louend-komponent.html` + png | B: komponent lõuendil, 6 olekut |
| `viited/jala-olekud.html` + png | C: jala 8 olekut v2 + ühendused (ühendused = praegune spets, muutmata) |
| `viited/teek-ikoonid-joonistaja.js.txt` | A joonistuse stiilireeglid koodina (CSS-klassid `FP_CSS` faili lõpus); laiend `.txt`, et ESLint seda ei loeks |

HTML-failid avanevad brauseris; paremal üleval on hele/tume lüliti. **Joonised on käsitsi tehtud tüüpmõõtudest** — geomeetria allikaks jääb `@pcbk/domain/footprints`; v2 muudab ainult joonistusstiili.

---

## A. Teegi ikoonid ja avatud kirje eelvaade

**Fail:** `packages/features/components/ui/FootprintPreview.tsx` (`previewPad`, `previewBody`, `silhouette`, `FootprintPreview`); rida `Library.tsx` + `components.css`.

| Element | Praegu | v2 |
|---|---|---|
| SMD-padjand | silueti täide `--ink-2`; eelvaates kontuur `--ink-3` 1,2 | täide `--pad`, kontuur `--pad-edge` 0,8, nurgaraadius 25 % lühemast küljest |
| THT-jalg | ring | `--pad` ring + ava `--drill`; **jalg 1 ruut** (raadius 6 %) |
| Kere | silueti kontuur 1, täiteta; eelvaates `--body-fill` | täide `--body` 7 % läbipaistvusega + kontuur `--body` 1,3, joonistatud **padjandite peale** |
| Jalg 1 (IC) | `--body` punkt eelvaates | punkt + lõigatud nurk (chamfer ~8–15 % kere küljest) |
| Polaarsus | ainult eelvaates (`bodyLocalMarks`) | `+` anoodi kõrval väljaspool keret; katood = riba `--body` 35 % (sama mis lõuendil) |
| Tüübimärk | puudub | takisti „103“ (mono 500), MLCC kaks plaati, induktiivsus keerd, kaitse sulav — `footprintBodyMarks` kaudu |
| Silueti suurus | 28×18 | **44×30**; reas nimi 13 px + mono mõõdud 10,5 px `--ink-2` (nt „0805 · 2,0×1,25“) |
| Vaate miinimum | puudub (kõik venivad täis) | viewBox vähemalt 3,6 mm (reas 2,6 mm), et 0805 ei paistaks sama suur kui DC-pesa |
| Avatud kirje | 120×72 | suurem pealtvaade (viites 300×180) **jalanumbritega** padjandi sees, kui number ≥ 7 px; THT-l number padjandi all |

Kõik jooned `vector-effect: non-scaling-stroke`. Mõõdud-tekst reas on uus: allikas `ParamSpec`/`params` (nt korpus + mõõt); täpne tekst on lahtine küsimus (vt allpool).

## B. Komponent lõuendil

**Failid:** `packages/features/components/ui/layers/ComponentShape.tsx` (`Body`, `Labels`), `PinMarker.tsx` (`PinMarker`, `PinLabels`, `NcCross`), näit `packages/features/measurements/ui/layers/ReadingLabels.tsx`, tähise paigutus `label-placement.ts`.

**Miks:** praegu on iga padjandi ja kere ümber 3,6 px halo + oma kontuur („kastid kastides“); ühendamata jalg on tühi kast nagu kere; olekurõngad on padjandist väljas ja tiheda sammuga (SOIC) puutuvad naabritega kokku; tähis, väärtus ja näit on laiali.

**Eeskujud:** OpenBoardView (osa nimi piirikasti sees, võrgu nimi jala sees, A1/jalg 1 esiletõst, sama võrgu halo), FlexBV (jalad alati täidetud, GND/NC peidetavad), KiCad (number ja võrk padjandi sees), Altium (esiletõstmisel tuhmub muu).

| Element | Praegu (kood) | v2 |
|---|---|---|
| Halo | 3,6 px iga kere, märgi ja sildi ümber; jalal +3 | **üks** 4 px `--halo` aluskiht kere ja padjandi all; mitte topelt |
| Kere | täide `--body-fill`, kontuur 1,4 | täide `--panel` 62 %, kontuur `--body` 1,4 (tekst loeb foto peal) |
| Padjand, ühendamata | ainult kontuur `--ink-3` 1,5 | **täidetud** `--pad` 38 % läbipaistvusega, kontuur `--pad-edge` 60 % |
| Padjand, ühendatud | (spetsis rolli värv) | täis rolli värv: rollita `--pad`, GND `--role-gnd`; kontuur `--pad-edge` 1 |
| Nurgaraadius | 0 | 20 % lühemast küljest |
| Jalanumber | `PinLabels`, tekst haloga | padjandi **sees**, mono 500, `--pad-ink` (tumedal GND-l `--panel`), suurus ≈ 0,55 × lühem külg, kui ≥ 7 px (lävi sama mis praegu) |
| Mõõdetud OK | rõngas `--ok` 2,5 väljas | **sisemine** ääris `--ok` 2,5 (padjand − 2,5 px) + silt |
| Kahtlane | rõngas `--danger` 3 väljas | sisemine ääris `--danger` 2,5 + silt |
| Näidu silt | mono tekst haloga | **pill**: kõrgus 18, raadius 9, täide `--panel`, ääris 1,5 olekuvärviga, mono 11; eesliide „✓ “ / „! “; peen viitejoon 1,2 padjandini; kahtlasel tekst `--danger` 500; aegunud tekst `--ink-3` läbi kriipsutatud |
| NC | rist padjandi nurgas | tuhm padjand + rist keskel (`--ink-3` 1,5), numbrita |
| Valitud jalg | +2 px `--sel` | `--sel` 2 px raam 3,5 px väljas (üks korraga, kokkupõrget pole) |
| Piiksu ankur | 3 px sinine | `--bottom` 3 px raam väljas + silt „Must sond“ |
| Tähis + väärtus | kere kohal / all, haloga | **kere sees**: tähis mono 600, väärtus mono 10,5 `--ink-2` all; kui ei mahu, siis kere kohal nagu praegu |
| Tuvastamata | „ ?“ 75 % tähise järel | `--warn` ring (r 8) „?“ kere ülemises paremas nurgas |
| DNP | 40 % + tähis läbi kriipsutatud | sama + **rist üle kere** (`--ink-2` 1,2) |
| Alumine pool | kere katkend `4 3` | sama + padjandid 70 % |
| Valitud komponent | `--sel` kontuur, 8 käepidet + pöördekäepide | muutmata |

Tähendus ei sõltu ainult värvist: tuhmus, ✓/!, rist, raam.

## C. Mõju dokumentidele ja koodile

- **docs/06 „Jalad“ tabel muutub** (ühendamata täide, rõngaste asukoht, NC rist, näidu silt) ja „Komponendid“ punktid (tähis kere sees, „?“ märk, DNP rist). Kinnitab kasutaja.
- **Ühenduste tabel ei muutu.**
- Testid, mis eeldavad praegust renderdust (nt `PinMarker` `--ink-3` kontuur, `pad-shapes.test.tsx`, `label-pads.test.tsx`, `body-marks.test.tsx`, `reading-labels.test.tsx`, `label-obstacles.test.tsx`), vajavad mehaanilist kohandamist.
- **Sildi paigutus:** pill on laiem kui praegune tekst; `ReadingLabels`/`reading-placement.ts` ja `label-placement.ts` takistused peavad arvestama pilli tegelikku kasti (praegu arvestatakse fondi mõõte + halo).
- **Tähis kere sees** vajab „mahub / ei mahu“ otsust (kere ekraanimõõt vs teksti laius) ja varulahendust praeguse paigutuse kaudu.
- Jõudlus: pill lisab mõõdetud jala kohta 2–3 SVG elementi; suure plaadi mõju kontrollida (`apps/desktop/src/perf`).

## Lahtised küsimused (arhitekt / kasutaja)

1. Kas v2 tuleb ühe kaardina või kolmena (A teek · B lõuend · C näidusildid)? A on sõltumatu ja väikseim.
2. Rada: A on tõenäoliselt rada A; B + C muudavad lõuendi joonistust ja sildipaigutust — kas rada B?
3. Rea mõõdud-tekst (A): millised parameetrid ja mis vormingus iga korpuse kohta?
4. Rolli värvid peale GND: spetsis on rollid värvidega, kuid tokenites on ainult `--role-gnd`. Kas v2 kasutab olemasolevat rollivärvi allikat (`nets` moodul)?
5. Kas ühendamata padjandi 38 % ja kere täide 62 % jäävad fikseerituks või seotakse foto läbipaistvuse sättega?
6. Visuaalne vastuvõtt: kasutaja (heledas ja tumedas teemas, päris foto peal).

## Arhitekti otsused (2026-11-28)

Kasutaja võttis ettepaneku M2.4 plaani vastu („Jah, võta“). Plaani otsus O6 muutus selle järgi.

- **Kaardid.**
  - Osa A on M2.4 ülesanne 3 (rada A).
  - Osad B ja C on M2.4 ülesanne 2 (rada A) koos infomulli ja skeemi NC-tähisega.
  - Ülesande 2 võib kaardi kirjutamisel jagada kaheks: lõuendi kujundus ja infomull.
- **Näidud jäävad lõuendile pillidena** (v2). Infomull on kursori detailvaade: tähis, väärtus, märgistus, korpus ja jalgade tabel. Kasutaja muutis 2026-12-01 käitumist nii, et mull avaneb ainult hõljumisel, on teksti suurune ja õrnalt läbipaistev ([M3-2](../../tasks/M3-2.md)).
- **Tähis ja väärtus on kere sees**, kui need mahuvad. Muidu jääb praegune paigutus kere kohal.
- **NC on tuhm padi ja rist keskel ning numbrit pole** (v2). Risti joon on 2 px `--ink-2` kontrastse äärisega, sest kasutaja algne mure oli märgatavus. Skeemil on IEC ühendamata rist jala otsas (O6); v2 skeemi ei kirjelda.
- **Küsimus 3 (teegi rea mõõtude tekst):** otsustatakse kaardil jalajälje generaatori parameetrite järgi, kümnendkomaga.
- **Küsimus 4 (rollivärvid):** ühendatud padja värv tuleb olemasolevast võrgumooduli allikast (`netRoleColor`). Koost annab selle komponentide UI-le samamoodi nagu ühenduste UI-le.
- **Küsimus 5 (läbipaistvused):** ühendamata padja 38 % ja kere 62 % on fikseeritud. Need vaadatakse üle pärast suitsukatset.
- **Küsimus 6 (visuaalne vastuvõtt):**
  - ehitaja teeb ekraanipildid sünteetilisel fotol heledas ja tumedas teemas;
  - kasutaja kinnitab need enne kaardi vastuvõttu;
  - oma foto peal näeb kasutaja kujundust suitsukatses.
- **Jõudlus:** pillide mõju mõõdetakse M2.4 vastuvõtuülesandes. Plaadi mõõdikud ei tohi langeda alla `v0.8.0` mediaanide −3 %.
