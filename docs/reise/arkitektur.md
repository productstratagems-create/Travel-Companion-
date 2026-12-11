# Reise – arkitektur

`src/views/reise/` er et **avgrenset presentasjonslag**, ikke en ny reisemotor. Alle dommer om reisen kommer fra eksisterende moduler gjennom én adapterfil.

## Moduler

| Fil | Ansvar | Rent? |
|---|---|---|
| `situasjon.js` | de sju situasjonene + UNKNOWN, `LOVLIG`, dwell, `utled`/`avgjør`/`rekker` | ren (ingen DOM/state) |
| `visningsmodell.js` | felles modell: hode, **neste handling**, kart, forløp, alternativer, rekkefølge og vekt, `nøkkel` (styrer re-tegning) | ren |
| `inngang.js` | **adapteren: eneste fil som rører `state` og motorene**; leser fakta, henter avganger, har de tre skrivefunksjonene (`startValgt`, `avsluttReise`, valg) | tynn |
| `topp.js`, `reiseforlop.js`, `alternativer.js` | DOM for hode/neste, forløp/avgangsrader, alternativer (+ søkefelt) | DOM |
| `kart.js` | ett gjennomgående kart (Leaflet via `createMap`), `rammePunkter`, `geometriSignatur` | DOM/Leaflet |
| `index.js` | `monterReise()`, `window._startReise` / `_renderReise` / `_reise`, seksjonsrekkefølge, handlinger | DOM |
| `src/style/reise.css` | designtokens, lys/mørk, vekt, overganger (av ved redusert bevegelse) | CSS |
| `src/reisefase.js` | **delt** reisefase fra legs + klokke (`faseFraLegs`, `reiseFase`, `NAER_FRAMME_MINS`) | ren |

Arkitekturreglene er testet i `tests/reise/arkitektur.test.js`: ren logikk importerer bare hverandre + `canCatch` + posisjonsklassene; bare `inngang.js` importerer `state`/`geo`/`api`/`journey`/`auto`; ingen `watchPosition`/`setInterval`; `window._` skrives bare av `index.js` (tre kroker); `kart.js` har ingen egen `maxZoom`/px-margin/`fitBounds`/`setView` og rammer bare via `ramme()`; `nav.js` og `scheduler.js` importerer ikke Reise; ingen `state.x =` i Reise-filene.

## Livssyklus og GPS

- Ingen egen GPS-watcher og ingen egen timer. `scheduler.js` kaller `window._renderReise` i den vanlige 1 Hz-tikken når `state.view === 'reise'`; hver tikk beregnes situasjon og modell (billig, ren), men **DOM bygges bare på nytt når `modell.nøkkel` endres** (synlig tekst), og kartet bare på nytt tema/ny geometri; en posisjonsfiks flytter bare prikken (`userDot().setLatLng`, som tikker selv til grå).
- Avganger hentes høyst hvert minutt (`OPPFRISK_MS`) eller ved 150 m flytting (`FLYTT_M`), ett kall om gangen (testet).
- Kartet følger `docs/kartregler.md`: innramming bare for nytt tema, brukeren eier kartet etter dra/zoom, «Sentrer» gir det tilbake.
- Innstegning (`navTo('v-reise')` → `_enter` → `window._startReise`) godtar det som faktisk er (f.eks. en reise startet i Underveis) og henter avganger. Avslutt går via `clearJny()` som i Underveis.

## Integrasjon i appen (endringer i eksisterende filer)

| Fil | Endring |
|---|---|
| `index.html` | `<div id="v-reise">` |
| `src/ui/nav.js` | `REISE_MENY_KEY='t.reiseIMeny'`, `REISE_STANDARD=false`, `reiseIMeny()/settReiseIMeny()`, `NAV_ITEMS` (+ `v-reise` sist), `NAV_UNDER_INNSTILLINGER` (+ `v-reise`), `navSynlig`, `_enter`, `show()`-listen, bryter i fieldsettet «menylinjen», `app-nav--tett` ved seks synlige punkter |
| `src/storage.js` | `'t.reiseIMeny'` i `ALL_KEYS` |
| `src/style/components.css` | `.app-nav.app-nav--tett{gap:.5rem}` (kun ved seks punkter; dagens standard er uberørt) |
| `src/scheduler.js` | `case 'reise'` → `window._renderReise` |
| `src/main.js` | `monterReise()` og `reise.css` |
| `src/journey.js` | **eneste endring i eksisterende reisekode:** `doBoard(opt)` og `activateTracking(opt)` fikk en valgfri `opt` (`{c, dir, skjerm}`). Uten `opt` er oppførselen identisk (state.sel, Rutes rute, Underveis). Med `opt` starter Reise en reise uten å bli sendt til Underveis og uten å røre Rutes rute. Kjøretest i `tests/reise/journeyValg.test.js`; kildetekst-testen i `tests/dinRute.test.js` er oppdatert med begrunnelse |
| `src/views/track.js` | `computeState` delegerer til `faseFraLegs` i `src/reisefase.js` og `NAER_FRAMME_MINS` importeres derfra (flyttet uendret, så Reise og Underveis deler **én** definisjon). `tests/alight.test.js` og `tests/folden.test.js` er oppdatert med begrunnelse (verdien 5 er fortsatt navngitt ett sted) |

Ikke endret: `geo.js`, `api/*`, GPS-arkitekturen, `auto.js`, `board.js`, `selected.js`, `userContext.js`, standardverdier og eksisterende preferanser.

## Gjenbrukte eksisterende moduler

`geo.js` (`posNå`, `walkMinsTo`, `haver`), `position.js` (`posState`, `posGrå`, `GRÅ_POS`), `api/liveness.js`, `api/stops.js` (`fetchNearbyStops`), `api/entur.js` (`hentStoppAvganger`), `api/place.js` (`callPlace`), `api/gangTilStopp.js` (`sikreGang`, `gangRuteTil`), `views/auto.js` (`groupDirections`, en ren funksjon; eneste import fra `auto.js`, se under), `reiseoppgaver.js` (`motSentrum`, `hjemover`), `hjemover.js` (`hjemStopp`), `reiseberegning.js` (`canCatch`), `views/journeyStrip.js` (`renderReiseStrip`, `_journeyProgress`), `journey.js` (`doBoard`, `clearJny`), `ui/map.js` (`createMap`, `drawRoute`, `drawWalk`, `userDot`), `ui/kartRamme.js` (`ramme`, `ZOOM`), `ui/polyline.js` (`decodePolyline`), `views/utflukt/ikoner.js`, `views/pakkerDom.js` (`el`), designtokens og eksisterende klasser.

## Det som ikke lot seg integrere (og hva som står i stedet)

| Funksjon | Hvorfor ikke | Nå |
|---|---|---|
| **Reisesøk med bytte til et vilkårlig mål** («Mulighet til å søke etter reisemål») | `fetchTrip`/konvertering til `c._legs` ligger i Rute/Auto og er tett koblet til deres tilstand; å gjenbruke det hadde krevd å skrive om eller kopiere store deler | Søkefeltet filtrerer **direkte avganger** fra stoppene du er ved (ingen nye kall). Uten treff står en melding som viser til Auto-reise |
| **`ombord()`-signalet** (bekreftet ombordstatus) — **KOBLET siden v1.218.361–362** (delt `ombordTilstand`, hypotesekort, GPS-bekreftelse, «stopp foran» fra GPS); raden under beskriver situasjonen da dokumentet ble skrevet | kandidatbyggingen bor privat i `auto.js` (`ombordKandidater`, låsen); å importere den dro inn hele `auto.js`-tilstanden | `ombord` er alltid `null`: om bord står som «etter rutetid», aldri «du er om bord». Modellen støtter allerede `ombord/ombord-tvil` (testet) |
| **Bevegelse/`userContext`** | ingen spor-kilde, se `tilstandsmodell.md` | **nå tilgjengelig som data** (`hvorErDu().bevegelse`, v1.218.454), men ikke brukt av Reise før tersklene er kalibrert; gange antas aldri |
| **Alternative avganger underveis/ved bytte** | krever nye `fetchBoard`-kall for byttestedet (Underveis har dem i sin egen tilstand) | seksjonen står, med ærlig tekst («Vi har ikke hentet alternative avganger for byttestedet») |
| **Reisen fra Rute/Auto-reise som alt-valgt** | Rute og Auto-tavle velger avganger gjennom `tap()`/`state.sel` som navigerer bort | Reise har sitt eget valg (`valgt`, kun i Reise); en reise startet i Auto/Rute vises i Reise som aktiv reise (gjenoppretting) |
| `groupDirections` bor i `auto.js` | flytting til egen modul ville endret `auto.js` | importert direkte (ren funksjon, `auto.js` er allerede lastet av appen); flytting til en egen modul anbefales som egen opprydding |

## Risiko som gjenstår

- Fasen ombord/bytte kommer fra **rutetid** (og sanntidsforsinkelse i legs der den finnes); `ombord()` bekrefter eller svekker den (ikke den eneste kilden).
- Seks menypunkt er trangt på 375 px (egen CSS-regel); verifisert i skjermbilder på 390 px, ikke på ekte telefon.

## Steg 1: utvalget fra Auto-tavle og Auto-reise

- **Adapteren** (`inngang.js`) importerer fra `views/auto.js` de rene, eksporterte funksjonene: `groupDirections`, `filtrerRetning`, `filtrerRetninger`, `utenSkjulteLinjerRetninger`, `knappLinjer`, `AT_RETNINGER`, `AT_RETNING_TEKST`, `AT_RETNING_KEY`, `lagretRetning`, `destinations`, `grunnUtenVane`, `localCodespace`, `sortDirs`, `sortEndLabels`, `sorterKnappTekst`, `listeOverskrift`, `DEST_BLOCK`, pluss `reiseoppgaver` (`gårMotSentrum`, `hjemoverDom`), `radAnkomst`, `reisetidMin/Tekst`, `loadFreq`, `loadSmartHist`, `loadAutoSort/saveAutoSort`. Alt dette er fortsatt den eneste fila i `reise/` som gjør det. Den eneste endringen i `auto.js` er `export` på `MODI_NAVN` og `SKJULT_NØKKEL` (ingen atferdsendring).
- **Rene kjerner i adapteren:** `byggUtvalg` (knapper, filter, merknad, sortering) og `byggPleier` (vanekort) tar alt de leser fra lagring som parametre og testes uten DOM; `lesRetning/lagreRetning/lesSortering/lagreSortering/lesKartfilter` er de tynne lagringslagene; `stabilGang` er hysteresen for gangtiden.
- **Delte nøkler** (valgt retning og sortering): Reise skriver `t.autoTavleRetning` (via `AT_RETNING_KEY`, bare gyldige verdier) og `t.autoSort` (via `saveAutoSort`) bare ved eksplisitt trykk. Reise leser vaner (`t.freqArr`, `t.smartHist`, `t.nesteSvar`) og kartfilter (`t.autoKartSkjult`, `t.autoKartSkjulteLinjer`) og **lærer fortsatt bare via `doBoard`/`clearJny`**. `loadFreq` fjerner gamle oppføringer og skriver tilbake (slik Auto også gjør); det er den eneste skrivingen Reise kan utløse i vanenøklene, og den er idempotent. Arkitekturtesten låser at bare `inngang.js` rører lagring og at den bare skriver `AT_RETNING_KEY` og `saveAutoSort`.
- **Modell og DOM:** `visningsmodell.js` får ferdig utvalg fra adapteren (`valg`, `pleier`, rader med spor/gå-om/framme) og er fortsatt ren; `alternativer.js` tegner kort, overskrift, retningsknapper, sortering, merknad, søk og rader; `index.js` har `onRetning` og `onSorter`.
- **Verifisert at `destinations()` virker uten Auto-tavle-tilstand** (den leser modulnivå-hjelperne `_profilNå`/`_herSom`, men gir rangerte kort også med `_stop` = null); dekket av test.

