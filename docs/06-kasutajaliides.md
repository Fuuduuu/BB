# 06 · Kasutajaliides

Visuaalne keel tuleb prototüübist ([prototype/src/app.css](../prototype/src/app.css)): vasepadjandite ja rajaga töövoo riba, solder-maski roheline, vase aktsent, Archivo ja Martian Mono. See dokument fikseerib mõõdud, värvid, olekud, klahvid ja tekstid.

## Paigutus

| Ala | Mõõt | Sisu |
|---|---|---|
| Ülariba | 40 px | navigaatori ja omaduste lülitid (`N`, `O`), projekti nimi ja salvestuse olek, edenemine, **Plaat \| Skeem**, ↶ ↷, `Ctrl+K`, Ekspordi |
| Navigaator (vasak) | 300 px, muudetav 240–420, peidetav (`N`) | Teek · Komponendid · Mõõtmised; vahekaardid ühel real ka 240 px laiuses |
| Lõuend (kesk) | ülejäänu | tööriistariba vasakus servas (40 px nupud), ankru- ja abisildid |
| Kontekstipaneel (parem) | 340 px, muudetav 280–460, alati ülekattena (`O`) | valitud objekti sektsioonid või nähtav kinnitatud sektsioon; peidetud, kui mõlemad puuduvad |
| Paneeli pealkiri | 36 px | paneeli nimi; omaduste paneelil paremal sulgemisnupp (`O`) |
| Mõõteriba (all) | 36 px | foto näitamine/peitmine, „Foto sätted“, kalibreerimise nupp; suum − / + ja protsent, „Sobita“, koordinaadid; hiljem lisanduvad poole valik, kihid ja „Näita kahtlaseid“ |

