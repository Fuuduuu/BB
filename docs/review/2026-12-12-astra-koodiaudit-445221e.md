# Astra koodiaudit `445221e` · leidude paigutus (2026-12-12)

Astra tegi seitsmeosalise koodiauditi alusel `445221e` (`v0.10.0` kood koos M4 õpetajaga). Raportid ja korduskatsed on põhikaustas `output/review/astra-osaN-445221e/` ning arhitekti kontroll osade kaupa failides `output/astra/osaN-tulemus.md`; need pole Gitis. Viide „5/01“ tähendab osa 5 leidu 01. Paigutuse kinnitas kasutaja 2026-12-12.

## Kokkuvõte

- Astra raportites on 96 kirjet: 24 P1, 52 P2 ja 20 P3.
- 24 P1-st on 2 parandatud enne `v0.11.0`-i: 2/01 ja 2/02, kaart [M4-5m](../tasks/M4-5m.md).
- 17 P1-te hindab arhitekt P2-ks. Need on päris vead, aga vajavad harva tegevuste järjekorda või on nähtavad ja ühe Undo'ga tagasi võetavad.
- 5 P1-te hindab arhitekt P3-ks. Need tekivad ainult võõrast failist, veebiversioonis või mõnesekundilise failivahetuse korral.
- Projekti põhifail ei kaota üheski leius andmeid.

## Kasutaja otsused 2026-12-12

