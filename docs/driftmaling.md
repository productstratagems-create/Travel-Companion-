# Geografisk drift — diagnostisk måling (#809, v1.218.336)

**En måling, ikke en produktendring.** Ingen konsument: ingen rangering, anbefaling, visning, `auto.js`, `posTrail` eller `bevegelse.js` leser den.

## Spørsmålet
Fikstakt-målingen (v1.218.333) viste at GPS-watchen leverer ~1,4 oppdateringer/s. Den viste **ikke** at GPS er årsaken til nervøsiteten i Auto-tavla. Her måles det som faktisk avgjør det: **når brukeren i praksis står stille, hvor ofte endrer appen likevel sin oppfatning av hvor hen er — og hva utløser det nedstrøms?**

Oppfatningen endres på flere lag med ulike terskler:
| lag | hvor | måles som |
|---|---|---|
| rå fiks | `geo.js _handleFix` | rå steg > 10/25/50 m (`driftRå`) |
| akseptert filtrert posisjon | `geo.js`: `state.homeLL` | steg > 5/11/25 m og banelengde per minutt (`driftAkseptert`) |
| gangrute-nøkkel | `api/approach.js ensureApproach` (`walkKey`, ~11 m) | `walkKey`-endringer = faktiske nye rutekall (`driftHendelse('walkKey')`) |
| stoppoppslag | `geo.js` (`_stationAnchor`, `STATION_REFRESH_M`) | `driftHendelse('stopp')` |
| forkastet/holdt | `geo.js` (`ACC_GATE`, `_pending`) | `driftHendelse('forkastet' / 'hopp')` |
Valgt stopp i `auto.js` (`pickStop`) er **bevisst ikke** med (krever endring i `auto.js`); vurderes etter første data.

## Måleformat (`t.driftmaling`, `driftStatistikk()`)
Per **minutt** regnes noen tall i minnet og **foldes straks** inn i histogrammer og summer per **netto-forflytningsbøtte** (`KANT_NETTO` = 5/15/50/200 m → under 5 · 5–15 · 15–50 · 50–200 · over 200). **Ingen enkeltminutter, ingen rekkefølge, ingen tidsserie** lagres; størrelsen vokser ikke med antall minutter (testet). Minutter med færre enn 30 fikser (oppstart, avbrudd) forkastes og telles bare i `minutterForkastet`.

Lagret per døgn (`DRIFT_FELT`): `dag` (dato), `plattform` (ios/android/annet), `acc` (histogram, `KANT_ACC`), `minForkastet`, `b` (tabell per bøtte). Per bøtte (`DRIFT_BUCKET_FELT`): `n` minutter, `fiks`, `wk` (histogram: 0 · 1 · 2 · 3–5 · 6–10 · ≥11 walkKey-endringer/min), `bane` (histogram banelengde/min), `stopp` (0 · 1 · 2 · ≥3), summer av steg > 5/11/25 m, forkastede, hopp og rå steg (> 10/25/50 m).

Eksporten (`kopier måling`) gir per bøtte: antall minutter, **snitt per minutt** (fikser, steg, walkKey-endringer, stoppoppslag, forkastet, hopp), **andel minutter med minst én walkKey-endring / ett stoppoppslag**, andel rå steg over 10/25/50 m og histogrammene; pluss nøyaktighetshistogram, plattformklasser og merknader. **Nøkkeltall:** i bøtta «under 5 m» (står i praksis stille): hvor mange `walkKey`-endringer og stoppoppslag får appen likevel per minutt?

## Personvern
Eksplisitt samtykke (samme bryter som «appen husker», av som standard); testposisjon sperrer; maks 7 døgn; tilbaketrekking, «slett måling» og «slett alt appen husker» sletter. **Ikke lagret:** koordinater, enkeltposisjoner, klokkeslett, rekkefølge, stopp, ruter. Posisjoner leses flyktig i minnet for å regne avstander og forkastes. Plattformklasse er grov (ios/android/annet). Synlig i Innstillinger → hva appen husker (alt som lagres vises som en rad; testet). `public/privacy.html` er oppdatert.

