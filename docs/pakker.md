# Opplevelsespakker — B0: kjeden, begrensningene og tracerresultatene

**Status:** B0 (tracer og dokumentasjon). Ingen UI, ingen endring i eksisterende funksjonalitet, ingenting i appen importerer noe herfra.
**Filer:** `scratchpad/tracerPakker.mjs` (kjernen + live-adaptere), `tests/tracerPakker.test.js` (mock-tester), `tests/fixtures/pakker/konstruerteKilder.js` (konstruerte kilder), `.github/workflows/pakker-live.yml` (live-kjøring i CI).
**Godkjent av produkteier 30.11.:** inngang via `NAV_UNDER_INNSTILLINGER` («utflukt») + lenke fra Utforsk; ukjent åpningstid gir USIKKER; oppholdstider som scenarioantakelser; oppdagelse leser Ett bytte-modulene uten å endre dem; maks gangtid som pakkeparameter («sist brukt»).

## 1. Spørsmålet B0 svarer på

Finnes det en pakke med **to opplevelser og lunsj**, med **kollektiv mellom stoppene** og **retur innen seneste hjemkomst**, fra et vanlig startpunkt, og hva sier vi ærlig når det ikke lar seg bevise? Ingen UI bygges før dette er vist med reelle data (live-kjøring i CI, §8).

## 2. Kjeden (én dag)

```
E1 kollektiv  start → stopp 1            (Entur; gangen fra startpunktet inngår i Entur-reisen)
G1 gå         stopp 1 → opplevelse A     (Valhalla, route.js)
O1 opphold    A                          (scenarioantakelse, §4)
G2 gå         A → lunsjsted
M  måltid     lunsjsted                  (60 min, scenarioantakelse; åpningstid kontrolleres ved ANKOMST)
G3 gå         lunsjsted → stopp 1
E2 kollektiv  stopp 1 → stopp 2          (Entur stopp→stopp; ventetid inngår i etappen)
G4 gå         stopp 2 → opplevelse B
O2 opphold    B
G5 gå         B → stopp 2
E3 kollektiv  stopp 2 → startpunktet     (retur; Entur, gangen hjem inngår)
```
Beregnes **framover i tid**: hver etappe begynner når forrige er ferdig. Feiler eller mangler et ledd, stopper kjeden der; etappene som ikke kunne beregnes **finnes ikke** (de gjettes aldri), og pakken blir USIKKER.

Gjenbrukt uten endring: `utforsk` + `ettByttePer` (steder med ett bytte), `hentOpplevelser`/`velgVisning`/`utenMat`/`opplevelseGrunnlag` (opplevelser), `fetchNearbyPlaces` + `parseOpeningHours` (lunsj), `fetchWalkRoute` + `measurePath` (gange), `tripGQL` + `enturFetch` (Entur, samme argumentliste som `reisesøkGql`), `canCatch` (rekker du avgangen), `SPEED_MPN` (gangtempo).

## 3. Fire klasser av «det gikk ikke», som aldri blandes

| klasse | betydning | koder (maskinlesbare) | påvirker status |
|---|---|---|---|
| **feil** | API-feil: nettverk, HTTP, GraphQL-feil, begge stedskilder nede | `API_FEIL_ENTUR`, `API_FEIL_STEDSSØK`, `API_FEIL_OPPLEVELSESKILDER`, `API_FEIL_ETT_BYTTE` | USIKKER |
| **tomt** | kilden svarte, men uten noe brukbart. **Ikke bevis på umulighet** | `TOMT_RESULTAT_ENTUR`, `TOMT_INGEN_AVGANG_ETTER_KLAR_TID`, `TOMT_INGEN_LUNSJSTEDER`, `TOMT_INGEN_ÅPNE_LUNSJSTEDER`, `TOMT_INGEN_RETNINGER`, `TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP` | USIKKER |
| **ukjent** | data vi ikke har; beholdes som ukjent | `ÅPNINGSTID_UKJENT_MÅLTID`, `ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID`, `ÅPNINGSTID_UKJENT_OPPLEVELSE`, `GANGRUTE_MANGLER`, `STOPP_ID_MANGLER`, `KJEDE_UFULLSTENDIG` | USIKKER |
| **brudd** | **bekreftet**: leddene er dokumentert og kjeden holder ikke | `BRUDD_KRONOLOGI_OVERLAPP`, `BRUDD_KRONOLOGI_NEGATIV`, `BRUDD_OPPHOLD_FOR_KORT`, `BRUDD_REKKER_IKKE_AVGANG`, `BRUDD_MAKS_GANGTID`, `BRUDD_ÅPNINGSTID`, `BRUDD_RETUR_FOR_SENT`, `BRUDD_FOR_SENT_FØR_RETUR` | IKKE GJENNOMFØRBAR |