## «Beste stopp herfra»: samme logikk som Auto-tavle og Auto-reise

Rapportert: Reise tok de to første stedene fra geokoderen i geokoderens rekkefølge. Nå bruker adapteren Autos regler (`velgStopp` i `inngang.js`, ren):

1. **Kilde:** `state.nearestStations` (geo.js, sortert på avstand med transportmidler); geokoderen er bare reserve når geo.js ikke har funnet stopp ennå.
2. **Rangering:** `rankStops` (avstandsbånd, hvilken vei du går, hvor ofte du har brukt stoppet, viktighet) → `fastFørst` (dine faste stopp på riktig tid). Viktighet (transportmidler/linjer) hentes med `fetchStoppLinjer` for de nærmeste stoppene, ett kall per oppfrisking.
3. **Stabilt valg:** `pickStop` med minne (`D.valgt`): en utfordrer innen `PICK_MARGIN_M` (40 m) bytter ikke ut stoppet du har, men et klart bedre bånd gjør. Vurderes ved hver oppfrisking (høyst hvert minutt eller ved 150 m flytting), ikke per posisjonsfiks.
4. **Knutepunkt:** `knutepunkt(valgt, rangert)` (≤ 250 m, høyst tre naboer, nytt transportmiddel først): avgangene hentes fra hovedstoppet og naboene, høyst fire kall per oppfrisking. `stopp[0]` er «beste stopp herfra» og utgangspunkt for vanekort, snarveier, søk, kart og gangtid.
5. **Hodet** sier hvilket stopp utvalget bygger på («Du er ved Mortensrud · ca. 3 min å gå»), som Autos «DU ER VED …».
6. **Meldinger:** er alt skjult av kartets filter, sier toppkortet «Alt herfra er skjult i kartets filter» (ikke «Ingen avganger like ved»); «Ingen holdeplass i nærheten» skilles fra «holdeplassen har ingen avganger».

Ikke endret: `auto.js` (alt som brukes var allerede eksportert). Ikke med: feste av stopp (pinned), stoppvelger, `velgStoppIFart` (stopp på linja du sitter på; hører til om bord).

## Design-refaktorering: kart som bakgrunn, arket over (v1.218.354)
Tilbakemelding fra produkteier: et nytt design med kart øverst og et bunnark (neste handling) som overlapper kartet. **Gjort:** `REKKEFØLGE` er nå hode → kart → neste → (alternativer/forløp); kartet er synlig som standard (`skjultStandard: false`, kan skjules med «Skjul kart»), full bredde; arket (`#rs-neste`) har avrundet topp, dra-håndtak og skygge når kartet vises (`.rs--kart`). Samme fem seksjoner og IDer som før (ingen ny struktur). Modellen har fått `anbefalt` (første avgang du rekker, ingen ny dom), `reisetid` (ankomst − avgang), `gangM` (meter, fra `distM`), `direkte`, `hode.pille` («På vei») og `hode.ankomst` («Ankomst ca. hh:mm»). Framme: «Du er framme!», «Finn neste reise» og «Eller utforsk videre» (Utflukt, Rute via `navTo`).
**Ikke gjort (bevisst, oppfølger):** «Reisen din»-ark (skjerm 5), «Endre reisemål», «Fortsett reisen din»-teksten (TRANSFER beholdes), ny bunnmeny (global meny beholdes), «N bytte» på rader (krever reisesøk; vises ikke der det ikke er kjent).
**Ikke verifisert:** skjermbildene i `docs/reise/skjermbilder/` er IKKE regenerert og viser fortsatt gammel layout — skriptet `scratchpad/reise-skjermbilder.mjs` lot seg ikke få til å vise avgangsradene med fiksturen i denne økta (en oppfriskning tømmer fiksturen; uløst). Layouten er derfor ikke sett på skjerm i lys/mørk, og følelsen på telefon/iOS er ikke prøvd.

## Bølge 1 etter design-evaluering: felles komponenter (v1.218.355)
Evalueringen (design-spesialist, kun lesing) viste at Reise delte fargene med resten av appen, men ingen komponenter. **Nå gjenbrukt:** linjemerket er `ui/linjemerke.js` (`.lm`, med `.rs-linje` som krok); hovedknapp = `.cta-btn`, øvrige = `.cta-btn.secondary`; avgangsrad = `.dep-row` med `.dep-mins` (minutter og «min»), `.dep-mid`, `.dep-spor`; «rekker»/«gå om» = `.dep-reach`/`.dep-gaa` (samme språk som Rute); posisjonsprikk = `--map-you`; knapper/søk 6 px, chips/brikker 20 px, kort 8 px (arket over kartet beholder sin runde topp fra designet). `min` er lagt til på radene i modellen.
**Ikke gjort (bølge 2, krever produktbeslutning):** navn/arkitektur (Tavla/Auto-reise/Reise), kartplassering og -kontroller (`leggTilVerktøy`, kartregler), «Velg denne → Start reisen» vs rad-trykk til avgangsdetaljer. De lokale `--rs-*`-tokene (`color-mix`) er heller ikke byttet ut ennå.
**Ikke verifisert:** layouten er fortsatt ikke sett på skjerm (lys/mørk) eller på telefon; skjermbilde-skriptet viser ikke rader (kjent, uløst). Spesielt bør `.dep-row`-grid (3,8 rem / 1fr / 2,6 rem) kontrolleres mot tre-kolonne-radene i Reise, og at «min»-kolonnen ikke gjør raden for høy.

## Kartsentrert Reise (v1.218.356): kart som bakgrunn, ekspanderbar bunnflate, markører og innganger
Svar på «bevisst ren og tradisjonell»: dynamisk kart med flere reisemuligheter, reiseinfo tettere på kartet, ekspanderbar bunnflate, «Mot sentrum»/«Hjemover» som innganger og ingen stor overskrift/kort per situasjon. **Erstatter** layouten fra v1.218.354 (Reise er fortsatt valgfri og av som standard).
- **Oppbygning** (`index.js`): `#rs-rot` = `#rs-kart` (bakgrunn, full flate) + `#rs-hode` (liten brikke over kartet, ingen overskrift) + `#rs-ark` (`bunnflate.js`). Flatens topp: `#rs-neste` (kompakt linje med tittel, fakta og knapper, ikke et eget kort) og `#rs-innganger`; innholdet (synlig fra *halv*): `#rs-forløp`, `#rs-alt`. Samme IDer som før.
- **Bunnflate** (`bunnflate.js`): tre trinn *peek/halv/full*; handle-knapp (`aria-expanded`, Enter/Space = neste trinn, piler, Escape), vertikalt sveip bare på handle/topp (≥ 40 px), snap når sveipet slippes. Trinnet eies av `L.trinn`, ikke av modellen — å åpne/lukke bygger ikke DOM på nytt. **Første versjon følger ikke fingeren underveis.**
- **Innganger**: «Mot sentrum» og «Hjemover» (`fyllInnganger`), valg lagres som før i `t.autoTavleRetning` og åpner flaten til *halv*. «Mot sentrum» uten avganger den veien er deaktivert og sier det.
- **Markører** (`kart.js`, `mapIcons.stoppEtikettHtml`): stopp med avgang vises som markør med «300 · 7 min +1»; klikk = `onVelg(radId)`. `kartFakta.stopp[].avg` (to første avganger) bare i oversiktstemaet.
- **Fjernet:** `karusell.js` (toppkortet-karusellen), «Vis/Skjul kart»-knappen, `.rs-etikett`-overskriften, ikon-sirkelen i neste-kortet. Modellen (`neste.kandidater`, `KARUSELL_MAKS`, `kart.kanSkjules`) er beholdt men ubrukt av DOM — kan ryddes senere. «Snarveier»-listen (`forløp.type:'oppgaver'`) vises ikke lenger (inngangene erstatter den); modellen har den fortsatt.
- **Ikke gjort:** markørene filtreres ikke etter valgt retning (alle stoppene viser sine første avganger); rute for en valgt avgang tegnes som før (ikke ved markørvalg for alle muligheter); hjemsøk/«raskest hjem» (steg 2); bunnflaten følger ikke fingeren; ingen bunnmeny Reise/Kart/Mer.
- **Verifisert:** skjermbilder (390 px, lys/mørk) regenerert med skriptet (`scratchpad/reise-skjermbilder.mjs` stubber nå Enturs nærmeste-stopp- og avgangssvar, så appens egen henting fyller visningen). Se `docs/reise/skjermbilder/*-390-*.png` (7 situasjoner); `discover-utvalg-*` og `discover-karusell-*` er gamle og viser fjernet layout. **Ikke verifisert:** sveip/snap-følelse og kart/ark-touch på ekte iOS-PWA, kartfliser (blokkert i sandkassen), Leaflet-ytelse med mange markører, halv/full-trinn på skjerm (bare peek er fotografert).

## Toppkort i kortstilen + sammenligning og foretrukket transportmiddel (v1.218.357)
Tilbakemelding fra telefon: toppkortet hadde et annet formspråk enn «Steder du har valgt før»-kortene, og det var ingen måte å sammenligne transportmiddel eller påvirke hva som er foretrukket.
- **Én kortstil:** `reiseforlop.kortInnhold` (navn + «framme / reisetid» til høyre, grunn-linje med «Anbefalt», linjemerke + «går · om N min · spor · gå om») brukes av både pleier-kortene og toppkortet (`topp.byggNesteKort`); CSS-regelen `.rs-kort-knapp,.rs-kort-boks`. Situasjoner uten avgangsvalg (gå til stoppet, om bord, bytte …) bruker samme ramme med tittel og fakta-rad.
- **Sammenlign transportmiddel** (`topp.fyllSammenlign`, `#rs-sammenlign` i flatens topp, vises fra *halv*): beste avgang pr. modus (T-bane, Trikk, Buss, Tog, Båt; den første du rekker, uten god posisjon den tidligste) med gå om, framme, reisetid og «Foretrekk» (`aria-pressed`; samme knapp igjen fjerner valget). Skjules med færre enn to moduser. `modus` settes av adapteren (`auto.filterModus` – én definisjon).
- **Foretrukket modus styrer «Anbefalt»** (`visningsmodell.discover`): første avgang i modusen du rekker; finnes ingen, faller kortet tilbake til første du rekker og sier det («T-bane rekkes ikke herfra nå – første du rekker»).
- **Delt lagring:** `t.autoSort` = `type[-desc][|pref=<modus>]` (`geo.loadForetrukketModus/saveForetrukketModus`; `saveAutoSort` bevarer valget). **Auto-tavle:** modusen løftes først i LISTA (`dirCmp(desc, local, pref)`); «du er ved»-kortet følger den IKKE (den gamle, bevisste avgjørelsen står). Se `docs/auto-tavle-logikk.md`.
- **Flaten:** halv = 70 % og hele flaten scroller (handle står fast); kompakt trinn viser kortet og inngangene, kartet er ca. 40 % av høyden på 390×667.
- **Ikke verifisert:** hvordan det oppleves på ekte iPhone (tekstbrytning i smale kort, «Du er ved»-brikken som brytes til to linjer), at «Foretrekk» føles riktig i bruk, og at Auto-tavle-listen med foretrukket modus leses riktig på en ekte morgen. Skjermbilder: `discover-667-*` og `discover-halv-667-*` (nye), øvrige regenerert.

