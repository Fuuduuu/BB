# M3-15 Tauri mõõteprotokoll pärast M3-16 liitmist

5. detsember 2026. Mõõdetud lähteks on `codex/m3-15` tööpuu alusel `276eba19895d42c978d730ad43e5089bc2c8fef7`, mis sisaldab `fbe2469` muudatust ja kaardi M3-15 tööpuumuudatusi. Versioon on 0.10.0. Valiku tootmiskooste ja `perf:native` kasutasid sama lähtekoodi. Tööpuu muudatuste võrdlusfailidel `pre-rebase.patch` ja `post-rebase.patch` on sama SHA-256 `7ccfbbea2a4f50a846234edd4acb90aa975d3b1f3e18476bf51d349fcd3ecb77`.

## Valik

Sünteetiline projekt, seeme 127, 300 komponenti, 3000 jalga, 1000 rada ja 2050 mõõtmist. Suletud projektifaili SHA-256 on `607f816e8f2f77bf0db2e3f56c82adba44c26bc706e8fa137d2b3f1649007674`. WebView2 158 aken oli nähtav ja fookuses, suurus 1280 × 800, DPR 1,25, suum 1, foto nähtav vaikefiltriga. Neli soojendusklõpsu, valiku puhastus, siis 20 U25 ↔ U34 vahetust. Mõõdeti usaldatud `pointerdown`-ist järgmise animatsioonikaadri alguseni. Iga klõpsu järel kontrolliti valitud ID-d ja revisjoni 2406. Indeksi loendur registreeris laadimisel kaks mittetühja indeksi ehitust.

| Kooste | Klõpse | Indeksiehitusi | Infomulli ResizeObserver / MutationObserver loomisi | Mediaan | Halvim |
| --- | ---: | ---: | ---: | ---: | ---: |
| v0.9.0, silt `dbdfda4` | 20 | 20 | 21 / 21 | 146,50 ms | 204,90 ms |
| M3-15 enne M3-16, alus `8e574e0` | 20 | 20 | 0 / 0 | 190,40 ms | 219,70 ms |
| M3-15 pärast M3-16, alus `276eba1` | 20 | 0 | 0 / 0 | 61,05 ms | 72,10 ms |

Valik täidab mõlemad vastuvõtutingimused (0 ehitust ja mediaan ≤ 146,5 ms). Mediaan jäi ka alla 100 ms. Värsked üksikmõõdud on `selection/run-1/selection-raw.json`, koond `selection/summary.json`, eraldi diagnostikajooksu ajajoon `selection/run-1/webview2-trace.json`. Lähtekoodi räside manifest `selection/source.json` (SHA-256 `a366e0ab96242a59882328bc71fbcd6f1a44937f9fdbabe8766363d06ff95c35`), laaditud JS `index-B2D4dQIC.js` (SHA-256 `480102d8e1b179f9d85e61c5f29ed830cd9bbd2de16695dc1f455627cf1b995c`). Varasemad üksikmõõdud asuvad `../selection/`.

## Suum

`pnpm.cmd perf:native -- --out output/playwright/m3-15/after-m3-16/native` lõpetas koodiga 0. Tauri dev / WebView2, eraldi proovirakendus, siseala 1280 × 800, DPR 1,25. Sama seemne (127) töölaud, 300 sümbolit, 1000 skeemijuhet. Igal jooksul kummaski vaates 180 suumikaadrit. Kõik kolm jooksu olid esimesel katsel kehtivad, aken jäi nähtavaks ja fookusesse. Välistatud jookse 0.

| Mõõt | 1 | 2 | 3 | Mediaan | v0.9.0 mediaan | Piir | Tulemus |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Plaadi suum, fps | 60,000 | 59,998 | 60,000 | 60,000 | 56,55 | ≥ 58,2 | läbis |
| Skeemi suum, fps | 59,998 | 59,998 | 59,998 | 59,998 | 55,97 | ≥ 57 | läbis |

Proovi ülejäänud mõõdikutest jäi alla eelarve plaadi lohistus. Jooksud olid 38,71 / 39,56 / 40,68 fps, mediaan 39,56 fps, piir 41,322 fps. Koondi `failedBudgets` sisaldab `board.drag`. Mõlemad suumipiirid täitusid.