- Minimaalne akna suurus on 1100 × 700. Kontekstipaneel on igal laiusel ülekattena; lõuendi suurus ei muutu. Paneeli avab kasutaja ülariba nupust, `O`-ga või valitud jalal `M`-iga. Uus valik ega kinnitatud sektsiooni nähtavaks muutumine kasutaja peidetud paneeli ei ava.
- Omadused on nähtavad ainult avatud olekus ning valiku või nähtava kinnitatud sektsiooni korral. Ülariba nupp näitab tegeliku nähtavuse järgi „Näita omadusi“ või „Peida omadused“. Kui valikut ega kinnitatud sektsiooni pole, on nupp keelatud pealkirjaga „Omadused · vali komponent või jalg“ ning `O` ei muuda paneeli eelistust.
- Omaduste päise sulgemisnupp peidab paneeli ja viib fookuse ülariba omaduste nupule. Mõlema ülariba paneelinupu vaskne täide järgib `aria-expanded` olekut; täide on ainult avatud paneelil.
- Jala valikul on omadustes kinnitatud Mõõda-plokk, ainult valitud jala kaart (tähis, nimi, NC ja „← Komponent“) ning selle jala mõõtmised. Komponendi valikul jääb alles komponendi vorm koos jalgade tabeliga.
- Paneelide laius ja olek (avatud/kokku pandud) jäävad meelde.
- Fotota plaadil on alumisel ribal „Lisa foto“. Fotoga plaadil on selles järjekorras foto lüliti, „Foto sätted“ ja kalibreerimise olek („Kalibreerimata“ või px/mm). Kaks Tab-vajutust fotolülitilt viivad kalibreerimiseni. Suumi märkide „−“ ja „+“ ligipääsetavad nimed ning vihjed on „Vähenda“ ja „Suurenda“.
- „Foto sätted“ avab nupu kohal mittemodaalse paneeli: läbipaistvus, kontrast, „Hall“, „Pööra 90°“, „Peegelda“. Esimene liugur saab fookuse; Tab liigub edasi kalibreerimisnupule fookust lõksustamata. Escape sulgeb paneeli ja tagastab fookuse nupule; välisklõps jätab fookuse klõpsatud kohta. Foto kadumine ja seansivahetus sulgevad paneeli; pööramine ja peegeldamine jätavad selle avatuks. Paneel ei muuda riba ega lõuendi mõõte.
- Navigaatori vahekaardinimed on ilma loendurita. Aktiivse paneeli kohal on 12 px kokkuvõte: näiteks „12 plaadil · 3 paigutamata“, „1 mõõtmine“ või „1500 mõõtmist“. Nulli korral vastav osa puudub; tühjal paneelil ja Teegis kokkuvõtet pole.
- Teegi 40 kirjet on kuues rühmas: „Passiivsed“, „Pooljuhid“, „Mikroskeemid“, „Konnektorid“, „Muud“ ja „Punktid plaadil“. Rühma pealkiri on 12 px; otsing filtreerib kõiki rühmi ja peidab tühjad rühmad. Valitud korpuse juures on selle valikud või piiratud arvuväljad (näiteks „Korpus“, „Jalgu“, „Samm“). „Tundmatu komponent“ säilitab laiuse ja kõrguse väljad ning null jalga; punktkomponendil on üks jalg ilma kereta.
- Teegirea ikoon on 44 × 30 px ja selle vaate mõlemad küljed on vähemalt 2,6 mm. Nime all on 10,5 px monokirjas mõõdud, näiteks „0805 · 2,0×1,25“. Mõõdurida võtab korpuse mõõdud ja parameetrid generaatorist.
- Ikoonil ja pealtvaates on täidetud padjandid 0,8 px kontuuriga. Läbiva jala padjas on ava ja jala 1 padjand on ruut. Kere on padjandite peal, 7% täitega ja 1,3 px kontuuriga. Jala 1 punkti juurde kuulub lõigatud nurk. Polaarsust näitavad pluss anoodi kõrval ning katoodi riba. Takisti, kiipkondensaatori, induktiivsuse ja kaitsme tüübimärke kuvatakse teegis.
- Avatud teegikirjes on parameetrite all ja „Paiguta“ nupu kohal paneelilaiune, kuni 280 px pealtvaade. Laiuse ja kõrguse suhe on 5 : 3 ning vaate mõlemad küljed on vähemalt 3,6 mm. Kui jalanumber on ekraanil vähemalt 7 px, ilmub see SMD-padja sisse või läbiva jala padja alla. Pealtvaade muutub koos parameetritega ja säilitab korpuse proportsioonid. Vigaste parameetrite korral kuvatakse „Kontrolli parameetreid“. Punktkomponendil on ainult padjand.
- „Komponendid“ all vahetavad filtrinupud „Plaadil (12)“ ja „Paigutamata (3)“ olemasolevaid loendeid. Kui filter on „Plaadil“ ja paigutamata komponente on, märgib neid teisel nupul aktsenditäpp; automaatset filtrivahetust pole. Filter jääb projekti vaates meelde dokumendi revisjoni muutmata; vigane või puuduv väärtus tähendab „Plaadil“.
- Vana vahekaardi `unplaced` id-d eraldi ei teisendata: tundmatu salvestatud id korral avaneb esimene vahekaart „Teek“.
- Teegist paigutades jääb sama korpuse tööriist aktiivseks kuni `Esc`-ini või nupuni „Lõpeta paigutamine“. Iga klõps lisab uue komponendi ja on eraldi tagasivõtmise samm; kursori juures püsivad kere katkendkontuur, padjandid ja jala 1 märk, et kuju fotoga joondada. Paigutamata loendi olemasolev komponent paigutatakse ühe korraga.
- Paigutatud komponendi kokkupandav jaotis „Korpus“ näitab praegust korpust ja jalgade arvu. „Muuda“ avab teegikirjete valiku samade parameetriväljade ja pealtvaatega. Vahetus säilitab komponendi liigi, asendi ning sama numbriga jalgade nimed, NC ja mõõtmiste seose; uued jalad saavad korpuses määratud nimed.
- Kui kaduval jalal on mõõtmine, nimi või NC-märge, küsib „Vaheta korpus“ kinnitust ning loetleb jalad vahemikena ja mõju. Mõõtmised jäävad ajaloolistena alles. Korpuse uuesti suurendamine neid ei aktiveeri; `Ctrl+Z` taastab senised jalad ja mõõtmiste aktiivsuse. Ilma mõjuta vahetus ei ava dialoogi.
- „Tundmatu komponent“ sihtkorpusena säilitab kõik senised jalad ja mõõtmiste seosed ning rakendub kinnitusdialoogita.
- Kui jala uus padjand ei sobi olemasoleva vaskraja kihiga, lükatakse korpusevahetus või plaadile taaspaigutus tagasi. Veateade selgitab kihi ja padjandi vastuolu.
- Skeemil järgivad juhtmed tüübi muutmisel, jalakaardi salvestamisel ja taaspaigutamisel samu füüsilisi jalgu ning säilitavad täisnurksed lõigud. Kui uuel tüübil pole skeemisümbolit, tuleb enne tüübi muutmist eemaldada skeemipaigutus.
- Tahvli paigutus tuleb M5-s (navigaator sahtlina, kontekst alt üles tõusva lehena).