## Scroll i bunnflaten (v1.218.358)
Rapport fra telefon: flaten var «hakkete, nesten umulig å bruke». **Reprodusert** med berøringsemulering (`scratchpad/reise-skroll.mjs`: CDP `Input.dispatchTouchEvent`, 390×844, halv/full): en vertikal dra-gest som startet på toppkortet eller sammenligningen scrollet **0 px**; fra listen og fra enkelte punkter gikk det. To årsaker, begge i egen kode:
1. `touch-action:none` på hele `.rs-ark-topp` (toppkort, sammenligning, innganger) + sveip-lyttere der. Nå: `touch-action:none` bare på handle (og på toppen i kompakt trinn, der flaten ikke scroller); toppen er `pan-y` i halv/full, og topp-sveip virker bare i kompakt trinn. Lukking i halv/full skjer via handle (klikk/sveip), piltaster og Escape.
2. **Leaflets kontroller (z-index 1000) lå over flaten (z-index 700)** og stjal berøringen der de overlapper den (zoom og den brede kildeangivelsen): gesten som startet under dem ga ingen scroll. Nå `.rs-ark{z-index:1100}` og hodebrikken 1200. (Funnet ved å skjule `.leaflet-control-container` i emuleringen.)
Dessuten: ingen «pop»-animasjon på innholdet i flaten ved ombygging.
**Målt etter:** gesten scroller ~97–123 px fra toppkort, sammenligning, liste og alle prøvde punkter (før: 0 fra toppkort/sammenligning og fra punkter under kontrollene). Hovedtråden var ikke problemet: `tegn()` median ~6–8 ms og null lange oppgaver ved 4× CPU-throttling, ingen ombygging av flaten på 6 s.
**Ikke verifisert:** hvordan scrollen *føles* på ekte iPhone (momentum, iOS-kompositor) – emuleringen viser gestene, ikke iOS-fysikken.

## Bunnflaten og menyen, og linjemerket (v1.218.359)
Skjermbilde fra telefon: bunnflaten gikk ned over menyen, og T-bane-merket var strukket i radene.
- **Reprodusert** (`scratchpad/reise-layout.mjs`, Playwright 390×844, `body`-polstring 47 px simulert): arkets bunn lå **47 px under menyens topp**, og midt på menyen traff ikke menyen. Årsak: `.rs` hadde `height:calc(100dvh − meny)` regnet fra y=0, men startet under body-polstringen/safe-area; i tillegg hadde `.rs` ingen stacking context, så arket (z-index 1100) la seg over menyen (190).
- **Rettet:** `.rs{position:fixed; top:env(safe-area-inset-top); bottom:calc(var(--app-nav-h) + env(safe-area-inset-bottom)); z-index:0; isolation:isolate}` og `#v-reise{padding:0}`. Målt etter: arkets bunn = menyens topp (0 px), menyen treffes. Arkets z-index 1100 (over Leaflets kontroller, scroll-fiksen fra v1.218.358) gjelder nå bare inni Reise.
- **Merket:** `.lm` (Enturs TravelTag, `ui/linjemerke.js`) ble strukket av flex-kolonnen i `.rs-rad-tekst` (153 px bredt for «3»). Nå `.lm{align-self:flex-start;width:fit-content;max-width:100%;white-space:nowrap}` (components.css) og i reiseforløpet `flex:none` på merket + `min-width:0` på teksten. Målt etter: «3» = 36 px, «300» = 50 px, **samme skriftstørrelse (11 px), polstring og vekt i alle elementer**; bredden følger bare linjekoden. Ingen egen merkestil i Reise.
- **Ikke verifisert:** faktisk safe-area, adressefelt/PWA-modus og bannere på ekte iPhone (emuleringen simulerer bare body-polstring); at merket ser riktig ut for alle operatører/linjer utover T-bane og buss i fiksturen; overlappet i Reiseforløp fra skjermbildet lot seg ikke reprodusere (0 px² i emuleringen) – rettet defensivt.

## Underveis: stopp foran, overganger fra stoppene og turens bane (v1.218.360)
Reise manglet tre ting som Auto-reise/Underveis har. Alle bygger på eksisterende byggesteiner; ingenting nytt i Auto.
- **Stopp foran** (`inngang.stoppForan`, ren): stoppene med rutetid etter nå, tidligst først, kuttet ved avstigningsstoppet, høyst `FORAN_MAKS`=8. Samme kilde som Auto-reise (`ombord.stoppFram` over etappens `estimatedCalls`). Bare om bord og nær framme (`fase` ombord/framme). Uten stopp (f.eks. etter gjenoppretting, der `loadJny` har strippet dem): «Vi har ikke stoppene foran på denne turen ennå» – vi gjetter ikke.
- **Reisemuligheter fra stoppene** (`inngang.reiseForan`): Autos `overganger()` + `fetchArrBoard` for de **3 nærmeste** stoppene foran (`OVERGANG_STOPP`), **ett kall om gangen**, **cache pr. stopp og tur**, **budsjett 8 kall pr. tur** (`OVERGANG_BUDSJETT`), nullstilt ved ny tur; aldri pr. sekund. Linja du sitter på er ikke en overgang; spørsmålet gjelder ankomsttiden (`arrBoardSpørsmål`). «Henter …», «Fikk ikke hentet» og «Ingen overganger innen 30 min» er tre ulike setninger.
- **Bane** (`inngang.legForm`): `shape` → formen mellom avgang og avstigning fra turens egen geometri (`turForm`, som starter `fetchJourneyShape` og gir formen på neste tikk) → rette streker mellom stoppene. Geometrien tegnes på nytt bare når den endres (`geometriSignatur`), aldri per posisjonsfiks.
- **Kart:** underveis vises stoppene foran som markører med «Navn · N min» (ikke stoppene nær deg); klikk åpner stoppet i flaten (`onForan`, ikke et temaskifte).
- **Visning:** «Stopp foran» (`#rs-foran`, `reiseforlop.fyllForan`) øverst i flatens innhold: ett sammenleggbart stopp pr. linje, det første åpent; åpen/lukket eies av `L.foranValg` og overlever ombygging.
- **Ikke gjort / ikke verifisert:** stoppene «foran» følger rutetid, ikke GPS-posisjon (Autos `vedOgNeste` er ikke brukt her); ingen «raskere å gå av» (krever mål); fiksturen stubber Enturs svar, så ekte `arrBoard`/`pointsOnLink` for alle operatører og linjer er ikke prøvd, og heller ikke Entur-belastning med ekte svar. Skjermbilder: `onboard-halv-390-*` og `onboard-full-390-*`.

## Velg hvor du går av (v1.218.363)
«Stopp foran» tilbyr alle stoppene foran på turen (opptil `AVSTIGNING_MAKS`), ikke bare fram til målet. Hvert stopp unntatt gjeldende mål har «Gå av her»; målet er merket «går av her».
Valget går `reiseforlop.onAvstigning` → `inngang.velgAvstigning(navn)` → `journey.settAvstigning(jny, meta, idx)` (ren; flytter `dest`, `arrival`, koordinater og siste etappes `toStation`/`arrTime`, ingen ny etappe, ingen ny «startet»-registrering) + `saveJny`.
Samme mønster som «gå av ved …» i Underveis. Auto-reise har ikke en egen avstigningsvelger. Valget teller ikke som reise (bare GPS og et ja gjør det).
Kjent: valg før «Følg reisen» (hypotesekortet) er ikke bygd; `følgTur(nøkkel, nå, tilNavn)` tar imot stoppet, men kortet har ingen velger ennå. Kartets markører kuttes fortsatt ved målet.

### Velg ankomststopp før start (samme dag)
Slik Auto-reise gjør det (velg rute → «ofte brukt» + «alle stopp» med «framme kl»): i «Reise valgt» viser forløpet alle stoppene etter påstigning som knapper. Ett trykk → `inngang.velgAnkomst(valgt, navn)` (ren; nytt `tilNavn`/`ankomstMs`), «Start reisen» starter mot det valgte (`startValgt` bruker `valgt.tilNavn`). «Ofte brukt» = Autos `stopShortcuts` over `loadFreq('arr')`. Stopptidene er nå ankomsttider.

## Stoppvalg i hypotesekortet og én målvalg-definisjon (v1.218.367)
- Hypotesekortet har «Hvor går du av? (valgfritt)» pr. kandidat med samme `fyllStoppvalg` som «Reise valgt». Valget bor i `L.hypoteseMål` (index.js), ikke i `state`, og følger «Følg reisen» (`følgTur(nøkkel, nå, tilNavn)`).
- `journey.velgMålIdx(meta, tilNavn, målNavn)` er den ene regelen (valgt stopp → vanemål → endestopp); Auto-reise (`.ombord-valg`) og Reise (`følgTur`) bruker den. `flyttMål` flytter de fire målfeltene for både overgang og valgt avstigning. `flyttReise` (vanetelling) heter nå `flyttTelling`.

## Menylinjen: alle skjermer er mulige valg (v1.218.370)
Innstillinger → «menylinjen» lister alle åtte skjermer (Rute, Auto-reise, Auto-tavle, Utflukt, Reise, Lagret, Utforsk, Ett bytte unna) som avkrysning, **høyst fem** (`MENY_MAKS`). Underveis er utenfor tallet og kommer av seg selv når en reise er i gang (`_reachable('v-track')`).
Lagring: én liste `t.menyValg` (`menyValg()`/`settMenySkjerm()` i `ui/nav.js`), fast rekkefølge (`MENY_SKJERMER`). Uten lagret liste leses de gamle på/av-valgene (`t.autoReiseIMeny` m.fl.) som utgangspunkt, så ingen mister menyen sin; de gamle setter-funksjonene (`settReiseIMeny` …) skriver til samme liste. Den sjette avvises, og den siste kan ikke fjernes. «Rute står alltid» gjelder ikke lenger: også Rute kan velges bort.
Rekkefølgen styres av brukeren (v1.218.370): `t.menyValg` er en ORDNET liste. Ny skjerm kommer sist; ◀ ▶ i innstillinger flytter ett steg (`flyttMenySkjerm`); knappene i menylinjen legges i denne rekkefølgen (`menyRekkefølge`). Underveis står alltid sist, utenfor de fem.

## Reise i Auto-tavlas språk (v1.218.371, leveranse 1–2)
Bestilt: «samme app» — Auto-tavlas uttrykk i Reise uten å miste tydeligheten.
- **Samme rad, ÉN definisjon:** Reise bygger ikke lenger egen radmarkup. `reiseforlop.radTilTavle(r)` gjør en Reise-rad om til tavleradens form, og `tavleRadHtml` (ui/tavleRad.js) tegner den: stort «GÅ OM N MIN», linjemerke + destinasjon, «til …», FRAMME/går/reisetid, SPOR-boks, aksentstripe på anbefalt, dempet «rekker ikke». `radLi` legger en «Anbefalt»-pille på raden (Reises egen tydelighet). «Nå» regnes tilbake fra radens `ms` og `min` (ingen flyktig klokke i modellen, så nøkkelen er stabil).
- **Toppkortet:** stopphode («beste stopp herfra» + stort stoppnavn + gangtid, `neste.stopphode`) → SAMME rad som «hero» (`heroRad`, ikke klikkbar) → Anbefalt-pille + grunn → «Velg denne». Nøytral kontur (grønt bare på pillen og i «gå om»-fargen). Gangtid/«fra» står bare i stopphodet (som i Auto-tavle).
- **CSS:** de få `#v-auto`-scopede `.at-*`/`.auto-stop*`-reglene gjelder nå også `#v-reise` (`:is(#v-auto, #v-reise)`); resten av `.at-*` var global.
- **Leveranse 3 (v1.218.372):** «Mot sentrum»/«Hjemover» er Auto-tavlas retningsbrikker (`.auto-fra-knapp`, linjene i `<small class="omr-linjer">`, valgt = `.valgt` + aria-pressed). Sammenlign-radene = modusnavn + Anbefalt + Foretrekk over SAMME tavlerad (`tavleRadEl`, ikke klikkbar; «Foretrekk» er knappen).
- **Ikke gjort:** «Dit du pleier nå»-kortene bruker fortsatt `kortInnhold`.

