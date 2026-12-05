# ADR-006: Õpetaja omab õppekava, tööriistad annavad fakte ja avamistoiminguid

**Staatus:** Vastu võetud (kasutaja otsus 2026-12-05); [M4 plaan](../plans/M4-opetaja.md), [03](../03-arhitektuur.md) ja [05](../05-moodulid.md) on selle järgi muudetud
**Kuupäev:** 2026-12-05
**Otsustaja:** kasutaja
**Täpsustab:** [ADR-005](ADR-005-tuuma-ja-moodulite-piir.md) (moodulite piir jääb samaks)
**Alus:** arhitekti ettepanek ja ehitaja (Codex) koodivastane arvamus 2026-12-05

## Kontekst

M4 plaani esialgne O2 nägi ette, et iga tööriistamoodul (`photo`, `components`, `nets`, `measurements`, `connections`) registreerib oma tunnid `UiModule.guideSteps` kaudu (tekst, tõend, avamine) ja `guide` kogub need. Pärast O9 algab tund tehniku küsimusest ja jätkub tulemuse järgi. Hea tund ületab tööriistade piire, näiteks „Kas pistiku GND-jalg ja TP1 on ühenduses?“ kasutab fotot, komponenti, piiksu ja võrku. Harjutusplaat, tööriistade küsimus, avastused ja vihjed on õppekava osad, mitte ühe tööriista osad.

## Otsus

**Variant C.** `guide` omab õppekava, tööriistamoodul pakub ainult puhtaid lugejaid ja sihitud avamistoiminguid.

- `guide` omab tunde andmetena: küsimus, põhjendus, tulemuste vastused, vihjed, „Täpsemaks“, järjekord, harjutusplaat, tööriistade küsimus ja avastuse tekstid. `LessonSpec` on `guide`-i enda tüüp; `UiModule.guideSteps` registrit ei tehta.
- Tööriistamoodul pakub oma avalikus liideses lugejaid (nt paari tõend koos mõõtmise ID-ga, `netInfo`, `groundCandidates`) ja avamistoiminguid (nt `openMeasurement`, raja avamine otsast või ühenduselt, sildi või rollivaate avamine, Teegi avamine). Õpetamisest ta ei tea.
- **Sidumine käib koostes.** `packages/features/ui.ts` annab tööriistade funktsioonid `createGuideUi`-le argumentidena, nagu see juba ühendab `connections`-i ja `nets`-i. `guide` ei impordi tööriistu otse, seega pole vaja uusi `dependsOn` sõltuvusi (`tooling/feature-deps.test.ts`) ega registri laiska lugemist. Ükski tööriist ei impordi `guide`-i (depcruise'i reegel).
- **Lõuendi esiletõst.** `guide` registreerib oma `canvasLayers` kihi ilma `hits()`-ita ja `pointerEvents="none"`-ga (nagu `photo/ui/CalibrationLayer.tsx`). Õppija klõpsab esiletõstetud jalal tavalise tööriistaga.
- **Ohutusreegel domeenis ilma `Snapshot`-ita.** UI-poolne lugeja võtab `Snapshot`-i ja annab domeenireeglile `safetyRows` dokumendiandmed, valitud paarid ja mõõtmise ID järgi leitud hinnangud. Domeen ei impordi `@pcbk/contracts` tüüpe.
- **Avamine ei muuda dokumenti.** „Ava“ kontrollib vajutamise hetkel sihti ja viib fookuse tööriista. `rev` muutub ainult tehniku kinnitatud toiminguga.

## Kaalutud variandid

- **A · Õpetaja igas tööriistas sees.** Tööriistad hakkaksid õpetajast sõltuma ja mitme mooduli tunnil pole kohta. Tagasi lükatud.
- **B · Tööriistad registreerivad tunnid (`guideSteps`).** Õppekava hajub viie mooduli vahele ja mitme mooduli tunnil pole loomulikku omanikku. Tagasi lükatud.
- **D · Eraldi rakendus või ülekate.** Vajab reaalajas olekut, Undo-d ja fookust lõuendil. Tagasi lükatud.

## Tagajärjed

- Lihtsamaks: M4-1 väiksem (registrit ja laiska tagasiviidet pole). Tunnid ja harjutusplaat on ühes kohas ning inimkatse järel saab neid muuta ühe mooduli piires.
- Raskemaks: tööriistade avalik liides peab olema stabiilne ja testitud. M4-2 ja M4-3 kasvavad veidi sihitud avamiste ja lugejate liidesetestide võrra.
- Muutub ainult M4 plaani O2 (kellele tund kuulub). O1 ja O3–O9 sisu, failivorming, Undo ja ainus dokumendikäsk (vahelejätmine) jäävad samaks.
- Sama avalik liides on hiljem aluseks eraldi ohutuskontroll-lehele ja võimalikule AI selgitajale (M6), kes kasutab BB enda andmeid.
