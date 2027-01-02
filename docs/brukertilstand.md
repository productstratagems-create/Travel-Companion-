# Brukertilstand: én motor for alle skjermer (kartlegging og skisse)

Bestilt: «Kan vi samkjøre motoren under panseret for alle skjermer, slik at alle skjermer kjenner igjen brukers posisjon og i hvilken tilstand brukeren er i like godt?» Dette er en kartlegging og en skisse. Ingenting er endret i appen. Tallene er antall treff i koden (`grep`), ikke kjøring; lest 2026-12-10.

## 1. Det som allerede er felles

| Del | Hvor | Brukt av |
|---|---|---|
| GPS-strømmen: én `watchPosition` (`geo.js:1055`), filter, nøyaktighet, alder, spor (`state.homeLL`, `posAcc`, `posAt`, `posTrail`) | `geo.js`, `kalman.js`, `trail.js` | alle |
| Posisjonens kvalitet: `posState(posNå())`, `posGrå()` (ok / unøyaktig / gammel / avslått) | `position.js`, `geo.js` | Auto, Rute, Underveis, Reise |
| «Hvor er du i trafikken»: om bord / usikker / vet ikke, låst tur, ved/neste stopp | `ombordTilstand.js` (+ `api/ombord*.js`, `kandidatBasseng.js`), tikket fra `scheduler.js` | Auto-reise, Auto-tavle (Reisekort), Reise |
| Reisefase fra etappene: vent · om bord · bytte · framme · ferdig | `reisefase.js` (`faseFraLegs`, `reiseFase`) | Underveis, Reise |
| Hensikt: valgt reise / tavlas mål | `hensikt.js` | Auto, Reisekort |
| Valgt reise (`state.jny`) | `journey.js` | Underveis, Auto, Reise, menyen |

## 2. Hvem leser hva (treff i koden)

| | Auto/Reisekort (`auto.js`) | Rute/Auto-rute (`board.js`) | Underveis (`track.js`) | Avgangsdetaljer (`selected.js`) | Reise (`reise/inngang.js`) |
|---|---|---|---|---|---|
| `state.homeLL` direkte | 9 | 7 | 9 | 1 | 4 |
| `userLL()` | 7 | 1 | 4 | 6 | 0 |
| `state.walkFromLL` direkte | 9 | 7 | 1 | 3 | 0 |
| `posState`/`posGrå` | 7 | 3 | 1 | 0 | 4 |
| `state.jny` | 17 | **0** | 47 | **0** | 8 |
| `lockedJourneyId` | 3 | 0 | 0 | 4 | 0 |
| `ombordTilstand` (delt «om bord»-dom) | 10 | **0** | **0** | **0** | 6 |
| `faseFraLegs` / `reiseFase` | 0 | 0 | 1 | 0 | 3 |
| `hensikt()` | 5 | **0** | 0 | 0 | 0 |
| `approach`/`gangRetning` (går du mot/fra stoppet) | 8 | 0 | 0 | 0 | 0 |
| egen «står toget ved perrongen» (`_platformState`, `livePosition`) | 0 | 8 | 0 | 0 | 0 |

## 3. Funn

1. **Tre navn for «hvor du er».** `state.homeLL` (bare GPS), `userLL()` (= valgt «gå fra»-sted ellers GPS) og `startPunkt()` (= valgt sted, ellers kontekstposisjon, ellers GPS). Skjermene blander dem: Underveis tegner kartprikken fra `state.homeLL` (`track.js:976`) men regner gange fra `userLL()` (`track.js:471`); Rute skriver `state.walkFromLL || state.homeLL` for hånd (`board.js`, flere steder) i stedet for `userLL()`. Rettesnoren «én navngitt definisjon, ikke to som må være enige» er brutt.
2. **Rute/Auto-rute og Avgangsdetaljer er blinde for «du sitter på»**: de leser verken den delte «om bord»-dommen, den valgte reisen eller hensikten. Reisekort vet at du sitter på 3-en; Rute vet det ikke.
3. **Rute har sin egen «står toget ved perrongen»** (`_platformState`, `livePosition`, 8 treff) som ingen andre skjermer bruker.
4. **«Går du mot eller fra stoppet?»** (`approach`, `gangRetning`) brukes bare i Auto; Rute bruker ikke retningssansen (i koden finnes den bare i Auto).
5. **Underveis** regner fase av etappene alene og vet ikke om posisjonen sier noe annet (f.eks. at du ikke er om bord likevel).
6. **Fire kall til «posisjonens kvalitet»** (`posState(posNå())`) uten felles tolkning: hver skjerm bestemmer selv hva «grå» betyr for sin rekker/rekker-ikke-dom.

## 4. Skisse: ett svar, mange lesere

Ny modul `src/brukertilstand.js`: en **tynn adapter** over det som finnes. Den eier ingen ny vurdering; den setter sammen svarene og gir dem ett navn.

```
brukertilstand.hent(nå) →
{
  posisjon: { ll, kilde: 'gps'|'valgt'|'test', nøyaktighetM, alderMs, kvalitet: 'ok'|'unøyaktig'|'gammel'|'avslått', grå: bool },
  fase:     'ukjent' | 'hjemme' | 'mot-stopp' | 'ved-stopp' | 'om-bord' | 'bytte' | 'framme',
  vedStopp: { stopp, avstandM } | null,         // fra ombordTilstand + approach
  ombord:   { tur, linje, nesteStopp, sikkerhet } | null,   // fra ombordTilstand.dom/lås/påLinja
  reise:    { valgt: jny|null, fase: reiseFase(...), hensikt: hensikt(...) },
  gåRetning:'mot' | 'fra' | 'vet-ikke',          // approach/gangRetning
}
brukertilstand.abonner(fn)   // varsles bare når signaturen endres (som ombordTilstand i dag)
```
Regler som ligger fast:
- **Ett navn for «hvor du er»:** `posisjon.ll` (= `userLL()`), med `kilde` så en skjerm kan skille GPS fra valgt sted. `state.homeLL` leses ikke lenger direkte av skjermer.
- **Posisjonens kvalitet tolkes ett sted** (`posisjon.grå`, `posisjon.kvalitet`); skjermene bruker den, ikke egne terskler.
- **Fasen** bygges av eksisterende regler (`reiseFase`, `ombordTilstand`, avstand til stopp, `approach`); ingen ny gjettelogikk i første runde.
- **Skjermene tegner bare.** Det de i dag regner ut selv (Rutes «ved perrongen», Autos mot/fra) flyttes inn som felt i snapshotet, uten å endre svaret.

## 5. Migrering i små, målbare steg
0. Modulen + tester av adapteren mot dagens kilder (reproduser: dagens `posState`/`userLL`/`ombordTilstand` gir samme svar som snapshotet i fikstur-scenarier). Ingen skjerm endres.
1. **Posisjon først:** alle `state.homeLL`/`walkFromLL`-lesinger i skjermene byttes til `posisjon.ll` (mekanisk; testes på at gangtid og kartprikk bruker samme punkt). Underveis-uenigheten (3 funn 1) forsvinner.
2. **Rute/Auto-rute** får `fase`, `ombord` og `gåRetning`: «du sitter på denne», retningssans i sortering. Skjermbildetest i lys/mørk.
3. **Avgangsdetaljer og Underveis** leser `fase` i stedet for egne regler.
4. **Rydd:** fjern de lokale kopiene (Rutes perrong-sjekk blir et felt i snapshotet).
Hvert steg: tester først (reproduser avviket), mutasjon, full suite, bygg, skjerm i bygget app med **emulert GPS** (stå ved stopp → gå → sitt på turen) i alle skjermer, PR uten merge.

## 6. Risiko og forbehold
- **Kjerneendring.** Posisjon og fase styrer «rekker/rekker ikke», nedtelling og avstigning. Feil her er verre enn en stygg skjerm. Derfor adapter først, og paritetstester mot dagens svar før noen skjerm flyttes.
- **Ikke verifiserbart herfra:** ekte GPS, ekte turer og Enturs kandidater i by og bygd. Emulert posisjon i Playwright og avspilling av ekte opptak (`tests/fixtures/entur`) dekker en del; telefon og ekte tur må prøves av deg.
- **Ytelse og tikk:** tikket (`TIKK_MS = 3000`) er i dag bare registrert for Auto-beregneren. Når Rute leser snapshotet, må beregningen fortsatt kjøre én gang per tikk, ikke per skjerm. Ikke målt.
- **Rute har flest funksjoner og er hovedskjermen**; den tas som steg 2 og ikke først.
- **Ikke vurdert:** nattrafikk/tjenestedøgn (v1.218.424) i `ombord`-dommen, fleksible linjer, og hva «hjemme» skal bety for en bruker uten kjent hjem.

## 7. Åpne spørsmål
1. Skal «fase» være en liste av gjensidig utelukkende tilstander (som over), eller et sett av fakta (ved stopp, om bord, har valgt reise) som skjermen kombinerer selv? Anbefaling: fakta først, fase avledet.
2. Hva skal Rute gjøre når brukeren sitter på en tur (skjule rader, vise «du sitter på», gå til Underveis)? Produktbeslutning, ikke teknikk.

## 8. Status (v1.218.427): steg 0 og første bit av steg 2
Beslutninger fra produkteier: **fakta først** (fase er avledet), og **Rute sender den som sitter på en valgt reise til Underveis**.
- `src/brukertilstand.js` (adapter; `bygg` er ren): fakta `harPosisjon`, `posisjonGrå`, `harValgtReise`, `reisefase`, `venterPåValgtReise`, `omBordPåValgtReise`, `ombordDom`; fase avledet (`på-reise` / `venter-på-reise` / `fri`). Ikke med ennå: ved/neste stopp, gå-retning.
- Første leser: `show()` i `nav.js`: en programmatisk vei inn i Rute mens du sitter på en valgt reise (reisefase om bord, bytte eller framme) går til Underveis. Ditt eget trykk på Rute/Auto-rute i menylinja respekteres (`navTrykk`). En reise som ikke har gått ennå sender deg ikke bort (du kan se alternativer). Reisekort/Auto-kort er ikke berørt.
- Testet i `tests/brukertilstand.test.js` (reproduksjonen feilet før; mutasjon feller); sett i bygget app: oppstart og tilbake fra Innstillinger lander i Underveis, eget trykk på Auto-rute blir i Rute.
- Gjenstår: steg 1 (ett navn for «hvor du er»: `state.homeLL`/`userLL()`/`startPunkt()` brukes om hverandre; ikke mekanisk, fordi prikken på Underveis-kartet bevisst bør være GPS selv når et sted er valgt), steg 3–4, og å legge ved/neste stopp og gå-retning inn som fakta. Ikke prøvd på telefon eller med ekte GPS.

## 9. Status (v1.218.428): ett navn for «hvor du er» (steg 1 gjort)
`hvorErDu()` i `geo.js`: `ll` (valgt sted ellers GPS; gangtid regnes herfra), `gps` (fysisk GPS; prikken, mot/fra), `valgt` (valgt «gå fra»-sted eller null; modus), `kilde`, og `kvalitet`/`grå`/`nøyaktighetM`/`alderMs` (utsatt regning). `userLL()` er et alias. Skriving går via `settValgtSted()`/`slettValgtSted()`. 45 direkte lesinger i 13 filer er flyttet; `tests/hvorErDu.test.js` feiler hvis noen fil utenfor `geo.js` leser eller skriver `state.homeLL`/`state.walkFromLL` igjen (allowlist: `geo.js`, `state.js`; kommentarer teller ikke). Underveis-prikken beholder GPS (`.gps`) mens gangtiden bruker `.ll`. Reise (`inngang.js`) bruker nå `.ll` som anker for stabil gangtid (var GPS): atferden endres bare når et sted er valgt. `startPunkt()` (kontekstposisjon) er bevisst beholdt: det er hvor en reise starter, ikke hvor du er. Sett i bygget app, emulert GPS: uten valgt sted viser Reisekort, Rute og Reise samme stopp og gangtid (Kantarellen, 5 min); med valgt sted (Jernbanetorget) viser alle tre samme (2 min). Ikke prøvd på telefon eller med ekte GPS.

## 10. Status (v1.218.429): fart og testposisjon er også «hvor du er»
`hvorErDu()` har nå `fartMS`, `iFart` (≥ ca. 10 km/t, terskelen i `api/ombord.js`) og `gangGjelder` (gangtid gjelder bare når du ikke er i fart, eller har valgt et fast sted), bygd av den rene `fartFakta()`. Alle direkte kall til `fartNå()` utenfor `geo.js` er flyttet (auto, Underveis, avgangsdetaljer, Rute); en test feiler hvis de kommer tilbake. `fartKtx()` i `auto.js` beholdes (den legger til «sitter på noe ifølge konteksten») men bygger på `hvorErDu().fartMS`. «Stille/går» er bevisst IKKE med: `bevegelse`- og `ferdsel`-modulene er isolerte og ikke validert mot ekte GPS.
Testposisjon er en kilde: `kilde` er `'test'` mens testposisjonen er på (valgt sted vinner fortsatt `ll`), og `hvorErDu().test` bærer navnet; testStripe leser den derfra. Datalogging (`eventLog`, `turopptak`, `fikstakt`, `smart`) beholder `testPosPå()` i bladmodulene (de kan ikke importere `geo.js`).
Ikke prøvd på telefon eller med ekte GPS-fart (fart er testet som ren funksjon og via kildeform; testposisjon er sett i bygget app).

## 11. Status (v1.218.430): «valgt sted» har en levetid (steg 3)
Et valgt sted levde før til brukeren selv trykket «bruk GPS igjen». Nå spør appen, når du har flyttet deg: «Du har flyttet deg siden du valgte *Sted* (ca. 500 m). Gå tilbake til posisjonen din?» — «ja, bruk posisjonen min» sletter stedet, «nei, behold stedet» beholder det og setter ankeret på nåværende posisjon (spør først igjen etter ny flytting).

**Målet er hvor langt GPS-en har flyttet seg siden du valgte — ikke avstanden til det valgte stedet.** Å planlegge reisen fra et sted langt unna er legitimt og skal ikke trigge spørsmål. Ankeret (GPS-posisjonen da du valgte) lagres sammen med stedet og overlever omstart. Eldre lagrede steder uten anker spør aldri.

Grenseverdien (`src/valgtSted.js`, én definisjon, `hvorErDu().valgtAvvik`):
- **terskel = max(300 m, 3 × nøyaktighet).** 300 m er 2 × «usikker»-grensen (150 m), ca. 3,6 min gange (5 km/t) — mer enn de 2 minuttene som «ekstra tid» regnes i. Nøyaktighetsleddet hindrer at et grovt fiks (f.eks. 400 m) spør uten at du har flyttet deg.
- **varighet ≥ 30 s** over terskelen (ro: en fiks som hopper forbi gir ikke spørsmål).
- **stående spørsmål:** når spørsmålet først er stilt blir det stående til du svarer eller er tydelig tilbake (innen halve terskelen). En gammel (grå) posisjon fjerner det ikke — funnet i nettleseren: uten dette blafret linja bort mens du leste, og knappen lot seg ikke trykke.

Vist i dag bare i Auto-linja `#auto-her` (Reisekort/Auto-kort). Ikke prøvd på telefon eller ekte GPS; i nettleseren ble steg sett med emulert gange i 8–14 trinn (fixJump avviser teleportering). Ikke gjort: automatisk fall tilbake når du ankommer det valgte stedet.

## 12. Status (v1.218.431): spørsmålet om valgt sted også i Rute og Underveis
`src/ui/valgtStedSpm.js` (`valgtStedSpmHtml`, `visValgtStedSpm`) gjenbruker `herLinjeHtml` og `hvorErDu().valgtAvvik`: samme tekst, samme to svar. Tegnet i `#valgt-sted-spm` (Rute, under gangtida) og `#t-valgt-sted-spm` (Underveis, øverst). Tomt og skjult uten grunn. CSS-reglene for `.her-*` gjelder nå begge steder (ett regelsett). Sett i bygget app i Auto-rute (mørk, 390 px, emulert gange 500 m); Underveis er dekket av test, ikke sett på skjerm.

## 13. Status (v1.218.432): stopp og retning som fakta (steg 4)
`hvorErDu().stopp` = nærmeste stopp sett fra `ll` (valgt sted ellers GPS): `{ id, navn, distM, retningGrader, retning }` (kompassord, åtte retninger), regnet i den rene `src/stoppFakta.js`. `hvorErDu().ombord` = det delte svaret fra `ombordTilstand` (`{dom, ved, neste}`), eller null når appen ikke vet — ingen ny vurdering. Gangtid ligger fortsatt i `walkMinsTo`/`gangGjelder` (måler ekte gangavstand). **Ikke migrert ennå:** skjermene som regner avstand/retning selv (board, track, auto) er ikke byttet over; det tas skjerm for skjerm, med test per skjerm, så ingen skjerm endrer ordlyd uten at den ses. Ikke prøvd på telefon.

## 14. Status (v1.218.433): ro i `ll` (steg 5)
`hvorErDu().ll` følger nå ro-punktet (`src/roPunkt.js`, samme regel som «du er her»-linja: fast til en fiks er tydelig et annet sted, lenger unna enn 30 m og fiksens usikkerhet, i ≥ 8 s). `gps` er fortsatt den rå posisjonen (prikken, mot/fra). Valgt sted går foran som før. Virkning: gangtid og avstander som regnes fra `ll` hopper ikke ved 5–20 m skjelving. Forbehold: en reell, rask flytting (f.eks. du løper av gårde) når `ll` først etter 8 s; fart-baserte ting leser `gps`/`fartMS`, ikke `ll`. Ikke prøvd på telefon; ingen skjermendring å se i bygget.

## 15. Status (v1.218.434): abonnement i stedet for spørring (steg 6)
`src/hvorErDuVarsel.js`: `abonner(fn)` og `sjekk(h)`. Scheduler kaller `sjekk(hvorErDu())` én gang per tikk; abonnentene varsles bare når *signaturen* endres — kilde, ro-punktet (≈10 m), grå, valgt-sted-spørsmålet står, nærmeste stopp. Første bruker: `valgtStedSpm` (Rute/Underveis) tegner på nytt ved endring. **Ærlig om omfanget:** render-tikket tegner fortsatt skjermene som før; dette er infrastrukturen og én bruker. De øvrige skjermene byttes over én og én når en av dem har et reelt behov (f.eks. sluttet å tegne kartet hver tikk). Ikke prøvd på telefon.

## 16. Status (v1.218.435): de gamle navnene er borte (steg 7)
`userLL()` og `startPunkt()` er fjernet fra `geo.js`; alle kall i Auto, Rute, Detaljer og Underveis leser `hvorErDu().ll`. Startpunktet for en rute er nå `hvorErDu().start` (valgt sted > fersk kontekstposisjon > GPS, samme regel som før). `brukertilstand.js` mottar `ll`-leser i stedet for `userLL`. Test (`tests/hvorErDu.test.js`) feiler om navnene kommer tilbake. **Lærdom:** vitest slapp gjennom dupliserte `hvorErDu`-importer i board/track/selected (bare `vite build` fanget dem); duplikattesten gjelder nå alle fire skjermfilene. Sett: bygget app laster uten sidefeil og valgt-sted-spørsmålet virker. Ikke prøvd på telefon.

## 17. Status (v1.218.436): hengingen når GPS beveger seg er funnet og rettet
Profilert i bygget app med emulert gange (CPU-profil via CDP, ikke-minifisert bygg): 7,6 s av 8 s gikk til `projectOnPath` ← `anchorDistances` ← `_interpolateOnPath` ← `kandidatAv.posAt` ← `avstandTilTur` ← `ombord` (kandidater × fikser × ±180 s i 10 s-steg, hver gang projisere alle stoppene på traséen på nytt). Rettelse: stoppenes plass langs traséen regnes én gang per (trasé, stoppkoordinater) (`ankerLangs`, WeakMap) — samme svar, bevist med ekvivalenstest. Etter: siden er ledig ca. 6,6 s av 8 s; resten (ca. 0,7 s) er `_callPoints`/interpolasjon per kall — ikke tatt. Dette var ikke sandkasse-spesifikt (det rammer enhver telefon med mange kandidater); størrelsen på ekte telefon er ikke målt.

## 18. Status (v1.218.437): retning og avstand til stopp har én definisjon
Kartlagt: det var *én* skjerm som regnet retning til et stopp selv (Detaljer, `retningInfo`), og kartets `_headingDeg` var en andre kopi av samme formel. Nå: `src/stoppFakta.js` (`retningGrader`) eier formelen, `_headingDeg` delegerer, og `hvorErDu().til(stopp)` gir `{distM, retningGrader, retning}` for et vilkårlig stopp (samme regning som `hvorErDu().stopp` for det nærmeste). Detaljer bruker `til()`/`retningGrader` i stedet for egen avstand (`haver`) og retning. Test binder kartet og fakta til samme tall. **Ikke gjort, med vilje:** de øvrige `haver`-kallene (gangavstand, kø, filtre) svarer andre spørsmål enn «hvor er stoppet fra meg», og er ikke flyttet; ingen ordlyd er endret, så ingen nye skjermbilder. Ikke prøvd på telefon.

## 19. Status (v1.218.438): abonnement-migreringen målt først — og ikke gjort
Før flere skjermer ble byttet til `hvorErDu`-abonnementet (steg 6) ble render-tikket profilert i bygget app med emulert gange: selve tegningen (`_tegnAutoTavle` m.fl.) er ca. 22 ms av 8 s. Å bytte skjermer fra tikk til abonnement ville derfor ikke spart noe målbart, og ville gjort nedtellingene (som må tikke uansett) mer sårbare. **Ikke gjort, med vilje.** Det målingen derimot viste: `_callPoints` (parsing av stoppenes tider og kaikoordinater, per kall til `posAt`) sto for 1,06 s av 8 s (13 %). Nå parses hvert stopp én gang og huskes så lenge kai og tidsstrenger er like (`_callPunkt`, WeakMap, ny melding gir nytt punkt). Måling: siden ledig 6,6 → 7,6 s av 8 s; resten er under 100 ms. Ikke målt på ekte telefon. Abonnementet står til bruk når en skjerm får et reelt behov (f.eks. dyr kartoppdatering som bare skal skje når posisjonen faktisk har flyttet seg).

## 20. Status (v1.218.439): retningen til stoppet i Auto-stopphodet
«12 min å gå · mot nordøst» (`retningTekst`, `src/stoppFakta.js`, fra `hvorErDu().til(stop)`). Tom når du står ved stoppet (< 50 m), er i fart, er om bord, eller retning mangler — da hjelper den ikke. **Ikke sett på skjerm:** sandkassen når ikke Entur, så stopp-listen er tom; dekket av en test som kjører `stopHeadHtml` med posisjon og stopp, ikke av skjermbilde. Ikke prøvd på telefon. Reisekort-kortet har egen tekstlinje og er ikke endret.

## 21. Status (v1.218.440): gangtiden regnes fra ro-punktet
Funnet: `walkMinsTo` — grunnlaget for «10 min å gå», «rekker / rekker ikke» og stripa — leste rå `state.homeLL` selv om `hvorErDu().ll` var gjort rolig i v1.218.433. Reprodusert: 10 m GPS-skjelving ga 13 m forskjell i gangavstand (637 mot 650 m). Nå `fromLL || hvorErDu().ll`: valgt sted ellers ro-GPS. En tydelig flytting slår igjennom etter ro-punktets 8 s. Ikke sett på skjerm (sandkassen når ikke Entur, så ingen rader å se); dekket av tester på tallene. Hvor ofte skjelvingen ga synlig blafring på ekte telefon er ikke målt.

## 22. Status (v1.218.441): ankomst → tilbake til GPS (`vurderAnkomst`, `sjekkAnkomstValgtSted`)
Når du valgte et sted mens du var et annet sted, og GPS nå står innenfor 100 m av det (nøyaktighet ≤ 50 m, ikke grå) i 30 s, faller appen tilbake til GPS: valgt sted slettes (tikket i scheduler kaller `sjekkAnkomstValgtSted`). Valgte du stedet du sto på (ankeret nærmere enn 300 m), er det et bevisst valg — f.eks. fordi GPS tok feil — og tas ikke bort. Ingen måling (ingen GPS, grå) avgjør ingenting. Sett i bygget app (emulert GPS på stedet, lagret anker hjemme): linja «Du har valgt: Jernbanetorget» står i ca. 24–30 s og forsvinner, valgt sted er slettet fra lagringen. **Ærlig:** bryteren skjer uten melding (linja går over til vanlig GPS-linje); en liten bekreftelse kan vurderes. Ikke prøvd på telefon eller ekte gange. Første testkjøring tok feil av skriptet mitt (500 m-gangen satt igjen), ikke av appen.

## 23. Status (v1.218.443): kommune- og fylkesnummer som nøkkel i «hvor langt»
`rekkeviddeFor` sammenlignet kommuner på navn alene. Reprodusert: Våler (Østfold, 3019) og Våler (Innlandet, 3420), 143 km fra hverandre, ble «lokalt». Nå `sammeKommune`: kommunenummer når begge har det (siste siffer-ledd i `locality_gid`), ellers navn **og** fylke; fylke sammenlignes likt på `county_gid`. Tallene leses i `src/api/kommuner.js` (`nummerAv`, `hentStedsinfo`, `hentHerInfo`) og sendes gjennom Auto-tavla og «ett bytte». Opptakene viser at Entur faktisk sender nummeret (f.eks. Øyer 3440, Innlandet 34). **Ikke dekket:** «kommune»-fasetten i «ett bytte» (`kommunerI`) skiller fortsatt på navn og kan slå sammen to kommuner med samme navn; eldre navn i hurtiglagrede svar. Ikke sett på skjerm (sandkassen når ikke Entur).

## 25. Status (v1.218.445): kommune/fylke som merke på raden (del 1 av «ta 1, 2, 4, 5»)
Avgangsraden i Auto-tavla får et dempet merke under fronten når endestoppet er utenfor nærområdet: «Drammen · regionalt», «Vestland · nasjonalt» (`stedMerke`, `src/rekkevidde.js`; `at-sted` i `tavleRad.js`). Ren informasjon, ikke et valg. Tomt lokalt, tomt når kommunen ikke er kjent (anslått), og navnet utelates når bussfronten alt sier det. Bygger på samme stedsinfo som «hvor langt» (hentes når «hvor langt» er aktiv, altså for «alle» og målområder). Ikke sett på skjerm (sandkassen når ikke Entur); dekket av tester på teksten og på radens HTML.

## 26. Status (v1.218.446): landsdel som liten fast tabell (del 2)
`src/landsdel.js` (`FYLKER`, `LANDSDELER`, `landsdelAv`): fylkesnummer → fylke og landsdel (Østlandet, Sørlandet, Vestlandet, Trøndelag, Nord-Norge), uten nettverk. **Inndelingen er en avgjørelse, ikke et faktum:** SSB-inndelingen med Telemark på Østlandet (Sørlandet = Agder) og Rogaland på Vestlandet. Nummer foran navn; delte gamle fylker (Viken, Troms og Finnmark, Vestfold og Telemark) gir null — vi gjetter ikke. Brukes av valget under «nasjonalt» (del 3). Ikke endret noe på skjermen alene.

## 27. Status (v1.218.447): andre trinn under «hvor langt» (del 3)
Under «regionalt» kommer en rad med kommuner og antall, under «nasjonalt» en rad med landsdeler (`områdeValg`, `iOmrådeValg`, `områdeRadHtml`). Ikke nye chipper i hurtigvalgene: et andre trinn under det filteret som alt finnes, så skalaene ikke blandes. Tallene regnes før området filtrerer (knappene hopper ikke), valget nullstilles når skalaen eller lista endres og huskes ikke, og raden vises bare når det er minst to å velge mellom (fra et vanlig Oslo-stopp er alt lokalt, og da står ingenting). Nøkkel er kommunenummer; rader uten kjent kommune (anslått) telles ikke. Stedsinfo hentes som før bare når «hvor langt» er aktiv, så ingenting hopper ved første tegning. **Ikke sett på skjerm** (sandkassen når ikke Entur): dekket av 10 tester på valg, HTML og kobling, med mutasjoner.

## 28. Status (v1.218.448): mine områder (del 4)
Områdene du ofte velger kan huskes: «☆ husk» vises på det valgte området i andre trinnet, huskede står først med ★, og en «mine»-knapp (bare når minst ett finnes i lista) filtrerer på unionen. Lagres i `t.mineOmråder` (høyst 50 id-er, tåler ødelagt lagring). **Ingenting forvelges automatisk** — det ville filtrert bort avganger uten at brukeren ba om det; «mine» er ett trykk unna. **Pull er ikke vist:** det finnes ingen tegn på at noen ønsker dette, så det er bygget lite og kan folds eller fjernes. Ikke sett på skjerm (sandkassen når ikke Entur).

## 29. Status (v1.218.450): situasjonsforståelse del A — én «i fart» og én «mot stoppet»
**«I fart»** (`docs/situasjonsforstaelse.md` §4–5): Auto limte `iKjøretøy` (om bord/sensor) på Kalman-farten i `fartKtx`, mens Rute, Detaljer og `geo.js` (`gangTil`, `isWalkActive`) leste bare Kalman-farten. Samme observasjon ga to svar (bussen står i kø: Auto «i fart, ingen gangtid», Rute «du går»). Nå eier `hvorErDu()` dommen: `fartFakta(fartMS, harValgtSted, iKjøretøy)` gir `iFart` og `gangGjelder`; `fartMS` er fortsatt den observerte farten (matching mot turer må ikke mates med en utledet fart: det ville gitt en sløyfe). `fartKtx` er fjernet. **Merk:** TUROPPTAK-linja i auto.js (v1.218.24) bruker nå den utledede `iFart`; med samtykke tas det altså også opptak når sensoren sier kjøretøy.
**«Mot stoppet»:** kommentaren i auto.js lovet at setningen «du går mot den» bruker samme `approach()` som rangeringen, men setningen og «bak deg»-sorteringen kalte `approach` rått, mens rangeringen (`stopWay`) spør konteksten først (om bord → «vet-ikke», stillestående → «står»). Reprodusert: om bord ga setningen «mot» og sorteringen «bak». Nå går alle via `stopWay`/`stoppRetning` (ETA bare ved «mot»); `approach(` står bare i de to. `whereAmI` (Underveis) er bevisst ikke flyttet: den svarer et annet spørsmål (hvilket stopp på linja som er neste).
Paritet: uten kontekst er svaret identisk med før. Ikke sett på skjerm (sandkassen når ikke Entur); røyktest i bygget app med emulert gange og kjøring ga ingen sidefeil. Ikke prøvd på ekte tur.

## 30. Status (v1.218.451): første ekte turopptak — «går» er en påstand om en god posisjon
Første ekte turopptak (linje 3, T-bane, Mortensrud–Hellerud og videre; 43 bilder over 11 min) er analysert lokalt og **ikke lagret i repoet** (koordinater og tidspunkt slettet etter analysen). Det er for lite til kalibrering (ca. 45 s reell kjøring, så en tidsluke på 332 s uten data — appen suspendert i bakgrunnen — og deretter posisjoner under bakken), men det viste tre ekte feilmønstre:
1. **«Går» sagt på søppeldata** (rettet her): under bakken ga posisjoner med ±395–1110 m og en fart på ca. 1,1 m/s `grunn: 'går'` i ca. 150 s mens brukeren satt på toget. `ombord()` sa «går» så snart Kalman-farten var under 10 km/t, uten å se på siste fiks. Nå: er siste fiks upresis (> `OMBORD_MAKS_AVVIK_M`, 150 m) eller eldre enn `OMBORD_FERSK_MS` (20 s, **hypotese**), er grunnen `usikker-posisjon` (ukjent), ikke `går`. Uten `nå` fra kalleren vurderes bare nøyaktigheten. Auto sender `nå`. Ingen skjermkode grener på grunnen `går`; den leses bare av turopptaket (diagnostikk).
2. **Frosset posisjon gir frossen fart** (ikke rettet): samme fiks og tidsstempel gikk igjen i ca. 80 s, og farten sto fast på 5,58 m/s (Kalman føres videre opptil `FRAMSKRIV_MAKS_MS` = 3 min). «I fart» ble riktig bare ved et tilfelle.
3. **Hull etter bakgrunn** (ikke rettet, begrenset av plattformen): matching mot turen kan ikke gjenopptas før nytt spor (≥ 20 s) er samlet. Brukerens valgte reise (lås `reise`) holdt hele tiden, slik forrangen skal være.
`bevegelse`/`ferdsel` forkastet fiksene over 50 m og ga «ukjent» under bakken — bedre enn «går». Turopptaket (ett bilde per ≥ 5 s) er for glissent til å kalibrere dem, og gange/stillestående tas ikke opp; trenger tett spor eller en koordinatfri kalibreringsmåling (ikke bygget).

## 31. Status (v1.218.452): frossen fart — en fart uten fersk fiks er ukjent
Fra det ekte turopptaket (§30, funn 2): samme fiks og tidsstempel gikk igjen i ca. 80 s, og farten sto fast på 5,58 m/s. Kalman-filteret framskriver posisjonen med voksende usikkerhet, men **holder farten uendret** (ingen demping), og `fartNå` ga den i `FRAMSKRIV_MAKS_MS` = 3 min — mens posisjonen alt var «gammel» (grå prikk, ingen «rekker/rekker ikke») etter 60 s.
**Rettet (to deler):**
1. `kalman.js` `fartVed(f, nå, maksMs)`: null når fiksen er eldre enn `maksMs`. `geo.js` `fartNå` bruker `POS_STALE_MS` (60 s, **hypotese**, samme som posisjonens utløp: én definisjon av «gammel»). Posisjonens egen framskriving (prikken, «anslått ±N m») beholder 3 min.
2. `ombordLaas.js`: **ukjent fart er ikke stillstand.** `stilleFra` starter og bruddet («du gikk av») utløses bare på en kjent, lav fart; er farten ukjent, nullstilles stoppklokka. Uten dette ville gjettede/sikre låser i lange tunneler mistet grepet tidligere enn før (60 s + 3 min mot 3 + 3 min). Låser fra brukerens valg (`kilde: 'reise'`) er som før uberørt av fart. **Atferd:** en GPS-lås som ikke får fersk fiks, slippes nå først når fiksene kommer tilbake og viser kjent lav fart eller avvik, ikke på ukjent fart alene.
**Åpent:** `gangGjelder(null)` er fortsatt sann («gange antas»); det er forsvarlig fordi posisjonen da er grå, men det er ikke en egen tri-state. T-banetunneler kan vare lenger enn 60 s. Ikke prøvd på ekte tur eller i tunnel; ingen skjermendring å se. Røyktest i bygget app (gange, kjøring og 70 s uten fikser): ingen sidefeil.

## 32. Status (v1.218.453): situasjonsforståelse del C og D — `tur.bekreftelse` og merket «du sitter på …»
**C.** `turAv(snapshot)` i `src/ombordTilstand.js` (ren) gir `{ nøkkel, linje, front, bekreftelse }` eller null, og er med i `hvorErDu().ombord.tur`. `bekreftelse`: **bekreftet** når låsen er `sikker`, `valgt` eller `reise` (brukerens startede reise); **sannsynlig** når låsen er `gjettet`, eller dommen er «ombord» med nøyaktig én kandidat uten lås ennå; **ukjent** for en lås-kilde vi ikke kjenner (ukjent er ikke ja). Ingen tur identifiseres ved tvil (`ombord-tvil`), «vet ikke» eller flere kandidater. Låsen går foran dommen.
**D.** Merket (`src/ui/turMerke.js`): «du sitter på 3 mot Kolsås» (bekreftet) og «ser ut som du er på 3 mot Kolsås» (sannsynlig), med × som avviser turen i den delte tilstanden (samme som × i Auto-reise). **Produkteierens valg: bare merke** i Rute (`#board-tur`) og Reisekort/Auto-kort (`#rk-tur`, bare i kortform) — ingen rader skjules, ingen navigasjon. Skjult når brukeren har startet en reise (`state.jny`; den har sitt eget merke i `ui/chip.js`). Auto-reise, Reise og Underveis har ikke elementet (de viser dette selv). Tegnes sentralt fra scheduler-tikket og byttes bare når teksten er en annen.
Verifisert: 12 tester (alle lås-kilder, dommer, escaping, jny-skjuling, avvisning, kobling i HTML/CSS/scheduler/geo) og fire mutasjoner. Merket er sett i lys og mørk modus som statisk HTML med den bygde CSS-en, **ikke i selve appen** (sandkassen når ikke Entur, så ingen tur kan gjenkjennes der) og ikke på ekte tur. Rute-plassering (under gangtid) og Reisekort-plassering (under stripa) er ikke prøvd på ekte skjerm.

## 33. Status (v1.218.454): situasjonsforståelse del B — bevegelse og modus som data
`hvorErDu().bevegelse` = `{ tilstand: 'stationary'|'moving'|'unknown', modus: 'walking'|'vehicle'|'unknown', modusKilde, sikkerhet, grunn }`, fra den felles konteksten (`bevegelse.js` → `ferdsel.js` → `ferdselVurdering.js`, med ekstern om bord-dom og brukersvar). Aldri null; alt kan være `unknown` (ukjent er aldri «står stille» eller «går»); utløpt posisjon gir alt ukjent; svaret er en kopi. **Ingen skjerm leser det ennå** (bevart av en test): tersklene er hypoteser fra simulering, og ett ekte turopptak er for lite til å kalibrere dem (§30). Neste skritt er tett spor eller en koordinatfri kalibreringsmåling. Fartsbegrepet er uendret: `iFart`/`gangGjelder` (del A) er fortsatt dommen skjermene bruker. Tidskonstantene er samlet i en oversikt i `docs/situasjonsforstaelse.md` §11. To reserver (`|| 'unknown'`) er ikke dekket av tester fordi konteksten alltid fyller inn `unknown`; de er forsvar, ikke funksjon.

## 34. Status (v1.218.455): situasjonsforståelse del E og F — adapteren foldet inn
`src/brukertilstand.js` er slettet. Faktaene (`harPosisjon`, `posisjonGrå`, `harValgtReise`, `reisefase`, `venterPåValgtReise`, `omBordPåValgtReise`, `ombordDom`) og den avledede fasen (`på-reise` | `venter-på-reise` | `fri`) er den rene `reiseFakta` i `src/reisefase.js`, og alle leser dem ÉN vei: `hvorErDu().reise = { fakta, fase }`. nav.js («sitter du på en valgt reise, er Rute ikke stedet») bruker `hvorErDu().reise.fakta.omBordPåValgtReise` bak en vakt som aldri lar en feil stoppe en navigasjon.
**Stille feil rettet:** adapteren (`hentBrukertilstand`) hadde siden v1.218.428 en manglende `hvorErDu`-import; `ReferenceError` ble svelget, så posisjon- og om bord-faktaene var alltid tomme i produksjon (ingen synlig skade: nav.js leste bare reisefaktaene). Reprodusert først, og nå dekket av tester på produksjonsstien (posisjon, gammel posisjon, valgt reise, delt dom; fire mutasjoner, hvorav én overlevde til jeg la til bytte/framme).
E: avgjort av D (merke); F: se `docs/situasjonsforstaelse.md` §12. Ikke sett på skjerm (ingen skjermendring); røyktest og ekte tur ikke prøvd.

## 35. Status (v1.218.456): Reise som kanonisk skjerm — trinn 0 (paritetsmatrise)
Retning (produkteier): én situasjonsbevisst Reise (`src/views/reise/`), ikke Reisekort + Auto-kort ved siden av hverandre. Trinn 0: `docs/reise/paritet.md` — hver Auto-kort/Reisekort-funksjon mot Reise (har / egen / mangler / auto-reise / vurderes), låst av `tests/reise/paritet.test.js`. **Funn:** Reisekortet og Reise har to definisjoner av «anbefalt» (`velgAnbefalt` mot `tilbudPerModus`); må bli én i trinn 3. Størst gap er oppdagelsen før reisen (målområder, «hvor langt», rad-merker, «rekker ikke»-fold, valgt sted-spørsmålet). Utdatert dokumentasjon i `docs/reise/` rettet (ombord er koblet). Ingen atferd endret.

## 36. Status (v1.218.457): Reise som kanonisk skjerm — trinn 1 (én inngang)
«Reise» er et fjerde valg under «når du åpner appen, vis» (`t.startSkjerm = 'reise'`). Når det er valgt: appen åpner i Reise (`landingChoice` → `'reise'`, bak pågående reise/delt lenke/Utflukt som før), Reise står i menyen, og `navTo('v-reisekort'|'v-autokort')` åpner Reise mens de to menypunktene skjules (`reiseSomHoved()` i `ui/nav.js`; omdirigering, ingenting slettet). **Standard er uendret** (`startSkjermPref()` → Reisekort). Tester: `tests/reise/enInngang.test.js` (mutert: uten omdirigeringen faller testen). Ikke prøvd på ekte telefon eller med ekte Entur-data.

## 37. Status (v1.218.458): Reise som kanonisk skjerm — trinn 2 (felles aktiv avgang)
Navnet de to sidene deler er turen (`serviceJourney.id`, `turId` i `views/reise/inngang.js`). En avgang valgt i Auto/Rute (`state.sel`) følger med inn i Reise ved innstegning: `valgtFraTur` bygger `valgt` av samme rad og `byggValgt` som et trykk; er turen ikke blant stoppene Reise viser, påstås ingenting. Ett forsøk per tur, så «avvelg» står. Reise skriver fortsatt ikke `state.sel`. **Ikke gjort:** motsatt vei (valg i Reise synlig i Auto-radene) venter på felles tilbudsmodell (trinn 3). Ikke prøvd på ekte data.

## 38. Status (v1.218.459): Reise som kanonisk skjerm — trinn 3a (brukeren velger hva «anbefalt» optimaliserer for)
Bestilt: «la bruker bestemme». `src/anbefaling.js` har nå kriteriene `tidligst-framme` (standard, som før) · `første-du-rekker` · `mest-margin` (mest tid før du må gå), lagret i `t.optimaliser` (`lesOptimalisering`/`lagreOptimalisering`), valgt i Innstillinger («anbefal meg avgangen som gir»). Auto-kort bruker det i `velgAnbefalt`; begrunnelsen på kortet følger kriteriet. Alle avgangene står fortsatt i lista. **Ikke gjort ennå:** Reise sin «anbefalt» (foretrukket modus i `views/reise/tilbud.js`) leser ikke kriteriet — det er neste del av trinn 3 (rader uten ankomst i Reise må få `ank` først). Ikke prøvd med ekte data.

## 39. Status (v1.218.460): Reise som kanonisk skjerm — trinn 3b (Reises «anbefalt» = samme definisjon som Auto-kort)
Reise velger nå «anbefalt» med `velgAnbefalt` fra `src/anbefaling.js` (ren) og kriteriet brukeren har valgt (`t.optimaliser`, lest i adapteren via `src/anbefalingValg.js` og sendt inn som `inn.optimaliser`). Ankomst er bare til et av dine vanlige mål (`radAnkomst`, som Auto); ukjent ankomst rangerer aldri, så uten vanlige mål er resultatet som før (første du rekker). **Atferdsendring:** med vanlige mål og ≥2 rader med kjent ankomst anbefaler Reise nå tidligst framme, ikke første avgang. Foretrukket modus begrenser kandidatene; kriteriet velger blant dem. Uten god posisjon betyr «mest margin» ingenting og gir første avgang. Lagringen ble flyttet ut av `anbefaling.js` så Reises modell forblir ren. Ikke prøvd mot ekte Entur-data.

## 40. Status (v1.218.461): Reise som kanonisk skjerm — margintekst og «oppdatert»-tid (trinn 3c/4)
Reises anbefalte kort har nå samme margintekst som Auto-kort (`marginTekst`: «Går du om N min, rekker du med ca. M min margin»; anslått gangtid og gammel posisjon sies som usikre). Alternativlista har «oppdatert HH:MM» / «oppdatert for N min siden · trykk ↻» / «frakoblet · tidene er fra …» (`src/oppdatert.js`, én definisjon som Auto-kortet også bruker; ukjent hentetid påstår ingenting). Bestilt av produkteier (punkt 8). Ikke sett på ekte data; stilen (`.rs-margin`, `.rs-oppdatert`) er ikke sett på skjerm.

## 41. Status (v1.218.462): Reise — «avganger du ikke rekker» foldes (trinn 4)
Med god posisjon (rekker-definisjonen i `situasjon.js`) står avganger du ikke rekker i en sammenfoldet «N avganger du ikke rekker» under lista (`alternativer.ikkeRekker`, `#rs-ikke`), ikke blandet med de du rekker. Ingenting slettes. Uten god posisjon vet vi ikke, så ingenting foldes. Er alt «rekker ikke», sier lista det i stedet for «ingen avganger». Ikke sett på skjerm eller ekte data. **Gjenstår i trinn 4:** «gå hit»-rad (krever reisemål i Reise), filtervalg bak foldlinje, kartmerker/-navigasjon, målområder/«hvor langt», stedMerke/retningsord, valgt-sted-spørsmål.

## 42. Status (v1.218.463): Reise — filtervalg bak én foldlinje (trinn 4)
Retningsknappene og sorteringen i Reise ligger i en lukket fold «Retning og sortering: <valgt>» (`details.rs-valgfold`, navn `reise-valg` i `ui/fold.js`, åpen/lukket huskes). Det valgte står i linja, så ingenting skjules uten at du ser hva som gjelder; kartfilter-merknaden står utenfor folden. Ikke sett på skjerm. **Gjenstår i trinn 4:** stedMerke/retningsord på radene (kommune/fylke krever stedsinfo for endestopp i Reise), målområder/«hvor langt», valgt-sted-spørsmål, «gå hit», kartmerker/-navigasjon.

## 43. Status (v1.218.464): Reise — valgt avgang på kartet, ÉN lapp (trinn 4, kartkonsept)
Konsept for ryddig kart (følger `docs/kartregler.md`: ett tema, ro): når en avgang er valgt (før start), er temaet den valgte reisen. Linja tegnes fra påstigning til valgt avstigning (rette streker mellom stoppene turen alt har koordinater for) med ÉN fast lapp ved enden: «<stopp> · 73 mot Ryen · framme 20:31». Ingen lapper for andre linjer. Bytter du avstigningsstopp, flytter lapp og linje seg (`kartFakta`, `valgt.stopp` har nå koordinater; lappen er med i `geometriSignatur`). Ikke gjort (egne valg): linjemerke ved ende for ikke-valgte linjer og navigasjon langs linja — bevisst utelatt for ro. Ikke sett på skjerm (sandkassen laster ikke kartfliser).

## 44. Status (v1.218.465): Reise — «hvor langt» og kommune/fylke-merke på radene (trinn 4), delt stedsinfo
Kommune/fylke for endestoppene og «her» hentes nå av én delt modul (`src/stedsinfo.js`: `sikreStedsinfo`, `radRekkevidde`, `endestopp`), brukt av både Auto-tavle og Reise — én definisjon i stedet for to. Hvert endestopp spørres bare én gang (tak: antall nye stopp, ikke tetthet); ukjent stedsinfo gir «ukjent» og ingen merke. Reise: radene får merket («Drammen · regionalt», bare utenfor nærområdet), og «hvor langt»-knappene (alle / nært / regionalt / nasjonalt, med tall før filteret) står i filterfolden når det er noe å velge mellom; trykk filtrerer lista. **Ikke gjort:** andre trinn (kommune/landsdel) og «mine områder» i Reise, retningsord («mot nordøst»), valgt-sted-spørsmål, «gå hit». Ikke prøvd mot ekte Entur-/kommune-API (sandkassen når dem ikke).

## 45. Status (v1.218.466): Reise som kanonisk skjerm — trinn 5 (etter reisen)
Det meste av «under og etter» fantes alt i Reise (ONBOARD/TRANSFER/ARRIVING med `journeyStrip`, COMPLETED med «Du er framme!», beregnet vs bekreftet avstigning, «Finn neste reise», Utflukt/Rute, «Reisemuligheter herfra»). Nytt her: COMPLETED viser «Mot sentrum» og «Hjemover» fra der du står nå som rader over lista (`alternativer.snarveier`, bare grupper med innhold; samme rader og `onVelg` som i DISCOVER), så neste mulighet ligger der du er, uten å lete. Reisen avsluttes fortsatt ikke av klokka alene (uendret). Ikke sett på skjerm eller ekte tur. **Gjenstår:** scenariotestene (trinn 6) og validering på ekte turer før standardvalg (trinn 7).

## 46. Status (v1.218.467): Reise som kanonisk skjerm — trinn 6 (ni akseptansescenarioer)
`tests/reise/scenarioer.test.js`: åpne stille, åpne gående (gangtid, «du rekker den», margin), velge avgang, mistet GPS midt i reisen (reisen består, ingen «gå nå»), sannsynlig om bord med tvil (sies «usikker»), bytte (+ knapp overgang), avstigning nær målet, avslutning uten ny automatisk reise (COMPLETED består, beregnet ≠ bekreftet) og nye muligheter etter ankomst. Alle på modellnivå med konstruerte fakta (kjeder via `avgjør` + `bygg`); **ikke** på ekte turer, ekte GPS eller ekte Entur-data — det er trinn 7 sin validering. Mutert: uten margin og med «tvil → bekreftet» faller scenarioene.

## 47. Status (v1.218.468): Reise — valgt-sted-spørsmålet og retningsord
**Valgt-sted:** Reise har `#rs-valgtsted` (over bunnflaten) som tegnes av den delte `ui/valgtStedSpm.js` — samme spørsmål og samme håndtering som Auto, Rute og Underveis («Gå tilbake til posisjonen din?» med «posisjonen min»/«behold»); tomt og skjult når det ikke er noe å spørre om. Uten dette kunne Reise vise avganger og gangtider fra et sted du forlot for lenge siden uten å si det. **Retningsord:** stopphodet sier «N min å gå · mot nordøst» (`retningTekst` fra `stoppFakta.js`, samme regning som Auto; tomt nær stoppet (<50 m), i fart eller om bord). Ikke sett på skjerm eller ekte tur.

## 48. Status (v1.218.469): Reise — bunnkortet følger Reisekort-standarden (trinnløst)
Rapportert: bunnkortet i Reise fulgte ikke standarden fra Auto-kort/Reisekort. Årsak: Reise hadde egen variant med tre faste trinn (peek/halv/full), sveip som snapper og start kompakt; Reisekort er bestilt (v1.218.396) som trinnløst («trekkes opp trinnløst … ikke i steg slik som i Reise»). Nå deler de regler og lagring: `byggBunnflate` bruker `klemKortHøyde`/`høydeVedDrag`/`erDrag` og konstantene fra `ui/reisekort.js` — trinnløs høyde som følger fingeren, ett dra-felt (håndtak + topp) med terskel `RK_DRAG_TERSKEL_PX`, klikk etter drag svelges, tastatur som slider (±48, Home/End), laveste høyde = håndtak + topp (målt), høyeste 90 %, start 50 %, og høyden huskes i SAMME nøkkel (`t.reisekortH`) — én preferanse. `data-trinn` (peek/halv/full) er nå et utledet navn på høyden (CSS for kompakt toppkort). **Atferdsendring:** Reise åpner på halv høyde (som Reisekort), ikke kompakt; «Mot sentrum»/«Hjemover» åpner kortet bare hvis det er lavt. Ikke gjort: kartets verktøysøyle (`--rk-h`, `rk-trangt`) følger ikke Reise-kortet ennå. Ikke sett på skjerm eller på telefon (sandkassen laster ikke kartfliser) — drag og scroll må prøves på en ekte telefon.

## 49. Status (v1.218.470): Reise — bunnkortet flimret (skjermopptak)
Rapportert med skjermopptak: Reise-skjermen flimret mellom det kompakte oppsettet (uten «Velg denne») og det utvidede. Årsak (min egen, fra v1.218.469): navnet (peek/halv) ble utledet av høyden mot den MÅLTE laveste høyden (håndtak + topp), men toppen er lavere i det kompakte oppsettet enn i det utvidede — målingen avhenger av navnet, og navnet av målingen. Med en husket høyde nær det utvidede oppsettets laveste: utvidet → klemmes opp → «peek» → kompakt → laveste synker → «halv» → utvidet …, drevet av ResizeObserver. Reprodusert i `bunnflate.test.js` (feilet mot gammel kode), rettet: navnet vurderes bare ved brukerhandlinger (drag, tast, trykk, `sett`), med hysterese (`PEEK_HYSTERESE_PX`) ut av peek, og måling/resize endrer bare høyden — aldri navnet. Mutert: ResizeObserver som vurderer navnet på nytt får testen til å falle. Ikke prøvd på ekte telefon.

## 50. Status (v1.218.471): Reise — bunnkortet ER Reisekort-komponenten
Bestilt: «bruk samme tilnærming på bunnkortet på Reise som for Auto-kort og Reisekort». Reise hadde en parallell implementasjon (`views/reise/bunnflate.js`, slettet). Nå er det `ui/reisekort.js` `aktiverReisekort(…, 'reise')` (ny visning i `KORT_VISNINGER`, ny valgfri `blir` for elementer som står igjen som overlegg på kartet: hodebrikken `#rs-hode` og valgt-sted-spørsmålet `#rs-valgtsted`), slått på/av av `nav.show()` som for Valgt/Underveis. Reise-DOM er flatt i `#v-reise`: `#rs-kart`, `#rs-hode`, `#rs-valgtsted`, `#rs-topp` (hypotese, neste, innganger — står fast under håndtaket og er dra-felt) og `#rs-innhold-grp` (sammenligning, foran, forløp, alternativer — ruller). Alt det andre følger med fra komponenten: kartet fullskjerm bak, kartkontrollene over kortet (`--rk-h`), `rk-trangt`, innramming via `reisekortBunn()`, trinnløst drag, tastatur, delt høyde i `t.reisekortH`, ny `åpneKort()` (erstatter `sett('halv')`). **Flimmer:** kompakt toppkort ved lavt kort (`rk-lav`) styres nå av den ØNSKEDE høyden mot en FAST terskel (`RK_LAV_ANDEL` 45 %, minst `RK_LAV_MIN_PX` 340), avgjort før laveste høyde måles — aldri av en måling. Samtidig rettet: «Velg denne» ble skjøvet ut av skjermen i kompakt oppsett (margintekst som ekstra rutenett-celle; sett i skjermopptaket) — eksplisitt plassering i rutenettet. Sammenligningen per transportmiddel ligger nå i kortets innhold (synlig ved å dra opp), ikke i toppen. Sett i den ekte appen i Playwright (390 px, stubbet Entur): 25 målinger over 3 s ved 168/250/300/420 px viser stabile høyder, drag 445→605 px. Ikke prøvd på ekte telefon (berøringsdrag, scroll i kortet).

## 51. Status (v1.218.472): Reise v2 — kompakt radliste først
Rapportert: «Reise fungerer ikke. Alt for høye kort, omstendelig og lite effektivt.» Målt: toppen var 250–400 px (stopphode-kort med etikett, stort «GÅ NÅ»-hero, Anbefalt-pille, grunn, margintekst, gangtid-setning, «Velg denne», sammenligning per modus) og samme avgang sto opptil tre ganger. Produkteier valgte «radliste først». DISCOVER: toppen er nå BARE stopplinja («Bogerud · 7 min å gå · mot sør»; en dempet avviks-linje bare når marginen er usikker/stram) + retningsvalg (~100 px, laveste kort 168 px). Avgangene er selve kortet: anbefalt rad først med ★ (ikke egen pille/grunn-linje), «fra <stopp>» bare når raden går fra et annet stopp, **trykk på raden velger den** (ingen «Velg denne»-knapp). Søk er kompakt og står over radene; «oppdatert» og filtervalg ligger under; sammenligning per transportmiddel ligger nederst (foretrukket modus kan fortsatt settes der). Modellen (`neste.knapper`, `grunn`, `rik`, `sammenlign`) er uendret; bare presentasjonen er komprimert (`neste.stopplinje`, anbefalt først i `alternativer.rader`). Målt i den ekte appen (Playwright, 390 px, stubbet Entur): standardkort 394 px viser stopplinje, valg og første avgang + starten på neste; lavt kort viser stopplinje og valg med kartet over. **Ikke gjort ennå:** samme komprimering for SELECTED/APPROACHING/ONBOARD/TRANSFER/ARRIVING/COMPLETED (toppkortet der er fortsatt det høye) — tas etter at du har sett DISCOVER. Ikke prøvd på ekte telefon.

## 52. Status (v1.218.473): Reise — kompakte situasjonskort (valgt avgang og underveis)
Samme komprimering som «Finn» (§51) for SELECTED, APPROACHING, ONBOARD, TRANSFER, ARRIVING og COMPLETED. Målt i den ekte appen (Playwright, 390 px, stubbet Entur), toppen i px før → etter: valgt avgang 280 → 177, på vei 207 → 178, om bord 152 → 143, bytte 187 → 178, nærmer seg 132 → 126 (ferdig-kortet uendret ~367: egen jobb). Hva som er gjort: knappene står på ÉN rad (primær tar to tredeler, sekundær en tredel) i stedet for to store full-bredde-knapper; **«Avslutt reisen» er aldri primær** — den var den store knappen under «Gå av på Helsfyr» (reprodusert i `kompakteSituasjoner.test.js`) og er nå en liten knapp til høyre; forklaringen («under») er 12,5 px og kuttet etter to linjer; mindre luft rundt hero-raden, tittel 17 px, tettere statusbrikker over kartet. Modellen og teksten er uendret (ingenting er fjernet, bare gjort mindre). **Ikke gjort:** ferdig-kortet (COMPLETED) og at statusbrikkene over kartet fortsatt kan fylle tre rader under tilstanden «om bord». Ikke prøvd på ekte telefon.

## 53. Status (v1.218.474): Hjem — oversiktsflate (ny skjerm, valgfri)
Ny skjerm `#v-hjem` (`src/views/hjem/`: `modell.js` ren, `index.js` DOM, `style/hjem.css`), bestilt med to skjermbilder som mal. Rader: **øverst** profilknapp (generisk 👤 som åpner Innstillinger; ingen personopplysninger vises) + modus-chips (Alle · T-bane · Buss · Trikk · Tog · Båt); **Mest brukt** (2-kolonners fliser; `routeShortcuts` — samme definisjon som Rute/Auto); **Dine reiser** (karusell; eksisterende reiseplan, `api/plan.js` `reiser`, flere etapper, ingen ny lagring); **Nylige** (karusell, sist brukt først, «Vis alt» → Lagret). Pågående reise vises av den vanlige stripa over menyen; menylinja er den vanlige. Trykk på strekning kaller `_useRouteDir` (Auto-rute; Reise-med-strekning kommer i neste PR), reisekort åpner reiseplanen. **Modus-filter er ærlig:** vanehistorikken har ikke transportmiddel for eldre turer — med en modus-chip på vises bare det som HAR kjent modus og passer, og en merknad sier hvor mange strekninger uten kjent modus som er skjult (de vises under «Alle»). Neste PR lærer modus ved nye turer. Valgfri: menyknapp «hjem» (Innstillinger → menylinjen) og fjerde valg under «når du åpner appen, vis»; standard uendret. Sett i den ekte appen (Playwright, 390 px, stubbet data, mørk/lys). Ikke prøvd på ekte telefon; ekte vaner og reiseplan finnes bare der.

## 54. Status (v1.218.475): Hjem — Enturs ikoner og kombinasjoner i alle seksjoner
Bestilt: «Bruk ikonene eller kombinasjoner av ikonene fra Entur for enkel gjenkjenning i alle seksjoner.» Én definisjon i `src/ui/modusIkon.js`, bygd på `linjemerke.js` (Enturs ikoner fra @entur/icons og Linjes farger; ingen egne ikoner): **brikke** (glyf, hvit, på Linjes farge for transportmiddelet), **kjede** (kombinasjon i reisens rekkefølge med pil, maks 3 + «+N») og **klynge** (buss, T-bane, trikk og tog, dempet — «kollektiv»; brukes for «Alle» og når transportmiddelet er ukjent, så vi ikke påstår et bestemt ett). Brukt i: chips (brikke/klynge + tekst), «Mest brukt»-fliser (kjede; ★ som liten overlapp for lagrede), «Dine reiser»-kort (kjede av etappenes modi + linjemerkene med tilbyderfarge under), «Nylige»-kort, og merknaden om skjulte strekninger. **Læring:** `registrerReise` lagrer nå `modi` (transportmidlene på reisen, unike, bare kjente; regionbuss = buss) på vane-oppføringen når en reise startes (`journey.js` sender Enturs egne modus-verdier, ikke visningens «metro»-fallback); gamle oppføringer er uendret og viser klyngen til de er reist på nytt. Modus-filteret leser `modi` (flere modi → synlig under hver chip). Sett i den ekte appen (Playwright, 390 px, mørk/lys). Ikke prøvd på ekte telefon; ekte data får ikoner først etter nye turer.

## 55. Status (v1.218.476): menylinja — «Velg rute» som valg, og inntil fem menypunkter
Bestilt (med skjermbilde av «Velg rute»-skjermen, `#v-settings`: fra/til-skjemaet): «Legg opp til at bruker kan i innstillinger legge til denne skjermen i menylinjen. Og øk antall mulige menypunkter samtidig til 5.» `v-settings` er nå et menyvalg («velg rute», 📍) på linje med de andre (Innstillinger → menylinjen; lyser når skjermen er åpen). `MENY_MAKS` er 5 (var 3 siden v1.218.383); teller og sperringer i Innstillinger følger konstanten, og lagrede valg på 3–5 leses uendret. Den gamle på/av-standarden for dem som aldri har valgt selv er fortsatt høyst tre (`ARV_MAKS`), og standardmenyen er uendret (Auto-rute + Reisekort). **Trangt:** fem valgfrie + Underveis + de to faste knappene = åtte; ved sju eller flere synlige får menylinja klassen `app-nav--trang` (knappene deler bredden likt, 7,5 px etikett, faste knapper 44 px). Målt i den ekte appen (Playwright, mørk): alle åtte knapper innenfor bredden og hele etiketter på 360 px (42 px pr. knapp) og 390 px (47 px). Ikke prøvd på ekte telefon (hjem-indikator, ulike skjermbredder, trykkflater på 42 px er smale — øk ikke utover fem).

## 56. Status (v1.218.477): slett enkeltoppføringer i «Linjer du har bekreftet eller rettet»
Bestilt: la bruker slette enkeltoppføringer under Innstillinger → «Linjer du har bekreftet eller rettet i auto-reise, per holdeplass, hverdag/helg og tidsrom». Hver rad (en kontekst: holdeplass · hverdag/helg · tre-timersblokk) har nå en «slett»-knapp (`.mem-slett-linje`, med tilgjengelig navn «Slett svaret for <holdeplass · dag · tid>»); `glemLinjeSvarEn(nøkkel)` i `api/linjeSvar.js` fjerner bare den ene konteksten (false når den ikke finnes; ingen andre svar røres), visningen tegnes på nytt. Oversikten bærer nøkkelen (`nøkkel`). «Glem alle» finnes som før. Rader som er slettet påvirker ikke lenger hvilken linje auto-reise gjetter på det stedet og tidspunktet (svarene leses fra samme lagring). Lagringsnøkkelen (`t.linjeSvar`) og formatet er uendret. Ikke prøvd på ekte telefon.

## 57. Status (v1.218.478): Hjem i Reisefølges eget formspråk; slett enkeltsvar på «neste reise»
**Neste reise:** hver rad under «Svarene dine på neste reise» har nå «slett» (`glemNesteSvarEn(nøkkel)`; oversikten bærer nøkkelen mål · hverdag/helg · to-timersbøtte); andre svar røres ikke. **Formspråk (bestilt):** Hjem bruker en velprøvd struktur (chips · fliser · karuseller · rader) men uttrykket er Reisefølges eget, det samme som onboardingen og tavleradene: Bebas Neue-overskrifter (som onboardingens «NÅR DU MÅ GÅ»), mono-etikett «REISEFØLGE» øverst (10 px, bokstavavstand .14em, som «EKSEMPEL»), appens aksent (`--accent`, tema- og palettstyrt) på valgt chip, avrundet firkant (8 px) i stedet for piller, **aksentstripe i kortkanten som tavleraden** (fargen er første kjente transportmiddels, Linjes, ellers aksenten; `--stripe`), mono-sekundærtekst i `--text-soft`, stiplet ramme bare på tomtilstanden (som «eksempel»-kortet). Alt via designtokens (lys og mørk), ingen hardkodet farge. Sett i den ekte appen (Playwright, 390 px, mørk og lys). Ikke prøvd på ekte telefon; paletten brukeren har valgt (aksentfargen) styrer fargen.

## 58. Status (v1.218.479): standardmeny — Hjem · Velg rute · Auto-rute · Reisekort; referanser til andre apper fjernet
Bestilt (med skjermbilde av menyen): standardmenyen er nå **Hjem, Velg rute, Auto-rute, Reisekort** i den rekkefølgen (`MENY_STANDARD`, fire punkt; MENY_MAKS er 5). Gjelder profiler uten lagret menyvalg og uten gamle på/av-valg; lagrede valg og den gamle på/av-standarden er uendret. Auto-rute vises fortsatt først når onboardingen er besvart (som Rute), så en ny bruker ser Hjem, Velg rute og Reisekort til da. Åpningsskjermen er uendret (Reisekort) — menyvalg og åpningsskjerm er to ting. Alle omtaler av en annen app er tatt ut av kode, kommentarer, tester og dokumentasjon; menynavnet i Innstillinger er bare «Hjem». En tidsavhengig test (`utvalgDom`, «grunn» sier «hverdags…» eller «helg: …» etter ukedagen) er gjort uavhengig av dagen.

## 59. Status (v1.218.480): Hjem sto tom når appen åpnet på Hjem
Rapportert med skjermbilde etter v1.218.478: Hjem tom (bare bakgrunn og menyen). **Årsak (reprodusert i den ekte appen):** når Hjem er valgt som åpningsskjerm (Innstillinger → «når du åpner appen, vis»), kalte `main.js` bare `show('v-hjem')`, som viser skjermen men ikke tegner innholdet — innholdet tegnes av `_enter` (`window._startHjem`) som bare kjører ved trykk i menyen. Rettet: `main.js` starter Hjem etter `show()`. **Robusthet:** skadde oppføringer i lagrede lister (null, manglende/ugyldig dato) hoppes over i modellen og kan ikke lenger velte hele skjermen; en uventet feil gir en synlig melding med «Prøv igjen» i stedet for en tom skjerm. **Ikke forklart:** den hvite stripa under menyen på skjermbildet — `html`/`body` har bakgrunnen og full høyde i den ekte appen (målt: body = vindu = 844 px), så den kan ikke gjenskapes herfra; mulig årsak er nettleserens egen bunnlinje (Safari-fane) og ikke appen. Si fra hvis den fortsatt dukker opp når Hjem har innhold. Ikke prøvd på ekte telefon.

## 60. Status (v1.218.481): styr «Mest brukt» fra Innstillinger — slett enkeltvane og skjul fra Hjem
Spørsmål: «Hva styrer hva som finnes under Mest brukt?» **Svar:** `routeShortcuts` (`ui/favs.js`, samme definisjon som Rute/Auto) — stjernemerkede ruter (fast poengtillegg) pluss vanehistorikken (poeng = bekreftede turer), sortert på poeng og sist brukt; Hjem viser høyst 6 etter modusfilteret. Før denne versjonen kunne Innstillinger bare vise vanene og «glem alt». **Nå:** (1) hver vane i oversikten har «slett» (`glemVane(nøkkel)`; andre røres ikke). (2) Ny liste «Strekninger på Hjem» med «skjul fra Hjem» per strekning (kandidatene er de samme som Hjem bygger av) og «vis igjen» for de skjulte (`api/hjemSkjult.js`, `t.hjemSkjult`, bare to stedsnavn pr. oppføring). Skjult gjelder «Mest brukt» og «Nylige» på Hjem og rører ikke vaner, favoritter eller rangeringen i Auto/Rute. Nøkkelen (`strekningsnøkkel`) har én definisjon som Hjem og skjul-listen deler. Ikke gjort: «fest øverst» (stjernemerking i Lagret gjør det i dag). Ikke prøvd på ekte telefon.

## 61. Status (v1.218.482): «beste stopp» er den ene rangeringen overalt; antall retninger veier med
Bestilt: appen skal bruke «beste stopp»-logikken nær brukeren, og antall mulige reiser og retninger fra et stopp skal veies fremfor nærhet isolert. **Funn:** Auto-tavle og Reise brukte `rankStops` (avstandsbånd → hvilken vei du går → vane → viktighet innen gangbåndet), men Velg rute («fra»), Utflukt-start, Utforsk, Fritid og tavlas fallback tok rått nærmeste (`state.nearestStation = stops[0]`). **Nå:** rangeringen er flyttet til `src/besteStopp.js` (`auto.js` re-eksporterer), med `rangerStopp` (rankStops + faste stopp) og `besteStoppNå()` som alle de nevnte flatene leser; den henter i det stille tilbudet (avganger og retninger neste time) for de åtte nærmeste stoppene, husket per stopp. Viktighet har fått **ulike retninger neste time** (`destinationDisplay.frontText` i samme spørring) rett etter avganger neste time og før døgn, linjer og plattformer. Nærhet avgjør fortsatt når du står ved stoppet (≤ 100 m) og utenfor gangbåndet (som skalerer med stedet). **Bevisst uendret:** «fra stasjon» i Innstillinger (nærmest først) og `hvorErDu().stopp` (fakta om nærmeste stopp). **Ikke gjort:** retningsvalget (Mot sentrum/Hjemover) i Reise teller ikke avganger per retning ved stoppvalget — Reise kjenner ikke retningenes avganger før stoppet er valgt (Auto bruker tavlas allerede hentede avganger); bare «ulike retninger» gjelder der. **Ikke verifisert:** at Entur godtar `destinationDisplay { frontText }` i `stopPlaces.estimatedCalls` (sandkassen når ikke API-et; avvises feltet, faller spørringen tilbake til uten avganger som før), og ingenting prøvd mot ekte data eller på telefon.

## 62. Status (v1.218.483): onboarding-evalueringsloop, runde 1
Bestilt: en kontinuerlig loop (Kartlegg → Evaluer → Friksjon → Forslag → Verifiser → Evaluer på nytt) som vurderer om funksjonene bidrar til en innebygd onboarding. **Instrumentet:** `docs/onboarding-evaluering.md` (brukerreise per persona og fase, funksjonsinventar med dom «finner/forstår/verdi», friksjonslogg, iterasjonslogg), bundet til koden av `tests/onboardingEvaluering.test.js` (ny skjerm uten rad = rød test) og scenariotester i `tests/onboarding/reisene.test.js`. **Runde 1:** 17 skjermer kartlagt, 7 friksjoner (F1–F7). Rettet to, begge reprodusert først: **F1** Hjem uten historikk var en blindvei («dukker opp etter hvert») — nå forklaring og knappen «Velg en rute»; **F2** Innstillinger sa «opptil tre valg» mens menyen tar fem — tallet leses nå fra `MENY_MAKS`. **Ærlig om målingen:** dommene er ekspertvurdering mot kode, tester og skjermbilder; appen har ingen telemetri og sandkassen ingen ekte brukere, så ingenting er målt på folk. Neste: F3 (hint til eksisterende brukere om ny meny), F7, F6, F5; F4 (tre innganger til lignende ting) trenger din beslutning.

## 63. Status (v1.218.484): onboarding-loopen går parallelt med utviklingen
Bestilt: loopen skal «alltid gå parallelt med at vi utvikler». Den kjørte før bare når noen bestilte en runde. **Nå tre lag:** (1) *regelen* — ny seksjon i `AGENTS.md` (lastes i hver sesjon): hver endring som rører brukerflate svarer på finner/forstår/verdi, oppdaterer inventar og friksjonslogg, og skriver utfallet som linja «Onboarding: …» her og i PR-teksten; (2) *porten* — `tests/onboardingEvaluering.test.js` feiler hvis en statusseksjon fra § 63 mangler «Onboarding:»-linja, eller hvis iterasjonsloggen er mer enn 10 versjoner bak `package.json`; (3) *rutinen* — skillen `/onboarding-sjekk` (fem trinn før commit) og en PR-mal med et eget Onboarding-punkt. **Ærlig:** porten sikrer at vurderingen *gjøres og skrives ned*, ikke at den er riktig; kvaliteten avhenger fortsatt av at ekte brukere/testere prøver appen. En periodisk (f.eks. ukentlig) full runde som planlagt oppgave er ikke satt opp — si fra om du vil ha den.
Onboarding: ingen ny brukerflate; dette er prosess og port. Neste runde følger F3 → F7 → F6 → F5 (F4 trenger din beslutning).

## 64. Status (v1.218.485): Hjem viser bytte og begge transportmidler på reiseplan-kort
Rapportert med skjermbilde: en lagret reise Mortensrud → Jernbanetorget med T-bane 3 og buss 79 (1 bytte, Bogerud) sto på Hjem som «1 etappe» med bare T-bane-ikonet. **Årsak (reprodusert):** Hjem leste bare etappens første linje (`l.mode`/`l.line`), mens én lagret etappe selv kan ha en kjede med bytter (`etappeKjede`, som reiseplanen bruker). **Rettet:** modellen leser kjeden og bytter fra de samme funksjonene som reiseplanen (`etappeKjede`, `planBytter`), så kortet viser begge modus-brikkene, begge linjemerkene og teksten «1 bytte · Bogerud · 13:33» (eller «direkte»). «N etapper» er borte — det er et lagringsdetalj, ikke noe brukeren planlegger etter. Modus-filteret ser nå også transportmidler midt i kjeden. Ikke gjort: «Nylige» og «Mest brukt» (strekninger fra vaner) har bare de transportmidlene turene har lært. Ikke prøvd på ekte telefon.
Onboarding: Hjem · Dine reiser — *finner* ✔ (uendret), *forstår* ◐→✔ (bytte og transportmidler synlige uten å åpne kortet), *verdi* ✔ (vet hva som venter før trykk). Ingen ny friksjon; inventarraden for `v-hjem` oppdatert.

## 65. Status (v1.218.486): stoppets navn på kartsymbolet, samme trinn som de andre lappene
Bestilt (skjermbilde fra Reisekort): symbolet viste bussglyf, «gåtid: 1 min» og «81 · gå om 6 min», men ikke hvilket stopp det var. **Rettet:** navnet står nå på symbolet fra symbolnivå 1 (zoom ≥ 12, samme trinn som gåtid), over gåtid, og rydder sist av lappene (hvor før når). Gjelder Reise og Reisekort/Auto-kort (samme `stoppEtikettHtml`). **Regelen er én definisjon** (`NAVN_FRA_NIVÅ`, `stoppNavnSynlig`, `NAVN_FRA_ZOOM` i `ui/kartNivå.js`), og «må gjelde alle kart» er løst som en **revisjon per kart** i `docs/kartregler.md` («Stoppnavn og lapper»): de andre kartene har navnet i selve lappen (Rute, Valgt avgang, Reiseplan, Auto-tavle: navn og gangtid er én lapp med samme terskel) eller viser stoppnavn ved trykk uten stoppbundne lapper å følge (Underveis, Bytte); Fritid og Utflukt har ikke stopplapper. Flatebudsjettet (`SYMBOL_FLATE`) er økt for navnelinja. **Ikke gjort / uavklart:** Auto-tavlas stopplapp kommer først ved zoom 14 (bestilt i v1.218.66); sier du at den også skal komme ved 12 som i Reisekort, er det en bevisst endring av den bestillingen. Flatetallene er anslag, ikke sett mot ekte fliser eller på telefon.
Onboarding: Reisekort/Reise-kartet — *finner* ✔ (uendret), *forstår* ◐→✔ (symbolet sier hvilket stopp «gå om 6 min» gjelder), *verdi* ✔. Ingen ny friksjon; inventarrader for `v-reise`/`v-reisekort` er uendret i dom, iterasjonslogg oppdatert.

## 66. Status (v1.218.487): reiseforslag med bytter — steg 1: Reisekort/Auto-kort (hjemover og «alle»), slakere kriterium
Bestilt (skjermbilde fra Reisekort i «hjemover»): forslagsmotoren må foreslå reiser med bytter. **Funn:** reisesøk med bytte (`kombiRader`, `reiseTil.js`) fantes bare for «mot sentrum» og målområder; «hjemover» merket bare avganger herfra med «bytt på X»; «alle» (uten mål) søkte ikke; og en bytte-reise ble skjult med mindre den slo beste direkte. **Nå (Reisekort/Auto-kort):** (1) «hjemover» søker til første hjemover-stopp som egen bytteliste (hele reisen: linjer › linjer, «1 bytte · sted», gå om, framme); (2) «alle» søker til det du oftest reiser til (`routeShortcuts`, første mål med kjent sted; raden sier «til X»); (3) **slakere kriterium**: en bytte-reise vises også når den er opptil 10 min senere (`KOMBI_SLAKK_MIN`), merket «N min senere», «omtrent like tidlig framme» innen 3 min (aldri «2 min raskere», jf. v1.218.285), «N min raskere» når klart raskere; høyst 3 rader (`KOMBI_MAKS`). Som før er en bytte-reise med rader som slår lista «anbefalt» etter valgt kriterium. **Ikke gjort (steg 2):** Reise-skjermen (testere) har fortsatt ingen bytte-rader; «alle» bruker bare ett vanemål; hjemover bruker bare første hjemover-stopp. Ikke verifisert mot ekte Entur-svar eller på telefon (sandkassen når ikke API-et).
Onboarding: Reisekort/Auto-kort — *finner* ✔, *forstår* ✔ («1 bytte · sted», «N min senere» er fakta, ikke dom), *verdi* ◐→✔ (relevante alternativer finnes også uten direkte avgang). Friksjon F8 (logg): Reise mangler bytter — rettes i steg 2.

## 67. Status (v1.218.488): reiseforslag med bytter — steg 2: Reise
Steg 2 av bestillingen: Reise-skjermen (testere) foreslår nå reiser med bytte, ikke bare avganger fra stoppet. **Hva:** etter avgangene hentes ett reisesøk (`fetchTripFraPos`) fra der du er til målet valgt retning peker på — «mot sentrum» = sentrum, «hjemover» = første hjemover-stopp, «alle» = det du oftest reiser til (`vaneMål`, samme som Reisekort); områdevalg søker ikke. Resultatet vises som egne rader under avgangene («Reiser med bytte»): linjemerker › linjemerker, «1 bytte · Bogerud», gå om, framme, og fakta («N min raskere / omtrent like tidlig framme / N min senere», «til X» på «alle»). Samme regler som Reisekort: `kombiRader` med slakk 10 min, høyst 3 rader. Husket i 3 min per stopp og retning, aldri per posisjonsfiks. Trykk åpner hele reisen i avgangsdetaljene (`kombiKall` → `window.tap`, som Auto). Sier ifra når det letes («Ser etter reiser med bytte …») eller feiler («Fant ikke reiser med bytte nå»). **Ikke gjort:** bytte-rader er ikke med i «anbefalt»-valget i Reise (som i Reisekort er anbefalt en avgang herfra); «alle» bruker ett vanemål; områdevalg og søkefeltet søker ikke med bytte. Ikke verifisert mot ekte Entur-svar eller på telefon.
Onboarding: Reise — *finner* ✔ (rader under avgangene, ingen ny knapp), *forstår* ✔ (fakta, ikke dom), *verdi* ◐→✔ (alternativer uten direkte avgang). F8 rettet.

## 68. Status (v1.218.489): bytte-reiser i «anbefalt», og søkefeltet søker med bytte (Reise)
De to punktene som ble stående i steg 2. **Anbefalt:** `anbefaltRad` (Reise) legger reiser med bytte i samme `velgAnbefalt` som direkte avganger, med brukerens kriterium. Foretrukket modus du rekker slår alltid; en bytte-reise går foran en direkte bare når den er framme minst 3 min før (`KOMBI_MIN_GEVINST_MIN`, nå i `anbefaling.js` og delt med Reisekort-radene; `byttSlårDirekte`), eller når ingen direkte avgang finnes; andre kriterier («første du rekker», «mest margin») flytter den ikke foran en direkte du rekker. Toppkortet får da kjede («81 › 3 · 1 bytte · Bogerud»), «Gå om N min · framme hh:mm · N min raskere», grunn «Tidligst framme, selv med 1 bytte», og «Velg denne» åpner hele reisen; raden i «Reiser med bytte» har ★ og står først. **Søk:** «Søk etter reisemål» (≥ 3 tegn) slår opp stedet (`geocodeDest`, første treff, stedsnavnet vises) og søker reiser dit (`fetchTripFraPos`, direkte og med bytte, tidligst framme først, høyst 4) — «Reiser til <sted>» under avgangene; sier ifra ved leting, feil og ukjent sted. Gamle svar overskriver ikke nyere spørring. Teksten om å åpne Auto-reise er fjernet. **Ikke gjort / uavklart:** geokoderens første treff kan være feil sted (vi viser navnet; valg blant flere treff er ikke med); direkte avganger har bare ankomst til dine vanlige mål, så bytte-reisen sammenlignes bare når den er kjent (ellers beholdes direkte); områdevalg søker fortsatt ikke. Ikke verifisert mot ekte Entur/geokoder eller på telefon.
Onboarding: Reise — *finner* ✔ (søkefeltet var der; svaret kommer nå der brukeren ser), *forstår* ✔ («Reiser til <sted>», ★, fakta), *verdi* ✔ (ingen blindvei lenger: søk uten direkte avgang ga før «åpne Auto-reise»). Ingen ny friksjon.

## 69. Status (v1.218.490): Auto-rute foldes bort det du ikke rekker, som i Reisekort
Bestilt (skjermbilde fra Auto-rute): avgangene du ikke rekker sto som første rad i lista («-3 MIN · rekker ikke», gjennomstreket). **Nå** (Rute-kortet, `views/board.js`): avganger som er `missed` (rekker ikke, eller allerede gått) eller innstilt samles i **én lukket foldlinje over lista** — «N avganger du ikke rekker · M innstilt» (`ikkeTekst`, samme ordlyd som Reisekort) — og åpen/lukket huskes (`ui/fold.js`, `rute-ikke`). Radene slettes ikke; åpner du folden står de gjennomstreket som før. Har du ingen å rekke, står «ingen avganger du kan ta nå» over folden. **Én definisjon:** `ruteDel`/`ruteListeHtml` i `ui/tavleRad.js` (missed eller innstilt = «ikke», som `tavleDel`). Toppstripa «Neste avganger» er uendret. **Ikke gjort:** «rekker ikke» finnes bare der gangtid er kjent — uten den foldes bare allerede avgåtte rader. Ikke sett mot ekte Entur/gangtid eller på telefon.
Onboarding: Auto-rute — *finner* ✔ (uendret), *forstår* ◐→✔ (første rad er nå noe du kan ta; det du ikke rekker er der, ett trykk unna, og sier hvor mange), *verdi* ✔ (relevant først, aldri slettet). Ingen ny friksjon.

## 70. Status (v1.218.491): avgangssted endret — ⚠, det nye stedet og tidene dit
Bestilt (skjermbilde fra Reisekort, med utkast diskutert): når raden sier «rekker den ikke fra Mortensrud — rekk den på P. A. Holms vei», viste raden fortsatt tidene for Mortensrud. **Nå** (`ui/tavleRad.js`, samme rad i anbefalt-kortet, lista og «ikke rekker»-folden): `⚠` står **foran** avgangsstedet, som tegnes som vanlig (ikke-fylt blå sirkel) men med det NYE stedet og «ca.» når gangtiden er anslått; **tidene er for det nye stedet** (`endretSted`: avgang der, «gå om» for gangen dit, kortere reisetid; framme er uendret, samme tur); sporet vises ikke (ukjent på det nye stedet). **Forklaringen er foldet under trekanten** (lukket som standard; trykk på ⚠ åpner den uten å åpne raden; åpen-tilstanden overlever omtegningen hvert sekund). Teksten er den samme `rekkLinje` som Rute og avgangsdetaljene bruker, pluss «Tidene på raden gjelder <sted>». **Ikke gjort/antatt:** raden beholder sin plassering (anbefalt/liste/fold) slik `tavleDel` avgjør den — jeg flyttet den ikke ut av «ikke rekker»-folden; Rute og avgangsdetaljer bruker fortsatt bare teksten (ikke ⚠). Ikke sett mot ekte Entur eller på telefon.
Onboarding: Reisekort/Auto-tavle — *finner* ✔, *forstår* ◐→✔ (⚠ sier «her er noe annerledes», tidene stemmer med stedet raden viser), *verdi* ✔ (riktig «gå om» for riktig sted). Ingen ny friksjon.

## 71. Status (v1.218.492): «avgangssted endret» på alle skjermer, likt
Bestilt: «La alle skjermer vise dette fenomenet på samme vis.» Framstillingen (⚠ foran det nye stedet med ikke-fylt blå sirkel, tidene for det nye stedet, forklaringen foldet under trekanten) bor nå i **én modul**, `ui/endretSted.js` (`endretFraRekk`, `endretMerkeHtml`, `fraMerke`, klikk-håndterer), og brukes av: Reisekort/Auto-tavle og Reise (`tavleRad`), **Rute/Auto-rute** (`board.js`: avgang, nedtelling, «gå om» og klokke for det nye stedet; sporet vises ikke; raden regnes ikke som «gått» mens den kan nås lenger ned), **avgangsdetaljene** (`selected.js`: ⚠ i stedet for løs tekst, avgang og klokke for det nye stedet også i sekundtikket) og **Auto-reise** (`auto.js`). Forklaringsteksten er fortsatt `rekkLinje`, men står bare i folden. **Avgrensning:** Auto-reise-raden er en trommel av retningens tider fra DITT stopp; der får raden ⚠ og det nye stedet, mens trommelen (tidene fra ditt stopp) står som før. Kartlappen (`stoppLapp`) og «rekk den på X» på kartet er uendret. Ikke sett mot ekte Entur eller på telefon.
Onboarding: Rute, avgangsdetaljer, Auto-reise, Reisekort, Reise — *finner* ✔, *forstår* ◐→✔ (samme tegn og samme fold overalt: lært ett sted, forstått alle steder), *verdi* ✔. Ingen ny friksjon.

## 72. Status (v1.218.493): retningsvalget står før det det styrer — Reisekort og Reise
Spørsmål og beslutning: retningen («⇄ mot Oslo sentrum · velg retning») styrer anbefalt kort, «du ikke rekker», andre alternativer og bytteforslag, og står derfor nå **før** dem. **Reisekort/Auto-kort:** retningsfolden (`filterFoldHtml`) står rett under stopplinja, over anbefalt-kortet (Auto-tavle uten kort er uendret). **Reise:** hurtigvalget «Mot sentrum / Hjemover» (`#rs-innganger`) står i toppen over anbefalt-kortet (`#rs-topp` = hypotese, innganger, neste); den fulle foldlinja «Retning og sortering» (hvor langt, sortering, kartfilter) blir lenger ned, fordi den også rommer sortering og filter. Kortet er ~40 px lavere i Reisekort; fortsatt synlig uten skroll på 390 px (målt i skjermbilde-utkastet, ikke på telefon). Ikke sett mot ekte Entur/telefon.
Onboarding: Reisekort og Reise — *finner* ✔, *forstår* ◐→✔ (valget leses før det det bestemmer), *verdi* ✔. Ingen ny friksjon.

## 73. Status (v1.218.494): bare reiste strekninger på Hjem og i «Strekninger på Hjem»
Rapportert (Innstillinger → «Strekninger på Hjem», skjermbilde i tekst): «veldig mange strekninger som listes her, men som bruker ikke har reist.» **Årsak (reprodusert):** `routeShortcuts` (`ui/favs.js`) tok ALLE vaneoppføringer med fra og til, også de som bare var **startet** (`startet` > 0, `count` 0 — «på» trykket, aldri bekreftet reist, jf. v1.218.105: «å ha trykket på et kort er ikke det samme som å ha reist ruta»). De havnet med poeng 0 nederst i «Mest brukt» (og i skjul-lista, som ber om 50 kandidater), og `Hjem › Nylige` tok alle oppføringer sortert på sist brukt. **Rettet:** en vane teller bare med **bekreftet reise** (`count` ≥ 1; eldre oppføringer uten `count` teller som før); stjernemerkede (lagrede) står uten reiser — de er valgt, ikke utledet. Gjelder alle som leser `routeShortcuts` (Hjem «Mest brukt», skjul-lista, snarveiene i Rute/Auto) og Hjems «Nylige». Vanene i oversikten (Innstillinger → Vaner) viser fortsatt alt, inkludert «N× startet», så du kan slette. **Ikke gjort:** eksisterende data røres ikke (de uforsøkte ligger i lageret til de utløper etter 90 dager); har du mange uforsøkte som du vil bli kvitt nå, kan de slettes én og én under Vaner. Ikke sett mot dine data (de finnes bare på telefonen din).
Onboarding: Hjem og Innstillinger — *finner* ✔, *forstår* ◐→✔ («Mest brukt» betyr nå det den sier; skjul-lista er ikke full av ting du aldri har gjort), *verdi* ✔. Ny friksjon F9 (lista tok med uforsøkte strekninger) logget og rettet.

## 74. Status (v1.218.495): «beste stopp herfra» og anbefalt avgang er samkjørt
Rapportert (skjermbilde fra Reisekort): overskriften sa **Stenbråten (10 min)**, anbefalt-kortet sa «73 Brenna · **fra Mortensrud** · 12 min», og «Mortensrud er best». **Funn:** tre beslutninger brukte samme ord: *ankeret* (rangering: avstandsbånd → retning → vane → viktighet), *knutepunktet* (ankeret + nabostopp) og *anbefalt avgang* (over alle radene i knutepunktet). Overskriften leste ankeret, kortet leste anbefalingen — og ankeret hadde en feil: `pickStop` holdt det gamle stoppet når «gammel − ny avstand < 40 m», som er sant for ALLE utfordrere som er lenger unna (negativ differanse). Et bedre, men lenger unna stopp (Mortensrud: T-bane + buss) kunne derfor aldri overta det nærmeste (Stenbråten, bare buss) som ble valgt før tilbudet var hentet. **Konseptet nå (én regel, `src/besteStopp.js`):** overskriften = **stoppet den anbefalte avgangen går fra** (`velgHodeStopp`); uten anbefaling = ankeret. Ro: forrige anbefalte stopp beholdes til et annet gir ≥ 3 min tidligere framme (`ANBEFALT_STOPP_GEVINST_MIN`) eller det forrige ikke lenger rekkes. Ankeret: en nærmere utfordrer innen 40 m holdes (flimmervern); en lenger-unna utfordrer som rangeres først overtar etter 20 s (`PICK_HYSTERESE_MS`). Overskrift, gangtid, retningstekst og «ikke nærmeste»-merket følger det valgte stoppet i Reisekort/Auto-tavle; Reise gjorde dette fra før (stopplinja er den anbefalte radens stopp). **Ikke gjort / uavklart:** kartets fokus/gangrute og knutepunktet regnes fortsatt fra ankeret (`_stop`); Reise har ikke «forrige anbefalte beholdes»-roen; hysterese-tallene (3 min, 20 s) er hypoteser. Ikke sett mot ekte Entur/GPS eller på telefon — årsaken er funnet i koden og bekreftet med en konstruert fikstur.
Onboarding: Reisekort/Auto-tavle/Reise — *finner* ✔, *forstår* ◐→✔ (overskrift og kort sier samme sted), *verdi* ✔ (riktig gangtid til riktig stopp). Ny friksjon F10 (to kilder for «beste stopp») logget og rettet.

## 75. Status (v1.218.496): sjekk om en lagret reise med bytter går frem i tid — og reiseflyt-dokument
Bestilt (skjermbilde fra Lagret → Reiseplan: Mortensrud → Dr. Dedichens vei, 3 etapper, 2 bytter, marginer 2 og 4 min): initier et søk som finner ut om en slik reise kan gjennomføres frem i tid med rimelige overganger og akseptabel ankomst; finnes den, kan brukeren gjennomføre og/eller dokumentere flyten. **Hva:** på reiser med bytte i Lagret står «sjekk om reisen går frem i tid». Panelet (ikke egen skjerm) viser reglene regnet av originalen — bytte ≥ originalens minste (aldri under 2 min), høyst 15 min venting, reisetid høyst originalens + 15 min — og lar deg velge dag (neste hverdag, i morgen, lørdag, søndag, eller egen dato/tid; samme klokkeslett som originalen). Søket går først mot **samme linjer** (hvitliste, `fetchTripMedLinjer`), ellers alle reiser mellom stedene (merket «annen rute»). Hver reise måles: bytte-marginer per bytte, reisetid, ankomst. Fire utfall: **Reisen går** (beste + opptil 2 alternativer), **finnes, men ikke med rimelige overganger** (nærmeste forslag med årsak: «bytte på Hellerud: 1 min — knappere enn 2 min»), **ingen reise den dagen** (ruteplanen kan være upublisert så langt frem), **kunne ikke sjekke** (ukjent ≠ nei). **Gjennomføre:** *Åpne* (hele reisen i avgangsdetaljer) og *Lagre som planlagt reise* (etappene legges i Lagret/«Dine reiser» på Hjem for den dagen, uten dobbeltlagring). **Dokumentere:** *Del reiseflyt* / *Kopier* — dokument med hver etappe (tider, spor når kjent), bytte-marginer, ankomst og reisetid mot originalen, reglene søket brukte, når det ble sjekket («etter rutetid, Entur») og forbehold om sanntid. Modell: `src/reiseSjekk.js` (ren), panel: `src/views/reiseSjekkPanel.js`, lagring: `planReiseFraTrip` (`api/plan.js`). **Ikke gjort/ikke verifisert:** søket er ikke prøvd mot ekte Entur (sandkassen når ikke API-et; alt bygd på konstruerte svar i Enturs form) — spesielt hvor langt frem ruteplanen er publisert og at hvitlistesøket svarer slik; grensene (2/15/+15) er forslag, ikke justerbare i panelet ennå; «logg underveis» (planlagt mot faktisk) er ikke bygd; gjentakende reiser får ikke sjekken automatisk. «Går» betyr «går etter rutetid», ikke garantert på dagen.
Onboarding: Lagret/Reiseplan — *finner* ◐ (knappen står i reisekortet der reisen vises, men først når reisen har bytte), *forstår* ✔ (ingress med reglene, tydelig svar), *verdi* ✔ (fra «jeg har gjort denne reisen» til «går den på mandag?» uten å bygge den på nytt). Ny friksjon F11 logget (grensene kan ikke justeres).

## 76. Status (v1.218.497): «sjekk reisen frem i tid» sjekker nå ALLE etapper — etappe for etappe
Brukerens funn etter §75: «den sjekker kun siste etappe» (svaret hadde bare én etappe). **Årsak (i koden):** reisen ble søkt som ÉN spørring for hele strekningen, og vurderingen satte «går» på en reise med én kollektivetappe (ingen bytter = ingen marginer å bryte). **Nå:** `kjedeSøk` (`src/reiseSjekk.js`) spør hver etappe for seg — mellom etappens egne steder, bare på etappens egen linje — og kjeder dem: etappe 1 fra valgt tidspunkt (opptil 3 startavganger), neste etappe fra forrige ankomst **+ minste bytte-margin**; høyst 9 kall. Resultatet er en kjede med alle etapper, vurdert som før (marginer, ventetid, reisetid). **Vern i vurderingen:** `målReise.ok` krever like mange kollektivetapper som originalen; svar med færre/flere er `annen-rute` («Fant bare en annen reise (1 av 3 etapper) — ikke din reise»), aldri «går». Ny status `brudd`: en etappe uten avgang som rekkes → panelet viser etappene med ✔/✘/– og sier hvilken etappe som brøt. Panelet viser søkegrunnlaget i én dempet linje («Sjekket hver etappe for seg: 3, 2, 69 · mandag … fra kl. 06:48 · etter rutetid»). Helreisesøket er reserve når en etappe mangler linje-id eller sted — og er under samme vern. «Lagre som planlagt reise» lagrer alle etappene i kjeden. **Ikke verifisert:** ikke prøvd mot ekte Entur (sandkassen når ikke API-et); jeg har ikke sett svaret som ga én etappe — årsaken er funnet i koden og reprodusert med fikstur; kjedesøket er riktig uansett hva Entur ga, fordi hver etappe spørres for seg. En etappe kan bli «brudd» også når den bare går sjeldnere enn bytte-vinduet tillater (kjeden tar første avgang etter margin; en senere avgang prøves ikke utover de 3 startene).
Onboarding: Lagret/Reiseplan — *finner* ◐ (uendret, F11), *forstår* ✔→✔ (per-etappe-status med ✔/✘ og søkegrunnlag sier hva som ble sjekket; «annen reise» sies høyt), *verdi* ✔ (svaret er nå om DIN reise med alle etapper). Ny friksjon F12 (stille «går» på en reise med færre etapper) funnet av bruker og rettet.

## 77. Status (v1.218.498): «Dine reiser» spilles av — avgang eller ankomst innen valgt tid
Reisen på Hjem er en «spilleliste»: trykk på et «Dine reiser»-kort sjekker reisen **fra nå** (kjedesøket fra §76) rett under raden, uten å forlate Hjem. Samme panel (også i Lagret) har nå **Avgang / Ankomst innen** + «nå», neste hverdag, i morgen, lør, søn eller egen dato og tid. **Ankomst innen:** søker fra ønsket ankomst − reisetid − slakk og velger startavgangene nærmest ønsket tid; blant kjedene som holder velges den som kommer **senest** fram uten å passere (minst ventetid på målet); rekker ingen det, sier panelet hvor mange min etter ønsket tid den nærmeste er («ankomst 07:25 — 15 min etter ønsket 07:10»), aldri «går». Reiseflyt-dokumentet får linja «ankomst senest …». **Ikke gjort ennå:** reisen lagres fortsatt som dagens avganger (ikke som mal med ukedager); «Start reisen» fra Hjem-resultatet; ikke prøvd mot ekte Entur eller på telefon; «ankomst innen» henter høyst 6 avganger per etappe, så ved svært sjeldne linjer kan nærmeste start mangle.
Onboarding: Hjem «Dine reiser» + Lagret — *finner* ◐→✔ (kortet gjør noe når du trykker, ikke bare åpner en liste), *forstår* ✔ (Avgang/Ankomst innen med klokkeslett, svaret sier hva som ble sjekket), *verdi* ✔ (fra «lagret reise» til «går den i morgen, og kommer jeg fram innen 08:00?»).

## 78. Status (v1.218.499): Dine reiser som spilleliste — gjenta på ukedager, og panelet kan lukkes
**Panelet følger nå vanlig praksis for innfelte paneler** (brukeren kunne ikke lukke det): synlig **Lukk (✕, 44 px, aria-label)** øverst til høyre, **Esc** lukker, tittelen «fra → til» står øverst, panelet er en fokuserbar region (`role=region`) og fokus flyttes dit når det åpnes og tilbake til kortet når det lukkes; på Hjem lukker et nytt trykk på samme kort det også. I Lagret lukkes det av Lukk/Esc og knappen får `aria-expanded=false` igjen. **Gjenta:** reisen kan spilles av på faste dager — forhåndsvalg (hver dag/hverdager/helg) og ukedagsknapper som etappe-gjentakelsen fra §fra v1.218.167, men for HELE reisen (`settReiseGjentak` setter samme dager på alle etapper; `reiseGjentak` leser dem). Gjentakelse vises når reisen ligger i planen (også rett etter «Lagre som planlagt reise»). **Hjem:** kortet bruker `loadPlanNå` (neste forekomst, ikke en gammel dato) og viser «↻ hverdager». **Ikke gjort:** malen er fortsatt etappene fra planen (ikke et eget lager med «ønsket ankomst»); Hjem-kortets tekst oppdateres først ved neste tegning; ikke prøvd mot ekte Entur eller på telefon.
Onboarding: Hjem «Dine reiser» + Lagret — *finner* ✔ (Lukk er synlig og Esc virker; gjenta ligger i samme panel), *forstår* ✔ («Spilles av hverdager — samme klokkeslett», ↻ på kortet), *verdi* ✔ (reisen ligger klar på faste dager uten å bygges på nytt). Ny friksjon F13 (panelet kunne ikke lukkes) funnet av bruker og rettet.

## 79. Status (v1.218.500): sjekk-panelet holder seg i rammen, og «hold inne for å fjerne» på Hjem
**Overflyt (rapportert fra telefon):** i sjekk-panelet gikk Søk, Slå av gjentakelse, chips og dato-rad utenfor rammen. Årsak: rutenettet hadde én `auto`-kolonne, og tittelen (`white-space:nowrap`, lagt til i §78) presset kolonnen bredere enn panelet. Rettet med `minmax(0,1fr)` + `min-width:0`. **Målt** i Playwright (390 px, lang tittel): før 9 elementer utenfor panelets kant og sidebredde 400 px; etter 0 og 390 px. **Hold inne:** ~500 ms på et element i Mest brukt, Nylige eller Dine reiser åpner et bunnark («Fjern fra Hjem» / Avbryt; for reiser også «Slett reisen helt…» med egen bekreftelse). Fjern = **skjul fra Hjem** (reversibelt; vaner, favoritter og plan røres ikke; synlig igjen under Innstillinger → «vis igjen»), med «Angre» i 6 s. Bevegelse over 8 px avbryter (karusellen kan scrolles), klikket etter langt trykk undertrykkes, høyreklikk og tastatur (Delete/ContextMenu/Shift+F10) gjør det samme, Esc/Avbryt/utenfor lukker og fokus går tilbake. En dempet linje «Hold inne for å fjerne noe herfra» vises til gesten er brukt én gang. **Ikke verifisert:** ekte langt trykk på iPhone (haptikk, iOS-markering/callout — jeg har satt `-webkit-touch-callout:none` og `user-select:none`) — Playwright og jsdom emulerer pointer-hendelser, ikke iOS. Skjermbilde av selve arket ikke tatt.
Onboarding: Hjem — *finner* ◐→✔ (hint-linja til gesten er brukt; Innstillinger har «vis igjen»), *forstår* ✔ (menyen sier hva som skjer og at vaner/plan ikke røres), *verdi* ✔ (Hjem kan ryddes uten å gå til Innstillinger). Ny friksjon F14 (ingen vei å fjerne ting fra Hjem) og F15 (panelet gikk ut av rammen) funnet av bruker og rettet.

## 80. Status (v1.218.501): via-stopp i Velg rute gir ikke lenger en stille, tom liste
Rapportert: via-stopp i Velg rute ga «ingen resultater» (tom liste, ingen feil). **Funnet i koden:** feilstien håndterte Enturs avvisninger (400/413/422 → lett via-søk → reiser uten via), men et **tomt svar (HTTP 200 uten reiser) ble behandlet som et gyldig svar** — ingen fallback og ingen forklaring. **Nå:** tomt via-svar får samme trapp som en avvisning: (1) lett via-søk, (2) **via-kjede** (`src/viaKjede.js`): fra → via og via → til som to vanlige reisesøk, kjedet med minst 2 min på via-stedet (første halvdel: opptil 3 avganger, andre halvdel: første avgang som rekkes; høyst 4 søk), sammensatt til reiser merket «via X», (3) en **ærlig beskjed** over lista: «Entur fant ingen reise via X — reisene er satt sammen av fra → X og X → til», eller «Fant ingen reise via X i dette tidsrommet — stoppet ligger kanskje ikke på en rimelig vei mellom fra og til», eller (avvist) som før. Når Enturs via-søk avvises og det lette også feiler, prøves kjeden før «reiser uten via». Via-sted skrevet som fritekst uten treff gir «Fant ikke via-stedet «X» — velg et stopp fra forslagene» i stedet for «Ruta kunne ikke hentes». **Ikke verifisert:** Entur kan ikke nås herfra — at tomt svar er årsaken hos brukeren er en mistanke (passer med «tom liste»), ikke bevist; kjeden er riktig uansett hvorfor Enturs via-søk er tomt. Ikke bygd: en egen «Prøv uten via»-knapp (teksten foreslår det; brukeren fjerner via-feltet selv).
Onboarding: Velg rute — *finner* ✔ (uendret), *forstår* ◐→✔ (tom liste er byttet med en forklaring som sier hva som ble forsøkt), *verdi* ✔ (via-reiser vises nå selv om Enturs via-søk svikter). Ny friksjon F16 (via ga stille tom liste) funnet av bruker og rettet.

## 81. Status (v1.218.502): Reiseplan skalerer — mange reiser, hver med mange etapper
Bestilt etter skjermbilde (én reise med tre etapper fylte hele skjermen): Reiseplan må håndtere mange reiser, hver med mange etapper. **Nå:** hver reise er **én foldbar linje** (`<details>`, 44 px+): avreise, fra → til, linjekjeden som merker, «N bytter · M etapper» og hvor lenge til (oppdateres hvert sekund). **Bare den som gjelder nå er åpen** (pågående, ellers neste); brukerens eget åpne/lukk huskes (`fold.js`, samme som resten av appen). Etapper og handlinger (legg til etappe, sjekk frem i tid, slett) bor i folden; etapper er kompakte (tid og nedtelling på én linje). **Rekkefølge:** kommende etter avreise; **fullførte samlet i én lukket fold «Fullførte reiser (N)»**, nyeste først, så de ikke skyver det kommende ned. **Søkefelt** (sted/linje, alle ord må treffe) vises fra 6 reiser, med «Ingen reiser passer søket». Kartet viser fortsatt den neste. Modell: `src/planOversikt.js` (ren), visning: `plan.js`. Målt (Playwright 390 px, 8 reiser × 5 etapper + 2 fullførte): 0 elementer utenfor, lukket reise ~80 px mot én etappe på ~140 px før; skjermbilder lys og mørk tatt. **Ikke gjort / ikke verifisert:** ikke prøvd på telefon eller med ekte lagret plan; etappekortene er fortsatt ~100 px (hjørneknappene ↻ 🔔 × ligger i en egen rad) — en videre komprimering er ikke gjort; gruppering på dag (i dag/i morgen/senere) er ikke bygd; «slett alle reiser» er uendret.
Onboarding: Reiseplan (Lagret) — *finner* ✔ (neste reise er åpen, resten er én linje), *forstår* ✔ (linjekjede + «4 bytter · 5 etapper» + nedtelling i oppsummeringen), *verdi* ✔ (oversikt over mange reiser uten å scrolle gjennom hver etappe). Ny friksjon F17 (reiseplanen skalerte ikke) funnet av bruker og rettet.

## 82. Status (v1.218.503): «Dine reiser» — gjentakende eller generisk reise
Bestilt: i innstillingene for en reise i «Dine reiser» skal reisen enten være **gjentakende** (som før) eller **generisk** — uten konkret plan for når/hvor ofte — og kunne **aktualiseres som en enkeltreise** eller **skiftes til gjentakende**. **Modell:** tre tilstander av samme reise: *enkeltreise* (konkret dag), *gjentakende* (`gjentak.dager` på etappene), *generisk* (`generisk:true`; ingen plan; etappenes gamle klokkeslett er bare forslag). `settReiseType` / `reiseType` (`api/plan.js`); skifter rører bare den reisen og sletter aldri etapper. **Ingen lekkasje:** `loadPlanNå()` (plan-stripa på Rute, kartet, «åpne planen», tavla) returnerer bare konkrete etapper — en generisk reise med gammel dato blir aldri «fullført», får ingen nedtelling og er ikke «neste reise»; `loadPlanAlt()`/`loadMaler()` gir Hjem og Reiseplan det de trenger; en generisk etappe teller ikke som «allerede i planen» og er ikke kandidat for «neste etappe». **Innstillingene:** i panelet som åpnes fra kortet (Hjem og Lagret): **Generisk | Gjentas** (+ forhåndsvalg og ukedager under Gjentas); teksten sier hva valget betyr. **Aktualiser:** på en generisk reise åpner panelet uten å søke av seg selv («nå» eller valgt avgang/ankomst), og «Lagre som planlagt reise» lager en NY enkeltreise — malen blir stående generisk. **Visning:** Hjem-kortet sier «generisk» i stedet for klokkeslett (gjentakende: ↻ dager); Reiseplan har en lukket gruppe «Generiske reiser (N)» uten tid og nedtelling, før «Fullførte». Eksisterende reiser forblir som de var (ingen migrering). **Ikke verifisert:** ikke prøvd på telefon eller med ekte lagret plan; aktualisering bruker samme Entur-søk som sjekk-reisen (ikke prøvd mot ekte Entur). Ikke gjort: å lage en reise som generisk fra første stund (nye reiser starter konkrete; gjøres generiske etterpå); ingen egen «Enkeltreise»-knapp (en gjentakende reise tas av timeplanen med «Slå av gjentakelse»).
Onboarding: Hjem «Dine reiser» + Lagret — *finner* ◐→✔ (Type-valget bor i samme panel som kortet åpner), *forstår* ✔ («Generisk: ligger klar uten tid …», «generisk» på kortet i stedet for en tid som ikke gjelder), *verdi* ✔ (reiser du kan ta «en gang» trenger ikke lenger en dato eller falle ned i Fullførte). Ny friksjon F18 (reiser uten fast plan fantes ikke) funnet av bruker og rettet.

## 83. Status (v1.218.504): ny reise kan tas vare på som generisk fra første stund
Etter §82 måtte en ny reise lagres konkret og så gjøres generisk. **Nå:** (1) **avgangsdetaljer**: ved siden av «📋 legg til i reiseplan» en knapp **«⭐ ta vare på som generisk reise»** (ikke når avgangen legges som etappe i en reise) — lagres uten dato, uten kalender-ark og uten plan-strip, og knappen blir «⭐ i Dine reiser»; (2) **sjekk-panelet**: **«Lagre som generisk reise»** ved siden av «Lagre som planlagt reise» (alle etapper i kjeden). **Dublettvern:** samme reise (linje + fra/til per etappe, `malNøkkel`) lagres ikke to ganger som generisk — «Ligger allerede i Dine reiser»; en konkret reise med samme avgang er en egen sak. Den nye reisen dukker opp i «Dine reiser» på Hjem og i gruppen «Generiske reiser» i Reiseplan (§82). **Ikke gjort / ikke verifisert:** ikke tilbudt fra Auto-/Reisekort-kortene; knappen i avgangsdetaljer er testet mot kilde (ikke en fullt montert skjerm) og ikke sett på telefon; «i Dine reiser»-tilstanden ved åpning gjenkjenner bare samme tur (en annen dags avgang på samme linje viser «ta vare på» og sier «ligger allerede» ved trykk). Ikke prøvd mot ekte Entur.
Onboarding: Avgangsdetaljer + sjekk-panelet — *finner* ✔ (knappen står ved siden av den vanlige lagre-knappen, med forklaring i title), *forstår* ◐ (ordet «generisk» krever at brukeren har sett Type-valget i Dine reiser; teksten «ligger i Dine reiser uten tid» står i knappens title), *verdi* ✔ (reisen kan tas vare på uten å velge dag). Ny friksjon F19 (generisk måtte lages i to steg) rettet; «generisk» som ord er åpen å vurdere (F20).

## 84. Status (v1.218.505): Hjem-kortet følger valget med en gang
Når reisetypen eller ukedagene endres i panelet under «Dine reiser» (Generisk / Gjentas / ukedager / Slå av), oppdateres **bare kortets tekst** med en gang («generisk», «↻ hverdager» eller klokkeslett) — panelet blir stående åpent (før ble kortet først riktig ved neste tegning, og en full tegning ville lukket panelet). Én definisjon av kortteksten: `reiseEkstra` (tegning og oppdatering bruker den). **Ikke gjort:** kortet flyttes ikke mellom rader/rekkefølge før panelet lukkes (da tegnes Hjem på nytt); ikke prøvd på telefon.
Onboarding: Hjem «Dine reiser» — *finner* ✔, *forstår* ✔ (kortet bekrefter valget du nettopp gjorde), *verdi* ✔ (umiddelbar tilbakemelding i stedet for en tekst som stemmer først senere). Friksjon F21 (kortet var utdatert mens panelet var åpent) rettet.

## 85. Status (v1.218.506): ny utrulling etter at 0adf285 feilet
Utrullingen av 0adf285 (v1.218.505, Hjem-kortet oppdateres med en gang) feilet i deploy-steget: GitHub Pages avviste den fordi forrige utrulling (#1006) fortsatt pågikk («Deployment request failed … due to in progress deployment»); bygget var grønt. Utrulling kan ikke kjøres på nytt fra denne økta (403 på re-run og workflow_dispatch), så denne endringen er bare en versjonsøkning med notat — å slå den sammen trigger en ny utrulling av main, som inneholder 0adf285. Ingen endret oppførsel.
Onboarding: ingen brukerflate.

## 86. Status (v1.218.507): ny utrulling igjen
Utrullingen av 00d2472 (v1.218.506) feilet også, nå med «Deployment failed, try again later» fra GitHub Pages (midlertidig; bygget var grønt, og ingen annen utrulling pågikk). Siden økta ikke kan kjøre jobber på nytt (403), er dette igjen bare en versjonsøkning med notat: å slå den sammen utløser en ny utrulling av main, som inneholder alt til og med v1.218.505 (Hjem-kortet oppdateres med en gang). Ingen endret oppførsel.
Onboarding: ingen brukerflate.

## 87. Status (v1.218.508): testmerge av utrullingen — og hvorfor «Re-run failed jobs» ikke virker
Etter at utrullingene av v1.218.505–507 feilet, ble denne versjonsøkningen slått sammen som test av pipeline. Funn fra jobbloggene: de gjentatte «Re-run failed jobs» (forsøk 2–4 av 72d8e75) feilet alle med `No artifacts named "github-pages-N" were found for this workflow run`. Årsaken er `PAGES_ARTIFACT: github-pages-${{ github.run_attempt }}` i `deploy.yml`: bygget laster opp `github-pages-1`, men en omkjøring av bare deploy-jobben har forsøksnummer 2, 3 … og leter etter et navn som aldri ble lastet opp. Navnet er laget for «Re-run all jobs» (som bygger på nytt og laster opp med nytt forsøksnummer). **Bruk derfor «Re-run all jobs», ikke «Re-run failed jobs».** De første, ferske utrullingene feilet av andre grunner (Pages-siden: «in progress deployment», «try again later»). Ingen kodeendring her.
Onboarding: ingen brukerflate.

## 88. Status (v1.218.509): utrullingen tåler «Re-run failed jobs»
Funn i §87: omkjøring av bare deploy-jobben feilet alltid, fordi artefaktnavnet ble regnet ut av forsøksnummeret (`github-pages-2` mot et artefakt som het `-1`). **Nå** finner deploy-jobben artefaktet i kjøringen (det nyeste ikke-utløpte `github-pages-*`, via `gh api …/runs/<id>/artifacts`, med `actions: read`) og gir det til `deploy-pages`; opplasteren bruker fortsatt forsøksnummeret, så «Re-run all jobs» virker som før (to artefakter med samme navn kolliderer fortsatt ikke). Finnes ingen artefakt, feiler steget tydelig i stedet for å gi en forvirrende «No artifacts named …». **Verifisert:** jq-uttrykket mot tre konstruerte svar (nyeste velges, utløpt og andre navn hoppes over, tom liste gir `null`), YAML parser, `deployWorkflow`-testene (tre mutasjoner feller dem). **Ikke verifisert:** selve arbeidsflyten er ikke kjørt — det skjer første gang denne endringen merges (da vil en vanlig utrulling vise at «finn artefakt»-steget virker); «Re-run failed jobs» er ikke prøvd.
Onboarding: ingen brukerflate.

## 89. Status (v1.218.510): trykk = første mulige reise, hold = meny → panel
Bestilt: ett trykk på en reise under «Dine reiser» skal finne **første mulige reise av denne typen**; trykk-og-hold skal gi mulighet til å jobbe i panelet som før åpnet ved ett trykk. **Trykk:** et kompakt hurtigsvar under kortet — «Første mulige: 21:48 → framme 22:05 · gå om 2 min» med etappene og bytte-marginene, **Åpne**, **Flere / endre tid …** (→ hele panelet), og for en generisk reise **Lagre som planlagt reise** (ny enkeltreise, malen urørt). Søket er det samme kjedesøket og den samme vurderingen som sjekk-panelet (rimelig: bytte minst originalens, høyst 15 min venting, reisetid ≤ original + 15; finnes ingen, vises **nærmeste forslag med årsak**). **Startpunkt:** nå + gangtid fra posisjonen din til reisens første stopp (`walkMinsTo`, inkl. gangbuffer); er posisjonen grå/ukjent eller gangtiden mangler, regnes det fra nå, kortet sier at tidene er usikre og viser aldri «gå om». For en gjentakende reise står «Planlagt: hverdager · neste man 06:48» som dempet linje. **Hold:** menyen for en reise har nå **Åpne og endre** først (→ hele panelet), så Fjern fra Hjem, Slett reisen helt… og Avbryt (uendret med Angre). Mest brukt/Nylige har samme meny som før. **Ikke verifisert:** søket er stubbet (ikke prøvd mot ekte Entur); gangtid/posisjon ikke prøvd på telefon; «første mulige» midt på natten gir ofte «nærmeste forslag» fordi vurderingsreglene er strenge (grensene er ikke justerbare, F11). Gangtiden regnes mot reisens første stopp, ikke mot en bestemt avgang.
Onboarding: Hjem «Dine reiser» — *finner* ✔ (trykk gir svaret direkte; hold-hintet er uendret), *forstår* ✔ («Første mulige … gå om N min», «Posisjonen er usikker» når den er det), *verdi* ✔ (det vanligste spørsmålet — «når kan jeg ta denne nå?» — besvares med ett trykk i stedet for et skjema). Friksjon F22 (ett trykk åpnet et tungt panel for det enkle spørsmålet) rettet.

## 90. Status (v1.218.511): «Mest brukt» er nylig vektet og situasjonsbevisst
Spørsmål: hvordan oppdateres «Mest brukt», og hvorfor endres den sjelden? **Funn:** listen regnes på nytt hver gang Hjem tegnes, men poengene var livstidssummer (bekreftede reiser per strekning) + 5 for stjernemerkede, uten tid eller sted — gamle favoritter vant for alltid. **Nå** (`src/mestBrukt.js`, ren): vekten **halveres for hver 30. dag** siden sist (per vane-oppføring); oppføringer som **passer nå** (2-timers vindu ±1 og samme dagtype hverdag/helg) teller ×2, de øvrige ×0,25; en strekning som **starter ved et stopp i nærheten** (navn mot `state.nearestStations`; tom ved grå/ukjent posisjon) ×1,5; stjernebonusen er mykt **2** (var 5). Samme kandidatsett som før (`routeShortcuts`; Rute/Auto uendret), skjul-lista og modusfilteret virker som før; likt poeng beholder gammel rekkefølge. **Kortet sier hvorfor:** «reist 9 ganger · passer nå» / «stjernemerket» / «starter nær deg». Rekkefølgen endres bare når Hjem tegnes (ro: ingen flimring mens du ser på). **Ikke verifisert:** alle tall er **hypoteser** (30 d, ×2, ×0,25, ×1,5, +2), ikke kalibrert mot ekte bruk; nedtoningen er per oppføring (én `lastUsed` per oppføring), ikke per tur; stedsmatch på navn kan bomme når samme stopp heter ulikt; ikke prøvd på telefon. En strekning som aldri blir bekreftet (avstigning ikke registrert) teller fortsatt ikke.
Onboarding: Hjem «Mest brukt» — *finner* ✔, *forstår* ✔ (grunn-linja forklarer plasseringen), *verdi* ✔ (strekningene du faktisk tar nå og her står øverst). Friksjon F23 (Mest brukt endret seg nesten aldri) rettet.

## 91. Status (v1.218.512): ingen tellinger på kortene i Hjem
Bestilt: «Ta bort tellinger på kortene i Hjem.» Grunn-linja på «Mest brukt»-flisene (§90) sa «reist 9 ganger · passer nå»; tellingen er fjernet, så kortet bare sier **hvorfor** det står der: «passer nå», «stjernemerket», «starter nær deg» (tom når ingenting av det er sant). Rangeringen bruker fortsatt reisene internt (nylighet/situasjon) — de vises bare ikke. Antall bytter på «Dine reiser»-kort («2 bytter · Hellerud, Tveita») er en egenskap ved reisen, ikke en telling av bruk, og er beholdt; si fra hvis også den skal bort. Merknaden «N strekninger uten kjent transportmiddel er skjult» (modusfilter) er uendret.
Onboarding: Hjem «Mest brukt» — *finner* ✔, *forstår* ✔ (korte grunner uten måletall), *verdi* ✔ (mindre støy på kortene, beslutningen er «passer nå»). Ingen ny friksjon.

## 92. Status (v1.218.514): «hvor langt»-filteret skjuler ikke lenger avganger med ukjent sted
Rapportert med skjermbilde (Reisekort): «alle · nært», «nært 0 · regionalt 0 · nasjonalt 0», «16 uten kjent sted» og teksten «ingen avganger herfra går bare nært nå — trykk «nært» igjen for alle». **Årsak (i koden):** `x.rekkevidde.r === _rekkevidde` kastet alle rader med `r:'ukjent'` når et valg var på (og valget er lagret), så alle 16 avganger forsvant, og tom-meldingen påsto noe appen ikke visste (den visste ikke hvor noen av avgangene ender). Samme feil i Reise (`filtrerRekkevidde`). **Nå:** én regel, `passerRekkevidde` (`src/rekkevidde.js`): **ukjent filtreres aldri bort** — brukt i både Reisekort/Auto-tavle og Reise. Notatet under «hvor langt» sier «16 vet vi ikke hvor ender — vist uansett» når et valg er på (ellers «16 uten kjent sted»), og 0-chipene forklarer «ingen kjente herfra nå (16 med ukjent sted vises uansett)». Tom-meldingen kommer nå bare når den er sann (ingen ukjente). Tellerne er uendret. **Funnet underveis:** «ukjent» betyr at avgangen ikke har et kjent endestopp (eller posisjonen mangler) — ikke at kommuneoppslaget ennå laster (det gir «anslått etter avstand», ikke «ukjent»). **Hvorfor alle 16 manglet endestopp hos deg vet jeg ikke** (sandkassen når ikke Entur): kan være at avgangsspørringen i denne varianten ikke ga `estimatedCalls`-halen; ikke undersøkt. Hjelper det å se loggen eller et nytt skjermbilde, ber jeg om det.
Onboarding: Reisekort «hvor langt» — *finner* ✔, *forstår* ◐→✔ (notatet sier hva de ukjente betyr og at de vises), *verdi* ✔ (lista er ikke lenger stille tom når appen ikke vet). Ny friksjon F24 (filteret tømte lista ved ukjente steder og påsto noe usant) rettet.

## 93. Status (v1.218.515): «Mot sentrum» er tilbake i Reisekort — og står alltid
Rapportert med skjermbilde (Reisekort, 00:28): hurtigvalgene viste «alle · hjemover · andre retninger 73 71 3» — «mot sentrum» manglet, og linje 3 (T3 fra Mortensrud, mot Jernbanetorget) sto under «andre». Brukeren: «dette hadde vi for noen utrullinger siden». **Hva jeg fant:** knappe-/klassifiseringskoden er uendret siden v1.218.493 (git diff), og med en stoppliste klassifiseres T3 riktig som «mot» i alle varianter jeg bygde som fikstur (ankeret = Mortensrud T, = bussstoppet Stenbråten, nabostopp-kall med `_fra`, ulikt navn på tavle/stoppested). **Det som gir symptomet er manglende stoppliste** i avgangsdataene: da ble retningen dømt som «ikke mot sentrum» og havnet under «andre retninger», og når ingen retning var «mot», skjulte `knappValg` knappen helt — nøyaktig som skjermbildet, og samme årsak som «16 uten kjent sted» i forrige skjermbilde (§92). **Nå:** `retningDom` (`src/reiseoppgaver.js`) gir `'mot' | 'ukjent' | null`; **ukjent** (stoppliste mangler) regnes ikke som «andre», og «mot sentrum» slipper dem gjennom (samme prinsipp som `passerRekkevidde`: ukjent ≠ borte); **«mot sentrum»-knappen står alltid** (dempet, med «ingen herfra går mot sentrum nå» når ingenting går dit), og valgene vises også når bare retninger er ukjente. **Hva jeg IKKE har funnet:** *hvorfor* stoppelisten mangler i dine data (kan ikke prøves herfra; ingen eldre versjon jeg har undersøkt endrer klassifiseringen — bisekteringen mot eldre bygg er ikke kjørt). Treffer det samme igjen, trenger jeg et nytt skjermbilde eller loggen fra Reisekort. Overlapp: en ukjent retning står under både «mot sentrum» og «andre retninger» (AGENTS.md: avgjøres i presentasjonen, ikke ved å fjerne en relasjon).
Onboarding: Reisekort hurtigvalg — *finner* ✔ (knappen står alltid), *forstår* ✔ (dempet knapp sier hvorfor), *verdi* ✔ (T3 er ikke lenger borte når dataene mangler en stoppliste). Ny friksjon F25 (mot sentrum forsvant uten forklaring) rettet.

## 94. Status (v1.218.516): retningschipsene har én modell (steg 1 av 3)
Bestilt: en helhetlig gjennomgang av chippene for reiseretninger, så de gir mening uavhengig av sted og skjerm og hjelper brukeren å hjelpe appen. Gjennomgangen er skrevet ned i **`docs/retningschips.md`** (tre akser: formål/horisont/modus, regeltabeller bundet til koden av `tests/retningsvalgDoc.test.js`, hypoteser og hva som ikke kan prøves herfra). **Steg 1:** ny ren modell **`src/retningsvalg.js`** (`retningsvalg()`, `filtrerRetning`, `AT_RETNINGER/AT_RETNING_TEKST` flyttet hit; `auto.js` re-eksporterer). **Funn:** Auto-tavle (`auto.js`) og Reise (`byggUtvalg`) hadde hver sin kopi av reglene (`harBegge`, `knappValg`, `linjerI`, gruppefunksjon), og gårsdagens rettelser (mot sentrum alltid synlig, ukjent retning) nådde bare Auto-tavle — Reise hadde fortsatt den gamle regelen. Begge leser nå samme modell: «alle», «mot sentrum» og «hjemover» står alltid; en chip uten linjer er **tom** (dempet, med forklaring), ikke borte; **ukjent** retning (stoppliste mangler) filtreres aldri bort og telles i et notat; raden vises når valget skiller noe. Paritetstest: samme fikstur gir samme chips (id, tom, ukjent) i modellen og i Reise; testmatrise Oslo/Bergen/bygd/målområder/med og uten hjem/manglende stoppliste/natt. Arkitekturtesten er flyttet til retningsvalg.js (presentasjonslaget som setter domenene sammen; domenene importerer fortsatt ikke hverandre). **Ikke gjort ennå:** steg 2 (reservesentrum/«inn mot byen») og steg 3 (kortlevd valg, lærende rekkefølge). **Ikke verifisert:** ikke prøvd på telefon; hvorfor stopplisten manglet i dine data er fortsatt ukjent.
Onboarding: Reisekort/Reise hurtigvalg — *finner* ✔ (mot sentrum og hjemover er alltid der), *forstår* ✔ (tomme chips sier hvorfor; ukjent retning står i et notat), *verdi* ✔ (samme valg på begge skjermer). Ny friksjon F26 (to kopier av chipreglene drev fra hverandre) rettet.

## 95. Status (v1.218.517): «mot sentrum» utenfor de 18 byene — reservesentrum (steg 2 av 3)
Utenfor de 18 byene i `SENTRA` fantes ikke «mot sentrum» (ingen chip-innhold). **Nå:** `senterFor(p, reserve)` — først SENTRA, så et **reservesentrum fra geokoderen** (`src/api/reserveSenter.js`: kommunen du står i, `/search?…&layers=locality&size=1`; godtas bare når navnet stemmer og punktet ligger innen **25 km** fra deg), ellers «vet ikke» (null). Hentet en gang per 0,01° og tegnet på nytt når svaret kommer (via `sikreStedsinfo`). Brukt i klassifiseringen (`retningDom`), målet for «mot» i bytte-søket og navnet — likt overalt: «mot Oslo sentrum», «mot Skien sentrum» (reserve), «mot sentrum» (by ikke kjent). **Uten kjent sentrum** står målområdene *før* «mot sentrum», som står dempet med «sentrum er ikke kjent her — se retningene (områdene) under». **Ikke verifisert:** reservesentrumet er **ikke prøvd mot ekte geokoder** (sandkassen når den ikke; probe med sikre avvisninger — feil, ingen treff eller feil navn gir ingen reserve); at et `locality`-treff er et fornuftig sentrum er en antagelse. **Ikke gjort:** forslag til «hjemover» fra vaner når ingen hjem-stopp er satt (ville gjort en antagelse om hjem til et tilbud; krever eget UX) — står som neste. Steg 3 (kortlevd valg, lærende rekkefølge) gjenstår.
Onboarding: Reisekort/Reise hurtigvalg — *finner* ✔ (mot sentrum finnes også i en småby), *forstår* ✔ («sentrum er ikke kjent her — se områdene» i stedet for en borte knapp), *verdi* ◐ (avhenger av at geokoderen svarer med et fornuftig sentrum). Ny friksjon F27 («mot sentrum» fantes bare i 18 byer) rettet så langt det lar seg gjøre uten ekte API.

## 96. Status (v1.218.518): retningsvalget er kortlevd, og chippene lærer rekkefølgen (steg 3 av 3)
**Kortlevd valg:** et lagret retnings-/rekkeviddevalg («hjemover», «nært», områder) gjelder **12 timer** (`src/retningsminne.js`), så går det tilbake til «alle»; uten kjent alder (gamle lagrede valg) regnes det som utløpt. **«Husk valget»** (☆ → ★) holder valget til du nullstiller; **«nullstill»** står sammen med den i filterfolden — begge vises bare når et valg er aktivt, og teksten sier «Valget gjelder i 12 timer, så nullstilles det». Det aktive valget står alltid i foldlinja (som før). **Lærende rekkefølge (lokalt, ingen sporing):** hvert valg av et formål logges (`t.retningLogg`, høyst 60, slettes med «slett alt appen husker»); er det minst **5** valg i samme 2-timers vindu (±1) og samme dagtype, og ett formål har minst **60 %**, står det **først etter «alle»** i chip-raden — Auto-tavle og Reise leser samme rekkefølge. **Bare rekkefølge, aldri et forhåndsvalg.** **Ikke gjort:** loggen mater ikke «beste stopp» eller profilspørsmål ennå (valgt formål teller allerede i Reises stoppvalg via `retningTelling`; et spørsmål som «Pleier du å reise hjem på kvelden?» krever eget UX); «husk»/«nullstill» står ikke i Reise (levetiden og loggen gjelder der også). Alle tall er hypoteser, ikke kalibrert; ikke prøvd på telefon.
Onboarding: Reisekort hurtigvalg — *finner* ✔ (husk/nullstill står der valget er), *forstår* ✔ («gjelder i 12 timer»), *verdi* ✔ (et gammelt valg tømmer ikke lista neste morgen, og rekkefølgen følger vanene). Ny friksjon F28 (lagret valg overlevde økter uten å vises) rettet.

## 97. Status (v1.218.519): appen foreslår hjem fra vanene
Bestilt: «Foreslå hjemover fra vanene». **Før:** «hjemover» uten hjem-stopp (og uten morgenstoppet fra profilen) sendte deg til innstillingene. **Nå** (`src/hjemforslag.js`, `src/views/hjemForslagArk.js`): finnes det et sannsynlig hjem, åpnes bunnarket **«Er <stopp> hjemme?»** med forklaringen («Du har endt reisen her 6 ganger på kvelden og startet herfra 2 ganger en hverdagsmorgen. Appen gjetter ikke — du bestemmer.»), **«Ja, bruk … som hjem»** (lagres i hjem-listen og «hjemover» velges) og **«Nei, jeg velger selv»** (huskes, spørres ikke igjen, og sender deg til innstillingene som før). Ved uklart resultat (nummer to har mer enn 2/3 av beviset) tilbys begge stoppene. **Bevis:** bekreftede reiser som ender ved stoppet fra kl. 14 til 04, eller starter ved det en hverdagsmorgen (04–12); minst **4** reiser og vinneren minst **1,5×** nummer to; stopp uten id foreslås aldri (de kan ikke lagres). Samme ark i Reisekort/Auto-tavle og Reise. **Ikke gjort:** valglogg-matingen av «beste stopp»/profilspørsmål; forslag fra bare posisjon om natta (appen har ingen dokumentert regel for «der du sover»). **Ikke verifisert:** ikke prøvd på telefon eller med ekte historikk; tallene er hypoteser, og historikken (`t.smartHist`) rommer 300 oppføringer og kan mangle stopp-id på eldre turer.
Onboarding: Reisekort/Reise «hjemover» — *finner* ✔ (trykk på chippen er nok), *forstår* ✔ (ark med forklaring og to tydelige svar), *verdi* ✔ (hjemover virker uten et skjema i innstillingene når vanene peker tydelig). Ny friksjon F29 (hjemover krevde innstillinger før første bruk) rettet.

## 98. Status (v1.218.520): retningsfolden og «N avganger du ikke rekker» festes øverst i Reisekort

- Bestilt (skjermbilde med to ringer): de to feltene skal bli stående øverst når listen rulles. `<details class="auto-filterfold">` er `position:sticky; top:0`, `<details class="at-ikke">` er sticky rett under (`top:var(--rk-stikk1)` = filterlinjas høyde, målt av `stikkHøyde` i `auto.js` ved tegning og ved åpne/lukke). Anbefalt-kortet ruller under dem. Åpen fold begrenses til `min(55dvh,22rem)` med egen rulling, så den ikke dekker kortet.
- Målt i Chromium (390 px, appens CSS): etter 600 px rulling står filterlinja i rullefeltets topp og ikke-folden rett under. Mutasjon: `sticky` → `relative` på ikke-folden, og uten `--rk-stikk1` → begge feller `tests/festetØverst.test.js`.
- Ikke gjort: Reise (egen DOM), Rute/Auto-rute, Auto-tavle utenom kortform.
- Forbehold: ikke prøvd på ekte telefon; `position:sticky` i `overflow:auto` inni et `position:fixed`-kort og iOS-Safari (momentum-rulling, `dvh`) kan oppføre seg annerledes enn Chromium. Svikter det på iOS må feltene flyttes ut av rullefeltet (inn i `.rk-topp`).
Onboarding: finner ✔ (valget og «ikke rekker» er alltid synlig, også langt nede i listen) · forstår ✔ (listen leses mot valget den gjelder) · verdi ✔; ingen ny introduksjon.

## 99. Status (v1.218.521): glipen over den festede filterlinja i Reisekort

- Skjermbilde (iPhone): en liten glipe der innhold titter fram over den festede filterlinja. Rettet ved å forlenge linjas opake bakgrunn 1,5 rem oppover (`::before`), klippet av rullefeltet. Test binder regelen.
- Forbehold: årsaken (iOS-Safari-rulling med sticky) er ikke gjengitt i sandkassen; rettelsen dekker glipen uansett hvorfor den oppstår. Må bekreftes på telefonen.
Onboarding: ingen ny brukerflate (visuell rettelse av v1.218.520).

## 100. Status (v1.218.522): luften over den festede filterlinja trekkes bort

- Skjermbilde (iPhone, i hvile): ~30 px tom luft mellom topplinja og «mot Oslo sentrum». Brukeren bekreftet at det er luften over filterlinja som skal bort. `::before` fra v1.218.521 fjernet den ikke: noe i flyten ligger over linja i rullefeltet, og sticky fester bare når en ruller.
- Rettelse: `stikkHøyde` (auto.js) måler luften mellom rullefeltets topp og linja (uten linjas egen forskyvning, så ingen flimring) og setter `--rk-stikk0`; linja får negativ topp-margin og dekker luften med sin opake bakgrunn. Grense `STIKK_MAKS_LUFT_PX = 48`: er det mer, er det innhold som skal sees, og da trekkes ikke linja opp.
- Målt i Chromium med 31 px luft og appens CSS: linja står i rullefeltets topp i hvile, ved 15 og ved 400 px rulling. Mutasjon: fjernet margin-regelen / variabelen faller tester.
- Forbehold: hva som faktisk fyller luften på telefonen er ikke funnet (sandkassen har ikke dine data); rettelsen skjuler den bak linja. Ikke prøvd på telefon.
Onboarding: ingen ny brukerflate (visuell rettelse av v1.218.520).

## 101. Status (v1.218.523): kartets lag-/linjemeny skalerer

- Skjermbilde (Reisekort, Oslo S): panelet bak lag-knappen listet 15 linjer i én kolonne og gikk opp under statuslinja. Årsak: i kortvisningene er kartet fullskjerm bak kortet, så panelets tak (kartets høyde) var hele skjermen. Nå er taket den synlige kartflaten (100dvh − meny − `--rk-h` − statuslinje − kontroller), og linjene står i flere kolonner (`auto-fill, minmax(4.6rem,1fr)`). Gjelder alle kortvisninger via én felles regel.
- Målt i Chromium 390×844 (kortet 422 px): 15 linjer = 194 px høyt panel; 60 linjer = topp 86 px (under statuslinja), og panelet ruller. Mutasjon: uten `--rk-h`/safe-area i taket og med flex-kolonne faller testene.
- Ikke gjort (fra planen): sticky overskrift «N linjer · M skjult», «Vis alle»-knapp og søkefelt over 24 linjer — tas hvis kolonnene ikke er nok.
- Forbehold: ikke prøvd på iPhone (dvh, Dynamic Island) eller med ekte linjer.
Onboarding: ingen ny brukerflate (rettelse av eksisterende kartmeny).

## 102. Status (v1.218.524): Hjem viser strekninger likt — «Fra → Til» i Mest brukt, Dine reiser og Nylige

- Før: Mest brukt og Nylige hadde målet som tittel og «fra X» under; Dine reiser sa «Fra → Til». To lesemåter for det samme. Nå bruker alle tre `ruteTittelHtml` (`src/views/hjem/ruteTittel.js`): fra og pil dempet på første linje (klippes med …), til i full styrke under (to linjer, klippes aldri før fra). Under tittelen står det som er særegent for raden: grunn (Mest brukt), bytter og tid (Dine reiser), «i går»/«N dager siden» (Nylige, `sistTekst`).
- Test binder at begge byggere bruker den felles hjelperen og at «fra …»-linjene er borte. Mutasjon: egen tittel i kortet, og til-klipping til 1 linje, faller testen. Playwright 390 px lys/mørk: til er ikke klippet for lange navn (målt).
- Forbehold: ikke prøvd på telefon eller med din ekte historikk; skjermbildet brukte reserveskrift (Bebas Neue lastes ikke i sandkassen), så ordbrytning kan avvike. Designvalget «Fra → Til overalt» framfor «Til først overalt» kan snus i én hjelper.
Onboarding: finner ✔ · forstår ✔ (én lesemåte for strekninger på Hjem) · verdi ✔; ingen ny introduksjon.

## 103. Status (v1.218.525): «beste stopp» regnes ferdig før svaret endres

- Funn: Auto-tavla hadde alt en port (`stoppAvklart`: posisjon ≤ 50 m og tilbud for de 5 nærmeste, tak 8 s), men `besteStoppNå` (Velg rute, Utflukt, Utforsk, Fritid, Reise m.fl.) rangerte på avstand til tilbudet kom og byttet da, og overskriften (hodestoppet fra anbefalt avgang) ble satt før grunnlaget var avklart.
- Rettelse: «er grunnlaget komplett?» er én definisjon, `rangeringKlar` i `besteStopp.js`, brukt av `stoppAvklart` (Auto) og `besteStoppNå`. Før det står forrige svar, ellers nærmeste. Når du er et annet sted (ingen av de nærmeste er de samme) startes avklaringen på nytt. Overskriftens hodestopp byttes først når Auto-tavla er avklart (`if (_avklar.ferdig)`).
- Test (`tests/besteStoppRo.test.js`): tilbudet kommer stykkevis (bare knutepunktet først) gir sekvensen A, A, B, B; i dag ville det blitt B med ensidig grunnlag. Tre mutasjoner på porten og én på hodestoppet feller testene. Fast klokke.
- Forbehold: ikke observert flakking hos deg og ikke prøvd mot ekte Entur; 8 s-taket og 5 kandidater er eksisterende hypoteser (ikke kalibrert). Ved dårlig nett står «nærmeste stopp» inntil 8 s før et «beste» kan vises.
Onboarding: ingen ny brukerflate (roligere overskrift; «nærmeste stopp · finner beste stopp …» fantes fra før).

## 104. Status (v1.218.526): knapper over den festede linja skjules ikke

- Skjermbilde (iPhone, valgt sted «Vogts gate 45A»): «bruk GPS igjen» og «endre» var kuttet av en kant rett under. Reprodusert i Chromium (vite + `aktiverReisekort` + ekte `her-linje`-HTML): `::before`-lappen jeg la på filterlinja i v1.218.521 (24 px opak bakgrunn oppover) dekket nedre del av knapperaden. Måleren min (`elementFromPoint`) så det ikke fordi lappen har `pointer-events:none`: «mål det du tror du måler» — se på skjermbildet, ikke bare på treffpunkter.
- Rettelse: lappen og trikset med negativ topp-margin (`--rk-stikk0`, v1.218.522) er fjernet. Luften over linja løses i stedet ved at tomme/skjulte blokker over lista ikke tar plass (`.rk-innhold > :empty, > [hidden]{display:none}`). Skjermbilde etter: knappene står hele.
- Test: ingen `::before`, ingen `--rk-stikk0`, ingen negativ margin, tom-regelen finnes; mutasjon (gjeninnført `::before`) feller testen.
- Forbehold: den opprinnelige luften (~30 px over linja i hvile) er ikke funnet; er den innhold som ikke er tomt, kommer den tilbake — i så fall trenger jeg et nytt skjermbilde. Ikke prøvd på telefon.
Onboarding: finner ✔ · forstår ✔ · verdi ✔ (valgt-sted-handlingene «bruk GPS igjen» og «endre» er trykkbare igjen); ingen ny introduksjon.

## 105. Status (v1.218.527): luft under den festede linja, og dekning av glipen over den

- Skjermbilder (iPhone, @2x): (1) for lite luft mellom pyntestreken (linjas nedre kantlinje) og kortet «Anbefalt akkurat nå»; (2) når det er rullet, titter en smal stripe av kortet fram mellom «10 min å gå · mot sørøst» og filterlinja.
- (1) Rettet: linja har `margin:0` (en margin på en sticky linje gir hull når den er festet), så luften ligger på elementet etter (`.auto-filterfold + *{margin-top:.6rem}`). Målt i Chromium: 9,6 px mellom pyntestreken og kortet.
- (2) Trolig iOS-Safaris sticky-etterslep under rulling (Chromium viser linja flush øverst); dekket med en 4 px hard skygge oppover (`box-shadow:0 -4px 0 0 var(--bg)`) i stedet for den store lappen som kuttet knapper i v1.218.526. Målt med skjermbilde: valgt-sted-knappene står hele, 6,4 px over linja.
- Test + mutasjoner (skygge 24 px, ingen luft) feller testene. Forbehold: årsaken til (2) er en hypotese og dekningen er ikke prøvd på iPhone. Hvis stripen synes, er neste steg å flytte linja og «avganger du ikke rekker» ut av rullefeltet og inn i den faste toppen.
Onboarding: ingen ny brukerflate (visuell justering av v1.218.520).

## 106. Status (v1.218.528): egen kant øverst i rullefeltet dekker glipen over den festede linja

- Brukeren: stripen av kortet synes fortsatt over «mot Oslo sentrum» når det rulles; bestilt en ekstra kant bak toppdelen som dekker glipen.
- Rettelse: `.rk-innhold::before` er en 6 px stripe (`--rk-kant`) i flyten øverst i rullefeltet med `position:sticky; top:0; z-index:6; background:var(--bg)`. Den står fast og dekker det som ellers titter fram; de festede linjene står rett under (`top:var(--rk-kant)`, ikke-folden `calc(var(--rk-kant) + var(--rk-stikk1))`). Siden den ligger i flyten (6 px luft i hvile), dekker den aldri knapper eller tekst — den 4 px store skyggen fra v1.218.527 er fjernet.
- Målt i Chromium: rullet 300 px står linja på rullefeltets topp + 6 px, uten glipe; valgt-sted-knappene står hele. Mutasjon (stripa ikke sticky) feller testen.
- Forbehold: ikke prøvd på iPhone; er stripa for smal for etterslepet, kan `--rk-kant` økes (én verdi).
Onboarding: ingen ny brukerflate (visuell justering).

## 107. Status (v1.218.529): statisk dekning fra topplinja (glipen synes bare i Hjem-skjerm-appen)

- Brukeren (v1.218.528 på Hjem-skjermen): stripen av kortet synes fortsatt over «mot Oslo sentrum», men ikke i nettleseren. Også kortets øverste rad ligger delvis under linja når det er rullet (det er vanlig festing).
- Forklaring (hypotese, ikke bevist): sticky-lagene (linja og stripa) kan henge etter rullingen noen piksler i iOS Hjem-skjerm-modus. Begge er sticky og henger da etter likt, så stripa dekker ikke.
- Rettelse: topplinja (`.rk-topp`, ikke i rullefeltet, kan ikke henge etter) maler selv de samme 6 px nedover over rullefeltets topp (`box-shadow:0 var(--rk-kant) 0 0 var(--bg)`, `position:relative; z-index:7`). Stripa beholdes (6 px luft i hvile).
- Målt i Chromium: rullet 160 px er stripa borte og linja står rett under toppen. Mutasjon (uten skyggen) feller testen.
- Forbehold: gjenskapt kun i Chromium; ikke prøvd på iPhone Hjem-skjerm. Står stripen igjen etter dette, er neste steg å flytte linjene ut av rullefeltet og inn i den faste toppen.
Onboarding: ingen ny brukerflate (visuell justering).

## 108. Status (v1.218.530): «Andre alternativer» festes under «N avganger du ikke rekker»

- Bestilt (skjermbilde med rød strek under «Andre alternativer»): rullingen skal starte under overskriften, så den står fast under «3 avganger du ikke rekker» og bare avgangsradene ruller.
- Gjort: `.anb-andre` er sticky med `top: kant + filterlinje + ikke-fold` (`--rk-kant`, `--rk-stikk1`, ny `--rk-stikk2` = ikke-foldens høyde, målt i `stikkHøyde` ved tegning og når foldene åpnes/lukkes). Stabelen er nå: filterlinje, «N avganger du ikke rekker», «Andre alternativer»; anbefalt-kortet og radene ruller under.
- Målt i Chromium (rullet 420 px): linje 483,6–527,6, ikke-fold 527,6–557,4, overskrift 557,6–588,8 — rett under hverandre uten glipe. Mutasjoner (ikke sticky; ingen `--rk-stikk2`) feller testen.
- Forbehold: ikke prøvd på iPhone. Tre festede linjer tar ca. 125 px av kortet; ved lavt kort blir rullefeltet lite (kortet kan dras opp). Er ikke-folden åpen, er den begrenset til 55 % av høyden, så stabelen kan bli høy.
Onboarding: ingen ny brukerflate (lista leses mot valg og fold som står fast).

## 109. Status (v1.218.531): ingen gummibånd i Reisekort-lista

- Skjermbilde (iPhone): når lista trekkes nedover øverst, følger filterlinja med og etterlater et stort tomrom under stoppnavnet. Årsak: linjene er sticky inni rullefeltet, og iOS trekker hele rullefeltet (scrollTop < 0) med gummibånd.
- Valgt løsning (brukeren valgte «slå av gummibåndet» framfor å flytte linjene ut): `.rk-innhold` har `overscroll-behavior-y:none` (med `contain` som reserve). Ingen JS.
- Test binder regelen; mutasjon (uten `none`) feller den. Gummibånd er et iOS-fenomen og kan ikke måles i Chromium.
- Forbehold: ikke prøvd på iPhone; noen iOS-versjoner fjerner ikke gummibåndet i en indre rullebeholder med dette. Da er neste steg å flytte de tre linjene (filterlinje, «ikke rekker», «Andre alternativer») ut av rullefeltet og inn i den faste toppen, som da heller ikke kan etterlate glipe.
Onboarding: ingen ny brukerflate (rolig rulling).

## 110. Status (v1.218.532): filterlinja og «N avganger du ikke rekker» står i den faste toppen, utenfor rullefeltet

- Brukeren (skjermbilde 23:19, Hjem-skjerm-appen på v1.218.531): stripen over «mot Oslo sentrum» står fortsatt igjen. Sticky-linjer inni rullefeltet kan henge etter/forskyves i iOS, og alle forsøkene på å dekke glipen (lapp, skygge, kant, statisk dekning) er hjelpemidler rundt samme årsak.
- Rettelse: filterlinja og ikke-folden bygges nå i et eget element `#auto-fast`, som `reisekort.js` flytter inn i `.rk-topp` (den faste toppen) i stedet for rullefeltet. Ingen sticky, ingen gummibånd som trekker dem med, og ingen glipe å dekke. Åpne folder får egen rulling (maks 40 % av høyden). Rullefeltet starter rett under, med «Andre alternativer» festet øverst (6 px kant + topplinjas statiske dekning beholdes).
- Konsekvens: rekkefølgen er nå filterlinje, «N avganger du ikke rekker», så (i rullefeltet) anbefalt-kort, «Andre alternativer», radene. Den faste toppen er ca. 85 px høyere (to linjer); `reisekort.js` måler topplinja, så laveste kortehøyde følger.
- Handlere som lå på knappene i lista (retning, «hvor langt», områder, husk/nullstill, ikke-fold) binder nå i begge rotene (`rot.qa`/`rot.q`). Fire tester som pinnet den gamle strukturen er oppdatert bevisst.
- Målt i Chromium: linjene ligger i `#rk-topp` (ikke i `#rk-innhold`); rullefeltet starter rett under, uten stripe. Mutasjoner (ikke-fold tilbake i lista, `#auto-fast` ikke flyttet til toppen) feller testene.
- Forbehold: ikke prøvd på iPhone; tegningen i den ekte appen (valg av retning med klikk i toppen, åpen fold) er dekket av kildetester og målt med fiksturer, ikke med ekte data.
Onboarding: finner ✔ (retningsvalget og «ikke rekker» står alltid synlig) · forstår ✔ · verdi ✔; ingen ny introduksjon.

## 111. Status (v1.218.533): trykk på en reise åpner Auto-rute, hurtigsvaret ligger i hold-menyen

- Bestilt: viewet med «Første mulige: 23:48 → framme 00:13 · gå om 9 min» og Åpne / Lagre som planlagt reise / Flere / endre tid skal være et valg i menyen som dukker opp ved trykk og hold. Ett enkelt trykk skal ta brukeren til Auto-rute med reisen ferdig utfylt og avgangene synlige.
- Gjort: trykk på et «Dine reiser»-kort kaller `window._useRouteDir` med `reiseDir(legs)` (start fra første etappe, mål fra siste, `histToDir`-formen som favoritter og vaner bruker), og Auto-rute åpner med avganger. Hold-menyen har nå «Første mulige reise» (hurtigviewet) først, så «Åpne og endre», «Fjern fra Hjem», «Slett reisen helt…».
- Test (`tests/hjem/reiseTrykk.test.js`): `reiseDir` (id, koordinater, tom), trykk åpner rute og ikke hurtigboksen, menyens rekkefølge, «Første mulige reise» åpner ikke ruta. Tre mutasjoner feller testene.
- Forbehold: ikke prøvd på telefon og ikke mot ekte Entur; reiser der stoppene mangler id og koordinater får bare navnene som søk (som en vanlig fritekstrute). Trykket gir ikke lenger «første mulige reise» direkte — den ligger ett valg unna i hold-menyen, slik du bestilte.
Onboarding: finner ✔ (trykk = se avgangene, hold = flere valg) · forstår ✔ · verdi ✔; ingen ny introduksjon.

## 112. Status (v1.218.534): «Nylige» på Hjem fylles av åpnede ruter

- Skjermbilde: Mest brukt og Nylige hadde bare ett innslag hver og fikk aldri nye. Årsak: Hjem leser bare BEKREFTEDE reiser (`smartHist.count`: GPS så deg reise og du svarte ja i avstigningsintervjuet). Å åpne en rute teller ikke (bevisst, bestilt tidligere: «et valg er ikke en reise»).
- Valgt av brukeren: Nylige = åpnede ruter; Mest brukt forblir bare bekreftede reiser. Ny liten lokal logg `t.ruteValg` (`api/ruteValg.js`, høyst 30, slettes med «slett alt appen husker») skrives i `_recordChoice`, den ene døra for valgte ruter (`setActiveRoute(…, {chosen:true})`): aldri ved appens egne gjetninger eller testposisjon. `hjemModell` slår logg og bekreftede sammen til én rad pr. strekning, nyeste først, med `kilde: 'reist'|'åpnet'`. Kortet sier «åpnet i går» eller «reist 2 dager siden», så vi ikke påstår en reise som ikke er bekreftet.
- Test (`tests/hjem/ruteValg.test.js`): lagring (samme strekning = én rad, maks 30, test-pos), én inngang, modellen (åpnet først, Mest brukt urørt, sammenslåing, skjult forblir skjult), kortet (tekst og trykk). Tre mutasjoner feller testene.
- Forbehold: Mest brukt endrer seg fortsatt bare når reiser bekreftes. Vil du at åpninger også skal telle der (lav vekt), er det et eget valg. Ikke prøvd på telefon.
Onboarding: finner ✔ · forstår ✔ («åpnet»/«reist» sier hva som ligger bak) · verdi ✔ (Nylige får innhold uten å måtte fullføre en reise).

## 113. Status (v1.218.535): åpnede ruter teller også i «Mest brukt» (frecency, som Firefox)

- Bestilt etter v1.218.534: Mest brukt endret seg ikke fordi bare bekreftede reiser telte. Nå teller åpnede ruter (`api/ruteValg.js`) også der. «Etter at den er benyttet en rekke ganger — se hva som er proven»: jeg bruker det bevisste for «mest brukt»-lister, **frecency** (Firefox): total antall × gjennomsnittlig ferskhet av et utvalg siste besøk. Loggen lagrer derfor de 10 siste åpningstidene per rute (`tider`) i tillegg til antall; ferskheten er snittet av `0,5^(alder/30 d)` over utvalget, og scoren er `antall × VALG_VEKT (0,4) × snitt`. Ingen tak på antall: en rute du har åpnet mange ganger og nylig rangeres høyt, mens 100 åpninger for et halvt år siden pluss én i går ikke later som de er ferske (det ville «siste tid» alene gjort). Gamle oppføringer uten `tider` bruker siste tid.
- Strekninger som BARE er åpnet blir kandidater (med `dir` for trykk, modus ukjent under «Alle»); kortet sier «åpnet nylig» når det bare finnes åpninger bak, ellers den vanlige grunnen. Åpnet blir ikke til «reist».
- Test (`tests/hjem/mestBruktValg.test.js`, `ruteValg.test.js`): vekt, linjær uten tak, snitt-ferskhet (100 gamle + 1 fersk ≪ 100 ferske), gamle oppføringer, tider (10 siste), grunn, rangering, skjult. Mutasjoner (kun siste tid; tak på 10; valg ikke sendt til scoren) feller testene. En eldre test som pinnet «åpninger rører ikke Mest brukt» er oppdatert bevisst.
- Forbehold: vekten 0,4 og halveringen 30 d er hypoteser; frecency er bevist som idé, men tallene er ikke kalibrert mot din bruk. Mest brukt blander nå «reist» og «åpnet» (kortet viser ikke tellinger). Ikke prøvd på telefon.
Onboarding: finner ✔ · forstår ✔ («åpnet nylig») · verdi ✔ (Mest brukt lærer av det du faktisk åpner).

## 114. Status (v1.218.536): «Andre alternativer» snapper på plass under den faste toppen

- Bestilt (skjermbilde med pil): en rull oppover skal få «Andre alternativer» til å snappe på plass rett under seksjoneringen over (filterlinja og «ikke rekker»), så anbefalt-kortet ikke blir hengende halvveis.
- Gjort: rullefeltet har `scroll-snap-type:y proximity` med `scroll-padding-top` = kanten (6 px). Snapp-punktene er toppen (kanten) og «Andre alternativer». `proximity`, ikke `mandatory`: med `mandatory` kunne ikke lista rulles fritt forbi siste snapp-punkt.
- Målt i Chromium (hjul-rulling, 390 px): 30 og 60 px tilbake til toppen; 200 og 260 px snapper overskriften til 6 px fra toppen; 400 og 700 px ruller fritt i lista. Midt mellom (120 px) står stille: `proximity` snapper bare nær punktene.
- Mutasjoner (`mandatory`; overskriften uten snapp) feller testene.
- Forbehold: iOS-Safari bestemmer selv hvor stor «nær» er; Chromiums `proximity` er ikke det samme. Snapper det for sjelden på iPhone, legger jeg til en liten rulle-ferdig-snapp i JS (nærmeste av toppen og overskriften). Ikke prøvd på telefon.
Onboarding: ingen ny brukerflate (rolig rulling; overskriften «Andre alternativer» er alltid synlig).

## 115. Status (v1.218.537): margin og «Hvorfor anbefalt?» er kollapset som standard i anbefalt-kortet

- Bestilt (skjermbilde med rød markering): de to nederste radene i «Anbefalt akkurat nå» («Gangtiden er anslått — marginen er usikker.» og «Hvorfor anbefalt?») skal være kollapset som standard.
- Gjort: de to radene ligger i én `<details class="anb-mer">` med `foldAttr('anbefaling')`: lukket som standard, åpen/lukket huskes (`t.folder`, tømmes av «slett alt appen husker»). Summary (én linje, 44 px) viser marginens tone som ikon (✓ / ! / ?) og korttekst («God margin», «Stram margin», «Usikker margin») — så en stram eller usikker margin ikke skjules (si hva du ikke vet) — og ▾/▴. Åpen fold viser de to radene som før. Uten margin (ingen gangtid) er summary «Hvorfor anbefalt?». Ikon og korttekst er én definisjon, `margeTone` i `ui/anbefalingKort.js`.
- Test (`tests/anbefalingKortFold.test.js`): lukket som standard, ikon/tekst per tone, uten margin, husket åpen-tilstand, escaping, CSS. Alle seks røde mot dagens kode; tre mutasjoner (alltid åpen, byttet ikon, lang tekst i summary) feller dem. Skjermbilde (lukket og åpen, mørk) målt.
- Forbehold: ikke prøvd på telefon. Vil du ha en helt tom linje («Mer ▾») i stedet for tonen i summary, er det én linje.
Onboarding: finner ✔ (tonen er synlig uten å åpne) · forstår ✔ · verdi ✔ (rolig kort); ingen ny introduksjon.

## 116. Status (v1.218.538): avgangstiden fremhevet i avgangsradene

- Bestilt (skjermbilde med markering): «går 07:27» var 0,6 rem og dempet, og dermed vanskelig å se og sammenligne mellom avganger.
- Gjort: `gårKlokkeHtml` (`ui/tavleRad.js`, én definisjon for tavlerader og kombirader i `auto.js`) tegner «går» som lite ord og klokkeslettet som 1 rem, lyst (`var(--text)`), fet skrift og tabulære tall, så kolonnen kan leses nedover lista. «framme» beholder blå farge og størrelse; ordet «framme» og reisetiden forblir små.
- Test (`tests/avgangstidFremhevet.test.js`): markup (textContent uendret), escaping, én definisjon i begge byggere, CSS, og at småordene ikke økes. To mutasjoner (liten font igjen; egen «går»-streng) feller testene. Skjermbilde (mørk) målt.
- Forbehold: ikke prøvd på telefon; raden blir noen piksler høyere. Vil du ha avgangstiden like stor som «framme» eller større, er det én verdi.
Onboarding: finner ✔ · forstår ✔ · verdi ✔ (sammenligne avganger på klokkeslett uten å myse).

## 117. Status (v1.218.539): flere sentra — 77 steder, lokale sentra for satellitter, Oslo som område

- Etter dialog (omfang A + B, satellitter med eget lokalt sentrum, Oslo som område): `SENTRA` er utvidet fra 18 til 77 steder (20 nye byer, 28 tettsteder, 11 satellitter), og Oslo har tre ankerpunkter langs Karl Johans gate. Ny `avstandTilSentrum` (minste avstand til et ankerpunkt) er den ene definisjonen som `sentrumFor`, `centreward`, `profil.js` og `maalModell.js` bruker; med ett anker er den lik `kmTo`.
- Virkning: lokalbusser i Lillestrøm, Sandvika, Asker, Ski, Os, Sandnes m.fl. får lokal «mot sentrum» (chipen sier «mot Lillestrøm sentrum»), mens lengre linjer inn mot storbyen fortsatt peker mot den; byer og tettsteder som ikke hadde sentrum (Skien, Arendal, Steinkjer, Voss …) får «mot sentrum»; sentrale vest-stopp i Oslo (Solli plass) er nå «i sentrum» og får ingen retning.
- Test (`tests/sentraUtvidet.test.js`, 86): listen (navn, Norge, radius), hvert sted (`sentrumFor`, «mot» inn, «fra» bort — tabell over alle 77), satellitter, Oslo-området, én definisjon. Tre mutasjoner (ett anker; uten Lillestrøm; Lillestrøm med radius 40) feller testene; `retningsvalgDoc` bundet til antallet.
- **Ikke verifisert (sies høyt):** koordinatene er satt fra kunnskap om stedene og er IKKE slått opp mot Entur (sandkassen når ikke API-et); en feil på ~1 km i et lite tettsted kan gi feil «mot/fra» på kanten. `node scripts/sjekk-sentra.mjs` (med nett, ikke kjørt av meg) lister avvik > 1 km. Radiusene og Oslo-ankrene er hypoteser. Ikke prøvd på telefon.
Onboarding: finner ✔ («mot sentrum» finnes i flere steder, også småbyer) · forstår ✔ (chipen navngir sentrumet) · verdi ✔.

## 118. Status (v1.218.540): satellitter og nabobyer har en storby — Oslo-retningen bevares for pendlere

- Funn (målt, read-only, på utrullet v1.218.539): stopp innen 7 km fra Lillestrøm eller Sandvika (Strømmen, Skårer, Lørenskog, Høvik, Slependen) hørte til satellitten, så tog og buss INN MOT OSLO var «fra» i stedet for «mot sentrum». Samme mønster for Os/Straume/Knarvik (Bergen), Ålgård/Sandnes (Stavanger) og nabobyer. Jeg skrev i dialogen at lengre linjer «fortsatt peker mot storbyen» — det stemte bare utenfor satellittens radius.
- Rettelse (valgt av deg: «begge teller»): 24 steder har `storby` (Oslo ← Lillestrøm, Sandvika, Asker, Ski, Ås, Drøbak, Jessheim; Bergen ← Os, Straume, Knarvik; Stavanger ← Ålgård, Sandnes, Bryne; Trondheim ← Stjørdal; Fredrikstad ← Sarpsborg; Skien ← Porsgrunn; Tønsberg ← Sandefjord, Larvik, Horten; Hamar ← Elverum, Brumunddal; Gjøvik ← Raufoss; Arendal ← Grimstad; Haugesund ← Kopervik). `centreward` er «mot» hvis retningen er mot det lokale sentrumet ELLER mot storbyen; «fra» betyr bort fra begge. Chipen heter «mot Lillestrøm/Oslo sentrum» (`motSentrumTekst`).
- Test (`tests/storbySatellitt.test.js`, 34): de fem målte pendlerstoppene (røde før), Oslo-stopp uendret, lokalbuss og «bort fra begge», og en tabell over alle 24 koblingene. Tre mutasjoner (uten storby-fallback; storby lik seg selv; uten «/Oslo» i teksten) feller testene.
- Forbehold: koblingene er min vurdering av pendlermønster, ikke målt mot ekte avgangsdata; chipteksten blir lengre («mot Lillestrøm/Oslo sentrum»); ikke prøvd på telefon.
Onboarding: finner ✔ · forstår ✔ (chipen sier at den gjelder både lokalt sentrum og storbyen) · verdi ✔ (pendlere beholder «mot sentrum» inn mot Oslo).

## 119. Status (v1.218.541): sentrumspunktene sjekket mot Entur

- Kjørt `node scripts/sjekk-sentra.mjs` mot Enturs geokoder (2026-12-16; sandkassen nådde API-et denne gangen): **76 av 77** steder hadde et treff med stedets navn innen 1 km fra vårt punkt; største avvik Bodø 0,93, Elverum 0,82, Fredrikstad 0,76, Mosjøen 0,76, Straume 0,60, Trondheim 0,53 km; mange under 0,1 km. «Os» var eneste varsel (192 km) fordi navnet er flertydig (Os i Stad/Innlandet vant søket). Slått opp som «Os, Bjørnafjorden»: Os kai 0,3 km fra punktet — koordinaten var riktig, søket var feil.
- Rettelse: skriptet har `SØKETEKST` for flertydige navn (`Os` → «Os, Bjørnafjorden») og gir exit-kode 1 ved avvik > 1 km. Kjørt på nytt: **0 av 77 med avvik.**
- Begrensning (sies høyt): sjekken viser at det ligger et sted med navnet nær punktet (ofte en stasjon, terminal eller kirke), ikke at punktet er det folk kaller «sentrum». Koordinatene er dermed bekreftet innen ~1 km mot Entur, som var usikkerheten; radiusene og Oslo-ankrene er fortsatt hypoteser.
- Test (`tests/sjekkSentraSkript.test.js`): søketekst for Os, exit-kode, og at dokumentet sier hva som er målt. To mutasjoner feller testene.
Onboarding: ingen brukerflate (verifisering av data).

## 120. Status (v1.218.542): Reisekortet — analyse og første iterasjon (gangtiden i selve anbefalingen)

**Oppdrag (egen brief):** gjøre Reisekortet til Reisefølges viktigste brukerflate, gradvis og med små iterasjoner: handling først, så vei, så begrunnelse, så alternativer. Ingen ny anbefalingsmotor, ingen nye datakilder, ingen navigasjonsendring.

**Analyse (lest i koden):** Beste stopp = `rankStops`/`pickStop`/`velgHodeStopp` (`besteStopp.js`), byttet først når grunnlaget er avklart. Anbefalt avgang = `velgAnbefalt` (`anbefaling.js`, kriterium fra `t.optimaliser`). Gangtid = `gangTil` (`geo.js`): målt eller anslått, **inkluderer brukerens ekstra tid (`buf`)**. «Gå om N min» = `minsToLeave` = `floor((avgang − gangtid·60 s − nå)/60 s)`. Margin = `marginTekst`: **brukerens egen ekstra tid (`buf`)**, betinget («Går du om N min, rekker du med ca. {buf} min margin»); usikker ved anslått gangtid eller grå posisjon.
**Funn:** (1) gangtiden sto bare i topplinja (og kartet), ikke i selve kortet — «Gå om 13 min» og «10 min å gå» er to ulike tidsopplysninger som sto på to steder; (2) margin er kvalitativ i den lukkede folden; (3) nedtellingen «gå om» endrer seg mens skjermen er åpen, klokkeslettet du må gå vises ikke; (4) kartet viser «gå om»-etiketter for andre stopp som konkurrerer med anbefalingen (observert i skjermbilde, ikke bevist som feil); (5) alternativene viser «N min senere framme», men ikke ekstra gangtid. Ingen feil i datagrunnlag eller beslutningslogikk.
**Fem forbedringer (rangert):** 1. gangtiden inn i anbefalingskortet (gjort her); 2. margintall i den lukkede folden; 3. klokkeslettet du må gå («gå kl. 07:27»); 4. kartet støtter anbefalingen (fremhev anbefalt stopp, demp andre «gå om»-etiketter); 5. alternativer med forskjell i gange.

**Iterasjon 1 (denne):** anbefalingskortet viser nå «fra Bøler · 2 min å gå» (og «ca. 10 min å gå» når gangtiden er anslått), slik at «GÅ OM 3 MIN» og årsaken står i samme kort. `anbefalingKortHtml` tar `gang: {mins, målt}`; `tavleRad.js` viser den på fra-linja bare for dette kortet (`gangVises`); `auto.js` regner gangen ÉN gang (`_gangMålt`, ny `anbGang`) og bruker den både i kortet og i marginen. Andre rader er uendret (gangtid bare ved annet stopp). Før/etter-skjermbilde (mørk og lys, 390 px) tatt.
Test (`tests/anbefalingGangtid.test.js`, 6): målt/anslått/ukjent, «gå om»+«min å gå» i samme kort, vanlige rader uendret, én definisjon; tre mutasjoner (uten `gangVises`; uten «ca.»; margin uten `anbGang`) feller testene.
Forbehold: ikke prøvd på telefon eller med ekte posisjon/Entur; gangtiden i kortet er den samme som i topplinja (dublett er bevisst og forbigående; neste iterasjon vurderer å fjerne den i topplinja). Neste: forbedring 2 (margintall i folden).
Onboarding: finner ✔ · forstår ✔ (kortet kan leses alene: «gå om N» + «N min å gå») · verdi ✔.

## 121. Status (v1.218.543): Reisekort iterasjon 2 — margintallet i den lukkede folden

- Brukerproblem: den lukkede folden i anbefalingskortet sa bare «God margin» (kvalitativt). Brukeren må åpne den for å se hvor mange minutter margin det er, og tallet er det som gjør at «Gå om 13 min» og «10 min å gå» henger sammen med «du rekker det».
- Endring (minste): `marginTekst` returnerer nå også `min` — minuttene du har lagt inn som ekstra tid (`buf`, allerede inkludert i gangtiden) når vi kan stå inne for tallet; ellers `null` (anslått gangtid, grå posisjon, ukjent, stram — ukjent er ikke 0). `margeTone(tone, min)` (én definisjon) gir «4 min margin» (ok, ≥ 1), «Rekker akkurat» (ok, 0), ellers som før («God / Stram / Usikker margin»). Åpen fold er uendret (hele teksten). Ingen ny regning: tallet er det eksisterende `buf`-leddet i `marginTekst`.
- Test (`tests/marginTall.test.js`, 9; seks røde før): tallet per tilfelle, ingen tall for stram/usikker, teksten uendret, summary i kortet, åpen fold. Tre mutasjoner (tall null på ok; tall på anslått; summary uten tall) feller testene. Før/etter-skjermbilde (mørk/lys, 390 px): «4 min margin» / «Rekker akkurat» / «Usikker margin».
- Forbehold: «margin» er fortsatt brukerens egen ekstra tid, ikke målt slakk i sanntid; ikke prøvd på telefon. Neste iterasjon (rangert i §120): klokkeslettet du må gå («gå kl. 07:27»).
Onboarding: finner ✔ · forstår ✔ (tallet står i kortet uten å åpne) · verdi ✔.

## 122. Status (v1.218.544): Reisekort iterasjon 3 — klokkeslettet du må gå

- Brukerproblem: «Gå om 13 min» er en nedtelling som endrer seg mens du leser skjermen; klokkeslettet du faktisk må gå fra står ikke noe sted. Det er den tredje tidsopplysningen i brifen (avgang · gangtid · når du må gå), og den eneste som ikke sto på kortet.
- Endring (minste): `gåKlokkeTekst(avgangMs, gangMin, ca)` (`ui/tavleRad.js`) = «gå kl. HH:MM» (avgang − gangtid; «gå ca. kl.» når gangtiden er anslått; tom uten tall). Vises på fra-linja i anbefalingskortet etter gangtiden: «fra Mortensrud · 10 min å gå · gå kl. 21:03», som en egen ikke-brytbar enhet (`.at-gaa-kl`) — bare for kortet (`gangVises`), bare når «gå om» > 0, ikke ved endret avgangssted. Ingen ny regning: samme gangtid og avgang som «gå om N min».
- Første forsøk (klokkeslettet under det store «MIN»-tallet) feilet i skjermbildet: versalene «KL. 21:02» skjøv inn i teksten ved siden av. Flyttet til fra-linja, som har plass; også «·» ble hengende ytterst på en linje og ble derfor flyttet inn i den ikke-brytbare enheten.
- Test (`tests/gaaKlokke.test.js`): klokkeslett og «ca.», tom uten tall, ikke ved «gå nå», ikke på vanlige rader, ikke ved endret sted, ikke-brytbar enhet. Tre mutasjoner (uten `gåOm > 0`; avgangstid i stedet for avgang − gangtid; hjelperen uten `gangVises`-vern) feller testene. Skjermbilde mørk, 390 px (målt og anslått).
- Forbehold: ikke prøvd på telefon; lys modus ikke tatt i skjermbilde denne gangen (lyse temavariabler ikke lastet i skjermbildeoppsettet). Kortet har nå tre tidsfakta (gå om / gå kl. / går) — om det er for mye, er neste skritt å vurdere å fjerne gangtiden fra topplinja (dublett). Neste (§120): kartet støtter anbefalingen.
Onboarding: finner ✔ · forstår ✔ («gå kl.» skiller seg fra «går» og «gå om») · verdi ✔.

## 123. Status (v1.218.545): Reisekort iterasjon 4 — kartet støtter anbefalingen

**Brukerproblem:** kartet viste «12 · gå om 2 min» ved et annet stopp mens kortet anbefalte linje 37 fra Arendalsgata; kartets egen «anbefalt» var «første avgang du rekker», ikke kortets valg (kriteriet `t.optimaliser`). To definisjoner, to svar på «hva skal jeg gjøre?».
**Endring:** `reisekortStopp` tar `anbefalt: {stoppId, ms}` — kortets anbefalte avgang (`_anbKart`, satt i `_renderBody` ved siden av hodestoppet; «rekk den lenger ned» bruker det neste stoppet). Det anbefalte stoppet får `rs-mark--anbefalt` og avgangsbrikken `rs-mark-anbefalt`; de andre stoppenes brikker får `dempet` (`rs-mark-dempet`, 60 % og «linje · N min» uten «gå om»). `null` = ingen anbefaling og ingen nedtoning; utelatt parameter = gammel regel (testene for Reise-symbolikken er uendret). Ingen nye data.
Test: `tests/kartStøtterAnbefaling.test.js` (røde mot gammel kode; 4 mutasjoner faller). Skjermbilde før/etter 390 px (mørk) av den ekte `stoppEtikettHtml`.
Onboarding: kartet og kortet sier det samme — finner ✔ (anbefalt stopp er markert), forstår ✔ («gå om» står bare der du skal gå), verdi ✔; ingen ny introduksjon.
**Forbehold:** ikke prøvd på telefon eller med ekte kartfliser/Entur; nedtoningen (60 %) er et anslag; lys modus ikke fotografert.

## 124. Status (v1.218.546): Reisekort iterasjon 5 — alternativer med forskjell i gange

**Brukerproblem:** «Andre alternativer» sa «10 min senere framme» og «fra Mortensrud · 9 min å gå», men brukeren måtte selv regne ut hva alternativet koster i gange mot anbefalt.
**Endring:** `merTekst` (`src/anbefaling.js`, én definisjon) legger til `gangForskjellTekst`: «10 min senere framme · +4 min å gå» / «3 min kortere å gå». Tom når gangtiden er lik (samme stopp) eller ukjent hos en av dem. Ingen ny data (`x.gang` finnes på alle rader).
Test: `tests/anbefaling.test.js` (2 nye; 2 mutasjoner faller). Hele suiten + bygg kjørt.
Onboarding: alternativene sier selv hva de koster — finner ✔ (på raden, ikke en boks), forstår ✔, verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på telefon; «ca.» for anslått gangtid vises ikke på alternativene (flagget finnes bare på anbefalt); skjermbilde av den ekte raden ble ikke tatt (bare kontrollert at teksten, ca. 190 px, får plass på 390 px).

## 125. Status (v1.218.547): Reisekort iterasjon 6 — gangtiden står én gang

**Brukerproblem:** «N min å gå» sto både i topplinja og i anbefalt-kortet (siden iterasjon 1): støy, og to steder som må være enige.
**Endring:** topplinja (`stopHeadHtml`) utelater gangtallet når anbefalt-kortet vises og gjelder samme stopp som overskriften (`gangStårIKortet`, `src/anbefaling.js`; `_anbKart` fra iterasjon 4 og hodestoppet). Retningen («mot sørøst») står igjen. Uten anbefaling, ved «nærmeste stopp · finner beste …» eller når kortet gjelder et annet stopp, er topplinja uendret (da har ikke kortet tallet).
Test: `tests/gangIToppen.test.js` (3 mutasjoner faller). Full suite + bygg kjørt.
Onboarding: gangtiden står der handlingen står (kortet) — finner ✔, forstår ✔, verdi ✔ (mindre støy); ingen introduksjon.
**Forbehold:** ikke prøvd på telefon; toppen blir én bit kortere (høyden i `.rk-topp` endres litt — kortet flytter seg ikke fordi toppen er utenfor rullefeltet); topplinja leser kortets anbefaling fra forrige tegning (som hodestoppet), så første tegning etter en endring kan vise tallet ett sekund lenger.

## 126. Status (v1.218.548): Reisekort iterasjon 7 — respons: lista skrives ikke på nytt når den er uendret

**Observert (målt i kode og nettleser):** render-tikket (`renderTickMs` = 1 s) kaller `_renderBody`, som skrev hele `#auto-body` og `#auto-fast` med `innerHTML` og bandt alle lyttere på nytt — hvert sekund, også når ingenting hadde endret seg (topplinja hadde allerede en slik vakt, lista hadde ingen). Følge: et trykk som varer over et tikk mister klikket fordi knappen byttes ut mellom ned og opp (Chromium-måling med ekte mus: **20 av 20** trykk som spenner over en omskriving mistes; med vakt 0 av 20), og tekstmarkering/fokus nullstilles. Sannsynlig andel mistede trykk i praksis ≈ trykkets varighet / 1 s (ikke målt på telefon).
**Endring:** `uendretTegning` (`src/anbefaling.js`): lista og den faste toppen skrives bare når HTML er endret, noden fortsatt er den vi skrev (andre skrivere av `#auto-body` bytter den) og `_dirs` er samme objekt (nye avganger → nye lyttere). Hele resten av `_renderBody` (lytterbinding) hoppes over ved uendret tegning.
Test: `tests/uendretTegning.test.js` (3 mutasjoner faller). Full suite + bygg kjørt.
Onboarding: appen oppleves mer responsiv — «trykk som ikke virket» er den typiske usynlige friksjonen; finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** ikke prøvd på telefon; handlere beholdes fra forrige tegning når HTML er lik (rad-objektene er da de samme så lenge `_dirs` er det); frekvensen av mistede trykk er ikke målt hos deg — Chromium-målingen viser mekanismen, ikke raten. Ikke undersøkt: kartet (`_renderMap`) tegnes også hvert tikk (egen vakt `_aKey`).

## 127. Status (v1.218.549): Reisekort iterasjon 7b — kartvakten følger anbefalingen

**Gjennomgang av kartvakten (`_renderMap`, `_aKey`):** kartet tegnes bare når nøkkelen (stopp, posisjon ~100 m, antall stopp, gangminutter, kortrute, zoom, ledig flate, retning/filter, og – uten valgt reise – avgangene og minuttet) endres; resten av tikkene returnerer tidlig. Det er riktig og roer kartet.
**Funn (min egen feil fra iterasjon 4):** kortets anbefaling (`_anbKart`) var ikke i nøkkelen. Byttet anbefalingen stopp eller avgang uten at noe annet i nøkkelen endret seg, sto den gamle markeringen (blå brikke/nedtoning) til neste minutt — og uten minuttledd i nøkkelen (når en reise er valgt, `kortLinje`) lenger.
**Endring:** `anbefalingKartNøkkel` (`src/anbefaling.js`: stopp + avgangsminutt) er med i nøkkelen. Ikke endret: minuttleddet er bevisst bare med uten valgt reise.
**Ikke rettet (observasjon):** med valgt reise (`kortLinje`) har nøkkelen ikke minuttledd, så avgangsbrikkene («73 · 6 min») på kartet oppdateres da bare når noe annet endres. Det er ikke Reisekortets vanlige tilstand; tas hvis du ser det.
Test: `tests/kartNøkkelAnbefaling.test.js` (2 mutasjoner faller).
Onboarding: kart og kort er ikke lenger uenige i opptil et minutt — finner ✔ forstår ✔ verdi ✔; ingen ny flate. **Forbehold:** ikke prøvd på telefon eller i det ekte kartet.

## 128. Status (v1.218.550): Reisekort iterasjon 8 — «ca.» på alternativenes gangtid

**Brukerproblem:** alternativer fra et annet stopp viste «fra Mortensrud · 9 min å gå» som om gangen var målt, selv når den bare var anslått (luftlinje). Anbefalt-kortet sa «ca.»; raden under sa det ikke. Anslått ≠ målt er nettopp det «si hva du ikke vet» krever.
**Endring:** `radGangCa` (`src/views/auto.js`, ren) setter `x.gangCa` per rad ut fra samme `_gangMålt`-kilde som anbefalt-kortet; raden (`tavleRad.js`) leste allerede `gangCa`. Bare rader fra et annet stopp (de som viser tallet) og bare når gangen er anslått; ukjent gir ingen «ca.».
Test: `tests/gangCaAlternativ.test.js` (2 mutasjoner faller). Full suite + bygg kjørt.
Onboarding: usikkerheten sies der tallet står — finner ✔ forstår ✔ verdi ✔; ingen ny flate, ingen ny tekst utover «ca.».
**Forbehold:** ikke prøvd på telefon; skjermbilde ikke tatt (én to-bokstavs endring i en eksisterende tekst).

## 129. Status (v1.218.551): Reisekort iterasjon 9 — på holdeplassen

**Brukerproblem:** Står du ved stoppet, sa anbefalt-kortet fortsatt «GÅ OM 3 MIN · fra Bøler · 1 min å gå · gå kl. 22:12» — en gange du ikke skal gjøre, og et «gå om» som egentlig er «går om». Situasjonen 2 i bestillingen («på holdeplassen: finn og ta riktig avgang») hadde ingen egen presentasjon.
**Endring (minste, uten ny situasjon):** når målt avstand til anbefalt stopp er innen `AT_STOP_M` (120 m, den ene grensen som alt fra før bruker), sier kortet «ved <stopp>» (`vedMerke`), det store tallet er tiden til avgang med ordet «går om» (eller «går nå»), og «N min å gå» og «gå kl.» utgår. Sporet står uendret til høyre. Bare anbefalt-kortet; vanlige rader og alle andre tilfeller er uendret. Ingen endring i situasjonsmodellen (`src/views/reise/situasjon.js`): en posisjonsfiks skifter fortsatt ikke situasjon, dette er ren presentasjon av samme gangtall.
Test: `tests/vedStoppet.test.js` (4 mutasjoner faller). Før/etter-skjermbilde 390 px (mørk). Full suite + bygg kjørt.
Onboarding: kortet sier det som gjelder der du står — finner ✔ (tallet og stedet er det du trenger), forstår ✔ («ved» og «går om»), verdi ✔; ingen ny flate eller introduksjon.
**Forbehold:** ikke prøvd på telefon; GPS-nøyaktighet avgjør om du regnes som «ved» (avstanden er langs gangrute, ca. 120 m); margin-folden sier fortsatt «Går du om N min …» (ikke endret); marginen regnes mot gangtiden som før.

## 130. Status (v1.218.552): Reisekort iterasjon 10 — margin-folden ved stoppet

**Brukerproblem:** etter iterasjon 9 sa kortet «ved Bøler · går om 4 min», men folden under sa fortsatt «Går du om 3 min, rekker du med ca. 2 min margin» — den siste «gå om»-teksten ved stoppet, og bufferen din fremstilt som en margin når ingen skal gå.
**Endring:** `marginTekst` får `ved` + `minTilAvgang` (samme «ved stoppet»-avledning som kortet: målt avstand ≤ `AT_STOP_M`). Ved stoppet: «Du står ved stoppet — avgangen går om N min.» (eller «går nå»); lukket fold sier «Ved stoppet» (`margeTone`). Grå posisjon er fortsatt «usikker». Ellers uendret.
Test: `tests/marginVedStoppet.test.js` (3 mutasjoner faller).
Onboarding: teksten i folden stemmer med kortet — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** ikke prøvd på telefon; bufferen (ekstra tid) vises ikke som margin ved stoppet (den er en gangmargin).

## 131. Status (v1.218.553): Reisekort iterasjon 11 — kart og rad henger sammen

**Brukerproblem:** avgangsbrikkene på Reisekort-kartet («3 · gå om 2 min») var bare tekst; for å se hvilken rad i kortet de gjaldt måtte brukeren lete etter linje og tid selv.
**Endring:** trykk på en brikke utheves og scroller raden den gjelder (`src/ui/radKart.js`: `finnRadEl`, `visRadEl`; ring i `--accent` i 1,5 s). Brikke og rad bærer samme to fakta (`data-linje`, `data-ms`); treff = samme linje og avgang innen 30 s. Finnes raden ikke (filtrert bort eller i «ikke rekker»-folden) skjer ingenting — ingen gjetting. På nabostopp pinnes stoppet bare når trykket ikke traff en brikke (som før). Ingen ny data; `ms` følger brikken fra `tilbudPerModus`/`reisekortStopp`. Kartet panorerer/zoomer ikke (kartreglene).
Test: `tests/kartRad.test.js` (5 mutasjoner faller).
Onboarding: kart og kort peker på hverandre — finner ✔ (brikken er trykkbar og raden lyser), forstår ✔, verdi ✔ (færre øyne-søk); ingen introduksjon.
**Forbehold:** ikke prøvd på telefon eller i det ekte kartet; skjermbilde av uthevet rad ble ikke tatt (min harness gjengir ikke radens app-stil, så bildet ville ikke vist noe ekte); brikkene er små trykkflater (11 px tekst) — kan kreve større treffflate; åpner ikke «ikke rekker»-folden automatisk.

## 132. Status (v1.218.554): Reisekort iterasjon 12 — gangruten til anbefalt stopp

**Funn:** kartet hadde en tredje definisjon av «hvor skal jeg gå»: gangruten tegnes til ankerstoppet (`_stop`) og til «øverste alternativ» (`velgAltRad`), ikke til stoppet anbefalt-kortet sender deg til. Går den anbefalte avgangen fra et annet stopp enn begge, fikk det ingen rute på kartet, og to ruter konkurrerte.
**Endring:** alternativstoppet på kartet er det anbefalte stoppet når det ikke er ankeret (`anbefaltStoppForKart`); har det en kjent gangrute, er den den ene ruten (+ «gå hit»), ellers står ankerets rute til den kommer (`gangRuterForKart`). `_atAltVelg` beholder gammel regel som reserve. Ingen endring i innramming/zoom; regel i `docs/kartregler.md`.
Test: `tests/gangruteAnbefalt.test.js` (5 mutasjoner/3 binderinger; de fire mutantene feller testen).
Onboarding: kartet viser den ene veien kortet snakker om — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** ikke prøvd på telefon, mot ekte kartfliser eller ekte gangruter (Valhalla nås ikke herfra) — ingen skjermbilde; byttet av alternativstopp i et tikk kan gi én omtegning av kartet (nøkkelen invalideres bevisst ved endring); Auto-tavle (ikke Reisekort) er uendret; ankerets rute dimmes ikke, den utelates når det anbefalte stoppets rute er kjent.

## 133. Status (v1.218.555): Reisekort iterasjon 13 og 14 — trykkflate og minuttledd på kartbrikkene

**13 — trykkflate:** avgangsbrikkene på kartet er ca. 19 px høye (11 px tekst) — for små å treffe med tommelen, og de er nå trykkbare (iterasjon 11). En usynlig utvidelse (`::after`, `inset:-11px -2px`) gjør trykkflaten ca. 40 px høy; sidene bare 2 px fordi naboen står 4 px unna. Ingen visuell endring.
**14 — minuttledd:** med valgt reise (`kortLinje`) hadde kartnøkkelen ikke minuttledd, så brikketeksten («73 · 6 min») sto til noe annet endret seg. `minuttNøkkel` er nå med i nøkkelen også da (i Reisekort). Kartet tegnes da på nytt én gang i minuttet; innramming og zoom styres av egen nøkkel og røres ikke.
Test: `tests/brikkeTrykkflate.test.js`, `tests/kartMinuttNøkkel.test.js` (4 mutasjoner faller).
Onboarding: brikken er enklere å treffe og viser riktig tid — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** ikke prøvd på telefon; utvidelsen kan overlappe en nabobrikke ved svært tette stopp (sidene er holdt smale; ikke målt mot ekte kart); trykkflatens størrelse er en CSS-kontrakt, ikke målt i en ekte nettleser; **ikke gjort:** JS-reserve for snap-rulling — den kan ikke prøves på iOS herfra, og en blind rullehåndterer er en større risiko enn gevinsten uten et konkret funn fra telefon.

## 134. Status (v1.218.556): Flyplass som reisemål, steg 1 — data og felles regel

**Bakgrunn:** «Hvordan kan vi bruke retningschip-tilnærmingen til å finne reiser til flyplasser?» — valgt: hele landet fra start. Appen kjente ikke flyplasser.
**Endring (ingen skjerm):** `src/api/flyplasser.js` (47 flyplasser, `nærmesteFlyplass`, `retningMotFlyplass`), `retningMotPunkt` trukket ut av `centreward` (én regel; sentrumsatferd uendret, bundet av eksisterende tester), `scripts/sjekk-flyplasser.mjs`. Skriptet ble kjørt mot Entur (nåbar fra sandkassen denne gangen): 45 av 47 innen 1 km; Honningsvåg (5,2 km: lengdegraden var feil) og Farsund (1,7 km: Enturs stoppested ligger ved terminalveien) er flyttet til Enturs koordinat; 36 `stoppId`-er fylt ut (BGO bevisst null: treffet var helikopterterminalen). Regel og tall i `docs/retningschips.md`.
Test: `tests/flyplasser.test.js` (4 mutasjoner faller; M2 «radius» overlevde først og fikk egen test).
Onboarding: ingen brukerflate.
**Forbehold:** radius 150 km og grensene 2,0/1,2 km er hypoteser; Entur-treffene er nærhet, ikke bevis for terminalpunktet; ingenting er prøvd mot ekte avganger.

## 135. Status (v1.218.557): Flyplass som reisemål, steg 2 — chipen «mot flyplassen»

**Endring:** `fly` er et nytt valg i retningsmodellen (`AT_RETNINGER`, `filtrerRetning`, `retningsvalg({ flyNavn })`); `flyDom` i `reiseoppgaver.js`; `flyKortnavn`/`flyTekst` i `flyplasser.js`; koblet i Auto-tavle/Reisekort (`_tegnAutoTavle`, `_iValg`, `_retningTekst`) og Reise (`byggUtvalg`). Står bare med flyplass innen 150 km; dempet og forklart uten linjer; `ukjent` retning filtreres ikke bort. Regler i `docs/retningschips.md`.
Test: `tests/flyChip.test.js` (6 mutasjoner faller; én overlevde først og fikk egen test); to paritetstester i `tests/retningsvalg.test.js` oppdatert bevisst (Oslo-fiksturen har nå en flyplass innen radius).
Onboarding: «mot flyplassen» står der det kan brukes (innen 150 km) og er dempet og forklart når ingenting går dit — finner ✔ forstår ✔ («mot Gardermoen» sier hvor) verdi ✔ (flyplassreisen er ett trykk, ikke et søk); ingen introduksjon.
**Forbehold:** ikke prøvd på telefon; ikke sett med ekte avganger (om Flytoget/Gardermoen-tog klassifiseres «mot» fra ekte stopplister er ikke målt); chipen er en ekstra knapp i en rad som allerede er trang på 390 px — ikke fotografert; skjermbilde mangler fordi chiprada tegnes inne i `_tegnAutoTavle` og ikke kan bygges isolert uten å duplisere markup. Steg 3 (hele reiser, «være der kl.») er ikke gjort.

## 136. Status (v1.218.558): «Kartet er urolig» (video fra telefon)

**Observert (videoen, 7 s, Reisekort):** kartet veksler uten at du rører det mellom to tilstander — **A**: innrammet bredt/panorert, uten stoppsymbol og lapper, **B**: zoomet inn med symbolet «Mortensrud · gåtid: 10 min · 3 · 11 min» (stoppnavnet står der også dobbelt) — mens kortet under er helt stabilt. Brudd på AGENTS.md «Ro: ingenting skal hoppe».
**Reprodusert (ikke bare antatt):** den ekte appen i Chromium med emulert posisjon, GPS-støy (±60 m per sekund) og ekte Entur-data (`scripts/maal-kartro.cjs`): symbolet (glyf) vekslet 2↔1 ni ganger på 40 s. Instrumentering av kartnøkkelen (midlertidig, fjernet) viste hva som endret den: segmentet `w` (gangtid: verdi↔null) og segmentet `a` (kortets anbefaling: null↔stopp og stopp↔stopp, min egen `|a` fra iterasjon 7b og alternativstoppet fra iterasjon 12 forsterket det), og hver endring tegnet kartet på nytt, med nytt alternativstopp og ny innramming.
**Rettelse (årsaken, ikke symptomet):** `roligVerdi` — én funksjon som holder en inngang stabil til en ny verdi har holdt (3 s ved bytte, 10 s når den forsvinner) — på gangtiden i nøkkelen og på kortets anbefaling til kartet (`_anbKart`, `_atAlt`). Etter rettelsen: **1 endring på 40 s** (første tegning) ved støy på 25, 60 og 100 m. Regel i `docs/kartregler.md`.
Test: `tests/roligVerdi.test.js` (5 mutasjoner faller), bindinger i `kartStøtterAnbefaling`/`gangruteAnbefalt`.
Onboarding: ingen ny flate; ro i kartet (AGENTS.md «Ro: ingenting skal hoppe, blafre eller kreve skrolling») — finner ✔ forstår ✔ verdi ✔.
**Forbehold:** reprodusert med emulert støy i Chromium, ikke på iPhone med ekte GPS; om videoens uro hadde nøyaktig denne årsaken kan jeg ikke bevise, men samme symptom (symbolet og innrammingen alternerer) og samme kilde (flimrende inngang i kartnøkkelen) er målt og borte; det kan finnes andre flimrende inndata; anbefalingen når kartet nå inntil 3 s senere enn kortet (bytte) og 10 s senere når den forsvinner (bevisst, ro).

## 137. Status (v1.218.559): Reisekort iterasjon 16 — du står ved stoppet, og du rekker det som går nå

**Brukerproblem (skjermbilde 08:08):** «Du er ved Mortensrud», blå prikk ca. 30 m fra stoppet — og T3 som gikk 08:09 sto som «NÅ · rekker ikke», gjennomstreket. Dessuten var «74 · gå om 1 min» fremhevet som anbefalt på kartet mens lista sa at 74 var innstilt.
**Årsak 1:** ved-stoppet-regelen (`AT_STOP_M` = 120 m: uten buffer og uten minimum) rundet fortsatt OPP til hele minutter: 30 m ≈ 22 s ble 1 min, og `minsToLeave` (hele minutter) ga −1 for en avgang om 50 s. **Årsak 2:** `reisekortStopp` sjekket bare `c.innstilt`, ikke `erInnstilt(call)` som resten av appen.
**Rettelse:** (1) `gangMinutter` ved stoppet avrunder (ikke opp): ≤ 41 m = 0 min, 42–120 m = 1 min; utenfor grensen er alt som før. «0 min å gå» vises ikke (toppen viser avstanden i meter, fra-merket nevner den ikke). (2) Kartet leser `erInnstilt(call)` — brikker og anbefaling hopper over innstilte avganger.
Test: `tests/vedStoppetRekker.test.js` (4 mutasjoner faller).
Onboarding: appen skjønner at du står ved stoppet og at du rekker det som går nå; kartet viser aldri en innstilt avgang som anbefalt — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Ikke gjort (neste i forslaget):** gangtid til radens egen perrong og dynamisk «inne på stasjonen»-radius (store stasjoner), «stramt» i stedet for «rekker ikke» under ca. 15 s, og «ved stoppet» som varer når posisjonen blir grå (undergrunn).
**Forbehold:** ikke prøvd på telefon; avrundingen (±30 s) er bevisst «ærlig» og ikke konservativ: en avgang som går om 35 s og et stopp 50 m unna (36 s) regnes som rekkbar og kan i praksis bli nær; GPS-usikkerhet (20–50 m) er større enn forskjellen mellom 0 og 1 min.

## 138. Status (v1.218.560): Reisekort iterasjon 17 — inne på stasjonen: perrongen og stasjonens størrelse

**Brukerproblem (oppfølging av §137):** «ved stoppet» var en fast radius (120 m) rundt stoppestedets midtpunkt, og gangen regnet til midtpunktet. På en stor stasjon (Oslo S, perronger opp mot 200 m fra midtpunktet) står du på stasjonen men regnes som «gå 3 min» til et punkt du ikke skal til, og «rekker ikke» kan bli feil for det sporet du faktisk står ved.
**Endring:** `src/stasjon.js`: `stasjonsRadius` (lengste avstand til en perrong + 30 m, minst `AT_STOP_M` 120 m, tak 400 m) og `gangTilPerrong` (gangen til RADENS egen perrong når du er inne på stasjonen: avrundet, uten buffer og minstetid som ved stoppet; ellers null = stoppestedet som før). `radGang` tar perrongen først; anbefalt-kortet bruker samme tall (`_anbPerr`); perrongene hentes for tavlas stopp (`hentPlattformer`, mellomlagret) og lista tegnes på nytt når de er der.
Test: `tests/stasjonPerrong.test.js` (4 mutasjoner faller); `tests/anbefalingGangtid.test.js` oppdatert bevisst (og en påstand som siden §129 ved en feil sto i en kommentar er gjort aktiv igjen).
**Målt i den ekte appen** (Chromium, ekte Entur, emulert posisjon 16 m fra Mortensrud): toppen sier «ca. 16 m» (ikke «0 min å gå»), og kartet er rolig: **1 endring på 40 s** med 0 og 60 m GPS-støy (`scripts/maal-kartro.cjs`).
**Ikke gjort, med begrunnelse:** (1) «Stramt» i stedet for «rekker ikke» er en PRODUKTBESLUTNING (skal appen anbefale en avgang man må løpe til?), ikke en avrunding — lagt fram for brukeren. (2) «Ved stoppet» når posisjonen blir grå under bakken: appen regner allerede fra siste kjente posisjon, og marginen sier «Posisjonen er gammel — marginen er usikker» (testet); ingen ekstra logikk lagt til.
Onboarding: appen skjønner at du er inne på stasjonen og regner mot sporet du skal til — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** ikke prøvd på telefon eller på en stor stasjon med ekte perrongdata (Entur-perrongene kan ha unøyaktige koordinater); undergrunnsstasjoner uten GPS er ikke prøvd; flyplass steg 3 er ikke gjort.

## 139. Status (v1.218.561): Flyplass som reisemål, steg 3 — hele reiser og «være ved flyplassen kl. …»

**Endring:** (a) trykk på «mot Gardermoen» gir også HELE reiser dit (samme mekanisme som mot sentrum/hjemover: `_kombiMål('fly')` → `flyMål`; Reise `byttemål('fly')`); (b) feltet «Være ved Gardermoen kl. [HH:MM]» med «Reis senest kl. … — framme … · N min før» (`src/flyAnkomst.js`, `src/ui/flyFrist.js`, `_flyFristFor/_flyHtml` i auto.js), via framover-søk i fire vinduer og filtrering på faktisk ankomst (tripGQL har ikke arriveBy). Alle 47 flyplasser har nå NSR-stoppested-id (`--id` i skriptet).
**Funn under måling i den ekte appen (Mortensrud, ekte Entur):** chipen «mot Gardermoen» listet T-bane 3 og buss 76 — de nærmer seg flyplassen på vei inn mot Oslo, men går ikke dit. Rettet: linja må gå til flyplassen (nærmeste stopp innen 5 km). Etter: chipen viser bare FB10 (flybussen), og frist 3 timer fram ga «Reis senest kl. 12:48 — framme 13:49 · 4 min før» (T3 → Flytoget FLY2), RE11 og L2 → FLY1.
Test: `tests/flyAnkomst.test.js`, `tests/flyFrist.test.js`, utvidet `flyChip`/`flyplasser` (6+1 mutasjoner; M5 «alle søk feilet» overlevde først og fikk egen binding).
Onboarding: ett felt, ett svar: «Hva må jeg reise senest for å være ved flyplassen kl. X?» — finner ✔ (chipen står bare nær en flyplass, feltet bare når den er valgt) forstår ✔ («Reis senest kl. …») verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på telefon; flytider, innsjekk og sikkerhet er ikke med og antas ikke; søket er ikke uttømmende (sies i teksten); frist-feltet ligger i rullefeltet under filterfolden (ved åpen fold må du rulle); Reise har ikke frist-feltet; 5 km og vinduene er hypoteser.

## 140. Status (v1.218.562): «Kartet hopper frem og tilbake» (video 2, 18:47)

**Observert (videoen):** kartet veksler i en regelmessig firkantbølge (≈ 1 s i hver tilstand) mellom to innrammninger — en PAN, ikke symbolflimring (video 1 var noe annet og er rettet i §136).
**Reprodusert i den ekte appen** (Chromium, ekte Entur, klokka ≈ 18:48 som i videoen, emulert posisjon ca. 800 m NV for Mortensrud T, GPS-støy ±30 m): **30 endringer på 40 s**. Midlertidig instrumentering av kartnøkkelen (fjernet) viste at segment 0 — selve stoppet (`_stop`) — veksler: `Ljabru ↔ Kantarellen ↔ Munkerud ↔ Granebakken` 14 ganger på 40 s, hver gang med full omtegning og ny innramming. Årsak: `stopBand` gir «bedre band» til stoppet du «går mot», og retningen (`stopWay`, fra posisjonsspor) veksler med støy; `pickStop` lot «bedre band» overstyre både metermarginen og dvelen og byttet umiddelbart.
**Rettelse:** bedre band må ligge først i `PICK_BEDRE_MS` (8 s) i strekk (nullstilles når det sittende er først igjen); unntak ved band 0 (du står ved det nye stoppet) og når det sittende er ute av lista. Regel i `docs/kartregler.md`.
**Etter rettelsen (samme måling):** 3 endringer på 40 s ved ±30 m støy (oppstarten) og 1 ved ±60 m — før: 30.
Test: `tests/pickStopRetningsstoy.test.js` (4 mutasjoner faller); `tests/autoStops.test.js` oppdatert bevisst («går mot»-bytte tar nå PICK_BEDRE_MS).
Onboarding: ro i kartet og overskriften (AGENTS.md «Ro: ingenting skal hoppe») — finner ✔ forstår ✔ verdi ✔; ingen ny flate.
**Forbehold:** reprodusert med emulert GPS-støy i Chromium, ikke på iPhone; en reell retningsendring (du snur og går mot det andre stoppet) tar nå opptil 8 s før overskriften bytter; 8 s er en hypotese (lengre enn støyen 1–3 s, kortere enn viktighetsdvelen på 20 s); kan finnes flere stopp-flipper (lista-valget via `listeStoppRo` har egen ro fra før).

## 141. Status (v1.218.563): video 3 (19:34) — samme symptom, forklart av gammel versjon; måleskriptet utvidet

**Observert (video 3, 4 s):** kartet veksler i en 2-sekunders syklus mellom tre tilstander (bred innramming uten Mortensrud-symbol, innzoomet med symbolet, og et bilde midt i en animert panorering/zoom med tomme fliser). Kortet og overskriften «Mortensrud» er helt stille; filteret står på «alle · regionalt».
**Målt (ekte app, ekte Entur, klokka ≈ 19:5x Oslo, samme situasjon: posisjon der Mortensrud er «beste stopp herfra» ≈ 10 min å gå (59.8525, 10.8215), «hvor langt» = regionalt, ±30 m GPS-støy, 40 s):** **v1.218.561 (før rettelsen): 31 endringer** (overskriften viser Mortensrud — dens `hodeStopp` — mens ankerstoppet `_stop` flipper mellom nabostopp; det forklarer en stille overskrift og et kart som hopper). **v1.218.562 og nyere: 1 endring** (også gående ved 1,4 m/s: 2). Videoen er altså konsistent med eldre kode: en hjemskjerm-PWA laster ny kode først når den lukkes helt og åpnes på nytt. Versjonen vises nederst i «mer»-menyen (`#board-version`).
**Ingen kodeendring i appen.** `scripts/maal-kartro.cjs` er utvidet (lagret rekkevidde, gange mot stoppet, varighet) så målingen kan gjentas med dine omstendigheter.
Onboarding: ingen brukerflate (måleskript og dokumentasjon).
**Forbehold:** jeg kan ikke vite hvilken versjon telefonen kjørte (bevis mangler); er kartet fortsatt urolig etter at appen er lukket helt og åpnet på nytt, trenger jeg en ny video og appversjonen fra «mer»-menyen. Chromium-emulering er ikke iPhone.

## 142. Status (v1.218.564): «Velg hvor du er» — valgt forslag står i søkefeltet

**Brukerproblem (skjermbilde 19:43):** i «Velg hvor du er» (stedkartet) flyttet kartet seg og adressen ble vist når brukeren trykket et forslag i autofullføringen («Trondheim lufthavn, Stjørdal»), men søkefeltet viste bare det som var skrevet («Trond»). Tastaturet sto dessuten over kartet.
**Årsak:** `bindPlaceInput` (`src/ui/suggest.js`) kaller bare `onPick(r)`; stedkartets `flytt(r)` flyttet kartet men satte aldri feltets verdi (og chipene for stopp i nærheten likeså).
**Endring:** `fyllSøkefelt` (`src/ui/stedKart.js`): forslaget (og en trykket chip) settes i feltet og feltet mister fokus (tastaturet lukkes så kartet er synlig); å sette verdien utløser ingen ny `input`-hendelse og dermed ikke et nytt søk. De andre `bindPlaceInput`-brukerne tegner feltet på nytt eller bytter skjerm ved valg og er ikke berørt.
Test: `tests/stedkartSokefelt.test.js` (4 mutasjoner faller).
Onboarding: svaret du velger står der du valgte det — finner ✔ forstår ✔ verdi ✔; ingen ny flate, ingen ny tekst.
**Forbehold:** ikke prøvd på iPhone (tastaturlukking med `blur()` er standard, men oppførselen i PWA/Safari er ikke sett); hvis brukeren drar kartet etter valget, står den gamle teksten igjen i feltet (adressen under nåla viser det nye).

## 143. Status (v1.218.565): flyplass — stoppet på linja som ligger nærmest flyplassen

**Bestilt (brukerens presisering):** «Appen må sjekke hvilket stopp på valgt linje eller rute som er del av flyplassfilteret og som ligger nærmest flyplassen.»
**Endring:** når «mot flyplassen» er valgt, får hver rad en linje med stoppet på turen (`stopsAhead`) som ligger nærmest flyplassen: «av ved Oslo lufthavn stasjon · ved flyplassen» (`stoppNærmestFlyplass`, `flyAvTekst`, `src/api/flyplasser.js`; `x.flyAv` i `_tegnAutoTavle`, `.at-fly-av` i `tavleRad.js`). «Ved flyplassen» = innen `FLY_VED_M` (400 m; Oslo lufthavn stasjon ligger 227 m fra flyplassens punkt, målt mot Entur); ellers «850 m / 3,3 km fra flyplassen». Luftlinje, ikke gangavstand.
**Målt i den ekte appen** (ekte Entur, posisjon Oslo S): FLY2, FLY1 og RE11 viser «av ved Oslo lufthavn stasjon · 227 m fra flyplassen» (før grensen ble flyttet til 400 m).
Test: `tests/flyAvStopp.test.js` (3 mutasjoner faller).
Onboarding: raden sier hvor du går av for flyplassen — finner ✔ (på raden, ikke en boks) forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på telefon; luftlinje til flyplassens terminalpunkt (kontrollert mot Entur ≤ 1 km), ikke gangavstand; vises på radene i flyplass-chipen, ikke i avgangsdetaljene eller som markering på kartet (neste steg hvis ønsket); bare Auto-tavle/Reisekort, ikke Reise.

## 144. Status (v1.218.566): flyplass — stoppet nærmest flyplassen i avgangsdetaljene og på kartet

**Bestilt:** «Ja, ta avgangsdetaljene og kartmarkeringen» (oppfølging av §143).
**Avgangsdetaljene:** åpnes en rad/reise fra flyplass-chipen, følger `_flyAv` med (`_åpneRad`, `.at-kombi`, `.fly-rad`); `selected.js` viser «✈ Gå av ved Oslo lufthavn stasjon · ved flyplassen» (`flyAvDetaljHtml`, samme tekst som raden). For reiser med bytte regnes alle kollektivetapper (`flyAvFraBein`, `src/flyAvReise.js`), ikke bare første. Åpnes detaljene uten chip: ingen linje.
**Kartet:** flyplassen (✈ + kortnavn) og «av her · ved flyplassen» tegnes når `fly` er valgt; med ro (`roligVerdi`) og eget ledd i nøkkelen; innrammingen tar dem med bare innen 12 km (`flyRammePunkter`, `docs/kartregler.md`).
**Målt i den ekte appen** (ekte Entur): Oslo S + «mot Gardermoen»: markører og lapper «Gardermoen» / «av her · ved flyplassen» i kartlaget, åpnet rad ga «✈ Gå av ved Oslo lufthavn stasjon · ved flyplassen»; 60.185, 11.085 (nær flyplassen): ✈-brikken «Gardermoen» synlig i utsnittet (skjermbilde).
Test: `tests/flyDetaljerKart.test.js` (5 mutasjoner faller).
Onboarding: samme opplysning på raden, i detaljene og på kartet — finner ✔ forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; flyplassen ligger vanligvis utenfor det lokale utsnittet (12 km-regelen; kan justeres); luftlinje; ikke i Reise-skjermen; «av her» står på anbefalt/første rad, ikke på alle linjer samtidig.

## 145. Status (v1.218.567): anbefalt-kortet — «anbefalt» står én gang, folden bare når den sier noe

**Bestilt (skjermbilde 20:45):** «Dobbelt opp med info om at denne avgangen anbefales.» og «Nederst: liten verdi i dette feltet. Bør det kuttes?»
**Dobbel:** kortet sa «Anbefalt akkurat nå» i tittelen og «★ anbefalt» som merke i samme topplinje. Merket er fjernet (og `.anb-merke`-stilen); tittelen sier det én gang.
**Folden («Rekker akkurat ▾»):** vises nå bare når den har noe å si: stram/usikker margin, eller når anbefalingen ikke er «første du rekker» (tidligst framme / mest margin — da forklarer «Hvorfor anbefalt?» valget). Ved ok-margin på første avgang du rekker står ingen fold: «gå om N min» og «gå kl.» sier det allerede. Margin- og ved-stoppet-teksten står uendret inni folden når den vises (`visFold` i `src/ui/anbefalingKort.js`). Ingen avgang og ingen informasjon er slettet; tonen (stram/usikker) er fortsatt synlig uten å trykke.
Test: `tests/anbefalingKortFold.test.js` («anbefalt står én gang», «folden står bare når den sier noe»); 3 mutasjoner faller (alltid fold, merket tilbake, ok-grenen fjernet). Før/etter sett i 390 px mørk (jsdom-HTML i Chromium).
Onboarding: kortet leses på to linjer i stedet for fire — finner ✔ (handling og klokkeslett øverst) forstår ✔ (grunnen vises når den avviker) verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; lys modus ikke sett; hvem som ser «mest margin»/«tidligst framme» får fortsatt folden (valgt kriterium forklares).

## 146. Status (v1.218.568): fristfeltet «Være ved flyplassen kl.» — tidsvelgeren lukket seg

**Rapportert (iPhone-skjermbilde 20:57):** tidsvelgeren (hjulene) lukket seg før brukeren rakk å velge.
**Årsak (lest, ikke målt på telefon):** iOS sender `change` for hvert hjulsteg, og `change` kalte `_renderBody()`, som tegner feltet på nytt (nytt element) — velgeren forsvant midt i valget. Også tikket hvert sekund kunne bytte ut feltet.
**Rettelse:** `change` lagrer bare verdien; lista tegnes først når feltet mister fokus (`blur`, altså ✓/utenfor), og `_renderBody` hopper over tegning mens fristfeltet har fokus.
Test: `tests/flyFristFokus.test.js` (kildebinding; 2 mutasjoner faller).
Onboarding: valget går å fullføre; finner ✔ forstår ✔ verdi ✔ (reisene til flyplassen kommer når velgeren lukkes).
**Forbehold:** ikke prøvd på iPhone (Chromium kan ikke gjengi iOS-hjulet); på skrivebord tegnes lista først når feltet forlates.

## 147. Status (v1.218.569): flyplass — reiser med bytte vises

**Rapportert:** «Reisemuligheter mot flyplasser ser ikke ut til å hente annet enn direkte forbindelser.»
**Årsak (lest i koden; ikke målt mot ekte Entur):** reisesøket til flyplassen ble hentet, men bytte-radene ble filtrert mot «tidligste ankomst i avgangslista» (`besteAnk`). For flyplass-chipen gjelder listas ankomster andre steder enn flyplassen, så nesten alle bytte-reiser falt bort (krav: slå lista med ≥ 3 min). Bare 6 reiser ble hentet, som oftest direkte.
**Rettelse:** for `fly` måles bytte-reiser bare mot direkte reiser til flyplassen i selve svaret, med slakk 90 min (`KOMBI_FLY_SLAKK_MIN`, hypotese); 10 reiser hentes i stedet for 6. Gjelder både Reisekort/Auto-tavle og Reise. Frist-søket («Være ved … kl.») var ikke berørt.
Test: `tests/flyBytteReiser.test.js` (kildebinding; 3 mutasjoner faller).
Onboarding: finner ✔ (samme chip) forstår ✔ (bytter vises som linjekjede) verdi ✔ (reiser du faktisk kan ta til flyplassen).
**Forbehold:** ikke prøvd med ekte Entur-svar fra din posisjon; 90 min og 10 reiser er hypoteser; maks antall rader (`KOMBI_MAKS`) begrenser fortsatt hvor mange som vises.

## 148. Status (v1.218.570): flyfristen har dato

**Bestilt:** «Tidplukkeren for reiser til flyplass bør også ha dato.»
**Endring:** fristfeltet er `datetime-local` (min = nå, max = 14 dager fram) med fristen skrevet ut under («tir. 22. des. kl. 06:30»). `flyFristMs` tar «YYYY-MM-DDTHH:MM» (fortid/ugyldig → ingen frist) og beholder «HH:MM» (neste forekomst). Søkevinduene var alt relative til fristen, så en frist dager fram virker uten ny søkelogikk. Svar-tekstene («Reis senest …», «Fant ingen reise … innen …») får dato foran klokka når den ikke er i dag (`fristDato`, én definisjon).
Test: `tests/flyFristDato.test.js` (3 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (datoen står skrevet ut) verdi ✔ (kan planlegge flyturen dager fram).
**Forbehold:** ikke prøvd på iPhone (datetime-local-hjul + blur-løsningen fra v1.218.568); Entur har ofte ikke ruter mer enn uker fram, og «ingen reise» sier ikke at ingen finnes; 14 dager er en hypotese.

## 149. Status (v1.218.571): transport- og linjefilteret bor i kortet og er globalt

**Bestilt (skjermbilde 07:17):** flytt filteret for transportmidler og linjer fra kartet til kortet, og gjør det globalt (også enkeltlinjer).
**Endring:** ny `src/kartfilter.js` (én definisjon: lagring i de gamle nøklene `t.autoKartSkjult`/`t.autoKartSkjulteLinjer`, `reiseSkjult`, `utenSkjulteReiser`, `filterOppsummering`). Filterfolden i Reisekort/Auto-tavle har en egen del «Transportmidler og linjer» (piller bygget av retningene, ikke kartets bein) med «vis alle»; summary viser «uten trikk · linje 81 skjult» på egen linje når filteret er aktivt. Lag-panelet på kartet er fjernet; kartet leser filteret som før. **Globalt:** bytte-/kombirader og flyplassreiser i Auto-tavle og Reise (bytte- og søkerader) hopper over reiser der noen etappe er et skjult transportmiddel/linje (retningslista og anbefalt var alt filtrert).
Test: `tests/kartfilter.test.js` (5 mutasjoner faller); eldre kildepinner (lagTomt, edderkopp, kompassPlass, autoTavle, reiseTil, bytteForslag) oppdatert bevisst; `flyAnkomst`-testen fikk låst klokke (datoavhengig siden v1.218.570).
Onboarding: finner ✔ (filteret står i kortet der virkningen vises) forstår ✔ (oppsummering + «vis alle») verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; Reise har ingen egen filterdel (leser bare samme lagring; endres i Reisekort/Auto-tavle); Rute, avgangsdetaljer og Hjem følger ikke filteret; linjelista kommer fra stoppets retninger (linjer som bare tegnes på kartet kan ikke velges); ingen utløp for filteret (glemt filter vises i summary, «vis alle» nullstiller); retningschipenes tomtekst nevner ikke filteret ennå.

## 150. Status (v1.218.572): filterdelen klippes ikke av den åpne folden

**Rapportert (skjermbilde 09:22):** pillene «T-bane» og «Buss» i filterdelen ble kuttet i halvparten av kortet under.
**Årsak (lest i CSS):** den åpne folden ligger i den faste toppen med `max-height:min(40dvh,16rem)` og intern rulling; retningsknapper + husk/nullstill + filterdel ble høyere, så filterdelen havnet under kanten i en rull-boks som ikke så rullbar ut.
**Rettelse:** taket er `min(60dvh, kortets høyde − 8 rem, 28 rem)`; en åpen fold som likevel er for høy får bunn-fade (`merkRullbar`, klassen `rullbar`) så det ser rullbart ut; innholdet er kompaktere (husk/nullstill-forklaringen er «gjelder 12 t» med full tekst i `title`, ingen egen tittel-linje over pillene, tettere linjerad). Oppsummeringen viser linjenummer også for linjer som ikke finnes her («linjene 30, 31, 150 skjult», ikke «RUT:Line:30»), og merknadene sier «skjult av filteret» i stedet for «kartets filter» (Auto-tavle og Reise).
**Målt i ekte layout** (Playwright 390 px, appens CSS, fikstur i fast topp): kort på 520 px med 12 linjer — alle knapper synlige uten å rulle; kort på 420 px med 12 linjer — foldens innhold er 359 px mot tak 292 px, så den ruller med fade (alle knapper nås ved rulling); 5 linjer — alt synlig.
Test: `tests/kartfilter.test.js` (CSS-kontrakt, id-fallback, ordlyd, `merkRullbar`; 3 mutasjoner faller); ordlyd i Reise-testene oppdatert.
Onboarding: finner ✔ (knappene er synlige eller ser rullbare ut) forstår ✔ (linjenummer, «skjult av filteret») verdi ✔.
**Forbehold:** ikke prøvd på iPhone (dvh/safe-area og rulling i fast topp er iOS-følsomt); `--rk-h`-taket er en hypotese; på lavt kort med mange linjer må du fortsatt rulle i folden. Neste steg om det er for lite: flytt filterdelen ut av den faste toppen og inn i rullefeltet.

## 151. Status (v1.218.573): transportmidler og linjer har egen fold

**Spørsmål/bestilling:** «Burde transportmidler ha sin egen seksjonering med navn etc. som «velg retning» har?» → «Ja».
**Endring:** filterdelen er flyttet ut av retningsfolden til en egen fold rett under (`transportFoldHtml`, `data-fold="transport"`, egen husket åpen/lukket). Summary sier alltid tilstanden: dempet «alle transportmidler · velg» (36 px) når ingenting er skjult, accent-farge med oppsummeringen («uten båt, buss · linjene 30, 31, 150 skjult») når filteret er aktivt. Retningsfolden har bare retning, «hvor langt» og husk/nullstill (som hører til retningen). Auto-tavle uten kortform har de samme to foldene inline. Hele den faste toppen har tak (kortets høyde − 8 rem) og ruller hvis begge er åpne på et lavt kort.
**Målt i ekte layout** (Playwright 390 px, fikstur i fast topp, 12 linjer): begge lukket uten filter — topp 82 px (45 + 37); med filter 94 px; transportfold åpen på 520 px kort — alle knapper synlige uten rulling; begge åpne på 420 px kort — toppen er 405 px av 420 uten taket, så taket (nytt) begrenser den og lar toppen rulle.
Test: `tests/kartfilter.test.js` (4 mutasjoner faller: alltid aktiv, delt fold-nøkkel, uten oppsummering, filterdel tilbake i retningsfolden via kildepinnen).
Onboarding: finner ✔ (egen navngitt fold, tilstanden synlig lukket) forstår ✔ (retning og transportmidler er to ulike valg) verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; én ekstra linje (36–48 px) i den faste toppen; to åpne folder på lavt kort krever rulling i toppen; åpning av den ene lukker ikke den andre.

## 152. Status (v1.218.574): turen du sitter på er ikke en avgang i Reisekort

**Bestilt (skjermbilde 09:40):** appen må forstå at brukeren er ombord en spesifikk avgang, så kortene i lista blir relevante. **Tynn første leveranse:** appen vet alt «ser ut som du er på 3 mot Stortinget», men lista viste den samme turen som «NÅ · rekker ikke» (og den kunne bli anbefalt). Nå fjernes akkurat den turen (serviceJourney-id) fra «rekker» og «du ikke rekker» når turen er låst eller én kandidat i fart (`turSjId`, `utenEgenTur`); neste avgang på samme linje blir stående. Turen står i merket øverst («du sitter på/ser ut som du er på …»), og × bringer den tilbake. Gjelder ikke når en reise er startet (egen flyt).
Neste snitt (planlagt, hver for seg gir verdi): overganger ved neste stopp som egne rader; deretter streng automatisk bekreftelse (tidspasning, påstigning, varighet) og full ombord-modus.
Test: `tests/egenTur.test.js` (4 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (lista sier ikke lenger noe usant om turen du sitter på) verdi ✔; ingen ny visuell komponent.
**Forbehold:** ikke prøvd på iPhone/ekte tur; er hypotesen feil (du går i fart langs en trasé), skjules én avgang til du trykker ×; endrer tidligere valg «bare et merke, ingen rader skjules» (v1.218.453) etter ditt nye ønske.

## 153. Status (v1.218.575): overganger ved neste stopp når du sitter på en tur (Reisekort)

**Bestilt:** relevante kort i lista når brukeren er ombord — overganger til andre linjer/ruter og retninger. **Snitt 2 (additivt):** når appen ser ut til at du sitter på en tur (låst, eller én kandidat i fart; ikke ved tvil og ikke når en reise er startet), står en åpen seksjon øverst i lista: «Bytte ved Tøyen · om 3 min» med overgangene (samme `overganger`-logikk og `overgangerHtml` som Auto-reise: regnet fra ANKOMSTEN til stoppet, turen/linja du sitter på er utelatt, «ikke rekker» og innstilt utelatt, relevante først, høyst 3). Det globale filteret (transportmidler/linjer) gjelder overgangene. Lista under er uendret. Ren modul `src/ombordOverganger.js`; én henting per neste stopp og tur (egen cache), ingen flimring mens brettet hentes, «fant ikke overganger ved X nå» ved feil (ukjent ≠ ingen), ingenting når det ikke finnes overganger.
Test: `tests/ombordOverganger.test.js` (4 mutasjoner faller: ignorer filter, regn fra nå, ta med turen selv, hent hvert tikk). Skjermbilde sett i 390 px mørk (konstruert brett, ekte `overgangerHtml`).
Onboarding: finner ✔ (øverst i lista) forstår ✔ (overskriften sier hvor og når) verdi ✔ (relevante byttemuligheter mens du sitter på); ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; feil hypotese gir overganger ved feil stopp til × trykkes (lista under er uendret); under bakken kan GPS hindre at tur identifiseres (da vises ingenting); overgangene filtreres ikke på «mot sentrum»-chip ennå; ingen anbefalt-kort for overgangene; neste snitt (valgfritt): flere stopp fram og automatisk streng bekreftelse.

## 154. Status (v1.218.576): Steder-laget — butikker, kafeer og restauranter rundt stoppet (S1)

**Bestilt:** et kartlag med næringsdrift (butikker, kafeer, restauranter …) som enkelt og raskt kan skrus av og på. **Valg etter diskusjon:** primært det som er ved avgangsstedet/stoppet/målet (orientering etter skilt, og bruk), kontroll bare med gruppechips i kortet, Overpass med strenge grenser.
**S1:** egen fold «Steder · av/kaffe, mat» i Reisekort/Auto-tavle med seks gruppechips (kaffe & bakst, mat, bar & pub, dagligvare & apotek, butikker, kultur; `src/stedsgrupper.js`, én definisjon mot kategoriene i `api/places.js`). Valgte grupper tegnes som markører (emoji + navn) rundt stoppet fra zoom 16, med laveste lapp-prioritet. Overpass-henting (`api/stederVedStopp.js`): radius 250 m, tak 40, ÉN henting per stopp og gruppesett, døgncache, feil prøves igjen etter 60 s; tom og feil sies hver for seg.
Neste snitt: trykk på sted → ark med åpningstid (S2), samme lag i Valgt avgang/Underveis ved avstigningsstoppet (S3), Reise/Geoapify/smilefjes (S4).
Test: `tests/steder.test.js` (4 mutasjoner faller: gruppefilter, cache, zoom, kartnøkkel); `scripts/sjekk-steder.mjs` = probe mot ekte Overpass (kjøres med nett). Skjermbilde 390 px av foldens tilstander og markørene (konstruert).
Onboarding: finner ✔ (egen fold, dempet «Steder · av») forstår ✔ (gruppene har navn og emoji; tom/feil sies) verdi ✔ (skiltene du ser i virkeligheten); ingen introduksjon.
**Forbehold:** **ikke prøvd mot ekte Overpass** (sandkassen når ikke verten) — dekning i distrikt, svartid og fair-use ukjent; kjør `node scripts/sjekk-steder.mjs` med nett; ikke prøvd på iPhone; anker er stoppet tavla viser (ikke alltid anbefalt stopp); bare Reisekort/Auto-tavle.

## 155. Status (v1.218.577): stedsvelgeren kan skjules i Innstillinger

**Bestilt:** kunne skjule stedsvelgeren fra grensesnittet via Innstillinger. **Endring:** ny innstilling «steder ved stoppet» (Vis velgeren / Skjul velgeren, `t.stederVelger`, standard synlig). Skjult = foldlinja «Steder · …» vises ikke, og **laget er av** (ellers ville det stå på uten at noe i grensesnittet viste det); gruppevalget huskes og gjelder igjen når velgeren vises.
Test: `tests/steder.test.js` (3 mutasjoner faller: gjeldende grupper, fold uten skjuling, auto.js leser ikke den gjeldende).
Onboarding: finner ✔ (Innstillinger, ved «hvor er du?» og utseende) forstår ✔ (hintet sier at laget er av når den skjules) verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; endringen vises ved neste tegning av Reisekort (innen et sekund).

## 156. Status (v1.218.578): «du er underveis» — neste stopp og avstigning i Reisekort (A)

**Bakgrunn:** «Appen er for dårlig til å skjønne brukers tilstand» — og på spørsmål: det er en manglende helhetlig opplevelse, ikke én deteksjonsfeil. **Valgt retning:** en egen «underveis»-tilstand i Reisekort; rangering av behov: 1) når jeg går av (mål og klokkeslett), 2) bytter videre, 3) avvik og forsinkelser, 4) hva som er ved avstigningen. Hvert snitt gir verdi for seg.
**Snitt A (denne):** merket «du sitter på / ser ut som du er på 3 mot Stortinget» får to linjer under: «Neste stopp: Tøyen · om 2 min» og «Av ved Jernbanetorget 09:58 · 3 stopp igjen» (stedet du pleier å reise til på denne turen; uten kjent mål: «Siste stopp Stortinget …»). Ordene er `ui/stoppOrd.js`. Ren modul `src/ombordStatus.js`; byttes bare når teksten er en annen (minuttvis).
Allerede levert: turen du sitter på er ikke en avgang i lista (§152), overganger ved neste stopp (§153).
Neste snitt (rekkefølge etter din rangering): B) avvik/forsinkelse på turen og effekten på byttet; C) hva som er ved avstigningen (Steder-laget ved avstigningsstoppet, gangtid); D) tuning av automatisk bekreftelse.
Test: `tests/ombordStatus.test.js` (4 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (to linjer, samme ord som Underveis) verdi ✔ (når og hvor du går av); ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; «Av ved» bygger på stedene du pleier å reise til (ikke et valgt reisemål — appen vet ikke hvor DU skal av uten det), ellers turens siste stopp; vises bare når appen har en tur (sannsynlig/bekreftet).

## 157. Status (v1.218.579): Steder-laget — «kunne ikke hente» og skjul-valget var vanskelig å finne

**Rapportert (versjon ≥ 577):** ingen butikker på kartet, foldlinja sa «kunne ikke hente»; skjul-valget i Innstillinger ble ikke funnet.
**Henting (årsak ukjent — ikke målbart herfra):** hele gruppesettet gikk i ÉN tung Overpass-spørring med 10 s frist mot én server; tidsavbrudd, 429 og 5xx ga bare «kunne ikke hente». Nå: én liten spørring per gruppe (maks 3 samtidig), 25 s frist, reserveserver (`overpass.kumi.systems`) bare ved tidsavbrudd/429/5xx/nettverk, bare navngitte steder, delvis resultat vises («noen grupper kunne ikke hentes»), og **årsaken sies**: «kunne ikke hente (tidsavbrudd / for mange forespørsler / serverfeil (HTTP 5xx) / nettverk)» og skrives til loggen. Send et skjermbilde av foldlinja hvis det fortsatt feiler — da ser vi hvorfor.
**Skjul-valget:** fantes (målt i Playwright: «steder ved stoppet» med Vis/Skjul under «Posisjon og sted», klikk lagrer `t.stederVelger=av`), men ligger langt ned i Innstillinger. Foldlinja forteller nå hvor det er: «Skjul denne velgeren: Innstillinger → Posisjon og sted → steder ved stoppet».
Test: `tests/steder.test.js` (4 nye mutasjoner faller: reserveserver, én spørring per gruppe, grunn, frist 25 s).
Onboarding: finner ✔ (hint i folden) forstår ✔ (grunnen sies) verdi ✔.
**Forbehold:** **ikke prøvd mot ekte Overpass** (sandkassen når ikke verten); lengre frist, mindre spørringer og speil treffer de tre sannsynligste årsakene, men det er ikke bevist; kumi-speilet er en tredjepart uten garanti; kjør `node scripts/sjekk-steder.mjs` med nett og send tabellen.

## 158. Status (v1.218.580): stopp ↔ transportmiddel — avgangen hører til sitt eget stopp

**Rapportert (skjermbilde 17:56):** Olasrudveien vist med T-bane- og bussglyf og «3 · nå», «74 · nå». **Fakta fra ekte Entur (17.12.):** Olasrudveien (NSR:StopPlace:6705) er bare buss; T3 går fra Mortensrud T (flerstopps-stopp 58228, 323 m unna), 74 fra Mortensrudkrysset/Dalsåsen.
**Årsak (lest i koden + Entur-målinger):** brettets avganger bar ingen opplysning om hvilket stopp de går fra (`quay{id publicCode name}` uten `stopPlace`); en rad uten `_fra` ble derfor hengt på ankeret (`tavleStopp`) — også når ankeret hadde byttet siden avgangene ble hentet. Reproduksjonen i ekte app ga riktig bilde akkurat da (ingen anker-flipp), så feilen er tidsavhengig; reglene under fjerner hele feilklassen i stedet for å jage tidspunktet.
**Rettelse (universell):** `src/stoppModi.js`: avgangen hører til stoppet dens eget kall sier (`quay.stopPlace.id`/`parent{id}`/posisjon ≤ 250 m), ikke ankeret; brettspørringen henter nå `quay{… stopPlace{id name latitude longitude parent{id}}}`. Flerstopps-stopp (T + buss, «Mortensrud», «Majorstuen», «Jernbanetorget») håndteres via foreldre-id.
**Målt:** probe `scripts/sjekk-stoppmodi.mjs` mot 8 steder (storby/småby/bygd) bekrefter at flerstopps-stopp har barn-id på avgangene (derfor foreldre-/posisjonsregelen); ekte app ved Olasrudveien viser bare buss (nye spørringen godtatt av Entur).
Test: `tests/stoppModi.test.js` (røde mot gammel kode; 4 mutasjoner faller; 200 tilfeldige fiksturer).
Onboarding: finner ✔ forstår ✔ (glyfene stemmer med virkeligheten) verdi ✔; ingen ny visuell komponent.
**Opptakene** (`tests/fixtures/entur/*.json.gz`): brettspørringens tekst er endret (`quay{… stopPlace{… parent{id}}}`), så de lagrede FORESPØRSLENE er oppdatert tilsvarende (22+29+19+17+21 forekomster); svarene er uendret (de mangler de nye feltene, som koden tåler). Ta opp på nytt ved neste anledning.
**Forbehold:** ikke prøvd på iPhone; radene i lista (ikke bare kartsymbolet) viser fortsatt «fra …» bare for nabostopp-rader; modusen til et stopp er fortsatt utledet fra avgangene som er hentet (ikke Enturs `StopPlace.transportMode`), så et stopp uten avganger i vinduet får ingen glyf; Enturs data kan selv være feil for enkelte stopp (da er Entur kilden).

## 159. Status (v1.218.581): «fra <stopp> · N min å gå» på alle rader fra et annet stopp

**Bestilt (etter mock-up):** lista skal vise hvilket stopp avgangen går fra, når det ikke er stoppet du står ved. **Før:** bare rader merket av nabohenteren (`_fra`) hadde linja; en rad uten `_fra` (hentet da et annet stopp var anker, eller uten stoppinfo) sto uten «fra» og regnet gangtid til ankeret — T3 fra Mortensrud T kunne stå som «gå om 2 min» ved Olasrudveien.
**Nå:** `merkFraAndreStopp` (`src/stoppModi.js`) setter `_fra` (med gangtid og «ca.») på hver avgang hvis eier (Enturs eget stopp, foreldre-id eller posisjon) er et annet kjent stopp enn ankeret — én gang per tegning, FØR gangtid, rekker/ikke og anbefalt regnes. Rader fra stoppet du står ved får ingen «fra»-linje; rader uten kjent eier røres ikke. Samme `fraMerke`/«fra Mortensrud T · 7 min å gå» som nabo-radene har i dag.
Test: `tests/stoppModi.test.js` (4 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (raden sier hvor du må gå) verdi ✔; ingen ny komponent.
**Forbehold:** ikke prøvd på iPhone; gangtid til eierstoppet er målt eller anslått (merket «ca.»); rader der Entur ikke oppgir stoppinfo forblir uten «fra».

## 160. Status (v1.218.582): appen henter avgangene på nytt av seg selv

**Rapportert (skjermbilde 19:31):** «Det skjer ofte at bruker må refreshe for å få opp avganger. Det må appen sørge for selv.»
**Årsak (lest i `auto.js`):** avgangene ble hentet ÉN gang per stopp (`_askedFor`): feilet første henting eller var svaret tomt, sto det til ↻ ble trykket. Ingen periodisk oppfriskning (`_hentetMs` ble bare vist som «oppdatert for N min siden»), ingen gjenopptakelse når appen ble synlig eller nettet kom tilbake, og «Avgangene herfra har gått. Hent på nytt.» ba brukeren gjøre jobben selv.
**Nå** (`src/brettFriskhet.js`, ren; kalles i render-tikken, ingen ny timer): (1) **feil → backoff** 2/5/15/30 s (deretter hvert 30. s) mens skjermen er synlig og nettet er på; (2) **brett eldre enn 60 s oppfriskes stille** (lista beholdes, ingen «henter …»-blink); (3) **gjenopptakelse**: `visibilitychange`→synlig, `online` og `pageshow` henter på nytt når brettet er eldre enn 30 s; (4) **tomt svar** får én ekstra prøve etter 10 s; (5) tilstanden sies: «Fikk ikke avganger — prøver igjen …» og «Avgangene herfra har gått — henter nye …»; stale svar (annet stopp/ny henting) forkastes (`_loadSeq`); (6) filter-tomtilstanden «alt herfra er skjult av filteret» har en «vis alle»-knapp (skjermbildet viste nettopp den).
**Målt i ekte app** (Playwright, geolokasjon Mortensrud, ekte Entur med route-mock): Entur nede → «Fikk ikke avganger — prøver igjen …» og 4 forsøk med backoff; Entur tilbake → 17 rader uten ↻.
Test: `tests/brettFriskhet.test.js` (5 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (sier at den prøver igjen) verdi ✔ (ingen manuell refresh); ingen ny komponent.
**Forbehold:** ikke prøvd på iPhone (PWA-suspendering, 5G-skifter); 60 s/30 s/10 s og backoff-tall er hypoteser; hyppigere henting øker Entur-trafikken (ett kall per stopp og nabostopp per minutt); Reise-skjermen er ikke endret; en tom liste kan også skyldes filteret «uten buss» (egen «vis alle»).

## 161. Status (v1.218.583): Reisekort — kompakt overskrift (A)

**Bestilt:** redusere høyden på toppen av kortet (≈ 260 px / 30 % av skjermen). **Valgt:** A + B (kompakt overskrift, så én filterlinje). **Snitt A:** «REISEKORT»-tittelen er skjult i kortformen (menyen viser skjermen), stoppnavnet er mindre (`clamp(1.5rem,6.2vw,1.95rem)`), luftene er strammet inn, og etiketten sier bare «beste stopp herfra» i kortformen (retningen står i filterlinja rett under, så «mot Oslo sentrum» sto to ganger).
**Målt** (Playwright 390 px, ekte app, geolokasjon Mortensrud): toppen 260 → 221 px (−39). Resten (filterfoldene, 151 px) tas i snitt B (én rad med chips).
Test: `tests/kompaktTopp.test.js` (2 mutasjoner faller).
Onboarding: finner ✔ forstår ✔ (etiketten og filterlinja sier ikke det samme to ganger) verdi ✔ (mer plass til anbefalingen); ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; navnet er mindre (lange navn krymper fortsatt via `tilpassNavn`).

## 162. Status (v1.218.584): Reisekort — én filterrad med chips (B)

**Bestilt:** redusere høyden på toppen (A + B). **Snitt B:** retning, transport, steder og «ikke rekker» står som chips på én rad (to ved lange tekster) i stedet for fire stablede folder; åpen fold bryter til egen linje under raden (`flex:1 0 100%`) med samme innhold, tak og bunn-fade som før. Ren CSS pluss kortere summary-tekster: «transport» (dempet uten filter, accent «uten buss» med), «N ikke rekker» (`ikkeKort`; den lange teksten står som tooltip og i Auto-tavle). «velg»-teksten er skjult (chipen er trykkflaten, ▾/▴ viser tilstanden).
**Målt** (Playwright 390 px, ekte app, Mortensrud): filterdelen 151 → 90 px (to chip-rader); toppen totalt 260 (før A) → 221 (A) → 160 px (B) — anbefalt-kortet starter 99 px høyere.
Test: `tests/filterrad.test.js` (3 mutasjoner faller); eldre tekstpinn («alle transportmidler») oppdatert.
Onboarding: finner ✔ (tilstanden står i selve chipen) forstår ✔ verdi ✔ (mer plass til anbefalingen); ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; fire chips rommer ikke på én rad på 390 px (to rader, ~90 px); lange tilstandstekster («uten buss, trikk · linje 81 skjult») brytes i chipen (kan bli høy ved mange skjulte linjer); retningsautomatikk (forhåndsvalg basert på posisjon) er neste leveranse.

## 163. Status (v1.218.585): filterraden v2 — velprøvd mønster, tommelsiden følger hånden

**Rapportert:** chip-raden (v1.218.584) var ikke pen — brutt i to ujevne rader, og utvidet form (særlig «ikke rekker») var en stor pille-ramme rundt lista med to piler. Ønsket: velprøvd UX/UI, og klikkbare titler høyre-/venstrestilt etter hånd-innstillingen.
**Mønsteret** (Material/Baymard/eBay, se kildene i planen): én rad med chips som aldri bryter (rulles ved behov, fade i kantene), chip med ▾ åpner et panel, aktivt valg står i selve chipen (accent-fylt, antall ved flere). **Panelet** (`src/ui/filterRad.js`): ETT felles panel som **flyter over lista** (skyver ikke innhold → ro), overskrift og **«Ferdig» på tommelsiden**, eget tak og rulling; trykk utenfor/Esc lukker; bare ett åpent om gangen. **«N ikke rekker» er ikke en filterchip** men en seksjonsrad i lista: full bredde, ingen pille, én pil (▸/▾), åpen = radene innrykket under en tynn linje. **Hånd** (`t.hånd`): `data-hand` styrer chip-radens justering, «ikke rekker»-radens tittel/pil og panelets «Ferdig» (høyrehendt: høyre; venstrehendt: speilvendt).
**Målt** (Playwright 390 px, ekte app, begge hender): toppen 124 px (260 før A+B), chip-rad 48 px uten bryting (`flex-wrap:nowrap`), åpent panel øker ikke topphøyden (flyter over), «ikke rekker» åpen uten ramme; skjermbilder høyre/venstre sett.
Test: `tests/filterrad.test.js` (4 mutasjoner faller: bryting, panel i flyt, hånd, to åpne paneler); eldre fold-pinner oppdatert bevisst.
Onboarding: finner ✔ (tilstanden står i chipen) forstår ✔ (ett panel, «Ferdig», én pil) verdi ✔ (mer plass til anbefalingen); ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone (overlegg i fast topp, horisontal rulling og tommelavstand må bekreftes av deg); panelet legger seg over de øverste radene i lista mens det er åpent; en chip med svært lang tilstandstekst avkortes (full tekst i tooltip); Auto-tavle uten kortform har fortsatt foldene inline.

## 164. Filterpanelet kan rulles (v1.218.586)
Panelet i den faste toppen fikk aldri rulle: dra-håndtereren for kortet fanget fingeren. `draIgnorert` (`src/ui/reisekort.js`) lar `.rk-panel` være i fred, og aktive (synlige) linjer står først (`aktiveFørst`, `src/views/auto.js`). Test: `tests/panelRulling.test.js` (mutasjon: uten unntaket faller testen).
Onboarding: finner ✔ (aktive valg øverst) forstår ✔ verdi ✔ (alle linjer kan nås); ingen introduksjon.
**Forbehold:** årsaken er en hypotese fra koden og skjermbildet; ikke målt med touch-emulering og ikke prøvd på iPhone.

## 165. Filterpanel: luft mot kanten og ✕ (v1.218.587)
Panelet får mer innvendig luft (1 rem sidepadding) så chippene ikke klippes mot kanten, og «Ferdig» er byttet med en enkel ✕ (44 px trykkflate, `aria-label` «Lukk»). Test: `tests/panelLukk.test.js`, `tests/filterrad.test.js`.
Onboarding: finner ✔ (✕ er standard lukk) forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** «skyggen» er tolket som chipenes ramme/glød som klippes mot panelkanten; ikke prøvd på iPhone.

## 166. Chip-raden kan rulles sideveis (v1.218.588)
Samme årsak som panelet (§164): dra-håndtereren for kortet fanget fingeren på chip-raden. `draIgnorert` omfatter nå `.rk-chiprad`, som også har `touch-action:pan-x pan-y`. Test: `tests/panelRulling.test.js`.
Onboarding: finner ✔ (alle chips kan nås) forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; et loddrett drag som starter på chip-raden flytter ikke lenger kortet (håndtaket og topplinja gjør det).

## 167. Chip-raden: ingen «skygge» over første/siste chip (v1.218.589)
Kantfaden (14 px maske) lå over første chip i hvile. Raden har nå 16 px sidepadding, så chippene står klare av faden, som bare dekker innhold som rulles under. Test: `tests/panelRulling.test.js`.
Onboarding: finner ✔ forstår ✔ verdi ✔ (første chip er leselig); ingen introduksjon.
**Forbehold:** «skygge» er tolket som kantfaden; ikke prøvd på iPhone.

## 168. Anbefalt: lik framme-tid gir kortest gange (v1.218.590)
`velgAnbefalt` regner framme-tid innenfor ett minutt som lik og velger da raden med kortest gange (mest margin), ikke den som står først. Test: `tests/anbefaltNærmest.test.js` (mutasjon faller).
**Ikke løst:** at Utsikten (77 m, 74 mot Jernbanetorget) ikke vises i lista ved Valhallveien 69. Målt i ekte app mot Entur: kallene fra Utsikten ER hentet og slått sammen (de ligger i `_rå`), men ingen rad fra Utsikten når lista. Årsaken ligger nedstrøms (`groupDirections`/`tavleUtvalg`/`merkFraAndreStopp`) og er ikke funnet. Et forsøk på å la nærmeste nabostopp eie en tur i `slåSammenKall` er forkastet fordi radene da forsvant helt.
Onboarding: ingen ny brukerflate (rangering av anbefalt).

## 169. Nabostopp som kom for sent eller ble «stjålet» står nå i lista (v1.218.591)
Årsak til at Utsikten (77 m) aldri sto i lista ved Valhallveien 69, funnet ved å telle Utsikten-kall trinn for trinn i ekte app mot Entur: (1) et nabostopp som svarte etter `KNUTEPUNKT_VENT_MS` (2,5 s) ble kastet for den tegningen; (2) en tur som går fra flere nabostopp ble eid av det første i knutepunktlista (sortert på viktighet), ikke det nærmeste, og `dist` er ikke satt på knutepunktstoppene. Rettet: sene nabostopp legges til og lista tegnes på nytt; `slåSammenKall(svar, pos)` lar nærmeste stopp (koordinater fra deg) eie turen. Test: `tests/anbefaltNærmest.test.js` (mutasjon faller). Målt i ekte app: Utsikten-rader 0 → 5–6 i alle kjøringer.
Onboarding: finner ✔ (nærmeste stopp med linja står i lista) forstår ✔ verdi ✔; ingen ny brukerflate.
**Forbehold:** ikke prøvd på iPhone/ekte GPS; «beste stopp» kan fortsatt bli Lodalen når en avgang derfra (f.eks. flybuss 300) gir tidligst framme; Simensbrekkas manglende motsatte quay er et Entur-datahull.

## 170. Plattform på bussrader fra stoppestedsregisteret (v1.218.592)
Journey Planner har tom `publicCode` på mange bussquays (Utsikten, Ulsrud); registeret (NSR REST, `privateCode`) har Ruters plattformnummer, som Ruter-appen viser. `src/api/kaiKode.js` henter det én gang per stopp og lista tegnes på nytt; raden sier «plattform 1/2» (ikke «spor» for buss). Målt i ekte app mot Entur ved Utsikten: 74 Jernbanetorget og 34 Tåsen = plattform 2, 74 Mortensrud og 34 Ekeberg hageby = plattform 1, som i Ruter-appen. Test: `tests/kaiKode.test.js`.
Onboarding: finner ✔ forstår ✔ (riktig ord per transportmiddel) verdi ✔ (vet hvilken side av veien); ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone (CORS er sjekket mot Entur, ikke fra telefonens nettleser); stopp der registeret mangler privateCode står uten plattform; foreldre-stopp uten egne quays hentes ikke; perrongruting (`gangTilPerrong`) bruker fortsatt bare `publicCode`.

## 171. Brukerens svar på «ser ut som du er på …» (v1.218.593, snitt 1 av 3)
Merket får ✓ Ja og ✕ Nei når appen bare antar (`sannsynlig`); «du sitter på» har bare × (gikk av/feil). Ja setter turen som valgt (`bekreftTur` → `_bekreftLinje/_velgLinje`, `kilde:'valgt'` → bekreftet i alle visninger); Nei avviser turen (husket). Knappene følger hånd-innstillingen og har 44 px trykkflate. Test: `tests/turSvar.test.js` (mutasjon faller). Snitt 2 (kartet følger svaret) og 3 (kortet løfter) står i planen.
Onboarding: finner ✔ (svaret står der antakelsen står) forstår ✔ (Ja/Nei) verdi ✔ (brukerens ord slår appens gjetning); ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; kartet er ikke endret ennå, så dissonansen kart/kort står til snitt 2.

## 172. Kartet følger «jeg er ombord» (v1.218.594, snitt 2 av 3)
Når turen er bekreftet (sikker GPS-lås, ditt Ja eller en reise du startet ikke — egen reise har eget kart) tegner Reisekort-kartet turens trasé fra deg til avstigning (linjefarge), «neste» og «av» som markører, og skjuler gangsti, nabostopp og avgangsbrikker. `ombordModus` (`src/ombordTilstand.js`) er én definisjon for kort og kart; `ombordKart` (`src/ombordKart.js`) er ren. Nøkkelleddet `|om…` og innrammingen endres bare ved ny tur/nytt neste stopp (ro). «Ser ut som» (sannsynlig) endrer ikke kartet: da spørres det med ✓/✕. Test: `tests/ombordKart.test.js` (2 mutasjoner faller). Sett i ekte app med konstruert bekreftet tur (skjermbilde): rød trasé, «neste · Utsikten», «av · Jernbanetorget», ingen gangsti.
Onboarding: finner ✔ forstår ✔ (kartet sier det samme som kortet) verdi ✔ (ser turen og avstigningen); ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; trasé er rette streker stopp-for-stopp (ikke detaljert geometri); avstigning = ditt vanlige mål på turen ellers turens siste stopp; kortet (snitt 3) er ikke endret ennå.

## 173. Kortet løfter overganger når du er bekreftet ombord (v1.218.595, snitt 3 av 3)
Ved bekreftet tur (`ombordModus`) skjules «nærmeste stopp»-toppen og «N ikke rekker» (de svarer på «hvor skal jeg gå?»), anbefalt-kortet og stopplista; kortet viser overganger ved neste stopp (v1.218.575) mens merket og statuslinjene («Neste stopp … · Av ved …») sier hvor du er. «vis avganger herfra» er veien tilbake og lukkes av seg selv når du går av. Ved «ser ut som» (ikke bekreftet) er alt som før. Test: `tests/ombordKort.test.js` (mutasjon faller); sett i ekte app med konstruert bekreftet tur (skjermbilde).
Onboarding: finner ✔ (veien tilbake står under) forstår ✔ (kort, kart og merke sier det samme) verdi ✔ (overganger i stedet for avganger du ikke kan bruke); ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; overgangene hentes fra ekte Entur ved neste stopp (konstruert tur her hadde falske stopp-id-er, så brettet var tomt); «Slik leser du tavla»-hintet står fortsatt for nye brukere.

## 174. «fra Jernbanetorget» brytes ikke midt i, og «rekk den på samme stopp» er borte (v1.218.596)
Rapportert (skjermbilde 14:06): anbefalt-kortet ble høyt fordi «fra» og «Jernbanetorget» havnet på hver sin linje, og raden sa «rekker den ikke fra Jernbanetorget — rekk den på Jernbanetorget 14:09». (1) `fraMerke` har nå to udelelige grupper («fra X» og «· N min å gå»); flex-wrap bryter bare mellom dem, og navnet får ellipsis før det brytes. Målt i ekte app: 17 px (én linje) eller 38 px (gruppene på hver sin linje), aldri tre linjer. (2) `rekkLengerNed` hopper over kall på samme stopp (samme navn/id, annen quay), så «lenger ned» aldri er stoppet raden alt går fra. Test: `tests/rekkSammeStopp.test.js` (mutasjon faller), eldre pinner av markupen oppdatert.
Onboarding: forstår ✔ (ingen selvmotsigende melding), finner ✔ verdi ✔ (lavere kort); ingen introduksjon.
**Forbehold:** ikke prøvd på iPhone; gangtidsgruppen kan fortsatt stå på egen linje når kolonnen er smal.

## 175. Appen sier rolig at den har skjønt hvor du er: «på vei» / «venter» (v1.218.597, S1 av kontekst-tolkeren)
Evalueringen fant at brukerkonteksten (`kontekst.js`: bevegelse, ferdsel, stoppforhold `retningTil`) var bygget men uten konsument i Reisekort. Ny ren `src/kontekstFase.js` tolker `orienterer | på vei | venter | ombord` + tillit + bevis fra det som finnes (ingen spørsmål). Anbefalt-kortet bytter tittel fra «Anbefalt akkurat nå» til «Du er på vei til denne» / «Du venter på denne» (accentfarge, ingen ny boks). Rolig: ny fase må holde 8 s (`roligVerdi`); grå/ukjent posisjon eller gått avgang gir ingen påstand; fase og bevis logges (`logEvent('fase')`) så tersklene kan kalibreres. Test: `tests/kontekstFase.test.js` (2 mutasjoner faller). Målt i ekte app med emulert gange mot Utsikten: «Du venter på denne» ved stoppet.
Onboarding: forstår ✔ (appen viser at den har skjønt situasjonen) verdi ✔ (bekreftelse på at riktig avgang følges); ingen spørsmål, ingen introduksjon.
**Forbehold:** «på vei» er tabelltestet men ikke sett i emulering (gange mot et fjernere stopp); ferdsel kan ikke skille stillestående buss/kø fra gange; tersklene er hypoteser; ikke prøvd på ekte tur/iPhone. Neste snitt (plan): tillitsstyrt ✓/✕, filter/vane som prior, automatisk avstigning.

## 176. Et gjett som har holdt over tid blir «tolket» — uten spørsmål (v1.218.598, S2)
✓/✕ vises bare når appen gjetter mellom flere turer (tvil). Før ble et slikt gjett stående som spørsmål for alltid. Nå regnes det som `tolket` (bekreftet, ingen ✓/✕) når det har holdt ≥ 90 s uten bytte, du er i fart og turen har passert minst ett stopp siden gjettet (`tolketAvTid`, `src/api/ombordLaas.js`). `turAv` leser `tolket` som bekreftet, så kart, kort og merke bytter til ombord-modus; hendelsen logges (`ombord: tolket`) så 90 s/1 stopp kan kalibreres. Veien ut finnes alltid: × på merket. Test: `tests/tolketLaas.test.js` (3 mutasjoner faller).
Onboarding: færre spørsmål — finner ✔ forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** 90 s/1 stopp er hypoteser, ikke målt på ekte turer; ikke prøvd på ekte tur/iPhone; et feil gjett som holder seg blir «tolket» til du trykker ×.

## 177. Filteret som forhåndsvekt for «hvilken tur er jeg på?» (v1.218.599, S3)
Ved tvil mellom turer som GPS ikke skiller, veier appen nå det du selv har stilt inn: en linje/et transportmiddel du har skjult i filteret er mindre sannsynlig; en tur mot valgt retning (mot Oslo sentrum) er mer sannsynlig, en som går bort fra den mindre (`filterVekt`, `src/ombordForvekt.js`). Vekten er tiebreak: passerte stopp og tettest følging først, så filter, så vane (`rangerKandidater`, grunn «passer filteret ditt»). Ingen spørsmål — filteret er signalet brukeren alt la igjen. Test: `tests/ombordForvekt.test.js` (2 mutasjoner faller).
Onboarding: færre feilgjett og færre spørsmål — finner ✔ forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** ikke prøvd på ekte tur/iPhone; −1/0/+1 er hypoteser; retning gjelder foreløpig bare «mot sentrum» (hjemover/områder ikke med); et filter satt av andre grunner kan gi et feil forhåndsvalg (× rettet det).

## 178. Automatisk avstigning: «du gikk av» uten å trykke × (v1.218.600, S4)
Låsen ble før bare sluppet når sporet gikk >150 m bort fra turen i ≥ 60 s (for tregt og for grovt: noen meters gange ved stoppet ligger innenfor 150 m). Nå slippes den også når du er i gangfart (0,8–2,8 m/s) ved et stopp på turen som turen rutetidsmessig forlot for ≥ 30 s siden, og du fortsatt er der (`gikkAvVedStopp`, `sluppet:avstigning`). Stillestående (åpne dører, rødt lys) og kjørefart slipper ikke. Da faller kart og kort tilbake til stopp-modus, og `lærAvstigning` lærer hvor du pleier å gå av (hendelsen starter med «sluppet»). Test: `tests/avstigning.test.js` (2 mutasjoner faller). **Målt mot det ekte turopptaket i `tests/turopptak.test.js`:** gått av ved 125 s, låsen slapp før ved 310 s (`sluppet:stille`), nå ved 150 s — 25 s etter avstigningen.
Onboarding: ingen spørsmål — finner ✔ forstår ✔ verdi ✔ (kortet følger deg av bussen); ingen introduksjon.
**Forbehold:** 30 s/100 m/0,8 m/s er hypoteser, ikke målt på ekte turer; ferdsel kan ikke skille veldig sakte buss fra gange; en buss som venter lenge utover rutetiden mens du står ved dørene (≥ 0,8 m/s er da lite sannsynlig) kan gi tidlig slipp; ikke prøvd på ekte tur/iPhone. Fase «bytter» (egen tilstand mellom avstigning og ny avgang) er ikke bygget: etter avstigning står vanlig stopp-modus med overganger fra stoppet.

## 179. Avstigning skjer bare ved holdeplass/stasjon (v1.218.601)
Presisering fra brukeren: en sakte buss langt fra et stopp er ikke en avstigning. `sluppet:avstigning` (v1.218.600) krevde alt stopp-nærhet; nå gjelder det også de to eldre slippene. `sluppet:stille` (stillestående > 3 min) slipper bare når posisjonen er ≤ 100 m (+ nøyaktighet, maks 50 m) fra et stopp på turen (`vedStoppIdag`); langt fra stopp (kø, tunnel, åpen bro) holdes låsen til den harde grensen på 15 min. `sluppet:brudd` (borte fra trasé i lav fart ≥ 60 s) krever siste fiks ≤ 250 m fra et stopp, ellers først etter 3 min. Test: `tests/ombordLaas.test.js` (nye tester for kø/omkjøring langt fra stopp; 2 mutasjoner faller), ekte turopptak uendret (slipp ved 150 s).
Onboarding: færre feilslipp — forstår ✔ verdi ✔; ingen introduksjon.
**Forbehold:** 100/250 m og 15/3 min er hypoteser; GPS i bykløfter kan bomme på stopp; en gammel test med syntetisk sidefiks (450 m til siden) er flyttet til ~190 m ved stoppet for å være realistisk; ikke prøvd på ekte tur.

## 180. Anbefalingsregnskap v1 — et måleinstrument (v1.218.602)
Etter produktstrategien: lokalt regnskap over hva appen anbefalte og hva brukeren sannsynligvis gjorde, uten å påvirke anbefalingen (ingen terskler/vekter/rangering leser det). Én anbefaling = én tur (oppdatering ved realtid = samme); logges etter ≥ 10 s aktiv med varighet, oppdateringer, erstatning og om posisjonen var brukbar rundt avgangen. Utfall: sannsynligvis fulgt / valgt annet / ikke gjennomført / ukjent, hver med kilde, konfidens og begrunnelse; manglende GPS er `ukjent`, aldri en mislykket anbefaling. Visning: én linje i Innstillinger («hva appen har lært», + «Slett regnskapet») og utfall i reiseloggen (`regnskap`, uten posisjon). Ingen koordinater, 90 dagers lagring. Full beskrivelse, hva som kan/ikke kan utledes og anbefalte målinger: `docs/anbefalingsregnskap.md`. Test: `tests/anbefalingsregnskap.test.js` (simulerte scenarioer; 4 mutasjoner faller). Målt i ekte app: én post lagres etter ~11 s uten koordinater.
Onboarding: forstår ✔ (ærlig tekst: «sannsynligvis», «ukjent», aldri posisjoner) verdi ✔ (grunnlag for videre beslutninger); ingen introduksjon, ingen nye brukerhandlinger.
**Forbehold:** utfall er GPS-tolkninger uten fasit; ikke prøvd på ekte tur; ikke godt nok datagrunnlag til å kalibrere ennå.

## 181. Anbefalingsregnskapet: begrepene strammet inn og beslutningsgrunnlaget fullført (v1.218.603)
Etter ekstern vurdering: «ikke gjennomført» var en for sterk påstand om brukerens handling. Kategorien heter nå `anbefalingen-ugjennomførbar` og beskriver bare anbefalingen («ble ugjennomførbar mens posisjonen var god, ingen ombord-signal; sier ikke hva du gjorde»); sammendragslinjen i Innstillinger sier «N anbefalinger ble ugjennomførbare»; lagrede poster med gammelt navn leses som nytt (`normaliserLogg`). `docs/anbefalingsregnskap.md` er skrevet om som beslutningsgrunnlag: fire adskilte lag (presentert · sannsynlig handling · gjennomførbarhet · ukjent), datakvalitet og sjekkliste for de første reelle postene, kartlegging av hva som finnes om alternativene (og at ingenting av det lagres), hva som kreves for å evaluere KVALITET, hva som kan/ikke kan utledes, og eksplisitt forbehold om at grønne tester og én sandkassepost ikke dokumenterer produktverdi. Konklusjon: ikke kalibrer; neste arbeid er en undersøkelse av beslutningskvalitet, ikke en funksjon. Ingen endring i beslutningsmotoren. Test: `tests/anbefalingsregnskap.test.js` (mutasjon faller).
Onboarding: forstår ✔ (teksten i Innstillinger påstår ikke noe om hva brukeren gjorde); ingen nye handlinger.
**Forbehold:** ingen ny data fra ekte turer; ikke prøvd på ekte tur.

## 182. Gjennomgangsdimensjonene for anbefalingsregnskapet ligger fast (v1.218.604, kun docs)
`docs/anbefalingsregnskap.md` §6 har de fire dimensjonene for gjennomgangen etter noen ukers poster: treffsikkerhet, beslutningskvalitet, situasjonsforståelse og blinde flekker (stor andel `ukjent` ≠ dårlige anbefalinger, men for lite observasjonsgrunnlag). Beslutningsmotoren og regnskapet står urørt til da; ingen mer logging bygges nå; lagring av alternativene avgjøres først etter gjennomgangen. Ingen kodeendring.
Onboarding: ingen brukerflate.

## 183. Gjennomgangens femdelte klassifisering (v1.218.605, kun docs)
`docs/anbefalingsregnskap.md` §6 har nå dimensjonene presisert (blinde flekker = relevante muligheter, forhold eller begrensninger appen oversaw) og fem skiller for hver gjennomgått anbefaling: riktig · riktig men ikke best · feil pga. mangelfull situasjonsforståelse · mangelfullt datagrunnlag (straffes ikke) · gode muligheter appen aldri presenterte. Merknad: punkt 2 og 5 krever kunnskap om alternativene som ikke lagres; punkt 5 kan kreve en annen kilde enn regnskapet. Ingen kode, ingen ny logging.
Onboarding: ingen brukerflate.

## 184. Gjennomgangen deles i to undersøkelsesobjekter (v1.218.606, kun docs)
Metodisk rettelse i `docs/anbefalingsregnskap.md` §6: «gode muligheter appen aldri presenterte» var listet som en femte klasse på hver anbefaling, men er et annet undersøkelsesobjekt. Del A vurderer de presenterte anbefalingene (riktig · riktig men ikke best · feil pga. situasjonsforståelse · mangelfullt datagrunnlag, med 3 og 4 holdt strengt adskilt). Del B er en separat undersøkelse av mulighetsrommet (hva appen ikke viste — blind flekk eller bevisst valg). Styrende spørsmål: treffsikkerhet, beslutningskvalitet og oppdagelsesevne; ambisjonen er å undersøke om appen over tid viser en selvstendig evne til å finne gode muligheter, ikke å maksimere andelen riktige. Ingen kode, ingen ny logging.
Onboarding: ingen brukerflate.

## 185. To vaktregler for gjennomgangen (v1.218.607, kun docs)
`docs/anbefalingsregnskap.md` §6: kategori 4 (mangelfullt datagrunnlag) må dokumenteres og er ikke en restkategori; del B vurderes på informasjonen og situasjonen ved beslutningstidspunktet — en oversett mulighet er ikke en tapt mulighet med mindre den var relevant, gjennomførbar og bedre eller meningsfullt annerledes. Ingen kode, ingen ny logging; regnskapet samler erfaring videre.
Onboarding: ingen brukerflate.

## 186. Jobbover — likeverdig med hjemover (v1.218.608)
Produktstrategien kap. 8: hjem og jobb er to like personlige reisekontekster. Ny `src/reisekontekst.js` (lagring, profilreserve, `gårMot`); `hjemover.js` er adapter, lagringsnøkkelen for hjem er uendret. Reisekort/Auto-tavle får chipen «jobbover» rett etter «hjemover» når du har sagt hva jobb er (profilsvaret «på vei hjem reiser jeg fra», eller stopp du velger i Innstillinger, der «jobbover» står under «hjemover» med samme søk). Dempet med forklaring når ingen herfra når jobb; uendret utvalg uten jobbstopp. Ikke med i dette steget: bytteforslag, hele reiser til jobb og forslag fra vaner, Reise-skjermen, foretrukket avstigning og «Mine reisemål».
Verifisert: tester og mutasjoner. Ikke verifisert på ekte telefon, GPS eller mot ekte jobbreiser.
Onboarding: Jobbover finnes når du har svart på «på vei hjem reiser jeg fra» (da står chipen der uten at du gjør noe) eller velger stopp under «jobbover» i Innstillinger; uten jobbstopp vises ingenting, så ingen ny introduksjon.

## 187. Mine reisemål — du eier hjemover og jobbover (v1.218.609)
Produktstrategien kap. 8.5. Innstillinger har overskriften «Mine reisemål» over «hjemover» og «jobbover», som er likeverdige. Hver har tre ting som kan endres hver for seg: **steder** (referansen, som før), **foretrukket avstigning** (en egen preferanse, valgfri, eget søk og ×) og **Slett hele «…»** (to trykk). Preferansen lagres under egen nøkkel `t.reisemaalForetrukket` og overskriver aldri stedene; bare id og navn lagres, aldri koordinater.
Rettet underveis: å fjerne siste stopp ga før profilsvaret tilbake (hjem dukket opp igjen). Nå er en lagret tom liste et bevisst valg og skjuler profilreserven; ingenting lagret = reserven gjelder.
Si hva vi ikke vet: teksten under preferansen sier «Styrer ennå ikke hva appen anbefaler». Rangering etter foretrukket avstigning (kap. 8.6) er neste skive; da må avvik fra preferansen begrunnes.
Ikke med: forslag fra vaner for jobb, endring av hva profilsvaret er (det ligger i profilen), foretrukket avstigning i Reisekort.
Verifisert: tester og seks mutasjoner. Ikke verifisert på ekte telefon.
Onboarding: «Mine reisemål» finner du i Innstillinger der hjemover alt bodde; ingenting nytt vises andre steder, og tomtilstanden sier «ingen valgt — appen vurderer selv».

## 188. Avstigning: foretrukket stopp er et signal, ikke en fasit (v1.218.610)
Produktstrategien kap. 8.2 og 8.6, første skive, for **hjemover**. `src/avstigningsvalg.js` (ren) vurderer kandidatene mot preferansen fra «Mine reisemål». Hjemsøket tar nå alltid med det foretrukne stoppet (først; søket er fortsatt begrenset til `HJEM_SØK_MÅL`), og under «hjemover» står en dempet linje:
- foretrukket følges (er raskest, eller mindre enn 10 min senere): «Går av ved X (din foretrukne) — framme 17:42.»
- vesentlig bedre alternativ (framme **minst 10 min tidligere**): «Gå av ved Y — framme 17:30, 12 min tidligere enn ved foretrukne X (17:42).» Avviket er begrunnet med tid og navn på begge.
- ingen reise funnet til foretrukket: «Fant ingen reise til foretrukne X herfra nå.» (sier hva vi ikke vet)
- ingen preferanse eller ingen data: ingen linje, utvalget uendret.
**Terskelen 10 min er en HYPOTESE** (samme tall som `HJEM_SLAKK_MIN`, én definisjon, test binder dem); ikke kalibrert mot ekte bruk. Vurderingen bruker bare «framme når»; gangtid videre, knutepunktsverdi og tilbud (kap. 8.2) kommer når datagrunnlaget finnes. Anbefalingskortet og radene endres ikke: linjen er informasjon, ikke et nytt valg.
Ikke med: jobbover (har ingen reisesøk ennå — krever eget søk per jobbstopp), «Mot sentrum» som intensjon, avvik som påvirker rangeringen av avgangene. Et foretrukket stopp utenfor hjemstoppene søkes med, men gjør ikke en retning «hjemover» på egen hånd i utvalget utover det søket alt gir.
Verifisert: 9 tester og 6 mutasjoner. Ikke verifisert mot ekte hjemreiser eller på telefon.
Onboarding: linjen dukker bare opp for den som selv har valgt en foretrukket avstigning under «Mine reisemål»; andre ser ingen endring, og teksten forklarer seg selv (tid og navn).

## 189. Opprydding: ingen overlappende funksjoner (v1.218.611)
Rettet etter påpekning (regel: ingen funksjoner som overlapper). «Når er reiseforslaget framme / når starter etappen» lå som fire private kopier (`hjemover.js`, `reiseTil.js`, `opplevelser.js` og avstigningsvurderingen jeg la til i v1.218.610). Nå ÉN definisjon, `src/etappetid.js` (`legStart`, `legSlutt`, `framme`; ikke å forveksle med `src/ui/reisetid.js`, som er varigheten avgang→ankomst), som alle fire bruker; en test feiler om en kopi kommer tilbake. Avstigningsvurderingen heter nå `src/avstigningsvalg.js` (hvor du BØR gå av), for å skille den fra `src/api/avstigning.js` (hvor du FAKTISK gikk av, GPS-målt). Ingen atferdsendring.
Bevisst IKKE slått sammen: `HJEM_SLAKK_MIN` og `KOMBI_SLAKK_MIN` (begge 10 min, men svarer på ulike spørsmål: godt nok hjem-forslag / godt nok kombinasjon); `AVVIK_MIN` er et navngitt alias av den første. De slås ikke sammen uten egen beslutning.
Onboarding: ingen brukerflate.

## 190. Jobbover får avstigningsvurdering — likeverdig med hjemover (v1.218.612)
Produktstrategien kap. 8.3 og 8.6: den tredje beslutningen («hvor går jeg av») fantes bare for hjemover; en foretrukket avstigning for jobb ble lagret uten virkning. Nå viser «jobbover» samme dempede linje som hjemover («Går av ved X (din foretrukne) — framme …», eller «Gå av ved Y — … min tidligere enn ved foretrukne X», eller «Fant ingen reise til foretrukne X herfra nå»). Terskelen er den samme hypotesen (10 min, ikke kalibrert).
Ingen ny søkefunksjon: det eksisterende hjemsøket er gjort om til ÉN funksjon som tar kontekst som parameter (`_kontekstSøkOppdater(id, nå)`); hjem-spesifikke avledninger (bytte, «gå hjem», raskest fra annet stopp) lages fortsatt bare for hjem. Jobb søker bare når chipen «jobbover» er valgt og du har en foretrukket avstigning — uten den er det ingenting å vurdere, og ingen spørring.
Ikke med: bytteforslag og hele reiser til jobb, forslag fra vaner for jobb (neste mulige skive), «Mot sentrum» som intensjon.
Verifisert: 6 tester og 5 mutasjoner (én overlevde først og avdekket en svak test, skjerpet). Ikke verifisert på ekte jobbreiser eller telefon.
Onboarding: linjen vises bare for den som har valgt jobbover-chipen og en foretrukket avstigning under «Mine reisemål»; andre ser ingen endring.


## 191. «Mot sentrum» sier hvor du går av og hvor langt du går (v1.218.613)
Produktstrategien kap. 8.1/8.2: «mot sentrum» var et filter; turene til sentrumspunktet var allerede søkt, men ingen sa hvor man går av. Nå står én dempet linje under chipene når «mot sentrum» er valgt: «Går av ved X — N min gange til sentrum, framme HH:MM.» Raskeste tur, siste kollektivstopp og gangen etter (`sentrumAvstigning` i `src/avstigningsvalg.js`, ingen ny fil; tid via `etappetid.js`). Vet ikke turen noe, står det ingenting.
Ikke med: kvalitet på avstigningsstedet (tilbud, knutepunkt), og linja påvirker ikke rangeringen. «Sentrum» er fortsatt ett punkt.
Verifisert: 5 tester, 5 mutasjoner falt. Ikke verifisert på ekte telefon.
Onboarding: linja vises av seg selv for den som har valgt «mot sentrum»; ingen innstilling eller introduksjon trengs.

## 192. Running mode S2a — fasen er pålitelig før den brukes til mer (v1.218.614)
Produktstrategien P2: før Reisekort prioriterer informasjon etter situasjonen må situasjonsforståelsen holde. Tre rettelser, ingen ny tekst, ingen endring i rangering, alternativer eller folder:
A. **Fasen hører til stoppet.** Byttes anbefalt stopp, arves ingen «på vei/venter» fra det forrige; en ny påstand må holde 8 s (`roligFase`, samme 8 s som før, ingen ny terskel). En ny avgang fra samme stopp nullstiller ikke.
B. **Nærhet alene er ikke «venter».** «Venter» krever at du står stille innenfor 120 m og ikke er i kjøretøy (`movement.mode` vehicle eller `transit` onboard). Et kjøretøy gir aldri «på vei» heller. `transit` «uncertain» alene er ikke en vakt (ved stoppet mens bussen kommer er «tvil» normalt). Innenfor 120 m kan retningen ikke avgjøres, så den som beveger seg der får ingen påstand («orienterer») til hen står stille.
C. **Avstandssemantikk dokumentert, ikke slått sammen.** De tre 120-tallene var allerede testbundne; de måler ulikt (luftlinje i kontekst/whereAmI, gangdistanse i fase/rad) og er samme regel. Ny test: gangdistanse ≥ luftlinje, så fase-«venter» ⊆ kontekst-«ved».
Én oppsettsfunksjon (`faseInput`) brukes av auto.js og kjedetestene (`tests/faseKjede.test.js`: spor → stopprelasjon → retning → fase).
**Kjent begrensning (synlig i testen):** å stå stille nær stoppet er ikke det samme som å vente på avgangen — 100 m fra stoppet gir fortsatt «venter». W4 (forbi/bort/ukjent faller sammen) og W5 (ventetid ca. 16–20 s før «på vei») er undersøkt, ikke endret.
**Forbehold:** konstruerte spor, ikke ekte GPS; ikke prøvd på en ekte tur (buss forbi stopp, stopp-og-gå, avstigning, dårlig GPS). Følgen av B: mindre «venter» og at siste biten fram til stoppet er nøytral til du står stille.
Onboarding: ingen ny brukerflate; kortet sier færre påstander, ikke flere.

## 193. Grå posisjon gir ukjent gjennomførbarhet (v1.218.615)
Produktregelen (godkjent): når posisjonen er grå vet appen ikke godt nok hvor du er til å avgjøre om en avgang kan nås. Da sier Reisekort verken «rekker», «rekker ikke», «gå nå», «gå om N min» eller «du er ved», og gir ingen anbefaling som hviler på det. «Manglende grunnlag er ikke det samme som manglende mulighet.» Tre nivåer holdes fra hverandre: posisjonen finnes / er brukbar / avgangen er gjennomførbar.
Funnet (§ S2-undersøkelsen): med gammel `homeLL` (2 t, med og uten alder) og avslått posisjon viste Reisekort «GÅR NÅ», «DU ER VED MORTENSRUD» og «gå om N min» — Rute/tavle (`isWalkActive`) og `førsteMulige` dømte ikke. Rettet med **én definisjon** (`posGråForDom` i src/geo.js = `posGråNå()` bortsett fra et valgt sted, som ikke er GPS) og to steder som leser den: `gangTil` gir `null`, og perrongtiden (`_perrongFor`) likeså — Mortensrud viste «gå om N» via perrongtid selv etter første grind (funnet på skjermen, ikke i tallene). `null` er allerede «ingen gangtid» for alle leserne → ingen «gå om», ingen strek, ingen anbefaling. Overskriften: `whereLabel(…, grå)` gir «nærmeste stopp» (heller ikke holdt av hysteresen) og én dempet linje «kan ikke si hva du rekker» (egen linje, ikke blant faktaene; ikke en sensormåling; utelatt når en merknad alt forklarer, f.eks. avslått).
Uendret: fersk, redusert presisjon (`unoyaktig`) og framskrevet — som før (ikke grå). Ingen posisjon (`leter`/`ikke-spurt`) — som før. Siste kjente posisjon står som orienteringspunkt (kart, «ca. N m», nærmeste stopp), men gir aldri alene en dom. Avstanden `walkMinsTo` er urørt for dem som trenger den uansett. Ikke utvidet til andre `gangTil`-lesere enn det grinden i seg selv gir.
Tester: `tests/graPosisjon.test.js` (matrise gammel/borte/ukjent alder/avslått ⇒ null; fersk/unøyaktig/valgt sted ⇒ gangtid; overskrift og tekst; bindinger), rød mot v614, 8 mutasjoner felte. Forbehold: ikke prøvd på ekte telefon/GPS; Rute og Hurtigsvar fulgte regelen fra før (`isWalkActive`, `førsteMulige`). Neste: S1 — regnskapet registrerer grå som *ukjent*.
Onboarding: ingen ny skjerm; ett dempet «kan ikke si hva du rekker» der posisjonen er grå, og færre påstander ellers.

## 194. Regnskapet skiller grunnlag, gjennomførbarhet og erstatning (v1.218.616)
S1 (godkjent som måle- og dokumentasjonsendring): ingen terskel, rangering eller UI endret. `gjennomførbarhet()` (src/anbefaling.js) gir `bekreftet | liten-margin | ikke | ukjent` og KOMPONERER `marginTekst`; kortet og regnskapet leser samme inndata (`_margInn` i auto.js). Posten får `grunnlag`, `gjennomførbarhet` (start/sist/avgangsstatus — innstilt holdt adskilt) og `erstatning.årsak` (kun det radene dokumenterer; motivet for rangering konstrueres ikke). Detaljer og datagrunnlagsfunn i docs/anbefalingsregnskap.md: `ikke` observeres bare via erstatning, grå ses som `posisjon-ble-grå`, `avgjørUtfall`/sammendrag urørt.
Tester: tests/gjennomforbarhet.test.js (matrise, kjede for hver årsak, gamle poster, bindinger), rød mot v615; 9 mutasjoner felte (to krevde ekstra tester: rekkefølge på årsak og avgangsstatus underveis). Forbehold: ekte turer ikke prøvd; årsaksfordelingen er ukjent før det finnes data.
Onboarding: ingen brukerflate.

## 195. Observasjonsflate for simulering og test (v1.218.617)
AP3 i simulatorsporet. Ny, smal og skrivebeskyttet flate `src/observasjon.js`: kilder registrerer et lite ferdig utvalg, `observasjon()` gir en JSON-kopi, feil isoleres per kilde. Koblet til `window.__obs` KUN når `window.__probe` er satt før start (main.js) — vanlige brukere får den ikke. Tre kilder i auto.js: `tavle` (de bearbeidede radene `del.rekker` + `del.ikke` med linje, front, ms, gåOm, rekker, innstilt, best, ankMs, sjId — samme objekter som tegner lista), `anbefaling` (samme `forslag` som regnskapet får, med gjennomførbarhet/grunnlag) og `ombord` (dom, modus, lås, tur). Ingen atferd, rangering eller skjerm endret.
Målt mot den ekte appen (replay, Mortensrud): obs og DOM er enige om 136 av 145 rader; de 9 øvrige er raden som er anbefalt (`best`), som står i anbefalingskortet og ikke i lista. 5–7 «rekker ikke»-rader per øyeblikk ligger i den lukkede gruppen og finnes ikke som `.at-rad` i DOM — det var usynlig for DOM-observasjon (AP2 forventet `at-rekker-ikke`/`at-best` og fikk aldri det).
Tester: tests/observasjon.test.js (registeret, kopi, feilisolasjon, bindinger); 5 mutasjoner felte (kopi, feilisolasjon, probe-vakt, `_obsDel`, `_obsForslag`). Forbehold: bare lest i dev-server/replay; ingen ekte telefon.
Onboarding: ingen brukerflate.

## 196. Simuleringen er flyttet inn i repoet og gjort gjentakbar (v1.218.618)
`simulering/` (harness, opptaker, rene hjelpere, scenariobibliotek med ti scenarier, tre opptak som `.json.gz`, ≈ 2 MB) kjøres med `npm run sim -- <scenario|alle> [--gjenta=N]`; `npm run sim:opptak -- <scenario>` tar opp en ny verden live. Ingen endring i appen, rangering eller skjerm (versjonen bærer bare verktøyet). Full beskrivelse, bruk, begrensninger og funn: docs/simulering.md.
Målt: ti scenarier (gange Mortensrud/Hamar, grå via stillhet og via GPS-feil, avlysning og forsinkelse (konstruert), ombord T-bane, avstigning, to ombord-kontroller) × 2–3 kjøringer parallelt — identiske beslutningsdata og radliste. Mutant (S2-grinden fjernet) fanges. Negativ ombord-kontroll gyldig (≥ 359 m til 52 opptatte traséer, verden opptatt på stedet).
Funn som står (ikke endret i appen — produktspørsmål): lås og «Neste stopp» står igjen ≥ 90 s etter avstigning og 117 m gange; en kort «ser ut som du er på 3»-hypotese for en gående langs sporet.
Tester: tests/simulering.test.js (rebase, replay, variantfilter, geometri, kontrollverset, scenariobiblioteket). Ikke verifisert: ekte telefon/GPS, støy utover σ ≈ 4 m, andre tidspunkt enn mandag morgen/natt.
Onboarding: ingen brukerflate.

## 197. Første ekte GPS-logg: Mortensrud → Jernbanetorget (v1.218.619)

Brukerens egen opptaksfil fra en faktisk tur (linje 3, 22 min, 2026-12-21) er bevart i `simulering/ekte/` med `fasit.json`. Ingen endring i appen.
Funn (fra fila; skjermen er ikke sett): (1) riktig tur gjettet 57 s inn og holdt hele veien; (2) **falsk avstigning ved Hellerud** (`sluppet:avstigning`, 4 stopp før Jernbanetorget): tog som ruller inn på plattformen går i gangfart og rutetabellen sa turen alt hadde forlatt stoppet (93 s forsinket; 85 s uten fiks); (3) Brynseng → Jernbanetorget i tunnel: bare nettverksfikser (640 → 3305 m), dommen «vet-ikke», låsen sluppet 128 s etter faktisk ankomst; (4) dommen svinger ved enkeltfikser på 15–70 m.
Støy målt: av 108 distinkte fikser er 71 under 10 m, 18 på 10–50 m, 19 over 50 m (18 over 250 m, alle under bakken); hull over 15 s: 19 stk, lengste 120 s. Simuleringens σ ≈ 4 m uten hull dekker bare første kategori. Avgrensing: loggen har bilder à ~6 s, ikke råstrømmen; påstigning ved Mortensrud er ikke i fila.
Test: `tests/ekteTurHellerud.test.js` (karakterisering: dokumenterer dagens oppførsel, fasit «skulle holdt»; mutant på tidsgrensen felt). Ikke gjort: avspilling av turen som scenario i harnessen, og rettelse (produktbeslutning, se rapport).
Onboarding: ingen brukerflate.

## 198. Falsk avstigning ved Hellerud rettet (v1.218.620)

Ekte tur (PR #1118): tog som bremset inn på plattformen ved Hellerud ga `sluppet:avstigning` fire stopp før målet. Avstigning krever nå også et rolig spor: ingen kjørefart (avstand/tid mellom fikser ≥ 2,78 m/s) de siste 15 s, og minst to fikser som spenner ≥ 5 s (`gangetSiste`, `src/api/ombordLaas.js`). En ekte avstigning slippes noen sekunder senere enn før.
Tester: `tests/ekteTurHellerud.test.js` (ekte spor fra loggen, gange som slippes fortsatt, hopp, for kort spor); mutanter på vilkåret, 15 s, hoppregelen og minste spenn felt. Verifisert bare mot én ekte tur og syntetiske spor; loggen har ~6 s oppløsning. Ikke rettet: låsen som holdt 128 s etter ankomst i tunnel.
Onboarding: ingen brukerflate.

## 199. Tunnel: «du er ved» leses ikke ut av en fiks som ikke kan bære det (v1.218.621)

Ekte tur (linje 3, Brynseng → Jernbanetorget): i tunnelen kom bare nettverksfikser (640–3305 m, til slutt frosset). `vedOgNeste` brukte nøyaktigheten som radius og sa 10:03:24 «du er ved Tøyen» mens toget sto på Grønland (rutetid 10:03).
Nå brukes fiksen til «ved» bare når nøyaktigheten er ≤ 250 m (`VED_MAKS_ACC_M`) og alderen ≤ 60 s (`VED_MAKS_ALDER_MS`). Ellers svarer rutetiden («mellom X og Y», «neste stasjon»), og raden sier «etter rutetid» (dempet, samme stil som «NESTE STASJON»). Fersk, nøyaktig fiks er uendret.
Tester: `tests/ekteTurTunnel.test.js` (ekte fikser fra loggen; rød mot gammel kode; fire mutanter felt).
Ikke gjort/ikke verifisert: skjermen er ikke sett (lys/mørk, telefonbredde; «etter rutetid» kan avkortes med ellipse på smal skjerm), og rutetiden i tunnelen er kall fra turstart, ikke oppfrisket. Låsen holder fortsatt til turen er slutt; at du gikk av på Jernbanetorget uten GPS kan ikke vites.
Onboarding: «etter rutetid» står på raden der posisjonen ellers ville vært; ingen ny introduksjon, brukeren forstår at tiden, ikke GPS, svarer.

## 200. «Etter rutetid» på egen rad (v1.218.622)

Skjermen ble sett (Playwright, 360 og 390 px, lys og mørk, bare raden `.ved-neste` med appens CSS): merket «etter rutetid» inne i `.ved-rad` ble avkortet av ellipsen (innhold 400 px mot 296/326 px). Nå står «posisjon ukjent · etter rutetid» (dempet) på en egen rad under «neste stopp»; ingen rad avkortes av merket.
Funn som står: «mellom Grønland og Jernbanetorget» er 1 px for bred på 360 px og får ellipse (var slik fra før, ikke endret). Appens bakgrunn var mørk i begge fargemodusene i denne målingen (raden ble satt inn på tom side, ikke i hele auto-reise-skjermen).
Ikke verifisert: hele skjermen med ekte data i tunnel, ekte telefon.
Onboarding: merket sier hvorfor posisjonen ikke brukes; ingen introduksjon.

## 201. Ingen ny lås på en tur du ikke rakk (v1.218.623)

Ny ekte tur (linje 3, Jernbanetorget → Mortensrud, 11:41–12:04): riktig tur gjettet 11:47:57, bekreftet av brukeren og holdt til planlagt ankomst (`sluppet:ende` 12:04:00,8); Hellerud, Godlia, Oppsal, Bøler, Bogerud og Skullerud ga ingen falsk avstigning. Feilen: 12:04:27, 27 s etter ankomst, ble Kolsås-turen fra Mortensrud (gikk 12:03:21) låst som «sikker» fordi GPS hoppet rett etter tunnelen; slapp 22 s senere (`sluppet:avstigning`).
`oppdaterLås` låser nå ikke en `vinner` som `gikkAvVedStopp` sier har forlatt stoppet du står ved (samme definisjon som avstigningen; ≥ 30 s og ≤ 3 min siden).
Tester: `tests/ekteTurMortensrud.test.js` (ekte fikser; rød før, fire mutanter felt). Fikstur og fasit i `simulering/ekte/`.
Ikke verifisert: skjermen i de 22 sekundene (loggen har dom og lås, ikke det som ble tegnet). Replayet av hele turen slipper låsen ved Oppsal 12:56:41 (toget ~100 s etter rutetabellen, kallene er fra turstart, loggen har bilder hvert 6. s); den ekte appen gjorde det ikke. Står som navngitt avvik i testen, ikke rettet. Tidlig i turen ga tunnelen ingen kandidater i 170 s (stille «vet ikke»).
Onboarding: ingen brukerflate.

## 202. Tog som starter slipper ikke låsen (v1.218.624)

Oppfølging av §201. Låsens kall (`_lås.k.call` i `views/auto.js`) er et øyeblikksbilde fra låsetidspunktet og oppfriskes aldri. Et tog ~100 s etter kallene er derfor «alt gått» i rutetabellen, og et tog som starter fra stillestand passerer gangfart: syntetisk 1 Hz-spor ved Oppsal ga `sluppet:avstigning` 2–3 s etter avgang. (Den ekte appen gjorde det ikke på den turen; hvorfor er ukjent.)
`gangetSiste` regner nå tre fikser på rad (hver ≤ 2,5 s fra forrige) med stigende fart, ≥ 0,8 m/s opp og siste ≥ 1,0 m/s som «tog som starter», ikke gange. En som går av og så går jevnt slippes fortsatt. Oppfriskede kall er ikke gjort.
Tester: `tests/ekteTurMortensrud.test.js` (syntetisk 1 Hz, rød mot gammel kode; seks mutanter felt, `n >= 2` er ekvivalent).
Ikke verifisert: ekte 1 Hz-spor av en start (bare syntetisk), skjermen.
Onboarding: ingen brukerflate.

## 203. Drift-målingen sier hvem som flytter gangruta (v1.218.625)

Eksport v3 frifant GPS-driften og pekte på mål-bytte (MÅL) som kilde til 2,75 nøkkelbytter/min for stille brukere; målingen kunne ikke skille A→B→A mellom to skjermer (TILBAKE sto bak MÅL) og logget ikke skjermen. Nå: TILBAKE foran MÅL, og telling per skjerm (auto/tavle/valgt/ukjent), eksport v4. Ingen endring i appens atferd.
Tester: `tests/driftKildeKabling.test.js`, `tests/driftmaling.test.js`, `tests/walkKeyÅrsak.test.js` (sju mutanter felt).
Ikke verifisert: årsaken i appen (hypotesen om to skjermer som veksler er ikke bevist), flimmer på kartet, Android. Neste: 3–5 dager ny måling, så rettelse på bevis.
Onboarding: ingen brukerflate (målingen er av som standard og vises i innstillinger som før).

## 204. Mens vi venter: anbefalinger, pull-kriterium og lesing av målingen (v1.218.626)

Bare dokumenter og et leseverktøy (`scratchpad/driftlesing.mjs`); appen er uendret. `docs/plangrunnlag.md` har fått anbefalinger til de fem åpne spørsmålene (ikke besluttet) og et pull-kriterium for regional/nasjonal «hvor langt». `docs/driftmaling.md`: `approachRoute` har ingen hurtigbuffer per nøkkel (lest i koden).
Observert i skjermbilde fra brukeren (Mortensrud, 07:35, avgangsdetaljer for 71 → 54): gangruta er en sløyfe på tvers av kartutsnittet, og skjermen sier «13 min til avgang» sammen med «gå senest 07:25 · passert for 11 min siden». Det betyr en gangtid på ca. 24 min for et stopp som i luftlinje ligger noen hundre meter unna. Ikke forklart: om ruta er Valhallas ekte omvei, en feilsnappet start eller en gammel/unøyaktig posisjon; loggen «gangrute: <kilde> · N m» for den visningen trengs. Ikke rettet.
Ikke verifisert: årsaken til sløyfa, hva som sto i loggen, om dette er ett av flipp-tilfellene i drift-målingen.
Onboarding: ingen brukerflate.

## 205. Flybussen fra Mortensrud T kommer med i lista (v1.218.627)

Brukeren viste at tavla anbefalte FB10 fra Mortensrudkrysset (14 min å gå) mens Entur har samme buss fra Mortensrud T to minutter tidligere og nærmere. Nabostoppene ble hentet med 20 avganger totalt uten per-linje-tak, og et knutepunkt fyller 20 avganger på ca. 10–15 min, så flybussen 49 min fram falt ut. Nå får naboene 60 avganger og tre per linje og retning, som hovedstoppet. Du ser: «fra Mortensrud T, ca. N min å gå» i stedet for den lange gangen; ingenting annet på skjermen er endret.
Tester: `tests/naboAvganger.test.js` (røde mot gammel kode, sju mutanter felt).
Ikke verifisert: at dette er årsaken mot ekte Entur, at per-linje-argumentet godtas, hvordan raden ser ut på skjermen. Bekreft ved å åpne Auto-tavla ved Stenbråten og se om FB10 fra Mortensrud T kommer med; loggen sier «kom på taket» hvis svaret fortsatt er kappet.
Onboarding: ingen ny brukerflate (samme rad, riktigere stopp).

## 206. Om bord-kartet i Reisekort følger sporet og steget (v1.218.628)

Bestilt etter skjermbilde fra turen 3 mot Mortensrud: streken startet ved neste stopp, prikken sto langt utenfor, hele resten av turen lå i rammen og mellomstopp manglet. Nå deles det ekte sporet ved deg (bak dempet, foran i linjefargen til avstigningen), rammen er deg + neste stopp (deg + avstigning når det er ≤ 2 stopp eller ≤ 90 s igjen), og mellomstopp står som små punkter. Du kan telle stoppene og se hvor langt det er igjen; du mister bildet av hele resten av turen.
Tester: `tests/ombordRamme.test.js` (rød mot gammel kode, ni mutanter felt). Ikke gjort: fart-zoom og fokusknapp for dette kartet; grener for overganger (skive 2, ikke begynt).
Ikke verifisert: **skjermen er ikke sett**: en nettleserprøve mot dev-serveren (konstruert buss, mocket spor) ga bare en tom Reisekort-flate (kartet fikk aldri størrelse), så jeg har ingen skjermbilder i lys eller mørk. Heller ikke Enturs geometri for ekte turer, eller hvordan det ser ut i fart.
Onboarding: finner ✔ (samme kart som før, ingen ny knapp) forstår ✔ (prikken sitter på linja, stoppene kan telles) verdi ✔ (hvor langt det er igjen, uten å lese listen); ingen ny introduksjon.

## 207. Overgangene grener ut fra stoppet på om bord-kartet (v1.218.629)

Bestilt: knutepunkt og stopp med overganger skal vise hvordan overgangene forgreiner seg i ulike retninger. Når du sitter på en tur og neste stopp har overganger, går det nå korte, tynnere streker ut fra stoppet i retningen hver overgang kjører (de neste 600 m av linjas spor), med lapp «72 · 74 · øst · om 4 min». Overganger som peker samme vei er én gren. Bare de samme overgangene som lista viser (de du rekker, maks tre). Du ser med ett blikk hvor du kan komme videre herfra.
Tester: `tests/overgangsGrener.test.js` (ni mutanter felt etter at to først overlevde). Ikke gjort: Underveis' planlagte bytter og knutepunkt før valg.
Ikke verifisert: **skjermen er ikke sett** (nettleserprøven ga en tom Reisekort-flate, som i §206); Enturs sporgeometri for ekte overganger; hvordan flere grener og lapper ser ut ved et stort knutepunkt (Jernbanetorget, Oppsal); at lappene rydder riktig mot stoppet og prikken.
Onboarding: finner ✔ (samme sted som kartet om bord, ingen ny knapp) forstår ✔ (strek ut i retningen linja går, lapp med linje og tid) verdi ✔ (oversikt over hvor du kan komme videre uten å lese lista); ingen ny introduksjon.

## 208. Fart-zoom og fokusknapp på om bord-kartet (v1.218.630)

Bestilt som oppfølging av §206. Kartet om bord følger deg nå med zoom etter farten, som Underveis: sakte (< 2 m/s) 17, 2–6 m/s 16, 6–15 m/s 15, raskere 14; et nytt trinn gjelder først etter 8 s, og ukjent fart (tunnel) zoomer ikke. Fokusknappen nede til høyre har to nivåer: «følg meg» (standard) og «hele resten av turen» (deg + alle stopp til avstigningen, uten følging). Trykk bytter; ny tur gir «følg meg» igjen. Nær avstigning rammer kartet deg + avstigningen uansett, og rører du kartet selv, følger det ikke mer før du trykker knappen.
Tester: `tests/ombordFolg.test.js` (ni mutanter felt).
Ikke verifisert: **skjermen er ikke sett** (samme tomme Reisekort-flate i nettleserprøven som i §206/§207); fart-trinnene (2/6/15 m/s) og kantmarginen (15 %) er Underveis' hypoteser, ikke målt på ekte turer; at +/-knappene og dra/knip fortsatt føles rolige når kartet flytter seg av seg selv; at kortets høyde (`reisekortBunn`) sentrerer prikken over kortet.
Onboarding: finner ✔ (samme fokusknapp som før, nå med en tekst som sier hva den gjør) forstår ✔ («følg meg» / «hele resten av turen») verdi ✔ (kartet følger deg uten at du må røre det, og du kan se hele turen med ett trykk); ingen ny introduksjon.

## 209. Hjemover-påstigning, rolig gangrute og diagnose av gangmål (v1.218.631)
Bestilt: «Kjør A-D».
- **Hjemover (A3):** overskriften «beste stopp for hjemover» følger nå reisesøket hjem (første etappe av raskeste forslag, `besteHjem` i `src/reiseoppgaver.js`), som mot sentrum, i stedet for bare telleregelen. Uten svar fra søket, eller når det er raskest å gå: som før.
- **Gangruta blafrer ikke (D1):** `src/api/approach.js` husker ferdige ruter per nøkkel i to minutter. Veksler nøkkelen A→B→A mens du står stille, vises A-ruta straks igjen uten tomt øyeblikk og uten ny forespørsel. Ny nøkkel (du flytter deg eller målet endres) gir fortsatt tom rute til den nye er hentet.
- **Mortensrud-sløyfa (D2):** årsaken er IKKE funnet. Hypotese: «gå senest» regnes til tidsstoppet (`_selStoppLL`), mens kartruta tegnes til avgangens påstigning (`legs[0].stops[0]`) — to stopp. Avviket > 150 m logges nå som «gangmål avviker: …» (`src/views/selected.js`). Rettes når loggen viser det.
Tester: `tests/reiseoppgaver.test.js` (+3), `tests/approach.test.js` (+2, røde mot gammel kode), `tests/gangMålAvvik.test.js`; fire mutanter felt for A3, fire for D1.
Ikke verifisert: skjermen er ikke sett; ikke prøvd mot ekte Entur/Valhalla; D1 er bygd på v3-målet (nøkkelflipp ved målendring), v4-eksporten er ikke levert; D2 er bare diagnose.
Onboarding: finner ✔ (samme overskrift og kart, ingen ny flate) forstår ✔ (ingen ny tekst; loggen er for oss) verdi ✔ (hjemover peker på riktig stopp, gangruta står stille).

## 210. Kartlegging av beslutningsmotoren (v1.218.632)
Bestilt: «Gå rett på P1: kartlegg beslutningsmotoren» (etter strategiartefakten). Bare dokumentasjon: `docs/beslutningsmotor.md` — seks spørsmål motoren svarer på, hvor hvert har sitt navn, alle terskler med verdi og status, mulige avvik (to «10 min»-slakk, tre «3 min»-terskler, to rader som leser ulike «best»-svar) og hull mot artefakten. Ingen kodeendring.
Ikke verifisert: alt er lest fra koden, ikke kjørt; om tersklene er bundet av tester er ikke sjekket (bare `AT_STOP_M` er bekreftet).
Onboarding: ingen brukerflate.

## 211. Terskler samlet (v1.218.633)
Bestilt: «Ja, samle terskler» (steg 1 fra `docs/beslutningsmotor.md` §5). Ny `src/terskler.js` med `SLAKK_FORSLAG_MIN` (10) og `GEVINST_SAGT_MIN` (3). `HJEM_SLAKK_MIN`, `KOMBI_SLAKK_MIN` (og `AVVIK_MIN`) og `KOMBI_MIN_GEVINST_MIN`, `RASKERE_MIN`, `GÅ_HJEM_FORSPRANG_MIN` er nå avledet derfra, ikke skrevet hver for seg. Tallene er uendret, så skjermene er likt. Konsekvens: de er bundet — avvik krever eget navn.
Tester: `tests/terskler.test.js` (syv mutanter felt); `tests/autoTavleLogikk.test.js` leser nå avledningen i stedet for bokstaven.
Ikke verifisert: skjermen er ikke sett (ingen visuell endring forventet).
Onboarding: ingen brukerflate.

## 212. Felles svar-kontrakt (v1.218.634)
Bestilt: «Ja» til steg 2 i `docs/beslutningsmotor.md` §5. Ny ren `src/svarKontrakt.js`: ett svar = valg, begrunnelse, margin og sikkerhet (`kjent`/`anslått`/`ukjent`, standard `ukjent`) for anbefalt avgang (`anbefaltSvar`) og avstigning (`avstigningSvar`). Ingen skjerm leser den ennå og ingen eksisterende funksjon er endret, så du ser ingenting nytt.
Tester: `tests/svarKontrakt.test.js` (15; åtte mutanter, sju felt — den åttende er ekvivalent: `svar()` tvinger «ukjent» uten valg uansett).
Ikke verifisert: kontrakten er ikke koblet til regnskapet (steg 3, eget ja); ingen skjerm berøres.
Onboarding: ingen brukerflate.

## 213. Sikkerhet i anbefalingsregnskapet (v1.218.635)
Bestilt: «Ja» til steg 3 (koble kontrakten til regnskapet). Gjort delvis og additivt: hver post for anbefalt avgang får `info.sikkerhet` (`kjent`/`anslått`/`ukjent`) fra den felles `sikkerhetFra` (`src/svarKontrakt.js`, samme regel som `anbefaltSvar`). Ingen skjerm, tekst eller sammendragslinje endres; `avgjørUtfall` og `sammendrag` er urørt (tidligere avtale: ingen endring uten eget ja).
**Ikke gjort:** måling av avstigning (fulgt/avvek) — det krever en beslutning om hvordan «gikk av der» leses fra GPS/`alight.js`, og et eget ja. Regnskapslinjen i innstillinger viser ikke sikkerhet ennå.
Tester: `tests/svarKontrakt.test.js` (+3; fire mutanter felt, én ga syntaksfeil).
Ikke verifisert: skjermen er ikke sett; ikke sett mot ekte bruk (poster oppstår først ved ekte turer).
Onboarding: ingen brukerflate.

## 214. avstigningsUtfall (v1.218.636)
Bestilt: «Ja, bygg avstigningsUtfall» (etter spørsmålet om å kombinere GPS-posisjon og fart med andre signaler). Ny ren `src/avstigningsUtfall.js`: kombinerer fartsovergang (kjøre → gå), stopp nær overgangen, at sporet forlot rutelinja, tid mot turens anløp og at du går videre/byttet, til `fulgt-sannsynlig`, `annet-sannsynlig` eller `ukjent` (med grunn). Siste overgang teller, så opphold ved et mellomstopp ikke regnes som avstigning. Aldri fra ett signal alene; tunnel, for få fikser, dårlig nøyaktighet eller spriket signaler gir `ukjent`. Ingen koordinater i resultatet.
Du ser ingenting nytt: ingen skjerm, tekst, regnskapslinje eller innstilling er endret; `avgjørUtfall` og `sammendrag` er urørt.
Fart- og nøyaktighetstersklene står i modulen (ikke importert: ferdsel- og bevegelsesmodulene har bevisst ingen konsument) og er bundet til dem av test. Tester: `tests/avstigningsUtfall.test.js` (22, røde først); 12 mutanter, ti felt. To er ekvivalente (`signaler.length < 2` og `!bærer`), forklart i `docs/beslutningsmotor.md`.
Ikke verifisert: terskler (4,5/2,6 m/s, ±3 min, 30 s, 10 min) er hypoteser, ikke målt på ekte turer; fiksturene er konstruerte spor, ikke ekte opptak; ikke koblet til regnskapet (eget ja).
Onboarding: ingen brukerflate.

## 215. Avstigningsregnskapet (v1.218.637)
Bestilt: «Ja, koble den til» (avstigningsUtfall til regnskapet). Når turlåsen slippes (du gikk av), venter appen 100 s, leser sporet i minnet og lagrer en lokal post under `t.avstigningsregnskap`: turen, linjen, hvor du sannsynligvis gikk av (stoppnavn og avstand), konfidens, hvilke signaler som stemte, eller `ukjent` med grunn, og om resultatet er enig med den eksisterende `lærAvstigning`-metoden (to uavhengige målinger er det eneste vi kan sjekke uten fasit). Ingen koordinater eller spor lagres; posten slettes med «slett regnskapet» og «slett alt appen husker».
Du ser ingenting nytt: ingen skjerm, tekst eller regnskapslinje; `avgjørUtfall` og `sammendrag` er urørt.
Funn under arbeidet: (1) sporet ligger bare i minnet (20 s mellom fikser, 60 min), så vurderingen må skje kort etter slippet — lukkes appen først, blir det ingen post; (2) appen lagrer ikke hvilken avstigning som ble anbefalt for en tur, så «fulgt anbefalingen» kan ikke avgjøres ennå — bare «hvor gikk du av» og «enig med den eldre metoden».
Tester: `tests/avstigningsregnskap.test.js` (15) og `tests/avstigningsUtfall.test.js` (22); åtte mutanter på regnskapet, alle felt etter to ekstra tester.
Ikke verifisert: skjermen er ikke berørt; ekte turer har ikke gått gjennom koden (fiksturer er konstruerte); `AV_VENT_MS` (100 s) er en hypotese.
Onboarding: ingen brukerflate.

## 216. Fokusvisning: forslag (v1.218.638)
Bestilt: studer Saabs Night Panel og hva som ville stått igjen i appen. Resultat: `docs/fokusvisning.md` — et forslag om en bryter som viser bare det brukeren trenger for neste handling, og som vekkes igjen av endringer som betyr noe. Ikke bygd.
Du ser ingenting nytt: ingen skjerm, kode eller test er endret.
Ikke verifisert: ingen skjerm sett i modusen; Saab-årstall og prosenttall mangler primærkilde; utløserne «plattform endres» og «bussen nærmer seg» har uavklart eller delvis datagrunnlag.
Onboarding: ingen brukerflate.

## 217. Fokusvisning, skive 1: kjerne og Reisekort (v1.218.639)
Bestilt: «Ja, bygg hele opplevelsen» (Fokusvisning, `docs/fokusvisning.md`). Dette er første skive av fem. Ny bryter «fokusvisning» i ⋮-menyen og i Innstillinger (av som standard, husket lokalt). På Auto-tavle/Reisekort står da bare handlingsboksen «Din neste avgang» (linje, retning, gå om, avgang, gå til, plattform, ankomst, margin) i stedet for kort og lister; sortering, spørsmål om deg, favorittruter, «skriv hvor du skal», kartverktøy og avgangslista er foldet. En linje «Fokusvisning · vis alt» viser alt med ett trykk på den skjermen.
Det som sier hva appen ikke vet står alltid: gammel/avslått/leter-posisjon, turens meldinger, «rekker ikke», «usikkert om du rekker». Uten anbefaling foldes ikke lista.
Tester: `tests/fokus.test.js` (17 + 2) og `tests/fokusHandling.test.js` (20); ti mutanter, alle felt.
Ikke verifisert: ekte turer og data; kartet bak kortet; dra-høyden med Fokus på. Underveis, Avgangsdetaljer, Rute/Utflukt/Reise og vekkelinja er ikke bygd.
Onboarding: finner brukeren den? Ja — menypunktet i ⋮ og en rad i Innstillinger. Forstår hun den? Mikroteksten sier «Viser bare det du trenger nå. Endringer som betyr noe dukker opp av seg selv», og «vis alt»-linja viser at noe er foldet. Verdi her og nå: handlingen («gå om 3 min») står alene øverst.

## 218. Fokusvisning, skive 2: Underveis og Avgangsdetaljer (v1.218.640)
Fortsettelse av «bygg hele opplevelsen». Med Fokusvisning på står Underveis med nedtelling, klokkeslett, avstigning, byttevarsel, meldinger og kartet; vær, 🔗/📋 og senere etappers stopplister er foldet («vis alt» viser dem). Avgangsdetaljer beholder tog/retning, hvor fra, avgang/ankomst, nedtelling og REIS-knappene; vær og reiseplan-folden er foldet.
Ingen ny regel eller beregning: bare det som vises. Innstilt, byttevarsel, meldinger og live-alder foldes aldri (`FOKUS_ALDRI`, bundet av test).
Tester: 7 nye i `tests/fokus.test.js`; seks mutanter, alle felt.
Ikke verifisert: ekte turer; Avgangsdetaljer er ikke sett på skjermen; Rute/Utflukt/Reise og vekkelinja er ikke bygd.
Onboarding: finner/forstår/verdi som i skive 1 (menypunkt, innstilling, «vis alt»-linja); ingen ny introduksjon. Verdi her og nå: tallet du trenger underveis står uten vær og lister rundt.

## 219. Fokusvisning, skive 3: Rute og Reise (v1.218.641)
Med Fokusvisning på: Rute folder bare filtrene (modus, linje, linjestripe); selve avgangslista og meldingene står. Reise folder sammenligning av transportmiddel, «utforsk videre» og (når neste handling er klar) alternativlista. Utflukt får bevisst ingen Fokusvisning: den er planlegging og gjennomførbarhet, ikke gjennomføring (en feil i første utkast av dokumentet, rettet).
Tester: 6 nye i `tests/fokus.test.js`; fem mutanter, alle felt.
Ikke verifisert: Rute og Reise er ikke sett på skjermen (live data); fiksturen følger appens id-er, men ikke alle tilstander.
Onboarding: samme bryter og «vis alt»-linje; ingen ny introduksjon. Verdi her og nå: Rute og Reise mister filtre og sammenligning når du allerede vet hva du skal gjøre.

## 220. Fokusvisning, skive 4: vekkelinja (v1.218.642)
Med Fokusvisning på og Reisekort/Auto-tavle: blir avgangen du gikk mot innstilt, kan du ikke lenger rekke den, eller skifter den plattform, står én rolig linje over «vis alt»: hva som skjedde og hva som gjelder nå («linje 3 kl. 23:48 er innstilt · ny anbefaling: linje 73 kl. 23:52», eller «ingen annen avgang du rekker akkurat nå»). Den står i 90 s og gjentas ikke. Uten Fokus ser du ingenting nytt.
Underveis og Avgangsdetaljer trenger den ikke: innstilt-, bytte- og meldingsfeltene foldes aldri. «Bussen nærmer seg» er ikke koblet (data mangler).
Tester: `tests/fokusVekk.test.js` (16; én mutant overlevde først og avslørte en manglende test); ti mutanter, alle felt til slutt.
Ikke verifisert: ekte innstillinger/plattformbytter og om Entur oppdaterer plattform i sanntid; 90 s er en hypotese.
Onboarding: ingen ny introduksjon; linja forklarer seg selv og forsvinner av seg selv. Verdi her og nå: en innstilt avgang forsvinner ikke lenger stille når lista er foldet.

## 221. Fokusvisning: ferdig, sluttkontroll (v1.218.643)
Fokusvisning (bryter i ⋮-menyen og Innstillinger, av som standard) er bygd i fem skiver: Reisekort/Auto-tavla med handlingsboksen «Din neste avgang», Underveis, Avgangsdetaljer, Rute, Reise og vekkelinja (innstilt, rekker ikke, plattform endret). Utflukt har med vilje ingen Fokusvisning (planlegging, ikke gjennomføring). Dette er sluttkontrollen: `docs/fokusvisning.md` er oppdatert fra forslag til beskrivelse av det som er bygd, med samlet liste over hva som ikke er verifisert.
Ingen kode endret i denne skiven.
Ikke verifisert: se «Ikke verifisert (samlet)» i `docs/fokusvisning.md` — ingen ekte tur, ikke Avgangsdetaljer/Rute/Reise på skjermen, ikke kartet bak kortet.
Onboarding: ingen brukerflate (kun dokumentasjon); bryteren og «vis alt»-linja er evaluert i rad 152–155.

## 222. Anbefalt avstigning lagres per tur (v1.218.644)
Bestilt: «Ta avstigning» (lagre hvilken avstigning appen anbefalte). Du ser ingenting nytt: ingen tekst, rad, farge, knapp eller innstilling. Når linja «Gå av ved X» vises, husker appen lokalt hvilket stopp den sa for hver kollektivetappe (turId, stoppnavn/id og tid; ingen koordinater; maks 40 turer og 48 timer). Når du går av, får regnskapsposten «anbefalt» og «fulgt / annet / ukjent», eller ingen anbefaling hvis linja aldri ble vist for turen. Slettes med «Slett regnskapet» og «slett alt appen husker». `avgjørUtfall`, `sammendrag` og ranking er urørt.
Tester: `tests/avstigningsanbefaling.test.js` (14) og 6 nye i `tests/avstigningsregnskap.test.js`; 13 mutanter, 12 felt og 1 ekvivalent (gange). Én overlevende avslørte at statusgrensen lå utestet i `auto.js`; flyttet til den rene modulen og testet.
Ikke verifisert: ingen ekte tur har gått gjennom koden; koblingen via `serviceJourney.id` er bare bevist mot fiksturer (sandkassen når ikke Entur); bare turer der linja ble vist får en anbefaling; ingen skjerm berørt.
Onboarding: ingen brukerflate.

## 223. Fokusvisning: kontekststyrt handlingskort (v1.218.645)
Bestilt etter at første revisjon ble avvist («hvert element må bringe noe nytt, uten overlapp»; «graden av kontekstforståelse styrer hvor mye som pushes»). Kortet «Din neste avgang» har tre faste plasser og bytter innhold etter fase (orienterer / på vei / venter). Fjernet: statusordet og «Stram margin» i normaltilstand, Ruters røde #, «Ankomst»-raden og linja «Går av ved …» under kortet. Nytt: «Av: stopp + tid» i fasen der du velger, «N min igjen» på vei, ravfarget hero ved stram margin. Avvik (usikkert, rekker ikke, innstilt) står i alle faser.
Tester: `tests/fokusHandling.test.js` (29, omskrevet; røde mot gammel kode først), +2 i `tests/fokus.test.js`, +2 i `tests/avstigningsanbefaling.test.js`. 11 mutanter (M45–M55), alle felt. Sett på skjermen: 390 px, lys og mørk, tre faser mot fikstur (ikke ekte tur).
Ikke verifisert: se «Kontekststyrt handlingskort» i docs/fokusvisning.md (faser mot ekte GPS, «N min igjen», skive 2 ombord, fotgjengere i fart).
Onboarding: kortet forklarer seg selv — hero sier handlingen, hver linje er et svar på et spørsmål; ingen ny introduksjon. Finner: Fokusvisning er allerede i ⋮-menyen. Forstår: ett tall og ett ord pr. fase. Verdi her og nå: se hva du gjør uten å lese en kortliste.

## 224. Fokusvisning: ombord-kortet, bytte og siste strekk (v1.218.646)
Bestilt: «alle etappene i første versjon, raskt, ikke for dypt». Når du sitter på en bekreftet tur og Fokusvisning er på, står kortet «Du sitter på»: «gå av om 12 min» (eller ærlig «siste stopp om 15 min» når appen ikke kjenner målet ditt), stopp og klokkeslett, «N stopp igjen», og — når appen har sett reisen — «Så: bytt til 81 mot Ullevål · 4 min gange» eller «Så: 5 min gange til målet».
Tester: `tests/fokusOmbord.test.js` (13), utvidet `tests/avstigningsanbefaling.test.js` (21). 8 mutanter (M56–M63); logo-mutanten overlevde først og avslørte en fikstur uten linje-id → test lagt til. Sett på skjermen mot fikstur (390 px, lys og mørk).
Ikke verifisert: se «Hele reisen i ett kort» i docs/fokusvisning.md (ekte felter i reisesøket, ekte tur, ingen kort etter avstigning).
Onboarding: kortet forklarer seg selv — ett tall og ett ord; ingen ny introduksjon. Finner: Fokusvisning ligger i ⋮-menyen som før. Verdi her og nå: du ser når du skal av uten å telle stopp.

## 225. Fokusvisning: ingenting flyter oppå innhold, kortet står stille under fingeren (v1.218.647)
Meldt etter første ekte tur: bunnkortet hakket, og elementer skjulte hverandre. Vekkelinja står nå i flyten over tavla (ikke oppå), «Fokusvisning · vis alt / skjul igjen» står i kortets topplinje, og tavla tegnes ikke mens du drar i kortet (én gang når du slipper). Ingen ny tekst eller regel.
Tester: `tests/fokusFlyt.test.js` (11). 10 mutanter (M64–M73), alle felt; én overlevde først (kortet slått på varslet ikke) og fikk en test. Sett på skjermen (390 px, lys og mørk) med vekkelinje og «vis alt» på. Målt i Chromium: ingen forskjell mellom Fokus av og på under drag.
Ikke verifisert: at hakkingen er borte på iPhone; at tegningen hvert sekund var årsaken (hypotese).
Onboarding: ingen ny introduksjon; knappen «vis alt» har samme tekst og står nå i kortet.

## 226. Etter avstigning (v1.218.648)
Når du har gått av ved stoppet appen anbefalte, står et kort: «Du gikk av ved X» + bytte (linje, retning, går kl., om N min, spor, gange) eller siste strekk (N min gange til målet). Tier når appen ikke vet. «Vis alt» skjuler alle Fokus-kortene (handling, ombord, etter).
Tester: `tests/fokusEtter.test.js` (6); 6 mutanter (M74–M79), M77 overlevde først og fikk skarpere test. Sett på skjermen (390 px, mørk; fikstur).
Ikke verifisert: mot ekte turer.
Onboarding: ingen introduksjon; kortet dukker opp først når det er nyttig, med samme språk som ombord-kortet.

## 227. Fra avstigning til framme (v1.218.649)
Etter-avstigning-kortet følger deg: bytte (nedtelling, «gå nå», ved stoppet, «bussen gikk»), siste strekk («N min igjen») og «Du er framme». Tier uten sikker posisjon i stedet for å gjette.
Tester: `tests/fokusEtter.test.js` (13) + 1 i avstigningsanbefaling; 9 mutanter (M80–M88), M83 (grensen for «gå nå») overlevde først og fikk grensetest. Sett på skjermen (390 px, lys; fikstur, alle faser).
Ikke verifisert: mot ekte turer; terskler er hypoteser.
Onboarding: ingen introduksjon; kortet dukker opp når du har gått av.

## 228. Onboarding side 3: «Hvor skal du nå?» (v1.218.650)
Rett etter «Hvor reiser du fra?», med GPS-posisjon (ikke valgt sted) og bare én gang, velger brukeren retning på ekte avganger: «Mot Oslo sentrum · 3 mot Kolsås fra Mortensrud · går 12:15 · framme 12:40», «Hjemover» når hjem-søket har svar, og «Vis alt». Trykk lagrer chipvalget (som å trykke chipen). Venter maks 5 s på søket; uten svar for noen retning vises ingen side. Ny ren modul `src/onboardingRetning.js`, nøkkel `t.onbRetningSett`.
Tester: `tests/onboardingRetning.test.js` (7, delvis kilde-grep for koblingen i auto.js); 9 mutanter (M89–M97) felt. Sett på skjermen (390 px, mørk; fikstur av siden).
Ikke verifisert: selve flyten mot ekte data/førstegangsbruker (Entur nås ikke herfra); «Andre retninger» er ikke med (tavla regner dem først etter at stoppet er valgt); siden vises bare om side 2 ble vist i samme økt.
Onboarding: finner (kommer av seg selv etter side 2), forstår (én linje + ekte avganger), verdi her og nå (første anbefaling valgt før tavla). Tre sider kan være for mye — mål i onboardingloggen.

## 229. Linjenummer i ekte form (v1.218.651)
Første ekte skjermbilde av side 3 viste raden uten linjenummer og tittel med liten bokstav. Årsak: Entur har linja under `serviceJourney.line.publicCode`, jeg leste `leg.line` (og fiksturen min hadde samme feil form). Samme feil lå i etter-avstigning-kortet: `bytte.kode` var tom i ekte data, så bytte-fasene ville ikke kommet. Rettet med én hjelper (`src/legKode.js`), tester i ekte form (bundet til spørringen), stor forbokstav på tittelen.
Tester: 4 nye; 4 mutanter (M98–M101) felt. Ikke verifisert: nytt ekte svar (Entur nås ikke herfra); skjermbildet bekrefter posisjon, tid og framme.
Onboarding: ingen ny side; linja står nå i raden.

## 230. Bil-modus, etappe 1: «Kjører du bil?» (v1.218.652)
Fart uten kollektivtur → ett tilbud øverst: «Ja, jeg kjører» / «Nei, jeg sitter på kollektivt». Ja → tavla holdes tilbake (gangtid, «rekker du den» og kortene vises ikke; de tegnes igjen når modusen slutter) og et kort sier «Du kjører — gangtid og «rekker du den» er satt på pause». Slutter når du har stått stille 5 min, etter 3 t, eller du trykker «Jeg kjører ikke likevel». Nei → ikke spørsmål på 30 min. Aldri bil av seg selv, aldri mens en kollektivtur er låst. Hvor mange ganger «Ja» trykkes telles lokalt (`t.bilJa`) som pull-signal.
Tester: `tests/bilModus.test.js` (8); 8 mutanter (M102–M109). Ikke verifisert: at fartsterskelen skiller bil fra buss (derfor tilbud, ikke automatikk); svaret huskes bare i økta (lastes siden på nytt, spørres det igjen).
Etappe 2 (behovs-chips: drivstoff, lading, mat, kaffe, dagligvare, shopping «foran deg») er ikke bygd: venter på pull-signalet.
Onboarding: tilbudet kommer når det er relevant (fart); ingen introduksjon.

## 231. Bil-modus, etappe 2: behovene foran deg (v1.218.653)
I «Du kjører»-modus står chips for drivstoff, lading, mat, kaffe, dagligvare og shopping. Trykk → de tre nærmeste stedene foran deg («ca. 4,2 km foran · åpen døgnet»), trykk på et sted → kartapp. Uten kjent retning: «Viser nærmeste rundt deg»; ingen treff: «Fant ingen foran deg innen 25 km»; feil: «Kunne ikke hente steder nå». Ny henting først >2 km fra forrige. Se `docs/bil.md`.
Tester: `tests/bilForan.test.js` (15); 12 mutanter (M110–M121), to overlevde først (inklusiv sektorgrense, navnekrav-viderekobling) og fikk tester. Sett på skjermen (390 px lys; fikstur).
Ikke verifisert: Overpass for drivstoff/lading mot ekte API; kjøreretning i praksis; bruk under kjøring.
Onboarding: ingen introduksjon; chipsene står der behovet er, i bil-modus.

## 232. Bil-modus: årsak, «Prøv igjen» og reservekilde (v1.218.654)
Meldt med skjermbilde: Drivstoff ga «Kunne ikke hente steder nå.» Nå står årsaken i parentes og en «Prøv igjen»-knapp, og appen prøver en reservekilde før den gir opp; begge årsakene logges.
Tester: 5 nye i `tests/bilForan.test.js` (20); 7 mutanter (M122–M128; M125 var en tom mutant). Ikke verifisert: selve feilårsaken; reservekilden på telefon.
Onboarding: ingen introduksjon; feilmelding med vei videre.

## 233. Bil-visningen kompakt (v1.218.655)
Meldt med skjermbilde: treff under skjermbrettet, gangtid synlig i bil. Rettet: kompakt kort, chips i 3×2, treff rett under, gangtid/stoppoverskrift/«vis alt» skjult mens du kjører.
Tester: 4 nye i `tests/bilModus.test.js` (10); 4+1 mutanter (M129–M132; M130 overlevde en svak test og fikk skarpere selektorsjekk). Sett på skjermen (390 px, mørk og lys; fikstur).
Ikke verifisert: i bil; at det skjulte ikke trengs i andre tilfeller (kjører du til en stasjon vil du ikke se gangtid før du stopper).
Onboarding: ingen introduksjon; mindre å lese.

## 234. Kartet i bil-modus: nåler og innramming (v1.218.656)
Bestilt: kartet skal støtte drivstoff m.m. Nå: deg + nåler for treffene, innrammet ved nytt sett, trykk nål → rad utheves; kjøreretning er kjeglen på prikken (fantes alt).
Tester: 5 nye i `tests/bilForan.test.js` (25); 7 mutanter M133–M139, to overlevde (nullstilling av markering, nåler bort ved ut av bil) og fikk tester. Sett på skjermen i nettleser (390 px, mørk/lys; kartlaget fikstur, uten fliser).
Ikke verifisert: iPhone, ekte tur, fliser.
Onboarding: ingen introduksjon; nålene står der valget gjøres.

## 235. Tving bil-modus i Innstillinger (v1.218.657)
Bestilt: knapp for å tvinge appen i bil-modus. Nå: Innstillinger → bil-modus: Auto / Alltid på. Husket; kollektivtur vinner; «Jeg kjører ikke likevel» skrur av.
Tester: 5 nye i `tests/bilModus.test.js` (15); 8 mutanter M140–M147, én overlevde (hook for ny tegning) og fikk test. Sett i nettleser (390 px, mørk/lys; seksjonen, lagring bekreftet).
Ikke verifisert: iPhone; bil-modus stillestående uten kjøreretning.
Onboarding: innstilling med forklarende tekst; ingen introduksjon.

## 236. Anbefalt-kortet kompakt, skalerer med lange navn (v1.218.658)
Bestilt etter skjermbilde (Hommelvik): kortet brukte tom plass og var 283 px høyt. Nå rutenett: «gå om» til venstre, merke/tittel/mål i midten, tidene til høyre, fra-linja (stopp · gangtid · gå kl.) under over hele bredden. Målt i nettleser (390 px): 283 → 234 px med kort navn (−17 %), 255 px med svært lange navn (tittel tre linjer, stoppnavn kortes med …); ingen element går utenfor kortet (målt mot kortets kant). Mørk og lys.
Tester: `tests/anbKortKompakt.test.js` (4); 5 mutanter felt.
Ikke gjort: pillen «Fokusvisning» opp til stoppnavn-raden og «1 ikke rekker» på samme rad — pillen ligger i et annet felt (`#rk-topp`) enn raden (`#auto-body`) og navnerekka har knapper som flyter til høyre; å flytte den uten overlapp er en egen, større endring. Ikke verifisert på iPhone.
Onboarding: ingen introduksjon; mindre høyde, samme innhold.

## 237. Overskriften kompakt: pillen i etikettraden (v1.218.659)
Etter skjermbildet (Hommelvik): «Fokusvisning»-pillen sto på en egen rad under filtrene mens feltet til høyre for «beste stopp herfra» var tomt. Nå står pillen i `#auto-topp` (tegnes ikke på nytt) til høyre for etiketten, i kortform («Fokus · vis alt» / «Fokus · skjul igjen»; full tekst beholdes utenfor arket). Etikettraden er like høy som pillen (34 px), så stoppnavnet under ikke skyves og ikke får smalere plass (`tilpassNavn` er uendret). Målt i nettleser (390 px, mørk/lys, ekte `#rk-topp` fra appen): ingen overlapp pille↔navn, navnet står på samme linje med og uten pille; korte og svært lange navn.
«1 ikke rekker» står på egen rad som før: pillen er flyttet ut av raden den tok plass i, ikke inn i «ikke rekker»-raden (den tegnes på nytt hvert sekund). Tester: 3 nye i `tests/fokusFlyt.test.js`; 6 mutanter felt.
Funnet, ikke fra denne endringen (målt likt uten pille): med et 49-tegns navn (`Trondheim sentralstasjon spor 4 (Stasjonsgata vest)`) ligger «6 ▾» 17 px utenfor kanten fordi navnet har nådd minste skriftstørrelse. Ikke rettet.
Ikke verifisert: iPhone, ekte stoppnavnrad (fikstur etterlikner den).
Onboarding: ingen introduksjon; kortere tekst, samme funksjon.

## 238. Chip-raden: rulleposisjonen står stille (v1.218.660)
Meldt med skjermbilde (Hommelvik, 09:44): chips bredere enn skjermen går utenfor margen, og sideskrollen «snapper tilbake». Årsak funnet i koden: `#auto-fast` ble skrevet på nytt (innerHTML) hver gang lista under endret seg — hvert sekund — og en ny rad starter på scrollLeft 0; mens fingeren er nede ødelegger omtegningen også selve berøringen. Nå: omtegningen utsettes mens du rører eller ruller raden (+600 ms momentum) og tar ellers med seg rulleposisjonen (begrenset til radens ende); uskrevne knapper får ikke handlere bundet to ganger; chipen du åpner rulles inn i synsfeltet; siste chip får margin ved full rulling (`::after`, `scroll-padding-inline`).
Målt i Chromium mot ekte CSS og hjelperne (390 px, rad 579 px bred): rullet til slutt 221/221 px, etter omtegning fortsatt 221; siste chip 41 px fra høyre skjermkant, hele chipen synlig; mørk og lys.
Tester: `tests/chipRullestilling.test.js` (8); 7 mutanter M154–M160 felt.
Ikke verifisert: på iPhone (ekte berøring, iOS-momentum, om dra-feltet rundt konkurrerer om gesten), og at dette er hele årsaken. Utsatt omtegning betyr at en endring i chip-teksten kan komme opptil ~0,7 s etter at du slipper.
Onboarding: ingen introduksjon; chips kan nås.

## 239. Chip-raden: uendret HTML røres aldri + diagnostikk (v1.218.661)
Skjermopptak 10:25 (iPhone, 12 s): raden rulles ut og står i ett bilde (<125 ms) på start igjen, gjentatt hvert sekund-tikk — en ny rad, ikke en animasjon. Hullet i v1.218.660: filterdelen ble fortsatt skrevet på nytt når HTML-en var UENDRET (bare lista under endret seg), og da erstattes raden midt i gesten. Nå én definisjon, `filterdelPlan`: lik HTML → 'urørt' (noder og handlere står, også under rulling); endret under rulling → 'utsett'; endret og rolig → 'skriv' (med rulleposisjon). Når en rad med scroll > 0 likevel erstattes, står det i loggen: «chip-rad tegnet på nytt ved scroll N px».
Målt i Chromium (390 px, ekte CSS, 200 ms-tikk med uendret HTML): én eneste skriving i hele løpet; scrollLeft 60 → 240 og holder 240 gjennom slipp og tikk. Tester: 10 i `tests/chipRullestilling.test.js`; mutanter M161–M168 felt (M166–M168 mot selve planen).
Ikke verifisert: ekte iPhone-berøring (Chromium-sveip rullet ikke native fordi `.rk-topp{touch-action:none}` — iOS rullet likevel i opptaket; scrollLeft ble derfor satt programmatisk med berøringshendelser). Opptaket kan stamme fra forrige versjon. Hopper raden fortsatt: se i loggen etter «chip-rad tegnet på nytt»; står den ikke der, er årsaken en annen (gest/dra-felt), og neste mistenkte er touch-action og dra-feltets pointer-handlere.
Onboarding: ingen introduksjon; chips kan nås.

## 240. Chippene forsvant, og «vis alt» huskes (v1.218.662)
Skjermbilde 11:15: pillen sa «Fokus · skjul igjen» (alt skal vises), men chip-raden og «ikke rekker» manglet. Årsaken var min egen v1.218.661: planen for omtegning sammenlignet bare HTML-teksten, ikke om det som stod i raden fortsatt var det vi skrev. Ble raden tømt eller byttet av en annen skriver mens teksten var lik, ble den aldri tegnet igjen. `filterdelPlan` krever nå også samme node (`filterNode`; tom rad regnes som egen tilstand) — ellers 'skriv'. Rulle-vernet er uendret for en urørt rad.
«Vis alt / skjul igjen» ble nullstilt ved hvert visningsskifte og leste aldri lagring. Nå huskes det per visning (`t.fokusAlt`, liste) mellom skifter og omstart; Fokus av/på i Innstillinger nullstiller det, som før.
Tester: +3 i `tests/chipRullestilling.test.js`, 7 i `tests/fokusAltHuskes.test.js`; mutanter M169–M176 felt (M170 overlevde først → test for «ingenting skrevet av oss»). Chromium: urørt rad beholder noden, tømt rad skrives igjen i neste tikk, «vis alt» overlevde visningsskifte og ble lagret.
Ikke verifisert: den eksakte tilstanden på iPhonen (jeg gjenskapte mekanismen, ikke skjermbildet); chip-fixturen i Chromium-målingen ga bare rammen, så selve chipsene ble ikke telt der — dekket av jsdom-testen. Gjelder «fokus/ikke fokus» Fokus av/på i Innstillinger, ikke «vis alt», skal den allerede huskes (`t.fokus`); si fra om den ikke gjør det.
Onboarding: friksjon (chips borte, valg glemt) rettet; ingen ny introduksjon.

## 241. Chip-raden settes tilbake når noe utenfra nullstiller den (v1.218.663)
Opptak 11:35 (v1.218.662): chippene er der, men raden rulles ut og står i neste bilde på start igjen — fortsatt, selv om omtegningen nå er rolig. Jeg fant ikke hvem som nullstiller (ingen andre skriver `#auto-fast`; kortet flyttes bare ved oppbygging), så to ting er lagt inn uavhengig av årsaken: (1) en scroll-vakt som ser et enkelt hopp fra mer enn 60 px til 0 uten finger på raden og setter den tilbake; (2) hver tegning setter en rad som står på start tilbake til husket posisjon. Begge loggfører: «chip-rad hoppet til start fra N px» / «stod på start; satt tilbake til N px». Brukerens egen rulling tilbake (finger på raden, eller små steg) respekteres.
Målt i Chromium: nullstilling utenfra → 200 px beholdt; ny rad på start → 200 px gjenopprettet; begge loggført. Tester: +4 i `tests/chipRullestilling.test.js`; mutanter M177–M184 felt.
Ikke verifisert: på iPhone. Står loggen med «hoppet til start», vet vi at det var en utenfra-nullstilling og hvor ofte; står den ikke, men raden hopper likevel, er det iOS selv (f.eks. maske/`touch-action`), og da må neste steg være å måle på enheten.
Onboarding: friksjon (utilgjengelig chip) rettet.

## 242. Rotårsaken til chip-radens hopping: raden ble tømt hvert sekund (v1.218.664)
Loggen 11:48 (v1.218.663) viste «chip-rad stod på start; satt tilbake til 228 / 280 / 192 / 192 px» — ett per sekund. Altså: noe nullstiller raden hvert tikk, og posisjonen den hadde varierte med hvor langt du hadde rullet. Årsaken: `_renderBody` tømte `#auto-fast` (`innerHTML = ''`) i starten av HVER tegning, og tavla skrev den igjen like etter. En rad som tømmes mister rulleposisjonen — all gjenoppretting kom for sent (og ga «hakking»: ett bilde på start, så tilbake). Tømmingen stammer fra v1.218.532 og forklarer hele rekka med «snapper tilbake».
Nå én definisjon, `tømFilterdel`: raden tømmes bare når tavla ikke tegner den i samme runde (åpen stoppliste, ingen stopp, ingen avganger). Ellers står raden og endres kun når teksten endres (og da med rulleposisjon). Vernene fra 1.218.660–663 står som sikkerhetsnett.
Tester: +2 i `tests/chipRullestilling.test.js` (inkl. at auto.js ikke lenger tømmer ubetinget); mutanter M185–M188 felt.
Ikke verifisert: på iPhone (men loggen peker nøyaktig på dette). Etter denne bør ingen «stod på start»-linjer lenger dukke opp i loggen under vanlig bruk.
Onboarding: friksjon (utilgjengelig chip, hakking) rettet.

## 243. Bil-modus: «Kunne ikke hente steder nå (ukjent)» (v1.218.665)
Skjermbilde 13:20, Shopping: «Kunne ikke hente steder nå (ukjent).» Årsak (fra koden; Overpass nås ikke herfra): `feilGrunn` ga «ukjent» for ugyldig JSON (Overpass svarer 200 med HTML når den er travel) og for reservekildens `Error('429')`; og ugyldig svar regnet ikke som forbigående, så den andre Overpass-serveren ble aldri prøvd — verst for Shopping, den tyngste spørringen. Overpass' `remark: runtime error` med tom liste ble lest som «ingen steder».
Nå: ugyldig svar → grunn «ugyldig svar fra serveren» og andre server prøves; `Error(status)` tolkes som status; `remark` om avbrutt spørring uten elementer er tidsavbrudd (ikke «ingenting her»); delvise svar med elementer brukes.
Tester: `tests/overpassUgyldigSvar.test.js` (7, fem røde mot gammel kode); mutanter M189–M193 felt (M194 er ekvivalent: `remark &&` endrer ikke utfallet).
Ikke verifisert: at dette er årsaken hos deg (sandkassen når ikke Overpass). Loggen på telefonen har «✗ bil-steder butikker: … / reserve: …» — send den hvis feilen består. Ikke undersøkt: hvorfor bil-modus sto på ved 13:20 med buss 311 på kartet.
Onboarding: friksjon (uforklarlig feil) rettet.

## 244. Chip-trykk føltes trege (v1.218.666)
«Bruken av chippene er treg / sluggish.» Årsak: min rulle-vakt (v1.218.660–662) regnet `touchstart`/`touchend` som rulling. Et trykk er touchstart → touchend → click; klikket endrer chip-teksten, men raden «ble nettopp rørt», så tegningen ble utsatt `RULL_RO_MS + 60` = 660 ms. Nå: rulletid settes bare av ekte scroll (også ved slipp når det rullet med fingeren nede), og et klikk er et uttrykkelig valg (`_valgt`, ett-skudd) som tegnes straks. Rulling er like rolig som før.
Målt i Chromium (trykk-forløp): chip endret seg 1 ms etter klikk (før: venter 660 ms). Tester: +5 i `tests/chipRullestilling.test.js`, én gammel test oppdatert bevisst; mutanter M195–M200 felt (M196 overlevde først → test for slipp-forlengelse).
Ikke verifisert: følelsen på iPhone.
Onboarding: friksjon (treg respons) rettet.

## 245. Anbefalt-kortet knakk med flyplasslinja (v1.218.667)
Skjermbilde 18:10 («mot Værnes»): linjemerket oppå klokkeslettet, destinasjonen borte, «gå om» skjøvet mot midten. Årsak: v1.218.658 ga hvert barn i `.at-midt` en eksplisitt rutenett-kolonne, men `.at-fly-av` (flyplasslinja «av ved … · 766 m fra flyplassen») og `.at-avvik` (!) fikk ingen — de ble auto-plassert og skjøv resten ut av rekkefølge. Jeg testet 658 uten flyplassvalget.
Nå en fangst: `.anb-kort .at-midt > *{grid-column:2}` FØR de spesifikke reglene (som da fortsatt vinner, bl.a. fra-linja over full bredde). Ukjente og framtidige barn kan ikke lenger sprenge kortet.
Målt i Chromium (390 px, lys/mørk, flyAv + avvik + langt navn): ingen overlapp mellom merke/tittel/«gå om»/klokke; skjermbilde sett. Avviksmerket (!) får egen rad under linjemerket. Tester: +2 i `tests/anbKortKompakt.test.js` (røde mot gammel CSS); mutanter M201–M203 felt (M203: fangsten etter de spesifikke reglene).
Ikke verifisert: på telefonen; kombinasjoner jeg ikke har tenkt på dekkes av fangsten, ikke av egne tester.
Onboarding: friksjon (ødelagt kort) rettet.

## 246. Chippene forsvinner «fra tid til annen» — diagnostikk, ikke fiks (v1.218.668)
Skjermbilde 18:13 (og 11:15): «Fokus · skjul igjen», «Andre alternativer» står, chip-raden mangler. Jeg mistenkte først at raden var lagt ut men ikke malt (iOS og `mask-image`), men målingen holder ikke: i Chromium er raden 48 css-px (≈ 114 px i skjermbildets skala), og gapet i skjermbildene er ≈ 78 px. Raden tar altså IKKE plass der den mangler — den er borte fra layouten, så `#auto-fast` er tom eller filterdelen er tom. Masken er derfor ikke endret (rullet tilbake før commit).
Hva som er gjort: diagnostikk som skiller årsakene. (1) Når reisekortet er på og filterdelen er tom, logges én linje ved endring: «chip-rad tom: retning=… transport=… steder=… tavle=…». (2) `chipsManglerIDom`: «chip-rad manglet i DOM; tegnes på nytt» hvis teksten har chips men DOM ikke.
Neste steg: se i loggen etter disse linjene rett etter at chippene har forsvunnet. «chip-rad tom» med tre falske → datafeil (hvorfor er alt tomt?); «manglet i DOM» → en annen skriver; ingen av dem → raden er i DOM og det er en annen skjul-/maleårsak.
Tester: +2 i `tests/chipRullestilling.test.js`; mutanter M205–M207 felt. Ikke verifisert: årsaken. Dette er en ærlig «vi vet ikke ennå».
Onboarding: ingen brukerflate (kun logg).

## 247. Retning og transport som to små ikoner ved stoppnavnet (v1.218.669)
Skjermbilde 22:49 (Fokus på): anbefalingen «R70 mot Støren» sto uten at du så hvilken retning som var valgt — chip-raden er foldet bort i Fokus. Bestilt: retning og transport som to små ikoner i feltene markert med rødt (navneraden, til høyre for «6 ▾»), overalt, retning som ikon + valgt retning i ord.
Nå: `#auto-ikoner` (i `#auto-topp`, foldes aldri — står i `FOKUS_ALDRI`) med **[⇄ mot Støren]** (blå når valgt) og **[⛭]** (blå når transportfilter eller steder er på). Trykk åpner samme panel som før, forankret under toppen (også i Fokus); «Steder ved stoppet» er nå en seksjon i transport-panelet. Chip-raden tegnes ikke lenger (`chips: []`), og dermed forsvinner sideskrolling, rullevern og «chippene forsvinner»-sporet for denne raden. Vernene i `filterRad.js` ligger igjen uten kall («ingenting kastes for å rydde»). Navnet krymper mot ikonene (`tilpassNavn`).
Målt i Chromium (390 px, lys/mørk, Fokus): navn på 8, 21 og 49 tegn uten overlapp, ingenting utenfor ramme; panelet åpner under toppen; trykkmål 36 px (flate 44). Navn på 63 tegn overløper fortsatt (kjent fra før, ikke endret). Tester: 10 i `tests/filterIkoner.test.js`, 3 gamle kildetester oppdatert bevisst; mutanter M208–M215 felt.
Ikke verifisert: på telefonen; at kortnavnet på retningen er kort nok for alle retninger (avkortes med …); om steder-i-transportpanelet er riktig hjem.
Onboarding: finner — ikonene står ved stoppnavnet med title/aria-label; forstår — retningen står i ord på pillen; verdi — anbefalingen sier hva den gjelder (også i Fokus). Ingen egen introduksjon.

## 248. Ikonene virket ikke og toppen overlappet kortet på iPhone (v1.218.670)
Skjermbilde 23:22: ca. 60 px tomrom øverst i kortet, «mot nordvest» tegnet oppå anbefalt-kortet, og trykk på retning/transport-ikonene åpnet ikke panelet.
Årsak (min feil i 1.218.669): jeg gjorde `#auto-topp` `position:relative` for å forankre panelet. Den eldre regelen `#v-auto #auto-topp{position:sticky;top:env(safe-area-inset-top)}` ga da toppen `top` ≈ 59 px på iPhone, og hele toppen ble skjøvet ned over kortet, ut av sin egen boks, så trykkene traff noe annet. Chromium har 0 px sikker sone, derfor så jeg det ikke i målingen.
Nå: `top:auto` på den relative toppen. Test binder regelen. Mutant M216 felt.
Ikke verifisert: på telefonen (sikker sone kan ikke etterlignes i Chromium); at trykkfeilen skyldtes forskyvningen alene. Hvis ikonene fortsatt ikke svarer, tar jeg logglinjer for bindingen.
Onboarding: finner/forstår/verdi uendret fra §247; ingen ny brukerflate.

## 249. Retning- og transport-ikonene åpner panelet og det blir stående (v1.218.671)
Meldt: «Retning og transport chippene virker ikke» (etter at toppen lå riktig i 670).
Årsak (min feil fra 669): et klikk-lytter på hele dokumentet lukker filterpanelet ved trykk «utenfor» `.rk-filterrad`. Ikonene står i `.fi-rad`, så trykket åpnet panelet og lukket det i samme trykk. Min fikstur uten denne lytteren talte klikk, ikke at panelet ble stående.
Nå: `FILTER_INNE` (`.rk-filterrad, .fi-rad, .rk-panel`) og `innenforFilter` i `filterRad.js`; auto.js bruker dem. Trykk i ikonene eller i panelet lukker ikke; trykk utenfor, × og Esc lukker som før. Tester: `tests/filterIkonerLukking.test.js` (rød mot gammel kode); mutanter M217–M219 felt.
Ikke verifisert: i den ekte appen på telefon (Chromium kunne ikke lage en ekte tavle uten api.entur.io).
Onboarding: finner/forstår/verdi som §247; ingen ny brukerflate.

## 250. Knappene øverst på én rad, firkantede (v1.218.672)
Skjermbilde 11:19: Fokus-pillen, retning og transport tok to rader. Bestilt: knapper, ikke piller, for å spare plass (valgt: én rad, små firkantede knapper).
Nå: retning (⇄ + ord, avkortet ved 5,5 rem), transport (⛭) og Fokus står på samme rad, 32 px høye, 8 px hjørner. Fokus heter «Fokus» (alt skjult) / «Alt» (alt vist); hele ordlyden («Fokusvisning · skjul igjen») ligger i aria-label og title. Etiketten «beste stopp herfra» er mindre og brytes på to linjer ved siden av.
Målt i Chromium (390 px, mørk): toppen 126 → 97 px (ca. 29 px spart), alle knapper på samme topp-posisjon, ingen overlapp for navn på 8 og 49 tegn. Mutanter M220–M223 felt (M221 overlevde først: aria-label/title manglet test, nå lagt til).
Ikke verifisert: på telefon (sikker sone, ekte bredde); lys modus målt ikke på nytt; panelet åpen på ny rad. Merk: `tests/nesteReise.test.js` («EKTE destRanking») feiler også uten mine endringer (klokke/tidsbøtte) — årsak: julaften regnes som helg; testen låst til en fast onsdag (rettet her).
Onboarding: finner — knappene står der de gjorde; forstår — «Alt»/«Fokus» + title; verdi — mer plass til avgangene. Ingen introduksjon.

## 251. Fokus-knappen som symbol (v1.218.673)
Bestilt: symbol i stedet for tekst. ◐ = Fokus (samme symbol som i menyen), ☰ = alt vises. Knappen er 32×32; ordlyden («Fokusvisning · vis alt / skjul igjen») ligger i aria-label og title. Retningsordet får plass til 6,5 rem. Målt i Chromium 390 px, lys og mørk: knappen 32 px bred, samme topp som de andre, ingen overlapp. Mutanter M224–M228 felt.
Hjelpemodus (symbol + kort tekst) er IKKE bygd; vurdert i `docs/plangrunnlag.md` med status «vurderes».
Ikke verifisert: på telefon; om ◐/☰ leses riktig uten tekst (nye brukere kan gjette).
Onboarding: finner — samme plass; forstår — title/aria-label, men symbolet alene er en gjetning, noe hjelpemodus-vurderingen skal svare på; verdi — mer plass. Ingen introduksjon.

## 252. Kartkreditering som ⓘ (v1.218.674)
Skjermbilde 16:34: «© OSM · © OpenMapTiles · © Stadia Maps, © OpenRailwayMap (CC-BY-SA)» lå som en bred strek nederst på kartet. Bestilt: mindre påtrengende.
Nå: lukket er det bare et lite ⓘ (20 px synlig, trykkflate 40 px) i kartets nedre hjørne; trykk åpner hele linja med de samme lenkene, nytt trykk utenfor en lenke lukker, og den lukker seg selv etter 8 s. Innholdet er Leaflets eget, så lag som legger til kreditt (turruter, spor) kommer med. Gjelder alle kart (`createMap`). Kreditteringen er ett trykk unna, ikke fjernet.
Målt i Chromium (lys/mørk): lukket 20×20 px, åpen 332×13 px. Mutanter M229–M234 felt (M232/M233 avslørte først manglende test av dobbel binding; lagt til).
Ikke verifisert: juridisk vurdering (jeg er ingen jurist; praksis følger Google/Apple/MapLibre-kompakt kreditering — sjekk vilkårene for Stadia-nøkkel og OSM selv); telefon; plassering mot fullskjerm-knappen på ekte skjerm.
Onboarding: finner — ⓘ er standard kartsymbol; forstår — åpner med tekst; verdi — mer kart synlig. Ingen introduksjon.

## 253. Transport-panelet sier hvorfor det ikke er noe å velge (v1.218.675)
Spørsmål (skjerm 21:31): «Hvorfor er det ingen transportmidler i menyen?» Ved Grobråtenveien syd viste panelet «Transport og steder» bare steder. Årsak: transportdelen vises bare når det er noe å velge (to ulike midler eller to ulike linjer, `kartModi`/`kartLinjer`); her går trolig bare linje 280. Oppførselen var riktig, men stillheten leses som feil.
Nå: en stille linje øverst i panelet: «Bare linje 280 (buss) går herfra — ingenting å filtrere.» (`transportIngenValgTekst`); uten bein: «Linjene herfra kan ikke tegnes nå.» Piller som før når det finnes valg.
Tester: `tests/transportIngenValg.test.js`; mutanter M235–M239: M236 er (nesten) ekvivalent (≥2 midler gir i praksis ≥2 linjer), M238 avslørte manglende test for én retning (lagt til).
Ikke verifisert: at 280 er eneste linje ved stoppet (ingen api.entur.io herfra); formuleringen på telefon; ikke sett i Chromium med ekte tavle.
Onboarding: forstår — tomt panel forklares; ingen introduksjon.

## 254. Retningspanelet lukkes etter valg, med rolig bekreftelse (v1.218.676)
Spørsmål (skjerm 21:45): er det godt at menyen lukkes etter valg, og bør det gis feedback? Svar: ja for enkeltvalg (retning — panelet dekket lista du ville se), nei for flervalg (transport, steder).
Nå: trykk på en retning → valgt pille lyser 220 ms → panelet lukkes → retningsknappen pulserer rolig i 600 ms (kantring, ingen layoutendring; stille ved redusert bevegelse). Teksten på knappen («⇄ jobbover») oppdateres som før. «Nullstill» lukker også. «Hjemover» uten hjemstopp (dialog) og «husk valget» (av/på) lukker ikke. Ingen toast.
Én definisjon: `lukkerEtterValg`, `FILTER_LUKK_MS`, `FILTER_PULS_MS` i `filterRad.js`.
Tester: `tests/retningLukkerPanel.test.js` (kildetester — selve tidsforløpet i auto.js er ikke kjørt som atferdstest); mutanter M240–M245: M243 og M245 overlevde først, strammet inn (M243b/M245b felt). Chromium: pulsanimasjonen kjører (0,6 s, ring 0→8 px).
Ikke verifisert: på telefon; hele flyten (trykk → lukk → puls) i den ekte appen, siden tavla trenger api.entur.io.
Onboarding: forstår — valget bekreftes ved ikonet; verdi — lista synlig rett etter valget. Ingen introduksjon.

## 255. Vekkelinja: «Du rekker ikke … lenger» fjernet (v1.218.677)
Skjerm 22:50: gul ramme «Du rekker ikke linje 76 kl. 22:55 lenger · ny anbefaling: linje 3 kl. 23:18». Eieren: «slike meldinger er støy». Valgt: behold bare innstilt og plattform.
Nå: når tiden går og en avgang ikke kan rekkes, skifter anbefalingskortet stille til neste; ingen ramme. Fortsatt varslet: avgangen er innstilt, plattformen er endret (faktiske hendelser du ellers ikke ser).
Tester: 3 i `tests/fokusVekk.test.js` (rød mot gammel kode); mutanter M246–M248 felt.
Risiko: når ALLE avganger er ute, står det ikke lenger en linje om det i vekkelinja; tomtilstanden ligger i kortet/tavla (ikke sett på telefon).
Ikke verifisert: ekte flyt på telefon (api.entur.io). Andre meldinger er ikke vurdert; si fra om flere er støy.
Onboarding: Ro — færre ting som krever oppmerksomhet; ingen introduksjon.

## 256. «✦ ved <mål>»: opplevelser ved destinasjonen, easter egg (v1.218.678)
Bestilt: en liten knapp på reisekortet som tar brukeren til aktuelle opplevelser på destinasjonen, i stedet for å blande Utflukt inn i tavla.
Nå: på avgangsdetaljene (under «går du av et annet sted?») står én liten knapp «✦ ved Kolsås» (mål = valgt «går av ved», ellers siste stopp). Trykk henter, aldri av seg selv, opplevelsene fra samme kilde som Utflukt (`hentOpplevelser`: turruter, Miljødir, Wikidata), og viser inntil fem, nærmeste først («turrute · ca. 400 m»). Tomt («Fant ingen opplevelser i nærheten av …»), feil («Kunne ikke hente … prøv igjen») og delvis svar («Ikke alle kilder svarte; lista kan være ufullstendig») er tre ulike setninger. Nederst «Flere muligheter i Utflukt →». Nytt trykk lukker. Ingen dom.
Pull-måling: trykk og Utflukt-videreføring logges (`logEvent('kart', {handling: 'opplevelser-ved-mål' | 'opplevelser-utflukt'})`, uten posisjon, bare med samtykke).
Én definisjon: `src/opplevelserVedMål.js` (`målStopp`, `opplevelserForPanel`, `OPP_TEKST`), gjenbruker `hvaTekst`/`avstandTekst`.
Tester: 7 + 6 (jsdom med injisert henting); mutanter M249–M256 (M254, M256 først ikke fanget, lagt til test).
Chromium: knapp 32 px, panel mørk/lys; ikke sett med ekte data.
Ikke verifisert: dekning av kildene (bygd, småby) og svartider — sandkassen når ikke Wikidata/Miljødir/Kartverket; selve flyten på en ekte avgang og på telefon; Underveis har ikke knappen ennå.
Onboarding: finner — ✦ ved ankomsten (bevisst lite diskret); forstår — navnet på stedet står på knappen; verdi — opplevelser ved målet med ett trykk. Ingen introduksjon (easter egg).

## 257. «Hvor går du av?» uten stopp, og easter egget uteble (v1.218.679)
Meldt (skjerm 00:03, Mortensrud, T-bane 3): «vet ikke hvor den går videre» og ingen stopp på «hvor går du av?»; «✦ ved <mål>» (v1.218.678) dukket aldri opp. Begge leser samme liste, `stopsAhead`, og den var tom.
Funn (reprodusert i fikstur, ikke bekreftet på telefonen): `stopsAhead` fant avgangsstedet bare via plattform-id, stoppested-id eller navn. Treffer ingen (skjermen sier «Mortensrud», kallet heter f.eks. «Mortensrud T-bane» med en annen id), blir alt regnet som «før deg», og listen blir tom.
Nå: som siste utvei (ingen av de tre treffer) er avgangsstedet stoppet med samme planlagte avgangstid som avgangen du valgte. Ellers som før.
Logg: en tom liste skriver nå «hvor går du av: ingen stopp. kall i turen N, fra …, plattform-id …, avgangstid …» (én gang per avgang), så hvis årsaken er en annen, ser vi den i loggen.
Tester: `tests/stoppVelgerTidsanker.test.js` (repro rød mot gammel kode); mutanter M257–M260 (M259 først ikke fanget → fikstur strammet).
Ikke verifisert: at dette er den faktiske årsaken for Mortensrud (ingen api.entur.io her); hvis listen fortsatt er tom, send loggen. Easter egget hviler på samme liste og bør nå dukke opp.
Onboarding: forstår — «hvor går du av?» fungerer igjen; ingen ny brukerflate.

## 258. «Hvor går du av?» tom etter live-lasting — ider ble kastet (v1.218.680)
679 (tidsanker) hjalp ikke: samme to feil. Årsaken lå i tilstanden etter at avgangsdetaljene har lastet live-data: `selected.js` ERSTATTET turens stoppliste med live-kall (`fetchJourneyMeta`) som bare har navn, koordinater og tid, uten plattform-id og stoppested-id. Da kunne `stopsAhead` ikke matche på id, navn/tid kunne bomme (brettet «Mortensrud T-bane», live «Mortensrud», tid 18 vs. 19), listen ble tom, og «✦ ved mål» fikk intet mål fordi stoppene mistet ider.
Nå: (1) live-kall flettes inn i de eksisterende (`flettLiveKall`): ider beholdes, tider/realtime tas fra live; (2) siste anker i `stopsAhead`: kallet nærmest avgangsstedets koordinater innen 400 m; (3) «✦ ved mål» krever koordinat, ikke id (nøkkel = id eller koordinater); (4) tom liste logger nå ider i kall, om posisjon fantes og første stopp.
Tester: `tests/stoppVelgerLive.test.js` (repro av id-løs tilstand + flett + posisjonsanker), mutanter M261–M268 alle felt. Én gammel test («uten id finnes ikke målet») endret bevisst.
Ikke verifisert: på telefon med ekte Entur-data. Dette er funnet ved lesing av koden og gjenskapt i fikstur, men det forrige forsøket (679) var også en slik hypotese. Hvis feilen står igjen, send logglinjen «hvor går du av: ingen stopp …».
Onboarding: ingen ny brukerflate.

## 259. Opplevelsene ved målet åpner et detaljark (v1.218.681)
Ønsket (skjerm 11:24, «✦ ved Marienborg stasjon»): hver opplevelse som lenke til en modal som bare viser den opplevelsen.
Nå: hver rad i ✦-panelet er en knapp (understreket navn, › til høyre). Trykk åpner Utflukts eget detaljark (`byggOpplevelseArk`, gjenbrukt): navn, type og «ca. N m» fra stoppet, kilde, kartlenke og, først når arket åpnes, kreditert bilde og Wikipedia-ingress hvis stedet har det (ellers «Vi har ikke mer tekst om stedet»). Tilbake-knapp eller Esc lukker; panelet står åpent.
Ingen gangtid, åpningstid eller oppholdstid påstås (ukjent, ikke «stengt»). `arkDataFor` i `src/opplevelserVedMål.js` er den ene oversettelsen fra opplevelse til arkform.
Tester: `tests/opplevelserVedMaalArk.test.js`, `tests/opplevelserVedMaalArkKlikk.test.js`; mutanter M269–M274 (M273 og M274 er ekvivalente: kartlenke uten koordinat er alt null, og arket er `position:fixed`, så forelder spiller ingen rolle).
Sett i Chromium 390 px (mørk; rader og ark i en fikstur med ekte CSS, ikke i hele appen). Ikke verifisert: ekte bilder/ingress (Wikipedia/Commons nås ikke herfra) og kartlenkene.
Onboarding: finner — › og understrek sier at radene kan trykkes; forstår — arket har tittel og tilbakeknapp; verdi — mer om stedet uten å forlate avgangen.

## 260. Opplevelsesarket som underkort inne i bunnkortet (v1.218.682)
Meldt (skjerm 11:58): arket (681) lå over hele skjermen, kuttet avgangshodet og lot Fokus-pillen dekke «Kilde». Ønsket: et nytt bunnkort som kan trekkes opp og ned INNENFOR det originale.
Nå: i kortformen åpner trykk på en opplevelse et underkort inni avgangskortet, med eget håndtak. Hviler på ca. 60 % av kortet; dra opp (fyller det originale kortet, aldri utenfor), ned (viser avgangen bak); dras det godt under minimum, eller ‹/Esc/piltast ned, lukkes det og ✦-listen står. Det følger det originale kortet. Fokus-pillen skjules mens det er åpent. Byttes avgangen, lukkes det. Utenfor kortformen: som 681.
Kode: `src/ui/underkort.js` (ren høyderegning + liten DOM), bruk i `src/views/selected.js`, CSS `.rk-under*` i settings.css.
Tester: `tests/underkort.test.js`, utvidet `tests/opplevelserVedMaalArkKlikk.test.js`; mutanter M275–M281 (M279 først ikke fanget → test for at avgangsbytte lukker).
Sett i Chromium 390 px, lys/mørk, tre høyder, i en fikstur med ekte CSS (ikke i hele appen). Ikke verifisert: fingerfølelsen på telefon, ekte bilder. Kjent: arkets egen Esc-lytter blir liggende etter lukking via dra (ufarlig, idempotent).
Onboarding: finner — som før (rad › i ✦-listen); forstår — eget håndtak viser at kortet kan dras; verdi — avgangen forblir synlig bak.

## 261. Spisesteder med Mattilsynets smilefjes og dato (v1.218.683)
Ønsket: spisestedene presenteres med smilefjes etter Mattilsynets vurdering, med dato. Valgt (spørsmål): fargede sirkler som skiltene, og alltid dato med «eldre enn 2 år» etter to år.
Nå: i ✦-listen står sirkelen (grønn glad, gul strek, rød sur) foran navnet, og linja under sier «spisested · ca. 600 m · tilsyn 12.03.2025» (+ «· eldre enn 2 år» når det er > 2 år). Samme sirkel og dato øverst i opplevelseskortet. Spisested uten tilsyn: grå sirkel med ? og «ikke tilsyn funnet», aldri et glad ansikt.
Data: Mattilsynets siste tilsyn per spisested, alt i appen (`public/data/smilefjes`, `hentSmilefjes`), ingen nye nettkall. `src/smilefjesVisning.js` er den ene definisjonen av farge, dato og alder.
Tester: `tests/smilefjesVisning.test.js`, utvidet `tests/opplevelserVedMaalArkKlikk.test.js`; mutanter M282–M289 (M287 viste seg ekvivalent: sammenslåingen tok alt med tilsynet, min duplikatlinje fjernet).
Sett: sirklene i Chromium. Ikke verifisert: at karakterskalaen (0–1 glad, 2 strek, 3 sur) stemmer med Mattilsynets ekte data (docs/smilefjes.md: hypotese), og hele kortet med spisested på telefon.
Onboarding: finner — sirkelen er gjenkjennbar fra skiltene; forstår — datoen sier hvor ferskt; verdi — velge spisested uten å søke.

## 262. Opplevelser på reiser med etapper, og ikon per opplevelse på kartet (v1.218.684)
Meldt (skjerm 12:13, 70 → F6 → T3 Hommelvik → Mortensrud): ✦-knappen manglet på reiser med etapper. Årsak (funnet ved lesing, gjenskapt i test): avgangen bærer første etapps stopp, men målet («Mortensrud») ligger på siste etappe; knappen krever et mål i listen og fikk ikke ett. Nå brukes reisens sluttmål (navn og koordinater fra reisesøket) når det ikke finnes i listen.
Ønsket: opplevelsene på kartet med hvert sitt ikon. Nå: når ✦-listen er åpen og svaret er kommet, tegnes ett ikon per sted med koordinat: kopp = spisested (ring i smilefjesfarge), blad = natur/friluft/bading/park, søyler = kulturminne/severdighet, sti = turrute, stjerne = annet. Kartet rammes én gang per åpning rundt målstoppet og stedene. Trykk på ikonet åpner samme underkort som raden; valgt ikon er større. Lukkes listen eller byttes avgang, fjernes ikonene.
Ikke gjort (ikke bedt om): ✦ ved hvert bytte på reisen; kun sluttmålet.
Tester: `tests/opplevelserKartOgEtapper.test.js` (repro rød før endringen; ekte Leaflet-kart i jsdom), mutanter M290–M297 alle fanget.
Sett i Chromium: ikonene (lys og mørk; første utgave var uleselig i mørk og ble rettet). Ikke verifisert: reisen i ekte data, og ikonenes lesbarhet ved lav zoom på telefon.
Onboarding: finner — ikonene dukker opp av seg selv når ✦ er åpnet; forstår — type på ikonet, tittel ved trykk; verdi — se hvor stedene ligger i forhold til mål.

## 263. ✦ ved hvert bytte på reisen (v1.218.685)
Ønsket: ✦ ved hvert bytte, ikke bare sluttmålet. Nå: rett under hver bytte-rad i reiseplanen («Bytte på Hell · 7 min · … — god tid») står «✦ ved Hell». «Bli sittende» er ikke et bytte og får ingen. Trykk åpner samme liste (type, avstand, smilefjes + dato), samme detaljark som underkort og samme ikoner på kartet, innrammet rundt bytte-stoppet. Bare ett ✦-panel er åpent om gangen: trykker du ved et annet bytte eller ved målet, flyttes det. Ingenting hentes før trykk; stopp uten koordinater får ingen knapp. Ingen dom om hva du rekker (ventetiden står i raden over).
Kode: `etterBytte`-krok i `src/ui/reiselop.js` (uten opsjon uendret HTML), `_oppBytteHtml`/`_oppPanelHtml` og et lite målregister i `src/views/selected.js`.
Tester: `tests/opplevelserVedBytte.test.js`; mutanter M298–M304 (M302 viste at innrammingen manglet test, lagt til).
Sett: bytte-rad med knapp og åpent panel i Chromium 390 px (mørk; fikstur med ekte CSS). Ikke verifisert: ekte reisedata og opplevelsesdata.
Onboarding: finner — knappen står der byttet står; forstår — «✦ ved <stopp>» navngir stedet; verdi — se hva som finnes mens du venter.

## 264. ✦ ved avgangsstedet i Reisekort/Auto-tavla (v1.218.686)
Spørsmål (skjerm 14:06): hvordan legge opplevelseslinken også ved avgangsstedet uten å rote til grensesnittet? Valgt av deg: en liten ✦ ved stoppnavnet, og listen i et underkort.
Nå: en ✦ rett etter «6 ▾» i «Beste stopp herfra» (ingen ny rad, ingen tekst; aria-label/tittel «Opplevelser ved <stopp>»; bare i kortformen og bare når stoppet har koordinater). Trykk åpner et underkort i bunnkortet: «Ved Hommelvik stasjon», inntil fem steder (type, avstand, smilefjes + dato), ikoner på kartet. Trykk på et sted åpner stedet i samme underkort med ‹ tilbake til listen. ✦ igjen, dra ned eller Esc lukker alt. Byttes stopp eller slås kortet av, lukkes det. Ingenting hentes før trykk.
Kode: `src/ui/opplevelserUnderkort.js` (liste → sted → tilbake), delt kartlag `src/ui/opplevelserKart.js` (avgangsdetaljene bruker det nå også: én definisjon), ✦ i `stopHeadHtml` (egen knapp ved siden av toggle-knappen, ikke inni den), delegert klikk i `auto.js`.
Tester: `tests/opplevelserAvgangssted.test.js`; mutanter M305–M312 alle fanget (M312, lukking ved stoppbytte, dekkes bare av kildesjekk: selve tegnestien er for tung å kjøre i test).
Sett: hodet i Chromium 390 px (✦ etter «6 ▾», lys/mørk). Ikke verifisert: åpent underkort på selve Reisekort-skjermen, ekte data, fingerfølelsen.
Onboarding: finner — ✦ står ved stoppnavnet og er kjent fra avgangsdetaljene; forstår — tittel «Opplevelser ved …»; verdi — se hva som er ved stoppet før du går.

## 265. Gnisten er tegnet, ikke et tegn (v1.218.687)
Meldt (skjerm 14:27): ✦ ved «ved Ler stasjon» ser ut som et pluss. Årsak: tekst-tegn, ~10 px med tynne armer i monospace.
Nå: `src/ui/gnist.js` tegner en firetakket gnist som SVG (18 px i «ved <stopp>»-knappene på avgangsdetaljer og bytter, 20 px ved stoppnavnet i Reisekort), `currentColor`, aria-hidden; hjelpeteksten «Opplevelser ved …» er uendret.
Tester: `tests/gnist.test.js`; M313–M316 fanget; M317 (standardstørrelsen) overlever fordi alle kall oppgir størrelse: ekvivalent. Målt i Chromium 390 px lys/mørk: 18×18 og 20×20 px, sett tydelig som gnist.
Ikke verifisert: utseendet på selve telefonen.
Onboarding: finner — tydeligere merke ved stoppet; forstår — uendret tekst; verdi — uendret.

## 266. Uendelig skroll i opplevelser-underkortet (v1.218.688)
Ønske: la opplevelser-modalen ha uendelig skroll. Valgt av deg: flere av de som allerede er hentet (ingen ny henting), bare i underkortet.
Nå: underkortet åpner med 5 steder (nærmeste først); når du skroller nær bunnen legges 5 nye til nedenfor, til alt er vist. Da står én rolig linje: «Det var alt vi fant, lengst ut ca. N m.» (ikke påstått at det ikke finnes mer), og «Flere muligheter i Utflukt →». Bare de nye radene settes inn, så det som står der ikke flytter seg. Kartikonene følger lista (kartet rammes bare første gang). Åpne et sted og gå tilbake beholder lengden. ≤5 resultater: som før. Panelene på avgangsdetaljer/bytte er uendret (5 + Utflukt).
Kode: `opplevelserUnderkort.js` (vist, `lastMer`, IntersectionObserver, scroll-reserve), `SIDE`/`leggTilSide`/`OPP_TEKST.slutt` i `opplevelserVedMål.js`.
Tester: `tests/opplevelserUendeligSkroll.test.js`; mutanter M318–M326: sju fanget direkte; M321/M326 overlevde først → tester skjerpet og fanget; M323 (nullstille `vist` ved «prøv igjen») er ekvivalent: knappen finnes bare i feiltilstand, der `vist` alltid er første side.
Ikke verifisert: ekte skroll i telefon/Safari (IntersectionObserver er prøvd mot en forfalsket klasse; scroll-reserve i jsdom), ekte data.
Onboarding: finner — skroll er det brukeren allerede gjør; forstår — sluttlinja sier når det er slutt; verdi — flere steder uten ekstra trykk.

## 267. «Vis flere» i panelet ved stoppet (v1.218.689)
Spørsmål (skjerm 15:06): hvordan hente flere resultater i panelet «✦ ved <stopp>» på avgangsdetaljene? Før: bare 5 og «Flere muligheter i Utflukt». Valgt av deg: en «Vis flere»-knapp.
Nå: under de 5 radene står «Vis 5 flere» (siste runde «Vis N flere»); lista vokser på stedet av det som alt er hentet, kartikonene følger, og når alt er vist står «Det var alt vi fant, lengst ut ca. N m.» og Utflukt-knappen. ≤5 resultater: som før. Ny åpning starter på 5. Ingen skroll-utløser i panelet (siden skroller selv).
Kode: `_opp.vist`, `data-opp-flere` i `selected.js`; `OPP_TEKST.flere`.
Tester: `tests/opplevelserVisFlere.test.js`; mutanter M327–M333 alle fanget (M331 først ikke: test lagt til som åpner rad 8).
Ikke verifisert: på telefon, ekte data.
Onboarding: finner — knappen står der lista slutter; forstår — «Vis 5 flere»; verdi — flere steder uten å forlate skjermen.

## 268. Underkortet ugjennomsiktig og radtekst som ikke overlapper (v1.218.690)
Meldt (skjerm 15:14/15:15): (1) opplevelseskortet ble gjennomsiktig når det ble dratt høyt opp — tavlas innhold lå over; (2) i «Andre alternativer» rant «13 min senere · 7 min kortere å gå» inn i klokkeslettet.
Årsak: (1) underkortet hadde z-index 6 inni arket, innholdet har høyere; (2) `.at-mer{white-space:nowrap}` tvang kolonnen bredere enn tilgjengelig plass.
Nå: underkortet har z-index 2000 og eget stablingsrom (dekker alt i arket); `.at-mer` bryter linja («13 min senere · 7 min / kortere å gå»). Målt i Chromium 390 px med appens CSS: høyre kant 264 px, klokkeslett fra 273 px, ingen overlapp (før: teksten gikk inn i klokka, som på skjermbildet).
Tester: `tests/opplevelserKortOgRadCss.test.js` (kildetest på reglene; selve målingen er gjort manuelt), M334–M335 fanget.
Ikke verifisert: underkortet dratt helt opp på telefonen (z-index er logisk utledet og målt kun for raden).
Onboarding: ingen ny brukerflate (rettelse).

## 269. Toppen i Reisekort ryddet (v1.218.691)
Spørsmål (skjerm 16:32): hva er en god UI-refaktorering av toppdelen innenfor samme område? Du godkjente forslaget.
Gjort: (1) ⇄ retning, ⚙ transport og ⋮ mer er nå ÉN sammenhengende segmentert kontroll (delt ramme, bare ytterkantene runde, alle 32 px) i stedet for tre spredte knapper; (2) «6 ▾» og ✦ er rammede chips i samme høyde, så de leses som knapper og ikke dekor; (3) faktalinja har en tegnet pil som peker mot stoppet (kompassgrader fra deg, 0 = nord som kartet) foran «9 min å gå · mot øst» — bare når retningsteksten står (ikke i fart/om bord, ikke uten posisjon).
Ikke gjort (avvik fra godkjent plan, sagt høyt): chipsene ligger fortsatt på navneraden, ikke på faktalinja, og gangtiden ble ikke flyttet fra anbefalingskortet; det ville betydd å bryte opp `stopHeadHtml`-strukturen som 14 testfiler og Fokus-flyten (`fokus.js`, `tilpassNavn`) hviler på. Høyden er derfor omtrent uendret (ikke de ~90 px lavere jeg anslo). Si fra om du vil ha den delen som egen runde.
Kode: `src/ui/retningPil.js`, `stopHeadHtml` (pilGrader), CSS i `settings.css`.
Tester: `tests/toppRyddet.test.js`, pil-tester i `tests/stoppFakta.test.js`; mutanter M336–M342 fanget. Sett i Chromium 390 px lys/mørk, to navnelengder, med appens CSS og ekte `stopHeadHtml`: ingen overlapp, pila peker østover for «mot øst».
Ikke verifisert: på telefonen, i selve Reisekort-skjermen med ekte data.
Onboarding: finner — knappene står samlet; forstår — pila viser retningen romlig; verdi — raskere å se hvor stoppet ligger.

## 270. Toppen i Reisekort, skisse A (v1.218.692)
Du valgte skisse A. Nå: navnet står alene på sin linje (full bredde, lange navn trunkeres ikke for chipsenes skyld); under står faktalinja (pil + «600 m · mot øst») til venstre og «6 ▾» og ✦ som like rammede chips til høyre. «6 ▾» er en egen knapp som åpner/lukker stopplista som før (navnet er fortsatt en toggle). Gangtiden blir i anbefalingskortet.
KORREKSJON av tallene jeg ga: toppen er ca. 160 px høy, ikke 380 (jeg målte i skjermbildepiksler). A sparer bare ca. 15 px; gevinsten er ro og tydelighet. I fixturen i Chromium: navnet på egen linje, chips høyrejustert på faktalinja, lys og mørk, kort og langt navn.
Kode: `stopHeadHtml` (chips i `.auto-stop-under`, `data-stop-toggle`), handler binder begge toggles, CSS `.auto-chips`.
Tester: `tests/toppSkisseA.test.js`, `nearbyFold` oppdatert (chip er søsken til navneknappen); mutanter M343–M348 (M343, M345, M346 fanget direkte; M344, M347, M348 overlevde først → testet og fanget).
Ikke verifisert: på telefonen, i selve Reisekort-skjermen med ekte data (fixturen hadde ikke kortets sidemarginer).
Onboarding: finner — chipsene står samlet; forstår — som før; verdi — navnet leses i sin helhet.

## 271. Kategori-ikon foran hver opplevelse (v1.218.693)
Ønske (skjerm 18:58): oppføringene må innledes med et ikon som symbol for kategorien.
Nå: hver rad har et 20 px ikon i en lys sirkel foran teksten — sti (turruter), kopp (spisesteder), bygning (kultur/severdighet: kirker, museer), blad (natur, strandsoner, kvalitetsområder, friluftsliv), stjerne (annet). Samme ikon som kartmarkøren (`ikonFor`). Gjelder underkortet i Reisekort og panelet «ved <stopp>» på avgangsdetaljer/bytter; detaljarket er uendret. Ikonet er dekor (aria-hidden): kategorien står fortsatt i teksten.
Kode: `src/ui/opplevelserRad.js` (én delt radbygger; de to kopiene i selected.js og underkortet er borte), `ikonHtml` i `ikoner.js`, CSS `.sv-opp-ikon`.
Tester: `tests/opplevelserKategoriIkon.test.js`; mutanter M349–M354 alle fanget. Sett i Chromium 390 px lys/mørk med fem kategorier (ikon 20 px, ingen overlapp, lange navn bryter).
Ikke verifisert: på telefonen, ekte data. «Stjerne» for «annet» kan leses som favoritt; si fra om du vil ha et nøytralt ikon.
Onboarding: finner — ikonene er de samme som på kartet; forstår — kategori sett før tekst; verdi — raskere skanning av lista.

## 272. Nøytralt ikon i stedet for stjerne (v1.218.694)
Ønske: bytt stjerne-ikonet til et nøytralt ikon. Steder uten kjent kategori får nå en kartnål («et sted») i lista og på kartet, ikke stjerne (som kunne leses som favoritt). De andre kategoriene er uendret. Kode: `ikonFor` i `src/opplevelserVedMål.js`. Tester oppdatert + ny; mutant (tilbake til stjerne) fanget. Ikke verifisert: på telefonen.
Onboarding: ingen ny brukerflate (ett symbol byttet; samme betydning «sted»).

## 273. Kartet i Fokus viser bare det anbefalte (v1.218.695)
Rapportert med to skjermbilder: i Fokus sto kartet som i vanlig visning, og pekte på Mortensrud (10 min) mens kortet sa «74 fra Øgården, 15 min å gå». Nå (Reisekort, med anbefaling): kartet viser deg, stoppet anbefalingen går fra, gangruta og den anbefalte avgangens linje; andre stopp og linjer er borte, og kart og kort sier det samme. «Vis alt» gir hele kartet. Uten anbefaling / om bord / bil: uendret. Kode: `src/ui/fokusKart.js`, `src/views/auto.js` (`_fkAkt`, `_andre`). Testene ble skrevet etter koden (ikke rødt først); M356–M361 fanget. **Ikke verifisert:** på telefon, jsdom/Chromium-kart med Leaflet (bare kildebinding og rene funksjoner testet), ekte Entur-data; innramming rundt deg + anbefalt stopp følger den eksisterende rammen.
Onboarding: ingen ny brukerflate — kartet følger bare Fokus-valget brukeren alt har gjort.

## 274. Kartet i Fokus: bare det kortet sier (v1.218.696)
Rapportert: «Kartet i fokus må bare vise det som er relevant iht kortet». Funnet (hypotese, uten nytt skjermbilde): v695 sorterte linjene på avgangsminutt, men linjene tegnes fra ankerstoppet; går kortet fra et annet stopp (Øgården) fant filteret ingen og falt tilbake til alle — Mortensruds linjer sto igjen. Nå: ingen tilbakefall; går kortet fra et annet stopp tegnes ingen linjer (kartet sier ikke mer enn kortet), og rammen er deg + kortets stopp. Mutanter M362–M365 fanget. **Ikke verifisert:** telefon, Leaflet-tegning i nettleser, ekte Entur-data; at dette er det brukeren ser — be om skjermbilde om noe annet står igjen. Linja (74) tegnes ikke før avgangen velges: en bevisst avgrensning.
Onboarding: ingen ny brukerflate — samme Fokus-valg, ryddigere kart.

## 275. Kart og bunnkort viser det samme (v1.218.697)
Bestilt: «Kart og bunnkort må vise det samme — inkl. fokus eller ikke fokus.» Gjennomgang i `docs/kart-kort-samsvar.md`. Rettet: kartet kjenner nå begge stoppene kortet navngir (overskriftens og anbefalingens) — overskriftens stopp får markør med sin gangtid; linja kortet nevner (74, til «Av Oslo S») tegnes med «av her»; Fokus viser bare kortets stopp; Reisekort tegner ikke grå prikker for stopp kortet ikke lister. Mutanter M366–M371 fanget; testene for kart-tegningen er kildebindinger og rene funksjoner (ikke Leaflet i nettleser). **Ikke verifisert:** ekte Entur-data, telefon, hvordan linja ser ut over ekte fliser; linja tegnes bare når avstigningen er kjent, og kartet zoomes ikke ut til den.
Onboarding: ingen ny brukerflate — kartet følger kortet.

## 276. Filter og knapper: samme effekt i bunnkort og kart (v1.218.698)
Rapportert: «nå ser det tilfeldig ut hva som vises og ikke vises, både i bunnkort og kart». Gjennomgang i `docs/filter-og-knapper.md`. Funnet: lista leste retningene gjennom transportmiddel-/linjefilter, hurtigvalg og «flere avganger»; kartets stoppsymboler og plattformlinjer leste bare hurtigvalget — skjulte du buss, var radene borte men bussymbolene sto. Rettet: én definisjon (`_synligeRetninger`/`_kortRetninger`) leses av begge; kartnøkkelen tegner på nytt også ved linjefilter og utvidelse. Mutanter M372–M375 fanget. **Ikke løst (åpent):** filter som virker mens Fokus skjuler filterlinja; rekkevidde/område finnes ikke på kartet; rangering av «beste stopp» ignorerer transportmiddel-/linjefilter; kartbryterne er ikke gjennomgått. **Ikke verifisert:** telefon, ekte avganger; testene er kildebindinger.
Onboarding: ingen ny brukerflate — filtrene fikk samme virkning på kartet som i lista.

## 277. De åpne filterpunktene (v1.218.699)
Bestilt: «Ta de åpne punktene» (valgene tatt via spørsmål). Rettet: (1) Fokus viser «Filter på … · vis alt» når transportmiddel-/linje-/rekkeviddefilter er aktivt (ellers ingenting); trykk nullstiller også «hvor langt». (2) «Beste stopp» (`_retningTelling`, `listeStoppKandidat`) leser `_kortRetninger`: filtrene styrer. (3) Rekkevidde/område er med i `_kortRetninger`, så kartet viser det radene går til. (4) Kartbryterne gjennomgått (skjul/vis/kartknapp samme logikk). Mutanter M376–M381 fanget. **Åpent:** to brytere for beslektede «nabostopp» (`#auto-map-flere` og «7 ▾») bør slås sammen; ikke testet på enhet; rekkevidde på kartet avhenger av stedsinfo som hentes fra nett (ikke verifisert her). Avgrensing: ankervalget kan nå endre seg når et filter trykkes (det er meningen), men kan ikke prøves mot ekte data herfra.
Onboarding: «Filter på»-linja er mikrotekst der funksjonen bor (Fokus); ingen introduksjon.

## 278. Kartet i «vis alt» (v1.218.700)
Rapportert med skjermbilde: kortet viste alt (☰ trykket), men kartet var filtrert som i Fokus — ingen linjer mot Trondheim/Steinkjer. Årsak: kartet leste `fokusPå()` (innstillingen), ikke «vis alt»-tilstanden. Rettet: `fokusFolder(visning)`; kartet og «Filter på»-linja bruker den. Mutanter M382–M384 fanget. **Ikke verifisert:** at dette er hele årsaken på telefonen (ikke kjørt mot ekte Trondheim-data); mangler linjene fortsatt i «vis alt», trengs et nytt skjermbilde.
Onboarding: ingen ny brukerflate — ☰ gjør det knappen sier.

## 279. Retningsvalget: synlig og enkelt (v1.218.701)
Rapportert med skjermbilde: et gammelt valg («mot Trondheim sentrum») begrenset lista og kartet uten at noe sa det; «nullstill» løste det, men var ikke åpenbart. Nå: én linje over avgangene — «Viser bare: … · Vis alle» — når retning eller «hvor langt» begrenser (også i Fokus); tomlista nevner valget med «Vis alle»; panelraden «husk valget · nullstill · gjelder 12 t» er erstattet av «Vis alle»; valg utløper etter 2 t (var 12); «husk» er fjernet. Avvik fra svaret «til du bytter stopp»: valget slettes ikke ved stoppbytte (ping-pong, v1.218.284). Mutanter M385–M390 (+M387b etter at M387 overlevde og avslørte en svak test) fanget. **Ikke verifisert:** telefon/utseende; at 2 t er riktig lengde (hypotese).
Onboarding: «Viser bare»-linja er mikrotekst der valget bor: finner (står over lista), forstår (sier hva som begrenser), verdi (ett trykk fri).

## 280. «Hvordan» og «hvorfor» som to knapper (v1.218.702)
Bestilt: «skilles i to knapper, den ene er hvordan, den andre hvorfor; finn gode ikoner». Raden ved stoppnavnet: ⇄ retning · buss (hvordan: transportmidler og linjer) · kaffekopp (hvorfor: steder ved stoppet, bare når slått på i Innstillinger); tannhjulet (⛭, ligner innstillinger) er borte. Egne paneler «Hvordan: transport» og «Hvorfor: steder ved stoppet»; hver knapp lyser for sitt eget filter. Mutanter M391–M395 (+M393b etter at M393 overlevde) fanget. **Ikke verifisert:** telefon; at buss/kopp er riktige ikoner for deg (smak; skjermbilde sendt av fikstur, ikke appen).
Onboarding: ikon + tilgjengelig tittel som sier spørsmålet; ingen introduksjon (finner: ja, forstår: ja, verdi: ja).

## 281. Hvit stripe under menyen ved oppstart (v1.218.703)
Meldt (skjerm 23:51): hvitt felt nederst etter app-start, borte først når man drar siden ned. Hypotese (ikke reprodusert, iOS-PWA finnes ikke i sandkassen): `html,body` hadde bare gradient med `background-attachment:fixed`, uten heldekkende farge under; iOS maler ikke det ut til skjermkanten før første gest. Rettelse: `background-color:var(--bg)` under gradienten, mørk og lys. Mutant: fjernet linje (mørk og lys) gir rød test. **Ikke verifisert:** på telefon. Består stripa: åpne appen på nytt fra hjemskjermen, og si fra — neste steg er `-webkit-fill-available`/`visualViewport`.
Onboarding: ingen brukerflate (visuell feil ved oppstart rettet).

## 282. Selvmotsigende tomliste: «Går av ved …» og «ingen avganger», og to «Vis alle» (v1.218.704)
Meldt (skjerm 00:18, Hommelvik, «mot Trondheim sentrum»): «Går av ved Prinsens gate … framme 01:56» OG «ingen avganger mot Trondheim sentrum herfra nå», og to «Vis alle». Årsak: avstigningslinja leser ferdig reisesøk (kan gjelde senere avgang), lista leser tavlas nærmeste time — to kilder, to svar. Rettelse: tom liste for «mot sentrum» viser ikke avstigningslinja; «Vis alle» står bare i linja «Viser bare: …» (alltid synlig, også i Fokus), som nå bryter pent på smal skjerm.
Ikke gjort (produktvalg): vise søkets senere reise («neste mot sentrum 01:56») i tomlista. Samme mønster for jobb/hjem er ikke undersøkt. Ikke verifisert på telefon/ekte data.
Onboarding: forstår — én sannhet per skjerm; ingen ny brukerflate.

## 283. «Hvor går du av?» tom etter midnatt — tomt svar prøvde aldri andre døgn (v1.218.705)
Fra loggen (00:35, Sørli, avgang 26. des 00:43): «kall i turen 0 … ider 0/0» og «sel live: 0 stopp»; de tre meldingene (00:03, 00:12, 00:35) var alle rett etter midnatt. Årsak: `medTjenestedato` returnerte et TOMT første svar umiddelbart; en tur etter midnatt finnes ikke i dagens tjenestedøgn (spørring uten dato), så i går/i morgen ble aldri prøvd (v1.218.424 dekket bare «svar finnes, men feil døgn»). Rettelse: tomt svar regnes som «stemmer ikke» og prøver i går og i morgen; nett-feil (null) gir ingen ekstra spørringer; alt tomt gir tomt som før.
Tester: 3 nye i `tests/tjenestedato.test.js` (røde mot v704); mutanter M401–M403 fanget. **Ikke verifisert** mot ekte Entur (ikke nåbart herfra); forklarer loggen og alle tre meldingene. Tavlas egne kall spør også uten dato; består feilen: send ny logglinje.
Onboarding: ingen ny brukerflate.

## 284. «Hvorfor»-valget viser hva som finnes ved avstigningen (v1.218.706)
Spørsmål (skjerm 01:03): «Hvordan kan valg her bidra til å finne de beste linjene/rutene og stoppestedene?» Før: valget tegnet bare steder ved stoppet du står ved, uten virkning på linjer. Valgt retning: vis hva som finnes der turen går av, uten rangering. Nå: en linje over lista, «✦ ved Prinsens gate: bar 3 · kaffe 2», for den anbefalte avstigningen (mot sentrum har koordinater fra reisesøket; jobb/hjem når avstigningen har dem). «Henter», «ingen funnet i OpenStreetMap» og «kunne ikke hente» sies hver for seg; ingenting vises uten valgt gruppe eller kjent avstigning. Gjenbruker `hentStederVedStopp` (cache 24 t); aldri flere hentinger enn tak, og én per nøkkel per minutt.
Avvik fra planen (ærlig): linja står over lista (om anbefalingen), ikke på hver rad; rader med kjent vanlig mål er ikke tatt med — det krever koordinater per rad og flere hentinger, og er neste steg hvis dette treffer. Ingen omsortering, ingen «beste».
Mutanter M404–M406. **Ikke verifisert:** Overpass/OpenStreetMap (nås ikke herfra), ekte data, telefon; tallene er OSM-dekning, ikke åpningstid.
Onboarding: finner (linja står der valget virker), forstår (stedsnavn + tall), verdi (ser hva avstigningen gir).

## 285. «Hvorfor»-panelet viser selv hva det fant (v1.218.707)
Spørsmål (skjerm 11:06): «Hvor ser jeg resultater av «Hvorfor: steder ved stoppet»?» Funn: ingen gruppe var valgt, og selv med valg var resultatet usynlig — kartmarkører tegnes først fra zoom 16, status sto bare i den gamle folden, og linja fra v706 ligger i lista under panelet som flyter over den. Nå: i panelet får valgte chips tall ved stoppet du står ved, en statuslinje («Ved Mortensrud: bar 3 · kaffe 2», «henter …», «ingen funnet … i OpenStreetMap», «kunne ikke hente … (årsak)»), avstigningslinja under, og «vis på kartet» som sentrerer på stoppet i nærhetstrinnet (zoom 16, `kartRamme.ZOOM.NÆRHET`) — kartet er ditt etterpå. Ingenting valgt: panelet sier hva valget gjør. Ordene for «henter/ingen/feil» er én funksjon (`utenTallTekst`) for linja og panelet.
Mutanter M408–M411. **Ikke verifisert:** Overpass/OSM og telefon (mock); tall er OSM-dekning, ikke åpningstid.
Onboarding: finner/forstår/verdi — trykket gir svar der du trykker.

## 286. «For mange forespørsler» fra stedssøket (v1.218.708)
Meldt (skjerm 11:25): «✦ kunne ikke hente steder ved Storgata (for mange forespørsler)» = HTTP 429 fra Overpass. Årsak (kode, ikke bekreftet på serveren): v706/v707 henter for to stopp, én spørring per valgt gruppe, tre samtidig — opptil 12 i en byge — og cachen fantes bare i minnet. Nå: felles kø (én i gang, minst 1 s mellom), ved 429/503 ventes `Retry-After` (maks 10 s, minst 1,5 s) og SAMME server prøves én gang til før reserveserveren, og svar huskes i `storage` (`t.stederCache`, 24 t, maks 30; feil og delvise svar huskes ikke).
Tester: `tests/stederKo.test.js` (skrevet etter koden, ikke før) + `tests/steder.test.js` (reserveserver-testen endret bevisst: 429 gir nå retry på samme server først). Mutanter M412–M415.
**Ikke verifisert:** Overpass nås ikke herfra; at byge er årsaken er en hypotese. Består meldingen, må kilden byttes (egen proxy) — eget valg. Ikke endret: «Du har valgt: …» var klippet øverst i bildet fordi lista var rullet.
Onboarding: ingen ny brukerflate.

## 287. Stedene fra Geoapify først, Overpass som reserve (v1.218.709)
«Kunne ikke hente steder … for mange forespørsler» besto etter kø og retry (v708): den offentlige Overpass-serveren avviser oss. «Hvorfor»-valget henter nå fra Geoapify først (samme kategorier som stedsgruppene; nøkkel `VITE_GEOAPIFY_KEY`), og bruker Overpass (kø + retry) bare når Geoapify feiler eller nøkkel mangler. Et gyldig tomt Geoapify-svar er «ingen», ikke grunn til reserve. Begge feil → Geoapify-årsaken.
Tester `tests/stederGeoapify.test.js` (skrevet sammen med koden); mutanter M416–M419.
**Ikke verifisert:** verken Geoapify eller Overpass nås herfra. **Jeg vet ikke om secret `VITE_GEOAPIFY_KEY` er satt i repoet** — er den tom, går appen rett til Overpass og meldingen består (sjekk GitHub → Settings → Secrets, eller om steder i Utflukt virker).
Onboarding: ingen ny brukerflate.

## 288. Tjenestelogg i Innstillinger (v1.218.710)
Bestilt: «logge responsene fra de ulike tjenestene på et oversiktlig vis i Innstillinger». Nå: seksjonen «Tjenester» øverst i Innstillinger → «testing og måling ›» (der måleverktøyene hører, `tests/innstillingerRydd`): én rad per tjeneste med prikk (grønn/rød), sist, status, tid, antall ok/feil; trykk åpner de siste 20 kallene (sti uten søkestreng, status, tid, størrelse, ved feil årsak og 300 tegn av svaret). «kopier som tekst» og «tøm». `window.fetch` pakkes én gang i `main.js`; svaret går uendret videre, kroppen leses bare ved feil. Ingen posisjon, nøkkel eller svartekst fra vellykkede kall; ingenting lagres. Fliser og sanntidsstrøm (ikke fetch) logges ikke. `docs/api-oversikt.md` har listen.
Valg (AskUserQuestion): status, tid og størrelse. Tester `tests/tjenestelogg.test.js` (skrevet sammen med koden); mutanter M420–M423. **Ikke verifisert:** ekte svar fra tjenestene og telefon; fetch-innpakningen er det følsomme punktet.
Onboarding: finner (Innstillinger → Tjenester), forstår (rad = tjeneste), verdi (se hvorfor noe feiler).

## 289. Takk til tjenestene (v1.218.711)
Bestilt: knapp i toppen av Innstillinger → modal som lister tjenestene appen bruker, positivt. Nå: ♥ i headeren (`#prefs-takk`) åpner et ark «Takk til tjenestene bak Reisefølge» med 14 tjenester i fire grupper, én linje om hva du får og «besøk»-lenke (ny fane, noopener). Lukkes av Lukk, Esc og trykk utenfor. Listen er bundet til tjenesteloggens tabell (`TJENESTE_NAVN`) så de ikke driver fra hverandre. Tester `tests/takkTjenester.test.js` (skrevet sammen med koden). **Ikke verifisert:** telefon, at lenkene lever, tjenestenes egne vilkår for omtale. Teksten er mine formuleringer.
Onboarding: finner (♥ øverst i Innstillinger), forstår (tittel og ingress), verdi (vet hva appen bygger på).

## 290. Takk til tjenestene i menyen, «om appen» og onboardingsidene (v1.218.712)
Bestilt: ♥ på menyen, og tjenestene også under «om appen» og i onboardingskjermene. Nå: «♥ takk til tjenestene» i hovedmenyen rett over innstillinger (lukker menyen, åpner modalen); lenke «takk til tjenestene ♥» i Innstillinger → om appen; seksjonen «Tjenestene bak appen» i `public/install.html` og `public/privacy.html` (statiske kopier av `TAKK`, bundet av test). Tester i `tests/takkTjenester.test.js`; mutanter M428–M430. **Ikke verifisert:** telefon (gamle statiske sider kan ligge i PWA-cachen til neste oppdatering), at lenkene lever, tjenestenes vilkår.
Onboarding: finner (meny, om appen, install/personvern), forstår (samme tekst overalt), verdi (vet hva appen bygger på).

## 291. «Ved målet» i Reisekort (v1.218.713) — første halvdel
Bestilt: info om stedet du skal til, tidlig — i sammenheng med ☕ i Reisekort og bunnkort-mønsteret. Funn: fire parallelle løsninger (Underveis «Fremme ved» med `places.js`, forhåndsvisning i Innstillinger, ☕-steder med `STEDSGRUPPER`, Utflukt-opplevelser). Gjort nå: «hvorfor»-panelet (☕) viser, så snart avstigningen er kjent, «Ved <mål>»: værlinje ved ankomst, de nærmeste stedene per valgt gruppe som trykkbare rader («N min å gå») og et lite bunnark (navn, type, avstand, åpne i kartapp). Værlinja er én felles definisjon (`ui/værLinje.js`) som Underveis også bruker. **Ikke gjort (neste PR):** Underveis bytter stedskilde og kategorier til `STEDSGRUPPER`/`hentStederVedStopp` (i dag `places.js`/Overpass), så de to viser det samme; Innstillingenes forhåndsvisning og Utflukt er uberørt. Tester `tests/vedMålet.test.js` (skrevet sammen med koden); mutanter M431–M434. **Ikke verifisert:** ekte Geoapify/Overpass/Open-Meteo-svar, telefon; åpningstid vises bare hvis kilden har den (Geoapify-svaret har den ikke i dag).
Onboarding: finner (☕ → «Ved målet» når avstigning er kjent), forstår (rader i panelets eget språk), verdi (vet hva som venter før du går av).

## 292. «Fremme ved» i Underveis bruker Reisekorts grupper (v1.218.714) — andre halvdel
Fortsettelse av §291. Underveis' stedsliste hadde egne kategorier (frokost/lunsj/kaffe/kultur/middag i `places.js`); nå er chipsene de samme seks gruppene som ☕ i Reisekort (kaffe, mat, bar, dagligvare, butikker, kultur) med samme emoji og ord (`STED_CATS` i `stedsgrupper.js`). Åpen først: den første gruppen du valgte i Reisekort, ellers etter klokka (`gruppeForTid`, én tabell). Utforsk (`leisure.js`) og pakkelisten bruker fortsatt `PLACE_CATS` i `places.js` — urørt. **Bevisst ikke gjort:** Underveis henter fortsatt via `fetchNearbyPlaces` (radius 600 m, åpningstid mot ankomst, detaljer), ikke `hentStederVedStopp` (250 m, ingen åpningstid) — å bytte ville fjernet «åpent når du kommer». Derfor deler de to skjermene ord og grupper, ikke cache. Tester `tests/underveisGrupper.test.js`; mutanter M435–M437. **Ikke verifisert:** ekte svar, telefon.
Onboarding: samme ord og symboler i Reisekort og Underveis; ingen ny introduksjon.

## 293. Forhåndsvisningen «hva er det der?» fjernet (v1.218.715) — trinn 0 av tre
Bestilt: tre trinn for «Ved målet», og forhåndsvisningen fjernes. Gjort: «+ hva er det der?» under mål-feltet i Innstillinger (velg rute), funksjonene bak (`_showDestPreview` m.fl.), `EXPLORE_CATS`, 7 kallsteder, HTML-blokken og ubrukt CSS er borte (`.dest-prev-empty/-loading` står: tavla bruker dem). Lagret valg `t.destPeek` ryddes ved oppstart (`ryddUtfaset`); nøkkelen står igjen i `ALL_KEYS` så storageKeys-testen er enig. Arvtaker: ☕ → «Ved målet» (§291) og Underveis (§292); avgangsdetaljer (trinn 2) og avgangsraden (trinn 1) følger i v716–717. Mellomtida mister rute-velgeren sitt «hva er det der?» — den som hadde det slått på, må åpne ☕ i Reisekort. Det delte kortet (`vedMålKort.js`) bygges først i v716 når det har en andre bruker, ikke som tom modul nå. Test `tests/forhandsvisningFjernet.test.js` (skrevet sammen med koden); mutanter M438–M440. **Ikke verifisert:** telefon.
Onboarding: funksjonen er fjernet; ingen ny flate. Nær-mål-info finnes i ☕ og Underveis.

## 294. «Ved målet» i avgangsdetaljene (v1.218.716) — trinn 2
Fra planen (§293): avgangsdetaljene får seksjonen «Ved <mål>» der ✦ opplevelser sto. Har du valgt stedsgrupper i Reisekort (☕), står de nærmeste stedene per gruppe («N min å gå», trykk → samme bunnark som i Reisekort) og værlinje VED MÅLET ved ankomst, og ✦ opplevelser kommer som siste rad. Uten valgte grupper er alt som før (bare ✦, ingen henting). Henting: samme cache som Reisekort (`stederCache`/`hentStederVedStopp`), én per sted og gruppesett, ny først etter 60 s. **Avvik fra planen:** værlinja «→ ved ankomst …» som sto der, er været der DU står (din posisjon), ikke målets — den er urørt, og «ved målet» har sin egen linje fra målets koordinater; ingenting ble «flyttet inn». Å vise målets vær også uten valgte grupper er ikke gjort (ville gitt et nettkall uten at du har bedt om noe). Tester `tests/vedMålAvgang.test.js`, `tests/vedMålAvgangAtferd.test.js`; mutanter M441–M443. **Ikke verifisert:** skjermbilde av avgangsdetaljene på 390 px (hele visningen kan ikke tegnes uten ekte data; «Følg turen»-knappens plass er ikke sjekket), ekte svar, telefon.
Onboarding: finner (samme valg som ☕), forstår (samme rader og ark), verdi (vet hva som er ved målet før du bestemmer deg).

## 295. Kartet svikter aldri hvitt — automatisk reservekart (v1.218.718)
Rapportert (skjermbilde 23:33): kartflaten full av «Account Limit Exceeded». Årsak: Stadia Maps' gratisgrense; feilflisen er et gyldig bilde, så Leaflets `tileerror` fyrer aldri og ingenting i appen merket det. Valg (AskUserQuestion): Kartverket som automatisk reserve. Nå: `src/ui/kartReserve.js` sjekker én fast flis (z10 over Trondheim, `?probe=`) på oppstart, hvert 10. minutt og når appen blir synlig; svarer ikke Stadia med 200 + bilde, bytter alle kart til Kartverkets gråtonekart (`topograatone`, i mørkt tema med filter, kreditering «reservekart») og tilbake når Stadia virker. SW: `tiles-v3` (gamle feilfliser forsvinner), probe-forespørsler hoppes over og lagres aldri, Kartverket-grått caches som Stadia. Tjenester i Innstillinger har nå raden «Kartfliser (Stadia)» (sjekken går via `fetch`). Tester `tests/kartReserve.test.js` (skrevet sammen med koden); mutanter M444–M447. **Ikke gjort:** selve Stadia-grensen (kan ikke heves herfra; betalt abonnement er ditt valg); redusert flisetrykk (`keepBuffer`) ble ikke tatt med — uten måling er det en gjetning. **Ikke verifisert:** Stadias faktiske svar ved overskredet grense (statuskode og om flisene har CORS), Kartverkets fliser, telefon. Er CORS blokkert, står raden «nett eller CORS», og kartet går da på reserve selv om Stadia virker — sjekk raden i Tjenester.
Onboarding: ingen ny flate; kartet svikter ikke hvitt.

## 296. «Ved målet», trinn 1 og 3 (v1.218.719)
Fullfører planen i §293. **Trinn 1:** avgangsraden får en dempet halvlinje etter «til <mål>» — «☕ 2 · 🍽 1» — bare for rader som alt har «til <ditt vanlige mål>», og bare når svaret ligger i cachen (fra ☕ eller avgangsdetaljene). Aldri en henting for å tegne en rad (`radStederTekst` tar cachen inn som parameter). `radAnkomst` bærer nå id/lat/lon. Ingen valgte grupper eller ukjent svar: raden er som før. **Trinn 3:** radene i Underveis' «Fremme ved» kan trykkes og åpner samme lille ark som i Reisekort og avgangsdetaljene (navn, type, gangtid, åpningstid hvis kjent, åpne i kartapp). **Avvik fra planen (sagt høyt):** Underveis beholder sin egen radmarkup og egen henting (600 m, åpningstid mot ankomst) — jeg bygde ikke et delt `vedMålKort`, fordi radene der er rikere enn Reisekorts og et felles kort ville fjernet åpningstid/detaljer. Det som er felles er gruppene (v714), værlinja (v713), raden-som-ark og cachen i trinn 1–2; radius er fortsatt ulik (250/600 m). Været i halvlinja er ikke tatt med (ville kreve en henting per rad). Tester `tests/vedMålTrinn13.test.js`; `tavleDetaljer` oppdatert bevisst (`toMatchObject`). Mutanter M448–M450. **Ikke verifisert:** skjermbilde av raden og Underveis, ekte svar, telefon.
Onboarding: finner (det du alt har sett i ☕ dukker opp på raden), forstår (samme symboler), verdi (se at målet har kaffe uten å åpne noe).

## 297. «Gå om» når tallet er stort (v1.218.720)
Rapportert: «gå om 340 min» / «gå om 435 min» på bytterader; «over 59 minutter bør en annen konvensjon brukes». Valgt: klokkeslett over 3 timer. Nå én definisjon (`gåOmDel`/`gåOmTekstLinje` i `src/ui/fmt.js`): under 60 min som før, 60–179 min «gå om 2 t 15 min» (samme skrivemåte som reisetid), fra 180 min «gå kl. 05:49» (eller «gå kl. i morgen 07:00» over midnatt). Klokkeslettet regnes fra `nå + gåOm·60000`. Brukt i fem renderere: bytteradene (`_kombiRadHtml`), `at-gaa-om` på tavleraden, neste-avgang-linja, avgangsbrikken på kartet og hensikt-teksten. Avgangens egen nedtelling (`NEDTELLING_MAKS_MIN` = 60) er uendret og er et annet faktum. **Avvik fra planen:** `fmtMins` («1t 15m», Underveis «om 1t 52m») ble IKKE endret — en eksisterende test (`stopKey`) sier uttrykkelig at tooltips skal si «1t 15m», og jeg endrer ikke en bevisst kontrakt uten at du sier det. Skrivemåtene «1 t 15 min» (reisetid, «gå om») og «1t 15m» (Underveis, tooltips) lever dermed fortsatt side om side. Tester `tests/gåOmLangt.test.js`; mutanter M451–M454. **Ikke verifisert:** skjermbilde av bytterad (klokke i det store tallet), telefon; 3 timer er en vurdering, én konstant (`GÅ_KLOKKE_MIN`).
Onboarding: mikrotekst, ingen ny flate; klokkeslett i stedet for et stort minuttall.

## 298. Én skrivemåte for timer (v1.218.721)
Ønsket: «1 t 15 min» også i Underveis. `fmtMins` bruker nå reisetid-formatet, så Underveis («om 1 t 52 min»), tavlas tooltips/«neste om …», Utforsk-varighet og «passert for … siden» sier det samme som «gå om 2 t 15 min» og reisetid. Løser avviket i §297. Bevisst urørt: kompakte markører (stripe-etiketten «1t», tall/enhet-parene i selected.js). Tester `tests/fmtEnSkrivemaate.test.js`; `fmt`/`stopKey` oppdatert bevisst. **Ikke verifisert:** Underveis på telefon/bredden på stripa.
Onboarding: ingen ny flate (mikrotekst).

## 299. «Ved målet» uten rest-tall (v1.218.722)
Rapportert (avgangsdetaljer): linja «bar 19» under de tre radene «ser overflødig ut». Fjernet fra `vedMåletHtml`: et tall uten handling (ingen «vis flere»). Beholdt: «noen grupper kunne ikke hentes» (si hva du ikke vet) og ordene fra `utenTallTekst`. ☕-panelet/«hvorfor» og halvlinja på avgangsraden er urørt — der er tallet svaret. Tester `tests/vedMålUtenTelling.test.js` (eksisterende tester krevde ikke formatet). Mutanter M456–M457. **Ikke verifisert:** ekte svar, telefon.
Onboarding: ingen ny flate (mindre støy; ✦-knappen høyere opp).

## 300. Tidsrom-standarden på alternativ-radene og gangtidene (v1.218.723)
Rapportert (Reisekort, «Andre alternativer»): «65 min senere». Nå «1 t 5 min senere» (og «… senere/tidligere framme»). Samme standard (`fmtMins`) på «+N min å gå»/«N min kortere å gå» (`anbefaling.js`), «fra X · N min å gå» (`endretSted.js`), fokusstripas gangtid/«N min igjen» (`fokusHandling.js`), `auto.js` walkMins og `gangTekst` (`visningsmodell.js`). Under en time er alt som før. Hvitelisten i `tests/reise/arkitektur.test.js` fikk `ui/fmt.js` (ren formatering, alt importert via anbefaling.js) — bevisst. Ikke rørt: Ved målet (250 m, aldri over en time) og kompakte markører. Tester `tests/tidsromStandard.test.js`; mutanter M458–M460. **Ikke verifisert:** ekte reiseforslag, telefon, skjermbilde.
Onboarding: ingen ny flate (mikrotekst).

## 301. Tidsrom-standarden i markørene (v1.218.724)
Ønsket: «samme standard i markørene også». Avgangsdetaljenes store nedtelling: «2 t» over «15 min» (var «2t»/«15m»). Bussikonet på stripa: «1 t»…«9 t». **Ett bevisst avvik:** fra 10 t står «10t»–«23t» uten mellomrom, fordi ikonet har plass til tre tegn (`STRIP_LABEL_MAX`, testet) og «20 t» er fire; «1d» uendret. Tester `tests/tidsromMarkoerer.test.js`, `board.test.js` oppdatert bevisst; `_hero` eksportert for testen. Mutanter M461–M462. **Ikke verifisert:** telefon, ekte stripe.
Onboarding: ingen ny flate (mikrotekst).

## 302. Trykk på anbefalt kort velger anbefalt avstigning (v1.218.725)
Rapportert: kortet sier «Går av ved Killengreens gate …», men trykket åpnet avgangsdetaljene med «ditt vanlige mål» eller «går du av et annet sted?». Nå: `tavleDetaljDir` tar avstigningen kortet navngir (`_avFokus`: mot sentrum, hjem, jobb) og velger det stoppet på turen (`stoppVedAvstigning`: navn, ellers nærmeste ≤ 150 m); ellers som før (vane, så spørsmålet). Bare det anbefalte kortet sender den; andre rader er uendret. Reprodusert som fikstur (vanlig mål Prostneset, kort Killengreens gate) før rettelsen. Tester `tests/anbefaltKortAvstigning.test.js` (`tavleDetaljer`-kildebindingen oppdatert bevisst); mutanter M463–M465. **Ikke verifisert:** ekte tur, skjermbilde, telefon; 150 m er en vurdering.
Onboarding: finner ja (trykket gjør det kortet sa), forstår ja, verdi ja.

## 303. ☕-stedene fra ✦-løpet: mat og kultur (v1.218.726)
Bestilt: «ustabilt med stedene under kaffekoppen — gjenbruker stedene under diamanten». `hentStederVedStopp` henter nå fra `hentOpplevelser` (✦: Mattilsynets smilefjes-data lagret i appen + Wikidata m.fl., cachet per stopp i et døgn) og tar mat og kultur innen 250 m (`stederFraOpplevelser`). Grupper i ☕/«Ved målet»/Underveis: **mat og kultur**. Kaffe, bar, dagligvare og butikker er utfaset (ligger i `UTFASEDE_GRUPPER`, ikke slettet) til en stabil kilde finnes; lagrede valg av dem faller bort. Mangler smilefjes-data for stedet, eller feiler Wikidata, sies det («mangler data her»/«noen grupper kunne ikke hentes»), aldri «ingen mat». Den gamle Geoapify/Overpass-veien er foldet sammen: brukes bare når `hent` sendes inn (tester). Tester `tests/stederFraOpplevelser.test.js`; oppdatert bevisst: `steder`, `stederGeoapify`, `stederVedAvstigning`, `underveisGrupper`, `vedMål*`. Mutanter M466–M468. **Ikke verifisert:** ekte Wikidata/Kartverket, om smilefjes-filene dekker stedet, skjerm, telefon.
Onboarding: forstår — valgene kaffe/bar/dagligvare/butikker forsvinner (si fra hvis du vil ha dem tilbake først).

## 304. «Beste stopp herfra» = stoppet på det anbefalte kortet (v1.218.727)
Rapportert: overskriften sa Smørblomstvegen mens kortet sa «fra Slettaelva». Årsak: `velgHodeStopp` har ro (≥ 3 min bedre for å bytte), men kortet fulgte rådataene — to svar på «hvor skal jeg gå?». Rettet ved å legge roen på ANBEFALINGEN: `stabiliserAnbefalt` (`src/anbefaling.js`) holder kortet på avgangen fra forrige stopp til en annen er minst `KOMBI_MIN_GEVINST_MIN` tidligere framme (eller forrige ikke rekkes / mangler ankomst); overskriften, gangtid og kart leser det stabiliserte kortet. Radene fra andre stopp er uendret (merket «fra X»). Reprodusert som fikstur før rettelsen. Tester `tests/anbefaltRo.test.js`; mutanter M469–M471. **Ikke verifisert:** ekte Entur-svar fra Tromsø, hvor ofte stoppene bytter (3 min er den eksisterende terskelen), skjerm, telefon.
Onboarding: forstår — ett stoppnavn på skjermen; ingen ny flate.

## 305. Tidsrom-standarden i hele appen (v1.218.728)

**Hva brukeren ser:** Overalt der et tidsrom kan bli 60 min eller mer står det nå «1 t 5 min» (aldri «65 min» eller «1t 05m»): kartlapper og gåtid, «gå N min til …», bytter, fokusvisningene, reiseløpet, Reise-visningen, Underveis (byttetid, forsinkelse, stripa), Utforsk, nabo-lister, anbefalingstekstene («margin», «går du om …»), «for N min siden», planleggingsnedtellingen. «Gå om» følger samme regel overalt: under 60 min «gå om N min», 60–179 «gå om 1 t 30 min», fra 3 timer klokkeslett. Under en time er alt som før.

**Én definisjon:** `varighetTekst(min)` i `src/ui/fmt.js` (→ `fmtMins` → `reisetidTekst`); `opplevelser.varighet` og Reise-visningens `reisetidTekst`/`omMin`/`gåOmTekst` er avledet. Vakt: `tests/tidsromHeleAppen.test.js` feiler på rå «+ ' min'» utenfor en navngitt unntaksliste med grunn.

**Bevisst uendret:** `position.js`, `opplevelserScore.js`, `svarKontrakt.js` (rene moduler som ikke får importere ui/), pakke-laget og utflukt (egen skrivemåte), `reiseSjekk.js`/`nettverksutforsker.js` (diagnostikktekst), sekunder i planleggingsnedtellingen, bussikonet (tre tegn), margin-lista «2 og 4 min», `track.js` stor «2 t» + liten «15 min» i to spenn.

**Ikke verifisert:** hver skjerm på telefon; 3-timersgrensen for klokkeslett er en vurdering.

Onboarding: ingen ny flate — samme tekst, én skrivemåte.

## 306. Avstigningen hører til den anbefalte turen (v1.218.729)

**Hva brukeren ser:** I Fokusvisning sto «Av Storgata» på en T3-avgang fordi avstigningen kom fra den raskeste turen i søket (en buss), ikke fra T3. Nå nevnes bare en avstigning som den anbefalte avgangen selv stopper ved; finnes det ingen, står det ingen «Av»-linje. Det rettet også kartlinja til avstigningen, «steder ved avstigningen» og målet ved trykk på kortet.

**Ikke verifisert:** ekte Entur-svar for Mortensrud (om søket inneholder en T3-tur til sentrum når bussen er raskere; ellers står ingen «Av»). Linja «Går av ved …» utenfor Fokus beskriver fortsatt raskeste tur.

Onboarding: ingen ny flate.

## 307. Avstigningen finnes på turen kortet gjelder (v1.218.730)

**Hva brukeren ser:** Et kort sier bare «Av …» ved et stopp som selve linja/turen stopper ved. I en reise med bytte står byttestoppet («Av Bogerud · bytte», tid der), ikke et stopp på neste linje. Linja «Går av ved …» under kortene følger den anbefalte avgangen. Fant søket ingen reise med akkurat den avgangen, står ingen avstigning.

**Ikke verifisert:** ekte Entur-svar (om søket inneholder avgangen); bytte-merket på telefon.

Onboarding: ingen ny flate.

## 308. Linjer tegnes bare fra Enturs geometri (v1.218.731)

**Hva brukeren ser:** Buss- og T-banelinjer på kartet følger veien/sporet Entur oppgir. Har Entur ingen form for turen, tegnes ingen strek — stoppene står som prikker, og linja i lista er som før. Ingen rette streker mellom stopp og ingen ekstra stikk fra et annet punkt. På ringlinjer og sløyfer velges riktig passering.

**Ikke verifisert:** at Entur faktisk svarer med geometri for hver tur (sandkassen når ikke api.entur.io; stigen `ServiceJourney.pointsOnLink` → `journeyPattern.pointsOnLink` er kodens eget forsvar). Mangler formen, ser du bare prikker. Første sjekk på telefon etter deploy. Kjøretøy-posisjonering på tavla bruker fortsatt stoppkjeden til å plassere kjøretøy.

Onboarding: ingen ny flate.

## 309. Kjøretøy på tavla: Enturs data eller ingen markør (v1.218.732)

**Hva brukeren ser:** Et kjøretøy med sanntid står der Entur måler det (på linja når målingen ligger på Enturs form). Uten sanntid vises kjøretøyet bare når posisjonen kan regnes ut langs Enturs linjeform, eller når det står ved et stopp. Mellom to stopp uten form vises ingen markør — raden, minuttene og «N stopp unna» står som før. «Din posisjon» flyttes ikke over på en strek mellom stopp.

**Ikke verifisert:** ekte sanntid og linjeform fra Entur (sandkassen når ikke api.entur.io). Mangler formen, ser du færre beregnede markører. Underveis og `track.js` bruker fortsatt stoppkjeden til beregnet posisjon — neste trinn.

Onboarding: ingen ny flate.

## 310. Gangruta går til stoppet avgangen går fra (v1.218.733)

**Hva brukeren ser:** I avgangsdetaljene ender gangruta og «PÅ · …» på stoppet og plattformen kortet sier («Mortensrud · plattform E»), ikke på et nabostopp med nesten likt navn («Mortensrudkrysset»). Kan stoppet ikke identifiseres sikkert, tegnes ingen gangrute i stedet for en til feil sted.

**Ikke verifisert:** de ekte Entur-dataene for linje 74 (sandkassen når ikke api.entur.io); årsaken er utledet fra koden og skjermbildet. Bilde 2 (anbefalt avgang fra Øgården, gangrute til Kantarellen) er et eget tilfelle og tas i neste utgivelse.

Onboarding: ingen ny flate.

## 311. Kartets gangrute følger kortets anbefalte stopp (v1.218.734)

**Hva brukeren ser:** Kortet «fra Øgården · 15 min å gå» og kartets gangrute/rød prikk gjelder samme stopp. Kjenner appen ikke stoppets koordinater fra nærstopplista, brukes kaien avgangen går fra; finnes ikke de heller, tegnes ingen rute til et annet stopp (Kantarellen).

**Ikke verifisert:** de ekte Entur-/nærstoppdataene for Øgården (sandkassen når ikke api.entur.io). Årsaken er utledet fra koden og skjermbildet; første sjekk på telefon etter deploy.

Onboarding: ingen ny flate.

## 312. Busslinjer leses tydeligere på kartet (v1.218.735)

**Hva brukeren ser:** Hver busstrek har sin egen kontrastkant og er lengre (18 px synlig, gap 8 px). Bussen er fortsatt stiplet, bane og tog hel strek. Flere linjer oppå hverandre skilles bedre, i lys og mørk modus.

**Ikke verifisert:** utseendet mot ekte kartfliser (sandkassen når ikke flisene); sett mot en jevn bakgrunn i 390 px lys og mørk.

Onboarding: ingen ny flate.

## 313. Steder gjelder ankomststedet og turen (v1.218.736)

**Hva brukeren ser:** Kaffekoppen (mat, kultur …) viser hva som finnes der anbefalt tur går av og langs turen (høyst tre stopp underveis) — ikke rundt beste/nærmeste stopp eller din GPS-posisjon. Panelet heter «Hvorfor: steder på turen» og sier «Ved X: … · Langs turen: …». Er ankomststedet ikke kjent, står «Velg en retning, så viser vi steder ved ankomststedet og langs turen.»

**Ikke verifisert:** ekte Overpass/Entur-svar (sandkassen når dem ikke); tre hentinger per tur går gjennom den felles køen. Første sjekk på telefon etter deploy.

Onboarding: teksten i panelet sier nå hvor stedene gjelder (finner/forstår/verdi uendret ellers).

## 314. Bunnkortets topp: Fra · Reisen · Fokus (v1.218.737)

**Hva brukeren ser:** Toppen leses i reisens rekkefølge. «FRA»: stoppnavn, gangtid og retning, «7 ▾», ✦ og «Du har valgt: …· bruk GPS igjen · endre» samlet. «REISEN»: retning, transport og steder i én rad i full bredde, med «Vis alle» når et filter er på (den gamle «Viser bare»-linja i lista er borte). «Fokus»: egen knapp med ord øverst til høyre, adskilt fra filterknappene. «2 ikke rekker» står rett over kortene.

**Ikke verifisert:** utseendet på ekte telefon (iOS-Safari, safe-area) og med ekte Entur-data; sett i 390 px lys og mørk i Chromium med appens CSS og en fikstur. Den faste toppen blir litt høyere når «Du har valgt …» vises (flyttet fra lista).

Onboarding: Fokus har nå en synlig knapp med ord (finnes), «FRA»/«REISEN» sier hva sonene er (forstår); «Vis alle» står der filteret står.

## 315. Veimeldinger: probe mot Statens vegvesen (v1.218.738)

**Hva brukeren ser:** ingenting ennå. Dette er fase 1: en manuell måling i GitHub Actions som viser hva Vegvesens DATEX-tjeneste faktisk leverer, før vi bygger visningen på raden og kartet.

**Ikke verifisert:** alt om Vegvesens svar (krever bestilt tilgang og én kjøring av workflowen).

Onboarding: ingen brukerflate

## 316. «Bussen nærmer seg», fase 1: måling av kjøretøydekning (v1.218.739)

**Hva brukeren ser:** ingenting ennå. En manuell måling i GitHub Actions viser i hvilke områder Entur faktisk har ferske kjøretøyposisjoner knyttet til riktig avgang, så vi vet hvor «bussen er på vei, gå nå» kan sies ærlig, og hvor appen må si «ingen posisjon fra bussen».

**Ikke verifisert:** alt om Enturs ekte svar (dekning, ferskhet, ID-samsvar, CORS). Første Actions-kjøring er målingen.

Onboarding: ingen brukerflate

## 317. Retnings-chip på hvert kort med «alle» (v1.218.740)

**Hva brukeren ser:** med «alle» valgt sier hvert avgangskort med en liten etikett hvilken retning det tilhører (hjemover, jobbover, mot flyplassen, mot sentrum, et målområde eller andre retninger), i anbefalt-kortet i margin-raden og ellers nederst til høyre. Velger du en retning, forsvinner etikettene. Vet appen ikke retningen, står det ingen etikett.

**Ikke verifisert:** ekte Entur-avganger og iPhone-Safari; sett i 390 px lys og mørk med fikstur og appens CSS. Rader får en linje ekstra høyde når etiketten vises.

Onboarding: chippen bruker retningsknappenes egne ord, så brukeren kan koble kortet til knappen uten forklaring.

## 318. «Bussen nærmer seg», fase 2: modellen (v1.218.741)

**Hva brukeren ser:** ingenting ennå. Dette er den rene regnemodellen som svarer på «hvor er DEN bussen i forhold til stoppet mitt»: langs Enturs linjeform, med tilstandene nærmer / ved stoppet / passert / ingen posisjon / ikke vist. I områder uten data (Ruter, T-bane, trikk) vil ingenting vises når visningen kommer.

**Ikke verifisert:** at modellen stemmer med ekte busser og ekte linjeformer (fiksturer er konstruerte); fase 3 viser den på anbefalt-kortet.

Onboarding: ingen brukerflate

## 319. «Bussen nærmer seg», fase 3: linja på anbefalt-kortet (v1.218.742)

**Hva brukeren ser:** der Entur har fersk posisjon for akkurat den anbefalte bussen, står én dempet linje under «fra …· N min å gå»: «Bussen er 1,8 km unna · på vei hit», «Bussen er ved stoppet», «Bussen har passert stoppet», eller «Ingen posisjon fra denne bussen» (bare når linja ellers har posisjon og avgangen er innen 10 min). I Oslo (Ruter, T-bane, trikk) og når appen ikke kan sette bussen på linjeformen står ingenting. Teksten bytter først når den har holdt i 3 sekunder.

**Ikke verifisert:** ekte live posisjoner og linjeformer (sandkassen når ikke Entur); sett i 390 px lys/mørk med fikstur. Dekningen er målt én gang (morgen).

Onboarding: dempet linje i radens eget språk, ingen ny knapp; verdien kommer der data finnes.

## 320. Lunsjgrunnlag: hvorfor dette stedet (v1.218.743, rettet i v1.218.744)

**Hva brukeren ser:** i spisestedarket inntil tre korte opplysninger fra kartdata: «Har lunsjtilbud», «Kjøkkenet er åpent hele lunsjstoppet (til 15:00)» / «stenger 13:05 – for tidlig for hele stoppet» / «åpner … – etter at du kommer» / «stengt når du kommer», «Har uteservering», «Bord kan reserveres», «Meny på nett», ellers «Begrenset informasjon tilgjengelig». «Serverer lunsj» sies aldri. Valget: et sted med dokumentert kjøkken/lunsjtilbud kontrolleres foran bare «åpen», og et sted med dokumentert stengt/for tidlig stengt kjøkken foreslås ikke; ukjent er nøytralt. Se `docs/lunsjgrunnlag.md`.

**Ikke verifisert:** ekte dekning (målingen `lunsj.dekning` finnes, men er ikke kjørt mot ekte kilder), live kilder, Googles prissider.

Onboarding: korte fakta i arket der stedet bor, ingen ny kontroll; tom data sier det ærlig.

## 321. «Bussen nærmer seg» på flere rader (v1.218.745)

**Hva brukeren ser:** vanlige avgangsrader (ikke bare anbefalt) får én dempet linje nederst, «Bussen 1,8 km unna» / «Bussen er ved stoppet» / «Bussen har passert», når avgangen går innen 20 min og Entur har fersk posisjon for akkurat den bussen. Høyst fire ulike linjer følges. Ingenting i Oslo (Ruter, T-bane, trikk) eller der posisjonen er gammel. «Ingen posisjon» står bare på anbefalt-kortet.

**Ikke verifisert:** ekte live posisjoner og linjeformer; hvor mange rader som får tekst i bruk; ny måling kveld/helg.

Onboarding: dempet linje i radens språk, ingen ny kontroll; vises bare der data finnes.

## 322. «Neste du rekker» med «alle» retninger (v1.218.746)

**Hva brukeren ser:** med «alle» retninger står toppkortet som «Neste du rekker» (første avgang du rekker), ikke «Anbefalt akkurat nå», og alternativene sammenlignes ikke på framme-tid på tvers av retninger. Velger du retning blir det «Anbefalt akkurat nå» som før.

**Ikke verifisert:** ekte avganger; sett bare i tester.

Onboarding: tittelen sier ærlig hva kortet er; ingen ny kontroll.

## 323. Retnings-chippene er lenker (v1.218.747)

**Hva brukeren ser:** trykk på «mot Nyjordet» (chippen på en rad, med «alle» valgt) filtrerer tavla til den retningen, som knappen i menyen: valget lagres og chippene forsvinner. Trykket åpner ikke raden. Chippen ser trykkbar ut (understrek, aksentfarge) og kan nås med tastatur.

**Ikke verifisert:** ekte berøring på telefon; klikk mot ekte avganger (bare kildetester og emulert utseende).

Onboarding: chippen ser ut som noe som kan trykkes og gjør det samme som knappen den er lik; ingen introduksjon.

## 324. Retnings-chippen uten understrek (v1.218.748)

**Hva brukeren ser:** chippene på radene har ikke lenger understrek; aksentfarget kant og tekst viser at de kan trykkes. Oppførselen er uendret.

Onboarding: kant og farge sier trykkbar; ingen ny kontroll.

## 325. Retnings-chippen uten aksentfarget kant (v1.218.749)

**Hva brukeren ser:** chippene på radene har den dempede standardkanten; teksten er fortsatt i aksentfarge. Oppførselen er uendret.

Onboarding: aksentfarget tekst sier trykkbar; ingen ny kontroll.

## 326. Linja på kartet også med «alle» (v1.218.750)

**Hva brukeren ser:** med «alle» valgt tegnes den anbefalte linja (f.eks. 74) fra stoppet du går til og til endestoppet, i linjas farge, med lappen «endestopp · Jernbanetorget». Med valgt retning er det som før («av her · …»).

**Ikke verifisert:** mot ekte Entur-form (sandkassen når ikke Entur); lang linje kan gå utenfor bildet.

Onboarding: linja står der brukeren allerede ser på kartet, med egen lapp; ingen introduksjon.

## 327. Avgangen er hovedtallet, ikke en kommando (v1.218.751)

**Hva brukeren ser:** «GÅ NÅ» / «GÅ OM 1 MIN» er borte fra storteksten på radene. Det store tallet er bussens avgang («13 min»); under står gangtid og margin som fakta i vanlig skrift («12 min å gå · 1 min margin», «ingen margin»). Rekker du den ikke, står «rekker ikke» som før. Fokusboksen har samme avgangstall. Ved stoppet er det uendret («går om N min» om bussen). Alarm/kalender sier fortsatt «gå nå» (ikke endret).

**Ikke verifisert:** ekte telefon; eldre tester som låste «gå om/gå nå» som stor tekst er oppdatert bevisst.

Onboarding: appen gir tallene (avgang, gangtid, margin), brukeren avgjør; ingen introduksjon.

## 328. Avstigningen sier hva den ikke vet (v1.218.752)

**Hva brukeren ser:** i jobbover og hjemover står det en dempet linje på anbefalt-kortet (og i fokusboksen) når «Av: …» ikke er kjent: «Velg hvor du går av mot jobb», «Leter etter hvor du går av …», «Fant ingen reise hjem herfra» eller «Vet ikke hvor denne går av …». Kjent avstigning er uendret.

**Ikke verifisert:** ekte søk mot Entur, så hvilken av de fire som traff på skjermbildet er ukjent. Valg av jobbstopp er ikke koblet til linja (bare tekst).

Onboarding: linja står der «Av» ville stått og sier hva som mangler; ingen introduksjon.

## 329. Rettelse: kortene vises igjen (v1.218.753)

**Hva brukeren ser:** med «alle» og de andre retningene tegnes lista og kortene igjen (de sto på «Henter avganger …» i v1.218.752). Jobbover/hjemover uendret.

**Ikke verifisert:** på ekte telefon mot Entur.

Onboarding: ingen brukerflate (rettelse av en feil).

## 330. Fokus: toppen viser bare det nødvendige (v1.218.754)

**Hva brukeren ser:** med Fokus på og anbefalt avgang vist er REISEN-raden og «7 ▾»/✦ borte; stoppnavnet og gangtid/kompass står, og valgt retning står som dempet linje («Mot Oslo sentrum»). Knappen øverst til høyre heter «Vis alt» og gjenoppretter vanlig visning («Skjul» tilbake). Uten anbefaling er alt som før.

**Merk:** kompasslinja («mot sørøst») står fortsatt (den er en del av gangtid-linja). **Ikke verifisert:** på ekte telefon.

Onboarding: knappen har ord, ikke symbol; retningen står i ord; ingen introduksjon.

## 331. Fokus-knappene som før (v1.218.755)

**Hva brukeren ser:** de to knappene øverst til høyre er de samme som før Fokus-toppen ble foldet: ◐ (vis alt; ☰ når alt vises) og «Fokus» (av/på). «Vis alt»-ordknappen fra v1.218.754 er fjernet. Toppen folder seg som i v1.218.754.

Onboarding: ingen ny kontroll; kjente knapper.

## 332. Spor som filter (v1.218.756)

**Hva brukeren ser:** i transportpanelet står en «Spor»-rad med piller (1, 2, …) når avgangene går fra minst to spor. Valgte spor viser bare avganger derfra; avganger uten kjent spor beholdes med «spor ukjent» og telles i «Filter på»-linja. «vis alle» nullstiller. Valget gjelder bare dette stoppet.

**Ikke verifisert:** ekte spordata og telefon.

Onboarding: sporpillene står i det eksisterende transportpanelet; ingen introduksjon.

## 333. Kartknapp i Fokus: avgang ⇄ ankomst (v1.218.757)

**Hva brukeren ser:** på kartet i Fokus står én knapp. Trykk bytter mellom avgangsfokus (deg, stoppet, gangruta) og ankomstfokus (de siste stoppene på linja inn mot der du går av, eller endestoppet). Er ankomsten ukjent, står knappen merket «ankomst ukjent». Ny anbefaling gir avgangsfokus igjen.

**Ikke verifisert:** ekte linjegeometri og utseendet på telefon.

Onboarding: knappen står i kartets vanlige knappesøyle og sier hva et trykk gjør; ingen introduksjon.

## 334. Fokus-kartet rammer anbefalt avgangssted (v1.218.758)

**Hva brukeren ser:** i Fokus er avgangskartet sentrert rundt deg og stedet anbefalingen går fra (f.eks. Øgården), med gangruta dit, ikke bare overskriftens stopp. Skifter anbefalt stopp, rammes kartet inn på nytt; ellers er det ditt.

**Ikke verifisert:** ekte kart med live data (bare rene tester); hvorfor stoppet manglet i nærstopplista.

Onboarding: ingen ny kontroll; kartet viser det kortet sier.

## 335. Bil-modus: kaffe, dagligvare og shopping virker igjen (v1.218.759)

**Hva brukeren ser:** ☕ Kaffe, 🛒 Dagligvare og 🛍 Shopping i bil-modus gir igjen de tre nærmeste stedene foran deg, i stedet for tomt eller feil treff. Mat, drivstoff og lading er uendret.

**Ikke verifisert:** ekte Overpass-treff (nås ikke fra sandkassen).

Onboarding: ingen ny kontroll; chipsene fantes og virker igjen.

## 336. Møteplanlegger (forsøk) (v1.218.760)

**Hva brukeren ser:** Innstillinger har en ny «møteplanlegger (forsøk)», av som standard. Med den på kan du åpne et ark, skrive inn 2–3 startsteder, velge frist og få inntil tre møtesteder med hver persons avgang, gange, byttemargin og venting, og kopiere teksten til hver. Med den av er appen uendret.

**Ikke verifisert:** ekte Entur-svar for flere startpunkter, telefon.

Onboarding: forsøk bak innstilling; forklaring står i innstillingsteksten; ingen introduksjon.

## 337. Validering av møteplanleggeren (v1.218.761)

**Hva brukeren ser:** ingenting nytt i appen. Rapporten `docs/mote-validering.md` beskriver databruk, kandidater for fire faste scenarier, bekreftede svakheter og en kjøreløype for ekte Entur (GitHub Actions «Møte live»).

**Ikke verifisert:** alle ekte Entur-tall, manuell sammenligning og test på ekte telefon (ikke kjørt).

Onboarding: ingen brukerflate

## 338. Møteplanleggeren: live-resultater (v1.218.762)

**Hva brukeren ser:** ingenting nytt i appen. Valideringsrapporten har fått ekte Entur-tall for de fire scenariene og bekreftede feil (frist-søket gir «gå» altfor tidlig; en deltakers eget område kan ikke foreslås; alternativene er nesten like).

**Ikke verifisert:** rå reiseforslag (artefakt ikke lest), manuell sammenligning mot entur.no og ekte telefon.

Onboarding: ingen brukerflate

## 339. Møteplanleggeren: frist og gange alene (v1.218.763)

**Hva brukeren ser:** velger du «senest kl. …», får hver person den seneste avgangen som fortsatt rekker fram (ikke en time for tidlig). Er noen nær nok til å gå, står det «gå … til fots» i stedet for «vet ikke». Med frist er grunnen «minst samlet venting», ikke «tidligst felles ankomst». Står det «senere avganger ikke sjekket», feilet det andre søket.

**Ikke verifisert:** ekte Entur (om rene gangreiser kommer i svaret) — kjøres live av deg.

Onboarding: ingen ny kontroll; flaten er uendret

## 340. Møteplanleggeren: gangtid anslått fra avstand (v1.218.764)

**Hva brukeren ser:** er en deltaker nær nok til å gå (≤ 45 min og ikke lengre enn kollektiv), står det «gå 16:41 til fots (ca. 12 min)» også når Entur ikke gir en gangreise. Anslaget er sagt som «ca.», ikke målt. Møtested i en deltakers eget område kan dermed foreslås.

**Ikke verifisert:** live (kjøres på nytt av deg); anslaget bruker luftlinje × 1,3 og brukerens gangfart.

Onboarding: ingen ny kontroll; flaten er uendret

## 341. Møteplanleggeren: kandidatgenerering (v1.218.765)

**Hva brukeren ser:** forslagene er ulike steder i stedet for tre nesten like punkter: nær hver deltaker («nær Kari»), et knutepunkt mellom dere («knutepunkt mellom dere») og sentrum. Typen står dempet ved stedsnavnet, uten dom om hva som er best. Uten stopp i nærheten faller appen tilbake til sentrum (der det finnes), ellers tom liste.

**Ikke verifisert:** ekte stoppoppslag og om Bryn/Helsfyr dukker opp (kjøres live av deg); lyst tema.

Onboarding: ingen ny kontroll; flaten er uendret

## 342. Møteplanleggeren: utvalg etter rolle (v1.218.766)

**Hva brukeren ser:** sentrum og det største knutepunktet nær veien mellom dere kommer alltid med, sammen med et sted nær en av dere; alle opptil seks prøves hver gang. Under søket står «Leter … 3 av 6». Søket tar noe lenger tid enn før.

**Ikke verifisert:** live (kjøres av deg); om Bryn/Helsfyr nås (stoppoppslaget dekker 850 m); tidsbruk på mobilnett; skjermbilde (bare fremdriftslinja er ny).

Onboarding: ingen ny kontroll; flaten er uendret

## 343. Møteplanleggeren: samlet tid underveis med frist (v1.218.767)

**Hva brukeren ser:** med «senest kl. …» er toppgrunnen «minst samlet tid underveis» (reise + venting), og hvert forslag har tallet «samlet tid underveis N min» i bunnlinja. Steder med lang reise velges ikke lenger bare fordi ventetiden er kort. Uten frist uendret.

**Ikke verifisert:** live (kjøres av deg); svakt tredjevalg fjernes ikke.

Onboarding: ingen ny kontroll; flaten er uendret

## 344. Møteplanleggeren: siste live-resultat og oppsummering (v1.218.768)

**Hva brukeren ser:** ingenting nytt i appen. Valideringsrapporten har siste live-tall (samlet tid underveis) og en avsluttende oppsummering: hva som er rettet og live-verifisert, hva som fortsatt er svakt og hva som ikke er verifisert.

**Ikke verifisert:** rådata, entur.no, ekte telefon.

Onboarding: ingen brukerflate

## 345. Møteplanleggeren: validering av adresse- og stedsfeltene (v1.218.769)

**Hva brukeren ser:** under hvert stedfelt står det hva appen forstod («✓ Lillestrøm stasjon, Lillestrøm») eller hvorfor ikke (fant ikke, nettfeil, utenfor Norge, for kort tekst). Andre treff står som små valg («Ikke riktig? …»). Samme startsted for to personer sies. «Min posisjon» sier om den er avslått, utilgjengelig eller tok for lang tid. «Eget møtested» som ikke finnes stopper søket i stedet for å bli ignorert. «Finn møtested» er sperret til feltene er gyldige.

**Ikke verifisert:** ekte geokoder (hvor ofte første treff er feil; om 300 m-klyngen passer), ekte «Min posisjon»-dialog på iPhone, tastaturet foran feltene, lyst tema. Den sperrede «Finn»-knappen er ikke tydelig dempet på skjermbildet (ikke endret).

Onboarding: feilen står der du skriver (finner: ja, forstår: ja, verdi: ja); ingen egen introduksjon

## 346. Fokus: ett anbefalt kort per retning med «alle» (v1.218.770)

**Hva brukeren ser:** velger du «alle» og trykker Fokus, står det ett kort per retning du har avgang i (hjemover, mot sentrum, …), hver med sin første avgang du rekker og retningschipen nederst til høyre. Maks tre; resten foldet. Retninger uten avgang du rekker sies i en dempet linje. Én valgt retning: ett kort som før.

**Ikke verifisert:** ekte avganger/retningsdom, skjermhøyde på telefonen (tre kort fyller skjermen), lyst tema; kartet følger fortsatt ett kort.

Onboarding: chipen er den samme som på vanlige kort og kan trykkes for å velge retningen; ingen egen introduksjon

## 347. Fokus «alle»: ingen begrensning på antall retningskort (v1.218.771)

**Hva brukeren ser:** ett kort for hver retning du har avgang i, uten «N retninger til». Flere enn skjermen rommer: du ruller. Rekkefølgen er fast.

**Ikke verifisert:** hvor mange retninger som faktisk finnes på et ekte knutepunkt, og skrolling på telefon.

Onboarding: ingen ny brukerflate; ett skjult tak fjernet

## 348. Møteplanleggeren: autocomplete på steder og adresser (v1.218.772)

**Hva brukeren ser:** mens du skriver i et stedfelt (også «Eget møtested») dukker opptil 5 forslag opp under feltet; ett trykk velger og viser «✓ …». Skriver du fritt, virker valideringen som før. Lista åpnes ikke lenger hvis du forlater feltet før svaret kommer (gjelder alle steder i appen som bruker forslagslista).

**Ikke verifisert:** ekte Entur-forslag (stubbet i skjermbildet `docs/mote-validering/mobil-390-autocomplete.png`), iPhone-tastaturet foran lista, lyst tema. Blur-forsinkelsen (mutant M707) er ikke atferdsbundet av test; verdisjekken i `løs` beskytter valget uansett.

Onboarding: forslagene dukker opp der du skriver; ingen egen introduksjon

## 349. Fokus «alle»: kartet viser alle anbefalte reiser (v1.218.773)

**Hva brukeren ser:** like mange reiser på kartet som kort: hver linje i sin farge fra påstigning til endestopp, stoppene merket, gangrute til hvert anbefalt stopp, og kartet rammer inn alt. Én valgt retning: som før.

**Ikke verifisert:** selve kartet i ekte app (Entur/fliser/GPS nås ikke herfra), hvordan flere linjer ser ut oppå hverandre, lyst tema.

Onboarding: kartet sier nå det samme som kortene; ingen egen introduksjon

## 350. Fokus-kartets knapp ⇥/⇤ virker (v1.218.774)

**Hva brukeren ser:** ⇥ rammer inn ankomsten, ⇤ tar deg tilbake til deg + avgangsstedet — uansett hva som tidligere er valgt på den skjulte kartfokus-knappen. Vet appen ikke hvor linja ender, står det «Ankomst ukjent for denne linja» i kartet i stedet for stillhet.

**Ikke verifisert:** at dette er hele årsaken til at knappen ikke virket (funnet i koden, ikke observert); ekte kart. Prøv: åpne Fokus-kartet og trykk ⇥ to ganger.

Onboarding: knappen gjør det den lover; ingen egen introduksjon

## 351. Fokus: «ingen du rekker» forklart per retning (v1.218.775)

**Hva brukeren ser:** i stedet for «Ingen du rekker: mot Oslo sentrum · mot Gardermoen · ett bytte unna» står én linje per retning som sier om det er for sent (neste går 00:05, 3 min for sent) eller om ingenting går herfra nå. «Ett bytte unna» (en modus) er borte fra lista, og linjene vises ikke i «vis alt».

**Ikke verifisert:** minuttene mot ekte avganger og gangtid.

Onboarding: teksten forklarer seg selv; ingen egen introduksjon

## 352. Retningschipen øverst til høyre (v1.218.776)

**Hva brukeren ser:** retningschipen står øverst til høyre på alle kort som har den (anbefalt-kort, Fokus-kort, listerader), ikke nederst.

**Ikke verifisert:** lange chiptekster på ekte telefon.

Onboarding: chipen er den samme, bare flyttet; ingen ny introduksjon

## 353. «Underveis»-stripa nederst også i Reisekort/Auto (v1.218.777)

**Hva brukeren ser:** reisen du følger ligger som én stripe nederst, over menylinja, på alle skjermer — ikke lenger øverst inne i Reisekort-kortet. Før avgang, mens reisen står som «din reise» i avgangsraden, er stripa skjult (reisen står én gang). Kortstripa `#rk-chip` er ute av bruk; elementet er beholdt i HTML (ingenting slettes uten bevis).

**Ikke verifisert:** sammen med ekte kart/bunnark og «Fokusvisning · vis alt»-knappen på telefon (z-index, frihøyde). Skjermbildet `docs/mobil-390-stripe-nederst.png` viser stripa festet nederst på view-auto, men uten menylinje og med onboardingskjermen bak.

Onboarding: stripa er den samme, bare på ett fast sted; ingen ny introduksjon

## 354. Fokus: kortene sortert på minutter til avgang (v1.218.778)

**Hva brukeren ser:** med «alle» retninger og Fokus står kortet som går først øverst, deretter stigende på minutter. Like tider: knappenes rekkefølge. «Ingen du rekker»-linjene står under.

**Ikke verifisert:** rader som rekkes lenger ned på turen (bruker `rad.ms`).

Onboarding: rekkefølgen forklarer seg selv; ingen ny introduksjon

## 355. «Går du av et annet sted?» gjelder siste etappe (v1.218.779)

**Hva brukeren ser:** på en reise med flere etapper (73 → L2 → RE10) viser listen stoppene på siste etappe (RE10), ikke bussen. Valgt stopp gir ankomsttid fra samme tog. Én etappe: som før.

**Ikke verifisert:** ekte Entur-data; reiseløpet er ikke avkortet ved tidligere avstigning.

Onboarding: valget står der det alltid har stått, nå med riktige stopp; ingen ny introduksjon

## 356. Dato sammen med klokkeslett for reiser etter i dag (v1.218.780)

**Hva brukeren ser:** er avgangen eller ankomsten ikke i dag, står dagen sammen med klokkeslettet: «i morgen 07:22», «man 4. jan 01:22», ankomst over midnatt «i morgen 00:40». I dag: som før.

**Ikke verifisert:** lang dagtekst i trange rader på ekte telefon.

Onboarding: dagen står der klokkeslettet står; ingen ny introduksjon

## 357. Fokus: riktig rekkefølge og gult tall forklart (v1.218.781)

**Hva brukeren ser:** kortene står i rekkefølgen av tiden hvert kort viser (også når avgangen rekkes et annet sted). Er tallet gult (stram margin), står det en linje under som sier det: «Stramt: gå nå.»

**Ikke verifisert:** ekte avganger med endret avgangssted.

Onboarding: fargen har nå en forklaring på kortet selv; ingen ny introduksjon

## 358. Produktstrategien inn i repoet som hoveddokument (v1.218.782)

**Hva brukeren ser:** ingenting endres i appen. `docs/strategi.md` er hoveddokumentet for retningen (gjengitt uendret fra Claude Doc-en, rev 12), og `AGENTS.md`, `docs/produktretning.md` og `docs/plangrunnlag.md` peker til det. Utviklingens merknader (hvordan «begrunnet svar» forenes med «ingen dom», Ruter-dekning, fase-modellen) står adskilt nederst.

**Ikke verifisert:** at Claude Doc-en ikke endres senere; filen er et øyeblikksbilde.

Onboarding: ingen brukerflate

## 359. Fokus-kortet sier hvorfor (v1.218.783)

**Hva brukeren ser:** under tallet på hvert Fokus-kort står én dempet setning: «Tidligst framme (10:52) av avgangene du rekker.», «Første avgang du rekker, framme …», «Mest tid før du må gå av avgangene du rekker.» eller, når appen ikke bytter stopp for en liten gevinst, «Samme stopp som sist, så anbefalingen ikke hopper.» Den står bare når det fantes alternativer, og ikke når du står ved stoppet. Samme tekst som i anbefalingskortets fold (én definisjon). Tidligere sa folden «tidligst framme» også når ro-regelen hadde holdt anbefalingen igjen.

**Ikke verifisert:** at ordene forstås av brukere (ikke brukertestet); at valgt kriterium alltid er brukerens når «ikke samme reise» tvinger første-du-rekker; ekte data.

Onboarding: begrunnelsen står på kortet der avgangen vises, ingen egen introduksjon; finner/forstår/verdi: ja.

## 360. «Se etter» på én linje ved stoppet (v1.218.784)

**Hva brukeren ser:** når du står ved stoppet, står linjemerket, «mot Holmlia» og «plattform B» på samme linje øverst på kortet. Før lå plattformen i en rad lenger ned. Ingen ny tekst. Strategien har fått prinsippet «digital–fysisk reiseforståelse» som merknad 6.

**Ikke verifisert:** at «mot X» er det som står på bussens skilt; plattformens fysiske plassering (finnes ikke i Entur-dataene); ekte data, lys modus.

Onboarding: plattformen står ved linja den hører til; ingen egen introduksjon; finner/forstår/verdi: ja.

## 361. Enkel måling: fulgt med og uten Fokus (v1.218.785)

**Hva brukeren ser:** i Innstillinger, under anbefalingsregnskapet, en dempet linje når begge gruppene har minst 5 anbefalinger: «Med Fokus: 9 av 12 sannsynligvis fulgt · uten: 3 av 8.» Ingen endring i selve reisen. Lokalt, ingenting sendes. «Fulgt» er bekreftet tur (GPS, Ja eller valgt) — ikke at du trykket «Reis».

**Ikke verifisert:** ekte turer; om ombord-tolkningen bekrefter rutinemessig; at tallene sier noe om årsak (gjør de ikke); lys modus.

Onboarding: linja står først når den har noe å si og forklarer seg selv; ingen introduksjon; finner/forstår/verdi: ja for eieren/testeren.

## 362. Bil-modus: kartet slutter å lete etter holdeplass (v1.218.786)

**Hva brukeren ser:** etter «Ja, jeg kjører» viser kartet bare deg (prikk med kjøreretning) og følger deg til du rører kartet. Ingen holdeplasser, gangsti eller «beste holdeplass». Velger du ⛽ 🔌 osv., kommer nålene som før. «Jeg kjører ikke likevel» (eller 5 min stille) gir vanlig kart igjen med en gang. Gangsti-henting for anbefalte stopp stanser mens du kjører.

**Ikke verifisert:** ekte kjøring; fliser nås ikke fra sandkassen (bare logikk og kildebinding er testet); om flere hentinger enn de to jeg fant (`sikreGang` ved anbefalte stopp) kjører i bil-modus; lys modus.

Onboarding: ingen ny tekst; kartet slutter å vise noe som ikke gjelder deg; finner/forstår/verdi: ja.

## 363. Kjøremodus huskes og slutter av gange (v1.218.787)

**Hva brukeren ser:** etter «Ja, jeg kjører» står kjøremodus også etter omstart og bakgrunn, og den faller ikke av at du stopper (bensinstasjon, lading) — den slutter når du selv sier fra, eller når bilen har stått parkert i 3 min og du så går i 3 min. Tretimersgrensen telles fra siste bevegelse. Ingen nye tekster.

**Ikke verifisert:** ekte kjøring (kø, parkering); at tersklene er riktige; posisjon med låst skjerm; at kollektiv-overstyringen ikke slår feil.

Onboarding: ingen ny tekst; modusen gjør det brukeren allerede har sagt; finner/forstår/verdi: ja.

## 364. Bekreftet bil: appen tror ikke at du sitter på en buss (v1.218.788)

**Hva brukeren ser:** etter «Ja, jeg kjører» foreslår appen aldri at du er på en buss eller bane, selv langs en busslinje: ingen «Ser ut som du er på …», ingen Underveis-kort, ingen Fokus-fase «om bord». En tolkning appen alt hadde gjort slippes når du svarer. Din egen «Reis» og «Jeg kjører ikke likevel» er nyere beskjeder og vinner. Ingen nye tekster.

**Ikke verifisert:** ekte kjøring langs busslinje; hvor raskt ombord-tolkningen finner en tur igjen etter at kjøringen er over; posisjon med låst skjerm.

Onboarding: ingen ny tekst; appen holder seg til det brukeren sa; finner/forstår/verdi: ja.

## 365. Prikken glir jevnt i kjøremodus (v1.218.789)

**Hva brukeren ser:** i kjøremodus glir prikken jevnt langs kjøreretningen i stedet for å hoppe for hver GPS-oppdatering, og kartet følger den. Står du stille, mangler fart/retning eller posisjonen er gammel, står prikken stille. Maks fire sekunder fremskriving uten ny måling. Ny måling korrigerer mykt. Ingen nye tekster; «reduser bevegelse» gir som før.

**Ikke verifisert:** hvordan det føles i en bil (sandkassen har ingen GPS og ingen kartfliser); at 4 s / 30 fps / 0,5 s er riktige; batteriforbruk; at et hopp på 50 m ikke skjer ved vanlig kjøring; lys modus; `bil-nåler`-kartet (glir ikke).

Onboarding: ingen ny tekst; prikken oppfører seg som i andre kartapper; finner/forstår/verdi: ja.

## 366. Valhalla som map matching-lag: probe og anbefaling (v1.218.790)

**Hva brukeren ser:** ingenting. Ny manuell probe (`valhalla-matching-probe`) og `docs/valhalla-map-matching.md`. Foreløpig anbefaling: offentlig demoserver er ikke et sentralt lag (ingen driftsløfte, rate limit, posisjon til tredjepart); egen instans er en arkitekturbeslutning; «ombord langs linja» kan matches lokalt mot Enturs geometri.

**Ikke verifisert:** alt som krever ekte Valhalla. Proben kan ikke startes fra denne sesjonen; tallene i dokumentet står «ikke målt» til du har kjørt den i GitHub Actions.

Onboarding: ingen brukerflate.

## 367. Valhalla-probe: tallene inn i dokumentet (v1.218.791)

**Hva brukeren ser:** ingenting. `docs/valhalla-map-matching.md` har nå målte tall (kjøring 2026-12-30): endepunktet finnes, CORS er åpent, treff 90–100 % innen 15 m, men ca. 1 s latens på 30–60 punkter, så ikke sanntid. Anbefalingen (ikke sentralt lag) står.

**Ikke verifisert:** lite utvalg (én rute i Oslo, 5 kall per variant); tunnel, parallell vei, bane/trikk og vedvarende rate limit er ikke målt.

Onboarding: ingen brukerflate.

## 368. Stoppesteder: standarder og data kartlagt før eget symbolsystem (v1.218.792)

**Hva brukeren ser:** ingenting. Nytt dokumentasjonsnotat (`docs/stoppested-standarder.md`): hvordan N801 og NeTEx modellerer stopp og plattformer (med Oslo-eksemplene Solli plass, Mortensrud, Nationaltheatret), hva Entur eksponerer, hva appen allerede henter, og fem uavhengige akser som grunnlag for en visuell grammatikk. Knutepunktklassene (nasjonalt/regionalt/lokalt) finnes hos Statens vegvesen, ikke i Enturs register.

**Ikke verifisert:** kilder på Entur Confluence, Linje, Ruter, vegvesen.no og OSM-wiki ble ikke nådd (nettverket) og er merket i notatet; enum-lister er fra oppsummering; utfylling av leskur/stopptype/innganger i Oslo er ikke målt.

Onboarding: ingen brukerflate.

## 369. Probe av stoppestedsregisteret for hele Norge (v1.218.793)

**Hva brukeren ser:** ingenting i appen. Ny manuell workflow «Stoppested-probe» (`scripts/maal-stoppested-norge.mjs`) som måler hva Entur faktisk har utfylt av stoppestedstype, leskur/utstyr, byttevekting, tilgjengelighet, innganger og felt, totalt og per fylke, og leser enum-listene fra OpenAPI. «Mangler» er aldri 0; fylker med under 30 stopp får ingen prosent.

**Ikke verifisert:** selve kjøringen (Entur nås ikke herfra; workflowen kan ikke startes fra denne sesjonen); at REST-lista svarer slik skriptet antar (derfor tolerant tolkning og lagret råprøve); at svaret har et fylkesfelt (ellers «ukjent», og neste runde må bla fylke for fylke).

Onboarding: ingen brukerflate.

## 370. Stoppested-probe rettet etter første kjøring (v1.218.794)

**Hva brukeren ser:** ingenting i appen. Første kjøring av «Stoppested-probe» ga gyldige enum-lister og felt, men ugyldige landstall: paginering brukte `page`, Entur bruker `skip`+`count`, så de samme 500 radene ble hentet 400 ganger uten at proben sa fra. Rettet med `skip`/`count`, dupliseringsvakt (samme side to ganger er en feil), deduplisering på id og «grense nådd» som feil. Fylke leses nå fra kommunereferansen, `keyList` brukes, `compassBearing` måles, overordnede steder tolkes, og stopp hentes også per type (metro, trikk, jernbane, ferje). Notatet er rettet: plattformens retning (`compassBearing`) finnes, `weighting` har fire verdier, enum-listene er bekreftet.

**Ikke verifisert:** at `skip`/`count` gir distinkte sider på ekte API-et (neste kjøring viser det); hva `compassBearing` betyr; alle landsandeler (utvalget på 500 rader er ikke representativt).

Onboarding: ingen brukerflate.

## 371. Stoppested-probe: landstallene inne, loggutskrift og leskur rettet (v1.218.795)

**Hva brukeren ser:** ingenting i appen. Kjøring 2 av proben ga gyldige landstall (58 121 stoppesteder, 102 007 plattformer) og er ført inn i `docs/stoppested-standarder.md`: 94 % er bussholdeplasser, vekting skiller bare ca. 300 steder fra standardverdien, plattformens retning (`compassBearing`) finnes på 55 %, leskur på 8 %, trinnfri tilgang er ukjent for 92,5 %, og ingen steder har innganger eller gangforbindelser. Loggen kuttet fylker, typer og eksempler, og leskur-fordelingen var feil lest. Proben skriver nå en kompakt utskrift (én linje per fylke og stoppestedtype, under 40 000 tegn), leser leskur riktig, teller utstyr den ikke kjenner igjen (med rå eksempler), teller verdiene til `TAG-n-name` og navngir fylkene.

**Ikke verifisert:** hva de ca. 14 000 ukjente utstyrsoppføringene og `TAG-n-name`-verdiene er (neste kjøring viser det), fylkesfordeling for de avkortede fylkene, hva `compassBearing` betyr.

Onboarding: ingen brukerflate.

## 372. Stoppested-probe kjøring 3: fylker, typer, skilt og TAG-verdier i notatet (v1.218.796)

**Hva brukeren ser:** ingenting i appen. Notatet `docs/stoppested-standarder.md` har nå tall per fylke og stoppestedtype. Hovedfunn: registerets fyllegrad varierer enormt (plattformretning 93 % i Rogaland, 9 % i Troms; leskur 42 % i Rogaland, 2 % i Nordland; trinnfri tilgang kjent for 84 % i Buskerud, 0 i Troms), jernbanestasjoner har ingen plattformretning, og de ca. 14 000 «ukjente utstyrene» er skiltet `GeneralSign` med kode 512, samme nummer som N300-skiltet for holdeplass buss. `TAG-n-name` er interne redigeringsmerker, ikke knutepunktklasser, så klassen må hentes fra NVDB. Dokumentasjon, ingen kodeendring.

**Ikke verifisert:** om andre skiltkoder enn 512 finnes (bare tre eksempler sett); hva `compassBearing` betyr; om forskjellene mellom fylker er registrering eller virkelighet.

Onboarding: ingen brukerflate.

## 373. NVDB-knutepunktklasse undersøkt: finnes, men tynn (v1.218.797)

**Hva brukeren ser:** ingenting i appen. Statens vegvesens register har klassen nasjonalt/regionalt/lokalt for kollektivknutepunkt og en nøkkel til stoppestedregisteret. Men det er bare 273 knutepunkter i landet, 141 har nivå og 43 har nøkkelen; innholdet speiler vegnettet (Oslo S er nasjonalt, Bergen og Trondheim S er ikke registrert slik). Regional betydning forblir derfor utelatt i den visuelle grammatikken. Dokumentasjon, ingen kodeendring.

**Ikke verifisert:** kobling for de 230 uten nøkkel; om registeret fylles ut senere.

Onboarding: ingen brukerflate.

## 374. Måling: skiller egne tall knutepunkter fra holdeplasser? (v1.218.798)

**Hva brukeren ser:** ingenting i appen. En ny probe (`Stopp-trafikk-probe`, startes manuelt i GitHub Actions) måler linjer, transportmåter og avganger per stopp for Vegvesenets kjente knutepunkter mot et seedet utvalg vanlige holdeplasser i alle fylker, og regner ut om tallene skiller dem. Først ved et ja vurderes en nøktern linje på stopperaden. Dokumentasjon og målescript.

**Ikke verifisert:** selve målingen (sandkassen når ikke api.entur.io); at fasiten (ca. 43 steder, skjevt mot Vestland og Trøndelag) er nok; at en hverdagsmorgen representerer betydning; at Journey Planner gir avganger for et fremtidig vindu slik antatt.

Onboarding: ingen brukerflate.

## 375. Stopp-trafikk-proben kjørt: egne tall skiller ikke godt nok (v1.218.799)

**Hva brukeren ser:** ingenting i appen. Målingen av om linjer, transportmåter og avganger skiller Vegvesenets knutepunkter fra vanlige holdeplasser ga et nei til «betydning»: linjer skiller middels (55 % av knutepunktene over kontrollens p90), modustallet er sirkulært, og avganger måler byen, ikke stedet (et vanlig Oslo-stopp har flere morgenavganger enn et nasjonalt knutepunkt i bygda). Regional betydning forblir utelatt. Dokumentasjon, ingen kodeendring.

**Ikke verifisert:** relativ måling mot nabostopp; en bredere fasit (Oslo S, Bergen, Stavanger, Tromsø mangler).

Onboarding: ingen brukerflate.

## 376. Stopptype ved stoppnavnet på Auto-tavla (v1.218.800)

**Hva brukeren ser:** under stoppnavnet i overskriften står nå, først på faktalinja, ett dempet ord når stedet er noe annet enn en vanlig bussholdeplass: «jernbanestasjon», «T-banestasjon», «busstasjon», «trikkeholdeplass», «ferjekai», «havn», «lufthavn». Vanlige holdeplasser (94 % av stoppene) har ingenting, og ordet står heller ikke når navnet allerede sier det («Måløy ferjekai»). Før registeret har svart (ett oppslag per stopp, samme som plattformkoden) står bare navnet, som før. Linjehøyden er uendret (32 px målt, 390 px, mørk modus).

**Ikke verifisert:** at ekte registersvar har typen i den formen proben viste (første ekte prøve er på deployet), lys modus, selve tavla med ekte data (sett i en prøveside med appens CSS, ikke hele Auto-visningen), ordvalget i øret (ferjekai/fergekai).

Onboarding: finner: ordet står ved navnet, på stedet brukeren allerede ser; forstår: ett vanlig ord, ingen forklaring trengs; verdi: skiller stasjon og kai fra en vanlig holdeplass der det betyr noe, uten støy for de fleste.

## 377. Leskur og holdeplasskilt på avgangsdetaljene (v1.218.801)

**Hva brukeren ser:** når en avgang er valgt, står det en dempet rad under avgang- og ankomstcellene for plattformen du skal til, når registeret har oppgitt noe: «leskur, åpent, med sitteplass · holdeplasskilt», «leskur, lukket» eller «holdeplasskilt». Er ingenting oppgitt (de fleste plattformer utenom Rogaland), finnes ikke raden, og appen sier aldri «ingen leskur». Raden er én linje på 390 px og flytter ikke cellene (målt, mørk modus, prøveside med appens CSS). Spørringen for avgangstavla henter nå også plattformens id og stopp-id (ellers kan plattformen ikke kobles til registeret).

**Ikke verifisert:** ekte registersvar for en plattform med leskur (formen er tatt fra landsmålingen), at raden kommer med ekte avgangsdetaljer (testet med fikstur), lys modus, hvor ofte raden er synlig der du bor (leskur 8 % av plattformene i landet, 42 % i Rogaland, 2 % i Nordland).

Onboarding: finner: raden står rett under avgangen, der plattformen allerede er nevnt; forstår: vanlige ord, ingen koder; verdi: du vet hva du kommer til og hva du skal se etter, uten tomme løfter der registeret ikke vet.

## 378. Stopptype på tavlerader fra et annet stopp (v1.218.802)

**Hva brukeren ser:** rader som kommer fra et annet stopp enn det i overskriften sier nå hva slags sted det er: «fra Oslo S jernbanestasjon · 5 min å gå», «fra Majorstuen T-bane og trikk T-banestasjon · 12 min å gå». Vanlige bussholdeplasser og navn som alt sier det («fra Måløy ferjekai») er uendret. Raden er like høy (17 px) bortsett fra at et svært langt navn pluss ordet kan bryte til to linjer (38 px, målt på 390 px, mørk modus, prøveside). Plattformens retning er ikke bygd (se standarddokumentet: tallets betydning er ikke undersøkt).

**Ikke verifisert:** ekte registersvar for nabostopp, lys modus, hvor travelt det blir i tette byer med mange naborader.

Onboarding: finner: ordet står i «fra …»-merket der brukeren allerede leser hvor raden kommer fra; forstår: ett vanlig ord; verdi: skiller tog og ferje fra en buss rundt hjørnet før du velger raden.

## 379. Retning-probe: hva betyr plattformens retningstall? (v1.218.803)

Ingen brukerflate. `scripts/maal-retning.mjs` og manuelt workflow «Retning-probe» sammenligner retningstallet (`compassBearing`) med kjøreretningen mot neste stopp på turene, i fire sektorer og åtte kasser, per type og fylke. Tolkning bare ved klar topp (≥ 60 %). Resultatet er ikke kjørt ennå (sandkassen når ikke api.entur.io); først når det er ført inn kan en retningspil på plattformraden vurderes.

Onboarding: ingen brukerflate

## 380. Retning-probe kjørt: retningstallet er kjøreretningen (v1.218.804)

Ingen endring i appen. Målingen viste at plattformens retningstall (`compassBearing`) følger kjøreretningen mot neste stopp (89 % «samme» av 221 avklarte; T-bane 91,5 %, trikk 94 %, buss 85 %). Begrensninger: 47 % av plattformene (64 % av busstoppene) ga «uten neste stopp» med ukjent årsak, og tallet er dominert av Oslo. En retningspil er dermed forsvarlig å bygge med teksten «bussen kjører mot …»; den er ikke bygd.

Onboarding: ingen brukerflate

## 381. Retning-probe: årsak til manglende kurs (v1.218.805)

Ingen brukerflate. Proben (`scripts/maal-retning.mjs`) rapporterer nå hvorfor en plattform ikke ga kurs: ingen avganger, turen mangler kall, plattformen ikke på turen, siste stopp, neste stopp under 30 m, eller ukjent plattform i Journey Planner. Utvalget er uendret, så tallene kan sammenlignes med forrige kjøring. Ikke kjørt ennå; avgjør om en retningspil er verdt å bygge nå eller om spørringen må rettes først.

Onboarding: ingen brukerflate

## 382. Retning-probe: årsakene ført inn (v1.218.806)

Ingen endring i appen. Av plattformene uten kurs hadde 92 % ingen avganger de neste 24 timene (døde plattformer i registeret), 8 % manglet turkall (bare buss), ingen var siste stopp eller id-forskjell. Blant plattformer med avganger ga 93 % en kurs. Lav dekning er altså en egenskap ved registeret, ikke en feil i målingen. En retningspil vil vises der registeret har retningstallet (ca. 55 % av plattformene nasjonalt, målt over alle); andelen blant aktive plattformer er ikke målt. Pilen er ikke bygd.

Onboarding: ingen brukerflate

## 383. Kjøreretning på plattformen (v1.218.807)

**Hva brukeren ser:** på avgangsdetaljene, under leskur/skilt-raden, en dempet rad når registeret har plattformens retningstall (målt til å være kjøreretningen, §380): «bussen kjører mot nordøst ↗ · videre mot Majorstuen · sett fra veien du kommer gående: mot høyre». Ordet bruker kjøretøyet (bussen/trikken/T-banen/toget/båten). «Videre mot» er turens neste stopp ved navn, og «sett fra veien du kommer gående» (bort fra deg / mot høyre / mot deg / mot venstre) står bare med god posisjon og over 30 m. Mangler et ledd, utelates det; uten retningstall finnes ikke raden. Pilen er en tynn linjepil, nord opp, og forveksles ikke med den fylte «mot stoppet»-pilen. På 390 px (mørk, prøveside med appens CSS): 14 px med bare ord og pil, 30–45 px med alle ledd (brytes mellom leddene), cellene over flytter seg ikke.

**Ikke verifisert:** ekte registersvar i nettleseren; at «mot høyre» leses riktig på stedet (regning testet, ikke opplevelsen); at turens neste stopp finnes for alle avganger; relativ retning med ekte posisjon (grå/for nær testet som kildebinding, ikke i kjørende app); lys modus; hvor ofte raden er synlig (retningstall på ca. 55 % av plattformene).

Onboarding: finner: raden står rett under avgangen der plattformen allerede er nevnt; forstår: kjøretøyets egne ord og et stedsnavn du kan lese på skiltet, uten kompass; verdi: du vet hvilken side av veien du skal stå på og hvilken vei bussen kommer.

## 384. Hakking etter registeroppslagene: samlet omtegning (v1.218.808)

Meldt: «appen er hakkete og lite responsiv», overalt og ved oppstart, etter dagens endringer (v1.218.800–807). Hypotese fra koden, målt på ren-funksjonsnivå (ikke i hele appen): hvert registersvar (stopptype, leskur, retning) kalte sin egen omtegning av hele tavla/overskriften/avgangsdetaljene. Måling med 8 stopp som svarer tett: **8 omtegninger** før, nå **1** per distinkt skjerm (samlet etter 150 ms) og **ingen** når svaret ikke har noe synlig nytt (vanlig buss uten kode, leskur eller retning). Parsing av et stort stopp (300 plattformer, syntetisk utstyrstre): **20,8 ms → 3,0 ms** (utstyr leses i én gjennomgang i stedet for to). Skjermene sender stabile funksjoner (`_tegnBodyNytt`, `_tegnWhereNytt`, `renderSelected`) slik at samlingen virker; en senere skjerm som ber om et stopp som er på vei, blir også tegnet.

**Ikke verifisert:** at dette er det du merker på telefonen (målt på funksjonsnivå i Node, ikke antall omtegninger/long tasks i hele appen i nettleser, og ikke på iPhone/Android); ekte størrelse på Enturs svar; andre årsaker (kartet, GPS-oppdatering, tavla som tegnes hvert sekund var tung fra før). Hvis det fortsatt hakker: fortell hvilken skjerm og hva du gjør rett før.

Onboarding: ingen brukerflate

## 385. Rettet: avgangskortene tegnes igjen (v1.218.809)

**Hva som var galt (min feil, v1.218.802):** stopptypen på «fra <stopp>»-merket leste `x.call._fra.id` også for anbefalt-kortet fra EGET stopp, der `_fra` ikke finnes. Det kastet en TypeError i radtegningen, og kortet/lista med avganger ble ikke tegnet. Reprodusert først (rød test: anbefalt-kort uten `_fra`, uten `call`, med «ca.»-gang og «rekker ikke» kastet), deretter rettet: typen leses bare når raden kommer fra et annet stopp enn overskriften (der `_fra` alltid finnes). Ordet står i overskriften for eget stopp, så ingenting mistes. Ny vern-test (`tests/tavleRadVern.test.js`) kjører de vanlige radformene (egen rad, anbefalt-kort, nabo-rad, endret sted, innstilt, uten call/herNavn) og krever at ingen kaster.

**Ikke verifisert:** at dette er det du så (jeg reproduserte kastet på akkurat anbefalt-kortet, men har ikke sett din skjerm); lys modus. Feil 2 («Kjører du bil?» til en som går) er ikke rettet her; den undersøkes for seg.

Onboarding: ingen brukerflate (feilretting; skjermen er som den var før v1.218.802)

## 386. «Kjører du bil?» spørres ikke lenger av en som går (v1.218.810)

**Funn (simulert, ikke på ekte telefon):** Kalman-filteret matet med et gående spor (1,3 m/s, 1 fiks/s, normalfordelt GPS-støy, 200 kjøringer per nivå, faste frø) ga «i fart» (≥ 10 km/t) i 90–100 % av 60-sekundersturene, også ved ±5–10 m nøyaktighet (180/200 og 198/200); maksfart opp til 6–13 m/s. Filterets fart er en differanse mellom støyete posisjoner, men `iFart` og `gangGjelder` tok den som dom på ett øyeblikk. Det ga «Kjører du bil?» til en som går, og at tavla kunne veksle mellom gangtid/«rekker» og «i fart — viser ikke hva du rekker til fots» (sannsynlig medvirkende til «hakkete»; ikke målt i hele appen).

**Rettelse:** ny ren `src/vedvarendeFart.js`: fart = forflytning minus 1,5 × nøyaktigheten, og den må holde i hele sporet og i begge halvdeler (minste teller), ≥ 8 s, ≥ 4 fikser, ferske fikser, nøyaktighet ≤ 40 m; ellers `null` = vet ikke, og det er IKKE «i fart». `hvorErDu()` sender den inn i `fartFakta` (4. argument); `fartMS` (filterets) er uendret for turmatching. «Om bord» og fast sted gjelder som før.

**Målt etterpå:** gående, stillestående og 2 m/s: 0 falske tilbud ved ±5–20 m (også med tapte fikser); ≤ 5 % ved ±35 m; 0 ved ±65–100 m (da «vet ikke»).

**Kostnaden, sagt høyt:** kjøring oppdages bare med god GPS: 8 m/s (29 km/t) innen 15 s ved ±5–10 m; 5 m/s (18 km/t, bybuss) bare ved ±5 m, og da er den «i fart» i bare ca. 38 % av sekundene (tilbudet kan flakke); ved ±20 m eller dårligere oppdages ikke 5 m/s, og 8 m/s sjelden. Å la en gående slippe spørsmålet veier tyngre; «Alltid på» i innstillingene og «Ja»-knappen finnes for resten. Tersklene er hypoteser fra simulering, ikke kalibrert på ekte spor; ekte GPS-støy er korrelert og kan avvike fra det simulerte. Mulig neste steg: lengre vindu fra `posTrailLang` for stabil oppdagelse av lav fart.

Onboarding: finner — spørsmålet kommer bare når du faktisk beveger deg fort (ingenting å finne som gående); forstår — uendret tekst «Kjører du bil?» med de samme to valgene; verdi — gående slipper et irrelevant spørsmål og tavla står rolig med gangtid.

## 387. Fokus-kartet: fire trinn på én knapp (v1.218.811)

Bestilt med fire skjermbilder: «en firedelt inndeling av zoom-knappen når Fokus er på». Valgt: én knapp som sykler deg og gangen → plattformen → hele reisen → ankomsten (tidligere bare avgang ⇄ ankomst). Knappen står der ⇥ sto, viser tallet 1–4, og teksten (title/aria) sier hva neste trykk viser. Trinn som ikke kan tegnes (ingen plattformdata, ukjent linje/mål: bygd, ferge, flex) hoppes over med en lapp og en prikk på knappen. Se `docs/kartregler.md` (Fokus-kartet har fire trinn).

**Sett på skjermen:** selve knappen i det ekte verktøylaget (mørk modus, 390 px): tallene 1–4, «aktiv»-tilstand fra trinn 2, prikk når trinn hoppes over (8 tilstander). **IKKE sett:** de fire kartutsnittene i hele appen (krever mocket Entur med linje, avgang og plattformer; sandkassen når ikke Entur eller fliser), lys modus, og at plattformzoom 18 ser bra ut på ekte plattformdata. Rammene er testet som rene funksjoner og bundet til auto.js med kildetester; flere av auto.js-mutantene fanges bare av kildetester (strenger), ikke av en kjørt skjerm.

Onboarding: finner — knappen står på samme plass som ⇥ og sist; forstår — tallet sier hvor i de fire du er, teksten hva neste trykk viser, og lappen sier hva som hoppes over; verdi — hvor jeg er, plattformen, hele turen og ankomsten ett trykk unna, uten å panorere.

## 388. Fokus-kartet: femte trinn, ankomststoppet i detalj (v1.218.812)

Bestilt: «et femte zoomtrinn som viser ankomststoppet i detalj». Etter «ankomsten» (trinn 4, de siste stoppene) zoomer kartet inn på selve stoppet du skal av på: stoppet + plattformene når de er kjent (zoom opptil 18, som avgangsstoppet i trinn 2), ellers stoppet alene på gangnivå (17). Plattformene hentes én gang per stopp. Mangler koordinat hoppes trinnet over med lappen «Ankomststoppet ukjent for denne linja» og prikk på knappen. Rekkefølgen: deg → plattformen → hele reisen → ankomsten → ankomststoppet → tilbake. Knappen viser 5 og teksten «vis ankomststoppet» / «vis deg og gangen». Se `docs/kartregler.md`.

**Sett:** knappen i det ekte verktøylaget (ikon, tekst og tilstander for alle 5 trinn; med og uten ankomststopp). **IKKE sett:** de fem kartutsnittene i hele appen (Entur/fliser ikke nåbare herfra), lys modus, plattformzoom på ekte data, og om ankomststoppets plattformer er kjent i tide (henting skjer først når Fokus-kartet er aktivt: første gang du trykker deg dit kan du se stoppet alene før plattformene dukker opp). Kildetestene binder auto.js; 2 mutanter overlevde først og er bundet nå.

Onboarding: finner — samme knapp, ett trykk etter «ankomsten»; forstår — tallet 5 og teksten «vis ankomststoppet», lapp hvis det hoppes over; verdi — se hvor jeg går av, og hvordan stedet ser ut, før jeg er framme.

## 389. Lengre måleperiode: sakte kjøring oppdages stabilt (v1.218.813)

**Bakgrunn:** v1.218.810 (§386) stoppet «Kjører du bil?» for gående, men prisen var at 5 m/s (18 km/t, bybuss) bare ble oppdaget ved ±5 m og da flakket («i fart» 38 % av sekundene). Det korte vinduet (≈ 11 s) ser for lite forflytning mot støyen.

**Rettelse:** `vedvarendeFart(spor, nå, lang)` tar nå også et langt vindu, `sporVindu(posTrail, posTrailLang)` (150 s; gjenbrukt fra trail.js), med samme regel (forflytning minus 1,5 × nøyaktighet, minste av hele og halvdelene; midtpunkt etter tid), ≥ 30 s og ≥ 4 fikser, nøyaktighet ≤ 25 m. Fart = største av kort og lang. Er det korte vinduet trygt sakte (god GPS, øvre grense under 2 m/s), slår ikke det lange til (vern mot at «i fart» henger etter stopp).

**Målt (simulert, 1 Hz, faste frø, 40–60 kjøringer):** gående, stille og 2 m/s: 0 falske ved ±5–20 m, også over 5 minutter. 5 m/s oppdages ved ±10 m innen ca. 30 s og ±20 m innen ca. 41 s og er «i fart» i 99–100 % av sekundene etterpå (var flakkende/uteblitt); ±5 m: stående (var 38 %). 3 m/s (11 km/t, like over terskelen) oppdages nå i ca. 80 % av turene ved ±10 m (var under 10 %), men er et grensetilfelle og ikke lovet. «Går av bussen»: «i fart» slipper innen ca. 30 s ved ±5–20 m. Ved ±35 m ga det lange vinduet falske (3–7 av 60), derfor grensen på 25 m (dårligere GPS: kort vindu som før, eller «vet ikke»).

**Kostnad og det jeg ikke vet:** første deteksjon av sakte kjøring tar 30–45 s; «i fart» kan henge ca. 30 s etter stopp (mer ved dårligere GPS, opptil det lange vinduets lengde). Simulert støy er ukorrelert; ekte GPS har korrelert støy og drift i gatekløfter, noe som kan gi lengre feil i det lange vinduet. Ikke prøvd på telefon. Tersklene (150 s, 30 s, 25 m, 2 m/s) er valgt fra simuleringen, ikke kalibrert på ekte spor.

Onboarding: finner — ingenting å finne (spørsmålet og «i fart»-teksten vises bare ved reell fart); forstår — teksten «Kjører du bil?» er uendret; verdi — sakte buss/bil gir et stabilt tilbud i stedet for et som flakker eller uteblir, og gående slipper det fortsatt.

## 390. Gangveien tegnes også når stoppet er under 120 m unna (v1.218.814)

Rapportert med skjermbilde (Lønnerud, valgt sted «Baklia 5», «gåtid: 2 min», buss om 19 min): «hvorfor ingen anbefalt gangvei her?». Funnet i koden: `ensureApproach` hentet og tegnet ingen rute under `AT_STOP_M` (120 m luftlinje, «du er allerede ved stoppet»). 2 min gange er ca. 90–150 m luftlinje, altså rundt grensen. To ulike fakta hadde delt ett tall: «du er ved stoppet» (fase, ingen gangbuffer, «du er ved»; 120 m, uendret) og «en rute er støy» (nå eget tall `RUTE_MIN_M` = 40 m, `src/api/approach.js`). Er stoppet 40–120 m unna, hentes og tegnes nå gangruta (målt Valhalla/Entur, ellers kordelinje som før) med «gåtid»-lappen; under 40 m som før ingenting. Svingtekster kan nå også komme på korte turer; gangtiden blir målt i stedet for «ca.» på korte turer.

**IKKE bekreftet:** at din situasjon var akkurat dette (jeg kjenner ikke luftlinja Baklia 5 → Lønnerud; var den over 120 m, er årsaken noe annet: ruta ikke hentet ennå eller fetch feilet, og loggen `gangrute: …` viser det). IKKE sett på skjermen i hele appen (Entur/Valhalla/fliser ikke nåbare); rettelsen er en grense i `ensureApproach`, testet rent (90 m gir rute og ett kall, 38 m ingen, 42 m rute) og med 5 mutanter.

Onboarding: finner — gangveien står på kartet som ved lengre avstand; forstår — samme strek og «gåtid»-lapp; verdi — veien fram til et stopp 1–2 min unna synes, ikke bare minuttallet.

## 391. Avgangsdetaljer, etappe A: «rekker ikke» i stedet for «passert», og gangen sies én gang (v1.218.815)

Bestilt: Avgangsdetaljer har for mye informasjon samtidig, særlig ved flere etapper; må henge sammen med Reisekort og Auto-rute. Fire ekspertagenter (informasjonsarkitektur, flyt mot Reisekort/Auto-rute, flerstegsreiser, produktvokter) kartla skjermen: 12–15 blokker, ca. 1,8–2 skjermhøyder for 2 etapper (anslag fra CSS, IKKE målt), samme fakta 3–4 ganger, og to etappemodeller. Retning (godkjent): Reisekort/Auto-rute eier valget, Avgangsdetaljer blir en forlengelse med samme linje + én «neste handling» + etappestripe, Underveis låner samme modell. Levert i trinn; dette er etappe A.

Gjort nå: (1) Skjermbildet viste «TIL AVGANG 16 min» over «gå senest 12:53 · passert for 10 min siden». Regnestykket stemte (13 min gange til stoppet + 13 min videre = 26 min, bussen om 16), men «passert» leste som en motsigelse. Nå: «rekker ikke · mangler 10 min». Den mistenkte dobbelttellingen av gangen (D2) er IKKE en feil i dette tilfellet: tallene stemmer med to etterfølgende gangetapper. (2) «+ gå N min til X» sies ikke lenger to ganger når reiseplanen står åpen (første rad i reiseløpet sier det). Én definisjon: `reiseplanÅpen`.

Neste etapper (egne planer): B felles `avgangsModell`/`reiseLinje` med kortet; C etappestripe + neste handling + «ryker byttet» bare ved stramt; D REIS uten skroll + «Lagre ▾».

**IKKE verifisert:** skjermhøyder (anslag), sett på ekte skjerm (bare tekst endret, testet rent + 5 mutanter).

Onboarding: finner — samme sted som før; forstår — «rekker ikke · mangler 10 min» sier hva tallet betyr; verdi — ingen to motstridende tider i samme blokk.

## 392. Avgangsdetaljer B–D: reiseplanen på én linje, «ryker byttet» bare når det haster, én «Lagre ▾» (v1.218.816)

Bestilt som fortsettelse av §391 («ta alt i en runde»). Valg fra brukeren: stripe + neste etappe, «ryker» bare ved stramt, én «Lagre ▾».

Gjort: (1) Reiseplanen er alltid en lukket fold, også ved flere etapper. Linja på folden er sammendraget (`reiseSammendrag`, `src/ui/reiselop.js`): linjene med →, det DÅRLIGSTE byttet når det er «stramt» eller «rekker du ikke» (gult/rødt, synlig uten å åpne; linja brytes i stedet for å avkortes), og reisetiden. (2) «Ryker byttet: neste L2 …» står åpent bare når byttet er stramt/rekker ikke, når det ikke finnes ny avgang innen 2 t, eller når marginen er ukjent; ved god tid ligger den i en fold «hvis byttet ryker» (ingenting fjernet). (3) De fire lagre-knappene (lagre avgang, reiseplan, neste etappe, generisk reise) ligger i én fold «Lagre ▾» under REIS; tittelen viser lagret-status. (4) Én definisjon av byttet: `_byttData` leses av bytteraden, ryker-porten og sammendraget. (5) `reiseplanÅpen = isTransfer && _foldÅpen` (fra §391) følger nå faktisk fold-tilstand.

Ikke gjort, med grunn: B «felles `avgangsModell`/`reiseLinje` med kortet» (intern omskriving, ingen synlig effekt, ca. 55 kildeleste tester); linje-stripa øverst (`chipBadges`) fantes allerede. Fokus-pillen «skjul igjen» som dekker REIS-raden i Fokusvisning er en egen sak.

Målt (390 px, mørk, statisk fikstur med ekte `reiselop`-HTML og bygd CSS, ikke fullappen): lukket fold 39 px (god tid) / 57 px (stramt, linja brytes); åpen fold 282 px (god tid, ryker foldet) mot 314 px (stramt, ryker åpen). «Før»-høyde for hele skjermen er IKKE målt (1,8–2 skjermhøyder var et anslag). Sett ikke i hele appen (Entur nås ikke herfra).

Onboarding: finner — reiseplanen og «Lagre» ligger der knappene lå, nå som folder med sammendrag/status; forstår — linja sier «bytte på Hauketo stasjon: stramt» uten å åpnes; verdi — bare det som haster står åpent, resten er ett trykk unna.

## 393. Fokus-knappen dekker ikke REIS-raden på Avgangsdetaljer (v1.218.817)

Rapportert med skjermbilder (13:02): den flytende pillen «Fokusvisning · skjul igjen» (`position:fixed`, bunn) lå oppå REIS / forrige / neste. På Reisekort sto knappen allerede i kortets topplinje (kortform ◐ / ☰); `plasserFokus` (`src/fokus.js`) kjente bare `v-auto`. Nå flyttes den på `v-selected` til `#v-selected .screen-header`, foran ⋮, i kortformen (`fokus-stripe-ark`); hele ordlyden ligger i aria-label/tittel. Forlater du skjermen, går den tilbake til siden (flytende som før) eller til Reisekort-toppen.

Målt på statisk fikstur (390 px, mørk, bygd CSS): pillen 32×32 px i toppraden, `position:static`, overlapper ikke `.cta-row`. IKKE sett i hele appen med ekte navigasjon (Entur nås ikke herfra). Toppraden er smal (tilbake, tittel, pille, ⋮): på 390 px rommer den alle fire i fiksturen; kortere skjermer er ikke prøvd.

Onboarding: finner — Fokus-knappen står i toppen som på Reisekort; forstår — ◐ = Fokus, ☰ = alt (aria-label sier «Fokusvisning · skjul igjen»); verdi — REIS-raden er fri.

## 394. «Destination» gir ikke mening: målet får et ekte navn eller «målet ditt» (v1.218.818)

Rapportert med skjermbilde (15:04): «→ Destination plattform 8», «ved Destination», «Gå 7 min til Destination». «Destination» er Journey Plannerens plassholder for et koordinat-mål uten navn; `dir.to` var selv plassholderen, så navnet lekket gjennom alle lesere. Nå én definisjon, `målNavn()` / `MÅL_ORD` (`src/stopId.js`): tomt og plassholderen (uavhengig av store bokstaver; «Destination vest» er et ekte navn) gir «målet ditt». Brukt i sammendragets «til», «ankommer»-etiketten, «ved …»-knappen, reiseløpets siste gangrad og kartlappen (`selected.js`). Ankomstsporet («plattform 8», som hører til stoppet du går av på) står ikke lenger ved «målet ditt».

**IKKE funnet:** hvilken inngang som setter `dir.to = 'Destination'` (kandidater: lagret/delt reise, Utflukt/Utforsk-mål, plan-ledd). Rettelsen er på leserne; kilden kan spores når du sier hvordan du kom til avgangen. Andre visninger enn `selected.js` (Tavla, Reise, Underveis) er ikke gjennomgått for rå `dir.to`. IKKE sett i hele appen.

Onboarding: finner — samme steder som før; forstår — «målet ditt» er et ord alle leser; verdi — ingen plassholder i det som skal være klokkeklart.

## 395. «Lagre ▾» og «hvis byttet ryker» lukket seg umiddelbart (v1.218.819)

Rapportert (15:09): menyen under «Lagre» åpnet seg og lukket seg straks, så knappene var uten tilgang. Feilen var min (v1.218.816): Avgangsdetaljer tegnes på nytt hvert sekund, `#s-ctas` og reiseløpet bygges på nytt, og en ny `<details>` er lukket. Reiseplan-folden husket allerede åpen tilstand (`foldÅpen`); Lagre-folden og «hvis byttet ryker»-foldene (samme versjon) gjorde det ikke. Nå husker `selected.js` alle tre (`lagreÅpen`, `reserveÅpen(k)` per bytte, capture-`toggle`-lytter), og nullstiller dem når du forlater avgangen.

Testet rent i jsdom (toggle-lytter, `reiselop` setter `open` fra kalleren) og med 7 mutanter. IKKE prøvd på telefon med ekte sekundtikk; full `renderSelected` lar seg ikke bygge i testmiljøet, så selve gjentegningen er bundet av kildetest, ikke kjørt.

Onboarding: finner — Lagre ▾ som før; forstår — menyen blir stående åpen til du lukker den; verdi — de fire knappene er faktisk nåbare.

## 396. Ankomst: sted og tid hører sammen (v1.218.820)

Rapportert (15:28): «→ målet ditt 16:21», men linja stopper på Oslo S 16:14; 16:21 er tiden du er framme etter 7 min gange. «målet ditt» (§394) rettet bare ordet. Årsak: `findArr(…, dir.to)` fant ikke stoppet `dir.to` på linja (mål gitt som koordinat, eller et stopp linja ikke går til) og falt til `_finalArrival` (slutten av siste etappe, gange inkludert), mens navn og spor ved siden av hørte til noe annet. Nå: ren `ankomstRader` (`src/ui/ankomstFakta.js`): er mål-stoppet på linja, én rad som før; ellers rad 1 = stoppet linja går til med egen tid og eget spor (ny `_alightArrival` i `adapt.js`), og, bare når en gåtur følger, rad 2 = «gå 7 min til målet ditt · 16:21 · 32 min» (reisetid på siste rad).

Målt på statisk fikstur (390 px, mørk, ekte `sammendragHtml`-HTML og bygd CSS): to rader som over. Testet med 7 mutanter; én (datofeltnavnet `expectedArrivalTime`) er ekvivalent i fiksturen (aimed = expected) og fanges ikke av tester; `_alightArrival: null` fanges. IKKE gjort: det foldede rutenettet for enkeltreiser (`jd-*`) og «framme»-tidene på radene i Tavla/Reisekort er ikke sjekket for samme feil; IKKE sett i hele appen (Entur nås ikke herfra).

Onboarding: finner — ankomsten står der den alltid sto, nå som to rader når du må gå; forstår — stedet og tiden hører til hverandre; verdi — du ser når linja slipper deg av og når du er framme.

## 397. Forrige/neste-piler virker også fra Auto-tavle og Reisekort (v1.218.821)

Rapportert (15:04, 15:28): pilene ← og → under REIS sto tomme og grå. Årsak: `stepDep` leste bare Rute-tavlas liste (`boardRows()`); en avgang åpnet fra Auto-tavle/Reisekort finnes ikke der, så begge knapper ble deaktivert uten tid. Nå følger lista du trykket i med (`state.steg`, satt av `tap(i, opt)`; radtrykket i `auto.js` er flyttet uendret til `_trykkRad`), og den rene `stegMål` (`src/ui/avgangSteg.js`) gir naboen i skjermrekkefølge, med innstilte avganger og rader uten tid hoppet over. Trykk på en pil åpner naboen som et trykk på raden (samme hjemreise/bytte-grener). Fra Rute er alt som før.

Testet: ren `stegMål`, kildebindinger og 9 mutanter (alle fanget). Reproduksjon: «før-bildet» er dagens `stepDep` som gir null for en avgang utenfor lista (testen viser det); `stegMål` fantes ikke. Bildesjekk: REIS-raden med to klokkeslett (statisk fikstur, 390 px, mørk). IKKE prøvd i den ekte appen: ekte Auto-tavle-lister, reise hjem/bytte-rader og utvalg som endrer seg mens du hopper (lista er et øyeblikksbilde fra trykket).

Onboarding: finner — pilene sto der, nå med klokkeslett; forstår — klokkeslettet sier hvor du hopper; verdi — du blar mellom avgangene uten å gå via lista.

Tre kildetester (`hjemReise` ×2, `tavleDetaljer`) bandt strengene som flyttet med radtrykket til `_trykkRad` (`tapp(hel)`, `_åpneRad(x, steg)`, `window.tap(c, steg ? { steg } : undefined)`). De er oppdatert bevisst; oppførselen de beskriver er uendret.

## 398. Kartet på Avgangsdetaljer: gangtiden står i PÅ-lappen (v1.218.822)

Bestilt: kartet på Avgangsdetaljer er uryddig og ikke i samsvar med Reisekort. Kartlagt fra koden (ikke sett med ekte data), og to av mine egne funn holdt ikke: (1) jeg antok at Reisekort har «🚶 N min» som pille på gangstreken, men den er av med vilje (`GANG_PILLE_PÅ = false`, v1.218.234: «Gangtid burde stå på kortet til Mortensrud»), så samsvaret er tallet i stopplappen, ikke en pille; (2) jeg antok at PÅ/BYTT/AV-lappene sto utenfor lappregisteret, men de har `lapp-stopp` (prioritet 1), samme som Reisekorts stopplapper. Rettet: PÅ-lappen får gangtiden («[73] på · Kantarellen · 13 min») når gangen er det du skal gjøre nå (`gangGjelder`, ikke avgått), oppdatert hvert minutt uten å bygge kartet om (ro). Ren `påLappTid` (`src/ui/påLappTid.js`).

IKKE gjort: felles symbolspråk (målpinne, AV-punkt som Reisekorts «av her») og kartet etter steg. Perler, plattformer og opplevelsesikoner er allerede avgrenset (perler av når det ikke er plass, opplevelser bare når «ved målet» er åpnet), så jeg vet ikke hva som er «uryddig» uten et skjermbilde. IKKE sett mot ekte data; mutanter M1100–M1105 testet.

Onboarding: finner — lappen sto der fra før; forstår — tallet står ved stoppet, som på Reisekort; verdi — du ser hvor lenge du må gå uten å lese teksten over kartet.

## 399. Kartet på Avgangsdetaljer: det du skal gjøre nå står først (v1.218.823)

Rapportert med skjermbilde (17:47, 73 → 81, før avgang): kartet viste to tunge lapper, «BYTT · plattform A» og «AV · plattform D», men ingen lapp for påstigningen du skal gå til; glyfen lå under utvid-knappen; overskriften leste «AVGANGERAVGANGSDETALJER». Årsak: PÅ, BYTT og AV var alle `lapp-stopp` (samme prioritet), og blant like viktige avgjør bare «sto sist». Nå: PÅ har egen type `påstigning` (klasse `lapp-på`, prioritet 0.5, foran stopp 1) i `lappPlass.js`; «· plattform X» ligger i `.lapp-lang`, så kortformen beholder linje og sted når lappene trenger plass (som Reisekorts lapper); glyfen tegnes ikke under kartets knapper (`punktIRekter`); luft mellom tilbake og tittel. Ingenting kastes: plattformteksten foldes bort i kortformen og står igjen når det er plass og i «hele reisen».

Testet rød→grønn (PÅ taper mot BYTT uten `lapp-på`), 7 mutanter (M1110–M1116). IKKE sett mot ekte data/fliser. Gangrutens snirklete prikkesky (form fra Valhalla) er ikke endret. Tomme piler i skjermbildet: trolig versjon før v1.218.821; sjekkes når appen er oppdatert.

Onboarding: finner — lappene står der de sto; forstår — «på» er alltid synlig og først; verdi — du ser hvor du går uten at senere stopp dekker det.

## 400. «Gangruta»: se veien til stoppet i detalj (v1.218.824)

Bestilt med skjermbilde (18:28, 74 fra Munkerudkleiva): brukeren trenger en knapp på kartet som legger til rette for å se gangruta i detalj og gå rett til stoppet. Fra før fantes bare ◎ (fokus-syklus, ikon uten ord) og et lite kvadratisk kart. Nå: en 🚶-knapp i kartets verktøysøyle («Gangruta», `gang: 16` i `kartVerktoy.js`, samme uniforme søyle som de andre), vist bare når gangen er det du skal gjøre nå (`gangvisningVis`: `gangGjelder`, ikke avgått, påstigning finnes). Trykk: kartet utvides til full høyde, zoomes til deg → stoppet langs gangruta (`STEG_TAK['gå']`, zoom 17), og en stripe over kartet sier «Munkerudkleiva · 240 m · 8 min · gå senest 18:32» (`gangStripe`, oppdatert hvert sekund uten å bygge kartet om). Trykk igjen: tilbake til formen kartet hadde; fullskjerm huskes ikke (ingen `settKartForm`), og gjenopprettes også om kartet bygges om. Ingen sving-for-sving-tekst: den er av med vilje (`SVING_PÅ = false`).

Testet: ren `gangvisning`, kildebindinger, 9 mutanter (M1120–M1128, alle fanget). Bildesjekk (fikstur, 390 px, lys og mørk): stripe og to verktøyknapper; stripa brytes til to linjer på 390 px ved lange stedsnavn. IKKE prøvd: ekte kart/fliser, GPS i bevegelse, selve utvidelsen på telefon.

Onboarding: finner — knappen står i den kjente verktøysøyla og heter «Gangruta» (title/aria); forstår — stripa sier stedet, meter, minutter og gå senest; verdi — gangen til stoppet i stort kart uten å lete.

## 401. ◎ i Avgangsdetaljer gir riktig utsnitt (v1.218.825)

Rapportert: «Kartfokus knappen i avgangsdetaljer nå er totalt ubrukelig», og på spørsmål: den «hopper til feil utsnitt». Årsak: startutsnittet før avgang er gangen til stoppet (`'utsnitt'`), men det sto utenfor syklusen `KART_FOKUS`, så første trykk gikk ut til hele reisen, neste tilbake til gangen («vei»), så plattform: tre trykk for å komme dit du var. Nå egen syklus (`KART_FOKUS_AVGANG`, `nesteAvgangFokus`, `avgangFokusNeste` i `ui/kartFokus.js`): gangen (bare når den gjelder, samme regel som 🚶) → stoppet → hele reisen → gangen. Knappens tittel/aria-label sier hva neste trykk gir («Vis stoppet»). Gjelder ikke gangen: stoppet ↔ hele reisen. Den generelle syklusen (Rute, Underveis, Auto) er uendret; `detaljKart.test.js` er oppdatert bevisst (teksten sier nå «Vis …»).

Testet: ren syklus, kildebindinger, 6 mutanter (M1130–M1135). IKKE prøvd på ekte kart/telefon. Hvis ◎ er «ubrukelig» av en annen grunn enn utsnittet (størrelse, uklart tegn), må jeg få vite det etter utrulling. `docs/kartregler.md` §6 («samme syklus overalt») har nå ett unntak: Avgangsdetaljer.

Onboarding: finner — ◎ står der den sto; forstår — tittelen sier hva neste trykk gir; verdi — tre faste steder uten å gå via hele reisen og tilbake.

## 402. Gåenavigasjon i 🚶 Gangruta: instruksjoner med gatenavn (v1.218.826)

Bestilt: gåing «på nivå med de beste navigasjonsappene», bygd på det appen har. Første halvdel (instruksjoner); følg meg, vekkelås og finpuss kommer i v1.218.827. `SVING_PÅ` (v1.218.230) forblir av for tavler og kort: begrunnelsen var at svinger hører hjemme i en navigasjon du har startet, og 🚶 Gangruta er nettopp det. Derfor står instruksjonene bare der.
- `fetchWalkRoute` ber Valhalla om norske manøvrer (`directions_options.language = nb-NO`) og legger dem som et ikke-tellende felt (`manøvrer`) på punktlista, så alle som leser punktene ser det samme som før; `approachManøvrer()`.
- Ren `src/gangNavigasjon.js` (`navigasjonTilstand`, `lesManøvrer`, `skalVibrere`) gjenbruker `gangSteg.js` (`nesteSving`, `svingTekst`, `vri`, `UTENFOR_RUTA_M`, `FRAMME_M`, ny `avstandTilRute`). Valhallas manøvrer først, ellers geometrien (uten gatenavn): samme form. Faser: sving («om 60 m: til venstre» + gatenavn + pil relativt til kursen), gå (ingen tekst på rette strekk), avvik («finner ny vei …»: `ensureApproach` henter alt ny rute fra der du står), framme (stoppet er på venstre/høyre side/rett foran), ukjent (ingen instruksjon).
- Kort vibrasjon (60 ms) én gang per sving innen 25 m, der nettleseren støtter det (ikke iOS Safari). Dempet «uten gatenavn» når Valhalla ikke ga manøvrer.
Testet: fikstur med to svinger (høyre, så venstre) og gatenavn, avvik, framme, grensene 30/40 m, vibrasjon; 10 mutanter (M1140–M1149; M1144 overlevde først og testen er strammet inn). Bildesjekk av stripa (390 px, lys/mørk). IKKE verifisert: Valhallas manøvrefelt mot ekte API (sandkassen når det ikke; derfor fallback og «uten gatenavn»), ekte GPS/kurs, vibrasjon på telefon.

Onboarding: finner — instruksjonene står i stripa når du trykker 🚶; forstår — pil, avstand og gatenavn bare ved valg; verdi — du vet når og hvor du skal svinge uten å lese kartet.

## 403. Gåenavigasjon: følg meg og skjermen våken (v1.218.827)

Del 2 av gåenavigasjonen (§402). I 🚶 Gangruta: kartet holder deg i bildet (`panInside` med 70 px margin, ikke sentrering: Ro) og zoomer etter fart med ro (`fartMedRo`, bare ved fartstrinn og bare i fart; til fots blir zoom 17 stående). Drar du i kartet, eier du det (kartregler §5) og en «Følg meg»-knapp (➤, verktøysøyla) kommer; trykk på den for å følge igjen. Skjermen holdes våken mens navigasjonen står (`ui/vekkelås.js`, `navigator.wakeLock`; stille uten støtte) og slippes når du trykker tilbake, kartet bygges om, eller du forlater avgangen (`_gangAvslutt` i `stopSelRefresh` og `destroySelMap`; det rettet også at utvidet kart kunne bli stående).

IKKE bygget: **kursdreining** (kartet dreid etter retningen din): Leaflet har ingen kartrotasjon, og å rotere panelet med CSS ville vridd alle lapper og tekst; kartet er nord-opp, og pilen i instruksjonen er relativ til kursen din. Det er en egen avgjørelse (kartbibliotek med rotasjon), ikke en finpuss. Ny rute ved avvik er ikke ny i denne versjonen: `ensureApproach` henter alt ny rute fra der du står, og stripa sier «finner ny vei …».

Testet: vekkelås med falsk `navigator` (ta, slipp, slipp før den kom, ikke støttet, avslått), kildebindinger, 8 mutanter (M1150–M1157, alle fanget). IKKE verifisert: Wake Lock og `dragstart`-oppførsel på ekte telefon/iOS, panInside i bevegelse.

Onboarding: finner — ➤ «Følg meg» kommer når du har dratt i kartet; forstår — kartet følger deg til du selv tar det; verdi — skjermen slukker ikke midt i en sving.

## 404. Gangstripa under statuslinja (v1.218.828)

Rapportert (skjermbilde 19:20, ringet): stripa øverst i det utvidede kartet var klippet av telefonens statuslinje. Årsak: appen tegner klokka/batteriet oppå siden (`body::before`, fixed), det utvidede kartet rulles til toppen, og stripa lå på kartets egen øvre kant (`top:.6rem`), bak det faste laget. Nå setter `_gangStripeTopp` stripas topp til `stripeTopp(kartTopp, statusBunn)` (ren, i `ui/gangvisning.js`), ved åpning og hvert tikk (bare når verdien endres). Målt på fikstur (kart rullet 40 px bak et 55 px statuslag): stripa står 10 px under laget. 4 mutanter (M1160–M1163) fanget. IKKE verifisert: ekte iPhone-safe-area og rulleposisjon.

Også sett på skjermbildet, ikke rettet her: «ditt vanlige mål · går du av et annet sted?» brytes over to linjer, og siden står rullet med overskriften midt i bildet. I tillegg viste stripa bare tall (ingen sving) fordi ruta var rett/ikke nær en sving; det er riktig etter regelen om ingen tekst på rette strekk.

Onboarding: finner — stripa står der den sto, nå synlig; forstår — uendret; verdi — tallene og «gå senest» kan leses.

## 405. «Går du av et annet sted?» brytes ikke lenger (v1.218.829)

Rapportert via skjermbilde (§404): «ditt vanlige mål · går du av et annet sted? ▾» brøt slik at pilen sto alene på linje to. Nå er «ditt vanlige mål» en egen dempet linje (`.sv-lead`, 11 px) over hovedteksten med pilen (`.sv-hoved`, `nowrap`); uten vanlig mål er knappen én linje som før. Trykkflate og funksjon uendret. Testet (`tests/hvorAvKnapp.test.js`) med mutanter M1170–M1173 (M1173 overlevde først fordi mutanten traff feil regel; målrettet på nytt og fanget) og bildesjekk 390 px mørk. IKKE verifisert: ekte telefon og lange stoppnavn.

Ikke endret: at siden står rullet med overskriften midt i bildet er utvidet kart (kart øverst, innhold under), ikke en feil.

Onboarding: finner — samme sted; forstår — målet og handlingen er to tydelige linjer; verdi — knappen leses uten å gjette.

## 406. Felles symbolspråk: «av her» og målet (v1.218.830)

Reisekort og Avgangsdetaljer sa samme ting med ulike ord («av her · Navn» mot «AV · plattform X»), og målnålen kunne hete «Destinasjon». Nå står ordene ett sted (`src/ui/kartSymbol.js`: `avLappTekst`, `målLappTekst`, `AV_ORD`): avstigningen heter «av her · Navn» på begge kart («av her» fet som PÅ; plattformen fortsatt etter navnet, første som faller i kortformen), og målnålen viser navnet eller det som finnes fra før, MÅL_ORD («målet ditt»), aldri «Destinasjon». Avstigningsprikken er en tykkere ring som Reisekorts. Avvik fra planen: jeg gjenbrukte `MÅL_ORD` (én definisjon fra før) i stedet for å fjerne lappen uten navn. To kildetester (`målNavn`, `anbefaltLinjeAlle`) oppdatert bevisst. Mutanter M1180–M1185 fanget (to mutant-mønstre rettet underveis). Bildesjekk av lappen (lys). Ikke endret: Tavlas «Destinasjon»-reserve (`board.js:1716`), ikke i omfanget; forrige/neste-piler. IKKE verifisert: ekte data uten målnavn.

Onboarding: finner — samme sted på kartet; forstår — samme ord på begge kart; verdi — ett språk å lære.

## 407. «Destinasjon» ut av Tavla-kartet (v1.218.831)

Tavlas rutekart viste målnålen med `dir.to || 'Destinasjon'`, samme oppdiktede ord som §406 fjernet i Avgangsdetaljer. Nå `målLappTekst(målNavn(dir.to)) || MÅL_ORD`: navnet, ellers «målet ditt» (også når data har rå «Destination»). Test binder Tavla og sier at ingen av de to kartfilene har «Destinasjon» som reserve; mutanter M1190–M1191 fanget. IKKE verifisert: ekte data uten målnavn.

Onboarding: finner — samme sted; forstår — samme ord som Avgangsdetaljer; verdi — ingen gjetning på nålen.

## 408. Gåenavigasjon: trinn, retningskjegle, trygt avvik, «snu deg» (v1.218.832)

Del 1 av «på nivå med de store». Nettsøket (Mapbox-dokumentasjon, åpne gå-navigasjonsapper, Googles Live View-sider) ga tynn men samstemt dokumentasjon; eksakte Google-terskler fant jeg ikke og påstår ikke. Utprøvd mønster vi manglet:
- **Tre trinn per sving** (`trinnFor`: forvarsel ≤120 m dempet, snart ≤30 m, nå ≤10 m). Vibrasjon per trinn (`varselFor`): én puls ved «snart», to ved «nå», ingen ved forvarsel; erstatter `skalVibrere`.
- **Avvik med bekreftelse** (`avvikSteg`): «finner ny vei …» først etter >35 m fra ruta i minst 2 s; én støymåling flimrer ikke lenger stripa. Selve ny rute hentes som før av `ensureApproach` (ikke strupet; gjenstår).
- **«snu deg»** når kursen er mer enn 120° feil i forhold til ruta (pil viser retningen).
- **Retningskjegle** på prikken din i 🚶 Gangruta (fra `kursNå`; uten kurs ingen kjegle, ingenting gjettet). Kartet forblir nord-opp (Leaflet har ikke rotasjon).
Testet: grensene, ett varsel per trinn, bekreftelse/nullstilling, snu-grenser; mutanter M1200–M1210 (M1208 overlevde først; test på 150° og mutant fanget). Bildesjekk av dempet forvarsel og kjegle (fikstur, 390 px). IKKE verifisert: ekte GPS/kurs (kjeglen og «snu deg» avhenger av posisjonssporet), vibrasjonsmønstre på iOS (støttes ikke).
Gjenstår (del 2, v1.218.833): stemme (valgfri), ankomst/avslutning, «alle svinger»-liste.

Onboarding: finner — kjegle og trinn vises uten å slå noe på; forstår — pil, avstand og dempet forvarsel; verdi — riktig varsel på riktig tidspunkt uten støy.

## 409. Gåenavigasjon: stemme, framme og «alle svinger» (v1.218.833)

Del 2 av «på nivå med de store» (§408).
- **Stemme, valgfri og av som standard** (`ui/stemme.js`, 🔊 i verktøysøyla): «Om 30 meter, ta til høyre inn på Munkerudveien», «Nå, …», «Du er framme», «Finner ny vei», «Snu deg». Sies én gang per sving og trinn (`taleFor`), med norsk stemme (`speechSynthesis`, ingen ekstern tjeneste; startes av ditt trykk). Finnes ingen norsk stemme, står det «ingen norsk stemme på denne enheten» i infolinja i noen sekunder, og ingenting sies. Stemmen stanser når du går ut.
- **Framme:** vibrasjon, og gangvisningen avslutter seg selv etter 10 s (🚶 kan trykkes igjen).
- **Alle svinger** (`svingListe`): en fold i stripa, vist når det er minst to svinger igjen; åpen/lukket husket mellom oppdateringene.
Testet (`tests/gangStemme.test.js`): setninger, runding, trinn, stemmevalg (nb/no/nn), `si` uten norsk stemme, svingliste uten passerte svinger; mutanter M1220–M1231 (M1226, «ingen stemme»-vakta, er likeverdig: uten den kaster linja under og fanges av try; M1230 overlevde først og kildetesten er strammet). Bildesjekk av stripa med listen (390 px, lys). IKKE verifisert: norsk stemme og lydnivå på din telefon (iOS krever at lyden startes av trykk, og stille-bryteren kan dempe), ekte GPS.
Gjenstår: struping av ny rute ved avvik (`ensureApproach` henter ny rute når posisjonsnøkkelen endres), kartdreining (ikke mulig i Leaflet).

Onboarding: finner — 🔊 ligger i verktøysøyla i gangvisningen; forstår — «Stemme av/på» og beskjed når norsk stemme mangler; verdi — telefonen kan være i lomma.

## 410. Telefonens kompass i gåenavigasjonen (v1.218.834)

Spørsmål: kan iPhones kompass og sensorer brukes for å vite hvilken vei telefonen holdes? Ja. Tidligere kom kursen bare fra GPS-sporet (`kursNå`): ingen retning når du står stille, rykkete når du går sakte. Nå kan du slå på 🧭 «Bruk telefonens kompass» i verktøysøyla i 🚶 Gangruta (aldri av seg selv; iOS krever tillatelse fra et trykk). Kjeglen på prikken, «snu deg» og pilen i stripa følger da telefonen, også stille.
- `src/kompass.js` (ren): `retningFra` (iOS `webkitCompassHeading`; ellers bare ABSOLUTT `alpha`, speilvendt), `glatt` (sirkulært lavpass uten hopp 359→1), `velgKurs`: kompass når du står/går sakte (≤1 m/s) og nøyaktigheten er ≤25° (ukjent nøyaktighet regnes som brukbar), GPS når du går raskere (sporet er da sikrere enn hvordan telefonen holdes), ellers GPS, ellers ingen.
- `src/ui/kompassLytter.js`: ber om tillatelse, lytter på `deviceorientation(absolute)`, stopper ved slutt (batteri). Avslått/ikke støttet: «kompass avslått» / «kompass støttes ikke her» i infolinja; unøyaktig: «kompass unøyaktig · bruker gangretningen».
Forbehold: kompasset måler TELEFONEN; det stemmer om den holdes flatt foran deg. Nær metall/jernbane/T-bane kan det ha feil (fallback: unøyaktighet > 25° eller fart). Testet med falske hendelser (tillatelse gitt/avslått/kaster, Android uten `requestPermission`, ingen støtte, dobbel start, stopp) og 11 mutanter (M1240–M1250, alle fanget). IKKE verifisert: ekte iPhone-kompass, tillatelsesdialogen, kalibrering, avvik i felt (sandkassen har ingen sensor). Prøv ute og si fra hvordan kjeglen oppfører seg.

Onboarding: finner — 🧭 ligger i verktøysøyla i gangvisningen; forstår — «Bruk telefonens kompass» / «Telefonens kompass på» og beskjed ved avslag; verdi — retningen står riktig også når du står stille.

## 411. Gatevisning i 3D med three.js (v1.218.835)

Bestilt: en bedre gå-opplevelse med three.js. Leaflet kan ikke dreie kartet etter retningen din; gatevisningen er «heading-up» i perspektiv (som tilt-navigasjon i de store appene). I 🚶 Gangruta: 🛣 «Gatevisning» bytter kartet mot en 3D-scene der ruta er et bånd på bakken som alltid går oppover i bildet, dreid etter kursen din (`velgKurs`: kompass, ellers gangretning). Svingpiler ligger på båndet, stoppet står som en nål (i kanten av synsfeltet når det er lenger unna enn 220 m). Uten retning står scenen nord-opp og sier «ingen retning ennå · nord er oppover» (ingenting gjettet). Stripa øverst (pil, avstand, gatenavn), stemme, kompass og slutt-på-navigasjon er de samme som på kartet; 🛣 igjen gir kartet tilbake. Dette er en syntetisk visning, ikke kamera-AR.
- `src/gateScene.js` (ren): `tilLokal`, `rotérTilKurs`, `båndFra` (klipper ruta på 220 m fra der du står), `svingMerker`, `målMerke`, `båndTrekanter`. `src/ui/gateVisning.js`: three.js, lastet FØRST ved trykk (`import('three')`; egen del på 765 kB / 196 kB komprimert, større enn jeg anslo i planen, og hentes bare når visningen åpnes; service workeren cacher den ved første bruk). Ingen animasjonsløkke: tegner bare ved oppdatering (ca. 1 gang i sekundet). Feiler three.js eller WebGL, står kartet og infolinja sier det. Arkitekturtest: `three` importeres bare dynamisk, bare fra `gateVisning.js`.
Testet: geometri (rotasjon for kurs 0/90/180/359, klipping, sider, passerte svinger, horisont), opprydding og integrasjon; mutanter M1260–M1275 (M1271 overlevde først, strammet). Bildesjekk med programvare-WebGL, 390 px, lys/mørk, kurs 0 og 90 (første tegning var for flat og ble justert: høyere kamera, bredere bånd, større piler). IKKE verifisert: ytelse og batteri på iPhone, ekte WebGL på din telefon, og hvordan det føles i bevegelse. Ikke bygget: bygninger/terreng, og gatenavn som tekst i scenen (navnet står i stripa).

Onboarding: finner — 🛣 ligger i verktøysøyla i gangvisningen; forstår — «Gatevisning» / «Tilbake til kartet», ruta alltid oppover; verdi — du ser svingen foran deg uten å lese kartet.

## 412. Strupet omruting ved avvik i Gangruta (v1.218.836)

`walkKey` endres for omtrent hver 11. meter du går, og hver endring var en ny rutespørring mot en offentlig demoserver, med ruta tømt mens den kom (renderSelected kjører hvert sekund). I 🚶 Gangruta holdes ruta nå stille mens du går på den; ny rute hentes bare ved bekreftet avvik (>35 m i minst 2 s), høyst hvert 20. sekund (`OMRUTE_PAUSE_MS`) og høyst 5 ganger per gangrute (`OMRUTE_MAKS`), og den gamle ruta står til den nye er klar (ingen tomt øyeblikk). Er taket nådd, sier stripa «fant ikke ny vei · gå mot stoppet». Bare Gangruta er strupet (`ensureApproach(..., { strupet })`); Tavle og Auto-rute er uendret. Testet: før/etter (ustrupet: mange spørringer, strupet på ruta: én), pause, tak, nullstilling, annet stopp; mutanter M1280–M1289 (tre i selected.js overlevde først; kildebindinger lagt til, fanget). IKKE verifisert: ekte Valhalla-svartid og GPS-hopp på telefon; tallene (35 m, 2 s, 20 s, 5) er valgt fra åpne gå-apper og kan justeres etter prøve ute.

Onboarding: finner — ingenting nytt å finne; forstår — «finner ny vei …» og «fant ikke ny vei · gå mot stoppet» sier hva som skjer; verdi — ruta står stille, færre spørringer og ingen flimring.

## 413. Gangnavigasjonen virker hele turen (v1.218.837)

Gjennomgang av v1.218.826–836: delene var testet hver for seg, helheten ikke. Rettet:
- **«Du er framme» kom aldri.** Ruta ble kastet under 40 m (`RUTE_MIN_M`), samme tall som `FRAMME_M`. Gangruta beholder nå ruta helt fram, og nærhet måles til stoppet selv (`mål`), ikke rutas siste punkt. «Stoppet er på venstre side» fra 40 m (fasen `nær`), «Du er framme» først innen 20 m (`NÅDD_M`).
- **Navigasjonen lukket seg** når en ny rute kom, når ruta kom sent og når avgangen gikk, fordi kartet ble bygget om. `kartNøkkel` teller bare reisen mens du navigerer; streken og prikken ligger i eget lag (`_tegnGang`).
- **Prikken sto stille** der du var da kartet ble tegnet, også utenfor navigasjonen. Den følger deg nå. I navigasjonen brukes rå GPS, ikke ro-punktet, som lå opptil 30 m bak («om 60 m» 25 m fra svingen).
- **Knappene 🛣 🧭 🔊 var borte** ved andre gangs åpning.
- **Kjeglen** er prikkens egen (én kjegle, ikke to) og dreies når kompasset dreier, høyst én gang per skjermbilde; gatevisningen høyst 10 ganger i sekundet. Et ugyldig iPhone-kompass (negativ nøyaktighet) regnes som ubrukelig, og det sies én gang.
- «snu deg» også når en sving venter lenger fram. Et GPS-hopp som ser ut som fart tar ikke ruta fra deg. Samme sving varsles ikke om igjen når GPS-en vipper. «avgangen er gått» i stedet for et utløpt «gå senest». Stripa dekker ikke lenger stoppet når du går rett nord.

Dette retter det §408–412 sa virket. Testet: `tests/gangTur.test.js` spiller hele turen på det ekte kartet (rød på gammel kode: 5 av 6), samme tur i Chromium med hele appen i gangfart, mutanter M1290–M1312 (M1290, M1301 og M1303 overlevde først, strammet). IKKE verifisert: ekte iPhone-kompass, om 20 m passer med GPS-støy ved stoppet, og ekte Valhalla-svar.

Onboarding: finner — samme 🚶-knapp, ingenting nytt å finne; forstår — «stoppet er på venstre side», så «Du er framme»; verdi — hjelpen blir stående til du er ved stoppet.

## 414. Kartet følger retningen din i Gangruta (v1.218.838)

Spurt: «Kan maplibre være et alternativ?» Valgt: dreie dagens kart først, og se ute om dreining hjelper. 🧭 i Gangruta heter nå «Kartet følger retningen din»: det du har foran deg, er øverst, og du står i nedre del av kartet. Retningen er telefonens kompass, ellers gangretningen (stripa sier det når kompasset mangler). Drar eller kniper du, stopper det; «Følg meg» starter det igjen. 🧭 på nytt, «Nord opp» eller avslutning gir nord opp.
- `src/kartDreining.js` (ren): `nesteDreining` (dødsone 8°, korteste vei, en femdel av resten per skjermbilde), `dinPlass` (72 % ned i den synlige delen), `retningPåSkjerm` (den ene definisjonen av fortegnet). Tegningen: `_dreiBilde` i `selected.js`; kartets `moveend` (fliser, lapper) først når det står.
- **Feil som fantes fra før, rettet på alle kart:** på et dreid kart pekte retningskjeglen og nåla på «Nord opp» feil vei (målt i Chromium ved 40°: kjeglen 50° der øst var 130°, nåla −40° der nord var 40°). Et kart laget i Reisekort-formen lå 16 px feil når formen ble byttet.

Kjent pris: gatenavnene er en del av kartbildet og dreies med. Hjelper dreiingen, men plager gatenavnene, er MapLibre i Gangruta neste steg. Testet: hele turen på det ekte kartet, mutanter M1313–M1329 (fire overlevde først, strammet), Chromium med hele appen (390 px, lys/mørk; ca. 0,4 ms per bilde uten fliser). IKKE verifisert: ekte kartfliser, iPhone-kompass og batteri.

Onboarding: finner — 🧭 i verktøysøyla når Gangruta er åpen; forstår — teksten på knappen og at kartet dreier med én gang; verdi — «til høyre» er til høyre på kartet.

## 415. Lesbare gatenavn når kartet dreier (v1.218.839)

Svart ja på begge etter v1.218.838: dreiingen hjelper, men gatenavnene plager når de dreies med. I Gangruta tegnes kartet nå av MapLibre mens 🧭 er på, og gatenavnene står rett vei. 🛣 heter «Kartet på skrå» og viser samme kart i 55° med ekte gater. Den erstatter 3D-visningen fra v1.218.835 (bånd på tom bakke); `three`, `gateVisning.js` og `gateScene.js` er fjernet og ligger i git-historikken.
- `src/ui/gangKart.js` lastes først ved 🧭 eller 🛣. Til det er tegnet, og hvis det svikter (ingen WebGL, ikke tegnet innen 8 s, ingen kartfliser kom fram, kvote eller tilgang nektet hos Stadia), dreier kartet under som før. Bare på skrå sies det fra, for rett ovenfra er hjelpen den samme.
- Gangen er runde perler som på de andre kartene. Målestokken skjules mens gangkartet vises. Drar eller kniper du, eier du kartet til «Følg meg»; 🛣 vipper det da uten å flytte det.
- Kartstilen mellomlagres ikke av service workeren.
- Arbeiderfilen til MapLibre kopieres urørt (`?url`). Med Vites omskriving (`?worker`) var kartet tomt, men bare i den bygde utgaven; funnet ved å kjøre den bygde utgaven i nettleser, ikke av testene.

Pris: første gang lastes ca. 440 kB komprimert (3D-visningen var 196 kB). Testet: hele turen med falsk MapLibre, mutanter M1330–M1354 (M1331, M1343 og M1347 overlevde først, strammet), og Chromium med hele appen mot Stadias ekte kart (390 px, lys/mørk, rett og på skrå; nord, øst og sør opp), både under utvikling og bygd. IKKE verifisert: flyt og batteri på iPhone, om Stadia godtar domenet for vektorkartet slik de gjør for flisene, og hvordan det teller mot kvoten.

Onboarding: finner — samme 🧭 og 🛣 i verktøysøyla når Gangruta er åpen; forstår — gatenavnene kan leses mens kartet dreier; verdi — du kan sammenligne kartet med gateskiltet foran deg.

## 416. Velg kart: Stadia eller Kartverket (v1.218.840)

Spurt: «Kan vi la bruker styre om det er Stadia eller Kartverkets kart som skal brukes?» Innstillinger → Utseende og bruk → «kart». Stadia er standard. Valget (`t.kart`) følger profilen, gjelder alle kart og virker med én gang. Kartverket vises i gråtoner, mørkt i mørkt tema, så linjer og prikk er like tydelige. Gråtonen er dempet, fordi bygningene tok kontrasten fra gangruta.
- `kartReserve.js`: `kartVises()` er det ene svaret på hvilket kart som står. Helsesjekken gjelder det valgte; det andre er reserven, og det sies under knappene. Er Kartverket valgt og svarer, spørres ikke Stadia.
- Med Kartverket dreier gatenavnene med i Gangruta, og 🛣 er skjult. Det står under knappene.
- **To feil i reservekartet fra v1.218.718, rettet:** på skarpe skjermer var det tomt fra zoomtrinn 18 (det ble spurt om trinn 19, som ikke finnes), og kart som ble åpnet mens reserven sto, var lyse i mørkt tema.

Testet: `tests/kartLeverandorValg.test.js`, mutanter M1355–M1368, Chromium mot begge ekte kart (390 px, lys/mørk). IKKE verifisert: hvor raskt Kartverket laster på mobilnett.

Onboarding: finner — under lys/mørk i Innstillinger; forstår — «rolig, hele verden» mot «flere detaljer, bare Norge»; verdi — kartet bytter med én gang.

## 417. Kartverket er standardkartet (v1.218.841)

Bestilt: «sett Kartverkets kart som default», også i Gangruta (valgt framfor å bruke Stadia der). Uten eget valg viser alle kart nå Kartverket, og Stadia er reserven. Stadia velges i Innstillinger og gir lesbare gatenavn mens kartet dreier, og 🛣. Det sies under knappene. Trykker du på kartet som alt er standard, lagres det som ditt valg.

Kjent pris: Kartverket dekker bare Norge, så kartet er tomt over grensen. Testet: uten lagret valg spørres Stadia aldri (rød på gammel kode), mutanter M1369–M1371, Chromium med tom lagring (390 px, lys/mørk). IKKE verifisert: hvor raskt kartet laster på mobilnett.

Onboarding: finner — kartet er der uten at noe må velges; forstår — knappene sier hva som skiller kartene; verdi — bygninger, stier og høydekurver på veien til stoppet.

## 418. Kartverkets kart på skrå (v1.218.842)

Spurt: «Finnes det kart fra Kartverket som kan fungere med skråstilling?» Det gjør det: kartet appen alt bruker. 🛣 var skjult fordi jeg antok at ferdige kartbilder ikke kan skråstilles; det var feil. 🛣 er nå alltid i Gangruta, med begge kart, også når Kartverket er reserve.
- `gangkartStil()` gir stilen for det kartet som vises ellers, og `navnRettVei`. Med Kartverket åpner 🧭 alene ikke MapLibre (ingen gevinst, 440 kB spart); 🛣 gjør det. Gråtonen er den samme som CSS-filteret, bundet av test. Flisene vises i full størrelse (256), ikke halv som rett ovenfra: dobbelt så store navn, og 2,7 MB i stedet for 7,1 for det første bildet.
- Kjent pris: gatenavnene er en del av bildet, små langt unna og opp ned når du går sørover. Stadia holder dem rett vei.

**Husk:** Kartverket lanserer ny karttjeneste 7. januar 2027 og vedlikeholder dagens (`/v1/wmts/`) til 13. april 2027 (kilde: cache.kartverket.no). Gråtonekartets adresse står i `RESERVE_URL`, turkartets i `TOPO_URL`; `public/sw.js` mellomlagrer på navnet `topograatone`.

Testet: rød på gammel kode, mutanter M1372–M1379, Chromium med hele appen mot det ekte kartet (390 px, lys/mørk) og den bygde utgaven. IKKE verifisert: flyt og batteri på iPhone.

Onboarding: finner — 🛣 i verktøysøyla når Gangruta er åpen; forstår — kartet legger seg på skrå med en gang; verdi — bygningene foran deg kjennes igjen på kartet.

## 419. Bilde av stoppet når du nærmer deg (v1.218.843)

Bestilt: bilder av stoppesteder fra Wikimedia Commons til navigasjon og gjenkjenning. I Gangruta kommer et lite bilde i stripa når det er 200 m igjen, «slik ser det ut». Trykk viser det stort med årstall, fotograf og lisens, mens navigasjonen går videre. Uten godkjent bilde er alt som før.
- **Kobling:** Wikidata P11362 (NSR-ID) → P18. Plattformens eget stoppested, aldri det overordnede: «Nationaltheatret» er både T-bane, tog og trikk, og feil inngang er verre enn ikke noe bilde. Planen sa at overordnet stopp også skulle få bildet; det ble strammet inn.
- **Bare sette bilder:** `scripts/stoppbilder-vurdert.json` (ja/nei per bilde), `scripts/bygg-stoppbilder.mjs` lager `public/data/stoppbilder.json`. 16 er sett, 11 godkjent, ca. 680 gjenstår: Wikimedia avviste de fleste hentingene herfra. Underjordiske stasjoner har ofte bilde av perrongen, og de er tatt ut.
- **Fotograf og lisens** hentes på telefonen (`bildeinfoUrl`, samme regel som severdighetene): mangler de, vises ikke bildet. Bredden er endret fra 640 til 500 px, også for severdighetene, fordi Wikimedia ber om standardstørrelser.
- Plassen holdes av fra start, så stripa ikke vokser når bildet kommer.

Testet: hele gangturen i `tests/gangTur.test.js`, `tests/stoppbilde.test.js`, mutanter M1380–M1395, Chromium med hele appen (390 px, lys/mørk; ekte bilde, men etterlignet svar fra Commons). IKKE verifisert: svaret fra Commons på telefon, hvor fort bildet kommer på mobilnett, og om det hjelper når du står der.

Onboarding: finner — bildet kommer av seg selv de siste 200 m; forstår — «slik ser det ut»; verdi — du vet hva du skal se etter, ikke bare hvor du skal gå.

## 420. Stoppbilder for 539 stopp, og fotokreditering i Utflukt (v1.218.844)

Påpekt: «Vi har jo brukt / bruker bildet fra wikimedia ifm. Utflukt skjermen vår.» Stoppbildene krevde at hvert bilde var sett først (11 stopp). Nå vises også bilder ingen har sett på, med en tekst som lover mindre.
- **To tekster, én definisjon** (`bildeTekst`): «slik ser det ut» for de 11 godkjente, «bilde av stedet» for 528 usette. `stoppbilder.json` skiller `sett` og `usett`.
- **Usett bare for tog, trikk/bybane, ferge og buss,** og aldri der stoppet også er T-bane eller fly (`kanUsett`): de T-banebildene som ble sett, viste perrongen under bakken. Filnavn som selv sier tunnel, utsikt eller togtype er ute. «nei» i `stoppbilder-vurdert.json` vinner alltid: slik tas et dårlig bilde ut.
- **Utflukt:** turbildene sto med «Foto: Wikimedia Commons». Nå «Foto: navn · lisens» i detaljene, og uten fotograf og lisens står illustrasjonen, også på kortene. `src/api/bildekreditt.js` samler lista i ett kall. Turer lagret før denne versjonen finner bildet fra bildesiden.

Testet: `tests/bildekreditt.test.js`, `tests/stoppbilde.test.js`, `tests/c1/utflukt.test.js`, mutanter M1396–M1411, Chromium (390 px, lys/mørk) med etterlignet svar fra Commons. IKKE verifisert: ekte svar på telefon, og hvor mange av de usette bildene som er gode.

Onboarding: finner — bildet kommer av seg selv de siste 200 m, nå for de fleste togstasjoner; forstår — teksten sier om noen har sett på bildet; verdi — du vet hva du skal se etter også utenfor de store byene.

## 421. Norges grunnkart i Gangruta (v1.218.845)

Bestilt: «Bare lag med det bedre kartet fra Kartverket nå, så ser vi hva vi gjør etter at ny tjeneste er lansert». Mens 🚶 er åpen, er kartet Norges grunnkart: hvite gater, lyse bygninger, grønne parker og større gatenavn. Gjelder også 🧭 og 🛣. Lukkes Gangruta, er gråtonekartet tilbake.
- **Mørkt tema** bruker gråtoneutgaven med omvendte farger; den fargede ble brun. Tonen er lik rett ovenfra og på skrå, bundet av test.
- **Aldri tomt:** gråtonekartet ligger under til det nye er lastet, og kommer tilbake under det hvis en rute svikter. 🛣 bruker da gråtonekartet.
- **Stadia beholdes** når det er valgt.
- **Ikke lagret på telefonen:** Kartverket ber om det (`no-store`), så service workeren rører det ikke.
- **Kjent pris:** kartet tegnes på forespørsel og er ikke laget for stor trafikk; derfor bare i Gangruta. Rutene er store (512 px) fordi gatenavn kan kuttes eller stå dobbelt ved rutekanten, og det hender fortsatt.
- **Ikke med:** laget for fortau og gangveier (`wms.vegnett2`). Det manglet flere gangveier i en drabantby, og en blå strek til strider mot ruta.

**Husk:** 8. januar 2027 sammenlignes kartet med Kartverkets nye tjeneste. Adressen står ett sted: `gangkartUrl`.

Testet: `tests/kartLeverandorValg.test.js`, `tests/gangTur.test.js`, mutanter M1412–M1428, Chromium med hele appen mot det ekte kartet (390 px, lys/mørk, flatt og på skrå). IKKE verifisert: lesbarhet i sollys og fart på mobilnett.

Onboarding: finner — kartet skifter av seg selv når 🚶 åpnes; forstår — gatene er hvite (lyst) eller svarte (mørkt) og navnene store; verdi — du ser hvilken gate du skal inn i uten å zoome.

## 422. Gangtid som tar med bakkene (v1.218.846)

Bestilt: «vurder om vi kan utnytte noe her for bedre gang navigasjon» (Kartverkets 3D-, høyde- og eiendomsdata). Høydene er verdt det: appen regnet all gange som flat, så «gå senest» ble for sent i bratte gater. Nå hentes høydene langs gangruta fra Kartverket, og bakken legges til minuttene ett sted (`walkMinsTo`), så tavla, avgangsdetaljene, Gangruta og «rekker / rekker ikke» sier det samme. Meterne er uendret.
- **Målt mot den ekte tjenesten** (middels tempo, uten margin): Bergen Fjellsiden 830 m, 106 m opp: 10 → 16 min. Ekeberg 1,9 km: 23 → 30. Oslo drabantby: 12 → 14. Lillehammer: 10 → 12. Setesdal og Oslo sentrum: uendret.
- **«N m opp»** står i stripa i Gangruta når minst 20 høydemeter gjenstår, og synker mens du går.
- **Nedover gir aldri kortere tid.** Bratt nedover gir litt lengre.
- **Bruer og underganger:** høydene gjelder bakken, ikke veien. Søkk og topper smalere enn 120 m regnes derfor ikke med. Bredere (en lang bru, en lang tunnel) kan fortsatt gi feil.
- **Ukjent er som før:** uten svar, uten målt rute eller mer enn 100 m fra en vei med kjente høyder regnes det flatt.
- **Spørres sjelden:** en vei vi kjenner spørres ikke om igjen. De åtte siste ligger på telefonen og slettes med profilen. Punktene langs ruta sendes til Kartverket; adressen din ble alt slått opp der.

**Vurdert og lagt bort:** eiendomsgrenser (sier ikke hvor du kan gå), 3D-bygninger (ikke åpne for hele landet), 3D-terreng i 🛣 (tyngre, og åser skjuler ruta).

Testet: `tests/gangStigning.test.js`, `tests/approach.test.js`, mutanter M1429–M1458, Chromium (390 px, lys/mørk). IKKE verifisert: om tiden stemmer med ekte gange; formelen (Tobler) er et gjennomsnitt.

Onboarding: finner — står i stripa etter minuttene; forstår — «106 m opp» forklarer hvorfor 830 m tar 16 min; verdi — du går hjemmefra tidsnok når det er bratt.

## 423. Gangvei først, og kartet rundt deg og neste sving (v1.218.847)
Rapportert med tre skjermbilder fra Mortensrud: «App velger skogssti fremfor gangvei, og bilvei fremfor gangvei. Og brukers posisjon forsvinner bak bunnkortet. Utnytt mer av den "høye" skjermen … trenger at zoomen er sentrert rundt brukers pos og neste sving.»

- **Ruta:** `fetchWalkRoute` ba om kortest i meter, og da teller ikke veitypen. Nå spørres det om to ruter samtidig: gangvei først (`GANGVEI_COSTING`) og ruterens vanlige. Gangveiruta brukes, med mindre den er over 20 % lengre (`MAKS_OMVEI`). Utflukt ber fortsatt om korteste vei (`WALK_COSTING`): der er stier ønsket. Lagrede lengder og høyder fra de gamle rutene brukes ikke (nye nøkler).
- **Målt mot den ekte ruteren:** Marta Steinsviks vei 37: 656 m uten jordsti, 69 m bilvei (før 568 m, 44 og 106). Gamle Bygdevei 111: 654 m, 0 og 36 (før 634 m, 119 og 219). Lillehammer: 755 m (gangveiruta på 964 m ble forkastet). Setesdal og Tromsø: som før, det finnes ikke noe annet.
- **Plassen din:** regnes av den frie delen, målt: kortet, knapperaden og menyen trekkes fra (`_gangBunn`).
- **Zoomen:** så nær som mulig med neste sving i bildet (`gangZoom`), mellom 17 og 18,5. Ovenfra, med 🧭 og på skrå. Nord opp rammes det inn på nytt bare når det trengs.
- **Skjermen:** håndtak, overskrift og bunnmeny er skjult mens Gangruta er åpen (`settKnapperad`, `html.gang-apen`). REIS og nabo-avgangene står. ✕ og 🚶 fører tilbake; kortets høyde er som før.

Onboarding: finner (kartet gjør det selv når 🚶 åpnes) · forstår (✕ er den kjente veien ut) · verdi (du ser deg selv og svingen).
Test `tests/gangUtsnitt.test.js` og `tests/gangTur.test.js`. Endret med vilje: testen som krevde korteste gangvei til stoppet.
**Ikke verifisert:** om ruta treffer den gangveien brukeren selv ville valgt, og hvordan zoomen kjennes i gange. Gangveier som mangler i OpenStreetMap kan ikke velges.

## 424. Kartet glir med deg i fart (v1.218.848)

Rapportert fra buss 72: «kartet må flytte seg jevnt med brukers pos i tråd med målt hastighet, når denne kjører eller sitter på kollektivt. Dette skal vi ha logikk og filter for.»

Logikken fantes (`prikkGlid.js`, Kalman-filteret), men var bare koblet til kjøremodus. Målt på Enturs egen tur for 72 (Lofsrudhøgda, Brunas vei, Blakkens vei, 122 s, 10 målinger i sekundet):

| | før | etter |
|---|---|---|
| Reisekort om bord | prikken hoppet 74–112 m seks ganger og sto ellers; kartet flyttet seg i 13 av 1220 målepunkter | begge flytter seg i hvert bilde mens bussen kjører |
| Underveis | prikken hoppet 5–12 m hvert sekund, kartet fulgte først ved kanten | som over |
| på holdeplassen | – | prikk og kart står helt stille |

- **Én kobling** (`src/ui/ferdGlid.js`): `ferdMål` (hvor du er nå), `ferdPos` (målingen, ikke ro-punktet som henger opptil 74 m etter i fart) og `holdMidt` (deg midt i den delen av kartet kortet ikke dekker). Brukes av kjøremodus, om bord, Underveis og Gangruta.
- **Langs sporet** når turen er kjent (`glidMål({ trase })`), også i svinger. Lenger unna enn `GLID_TRASE_M` (50 m): rett fram, som før.
- **Stopper bussen, stopper kartet:** støy under `STILLE_M` (12 m) flytter ingenting. Uten måling (tunnel) føres prikken høyst 4 s videre.
- **Underveis:** vognen lå delvis bak kortet når kartet fulgte. Nå ligger den midt i det synlige.
- Drar du i kartet, eier du det. «Reduser bevegelse» gir flytting per måling, som før. Løkka går bare i fart i Underveis og Gangruta.
- Kartets lyttere (fliser, merkelapper) varsles hvert halve sekund, ikke for hvert bilde.

Kan ikke verifiseres herfra: hvordan det kjennes på en ekte buss, og hva det koster i batteri og flyt på telefonen.

Onboarding: finner/forstår/verdi — skjer av seg selv i fart, ingenting å lære.

## 425. Stoppet du står ved vinner (v1.218.849)

Rapportert 13:27 ved Blakkens vei: appen sa «Fra Brunas vei · 71 Mortensrud 13:40 · 4 min å gå», mens samme buss 71 gikk fra Blakkens vei 13:39.

Gjenskapt med Enturs avganger: hadde appen først valgt Brunas vei, slapp den aldri, heller ikke etter 48 s ved Blakkens vei. To regler for ro holdt den fast: listevalget (til 800 m unna) og roen på anbefalingen (til et annet stopp er 3 min bedre). Reisesøket hjem spurte fra stoppet i overskriften og bekreftet det samme stoppet.

- Står du innen 100 m av et stopp, slipper begge et stopp appen hadde valgt før. Etter: «Du er ved Blakkens vei · 71 Mortensrud 13:39».
- Samme buss fra to stopp: raden fra det som er nærmest deg (fantes, nå bundet med test for dette tilfellet).
- To stopp like ved deg: overskriften vipper ikke. Et stopp du har valgt selv, røres ikke. Et stopp lenger unna anbefales fortsatt når det gir klart tidligere framme.

Observert, ikke endret: i prøven sier kortet «du sitter på 72» til 2–3 min etter at du har gått av og står stille, selv om overskriften alt har riktig stopp.

Onboarding: finner/forstår/verdi — riktig stopp står i overskriften uten at du gjør noe.
