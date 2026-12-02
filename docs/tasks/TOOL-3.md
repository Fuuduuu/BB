# TOOL-3 · CI ei käivitu ainult dokumente muutva push'i peale

**Olek:** vastu võetud `456d808` · **Rada:** A · **Haru:** `astra/tool-3` · **Alus:** `origin/main` · **Plaan:** kasutaja otsus 2026-12-02 (tööprotsessi tõhustamine)

## Eesmärk

Kui push muudab ainult dokumente, ei käivitu täis-CI (Windows, testid ja installer, ~21 min). See ei katkesta enam jooksvat `main`-i CI-d. 2026-12-02 katkestasid dokumentide push'id viis `main`-i jooksu järjest, sh M3-1 liitmise jooksu. Koodi, testide, tööriistade ja genereeritud liidesekokkuvõtte `docs/api/` muutus käivitab CI nagu varem.

## Loe (ainult need)

- `.github/workflows/ci.yml:1-20`: käivitajad ja `concurrency`
- `tooling/file-length.test.ts`: olemasoleva tööriistatesti kuju

## Muuda

- Muuda: `.github/workflows/ci.yml` (ainult plokk `on.push`)
- Uus test: `tooling/ci-workflow.test.ts`

## Ära puutu

- Tööde (`jobs`) sisu, `concurrency`, `pull_request` käivitaja, sildi (`tags`) käivitaja ja õigused.
- Uut sõltuvust (YAML-i teeki) ei lisata; test loeb faili tekstina.

## Otsused ja liidesed

1. **Filter.** `on.push` saab `branches` ja `tags` kõrvale plokid täpselt selles järjekorras:

   ```yaml
   paths:
     - '**'
     - '!docs/**'
     - 'docs/api/**'
   ```

   Järjekord on oluline: hilisem muster kirjutab varasema üle. `docs/api/*.md` käivitab CI (seda kontrollib `api:check`). Muud `.md`-failid väljaspool `docs/` (juure `AGENTS.md`, tööriistade testiandmed) käivitavad CI nagu varem. GitHub ei rakenda `paths` filtrit sildi push'ile, seega väljalase toimib nagu varem.
2. **Liitmise commit** sisaldab koodi, nii et `main`-i CI käivitub igal liitmisel.

## Tõend

- TS:
  - `ci_skips_docs_only_pushes` (uus, `tooling/ci-workflow.test.ts`): faili `ci.yml` plokis `on.push` on otsuse 1 kolm `paths` mustrit täpselt selles järjekorras. `pull_request` ploki all ei ole `paths` filtrit. `tags: ['v*']` on alles.
- Käsud: tööpuus `pnpm check` → kõik läbivad; põhikaustast `pnpm bb-review-card TOOL-3 --plan --worktree <tööpuu>` → nimi leitud. Rada A: täisringi ja katvust ei tehta.
- Tegelik kontroll pärast liitmist (arhitekt): järgmine ainult dokumente muutev push `main`-i ei tekita uut CI jooksu (`gh run list --branch main --limit 3`).

## Valmis kui

- [x] Nimega test läbib, `pnpm check` on roheline.
- [x] Muudetud on ainult „Muuda“-loendi failid ja see kaart.
- [x] Üleandmises on otsuste kaart (otsus → `fail:rida`). Commit ja push harule tehti [reegli 11](README.md#reeglid) järgi.

## Üleandmine

- Otsus 1 → `.github/workflows/ci.yml:7`. Push hõlmab kõiki teid, jätab välja `docs/**` ja kaasab uuesti `docs/api/**`.
- Otsus 2 → `.github/workflows/ci.yml:5` ja `:8`. Koodi sisaldav liitmine kuulub kõigi harude push-filtri alla. Järgmise dokumentide push'i vaatlus `main`-il jääb arhitektile pärast liitmist.
- `tooling/ci-workflow.test.ts:12` kontrollib mustrite järjekorda, väljalaskesiltide mustrit ja pull request'i käivitajat. Alusel puudus `paths`-plokk (1 ebaõnnestus), pärast muudatust 1/1 läbis.
- `pnpm check` läbis, 264 testifaili ja 1842/1842 testi. Failipikkuse kontroll teatas kuuest olemasolevast pikast testifailist ning API kontroll kahest pikast kokkuvõttest.
- Põhikaustast `pnpm --dir <tööpuu> bb-review-card TOOL-3 --plan --worktree <tööpuu>` leidis 1/1 nõutud nime. Tööpuu versioon sisaldab kaarti.
- Muudetud failid on CI töövoog, uus töövootest ja see üleandmine. Sõnumi mustand on `output/commit-msg/TOOL-3.txt`.
- Parandus (2026-12-02). Päise olek järgib reeglit 8. Otsuse 2 katab ka testi kontroll `tooling/ci-workflow.test.ts:19`, mis hoiab push'i avatuna kõigile harudele, sealhulgas `main`-ile.

## Arhitekti ülevaatus (2026-12-02)

- **Diff.** Harus `astra/tool-3` (alus `60e321f`) on muudetud ainult `ci.yml` (neli rida plokis `on.push`), uus `tooling/ci-workflow.test.ts` ja see kaart. Tööd, `concurrency`, `pull_request` ja `tags` on samad.
- **Otsused 1–2.** `paths` on kaardi kolm mustrit õiges järjekorras. Test kontrollib mustreid, `branches: ['**']`, `tags: ['v*']` ja seda, et `pull_request` all filtrit pole.
- **Käsud.** Ehitaja `pnpm check` 1842/1842 ja `--plan` 1/1. Haru CI jooks 46967772950 roheline.
- **Jääb kontrollida:** järgmine ainult dokumente muutev push `main`-i ei tohi CI-d käivitada.

**Otsus: sobib.** Liidetud raja A alalise loaga ühe vastuvõtu commit'iga.
