# M2.4 · Töö ilma arhitektita: Codex ehitab, Astra kontrollib

**Olek:** kehtib ajutiselt alates 2026-11-29, kuni Claude'i (arhitekti) kasutusmaht taastub (kasutaja: „astra kontrolliks“). Kaardid [M2-4-5](../tasks/M2-4-5.md), [M2-4-5b](../tasks/M2-4-5b.md), [M2-4-6](../tasks/M2-4-6.md), [M2-4-7](../tasks/M2-4-7.md) ja [M2-4-8](../tasks/M2-4-8.md) on ette kirjutatud.

## Järjekord

M2-4-5 → M2-4-5b → M2-4-6 → M2-4-7 → M2-4-8. Uus kaart algab alles siis, kui eelmise commit on harul `codex/m2-4`.

```mermaid
flowchart LR
  B["Codex ehitab kaardi"] --> R["Astra kontrollib"]
  R -- vajab parandust --> B
  R -- sobib --> C["Codex commit + push"]
  C --> N["järgmine kaart"]
```

## Codexi reeglid (lisaks kaardile ja [kaartide reeglitele](../tasks/README.md#reeglid))

1. **Commit.** Pärast Astra otsust „sobib“ teeb Codex commit'i harule `codex/m2-4` ja push'ib. Sõnum on mustand `output/commit-msg/<ID>.txt` ja lisandub rida `Card <ID>.`. Autor on sama mis haru eelmisel commit'il (`git log -1 --format="%an <%ae>"`). **Ei liideta, ei sildistata, `main`-i ei commit'ita.**
2. **Testiootused.** Kui muudatus tuleneb otse kaardi otsusest, tohib ootust muuta. Üleandmisse kirjuta enne ja pärast väärtus ning millisest otsusest see tuleb.
3. **Ebaselge koht või kaardi vastuolu koodiga.** Vali lahendus, mis säilitab senise käitumise ja andmed. Kirjuta üleandmisse lõik „Arhitekti vaatamiseks“ ja jätka.
4. **Peatu ja ära jätka**, kui tekib üks neist:
   - andmekao või failivormingu muutmise vajadus;
   - uus sõltuvus;
   - täisring ei lähe kahe parandusringiga roheliseks;
   - turvaküsimus.
5. **Andmed.** Ainult sünteetilised projektid ja fotod.
6. **Kasutaja kinnitused.** Visuaalseid kinnitusi ei oodata. Ekraanipildid jäävad kaustadesse ja kasutaja vaatab need hiljem.
7. **STATUS.** Pärast iga commit'i uuendab Codex STATUS-es kaardi rea (põhikaustas, commit'imata).

## Astra ülevaatus (iga kaardi järel)

Astra ei muuda koodi. Kontrollib arhitekti korra ([ARHITEKT §4](../ARHITEKT.md)) järgi:
1. Loeb kaardi ja üleandmise põhikaustas ning `git status` tööpuus. Võõraid faile ei tohi olla.
2. Kontrollib, et `bb-review-card` kokkuvõte on uuem kui tööpuu viimane muudatus ning `ok: true` ja `missing: []`. Vana kokkuvõtte korral käivitab selle ise.
3. Vaatab diffi otsuste kaardi järgi. Kontrollib iga kaardi otsust, andmete säilimist, ühte `Ctrl+Z` sammu, katkestuse jäljetust, tekste i18n-is ja sõltuvuse suunda.
4. Vaatab ekraanipildid, kui kaart neid nõuab.
5. Kirjutab kaardi lõppu jaotise „Astra ülevaatus (kuupäev)“: mida kontrollis, tegelikud arvud, **Otsus: sobib** või **vajab parandust** (nummerdatud, testinimedega). Mitteblokeerivad märkused eraldi. Maksimaalselt kaks parandusringi.

## Mida teeb arhitekt tagasi tulles

Vaatab commit'id ja „Arhitekti vaatamiseks“ lõigud üle, teeb dokumentide commit'id `main`-i, küsib kasutajalt visuaalsed kinnitused ja teeb liitmise ning sildi `v0.9.0` pärast kasutaja suitsukatset.
