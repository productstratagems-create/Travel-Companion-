# Utflukt — full UI-integrasjon av opplevelsespakkene (rapport)

**Status:** bygget etter produkteiers ordre («Full UI integrasjon»), **vist for alle** (valgt av produkteier mot anbefalingen om skjult inngang), inngang under Innstillinger + lenke fra Utforsk (B0-beslutningen 30.11.). Datakilder: bare eksisterende B1–B4-kilder; søkemodell og grenser er uendret.
**Viktig forbehold:** brukerundersøkelsen er **ikke gjennomført**. Presentasjonsmodellen er altså ikke brukervalidert (H1–H7 uprøvd; særlig H3/H4: «usikker» → «umulig», «ingen bekreftet» → «finnes ikke»), og integrasjonskriteriene i `docs/c1-integrasjonsbeslutning-grunnlag.md` §5 er ikke oppfylt. Funksjonen er synlig for ekte brukere likevel.

## Hva som er bygget
| del | fil | merknad |
|---|---|---|
| kilder | `src/pakkeKilder.js` | `liveKilder` fra `scratchpad/tracerPakker.mjs` flyttet uten endring i hva som kalles (Entur, Valhalla, Geoapify/Overpass, opplevelseskildene); `AbortSignal`: avbrutt søk starter ingen nye kall |
| tekstmodell | `src/pakker/visningsmodell.js` | **flyttet** fra `prototype/pakker/` (én definisjon; prototypen gjenutfører den). Nytt: `avbruttAvBruker` (status «Søket stoppet av deg», årsak «Du stoppet søket før alt var undersøkt») |
| visning | `src/views/pakkerDom.js` | kortene portert fra prototypen (bundet av test: identisk HTML); ingen scenariovelger/avspilling/proveniens; skjermlesermeldingen er visuelt skjult live-område |
| søkestyring | `src/views/pakker.js` | `søkPakker` → `oppdaterSøkemodell` → `visSøk` → DOM; **søket starter ikke av seg selv** («Finn dagsturer»), Avbryt, «Søk på nytt», ærlig feilmelding; start = nærmeste stasjon (som Utforsk), dato = neste lørdag 10–20, B4-standardgrenser |
| stil | `src/style/pakker.css` | reglene fra prototypen med appens egne tokens |
| inngang | `index.html` (`#v-pakker`), `src/ui/nav.js` (`NAV_UNDER_INNSTILLINGER` + `show()` + `_enter`), `src/views/explore.js` (lenke øverst), `src/main.js` | ingen ny fane i bunnmenyen |

## Bevisst endrede tester (isolasjon fra C1 var en forutsetning, ikke lenger sann)
- `tests/pakker/arkitektur.test.js`: bare `src/views/pakker.js` og `src/views/pakkerDom.js` får importere pakkemodulene; `visningsmodell.js` lagt til i modullisten; `index.html` får bare beholderen `#v-pakker`.
- `tests/c1/isolasjon.test.js`: visningsmodellen bor i `src/pakker/`; prototypen har én tillatt src-import (den delte tekstmodellen); nav.js nevner utflukt bare som inngang; hashene oppdatert med begrunnelse; `scenarier.js` uendret.
- `tests/nav.test.js`: listen under innstillinger har nå `v-pakker`.

## Verifisering
- **Tester:** `tests/pakkeKilder.test.js` (3), `tests/c1/utflukt.test.js` (12; faktiske søkPakker-hendelser gjennom DOM: kicker/overskrift/tall = visSøk etter hver hendelse, «Så langt:», aria-busy, Avbryt, feil, kategorier etter årsaksklasse, stoppårsak, «Søk på nytt», kortene lik prototypens), `tests/utfluktInngang.test.js` (5), tracer (7). Reproduser først: avbrutt-testen avslørte at et avbrutt søk fortsatt sa «Søket pågår fortsatt» i omfanget → rettet i tekstmodellen.
- **Mutasjonstest (13 mutanter av integrasjonslaget + 9 fra tracer):** alle drept bortsett fra én ekvivalent (dobbel `start()` er allerede vernet av `kjører`). Fire svake tester ble styrket etter at mutantene overlevde (stoppårsak i eget avsnitt; gamle kort fjernes ved nytt søk; navigasjonstestene startet med synlig skjerm).
- **Sett på ferdig skjerm** i den ekte appen (vite dev, Chromium) med deterministiske kilder: `docs/utflukt-skjermbilder/` (11 PNG: U1–U4 lys/mørk-par: oppsett, midt i søket, ferdig, avbrutt; E1 datakilde feilet; E2 mangler opplysninger; R1 reflow 320). Funn fra å se skjermen: boksen «Siste melding til skjermleser» var synlig → skjult visuelt (testet). Reflow (emulert nettleserzoom: 188 og 320 CSS-px × DSF 4, tre scenarier): 6/6 uten horisontal scroll, utstikkende eller overlappende tekst; sr-only-teksten er utelatt fra målingen (klippet bort visuelt).
- **Hele suiten:** se sluttrapport; kjent datoavhengig feil i `tests/opplevelseskort.test.js` (feiler også på `main`).

## Hva som IKKE kan verifiseres herfra
- **Ekte API-svar og ytelse:** Entur, Valhalla, Overpass, Geoapify og Wikidata kan ikke nås fra sandkassen. Appen er sett med deterministiske kilder; første ekte kjøring skjer hos produkteier. Kildeadapterne er prøvd mot ekte API i B1–B4 (CI).
- **Ekte enhet:** batteri, nettverk på mobil, lang bruk, hvor lenge et søk faktisk tar (B4-opptak: første gjennomførbare 15–89 s).
- **Tilgjengelighet utover det testet:** live-område og reflow er testet; kontrast og tastaturtraversering for den integrerte skjermen er ikke kjørt på nytt (de ble kjørt for prototypen med samme CSS/tokens). Ingen ekte skjermleser.
- **Brukerforståelse** (H1–H7) — undersøkelsen er ikke gjort.

## Risikoer som gjenstår
- Misforståelser av «usikker»/«ingen funnet» kan nå ekte brukere før de er undersøkt.
- Belastning: opptil 25 kall pr. pakke mot Entur/Overpass/Geoapify; styres av B4-grensene, Avbryt og «starter ikke av seg selv», men er ikke målt i appen.
- Startpunkt er nærmeste stasjon (ikke posisjon); brukeren kan ikke ennå velge dato eller startsted i Utflukt.
- Nye kodefiler i en stor kodebase; navigasjonen er endret i tre eksisterende filer (nav.js, explore.js, main.js).

## Ikke gjort
Ingen PR, ingen merge. Ingen endring i søkemodell, grenser, datakilder eller andre skjermer enn den ene lenken i Utforsk og raden under Innstillinger.

