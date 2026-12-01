# C1 stoppunkt 2 — isolert, klikkbar prototype: evidensrapport

**Status:** levert for vurdering. Ingen PR, ingen merge, stoppunkt 3 er ikke startet. Dette er en **presentasjonsprototype**: den viser hvordan pakkemodellen kan se ut i appens visuelle språk. Den er **ikke** brukervalidert, og noen av vurderingene under er min egen gjennomlesing (ekspertlesing), ikke brukerevidens.

## 1. Hva er levert
- **Prototypen** `prototype/pakker/index.html` (selvstendig side, ikke lenket fra appen). Åpnes via en statisk server fra repo-roten: `python3 -m http.server 8765 --bind 127.0.0.1` → `http://127.0.0.1:8765/prototype/pakker/index.html` (URL-parametre: `?scenario=S1&hastighet=steg&steg=10&tema=lys&palett=blågrå&kompakt=1&apne=avviste`).
- **Skjerm:** header i Utforsk-språk · scenariovelger (select) · avspilling (Spill/Pause, Neste hendelse, Til start, hastighet: steg for steg · 1× · 10× · 50×) · **Søket** (statuslinje for skjermleser, tilstand, «Hva er undersøkt», hendelseslogg med opptakets tidsstempler) · fire pakkegrupper (bekreftet · mulige, men usikre · kunne ikke vurderes ferdig · går ikke) · pakkekort med «Se hele dagen» · forklaring av proveniensmerkene.
- **Ingen spinner, ingen prosent, ingen fremdriftsstolpe.** «Søket pågår» er tekst; tellerne endres bare når en registrert hendelse inntreffer.
- **Frosset designkopi** (`design.frozen.css`, `DESIGN-KILDE.md`, `fonts/` med SIL OFL 1.1-lisens og opphavsrettsmerknader). Ingen lenke til eller synkronisering med appens CSS.
- **Stoppunkt 1-filene: to ble ÅPNET og ENDRET i korrigeringsrunden (runde 6), én er uendret.** Endret: `prototype/pakker/visningsmodell.js` (kategorier etter årsaksklasse, `oversikt`, `tilstand.status`, nye felt `mangler`/`kildefeil`, ny overskrift for KUN_USIKRE) og `tests/c1/visningsmodell.test.js` (nye runde 6-tester; seks eldre forventninger som låste de gamle formuleringene er oppdatert bevisst). Uendret og byte-identisk med stoppunkt 1 (sha256-test): `tests/c1/scenarier.js`. Hashene for de to endrede filene i `tests/c1/isolasjon.test.js` er oppdatert med kommentar. Begrunnelse og før/etter: `docs/c1-stoppunkt1.md` («Runde 6»).

## 2. Proveniens: hva er registrert, beregnet og konstruert
Hvert merke vises på skjermen (`registrert` · `beregnet` · `konstruert`) og i DOM (`data-proveniens`). Forbudt og testet: syntetiske dekningsøyeblikk, mellomliggende tilstand eller «gjenstår»-tall for opptakene; hendelser som ikke står i opptaket; interpolert/tikkende tid; prosent.

### 2.1 Registrerte hendelser fra B4 (og B3)
| scenario | kilde | hva som avspilles | registrerte felt som brukes |
|---|---|---|---|
| S1 Ranheim onsdag | B4-opptak (CI-run 46609831500) | 48 pakkehendelser + ferdig (125,5 s) | per pakke: `nr`, `tidMs`, `kall`, `ord`, `retning`; `første` (nr 10, 63,7 s); sluttresultat (dekning, tilstand, kostnad) |
| S2 Mortensrud tirsdag | B4-opptak | 48 + ferdig (94,4 s), første gjennomførbare nr 4 (20,9 s) | som S1 |
| S3 Mortensrud lørdag | B4-opptak | 48 + ferdig (100,6 s), første gjennomførbare nr 37 (88,6 s) | som S1 |
| S7 Stoppet av tidsgrense | B4-opptak, 45 s-grense (CI-run 46602017502) | 8 pakker + stoppet (57,4 s), ingen gjennomførbare | som S1; `stoppetAv` = GRENSE_TID |
| S4, S5, S9 | B3-opptak (CI-run 46593049336) | bare sluttresultat (ingen hendelsesforløp registrert) | sluttresultat |