## Atferdsnøytralitet
Hooks er kun diagnostikk: 5 kall i `geo.js` og 1 i `api/approach.js`, alle i try/catch, ingen returverdi brukt. Ingen synkron lagring i GPS-veien (skriving på timer og ved skjult side; feil svelges). Testet i `tests/driftmalingNoytralitet.test.js`: samme lange fikssekvens (støy som krysser 11 m-celler, gange, dårlig acc, hopp) med målingen av / på / kastende gir **dypt like** `posTrail`, `posTrailLang`, `homeLL`, `posAt`, `posAcc`, `posRejAt`, hopp, nærmeste stopp, **geokodekall og gangrutekall (antall og argumenter)**, `fartNå`, `framskrevetPos`, identiske lagringskall under callbackene, uendrede `watchPosition`-alternativer.

## Beslutning og måleprotokoll (2026-11-30)
- **Fikstakt-sporet er lukket.** Tre målinger viste samme leveringsmønster (~1,4 fiks/s, også i ro). Ikke samle flere.
- **Foreløpig konklusjon:** GPS leverer hyppig også under stillstand. Vi har ennå ikke belegg for at GPS-drift er årsaken til Auto-tavlas nervøsitet. **Steg 3b forblir urørt.**
- **Neste:** tre drift-målinger à 10 min — innendørs stille (må gjøres på nytt i drift-formatet, ikke fikstakt), utendørs stille og normal gange. Deretter sammenlignes tilstandene for å vurdere om det finnes et reelt problem.
- **Protokoll:** målingen lagres per døgn og sorteres etter netto forflytning per minutt, ikke etter tilstand; innendørs og utendørs stille havner begge i bøtta «under 5 m». Ta derfor **én tilstand om gangen**: `slett måling` først, 10–11 min med appen i forgrunnen og skjermen på (minutter med < 30 fikser forkastes, første og siste kan falle bort), `kopier måling`, så `slett måling` før neste økt. Skriv hvilken tilstand hver eksport er (og for innendørs: nær vindu eller midt i bygg) — eksporten sier det ikke selv.
- **Sammenligning:** i bøtta «under 5 m»: `walkKey`-endringer og stoppoppslag per minutt, andel minutter med minst én endring, rå steg over 10/25/50 m, nøyaktighetshistogram. Skiller «driften er stor» fra «driften utløser noe nedstrøms». Ingen endring i `geo.js` før dataene er sett.
- **Forbehold:** én enhet og én økt per tilstand gir et bilde, ikke statistikk; `pos.timestamp` og forgrunnsatferd er ikke validert på faktiske iOS-/Android-enheter.

## Begrensninger (eksplisitte)
- **Gjelder forgrunnsbruk.** GPS-watchen stoppes i bakgrunnen. **`pos.timestamp` er ikke validert på faktiske iOS- og Android-enheter.**
- Måler **hva appen gjorde** ved drift, ikke om endringene var riktige; «stille» skilles bare grovt via minuttets netto forflytning. Minuttoppløsning kan skjule raske svingninger.
- Bøttekantene er hypoteser. Ingen data fra ekte telefoner er samlet ennå; testene bruker konstruerte sekvenser.
- Én eller få enheter; plattformklasse lar oss skille når flere måler.
- Målingen utløser ingen endring av `geo.js`-logikk, `posTrail`, Auto-tavla eller rangering. Eventuelle tiltak (hysterese/terskler på lag 1–2) er en egen beslutning etter data.

## Tracer: hvorfor byttet gangnøkkelen? (årsakskategorier)