## Disainitokenid

```css
/* Hele teema. Kõigi teemade allikas on packages/ui/src/kit/tokens.css. */
--bg:#e6e5de; --panel:#f4f3ed; --well:#e8e7df; --line:#d5d4cb; --line-2:#bfbfb3;
--ink:#252c28; --ink-2:#4f5c52; --ink-3:#5c685f;
--accent:#8b581e; --accent-hi:#70420f; --accent-soft:#e9dfc9;   /* messing */
--focus:#397bc0; --schematic-paper:#f4f1e7;
--mask:#1e5a40;                                                  /* solder-mask */
--canvas:#e4e6dc; --pad:#d0a630; --pad-edge:#6a510b; --drill:#1e221f;
--top:#d9432b; --bottom:#2f6fd6; --wire:#c38410;                 /* rollita radade kihivärvid */
--dim:#a8329f;                                                   /* mõõtjooned ja kontuur */
--sel:#007d78; --sel-fill:rgba(0,125,120,.15);                    /* valik */
--ok:#286e43; --warn:#845500; --danger:#bf3a2b; --area:#e07b16;  /* hinnangud, hoiatused, kahjustatud ala */
--f-ui:"Archivo", "Segoe UI", system-ui, sans-serif;
--f-mono:"Martian Mono", "Cascadia Mono", Consolas, monospace;
```
Teema järgib süsteemi (hele/tume), seadetes saab selle fikseerida. Tumedas teemas on taust `#191c19`, paneel `#222622` ja messing `#ecc17a`. Messing tähistab aktiivset tööriista, aktiivset vahekaarti või põhinuppu. Valitud kontakti ümbritseb türkiissinine `--sel` kontuur, padjandi kuldne või võrgurolli täide säilib. Hele skeem kasutab sooja paberitooni ja kahte õrna ruudustikujoont. Tähised, väärtused ja numbrid on alati `--f-mono` ja `tabular-nums`.

## Jalad

Jalg peab olema eristatav igas suumis ja igal taustal.

| Omadus | Reegel |
|---|---|
| Kuju ja minimaalne suurus | Ristkülikpadja nurgaraadius on 20% lühemast küljest. Ovaali ja ringi kuju tuleb korpusest. Ristküliku kumbki külg ja ringi läbimõõt on ekraanil vähemalt 5 px. |
| Jalg 1 | korpuse geomeetria määratud kohal punkt värviga `--body` ja haloga; raadius vähemalt 0,25 mm plaadil ja 2 px ekraanil. Padjandi kuju tuleb generaatorist |
| Number | padja keskel monokirjas 500, halota. Nähtav, kui lühema külje pool on ekraanil vähemalt 7 px. Kirja suurus on 1,1 × lühema külje pool, ekraanil vähemalt 8 px. Jala nimi jääb padja kõrvale ja on nähtav 14 px lävest alates, haloga. |
| Halo | üks 4 px `--halo`-kontuur padja kujuga, enne täidet. |
| Tabamusala | ristkülikul sama pööratud kuju, iga külg vähemalt 5 px ekraanil; ringil jääb raadius `max(tegelik, 6 px ekraanil)`. Sama prioriteedi korral võidab kursorile lähim kese |

| Olek | Täide | Rõngas | Lisaks |
|---|---|---|---|
| Ühendamata | `--pad`, 38% | `--pad-edge`, 1 px ja 60% | Number `--pad-ink`. |
| Ühendatud | rollita `--pad`, GND `--role-gnd`, muul rollil rolli värv | `--pad-edge`, 1 px | Rollita number `--pad-ink`, GND-l `--panel`. Muul rollil `--pad-ink`, kui värvi WCAG suhteline heledus on vähemalt 0,35, ja valge, kui see on alla 0,35. |
| Rollikonflikt | `--pad` | `--pad-edge`, 1 px ja lisaks `--danger` 2 px raam 2 px padjast väljas | Number `--pad-ink`. |
| Mõõdetud (hinnanguta) | padja täide säilib | sisemine 2,5 px `--ink-2` ääris | püsiva suurusega näidupill (`4,98 V`) |
| Mõõdetud OK | rolli värv | `--ok` M3 hinnanguga | väärtuse silt (`4,98 V`) |
| Kahtlane | rolli värv | `--danger` M3 hinnanguga | väärtuse silt punasena M3 hinnanguga |
| NC (ühendamata kinnitatud) | `--pad`, 20% | `--pad-edge`, 1 px ja 40% | Number puudub. Padja keskpunktis on 2 px `--ink-2` rist 4 px `--halo`-ga. Haar ulatub keskmest 0,7 × lühema külje pool, ekraanil vähemalt 3 px. Skeemil on jala otsas ±0,635 mm IEC rist jala joone stiiliga. |
| Aegunud mõõtmine | | | hall ja kriipsutatud silt M3 hinnanguga |
| Valitud | | `--sel`, 2 px raam 3,5 px padjast väljas | kogu võrk esile tõstetud, teised 25 % läbipaistvusega |
| Piiksu ankur | | 3 px sinine | silt „Must sond“ |