## Standardmeny, Rute etter onboarding og «ikke nå»-stil (v1.218.373)
- **Standardmeny:** Auto-tavle, Rute, Utflukt (i den rekkefølgen; `MENY_STANDARD`), pluss Auto-reise/Reise der de gamle på/av-valgene har dem på. Brukerens egen liste/rekkefølge (`t.menyValg`) går alltid foran.
- **Rute først etter onboarding:** `onboardingBesvart()` (ui/nav.js): «dine faste stopp» er besvart (hjem og jobb), eller brukeren har trykket «ikke nå»/«ferdig» (`t.fasteStoppAvvist`). En profil som alt har brukt appen (`erNyBruker` = false) mister ikke Rute. `navSynlig('v-board')` krever både valget i menyen og dette; `_spørsmålBesvart()` i auto.js tegner menyen på nytt. Kjent: en ny bruker som reiser uten å svare får Rute når første reise/vane lagres (da regnes profilen som brukt).
- **«ikke nå» i installasjonshintet:** knappestilen (`.her-knapp`/`.her-stille`) var bare definert under `#auto-her`; hintet står i `#auto-profil`. Samme stil gjelder nå begge steder.

## Ingen meny i forklaringskortet (v1.218.374)
Første åpning viser forklaringskortet før posisjonsspørsmålet («Appen viser når du må gå … Bruk posisjonen min / velg sted i stedet», `state.posVenter`). Der står ingen bunnmeny: `navHidden('auto')` er sann mens `posVenter` gjelder, og menyen tegnes på nytt (`oppdaterNav`) når kortet besvares (main.js `__startPos`, auto.js). Rute-risikoen (skjult til faste stopp er besvart) står ved lag.
Toppteksten i forklaringskortet er appens navn («reisefølge», `APPNAVN`), ikke modusens («auto-tavle»): `autoTittel()`/`oppdaterAutoTittel()` i views/auto.js, satt ved `renderAuto` og når kortet besvares.

## Første åpning: imøtekommende (v1.218.376)
`posForklaringHtml()` (ui/stedVelger.js): to-toners overskrift («Ikke bare når banen går — **når du må gå.**», aksentfarge på poenget), én støttelinje, en MERKET eksempelrad bygget av den ekte `tavleRadHtml` (ikke klikkbar, `role=img` med tekstalternativ; følger appen i stedet for et skjermbilde), hovedknapp (`cta-btn her-hoved`) med personvern-linja rett under, og «Velg sted i stedet» som egen sekundærknapp. ↻ og ⋮ skjules til posisjon er valgt (`.auto-pos-venter`). Ordlyd og eksempel er byttbare; strukturen er hero → eksempel → valg.
Første-siden sier også at valget kan endres senere og hvor (v1.218.377): «Du kan endre dette senere — trykk på stedet øverst …» (`her-endre`). Det stemmer med stedslinja (`her-bekreftet`, `data-her="velg"`) og «↺ bruk GPS igjen» i stedvelgeren.

## Sted · posisjon som fast innstilling (v1.218.378)
Første-siden lovet «trykk på stedet øverst», men stedslinja skjules når posisjonen er sikker (v1.218.221). Løftet er nå holdbart: **Innstillinger → «sted · posisjon»** viser status («Posisjon: GPS» / «Du har valgt: …») og to valg: «Bruk posisjonen min» (tilbake til GPS) og «Velg sted …» (samme stedvelger som i Auto). Én definisjon av «tilbake til GPS»: `_brukGps()` i auto.js brukes av stedslinja, stedvelgeren og Innstillinger (via `window._brukGps`/`window._åpneSted`, så settings.js slipper å importere auto.js). Første-siden sier nå «… under Innstillinger → Sted, eller ved å trykke på prikken din i kartet».

## Kompakt bunnflate (v1.218.379)
Bestilt: kortet dekket for mye av kartet; kartet skal ha minst halve skjermen, «Velg denne» var for stor, og for mye luft under menylinjen. Kompakt trinn (`peek`) viser nå stopphode + hero-rad + én linje (grunn til venstre med «…», liten «Velg denne» til høyre); gangtid-setningen er skjult (står i stopphodet). Målt i en 390×844-visning med ekte komponenter og CSS: bunnflaten 271 px, kartet ≈ 60 % av høyden over menylinjen. «Velg denne» er 40 px i halv/full og 32 px i kompakt. Menyens bunnluft er `--nav-safe` (40 % av safe-area; knappene ligger øverst i linja). Kjent risiko: nær hjem-indikatoren på iPhone; ikke prøvd på ekte telefon.

## Onboarding i fokus (v1.218.380)
Auto-tavle åpner for en ny bruker med onboardingsspørsmålet i fokus:
- **Onboarding-siden (v1.218.381, erstatter kartstripa):** etter GPS/valgt sted er «Hvor reiser du fra?» HELE siden for en ny bruker: kart, nærmeste stopp, ↻/⋮ og tavle skjules (`#v-auto.auto-onboarding`), og tittelen er «reisefølge». Siden settes bare når kortet er tegnet (`_settOnbSide`), med en rolig ventetid på opptil 8 s («Finner stoppene nær deg …»); svar eller «Hopp over for nå» gir Auto-tavle. Forklaringssiden (før posisjon) har ingen kartstripe.
- **Hurtigvalgene** (retningsknappene «alle / mot sentrum / hjemover …») vises først når onboarding er besvart eller hoppet over — samme regel som Rute i menyen.
- **Kortet «Hvor reiser du fra?»:** to-toners overskrift, hva du får igjen, hjem/jobb som egne kort, og «Hopp over for nå» (var «ikke nå») med ærlig info: lagres bare på telefonen, kan endres under Innstillinger → Min profil.
- **Det lovet kunne ikke alltid gjøres:** «Min profil» kunne bare fjerne hjem/jobb («ikke riktig»). Nå har hver rolle «velg stopp»/«endre» med stoppsøk (`velgFastStopp`, samme regler som kortet), og å svare der løser onboarding (menyen oppdateres via `window._oppdaterNav`).
**Strammet inn (v1.218.382):** onboarding-siden, Rute i menyen og hurtigvalgene gjelder ALLE profiler som ikke har svart på «Hvor reiser du fra?» (hjem og jobb) eller trykket «Hopp over for nå»/«Ferdig» — også de som alt har reist (tidligere unntak via `erNyBruker` fjernet: en eksisterende profil kom aldri til siden). Ett trykk («Hopp over for nå») åpner alt. Fail-åpen: kommer kortet aldri (ingen stopp/dekning) etter ventetiden, slippes Rute og hurtigvalg i økta (`opphevOnboarding`).

## Menylinjen: tre valgfrie + to faste knapper (v1.218.383)
- **Høyst tre valgfrie skjermer** (`MENY_MAKS` = 3; var fem) + Underveis når en reise er i gang, i brukerens rekkefølge. En lagret liste med flere enn tre kuttes til de tre første.
- **To faste knapper** i menylinjen på alle skjermer som har den: **Innstillinger (⚙)** åpner «mer»-menyen (der «innstillinger» står sammen med de andre valgene, ingenting er fjernet) og **oppdater (↻)** kjører skjermens egen oppdatering uten sidelast (Auto: `#auto-refresh`, Rute: `_refreshBoard`, Reise: `_startReise`, ellers gjeninngang). Skjermenes egne ⋮ og ↻ skjules der menylinjen står (CSS).
- **Plassering følger håndinnstillingen** (`t.hånd`): høyrehendt = oppdater helt til høyre og Innstillinger helt til venstre; venstrehendt omvendt. Menylinjen tegnes på nytt når håndinnstillingen endres.

## Kartetikett og innramming (v1.218.384)
- Stoppetiketten har «gåtid: N min» alene på øverste linje; linje + minutter ligger under (`rs-mark-rad` / `rs-mark-avgr`).
- Oversikten rammes på GANG-trinnet (17, før 16), og `ramme()` tar `topp` (statuspillene) og `høyre` (etikettene til høyre for prikken) som padding. Tallene (90 / 150 px) er anslag, ikke målt på ekte telefon.

## Ventesiden med skjelett (v1.218.385)
Mens en ny bruker venter på første tavle (høyst ONB_VENT_MS = 8 s), står teksten «Finner stoppene nær deg …» med tre skjelettrader i avgangsradens form (`ONB_VENTER_HTML`). Skeleton, ikke fremdriftsbar: ventetiden er ikke målbar. Stegtekst («Finner posisjonen» → «stopp» → «avganger») og «Velg sted selv» ble ikke bygd: tilstanden skiller ikke stegene på denne siden, og etter 8 s åpnes tavla uansett.

## Lesbart utsnitt (v1.218.386)
Oversikten rammer aldri lenger ut enn ZOOM.NÆRHET (16): `lesbareKartpunkter` dropper fjerneste stopp til resten får plass; deg og nærmeste stopp blir alltid igjen. Fjernede stopp tegnes fortsatt, de ligger bare utenfor utsnittet (brukeren kan zoome ut).

## Ventesiden slipper alltid (v1.218.387)
Slipp-sjekken for ventesiden lå bare i render; uten svar fra Entur rendret ingenting, og siden sto til brukeren trykket oppfrisk. Nå har ventetiden egen klokke (`_planleggOnbSlipp`), og grensen er 5 s (var 8 s). Reprodusert ikke mot ekte Entur; årsaken er utledd fra koden.

## Onboarding og tavle sammen (v1.218.388)
Skjermbilde: kartet og «nærmeste stopp» sto over «Hvor reiser du fra?». Årsak (utledet fra koden): ventetiden gikk ut (nå 5 s) før tavla var hentet, tavla ble åpnet og onboarding opphevet; da svaret kom, ble faste-stopp-kortet tegnet under den. Nå husker økta at tavla er sluppet (`_onbSluppet`), og kortet tilbys ikke oppå den. Det tilbys igjen ved neste åpning. Ikke reprodusert mot ekte Entur.

## Onboarding før tavla (v1.218.389)
Bestilt rekkefølge: forklaringskort → «Hvor reiser du fra?» → Auto-tavle. `tilbyFasteStopp` tar `stoppFunnet` (nærmeste stopp finnes) i stedet for `tavleVist`; kortet venter ikke på tavla, som hentes i bakgrunnen mens onboarding-siden står. Ventesiden står bare til stoppsøket er ferdig (maks 5 s); `_onbSluppet` er sikkerhetsnettet hvis stoppsøket ikke leverer. Kjent: uten linjedata kan første forslag rangeres bare på avstand, og lista bytter én gang når tilbudet blir kjent (`fasteRo`). Ikke sett mot ekte Entur/telefon.