1. Tuleb `v0.11.1` kaardiga H-4, enne hooldusvooru.
2. **Sama kihi ristumine.** Raja joonistamine ja muutmine ristumist ei luba. Komponendi nihutamine on lubatud, aga tekkinud ristumine saab nähtava konfliktimärgi.
3. **NC-märkega jala ühendamine.** Rakendus küsib: „Jalg on märgitud NC. Eemaldan märke?“
4. Allolev paigutus on kinnitatud ja kantud [teekaarti](../07-teekaart.md#m40--õpetaja).

## `v0.11.1` · H-4 · Käsk läheb õigele sihtmärgile (rada A)

| Leid | Mis juhtub | Parandus |
|---|---|---|
| 5/01 | Mitmikvaliku teise jala kontekstimenüü muudab esimest jalga | Jala menüü kasutab paremklõpsatud jalga |
| 5/02 | Delete mõõtmise kustutamisnupul kustutab lõuendil valitud komponendi; nooleklahv nihutab seda | Lõuendi tööriista klahvid ei tööta, kui fookus on nupul või vahekaardil |
| 4/01 | Takistuse pooleli arv salvestub kordusmõõtmisel pingena | Mustandi võtmes on ka režiim |
| 4/02 | Kui Piiks on pooleli, näitab lõuend Piiksu sondipaari, aga salvestus läheb mõõteploki paarile | Kordusmõõtmine lõpetab Piiksu sihi |
| 4/04 | Muutmata sildivormi salvestus kustutab liidetud võrgu teise sildi nime ja rolli | Vorm saadab ainult muutunud väljad |

## Hooldusvoor pärast `v0.11.0`-i

- **1 · Salvestuse vastupidavus (B).**
  - 1/01: toiming seob kutsumise hetke seansi.
  - 1/02: loobumise ajal mootor käske vastu ei võta.
  - 1/05: A sulgemisviga ei varja B salvestusviga.
  - 1/06: B esimene teavitus kasutab B fotohoidlat.
  - 6/07: loomise või taaste veateade ütleb, kas fail loodi ja kus see on.
  - 6/03: asenduse kinnitus kontrollib ka faili identiteeti.
- **1b · Varukoopiad (B).**
  - 6/01–02: alus ja koristus ei sõltu faili muutmisajast ega kellast.
  - 6/01: taaste kontrollib viidatud fotosid enne lõppfaili avaldamist.
  - 6/05: automaatse varukoopia tõrge annab hoiatuse.
  - 6/06: negatiivne ajavahe ei lükka dokumendikoopiat edasi.
- **2 · Lõuendi ja kesta vead (A).**
  - 3/01: teine klõps algusjalal ei ühenda kõrvaljalaga.
  - 3/02: kattuvate padjandite korral eelistatakse valitud kihti.
  - 3/03–04, 3/08, 3/11, 4/03: pooleli joonistus või avatud sildivorm katkeb, kui dokument selle all muutub.
  - 3/07: plaadiotsa ümberkinnitus ei jäta skeemijuhet diagonaaliks.
  - 3/10: korduvate nimede korral näidatakse jala numbrit.
  - 3/13: eelvaade näitab kogu teed.
  - 5/03: kontekstimenüü sulgub, kui avaneb dialoog.
  - 5/06: sildivormi paremklõps ja ratas ei lähe lõuendile.
  - 5/11: lõuendi fookus on nähtav.
  - 5/07–10: projekti vahetus lähtestab ootel sulgemise, veaoleku, lohistuse ja puuduva faili märke.
  - 5/12: skeemi tööala nimi.
  - 5/13: vaate nihutamine nooleklahvidega.
  - 5/14: vahekaardi `aria-controls`.
  - 2/03: joonduse mõõtkavaküsimus ei kirjuta üle pööret ega nihet.
  - 2/04: keskpadjandita QFN-i saab uuesti paigutada.
  - 2/07: juhtmejoonis kaob, kui korpus muutub alaks.
- **2b · Mõõtmised, võrgud ja remont (A).**
  - 4/05: remondi lisamine ja eemaldamine kasutavad sama järjestusreeglit.
  - 4/06: jala ja võrgu ajaloos on aegunud ja kustutatud kontakti märgid.
  - 4/09: piiksu kinnitus aegub uuema näidu järel.
  - 4/10: samanimelised rollid on eristatavad või keelatud.
  - 4/11: vaikerolli liiki ja pinget ei saa muuta.
  - 4/12: remondilogi ei vii uuele samanimelisele jalale.
  - 4/13: mõjuarv loeb ainult kehtinud näidud.
  - 4/15: mitme ankru remondi logi.
  - 7/02: tühi võrguloend remondil tõrjutakse.
  - 3/09: NC-märkega jala ühendamisel küsitakse (otsus 3).
- **2c · Sama kihi ristumine (A, otsus 2).**
  - 3/05: käänupunkt teise raja peal.
  - 3/06: käänu lohistamine ja eemaldamine, otsa liigutamine ning liitepunkti kinnitus kontrollivad ristumist.
  - 1/07: komponendi nihe näitab konfliktimärki.
- **3 · Jõudlus (A).** Astra lisandeid pole.

## M4.3 · Jagatud faili turve (B)

Avamine kontrollib dokumenti sama reegliga kui käsk:
- 7/01: läbivusmõõtmine pole korraga „OL“ ja piiks; negatiivne takistus on keelatud;
- 7/03: tolerants on käsu piirides;
- 7/04: kalibreering on vastuoluta;
- 2/05: aktiivne foto on olemas;
- 1/04: raja otsad on samal kihil;
- 1/11: vorming 0 annab selge vea;
- 1/12 ja 2/09: `1e308` mõõdud.

Samas: 1/03 jala eemaldamine vahetatud `padMap`-iga annab padjandile vale jala. Parandus vajab mudelisse tähist „padjand ilma jalata“.

## Hiljem

- **Enne v2-te.** 1/08: ohutustabel (`safetyRows`) seob tõendi näidu, mitte jala numbriga.
- **M4.1.** 1/09–10: skeemijuhtmete kattumine automaatpaigutuse juures.
- **Veebiversioon (testikest).**
  - 5/04: kahe vahelehe konfliktist pole päästeteed;
  - 5/05: lehe kerimine nihutab kursori näitu;
  - 6/04: vana seanss kirjutab üle sama tunnusega projekti;
  - 6/08: kustutatud IndexedDB;
  - 6/09: salvestamata foto jääb baasi;
  - 6/10: aegunud vaheleht kirjutab vaate üle;
  - 6/11: ootele jääv baasiuuendus.
- **Väljalaske töövoog.**
  - 6/13: MSI sisemist versiooni ja arvu ei kontrollita;
  - 6/14: sildi hetkesihti ei võrrelda ehitatud commit'iga.
- **Lepingud ja kontrollid.**
  - 6/12: kasutamata `photo_import_path`;
  - 7/05: `connectBeepPins` lisaväli;
  - 7/06: muudetav võrguvahemälu;
  - 7/07: vaatehoidla mitteserialiseeritavad väärtused;
  - 7/08: tööriist ilma käsuta osalises koostes;
  - 7/09: tootekood ei impordi testikausta ega kasuta muutujaga `import()` (osast 2 välja, kasutaja 2026-12-14);
  - 7/10: `features/ui.ts` jääb API kontrollist välja;
  - 7/12: registri skeem vs käsu nimi;
  - 7/13: `.spec.ts` ühiktest käivitub või keelatakse (osast 2 välja, kasutaja 2026-12-14);
  - 7/14: katvus ilma `index.ts`-ita.
- **Kuva ja äärmuslik sisend.**
  - 2/06: nähtamatu märk tähises;
  - 2/08: kustutatud UID taaskasutus käsuliideses;
  - 2/10: murdarvuline jalgade arv;
  - 3/12: radade laiuste kattumine;
  - 4/07: „Plaadil“ rida avatud paari asemel;
  - 4/08: väike näit paistab nullina;
  - 4/14: CSV ei erista konflikti ja nime „5V + GND“;
  - 4/16: üle 300 kohaga arv salvestub nullina;
  - 5/15: suum `1e-310`.

## Tehtud koos selle kirjega

7/11, 7/15 ja 7/16: [moodulikaardis](../05-moodulid.md) on nüüd praegused käsunimed, `repair.remove` on omanike tabelis ja kavandatud kaastööd on märgitud.