Valhalla skiller ikke «ingen rute» fra «feil» (`fetchWalkRoute` returnerer `null` for begge), så manglende gangrute er **ukjent** (`GANGRUTE_MANGLER`), aldri brudd.

## 4. Oppholdstider er scenarioantakelser

Turrute/utsikt **60 min**, museum/kultur **90**, park **45**, annet **60**, måltid **60**. **Ikke målt, ikke bekreftet** (`ANTAKELSER.merking`). De følger hver pakke: hvert opphold bærer `detalj.opphold = { min, type, kilde: 'scenarioantakelse' }`, hver opplevelse på pakken bærer sitt opphold, og hele settet står i resultatet (`antakelser`) og i sammendraget. Valideringen krever at oppholdet varer minst så lenge det er planlagt.

Åpningstid: opplevelsene har **ingen** åpningstid i dataene. Innendørs opplevelser (museum, galleri, kulturhus, teater, kirke …) blir `ÅPNINGSTID_UKJENT_OPPLEVELSE`; utendørs (turrute, utsikt, park) har ingen krav (`ikke-krevd`). Lunsjsteder har `rawHours` fra OSM og kontrolleres **ved ankomst** i Europe/Oslo (`osloDate`, fordi `parseOpeningHours` leser lokale felt og maskinen kan stå i UTC): kjent åpent foran ukjent; stengt og «stenger før ferdig» kastes. `parseOpeningHours` (uendret) kjenner bare «;» mellom regler; live ga «Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00» som ukjent. Traceren skriver derfor bare om komma rett før en ny ukedagsvelger til «;» (`normaliserÅpning`); månedsområder («Jan-Apr …»), helligdager og «sunrise» forblir ukjent. Originaltekst og normalisert tekst står begge i resultatet.

## 5. Statusavledning (én funksjon: `valider`)

Rekkefølge: **KREVER NY KONTROLL** (søket eldre enn 10 min, eller første avgang er passert) → **IKKE GJENNOMFØRBAR** (minst ett brudd) → **USIKKER** (feil, tomt, ukjent eller ufullstendig kjede) → **GJENNOMFØRBAR** (alle ledd `ok`, kronologien holder, retur innenfor, ingen kjent åpningstid bryter).
Mapping på opsjonsmodellens `BEKREFTELSE`: `confirmed`→GJENNOMFØRBAR, `unknown`→USIKKER, `not_feasible`→IKKE GJENNOMFØRBAR, `not_checked`→KREVER NY KONTROLL. Valideringen er uavhengig av planleggeren: den kontrollerer etappene selv (kronologi, oppholdslengde, `canCatch` med buffer, maks gangtid, åpningstid, retur), så en pakke er ikke gjennomførbar fordi stedene hver for seg kan nås.

## 6. Retursøket er ikke uttømmende og ikke optimalisert

`tripGQL` støtter ikke `arriveBy`. Returen søkes derfor **framover**: søk fra klar tid + gangbuffer, velg tidligste *ankomst* blant avgangene som rekkes, og kontroller den **faktiske ankomsttiden** mot seneste hjemkomst (`BRUDD_RETUR_FOR_SENT`). Konsekvenser, skrevet inn i hvert resultat (`kontroll.retursøk = { arriveBy: false, uttømmende: false, optimalisert: false, merknad }`):

