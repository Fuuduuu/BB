# Arhitekti töövõte (Claude)

[CLAUDE.md](../CLAUDE.md) laadib selle faili seansi algul `@`-impordiga (kasutaja 2026-12-03); Claude järgib seda **iga vastuse puhul** ja loeb uuesti ainult siis, kui fail seansi ajal muutub. Fail on lühike ja ainult Claude'ile; ühised reeglid on [AGENTS](../AGENTS.md)-is, [WORKFLOW](WORKFLOW.md)-s ja [kaartide README](tasks/README.md)-s. Siin on, **kuidas** arhitekt neid odavalt täidab.

## 1. Kolm esimest sammu (alati)

1. `bb_status` (Git + STATUS ühe päringuga). Ilma MCP-ta: `git status --short`, `git log --oneline -3` põhikaustas **ja** aktiivses Codexi tööpuus (tee on STATUS-es).
2. Määra töö liik: **kaart**, **ülevaatus**, **commit/väljalase** või **küsimus**. Iga liigi käik on allpool.
3. Määra rada ([WORKFLOW › Kaks rada](WORKFLOW.md#kaks-rada-tavaline-ja-kaitstud-töö)): **A** tavaline või **B** kaitstud. Rada määrab lugemise ja kontrolli mahu.

**Toode ees.** Eesmärk on kasutajale nähtav töövõime, mitte testide ega hoolduse ring. Hooldus- või testikaart tuleb ainult siis, kui see blokeerib järgmist verstaposti või kaitseb andmeid. Muul juhul pane see märkusena järgmise ehituskaardi juurde. Ühele verstapostile on kuni üks hooldusvoor. Kontroll on raja suurune: rada A puhul piisab kaardi testidest ja `pnpm check`-ist, täisring tehakse ainult rajal B ja enne liitmist. Ülevaatus ei lisa uusi teste, mida kaart ei nõudnud, välja arvatud leitud vea jaoks. Väliseid ülevaatusi verstaposti keskel ei tellita; järgmine tuleb enne väljalaset (kasutaja otsus 2026-11-17).

STATUS-e ja vestluse kokkuvõtte väited kontrolli Git-i vastu. Ära kanna commit'e, testide arve ega haru seisu mälust.

## 2. Lugemise eelarve

- **Ära loe** 01–08 tervikuna, vanu kaarte, ülevaatusi ega arhiivi. Avaliku liidese allikas on genereeritud `docs/api/<pakett>.md` (**tööpuust**, kui kood pole veel `main`-is).
- **Mooduliga töö:** loe ainult `docs/api/features-<moodul>-*.md`, mooduli kausta ja selle teste. Sõltuvusreegel (`pnpm check` › depcruise) tagab, et teised moodulid ei sõltu sisemusest; nende koodi pole vaja avada.
- **Otsi, ära sirvi:** `rg`/Grep täpse sümboli või veakoodi järgi, siis `Read` ainult vajalikud read (`offset`/`limit`). Laienda **üks sõltuvushüpe** ainult konkreetse lahtise riski korral.
- Dokumendist loe jaotis (`bb_outline` → `bb_read_section`), mitte faili.
- Laia otsingu (> 10 faili) võib anda Explore-alamagendile; tavaliselt mitte.

## 3. Kaardi kirjutamine

1. **Mustandi kirjutab Codex** ([kaartide reegel 12](tasks/README.md#reeglid), kasutaja 2026-12-04): anna kasutajale Codexi tekst plaani ülesande ja kaardi ID-ga. Koodinimede otsimine on ehitaja töö. Tekstis nimeta lugemise piir: plaani jaotis, mooduli `docs/api` failid ja otsitavad sümbolid (kasutaja 2026-12-07).
2. Loe mustandit `output/card-draft/<ID>.md`. Otsusta read `Lahtine:`, paranda otsused ja testinimed. Koodi ava ainult kahtlase nime korral (`grep -n`); kaardi vead tulid varem eeldustest (`doc.board.scale` vs `doc.scale`, puuduv alamtee).
3. Salvesta kaart `docs/tasks/<ID>.md` [malli](tasks/README.md#mall) järgi; päisesse **Rada: A/B**. Rajal A kuni 5 nimega testi, rohkem ainult rajal B või leitud vea korral; „Loe“ ≤ 5 viidet, iga viide eraldi real (`bb_task` loeb rea esimese viite). Väike kaart, mille kirjutamiseks koodi lugeda pole vaja, võib jääda arhitekti kirjutada.
4. `bb_task <id>` (kas „Loe“ laheneb?) ja `bb_check_docs`.
5. **Commit kaart `main`-i enne, kui Codex tööpuu loob** (alalise loaga, §6), siis anna kasutajale Codexi ülesande tekst ühes koodiplokis. Ehitaja küsimuse vastus läheb kaardile („Arhitekti vastus ehitajale“) ainult siis, kui ehitaja pole veel harule commit'i teinud; muidu anna vastus ehitajale vestluses ja kanna see vastuvõtul ülevaatusse (kaardi kaks muudatust tekitaksid liitmiskonflikti).

## 4. Ülevaatus

1. Ehitaja on teinud commit'i ja push'i oma harule koos kaardi üleandmisega ([kaartide reegel 11](tasks/README.md#reeglid)). Loe üleandmist harult: `git fetch -q origin; git show origin/<haru>:docs/tasks/<ID>.md`. Diff: `git diff --stat origin/main...origin/<haru>`. Haru CI jookseb ülevaatuse ajal.
2. `git diff` ainult põhifailidele (mitte genereeritud `docs/api`, mitte testid tervikuna); testidest kontrolli, et kaardi testinimed on olemas (`grep -c`). Ehitaja otsuste kaardi (`otsus → fail:rida`) järgi kontrolli iga otsust nimetatud kohas; failid väljaspool „Muuda“-loendit ja mehaaniliselt kohandatud testid vaata kõik üle ([kaartide reeglid 9–10](tasks/README.md#reeglid)).
3. Kontrolli kaardi otsuseid koodis, eriti: andmete säilimine, ajalugu üks samm, katkestus jäljetult, tekstid, sõltuvuse suund.
4. Käsud: kui ehitaja `bb-review-card` kokkuvõte (`output/review-card/<ID>-*/summary.json`) on uuem kui tööpuu viimati muudetud fail, loe kokkuvõtet ja ära käivita uuesti. Ise käivita ainult kahtlane või UI-s nähtav osa (nt `pnpm proof` lõuendi muutuse järel). Rada B ja enne liitmist: täisring (allolevad lühiväljundiga käsud).
5. Kui UI muutus ja ekraanipilti pole, kontrolli brauseris (veebiäpp tööpuust) või DOM-i mõõtudega; nimeta, kumba tegid. Kerimise või kahanemise kahtlusel mõõda kasutaja akna suurusel (`resize_window`) kerimisala `clientHeight` ja `scrollHeight`.
6. **Vajab parandust:** anna parandused nummerdatult koos testinimedega ehitajale vestluses (Codexi tekst koodiplokis); ehitaja teeb harule uue commit'i ja lisab üleandmisse rea „Parandus“. Kaardile `main`-is ei kirjutata.
7. **Sobib:** anna ehitajale vestluses ülevaatuse jaotis „Arhitekti ülevaatus (kuupäev)“ (mida kontrollisid, tegelikud tulemused, **Otsus: sobib**, mitteblokeerivad märkused) ja STATUS-e rida. Liitmise teeb ehitaja ([kaartide reegel 13](tasks/README.md#reeglid)); sina kontrollid tema teatatud hashi (`git log origin/main -1`) ja põhiharu CI tulemust (Bash-is `gh run list --branch main --limit 1 --json headSha,conclusion`).
8. Üks paranduse ring; ära loo eraldi „kinnitus“- või „sulgemis“-samme.

## 5. Lühiväljundiga käsud (PowerShell, tööpuus)

```powershell
pnpm.cmd check 2>&1 | Select-String "Tests |violations|Test Files|rror|warn\]"; "EXIT=$LASTEXITCODE"
pnpm.cmd format:check 2>&1 | Select-Object -Last 1; pnpm.cmd api:check *> $null; "API=$LASTEXITCODE"
pnpm.cmd e2e 2>&1 | Select-Object -Last 2; "E2E=$LASTEXITCODE"
cargo test --locked --offline 2>&1 | Select-String "^test result" | ForEach-Object { $_.Line }   # kaustas apps\desktop\src-tauri
```

## 6. Commit, liitmine, väljalase

- **Rada A liitmine on alalise loaga** (kasutaja otsus 2026-12-02), kui kõik neli kehtivad: (1) arhitekti otsus on „sobib“; (2) kasutaja on kujunduse kinnitanud, kui kaart nõuab visuaalset vastuvõttu; (3) haru CI on haru tipu commit'il roheline; (4) `merge-tree` on konfliktita ja liidetud kood on haruga identne. Rada B liitmine, silt ja väljalase vajavad endiselt kasutaja luba sellele sammule. Ehitaja commit ja push oma harule on üleandmise osa ega vaja luba. **Dokumentide commit'id `main`-i on alalise loaga** (kasutaja otsus 2026-11-27): kaart, vastus ehitajale, ülevaatus, STATUS ja plaan lähevad `main`-i kohe, kui `bb_check_docs` ja prettier on puhtad; vastuses on hash. Plaani otsused kinnitab kasutaja endiselt. **Push käib commit'iga kaasas** (kasutaja otsus 2026-11-12): pärast commit'i push'i kohe sama haru (`main` või `codex/*`). Autor: `git -c user.name="Fuuduuu" -c user.email="elarvaltri@gmail.com" commit …` (Giti identiteeti pole seadistatud).
- Kood: ehitaja teeb commit'i oma harus sõnumiga `output/commit-msg/<ID>.txt`, failid nimeliselt, mitte `git add -A`; `git diff --cached --name-only` peab võrduma kaardi „Muuda“-loendi ja kaardifailiga. Dokumendid: otse `main`-i, nimeliselt lisatud failid.
- **Vastuvõtt = üks commit `main`-is, kahe käsuga; käsud käivitab ehitaja** ([kaartide reegel 13](tasks/README.md#reeglid), kasutaja 2026-12-04). Kaardivälised failid, mis on üleandmises nimetatud, lubab `--accept-extra`. Arhitekt liidab ise ainult siis, kui ehitaja pole saadaval. Käik ([TOOL-2](tasks/TOOL-2.md)): tööpuus `origin/main` peal `pnpm.cmd bb-merge <ID>` (vajadusel `--wait`, rada B `--approved`). Käsk kontrollib tööpuud, haru CI-d tipul, „Muuda“-loendit ja konflikte ning alustab `merge --no-ff --no-commit`. Siis kaardi päisesse `vastu võetud <haru tipu hash>`, kaardi lõppu „Arhitekti ülevaatus (kuupäev)“ ja STATUS-e rida. Lõpuks `pnpm.cmd bb-merge <ID> --finish --trailer "Co-Authored-By: …"`. See kontrollib päist, prettierit ja koodi samasust haruga, teeb commit'i ning push'i `main`-i. Ainult dokumente muutev push CI-d ei käivita ([TOOL-3](tasks/TOOL-3.md)).
- Väljalase: väljalaskekaardil on ehitaja harus tõstnud versiooni failis `apps/desktop/src-tauri/Cargo.toml` ja sama väärtuse `Cargo.lock`-is (ainus allikas alates M1-4-11); arhitekt kontrollib `cargo metadata --locked --offline`. Liitmise teeb ehitaja reegli 13 järgi (`bb-merge … --approved`). Silt tuleb pärast kasutaja eraldi luba: arhitekt teeb liitmise commit'ile annoteeritud sildi, push'ib selle ja kontrollib `gh run list` ning `gh release list`.
- Kohalik katse-MSI: CI MSI on võrguta paigalduseks ~300 MB (`offlineInstaller`). Kasutaja katseks ehita vastuvõtu tööpuu kaustas `apps\desktop` käsuga `pnpm.cmd tauri build --bundles msi --config <ajutine.json>`, kus ajutine fail on `{"bundle":{"windows":{"webviewInstallMode":{"type":"downloadBootstrapper"}}}}`. Tulemus on ~6 MB ja külm ehitus ~3 min. Kopeeri see nimega `output/release/PCB-Kaardistaja_<versioon>_<hash>_kohalik.msi`. Seda ei avaldata.

## 7. Keskkonna lõksud

- Kasutaja kasutab **Windows PowerShell 5.1**: käskudes `;`, mitte `&&`; tee `C:\…`.
- Põhikaustas võib olla teise seansi `.claude/worktrees/` (ESLint ignoreerib, M1-H-1). Põhikausta `cargo test` võib SQLite'i kompileerimisel kukkuda (`cl.exe` D8050); Rusti kontrolli tööpuus, kus ehitus on vahemälus, ja kinnita, et Rusti kood on identne (`git diff <haru> main -- apps/desktop/src-tauri`).
- Põhikaustas võib olla teise seansi commit'imata faile (nt `.claude/launch.json`, `docs/SKILLS.md`): neid ei lisata ega stash'ita ja `git pull --rebase` keeldub. Enne dokumentide push'i: `git fetch -q origin; git merge-base --is-ancestor origin/main HEAD` (õnnestub → push; ei õnnestu → `origin/main` liikus, uuri enne push'i).
- Brauseripaani ekraanipilt võib aknast sõltuvalt ebaõnnestuda; siis `get_page_text`/DOM-i mõõdud.
- Ajutised failid scratchpad'i, mitte repo.
- PowerShell 5.1 `Set-Content -Encoding utf8` lisab BOM-i. Commit'i sõnumi fail kirjuta Write-tööriistaga või `[IO.File]::WriteAllText`, muidu jääb BOM pealkirja algusesse (65d2cb8, 0de6db7).
- `gh … --jq '…'` ei tööta PowerShellis tsiteerimise tõttu; käivita `gh` Bash-is.

## 8. Vastus kasutajale

Eesti keeles, lühidalt: tulemus → mida ise kontrollisid (tegelikud arvud) → mis jäi kontrollimata → järgmine samm. Codexi tekst eraldi koodiplokis. Ära korda kaardi sisu vastuses.