## Onboarding hoppes ikke over (v1.218.390)
Rapportert: appen hoppet over onboarding-spørsmålene. Mest sannsynlige årsak (utledet fra koden): spørsmålskøen husker svaret i 10 s (`SPØRSMÅL_MS`). Er det «ingen» mens stoppsøket pågår, huskes det til lenge etter at stoppene er funnet, og 5-sekundersgrensen (`ONB_VENT_MS`) rekker å slippe tavla (`_onbSluppet`) før kortet vurderes på nytt. Nå huskes ikke «ingen» for en bruker som ikke har gjort onboarding. Ikke reprodusert mot ekte Entur.

## Etter svaret slipper tavla (v1.218.391)
Rapportert: etter at spørsmålene var besvart sto siden stille til nettleser-refresh. Årsak (utledet fra koden): `_fasteVist` ble satt når kortet ble tegnet, men aldri nullstilt når køen sluttet å tilby det (begge svart, eller «ikke nå»/besvart i dag). `_settOnbSide(false)` krever `!_fasteVist`, så onboarding-siden (som skjuler tavla) ble stående. Nå nullstilles `_fasteVist` når kortet ikke tegnes, og kartet måles på nytt (`_invalidateAutoMap`) når siden åpnes, siden det målte 0 px mens det var skjult. Ikke reprodusert i nettleser mot ekte Entur.

## Alternativstoppet tilbyr bare linjer det betjener (v1.218.392)
En rad blir alternativ ved et stopp («rekk den på …», lappen på kartet, streken) bare når stoppets kjente linjer (`stoppLinjer`) inneholder radens linje. Er stoppets linjer ukjente, foldes ingenting bort. Én definisjon: `linjeGjelderStopp` i src/views/auto.js, brukt i `avgangerFra`, valget av alternativstopp (`_atAlt`) og tildelingen av «rekk den lenger ned». Rapportert: T-bane 3 sto som tilbud ved bussstoppet Stenbråten. Årsaken i datastrømmen er ikke påvist (ikke reprodusert mot ekte Entur); dette er vernet som gjør at feilen ikke kan vises, ikke funnet rotårsak.

## Rotårsak: bein fra nabostoppet (v1.218.393)
Rapportert: T-bane 3 tegnet fra bussstoppet Stenbråten. Reprodusert med ekte Entur-data (tests/fixtures/mortensrud-t3-entur.json): Stenbråten (bussstopp) er tavlas stopp, Mortensrud T er nabostopp i knutepunktet; T-bane-radene stemples med `_fra` (Mortensrud), men `edderkoppBein` lot alle bein starte i tavlas stopp og stopplappen listet alle beins linjer. Nå har hvert bein `fra`; tegningen starter i `beinOrigo` (nabostoppets koordinater), lappen ved tavlas stopp viser bare egne bein (`beinFraStopp`), nabostoppets lapp viser sine. Linje-vernet fra v1.218.392 står (alternativstoppet). Knutepunktet (`knutepunkt`) er uendret: det velger nærmeste stopp som tavla, og tar med nabostopp med andre transportmidler først.

## ⚙-menyen innenfor skjermen og skjul-chipen bort fra kompasset (v1.218.394)
- `forankreMeny` (src/ui/nav.js): mer-menyen forankres til knappens side (venstre halvdel → venstre kant i linje, ellers høyre), alltid med 8 px margin og `max-width: calc(100vw - 16px)`. Før: alltid til høyre, så ⚙ ved venstre kant (høyrehendt, v1.218.383) åpnet menyen ut over skjermen.
- `kartChipSide` (src/haand.js): «▴ skjul» står på motsatt side av kompasset (`kompassHjørne`): høyrehendt → chip til høyre, venstrehendt → til venstre. Før: alltid til venstre, over kompasset for høyrehendt. `settKartChip` (src/ui/kartVerktoy.js) oppdaterer ved hånd-hendelsen.
- Sett som statisk snapshot (bygget CSS, 390 px, begge hender): menyen innenfor vinduet, chip og kompass overlapper ikke. Ikke sett på ekte telefon.

## Kartene blinker: hysterese i kartnøkkelen (v1.218.395)
Rapportert (skjermopptak): elementer på kartene blinker. Reprodusert i nettleser (Playwright mot bygget app, ekte Entur-data, GPS-jitter ±3 m, 16 posisjoner): 440–1270 DOM-mutasjoner per 8 s — hele kartet tegnet på nytt hvert sekund — i 14 av 16 posisjoner; 9 etter rettelsen. Årsak: nøkkelen avrundet posisjonen til tre desimaler (~100 m), og nær en avrundingskant flipper nøkkelen for hver GPS-fiks. Samme feil for gangminuttene. Rettelse: `src/ui/kartHysterese.js` (`snapPos`, `snapMin`): nøkkelen bytter først når du har flyttet deg POS_HYST_M (60 m); brukt i Auto-tavle og Rute. I samme leveranse: skjul-chipens modifikator (v1.218.394) ble slettet ved hver tegning (`className` ble satt på nytt) → chipen havnet igjen over kompasset; nå beholdt.

## Reisekort (v1.218.396)
Ny skjerm «Reisekort» i menylinjen og under Innstillinger (`v-reisekort`, 🗺️), på lik linje med de andre. Bestilt: Auto-tavlas innhold og Reises bruk av kart i bakgrunnen, med et bunnkort som trekkes TRINNLØST (ikke i steg som Reise). Valg av produkteier: Auto-tavlas eget kart fullskjerm bak, og kortet hviler hvor som helst (høyden huskes, `t.reisekortH`).
- En MODUS av Auto-tavle, som «ett bytte unna» (`settReisekort`/`erReisekort`, `navTo('v-reisekort')`): stoppvalg, rader, gangtid og henting har ett hjem i auto.js.
- `src/ui/reisekort.js` eier bare formen: kartet flyttes ut av toppen og legges fullskjerm bak (CSS `#v-auto.reisekort`), resten av #v-auto flyttes (ikke bygges på nytt) inn i `#rk-ark` med et håndtak som følger fingeren 1:1 (pointer-capture), piltaster, Home/End. Slås modusen av, legges hvert element tilbake.
- Kartet kan ikke skjules i Reisekort, og innrammingen rommer punktene OVER kortet (`reisekortBunn`).
- Sett i bygget app mot ekte Entur (Playwright, 390 px): kortet dras i 50 px-steg uten trinn, laveste 168 px, høyden huskes over reload, struktur gjenopprettet ved bytte til Auto-tavle, begge hender.

## Reisekort: topplinja som dra-felt (v1.218.397)
Rapportert (skjermbilde fra iPhone): et tomt hull mellom håndtaket og «beste stopp», og et lite dra-felt. Årsak: `#auto-topp` er `position:sticky; top:env(safe-area-inset-top)` (iPhone ca. 59 px), og id-regelen `#v-auto #auto-topp` slo min klasseregel; i en nettleser uten safe-area var det usynlig. Nå står topplinja (tittel, beste stopp, gangtid) fast rett under håndtaket (`#rk-topp`, ikke sticky), og håndtaket + topplinja er ett dra-felt: berøringen blir først et drag etter 6 px, så trykk på stoppvelgeren virker som før, og klikket etter et drag svelges. Kortets laveste høyde er håndtak + topplinje (målt, `ResizeObserver`), høyst 90 prosent. Åpnes «andre holdeplasser», rulles bare den lista (maks 40 prosent av området).

## Reisekort: samme kartsymbolikk som Reise (v1.218.398)
Bestilt: «Bruk samme symbolikk med mer i Reisekort kartet som i Reise.» I Reisekort tegnes stoppene som i Reise: modusglyf i modusfarge for nærmeste stopp per transportmiddel («tilbudet rundt deg»), «gåtid: N min», avgangsbrikker («73 · 2 min», anbefalt utheves) og stille prikker for resten (høyst `NØYTRALE_MAKS`). `src/views/reisekortKart.js` (`reisekortStopp`) gjør Auto-tavlas data (retninger med `calls`, nabostoppenes `call._fra`) om til Reises form og DELEGERER til Reises egne `tilRad`, `tilbudPerModus` og `rekker`: én definisjon. Raden hører til stoppet den går fra (T-bane 3 aldri på Stenbråten). Alternativstoppet får symbol av avgangene lappen kjenner. «Med mer»: Auto-tavlas egne lag (bein/streker til målene, plattformer, gangrute, filter, posisjonsprikken) tegnes uendret. Auto-tavle og Reise er uendret. Klikk på et stopp velger det som før. Sett i bygget app mot ekte Entur (Playwright): glyf + gåtid + brikker på Kantarellen og Bjørnerud, side om side med Reise. Ikke sett på telefon; trangt kart ved mange bein er ikke målt ved høyere zoom.

## Innstilte avganger foldes sammen med «ikke rekker» (v1.218.399)
Spurt (skjermbilde fra Furulund): en innstilt avgang som rekkes tidsmessig sto som første rad i hovedlista med «første du rekker»-streken, mens de andre innstilte lå i gruppen «avganger du ikke rekker». Nå deler `tavleDel` (src/ui/tavleRad.js) på «kan tas»: `ikke = !rekker || innstilt`, `rekker = rekker && !innstilt`. Innstilte foldes (ikke kastes, v1.218.126: den som venter på den skal se at den er innstilt) og beholder overstreking og merke inne i gruppen. Overskriften er `ikkeTekst`: «N avganger du ikke rekker», «N innstilte avganger» eller «N avganger du ikke rekker · M innstilt». Er bare ikke-rekkbare og innstilte igjen, står «ingen avganger du kan ta nå» over gruppen. Gjelder Auto-tavle og Reisekort; Rute og Reise har egne lister og er uendret.

## Reisekort: kartets kontroller over kortet, fokusknappen (v1.218.400)
Bestilt: fokusknappen (◎) på Reisekort-kartet, med samme funksjoner som i Auto-tavle. Knappen fantes i Reisekort (Auto-tavlas verktøysøyle: lag og ◎), men lå nederst i kartet og dermed bak bunnkortet (reprodusert i bygget app: søyle y 663–749, kort fra y 394). Nå settes kortets høyde som `--rk-h` også på `#v-auto`, og CSS løfter kartets nedre kontroller (søyle, kreditterering, skala) like over kortet (`.leaflet-bottom{bottom:calc(var(--rk-h) + 8px)}`); de følger kortet 1:1 under drag og følger håndinnstillingen som før. Er kartstripa over kortet lavere enn `RK_SØYLE_PX` (200), skjules søylen (`rk-trangt`). Fokusfunksjonene er uendret (`nesteFokus`, `KART_FOKUS_TAVLE`, `lagreFokus`, `_brukFokus`): samme rekke som Auto-tavle (vei til stoppet → plattform → hele ruter → oversikt). Forskjellen er at `_rammFokus` rammer punktene OVER kortet (padding + `panBy`, samme regel som oversikten). Formknappen (⤢) forblir skjult i Reisekort. Sett i bygget app mot ekte Entur, høyre- og venstrehendt.

