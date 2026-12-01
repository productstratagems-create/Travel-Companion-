# C1 stoppunkt 2 — isolert, klikkbar prototype: evidensrapport

**Status:** levert for vurdering. Ingen PR, ingen merge, stoppunkt 3 er ikke startet. Dette er en **presentasjonsprototype**: den viser hvordan pakkemodellen kan se ut i appens visuelle språk. Den er **ikke** brukervalidert, og noen av vurderingene under er min egen gjennomlesing (ekspertlesing), ikke brukerevidens.

## 1. Hva er levert
- **Prototypen** `prototype/pakker/index.html` (selvstendig side, ikke lenket fra appen). Åpnes via en statisk server fra repo-roten: `python3 -m http.server 8765 --bind 127.0.0.1` → `http://127.0.0.1:8765/prototype/pakker/index.html` (URL-parametre: `?scenario=S1&hastighet=steg&steg=10&tema=lys&palett=blågrå&kompakt=1&apne=avviste`).
- **Skjerm:** header i Utforsk-språk · scenariovelger (select) · avspilling (Spill/Pause, Neste hendelse, Til start, hastighet: steg for steg · 1× · 10× · 50×) · **Søket** (statuslinje for skjermleser, tilstand, «Hva er undersøkt», hendelseslogg med opptakets tidsstempler) · fire pakkegrupper (bekreftet · mulige, men usikre · kunne ikke vurderes ferdig · går ikke) · pakkekort med «Se hele dagen» · forklaring av proveniensmerkene.
- **Ingen spinner, ingen prosent, ingen fremdriftsstolpe.** «Søket pågår» er tekst; tellerne endres bare når en registrert hendelse inntreffer.
- **Frosset designkopi** (`design.frozen.css`, `DESIGN-KILDE.md`, `fonts/` med SIL OFL 1.1-lisens og opphavsrettsmerknader). Ingen lenke til eller synkronisering med appens CSS.
- **De tre låste stoppunkt 1-filene er byte-identiske** med utgangspunktet (sha256-test).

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

