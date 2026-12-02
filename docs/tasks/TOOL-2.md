# TOOL-2 · Kaardi liitmine kahe käsuga (`pnpm bb-merge`)

**Olek:** vastu võetud `ab7e72d` · **Rada:** A · **Haru:** `astra/tool-2` · **Alus:** `origin/main` · **Plaan:** kasutaja otsus 2026-12-02 (tööprotsessi tõhustamine), [ARHITEKT §6](../ARHITEKT.md#6-commit-liitmine-väljalase)

## Eesmärk

Arhitekt võtab kaardi vastu kahe käsuga. Praegu teeb ta seda ~12 eraldi Git- ja `gh`-käsuga. `pnpm bb-merge <ID>` kontrollib haru ja alustab liitmist. Arhitekt kirjutab seejärel ülevaatuse kaardile ja STATUS-e rea. `pnpm bb-merge <ID> --finish` kontrollib tulemuse, teeb liitmise commit'i ja push'i `main`-i. Kontrollid on samad, mida arhitekt seni käsitsi tegi.

## Loe (ainult need)

- `docs/ARHITEKT.md#6-commit-liitmine-väljalase`
- `docs/tasks/README.md#reeglid`: reegel 11 (ehitaja commit harule)
- `tooling/review-card/card.mjs:45-60`: `parseCard`, kaardi päise lugemine
- `tooling/review-card/runner.mjs:145-166`: `runStep`, käsu käivitamise muster

## Muuda

- Loo: `tooling/merge/merge.mjs` (puhtad funktsioonid), `tooling/merge/run.mjs` (käsurida, Git ja `gh`), `tooling/merge/merge.test.ts`
- Muuda: juure `package.json`, skript `"bb-merge": "node tooling/merge/run.mjs"`

## Ära puutu

- `tooling/review-card/` (ainult impordi `parseCard`, kui see sobib), CI, rakenduse kood.
- Skript ei tee kunagi `reset`, `stash`, `clean`, `checkout --` ega jõuga push'i (`--force`).

## Otsused ja liidesed

1. **Käivitus** arhitekti tööpuus, kaardi fail on `docs/tasks/<ID>.md`. Kaardi päisest loetakse `Haru` (koodimärkide vahel) ja `Rada`. Puuduv haru → viga `Kaardi päises pole haru.`
2. **`pnpm bb-merge <ID>`** teeb järjest ja peatub esimese vea juures (väljumiskood 1, üks eestikeelne rida põhjusega):
   1. `git fetch -q origin`. Tööpuu on puhas (`git status --porcelain` tühi) ja `HEAD` võrdub `origin/main`-iga. Muidu `Tööpuu pole puhas või pole origin/main peal.`
   2. **Rada B** nõuab lippu `--approved` (kasutaja luba sellele liitmisele). Muidu `Rada B liitmine vajab kasutaja luba (--approved).`
   3. **Haru CI:** `gh run list --branch <haru> --json databaseId,headSha,status,conclusion`. Jooks, mille `headSha` võrdub `origin/<haru>` tipuga. Puudub → `Haru tipul pole CI jooksu.` Lõpetamata ja lipp `--wait` → `gh run watch <id> --exit-status`. Lõpetamata ilma liputa → `CI jookseb veel.` Tulemus pole `success` → `Haru CI: <conclusion>.`
   4. **Failid:** `git diff --name-only origin/main...origin/<haru>` võrreldakse kaardi „Muuda“-jaotise koodimärkide vahel olevate teedega (sisaldavad `/` või `.`; `/`-iga lõppev tee on kaust). Lisaks on alati lubatud `docs/tasks/<ID>.md` ja `docs/api/**`. Loendist väljas olevad failid trükitakse. Ilma liputa `--accept-extra` lõpeb käsk koodiga 1.
   5. `git merge-tree --write-tree origin/main origin/<haru>`. Konflikt → `Liitmiskonflikt: <failid>.`
   6. `git merge --no-ff --no-commit origin/<haru>`. Trükib haru tipu lühihashi ja järgmise sammu: `Lisa kaardile ülevaatus ja päis "vastu võetud <hash>", uuenda STATUS, siis pnpm bb-merge <ID> --finish.`
3. **`pnpm bb-merge <ID> --finish`** käib pooleli liitmise peal (`MERGE_HEAD` olemas, muidu `Liitmine pole pooleli.`):
   1. Kaardi päises on `vastu võetud` ja haru tipu lühihash (vähemalt 7 märki). Kaardis on jaotis `## Arhitekti ülevaatus`. `docs/STATUS.md` on muudetud.
   2. `pnpm exec prettier --check` muudetud `docs/**/*.md` failidel läbib.
   3. Lisab nimeliselt kaardi ja STATUS-e. Kontrollib, et `git diff --cached --name-only` väljaspool `docs/` võrdub `git diff --name-only origin/main...origin/<haru>` väljaspool `docs/`.
   4. Commit: `git -c user.name="Fuuduuu" -c user.email="elarvaltri@gmail.com" commit -m "Merge branch '<haru>': <ID> <kaardi pealkiri pärast ·>"`. Iga `--trailer "<rida>"` lisatakse sõnumi lõppu eraldi reale.
   5. `git diff --stat origin/<haru> HEAD -- . ':(exclude)docs'` on tühi. Muidu `Liidetud kood erineb harust.` (commit jääb alles, push'i ei tehta).
   6. `git push origin HEAD:main`, välja arvatud lipuga `--no-push`. Trükib liitmise commit'i lühihashi.
4. **Testitavus:** `merge.mjs` ekspordib puhtad funktsioonid `readCardHeader(markdown)` → `{ branch, lane, accepted }`, `allowedPaths(markdown, id)` → `string[]`, `extraFiles(changed, allowed)` → `string[]`, `pickBranchRun(runs, tipSha)` → `{ verdict: 'success' | 'running' | 'missing' | 'failed', run }`, `finishProblems({ card, statusChanged, tipShort })` → `string[]`. `run.mjs` kasutab neid ja käivitab Git-i ning `gh`-i. Ühiktestid ei käivita Git-i ega võrku.

## Skeem

```mermaid
flowchart LR
  A["pnpm bb-merge ID"] --> B{"puhas, origin/main,<br/>rada, CI roheline,<br/>failid, konfliktita"}
  B -- ei --> X["üks rida põhjusega, kood 1"]
  B -- jah --> C["merge --no-ff --no-commit"]
  C --> D["arhitekt: ülevaatus, päis, STATUS"]
  D --> E["pnpm bb-merge ID --finish"]
  E --> F{"päis, prettier,<br/>kood = haru"}
  F -- jah --> G["commit + push main"]
```

## Tõend

- TS (kõik `tooling/merge/merge.test.ts`, uued):
  - `card_header_gives_branch_lane_and_acceptance`: M3-4 kujuga päisest tuleb `codex/m3-4`, `A`, `accepted: null`. Päisest `vastu võetud \`5003473\`` tuleb `accepted: '5003473'`. Haruta päis annab `branch: null`.
  - `changed_files_outside_muuda_list_are_reported`: „Muuda“-loendi failid, kaust (`…/ui/`) ning `docs/tasks/<ID>.md` ja `docs/api/x.md` on lubatud. Kolmas fail väljaspool loendit tuleb `extraFiles` tulemusse.
  - `branch_run_must_be_green_on_tip`: tipu SHA-ga õnnestunud jooks annab `success`. Jooksev jooks annab `running`. Vana SHA jooks annab `missing`. `failure` või `cancelled` annab `failed`.
  - `finish_requires_review_header_and_status`: puuduv `vastu võetud`, vale hash, puuduv `## Arhitekti ülevaatus` ja muutmata STATUS annavad igaüks oma probleemi rea. Korras sisend annab tühja loendi.
- Käsud: tööpuus `pnpm check` → kõik läbivad; põhikaustast `pnpm bb-review-card TOOL-2 --plan --worktree <tööpuu>` → kõik neli nime leitud. Rada A: täisringi ja katvust ei tehta.
- Tegelik kontroll (arhitekt): järgmise kaardi vastuvõtt tehakse selle käsuga ja tulemus märgitakse kaardi ülevaatusse.

## Valmis kui

- [x] Neli nimega testi läbivad, `pnpm check` on roheline.
- [x] Muudetud on ainult „Muuda“-loendi failid ja see kaart.
- [x] Üleandmises on otsuste kaart (otsus → `fail:rida`). Commit ja push harule tehti [reegli 11](README.md#reeglid) järgi.

## Üleandmine

- Alus oli `origin/main` commit `42054d3`. Otsus 1 → `tooling/merge/merge.mjs:2` loeb päise ja `package.json:11` registreerib käsu.
- Otsus 2 → `tooling/merge/run.mjs:71`. Enne liitmist kontrollitakse tööpuud, luba, haru tipu CI-d, faililoendit ja konflikte. Liitmiseks kasutatakse kontrollitud commit'i.
- Otsus 3 → `tooling/merge/run.mjs:119`. Lõpetamine seob pooleli liitmise kaardi haru tipuga, kontrollib ülevaatust, STATUS-t, vormingut ning koodi. Valik `--no-push` jätab liitmise kohalikuks.
- Otsus 4 → `tooling/merge/merge.mjs:2`, `:14`, `:26`, `:38`, `:46`. Puhtaid kontrolle katavad neli ühiktesti alates `tooling/merge/merge.test.ts:17`.
- Alusel ebaõnnestusid kõik neli uut testi puuduva mooduli tõttu. Pärast teostust läbisid 4/4 ning `pnpm check` läbis 264 testifaili ja 1846/1846 testi. Pikkusehoiatusi oli kuues varasemas testifailis ja kahes API kokkuvõttes.
- Põhikaustast `pnpm --dir <tööpuu> bb-review-card TOOL-2 --plan --worktree <tööpuu>` leidis 4/4 nime. Kaart ja kontrollija tulid tööpuust.
- Sünteetiline Git-repo, kohalik paljas `origin`, päris Prettier ja `gh` testiasendus. Puuduv B-luba, puuduv või ebaõnnestunud CI, ootel CI ilma `--wait`-ita, loendiväline fail ja liitmiskonflikt peatasid toimingu. `--accept-extra` lubas nimetatud lisafaili.
- Seadistamata Git-identiteediga läbisid algus ja `--finish --no-push`. Puuduv ülevaatus ja vigane Markdown peatasid lõpetamise. Korras juhul oli commit'il kaks vanemat, ette nähtud autor, mõlemad sõnumilisad ja haruga identne kood. Kohalik `origin/main` jäi alusele.
- Muudatused on „Muuda“-loendi neli faili ja see üleandmine. Sõnumi mustand on `output/commit-msg/TOOL-2.txt`. Esimese päris kaardi vastuvõtt jääb arhitektile.

Parandus (2026-12-02)

- Otsuse 3.5 parandatud kontroll võrdleb haru faile ühise eellase järgi. Ainult harus muudetud faili sisu peab vastama haru tipule. Ülejäänud kood peab vastama esimesele vanemale, välja arvatud mõlemas muudetud failid, mille kohta trükitakse hoiatus (`tooling/merge/run.mjs:151`, `tooling/merge/merge.mjs:62`).
- Enne commit'i arvestab faililoendi kontroll, et mõlemas harus ühtemoodi muudetud või kustutatud fail võib juba `main`-is olla (`tooling/merge/run.mjs:143`). Ülevaatuse pealkiri võib sisaldada kuupäeva (`tooling/merge/merge.mjs:54`). Uued juhud on olemasolevas testis `finish_requires_review_header_and_status`.
- Alusel `b5bdc6a` põhjustas ainult `main`-is muudetud `src/main-only.js` vale liitmisvea. Parandatud käsuga läbis sünteetiline algus ja `--finish --no-push` kuupäevaga ülevaatusega. Haru uus fail ja kustutus säilisid ning kolm mõlemas harus muudetud faili andsid hoiatuse.
- Vigase harufaili sisuga sünteetilises katses andis `--finish` koodi 1 ja teate „Liidetud kood erineb harust.“ Kohalik liitmiscommit jäi alles ning kaugema hoidla `main` jäi endisele tipule.
- `pnpm check` läbis (264 testifaili, 1846/1846 testi). `bb-review-card TOOL-2 --plan` leidis 4/4 nime.

## Arhitekti ülevaatus (2026-12-02)

- **Diff.** Harus `astra/tool-2` (alus `42054d3`) on muudetud ainult „Muuda“-loendi failid: `tooling/merge/merge.mjs`, `run.mjs`, `merge.test.ts`, `package.json` ja see kaart. Rakenduse koodi ega CI-d pole puudutatud.
- **Otsused 1–4.** Liidetakse kontrollitud tipu commit, mitte nihkuv viide. Failide võrdlus käib kolme punkti diffiga. Rada B nõuab `--approved`. `--finish` seob liitmise kaardi haru tipuga.
- **Esimene ring: vajab parandust** (kaardi sõnastuse viga). (1) Koodi lõppkontroll `diff tip HEAD` andis vale tõrke, kui `main` oli pärast haru loomist edasi liikunud. (2) Pealkirja kontroll ei lubanud kuupäeva.
- **Parandus `ab7e72d`.** `mergeCodeProblems` võrdleb faile haru tipuga ainult siis, kui `main` neid ei muutnud. Mõlemal pool muudetud failid annavad hoiatuse. Liitmise commit ei tohi muuta muid faile. Pealkirjas on kuupäev lubatud. Testid katavad kõiki nelja juhtu.
- **Käsud.** Ehitaja `pnpm check` 1846/1846 ja `--plan` 4/4. Haru CI `ab7e72d` peal roheline.
- **Tegelik kasutus.** See vastuvõtt lõpetati käsuga `node tooling/merge/run.mjs TOOL-2 --finish`. Algussammu kontrollid tegin käsitsi, sest käsk polnud veel `main`-is.

**Otsus: sobib.** Liidetud raja A alalise loaga.
