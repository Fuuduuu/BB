# M4 · Õpetaja üleandmis- ja katseprotokoll

[M4-5 vastuvõtukaart](../tasks/M4-5.md) · [M4 vastuvõtuplaan](M4-opetaja.md#m4-5--vastuvõtt-v0110--rada-b)

## Vastuvõtutabel

| Kriteerium | Tõend või jooksu link | Tulemus | Kinnitaja |
| --- | --- | --- | --- |
| Läbiv brauseritest `teacher_unpowered_path_end_to_end` hõlmab avajaid, sihte ja fookust fotost nähtava rajani | | | |
| Vahelejätt ja tagasivõtt jätavad mõõtmistõendi puudu kuni mõõtmiseni | | | |
| Taasavamisel on GND roll, mõõtmine, ühendus ja rada alles ning vahelejättude loend tühi | | | |
| Õpitee lõpeb ohutustabelis ja kontroll-loendis tehtavat pingestamistoimingut pole | | | |
| Raja B täisring (`pnpm check`, `pnpm api:check`, `pnpm format:check`, `pnpm e2e`, `cargo test --locked --offline`) | | | |
| `pcbk-desktop` versioon `0.11.0` failides `Cargo.toml` ja `Cargo.lock`, kinnitatud `cargo metadata --locked --offline --format-version 1` abil | | | |
| M4-5 kaardi kontroll `bb-review-card M4-5 --plan --worktree .` | | | |
| Tehniku katse oma plaadil ja ümbernimetatud harjutusfoto tuvastus töölauarakenduses | | | |
| Kasutaja luba raja B liitmiseks | | | |
| Kasutaja luba `v0.11.0` sildiks | | | |

## Kaardid ja commit'id

Commit'id on kontrollitud `git log`-ist. M4-3 jaotus on kirjas commit'is `d5b0fbb`. Märgisiltide paigutuse kaart M4-3d lisati commit'is `5f51720`.

| Kaart | Teostuse commit'id | Liitmise commit |
| --- | --- | --- |
| [M4-1 · Tunnileping, omand ja Undo](../tasks/M4-1.md) | `52e758c` | `d3f674f` |
| [M4-2 · Õpetaja paneel ja esimene läbitav tund](../tasks/M4-2.md) | `61a6ba1` | `dc893bb` |
| [M4-2b · Kaardistuse täpsus](../tasks/M4-2b.md) | `5012158`, `6f6905a` | `4792a41` |
| [M4-2c · Mõõtmise täpsus](../tasks/M4-2c.md) | `44eb74a` | `09c5fc7` |
| [M4-3a · Õpetajakast ja esiletõst](../tasks/M4-3a.md) | `8a0a8b0` | `118ab8f` |
| [M4-3b · Maandus ja läbivus](../tasks/M4-3b.md) | `6e709c3` | `8c2c795` |
| [M4-3c · Ühendus, rada ja harjutusplaat](../tasks/M4-3c.md) | `3aa3805` | `c6d720c` |
| [M4-3d · Märkide siltide paigutus](../tasks/M4-3d.md) | `cb64cf1` | `374b978` |
| [M4-4 · Ohutustõend toiterööpa ja võrdlusmaa kaupa](../tasks/M4-4.md) | `609541a`, `c71389d` | `135076d` |
| [M4-5 · Vastuvõtt v0.11.0](../tasks/M4-5.md) | | |

M4-5 kaart lisati commit’is `6cc0512`. Fookusereegel lisati commit’is `a964f6b` ja harjutuspaari täpsustus commit’is `6f0742f`.

## Kasutaja katse sammud

Tehnik läbib toiteta õpitee oma eraldatud madalpingega plaadil ja paneb tähelepanekud kirja.

1. Ava plaadi foto ja määra mõõtkava.
2. Vali komponendi jalg ja naase tunnikaardile.
3. Määra maandusvõrk ja märgi valitud GND.
4. Salvesta läbivus valikuga „Ainult mõõtmine“.
5. Kinnita põhjendatud ühendus ja kirjuta, millele otsus tugines.
6. Joonista fotol nähtav rada ja märgi, milline lõik oli nähtav.
7. Lõpeta ohutustabelis ja märgi, milline ohutustõend jäi puudu.
8. Ava töölauarakenduses ümbernimetatud harjutusfoto ja märgi, kas see tunti ära.

| Väli | Tehniku tähelepanek |
| --- | --- |
| Valitud GND | |
| Ühenduse põhjendus | |
| Nähtav rada | |
| Puuduv ohutustõend | |
| Teksti arusaadavus | |
| Peatuse koht | |
| Ümbernimetatud harjutusfoto äratundmine töölauarakenduses | |

## Arusaamisküsimused

### Täidab arhitekt

## Gemini ülevaatused

### Täidab arhitekt

| Ring | Tulemus | Arhitekti kinnitus | Leiu sihtkaart |
| --- | --- | --- | --- |
| 1. Ohutustõend (M4-4) | | | |
| 2. M4-2b ja M4-2c parandused | | | |
| 3. Auditist välja jäänud alad | | | |