## Symbolnivå: ett system etter zoom og LEDIG flate (v1.218.401)
Spurt (skjermbilde fra Reisekort, zoomet langt ut: store etiketter som overlapper): «hvordan etablere et nivå som er proven, som skalerer bra med zoomnivåer og kartets evne til å være tilpasset ledig skjermområde?» Proven (Google, Apple, Citymapper, Mapbox symbol layers): detaljnivå per zoom + prioritert kollisjonsrydding + et budsjett av LEDIG flate. Beinlappene hadde det (`nivåTak`, `lappNivåer`, §10); Reise-etikettene på stopp (v1.218.398) hadde det ikke.
- `src/ui/kartNivå.js`: `nivåTak` flyttet hit (én tabell; auto.js re-eksporterer), `symbolTak = nivåTak − 1`, `ledigFlate` (kartet MINUS bunnkortet og kontrollene) og `symbolNivå` (nivå 0 glyf · 1 + gåtid · 2 + beste avgang · 3 full; flatebudsjett `SYMBOL_ANDEL` av ledig flate; minst viktige senkes først, anbefalt og nærmeste per transportmiddel sist, gulv 1 for det viktigste).
- Feilen i skjermbildet: `lappNivåer` fikk hele kartboksen, også delen bak bunnkortet; nå ledig høyde (`box.height − reisekortBunn()`). Kartnøkkelen følger kortets hvilehøyde (`|rk`), så nivåene regnes på nytt når kortet slippes.
- Etiketten tar nivå (`stoppEtikettHtml(e, nivå)`; utelatt = full, så Reise er uendret). `ryddKart` ser nå `.rs-mark--tilbud` (type `symbol`, prioritet 1,5): kortform = uten brikker, skjult = bare glyfen blir stående.
- Målt i bygget app mot ekte Entur (Playwright, 390 px, kort 420 px): kartzoom 11 → glyf; 12–13 → + gåtid; 14–15 → + beste brikke; 16+ → full for viktigste, de andre senkes av budsjettet. Før: alle etiketter full på alle zoom og 2 av dem bak kortet ved lav zoom.
- Ikke gjort: gruppering (cluster) av stopp som overlapper som glyfer ved ekstrem utzooming; dempet basiskart; Reise-kartet bruker ikke systemet ennå (egen leveranse).

## Auto-kort (v1.218.402)
Ny skjerm «Auto-kort» (`v-autokort`, 🚏) i menylinjen og under Innstillinger, på lik linje med de andre. Bestilt: Auto-reises innhold kombinert med bunnkort og kart, slik Reisekort ble laget av Auto-tavle. Samme kortform (`src/ui/reisekort.js`: fullskjerms kart bak, trinnløst bunnkort med topplinje som dra-felt, ◎/lag over kortet, Reise-symbolikk og symbolnivå), men Auto-REISES innhold (retningsradene «mot Mortensrud …» med tider) og Auto-reises fokusrekke. Én kortform i auto.js (`_reisekort`), to innhold: `erReisekort() = kort && tavle`, `erAutoKort() = kort && !tavle`; `navTo('v-autokort')` setter tavle AV og kortformen PÅ. Å slå av tavla slår ikke lenger av kortformen. Tittel «auto-kort», aktiv-merket lyser «auto-kort». Sett i bygget app mot ekte Entur (Playwright): bytte Auto-kort ↔ Reisekort ↔ Auto-tavle gjenoppretter strukturen hver gang, uten feil i konsollen.

## Lapper under knappene og gjennomsiktige kartknapper (v1.218.403)
Bestilt (skjermopptak fra Reisekort): lapper i kontakt med knapper blinker; lappene skal legge seg UNDER knappene, knappene skal være lett gjennomsiktige, på alle kart. Opphever v1.218.66 («flytt lappene bort fra zoomknappene») for knappene.
- Reprodusert i nettleser (Playwright, bygget app, falsk GPS i bevegelse): lappene byttet synlig/borte opptil 1,9 ganger i sekundet (27 vipp på 14 s; lappen «73» alene 12). Etter: 18 vipp, «73» 3; resten er ekte tekstendringer (gåtid-minutter).
- Knappene (`.kart-verktøy`, `.kart-kompass`, lag-panelet) er ikke lenger hindre i `ryddKart` eller `_kartHindre`; Leaflets kontroller ligger over lappelagene (z 1000 mot 650/600), så lappene havner under. Bare brukerprikken og kreditteringen holdes fri.
- Hysterese i `ryddLapper` (`LAPP_HYSTERESE_PX` = 4): en lapp som sto forrige gang tåler noen piksler overlapp, en som var skjult krever noen piksler luft, så en lapp på kanten ikke vipper for hver omtegning.
- Omtegnede lapper får forrige avgjørelse straks (`anvendForrige`), så en lapp som var skjult/kort ikke vises i første bilde i de ~80 ms før ryddingen regner på nytt.
- Ett token `--kart-knapp-bg` (`rgba(var(--bg-rgb), .55)` + `blur(3px)`) for alle kartknapper: verktøysøylen, kompasset, utvid, zoom, skjul-chipen og Reises «Sentrer», i mørk og lys modus. Målt alfa 0,55 i begge temaer.

## Auto-rute (v1.218.404)
Ny skjerm «Auto-rute» (`v-autorute`, 🛤️) i menylinjen og under Innstillinger. Rutes innhold kombinert med bunnkort og kart, slik Reisekort/Auto-kort ble laget. Samme kortform (`src/ui/reisekort.js`), nå for to visninger: `KORT_VISNINGER` = `auto` (#v-auto: kartet `#auto-map-wrap`, topplinja `#auto-topp`) og `rute` (#v-board: kartet `.map-wrap`, et direkte barn, og topplinja `.board-header-slim`, ruta «Mortensrud → Jernbanetorget» med ⇄). Auto-rute får en tittel «auto-rute» i topplinja (Rute har ingen skjermtittel). Ett kort om gangen: å slå på det ene slår av det andre; av-kall for en annen visning rører ingenting. Rute er en modus av Rute (`settRuteKort`/`erRuteKort`, `navTo('v-autorute')`, aktiv-merket lyser «auto-rute»). Rute-kartets alle innrammingstrekk rommer kortet (`ramme(..., { bunn })`, fokusrammen med padding + `panBy`), og kartnøkkelen følger kortets hvilehøyde. Nytt for kartet som direkte barn: alt legges tilbake i NØYAKTIG opprinnelig rekkefølge når kortet slås av. CSS: `#v-board.reisekort` (fullskjerms kart, ◎ og lag over kortet, `#dep-list` ruller i kortet, ikke selv).
Ikke gjort: Reise-symbolikken (stoppetiketter fra Auto-tavlas data) bruker ikke Rutes eget kart; Rute har sine egne markører, som er uendret.
Sett i bygget app mot ekte Entur med ruta Mortensrud → Jernbanetorget: bytte Rute ↔ Auto-rute ↔ Auto-kort ↔ Auto-rute ↔ Rute gjenoppretter strukturen hver gang, uten feil i konsollen.

## Standardmeny: Auto-rute og Reisekort (v1.218.405)
Bestilt (skjermbilde av menylinjen ⚙ · Auto-rute · Reisekort · ↻): «Dette skal være default menyen.» `MENY_STANDARD = ['v-autorute', 'v-reisekort']` (før: Auto-tavle, Rute, Utflukt). Gjelder en profil uten lagret `t.menyValg` og uten gamle på/av-valg (`t.autoReiseIMeny` osv.); en profil med lagret meny eller gamle valg er uendret (den gamle standarden `MENY_ARV` leses bare for dem). Auto-rute vises først når onboardingen er besvart (som Rute), så en ny bruker ser bare Reisekort til da.
Oppstart følger menyen (`autoStartModus`): Auto-reise i menyen → vanlig; ellers Auto-tavle → tavle; ellers Reisekort; ellers Auto-kort. `show('v-auto')` bruker den bare i ren standard-tilstand, så et eksplisitt valg aldri overstyres. Ny bruker lander dermed på Reisekort, og Reisekort lyser i menyen. Sett i bygget app: tom profil → ⚙ · Reisekort · ↻ (onboarding); onboarding besvart → ⚙ · Auto-rute · Reisekort · ↻, åpner på Reisekort; profil med lagret meny uendret.

## Reisekort er startskjermen (v1.218.406)
Bestilt: «Reisekort skal være default skjerm som appen åpnes med etter at onboardingspørsmålene er besvart.» Før åpnet appen på en lagret rute (Rute), på Utforsk i helgen, på et gammelt mål eller på Auto-tavle/Auto-reise, avhengig av hva profilen hadde, og ingenting i menylinjen lyste. Nå: står Reisekort i menylinjen, gir `landingChoice` `'auto'` (`reisekortStart`) foran lagret rute, helgemodus og gammelt mål, og `autoStartModus` åpner Auto-skjermen i Reisekort-modus (foran Auto-reise og Auto-tavle). En reise som pågår, en delt lenke og en åpen Utflukt går fortsatt foran, og et UTTRYKKELIG «auto-reise av» (Rute) overstyres ikke. Uten Reisekort i menyen er alt som før. Sett i bygget app (Playwright, fem profiler): avvist, lagret rute, svart på faste stopp og meny med Auto-tavle åpner alle på Reisekort; «auto av» åpner på Rute.

## Onboarding-siden og kortformen (v1.218.407)
Rapportert: den andre onboarding-siden («Hvor reiser du fra?», morgen og hjem) kom ikke opp for nye brukere. Årsak: etter at Reisekort ble startskjerm (v1.218.405/406) lander en ny bruker i kortformen, der `#auto-profil` ligger inne i bunnkortet (`#rk-ark`), og onboarding-CSS-en (`#v-auto.auto-onboarding > *:not(#auto-topp):not(#auto-profil){display:none!important}`) skjuler alle direkte barn som ikke er `#auto-topp`/`#auto-profil`, altså hele kortet. Reprodusert i bygget app med en ny profil (kortet `display:none`, profilen 0 px høy). Rettelse: kortformen slås AV mens onboarding-siden står (`_settOnbSide`) og PÅ igjen når den er besvart; `settReisekort` respekterer det. Sett i bygget app: onboarding-siden vises (469 px, tre knapper), og etter «Hopp over for nå» kommer Reisekort med kart og kort og Auto-rute i menyen.

## Forklaringskortet og kortformen (v1.218.408)
Rapportert (skjermbilde fra iPhone): den første onboarding-siden («Ikke bare når banen går — når du må gå», «Bruk posisjonen min») sto i et bunnkort. Den skal være en hel side uten kort, kart og meny, som den andre onboarding-siden. Årsak: kortformen (startskjerm siden v1.218.406) var på mens `state.posVenter` var sann. Rettelse: kortformen er AV så lenge posisjonsspørsmålet venter, og styres av én regel (`_reisekort && !_onbSide && !state.posVenter`) i `_settOnbSide`, `settReisekort` og `oppdaterAutoTittel` (som kalles hver gang `posVenter` endres). Sett i bygget app (Playwright, ny profil): forklaringskortet som hel side (ingen kort, kart 0 px) → «Bruk posisjonen min» → onboarding-siden om faste stopp (ingen kort) → «Hopp over for nå» → Reisekort med kart og kort og Auto-rute i menyen.

## Alle veier inn i Rute ender i Auto-rute (v1.218.409)

Regelen sitter ett sted: `show('v-board')` i `src/ui/nav.js` slår på kortformen
(`_settRuteKort(true)`) når Auto-rute står i menylinjen. Det dekker innstillinger
«bruk», favoritter, plan, utforsk «følg», avsluttet reise, «andre avganger»,
retur-veksling og goBack. Oppstart for «auto-reise av» går ikke gjennom `show()`,
så `src/main.js` kaller `show('v-board')` etter `startBoard()`.

Unntak: trykker du selv på «Rute» når både Rute og Auto-rute står i menyen,
markerer `navTo` valget (`_ruteValgt`) og du får vanlig Rute. Uten Auto-rute i
menyen er alt som før. Testet i `tests/autoRuteInngang.test.js`.

## «Underveis»-stripa i Reisekort (v1.218.410)

Stripa «3 # underveis · til … ANK 09:04 ×» som Auto-rute viser (global `#onboard-chip`
over menyen) står i Reisekort (og Auto-kort) som et element i kortet, rett under
tittelen: `#rk-chip` i `#auto-topp`. `ui/chip.js` (`updateOnboardChip`) fyller begge
fra samme markup (`fyllChip`), så innhold og knapper (trykk → underveis, × avslutter)
er like. Utenfor kortformen er `#rk-chip` skjult (`#v-auto:not(.reisekort)`); den
globale stripa er fortsatt skjult på v-auto. Øvrige elementer i kortet flyttes ned.
Testet i `tests/rkChip.test.js`.