## Pen Utflukt (etter første leveranse): dagsforløp, chips, tellerband, hero
Presentasjonsarbeid på produkteiers ønske («pen og interessant»). **Tekstmodellens ordlyd og kategorier er uendret; ingen nye data.**
- **Dagsforløp i hvert kort:** avreise → opplevelse → lunsj → opplevelse → hjemme, med ikon (🚆 🥾 🏞 🍽 🏠, `aria-hidden`), klokkeslett og tekstetikett. Et ledd som ikke er beregnet er tomt (stiplet strek, «–»), aldri et gjettet klokkeslett.
- **Nøkkeltall som chips**, oppsettet («Fra …», dato) som chips, første bekreftede kort som hero (større tittel, bare visuelt).
- **Tellerband mens søket pågår** («N vurdert · M bekreftet · X s»): faktiske tall fra `oversikt`, `aria-hidden`, skjult når søket er ferdig. Ingen spinner, ingen prosent.
- **Kort glir inn** (≈180 ms; av ved `prefers-reduced-motion`).
- **Eneste avvik fra «bare presentasjon»:** `visPakke` har et nytt, ikke-tekstlig felt `dagsforløp` (nøkkel, klokke|null, bekreftet, type), avledet fra samme etapper som `tidslinje` og bundet av test (klokkeslettene er identiske med tidslinjen og nøkkeltallene; ingen ny ordlyd). UI-etikettene «Avreise», «Lunsj», «Hjemme» og tellerordene ligger i `ETIKETTER`.
- **Tester først:** 4 + 4 nye tester feilet mot forrige kode. Kortene sammenlignes mot prototypens kort på *tekst* (utseendet er nytt): alle tekstnoder i prototypens kort står i appens, og appens eneste ekstra tekst er dagsforløpet. Mutasjonstest: 10 mutanter drept (én overlevde først: tellerbandet kunne vise «usikre» i stedet for «bekreftet» → testen gjort eksakt).
- **Tilgjengelighet for den integrerte skjermen (hullet fra forrige runde):** `scratchpad/utflukt-a11y.mjs` → `docs/utflukt-skjermbilder/a11y-resultat.json`. Kontrast (WCAG-formel) 12/12 (lys/mørk × standard/blågrå × tre tilstander; laveste 4,59:1), tastaturtraversering i DOM-rekkefølge med synlig fokus. Funn: appens egen `.nav-back` («← tilbake») har 4,23:1 i lys blågrå palett (< 4,5:1) — overstyrt bare inne i Utflukt; den globale stilen er urørt og har samme verdi på de andre skjermene (ikke rettet her). Reflow (emulert, 188 og 320 CSS-px): 6/6.
- **Ikke gjort / begrenset:** ikke brukertestet at det er mer forståelig (H1–H7 uprøvd); «omfang» (Hva er undersøkt) står fortsatt åpen og skyver første kort nedover (valgt for å ikke skjule dekningen mens H4 er uprøvd); opptakene har ikke `fakta`, så «hva som er spesielt» vises ikke (ingen oppdiktede beskrivelser); ingen kart eller bilder (ingen kilde); emoji gjengis ulikt på enheter (verifisert bare i Chromium).

## U1: Oppdag → Turdetaljer → Gjennomførbarhet (ny flyt som erstatter resultatlisten)
Arbeidspakke fra produkteier: gjøre Utflukt til en ferdig, brukbar mobilopplevelse med bildedrevne kort. **Bygger på `src/pakker/*`; ingen ny pakkemotor, ingen nye datakilder, ingen anbefalingsmotor.** Skjermbilder: `docs/utflukt-u1/` (10 PNG, `indeks.json`, `a11y-resultat.json`). PR uten merge.

### Hva som er bygget
| del | fil |
|---|---|
| turmodell (ren presentasjon over motoren) | `src/pakker/turmodell.js`: status, tidslinje (transport/gange/opplevelse/mat), sjekkliste, filter, sortering, bilde |
| Oppdag | `src/views/utflukt/oppdag.js`: startsted, dato og starttid, filter, sortering, store bildekort, søkestatus, «Om søket» (omfang), lagrede |
| Turdetaljer | `src/views/utflukt/detaljer.js`, `kart.js`: bilde, tidslinje eller kart (faner), Lagre, «Se hele turen» |
| Gjennomførbarhet | `src/views/utflukt/gjennomforbarhet.js`: «Dette henger sammen» (dit, gange, opplevelser, lunsj og åpningstid, hjem, vær), forklaringsboksene, «Start utflukten» |
| bilde/motiv | `src/views/utflukt/motiv.js`: foto fra Commons når motoren har bildefilnavnet, ellers illustrert motiv per type |
| styring | `src/views/pakker.js` (søkestyring, avbryt, filter, lagre, vær, start), `src/views/utflukt/ramme.js` (tidsrammen), `src/style/utflukt.css` |

### Statuser (motoren er uendret)
Motoren har GJENNOMFØRBAR / USIKKER / IKKE GJENNOMFØRBAR / KREVER NY KONTROLL. **KANDIDAT finnes ikke i kontrakten:** den vises for en pakke hvis kjede ikke er ferdig vurdert (gruppen «kunne ikke vurderes ferdig»); «Kandidat — ikke ferdig kontrollert». Bare motorens GJENNOMFØRBAR kan startes; usikre og kandidater får avslått knapp med forklaring; en lagret tur kan aldri startes (må kontrolleres på nytt). Manglende vær påvirker ikke status.

### Kontraktsendringer (additive, begrunnet)
1. `src/pakker/pakke.js` og `resultatmodell.js`: `opplevelser[].bildeFil` følger med fra den eksisterende Wikidata-kilden når den finnes (feltet er ellers fraværende). Nødvendig fordi `pakke.js` bygget opplevelsene på nytt og mistet filnavnet. Kun visning av foto; påvirker aldri kontroll eller status. Testet (`tests/turmodell.test.js`).
2. `src/pakker/visningsmodell.js`: ren eksport `årsakForklaring` (samme tekster som før). Ingen endret ordlyd. Hashene i `tests/c1/isolasjon.test.js` er oppdatert med begrunnelse.
Ellers urørt: `parseOpeningHours`, `tripGQL`, API-klienter, «Ett bytte», Fritid, søkemodell, grenser.

### Filtre og sortering (ærlige regler, ingen ny motor)
Natur = opplevelsestypene turrute/utfartsområde; Rolig tempo = lite gange (≤ 20 % av samlet tid) og høyst ett bytte; Kultur bare hvis typen er museum o.l. (finnes ikke i opptakene). «Mat og drikke» og «Severdigheter» er **ikke** med: alle pakker har lunsj, og kontrakten har ingen severdighetskategori. Filter vises bare når det skiller (treffer noen, men ikke alle). Sortering: anbefalt (gjennomførbare først, så kortest), kortest tid, minst reising, flest opplevelser — hver med en forklaring på skjermen.

### Verifisering
- **Tester skrevet først** (turmodell feilet før implementasjonen), 19 + 28 nye (`tests/turmodell.test.js`, `tests/c1/utflukt.test.js`): alle tre visninger, status (gjennomførbar, manglende returkontroll, ukjent åpningstid, manglende gangrute, kandidat uten transportgrunnlag), vær (finnes, mangler, feiler), bilde (foto, feilende bilde, motiv), lange navn, tomt søkeresultat, feil ved oppstart, og interaksjon (velge, åpne, kart/tidslinje, lagre, tilbake, starte).
- **Mutasjonstest:** 21 mutanter av statuslogikk og visning; alle drept bortsett fra to ekvivalente (lagret tur er sperret både i data og visning; «00:00»-fallbacken er uoppnåelig med dagens data). Tre testhull ble tettet etter at mutanter overlevde (tomme tidslinjeledd, lagret tur kan ikke startes).
- **Sett på ferdig skjerm** i den ekte appen (vite dev, Chromium, lys/mørk, 375/390/414): `docs/utflukt-u1/`. Funn: layoutfeil ved 188 px (valg og banner brakk ikke) og for lav kontrast på de grønne hakene i lys modus (3,1:1) — begge rettet; foto mistet filnavnet i motoren (se over).
- **Tilgjengelighet** (`scratchpad/utflukt-a11y.mjs`): kontrast 21/21 (laveste 4,59:1; hvit tekst på bildekort måles analytisk mot et helt hvitt foto under overlegget), tastaturtraversering i alle tre skjermer med synlig fokus, emulert reflow (188 og 320 CSS-px × DSF 4) 6/6. «← tilbake» (appens `.nav-back`) har 4,23:1 i lys blågrå palett; overstyrt bare i Utflukt.