## 3. Skjermbilder (kuratert utvalg, 27 PNG i `docs/c1-skjermbilder/`)
Tatt med Playwright/chromium (deviceScaleFactor 1,5, palett-redusert til 64 farger for størrelsen — 3.5 MB totalt). Bilder øverst på siden (maks 1 700 px; «kompakt»-bildene viser bare første kort pr. gruppe, uten velger/logg, som skjermbildehjelp). Regenerer: `node scratchpad/c1-skjermbilder.mjs --kuratert` (eller `--alle`).
| fil | scenario | punkt | bredde | tema | hva bildet dokumenterer |
|---|---|---|---|---|---|
| `01-s1-forste-pakke-390-mork.png` | S1 | steg 1 | 390 | mørk | Første pakke (S1, 15,1 s): ikke vurdert ferdig; ingen gjennomførbare; «Søket pågår» er merket beregnet. |
| `02-s1-mellomtilstand-390-mork.png` | S1 | steg 5 | 390 | mørk | Mellomtilstand mens søket pågår (S1): «5 pakker funnet så langt», hendelseslogg med opptakets tidsstempler. |
| `03-s1-forste-gjennomforbare-390-mork.png` | S1 | steg 10 | 390 | mørk | Første gjennomførbare pakke (S1, 63,7 s): bekreftet-gruppen får sitt første kort. |
| `04-s1-mellomtilstand-414-mork.png` | S1 | steg 30 | 414 | mørk | Sent i søket (S1): flere pakker i flere grupper; fortsatt «så langt». |
| `05-s1-ferdig-390-mork.png` | S1 | steg 49 | 390 | mørk | Ferdig søk (S1): sluttresultat fra opptaket med omfangsteksten (stoppesteder, kombinasjoner, hva som ikke er undersøkt). |
| `06-s1-ferdig-390-lys.png` | S1 | steg 49 | 390 | lys | Samme som 05 i lys visning. |
| `07-s1-fire-grupper-390-mork.png` | S1 | steg 49 | 390 | mørk · kompakt | ALLE FIRE pakkekategoriene (S1; første kort i hver): bekreftet, usikre, kunne ikke vurderes ferdig, går ikke. |
| `08-s1-fire-grupper-390-lys.png` | S1 | steg 49 | 390 | lys · kompakt | Alle fire kategorier i lys visning. |
| `09-s2-forste-gjennomforbare-390-lys.png` | S2 | steg 4 | 390 | lys | Første gjennomførbare tidlig (S2, 4. pakke). |
| `10-s2-ferdig-375-mork.png` | S2 | steg 49 | 375 | mørk | Ferdig søk (S2) ved 375 px. |
| `11-s3-forste-pakke-375-lys.png` | S3 | steg 1 | 375 | lys | Første pakke (S3): ingen gjennomførbare ennå — og de kommer ikke på lenge. |
| `12-s3-mellomtilstand-375-mork.png` | S3 | steg 20 | 375 | mørk | S3 etter 20 pakker: fortsatt ingen bekreftet gjennomførbar (første kommer ved 88,6 s). «Så langt» er ikke et sluttresultat. |
| `13-s3-forste-gjennomforbare-414-mork.png` | S3 | steg 37 | 414 | mørk | Første gjennomførbare pakke sent (S3, pakke 37, 88,6 s). |
| `14-s3-ferdig-390-lys.png` | S3 | steg 49 | 390 | lys | Ferdig søk (S3) i lys visning. |
| `15-s7-mellomtilstand-390-mork.png` | S7 | steg 6 | 390 | mørk | S7 (45 s-opptak): mellomtilstand uten gjennomførbare. |
| `16-s7-stoppet-375-mork.png` | S7 | ferdig/stoppet | 375 | mørk | Søk STOPPET ufullstendig av tidsgrensen (S7): stoppårsak i klartekst, «ingen gjennomførbare i det vi undersøkte», ikke «ingen muligheter». |
| `17-s7-stoppet-414-lys.png` | S7 | ferdig/stoppet | 414 | lys | S7 stoppet, lys visning, 414 px. |
| `18-s4-usikre-390-lys.png` | S4 | steg 1 | 390 | lys · kompakt | S4 (sluttresultat): bare usikre; de som ikke kunne vurderes ferdig står i egen gruppe; avviste adskilt. |
| `19-s5-mangler-data-375-mork.png` | S5 | steg 1 | 375 | mørk | S5: manglende datagrunnlag — aldri presentert som umulighet. |
| `20-s6-api-feil-390-mork.png` | S6 | ferdig/stoppet | 390 | mørk | S6 (KONSTRUERT): API-feil, egen tekst og egen tilstand. |
| `21-s10-uttomt-390-lys.png` | S10 | ferdig/stoppet | 390 | lys | S10 (KONSTRUERT): uttømt dekning; avviste pakker med hvorfor og notat om resten av dagen. |
| `22-s11-ufullstendig-414-lys.png` | S11 | ferdig/stoppet | 414 | lys | S11 (KONSTRUERT): ingen funnet i det som ble undersøkt, men søket er ufullstendig. |
| `23-s8-ressursbrudd-390-mork.png` | S8 | ferdig/stoppet | 390 | mørk | S8 (KONSTRUERT): ressursbrudd meldt som merknad i omfanget. |
| `24-s9-helligdag-375-lys.png` | S9 | steg 1 | 375 | lys · kompakt | S9: lunsjens åpningstid har en helligdagsregel (usikkerhet + «Ikke beregnet» sammen). |
| `25-s1-forste-gjennomforbare-390-blagra-mork.png` | S1 | steg 10 | 390 | mørk / blågrå | Blågrå palett (mørk): første gjennomførbare. |
| `26-s1-ferdig-390-blagra-lys.png` | S1 | steg 49 | 390 | lys / blågrå · kompakt | Blågrå palett (lys): alle fire kategorier. |
| `27-s1-zoom200-375-mork.png` | S1 | steg 10 | 375 | mørk · 200 % zoom | 200 % zoom ved 375 px: ingenting klippes horisontalt. |

**Dekning av kravene:** første pakke (01, 11) og første gjennomførbare (03, 09, 13) · mellomtilstand mens søket pågår (02, 04, 12, 15) · ferdig søk (05, 06, 10, 14) og stoppet ufullstendig (16, 17, 22) · alle fire pakkekategorier (07, 08, 26; 18, 21) · lys og mørk (05/06 og 07/08 er samme motiv i begge temaer; resten fordeler lys/mørk) · 375 / 390 / 414 px (hver flere ganger) · blågrå (25, 26) · 200 % zoom (27).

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

- **200 % zoom ved 375 px:** ingen horisontal klipping (rettet: `overflow-wrap:anywhere`).
- **Tilgjengelighetstre:** uttrukket for S4 (92 overskrifter, 21 `article`, 1 `status`, 1 `combobox`, 12 knapper, 7 `region`) — `scratchpad/data/c1-a11y-tre-S4.txt` (ikke committet).