Pakkenes fulle innhold (opplevelser, etapper, åpningstider) er registrert for alle pakkene i opptakene. Opptakene har **ingen** hendelser utover pakkene og sluttresultatet.

### 2.2 Beregnede visningstall (ren funksjon av registrerte felt)
| visningstall | beregnes slik | merke |
|---|---|---|
| «Søket pågår» (opptak) | slutning: avspillingen har ikke nådd opptakets sluttresultat — **ikke** en registrert hendelse | `beregnet` |
| «N pakker funnet så langt» | = registrert `nr` | `beregnet` |
| antall pr. gruppe så langt | `gruppeFor` over de N første registrerte pakkene (egenskapstest) | `beregnet` |
| tid og kall «ved denne hendelsen» | registrerte `tidMs`/`kall` (vises uendret) | `registrert` |
| tilstandsoverskrift/omfang i mellomsteg | tekst fra tallene over; **uten** dekning, tilstand eller «gjenstår»-tall | `beregnet` |
| meldinger til skjermleser | milepæler fra de samme tallene | – (tekst) |

Mellomtilstanden sier eksplisitt: «Fullt søkeomfang (stoppesteder og kombinasjoner som gjenstår) ble ikke registrert underveis i opptaket. Det vises først når søket er ferdig.»

### 2.3 Konstruerte hendelsesstrømmer
| scenario | hva | tid |
|---|---|---|
| S6 API-feil, S8 ressursbrudd, S10 uttømt, S11 ufullstendig | **faktisk utdata fra `søkPakker`** (hver hendelse via `oppdaterSøkemodell`) over deterministiske fixture-kilder; kjørt i byggeskriptet med `fetch`/XHR/WebSocket/`node:http(s)` stubbet til å kaste (0 forsøk, testet) | **simulert** (100 ms pr. kall); sies «simulert» i logg og til skjermleser |

Merket `konstruert` står i velger, kildelinje, status, omfang og logg. Registrerte og konstruerte merker blandes aldri (test).

## 3. Skjermbilder (28 PNG i `docs/c1-skjermbilder/`: 10 lys/mørk-par = 9 ordinære par P1–P9 + reflow-paret R1 (20 bilder), og 8 enkeltbilder; `indeks.json` har `par`-felt)
**Avstemt mot v2 §6(e) («minst åtte par i lys og mørk, samme motiv»):** kriteriet var et akseptansekriterium. Forrige levering hadde bare to ekte par (05/06 og 07/08). Nå er det **ni ordinære par P1–P9** (18 bilder) og i tillegg reflow-paret R1 (320 px) — ti par totalt, men R1 regnes ikke mot v2-kravet om åtte — et par er *samme scenario, steg, bredde og palett; bare temaet er ulikt* (kontrollert av skriptet og av rapportgenereringen: like høyder og parametere). Tre bredder (375/390/414) er dekket av parene (P5–P6: 375, P1–P4/P7: 390, P8–P9: 414) og reflow-paret R1 (320). Enkeltbildene (E1–E8) er **ikke** par: de dekker de siste scenariene (S2, S3 sent, S5, S6, S8, S9) og blågrå palett i bare ett tema hver. Det betyr at lys/mørk for S2, S5, S6, S8, S9 og blågrå **ikke** er vist side om side; kontrasten for begge temaer og begge paletter er i stedet kontrollert maskinelt (§4).

Tatt med Playwright/chromium (deviceScaleFactor 1,5; reflow-paret 2; palett-redusert til 64 farger — ca. 3,8 MB totalt). Bildene viser øverste del av siden (maks 1 700 px; «kompakt»-bildene viser første kort pr. gruppe).