### Kjente begrensninger
- **«Fotoet» i skjermbildene er et simulert testbilde** (Commons nås ikke herfra); uten bilde vises et tydelig illustrert motiv. Fotostien er testet med mock-URL og stille tilbakefall, ikke mot ekte Commons. Foto krever kreditering: «Foto: Wikimedia Commons» med lenke til filsiden i detaljene.
- **Kartfliser lastes ikke i sandkassen**; kartet viser nummererte markører (start, opplevelser, lunsj, hjem) og **ingen linjer**: søkemodellen bærer ikke rutegeometri, og en rett strek ville lest som en gangrute.
- Ekte API (Entur, Valhalla, Overpass, Geoapify, Wikidata, vær), ekte enhet og «Start utflukten» (åpner utreisen i tavla via `setActiveRoute`) er ikke verifisert mot ekte data.
- Dato og starttid kan velges (neste åtte dager, fra kl. 8–14, til kl. 20); startstedet er nærmeste stasjon (ikke fri posisjon) og kan ikke endres i Utflukt ennå.
- Titlene er opplevelsesnavnene (ingen oppdiktede markedsnavn som «Kyststi og kaffepause»); beskrivelsen er faktisk (typer og lunsjsted). Ingen «hva som er spesielt» (opptakene har ikke `fakta`).
- Brukerundersøkelsen (H1–H7) er fortsatt ikke gjennomført; pent er ikke det samme som forstått.

## Profesjonelt utseende (etter konseptbildet) — ren presentasjon
Etter produkteiers ønske om «mer profesjonelt, som på bildet». **Statuslogikk, turmodell, kontrakter, tekster og ærlighetsreglene er uendret** (ingen grønn ved usikkerhet, ingen gjettede klokkeslett, kart uten oppdiktede linjer). Valgt: dagens inngang beholdes (ingen ny fane i bunnmenyen), appens skrift beholdes (finere hierarki).
- **Oppdag:** sentrert tittel, oppsettet som piller (startsted, dato, starttid; `<select>` ligger inni pillen og er fortsatt merket og tastaturstyrt), kategorichips med SVG-ikon, sortering som pille. **Første kort er hero** (høyt bilde, tittel og beskrivelse over, metarad med ikoner og skillelinjer, statusprikk); resten ligger i et **2-kolonners rutenett** (1 kolonne under ca. 20 rem). Små kort kutter tittelen til to linjer; beskrivelsen er visuelt skjult, men står for skjermlesere.
- **Ikoner:** egne inline SVG-ikoner (`src/views/utflukt/ikoner.js`, `currentColor`, bygget som DOM, `aria-hidden`; informasjonen står alltid i tekst ved siden av). Ingen emoji i brukergrensesnittet (testet); været viser et skyikon i stedet for emojien fra værkilden.
- **Bilde:** foto fra Commons når det finnes, ellers en **illustrert SVG-scene** (`scener.js`: skog, fjord, by, standard; flate lag, åpenbart ikke foto).
- **Turdetaljer:** hero med tittel, beskrivelse og meta over bildet, runde tilbake- og lagre-knapper, tidslinje med ikonkolonne og vertikal linje (ulik form og farge for transport, gange, opplevelse og mat; tomme ledd stiplet).
- **Gjennomførbarhet:** kartkort øverst (markører), «Dette henger sammen» med runde hake-/spørsmålsikoner, vær som eget kort (påvirker aldri status), Start-knapp festet nederst og bare aktiv ved motorens GJENNOMFØRBAR.
- **Testet:** 9 nye tester (skrevet først) og 5 eldre tester oppdatert bevisst (emoji → SVG); mutasjonstest 13 mutanter, alle drept (hero-valg, piller, aria-merking, filterikoner, ikon-`aria-hidden`, unike gradient-id-er, scenevalg, kart på Gjennomførbarhet, vær utenfor sjekklisten, tidslinjeikoner, hero over bildet). Funn rettet ved gjennomgang: tekstoverlegg skjulte scenen, datopillen brøt over to linjer, tilbake-knappen overlappet tittelen ved 188 px, `-webkit-line-clamp` virket ikke (erstattet av `max-height`).
- **Tilgjengelighet** (`scratchpad/utflukt-a11y.mjs`): kontrast 21/21 (laveste 4,59:1); hvit tekst på bilde/hero måles analytisk mot et helt hvitt foto under overlegget med laveste alfa .65 (6,2:1); tastatur i alle tre skjermer (fokusringen ligger på pillen via `:focus-within`); emulert reflow 188/320 px 6/6 (Leaflet-fliser og SVG-scenen er klippet og utelatt fra målingen).
- **Ikke gjort / begrenset:** uttrykket er ikke identisk med konseptbildet (appens mono-skrift i stedet for sans-serif, illustrerte scener i stedet for fotografier, ingen «neste mulighet»-linje fordi motoren ikke har den); «Kan gjennomføres i dag» vises som «Gjennomførbar» med datoen i oppsettet. **«Fotoet» i skjermbildet D3 er et simulert testbilde.** «Profesjonelt» er en visuell vurdering mot konseptbildet, ikke brukertestet.

## Eget startsted og hvilken som helst dato
- **Startsted:** «Fra»-pillen er nå en knapp som åpner et søkepanel (samme stedssøk som Utforsk: `bindPlaceInput` + `geocodeDest`, rangert på brukerens historikk og posisjon). Et valg gir `Fra <sted>` og brukes som startpunkt i søket (posisjon fra stedssøket). «Nærmeste stasjon» går tilbake til appens standard. Uten kjent standard startsted kan brukeren likevel velge selv (Start er først deaktivert). Tastaturstyrt: knappen har `aria-expanded`/`aria-controls`, søkefeltet er merket, Escape lukker og gir fokus tilbake til pillen. Stedssøk som feiler gir tom forslagsliste (aldri en feil ut til feltet).
- **Dato:** en ekte datovelger (`<input type="date">`) med dagens dato (norsk tid) som minimum og **ingen øvre grense**; standard er neste lørdag. Tidsrammen er den valgte datoen, fra valgt starttid (08–14) til 20:00 norsk tid; for dagens dato brukes «nå» som tidligste tid hvis starttiden er passert. Tom eller ugyldig verdi ignoreres; en dato før i dag settes til i dag.
- **Ærlighet om utdaterte resultater:** endres sted, dato eller starttid etter et søk, viser skjermen «Oppsettet er endret. Søk på nytt for å oppdatere turene.» til oppsettet er likt som i det siste søket, eller et nytt søk er kjørt. Oppsettet er låst mens søket går.
- **Også rettet:** `display`-regler overstyrte `hidden` (sorteringen vistes før det fantes turer); `.uf [hidden]{display:none!important}`.
- **Testet:** 12 nye tester (skrevet først), mutasjonstest 14 mutanter (alle drept bortsett fra én ekvivalent: `aria-expanded` settes uansett ved hver tegning); to tester tettet etter overlevende mutanter. Kontrast 21/21, tastatur og reflow 6/6 (inkludert åpent søkepanel ved 188/320 px).
- **Ikke verifisert / begrenset:** stedssøket (`geocodeDest` mot Enturs geokoder) er ikke kjørt mot ekte nett i testene (stub); **datoer langt fram kan mangle rutedata** (Entur har en tidshorisont), og da vil søket vise sine vanlige tilstander (feil/manglende datagrunnlag/ingen funnet i det undersøkte), ikke en egen melding om datoen; datovelgerens format følger nettleserens språk; åpningstider og vær for fjerne datoer er ikke undersøkt.