## 5. Funn ved å se på den ferdige skjermen (ekspertlesing — ikke brukerevidens)
**Rettet underveis:** (1) fullPage-skjermbilder ga hvite felt pga. `background-attachment: fixed` (bildemetode rettet, ikke produktet); (2) scenariovelgeren som 11 knapper la 600 px scaffolding før resultatene → `select`; (3) hendelsesloggen ble lang → rullbar `region` med ett proveniensmerke i overskriften; (4) **konstruerte mellomtilstander uten funn leste som et ferdig resultat** («Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte» mens søket pågår) → DOM-laget setter «Så langt:» foran og testen krever det; (5) skjermleserens tidsmelding for konstruerte scenarier presenterte simulert tid som målt → «(simulert tid)».

**Ikke løst — til vurdering (ligger i de låste tekstfilene fra stoppunkt 1, derfor ikke endret her):**
1. **Overskriften teller én gruppe, skjermleserstatusen alle.** S7 (stoppet): overskrift «3 pakker funnet, men ingen er bekreftet gjennomførbar ennå»; skjermleserstatusen sier «8 pakker funnet». Begge er riktige (3 usikre + 3 ikke vurdert ferdig + 2 avviste), men kan forvirre. Dessuten sier «ennå» noe om framtiden i et søk som har *stoppet*.
2. **«Søket stoppet» står under overskriften**, ikke i den. En leser som bare leser overskriften får ikke vite at søket er avbrutt.
3. **Tom lunsj vises som «Usikkert».** I «Kunne ikke vurderes ferdig»-kort står «Vi fant ingen lunsjsteder i nærheten. Du må ordne lunsj selv…» under boksen «Usikkert» (tekstmodellens mapping av `TOMT_*`-koder). Det er en manglende opplysning, ikke en usikkerhet — samme type kategorifeil som ble rettet for reserveforklaringen.
4. **Informasjonsmengde:** S1 sluttilstand er ca. 25 000 px høy (48 kort i fire grupper). Statusdelen og første kort er lesbare, men oversikt over *hva som finnes* krever mye rulling. Dette er nettopp et spørsmål for brukertest (stoppunkt 3), ikke noe prototypen kan avgjøre.
5. **Første gjennomførbare** kommer etter 15–89 s i avspillingen; første pakke (ofte «ikke vurdert ferdig») etter 4–15 s. Visningen gjør forskjellen tydelig — og viser at «første pakke» ikke er «første nyttige pakke».

## 6. Tester og verifisering
- **`tests/c1` (4 filer, 147 tester):** `avspilling.test.js` (44; data, proveniens, avspiller, skjermleser), `dom.test.js` (33; jsdom: struktur, ro, språkregler mot DOM-tekst, proveniensmerker), utvidet `isolasjon.test.js` (13; HTML/CSS/fonter/data/låste filer/ingen kobling), samt stoppunkt 1-testene uendret.
- **Hele suiten:** 5 534 grønne; den ene feilen er den kjente `tests/opplevelseskort.test.js` (feiler også på uendret `main`).
- **Isolasjon:** `index.html` har bare relative lenker og ett modulskript; CSS har ingen `@import`/`src/`-referanser og `url()` bare til `./fonts/`; JS i prototypen bruker ikke DOM/nett/lagring/tidsur (kun `app.js` rører `document`/`window`/`setTimeout`); fontene følger med OFL-lisens og opphavsrett; de tre låste filene er byte-identiske.
- **Mutasjonstest (DOM- og proveniensregler, 27 mutanter):** `aria-live` på listen; hoppet overskrift; statusmerke uten tekst; `progress`-element (to steder); prosent i tekst; oppdiktet tekst; gjenskapte noder (drepes av tidsavbrudd); «Så langt» fjernet; feil proveniensmerke (to steder); live-region assertiv; avviste-gruppe åpen som standard; `dekning` tilføyd opptakets mellomtilstand; feil gruppetelling; prosent i delvis tekst; simulert-merke fjernet; skjermleser-melding ved hvert steg; avspillingsklemme fjernet; hopp i avspilling; endret opptakstid i dataene; nettverksstubb fjernet; `kilde` byttet i dataene; `<script src="../../src/…">`; `@import` til appens CSS; `localStorage`; `url()` til `src/fonts`. **Alle drept**; tre overlevde først (`progress` i mellomsteg, avspillingsklemmen ved 10×, og «gjenskapte noder» som bare ble oppdaget ved tidsavbrudd) og ga skjerpede tester; «gjenskapte noder» er fortsatt et mutantfunn ved hang, ikke ved rask feilmelding.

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