Näidupill kuvatakse, kui 1,2 mm on ekraanil vähemalt 8 px. Pill on 18 px kõrge, raadius on 9 px ja külgvaru 8 px. Tekst on 11 px monokirjas `--ink`, täide `--panel` ja ääris 1,5 px `--ink-2`. Pill jääb suumimisel sama suureks ning pööratud ja peegeldatud vaates püsti. Paigutus arvestab pilli tegelikku kasti ja väldib komponendi tähist ning teisi pille. Igal kaugusel proovib pill esmalt kohti jala real või veerul, alustades komponendist eemale jäävast kohast. Seejärel proovib pill diagonaalseid kohti. Viitejoon puudub ainult lähimas rea või veeru kohas. Mujal ühendab padja ja pilli serva 1,2 px `--ink-2` joon. Lohistamisel liigub näit komponendiga kaasa.

## Ühendused

| Tüüp ja alus | Joon |
|---|---|
| Rada, nähtud | pidev, tegelik laius millimeetrites (vähemalt 1,4 px), rolli värv või kihi värv |
| Rada, mõõdetud | nagu üleval + väike ✓ märk raja keskel |
| Juhe | pidev, kumer kaar (juhe on plaadist kõrgemal) |
| Õhujoon, oletatud (ühendus ilma fotojoonistuseta) | 1,5 px katkendjoon `6 4`; kihina peidetav |
| Õhujoon, mõõdetud | 1,5 px punktiirjoon `2 3` + ✓ |
| Liitepunkt plaadil | paigutatud liitepunkt on täidetud täpp 2,5 × raja laius (vähemalt 5 px). Plaadikohata liitepunkt on valitav kontuur naabrite keskel, kuhu ulatuvad õhujooned. Ristuvad jooned ilma täpita **ei ole** ühendatud. |
| Juhe skeemil | 1,5 px `--ink` murdjoon. Oletatud ühendus on katkendjoon `6 4`, nähtud ühendus pidev ja mõõdetud ühendus pidev koos ✓-märgiga. Valitud juhe on `--accent`. |
| Õhujoon skeemil | sirge joon skeemijoonistuseta ühenduse teadaolevate otste vahel, samade kriipsude ja värviga kui plaadil. Mõõdetud ühendusel on ✓-märk. Valitud õhujoon on `--accent`. Õhujoonte lüliti peidab joone ja selle tabamuse mõlemas vaates. |
| Liitepunkt skeemil | raadius 0,5 mm (vähemalt 2,5 px ekraanil). Paigutatud liitepunkt on täidetud `--ink` täpp. Paigutamata liitepunkt on naabrite keskel kontuurina. |
| Lahtine ots | tühi ring raja lõpus |
| Mõõtmine aegunud või kustutatud | joonistatakse algse taseme järgi (nähtud rada või oletatud õhujoon) ilma ✓-märgita; kontekstis „Mõõda uuesti“ |
| Raja silt | võrgu nimi raja kõrval; lohistatav nihe, vaikimisi peidetud kaugel suumil |
| Alumine kiht | 70 % läbipaistvusega, kui vaadatakse pealmist poolt |
| Rollikonflikt | punane 2 px halo ümber kogu võrgu |

Ühenduse valik püsib plaadi ja skeemi vahel. Plaadil ulatub valitud raja või õhujoone `--sel` aluskiht joonest 2 px välja.

