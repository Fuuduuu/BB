# 02 · Kasutaja teekond: äpi avamisest valmis skeemini

See dokument kirjeldab kogu töövoo ekraan ekraani haaval. Igas osas on kirjas, **mida kasutaja teeb**, **mida äpp näitab** ja **reeglid**. Paigutuse, värvide ja klahvide detailid on failis [06-kasutajaliides.md](06-kasutajaliides.md), andmete väljad ja hindamisreeglid failis [04-andmemudel.md](04-andmemudel.md).

## Ülevaade

```mermaid
flowchart LR
  A[Avaleht] -->|Uus plaat / lohista foto| B[Töölaud]
  A -->|Ava viimane| B
  B --> C[Foto ja mõõtkava]
  C --> D[Komponendid ja jalad]
  D --> E[Ühendused ja võrgud]
  E --> F[Mõõtmised]
  F --> G[Vigade otsing ja remont]
  G -->|uued mõõtmised| F
  E --> H[Skeem]
  G --> H
  H --> I[Kaardistus valmis]
  I --> J[Eksport ja raport]
```

Sammud ei ole väravad. Iga tööriist on igal ajal kasutatav ja järjekord on ainult soovitus. Parandaja võib näiteks kohe alguses ühe kahtlase jala ära mõõta.

---

## 1. Äpi avamine: Avaleht

**Kasutaja näeb:**
- suurt ala **„Lohista plaadi foto siia“**, mille all on nupp „Uus plaat“;
- **viimaste projektide** ruudustikku: pisipilt, nimi, seade, viimati muudetud ja edenemise riba;
- nuppe „Ava fail…“ ja „Näidisprojekt“.

**Kasutaja teeb ja äpp vastab:**
| Tegevus | Tulemus |
|---|---|
| lohistab foto avalehele või kleebib `Ctrl+V` | luuakse kohe uus projekt (nimi tuleb failinimest) ja avaneb töölaud koos fotoga; dialoogi ei tule |
| klõpsab „Uus plaat“ | avaneb väike dialoog (osa 2) |
| klõpsab viimast projekti | töölaud avaneb samas seisus nagu sulgemisel: suum, kihid ja aktiivne tööriist |
| „Ava fail…“ | failidialoog: `.pcbk` (projekt) või `.pcbmap.json` (prototüübi import) |
| „Näidisprojekt“ | avaneb kirjutuskaitstud koopia näidisplaadist; esimene muudatus pakub „Salvesta oma koopiana“ |

**Reeglid:**
- Esmakäivitusel on viimaste projektide asemel lühike kolmerealine selgitus („1. Lohista foto · 2. Paiguta komponendid · 3. Ühenda ja mõõda“) ning näidisprojekti nupp.
- Kui viimane projekt on puudu (fail kustutatud või liigutatud), on kaart hall ja tekstiga „Faili ei leitud“. Valikud on „Otsi üles…“ ja „Eemalda nimekirjast“.

## 2. Uus plaat

Üks dialoog, kõik väljad valikulised, nupp **„Alusta“** on kohe aktiivne.

| Väli | Vaikimisi | Märkus |
|---|---|---|
| Nimi | „Plaat 2026-11-07“ või foto failinimi | |
| Seade / mudel | tühi | nt „Pelle PV20 kontroller“ |
| Mis on viga? | tühi | üks rida, nt „ei lülitu sisse“ |
| Foto | tühi | lohistusala; võib lisada ka hiljem |
| Asukoht | `Dokumendid\PCB Kaardistaja\<nimi>.pcbk` | „Muuda…“ |

**Reeglid:** pärast „Alusta“ on fail kohe kettal olemas (salvestus algab esimesest sekundist). Fotota projekt avaneb tühja lõuendiga, millel on lohistusala ja ruudustik. Fotota saab tööd teha ka siis, kui joonistad ainult skeemi ja märgid mõõtmisi.

## 3. Töölaud

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ☰ Plaadi nimi  ▸  ●●●○○○ edenemine     [Plaat | Skeem]    ↶ ↷  ⌘K  Ekspordi │  ülariba
├───────────────┬───────────────────────────────────────────┬──────────────────┤
│ Teek          │ ┌─┐                                         │ KONTEKST         │
│ Plaadil       │ │⬚│   plaadi foto + komponendid + rajad     │ (valitud objekt) │
│ Võrgud        │ │╱│                                         │                  │
│ Mõõtmised     │ │◎│                                         │                  │
│ Logi          │ └─┘ tööriistariba                           │                  │
│ (navigaator)  │                                             │                  │
├───────────────┴───────────────────────────────────────────┴──────────────────┤
│ Foto nähtavus ━━━━●━━ 85%  ◐ Kontrast  ⟳ ⇋  Pealmine|Alumine  Kihid ▾   − 100% + ⤢  14,00 px/mm  X 12,3 Y 4,5 mm │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Vasakul navigaator:** vahekaardid *Teek* (korpused), *Plaadil* (kõik paigutatud asjad rühmades), *Võrgud*, *Mõõtmised* ja *Logi* (muudatuste ning remondi ajalugu). Siit valitakse paigutatud komponente, jalgu ja võrke. Vahekaartide kohal on **Õpetaja** kast (osa 3.1).
- **Keskel lõuend:** foto ja kogu kaardistus. Vasakus servas on tööriistariba.
- **Paremal kontekstipaneel:** valitud objekti andmed, muutmine ja mõõtmine.
- **All mõõteriba:** foto nähtavuse liugur (kohe foto all), kontrast, pööra, peegelda, poole valik, kihid, suum, mõõtkava ja kursori koordinaadid millimeetrites.
- **Ülariba:** projekti nimi, edenemine (osa 13), vaate lüliti **Plaat | Skeem**, tagasi/uuesti, käsupalett `Ctrl+K` ja Ekspordi.

