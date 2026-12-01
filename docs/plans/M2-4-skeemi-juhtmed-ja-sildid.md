# M2.4 · Skeemi juhtmed, sildid ja mõõtmine skeemilt: teostusplaan

**Olek:** kinnitatud 2026-11-28. Kasutaja kinnitas soovitused O1–O7 („Jah, kinnitan“). Samal päeval võttis kasutaja vastu komponentide kujunduse v2 („Jah, võta“). See muutis O6 ja lisas ülesande 3, endised ülesanded 3–7 on nüüd 4–8. Kaardid kirjutatakse vahetult enne iga ülesannet ([snaipriülesanded](../tasks/README.md)). Hetkeseis on [STATUS-es](../STATUS.md).

**Eesmärk:** tehnik joonistab skeemil juhtmed jalast jalani, annab võrkudele nimed ja näeb toite- ning maandussümboleid nagu päris skeemil. Plaadil tehtud ühendus on skeemil olemas ja vastupidi, sest see on sama ühendus. Jalu saab mõõta ja piiksutada otse skeemilt. Kasutaja `v0.8.0` tähelepanekute põhjal saavad komponent, jalad ja teek uue kujunduse (v2), komponendi info on kujundatud mullis ja NC-jalg on selgelt näha.

**Alus:** `main` `4ed9e25` (`v0.8.0`). Uus haru `codex/m2-4` tehakse `main`-ist ja tööpuu luuakse esimese kaardiga.