### Par
| par | scenario | steg | bredde | palett | lys | mørk | hva paret viser |
|---|---|---|---|---|---|---|---|
| P1 | S1 | 1 | 390 | standard | `P1-s1-forste-pakke-390-lys.png` | `P1-s1-forste-pakke-390-mørk.png` | Første pakke (S1, 15,1 s): ikke vurdert ferdig; ingen gjennomførbare; «Søket pågår» er merket beregnet |
| P2 | S1 | 10 | 390 | standard | `P2-s1-forste-gjennomforbare-390-lys.png` | `P2-s1-forste-gjennomforbare-390-mørk.png` | Første gjennomførbare pakke (S1, 63,7 s) |
| P3 | S1 | 49 | 390 | standard | `P3-s1-ferdig-390-lys.png` | `P3-s1-ferdig-390-mørk.png` | Ferdig søk (S1): søkestatus over overskriften, oversikt over alle fire grupper, omfangstekst |
| P4 | S1 | 49 | 390 | standard | `P4-s1-fire-grupper-390-lys.png` | `P4-s1-fire-grupper-390-mørk.png` | Alle fire pakkekategorier (S1; første kort i hver) |
| P5 | S3 | 20 | 375 | standard | `P5-s3-mellomtilstand-375-lys.png` | `P5-s3-mellomtilstand-375-mørk.png` | S3 etter 20 pakker: fortsatt ingen bekreftet gjennomførbar; «Søket pågår», «så langt» |
| P6 | S7 | 99 | 375 | standard | `P6-s7-stoppet-375-lys.png` | `P6-s7-stoppet-375-mørk.png` | S7: søket STOPPET av tidsgrensen — status over overskriften, «Ingen er bekreftet gjennomførbar», alle gruppetall i brødteksten |
| P7 | S4 | 1 | 390 | standard | `P7-s4-usikre-mangler-390-lys.png` | `P7-s4-usikre-mangler-390-mørk.png` | S4: «Usikkert» (ukjent åpningstid) skilt fra «Mangler opplysninger» (ingen lunsjsteder) og «Ikke vurdert» |
| P8 | S10 | 99 | 414 | standard | `P8-s10-uttomt-414-lys.png` | `P8-s10-uttomt-414-mørk.png` | S10 (KONSTRUERT): uttømt dekning; avviste pakker med hvorfor |
| P9 | S11 | 99 | 414 | standard | `P9-s11-ufullstendig-414-lys.png` | `P9-s11-ufullstendig-414-mørk.png` | S11 (KONSTRUERT): ingen funnet i det som ble undersøkt, men søket er ufullstendig |
| R1 | S1 | 10 | 320 | standard | `R1-s1-reflow-320-lys.png` | `R1-s1-reflow-320-mørk.png` | REFLOW: 320 CSS-px bred visning (WCAG 1.4.10 tilsvarer 400 % på 1280 px); ingen horisontal scroll |

### Enkeltbilder
| fil | scenario | steg | bredde | tema | palett | hva bildet dokumenterer |
|---|---|---|---|---|---|---|
| `E1-s2-forste-gjennomforbare-390-lys.png` | S2 | 4 | 390 | lys | standard | ENKELTBILDE: første gjennomførbare tidlig (S2, 4. pakke) |
| `E2-s3-forste-gjennomforbare-414-mork.png` | S3 | 37 | 414 | mørk | standard | ENKELTBILDE: første gjennomførbare sent (S3, pakke 37, 88,6 s) |
| `E3-s5-mangler-data-375-mork.png` | S5 | 1 | 375 | mørk | standard | ENKELTBILDE: S5 manglende datagrunnlag (mangler, ikke umulig) |
| `E4-s6-api-feil-390-mork.png` | S6 | 99 | 390 | mørk | standard | ENKELTBILDE: S6 (KONSTRUERT) API-feil |
| `E5-s8-ressursbrudd-390-mork.png` | S8 | 99 | 390 | mørk | standard | ENKELTBILDE: S8 (KONSTRUERT) ressursbrudd som merknad i omfanget |
| `E6-s9-helligdag-375-lys.png` | S9 | 1 | 375 | lys | standard | ENKELTBILDE: S9 helligdagsregel (usikkerhet og «Ikke beregnet» sammen) |
| `E7-s1-forste-gjennomforbare-390-blagra-mork.png` | S1 | 10 | 390 | mørk | blågrå | ENKELTBILDE: blågrå palett (mørk) |
| `E8-s1-ferdig-390-blagra-lys.png` | S1 | 49 | 390 | lys | blågrå | ENKELTBILDE: blågrå palett (lys), alle fire kategorier |