## Detaljark for opplevelser (leveranse 1 av 3)

Trykk på en opplevelse i tidslinjen → et ark over bunnmenyen (menyen står, så brukeren kan bytte funksjon uten å lukke).

- **Kjent først, beriket etterpå.** Arket viser straks det appen alt vet: type og kilde (`opplevelseGrunnlag`), gange fra stoppet (bare når gå-etappen er beregnet), oppholdsanslag og åpningstid-status («Åpent når du kommer» / «Åpningstid ukjent – sjekk før du drar»). Bilde med fotograf og lisens og Wikipedia-ingress hentes når arket åpnes (`hentBerikelse`, eksisterende, 24 t cache).
- **Additive felt:** `wikiTittel` og `qid` følger opplevelsen gjennom `pakke.js` og `resultatmodell.js`, som `bildeFil` — fraværende (ikke null) når kilden ikke har dem. Ingen effekt på kontroll eller status.
- **Svikter henting** (nett, 404, tom): det kjente står, ingen bilde, teksten «Vi har ikke mer tekst om stedet.» — aldri en feilmelding. Ingen «les mer»-lenke uten sideadresse. Turruter har ikke Wikipedia-tittel og får derfor aldri ingress (det er riktig, ikke en feil).
- **Ikke verifisert herfra:** ekte Wikipedia/Commons-svar (sandkassen når dem ikke). Skjermbildene i `docs/utflukt-ark/` bruker simulerte svar og et simulert testbilde.
- **Tester:** `tests/c1/opplevelseark.test.js` (8) og én kontrollertest i `tests/c1/utflukt.test.js`. Sju mutanter (feil rekkefølge på opplevelse↔etappe, droppet `wikiTittel`/`qid`, ingen vakt mot sent svar, ingen `catch`, «les mer» uten adresse, gange fra ubehandlet etappe) — to overlevde først og ble skjerpet; alle dør nå.

## Navigasjon og kontekst (leveranse 2 av 3)

Brukerens krav: reiseetappene må fylle rutefeltene med riktige data, og brukeren må kunne gå frem og tilbake mellom Utflukt og reiser uten å miste noe.

- **Én definisjon av «etappe → rute»:** `src/pakker/tilRute.js` (`tilRute(pakke, etappeId, start)`). Fra/til/stoppId/koordinater og tid kommer fra SAMME etappe; tiden er den faktiske avgangen (`kollektiv.avgang`) og faller bare tilbake til etappens start. Ledd som ikke er beregnet kollektiv gir `null` — ingen gjetning.
- **Rettet feil funnet ved å lese dataene:** utreisens startsted manglet `stoppId` og kom som liten bokstav fra motoren («ranheim»). Startstedets eget navn og id (nærmeste stasjon) lånes nå — og bare når koordinatene er de samme som startstedets, så hjemreisen som ender ved startstedet også får riktig navn og id.
- **Hvert kollektivledd (ut, mellom, hjem) har «Vis i reiser»** i tidslinjen; «Start utflukten» bruker samme funksjon for utreisen. Gange-, opplevelses- og matledd har ikke knappen.
- **Tilbake til utflukten:** etter overlevering står brikken «← Tilbake til utflukten: <tur>» over bunnmenyen på de andre skjermene (`window._utfluktKontekst`, vises aldri inne i Utflukt, aldri uten kontekst). Utflukt-tilstanden (resultater, filter, sortering, åpen tur og trinn) ligger i skjermen og røres ikke.
- **Trinn i historikken:** `pushTrinn` i `nav.js` gir detaljer og gjennomførbarhet hver sin historikkoppføring, så tilbake (telefon/nettleser) går ett trinn og frem går ett trinn. Tilbake-knappene i appen bruker historikken når en trinnoppføring finnes, ellers direkte. Brikken bygger trinnene opp igjen.
- **Verifisert i nettleser (vite dev, 390 px, mørk):** historikk ut/inn/frem, rutefeltene (`config.dirs[2]`: fra, til, stoppId, toStopId, koordinater) og brikken — `docs/utflukt-nav/resultat.json`.
- **Ikke verifisert herfra:** at tavla (`v-board`) faktisk viser avgangene for ruten (Entur nås ikke fra sandkassen; tavla var tom i skjermbildet). Det vi har bevist er at rutefeltene og `searchDir`-kallet får riktige data.
- **Tester:** `tests/c1/tilRute.test.js` (3), `tests/utfluktNavigasjon.test.js` (3), fem nye i `tests/c1/utflukt.test.js`. 13 mutanter, alle døde.

## Antall opplevelser og lunsj (leveranse 3 av 3)

Brukeren bestemmer selv antall opplevelser (1–3) og om lunsj er med. Standard er 2 + lunsj (som før).

- **Motor:** `kjedeFor({antall, lunsj, variant})` er én definisjon av kjeden; `planlegg`, `sammensetning` (`turKombinasjon`), dekningstelling (`permTall`, `turRekkefølge`), `valider`/`resultatmodell` (modell 1.1.0) og kallreservasjonen (`kallPerPakkeFor`: 1 og 2 = 25, 3 = 38; ikke målt live) følger den. Lunsj av = ingen stedssøk. Detaljer og måling: `docs/c1-antall-opplevelser-plan.md`, `docs/c1-antall-opplevelser-maaling.md`.
- **Tekster:** «Én/To/Tre opplevelser (…)», «, uten lunsj», dagsforløpet uten lunsjledd, sjekklisten uten matrad, `matpauser` 0, «den tredje opplevelsen» og «reisen videre til siste sted» i «Ikke beregnet».
- **UI (Oppdag):** valggruppe 1/2/3 (`role=radiogroup`, `aria-checked`) og lunsjbryter (`role=switch`, ✓ + tekst, ikke bare farge). Endring etter søk gir «Oppsettet er endret» som for dato og tid; valgene er låst mens søket går. Lenken i Utforsk sier «dagsturer med 1–3 opplevelser».
- **Ikke verifisert herfra:** kostnad og gjennomførbarhet på ekte data. Fiksturen viser at tre opplevelser ikke koster mer per pakke (hurtigbuffer), men det er et fikstur-funn. Tre opplevelser gir lengre dager og vil på ekte data oftere falle mot grensene for total tid og seneste hjemkomst — det er et vanlig utfall, ikke en feil.
- **Tester:** `tests/pakker/kjede.test.js` (4), `tests/pakker/antall.test.js` (24), `tests/c1/antallTekster.test.js` (10), fem nye i `tests/c1/utflukt.test.js`. 25 mutanter totalt; ekvivalent mutant fjernet ved å la `turRekkefølge` være eneste definisjon. Eksempelmodellene er regenerert (diff = versjon + to scenariofelt); isolasjonshashen for `visningsmodell.js` er oppdatert bevisst som i tidligere leveranser.