`W` valib skeemil tööriista „Juhe“. Alusta ja lõpeta jalal või skeemile paigutatud liitepunktil. Tühja koha klõps lisab ruudustikule haagitud täisnurkse käänu. Olemasolev õhujoon nende otste vahel saab skeemijoonistuse ja säilitab ühenduse senise aluse. Joonistatud juhtmel klõpsamine loob haru. Viimase punkti kordusklõps jätab lahtise otsa.

Haru jagab ka teise vaate olemasoleva joonistuse samas suhtelises kohas, kui selle mõlemad otsad on teada. Uus haru on teises vaates õhujoon. Üks tagasivõtmine taastab mõlema vaate joonistused.

Valitud skeemijuhtmel on käepidemed käänupunktides ja lõikudel. Käänupunkt haakub ruudustikule ning naaberlõigud jäävad täisnurkseks. Lõiku saab lohistada risti selle suunaga. Liitepunkti lohistamine kinnitab selle asukoha ruudustikul. Juhtmed järgivad liitepunkti ning sümboli jalgu sümboli liigutamisel, pööramisel ja peegeldamisel. Üks `Ctrl+Z` võtab kogu muudatuse tagasi. `Esc` tühistab poolelioleva lohistuse.

Skeemi ühenduse menüü „Eemalda skeemijoonistus“ jätab ühenduse skeemile õhujoonena ja säilitab plaadijoonistuse. „Kustuta ühendus“ eemaldab ühenduse mõlemast vaatest. `Del` kustutab valitud ühenduse.

Vajuta skeemil `L` ja klõpsa jalal või liitepunktil. Sama sisendi avab kontekstimenüü „Võrgusilt…“. `Enter` salvestab võrgu nime ja rolli ühe tagasivõetava sammuna. `Esc` sulgeb sisendi muutmata. Sama nimi või roll ei ühenda eri võrke.

Iga skeemil eraldi joonistatud maandus- või toiterühm saab ühe märgi. Maandust tähistab IEC sümbol ning toidet rolli nimega nool. Rühma kuuluvad samas võrgus olevad jalad ja liitepunktid, mida ühendab nähtavatest juhtmetest koosnev tee. Üksik juhtmeta jalg moodustab oma rühma. Märgi saab rühma esimene jalg tähiste loomulikus järjestuses. Ainult liitepunktidest joonistatud harul valitakse esimene liitepunkt ID järgi. Kasutaja antud nimi jääb oma ankru juurde. Maandus- ja toitevõrkude õhujooned on skeemil peidetud ja tabamuseta. Rollikonfliktiga võrgul jäävad õhujooned nähtavaks.

Silt ja rollimärk liiguvad jala või liitepunktiga kaasa juba lohistamise ajal. `Esc` taastab algasendi. Hiirenupu vabastamine kinnitab eelvaates nähtud asukoha ühe tagasivõetava sammuna.

## Komponendid

- Kere täide on `--panel` (62%), kontuur `--body` (1,4 px) ja üks 4 px `--halo`-kontuur.
- Tähis ja väärtus on kere sees, kui salvestatud nihe puudub ja teksti kasti kõik nurgad jäävad koos 2 px äärega kere kontuuri sisse ning sama varuga kast ei kattu ühegi oma padja ümbriskastiga. Tähis on monokirjas 600 ja värviga `--ink`. Väärtuse kiri on 0,85 × tähise suurus ja värv `--ink-2`. Kere sees on tekst halota. Kere kõrval olev tähis ja väärtus on haloga ning nende suurus on väiksem väärtustest 1,6 mm plaadil ja 16 px ekraanil. See piir kehtib nii automaatsele asukohale kui ka salvestatud nihkele. Sildi kast ja automaatne asukoht lähtuvad piiratud suurusest. Kere sees olev tähis ei ole eraldi lohistatav, nii saab komponendist haarata kere keskelt. Kere väljas olevat tähist saab lohistada ja salvestatud nihe kehtib edasi. Takistuse kast arvestab tegelikult joonistatud tekstiga ka siis, kui tähis on kere sees.
- Alumise poole komponendi kere kontuur on katkendjoon ja padjandite läbipaistmatus on 70%.
- Tuvastamata komponendil on 8 px raadiusega `--warn` ring ja selles monokirjas 600 „?“ värviga `--panel`. Märgi keskpunkt asub ekraanil kere ja selle padjandite ühise ümbriskasti paremast ülanurgast 5,6 px paremal ja 5,6 px kõrgemal.
- DNP korral on kere läbipaistmatus 40%, tähis on läbi kriipsutatud ja kere ümbriskasti diagonaalidel on 1,2 px `--ink-2` rist.
- Valitud: kontuur `--sel`, 8 käepidet (8 px ruudud), pöördekäepide üleval (ring, 16 px kaugusel).
- **Infomull.** Plaadil ja skeemil avaneb mull üksiku valitud komponendi või jala kohta. Muudel juhtudel avaneb mull, kui kursor püsib komponendil või selle jalal vähemalt 500 ms. Mull kuvab tähise, väärtuse, märgistuse, korpuse ja jalgade tabeli koos näitudega. NC-jala näidu veerus on „NC“ ja valitud jala rida on esile tõstetud. Tabelis on kuni 12 jalga ning ülejäänute arv. Mull on ekraanil kuni 260 px lai ja proovib ruumi leida komponendi paremal, vasakul, all ja üleval. Mull laseb klõpsu lõuendile läbi ning peitub lohistuse või skaleerimise eelvaate ajal.