Algandmed on `native/acceptance-1-perf.json`, `native/acceptance-2-perf.json` ja `native/acceptance-3-perf.json`. Koond `native/native-acceptance-summary.json` (SHA-256 `07a67b7158007fe1e7e0154c7af85ecb9dcf7bdd0df808f5c752461360621597`), kooste `native/native-build.json`, jooksuteade `zoom-run.log`. v0.9.0 suumivõrdlus pärineb `docs/plans/M2-4-uleandmine.md` ridadelt 59 ja 62 (kandidaat `faf97e6`). Varasema M3-15 ebaõnnestunud fookusekontrolli logi säilib `../zoom-run.log`.

## v0.9.0 sildi kordusmõõtmine samal masinal

5. detsember 2026. `pnpm perf:native` lõpetas v0.9.0 sildi puhtal tööpuul (`dbdfda45deb94c8ea9c2cdc2af3a65590cb9de6b`) koodiga 0. Kandidaadi `c966d17` mõõt pärineb ülal kirjeldatud jooksust. Selle mõõdetud lähtepuu `7f8e7a5` ja harutipus oleva puu ainus erinevus on `docs/tasks/M3-15.md`. Sildi ja kandidaadi `tooling/perf-native/`, `apps/desktop/src/perf/` ja `pnpm-lock.yaml` on identsed.

Mõlema seeria kõik kolm jooksu olid esimesel katsel kehtivad. Sama masina Tauri dev / WebView2 aken oli nähtav ja fookuses, siseala 1280 × 800, DPR 1,25 ja 12 loogilist protsessorit. Seeme 127, 300 komponenti, 3000 jalga, 1000 rada, 2000 algmõõtmist ja 2050 pärast ankurdamist. Plaadil oli üks nähtav foto. Lohistuse algsuum oli 2,8. Igas jooksus tehti vaate kohta 180 suumikaadrit ja 120 lohistuskaadrit. Plaadil oli kõigis kuues jooksus 115 eelvaatekaadrit ja lohistus suurendas revisjoni ühe võrra.

| Kooste | Mõõt (fps) | 1 | 2 | 3 | Mediaan |
| --- | --- | ---: | ---: | ---: | ---: |
| v0.9.0 `dbdfda4` | Plaadi lohistus | 39,56 | 39,34 | 36,73 | 39,34 |
| v0.9.0 `dbdfda4` | Plaadi suum | 59,998 | 59,996 | 59,998 | 59,998 |
| v0.9.0 `dbdfda4` | Skeemi suum | 59,666 | 59,998 | 59,998 | 59,998 |
| Kandidaat `c966d17` | Plaadi lohistus | 38,71 | 39,56 | 40,68 | 39,56 |
| Kandidaat `c966d17` | Plaadi suum | 60,000 | 59,998 | 60,000 | 60,000 |
| Kandidaat `c966d17` | Skeemi suum | 59,998 | 59,998 | 59,998 | 59,998 |

**Otsus.** Mõlema kooste ainus täitmata piir oli `board.drag` (41,322 fps). Ümardamata mediaanidega oli v0.9.0 tulemus kandidaadist 0,54% madalam (`39,344262 / 39,559570 − 1`). Kasutaja otsustusreegli järgi selgitab alla piiri jäänud tulemust mõõtemasina või tingimuste nihe. M3 lohistusregressiooni tunnus puudub. Vastuvõtupiir jääb 41,322 fps. Nii plaadi kui ka skeemi suum täitis mõlemas koostes kehtiva piiri.

v0.9.0 üksikmõõdud on `native-v0.9.0/acceptance-1-perf.json`, `native-v0.9.0/acceptance-2-perf.json` ja `native-v0.9.0/acceptance-3-perf.json`. Koond on `native-v0.9.0/native-acceptance-summary.json`, kooste tõend `native-v0.9.0/native-build.json` ja käsu väljund `native-v0.9.0-run.log`. Kandidaadi `c966d17` [haru CI jooks 47528389905](https://github.com/Fuuduuu/BB/actions/runs/47528389905) läbis.