## «Vis i reiser» åpner selve avgangen

Rapportert (skjermbilde): knappen i tidslinjen må føre til faktiske avgangsdetaljer for riktig dato og tidspunkt, ikke bare til tavla.

- **Samme dør som lagrede avganger og planlagte ledd:** `startDefault` setter `window._åpneFavAvgang = { fav: { line, departureHHMM, dato, from, to }, målMs, utløper }` og kaller `window._useRouteDir({ …dir, atMs: avgang − 2 min })`. Tavla henter ruten fra riktig tidspunkt (riktig dato) og `_åpneBestiltFav` åpner raden med samme linje innenfor 3 min av avgangen (`finnFavAvgang`) → avgangsdetaljene. Linje og klokkeslett kommer fra SAMME etappe som rutefeltene (`tilRute`: `linje`, `hhmm`).
- **Uten treff:** tavla står med «Fant ikke 73 kl. 10:15 den 2026-12-05 blant avgangene. Viser tavla.» — datoen er med, så feil dag er synlig. Flagget utløper etter 60 s, slik at en mislykket henting aldri åpner en avgang senere.
- **Brikken «Tilbake til utflukten»** står også på avgangsdetaljene.
- **Verifisert i nettleser** (vite dev, 390 px, lys og mørk) mot en SIMULERT Entur-respons med fire mønstre (avgang −10, 0, +10 min og en annen linje på minuttet): riktig rad åpnes (linje 73, riktig tid), `resultat.json` og skjermbilder i `docs/utflukt-avgang/`. Nettleseren i prøven kjører UTC, derfor viser detaljene 09:15 der Utflukt sier 10:15 (Oslo).
- **Ikke verifisert herfra:** ekte Entur (nås ikke fra sandkassen). Sanntidsforsinkelse over 3 min fra rutetid gir «Fant ikke … Viser tavla» i stedet for riktig rad (samme toleranse som for lagrede avganger), og at Entur faktisk svarer for en dato langt frem er ikke prøvd.
- **Tester:** `tests/c1/tilRute.test.js` (+2), `tests/utfluktNavigasjon.test.js`, `tests/favAvgang.test.js` (+2). 11 mutanter; én overlevde (språkformat på klokkeslett) og ble fjernet ved å formatere uavhengig av nettleserens språk.

### Rettelse: første reise i en pakke feilet alltid («Fant ikke 3 kl. 10:09 …»)

Rapportert med tre skjermbilder (datoene var riktige, men raden ble aldri funnet). Årsak: utreisen begynner med gange fra startstedet (her 5–9 min til T-banen), men ruten ble hentet fra T-banens AVGANGSTID. Entur dømmer da toget som uoppnåelig (gangen rekkes ikke) og tar det ut av svaret, så raden fantes ikke. Senere ledd starter fra et stopp og var ikke berørt; derfor feilet «alltid den første».

- **Rettelse:** `tilRute` gir nå `startMs` (etappens start = når du går, aldri senere enn avgangen) i tillegg til `ms` (første kollektivavgang). Ruten hentes fra `startMs − 2 min`; raden som åpnes er fortsatt avgangen (`ms`).
- **Reprodusert først** (test mot dagens kode feilet), 4 mutanter (3 døde; `Math.min` var ikke bundet og fikk egen test).
- **Ikke verifisert herfra:** ekte Entur. Er brukerens gangtempo i appen tregere enn tempoet pakken ble bygget med, kan Entur fortsatt dømme toget som uoppnåelig; da gir tavla «Fant ikke … Viser tavla» (med dato) i stedet for riktig rad.

## Gangtrappen: turene ble ikke komplette («Vi fant ikke gangruten her»)

Rapportert (skjermbilde, Båntjern + Hoffsevlen-langs): første reise beregnet, så «Vi fant ikke gangruten her», og turen sto som «Kandidat — ikke ferdig kontrollert». Én manglende gangrute stopper hele kjeden.

- **Funn:** `pakkeKilder.gå()` brukte bare Valhalla (offentlig demo-server) via `fetchWalkRoute`, som svarer `null` for ALT (429/5xx, tidsavbrudd, nettfeil, «ingen sti nær stedet»), uten gjentak og uten samtidighetsgrense. Appen hadde en Entur-reserve som Utflukt ikke brukte.
- **Rettelse:** `src/api/gangtrapp.js`: Valhalla med maks 3 samtidige kall og ett gjentak → ved «ingen sti nær stedet» (400/171) nytt kall med snap-radius 300 m → Entur gangrute → ellers `mangler` MED årsak. Aldri luftlinje.
- **Si hva vi ikke vet:** tidslinjen sier hva som skjedde («Gangrute-tjenesten svarte ikke akkurat nå – søk på nytt» / «Stedet ligger langt fra en sti vi kan rute til»). En snappet rute merkes «(gange til nærmeste sti)» — gangen er til stien, ikke til selve punktet (tjern, topp). Modellen er 1.2.0 (`gå.tilNærmesteSti`, `årsak.gangÅrsak`, etappekilde `valhalla` | `valhalla-radius` | `entur`); eksempelmodellene er regenerert (diff = versjon og proveniensteksten).
- **Reprodusert først:** to tester mot gammel `pakkeKilder` (ett 429 ga «mangler») feilet og er grønne med trappen. 16 mutanter, to overlevde: ett ekvivalent (dobbel avbruddssjekk, fjernet) og ett som viste at feilkode 171 og meldingen aldri var prøvd hver for seg (egen test).
- **IKKE verifisert herfra:** hvilken årsak som faktisk rammet brukeren (rate-begrensning eller «ingen sti nær tjernet»). Sandkassen når ikke Valhalla/Entur, og CI går fra GitHub-servere, ikke fra en telefon. Neste skjermbilde sier nå årsaken i klartekst. Entur-reserven (OTP) kan også mangle en rute til et punkt midt i et tjern. `pakker-live` må startes manuelt for å se hvor mange gangetapper som ender i `valhalla-radius`/`entur`/`mangler`.
- **Skjermbilder:** `docs/utflukt-gang/` (simulerte kilder: RATE, INGEN_STI, radius).

## «Se åpningstid»: oppslag der åpningstiden er ukjent

Spørsmål fra produkteier (skjermbilde: «Vi vet ikke åpningstiden til Pizzabakeren Ulsrud. Sjekk at stedet er åpent før du drar»): hvordan gir vi brukeren en lett mulighet til å slå den opp? Appen ba om en sjekk uten å gi en vei til svaret.