## 4. Tilgjengelighet (tekniske kontroller — ikke WCAG-revisjon, ikke ekte skjermleser)
Resultat: `docs/c1-skjermbilder/a11y-resultat.json` (`node scratchpad/c1-a11y.mjs`). Alle kontroller bestått: **overskrifter 5/5 · skjermleserstatus 4/4 · tastatur 3/3 · kontrast 16/16 · zoom 3/3**.
- **Semantikk/overskrifter:** `main`, h1→h2→h3 uten hopp i 5 tilstander, `section[aria-labelledby]`, `article`, ekte `button`/`select`/`summary`/`a`, hopp-lenke til resultatene.
- **Skjermleserstatus (`role=status`, polite, atomic):** én live-region; resultatlisten er ikke live og `aria-busy=true` mens søket pågår. Målt over full avspilling (ett klikk om gangen):

| scenario | hendelser | kunngjøringer | lengste melding (tegn) | ok |
|---|---|---|---|---|
| S1 | 49 | 3 | 120 | ja |
| S3 | 49 | 3 | 119 | ja |
| S7 | 9 | 2 | 102 | ja |
| S6 | 14 | 2 | 132 | ja |

  Meldingene er bare milepæler (første pakke → første bekreftede → ferdig/stoppet), f.eks. «Første bekreftet gjennomførbare pakke funnet etter 63,7 sekunder.» Konstruerte scenarier sier «(simulert tid)».
- **Tastatur:** alle synlige interaktive elementer nås med Tab i logisk rekkefølge; fokusring ≥ 2 px (token-basert); Enter på `summary` og Space på knapper virker. Innhold i lukket `details` er (riktig) ikke tabbart.

| scenario | interaktive synlige | nådd med Tab | uten synlig fokusring | ok |
|---|---|---|---|---|
| S4 | 39 | 39 | 0 | ja |
| S1 | 29 | 29 | 0 | ja |

- **Kontrast (WCAG-formel, alle synlige tekstnoder, aktive kontroller, lys/mørk × standard/blågrå):** 16 av 16 kombinasjoner uten brudd; laveste forhold 4.59:1 (krav 4,5:1). Funn underveis (rettet i `prototype.css`, ikke i appens tokens): dempet tekst (`--text-muted`) holdt ikke 4,5:1 på lys bakgrunn/tonede bokser (3,8–4,3:1) → egen `--pk-dempet`; advarselsfarge i lys blågrå 4,46:1 → `--pk-warn`. Deaktiverte kontroller er unntatt (WCAG 1.4.3). 

| tema | palett | scenario | tekstnoder | brudd | laveste forhold |
|---|---|---|---|---|---|
| mørk | standard | S1 | 233 | 0 | 6.99 |
| mørk | standard | S4 | 376 | 0 | 6.99 |
| mørk | standard | S7 | 198 | 0 | 6.99 |
| mørk | standard | S10 | 67 | 0 | 6.99 |
| mørk | blågrå | S1 | 233 | 0 | 5.75 |
| mørk | blågrå | S4 | 376 | 0 | 5.75 |
| mørk | blågrå | S7 | 198 | 0 | 5.75 |
| mørk | blågrå | S10 | 67 | 0 | 5.75 |
| lys | standard | S1 | 233 | 0 | 4.7 |
| lys | standard | S4 | 376 | 0 | 4.7 |
| lys | standard | S7 | 198 | 0 | 4.7 |
| lys | standard | S10 | 67 | 0 | 4.7 |
| lys | blågrå | S1 | 233 | 0 | 4.59 |
| lys | blågrå | S4 | 376 | 0 | 4.59 |
| lys | blågrå | S7 | 198 | 0 | 4.59 |
| lys | blågrå | S10 | 67 | 0 | 4.59 |

### 4.x Reflow / zoom (rettet etter gjennomgang)
Forrige levering kalte `document.documentElement.style.zoom = 2` for «200 % zoom». Det er **CSS-dokumentskalering, ikke nettleserzoom**, og er nå omdøpt (`cssDokumentskalering` i `a11y-resultat.json`, 3/3 — en grov kontroll, ikke zoomtest). Playwright/headless Chromium har ikke bruker-UI-zoom. I stedet **emulerer** vi det en nettleser gjør ved sidezoom: smalere CSS-viewport og høyere pikseltetthet.

