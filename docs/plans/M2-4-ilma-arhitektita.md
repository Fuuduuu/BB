# M2.4 · Töö ilma arhitektita: Codex ehitab, Astra kontrollib

**Olek:** kehtib ajutiselt alates 2026-11-29, kuni Claude'i (arhitekti) kasutusmaht taastub (kasutaja: „astra kontrolliks“). Kaardid [M2-4-5](../tasks/M2-4-5.md), [M2-4-5b](../tasks/M2-4-5b.md), [M2-4-6](../tasks/M2-4-6.md), [M2-4-7](../tasks/M2-4-7.md) ja [M2-4-8](../tasks/M2-4-8.md) on ette kirjutatud.

**Ülimuslikkus:** punktides, mida see töökord nimetab (commit ja push, testiootused, ebaselge koha lahendamine, peatumine, ülevaatus, STATUS), kehtib see [AGENTS](../../AGENTS.md)-i, [WORKFLOW](../WORKFLOW.md), [ARHITEKT](../ARHITEKT.md)-i ja [kaartide reeglite](../tasks/README.md#reeglid) ees. Muus kehtivad üldreeglid.

## Järjekord

M2-4-5 → M2-4-5b → M2-4-6 → M2-4-7 → M2-4-8. Uus kaart algab alles siis, kui eelmise commit on harul `codex/m2-4`.

```mermaid
flowchart LR
  B["Codex ehitab kaardi"] --> R["Astra kontrollib"]
  R -- vajab parandust --> B
  R -- sobib --> C["Codex commit + push"]
  C --> N["järgmine kaart"]
```

## Arhitekti korraldus: CI roheliseks (2026-11-29, kasutaja nõusolek)

CI on punane alates `v0.8.0` sildist: `synthetic_board_is_deterministic_for_seed` (`apps/desktop/src/perf/synthetic-board.test.ts`) ületab CI katvuskäigus Vitesti 5 s vaikepiiri (6,3–8,9 s). Järgmised CI sammud ning installer ja Release jäävad käimata.

1. **Millal:** kohe pärast M2-4-5b commit'i, enne M2-4-6 alustamist.
2. **Muudatus:** anna ainult sellele testile ajapiir `30_000` (`test(nimi, fn, 30_000)`). Testi sisu, katseandmeid, teisi teste ja Vitesti üldseadistust ära muuda. See on ühekordne erand reegli 4 ajapiiri keelust.
3. **Kontroll:** `pnpm check` ja `pnpm coverage` läbivad. Astra vaatab diffi üle; pärast otsust „sobib“ eraldi commit `test: allow slow CI coverage run for synthetic board determinism` ja push.
4. **CI tulemus:** oota jooksu lõpuni (`gh run list --branch codex/m2-4`, `gh run watch`). Kui mõni seni käimata samm (vorming, E2E, `cargo fmt`, `cargo test`, clippy) kukub, ära paranda omal käel: kirjuta samm ja veateade STATUS-esse ning teata kasutajale.
5. **Edaspidi:** pärast iga push'i vaata CI tulemust enne järgmise kaardi alustamist; punase korral toimi nagu punktis 4. Kui `gh` pole saadaval, ütle seda kasutajale.

## Codexi reeglid (lisaks kaardile ja [kaartide reeglitele](../tasks/README.md#reeglid))

1. **Commit.** Pärast Astra otsust „sobib“ teeb Codex commit'i harule `codex/m2-4` ja push'ib. Sõnum on mustand `output/commit-msg/<ID>.txt` ja lisandub rida `Card <ID>.`. Autor on sama mis haru eelmisel commit'il (`git log -1 --format="%an <%ae>"`). **Ei liideta, ei sildistata, `main`-i ei commit'ita.**
2. **Testiootused.** Olemasoleva testi ootust või katseandmeid tohib muuta ainult siis, kui kaardi otsus kirjeldab seda uut käitumist sõnaselgelt. Üleandmisse kirjuta enne ja pärast väärtus ning otsuse number. Muul juhul paranda kood. Mehaaniline kohandus käib endiselt [kaartide reegli 9](../tasks/README.md#reeglid) järgi.
3. **Ebaselge koht või kaardi vastuolu koodiga.** Vali lahendus, mis säilitab senise käitumise ja andmed. Kirjuta üleandmisse lõik „Arhitekti vaatamiseks“ ja jätka.
4. **Peatu ja ära jätka**, kui tekib üks neist. Kirjuta üleandmisse, mida oleks vaja muuta ja miks, ning teata kasutajale.
   - andmekao või failivormingu muutmise vajadus;
   - uus sõltuvus;
   - täisring ei lähe kahe parandusringiga roheliseks;
   - turvaküsimus;
   - **avalik liides:** on vaja muudatust, mida kaart ei nimeta, mooduli `contract.ts`-is, `packages/contracts`-is, `packages/adapters/src/bindings`-is, `packages/ui/src/shell-state.ts` kaudu eksporditud liideses või `packages/domain/src/model`-is. Uus abifunktsiooni eksport `domain/rules`-is ei peata; see läheb „Arhitekti vaatamiseks“;
   - **testikaitse:** olemasolev test läheks roheliseks ainult reegliga 2 keelatud muudatuse abil. Olemasoleva testi kustutamine või vahelejätmine (`skip`, `todo`, `fixme`, `#[ignore]`) ning tolerantsi, ajapiiri või jõudluspiiri lõdvendamine on alati keelatud.
5. **Andmed.** Ainult sünteetilised projektid ja fotod.
6. **Kasutaja kinnitused.** Visuaalseid kinnitusi ei oodata. Ekraanipildid jäävad kaustadesse ja kasutaja vaatab need hiljem.
7. **STATUS.** Pärast iga commit'i uuendab Codex STATUS-es kaardi rea (põhikaustas, commit'imata).

## Astra ülevaatus (iga kaardi järel)

Astra ei muuda koodi. Kontrollib arhitekti korra ([ARHITEKT §4](../ARHITEKT.md)) järgi:
1. Loeb kaardi ja üleandmise põhikaustas ning `git status` tööpuus. Võõraid faile ei tohi olla.
2. Kontrollib, et `bb-review-card` kokkuvõte on uuem kui tööpuu viimane muudatus ning `ok: true` ja `missing: []`. Vana kokkuvõtte korral käivitab selle ise.
3. Vaatab diffi otsuste kaardi järgi. Kontrollib iga kaardi otsust, andmete säilimist, ühte `Ctrl+Z` sammu, katkestuse jäljetust, tekste i18n-is ja sõltuvuse suunda. Kontrollib Codexi reegli 4 kaht piiri: `docs/api` ja `bindings` diffis on iga avaliku liidese muudatus kaardil nimetatud või üleandmises põhjendatud erand; olemasolevates testides pole kustutamist, vahelejätmist ega lõdvendatud piire.
4. Vaatab ekraanipildid, kui kaart neid nõuab.
5. Kirjutab kaardi lõppu jaotise „Astra ülevaatus (kuupäev)“: mida kontrollis, tegelikud arvud, **Otsus: sobib** või **vajab parandust** (nummerdatud, testinimedega). Mitteblokeerivad märkused eraldi. Maksimaalselt kaks parandusringi.

## Mida teeb arhitekt tagasi tulles

Vaatab commit'id ja „Arhitekti vaatamiseks“ lõigud üle, teeb dokumentide commit'id `main`-i, küsib kasutajalt visuaalsed kinnitused ja teeb liitmise ning sildi `v0.9.0` pärast kasutaja suitsukatset.

## Pärast `v0.9.0`: kaks korrastust (ettepanek, kasutaja pole otsustanud)

- **Põhikaust puhtaks:** iga vastu võetud kaardi järel dokumendi-commit `main`-i (kaart ja STATUS) koos push'iga; otsustada, kas selle teeb Codex. Üleandmist ja ülevaatust ei tõsteta tööharule: `bb_task` ja `bb-review-card` loevad kaarti põhikaustast ning haru koopia tekitaks liitmisel konflikti.
- **`pnpm card:commit <ID>`:** võtab sõnumi mustandist, lisab `Card <ID>.` rea ja autori; keeldub `main`-il ning ilma `bb-review-card` `ok: true` tulemuse ja ülevaatuse otsuseta „sobib“.