- **Handlinger rett under forklaringen** (sjekklisteraden), på lunsjleddet i tidslinjen og i opplevelsesarket når åpningstiden er ukjent: **Nettside** (bare når OSM har den; kun http/https), **Se åpningstid i kart** (alltid; navn og koordinater, kodet) og **Ring** (bare når OSM har telefon). Minst 44 px, tekst (ikke bare ikon), eksterne lenker `target=_blank rel="noopener noreferrer"` med skjermlesernavn «… (åpner i ny fane)». Utflukt-tilstanden står urørt.
- **Vis det vi allerede vet:** er åpningstiden i kartdata en tekst vi ikke kan tolke, står den ordrett («Slik står det i kartdata: …»).
- **Én definisjon:** `src/pakker/lenker.js` (`åpningsLenker`): avviser `javascript:`/`data:`/`file:` m.fl., koder navn, runder koordinater til 5 desimaler, renser telefon, gjetter aldri en lenke uten navn og koordinater. Kontakt (`nettside`, `telefon`, `adresse`) følger lunsjstedet fra stedskildene gjennom `planlegg` til modellen (`måltid.kontakt`, 1.3.0; additivt, fraværende når kilden mangler). Eksempelmodellene er regenerert (diff = versjonen).
- **Status endres ikke:** stedet er fortsatt «ikke bekreftet». Ingen lenker når åpningstiden er kjent.
- **Personvern:** appen sender ingenting selv; navn og posisjon går til kartleverandøren først når brukeren trykker.
- **Ikke verifisert herfra:** at kartleverandøren har åpningstid for stedet, og kvaliteten på OSM-feltene `website`/`phone` (mange steder mangler dem; da står «Se åpningstid i kart» alene). Kartleverandør er Google Maps (fungerer på iOS, Android og desktop); Apple Maps som ekstra valg er ikke lagt inn.
- **Tester:** `tests/lenker.test.js` (7), `tests/c1/åpningLenker.test.js` (6), fem i `tests/c1/utflukt.test.js`, én i `tests/c1/opplevelseark.test.js`. 17 mutanter; to overlevde først (råtekst-vilkåret var overflødig og er forenklet; «bare ukjent»-vilkåret for opplevelser var ikke bundet fordi alle fiksturopplevelser var innendørs) og ble drept med skjerpede tester. Skjermbilder: `docs/utflukt-oppslag/`.

## Spisestedet: mer informasjon med ett trykk

Spørsmål fra produkteier (skjermbilde: «Lunsj på Asian Corner (ca. 60 min), åpent til 16:00»): hvordan gir vi litt mer info og lar brukeren enkelt finne den?

- **Lunsjtittelen er en knapp** (som opplevelsene) som åpner et spisestedark over bunnmenyen; Utflukt-tilstanden står urørt. Arket viser bare det vi vet: type/kjøkken («asiatisk»), «N min å gange fra <forrige sted>», åpningstid (status, og kartdata-teksten ordrett), egenskaper som tekst (Rullestolvennlig, Toalett, Uteservering, Take-away), adresse og handlingene Nettside / Se åpningstid i kart / Ring. Kilde: OpenStreetMap / Geoapify. Felt vi ikke har utelates (ingen rader med «ukjent»). Et sted med bare navn gir navn, åpningstid og kartlenke.
- **Kjøkken i selve raden:** «Lunsj på Asian Corner (asiatisk, ca. 60 min), åpent til 22:00.»
- **Data:** stedskildene leverte allerede kjøkken, type og egenskaper, men motoren kastet dem. `planlegg.js` tar nå med `profil` ({type, kjøkken, rullestol, toalett, uteservering, take-away}, bare det som finnes) sammen med `kontakt`; modellen er 1.4.0 (`måltid.profil`, additivt; eksempelmodellene regenerert, diff = versjonen). Kjøkkenetikettene er flyttet til ren `src/kjokken.js` (delt av `fmt.js` og pakketekstene).
- **Ikke gjort (bevisst):** Mattilsynets smilefjes for spisestedet. Dataene finnes i appen, men er koblet til opplevelseskandidater, ikke lunsjkandidater; en navne-/avstandskobling kan gi feil treff og bør være egen, målt leveranse.
- **Ikke verifisert herfra:** hvor mange steder i virkeligheten har kjøkken, nettside, telefon og åpningstid (OSM-dekningen varierer; mange har bare navn), og kvaliteten på Geoapify/Overpass. Skjermbilder med simulerte kilder: `docs/utflukt-mat/` (fullt, minimalt, ukjent åpningstid; lys og mørk, 390 px, ingen overlapp).
- **Tester:** `tests/c1/matSted.test.js` (6), fire i `tests/c1/utflukt.test.js`. 17 mutanter, alle døde.

## Konteksten overlever en nettside («Fortsett utflukten»)

Rapportert (skjermbilde, «Nettside» i spisestedarket): etter retur fra nettsiden lander appen på Auto-reise og brukeren må søke opp turen på nytt.

- **Årsak:** Utflukts tilstand ligger bare i minnet. Når iOS laster PWA-en på nytt, kjører oppstarten landingsstigen på nytt (`landingChoice`, `src/firstRun.js`), og stigen kjente ikke Utflukt.
- **Løsning:** kortlevd lagring (`src/api/utfluktFortsett.js`, nøkkel `t.utfluktFortsett`, **30 min**, produkteierens valg: localStorage) + nytt landingstrinn `utflukt` (rangert etter pågående reise og delt lenke, foran Auto-reise m.fl.). Lagres **bare** når brukeren forlater Utflukt med en tur åpen: trykk på en ekstern lenke/ring (capture, synkront før navigasjonen) eller når siden skjules. Innhold: oppsett (dato, tid, antall, lunsj, startsted), den ene åpne turen (pakken), fane, trinn og åpent ark — ikke resultatlisten, ikke posisjonsspor. Slettes etter gjenoppretting, ved utløp og av «slett alt appen husker»; nøkkelen står i `ALL_KEYS` i `storage.js` (følger og slettes med profilen). Avhenger ikke av «appen husker»-bryteren (funksjonstilstand, ikke historikk).
- **Gjenoppretting:** samme tur, fane, trinn og ark; «Vis i reiser» virker (pakken er med); tilbake går til Oppdag (resultatlisten er borte, og ingen gamle resultater påstås). Er rutetidene passert (`kontroll.gyldigTil`), står turen som «må sjekkes på nytt» (motorens eget ord), ikke som bekreftet. Landingsvalget velger bare Utflukt når snapshotet kan gjenopprettes (rene funksjoner), ellers vanlig landing.
- **Funnet underveis:** gjennomførbarhet-trinnet krasjet uten resultatliste (`visning` null); `gjennom()` bygger nå tekstmodellen fra pakken.
- **Verifisert i nettleser** (vite dev, 390 px, lys og mørk): trykk Nettside (popup), last siden på nytt → v-pakker med samme tur og åpent ark, snapshot brukt opp (12,8 KB før bruk), tilbake → Oppdag, andre omlasting → vanlig landing (`docs/utflukt-fortsett/`).
- **Ikke verifisert herfra:** hva iOS faktisk gjør ved retur fra en ekstern lenke i PWA-en (omlasting, kald start eller bare minneopprydding). Løsningen er laget for å virke i alle tilfellene, men må prøves på telefonen etter deploy.
- **Tester:** `tests/utfluktFortsett.test.js` (10), tre i `tests/firstRun.test.js`, syv i `tests/c1/utflukt.test.js`, én i `tests/utfluktNavigasjon.test.js`. 20 mutanter; fire overlevde først (ugyldig trinn, «bare ved åpen tur» m.fl.) og ble drept med skjerpede tester.