## Reisekort for hele reisen (v1.218.412)
Bestilt: valgt avgang og underveis skal bo i Reisekort (kortet forlates aldri under en reise). `src/ui/reisekort.js` har to nye oppsett i `KORT_VISNINGER`: `valgt` (`#v-selected`, kart `#sel-map-wrap`) og `under` (`#v-track`, kart `#t-map-wrap`); topplinja er skjermhodet (← tilbake, tittel, ⋮). Regelen sitter i `show()` (nav.js): kortformen slås på for `v-selected`/`v-track` når du kom fra Reisekort/Auto-kort (`_kortFlyt`), og forblir på avgang → underveis; andre veier inn (Rute, favoritter …) gir skjermene som før. Den globale underveis-stripa skjules i kortflyten (`html.view-kortflyt`), siden kortet ligger over menyen.
- Kartet bak rammes over kortet uten at hvert kall må si det: `ramme()` (`src/ui/kartRamme.js`) bruker `reisekortBunn()` som standard `bunn` når kartet ligger i `#v-selected.reisekort`/`#v-track.reisekort`. Kartene får `window._invalidateSelMap`/`_invalidateTrackMap` for omtegning når kortet dras.
- Knapperaden (forrige · REIS · neste) legges i kortets rullefelt (`#rk-innhold`) og klistrer til kortets bunn; før lå den utenfor kortet og havnet øverst (funnet i skjermbildet).
- Rettet underveis: Auto-rute-regelen (v1.218.409) sjekket et gammelt flagg (`erRuteKort`) og hoppet over kortformen når et annet kort hadde tatt over (avsluttet reise endte i vanlig Rute). Nå kalles `settRuteKort(true)` alltid (idempotent).
- Testet: `tests/reisekortHeleReisen.test.js`; sett i bygget app (Playwright, 390 px, mot ekte Entur): rad → valgt avgang i kort, REIS → underveis i kort med ekte bane, ← avganger → Reisekort, avslutt → Auto-rute.
- Ikke gjort: fase 3-innholdet er Underveis-skjermens eget innhold (ikke Reise-kortets stopp foran, «Gå av her» og overganger); «framme → retur-forslag» i kortet; lys modus og venstrehendt er ikke sett for valgt avgang; ikke prøvd på ekte telefon.

## Folder som huskes: skjul det meste, la brukeren åpne (v1.218.413)
Bestilt: «Skjul det meste, la bruker åpne elementene — og husk hva bruker har åpnet.» Før: 11 `<details>`, og åpen/lukket sto i modulvariabler (`_sideFoldÅpen`, `_atIkkeÅpen`, `_foldÅpen`) — borte ved omlasting. Nå én definisjon, `src/ui/fold.js`: en fold har et navn (`data-fold`), standarden er LUKKET, og valget huskes i `t.folder` (profilnøkkel, i `ALL_KEYS`, tømt av «slett alt appen husker»). `foldAttr(navn)` til HTML-strenger, `anvendFold(rot)` til statisk DOM, `bindFold()` (main.js) er én capture-lytter på `toggle`.
- **Reisekort:** hurtigvalgene og «hvor langt» ligger i `<details class="auto-filterfold" data-fold="retning">` (`filterFoldHtml`, auto.js) med én linje som viser valget («⇄ alle · velg retning ▾»). Bare kortformen; Auto-tavle uten kort er uendret. Målt i bygget app (390 px): lukket sparer ca. 300 px høyde i kortet; åpnet viser alle valg; åpen tilstand overlever omlasting.
- **Underveis:** været (`t-weather`) er foldet (`data-fold="vaer"`), oppsummering = ikon og temperatur.
- Alltid åpent (ikke foldbart): det som svarer på fasens kjernespørsmål (når/hvor går jeg av, neste stopp, ankomst).
- Ikke gjort: de tre eksisterende minne-lytterne (`_sideFoldÅpen` m.fl.) er ikke flyttet over til `fold.js`; stopp foran, byttekort, planlegg/del og kartlag er ikke foldet; Auto-tavle uten kort har fortsatt synlige hurtigvalg. Ikke prøvd på telefon; om hurtigvalgene bør være foldet som standard for nye brukere (oppdagbarhet av «hjemover») bør vurderes etter bruk.

## Posisjon og usikkerhet kun i kartet (v1.218.414)
Bestilt: «Marker / informer om brukers posisjon og graden av usikkerhet kun i kartet.» Utløst av skjermbilde fra Reisekort: «Du er her: ca. nær Lofsrudhøgda 17D» sto øverst i kortet og sa det prikken og usikkerhetsringen alt sier. `herVises` (src/views/auto.js) har ikke lenger `usikker` som grunn: linja står bare når den er en handling, ikke en beskrivelse — valgt sted du kan angre (`manuell`), «trykk i kartet» (`kartVelg`), ingen posisjon å vise (`ukjent`), og forklaringen/velkomsten. Kartet bærer posisjonen (blå prikk), usikkerheten (ring etter nøyaktighet; testet med 300 m) og alderen (grå prikk); trykk på prikken åpner stedvelgeren (`påTrykk`). «ca.» står fortsatt på gangtid («ca. 2 min å gå»), siden det er en følge for valget.
- Testet i `tests/duErHer.test.js` (reproduksjonen feilet før). Sett i bygget app (Playwright, 390 px, accuracy 300 m og 10 m, mørk og lys): linja står ikke, ring og prikk synes.
- Ikke gjort: adressen («nær …») vises ikke noe sted lenger; manuelt valgt sted har fortsatt egen linje; ikke prøvd på telefon.

## Innstillinger ryddet: testing og måling i egen undermeny (v1.218.416)
Bestilt: «Rydd opp i Innstillinger menyen. Legg test-relaterte saker under en egen undermeny. Legg til rette for at resten er selvforklarende for vanlige brukere.»
- **Ny undermeny «Testing og måling»** (`#v-prefs-test`, rad nederst i Innstillinger, «← innstillinger» tilbake): testposisjon, turopptak, GPS-takt, drift og knappebruk er flyttet hit med uendrede id-er (`settings.js` finner dem som før; `show('v-prefs-test')` kaller `showPrefs`). Målingene ligger i `#test-maling`, skjult uten samtykke; da står `#test-maling-av` med en forklaring i stedet for tomme lister (`renderMemory`).
- **Resten gruppert** i fem grupper med overskrift: Menylinja og start · Gange og tid · Posisjon og sted · Utseende og bruk · Personvern og minne, og «For testere» (raden til undermenyen). Etikettene er spørsmål eller klare fraser («hvor fort går du?», «sikkerhetsmargin», «hvilken hånd bruker du?», «fargetema») og hvert valg har en hjelpelinje (`set-hint`). Ingen interne begreper i hovedlista.
- Testet i `tests/innstillingerRydd.test.js` (reproduksjonen feilet mot gammel index.html): ingen måle-id-er i `#v-prefs`, hver id nøyaktig én gang, samtykke-wrapper, hjelpetekst per etikett, gruppene i rekkefølge. Sett i bygget app (390 px, mørk og lys, høyre- og venstrehendt): grupper, hjelpetekster, undermeny og tilbake.
- Ikke gjort: «Hjemover»-boksen (JS-tegnet inne i skjermer-seksjonen) står fortsatt under «Menylinja og start»; debug-panelet og simuleringsknappene er ikke flyttet; tekstene er mine forslag til vanlig språk; ikke prøvd på telefon.

## ⋮-menyen uten «auto-reise» (v1.218.417)
Bestilt: «Ta bort Auto-reise fra menyen her.» Valget «auto-reise» (⚡) er tatt ut av ⋮-menyen (`#board-more-menu`); skjermen nås fra menylinja og fra Innstillinger → menylinja. `nav.js` tåler at `#smart-btn` mangler (`?.addEventListener`). Testet i `tests/menyUtenAutoReise.test.js` (feilet mot gammel index.html); sett i bygget app: menyen viser endre rute, favoritter, reiseplan, utforsk, finn reise og innstillinger. Ikke prøvd på telefon.

## Utforsk uten «← pendler» (v1.218.418)
Bestilt: «Slett linken "Pendler"» (øverst til høyre i Utforsk). «← pendler» er tatt bort fra begge Utforsk-hodene (`explore.js`, `leisure.js`); «← reise» står fortsatt når en reise pågår. Testet i `tests/utforskUtenPendler.test.js` (feilet mot gammel kode). Ikke prøvd på telefon.

## Startskjermen: Auto-rute, Auto-kort eller Reisekort (v1.218.419)
Bestilt: «Alternativene [for når du åpner appen] skal i stedet være auto-rute, auto-kort og reisekort.» Innstillinger → «når du åpner appen, vis» tilbyr nå `autorute`, `autokort`, `reisekort` (før: Rute, Auto-reise, Utforsk). Lagres i `t.startSkjerm` (`startSkjermLagret/startSkjermPref/saveStartSkjerm`, geo.js; i ALL_KEYS); uten valg er den `null` og oppstarten følger menyen som før, mens innstillingen viser Reisekort. `landingChoice` (firstRun.js) tar `startSkjerm` bak reise, delt lenke og pågående Utflukt: `autorute` → `'rute'` (main.js slår da på Auto-rute), ellers `'auto'`, og `autoStartModus` (nav.js) velger `reisekort`/`autokort`. De eldre flaggene (auto-modus, helgemodus) holdes enige (`saveStartSkjerm`).
- Testet i `tests/startSkjerm.test.js`; sett i bygget app: oppstart lander på Auto-rute (`v-board[kort]`), Auto-kort og Reisekort etter valget; innstillingen markerer og lagrer.
- Ikke gjort: «Utforsk» og «Auto-reise» er ikke lenger valgbare som startskjerm (en eldre helgemodus-innstilling uten nytt valg fungerer som før); et valgt skjermvalg som ikke står i menylinja åpner likevel der, uten markering i menyen; ikke prøvd på telefon.

## Reisen du følger står én gang i kortet (v1.218.420)
Bestilt (skjermbilde fra Reisekort): «Rydd opp … slik at info presenteres én gang pr. skjerm.» Samme reise («3 · 22:03 · spor 1 → Jernbanetorget 22:28») sto tre ganger som tekst: stripa (`#rk-chip`), «din reise»-linja (`hensiktLinje`) og avgangsraden, med ulike «gå om»-tall. Regelen nå, i kortformen: **før avgang** står reisen i avgangsraden, merket «din reise» (`at-din`, `x.dinReise` via `sammeTur` på tur-id); **underveis** står den i stripa. «Din reise»-linja tegnes ikke i kortformen når en reise er valgt; «til <mål> fra tavla» (uten valgt reise) er uendret. Stripa skjules bare når raden finnes (`settKortStripeSkjult`, `ui/chip.js`; styres fra `_tegnAutoTavle`). Utenfor kortformen er alt som før. Kart og kort kan fortsatt vise samme fakta når kartet er den romlige formen (gåtidspillen, avgangsbrikkene).
- Testet i `tests/dinReiseEnGang.test.js` (reproduksjonen feilet før; mutasjon fjerner `at-din`). Sett i bygget app (390 px, mørk og lys, reise valgt fra en ekte avgang): ingen stripe, ingen «din reise:»-linje, raden merket.
- Ikke gjort: «gå om» kommer fortsatt fra flere steder (raden og kartbrikken ligger tett, men er ikke bundet til én verdi); gåtid står både på kartet og i kortet (bevisst); Auto-kort (uten tavle) beholder stripa siden det ikke har rader; ikke prøvd på telefon og ikke i fase «underveis» med ekte posisjon.