**Sisend:**
- [07 › M2.4](../07-teekaart.md#m24--skeemi-juhtmed-sildid-ja-mõõtmine-skeemilt);
- [02 § 13.1 Skeem](../02-kasutaja-teekond.md#131-skeem-muudetav) ja [02 § 16](../02-kasutaja-teekond.md#16-vastuvõtustsenaarium-e2e-test-plaat-algusest-lõpuni) sammud 6–9 ja 13;
- [03 § 8 Skeemivaade](../03-arhitektuur.md#8-skeemivaade) ja [ADR-004 § 2](../adr/ADR-004-kaks-vaadet-ja-uhendused.md#2-ühendus-on-teadlik-otsus-joonistus-on-eraldi) (üks ühendus, kaks joonistust);
- [Astra arhitektuuriaudit](../review/2026-11-27-arhitektuuri-audit-cbd4d42.md#arhitekti-triaaž-2026-11-27), leiud 03, 04, 09 ja 10;
- [M2.3 suitsukatse tulemus](M2-3-uleandmine.md#suitsukatse-tulemus) (NC-tähis ja komponendi info);
- [komponentide kujundus v2](../design/komponendid-v2/kujundus-v2.md) ja selle arhitekti otsused (kasutaja võttis vastu 2026-11-28).

**Failivorming ei muutu (O3).** Vajalikud väljad on vormingus v1 juba olemas:
- ühenduse `schematic.waypoints`;
- liitepunkti `schematic.at`;
- `NetLabel { anchor, name?, roleId? }` ja võrgurollid.

Toite- ja maandussümbolid on esitus, mitte andmed (03 § 8).

## Tegelik lähtekoht

Kontrollitud `main`-is pärast `v0.8.0` liitmist.

- **Skeem joonistab ainult sümboleid.** `schematicLayers` on ruudustik ja `symbolLayer`, `schematicTools` on ainult paigutus. Ühendusi, liitepunkte ega silte skeem ei näita. Seega pole plaadil tehtud ühendused praegu skeemil nähtavad.
- **Jalad on skeemil tabatavad** (`kind: 'pin'`), nii et jala valik ja Mõõda-plokk saavad skeemilt sisendi. Must sond (`M`), Piiks (`B`) ja kiirühendus (`C`) on registreeritud ainult plaadil.
- **Haru teab ainult plaati.** `branchConnection` (`packages/domain/src/rules/connections.ts:345`) nõuab plaadijoonistust ja jagab ainult `board.waypoints`-i. Skeemitee jääb esimesele poolele ja uuel liitepunktil pole skeemikohta (auditi leid 03).
- **Võrgusildil pole kasutajaliidest.** `nets.assign` loob või teisaldab võrgu ainsa nime- ja rollisildi, kuid kumbki vaade silte ei joonista. Võrgunime otsivad kaks indeksit ja varuotsing (leid 09).
- **NC.** Plaadil on `NcCross` ja 1 px rõngas (`PinMarker.tsx`), skeemil `pin.nc` väärtust ei arvestata.
- **Komponendi ümber on plaadil neli eraldi teksti:** tähis ja väärtus (`ComponentShape`), jala number ja nimi (`PinLabels`), näidud (`ReadingLabels`) ning radade võrgunimed. Igaühel on oma paigutus ja need ei moodusta tervikut.
- **Kumer juhe** on ruutbezier, mille kõverus tuleb lõigu pikkusest (`geometry/drawing.ts`). Poolitatud kaart ei saa sama valemiga täpselt esitada (M2.1 leid 16).
- Klahvid `W` ja `L` on vabad.

## Kavandatud otsused

1. **Üks ühendus, kaks joonistust.** Skeemijuhe ja plaadirada on sama `Connection` (ADR-004). Skeemil:
   - joonistatud ühendusel on täisnurksed käänud 2,54 mm ruudustikul;
   - joonistamata ühendus on õhujoon otse otste vahel ja selle saab peita nagu plaadil;
   - ühendust, mille mõni ots pole skeemil, ei joonistata.
2. **Joone stiil näitab taset** (02 § 13.1): oletatud ühendus on katkendjoon, nähtud ja mõõdetud ühendus on pidev joon. Tase tuleb olemasolevast tuletisest `connectionLevels`.
3. **Haru säilitab teise vaate tee (O1, leid 03).** Haru jagab teise vaate joonistuse samas suhtelises kohas. Liitepunkt saab selles vaates koha, skeemil ruudustikule haagitud. Kui teises vaates joonistust pole, jääb liitepunkt seal paigutamata ja kuvatakse naabrite keskel, kuni kasutaja seda liigutab. Reegel kehtib mõlemas suunas ja on üks samm ajaloos.
4. **Samad käsud, vaate parameeter.** Juhe skeemil on `connections.add` skeemijoonistusega. Kui otsad on juba otse ühendatud ja skeemijoonistust pole, saab olemasolev ühendus joonistuse ja uut ühendust ei teki. „Eemalda skeemijoonistus“ jätab ühenduse alles, „Kustuta ühendus“ eemaldab selle mõlemast vaatest.
5. **Silt ja toitesümbol on võrgu esitus.** `L` seab võrgu nime ja rolli olemasoleva `nets.assign`-iga. Toite- ja maandusrolliga võrgu jalgadel on sümbol (O4). Sama nimi ega roll ei liida võrke (ADR-004).
6. **Mõõtmine on sama mõlemas vaates.** Must sond, Piiks ja kiirühendus kasutavad skeemil samu käske ja mustandeid. Skeemi jala otsas on sama olekumärk kui plaadil.
7. **Komponendi kujundus v2 ja infomull (O6).** Lõuendil on komponent ja jalad [kujunduse v2](../design/komponendid-v2/kujundus-v2.md) järgi. Detailinfo on ühes mullis, mis on sama mõlemas vaates ja mille tekst ei skaleeru suumiga.

```mermaid
flowchart LR
  H["Haru ühes vaates"] --> Q{"Kas teises vaates on joonistus?"}
  Q -- jah --> J["Teise vaate tee jagatakse samas suhtelises kohas, liitepunkt saab sealse koha"]
  Q -- ei --> U["Liitepunkt jääb teises vaates paigutamata ja kuvatakse naabrite keskel"]
  J --> Z["Üks Ctrl+Z taastab mõlemad joonistused"]
  U --> Z
```

## Kasutaja otsused enne ehitust

- **O1 · Kahe vaate haru (leid 03).** Haru jagab teise vaate joonistuse samas suhtelises kohas ja liitepunkt saab sealse koha. Joonistuse puudumisel jääb liitepunkt teises vaates paigutamata. *Soovitus: jah. Kasutaja skeemijoonistus ei lähe plaadil haru tehes katki ja ükski kuju ei teki ilma kasutajata.*
- **O2 · Juhe ja õhujoon skeemil.** `W` joonistab täisnurkse juhtme ruudustikul. Joonistamata ühendus on peidetav õhujoon. Oletatud ühendus on katkendjoon, nähtud ja mõõdetud ühendus on pidev joon. *Soovitus: jah. Nii ütleb 02 § 13.1 ja tehnik näeb skeemilt, mis on kontrollitud.*
- **O3 · Failivorming ei muutu.** Võrgusilt on ankru, see tähendab jala või liitepunkti juures automaatselt valitud küljel, ja seda ei saa vabalt lohistada. M2.1 leid 16 (kumera juhtme kuju harul) jääb lahtiseks, sest täpne kuju vajaks failis kaare kontrollpunkti. *Soovitus: jah. Vabalt paigutatav silt ja kaare kuju vajavad vormingu muudatust ning neid saab teha hiljem ühe vormingu otsusega.*
- **O4 · Toite- ja maandussümbolid rolli järgi.** Toite- või maandusrolliga võrgu igal skeemil oleval jalal, millel pole skeemijuhet, on väike sümbol: maandus IEC kujul, toide rolli nimega (näiteks `5V`). Iga sellise võrgu juures on vähemalt üks sümbol. Selle võrgu joonistamata õhujooned on skeemil peidetud. *Soovitus: jah. GND-juhtmeid ei pea joonistama ja skeem loeb nagu päris skeem (02 § 16 samm 13).*
  - **Kasutaja täpsustus 2026-11-29 ([M2-4-11](../tasks/M2-4-11.md)).** Iga sama elektrivõrgu skeemil eraldi joonistatud rühm saab ühe märgi, ka siis, kui teistel sama võrgu rühmadel on märgid juba olemas. Omaette nähtav jalg saab oma märgi. Õhujoon ja juhtmete ristumine rühmi ei ühenda. Kui kaks rühma ühendatakse nähtava skeemijuhtmega, piisab ühisest märgist.
- **O5 · Mõõtmine skeemilt.** Must sond (`M`), Piiks (`B`) ja kiirühendus (`C`) töötavad ka skeemil. Piiksuga salvestatud ühendus ilmub skeemil õhujoonena. *Soovitus: jah. Tehnik saab mõõta sealt, kus ta parasjagu vaatab.*
- **O6 · Komponendi kujundus, infomull ja selgem NC (kasutaja tähelepanekud; muudetud 2026-11-28 [kujunduse v2](../design/komponendid-v2/kujundus-v2.md) järgi).**
  - Lõuendil on komponent ja jalad kujunduse v2 osade B ja C järgi:
    - üks halo aluskiht ja täidetud padjad;
    - jala number ja olekuääris on padja sees;
    - tähis ja väärtus on kere sees, kui need mahuvad.
  - Näidud jäävad jala juurde korrastatud pillidena: olekuvärv, märk ✓ või ! ja peen viitejoon padjani.
  - Valitud või kursori all oleval komponendil avaneb infomull. Selles on tähis, väärtus, märgistus, korpus ja jalgade tabel: number, nimi ja viimane näit olekuvärviga.
  - Mull on mõlemas vaates sama. See ei kata komponenti, ekraanil on selle suurus püsiv ja see kaob, kui valik lõpeb.
  - NC on plaadil tuhm padi ja rist keskel, numbrita. Risti joon on 2 px kontrastse äärisega. Skeemil on NC IEC ühendamata rist jala otsas.
  - Ehitaja teeb ekraanipildid mõlemas teemas ja kasutaja kinnitab kujunduse enne kaardi vastuvõttu.

  *Ajalugu: algne O6 viis näidud jala kõrvalt mulli. Kasutaja võttis samal päeval vastu kujunduse v2, kus näidud jäävad lõuendile pillidena, sest remondis on vaja pingeid ühe pilguga võrrelda.*
- **O7 · Väljalase.** M2.4 lõpus tuleb `v0.9.0` ja suitsukatse oma plaadiga. Katses joonistad skeemil juhtmed, annad võrkudele rollid GND ja 5V ning mõõdad skeemilt. *Soovitus: jah. M2 on siis tervikuna valmis.*

## Globaalsed piirangud

Kehtivad M2.3 piirangud:
- strict TS;
- failid ≤ 400 rida;
- sõltuvusreeglid;
- tekstid `i18n/et.ts`-is;
- kümnendkoma;
- iga kaart kontrollitakse käsuga `pnpm bb-review-card <ID>`;
- uusi sõltuvusi ei lisata ilma kasutaja loata;
- Codex kasutab ainult sünteetilisi projekte ja fotosid.

Nimega testid on kaardi loendi järgi ja lisateste ei tehta. Rajad:
- **rada B:** ülesanded 1, 4, 5 ja 8 (mootori leping, ühenduste andmed, vastuvõtt);
- **rada A:** ülesanded 2, 3, 6 ja 7.

## Ülesanded

**Osa A · Ettevalmistus**

1. **Kihireegel, testikäsud ja võrguinfo** (rada B, leiud 04, 10 ja 09). See on verstaposti ainus hooldusvoor.
   - Moodulijuure abifail ei ava kihireeglist möödapääsu. Vahendatud tee lubav ja keelav juhtum on regressioonikatses (04).
   - Testide käsulaiendused on ainult testi tüübiprojektis. Lõppkooste registreeritud käsu-ID-d vastavad tootmiskäskudele ja kirjaveaga ID annab tüübivea (10).
   - Võrgu leping annab ühe liikme järgi otsitava võrguinfo: nimi ja selle päritolu (kasutaja, import või automaatne). Raja silt ja ühenduse omadused kasutavad seda ning kaks indeksit ja varuotsing kaovad (09).

**Osa B · Kasutaja tähelepanekud**

2. **Komponendi kujundus v2, infomull ja selge NC** (rada A, O6, otsus 7, [kujunduse v2](../design/komponendid-v2/kujundus-v2.md) osad B ja C).
   - Komponent ja jalad on lõuendil kujunduse v2 tabeli järgi. Kasutatakse ainult olemasolevaid tokeneid mõlemas teemas.
   - Ühendatud padja rollivärv tuleb võrgumooduli `netRoleColor`-ist koostu kaudu.
   - Näidud on pillides. Näitude ja tähiste paigutus arvestab pilli tegelikku kasti.
   - Infomull on plaadil ja skeemil O6 järgi. Mull paigutub vabasse suunda ja jääb nähtava ala sisse. Pikk jalgade loend lõpeb reaga „+ veel N jalga“.
   - Tähise lohistamine plaadil (`labelOffset`) jääb alles.
   - NC-tähis plaadil ja skeemil O6 järgi.
   - 06 jalgade olekute tabel ja komponentide kirjeldus uuendatakse. Ühenduste tabel ei muutu.
   - Ekraanipildid mõlemas teemas: tihe plaat, valitud komponent mõõdetud jalgadega, NC-jalg kummaski vaates. Kasutaja kinnitab kujunduse.
   - Ülesanne on jagatud kolmeks kaardiks: [M2-4-2](../tasks/M2-4-2.md) on komponent, jalad ja NC, [M2-4-2b](../tasks/M2-4-2b.md) on näidupillid, tähise suurus ja „?“ märk ning [M2-4-2c](../tasks/M2-4-2c.md) on infomull.
3. **Teegi ikoonid ja avatud kirje** (rada A, [kujunduse v2](../design/komponendid-v2/kujundus-v2.md) osa A).
   - Teegi rea ikoon 44×30 ja avatud kirje pealtvaade on kujunduse v2 järgi: täidetud padjad, jalg 1 ruudu või lõigatud nurgaga, polaarsus ja tüübimärgid.
   - Rea teine rida näitab korpust ja mõõte kümnendkomaga. Täpne vorm on kaardil jalajälje generaatori parameetrite järgi.
   - Vaatel on miinimummõõt, et väike korpus ei paistaks sama suur kui suur.
   - Geomeetria allikas on endiselt `@pcbk/domain/footprints`; muutub ainult joonistusstiil.
   - Ekraanipildid mõlemas teemas.

**Osa C · Ühendused skeemil**

4. **Ühendused skeemil ja kahe vaate haru** (rada B, otsused 1–3, O1, O2, leid 03).
   - Skeemi ühenduste kiht näitab joonistatud juhtmeid, õhujooni ja liitepunkte otsuse 1 järgi ning joone stiili otsuse 2 järgi.
   - Klõps juhtmel valib ühenduse. Valik on ühine plaadiga.
   - Plaadil tehtud haru jagab skeemijoonistuse O1 järgi. Paigutamata liitepunkt kuvatakse skeemil naabrite keskel. Kaart [M2-4-4](../tasks/M2-4-4.md).
   - Vastuvõtukatse: kahes vaates joonistatud ühendus A–B, haru plaadil ja ühe `Ctrl+Z`-ga taastatakse mõlemad joonistused.
   - Skeemi õhujoonte nähtavus on sama lüliti kui plaadil.
5. **Juhtmed skeemil** (rada B, otsus 4, O2).
   - Tööriist `W`: klõps jalal või liitepunktil, käänud klõpsuga, lõpp jalal, liitepunktil, juhtmel (haru) või tühjal kohal (lahtine ots liitepunktiga). Käänud on täisnurksed ja 2,54 mm ruudustikul. `Esc` katkestab jäljetult.
   - Olemasolev otseühendus saab skeemijoonistuse ja uut ühendust ei teki (otsus 4).
   - Haru skeemilt jagab plaadi joonistuse samas suhtelises kohas (O1 teine suund, tõstetud ülesandest 4 siia, sest skeemil saab haru teha alles `W`-ga). Paigutamata liitepunkt kuvatakse ka plaadil naabrite keskel.
   - Sümboli liigutamisel järgib juhtme ots jalga ja lähim käänupunkt nihkub nii, et viimane lõik jääb täisnurkseks. See on sama `items.translate` samm.
   - Käänupunkti ja lõigu liigutamine. Kontekstimenüüs on „Eemalda skeemijoonistus“ ja „Kustuta ühendus“.
   - Iga tegevus on üks `Ctrl+Z` samm.
   - Ülesanne on jagatud kaheks kaardiks: [M2-4-5](../tasks/M2-4-5.md) on `W` joonistamine, haru skeemilt, plaadikohata liitepunkt ja valitud ühenduse esiletõst; [M2-4-5b](../tasks/M2-4-5b.md) on käänupunktide ja lõikude liigutamine, sümboli liigutamisel juhtme järgimine ja kontekstimenüü. Ülejäänud ülesannete kaardid on ette kirjutatud: [M2-4-6](../tasks/M2-4-6.md), [M2-4-7](../tasks/M2-4-7.md) ja [M2-4-8](../tasks/M2-4-8.md); [töö ilma arhitektita](M2-4-ilma-arhitektita.md).
6. **Võrgusildid ning toite- ja maandussümbolid** (rada A, otsus 5, O3, O4).
   - `L` ja klõps jalal või liitepunktil avab väikese sisendi: nimi ja valikuline roll. Salvestus on üks `nets.assign`.
   - Silt joonistub ankru juures automaatselt valitud küljel (O3). Rolliga silt joonistub toite- või maandussümbolina.
   - Toite- ja maandussümbolid jalgadel ning peidetud õhujooned O4 järgi.
   - Silt kasutab ülesande 1 võrguinfot (leid 09).
   - Kahe eraldi võrgu sama nimi ei liida neid ja võrkude paneel näitab neid eraldi nagu praegu.

**Osa D · Mõõtmine skeemilt**

7. **Mõõtmine ja piiks skeemilt** (rada A, otsus 6, O5).
   - Must sond, Piiks ja kiirühendus registreeritakse ka skeemivaates samade käskudega.
   - Jala valik skeemil avab Mõõda-ploki nagu plaadil. Pooleli sisestatud näit ja valitud jalg jäävad vaatevahetusel alles (Astra kasutatavuse katse 2026-11-28).
   - Skeemi jala otsas on olekumärk: ühendatud, mõõdetud OK, kahtlane, NC ja musta sondi ankur.
   - Piiksuga salvestatud ühendus ilmub skeemil õhujoonena. Näidud on pillides ja infomullis (ülesanne 2).

**Osa E · Vastuvõtt**

8. **Vastuvõtt, jõudlus ja `v0.9.0`** (rada B, O7).
   - E2E `full_flow_steps_6_to_9` failis `full-flow.spec.ts` (02 § 16). Samm 7 tähendab: R5 lisatakse skeemil ja ühendatakse juhtmetega, paigutatakse fotole ning ühendused on seal õhujoontena alles.
   - E2E: ühes vaates loodud ühendus on teises vaates olemas. Mõlemal juhul on maandusrolliga võrgul skeemil maandussümbol.
   - Tauri jõudlus (`pnpm perf:native`): 300 sümbolit ja 1000 skeemijuhet kahe käänupunktiga püsivad [03 § 7.3](../03-arhitektuur.md#73-kihid-ja-jõudlus) eelarves. Pan ja suum on ≥ 57 fps ning sümboli lohistus koos juhtmetega ≥ 45 fps. Plaadi mõõdikud koos kujunduse v2 ja näidupillidega ei lange alla `v0.8.0` mediaanide −3 %.
   - Näidisfail `v0.9.0` skeemijuhtmete, skeemil paigutatud liitepunkti ja võrgusildiga (03 § 9), katse-EXE ja kasutaja suitsukatse.

## M2.4 vastuvõtt: tingimus → tõend

| Tingimus | Tõend |
|---|---|
| Ühes vaates loodud ühendus on teises vaates olemas | ülesanded 4, 5 ja 8, E2E |
| 02 § 16 sammud 6–9 lähevad läbi (kogu M2) | ülesanne 8, `full_flow_steps_6_to_9` |
| Haru säilitab teise vaate tee ja üks `Ctrl+Z` taastab mõlemad | ülesanne 4, vastuvõtukatse |
| Juhe skeemil on täisnurkne ja ruudustikul; olemasolev ühendus saab joonistuse | ülesanne 5 |
| Võrgusilt ning toite- ja maandussümbol; sama nimi ei liida võrke | ülesanne 6 |
| Jala saab mõõta ja piiksutada skeemilt | ülesanne 7 |
| Komponent ja jalad on kujunduse v2 järgi, info on mullis ja NC on mõlemas vaates selge; kasutaja kinnitas kujunduse | ülesanne 2, ekraanipildid |
| Teegi ikoonid ja avatud kirje on kujunduse v2 järgi | ülesanne 3, ekraanipildid |
| Arhitektuuriauditi leiud 03, 04, 09 ja 10 on parandatud | ülesanded 1, 4 ja 6 |
| 300 sümbolit ja 1000 juhet püsivad eelarves; plaat ei lange | ülesanne 8, Tauri mõõtmine |
| Kasutaja joonistab oma plaadi skeemi ja mõõdab skeemilt | kasutaja suitsukatse |

## Mis jääb järgmistesse plaanidesse

- **Teemakaart pärast M2.4 (kasutaja 2026-11-28):** kuld-must tume teema ja roheline lõuend Astra prototüübist, hele teema jääb alles. Tingimused on failis [teema must ja kuld](../design/teema-must-kuld/teema-must-kuld.md).
- **Vormingu otsus (hiljem, kasutaja loaga):** vabalt paigutatav võrgusilt skeemil ja kumera juhtme kuju säilitamine harul (M2.1 leid 16, O3).
- **M3:** arhitektuuriauditist tabamisindeksi ehitus ainult geomeetria muutusel, enne mõõdetakse Tauris (05), ja üks ajavõrdleja mõõtmistele (07).
- **M4:** automaatpaigutus abilisena (ELK), tekstimärkused (`textNotes`, M4.1) ning foto ja lõuendi ühine teisendustabel ekspordi juures (leid 18).
- **Salvestuse kaart, hiljemalt M4.3:** salvestuse leiud 04–06, lühinimega tee normaliseerimine ja Astra M2.2b leid 13. Arhitektuuriauditist leiud 08, 16 ja 21.
- **M4.3 ja v1.0 vastuvõtt:** väljalaskekandidaadil sünteetiline voog loo, salvesta, sulge ja ava Tauris (leid 15).
- **Astra tööriistad:** leid 25, seejärel 26–30. Arhitektuuriauditist 11–14, 20 ja 22.
- **Arhitekt:** 05 moodulikaart registri tegelike `dependsOn`-servade järgi (leid 19).