## Gangruta på kartet: «Vis på kartet» og «Åpne i kartapp»

Spørsmål fra produkteier (skjermbilde: Gange-leddene i tidslinjen): hvordan lenker vi til et kart som viser gangruta? Valgt løsning: begge deler.

- **Vis på kartet (i appen):** hvert gange-ledd med målt rute får en knapp som bytter til Kart-fanen og viser NØYAKTIG ruta appen har målt tiden på (Valhalla / snappet / Entur, se gangtrappen): valgt rute hel og tykk, øvrige gangruter stiplet, kartet zoomer til valgt rute. Tilbake til Tidslinje nullstiller fokus.
- **Åpne i kartapp:** lenke til Google Maps med fra, til og gange (koordinater, ingen gjetting; 5 desimaler), for å gå etter. Kartappen beregner sin egen rute og tid, som kan avvike litt fra tiden i turen; det står under knappen. Åpnes i ny fane (`noopener`); «fortsett utflukten» dekker retur.
- **Data:** gangruta ble tidligere kastet etter at tiden var regnet (bare antall punkter beholdt). Den forenklede linja (`src/pakker/rute.js`: Douglas–Peucker 4 m, høyst 150 punkter, 5 desimaler) følger nå gangetappen til modellen (`gå.rute`, modell 1.5.0, additivt; eksempelmodellene regenerert, diff = versjonen) og til turmodellen (`tidslinje[].gange`).
- **Ingen rett strek:** uten målt rute (kilden ga ingen linje) tegnes ingenting og «Vis på kartet» vises ikke; kartapp-lenken finnes likevel. Transport tegnes ikke (ingen kollektivgeometri i modellen).
- **Funnet underveis:** kartet viste bare to opplevelser (`turPunkter` hadde `O[0]` og `O[1]`); det viser nå alle 1–3, med lunsj etter den første.
- **Ikke verifisert herfra:** ekte ruteformer fra Valhalla/Entur (fiksturen bruker enkle linjer), flisene (sandkassen når ikke kartfliser), og hvordan kartappen på iOS/Android åpner lenken.
- **Tester:** `tests/gangrute.test.js` (6), `tests/utfluktKart.test.js` (4), `tests/c1/gangRuteModell.test.js` (3), fem i `tests/c1/utflukt.test.js`. 19 mutanter: tre overlevde først (zoom til valgt rute, «Vis på kartet» uten rute, komma-koding) og to ble drept med skjerpede tester; kommakodingen er ekvivalent. Skjermbilder: `docs/utflukt-gangrute/`.

## Samme symbol i tidslinje og kart (betydningen står i formen, ikke bare i fargen)

Rapportert (skjermbilder av kart og tidslinje): kartet viste nummererte, fargede sirkler, mens tidslinjen brukte ikoner. Farge alene er ingen konvensjon, og de to skjermene sa ikke det samme.

- **Én definisjon** (`src/views/utflukt/symboler.js`): hvert symbol har en **glyf** (ikon), en **form** og et **ord**. Opplevelse = stjerne i sirkel; Lunsj = kopp i avrundet firkant; Start og hjem = hus i sirkel (nytt ikon); Gange = gående figur, prikket; Transport = buss/tog i sirkel. Ingen to symboler har samme glyf og form, så de kan skilles uten farge (bundet av test).
- **Tidslinjen** (`ikonNavnFor`), **kartmarkørene** (`kart.js`) og en ny **tegnforklaring** under kartet (`ul.uf-forklaring`, «Tegnforklaring», bare symboler som finnes på turen) bruker samme tabell, samme glyf og samme form (`.uf-symbol` i CSS). Rekkefølgenummeret står som et lite tall på markøren (ikke lenger som eneste innhold). Markørens tilgjengelige navn: «Opplevelse: Fossen», «Lunsj: Burger King», «Start: …», «Hjem: …».
- **Gangrutene** på kartet er stiplet/prikket som gange-ikonet i tidslinjen.
- **Ikke verifisert herfra:** lesbarhet på ekte telefon i sollys og kontrast mot ekte kartfliser (sandkassen når ikke fliser; skjermbildene bruker tomt kartlerret). Start og hjem deler symbol fordi de er samme sted; tidslinjen har ingen egen rad for dem.
- **Tester:** `tests/utfluktSymboler.test.js` (8). 19 mutanter, alle døde. Skjermbilder: `docs/utflukt-symboler/` (lys og mørk, 390 px, ingen horisontal skroll).

## Opplevelser og lunsj i kart og kartapp

Ønsket: opplevelsene skal også kunne vises i kart eller åpnes i kartapp (som gangrutene).

- **To handlinger, samme mønster som gange:** «Vis på kartet» (appens eget kart, Kart-fanen, stedet fremhevet og zoomet til) og «Åpne i kartapp» (Google Maps-søk på navn + koordinater, ny fane, `noopener noreferrer`). De står under raden på hver opplevelse og på lunsjen, og i begge arkene (opplevelsesarket og spisestedarket). «Vis på kartet» i et ark lukker arket først (og nullstiller arkets tilstand, så «fortsett» ikke åpner det igjen).
- **Én definisjon:** `kartSøk()` i `src/pakker/lenker.js` bygger kartsøket; åpningstid-lenken («Se åpningstid i kart») og `stedLenke` («Åpne i kartapp») deler den. `byggStedHandlinger` (`src/views/utflukt/oppslag.js`) bygger knappene for rad og ark. Egne klasser (`uf-sted-handlinger`, `uf-lenkeknapp--stedvis`) så begrepet ikke blandes med åpningstid-oppslag og gange-knapper.
- **Modellen:** `tidslinje[].opplevelse` og `tidslinje[].sted` bærer `koordinat` og `kartLenke`, fra data appen allerede har (opplevelsens koordinat; lunsjens fra etappen). Ingen gjetting: uten koordinat finnes ingen «Vis på kartet», uten navn + koordinat ingen kartlenke, og uten begge ingen handlingsrad.
- **Kartet:** `tegnTurKart(…, { fokus, sted })`. `sted = { nøkkel, navn }` fremhever markøren (ring + større, `.uf-markør--fokus`; ikke bare farge) og zoomer til punktet (maks zoom 16). Sted vinner over gangrute-fokus. Finnes stedet ikke, vises hele turen. Fane-bytte nullstiller fokuset.
- **Ikke verifisert herfra:** kartfliser (sandkassen når dem ikke; skjermbildene har tomt kartlerret) og hvordan kartappen på iOS/Android åpner lenken.
- **Tester:** `tests/utfluktStedKart.test.js` (7) og seks i `tests/c1/utflukt.test.js`. 14 mutanter: tre overlevde først: én var en ekvivalent mutant (overflødig nullstilling i `onGangKart`, fjernet), to avslørte at testen ikke sjekket at arkets tilstand nullstilles («fortsett» kunne åpne arket igjen); testen er skjerpet og begge er drept. Skjermbilder: `docs/utflukt-stedkart/` (lys og mørk, 390 px).

## Standard 1 opplevelse, dato og vær på kortene, kreditt som ikke skjuler

