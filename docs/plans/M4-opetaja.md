# M4 · Õpetaja v1. Teostusplaan

**Olek** · Kinnitatud koos tunnitekstidega (kasutaja 04.12.2026). Mustandi kirjutas ehitaja (alus `origin/main` `3bcfde8`), arhitekt otsustas lahtised punktid 04.12.2026. **Lihtsustatud 05.12.2026** (kasutaja kinnitus pärast Gemini ülevaadet): lihtne viiesammuline rada ja selle kõrval „Täpsemaks“ soovitused, vt O6–O8. Sama päeva Codexi ettepanek: tund algab küsimusest, harjutusplaat v1-s ja inimkatse pärast M4-2, vt O9; lisad kolmas vastus, mõtlemisküsimus, v2 „Jätka remonti“, tööriistade küsimus ja foorumiuuringu täpsustused. Viie kaardi siht on `v0.11.0`. Kaardimustandid tehakse pärast `v0.10.0`-i. **V1 õpitee (2026-12-11):** kümme toiteta tundi, vt M4-5i, M4-5j ja M4-5k; kasutaja teekonnas [§ 3.1](../02-kasutaja-teekond.md#31-õpetaja-järgmine-samm).

**Eesmärk** · Tehnik alustab fotost ja esimesest maanduspunktist, eristab mõõdetud läbivust elektrilisest ühendusest, märgib nähtava raja ning näeb oma plaadi toiterööbaste kohta olemasolevaid ja puuduvaid tõendeid.

**Allikad** · [Kinnitatud M4 suund](M4-opetaja-suund.md), 17 leiuga õpetaja audit (kohalik fail `output/review/opetaja-audit.md`, otsused suunas) ja [M3 plaan, O1/O7 ja osa D](M3-mootmise-taisvoog-ja-remont.md). Suund määrab ulatuse.

## Tegelik lähtekoht

- M3-9 (palett), M3-13 (`?`), M3-14 (kordusmõõtmise toiteolek) ja M3-15 viivad väljalaskeni `v0.10.0`. See on õpetaja integreerimise alus. Osa D GND-valija tuleb M4 kolmandale kaardile. „Salvesta ja järgmine“ jääb ootenimekirja.
- `packages/domain/src/model/board.ts:51` sisaldab `guide.skipped`. `packages/features/engine.ts:23` reserveerib välja ja `packages/features/composition.ts:2` loetleb `guide` UI-erandina. Õpetaja moodul ja käsud puuduvad.
- `packages/ui/src/shell/UiRegistry.ts:69` pakub `UiModule`-it, `contextPinned`-i ja `topBar`-i. `LessonSpec` ja õppekava puuduvad (ADR-006: need tulevad `guide`-i, mitte registrisse). `packages/contracts/src/snapshot.ts:17` annab sügavalt kirjutuskaitstud dokumendi ja tuletised.
- `resolveNets` ja `describeNets` kirjeldavad dokumenteeritud võrke. `derived.nets` võib puududa. `packages/features/measurements/engine/derive.ts:42` annab hinnangu **mõõtmise ID** järgi, `latestVerdicts` koondab hinnangu jala UID järgi. `evaluate` ja `evaluationContext` jäävad hinnangu omanikule.
- Tööriistad, sondi valik ja fookus töötavad käsitsi. `packages/features/measurements/ui/index.tsx:36` avab Mõõda-ploki sisemise toiminguga ja samas failis antakse `suggestions={[]}`. Avalik „ava sellel sihil“ tunniliides ning tegelik GND-kandidaatide valija puuduvad.

## Otsused

- **O1 · Tunni valmidus.** Iga tund vajab käsitsi läbitavat töövoogu, omaniku avalikku avamistoimingut ning dokumendist kontrollitavat tulemust. Puuduv tööriist saab oma töövookaardi ja haru. Sondi asendit, plaadi füüsilist pingetust ega mõõtmata ühendust ei järeldata rakenduse olekust.
- **O2 · Omand ([ADR-006](../adr/ADR-006-opetaja-omab-oppekava.md), kasutaja 2026-12-05).** `guide` omab õppekava: tunnid andmetena (küsimus, põhjendus, tulemuste vastused, vihjed, „Täpsemaks“, järjekord, harjutusplaat, tööriistade küsimus, avastused). Tööriistamoodul pakub avalikus liideses ainult puhtaid lugejaid ja sihitud avamistoiminguid; need seotakse koostes `packages/features/ui.ts` ja antakse `createGuideUi`-le argumentidena. Ükski tööriist ei impordi `guide`-i ja `guide` ei impordi tööriistu otse. „Ava“ kontrollib sihti ja viib fookuse tööriista, dokument muutub ainult tehniku toiminguga. Ainsad õpetaja dokumendikäsud on `guide.skip` ja `guide.unskip`. Seansi valik ja fookus kuuluvad UI-le. Ühiseid registreeringuid ja genereeritud `docs/api/` faile uuendab üks ehitaja.
- **O3 · Edenemine.** Püsiv tunni-ID säilib teksti, keele või järjekorra muutudes. Õpetaja arvutab tõendid iga kord samast `Snapshot`-ist. Õppijal on näha läbitud, pooleli ja vahele jäetud tunnid ning parajasti uuritava võrgu tulemused. `0/0` tähendab „Tõendid puuduvad“. Õppimise edenemine ja projekti „Kaardistuse seis“ on eraldi.
- **O4 · Toiteta töö.** Enne esimest passiivmõõtmist kuvatakse „Lahuta toiteallikad. Veendu, et plaat on pingeta ja salvestatud energia on ohutu.“ Esimese GND määrab tehnik. Esmalt õpitakse piiksu talletama, seejärel ühendamise aluseid ja nähtava vase joonistamist. [Auditis viidatud mõõteriista juhend, lk 15](https://media.fluke.com/d6882a66-83b2-4309-9ea7-b10800c2b791_original%20file.pdf#page=21)
- **O5 · Ohutus.** V1 lõpeb tõendite ja staatilise kontroll-loendiga. Õpetaja ei soovita kunagi toidet peale panna. Hinnang `none`, vahelejätt ega lõpetatud tundide arv ei anna luba pingestada. Tehnik otsustab. Tundmatu toite või võrgupingega plaadi juhendatud haru lõpeb enne pingestamist.
- **O6 · Lihtne rada ja „Täpsemaks“ (kasutaja 2026-12-05).** Põhirajal on viis sammu. Kõik muu on soovitus: üks rida selgitusega, vajadusel nupp „Ava“. Soovitus ei takista edasiliikumist ega lähe edenemise arvestusse. Soovitused on `LessonSpec`-i valikulises väljas `hints` (tekst ja valikuline omaniku avamine), neil pole oma `evidence`-it. **Muudatus (kasutaja 2026-12-11):** mõõtkava on põhiraja tund `photo.calibrate`, mitte „Täpsemaks“ rida ([M4-5e](#m4-5e--õpetaja-algus-mõõtkava-pööramise-rida-ja-äratundmise-mull--rada-a)). Oma plaadi katses tulid kalibreerimata fotol korpused vales suuruses.

  | Samm | Mida tehnik teeb | Tehtud, kui | Täpsemaks |
  |---|---|---|---|
  | 0 · Ettevalmistus (`guide.prepare`) | Eemaldab toite ja patarei, tühjendab suured kondensaatorid. | Tehnik vajutab „Kinnitan“. Kinnitus on **seansiolek**: iga projekti avamisel küsitakse uuesti, dokumenti ei kirjutata. | Vaata üle põlenud kohad, paisunud kondensaatorid ja korrosioon. Mõõda suure kondensaatori pinge. |
  | 1 · Plaat rakendusse | Foto ja üks äratuntav objekt: „Leia fotolt pistik, mille kaudu plaat toidet saab.“ Järgmine detail lisatakse siis, kui mõni küsimus seda vajab. | Foto ja toitepistik koos jalgadega on dokumendis. | „Näita näidet“ (pistiku kuju). Mõõtkava (radade ja korpuste täpsuseks). Tervet plaati ei pea kaardistama. |
  | 2 · Leia GND | Määrab maa ja mõõdab selle suhtes. | Maandusrolliga võrk ja selle suhtes salvestatud mõõtmine. | Piiksur ei erista 0,2 Ω ja 15 Ω näitu: loe oome. |
  | 3 · Ühendused | Uurib ühte sihilikult valitud jalapaari (O9). | Paari tulemus on salvestatud; ka „Ei piiksu“ on lõpetatud katse. Võrgu nimetamine ja ühenduse kinnitamine on eraldi otsused. | Piiksu korral vaata oome: kuni ~2 Ω on tavaliselt otseühendus, 10–40 Ω võib olla pool või takisti. Kondensaatoriga rööpal näit tõuseb (laadumine). Madala näidu korral näitab õpetaja `derived.nets` järgi, mis veel samas võrgus on: „See näit käib kogu võrgu kohta (ka U1, C12, L3), mitte ainult D2 kohta.“ |
  | 4 · Enne toidet | Märgib toiterööpa ja mõõdab iga toiterööpa takistuse GND suhtes. | Igal toiterööpal on värske näit. Madal takistus on tulemus, mitte diagnoos: „Salvestasid nende punktide vahel madala takistuse. Kas see on sellel plaadil ootuspärane?“ Võrdlusaluse puudumisel öeldakse seda. Pingestatud haru jääb suletuks. | Rööbastevaheline takistus (nt 12 V ↔ 3,3 V). Kaitse ja kaitsediood. Teadmiseks: pingega läbilöövaid komponente (TVS, zener) toiteta ei leia; ostsilloskoobi või USB ühine maa võib tekitada lühise. Lühisekahtluse korral: ühenda lahti välised kaablid ja alamplaadid ning mõõda uuesti. |

- **O7 · Sõnastus.** Rakendus näitab fakti ja võrdlust, mitte otsust. Teksti „Kõik korras“ ega „Valmis pingestamiseks“ ei kuvata; ohutusrida ütleb ulatuse, nt „Kontrollitud 2 toiterööbast. Kaardistamata rööpaid rakendus ei näe.“ Hinnangu kõrval on võrdlusalus. Igal oodataval väärtusel on allikas (plaadiversioon, režiim, sondide suund); kui allikat pole, öeldakse seda. „Kuidas“ tekstis on klahv ja mõõteliigi sondide rida (nt pinge: „must GND-le, punane jalale“; diood: „mõõda mõlemas suunas“). Üldisi rusikareegleid oodatava takistuse kohta (nt „12 V rööbas tavaliselt kΩ–MΩ“) ei näidata; allika puudumisel öeldakse „võrdle terve plaadi või dokumentatsiooniga“. Sondide suund salvestub koos näiduga ja võrdlus käib ainult sama suunaga.
- **O8 · Tunniolekud ja vihjed.** Olekud on „Tegemata“, „Tehtud“, „Vahele jäetud“ ja „Vajab uut kontrolli“ (tõend on olemas, aga aegunud, nt „Enne remonti“). Päriselt tehtud tund on „Tehtud“ ka siis, kui see oli vahele jäetud. Eksimuse korral näitab paneel ühe rea vihjet, mis ei blokeeri: vale jalg („Tagasi sihile“), negatiivne pinge (kontrolli sonde) ning toite ja maa liitmine (`Ctrl+Z`).
- **O9 · Tund algab küsimusest (kasutaja 2026-12-05, Codexi ettepanek).** Iga mõõtmine on põhjendatud: tund ütleb küsimuse („Kas pistiku GND-jalg ja TP1 on ühenduses?“), miks see mõõtmine aitab ning kuidas iga tulemus järgmist sammu muudab. Kui õpetaja ei oska öelda, kuidas tulemused edasist muudavad, seda mõõtmist ei küsita. Pärast salvestust vastab õpetaja tulemuse järgi (nt „Piiksus. Kas näed fotol katkematut vaskrada?“, valik „Rada pole näha“ on seansivalik). Mõlemad tulemused viivad uurimise edasi. „Täpsemaks“ näitab esmalt sama katse detailid (jalad, režiim, näit, tõlgendus, ebakindlus), seejärel lisasoovitused.
  - **Abi astub tagasi.** Harjutusplaadil näitab õpetaja punktid ette ja põhjendab valikut. Oma plaadil valib õppija punkti ise, „Näita vihjet“ on käepärast. Eristava mõõtmise pakub õppija ise alles v2 diagnoosis. Abi ei seota klõpsude arvuga ja selle saab alati tagasi avada.
  - **Harjutusplaat v1-s.** Testide sünteetiline õpitee on ka kasutajale avatav harjutusplaat (oma joonistatud lihtne 5 V ahel, mitte päris toote koopia). Harjutusplaadil on lugu („LED ei põle, uurime miks“), mis annab v1 tundidele põhjuse; päris diagnoos sümptomist on v2.
  - **„Ma ei saanud kindlat näitu“ (Codex, kasutaja 2026-12-05).** „Piiksub“ ja „Ei piiksu“ kõrval on kolmas vastus. Mõõtmist ei salvestata; õpetaja näitab mõõtekoha uuesti koos nõuandega (sond libises, kontrolli jalga). Seansiolek, dokumenti ei kirjutata.
  - **Üks mõtlemisküsimus.** Kuni üks küsimus tunni kohta õigel hetkel (nt pärast esimest piiksu: „Mida me nende kahe punkti kohta nüüd teame?“); vastus ja selgitus avanevad ühe vajutusega. Hinnet ega kohustust pole.
  - **Skeemilõik mõõtekoha juures.** „Täpsemaks“ võib avada sama jala BB skeemil (olemasolev „Näita skeemil“). Andmelehe joonis jalaga on manuste funktsioon ja jääb hilisemaks.
  - **Tööriistad (kasutaja 2026-12-05).** Õpetaja esimene samm küsib linnukestega, mis vahendid tehnikul on: multimeeter (piiks, takistus, dioodirežiim, alalispinge), voolupiiranguga laboritoiteplokk, jootejaam, kuumaõhujaam, ostsilloskoop. Õpetaja soovitab ainult mõõtmisi, mida nende vahenditega saab teha; voolupiiranguga toiteploki puudumisel ütleb ohutuskontroll, et toite andmine on riskantsem. Valik on muudetav ja salvestub **rakenduse seadetesse, mitte projektifaili**. Kui olemasolevat eelistuste salvestust pole, märgib ehitaja M4-2 mustandis `Lahtine:`.
  - **„Ma ei leia seda kohta“.** Kolmanda vastuse kõrval: õpetaja näitab laiemat fotot äratuntava orientiiriga, seejärel leiab õppija koha ise.
  - **Avastus pärast sammu.** Õpetaja ütleb, mida tehnik teada sai („Leidsid kaks punkti, mille vahel mõõtur piiksub. Märkisime need fotol.“). Edenemist näidatakse avastustena, mitte ainult arvuna („4/10“).
  - **Ootamatu näit.** Esimene vihje kontrollib režiimi, ühikut ja võrdluspunkti: „Mis sümbol on praegu multimeetri ekraanil?“ (O8).
- **O10 · Multimeetri juhis ja sondide esiletõst (kasutaja 2026-12-05).** Iga mõõtmist küsiv tund näitab, kuhu sondid panna ja millises režiimis mõõtur peab olema.
  - **Sondid plaadil.** Õpetaja lõuendikiht (ADR-006, ilma tabamusteta) tõstab plaadil esile kaks jalga: punane rõngas ja silt „Punane“ jalal `at`, must rõngas ja silt „Must“ jalal `ref`. Sama paar ja režiim lähevad omaniku avamisse `openMeasurement(snapshot, {at, ref, mode})`, nii et esiletõst ja Mõõda-plokk näitavad alati sama. Esiletõst on alati sees; see kaob, kui tund liigub edasi või sihtjalg kaob.
  - **Režiimi juhis.** Paneelis on rida „Multimeeter: <režiim>“ koos ekraanil või ketasel nähtava sümboliga (piiks, Ω, dioodi sümbol, V⎓) ja ühe-kahe lausega „kuidas“. Dioodirežiimis: „Keera ketas dioodi sümbolile. Punane anoodile, must katoodile (triibuga ots). Siis vaheta sondid: üks suund näitab pingelangu, teine tavaliselt OL.“ Mõlemas suunas mõõtmisel vahetab esiletõst pärast esimest salvestust sondide kohad ja ütleb „Nüüd vaheta sondid“.
  - **Sisse ja välja.** Seade „Multimeetri juhis“ on vaikimisi sees ja salvestub **rakenduse seadetesse** nagu tööriistade valik (O9). Väljalülitamisel jääb alles ainult režiimi nimi ja sondide esiletõst; juhise saab paneelist ühe klõpsuga tagasi.
  - **Teostus.** Kiht ja seade tulevad M4-2-s koos esimese mõõdetava jalaga. Režiimide tekstid lisanduvad tunniga, kus režiimi esimest korda vaja on: piiks ja Ω M4-3-s, alalispinge v2 pingestatud õppes, dioodirežiim v2 toiteta komponenditunnis. Sümbolid on rakenduse enda joonistatud ikoonid, mitte mõne mõõturi tootja kujundus.
  - **Inimkatse olukorrad.** Lisaks kahele küsimusele: õppija ei leia punkti; saab oodatust erineva tulemuse; tahab süveneda või hiljem jätkata.
  - **Inimkatse enne ülejäänud tunde.** M4-2 teeb ühe tunni algusest lõpuni. Enne M4-3 tunnitekste proovib seda inimene, kes oskab multimeetrit kasutada, kuid pole plaati näinud. Küsimused: „Miks sa just neid punkte mõõtsid?“ ja „Mida saad nüüd plaadi kohta öelda?“ Kui vastus on „sest äpp käskis“, parandatakse põhjendust enne edasiminekut.

## V1 ülesanded kaartide kaupa

### M4-1 · Tunnileping, omand ja Undo · rada B

**Eesmärk.** Töövoomoodul saab tunni registreerida ja õppekava saab lugeda. Vahelejätmine kestab üle faili taasavamise. Sellel taristukaardil uut õppetundi pole. Kasutaja toimingud on „Jäta vahele“ ja „Võta vahelejätt tagasi“.

**Kavandatav liides (`guide`-i oma, ADR-006).** `LessonSpec` väljad on `id` (püsiv nimeruumiga sõne), `level`, `order`, `title`, `what`, `why`, `how` (kasutaja keeles), `evidence(snapshot, target)` (puhas lugemine), `open(snapshot, target)` (kutsub koostest saadud omaniku avamistoimingut) valikuline `hints` („Täpsemaks“ read, O6), `question` (küsimus ja põhjendus) ning `outcomes` (tulemuse kaupa vastus ja järgmine samm, O9). Tunnid on `guide`-i moodulis; selle õppekava kontrollib tunni-ID-de unikaalsust ja järjestab taseme, järjekorranumbri ning ID järgi. `UiModule.guideSteps` registrit ei tehta.

**Sihi ja tulemuse leping.** `target` eristab projektitaset, komponendi ID-d, jala `{c,p,uid}`-d, võrgu võtit ja vajadusel rööpa ning võrdlusjala paari või ühenduse ID-d. `evidence` tagastab seisu („ootel“ või „tehtud“) ja näidatava tõendi või puudujäägi. Ohutusrea näidu olemasolu saab nii kirjeldada ka siis, kui jääb lühisekahtlus. Vahelejätt kuvatakse eraldi. `open` annab tulemuseks avatud tööriista või selgituse puuduva sihi kohta. Üldist dokumendikäskude täitjat õpetajale ei anta.

**Käsud.** `guide.skip({id})` ja `guide.unskip({id})` muudavad ainult `doc.guide.skipped`-i. Üks tegelik muutus on üks ajaloo samm. Sama vahelejätu kordamine ei lisa duplikaati. Kirjutuskaitstud projektis saab tundi lugeda ning kirjutuskatse tagastab olemasoleva `read_only` vea.

**Failid.** Muuda `packages/features/engine.ts`, `packages/features/ui.ts`, `packages/features/composition.ts` ja `packages/features/composition.test.ts`. Vabasta `guide` nii `RESERVED_FIELDS`-ist kui ka `UI_ONLY_MODULES`-ist. Loo `packages/features/guide/{contract.ts,engine/index.ts,ui/index.tsx}` ja `engine/guide.test.ts` samas moodulis. `shell-state.ts` ekspordib juba registri tüübid.

**Õpijärje piir.** `guide.skipped` hoiab tunni ID-sid. Võrgu valik kuulub seansile, võrgu tõend loetakse dokumendist uuesti. „Vahele jäetud“ ei suurenda tehtud tundide ega mõõdetud võrkude arvu. Kirjutuskaitset kontrolli mootori kaudu, sest `Snapshot` ei kanna kirjutuskaitse lippu.

**Sõltuvuskontroll.** Muuda `.dependency-cruiser.cjs` ja `tooling/depcruise.test.ts`. Lisa üks keelatud impordi näide puusse `tooling/fixtures/depcruise/packages/features/demo/ui/` koos sihtfailiga näidismoodulis `guide`. Ka avaliku `guide/contract` impordiga peab reegel töövoomooduli tagasi lükkama.

**Testid.** `guide_steps_have_unique_ids_and_stable_order`, `guide_skip_and_unskip_each_undo_in_one_step`, `guide_skips_survive_reopen_and_reject_read_only_writes` (sulge ja ava sama salvestatud sünteetiline projekt), `workflow_module_cannot_import_guide`. Käsud säilitavad tundmatu vana tunni vahelejätu.

**Otsus (arhitekt 2026-12-04): lugemisfunktsioon koostest.** `packages/features/ui.ts` annab `createGuideUi`-le funktsiooni, mis tagastab kogutud tunnid, nagu praegu `createRepairUi(ids, affectedMeasurementIds)`. Kest ja `SlotSpec.render()` ei muutu, uut konteksti ei lisata. Kui funktsioon vajab registrit, mis luuakse alles `guide`-i kaasabil, loeb see registrit laisalt (alles renderdamisel). Kui ehitaja leiab, et see tekitab ringsõltuvuse, märgib ta kaardimustandis `Lahtine:` ja arhitekt otsustab kitsa registrikonteksti üle.

### M4-2 · Õpetaja paneel ja esimene läbitav tund · rada A

**Eesmärk ja liides.** Tase 1 viib fotost mõõdetava jalani. Esimene tund on tehtud algusest lõpuni harjutusplaadil (O9): ettenäidatud punktid, küsimus, põhjendus ja tulemusepõhine vastus. Kaardi järel tuleb inimkatse (O9); M4-3 kaardimustand kirjutatakse alles selle tulemuse järel. `guide` kuvab `contextPinned`-is „Järgmine samm“, „Mida“, „Miks“ ja „Kuidas“. `topBar`-is on nupul „Ava õpetaja“ tunni edenemine. `Tab` ja `Enter` avavad ka peidetud paneeli ja viivad fookuse jooksva tunni juurde. Õppija võib valida sihtjala ning lugeda edasi sama selgitust.

**Failid.** Muuda `packages/features/{guide,photo,components}/ui/index.tsx` ja omanike `ui/i18n/et.ts` faile (guide’i oma uus). Loo `guide/ui/GuidePanel.tsx`, `guide/ui/GuideProgress.tsx`, `guide/ui/guide-panel.test.tsx` ning `photo/ui/guide-steps.ts` ja `components/ui/guide-steps.ts` kausta `packages/features/` vastavates moodulites. Jaga olemasolevat failivaliku ja tööriista avamist `photo/ui/PhotoControls.tsx`, `components/ui/PlaceTool.ts` ja `components/ui/OwnPinTool.ts` kaudu.

**Omanike toimingud.** `photo` avab olemasoleva failivaliku või `photo.calibrate`. `components` avab Teegi paigutuseks või valitud komponendi jalgade töövoo. Toiming kontrollib värsket sihti. Õppija kinnitab valiku ja teeb dokumendimuutuse tavalise tööriistaga.

| Tunni ID | Mida | Miks | Kuidas | Dokumendist nähtav tulemus |
|---|---|---|---|---|
| `guide.prepare` | Valmista plaat ette. | Laetud kondensaator või patarei võib rikkuda mõõteriista ja moonutada näite. | Eemalda toide ja patarei, tühjenda suured kondensaatorid ja vajuta „Kinnitan“. | Seansi kinnitus (O6), dokumenti ei kirjutata. |
| `photo.image` | Lisa plaadi foto. | Foto järgi saad hiljem sama mõõtekoha uuesti leida. | Vali „Lisa foto“ ja ava uuritava plaadi pilt. | Aktiivse foto ID viitab dokumendis olevale fotole. |
| `components.place` | Leia fotolt pistik, mille kaudu plaat toidet saab, ja paiguta see. | Toide tuleb plaadile pistiku kaudu, sealt algab uurimine. Teisi detaile lisad siis, kui mõni küsimus neid vajab. | Vali Teegist sobiv pistiku korpus ja paiguta see fotole. „Näita näidet“ aitab kuju ära tunda. | Valitud komponendil on plaadipaigutus. |
| `components.pins` | Leia komponendilt mõõdetav jalg. | Jalanumber eristab sama korpuse mõõtepunkte. | Võrdle fotol ja korpusel jala numbrit. Vali vastav jalg. Kui vajaliku jala padjand puudub, lisa see tööriistaga „Lisa jalg“. | Paigutatud komponendil on valitud jalale vastav UID ja padjand. Olemasolev korrektne jalg sobib. |

Mõõtkava (`photo.calibrate`) on tunni `photo.image` „Täpsemaks“ rida, mitte eraldi kohustuslik tund (O6). Alates M4-5e on see eraldi kohustuslik tund (kasutaja 2026-12-11).

**Testid.** `guide_panel_keeps_why_and_how_when_target_changes`, `guide_topbar_returns_keyboard_focus_to_current_lesson`, `guide_setup_lessons_open_owner_tools_and_follow_document_evidence`. Viimane hõlmab vaike-mõõtkava, juba paigutatud komponenti ja avamise järel muutumatut dokumendirevisjoni.

**Märkused M4-2 mustandile (arhitekt 2026-12-06).** (1) Aktiivne tund on kinnitatud sektsioonis „Valitud“ kohal (K-2 otsus 4), nii et „Miks“ ja „Kuidas“ jäävad sihi valimisel nähtavale. (2) `Esc` toimib ühtmoodi kõigil paneeli vahekaartidel ja laseb tekstiväljal enne oma töö lõpetada. (3) „Mine jooksva tunni juurde“ on leitav ka käsupaletis (`Ctrl+K`), mitte ainult kiirklahviabis. (4) M4-1 ülevaatusest: `guideProgress` vajab tunnipõhist sihti ning kasutajale nähtavad käsupealkirjad on eesti keeles. (5) **Lahtine (Gemini koondraport):** K-2 kinnitatud sektsioon on vahekaardil „Valitud“. M4-3 tunnid saadavad tehniku ka „Plaat → Võrgud“ alla, kus tund siis ei paista. Kas aktiivse tunni kompaktne rida (pealkiri ja „Kuidas“) on kõigi vahekaartide kohal ja täisvaade „Valitud“ all, või jääb tund ainult „Valitud“ alla? Otsustab arhitekt mustandi järel, vajadusel kasutaja visuaalse kinnitusega. **Otsustatud (kasutaja kinnitas kujunduse 2026-12-07):** õpetaja kast on navigaatori ülaosas kõigi vahekaartide kohal, vt M4-3 „Õpetaja kasti kujundus“.

### M4-2b · Kaardistuse täpsus · rada A

**Miks (Gemini ringid 2 ja 4, kasutaja 2026-12-06).** M4-3 GND-, ühenduse- ja radade tund toetub võrkudele, rollisiltidele, ühenduste tasemetele ja raja joonistustele. Nende vead peavad olema enne tundi parandatud. See on M4 hooldusvooru reeglist erand, sest blokeerib järgmist kaarti.

**Sisu.** Iga väite kohta kirjutab ehitaja kõigepealt kukkuva testi ja parandab ainult need, mis tõesti kukuvad. Mittekukkuv väide märgitakse üleandmises ümberlükatuks. Testide arv võib ületada rada A viit, sest iga test kuulub leitud veale.
- Komponendi või jala eemaldamisel säilinud raja võrgusilt (nt 5V, GND) tõstetakse uuele sõlmele (`detachPins`), mitte ei kustutata.
- `removePins` puhastab ka `component.schematic.pinMap`-i, skeemisümbol ei muutu geneeriliseks kastiks.
- `connectionLevels` läbib jadamisi ühendatud jalgu, nii et läbivus `U1.1 ↔ R1.1` üle `C1.1` märgitakse mõõdetuks samamoodi nagu `net-info` võrgus.
- Plaadikülje vahetusel tekkiv uus sõlm saab skeemil jala asukoha, mitte komponendi keskpunkti (`flipComponentSides`).
- Raja joonistamine: teise kihi padjandil klõps ei loo näiliselt ühendatud lahtist otsa, vaid näitab `traceLayerMismatch` teadet (`TraceTool.ts:305`); raja alustamisel otsitakse jalg kogu tabamusloendist, mitte ainult esimesest (`:272`).
- Plaadilt (`components.removeFromBoard`) või skeemilt (`schematic.remove`) eemaldamine ei jäta ühenduste vana joonistust nähtamatult alles; korpuse vahetus tüübile `area` hoiatab kaduvate padjandite ja radade eest; `addPin`, `addOwnPin` ja `renamePin` liigutavad skeemijuhtmeid kaasa.

**Testid.** Üks nimega test punkti kohta; nimed paneb mustandis Codex.

### M4-2c · Mõõtmise täpsus · rada A

**Miks (Gemini ringid 2 ja 4b, kasutaja 2026-12-06).** M4-3 õpetab musta sondi valikut ja näitude lugemist, M4-4 tugineb remondijärgsele värskusele. Need vead peavad olema enne neid tunde parandatud. Sama erand ja sama tõenduskord nagu M4-2b.

**Sisu.**
- Musta sondi valija kasutab jala tabamust nagu piiksutööriist (`pickHit(..., 'pin')`), nii et sildi, käepideme või käänupunkti all olevat jalga saab valida (`PickRefTool.ts`).
- Võrkude vahekaart näitab takistus- ja dioodinäitu, mitte kriipsu (`nets/ui/net-details.ts:48` kontrollib praegu ainult pinget); väärtuse kuvamine tuleb ühisest abist.
- Näidu sisestamine tunneb remonditähistusi `10K`, `4K7`, `4R7` takistusrežiimis; `k`/`M` kordaja ei kehti pinge- ja dioodirežiimis.
- Remondi eemaldamine (`repair.remove`) ei muuda mõõtmist uuesti värskeks, kui mõni teine järelejäänud remont pärast mõõtmist seda endiselt mõjutab (`repair/engine/commands.ts:15` ja `:32`).

**Testid.** Üks nimega test punkti kohta.

### Tunni kujundusreeglid · M4-3, M4-4 ja v2

**Olek: kinnitatud (arhitekt 2026-12-07, kasutaja kinnitas 2026-12-07).** Kirjutatud enne M4-2 inimkatset kasutaja soovil. Katse takerdumiskohad lisanduvad pärast katset jaotisse „Inimkatse järel“; kuni selleni on reeglid M4-3 mustandi alus. Oskused: `progressive-hint-ladder`, `worked-example-fading-designer`, `self-explanation-prompt-designer`, `cognitive-load-analyser`. `cognitive-tutoring-architecture-designer` ei olnud seansis saadaval; selle osa (abi astub tagasi, tõend dokumendist) katavad juba O3, O8 ja O9.

Reeglid ei too uut mootorit, punkte ega hindeid. `LessonSpec` saab kaks valikulist tekstivälja: **vihjeredel** (kolm astet) ja **põhjendamisküsimus** (küsimus ja vastus). Nimed valib ehitaja; O6 `hints` jääb „Täpsemaks“ ridadeks. Kõik vihje- ja küsimuse olekud on seansiolekud, dokumenti neid ei kirjutata.

**R1 · Tunnikaardi tekst (kognitiivne koormus).** Õppija on remonditehnik: multimeeter on tuttav, plaat ja rakendus on uued. Tekst kannab ainult uut osa.

| Väli | Reegel |
|---|---|
| Mida | Üks lause, kuni 10 sõna, algab tegusõnaga („Mõõda J1.1 ja TP1 vahel.“). |
| Miks | Üks lause, kuni 20 sõna. Ütleb, mida tulemus järgmises sammus muudab (O9), mitte üldist teooriat. |
| Kuidas | Kuni 3 rida, üks tegevus real, tegemise järjekorras. Klahv sulgudes rea lõpus. Ei korda „Mida“ rida. |
| Täpsemaks | Vaikimisi kokku pandud. Üks rida soovituse kohta (O6). |

- **Üks uus asi tunnis.** Tund toob kuni ühe uue mõõteliigi või ühe uue tööriista. Kui tund vajab kahte, jaga see kaheks tunniks.
- **Tekst ja lõuend räägivad samast kohast.** Tekst nimetab jala täpselt nagu lõuend (`U1.2`, mitte „kiibi teine jalg“) ja sama jalg on samal ajal esile tõstetud (O10). Tekstis ei ole suunajuhiseid („vaata vasakult“).
- **Tekst püsib.** Tunnikaart ei kao, kui õppija tegutseb (M4-2 märkus 1); hüpikteadet tunni sisu jaoks ei kasutata.
- **Arvud ja sõnad.** Näit on sama kujuga kui Mõõda-plokis (`formatReading`: „4,7 kΩ“). Termin on eesti keeles, lühend esimesel korral sulgudes („maa (GND)“). Sõnastus on fakt ja võrdlus (O7).

**R2 · Vihjeredel: küsimus → koht → vastus.** Igal mõõtmist või leidmist küsival tunnil on kolm astet. Nupp „Näita vihjet“ on alati nähtaval (O9: abi ei seota klõpsudega). Iga klõps avab ühe astme; järgmine aste avaneb alles eelmise järel, astet vahele jätta ei saa. Kõik avatud astmed jäävad nähtavale.

1. **Küsimus.** Suunab õigele mõttele, ei nimeta kohta ega vastust. Mõõtetunnis on esimene küsimus alati mõõturi kohta (O9): „Mis sümbol on praegu multimeetri ekraanil?“ Leidmistunnis tunnuse kohta: „Mis on fotol toitepistiku kõrval kirjas?“
2. **Koht.** Näitab piirkonda, mitte punkti: laiem foto orientiiriga või võrgu esiletõst (O9 „Ma ei leia seda kohta“). Õppija leiab punkti selles piirkonnas ise.
3. **Vastus.** Tõstab esile täpse jala ja ütleb ühe lausega, miks just see. Mõõtmise ja salvestuse teeb ikka õppija; vastus ei salvesta midagi ega märgi tundi tehtuks.

Nupu tekst on astmeti „Näita vihjet“ → „Näita kohta“ → „Näita vastust“. Ootamatu näidu („Ma ei saanud kindlat näitu“, negatiivne pinge, vale jalg) korral algab redel astmelt 1 sama küsimusega mõõturi kohta (O8). Vihjeaste ei lähe edenemisse ega hinnangusse.

**R3 · „Kuidas“ kahaneb.** Rakenduse kasutamise juhis kahaneb, mõõturi juhis (O10 seade „Multimeetri juhis“) jääb tehniku enda valikuks. Tase tuletatakse dokumendist samast `Snapshot`-ist (O3), mitte loendurist ega klõpsudest.

| Tase | Millal | „Kuidas“ sisaldab |
|---|---|---|
| Täis | Harjutusplaat või esimene selle mõõteliigi mõõtmine dokumendis | Kõik read: tööriista avamine, kuhu klõpsata, kuidas salvestada (klahv). |
| Lühike | Dokumendis on juba sama mõõteliigi kehtiv mõõtmine | Üks rida: tööriist ja klahv („Piiks: ankur → teine jalg, `Shift+Enter`“). |
| Siht | Sama tunni teine ja järgmised võrgud | „Kuidas“ peidus; nähtav on „Mida“ ja link „Näita, kuidas“. |

- **Kahandatakse lõpust.** Esimesena kaovad salvestamise ja klahvi read, viimasena põhjus, miks just need punktid (R1 „Miks“ ei kahane kunagi).
- **Tagasi ühe klõpsuga.** „Näita, kuidas“ avab alati täisjuhise (O9: abi saab alati tagasi avada).
- **Tehnik ei pea läbima kõiki tasemeid.** Kui õppija teeb sammu õigesti enne juhise lugemist, see ongi eesmärk; rakendus ei nõua juhise avamist.

**R4 · Põhjendamisküsimus tunni lõpus.** Kuni üks küsimus tunni kohta (O9), kohe pärast tõendi tekkimist. Küsimus küsib **miks** või **mida see ei tõenda**, mitte „mida sa tegid“. Vastus avaneb ühe vajutusega („Näita vastust“); kirjutamise välja, hinnet ega kohustust pole. Küsimus jääb tunnikaardile, kuni õppija liigub järgmisse tundi.

| Tund | Küsimus (mustand) | Vastus (mustand) |
|---|---|---|
| `nets.ground` | Miks valisid maaks just selle jala? Mis juhtuks järgmiste näitudega, kui maa oleks vale? | Iga näit on mõõdetud musta sondi suhtes. Vale võrdluspunkt annab õige välimusega, kuid vale tähendusega arvud. |
| `measurements.continuity` | Piiksus. Mida sa nende kahe jala kohta nüüd tead ja mida veel mitte? | Nende vahel on madal takistus. Kas see on otse vaskrada või madala takistusega komponent, seda näit üksi ei ütle. |
| `measurements.connect` | Miks salvestasid näidu eraldi ühendusest? | Näit on mõõdetud fakt, ühendus on sinu järeldus. Eraldi hoides näed hiljem, mis oli mõõdetud ja mis arvatud. |
| `connections.trace` | Miks ei pea peidetud lõiku joonistama? | Joonis näitab nähtavat vaske. Ühendus on juba tõendatud mõõtmisega; arvatud kuju teeks joonise ebatäpseks. |

Need küsimused vastavad inimkatse küsimustele (O10): „Miks sa just neid punkte mõõtsid?“ ja „Mida saad nüüd plaadi kohta öelda?“. Tekstid kinnitab kasutaja remonditehnikuna enne M4-3 kaarti.

**R5 · M4-2 ülevaatuse neli märkust** (vt M4-3 „Sisend M4-2 ülevaatusest“).

1. **Üks loendur.** Ülariba näitab tehtud tunde: „Õpetaja · 2/6 tehtud“. Tunnikaardil arvu pole, seal on tunni nimi ja avastus (O9). Teist „N/M“ ei kuvata.
2. **„Leia“-tund vajab õppija toimingut.** Kui tõend on tunni avanemise hetkel juba olemas (nt pinniriba lõi padjandid ise), näitab tund leitud kohta ja küsib „Kas see on õige jalg?“; „Tehtud“ tuleb alles õppija kinnitusega „Jah, see“. Kinnitus on seansiolek nagu `guide.prepare`. Tõend, mis tekib õppija enda toiminguga tunni ajal, ei vaja lisakinnitust.
3. **Harjutusplaat ei sõltu foto nimest.** Harjutusplaat tuntakse ära foto sisu järgi (fail või räsi, mis on dokumendis juba olemas), mitte nime järgi. Kui sobivat püsivat tunnust dokumendis pole, märgib ehitaja M4-3 mustandis `Lahtine:`; skeemi muudatus vajaks eraldi rada B kaarti.
4. **Harjutusfoto generaator reposse.** Skript liigub kausta `tooling/` (M4-3 „Muuda“-loend), nii et PNG saab samast allikast uuesti teha. Skript joonistab ainult oma lihtsa 5 V ahela (O9).

**Inimkatse järel (kasutaja 2026-12-07).** M4-2 esimene tund harjutusplaadil (`main` `806c886`, veebiäpp): „esimene tund sobib“. Takerdumiskohti ei teatatud, seega reeglid R1–R5 jäävad muutmata ja M4-3 mustand võib alata. Kahe loenduri märkus (R5 punkt 1) oli teada ja parandatakse M4-3-s.

### M4-3 · Toiteta kaardistus ja GND · rada A

**Enne mustandit: tunni kujundusreeglid (kasutaja 2026-12-06).** Reeglite mustand on jaotises [Tunni kujundusreeglid](#tunni-kujundusreeglid--m4-3-m4-4-ja-v2) (arhitekt 2026-12-07). Algne tellimus: arhitekt kirjutab plaani jaotise „Tunni kujundusreeglid“. Selles on kolmeastmeline vihjeredel (küsimus → koht → täpne vastus), „Kuidas“ juhise kahanemine taseme kaupa ja tunni lõpu põhjendamisküsimus. Abiks on Claude Education Skills Library oskused `progressive-hint-ladder`, `worked-example-fading-designer`, `cognitive-tutoring-architecture-designer`, `cognitive-load-analyser` ja `self-explanation-prompt-designer`. Alus on katse takerdumiskohad. Reeglid kehtivad M4-3, M4-4 ja v2 tunnitekstidele. Tekstid kinnitab kasutaja remonditehnikuna. Lisanduvad ainult tekst ja tunni kirjelduse väljad, uut mootorit ega punktisüsteemi ei tule. Codexi M4-3 mustand järgib neid reegleid.

**Õpetaja kasti kujundus (arhitekt Claude Designiga, kasutaja kinnitas 2026-12-07).** Visuaalse vastuvõtu alus on disainilõuend [Õpetaja kast](https://claude.ai/artifact/BgHvmrHenxkSarWPVXvfCf): klõpsatav põhivaade, kaheksa olekut ja esiletõstu sõnastik. M4-3 kaart viitab sellele ning ehitaja lisab üleandmisse ekraanipildid samadest olekutest mõlemas teemas.

1. **Asukoht.** Kast on navigaatori ülaosas kõigi vahekaartide (Teek, Plaat, Valitud) kohal, mitte ainult „Valitud“ all. Pealkiri („Mida“) on alati nähtav; ülejäänu saab kokku panna üheks reaks (`Enter` avab). Kast ei kata lõuendit ega ava end ise. Ülariba nupp „Õpetaja · N/M tehtud“ avab kasti ja teine vajutus peidab selle; käsupaleti „Mine jooksva tunni juurde“ ainult avab (kasutaja 2026-12-09, [M4-5c](../tasks/M4-5c.md)). Avatud kast on oma sisu kõrgune ega kahane vahekaardi sisu arvelt. Kõrguse piir jätab nähtavale vahekaardirea ja vähemalt 120 px vahekaardi sisu, ainult sellest kõrgem sisu kerib kastis (kasutaja 2026-12-10, [M4-5d](../tasks/M4-5d.md)).
2. **Eristatavus.** Merevaigune raam ja märk „ÕPETAJA“ päises (`--frame-active`/`--accent` toon). Praegune vasakpoolne värviriba (`border-inline-start`) kaob. Kaardil loendurit pole, ülariba nupp „Õpetaja · N/M tehtud“ (R5.1).
3. **Kaardi sisu.** „Mida“ pealkirjana, „Miks“ ühe reana, „Kuidas“ nummerdatud ridadena klahviga (R1, R3), multimeetri rida süvendil (O10), vihjeastmed nummerdatult järjest (R2), „Täpsemaks“ kokku pandud. Tehtud olekus avastus rohelise linnukesega ja „Mõtle“ küsimus nupuga „Näita vastust“ (R4).
4. **Esiletõst lõuendil.** Merevaik = kust otsida: vihje ala „Otsi siit“ (katkendlik ala) ja tunni siht (rõngas). Katkendlik merevaigune rõngas = „Kas see?“ kinnitus (R5.2). Punane ja must rõngas koos sildiga = sondid (O10). Igal märgil on tume alusjoon (mustal hele), et see loeks mõlemal teemal ja fotol; märgid ei püüa klõpse.
5. **Muudatus praeguses koodis.** Tunni siht ei kasuta enam punast `--danger` rõngast (`guide/ui/GuideTargetLayer.tsx`), sest punane tähendab „Kahtlane“ ja punast sondi. Piiksu ankru sinine rõngas sildiga „Must sond“ muutub samaks mustaks sondimärgiks; kui see puudutab mõõtmismooduli faile, märgib ehitaja M4-3 mustandis `Lahtine:` (võib jääda eraldi kaardiks).

**Jaotus (arhitekt 2026-12-07, Codexi mustandi järel).** M4-3 ehitatakse kolme raja A kaardina, igaüks oma tõendi ja vastuvõtuga:
- **M4-3a · Õpetajakast ja esiletõst** ([kaart](../tasks/M4-3a.md)): kast vahekaartide kohal (`PinnedSpec.placement`), üks loendur, vihjeredel ja „Mõtle“ väljad, R5.2 kinnitus, kolm merevaigust märki. Näidatakse M4-2 tundidega; visuaalne vastuvõtt olekutest 1, 2, 5, 6 ja 8.
- **M4-3b · Maandus ja läbivus:** tunnid `nets.ground` ja `measurements.continuity`, `groundCandidates`, `openMeasurement`, sondimärgid (punane ja must) ning Piiksu ankru sama must märk. Visuaalne vastuvõtt olekutest 3, 4 ja 7.
- **M4-3c · Ühendus, rada ja harjutusplaat:** tunnid `measurements.connect` ja `connections.trace`, harjutusplaadi tuvastus foto sisu järgi (R5.3) ja generaator `tooling/` alla (R5.4).

**Sisend M4-2 ülevaatusest (arhitekt 2026-12-06, kasutaja kinnitas).** Reeglid lahendavad ka need neli tähelepanekut:

1. Ülariba „Ava õpetaja · N/M“ loeb tehtud tunde, tunnikaardi „Samm N/M“ jooksvat sammu. Kõrvuti on kaks eri arvu; vali üks tähendus ja sõnasta see.
2. „Leia“-tunni tõend ei tohi tekkida ilma õppija toiminguta. Harjutusplaadil on jalatund tehtud kohe pärast J1 paigutust, sest pinniriba loob padjandid ise. Oma plaadil sõltub paigutuse ja jala tõend valikust, nii et „Tehtud“ vahetub valikuga.
3. Harjutusplaat tuntakse ära foto nime järgi (`isPracticeBoard`); foto ümbernimetamine kaotab harjutusrežiimi.
4. Harjutusfoto genereerimise skript on ainult kaustas `output/`; repost PNG-d uuesti teha ei saa.

`cognitive-tutoring-architecture-designer` ei olnud seansis 2026-12-06 oskuste loendis; ülejäänud kaheksa plaanis nimetatud oskust olid.

**Eesmärk.** Tehnik alustab enda tuvastatud maandusest ning uurib võrke ükshaaval. Iga võrgu kohta näidatakse salvestatud läbivusi, dokumenteeritud ühendusi ja fotol joonistatud radu. Tehnik saab jätkata teise võrguga ka siis, kui eelmise võrgu mõni rada on sisekihis.

**Failid.** Muuda `packages/features/{measurements,nets,connections}/ui/index.tsx` ja vastavate moodulite `ui/i18n/et.ts` faile. Loo kolmes moodulis `ui/guide-steps.ts` ning `measurements/ui/ground-candidates.ts`. Ühenda valija `measurements/ui/ProbeRows.tsx`-iga. Omanike avamiste lähtekohad on `nets/ui/NetsTab.tsx`, `nets/ui/NetLabelPopover.tsx`, `measurements/ui/beep-store.ts` ja `connections/ui/TraceTool.ts`.

**Liides.** Mõõda-ploki omanik annab oma tunnikaastöö ja Mõõda-ploki käsutusse ühe valija `groundCandidates(snapshot)`. See loeb `derived.nets` võrgukuuluvust ja `doc.roles` tegelikku `kind === 'ground'` väärtust. Pakutakse kehtivaid füüsiliselt ligipääsetavaid jalgu, võrgud on eristatavad. Puuduv tuletis, konflikt või pelgalt nimi „GND“ ei anna kandidaati. Seansi alguses on must sond määramata.

**Avamine.** `nets` avab võrgusildi või valitud võrgu rollivaate. `measurements` avab „Mõõda“ valitud jalal või „Piiks“ tehniku valitud ankrul. Kavandatav mõõtmismooduli avalik `openMeasurement(snapshot, {at, ref, mode})` avab paneeli kokkulepitud paaril ja režiimis, kontrollib mõlema UID-d, säilitab paari mustandi ja juhib fookust. M4-3 lisab avamistoimingu mooduli `measurements/ui/index.tsx` avalikku liidesesse. M4-4 seob selle `packages/features/ui.ts` kaudu õpetajaga. Piiksu ankur ja Mõõda-ploki must sond on eri olekud. `connections` avab raja valitud otsast või olemasolevalt ühenduselt.

| Tunni ID | Mida | Miks | Kuidas | Tõend uuritaval võrgul |
|---|---|---|---|---|
| `nets.ground` | Määra esimene maanduspunkt. | Musta sondi asukoht annab järgmistele näitudele võrdluspunkti. | Tuvasta jalg plaadi tähistuse või skeemi järgi. Anna skeemil valitud jalale võrgusildi kaudu roll „Maandus“ või määra olemasoleva võrgu roll vahekaardil „Võrgud“. Mõõda-plokis vali must sond ise. | Tuvastatud jalg kuulub konfliktita maandusrolliga võrku. Sond on seansivalik. |
| `measurements.continuity` | Talleta kahe jala läbivus. | Piiks võib kostuda ka läbi komponendi. | Veendu, et plaat on pingeta. Vali „Piiks“, märgi ankur ja teine jalg. Piiksu korral vali „Ainult mõõtmine“ (`Shift+Enter`), vaikuse korral „Ei piiksu“. | Selle paari kehtiv läbivuskirje. „Ainult mõõtmine“ säilitab ühenduste arvu. |
| `measurements.connect` | Märgi kindlaks tehtud ühendus. | Hiljem on näha, miks need jalad samasse võrku arvati. | Kui näed sama vaskrada või seos on skeemiga kinnitatud ja paar piiksub, vali „Piiksub ja ühenda“. Kahtluse korral jäta alles üksnes näit. | Paari mõõtmine ja dokumendis olev ühendus on eraldi nähtavad. Omaniku kaitsva küsimuse otsustab tehnik. |
| `connections.trace` | Joonista fotol nähtav rada. | Raja kuju aitab sama ühenduse plaadil uuesti üles leida. | Ava „Joonista rada fotol“ ja järgi nähtavat vaske. Peidetud lõigu kuju jäta lahtiseks. | Selle võrgu ühendusel on raja joonistus (`board.kind === 'trace'`). Kõiki õhujooni pole vaja joonistada. |

**Testid.** `ground_candidates_keep_separate_grounds_and_require_a_role`, `guide_opens_beep_on_chosen_ground_without_changing_probe_draft`, `guide_teaches_measure_only_before_connect`, `guide_tracks_connections_and_visible_traces_per_net`. Esimeses kata tühi seanss, kaks eraldi maandust, nimeline GND ilma rollita ja rollikonflikt. Testifailid on uued `measurements/ui/ground-candidates.test.ts` ja `guide/ui/unpowered-lessons.test.tsx`.

**Otsus (arhitekt 2026-12-04): üks rida maandusvõrgu kohta, valikuga „Teine jalg“.** Iga maandusrolliga võrk on valijas oma real ühe soovitatud jalaga; „Teine jalg“ avab sama võrgu ülejäänud ligipääsetavad jalad. Valija jääb lühikeseks ka suure plaadi korral (lõuend ees). Eraldi maandusvõrke ei koondata kunagi üheks reaks. Ükski jalg ei saa musta sondi automaatselt, valiku teeb tehnik.

### M4-4 · Ohutustõend toiterööpa ja võrdlusmaa kaupa · rada B

**Tekstide kontroll (kasutaja 2026-12-06).** Arhitekt kontrollib mustandi ohutustekstid oskustega `cognitive-load-analyser` ja `checking-for-understanding-protocol-designer`. Iga rida peab olema lühike ja üheselt mõistetav, sest väärarusaamise hind on kahjustatud plaat.

**Eesmärk ja liides.** `guide.safety` on taseme 3 tund. Selle puhas lugeja `safetyRows(snapshot, targets)` tagastab rööpa ja maa, sondide UID-d, režiimi, kellaaja, mõõtmise ID, näidu, hinnangu ja kõik asjakohased puudujäägid. „Ava mõõtmine“ kasutab kaardi M4-3 `measurements`-omaniku avamisteed valitud paarile. Tõend kuvatakse ka siis, kui valik, roll või näit on puudulik.

**Mida** · Vaata iga toiterööpa näite koos selle võrdlusmaaga. **Miks** · Ühe jala näit teise maa suhtes ei kirjelda uuritavat paari. **Kuidas** · Vali rööpa jalg ja sellele vastav maa. Loe näitu, hinnangut ja puudujääke. Kordusmõõtmisel märgi „Väljas“ ainult siis, kui oled toiteolekut kontrollinud. Vastuolu korral kontrolli skeemi ja mõõtekohti.

**Failid.** Muuda kooste sidumist failis `packages/features/ui.ts`. Ridade arvutus `safetyRows` on puhas reegel domeenis (`packages/domain/src/rules/safety-evidence.ts` ja test, eksport `packages/domain/src/rules/index.ts` kaudu), et sama kontroll-lehte saaks hiljem näidata ka ilma õpetajata (Gemini leid 10, eraldi tööriist on hilisem). Loo `packages/features/guide/ui/SafetyEvidence.tsx` ja `packages/features/guide/ui/safety-evidence.test.tsx`. Muuda `guide/ui/index.tsx` ja `guide/ui/i18n/et.ts`. Täistäpne `compareTimestamps` on M3-15 järel juba `@pcbk/domain/rules` kaudu kättesaadav. Hinnangut loe olemasolevast tuletisest.

**Valikureegel.** Rööpa ja maa rollid on `kind === 'power'` ja `kind === 'ground'`. Sama täpse paari ja passiivse režiimi piires kasuta viimast asjakohast kirjet `takenAt` täistäpsusega. Kontrolli mõlemat elusat jala UID-d, rollide tänast kuuluvust, `power`-it ja `staleByRepairId`-d. Näita sondide suunda, eriti dioodil. `snapshot.derived.measurementVerdicts[m.id]?.verdict` kuulub sellele kirjele. Värskem muu paari või režiimi kirje ei asenda seda. Varem salvestatud sobiva näiduga ei peideta hilisemat sama paari OL-i, remonti ega ebaselget toiteolekut. Võrgu või rolli muutusel arvutatakse read värske dokumendi järgi uuesti.

| Olukord | Mida tehnik näeb | Tõendi tähendus |
|---|---|---|
| Mõõtmata, sh tühi rööbaste loend | „Mõõtmata“ või „Toiterööpad on määramata“ | Puudu on vastava paari passiivnäit või uuritava paari määrang. |
| Üleulatuse näit (`overload`) | „OL“ koos paari, režiimi ja ajaga | Arvulist väärtust pole. Tõlgendamiseks on vaja plaadi oodatavat käitumist. |
| Roll puudu, sh nimi „GND“ ilma rollita | „Toiterööpa või võrdlusmaa roll puudub“ | Näit jääb nähtavale. Kinnita võrgu roll. |
| Rollikonflikt | „Rollid on vastuolus“ ja vastuolus olevad rollid | Näita konflikti ka OL-i või muu hoiatuse kõrval. Rolli ei valita automaatselt. |
| Lühisekahtlus (`short`) | „Lühisekahtlus“ koos näiduga | Vajab uurimist. Ka teadmata toiteolekuga piiksu kahtlus jääb nähtavaks. |
| Tund jäeti vahele | „Vahele jäetud“ ja puuduva tõendi kirjeldus | Vahelejätt muudab ainult õpijärge. Pingestatud haru jääb suletuks. |
| Mõõtmist mõjutanud remont | „Enne remonti · mõõda uuesti“ | `staleByRepairId`-ga kirje jääb ajalukku. Vaja on remondijärgset sama paari näitu. |
| Samal jalal kaks vastasjalga | Näiteks „U1.1–J1.2“ ja „U1.1–J2.2“ eraldi, kummalgi oma näit ja aeg | Teise maa värskem näit ei kustuta esimese paari kahtlust. |
| `none`, nt 2 Ω, või hinnang puudub | „2 Ω · hinnang puudub“ või vastav näit | Mõõteväärtus on teada. Ohutuse kohta järeldust teha ei saa. |
| Toide „Teadmata“ või „Sees“, kustutatud või asendatud kontakt | „Toiteta mõõtmine kinnitamata“ või „Kontakt kustutatud“ | Näita ajaloolist kirjet. Uue samanimelise jala UID ja Piiksu `power: 'unknown'` ei tõenda toiteta mõõtmist. |

**Staatiline pingestamiseelne kontroll-loend** kuvatakse lugemiseks. Sellel puudub kinnitusnupp ja seda ei märgita automaatselt läbituks.

- Kas plaat on teadaoleva, eraldatud madalpinge alalisvooluga?
- Kas toiteallikas on õige ning pinge ja voolupiir on seatud?
- Kas polaarsus on õige?
- Kas plaadil puuduvad nähtavad kahjustused?
- Kas salvestatud energia on ohutu?

Tabeli kohal on ulatus („Kontrollitud N toiterööbast. Kaardistamata rööpaid rakendus ei näe.“), mitte „korras“ (O7). Lühisekahtlusega rida lõpetab tunni leiuga, aga diagnoosi ei panda (O9): „Salvestasid nende punktide vahel madala takistuse. Kas see on sellel plaadil ootuspärane?“ Võrdlusaluse puudumisel öeldakse seda. Pingestatud õpe jääb suletuks. Rööbastevaheline takistus, kaitse ja kaitsediood TVS/zeneri ja ühise maa märkus ning väliste kaablite ja alamplaatide lahtiühendamine on „Täpsemaks“ read (O6), mitte kohustuslikud tabeliread.

Kuva lõpus „Pingestamise otsustab tehnik.“ Tundmatu toiteallika või võrgupinge korral kuva „Juhendatud õpe lõpeb siin.“ V1 ei ava pingestatud tundi ka täieliku mõõterea korral.

**Testid.** `safety_evidence_rule_table` (kõik tabeliread, sh sama millisekundi eri murdosad), `safety_panel_shows_measurements_and_missing_evidence_together` ja `safety_checklist_never_offers_power_on`.

**Otsus (arhitekt 2026-12-04): rööpad eeltäidetakse rollist, maa valib tehnik.** Iga `kind === 'power'` rolliga võrk on tabelis oma real. Võrdlusmaa valib tehnik iga rööpa jaoks; ühe maandusvõrgu korral pakutakse seda, aga rida jääb „Maa valimata“ olekusse kuni tehniku kinnituseni. Mitme maa korral automaatset valikut pole. Rollita võrgu saab lisada käsitsi valitud jalapaarina; rida näitab siis „Toiterööpa või võrdlusmaa roll puudub“. Valik on seansiolek, dokumenti seda ei kirjutata.


**Otsus (arhitekt 2026-12-06, Gemini ring 2): lühis rööbaste vahel ja tõendi alus.**
1. Takistus- ja dioodirežiimis märgitakse lühisekahtlus kahe **eri toiterolli** vahel (`at.id !== ref.id`, nagu läbivusrežiimis), mitte ainult toite ja maa vahel. Praegu (`packages/domain/src/measure/evaluate.ts:68`) jääb nt 12 V ↔ 3,3 V lühis hinnanguta. Rööbastevahelise paari tabelirida muutub „Täpsemaks“ realt (O6) kohustuslikuks, kui tehnik on selle paari mõõtnud.
2. Korras rööpa näit maa suhtes annab praegu hinnangu `none`. Tunni tõend on seetõttu iga rööpa kehtiv toiteta passiivnäit (väärtus või OL koos paari, režiimi ja ajaga), mitte hinnang `ok`. Tund ei ütle kunagi „korras“ (O7). Hilisem toiteta pingemõõtmine sama jala teise paariga ei kustuta varasema paari lühisekahtlust (valikureegel kehtib paari kaupa).

**Lahtine M4-4 mustandile (Gemini ring 4):** piiks salvestab alati `power: 'unknown'` (`measurements/engine/commands.ts:72`) ega saa seega olla toiteta tõend. Kas piiks võtab toiteoleku Mõõda-ploki „Toide“ valikust või jääb ohutustõend ainult takistus- ja dioodinäitude peale? Otsustab arhitekt mustandi järel.

### M4-5 · Vastuvõtt v0.11.0 · rada B

**Eesmärk ja liides.** Üks läbiv sünteetiline õpitee ja kasutaja katse päris plaadil tõendavad, et õpe viib GND-st ühenduste ja radadeni ning peatub ohutustõendi juures. Vastuvõtt kasutab kaartide M4-1…4 tegelikke tunnitekste ja omanike avamistoiminguid: õppija avab tunnist õige tööriista, teeb toimingu ja naaseb samasse tundi.

**Failid.** Loo `apps/web/e2e/m4-guide.spec.ts` ja katseprotokoll `docs/plans/M4-opetaja-uleandmine.md`. Väljalaskekandidaadi versioon tuleb failidest `apps/desktop/src-tauri/Cargo.toml` ja `apps/desktop/src-tauri/Cargo.lock`. Arhitekt seob kinnitatud plaani kaardistuse juhendiga (`docs/02-kasutaja-teekond.md`, jaotis 3.1) ja kontrollib ühtsust dokumentidega `docs/05-moodulid.md` ja `docs/07-teekaart.md`.

**Test.** `teacher_unpowered_path_end_to_end` avab foto ja mõõtkava, valib komponendi jala, naaseb klaviatuuriga tundi, määrab GND, talletab eraldi mõõtmise, kinnitab põhjendatud ühenduse ja joonistab nähtava raja. Jätab ühe sammu vahele, kontrollib puuduvat tõendit, võtab vahelejätu tagasi ning lõpetab ohutustabelis. Test kontrollib sihti, fookust ja dokumenti. Ohutustabeli maatriks käib M4-4 ühiktestis.

**Kasutaja katse.** Tehnik läbib oma eraldatud madalpingega plaadil samad toiteta sammud. Märgib, milline GND valiti, mille põhjal ühendus kinnitati, milline rada oli nähtav ning milline tõend jäi ohutusreas puudu. Kasutaja annab eraldi hinnangu teksti arusaadavusele ja sellele, kas õpetaja peatus õiges kohas. Töövoo automaatkatsetes on ainult sünteetilised projektid ja fotod.

Katseprotokolli arusaamise küsimused koostab arhitekt oskustega `checking-for-understanding-protocol-designer` ja `teach-back-evaluator`. Küsimused näitavad, kas tehnik sai aru, mitte ainult seda, kas ta vajutas õigeid nuppe (kasutaja 2026-12-06).

**Väline ülevaatus enne silti (kasutaja 2026-12-06).** Pärast M4-4 liitmist ja enne `v0.11.0` silti teeb Gemini kolm sihitud ringi. Arhitekt annab PowerShelli käsud, mis koguvad failid töölauale, ja kirjutab iga ringi küsimused. Arhitekt kontrollib leiud koodist. Väljalaset blokeerib ainult kinnitatud ohutus- või andmeviga, muu läheb hooldusvooru.

1. **Ohutustõend (M4-4).** Kas õpetaja võib suunata pingestama plaati, kus rööbaste vahel on lühis, mõõtmata koht, rollikonflikt või ainult `none`-hinnang? Kas vahelejätt, remont või sama jala kaks vastasjalga annavad vale tõendi?
2. **M4-2b ja M4-2c parandused.** Kas auditi leiud on kinni ja kas parandused tõid uusi vigu (võrgud, rollid, ühenduse tasemed, raja joonistus, mõõtmise sihtimine ja väärtuste lugemine)?
3. **Auditist välja jäänud alad.** Veebi- ja töölauaadapterid, Tauri õigused ja CSP ning CI- ja väljalasketöövood. Leiud lähevad M4.3 „Jagatud faili turve“ kaardile ([teekaart](../07-teekaart.md)).

### M4-5e · Õpetaja algus: mõõtkava, pööramise rida ja äratundmise mull · rada A

**Miks (kasutaja katse 2026-12-11).** Oma plaadil tuli SOIC-8 kalibreerimata fotol kiibist mitu korda väiksem. Paigutuse järel ei leidnud tehnik pööramist ega märgistuse välja. Pärast kalibreerimist suurus klappis (53,90 px/mm, U1 istus kiibil). Kasutaja soovitud järjekord: foto → kalibreerimine → komponendid koos juhisega pärast esimest paigutust → juhend, kuidas komponente ära tunda. Äratundmise juhend on eraldi mull, mitte tunni samm.

**Tunnid.** Taseme 1 järjekord on `guide.prepare` → `photo.image` → **`photo.calibrate`** → `components.place` → `components.pins`. Ülariba loendur kasvab ühe võrra (R5.1). Olemasolevad tunni-ID-d ei muutu (O3). Paigutuse käitumine ei muutu: paigutusrežiim jääb järgmise sama korpuse jaoks aktiivseks (02 § 6.1).

| Tunni ID | Mida | Miks | Kuidas | Tõend |
|---|---|---|---|---|
| `photo.calibrate` | Määra foto mõõtkava. | Siis tulevad korpused fotol õiges suuruses ja jalad langevad padjanditele. | Mõõda joonlauaga plaadi üks serv. Klõpsa fotol sama serva kaks otsa (K). Sisesta pikkus sentimeetrites ja vajuta „Kalibreeri“. | Aktiivsel fotol on kalibreeritud mõõtkava; alumine riba näitab px/mm, mitte „Kalibreerimata“. Joonduse „Kasuta mõõtkavaks“ annab sama tõendi. |
| `components.place` | Muutmata. | Muutmata. | Vali Teegist pistiku korpus. Klõpsa fotol pistiku kohale; enne klõpsu pöörab eelvaadet (R). Kuju äratundmiseks ava „Kuidas ära tunda?“. | Muutmata. |

`photo.calibrate` „Täpsemaks“ rida: „Joonlauata: paiguta kiip, joonda see kahe jalaga (A) ja vali „Kasuta mõõtkavaks“.“ Harjutusfoto mõõtkava kaasa ei too; harjutusplaadil ütleb „Kuidas“ esimene rida plaadi pika serva pikkuse 10,66 cm ([M4-5e](../tasks/M4-5e.md) otsus 4). Vaike- või kalibreerimata mõõtkava tundi tehtuks ei loe.

**Pööramise rida.** Kui tunni `components.place` tõend tekib, näitab tund rida „Vale nurk? Vajuta Esc ja siis R.“ Paigutusrežiimis pöörab `R` järgmise koopia eelvaadet, seepärast nimetab rida enne `Esc`-i. Rida jääb nähtavale, kuni õppija liigub järgmisse tundi (nagu R4 küsimus).

**Äratundmise mull „Kuidas komponenti ära tunda?“.** Mull avaneb nupuga Teegist ja tunnist `components.place` omaniku avamistoiminguga (O2). Mull ja selle tekst kuuluvad `components`-i UI-le, sest Teek on selle oma. Mull püsib, kuni õppija selle sulgeb (`Esc` või sulgemisnupp). See ei ole tunni samm, ei lähe edenemisse ega kirjuta dokumenti. R1 hüpikteadete keeld ei kehti, sest mull on õppija avatav viide, mitte tunni tekst. Sisu mustand (lõpliku teksti kinnitab kasutaja kaardil):

1. **Kuju.** Mitu jalga ja kus: kaks otsa (takisti, kondensaator, diood), kolm jalga (transistor, regulaator), palju jalgu kahel või neljal küljel (mikroskeem).
2. **Tähis plaadil.** Kõrval olev trükk ütleb tüübi: R takisti, C kondensaator, D diood, Q transistor, U mikroskeem, J pistik (nt C6).
3. **Märgistus peal.** Kood nagu „EEE“ või „103“ läheb väljale „Korpuse märgistus“. Kui märgistust pole ja korpus on pruun, on see tavaliselt keraamiline kondensaator.
4. **Suund.** Täpp või sälk näitab mikroskeemi jalga 1, triip dioodi katoodi ja „+“ elektrolüütkondensaatori plusspoolt.

**Failid.** `packages/features/guide/ui` (tund, tekstid, pööramise rida), `packages/features/photo/ui` (mõõtkava lugeja ja avamine, kui neid veel pole) ja `packages/features/components/ui` (mull ja selle avamine). Täpsed failid leiab mustand.

**Testid.** `guide_calibrate_lesson_follows_photo_scale` (kalibreerimata foto: tegemata; kalibreerimine või joonduse mõõtkava: tehtud), `guide_place_lesson_shows_rotate_line_after_first_placement`, `components_recognition_bubble_opens_from_library_and_lesson`. Tundide arvu ja järjekorra muutus olemasolevates testides, ka `teacher_unpowered_path_end_to_end`, on mehaaniline kohandus ([reegel 9](../tasks/README.md#reeglid)).

### M4-5f · Toitepesa suurus · rada A

**Miks (kasutaja katse 2026-12-11).** Tund `components.place` palub esimesena paigutada toitepistiku. Teegi „Toitepesa DC“ (`dc_jack` failis `packages/domain/src/footprints/connectors.ts`) on üks kindel ümarpesa: kere 9 × 14,4 mm, jalad 1 ja 2 6 mm vahega, jalg 3 küljel. Parameetreid pole, nii et väiksema pesa kohal kattis korpus naaberkomponendid.

**Otsus.** `dc_jack` saab parameetrid kere laius, kere pikkus ja jalgade 1–2 vahe; nimed valib ehitaja. Vaikeväärtused on praegune geomeetria, nii et salvestatud plaat (`params` on `{}`) avaneb muutmata ja jalgade UID-d ei muutu. Parameetrid on Teegis ja paneelis „Parameetrid“ nagu teistel parameetritega pistikutel (`jst`, `term`). Jala 3 asukoht järgib kere mõõte; täpse reegli pakub mustand. Kui parameetri lisamine nõuab dokumendi skeemi või valideerimise muudatust, märgib ehitaja `Lahtine:` ja kaart läheb rajale B.

**Testid.** `dc_jack_without_params_keeps_current_geometry`, `dc_jack_params_resize_body_and_pin_spacing`.

### M4-5g · Loogiline toiterada: plussjalg, lühisekontroll ja maanduse ühendus · rada A

**Miks (kasutaja katse 2026-12-11, M4-5e kohaliku paigaldisega).** Oma plaadil ütles jalatund pärast toitepesa J2 paigutamist ainult „Leia komponendilt mõõdetav jalg“. Läbivuse, ühenduse ja raja tund kasutavad sama paari: maanduspunkt ja parajasti valitud jalg. Harjutusplaadil on paar ette antud (J1.2 ja D1 katood) ning piiksub. Oma plaadil oli pärast jalatundi valitud J2.1 (+). Läbivuse tund mõõtis seega + ja − vahet ning ühenduse tund palus J2.1 ja J2.2 ühendada („on samas võrgus“), kuigi näit oli „Ei piiksunud“. See õpetab valesti, sest toite + ja − ei tohi olla ühendatud. Kasutaja soovib lihtsat järjekorda: leia + ja −, mõõda nende vahel Piiksuga; piiksu ei tohi olla; kui piiksub, on plaadil arvatavasti lühis.

**Asendatud (kasutaja 2026-12-11).** Kaart [M4-5g](../tasks/M4-5g.md) ehitati harule `codex/m4-5g` (`aeb9bd2`), kuid kasutaja käis tunnid läbi ja pidas jalatunni ning plussjala meeldejätmist liiga keeruliseks. Haru ei liideta. Asemel on [M4-5i](#m4-5i--toiteta-õpitee-tööpingi-järjekorras--rada-a).

### M4-5i · Toiteta õpitee tööpingi järjekorras · rada A

**Hiljem muudetud.** Tunni 1 „Kuidas“, tunni 5 tulemused ja peatus, tunni 9 vaikus, lõputekst ja nimedeta pistiku reegel: [M4-5j](#m4-5j--ohutus-ja-ausad-vastused--rada-a). Tund 0: [M4-5k](#m4-5k--tund-0-silmaga-ülevaatus--rada-a).

**Miks (kasutaja läbimäng 2026-12-11).** Tunnid peavad käima nii, nagu remonditehnik tööpingil päriselt teeb: pärast toitepistiku paigutamist kohe lühisekontroll + ja − vahel, siis maa ja selle ühendused, siis + rada ja põhipunktid. Kasutaja põhimõte: „lihtsuses peitub võlu“. Iga tund algab füüsilisest tegevusest. Rakendus järeldab ise, mida saab (+ ja − jalg, maa siht), ja tehnik ei pea seda eraldi valima.

**Käik (9 tundi).** Tunnist välja jäävad `components.pins` (jalatund), `connections.trace` (raja joonistamine; tööriist jääb rakendusse) ja `guide.safety` (Ohutustõend; domeenireegel `safety-evidence.ts` ja selle testid jäävad, õpetaja UI tuleb tagasi toitega tasemel). Vanad vahelejätud tundmatu ID-ga jäetakse edenemises arvestamata; dokumendi skeem ei muutu (`guide.skipped` on vaba tekst). Uued tunni-ID-d: `nets.power` ja `measurements.keypoints`. R1–R5 kehtivad.

| # | Tund (ID) | Mida | Miks | Kuidas |
|---|---|---|---|---|
| 1 | Ettevalmistus (`guide.prepare`) | Valmista plaat ette. | Muutmata. | Eemalda toide ja patarei. / Tühjenda suured kondensaatorid lühistades klemmid. / Vajuta „Kinnitan“. |
| 2 | Plaadi foto (`photo.image`) | Muutmata. | Kasuta fotot, et märkida komponentide asukohad. | Muutmata. |
| 3 | Mõõtkava (`photo.calibrate`) | Muutmata. | Vajalik, et komponendid oleks kuvatud plaadil õiges suuruses. | Mõõda joonlauaga plaadi pikk serv. / Klõpsa fotol pika serva kaks otsa (K). / Sisesta pikkus sentimeetrites ja vajuta „Kalibreeri“. |
| 4 | Toitepistik (`components.place`) | Leia fotolt toitepistik ja paiguta see. | Toide tuleb plaadile pistiku kaudu; sealt algab mõõtmine. | Rida 1 M4-5h-ni muutmata; read 2–3 muutmata. |
| 5 | Lühisekontroll (`measurements.continuity`) | Kontrolli, kas {ref} + ja − vahel piiksub. | Lühisega plaati ei tohi toite alla panna. | Pane multimeetri üks ots + klemmile ja teine ots − klemmile. |
| 6 | Maandus (`nets.ground`) | Märgi {ref} − jalg maaks. | Märgime plaadi maanduse rajad. | Ühenda multimeetri must sond − klemmiga. / Ava võrgusilt ja vali roll „Maandus“. |
| 7 | Ühendus (`measurements.connect`) | Leia punase sondiga kohad, mis piiksuvad maaga. | Nii näed, kuhu maandus plaadil jõuab. | Puuduta punase sondiga plaadil mõnda jalga. / Klõpsa sama jalga rakenduses. / Piiksub → „Piiksub ja ühenda“ (Enter). Ei piiksu → „Ei piiksu“ (N). |
| 8 | Toiterada (`nets.power`) | Järgi piiksuga + rada mööda plaati. | Nii näed, kuhu toide plaadil jõuab. | Ühenda must sond + klemmile. / Ava võrgusilt ja vali roll „Toide“. / Liigu punasega mööda rada; piiksu korral „Piiksub ja ühenda“ (Enter). |
| 9 | Põhipunktid (`measurements.keypoints`) | Kontrolli, kas + jõuab plaadi põhipunktideni. | Kui kuskil piiks puudub, saad vea ala kitsendada. | Puuduta punasega kiipide toitejalgu (VCC, VIN) ja regulaatori sisendit. / Klõpsa sama jalga rakenduses. / Piiksub → „Piiksub ja ühenda“ (Enter). Ei piiksu → „Ei piiksu“ (N). |

**Muud tekstid.**

- Ohutuskast (tund 1): „Ühenda lahti toiteallikad. Veendu, et plaat on pingeta.“
- Tund 3 „Täpsemaks“:
  - „Kontrolli lühikest serva samamoodi: kui px/mm erineb olekuriba omast üle 2 %, on foto viltu, pildista otse ülevalt. Muidu vajuta „Loobu“.“
  - Senine joonlauata rida.
- Tund 3 harjutusplaadil: rida 1 on „Harjutusplaadi pikk serv on 10,66 cm.“ ja kontrollireal on lühike serv 6,30 cm.
- Tund 4 harjutusplaadi kinnituse järgmine samm: „Kontrolli, kas J1 + ja − vahel piiksub.“
- Tund 5 nupud tunnikaardil: „Piiksub“ · „Ei piiksu“ · „Lühike piiks (kondeka vool)“. Tulemus valiku järel:
  - Piiksub → „Plaadil on arvatavasti lühis. Ära ühenda toidet.“
  - Ei piiksu → „+ ja − vahel pole lühist. Plaat võib mujal vigane olla.“
  - Lühike piiks → „Kondensaator laadib, lühist pole. Plaat võib mujal vigane olla.“
- Tund 6 Mõtle: „Miks peab multimeetri must sond olema maandusklemmil?“ → „Tekitame skeemile maanduse rajad kasutades piiksu režiimi. Punase sondiga puuduta plaadil erinevaid ühendusi ning piiksu korral märgi need maanduseks.“
- Tund 7 Mõtle: „Kas piiks tõendab, et jalg on otse maaga ühendatud?“ → „Mitte alati. Piiks võib tulla ka läbi väikese takistusega komponendi. Kontrolli vaskrada fotol.“
- Tund 8 Mõtle: „Miks piiks takisti juures lõpeb, kuigi rada jätkub?“ → „Takisti takistus on suurem kui multimeetri piiksu piir. Vool läheb edasi, aga seda näed takistuse režiimis.“
- Tund 9 „Ei piiksu“ järel: „Siia + ei jõua. Kitsenda ala: leia viimane punkt, mis piiksub.“
- Tund 9 Mõtle: „Piiks puudub. Kas rada on katki?“ → „Mitte tingimata. Teel võib olla relee, lüliti või transistor, mis annab toite edasi ainult teatud tingimusel. Katkestust otsi alles siis, kui sellist osa pole.“
- Lõpp: „Toiteta õpitee on läbitud.“

**Sihid ja tõendid.**

- **+ ja − jalg** tulevad paigutatud pistikust: padjandi nimi `+`/`VBUS` ja `−`/`GND` (Toitepesa DC, USB-C, Micro-USB, M4-5h toitepunktid). Nimedeta kahe jalaga pistikul on jalad 1 ja 2. Muul juhul puudub siht.
- **Tund 5** salvestab valitud nupu järgi läbivuse mõõtmise paarile (+, −) mõõtmiste avaliku käsuga:
  - „Piiksub“ → piiks;
  - „Ei piiksu“ → vaikus;
  - „Lühike piiks“ → vaikus märkusega „Lühike piiks (kondensaatori laadimine)“, et ohutustabel ei näitaks valet lühisekahtlust.

  Ühendust ei looda ja Piiksu tööriista ei avata. Tõend on paari viimane mõõtmine.
- **Tund 6** siht on − jalg. Tõend on senine maandusroll.
- **Tunnid 7–9** avavad Piiksu nii, et must sond on juba maal (7) või + peal (8–9). Sihti ette ei anta, tehnik klõpsab puudutatud jala. Lühisekontrolli paari Õpetaja ühenduse paariks ei paku.
  - Tund 7 tõend: vähemalt üks muu jalg on piiksu järel maaga ühendatud.
  - Tund 8 tõend: + võrgul on roll „Toide“ ja vähemalt üks muu jalg on piiksu järel ühendatud.
  - Tund 9 tõend: vähemalt üks näit + ja põhipunkti vahel, piiks või vaikus.
- Harjutusplaadi vihjesihid leiab mustand harjutusplaadi andmetest; tunnis 7 on see D1 katood.
- Pidev piiks tunnis 5 järgmisi tunde ei sulge.

**Hiljem, eraldi töö.** Komponentide selgituse tabel: kuidas vool igast komponendist piiksu režiimis läbi läheb, põhjalikult (kasutaja 2026-12-11). Mitte M4-5i-s.

**Failid.** `packages/features/guide/ui`, Piiksu avaja jaoks `packages/features/measurements/ui` ja ühendamiseks `packages/features/ui.ts`. Täpsed failid leiab mustand. Haru `codex/m4-5g` koodist võib sobiva osa üle võtta.

**Testid.** `guide_short_check_records_three_answers`, `guide_ground_targets_connector_minus_pin`, `guide_connections_never_use_short_check_pair`, `guide_key_points_silence_names_relay`. `teacher_unpowered_path_end_to_end` kirjutatakse uue käigu järgi ümber. Testid, mis kontrollivad ainult väljajäetud tundide UI-d, eemaldatakse ja nimetatakse üleandmises; domeenireeglite testid jäävad. Teiste testide navigeerimise ja tunniarvu kohandus on lubatud ilma küsimata. Enne push'i on täis `pnpm.cmd e2e` roheline.

### M4-5h · Toitepunkt Teegis · rada A

**Miks (kasutaja katse 2026-12-11).** Toitepesa DC on ka M4-5f järel üks kolme jalaga korpus, mis katab väikesel plaadil naaberkomponente. Kasutaja vastus: toidet saab sisestada mitmes osas, + ja − ning vajadusel veel midagi. Toitesisendi peab saama lisada eraldi väikeste punktidena.

**Otsus.** Teegi rühma „Konnektorid“ tuleb kirje „Toitepunkt“: üks padjand, mille märk on +, − või „muu“ (vaikimisi +). Märk on fotol padjandi kõrval nagu Toitepesa DC jalgade + ja −. Õppija paigutab punkte nii mitu, kui plaadil on. Padjandi suuruse, tähise ja märgi salvestuse pakub mustand olemasoleva punktikorpuse (Juhtme jootekoht) põhjal. Kui märgi salvestamiseks on vaja dokumendi skeemi või migratsiooni muudatust, märgib ehitaja `Lahtine:` ja kaart läheb rajale B.

**Õpetaja.** `components.place` loeb tehtuks ka toitepunkti. Kuidas esimene rida: „Vali Teegist pistik või toitepunktid (+ ja −).“ +- ja −-märgiga toitepunkti padjandid annavad lühisekontrolli paari ning maa sihi ([M4-5i](#m4-5i--toiteta-õpitee-tööpingi-järjekorras--rada-a)). Kaart ehitatakse pärast M4-5i liitmist.

**Failid.** `packages/features/components` (Teek, korpus, märk), vajadusel `packages/domain/src/footprints` ja `packages/features/guide/ui` (tunni rida). Täpsed failid leiab mustand.

**Testid.** `power_point_keeps_plus_minus_or_other_mark` (paigutus, salvestus ja taasavamine), `guide_place_lesson_accepts_power_point`.

### M4-5j · Ohutus ja ausad vastused · rada A

**Miks (Astra audit 2026-12-11, kasutaja kinnitas 2026-12-11).** Audit leidis põhiharust `b82895a` neli viga, mis peavad olema parandatud enne `v0.11.0` silti. Tund 1 käsib suure kondensaatori klemmid lühistada. Tund 5 hoiatab pideva piiksu korral lühise eest, aga lubab jätkata tundidega 6–9, kuigi lühisega plaadil piiksub peaaegu iga punkt. Nimedeta kahe jalaga pistikul loetakse jalg 1 plussiks, nii et vale polaarsuse korral saab tunnis 6 maa rolli vale võrk. Tunni 9 vaikus ja lõpp väidavad rohkem, kui mõõdeti (O7).

**Muudatused.**

1. **Tund 1.** Kuidas: „Eemalda toide ja patarei.“ / „Kontrolli multimeetriga (V⎓) suure kondensaatori klemmidel, et pinget pole. Ära lühista klemme.“ / „Vajuta „Kinnitan“.“ Uus „Täpsemaks“ rida: „Võrgutoitega (230 V) plaadi puhul lõpeb juhendatud õpe siin: kasuta harjutusplaati.“ Alalispinge režiimi juhis (O10) lisandub siin, kui seda veel pole.
2. **Tund 5.** Tulemused valiku järel:
   - Piiksub → „+ ja − vahel kostis pidev piiks. See viitab lühisele. Ära ühenda toidet.“
   - Ei piiksu → „+ ja − vahel piiksu ei olnud.“
   - Lühike piiks → „Lühike piiks viitab kondensaatori laadimisele.“

   Kui paari viimane mõõtmine on piiks, peatub õpitee: tunde 6–9 ei pakuta ja lõpukaart näitab mõõdetud paari ning teksti „Toiteta õpitee peatub siin. Lühise otsimist see õpitee veel ei õpeta.“ Kui tehnik mõõdab paari uuesti ja viimane mõõtmine pole enam piiks, jätkub õpitee. M4-5i rida „Pidev piiks tunnis 5 järgmisi tunde ei sulge“ asendub sellega.
3. **Tund 9.** „Ei piiksu“ järel: „Nende punktide vahel piiksu ei olnud. Vaata fotolt, mis jääb nende vahele: takisti või diood ei lase piiksu läbi.“
4. **Lõpp.** „Õpitee lõpp: tehtud {n}/{kokku}, vahele jäetud {m}.“ Teksti „Toiteta õpitee on läbitud“ ei kuvata.
5. **Pistiku polaarsus.** Nimedeta jalgu ei loeta enam järjekorra järgi plussiks ja miinuseks. Kui paigutatud pistikul pole + ja − nimega jalgu, näitab tund 4 lisarida „Kui pistikul pole + ja − märke, nimeta jalad + ja −.“ (olemasolev jala ümbernimetamine) ja „Täpsemaks“ rida „Polaarsuse leiad piiksuga: pane sondid pistiku jalale ja suure kondensaatori triibuga jalale. Piiksub → see on −.“ Harjutusplaadi J1 polaarsus on teada ja harjutus jääb tööle; mustand kontrollib selle harjutusplaadi andmetest.

**Failid.** `packages/features/guide/ui` (tekstid, sihid, lõpukaart). Täpsed failid leiab mustand.

**Testid.** `guide_short_beep_stops_unpowered_path`, `guide_unnamed_connector_needs_plus_minus_names`, `guide_end_reports_done_and_skipped`. Vanu tekste kontrollivate testide ootuste kohandus on lubatud ja nimetatakse üleandmises. Enne push'i on täis `pnpm.cmd e2e` roheline.

### M4-5k · Tund 0: silmaga ülevaatus · rada A

**Miks (kasutaja 2026-12-11).** Silmaga ülevaatus on väga tähtis etapp: paljud vead on näha enne, kui sond plaati puudutab. See on tööpingil esimene samm, nii et tund 0 tuleb enne ettevalmistust ja tunnid 1–9 jäävad samade numbritega. Kahtlast kohta ei saa tunnis 0 veel märkida, sest foto ja mõõtkava tulevad tundides 2–3; märkimine toimub tunnis 4 olemasoleva komponendi välja „Märkused“ kaudu.

**Tund 0 · Silmaga ülevaatus.**

- Mida: „Vaata plaat enne mõõtmist silmaga üle.“
- Miks: „Paljud vead on näha enne, kui sond plaati puudutab.“
- Kuidas: „Ühenda toide lahti ja ava seade.“ / „Vaata plaat mõlemalt poolt hea valgusega üle. Otsi põlenud laike, punnis kondensaatoreid, mõrasid, murdunud jalgu ja veekahjustuse (valge või rohekas kirme komponentide ümber) jälgi.“ / „Vajuta „Leidsin kahtlase koha“ või „Kahjustusi ei leidnud“.“
- Täpsemaks: „Väikeste jalgade vaatamiseks kasuta luupi või telefoni kaamera suurendust.“ / „Harjutusplaadiga vajuta „Kahjustusi ei leidnud“.“
- Tehtud, kui: tehnik on vajutanud ühte kahest nupust.
- Mõtle: „Silmaga ei leidnud midagi. Kas plaat on korras?“ → „Mitte tingimata. Katkine LED või mõranenud jootekoht ei pruugi välja paista. Seepärast järgmisena mõõdame.“

**Tund 4 lisarida** ainult pärast „Leidsin kahtlase koha“: „Paiguta ka kahtlane komponent ja kirjuta „Märkused“ lahtrisse, mida nägid.“

**Otsused.** Vastus on seansiolek nagu tunni 1 „Kinnitan“. Kui see peab püsima ka järgmisel avamisel, märgib ehitaja `Lahtine:` ja kaart läheb rajale B. Kui paneel näitab tunni numbrit, algab see nullist. Vabatekstiga märge tunni 0 juurde tuleb hiljem M4-6 Vihikusse.

**Failid.** `packages/features/guide/ui`. Täpsed failid ja tunni ID leiab mustand.

**Testid.** `guide_inspect_lesson_records_answer`, `guide_place_lesson_shows_suspect_line_after_found`. Teiste testide navigeerimise ja tunniarvu kohandus on lubatud ilma küsimata. Enne push'i on täis `pnpm.cmd e2e` roheline.

### M4-6 · Vihik · rada B

**Miks (kasutaja 2026-12-07).** Tehnik kirjutab iga tunniploki juurde oma märkmed ühte vihikusse ja leiab need hiljem otsinguga üles. Tuleb pärast `v0.11.0` silti ega lükka väljalaset edasi. Rada B, sest projekti fail saab uue osa.

**Otsused (arhitekt 2026-12-07, kasutaja kinnitas 2026-12-07).**

1. **Asukoht.** Märkmed on projekti failis ja liiguvad plaadiga kaasa: automaatsalvestus, varukoopiad ja taastamine on samad mis ülejäänud dokumendil. Vana fail avaneb tühja vihikuga. Tundmatu ploki märge (uuema versiooni tund) säilib muutmata.
2. **Plokid.** Üks tekst ploki kohta: iga õpetaja tund on oma plokk (pealkiri tunni nimest) ning lisaks „Vabad märkmed“. Tühja plokki faili ei kirjutata.
3. **Omanik.** Vihik on oma moodul, millel on oma käsk ja oma paneel. Õpetaja moodul ei impordi vihiku sisu. Tunnikaardil on väike „Märkus“, mis avab koostest vihiku selle tunni plokil. Tunnikaardile tekstivälja ei tule, sest kast peab jääma väikeseks (R1).
4. **Salvestus ja ajalugu.** Kirjutamine salvestub automaatselt. Üks kirjutamiskord (paus või fookuse lahkumine) on üks tagasivõtmise samm, mitte iga täht. Kirjutuskaitstud failis on vihik ainult lugemiseks.
5. **Nupp ja liikumine.** Ülaribal on Õpetaja nupu kõrval aktsentvärviga nupp „Vihik“. Vajutus libistab paneeli paremalt lõuendi peale, teine vajutus või Esc libistab selle tagasi ja fookus naaseb nupule. Lõuendi suurus ei muutu. Kui süsteem palub vähendada liikumist, avaneb paneel ilma efektita.
6. **Otsing.** Paneeli ülaosas on otsinguväli. See näitab ainult plokke, kus otsitav tekst esineb, tõstab leitud kohad esile ja eristab tähti õ, ä, ö ja ü. Otsing ei võta üle rakenduse üldisi kiirklahve.

**Kaart.** Mustandi kirjutab Codex (failid, liidesed, skeemi versioon, testinimed). Visuaalne vastuvõtt: kasutaja kinnitab nupu, paneeli ja liikumise heledas ja tumedas teemas.

## V2 lühidalt · M4b, v0.12.0

Kolm sisukaarti ja vastuvõtt. Pingestatud õpe vajab tehniku seansikinnitust. Seda ei salvestata. Kinnitus aegub projekti taasavamisel, remondil ning ühenduse või rolli muutumisel. Tundmatu toite või võrgupinge piir kehtib ka siin.

Järjekord (kasutaja 2026-12-05): **toiteta komponendid → toide sees → toitega komponendid → diagnoos.** **„Jätka remonti“** (kasutaja 2026-12-05): projekti avamisel näeb tehnik fotol, mida viimati mõõtis, mida vahepeal parandas ja millised paarid vajavad uut mõõtmist (olemasolev „Mõõda uuesti“). See seob õppimise tema enda plaadi ajalooga ja on BB eripära. Diagnoos algab sümptomist ja sellest, mida tehnik on juba välistanud; viga ei pruugi olla plaadil (nt kaabel). Õpetaja õpetab kahtlema ühe küsimusega („Kas see väljund pidi mõõtmise hetkel juba sisse lülitatud olema?“) ja muutunud sümptomi korral küsib „Kas see juhtus ka enne viimast tööd?“. „Jätkan hiljem“ jätab alles uuritud koha ja lahtise küsimuse (mudelikaart vajadusel). „Jätkamiseks on vaja selle plaadiversiooni skeemi“ on aus ja lubatud tulemus. Toiteta komponenditunnid tulevad enne pingestamist: kaitsme läbivus, diood mõlemas suunas koos OL-iga (vastupidise polaarsusega rööpakontroll on „Täpsemaks“ rida). Toitega komponenditunnis kinnitab tehnik regulaatori IN, OUT, GND ja oodatava pinge andmelehe järgi. Enne passiivkatset või remonti tuleb uuesti kontrollida pingetust ja salvestatud energiat.

Diagnoositunnid kujundatakse oskustega `elaborative-interrogation-generator` ja `productive-failure-protocol` (kasutaja 2026-12-06). Diagnoos on lihtne ring: sümptom → mida ootad → mõõda → kas vastas ootusele? Jah: remont ja korduskatse (sama paar ja algne sümptom). Ei: oletus jääb logisse „ümber lükatud“ ja tehnik proovib järgmist. Uus näit üksi diagnoosi ei lõpeta. Rakendus ei ütle kunagi „vigane“ ega „remont õnnestus“, ainult näit ja võrdlus (O7). Rajapunkti mõõteankur, tüübitud jalafunktsioonid ja hüpoteesi seos tõendiga saavad vajadusel eraldi mudelikaardid.

**Foorumiuuringu lisandused (kasutaja 2026-12-05).** Kõik on „Täpsemaks“ read või mitteblokeerivad vihjed, mis loevad olemasolevaid võrke, rolle ja remondimärkeid; uut mudelit ei lisata.

- **Rööpa poolitamine.** Lühisekahtlusega mitme haruga rööpal: otsi jadamisi detail (pool, 0 Ω takisti, kaitse), millega võrgu pooleks jagada; ära jooda paralleelseid kondensaatoreid pimesi maha.
- **Regulaatori EN.** Regulaatori tunnis kinnitatakse IN, GND, OUT (toiteta lühise vastu) ja EN/lubamissignaal, enne kui regulaatorit kahtlustatakse.
- **Põhjus enne vahetust.** Kui tehnik märgib kaitsme või detaili läbipõlenuks: „Läbipõlenud detail on sageli tagajärg. Kontrolli koormuspoolset rööbast toiteta lühise vastu enne uue paigaldamist.“
- **Pingestatud töö.** Peene sammuga jala asemel pakub õpetaja samas võrgus suuremat punkti („Mõõda C14.1, sama võrk kui U2.7“). Enne esimest pingestatud mõõtmist meenutab musta sondi kinnitamist krokodillklambriga. Pärast remonti mõõdetakse kõigepealt toiteta naaberjalgade ja rööpa takistus (tinasild).

Ootenimekirjas pärast v2-te: tundmatu või põlenud SMD-detaili tuvastus jalgade rollide järgi (eraldi tund).

## V1 vastuvõtt

| Tingimus | Nõutav tõend |
|---|---|
| Õpetaja kirjutab ainult vahelejätud ja sõltuvus on ühesuunaline | M4-1 Undo, faili taasavamine, kirjutuskaitse ja üks keelatud impordi katse. |
| Paneelist jõuab õigesse tööriista ja tagasi | M4-2 kontroll tühja ja aktiivse valikuga ning M4-5 klaviatuuri läbimäng. |
| GND valib tehnik ja terve plaadiga saab edasi töötada võrgu kaupa | M4-3 kahe eraldi maa katse, üks sünteetiline E2E ja kasutaja GND → ühendus → rada katse. |
| Ohutusread säilitavad mõõtmise päritolu ja puudujäägid | M4-4 puhas reeglitabel ja viiepunktiline staatiline kontroll-loend. |
| Väljalaskekandidaat on kontrollitud | Igal kaardil `pnpm bb-review-card <ID> --plan`. Avaliku liidese muudatusel `pnpm api`. Rajal A kaardi testid ja `pnpm check`. Rajal B `pnpm bb-review-card <ID>` täisring koos E2E ja `cargo test`-iga. M4-5 lisab Tauri kooste, tegelikud tulemused ja tehniku vastuvõtuotsuse. |

**M4-5i järel (2026-12-11).** Raja ja ohutustõendi tund on õpiteelt väljas. Kasutaja katse märgib maaks valitud − jala, ühenduse põhjenduse, toiteraja ja koha, kus õpetaja peatus. M4-4 ohutusreegli tabelitest jääb domeenireegli tõendiks.

Kasutaja kinnitab plaani, tunnitekstid ja verstaposti. Seejärel kirjutab ehitaja kaardimustandid järjest (M4-1 esimesena), alus on `v0.10.0`.