| metode | CSS-viewport | deviceScaleFactor | scenarier | resultat |
|---|---|---|---|---|
| 200 % på 375 px | 188 px | 4 | S1, S4, S6, S7, S10 | 5/5: ingen horisontal scroll, ingen element utenfor viewport, ingen overlappende tekstblokker, alle knapper/valg innenfor viewport |
| WCAG 1.4.10 reflow (400 % på 1280 px) | 320 px | 4 | samme | 5/5 |

Kontrollen kan feile: med `overflow-wrap:anywhere` midlertidig fjernet feilet den (S4 fikk horisontal scroll, 190 mot 188 px). **Grenser:** emulert, ikke bruker-UI-zoom; bare Chromium; *ikke* «bare tekstforstørring» (økt skriftstørrelse uten sidezoom) — den er ikke testet; ikke ekte enhet; deviceScaleFactor påvirker ikke layout, så reflow avgjøres av CSS-bredden; tekstoverlapp er målt som overlappende bokser, ikke visuelt vurdert utover reflow-parene R1 (320 px lys/mørk, se §3). Reflow-bildene ble sett igjennom.

- **Tilgjengelighetstre:** uttrukket for S4 (92 overskrifter, 21 `article`, 1 `status`, 1 `combobox`, 12 knapper, 7 `region`) — `scratchpad/data/c1-a11y-tre-S4.txt` (committet).

## 5. Funn ved å se på den ferdige skjermen (ekspertlesing — ikke brukerevidens)
**Rettet underveis:** (1) fullPage-skjermbilder ga hvite felt pga. `background-attachment: fixed` (bildemetode rettet, ikke produktet); (2) scenariovelgeren som 11 knapper la 600 px scaffolding før resultatene → `select`; (3) hendelsesloggen ble lang → rullbar `region` med ett proveniensmerke i overskriften; (4) **konstruerte mellomtilstander uten funn leste som et ferdig resultat** («Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte» mens søket pågår) → DOM-laget setter «Så langt:» foran og testen krever det; (5) skjermleserens tidsmelding for konstruerte scenarier presenterte simulert tid som målt → «(simulert tid)».

**Rettet i korrigeringsrunden (tekstmodell + presentasjonskontrakt, ikke DOM-skjuling):**
1. **Tall (S7).** Før: overskrift «3 pakker funnet, men ingen er bekreftet gjennomførbar ennå» mot skjermleserstatus «8 pakker funnet». Nå: overskrift «Ingen er bekreftet gjennomførbar»; brødtekst og skjermleserstatus har samme oversikt: «8 pakker vurdert: 0 bekreftet gjennomførbare, 3 mulige, men usikre, 3 kunne ikke vurderes ferdig, 2 går ikke.» (= gruppeoverskriftene, testet for alle scenarier).
2. **«ennå» og stoppstatus.** Før: «ennå» i overskriften for et stoppet søk; «Søket stoppet» under overskriften. Nå: «ennå» bare mens søket pågår; status («Søket stoppet av tidsgrensen» / «Søket er ferdig» / «Søket pågår») står som kicker rett over overskriften (P6).
3. **Kategorier.** Før: «Vi fant ingen lunsjsteder i nærheten» under «Usikkert». Nå: årsaksklassen avgjør — «Mangler opplysninger» (tomt), «Datakilde feilet» (feil), «Usikkert» (bare ukjent) (P7). Se `docs/c1-stoppunkt1.md` regel 10–12 og «Runde 6».

**Fortsatt åpent (ikke løst her):**
1. **Informasjonsmengde:** S1 sluttilstand er ca. 25 000 px høy (48 kort i fire grupper). Statusdelen og første kort er lesbare, men oversikt over *hva som finnes* krever mye rulling. Dette er nettopp et spørsmål for brukertest (stoppunkt 3), ikke noe prototypen kan avgjøre.
2. **Første gjennomførbare** kommer etter 15–89 s i avspillingen; første pakke (ofte «ikke vurdert ferdig») etter 4–15 s. Visningen gjør forskjellen tydelig — og viser at «første pakke» ikke er «første nyttige pakke».

