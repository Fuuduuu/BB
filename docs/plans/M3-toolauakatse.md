# M3 töölauakatse

**Olek:** ootab tehnikut · **Versioon:** `main` `c36b764` (M3-6 … M3-12) · **Plaan:** [M3 › Osa D](M3-mootmise-taisvoog-ja-remont.md#ülesanded)

Katse annab sisendi osale D: kas GND-soovitus (ülesanne 9) ja „Salvesta ja järgmine“ (ülesanne 10) on vajalikud ning kui palju aega ja valesid jalgu need säästaksid. Kogu katse võtab umbes 25 minutit. Kasuta oma plaati, mille märgistust saab fotolt lugeda, ja päris sonde.

## Ettevalmistus

1. Laadi alla `c36b764` paigalduspakett (CI jooks [47392916427](https://github.com/Fuuduuu/BB/actions/runs/47392916427), artefakt `pcbk-msi`) ja paigalda see (vt käsud allpool).
2. Ava projekt, kus plaadi komponendid ja jalad on juba märgitud ning toitevõrkudel on rollid (5 V, 3,3 V, GND). Tee projektist enne katset koopia.
3. Kirjuta üles: versioon, hiir või puuteplaat, kas mõõtsid ühe käega.

## Ülesanded

| Aeg | Ülesanne | Mida üles märkida |
|---|---|---|
| 5 min | **Pingejada.** Plaat toite all. Vali must sond GND-le ja mõõda järjest 15 jala pinged ühel komponendil. | Aeg kokku; mitu sekundit kulus musta sondi jala leidmisele; mitu kirjet sattus valele jalale; kas liikusid järgmisele jalale hiire või `Alt+↓`-ga; mitu korda panid sondi käest. |
| 3 min | **Takistus ja diood.** Toide väljas. Mõõda 3 takistust (`Alt+2`) ja 2 dioodi (`Alt+3`), üks neist `OL`. | Kas režiimi vahetus ja `OL` olid leitavad; valed kirjed. |
| 2 min | **Hinnang.** Leia Mõõtmiste vahekaardilt kõik kahtlased näidud ja ütle, miks need on kahtlased. | Aeg; kas filter „Kahtlased“ ja vihje olid arusaadavad. |
| 3 min | **Remont.** Märgi ühele mõõdetud komponendile „Vahetatud“. Mõõda üks „Enne remonti“ näit nupuga „Mõõda uuesti“ üle. | Kas mõjude arv dialoogis oli ootuspärane; kas „Mõõda uuesti“ viis õigele jalale. |
| 5 min | **Piiks, 50 jalga.** Must ankur paigal, stopper käima esimese jala juurde liikudes ja seisma 50. salvestusel. | Aeg ___ s · tehtud ___/50 · valesid ühendusi ___ · kõige aeglasem tegevus. |

Kui aega napib, märgi viimase tehtud sammu juurde, kuhu jõudsid. Täitmata väli on „mõõtmata“.

## Mida tulemusest otsustada

- **GND-soovitus (ülesanne 9)** on vajalik, kui musta sondi jala leidmine võttis üle 10 s või sond sattus valele maandusele.
- **„Salvesta ja järgmine“ (ülesanne 10)** on vajalik, kui jalavahetus oli pingejadas aeglaseim tegevus või vähemalt üks kirje läks valele jalale.
- Kui kumbki tingimus ei kehti, läheb vastav ülesanne M3.x-i ja `v0.10.0` tuleb ilma selleta ([O7](M3-mootmise-taisvoog-ja-remont.md#kasutaja-otsused-enne-ehitust)).

## Tulemused

Täida fail `output/workbench/M3-tulemused.md` (ehitaja teeb selle vormi) või kirjuta tulemused vestlusesse.