- Søket ser bare de få reisene Entur returnerer (`numTripPatterns`). Det kan finnes en senere avgang som også rekker, en raskere vei eller et annet bytte vi ikke så. «Retur for sent» gjelder de reisene søket fant, ikke alle mulige.
- `tripGQL` søker litt **bakover** i tid (lookback). Avganger som går før du rekker dem filtreres bort (`egnet` ≤ `mønstreFunnet`).
- «Første som rekker» er ikke «siste som rekker». B0 påstår ikke at returen er den beste, bare at den som er valgt er kontrollert mot rammen.

## 7. Datakontrakt (slik tracer-resultatet ser ut)

`Etappe { id, type: kollektiv|gå|opphold|måltid, fra, til, start, slutt, kilde: entur|valhalla|plan|places, status: ok|tom|feil|ukjent, sanntid, detalj, åpningstid? }`
`Pakke { id, retning, tittel, opplevelser[{navn, grunnlag, opphold, innendørs}], måltid{navn, åpning}, stopp{p1,p2}, etapper[], nøkkeltall{totalMin, reiseMin, gangMin, bytter, ventMin}, kontroll{status, ord, brudd[], feil[], tomt[], ukjent[], søkt, ufullstendig, retursøk} }`
Tittelen avledes av de faktisk valgte opplevelsenes grunnlag (`opplevelseGrunnlag`), aldri «beste» og aldri hardkodet.

## 8. Kjøring og rapportering (mock og live holdes adskilt)

- **Mock** (`--mock`, og alle tester): konstruerte kilder — ikke innspilt, ikke live. Beviser logikken. Skal aldri presenteres som reelle API-kjøringer.
- **Live** (`--live`): ekte Entur, Valhalla, Overpass (+ Geoapify når nøkkelen finnes), Wikidata, Kartverket og Miljødirektoratet. Sandkassen når ingen av dem, så live kjøres i CI: `.github/workflows/pakker-live.yml` (`workflow_dispatch`, `contents: read`, committer ingenting; resultatet ligger i jobbsammendraget og som artefakt). Under B0-gjennomgangen kjørte den også på PR-grenen (midlertidig `push`-trigger, nå fjernet): bare manuell start gjenstår.
- Lokalt: `TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --mock --start mortensrud --ut /tmp/pakker`.

Startpunkt: Mortensrud, Nesttun, Ranheim, Tretten (samme som de innspilte Entur-scenariene). Ramme: neste lørdag, 10:00–20:00, maks gange 15 min, gangbuffer 2 min, middels gangtempo.

## 9. Begrensninger

- Opplevelsesdata mangler åpningstid: pakker med innendørs opplevelse blir USIKKER (riktig, men uten imponerende utfall) til en kilde finnes.
- Ingen `arriveBy`: retur er «første som rekker», se §6.
- Oppholdstidene er antakelser, ikke målinger.
- Valhalla skiller ikke feil fra «ingen rute».
- Entur sine egne gangetapper inngår i kollektivreisene E1 og E3 (merket `kilde: entur`); gange mellom steder og stopp er Valhalla.
- Strategien er avgrenset: én retning, A og B ved ulike stopp, lunsj nær A. Ingen generell optimalisering, ingen personalisering, ingen lagring.
- Geoapify-nøkkelen finnes bare i CI/produksjon; uten den bruker lunsjsøket bare Overpass.

## 10. Resultater fra live-kjøringen (rapportert separat fra mock-testene)

Kjørt i GitHub Actions mot **ekte** Entur, Valhalla, Overpass/Geoapify (nøkkel til stede), Wikidata, Kartverket og Miljødirektoratet. Første kjøring: run `46527309962` (viste to feil i tracerens egen tolking og et krasj i sammendraget, alle rettet og testet). **Endelig kjøring: run `46528272126`** (30.11.2026 kl. 23:33 Oslo, søkt for lørdag 5.12. 10:00–20:00, 4 startpunkter × 3 pakker). Rådata: artefakt `pakker-resultat`, innspilt kopi `tests/fixtures/pakker/live-2026-11-30.json.gz`, lesbart sammendrag `docs/pakker-live-resultat.md`.