## Mõõda-plokk

- Sondid on nimetatud: „Punane sond · U1.4“ ja „Must sond · U1.3“, jala nimi on vihjena. Punane täpp kasutab `--danger` värvi; mustal tumedal täpil on ääris. Tekst eristab sonde ka ilma värvita. Valimata must sond on „määramata“, kustutatud jalg „—“.
- Musta sondi real on „Vali musta sondi jalg“ ja „Tühjenda“. Valimise ajal on real türkiissinine valikuääris (`--sel`) ning juhis „Klõpsa plaadil musta sondi jalal“. Pärast valikut on real jälle jala tähis.
- Sisestatav pinge on 20 px monokirjas ja tabulaarsete numbritega, heleda teksti ning tumeda mõõtevälja taustaga. Ilma viimase salvestuseta on väljal vihje „nt 4,98“.
- Õnnestunud salvestuse järel jääb pinge sisestusväli tühjaks ja fookusesse. Selle all on ümardatud taustaga eraldi plokk: 12 px pealkiri „Viimati salvestatud“, alumisel real vasakul 18 px monokirjas väärtus (näiteks „4,73 V“) ja paremal 12 px monokirjas salvestatud sondipaar („U1.4 → U1.3“, musta sondita ainult „U1.4“). Väärtus ja paar tulevad salvestatud mõõtmisest, mitte praegustest sondidest; uus tulemus teatatakse ekraanilugejale viisakalt ning plokk asendab vihje „nt 4,98“.
- Tagasivõetud või kustutatud viimase mõõtmise rida kaob ja vihje taastub; uuesti tegemine toob näidu tagasi. Viimase mõõtmise viide nullitakse seansivahetusel ega kuulu dokumenti.
- Jala kaardilt saab muuta nime ja NC-d ning nupuga „← Komponent“ valida kogu komponendi. Mõõtmiste sektsioon näitab valitud jala `uid`-ga seotud kummagi sondi mõõtmiste koguarvu ja kuni viit uusimat salvestatud paariga. Tühi olek on „Selle jalaga mõõtmisi pole.“
- Sisendite ja sekundaarsete nuppude raam kasutab `--control-border` tokenit. Heledas teemas on `#788076` kontrast paneelil 3,67 : 1 ja tumedas teemas `#7f887a` kontrast 4,17 : 1. Mõõtevälja teksti kontrast on vastavalt 11,19 : 1 ja 12,54 : 1.

## Mõõtmiste loend

Mõõda, musta sondi valik, Piiks ja kiirühendus töötavad ka skeemil. Jala valik näitab Mõõda-plokki avatud omaduste paneelis. Peidetud paneeli avab `M` või jala kontekstimenüü „Mõõda“. Valitud jalg, must sond ja salvestamata näit püsivad ülariba nuppudega vaadet vahetades. Iga mustand kuulub oma sondipaarile.

Skeemil on mõõdetud jala otsas 1,5 px neutraalne `--ink-2` ring. Musta sondi otsa tähistavad sinine `--bottom` ring ja tekst „Must sond“. Piiksu nupud ning ankrumärk järgivad skeemijala otsa ka suumides.

Aktiivse Piiksu (`B`) must ankur säilib sama projekti Plaat ↔ Skeem vahetusel. Märk järgib sama jala asukohta uues vaates. Vaatevahetus sulgeb punase sihi ja küsimuse „Ühenda ikkagi“ ning katkestab poolelioleva hiirežesti. Vaatevahetusega mõõtmist, ühendust ega ajaloosammu ei lisandu. Kaitseküsimusele eelnenud salvestatud mõõtmine jääb ajalukku.

