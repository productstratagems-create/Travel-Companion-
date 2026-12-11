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
