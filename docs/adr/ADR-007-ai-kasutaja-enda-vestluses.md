# ADR-007: AI töötab kasutaja enda vestluses, äpp annab pildi ja võtab vastu ettepaneku

**Staatus:** Vastu võetud (kasutaja otsus 2026-12-13); [03 § 13](../03-arhitektuur.md#13-ai-liides-hilisem) ja [07 › M6](../07-teekaart.md) on selle järgi muudetud
**Kuupäev:** 2026-12-13
**Otsustaja:** kasutaja
**Täpsustab:** [ADR-003](ADR-003-frontend-backend.md) (AI osa: `AiPort`, hosti AI võtmed ja võrgupäringud jäävad ära; mootori ja hosti piir jääb samaks)
**Alus:** kasutaja ettepanek ja arhitekti hinnang 2026-12-13

## Kontekst

M6 senine plaan nägi ette, et äpp ühendub ise AI-teenusega:

- mootori port `AiPort`;
- võrgupäring ja API võti Rustis;
- nõusolek andmete saatmiseks;
- eraldi otsus teenusepakkuja ja hinna kohta.

See tähendab võrgukoodi ja võtmete hoidmist, pakkujate API-de jälgimist ning vastutust selle eest, mis andmed äpist välja lähevad. Kasutajal on tavaliselt juba oma AI (Claude, ChatGPT vms), mis loeb fotolt plaadi tähiseid ja korpuste märgistusi.

Kasutaja ettepanek: AI jääb kasutaja enda vestlusesse ja äpp annab sinna pildi ja teksti. Eraldi allalaaditav oskus (skill) õpetab AI-le meie äppi.

## Otsus

AI vestlus elab kasutaja oma AI äpis. PCB Kaardistaja ei ühendu ühegi AI-teenusega ega saada ise midagi välja.

1. **Kopeeri AI-le.** Käsk ja kiirklahv panevad lõikelauale praeguse vaate PNG-pildi koos koordinaatvõrguga (veerud tähtedega, read numbritega) ja lühikese teksti:
   - projekti märgis (projekti id ja `rev`);
   - komponentide loend (tähis, tüüp, väärtus, olek);
   - võrgu mõõdud.

   Kasutaja kleebib selle ise oma vestlusse. Käsk põhineb M4.2 PNG-ekspordil.

2. **Oskus (skill).** Oskus on üks tekst `SKILL.md` vormingus. See kirjeldab:
   - mis äpp see on;
   - kuidas kopeeritud pilti ja võrku lugeda;
   - ettepanekuploki vormingut koos näitega;
   - kohustuslikke reegleid: AI ei loo mõõtmisi, ei kuuluta plaati pingestamiseks ohutuks, ainult pakub ja ütleb ebakindluse välja.

   Claude ja Codex loevad seda oskusena; teistes AI-des läheb sama tekst projekti juhiseks. Oskuse versioon on äpi versioon ja väljalase lisab selle zip-failina.

3. **Kleebi AI ettepanek.** AI vastab kindla päisega plokiga (`pcbk-ettepanek v1`). Plokis on projekti märgis ja kandidaadid. Igal kandidaadil on võrgu ruut või punkt, tüüp ja põhjus, valikuliselt ka tähis ja korpuselt loetud märgistus. Mootor kontrollib plokki zod-skeemiga enne näitamist:
   - teise projekti plokk lükatakse tagasi; aegunud `rev`-iga plokk kontrollitakse uuesti ja kandidaadid, mis enam ei sobi, märgitakse;
   - vastu võetakse ainult uued komponendikandidaadid; mõõtmisi, ühendusi, väärtusi ega olekut „Tuvastatud“ ei võeta;
   - kandidaadid elavad ainult seansis (`SessionStore`), mitte dokumendis ([08](../08-benchbeepi-opetused.md): üks komponent on üks objekt);
   - iga kandidaadi kohta otsustab kasutaja eraldi:
     - **Jah** lisab komponendi ühe tagasivõetava sammuna olekuga „Tuvastamata“;
     - **Muu komponent** küsib enne lisamist tüübi;
     - **Pole komponenti** eemaldab kandidaadi dokumenti puutumata;
   - logis on märge „AI ettepanek, kinnitas kasutaja“.

4. **Ära jäävad:**
   - `AiPort` ja `NullAiPort`;
   - AI võtmed ja võrgupäringud Rustis;
   - nõusoleku dialoog;
   - moodulid `ai-assistant` ja `ai-report`.

   Küsimusi esitab kasutaja oma AI-le otse. Remondikokkuvõtte annab M4.2 remondiraport.

5. **Hiljem, eraldi otsusega:**
   - otseühendus MCP kaudu;
   - äpi oma tekstituvastus (Windowsi sisseehitatud OCR, tüüp tähise eesliitest);
   - AI ettepanekud ühendustele.

## Kaalutud variandid

- **A · Äpp ühendub ise AI-teenusega (senine M6).** Vajab võrgukoodi, võtmeid ja nõusolekut ning pakkuja ja hinna otsust. Vastutus väljaminevate andmete eest jääb äpile. Tagasi lükatud.
- **B · Vestluspaneel äpis kasutaja oma API võtmega.** Kasutaja valib pakkuja, aga andmed saadab ikkagi meie äpp ja vestluse kasutajaliides on meie hooldada. Tagasi lükatud.
- **C · Ainult vestlus.** Kõige vähem tööd, kuid markereid äpp ise ei paneks ja kasutaja kannaks iga vastuse käsitsi üle. Jääb lihtsaimaks kasutusviisiks ka pärast M6-t.
- **D · Otseühendus (MCP).** Kõige mugavam, kuid vajab kohalikku serverit, ligipääsu kontrolli ja iga kliendi testimist. Hiljem.
- **E · Äpi oma OCR.** Töötab ilma internetita, kuid tähis on komponendi kõrval, väike ja sageli puudub. Hiljem lisana.

## Tagajärjed

- **Lihtsamaks:** M6 kahaneb kolmeks kaardiks (Kopeeri AI-le, oskus, kleebi ettepanek). Võrgukoodi, võtmehoidlat, nõusolekut ega pakkujapõhist testimist pole. M6 eeltingimus on ainult M4 vastuvõtt.
- **Vastutus väheneb:** äpp ei saada andmeid välja, ei hoia võtmeid ega müü AI-d. Mida kasutaja oma AI-le annab, otsustab ta ise oma lepingu alusel.
- **Meile jääb:**
  - oskuse tekst: reeglid peavad olema selles ja seda proovitakse päris fotodega;
  - kleepimise kontroll, mis lükkab tagasi kõik peale komponendikandidaatide.

  Kasutaja võib vale ettepaneku ikkagi äpi süüks pidada. Seepärast kinnitatakse iga kandidaat eraldi ja logi näitab allikat.
- **Raskemaks:** ploki vorming on avalik leping AI-dega. Selle muutmine vajab uut versiooni (`v2`) ja vana ploki korral selget teadet.
- **Põhimõtted jäävad:** AI pakub, inimene otsustab; äpp töötab täielikult ilma AI ja internetita ([01](../01-pohimotted.md)).