- Ajaloo rea esimene rida on 15 px poolpaksus monokirjas väärtus, teine rida 12 px monokirjas sondipaar. Toiteolek ja kellaaeg on kolmandal real 11 px kõrvaltekstina ning jäävad samale reale.
- Paremal on 28 px veerus prügikastiikooniga kustutamisnupp. Nupu ligipääsetav nimi on „Kustuta mõõtmine {väärtus} {paar}“, kohtspikker „Kustuta mõõtmine“ ja klaviatuurifookus nähtav. Kustutamise, tagasivõtmise ning veateate käitumine säilib.
- Mõõtevorm ja viimase salvestuse plokk mahuvad 280 px omaduste paani; ajalugu mahub 240 ja 300 px navigaatorisse ilma horisontaalse kerimiseta.

## Klaviatuur

| Klahv | Tegevus | Klahv | Tegevus |
|---|---|---|---|
| `V` | Vali | `R` / `Shift+R` | pööra +90° / −90° |
| `H`, tühik + lohista | liiguta vaadet | `Q` / `E` (+Shift) | pööra ∓1° (∓15°) |
| `T` | Rada | `F` | teisele poolele |
| `C` | ühenda valitud jalad (õhujoon) | `L` | raja kiht (raja joonistamisel); võrgusilt (skeemil) |
| `B` | Piiksumisrežiim | `Ctrl+D` | dubleeri |
| `M` | Mõõda (fookus väärtusele) | `Del` | kustuta |
| `J` | Lisa jalg | nooled (+Shift) | nihuta 1 px (10 px) |
| `P` | Punkt plaadil | `Ctrl+Z` / `Ctrl+Y` | tagasi / uuesti |
| `A` | Joonda kahe jalaga | `Ctrl+K` | käsupalett |
| `D` | Mõõtjoon | `Ctrl+Tab` | Plaat ↔ Skeem |
| `N` / `O` | näita/peida navigaatorit / omadusi | `0` / `+` / `−` | sobita / suumi |
| `K` | Kalibreeri | `Esc` | katkesta → tagasi Vali tööriista → tühjenda valik |
| `X` | Märgi kahjustatud ala | `?` | kiirklahvide abi |
| `S` (hoia all) | puhas foto: ainult foto, joonisteta (plaadivaates, [M3-5](tasks/M3-5.md)) | | |

**Skeemivaates** lisaks: `W` Juhe · `L` võrgusilt · `R` pööra sümbolit. Juhtme joonistamisel eemaldab `Backspace` viimase punkti ja katkestab mustandi, kui punkte pole. `Esc` katkestab joonistamise. „Näita teises vaates“ on kontekstimenüüs ja käsupaletis.

**Väärtuse väljas** (mõõtmine): `Enter` salvesta · `Alt+↓` / `Alt+↑` järgmine/eelmine jalg · `Tab` / `Shift+Tab` järgmine/eelmine vormiväli · `Alt+1…4` režiim · `Alt+P` toide · `Esc` tühjenda mustand ja välju. Sisestusväljas ei käivitu ükski lõuendi täheklahv.
Mitme jalaga komponendil on „Salvesta“ nupu all nähtav vihje „Alt+↓ järgmine jalg · Alt+↑ eelmine“. Vihje ei lisa fookuspeatust; `Tab` ja `Shift+Tab` liiguvad vormiväljade vahel.
**Piiksumisrežiimi nuppudel** on klahvid `Enter` „Piiksub ja ühenda“, `Shift+Enter` „Ainult mõõtmine“ ning `N` „Ei piiksu“. Esimene `Esc` sulgeb avatud sihi või kaitseküsimuse. Järgmine `Esc` lõpetab Piiksu. Tööriistast lahkumine, projektivahetus või ankurjala UID aegumine tühjendab Piiksu ankru.

Kontekstiklahvid (piiksu nupud, raja joonistamine, skeemivaade) kehtivad ainult selles olekus ja on registris kontekstiga seotud.