## Underveis-linja på én linje (v1.218.421)
Bestilt (skjermbilde): «ank 22:28» sto på en egen linje under «3 # Kolsås · spor 1 · avg 22:03». Årsak: `.train-bar` brøt linja (`flex-wrap:wrap`, v1.218.309, for å hindre sidelengs skrolling med mange ledd). Nå: med ett ledd brytes den ikke (`.train-bar:not(.fler-ledd){flex-wrap:nowrap}`), retningen kortes med … (`.tb-dest`: `min-width:0`, ellipsis), og spor/avg/ank brytes aldri (`.tb-dep{white-space:nowrap}`). `buildTrackBar` setter `fler-ledd` når reisen har flere ledd, som får brytes som før. Testet i `tests/trainBarEnLinje.test.js` (feilet før); målt i bygget app på 390 og 320 px: høyde 40 px, én rad, ingen sidelengs skrolling. Ikke prøvd på telefon eller med mange ledd og lange navn.

## Etter en avsluttet reise: menyens punkt 1 (v1.218.422)
Bestilt: etter «avslutt» sendes brukeren til menyens punkt 1. Før: `show('v-board')` (Rute), som ga Auto-rute også når den ikke sto i menyen (ingenting lyste). `etterReiseSkjerm()`/`etterReise()` (nav.js) velger første synlige skjerm i menylinja (`menyValg().find(navSynlig)`, ellers Rute) og går dit med `navTo`. Brukt av «← avslutt» (nav.js) og den automatiske avslutningen 5 min etter ankomst (track.js). × i stripa avslutter reisen men flytter ikke brukeren (hun står på en skjerm hun selv valgte). Testet i `tests/etterReise.test.js` (feilet før); sett i bygget app (ekte reise, to trykk på avslutt): menyene [Reisekort, Auto-kort], [Auto-rute, Reisekort] og [Reisekort] lander alle på punkt 1, og det lyser i menyen. Ikke prøvd på telefon eller etter automatisk avslutning.

## Anbefalingskortet øverst i Reisekort (v1.218.423)
Utkast fra produkteier («Beslutningsmotor i Reisekort»): la kortet bli en aktiv anbefaling i stedet for en samling avganger: handling først, forklart margin, alternativkostnad, alternativene synlige. Første skive, bare kortformen (Reisekort/Auto-kort-tavla), uten kjent mål-bevisst omlegging av resten.
- `src/anbefaling.js` (ren, `tests/anbefaling.test.js`): `velgAnbefalt` (med kjent ankomst på minst to rader du rekker → tidligst framme; ellers første du rekker; én rad med ankomst er ikke nok til å rangere), `marginTekst` (bygd av gåOm og ekstra tiden du har lagt inn; usikker gangtid og gammel posisjon sies høyt, aldri en generell grønn status), `merTekst` («10 min senere enn anbefalt»: framme-tid når begge kjenner den, ellers avgangstid; en tidligere avgang er ingen kostnad).
- `src/ui/anbefalingKort.js`: kortet øverst i kortet (foran filteret): «Anbefalt akkurat nå», stor «gå om N min», linje og retning, avgang · ankomst · spor samlet, margin og «Hvorfor anbefalt?». Raden FLYTTES hit fra lista (står ikke to ganger); «Andre alternativer» over resten, med alternativkostnad på radene (`at-mer`). Gangtid står i kortet bare når avgangen går fra et annet stopp enn overskriften.
- Ordet «best» brukes ikke uten begrunnelse (AGENTS.md: ingen dom uten kriterium): overskriften er «Anbefalt», og begrunnelsen står alltid.
- Sett i bygget app (390 px, mørk og lys, ekte Entur): kortet øverst, rad flyttet, usikker gangtid sagt. Ikke gjort: rekkefølgen på «andre» er fortsatt lista sin (gå-om), ikke rangert på ankomst; ankomst-rangering virker bare når målet er kjent; ingen overstyring-knapp utover å trykke en annen rad; ikke prøvd på telefon eller i by/bygd-variasjon.

## Tjenestedøgnet etter midnatt: «24T 56M» (v1.218.424)
Rapportert (Underveis kl. 00:01): «3 Kolsås · avg 00:33 · ank 00:58», men nedtellingen sa **24T 56M TIL ANKOMST**. Sannsynlig rotårsak (ikke bekreftet mot ekte Entur; sandkassen når ikke `api.entur.io`): `fetchTrack`/`fetchJourneyMeta` spurte `serviceJourney(id){estimatedCalls{…}}` uten `date`. Entur svarer da for DAGENS tjenestedøgn; en tur som går 00:33 i natt hører til GÅRSDAGENS døgn, så kallene kom for neste natt (+24 t). Bare rundt midnatt.
Rettelsen: `src/api/tjenestedato.js` (`medTjenestedato`, `stemmerMedNå`, `datoKandidater`): svarene må ha minst ett kall nær «nå» (−8 t / +16 t). Gjør de ikke det, spørres på nytt med `estimatedCalls(date:"…")` for i går, så i morgen (norsk kalenderdato), og det som stemmer brukes; stemmer ingen, som før. Dagtid og normale turer gir ett kall som før. `trackGQL`/`journeyGQL` tar valgfri dato. Når en annen dato ble brukt, logges «tjenestedato rettet til …» (`logMsg`), så du ser det ved neste nattur.
Testet i `tests/tjenestedato.test.js` (mocket `enturFetch`; reproduksjonen feilet mot gammel `entur.js`; mutasjon feller 2). Ikke gjort / ikke verifisert: Enturs eksakte `date`-oppførsel og tjenestedøgn mot ekte API; andre spørringer med samme mønster (avgangstavle for turer over midnatt) er ikke gjennomgått; en reise som du allerede har lagret med feil tid rettes ved neste sporingshenting. Ikke prøvd på telefon.

## Én felles avgangsvisning i Reisekort (v1.218.425)
Rapportert (to skjermbilder): anbefalingskortet og radene under viste samme slags informasjon med ulik oppbygging («AVGANG/ANKOMST»-oppsett med «til <retning>» mot «FRAMME/går/reisetid» og «<retning> + til <mål>» på radene; «enn anbefalt»-teksten brøt over to linjer). Valget: **raden i tavla (`tavleRadHtml`) er den ene visningen**: gå om · linjemerke · retning · «fra <stopp>» · framme / går / reisetid · spor. Anbefalingskortet (`ui/anbefalingKort.js`) bruker nå samme rad, innrammet med tittel, margin og «Hvorfor anbefalt?», i stedet for et eget oppsett (egne `.anb-*`-rad-regler er fjernet). Alternativkostnaden er kortet ned til én linje under raden: «10 min senere framme» (ankomst kjent) eller «6 min senere» (avgang). Kombinasjonsradene (`_kombiRadHtml`) og Reise-radene bruker allerede de samme `at-*`-klassene.
- Testet i `tests/anbefaling.test.js` (kildeform + korte tekster; mutasjon: egen rad tilbake feller testen). Sett i bygget app (390 px, mørk): anbefalt rad og lista har samme oppbygging.
- Ikke gjort: Rute/Auto-rute og Reise-radene bruker en annen komponent (`dep-row`) som ikke er slått sammen med `at-rad`; Auto-kort (retningskort) har egen visning; de er neste skritt og krever en beslutning om hvilken komponent som skal bære begge. Ikke prøvd på telefon.

## Rute med samme ord som Reisekort (v1.218.426)
Valg B etter skissen (to alternativer, produkteier valgte B): Rute/Auto-rute beholder oppsettet (tidene øverst til høyre, destinasjonen beholder plassen sin; A, tidskolonne ved sporet, forkortet «Jernbanetorget» til «Jernba…» og brøt regelen i v1.218.16/18), men bruker Reisekort-radens ord, rekkefølge og typografi: «framme HH:MM» (aksentfarge, i stedet for «ank.»), «går HH:MM» (dempet), reisetid (dempet); uten ankomst bare klokkeslettet. `ankomstHtml` skriver «framme …» (også i brutt reise og «framme ukjent»); `board.js` setter ankomsten først (`dep-gaar`); CSS i `board.css` og `theme-light.css`. Testet i `tests/ruteSammeOrd.test.js` (feilet før; mutasjon tilbake til «ank.» feller), eldre tester (`innstilt`, `radTider`) oppdatert bevisst. Sett i bygget app (390 px, mørk og lys, ekte Entur).
Ikke gjort: Auto-kort (retningskort) og Reise-kortene (Anbefalt-pillen, toppkort) er ikke justert; samme spor-boks i Rute og tavle er ikke bundet av én definisjon; ikke prøvd på telefon.

## Brukertilstand: fakta først, Rute → Underveis (v1.218.427)
Se `docs/brukertilstand.md` (kartlegging, skisse, status). `src/brukertilstand.js` er en tynn adapter (fakta fra posisjon, valgt reise, reisefase og den delte «om bord»-dommen; fase avledet). Første leser: `show()` sender programmatiske veier inn i Rute til Underveis mens du sitter på en valgt reise (om bord, bytte eller framme); eget menytrykk respekteres (`navTrykk`). Testet i `tests/brukertilstand.test.js`; sett i bygget app. Ikke gjort: ett navn for «hvor du er» i alle skjermer, ved/neste stopp og gå-retning som fakta. Ikke prøvd på telefon eller med ekte GPS.

### Valgt sted: levetid (v1.218.430)
`src/valgtSted.js` (ren): `vurderValgtSted` måler GPS-flytting siden valget mot `max(300 m, 3×nøyaktighet)`, 30 s varighet, stående spørsmål med hysterese. `hvorErDu().valgtAvvik` leverer `{spør, flyttetM, terskelM}`; `beholdValgtSted()` setter ankeret på nytt. Se `docs/brukertilstand.md` §11.

## Veien videre: Reise som kanonisk skjerm (planlagt, retning bestemt 2026-12)
Produkteier: én skjerm, én aktiv reisekontekst, én beslutningsmotor; Reisekort og Auto-kort samles i Reise, ikke ved å legge funksjonene fra begge på samme skjerm. Rekkefølge, alle som egne PR-er og uten at noe eksisterende fjernes før Reise er validert:
0. **Paritetsmatrise** (`docs/reise/paritet.md`, låst av test) — gjort i v1.218.456.
1. Én inngang: `reise` som startskjerm og omdirigering fra Reisekort/Auto-kort (valg i Innstillinger, standard uendret). — gjort i v1.218.457.
2. Felles aktiv reisekontekst (Auto/Rute `state.sel`/`state.jny` mot Reise sitt eget `valgt`). — innført i v1.218.458 (Auto→Reise; motsatt vei hører til trinn 3).
3. Ren tilbudsmodell trukket ut av `auto.js` (`_tegnAutoTavle` har modul-tilstand og kan ikke kalles fra Reise); én definisjon av «anbefalt».
4. DISCOVER i Reise til Auto-kort-nivå (anbefalt med margin, alternativer alltid synlige, målområder og hvor langt, rad-merker, «rekker ikke»-fold, valgt sted).
5. Under og etter: Underveis-forløpet integreres i Reises forløp, COMPLETED med neste reisemulighet.
6. Ni akseptansescenarioer som tester.
7. Standardvalg bytter først etter validering på ekte turer.