### 3.1 Õpetaja („Järgmine samm“)

Õpetaja juhendab toiteta õpiteed nii, nagu remonditehnik tööpingil päriselt teeb. Kast on navigaatori vahekaartide kohal. Ülariba nupp **„Õpetaja · n/10 tehtud“** avab ja peidab selle. Iga tund algab füüsilisest tegevusest. Õpetaja avab vajaliku tööriista ja loeb tõendi projekti andmetest. Tekstid ja otsused on [M4 õpetaja plaanis](plans/M4-opetaja.md#m4-5i--toiteta-õpitee-tööpingi-järjekorras--rada-a).

| # | Tund | Tehtud, kui |
|---|---|---|
| 0 | Silmaga ülevaatus | tehnik vastas „Leidsin kahtlase koha“ või „Kahjustusi ei leidnud“ (seansi piires) |
| 1 | Ettevalmistus | tehnik vajutas „Kinnitan“ (seansi piires) |
| 2 | Plaadi foto | foto on projektis |
| 3 | Mõõtkava | foto on kalibreeritud |
| 4 | Toitepistik | pistik või toitepunktid on paigutatud ning + ja − on teada |
| 5 | Lühisekontroll | + ja − vahel on läbivuse näit |
| 6 | Maandus | − jala võrgul on roll „Maandus“ |
| 7 | Ühendus | vähemalt üks jalg on piiksu järel maaga ühendatud |
| 8 | Toiterada | + võrgul on roll „Toide“ ja vähemalt üks jalg on piiksu järel ühendatud |
| 9 | Põhipunktid | + ja kiibi või regulaatori jala vahel on näit |

- Õpetaja ei soovita kunagi plaati pingestada. Ta näitab näitu ja võrdlust, mitte otsust („korras“, „vigane“).
- Võrgutoitega (230 V) plaadi puhul lõpeb juhendatud õpe tunnis 1. Õppimiseks on harjutusplaat.
- Pidev piiks tunnis 5 peatab toiteta õpitee. Uus näit sama paari vahel (vaikus või lühike piiks) laseb jätkata.
- „Jäta vahele“ märgib tunni vahelejäetuks ja selle saab tagasi võtta. Õpetaja ei takista muud tööd rakenduses.
- Lõpus: „Õpitee lõpp: tehtud n/10, vahele jäetud m.“
- Ohutustõend (toiterööbas × maa) ja toitega tunnid tulevad v2-s. Kaardistuse valmidus ja „Märgi kaardistus valmis“ on [osas 13.2](#132-valmidus).

---

## 4. Foto ettevalmistus

**Kasutaja teeb:** lohistab foto lõuendile või klõpsab „Lisa foto“. Seejärel reguleerib nähtavust ja kontrasti; vajadusel pöörab 90° või peegeldab (alumise poole foto).

**Äpp:**
- sobitab vaate fotoga ja salvestab foto projekti faili (originaal jääb muutmata);
- telefonifoto õige suund võetakse foto EXIF-andmetest. Väga suurt fotot (üle 12 MP) näidatakse lõuendil väiksema koopiana, originaal jääb alles;
- **pööramine ja peegeldamine pööravad kogu vaate koos kaardistusega**, nii et kõik jääb fotol õigele kohale. Kaardistuse andmeid ümber ei arvutata ja jalgade numbrid ei saa valeks minna;
- „Hall“ teeb foto halliks, et värvilised rajad ja rollid paistaksid paremini välja.

**Reeglid:** foto nähtavus on vaikimisi 85 %. Liugur on alati nähtav, `0` peidab foto ja `100` näitab täielikult. Nähtavus on vaate seadistus, mitte projekti andmed, ja tagasivõtmine seda ei puuduta.

## 5. Mõõtkava

**Kasutaja teeb:** tööriist **Kalibreeri** (`K`), seejärel klõpsab kaks punkti, mille vahekaugust ta teab (Shift = rangelt horisontaalne või vertikaalne). Avaneb väike aken „Kui pikk see lõik on?“, kus on suur numbriväli (mm) ja kiirvalikud 2,54 · 10,16 (4 sammu) · 25,4 (1″) · 10 · 50 · 100.

**Teine võimalus:** paiguta korpus, mille mõõdud on standardsed (nt pinnirida või SOIC), ja joonda see kahe jalaga (osa 6.2). Kui mõõtkava pole veel kalibreeritud, küsib äpp: **„Kas kasutada seda korpust mõõtkava aluseks?“**

**Äpp:** näitab tulemust kohe (`= 14,05 px/mm · 1 px = 71 µm`). Pärast rakendamist muudavad kõik korpused suurust millimeetrite järgi ja keskpunktid jäävad paigale. Alumise riba kiip muutub roheliseks („14,05 px/mm“).

**Reeglid:** kuni kalibreerimiseni hinnatakse mõõtkava foto laiuse järgi (laius = 100 mm) ja kiip on kollane („Kalibreerimata“). Millimeetrid on siis hinnangulised ja ekspordis on vastav märge.

## 6. Komponendid

### 6.1 Paigutamine

**Kasutaja teeb:**
- *Teek* vahekaardil otsib („soic“, „led“, „usb“) või kirjutab `Ctrl+K` → „SOIC“;
- klõpsab korpust (tööriist läheb paigutusrežiimi ja kursori all liigub poolläbipaistev eelvaade) või lohistab selle lõuendile;
- klõpsab fotol sinna, kus komponent on. Paigutusrežiim jääb aktiivseks järgmise sama korpuse jaoks; `R` pöörab eelvaadet 90°, `Esc` lõpetab.

**Äpp:** annab tähise automaatselt (R1, R2 …, prefiks tuleb korpusest). **Väärtus ja märgistus jäävad tühjaks.** Teegi soovitus („10k“) võib olla väljas hall vihje, aga seda ei salvestata faktina. Uus komponent jääb valituks ja kontekstipaneel näitab selle andmeid.

**Kui komponent on teadmata:** tööriist *Tundmatu komponent* lubab märkida fotol ala. Tekib `X1` tüübiga „Muu“; jalgu saab lisada käsitsi. Hilisem korpuse või tüübi määramine muudab sama objekti.

**Komponendi saab lisada ka skeemil** (osa 13). Siis pole tal fotol asukohta ja ta on loendis „Plaadile paigutamata“. „Paiguta plaadile“ võtab sama komponendi kursori alla.

### 6.2 Õige asend ja suurus

| Viis | Kuidas | Millal |
|---|---|---|
| **Lohistamine** | haara komponendist ja vii paika; nooled nihutavad 1 px, Shift+nool 10 px | alati |
| **Pööramine** | `R` = +90°, `Shift+R` = −90°; täpne nurk tuleb kahe jalaga joondusest (`A`) ja on näha kontekstipaneelis (M1.4 otsus O2) | foto pole ideaalselt sirge |
| **Suuruse muutmine** | valitud komponendil on 8 käepidet; Shift hoiab proportsiooni; paneelis laius ja kõrgus % | foto on moonutatud või korpus erineb |
| **Parameetrid** | paneelis jalgade arv, samm, kere laius (nt SOIC-8 → SOIC-14). Sama numbriga jalad jäävad ühendatuks; kui jalgu kaob, loetleb äpp mõjutatud ühendused ja mõõtmised ning küsib kinnitust | teine variant samast perest |
| **Kahe jala joondus** | tööriist *Joonda* (`A`): klõpsa jalg 1 → klõpsa see koht fotol → klõpsa teine jalg → klõpsa see koht fotol | kiireim viis panna IC täpselt paika |

Kahe jala joondus arvutab korraga asukoha, pöörde ja ühtlase mõõtkava. Kui mõõtkava pole kalibreeritud, pakub äpp kasutada joonduse tulemust kalibreerimiseks (osa 5).

### 6.3 Identiteet

Kontekstipaneelis on komponendi kohta:
- **Tähis** (R1);
- **Korpuse märgistus**: täpselt see tekst, mida detaililt loed (`103`, `A7W`, `AMS1117`);
- **Väärtus või mudel**: sinu tuvastatud tähendus (`10 kΩ`, `AMS1117-3.3`);
- **Tüüp** (takisti, kondensaator … mikroskeem; määrab sümboli skeemil) ja **Korpus**;
- **Olek:** *Tuvastatud* või *Tuvastamata* (vaikimisi tuvastamata, kui väärtus on tühi);
- **Pool:** pealmine või alumine (`F`; alumise poole komponendid on katkendjoonega);
- **Paigaldamata (DNP):** tühi koht plaadil; jalad on olemas, kuid skeemil kuvatakse see hallina;
- **Märkused** ja **võrdluspilt** (nt andmelehe jalgade joonis, mis kuvatakse paneelis).

Tundmatu komponent: korpus „Kohandatud“ (vabalt valitud mõõdud, jalad lisatakse ise), tüüp „Muu“, olek „Tuvastamata“.

Fotol on vaikimisi näha ainult tähis; väärtuse ja märgistuse saab kihina sisse lülitada. Sildi lohistamine muudab sildi nihet, mitte komponendi asukohta.

## 7. Jalad

**Kuidas jalad välja näevad** (detailid failis [06](06-kasutajaliides.md#jalad)):
- igal jalal on number ja **jalg 1 on ruudukujuline**;
- ekraanil on jalg **alati vähemalt 10 px**, ka siis, kui vaade on kaugele suumitud;
- olek on näha värvi ja kujuga: **ühendamata** (kontuur), **ühendatud** (võrgu rolli värv), **mõõdetud OK** (roheline rõngas), **kahtlane** (punane paks rõngas), **NC** (rist);
- hiir jala kohal näitab vihjet: `U1.4 · GND · võrk GND · 5 ühendust · viimati 0,02 V ✓`.

**Kasutaja teeb:**
- klõpsab jalal: jalg valitakse, kontekstipaneel näitab **jala vaadet** (nimi, võrk, ühendused, mõõtmised) ja kogu võrk tõstetakse lõuendil esile;
- annab jalale nime: paneelis või topeltklõpsuga jala sildil (VCC, PB1, SDA);
- lisab jala: tööriist *Lisa jalg* (`J`) ja klõps komponendil. Jalg saab järgmise numbri; suurus on vaikimisi sama mis teistel jalgadel;
- märgib jala ühendamata kohaks: paneelis „Ühendamata (NC)“. Seda arvestatakse valmiduse juures tehtuna.

## 8. Ühendused

Ühenduse loomiseks on mitu viisi, sest remondis selgub ühendus eri moel. **Ühendus on alati sinu teadlik otsus:** kaks lähestikku joont, ristumine, mõõtkava või sama võrgunimi ei ühenda midagi iseenesest ([04 › Võrkude arvutus](04-andmemudel.md#võrkude-arvutus-resolvenets)).

Ühendusel on kaks eraldi osa: **elektriline side** (need kaks jalga on ühendatud) ja **joonistus** fotol või skeemil. Ilma fotojoonistuseta ühendus on õhuke katkendlik **õhujoon**, mille saab kihina peita. Väljamõeldud vaskrajana seda ei joonistata.

### 8.1 Rada (nähtud)
Tööriist **Rada** (`T`). Klõpsa jalal → klõpsa käänupunktid mööda fotol nähtavat rada → lõpeta jalal, teisel rajal või topeltklõpsuga.
- **Haakumine:** jala või olemasoleva liitepunkti külge haakumine on enne klõpsu esile tõstetud.
- **Haru:** teise raja peal lõpetamine loob seal nähtava **liitepunkti** (täpp) ja jagab selle raja kaheks, kõik ühe käsuga.
- **Lahtine ots:** tühjal kohal lõpetamine jätab raja lõppu lahtise otsa (liitepunkti), mitte varjatud ühenduse lähima rajaga.
- **Klahvid:** `Shift` = 45° nurgad, `Backspace` = samm tagasi, `Esc` = katkesta, `L` = kiht (pealmine/alumine/juhe). Kihi vahetamine ei ühenda pealmist ja alumist rada; neid ühendab ainult läbiv jalg või via.
- Lõpetamata lõigu kohal on pikkus millimeetrites.
- Rada ei jookse linnulennult: see on joonistatud mööda tegelikku teed. Äpp ei joonista rada kunagi ise.
- Sama kihi rajad ei ristu ega jookse üksteise peal, sest päris plaadil oleks see lühis. Tööriist ei luba sellist lõiku ja pakub kihi vahetust (`L`) või haru. Eri kihtide rajad ja juhe võivad ristuda.
- Kui rada algab ja lõpeb jalal, loob üks käsk nii ühenduse kui ka selle joonistuse; skeem näitab ühendust kohe. Kui ühendus on juba olemas (nt piiksust), lisatakse sellele ainult joonistus.

**Olemasoleva ühenduse joonistamine:** vali õhujoon ja vajuta „Joonista rada fotol“.

**Kaks eri kustutamist:**
- **„Eemalda joonistus“** jätab elektrilise ühenduse ja skeemi alles; fotol jääb õhujoon;
- **„Kustuta ühendus“** eemaldab elektrilise sideme mõlemast vaatest.

Mõõtmised jäävad alles ja mõlemad toimingud on tagasivõetavad.

**Rajal** saab näidata võrgu nime (silti saab lohistada), mõlema otsa tähist, märget „nähtud / oletatud“ ja viimast läbivuse tulemust.

### 8.2 Kiirühendus (oletatud)
Vali kaks või enam jalga (klõps ja Shift+klõps) ning vajuta `C`. Tekib ühendus olekuga *oletatud*, mis on fotol õhujoon. See sobib siis, kui on teada, et jalad on ühenduses, aga rada pole nähtav (näiteks plaadi all). Sama saab teha skeemil juhtme joonistamisega (osa 13).

### 8.3 Piiksumisrežiim (mõõdetud), kõige kiirem kaardistus
Tööriist **Piiks** (`B`):
1. Klõpsa jalal, mille juures hoiad musta sondi. See muutub **ankruks** (sinine rõngas ja silt „Must sond: U1.4“).
2. Klõpsa järgmisel jalal, mida punase sondiga puudutad. Kursori juurde ilmuvad kolm nuppu, mille peal on ka nende klahvid:
   - **„Piiksub ja ühenda“** (`Enter`) salvestab läbivuse mõõtmise ja ühendab jalad ühe tagasivõetava sammuna. Kui jalad on juba samas võrgus, lisatakse ainult mõõtmine. Muidu tekib *mõõdetud* ühendus (fotol õhujoon, mille saab hiljem rajaks joonistada).
   - **„Ainult mõõtmine“** (`Shift+Enter`) salvestab piiksu, aga ei ühenda midagi.
   - **„Ei piiksu“** (`N`) salvestab negatiivse tulemuse. Kui need jalad hiljem ühendatakse, hoiatab äpp: „Läbivustest ütles, et ühendust pole.“

   `Esc` katkestab ega salvesta midagi, ka mitte vastust „ei“.
3. **Piiks tähendab väikest takistust, mitte tingimata sama vaskrada:** ka 10 Ω takisti otsad või paralleelne tee läbi teiste komponentide võivad piiksuda.
   - „Piiksub ja ühenda“ ei ühenda automaatselt, kui jalad on sama passiivkomponendi otsad (takisti, pool, kaitse, kondensaator, diood …) või kui ühendamine liidaks kaks eri rolliga võrku. Siis salvestatakse ainult mõõtmine ja lõuendil küsitakse: „Piiksub läbi komponendi R5. Ühendan ikkagi?“ ([04 › Piiks](04-andmemudel.md#piiks-ei-tõenda-sama-vaskrada)).
   - Need kaitsed on abilised, mitte garantii. Otsus jääb sinule.

   ✓ kehtib seni, kuni samade jalgade vahel on kehtiv piiksuv mõõtmine. Kustutamise või remondi järel kaob ✓ ja ühenduse juures on „Mõõda uuesti“. Sama jalapaari tavaline läbivusmõõtmine taastab ✓. Tavaline läbivusmõõtmine Mõõda-plokis ei ühenda kunagi.
4. Jätka järgmiste jalgadega samast ankrust. `Shift`+klõps teeb uue ankru, `Esc` (kui nuppe pole avatud) lõpetab režiimi.

Nii saab näiteks kogu GND-võrgu kaardistada kiiresti: ankur GND-l, siis klõps ja `Enter` igal kahtlustatud jalal. Eesmärk „50 jalga alla 2 minuti“ tõendatakse kasutuskatses.

## 9. Võrgud ja rollid

**Äpp:** ühendustest tekivad võrgud ise. Kõik omavahel ühendatud jalad on üks võrk. Nimeta võrk saab automaatse nime N1, N2 …

**Kasutaja teeb:**
- *Võrgud* vahekaardil või jala/raja kontekstipaneelis valib **rolli** kiipidest: **GND · 3V3 · 5V · 12V · Signaal · Teadmata · + Uus roll**;
- annab võrgule nime (nt `VBUS`, `SDA`);
- uus roll: nimi, tüüp (maandus/toide/signaal), nimipinge (nt 24) ja värv.

**Nimi ei ühenda.** Kaks eraldi võrku võivad mõlemad olla GND; remondis võib just see olla leid. Kui need on päriselt ühendatud, kasuta „Ühenda võrguga…“, mis loob selge ühenduse.

**Rollide vaikevärvid** (muudetavad seadetes): GND **must/tumehall**, 5V **punane**, 12V **sinine**, 3V3 **oranž**, Signaal **lilla**, Teadmata **hall**. Rajad ja ühendatud jalad joonistatakse rolli värviga, nii et toiteliinid paistavad plaadil kohe välja.

**Rollikonflikt:** kui ühendus liidab kaks eri rolliga võrku (nt GND ja 5V), ei kirjutata kumbagi üle. Võrk muutub punase äärisega võrguks ja paneelis on hoiatus **„Võimalik lühis või vale ühendus: GND + 5V“** koos nuppudega „Näita ühendust“ ja „Vali õige roll“. Remondis on see sageli just see viga, mida otsitakse.

**Võrgu vaade** (klõps võrgul): kõik jalad nimekirjana (klõps viib jalale), rajade kogupikkus, mõõtmised selles võrgus ja nende hinnangud.

## 10. Mõõtmine

Põhiteekond on **Koht → Väärtus → Ühik → Salvesta**, kus ühik tuleb režiimist ise.

**Kasutaja teeb:**
1. Klõpsab jalal plaadil või skeemil (koht). Kontekstipaneeli ülaosas on alati **„Mõõda“** plokk:
   - **Punane sond (Koht):** `U1.8`;
   - **Must sond (Vastaspunkt):** sina valid selle jala, näiteks `J1.2 · GND`. Äpp pakub GND-jalga ühe klõpsuga soovitusena, aga ei vali seda sinu eest. Valitud must sond jääb mõõtmisjada ajaks lukku (lukk on näha ja lahti võetav);
   - **Režiim:** `V` · `Ω` · `Diood` · `Piiks` (`Alt+1`…`Alt+4`, sest väärtuse väli on fookuses);
   - **Väärtus:** väli on kohe fookuses. Lubatud on koma ja sufiksid (`4,98`, `4k7`, `1,2M`, `680m`); takistusel ja dioodil ka `OL` (avatud ahel);
   - **Toide:** *Teadmata* / *Toitega* / *Toiteta* (`Alt+P`). Algolek on *Teadmata*, sinu valik jääb meelde järgmiseks mõõtmiseks.
2. Vajutab `Enter` või „Salvesta mõõtmine“.

**Äpp:**
- salvestab mõõtmise ja näitab selle kohe ploki all reana `4,98 V · toitega · OK ✓ · 14:32`;
- arvutab **hinnangu** mõlema sondi võrgu rolli põhjal ([04 › Hindamisreeglid](04-andmemudel.md#mõõtmiste-hindamine)): **OK** (roheline), **madal** või **kõrge** (punane), **lühise kahtlus** (punane), **—** (pole millega võrrelda, neutraalne);
- värvib jala rõnga hinnangu järgi ja kuvab väärtuse väikese sildina jala kõrval;
- jätab fookuse väärtuse väljale. Järgmisele või eelmisele jalale viivad `Alt+↓` / `Alt+↑` ja nähtavad nupud „Järgmine jalg“ / „Eelmine jalg“. Teisel jalal klõpsamine vahetab koha. `Tab` liigub tavapäraselt vormiväljade vahel ega muuda kohta. Väärtuse väljas ei käivita täheklahvid (`R`, `T`, `V` …) lõuendi tööriistu.

**Reeglid:**
- **Koht ei vahetu kunagi iseenesest.** Tööriista, filtri, paneeli või Plaat/Skeem vahetus ega tühjale alale klõpsamine ei muuda mõõdetavat jalga (BenchBeepi viga BB-01). Kui sihtmärk on vaates peidetud, jääb Koha kiip nähtavaks koos nupuga „Näita“.
- **Sisestatud väärtus kuulub sellele sondipaarile (punane + must), millele see kirjutati.** Kui vahetad Kohta või musta sondi enne `Enter`-it, ei liigu väärtus kaasa: uus jalg avaneb oma mustandiga või tühja väljaga ja tagasi tulles on eelmise jala sisestus alles. `Esc` tühjendab mustandi. Kui jalg kustutatakse, jääb mustand alles koos selgitusega, aga seda ei saa salvestada enne, kui valid uue koha. Salvestamata mustand projekti faili ei lähe.
- **Kustutatud kontakt:** kui mõõdetud jalg või komponent hiljem kustutatakse, jääb mõõtmine ajalukku märkega „kontakt kustutatud“, aga ei mõjuta enam hinnanguid ega jalgade värve.
- **Pinge hinnang arvestab mõlemat sondi:** oodatav väärtus on Koha nimipinge miinus vastaspunkti nimipinge. Kui vastaspunkt pole GND, näitab plokk oodatavat väärtust (punane 5V, must 12V → „oodatav −7,0 V“).
- Kui vastaspunkti pole (GND-rolliga võrku pole veel), on vastaspunkt „määramata“ ja pinge salvestatakse ikkagi, aga hinnang on „—“. Äpp ei oleta tagantjärele, kus must sond oli: vastaspunkti saab hiljem mõõtmise real määrata ja siis arvutatakse hinnang.
- **OK tähendab, et näit vastab rolli järgi oodatule,** mitte seda, et komponent on korras. Pinge tolerants on projekti seadetes (vaikimisi 10 %, vähemalt 0,1 V). V1 hindab alalispinget; vahelduvpinge salvestatakse märkusena ilma hinnanguta.
- Takistus, diood ja läbivus vajavad vastaspunkti; ilma selleta on „Salvesta“ keelatud ja näidatakse vihjet „Vali vastaspunkt“. Dioodirežiimis on Koht `+` ja vastaspunkt `−`.
- Valesti sisestatud väärtus (`abc`) hoiab nupu keelatuna ja välja punasena. Andmeid ei kao.
- *Mõõtmised* vahekaart näitab kõiki mõõtmisi koos filtritega: kõik, kahtlased, toitega, toiteta, enne remonti. Klõps viib jalale.

## 11. Vigade otsing ja remont

**Kahtlaste vaade:** ülaribal või mõõteribal nupp **„Näita kahtlaseid“** tuhmistab kõik peale kahtlaste jalgade, rollikonfliktide, ühendamata toitejalgade ja kahejalgsete komponentide, mille mõlemad jalad on samas võrgus.

**Kahjustatud ala:** tööriist *Märgi ala* (`X`). Lohista ristkülik või ring fotol (põlenud koht, korrosioon, katkine rada) ja lisa lühike kirjeldus. Alad on oranžid ja kuvatakse raportis.

**Remonditoiming:** nupp „Remont…“ komponendi, võrgu või raja kontekstipaneelis ja ülaribal. Valikud: vahetatud / eemaldatud / joodetud üle / rada parandatud / puhastatud / muu, lisaks kirjeldus ja kuupäev (vaikimisi praegu).
- **Mida remont mõjutab, valid sina:** see komponent (vaikimisi komponendi juurest), valitud võrgud (vaikimisi raja juurest, nt „rada parandatud“), kogu plaat või „ei mõjuta mõõtmisi“. Komponendita remondi puhul tuleb valik teha. Äpp ei jäta muljet, et varasemad tulemused on kindlasti endiselt kehtivad.
- Pärast toimingut märgitakse **mõjutatud jalgade ja võrkude varasemad mõõtmised olekuga „enne remonti“**. Need jäävad ajalukku halli kirjana, aga ei mõjuta enam jalgade värve.
- Äpp pakub: **„Mõõda uuesti: 4 jalga“**. Klõps avab mõõtmise esimesel neist.

**Logi** vahekaart näitab ajajoont: remonditoimingud, olulised mõõtmised ja märkused. Muudatuste ajalugu (paigutused jne) on seal kokkuvõtlikult ja peidetav.

## 12. Mõõtjooned ja plaadi kontuur

- **Mõõtjoon** (`D`): klõps alguses, klõps lõpus (haakub jalgade ja rajapunktidega; Shift = horisontaalne/vertikaalne), seejärel vii hiir küljele ja klõpsa. Silt näitab millimeetreid.
- **Kontuur** (`O`): lohista ristkülik ümber plaadi. Laius × kõrgus kuvatakse automaatselt. Kontuuri vasak ülanurk on koordinaatide nullpunkt (X paremale, Y alla), mida kasutavad paneelid, BOM ja eksport.

## 13. Skeem ja kaardistuse valmimine

### 13.1 Skeem (muudetav)
Ülariba lüliti **Plaat | Skeem** (`Ctrl+Tab`). Skeem on sama projekti **teine tööpind**, mitte ainult tuletatud pilt. Selle saab avada kohe: puuduv foto, korpus, mõõtkava ega ühendus ei keela skeemil töötamist ([ADR-004](adr/ADR-004-kaks-vaadet-ja-uhendused.md)).

**Kasutaja teeb skeemil:**
- **komponendid:** lisab (sama teek, tüüp määrab sümboli), liigutab, pöörab (`R`), peegeldab ja nimetab. Skeemil lisatud komponent ilmub loendisse „Plaadile paigutamata“ ja saab fotole paigutada „Paiguta plaadile“ tegevusega: sama objekt, samad jalad, ühendused ja mõõtmised;
- **paigutamine skeemile:** fotol lisatud komponendid on skeemivaates loendis „Paigutamata“. Nupp „Paiguta skeemile“ ja klõps skeemil paigutavad komponendi, nagu plaadil (M2-3-5);
- **juhtmed** (`W`): joonistab ühendusi jala ja jala või liitepunkti vahele (täisnurga all käänudega). See on sama ühendus nagu plaadil; fotol on see õhujoon, kuni joonistad raja;
- **sildid ja märkused:** lisab võrgusilte (`L`), toite- ja maandussümboleid (rolli järgi) ning tekstimärkusi;
- **mõõtmine:** valib jalgu ja mõõdab otse skeemilt;
- **teine vaade:** „Näita plaadil“ viib sama komponendi juurde plaadil.

**Reeglid:**
- **Sümbolid:** iga komponent on sümbol vastavalt tüübile (takisti, kondensaator, elektrolüüt, induktiivsus, diood, LED, NPN/PNP, N/P-MOSFET; IC, regulaator ja konnektor on kastina, mille jalad on nime ja numbriga).
- **Tundmatu korpus:** tundmatu korpusega komponent on nummerdatud kast, kuni jalgade funktsioon on määratud. Korpuse numbrid `1, 2, 3` ei tähenda iseenesest `B, C, E`.
- **Valik on ühine:** U1 valimine skeemil valib U1 ka plaadil ja vastupidi. Tavaline valik ei suumi ega liiguta vaadet, selleks on „Näita teises vaates“. Vahetamisel säilib kummagi vaate suum ja asukoht.
- **Tähistus:** tuvastamata komponendid on küsimärgiga, DNP hallina ja oletatud ühendused katkendjoonega.
- **Automaatpaigutus tuleb hiljem (M4) abilisena.** „Paiguta lisamata komponendid“ paigutab ainult skeemile veel paigutamata sümbolid ja ei liiguta sinu senist tööd. „Paiguta valik uuesti“ on eraldi tagasivõetav tegevus.

### 13.2 Valmidus
Ülariba edenemisriba ja paneel **„Kaardistuse seis“**:

| Näitaja | Arvutus |
|---|---|
| Komponendid tuvastatud | tuvastatud / kõik (DNP ei loe) |
| Jalad kaardistatud | võrgus või NC / kõik jalad |
| Toide ja maandus | GND-roll olemas ja iga toiterolliga võrk vähemalt kahe jalaga |
| Paigutamata | komponendid, millel puudub plaadi- või skeemipaigutus |
| Oletatud ühendusi | arv; soovitus „Kinnita piiksumisrežiimiga“ |
| Kontrollimata ühenduskohti | prototüübi impordist kinnitamata liited (kui on) |
| Rollikonflikte | arv; peab olema 0 |
| Kahtlasi mõõtmisi | kehtivad, hinnanguga madal/kõrge/lühis |

Nupp **„Märgi kaardistus valmis“** salvestab kuupäeva ja hetkeseisu numbrid. Projekti avalehe kaardil kuvatakse „Valmis“. Midagi ei lukustata: tööd saab jätkata ja märke eemaldada.

## 14. Eksport ja raport

**Ekspordi** (ülariba) avab akna, kus on projekti nimi (failinimeks) ja valik **„Lisa foto taustaks“**.

| Valik | Sisu |
|---|---|
| **Remondiraport** (HTML, prinditav PDF-iks) | seade, viga, plaadi kaart, skeem, kahtlased mõõtmised, remonditoimingud, märkused, kuupäev |
| **Plaadi joonis** SVG 1:1 mm | prinditav õiges suuruses, avaneb Inkscape'is ja CAD-is |
| **Skeem** SVG / PNG | skeemivaade |
| **Pilt** PNG | plaadi kaart kõrge eraldusvõimega |
| **Võrguloend** CSV | võrk, roll, tähis, jalg, jala nimi |
| **Komponendid (BOM)** CSV | tähis, väärtus, tüüp, korpus, pool, X/Y mm, pööre, olek, DNP |
| **Mõõtmised** CSV | aeg, koht, vastaspunkt, režiim, väärtus, ühik, toide, hinnang, enne remonti, märkus |
| **Projekt** JSON | kogu kaardistus koos fotodega (Base64) vahetuseks |

CSV formaat: eraldaja `;`, kümnendkoma, UTF-8 BOM (avaneb eestikeelses Excelis otse).

## 15. Sulgemine, uuesti avamine ja taastamine

- Salvestamine toimub automaatselt: muudatus läheb kettale 1,5 s pärast viimast muudatust, pideva töö ajal vähemalt iga 10 s järel. Ka vaate muutus (suum, kihid) salvestub. Ülaribal on olek „Salvestatud · 14:32“ või „Salvestan…“. Kui kirjutamine ebaõnnestub, tuleb punane riba „Salvestamine ebaõnnestus: <põhjus>. [Proovi uuesti] [Salvesta mujale…]“. Töö jätkub ja iga järgmine muudatus proovib uuesti. „Salvesta mujale…“ teeb tervikliku koopia koos fotodega ja töö jätkub uues failis.
- Akna sulgemisel salvestatakse lõpuni ja kui see õnnestub, suletakse ilma küsimata. Kui viimane salvestus ebaõnnestub, akent ei suleta: dialoog pakub **Proovi uuesti**, **Salvesta mujale…** või **Sulge salvestamata**, ja viimane ütleb selgelt, et muudatused kaovad. Sama kehtib avalehele minekul ja teise projekti avamisel ([03 § 9](03-arhitektuur.md#salvestuse-vastutaja-savecoordinator-moodul-project)).
- Uuesti avamisel on töölaud samas seisus: vaade, kihid, aktiivne tööriist ja vahekaart.
- Kokkujooksmise järel on alles viimane automaatsalvestus. Projekti fail on SQLite ja kirjutatakse tehingutena, nii et pooleli jäänud kirjutus faili ei riku. Viimased 1,5–10 sekundit tööd, mis polnud veel kettal, võivad ootamatu katkestuse korral kaduda; seda näitab olek „Salvestan…“.
- **Koopia tee äpi kaudu** („Salvesta mujale…“, „Tee koopia“). Lahti oleva faili kopeerimine Exploreris ei ole ohutu varundus.
- Sama faili teist korda avades tuuakse ette juba avatud aken. Kui fail on avatud teises programmis või arvutis, ütleb äpp ausalt „Fail on avatud mujal“ ja pakub kas uut katset või viimase varukoopia avamist uue failina.
- **Varukoopiad:**
  - enne faili uuendamist uuemale vormingule ja iga päeva esimesel avamisel tehakse automaatne täiskoopia koos fotodega;
  - pideva töö ajal tehakse kord poole tunni jooksul väike dokumendikoopia.

  Alles hoitakse 5 viimast mõlemast. Avalehel saab projekti kaardilt valida „Taasta varukoopiast…“; taastamine teeb alati uue faili ja originaali ei puuduta.
- Tagasivõtmise ajalugu kehtib seansi jooksul (200 sammu); projekti avamisel algab see uuesti. Logi vahekaardil on kogu ajalugu ka hiljem nähtav.

---

## 16. Vastuvõtustsenaarium (e2e-test „Plaat algusest lõpuni“)

V1 on valmis siis, kui see stsenaarium läheb päris äpis läbi ilma terminali, käsitsi failide muutmise ja AI-ta. Sama stsenaarium on automaatne Playwrighti test (`apps/web/e2e/full-flow.spec.ts`), mis kasutab näidisplaadi fotot.

1. Ava äpp, lohista foto avalehele → töölaud avaneb, fotoga.
2. Kalibreeri plaadi laiusega 76 mm → kiip näitab ±0,5 % täpsusega õiget px/mm väärtust.
3. Paiguta SOIC-8, joonda kahe jalaga, muuda suurust käepidemega, pööra `R`/`Shift+R`-ga.
4. Paiguta kaks 0805 kondensaatorit (C1, C2), SOT-23 regulaator (U2), USB-C (J1) ja pinnirida 1×4 (J2) → uue 0805 väärtus ja märgistus on tühjad. Anna U1-le märgistus „ATTINY85“, väärtus „ATtiny85“ ja jalale 8 nimi „VCC“.
5. Lisa U1-le oma jalg.
6. Joonista rada J1 VBUS → C1.1 → U2.3 kahe käänupunktiga; lõpeta teine rada esimese peal → tekib liitepunkt. Kaks ristuvat rada ei ühendu.
7. Ava skeem: lisa skeemil takisti R5, ühenda see juhtmega U1.2 ja C1.1 vahele. R5 on loendis „Plaadile paigutamata“; paiguta see fotole → sama komponent, ühendused on alles ja fotol õhujoontena näha.
8. Piiksumisrežiimis: ankur C1.2; U1.4 „Piiksub ja ühenda“; J2.4 „Piiksub ja ühenda“; R5.1 „Ainult mõõtmine“ (võrk ei muutu); U1.8 „Ei piiksu“; `Esc` ei salvesta midagi.
9. Määra võrkudele rollid GND ja 5V; ühenda need kiirühendusega → näed konflikti hoiatust → `Ctrl+Z`.
10. Vali must sond J2.4 (GND) ja mõõda U1.8 toitega 4,98 V → OK (roheline); vali `Alt+↓` järgmine jalg, sisesta U2.3 4,2 V → madal (punane).
11. Märgi C1-le remonditoiming „vahetatud“ → C1 võrgu mõõtmised on „enne remonti“ ja pakutakse uut mõõtmist. Märgi VBUS võrgule „rada parandatud“ → selle võrgu mõõtmised aeguvad.
12. Lisa mõõtjoon ja kontuur; kontuur näitab 76 × 50 mm.
13. Skeemivaates: GND-l on maandussümbol, U1 valik on ühine mõlemas vaates; „Paiguta lisamata komponendid“ ei liiguta R5 ega teisi käsitsi paigutatud sümboleid.
14. „Märgi kaardistus valmis“.
15. Ekspordi raport, SVG ja kolm CSV-d → failid on olemas ja CSV päised on nagu osas 14.
16. Sulge äpp, ava uuesti viimastest projektidest → kõik ülaltoodu on alles, mõlema vaate paigutus ja vaade on samad.