Kesta rakendatud klahvid on ühises `SHELL_KEYS` loendis: `Esc`, `N`, `O`, `V`, `H`, tühik, nooled (ka `Shift`-iga), `Ctrl+Z`, `Ctrl+Y` ja `Ctrl+Shift+Z` (toetatud on ka `Meta`-kombinatsioonid). Sama loend juhib tegelikke käsitlejaid. Mooduli klahv ega tööriista otsetee ei tohi kattuda kesta kombinatsiooniga; register lükkab kattumise tagasi. Ülejäänud mooduliklahvid registreeritakse `keymap`-i kaudu; topeltregistreerimine on käivitusel viga.

## Hiir ja puude

- Rullik suumib kursori ümber; `Ctrl` + rullik teeb sama (puuteplaadi näpistus).
- Keskmine nupp lohistab vaadet. Parem klõps avab kontekstimenüü (komponent: pööra, pool, dubleeri, kustuta, remont; jalg: alusta rada, mõõda, nimeta, NC; tühi ala: lisa komponent siia).
- Lohistamine algab 3 px liikumise järel, väiksem liikumine on klõps. Haaramise koht jääb kursori alla (BenchBeepi viga BB-14).
- Kaks sõrme suumivad ja liigutavad (puuteekraan).

## Tagasiside

- **Salvestamine:** ülaribal „Salvestatud · 14:32“ (hall), „Salvestan…“ või punane riba vea korral. Eraldi teateid edukast salvestamisest ei näidata.
- **Teated (toast):** 2,5 s, all keskel, maksimaalselt 3 korraga. Ainult tegevuse tulemused: „U3 paigutatud“, „Rada J1.VBUS → C1.1 · võrk VBUS“, „Kustutatud · Ctrl+Z toob tagasi“.
- **Hoiatused** on objekti juures (konflikt võrgu paneelis, kalibreerimata mõõtkava kiibil), mitte hüpikaknas.
- **Hüpikaknad** ainult järgmiste puhul: kalibreerimise pikkus, rolli redaktor, remonditoiming, eksport, uus plaat, kiirklahvid ja tegelikult pöördumatu tegevus (projekti fail kustutatakse kettalt). Kõik muu on tagasivõetav ja kinnitust ei küsi.

## Tekstid

- Keel on eesti keel, sõnavara töökoja oma ([01 › Sõnastik](01-pohimotted.md#sõnastik)). Nupp ütleb, mis juhtub: „Salvesta mõõtmine“, „Märgi kaardistus valmis“, „Lae oma foto“.
- Numbrid kümnendkomaga (`4,98 V`, `14,05 px/mm`). Sisestus aktsepteerib nii koma kui punkti.
- Viga = mis juhtus + kuidas edasi. Vabandusi ega tehnilisi koode kasutajale ei näidata.

## Tühjad olekud

| Koht | Tekst ja tegevus |
|---|---|
| Lõuend ilma fotota | „Lohista plaadi foto siia või kleebi Ctrl+V“ · [Vali foto] · [Jätka ilma fotota] |
| Plaadil (tühi) | „Plaadil pole veel midagi. Ava **Teek** ja paiguta esimene komponent plaadile.“ |
| Võrgud (tühi) | „Võrgud tekivad ühendustest. Kasuta tööriista **Rada** (T) või **Piiks** (B).“ |
| Mõõtmised (tühi) | „Vali jalg ja sisesta väärtus. Esimene mõõtmine on tavaliselt toitesisend GND suhtes.“ |
| Skeem (komponente pole) | „Lisa komponent teegist või lohista see loendist **Skeemile paigutamata**. Skeemil lisatud komponendi saad hiljem fotole paigutada.“ |
| Plaadile paigutamata (tühi) | „Kõik komponendid on plaadil.“ |
| Otsing ei leidnud | „Sellist korpust ei leitud. Proovi **Kohandatud**: sellele saad ise jalad lisada.“ |

## Ligipääsetavus

- Kõik toimingud on tehtavad klaviatuuriga. Fookust näitab 2 px `--focus` joon. Selle kontrast paneelil on heledas teemas 3,96 : 1 ja tumedas 8,03 : 1. Tumeda juhtriba taustal on vastavad suhted 3,40 : 1 ja 8,92 : 1.
- Hinnang ei ole ainult värv: OK ✓, madal ↓, kõrge ↑, lühis ⚡ on ka ikoon või tekstiga.
- Teksti kontrast on vähemalt 4,5:1 mõlemas teemas. Väikseim tekst on 11 px (mono 10,5 px).
- Animatsioonid austavad `prefers-reduced-motion`.