## 6. Tester og verifisering
- **`tests/c1` (4 filer, 165 tester etter korrigeringsrunden):** `avspilling.test.js` (49; data, proveniens, avspiller, skjermleser), `dom.test.js` (37; jsdom: struktur, ro, språkregler mot DOM-tekst, proveniensmerker), utvidet `isolasjon.test.js` (13; HTML/CSS/fonter/data/låste filer/ingen kobling), samt stoppunkt 1-testene: `visningsmodell.test.js` (66) er **utvidet og delvis endret** i runde 6 (se over), `scenarier.js` er uendret.
- **Hele suiten (etter korrigeringsrunden, ed25554):** 5 552 grønne, 15 hoppet over, 1 feilet; den ene feilen er den kjente, datoavhengige `tests/opplevelseskort.test.js` (feiler også på uendret `main`).
- **Isolasjon:** `index.html` har bare relative lenker og ett modulskript; CSS har ingen `@import`/`src/`-referanser og `url()` bare til `./fonts/`; JS i prototypen bruker ikke DOM/nett/lagring/tidsur (kun `app.js` rører `document`/`window`/`setTimeout`); fontene følger med OFL-lisens og opphavsrett; de tre låste filene er byte-identiske.
- **Mutasjonstest, korrigeringsrunden (18 nye mutanter, alle drept):** kategori-mapping (to varianter), feil gruppetall i oversikten (to), «ennå» alltid, overskrift som teller delmengde, reserveforklaring ved siden av mangler/kildefeil, status alltid «ferdig», feil stoppnavn, skjermleserstatus uten oversikt, feil status/oversikt i mellomtilstand, DOM-boksetikett og -klasse for «Mangler», manglende «Datakilde feilet»-boks, manglende kicker. Reflow-kontrollen er i tillegg mutasjonstestet (se over).
- **Mutasjonstest (DOM- og proveniensregler fra første levering, 27 mutanter):** `aria-live` på listen; hoppet overskrift; statusmerke uten tekst; `progress`-element (to steder); prosent i tekst; oppdiktet tekst; gjenskapte noder (drepes av tidsavbrudd); «Så langt» fjernet; feil proveniensmerke (to steder); live-region assertiv; avviste-gruppe åpen som standard; `dekning` tilføyd opptakets mellomtilstand; feil gruppetelling; prosent i delvis tekst; simulert-merke fjernet; skjermleser-melding ved hvert steg; avspillingsklemme fjernet; hopp i avspilling; endret opptakstid i dataene; nettverksstubb fjernet; `kilde` byttet i dataene; `<script src="../../src/…">`; `@import` til appens CSS; `localStorage`; `url()` til `src/fonts`. **Alle drept**; tre overlevde først (`progress` i mellomsteg, avspillingsklemmen ved 10×, og «gjenskapte noder» som bare ble oppdaget ved tidsavbrudd) og ga skjerpede tester; «gjenskapte noder» er fortsatt et mutantfunn ved hang, ikke ved rask feilmelding.

## 7. Det som fortsatt er uprøvd
- **Forståelse og informasjonsmengde hos ekte brukere** (stoppunkt 3, uavklart) — H1–H6 er fortsatt hypoteser.
- **Ekte skjermleser** (VoiceOver/TalkBack/NVDA): bare tilgjengelighetstre og en logg over live-regionen i Chromium. Ingen vurdering av hvordan meldingene *høres*.
- **Andre nettlesere og enheter** (Safari/iOS, Firefox, ekte telefon); bare Chromium-emulering.
- **Live-data:** alt er innspilte opptak eller konstruerte strømmer.
- **Fullt søkeomfang underveis i opptakene** ble ikke registrert, så mellomtilstandene viser det ikke (sagt på skjermen).
- **Tidsaksen** er opptakets, ikke opplevd venting; pausene i avspillingen er tempo (klemt til 0,25–4 s), ikke måledata.
- **Interaksjonsdesign utover presentasjon:** ingen valg av pakke, ingen detaljside, ingen kart, ingen integrasjon med appens navigasjon eller Utforsk.
- **Fargevalg/utseende** er en frosset kopi av appens tokens fra 7853b3e; om det oppleves som «appen» er ikke vurdert av brukere.
- **Ytelse** med 48 kort er ikke målt utover at siden lastes og avspilles uten feil.