Rapportert (skjermbilde av turdetaljer): standard skal være 1 opplevelse; dato på kortene; værvarsel for datoen over tidslinja; fotokrediteringen lå oppå «1 matpause» og skjulte informasjon.

- **Standard 1:** `antall: 1` i kontrolleren (søk, nøkkel og oppsett bruker samme verdi). En lagret «fortsett»-verdi vinner fortsatt.
- **Dato:** `datoTekst()` i `turmodell.js` («lør. 5. des.», norsk tid, fra første etappes starttid; `null` uten gyldig tid). Første metapunkt (kalenderikon) på kortet og i heroen.
- **Vær over tidslinja:** eget værkort på turdetaljene («Vær lør. 5. des.: 6° · nedbør 0,2 mm · lett jakke»; uten svar: «Værvarsel er ikke tilgjengelig for datoen.»). Samme kall (første opplevelses sted, turens starttid) og samme tekst (`værTekst`) som Gjennomførbarhet; ett kall pr. tur (cache), også når fanene byttes.
- **Fotokreditt:** flyttet fra bildet til siste linje i tekstoverlegget (i flyten), så den aldri dekker metalinjene. Målt i Chromium (390 px, lys/mørk): ingen overlapp, ingen horisontal skroll.
- **Ikke verifisert herfra:** ekte værdata (sandkassen når ikke værtjenesten; stubbet svar i skjermbildene) og foto fra Commons (skjermbildene viser illustrert motiv).
- **Tester:** sju nye i `tests/c1/utflukt.test.js`; seks eksisterende som antok standard 2 er endret bevisst. 12 mutanter: to overlevde først (en redundant vakt, fjernet; manglende cache-test, lagt til), alle drept. Skjermbilder: `docs/utflukt-datovaer/`.

## Menylinje, start/slutt på kortene, topografisk kart og lagrede turer

Rapportert: «Hvor lagres de turene som er merket?», Utflukt i menylinjen i stedet for Ett bytte unna (valg i innstillinger), start- og sluttidspunkt på kortene, og et alternativ med bedre topografisk kart.

- **Lagrede turer:** lokalt på enheten (localStorage), nøkkel `utflukt_lagret`; ingenting går til server, og andre enheter ser dem ikke. **Funn og retting:** nøkkelen manglet i `ALL_KEYS`, så «slett alt» og profilsletting tok dem ikke med. Nå i listen sammen med de nye nøklene.
- **Menylinjen:** `NAV_ITEMS` har Utflukt (🥾) i stedet for Ett bytte unna. Valget «Utflukt» i innstillinger (`t.utfluktIMeny`, standard på). Ett bytte unna er flyttet til listen under innstillinger og virker som før (samme `navTo`, samme modus), så ingenting er slettet. To arkitekturtester som sa «Utflukt bare under innstillinger» er endret bevisst (menypunktet er fortsatt uten import av pakkemodulene).
- **Start og slutt:** `klokkeTekst` (samme formatering som tidslinjen) gir `tur.start`/`tur.slutt` bare når kjeden er komplett (som varigheten). Kort og hero viser «10:10–13:25 (3 t 15 min)»; uten dem bare varigheten.
- **Topografisk kart:** bryter «Standard / Topografisk» over Utflukt-kartet (radiogruppe, 44 px), valget husket (`t.utfluktKartstil`). Topo er Kartverkets åpne WMTS (`TOPO_URL` i `ui/map.js`, «© Kartverket», CC BY 4.0) lagt OPPÅ grunnkartet: utenfor Norge og ved flisefeil vises grunnkartet. Kilde og dekning står under kartet. Verifisert i sandkassen at flisene lastes og at markørene er lesbare mot topo i lys og mørk; ikke verifisert: lesbarhet i sol på ekte telefon, og belastning/policy for Kartverkets flistjeneste ved stor bruk.
- **Tester:** `tests/utfluktMeny.test.js`, `tests/utfluktKartstil.test.js`, nye i `tests/c1/utflukt.test.js`, `tests/turmodell.test.js` og `tests/map.test.js`. 15 mutanter, én overlevde først (start uten komplett-krav); testen er skjerpet og alle er drept. Skjermbilder: `docs/utflukt-meny/`.

## Topografisk kart er standard for turrute-turer

Bestilt: topografisk kart som standard for turrute-turer. `kartstilFor(tur, valgt)` (`views/utflukt/kartstil.js`) er den ene definisjonen: brukerens uttrykkelige valg vinner alltid; uten valg er standarden «topo» for natur-turer (alle opplevelser er turrute/utfartsområde, filteret «natur») og «standard» ellers. `lesKartstil()` gir `null` når brukeren aldri har valgt (ingen skjult standard), og bryteren og kartet bruker samme funksjon. Valgfri overstyring: trykker brukeren «Standard» huskes det og gjelder alle turer. «Turrute-turer» er tolket som «natur»; si fra om bare ren turrute (ikke utfartsområde) skal ha det. Tester: `tests/utfluktKartstil.test.js`, tre nye i `tests/c1/utflukt.test.js`; tre eldre tester som antok standardkart på en natur-tur er endret bevisst. 5 mutanter, alle drept.

## Score for steder: mest lagrede øverst under «Anbefalt»

Bestilt: score for kort, +1 hver gang et kort lagres, og de mest lagrede skal ligge øverst under «Anbefalt». Avklart med produkteier: scoren følger **selve stedet** (ikke tur-id, som bare er retning + stopp), telles **lokalt** på enheten, og i tillegg finnes en **score-fil i koden**.

- **Stedsnøkkel** (`stedNøkkel`, `src/pakker/stedScore.js`): `q:<Wikidata-id>` om den finnes, ellers `navn|lat4,lon4` (små bokstaver, 4 desimaler); ellers ingen nøkkel (ingen gjetting). Turen bærer `stedNøkler`.
- **Teller:** `lagreScore` gir +1 pr. sted i turen **hver gang turen lagres** (lagre → +1; fjerne lagring teller ikke; lagre igjen → +1). Lagres lokalt i `t.utfluktScore` (følger profilen via `ALL_KEYS`), høyst 300 steder (de sist lagrede).
- **Score fra koden:** `src/pakker/stedScoreFrø.js` (`STED_SCORE`, frosset, **starter tom**: ingen oppdiktede tall). Format `{ nøkkel: { navn, score } }`; produkteier oppdaterer den via commit, og den sendes med appen til alle. Det er den eneste «felles» kilden: koden kan ikke endre seg av at brukere trykker lagre, og ekte felles score på tvers av brukere krever en tjeneste (eget prosjekt).
- **Sortering:** «Anbefalt» = status først (gjennomførbare foran), så høyest score (`turScore` = enhetens teller + score fra koden, summert over turens steder), så kortest tid. Forklaringsteksten i UI sier regelen. Uten score er rekkefølgen som før; andre sorteringer ignorerer score. Ingen merking på kortet (ikke bestilt).
- **Ikke verifisert herfra:** at brukere lagrer ofte nok til at scoren betyr noe, og effekten på ekte data. Skjermbilde ikke tatt: UI er uendret bortsett fra rekkefølgen, som testes i DOM.
- **Tester:** `tests/stedScore.test.js` (8) og to i `tests/c1/utflukt.test.js`; arkitekturtesten for `src/pakker/*` oppdatert med de to nye modulene. 13 mutanter, alle drept.
