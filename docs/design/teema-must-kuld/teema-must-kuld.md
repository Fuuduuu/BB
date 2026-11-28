# Teema must ja kuld: sisend teemakaardile

**Kust:** Astra kujundusprototüüp 2026-11-28 (kasutaja palve: kuld ja must põhivärvideks, lõuend trükiplaadi roheline). BB koodi ei muudetud.

**Staatus:** kasutaja otsustas 2026-11-28 („Jah, pärast M2.4“), et sellest tuleb **eraldi teemakaart pärast M2.4** (`v0.9.0`). See ei muuda M2.4 tööd. [Komponentide kujundus v2](../komponendid-v2/kujundus-v2.md) määrab joonistusreeglid ja kasutab värvimuutujaid, seega kandub uus palett sellele üle.

## Viited

| Fail | Sisu |
|---|---|
| `viited/prototuup.html` | Astra prototüüp ühe võrguühenduseta HTML-failina. Paremal üleval on „Disainijuhis“. |
| `viited/plaat.png` | plaadivaade, valitud U1 ja omaduste paneel |
| `viited/jala-mootmine.png` | jala U1.7 Mõõda-plokk: must sond, pinge ja salvestus |
| `viited/skeem.png` | skeemivaade rohelisel taustal toite- ja maandussümbolitega |

Ekraanipildid on arhitekti tehtud 1440×900 aknas. Prototüübi plaat on joonistatud illustratsioon, mitte foto.

## Palett prototüübist

| Roll | Värv | BB muutuja |
|---|---|---|
| Töölaud | `#101211` | `--bg` |
| Paneel | `#151715` | `--panel` |
| Põhitekst | `#F5F2E7` | `--ink` |
| Aktiivne valik ja rõhk | `#EDCB80` | `--accent` |
| Lõuend | `#12372C` | `--canvas` |
| Mõõteolek | `#87CDA2` | `--ok` |
| Oht | `#EE9F91` | `--danger` |

Fondid on samad mis BB-s: Archivo ja Martian Mono.

## Arhitekti tingimused teemakaardile (2026-11-28)

- **Kuld-must on BB tume teema.** Hele teema jääb alles, sest eredas töökojas on seda vaja. Teema järgib endiselt süsteemi.
- **Valiku värv erineb padjast.** Päris fotol on padjad heledad kuldsed või hõbedased, nii et valitud jala ja komponendi värv ei tohi olla kuld. Kuld jääb tööriista, nupu ja navigaatori rõhuks.
- **Tööpind enne menüüsid.** Prototüübis võtab lõuend umbes 53 % ekraanist. Eraldi pealkirjarida („Juhtplaat REV B“, umbes 75 px) läheb ülaribale. Paneelid jäävad peidetavaks ja nende laius muudetavaks.
- **Katse päris fotoga.** Kujunduse kinnitamiseks on vaja ekraanipilte märkidest päris foto peal mõlemas teemas: tihe plaat, valitud jalg ja NC. Roheline lõuend ei tohi sulada rohelise plaadi servaga kokku.
- **Rakenduse nimi** („BenchBeep“ või „PCB Kaardistaja“) on kasutaja eraldi otsus, mitte selle kaardi osa.
- **Muudetakse ainult värvimuutujaid ja rakenduse raami.** Komponentide joonistusreeglid tulevad kujundusest v2.

## Astra kasutatavuse katse

Astra katse leidis, et prototüübis ei saa plaadil üksikut jalga valida ja pooleli sisestatud pinge kaob vaatevahetusel. BB-s on täpne jalavalik olemas (M2-3-4). Pooleli näidu säilimine vaatevahetusel kontrollitakse M2.4 ülesandes 7.