Bakgrunn: tredje måling (ni minutter, null stoppoppslag) viste mange `walkKey`-endringer også ved liten nettoforflytning, uten at målingen kunne si hvorfor. `walkKey` er posisjonen avrundet til fire desimaler (≈ 11 m rutenett); et bytte er et nytt gangrutekall. Mistanken er at stille brukere nær en rutenettgrense får nøkkelen flippet av GPS-støy. Dette er en hypotese, ikke et funn.

- **Hva som telles:** ved hvert nøkkelbytte registrerer `approach.js` bare en **årsakskategori** (ren funksjon `src/api/walkKeyÅrsak.js`): `FØRSTE` (ingen forrige nøkkel), `MÅL` (stoppet byttet), `TILBAKE` (samme nøkkel som før forrige bytte innen 120 s, A→B→A), `FLIPP` (< 5 m mellom punktene, men nøkkelen byttet), `SMÅ_STEG` (5–11 m), `BEVEGELSE` (≥ 11 m eller ukjent avstand). Prioritet i den rekkefølgen.
- **Hvor:** per netto-forflytningsbøtte, som sum per kategori (`b.wkå`, vist i «alt som lagres vises» og i eksporten som `walkKeyÅrsaker`). Eksporten er versjon 2. Eldre lagrede døgn uten feltet leses som null.
- **Personvern og nøytralitet:** ingen koordinater, tidspunkt eller rekkefølge lagres eller eksporteres; forrige punkt holdes bare i minnet. Samme samtykke og sperrer som før. Oppførselen til `ensureApproach` er uendret (diagnostikken er i `try/catch`, bundet av test).
- **Slik leses det:** mange `FLIPP`/`TILBAKE` i bøttene «under 5 m» og «5–15 m» betyr at nøkkelbyttene er avrundingsstøy (unødvendige rutekall); dominerer `BEVEGELSE`, er uroen reell bevegelse eller hopp. Først da er hysterese/utjevning av nøkkelen et alternativ, som egen leveranse med egen måling. Dette skiller ikke ennå mellom gange og kjøretøy (nettoforflytning er ikke det samme som stillstand).
- **Ikke verifisert herfra:** ekte telefoner (iOS/Android), `pos.timestamp`, og om nøkkelbytter faktisk utløser omtegning av UI (målingen teller nøkkelbytter/rutekall, ikke redraw).

## Eksport versjon 4 (v1.218.625): hvem flytter gangruta?
Eksport v3 (iOS, 15.–21.12.2026, 153 minutter) viste at posisjonen er stabil (stille: akseptert steg > 5 m i 0,09 av minuttene), men at gangrute-nøkkelen byttet 2,75 ganger per minutt for stille brukere, 184 av 223 med årsak MÅL. `walkKeyÅrsak` la MÅL foran TILBAKE og skjulte dermed A→B→A mellom to mål. Fra v4: TILBAKE foran MÅL, og hver bytte telles per skjerm som kalte (`auto`, `tavle`, `valgt`, `ukjent`) og årsak: `walkKeyÅrsakerPerSkjerm` (lagret som `wkk`, 4 × 6 tellere per bøtte, ingen koordinater). Kun diagnostikk; appens atferd er uendret (`tests/driftmalingNoytralitet.test.js`).

## Leseverktøy og hurtigbuffer (v1.218.626)
- **Leseverktøy:** `scratchpad/driftlesing.mjs` tar en v4-eksport og skriver stille-tallene, årsak × skjerm og en dom per hypotese (TILBAKE ≳ 40 % ⇒ to kallere veksler om én global nøkkel). Avviser v3 og advarer under 60 stille minutter.
- **Hurtigbuffer (lest i koden, ikke målt):** `approachRoute` (`src/api/walkApproach.js`) har ingen hurtigbuffer per nøkkel; `saveWalkDist` lagrer bare lengden. `ensureApproach` har én `_key`/`_pts`, så hvert nøkkelbytte nuller ruta og gir nytt rutekall (Valhalla, så Entur) — A→B→A betaler altså to nettkall og to blafrende kartruter. Kostnaden er både nett og synlig flimmer.