| mål | utfall |
|---|---|
| Pakker forsøkt | 12 (Mortensrud 3, Nesttun 3, Ranheim 3, Tretten 3) |
| **GJENNOMFØRBAR** | **0** |
| USIKKER | 10 |
| IKKE GJENNOMFØRBAR | 2 |
| KREVER NY KONTROLL | 0 |
| Etapper totalt | 87: **79 ok, 8 tom, 0 feil, 0 ukjent** |
| Komplette kjeder (alle 11 etapper dokumentert) | 3: Mortensrud sørøst, Nesttun nordvest ×2 (376–391 min totalt) |

Årsakskoder på tvers av pakkene: `TOMT_INGEN_LUNSJSTEDER` 5 · `ÅPNINGSTID_UKJENT_MÅLTID` 2 · `ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID` 1 · `TOMT_RESULTAT_ENTUR` 2 · `TOMT_INGEN_AVGANG_ETTER_KLAR_TID` 1 · `BRUDD_MAKS_GANGTID` 2 (én pakke) · `BRUDD_FOR_SENT_FØR_RETUR` 1 · `API_FEIL_*` **0**.

**Hva det betyr (ærlig):**
1. **Kjeden finnes og lar seg bygge med ekte data.** Tre av tolv forsøk ga en komplett dag med alle elleve etapper dokumentert av ekte Entur-reiser og ekte Valhalla-gangruter (f.eks. Mortensrud → Tømmerbråten → turrute → Larsbraaten (lunsj) → Furuberget → Østmarka → hjem, 391 min, 2 bytter, 81 min samlet venting).
2. **Ingen pakke er GJENNOMFØRBAR, og det er riktig.** De tre komplette stoppes bare av lunsjens åpningstid: to steder uten åpningstid i dataene, ett med månedsområde («Jan-Apr Sa-Su …») som parseren ikke tolker. Alle andre ledd var dokumentert.
3. **Fem av tolv har ingen lunsjsted innen 600 m fra opplevelse A** (A ligger ofte i utmark). Det er tomt, ikke feil og ikke bevis på at lunsj ikke finnes: B1 bør søke rundt stoppene og med større radius.
4. **Retur kan være tom uten å være umulig:** Tretten (ingen avgang etter 19:20) og Ranheim (ingenting fra Otta kl. 04:12) ga `tom`, behandlet som USIKKER. B1 bør utvide søkevinduet for å kunne bevise «ingen retur i dag» som brudd.
5. **Bevist brudd:** Nesttun nord (17 min gange > maks 15) og Ranheim sør (utreisen ender 03:00, 1068 min; returen kan ikke begynne før seneste hjemkomst).
6. **Realismegrenser mangler i B0 (tallene viser det):** «Ranheim sør» gikk til Oslo, «Tretten sør» ventet 119 min på E2. Ett bytte-retningene er nasjonale; B1 trenger tak på utreisetid, ventetid og total varighet.
7. **Alle Entur-tider er rutetid** (`sanntid: false`): søket er fem dager fram.
8. **API-feil-grenen er ikke observert live** (0 av 87 etapper feilet). Den er bare dekket av mock-testene, og sies slik her.
9. **Gjenstår å bekrefte:** hvor mange av pakkene som faktisk er turer en bruker vil ta (B0 vurderer gjennomførbarhet, ikke kvalitet), og hvordan resultatene ser ut en vanlig lørdag med sanntid.

Innspilt live-resultat brukes i tester (`tests/tracerPakker.test.js`): valideringen kjørt på nytt mot de innspilte ekte etappene gir samme status og samme årsakskoder som CI-kjøringen.

## 11. Anbefalt neste steg (B1, etter din godkjenning)
Rene moduler (`tidsplan`, `validering`, `sammensetning`) flyttet fra tracer til `src/pakker/*` med de samme testene, pluss: tak på utreisetid/ventetid/varighet, lunsjsøk rundt stoppene, utvidet retursøk for å bevise «ingen retur», og en åpningstidstolker som håndterer månedsområder (eller ukjent-som-nå). Ingen UI før B1 er sett.
