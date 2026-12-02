# Opplevelsespakker — B0 (kjeden, begrensningene, tracerresultatene) og B1 (realismegrenser, lunsjområder, retursøk, åpningstid)

**Status:** B0 (tracer og dokumentasjon) — *senere utvidet:* B1–B4 (isolerte moduler), C1 (tekstmodell, prototype) og **UI-integrasjonen «Utflukt»** (`docs/c1-ui-integrasjon.md`): `src/views/pakker.js` og `pakkerDom.js` er nå de eneste filene utenfor `src/pakker/` som importerer pakkemodulene. Teksten under er B0-statusen den gang.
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

Valhalla skiller ikke «ingen rute» fra «feil» (`fetchWalkRoute` returnerer `null` for begge), så manglende gangrute er **ukjent** (`GANGRUTE_MANGLER`), aldri brudd. **Oppdatert (gangtrappen, `src/api/gangtrapp.js`):** Utflukt skiller nå årsakene (`RATE`, `INGEN_STI`, `TIDSAVBRUDD`, `NETT`, `ANNET`) og følger en trapp Valhalla → gjentak → snap-radius → Entur; manglende gangrute er fortsatt **ukjent**, aldri brudd, men årsaken står på etappen (`årsak.gangÅrsak`).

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

## 11. B1 — fra tracer til rene moduler under `src/pakker/*`

B1 flytter og utvider tracerlogikken til isolerte moduler (ingenting i appen importerer dem; de importerer bare hverandre og de eksisterende rene modulene `reiseberegning.js` (`canCatch`), `walkSpeed.js`, `haversine.js`, `opplevelser.js` og `opplevelserScore.js`). Nettverk kommer **bare** inn gjennom injiserte `kilder` (live-adapterne ligger i `scratchpad/tracerPakker.mjs` og bruker eksisterende `tripGQL`/`enturFetch`, `fetchWalkRoute`, `fetchNearbyPlaces`, `utforsk`/`ettByttePer`, `hentOpplevelser`). Ingen eksisterende fil er endret.

| modul | ansvar |
|---|---|
| `konstanter.js` | antakelser, standardgrenser med begrunnelse, returbegrensningen, kjedevariantene |
| `scenario.js` | `lagScenario`: frosset, validert scenario (grenser, lunsjområder, retursøk) med proveniens |
| `grenser.js` | realismegrenser: `vurderGrenser` |
| `apning.js` | åpningstidstolker for pakker (isolert utvidelse; `parseOpeningHours` er uendret) |
| `lunsj.js` | sammenslåing og deduplisering av lunsjkandidater fra flere søkeområder |
| `retur.js` | returalternativer fra flere søkevinduer, med proveniens |
| `planlegg.js` | planlegging framover (kjedevariant V1/V3, gangruter, lunsjkontroll, tidlig avbrudd) |
| `valider.js` | validering og statusavledning (én funksjon) |
| `sammensetning.js`, `pakke.js`, `opphold.js`, `monster.js`, `tid.js` | A/B-valg, orkestrering, opphold, Entur-mønstre, Europe/Oslo |

### 11.1 Realismegrenser (konfigurerbare per scenario, håndhevet i valideringen)
Standardverdier valgt fra B0-kjøringen (run `46528272126`, 12 pakker). Observert — **brukbare kjeder:** utreise 53–74 min, ventetid 4–52 min per etappe, total 376–402 min; **urealistiske:** utreise 116 og 500, ventetid 77 og 119, total 501 og 1068.

| grense | standard | begrunnelse | bruddkode |
|---|---|---|---|
| `maksUtreiseMin` (E1: hjemmefra → stopp 1) | **90** | margin over 74 (brukbar), avviser 116 | `BRUDD_UTREISE_FOR_LANG` |
| `maksVentMin` (per kollektivetappe, inkl. retur) | **60** | margin over 52 (brukbar), avviser 77 | `BRUDD_VENTETID_FOR_LANG` |
| `maksTotalMin` (første start → siste slutt) | **480** (8 t) | margin over 402 (brukbar), avviser 501 | `BRUDD_TOTALVARIGHET_FOR_LANG` |

Standardene er **valgt, ikke målt**; de overstyres per scenario (`lagScenario({ grenser: { maksUtreiseMin: 120 } })`) og overstyringen står i `scenario.provenanse.overstyrt`. På grensen er innenfor, én minutt over er brudd (testet 89/90/91, 59/60/61, 479/480/481). Hver grense får et av tre utfall i `kontroll.grenser`: **overskredet** (bekreftet → bruddkode), **innenfor**, eller **ikke_vurdert** (informasjonen mangler: etappen er feil/tom/ikke beregnet — API-feil og tomt står på etappen, ikke som grensebrudd). En delvis kjede kan likevel bevise overskridelse (det som er beregnet er alt for langt). Planleggingen avbrytes ved bekreftet overskridelse for å spare kall (`avbrutt`), men bruddet avgjøres av valideringen.

### 11.2 Lunsjsøk fra flere områder
B0 søkte bare innen 600 m fra opplevelse A, og fant ingenting i 5 av 12 tilfeller (utmark). B1 søker i scenarioets `lunsj.områder`: **rundt A** (`opplevelse`), **rundt stopp 1** (`holdeplass1`) og **rundt stopp 2** (`holdeplass2`, tilgjengelig etter reisen dit), radius 600 m hver, alle via `fetchNearbyPlaces` (ingen nye kilder). Kandidatene slås sammen: samme OSM-id, eller samme normaliserte navn innen 60 m, er **ett** sted (dupliserte funn telles); kildeidentitet (`osmId` per område) og åpningstid (`rawHours`) beholdes fra den kilden som har dem. Rapport per område: `{ id, type, status, funnet, nye, duplikater }`.

**Luftlinje er ikke gangtilgang.** Den bestemmer bare rekkefølgen kandidatene kontrolleres i (og dermed hvor mange gangrutekall som brukes, `lunsj.maksKontroll`, standard 6). Om stedet er gangbart avgjøres av **faktiske Valhalla-ruter** med scenarioets maks gangtid, og lunsjen må passe i den kronologiske kjeden: åpningstid gjennom hele måltidet ved forventet ankomst, og gangetappene dit og videre. To kjedevarianter: **V1** (lunsj funnet rundt A/stopp 1: A → lunsj → stopp 1 → reise → B) og **V3** (lunsj funnet rundt stopp 2: A → stopp 1 → reise → lunsj → B, «reise til lunsjsted»). Hvert forsøk logges med variant, gangminutter og utfall/grunn: `STENGT_VED_ANKOMST`, `STENGER_FØR_MÅLTID_FERDIG`, `GANG_FOR_LANG`, `GANGRUTE_MANGLER`, `MAKS_KONTROLL_NÅDD`. Ingen passende lunsj: `TOMT_INGEN_LUNSJSTEDER` / `TOMT_INGEN_LUNSJ_SOM_PASSER` (tomt), `GANGRUTE_MANGLER_LUNSJ` (ukjent) eller `API_FEIL_STEDSSØK` (feil) — aldri brudd.

### 11.3 Retursøk
`tripGQL` støtter fortsatt ikke `arriveBy`. Returen søkes nå i **flere søkevinduer** (klar tid + buffer + 0/45/90/180 min, 5 reiser per søk), alle unike alternativer vurderes (avgangen må rekkes; faktisk ankomst ≤ seneste hjemkomst), og tidligste ankomst blant dem som holder velges — så første returnerte alternativ velges ikke automatisk. Proveniens i `retur`: hva som ble **forespurt** (hvert søk: tidspunkt, status, antall), hva som ble **vurdert** (alle unike alternativer med utfall og grunn: `VALGT_TIDLIGSTE_ANKOMST_INNEN_RAMME`, `IKKE_VALGT_SENERE_ANKOMST_ENN_VALGT`, `FORKASTET_ANKOMMER_ETTER_SENESTE`, `FORKASTET_REKKER_IKKE_AVGANGEN`) og hva som ble **valgt**, med `førsteReturnerteErValgt`. Er alle rekkbare for sent, velges den tidligste og valideringen gir `BRUDD_RETUR_FOR_SENT`. Feiler noen søk og ingenting holder, er svaret **feil** (kan ikke konkludere «for sent» uten alle søkene), ikke brudd. **Ikke uttømmende og ikke optimalisert** (`arriveBy: false, uttømmende: false, optimalisert: false` i hvert resultat): bare reisene fire små søk fikk.

### 11.4 Åpningstidstolker (`src/pakker/apning.js`)
Isolert utvidelse; `parseOpeningHours()` er uendret og brukes ikke. Støtter en avgrenset delmengde av OSM `opening_hours`: `24/7`, månedsområder (`Jan-Apr`, `Nov-Mar`, `Jun,Aug`), ukedager (`Mo-Fr`, `Sa,Su`, `Fr-Mo`), flere tidsintervaller (`08:00-12:00,13:00-18:00`), tid over midnatt (`18:00-02:00`), `off`, regler med `;` og regelgrupper med komma (`Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00` normaliseres til `;`). **Senere regel overstyrer tidligere** (OSM); en dag ingen regel treffer er stengt — men bare når hele uttrykket er forstått. **Ukjent format blir aldri bekreftet åpent:** `PH`/`SH`, `sunrise`/`sunset`, ukenummer, datoer (`Dec 24`), `+` (åpen slutt), `open` uten tid, kommentarer og alt annet gir `ukjent` med `årsak: FORMAT` og `ukjentUttrykk`; manglende tekst gir `årsak: MANGLER`. Ett ukjent uttrykk gjør hele strengen ukjent. Vurderingen gjelder **hele måltidet** (ankomst → ankomst + 60 min): `åpen`, `stengt` eller `stenger-for-tidlig`. Original (`rå`) og normalisert tekst (`normalisert`) står i resultatet, sammen med vurdert tidsrom. Nye ting i B1 mot B0: månedsområder gir nå **stengt/åpen** (i B0 ukjent), og «Jan-Apr Sa-Su» i desember er derfor stengt, ikke ukjent.

### 11.5 Statuskoder (nye i B1)
brudd: `BRUDD_UTREISE_FOR_LANG`, `BRUDD_VENTETID_FOR_LANG`, `BRUDD_TOTALVARIGHET_FOR_LANG` · tomt: `TOMT_INGEN_LUNSJ_SOM_PASSER` · ukjent: `GANGRUTE_MANGLER_LUNSJ` · feil: `API_FEIL_STEDSSØK` (også som etappefeil for lunsj når et område feilet og ingenting passet). Eksisterende koder er uendret; ingen koder er slått sammen.

## 12. Resultater fra B1-kjøringen og sammenligning med B0 (rapportert separat fra mock-testene)

Kjørt i GitHub Actions mot **ekte** Entur, Valhalla, Overpass/Geoapify (nøkkel til stede), Wikidata, Kartverket og Miljødirektoratet: **run `46533594871`** (1.12.2026 kl. 00:07 Oslo, samme ramme som B0: lørdag 5.12. 10:00–20:00, samme 4 startpunkter × 3 pakker, standard realismegrenser). Rådata: artefakt `pakker-resultat`, innspilt kopi `tests/fixtures/pakker/live-b1-2026-11-30.json.gz`, lesbart sammendrag `docs/pakker-live-b1-resultat.md`. B0-opptaket ligger urørt ved siden av.

| | B0 (run 46528272126) | **B1 (run 46533594871)** |
|---|---|---|
| **GJENNOMFØRBAR** | 0 | **2** |
| USIKKER | 10 | 7 |
| IKKE GJENNOMFØRBAR | 2 | 3 |
| Komplette kjeder (alle 11 etapper) | 3 | **5** (2 gjennomførbare, 2 usikre på åpningstid, 1 gangbrudd) |
| Pakker uten lunsj (M mangler) | 5 | 4 (`TOMT_INGEN_LUNSJSTEDER` 2, `TOMT_INGEN_LUNSJ_SOM_PASSER` 2) |
| Etapper totalt | 87 (79 ok, 8 tom, 0 feil) | 74 (69 ok, 5 tom, 0 feil) — færre fordi planleggingen avbrytes ved bekreftet overskridelse |
| Urealistiske pakker | gikk hele veien (Ranheim sør 1068 min, Tretten sør 501) | **avbrutt etter E1**: `BRUDD_UTREISE_FOR_LANG` (500 og 116 min), planleggingen brukte ingen videre kall |
| Retursøk | 1 søk | 4 søk × 5 reiser, 19–20 unike alternativer per pakke |
| API-feil | 0 | 0 (grenen er fortsatt bare mock-testet) |

**De to gjennomførbare pakkene** (alle 11 etapper `ok`, kronologien holder, retur innenfor, lunsjen åpen gjennom hele måltidet): **Nesttun nordvest** (utfartsområde · lunsj · utfartsområde, 376 min, lunsj «Sushi NamNam» funnet **ved stopp 2**, variant V3) og **Ranheim nordvest** (utfartsområde · lunsj · nasjonal turrute, 288 min, lunsj «Sponhuset» funnet ved stopp 2, V3). Begge ble umulige i B0 fordi søket bare gikk rundt opplevelsen. Alle Entur-tider er rutetid (`sanntid: false`, søket er fem dager fram).

**Lunsjsøk per område** (summert over de 12 pakkene): rundt opplevelsen A 42 funnet / 42 nye / 0 duplikater (5 pakker uten treff); rundt stopp 1: 51 funnet / 18 nye / **33 duplikater** (overlapper med A; slått sammen); rundt stopp 2: 45 funnet / 45 nye (5 uten treff). I **3 av 12** pakker ga A ingenting mens et stopp ga kandidater — det var disse B0 stoppet på. Kontrollerte kandidater: 0–6 per pakke (grensen er 6). Forkastet mot faktiske ruter og åpningstid: 10 `STENGT_VED_ANKOMST` (derav «Larsbraaten», sesongåpent «Jan-Apr», nå riktig stengt i desember i stedet for «ukjent»); ingen `GANGRUTE_MANGLER` eller `GANG_FOR_LANG` i denne kjøringen. **10 kandidater ble ikke kontrollert** fordi kontrollgrensen (6) var nådd (`MAKS_KONTROLL_NÅDD`, i én Mortensrud-pakke som hadde seks stengte og ti ukontrollerte); akseptert: 3 åpne og 5 med ukjent åpningstid (de to valgt uten kjent åpen kandidat ga USIKKER).

**Retur:** i de 5 komplette pakkene ble første returnerte alternativ valgt i 3 og et annet i 2 (Nesttun V3: 15:36→16:21 valgt fra et annet søk enn første; Nesttun nord: 16:51→17:10). Alle valgte alternativer ankom innen rammen; ingen pakke fikk `BRUDD_RETUR_FOR_SENT`. «Ikke uttømmende» gjelder fortsatt: 19–20 alternativer fra fire små søk er ikke alle mulige returer.

**Åpningstid:** to lunsjsteder forble ukjente — «Prego» har ingen åpningstid i dataene (`MANGLER`) og «Lade pizza & grill» har `Mo-Th 14:00-22:00; Fr,Sa 14:00-23:00; PH,Su 13:00-22:00` (helligdag `PH` kan ikke tolkes: `FORMAT`, `ukjentUttrykk: "PH,Su 13:00-22:00"`). Begge ga USIKKER, som riktig.

### Nye og fortsatt uløste begrensninger
1. **Én kjøring, 12 pakker, ett tidspunkt** (en lørdag fem dager fram, rutetid): ikke statistikk. Standardgrensene (90/60/480) er valgt fra samme 12 pakkene og er ikke validert mot andre datoer.
2. **GJENNOMFØRBAR betyr ikke «verdt å gjøre».** Ingen vurdering av om pakken er en tur noen vil ta; to opplevelser er «utfartsområde» fra Miljødirektoratet, ikke kuraterte.
3. **Helligdager (`PH`/`SH`) og andre OSM-konstruksjoner er fortsatt ukjent** (avgrenset delmengde, §11.4); åpningstid for opplevelser mangler fortsatt i dataene (innendørs ⇒ USIKKER).
4. **Lunsjsøk kjøres før planleggingen**, så pakker som avbrytes etter E1 har allerede brukt tre stedssøk. Lat søk etter at grensene er passert ville spart kall (ikke gjort).
5. **Kjedevariantene er to** (V1: lunsj rundt A/stopp 1, V3: lunsj rundt stopp 2). Lunsj mellom stopp 2 og B uten at den ligger ved stopp 2, eller et ekstra bytte for lunsj, støttes ikke.
6. **4 pakker er fortsatt uten lunsj** (Tretten øst ×2: ingen steder i noen av de tre områdene — bygd; Mortensrud vest: seks kandidater stengt ved ankomst og ti ukontrollert fordi kontrollgrensen på 6 var nådd; Mortensrud sørøst: eneste kandidat var sesongstengt). Kontrollgrensen kan ha skjult en åpen kandidat i én pakke.
7. **Retursøket er fortsatt ikke uttømmende og ikke optimalisert** (ingen `arriveBy`); «siste avgang hjem» er ikke bevist, bare «et alternativ innenfor rammen er funnet».
8. **API-feil-grenen er ikke observert live** (0 feil), og Overpass/Geoapify-rate-limiting er ikke observert.
9. **Tracerne rapporterer Entur-tider som rutetid**; på selve reisedagen ville sanntid og KREVER NY KONTROLL (søk > 10 min gammelt) gjelde.
10. Uten relasjon til B1: `tests/opplevelseskort.test.js` feiler på uendret `main` etter midnatt Oslo-tid (datoavhengig test); ikke berørt.

## 13. Anbefalt neste steg
**B2 (fortsatt ingen UI):** (1) lat lunsjsøk etter at utreise- og totalgrensen er passert, og søkeradius/kandidatgrense som scenarioparametere vurdert mot de 4 pakkene uten lunsj; (2) kjør tracer på en vanlig hverdag og en lørdag med sanntid (to–tre datoer) for å se variansen i de to gjennomførbare pakkene og i standardgrensene før de fryses; (3) fastsette **resultatmodellen** (`Pakke`/`Etappe`/`kontroll` er allerede maskinlesbare) som kontrakt for skjermene, med eksplisitt tekstlig behandling av hver status (særlig USIKKER med årsakskode og KREVER NY KONTROLL); (4) beslutning om `PH`: behold ukjent eller støtt norske helligdager som egen, testet kalender. **C1 (UI) kan starte når B2 har bekreftet at de to gjennomførbare pakkene gjentar seg på andre datoer.**

## 14. Endelig status for mutasjonstest og kjent eksisterende feil (B1, dokumentert ved merge)

**Mutasjonstest (B1):** 34 mutanter i de nye kritiske reglene (åpningstid 8 · grenser 5 · retur 5 · lunsj 3 · planlegging 8 · validering 4 · scenario 2; hver mutant ødelegger én regel med vilje og krever at minst én test faller). Første kjøring: 33 fanget, **1 overlevde** (overskriving av åpningstid i `lunsj.js`). Testen ble skjerpet (`åpningstid overskrives aldri …` i `tests/pakker/lunsj.test.js`). **Endelig status ved merge (30.11.2026 kl. 23:23 UTC, hele settet kjørt på nytt): 34 av 34 fanget, 0 overlevde.**

**Kjent datoavhengig test på `main` (ikke B1):** `tests/opplevelseskort.test.js › et valgt kort gir søketid med dato, opplevelseskort og prikker …` feiler på uendret `origin/main` (`e1b050e`, B0-merge, uten B1-endringer; verifisert i en egen worktree 30.11.2026 kl. 23:23 UTC). Testen leser et hardkodet søketidspunkt (24.11.) mot dagens klokke; den var grønn i de hele suitene tidligere samme dag (siste grønne 22:46 UTC) og feilet fra ca. 23:00 UTC, så en tidsavhengighet er sannsynlig men årsaken er **ikke bekreftet** og ikke undersøkt videre. Den er ikke endret av B1 eller B2.

## 15. B2 — repeterbarhet, lat lunsjsøk og resultatmodellen (fortsatt ingen UI)

B2 svarer på ett spørsmål: **er B1-resultatene repeterbare, og hvilken form skal et resultat ha for at en senere skjerm kan bygges på det uten å gjette?** Ingen eksisterende appfil er endret, ingenting i `src` utenfor `src/pakker/*` importerer pakkene, ingen ny datakilde, ingen navigasjon. Live-kjøring: CI-run 46536840903 (4 datoer × 4 startpunkter × to moduser, 0 API-feil), lagret som `tests/fixtures/pakker/live-b2-2026-11-30.json.gz`; fullt resultat i `docs/pakker-live-b2-resultat.md`. Alt under er **rutetid**, ikke sanntid.

### 15.1 Repeterbarhet (samme fire startpunkter, samme scenario; ingen nye testområder)
Datoer: lørdag 5., onsdag 9. (hverdag), lørdag 12. og 19. desember 2026. Samme nøkkel = start · retning · stopp 1 · stopp 2.

| pakke | 5.12 lør | 9.12 ons | 12.12 lør | 19.12 lør | |
|---|---|---|---|---|---|
| **Nesttun nordvest** (V3, lunsj Sushi NamNam) | GJ | GJ | GJ | GJ | 4/4 |
| **Ranheim nordvest** (V3, lunsj Sponhuset) | GJ | finnes ikke | GJ | GJ | 3/3 av de datoene den ble bygget |
| Mortensrud (alle) | mangler datagrunnlag | brudd / mangler | mangler datagrunnlag | brudd / mangler | 0 av 4 |
| Tretten (alle) | mangler datagrunnlag / brudd | brudd | mangler datagrunnlag / brudd | brudd / mangler | 0 av 4 |

- **Nesttun nordvest og Ranheim nordvest gir fortsatt gjennomførbare pakker.** Nesttun også på hverdagen (to gjennomførbare der: V3 372 min og V1 369 min). Samme 376 min / 288 min på alle lørdager (rutetiden er den samme).
- **Ranheim nordvest ble ikke bygget på onsdag.** Der valgte stoppvalget andre stopp (utreise 117 og 91 min), og de brøt utreisegrensen. Dette er «ingen pakke funnet for disse stoppene», **ikke** «pakken er bevist umulig på hverdager». Hvorfor stoppvalget endret seg på onsdag er **ikke verifisert** (trolig ruteplanen).
- **Totalt (standardmodus, 48 pakker):** 8 gjennomførbare · 19 usikre · 21 ikke gjennomførbare · 0 krever ny kontroll. B1 hadde 2/7/3/0 på én dato.
- Åpningstid er det som flytter en pakke mellom GJ og USIKKER: Nesttun V1 (Prego, mangler åpningstid) og Ranheim V1 (Lade pizza & grill, PH-regel) er usikre på alle datoer, mens V3-pakkene med bekreftet åpningstid er gjennomførbare på alle.

### 15.2 Fire utfallsklasser per start og dato (`analyse.pakkeKlasse` / `startKlasse`, aldri slått sammen)
| klasse | betyr | eksempel i opptaket |
|---|---|---|
| `INGEN_PAKKE` | kilden svarte, og det fantes ingen kandidat å bygge | ikke observert |
| `PAKKE_USIKKER` | komplett kjede, men minst ett ledd er ukjent (åpningstid) | Nesttun V1 «Prego» |
| `GJENNOMFØRBAR` | komplett kjede, alle ledd bekreftet | Nesttun V3, Ranheim V3 |
| `MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL` | tomt/feilet svar, ufullstendig kjede | Mortensrud: tomt Entur-svar, ingen lunsj som passer |
| (`IKKE_GJENNOMFØRBAR`, `KREVER_NY_KONTROLL`) | bevist brudd / utløpt søk | Tretten sør (utreise 116 min) |

Mortensrud er **ikke** «ingen pakke» og **ikke** «brudd»: den mangler datagrunnlag (ingen lunsj som passer i stoppenes nærhet, tomt Entur-svar), og kan derfor ikke hverken bekreftes eller avvises.

### 15.3 Realismegrensene (90 / 60 / 480) — validert, ikke endret
Analysemodus kjører med grenser av og kontrollgrense 20; `sveipGrenser` vurderer så de samme 48 pakkene på nytt under alternative grenser (alle verdier finnes, så ingenting skjules av avbrudd). Tallene er i `docs/pakker-live-b2-resultat.md` §3.

| grense | funn | konsekvens |
|---|---|---|
| utreise 90 | 75–90 gir identiske tall; 60 ekskluderer Nesttun (utreise 72 min) og gir 3 GJ; 120 slipper inn én hverdagspakke (Ranheim vest, 91 min utreise) | 90 har margin mot Nesttuns 72 og stenger ute 91–117 min som er det eneste mellom |
| ventetid 60 | 30–90 identiske; først 120 slipper inn én (Tretten nord, 93 min ventetid) | **ikke bærende i dette utvalget**; beholdt, men en dato med lange mellomrom kan flytte den |
| total 480 | 420–600 identiske; 360 gir 3 GJ (Nesttun 376) | alle gjennomførbare er 288–376 min; grensen stenger ute 490–524 min |
| ingen grenser | +4 «gjennomførbare» (Ranheim/Tretten hverdag: utreise 91–117 min, total 490–524 min eller ventetid 93 min) | dette er hva grensene stenger ute |

**Standardene endres ikke.** Grunnlaget (B0-verdiene fra §11.1 + disse fire datoene) viser at de ikke avgjør noe i bevegelse mellom 75–90, 420–600 og 30–90; de endres først når en dato viser det motsatte.

### 15.4 Behovsstyrt lunsjsøk
`scenario.lunsj.søk` er `'behovsstyrt'` (standard) eller `'alltid'` (B1-oppførsel, for sammenligning). Behovsstyrt: lunsjsøket (`valg.lunsj`, en funksjon) kalles **først når kjeden har nådd lunsjen** — altså etter at utreise-, gange- og ventegrenser er passert og opplevelse A er rekt. Den kalles høyst én gang per pakke og registreres i `pakke.lunsj` (`søkt`, `stederKall`).
- Av 48 standardpakker søkte **34** lunsj; **14 sparte** all lunsjsøking (3 + 6 + 2 + 3 per dato), og ingen av dem har en M-etappe. Test: pakker uten lunsjsøk har `stederKall === 0`.
- Ytterligere avbrudd: `sjekkGrenser` avbryter også med `AVBRUTT_MAKS_GANGTID` hvis siste gangetappe overstiger maks gangtid, før lunsjkandidater kontrolleres.
- Effekt på tall: kall `steder` i standardmodus var 27/18/30/27 per dato (analysemodus, der alt søkes: 33/36/33/30), men **kalltallet er ikke et rent mål**: stedssøk er cachet per område/radius og mange kall er cachetreff (se resultatrapport §6).

### 15.5 Kontrollgrensen på 6 lunsjkandidater
`kontrollgrenseAnalyse` spiller av de samme lunsjforsøkene med grensene 3, 6, 10 og 20 (analysemodus kontrollerer opptil 20).

| grense | åpen funnet | bare ukjent åpningstid | ingen | skjult åpen kandidat |
|---|---|---|---|---|
| 3 | 22 | 8 | 9 | 1 (Mortensrud vest 19.12) |
| **6 (standard)** | 23 | 8 | 8 | **0** |
| 10 | 23 | 11 | 5 | 0 |
| 20 | 23 | 11 | 5 | 0 |

**Konklusjon:** grensen 6 skjuler **ingen** åpen, gangbar lunsjkandidat i dette utvalget (39 pakker med lunsjsøk), men 10 og 20 gir tre pakker til «bare ukjent åpningstid» (kandidater uten åpningstid i dataene som 6 aldri nådde). Å øke grensen gir altså bare flere **ukjente**, ikke flere bekreftede, mens hvert ekstra forsøk koster to gangrutekall (Valhalla). Grensen **økes ikke**; hver ukontrollerte kandidat bærer nå `åpningstidKjent` slik at en fremtidig vurdering kan se om en ukontrollert kandidat hadde kjent åpningstid. Standardkjøringene 5. og 12.12 hadde 10 ukontrollerte kandidater, uten at det ga noen tapt åpen kandidat (se over).

### 15.6 Helligdager (PH og SH) forblir ukjent
Appen har ingen pålitelig helligdagskalender. Derfor er **hele strengen** ukjent så snart den inneholder `PH` eller `SH` — også `Mo-Fr 08:00-16:00; PH off` på en vanlig tirsdag (en helligdagsregel kan også være en åpning, f.eks. `PH 12:00-16:00`, og kan påvirke kommende datoer). `ukjentGrunn(uttrykk)` gir maskinlesbar grunn: `HELLIGDAGSREGEL` · `SOLSTAND` · `ANNET_FORMAT`; resultatet har `ukjentUttrykk` (den delen som ikke kunne tolkes) og `ukjentGrunn`. Test: PH/SH gir aldri åpen eller stengt på hverdag, lørdag eller julaften; uten PH/SH bekreftes åpent fortsatt.

**Slik bør det vises senere (ikke bygget):** ikke «åpent» og ikke «stengt», men det som endrer hva brukeren gjør: «åpningstid på helligdager er ukjent — sjekk før du drar» på selve lunsjraden når datoen kan være helligdag, ellers den vanlige «åpningstid ukjent». Maskinlesbar grunn (`HELLIGDAGSREGEL`) skiller de to. Datoen må komme fra en kalender som er en egen, senere beslutning.

### 15.7 Resultatmodellen, versjon 1.0.0 (`src/pakker/resultatmodell.js`)
`tilModell(pakke, { scenario, kjørt })` oversetter en pakke fra planleggeren til den stabile modellen; `validerModell(m)` sjekker den. **Presentasjonsnøytral:** ingen farger, ikoner, etiketter for visning eller sortering; alle tider er ISO-8601 UTC; modellen er ren JSON (rundtur uendret, deterministisk).

| felt | innhold |
|---|---|
| `modell`, `modellVersjon` | `'opplevelsespakke'`, semver (konsumenten nekter ukjent major, ignorerer ukjente felt, godtar høyere minor) |
| `id`, `variant` | stabil id (start·retning·stopp 1·stopp 2), `V1`/`V3` |
| `kontroll` | `kontrollert`, `gyldigTil` (10 min), `gyldighetMin` |
| `scenario` | tidssone, startpunkt, dato, tidligst avreise, senest hjemkomst, gange, grenser, lunsj, retur, måltidsvarighet, `antakelser` (oppholdstider, merket scenarioantakelse), `overstyrt` |
| `startpunkt` | navn og koordinat |
| `opplevelser[]` | rolle A/B, navn, koordinat, grunnlag `{kode, etikett, fakta}`, innendørs, opphold, åpningstid |
| `måltid` | navn, koordinat, åpningstid (status, kode, ukjentGrunn, vurdert intervall, åpner/stenger) — `null` hvis intet lunsjsted |
| `etapper[]` | kronologisk: `id`, `nr`, `type` (kollektiv/gå/opphold/måltid), fra/til, start, slutt, varighet, `status` (ok/tom/feil/ukjent), `datagrunnlag` (`bekreftet`/`ukjent`), kilde, rolle (utreise/mellom/retur), kollektiv-/gå-/oppholdsdetaljer, åpningstid, årsak |
| `ikkeKontrollert[]` | etapper som aldri ble beregnet (avbrudd) med `datagrunnlag: 'ikke_kontrollert'` og `grunn` |
| `sammendrag` | total-, reise-, gange-, vente-, oppholdsminutter, bytter, `kompletteKjeden` |
| `status` | `kode` (GJENNOMFØRBAR / USIKKER / IKKE GJENNOMFØRBAR / KREVER NY KONTROLL), `intern` (confirmed/unknown/not_feasible/not_checked), `årsaker[]` (`klasse`: feil/tomt/ukjent/brudd, `kode`, `etappe`, `forklaring`), `grenser`, `ufullstendig`, `avbrutt` |
| `proveniens` | datakilder, lunsjsøk (søkt, antall kall, kandidater, forsøk), retursøk (forespurte vinduer), `begrensninger[]`, `returBegrensning` `{arriveBy:false, uttømmende:false, optimalisert:false}` |

**Bekreftet / ukjent / ikke kontrollert** skilles på tre nivåer: etappenivå (`datagrunnlag` bekreftet/ukjent), pakkenivå (`ikkeKontrollert`) og årsaksklasse (`feil`/`tomt`/`ukjent`/`brudd`). Linjefarger og ruteikoner er bevisst utelatt (presentasjon). Krav som `validerModell` håndhever: kronologi, unike id-er, `ok` ⇔ `bekreftet`, `GJENNOMFØRBAR` ⇒ ingen årsaker og komplett kjede, `IKKE GJENNOMFØRBAR` ⇒ minst ett brudd, `USIKKER` ⇒ ingen brudd, `intern` konsistent med `kode`, oppholdstid alltid scenarioantakelse, returbegrensningen alltid oppgitt.

Eksempler fra ekte data (Nesttun nordvest, 5.12.): `tests/fixtures/pakker/modell-eksempel-gjennomforbar.json` (V3, Sushi NamNam, 376 min, ingen årsaker) og `modell-eksempel-usikker.json` (V1, Prego, USIKKER, `ÅPNINGSTID_UKJENT_MÅLTID`, åpningstid mangler). Test: lagret fikstur = det modellen bygger av opptaket.

### 15.8 Tester, kall og responstid
- **Mock/fiksturer (deterministiske):** `tests/pakker/b2.test.js` (40) — behovsstyrt søk (kall telles), PH/SH, analysefunksjoner, utfallsklasser, resultatmodellen og validerModell (hver regel); `tests/tracerPakker.test.js` (B2-delen) — det ekte opptaket revalideres: 4 datoer, repeterbarhet, grenser, lunsj, 48 modeller gyldige. **Live og mock er adskilt** (live bare via CI; sandkassen når ikke Entur/Valhalla/Overpass).
- **API-kall (hele B2-kjøringen):** retninger 32 kall (snitt 764 ms), opplevelser 198 (710 ms), steder 234 (128 ms, mange cachetreff), gå 489 (448 ms), kollektiv 345 (415 ms); **0 feil**. Kjøretid per dato: 50–74 s (standard), 69–88 s (analyse). Avvist-pakke-sparing: 14 av 48 pakker brukte ingen stedssøk.
- **Mutasjonstest (B2):** 8 mutanter i de nye reglene (PH/SH-grunn, dobbelt lunsjkall, standard `søk`, sveipverdi, `gyldigTil`, datagrunnlag-domene, kontrollplass `nr`, `alltid`-grenen) — alle drept; én overlevde først (datagrunnlag-domene), og en test ble lagt til.

### 15.9 Nye og gjenstående begrensninger
1. Fire datoer, én hverdag: repeterbarhet er vist, ikke bevist for hele uken eller andre årstider. Rutetid, ikke sanntid.
2. **Ranheim nordvest finnes ikke på onsdag** (annet stoppvalg); årsaken er ikke undersøkt.
3. Ventegrensen 60 og kontrollgrensen 6 er ikke avgjørende i dette utvalget — de er ikke bevist riktige, bare ikke motbevist.
4. Fremdeles 9 av 16 start/dato-kombinasjoner uten gjennomførbar pakke (Mortensrud ×4, Tretten ×4, Ranheim onsdag): modellen skiller årsakene, men produktet har ikke et svar på «hva gjør vi da».
5. PH/SH kan ikke bekreftes uten kalender; opplevelser har fremdeles ingen åpningstid.
6. Modellversjon 1.0.0 er ikke brukt av noen skjerm ennå; endringer før første bruker er fortsatt mulig uten major-hopp.
7. `tests/opplevelseskort.test.js` feiler fortsatt på uendret `main` (datoavhengig, utenfor B2).

### 15.10 Anbefalt neste steg (krever din godkjenning — ikke startet)
C1 (skjermene A + B bak én inngang) er ikke startet. Før C1: velg om hverdager er i omfang (Ranheim finnes bare på lørdag), og om «ingen gjennomførbar pakke» skal være et eget svar i skjermen.

## 16. Utvalgsmodell, dekning og resultattilstander (etter Ranheim-funnet; fortsatt ingen UI)

**Problemet (`docs/pakker-ranheim-onsdag.md`):** B2 valgte kandidatene (ett knutepunkt per retning, `spredt(·,3)`, tak på 2 per retning og 3 totalt) før noe ble vurdert, og sa så «ikke gjennomførbar» over utvalget. Et skjult tak ble et tak på produktets evne til å finne muligheter. **Rettelsen er i selve modellen** (`src/pakker/utvalg.js`, `byggPakker` i `pakke.js`), ikke i sorteringen.

### 16.1 Mulighetsrommet og dekningen (én definisjon)
Mulighetsrommet er **alle ordnede par (stopp 1, stopp 2) av ulike stopp i samme retning**, slik kilden leverer dem — *alle* stedene, ikke et utvalg (tracerens `spredt` er fjernet fra adapteren). Hvert par havner i nøyaktig én kategori, og `dekningFeil()` kontrollerer at summene stemmer:

| kategori | betyr |
|---|---|
| undersøkt | pakke bygd og vurdert; utfall telles: GJENNOMFØRBAR · PAKKE_USIKKER · IKKE_GJENNOMFØRBAR · MANGLENDE_DATAGRUNNLAG · API_FEIL · KREVER_NY_KONTROLL |
| bevist avvist via stopp | utreisen til stopp 1 (E1) brøt grensen for et annet par med samme stopp 1; E1 avhenger ikke av stopp 2, så alle slike par er avgjort uten å bygges |
| uten kombinasjon | paret kan ikke gi to ulike opplevelser (ingen opplevelse ved et stopp) — strukturelt umulig |
| ikke undersøkt + årsak | `BUDSJETT_RETNING` · `BUDSJETT_STOPP` · `KILDE_FEILET` · `BUDSJETT_PAR` · `MÅL_NÅDD` |

**Dekningsgrad** = (undersøkt + bevist avvist + uten kombinasjon) / identifiserte par. I tillegg: retninger og stopp (identifisert / oppslått / ikke oppslått / kildefeil), `omfang` (hvor langt de identifiserte og de oppslåtte stoppene strekker seg), kostnad og budsjett.
**Regel for uttømt dekning:** `UTTØMT` bare når minst ett par er identifisert, **ingen** par er «ikke undersøkt» og ingen kilde feilet under identifiseringen; ellers `UFULLSTENDIG` (`DEKNINGSREGEL`, testet inkludert tre mutanter).

### 16.2 Budsjettene er synlige scenarioverdier (`scenario.utvalg`, standard `STANDARD_UTVALG`)
`maksRetninger 4` · `maksStoppPerRetning 8` (opplevelsesoppslag, nærmeste først) · `maksParPerRetning 12` · `målGjennomførbarePerRetning 4` (teller **ulike opplevelsespar**, så samme dagsprogram via andre stopp ikke bruker opp målet). Rekkefølge: retninger, stopp og par nærmest først (par med stigende i+j). Det som budsjettene utelater telles og får årsak — det finnes ikke lenger noe skjult tak (gamle «2 per retning, 3 totalt» er borte).

### 16.3 Resultattilstander (`avledTilstand`, én definisjon) og søkemodellen (`resultatmodell.js`, 1.0.0)
`GJENNOMFØRBARE_FUNNET` · `KUN_USIKRE_PAKKER` · `API_FEIL` · `MANGLENDE_DATAGRUNNLAG` · `INGEN_GJENNOMFØRBAR_PAKKE` · `SØK_UFULLSTENDIG`. Funn teller først. **`INGEN_GJENNOMFØRBAR_PAKKE` kun når dekningen er UTTØMT og ingen pakke er usikker/mangler data/feilet**; ellers `SØK_UFULLSTENDIG` («vi fant ingen i de N undersøkte; M gjenstår»). Manglende datagrunnlag og API-feil er adskilt også på pakkenivå (`utfallKlasse`; B2 slo dem sammen). `tilSøkemodell` + `validerSøkemodell` håndhever at tilstand og dekning er konsistente (en ufullstendig modell kan ikke ha tilstand «ingen gjennomførbar»). Pakkemodellen (1.0.0) er uendret.

### 16.4 Resultater fra live-kjøringen (CI-run 46593049336, rutetid, 0 API-feil; `docs/pakker-live-utvalg-resultat.md`)
Datoer: lør 5.12, **ons 9.12**, lør 12.12, **tir 15.12** × 4 startpunkter, standardbudsjett og uendrede grenser (90/60/480, lunsj 6).
- **Hverdagene:** Nesttun og Ranheim har gjennomførbare pakker på **alle fire datoer**; Ranheim onsdag: **16 gjennomførbare** (B2: 0). Mortensrud: gjennomførbare funnet (lør 2, hverdag 7), men første først som pakke nr. 9 i retningen sør. Tretten onsdag `KUN_USIKRE_PAKKER`, tirsdag `MANGLENDE_DATAGRUNNLAG`.
- **Tilstander (16 søk):** 14 `GJENNOMFØRBARE_FUNNET` · 1 `KUN_USIKRE_PAKKER` · 1 `MANGLENDE_DATAGRUNNLAG` · 0 `INGEN_GJENNOMFØRBAR_PAKKE`.
- **Dekning:** alle 16 søk er `UFULLSTENDIG`. Mulighetsrommet er **17 000–230 000 par** per søk (Ett bytte gir hundrevis av steder per retning), undersøkt 14–138 par, dekningsgrad **0–0,8 %**. Ikke undersøkt skyldes budsjettene (stopp 17 000–195 000, retning 100–51 000, par 32–159, mål nådd 46) — ingen kilde feilet.
- **Hva det betyr (ærlig):** med dagens mulighetsrom kan «ingen gjennomførbar pakke» **aldri** dokumenteres i praksis; den tilstanden er bare nåbar der rommet er lite. Modellen hindrer feilen (Ranheim-onsdag), men gir i gjengjeld `SØK_UFULLSTENDIG` når ingenting finnes. For produktet må denne ufullstendigheten uttrykkes som omfang («innen X km, N av M stopp undersøkt»), ikke som en prosent (`dekning.omfang`, `dekning.stopp`).
- **Kostnad (målt):** 7 581 kall for 648 pakker over 16 søk = **474 kall og ca. 185 s per søk** (sekvensielt; B2: 34 kall per søk, 548 kall for 48 pakker); **11,7 kall per pakke** (B2: 11,4) — kostnaden følger antall pakker. Mortensrud er dyrest (inntil 662 kall, 276 s), Tretten billigst (157 kall, 46 s). Dette er for tungt som produktoppførsel uten progressivt søk.
- **Avkastning av parbudsjettet** (`analyse.avkastning`): 2 pakker per retning gir 12 ulike gjennomførbare opplevelsespar, 4 → 20, 6 → 36, 8 → 36, **12 → 53**; første gjennomførbare kom senest som nr. 9. **Budsjettet 12 beholdes**; 8 ville skjult Mortensrud sør.

### 16.5 Hverdager i CI og fiksturer
`pakker-live.yml` har nå standarddatoer lør 5.12, **ons 9.12**, lør 12.12, **tir 15.12** (minst én hverdag), og skriver resultatet etter hver dato (en avbrutt kjøring mister ikke det som er ferdig). Fiksturer: `live-utvalg-2026-12-01.json.gz` (ekte, 16 søk), `live-ranheim-diagnose-2026-12-01.json.gz` (ekte kandidatlister) og en gjengivelse av Ranheim onsdag med konstruert reisetid (`tests/pakker/utvalg.test.js`).

### 16.6 Tester og mutasjonstest
`tests/pakker/utvalg.test.js` (32: aritmetikk brute-force mot oppramsing, hver dekningskategori, tilstandsregler, søkemodell inkl. negative tilfeller, Ranheim-gjengivelse), `tests/tracerUtvalg.test.js` (13, det ekte opptaket). **Mutasjonstest:** 11 mutanter (uttømt-regel, «ingen gjennomførbar» uten uttømt, API-feil-klasse, parrekkefølge, nærmest-først, bevist-via-stopp, mål-på-ulike-par, tre budsjettkategorier, validatorens uttømt-krav) — alle drept; én overlevde først (validatorens uttømt-krav) og en test ble lagt til.

### 16.7 Nye og gjenstående begrensninger
1. **Uttømt dekning er praktisk talt uoppnåelig** for et mulighetsrom av denne størrelsen (§16.4); omfangsangivelse og et scopet påstandsgrunnlag (rekkevidde) er en produktbeslutning.
2. **Kostnaden er for høy for sanntidsbruk** (ca. 185 s per søk sekvensielt); trenger progressivt søk (vis funn fortløpende, stopp ved mål) og parallellisering — ikke bygget.
3. Mange pakker i tilstanden «mangler datagrunnlag» skyldes manglende lunsjsteder/avganger (`TOMT_INGEN_LUNSJSTEDER`, `KJEDE_UFULLSTENDIG`), ikke utvalget; stedssøket gjentas for lignende par (cache per område).
4. Konstruert reisetid i Ranheim-gjengivelsen er en modell (12 + 3 min/km), ikke målt.
5. Fortsatt rutetid, 4 datoer; `tests/opplevelseskort.test.js` feiler fortsatt på uendret `main` (datoavhengig).

## 17. B4 — progressivt søk og kostnadskontroll (fortsatt ingen UI)

Mål: søket skal kunne brukes interaktivt uten å svekke kvalitet eller sannferdighet. Grensene 90/60/480 og lunsjgrensen 6 er uendret; nærmeste-først er beholdt. Ingen UI, ingen appflyt, ingen nye datakilder. Live: fire CI-kjøringer 1.12. (Ranheim og Mortensrud; onsdag 9.12, lørdag 12.12, tirsdag 15.12); rapport `docs/pakker-live-b4-resultat.md`.

### 17.1 Hva er bygget (`src/pakker/pakke.js`, `utvalg.js`, `hurtigbuffer.js`, `resultatmodell.js`)
1. **Progressiv strøm:** `søkPakker(scenario, kilder)` er en asynkron strøm: `retninger` (alle par er identifisert da) → `pakke` etter HVER bygde pakke (med `gjennomførbar`, `første`, tilstand, dekning, kostnad, tid) → `ferdig`. `byggPakker` leser strømmen til slutten (uendret API). `førsteGjennomførbare()` leser til første gjennomførbare og avbryter; pakker som er i gang fullføres (høyst samtidighet − 1), ingen nye startes.
2. **Fortløpende søkemodell (1.1.0):** `oppdaterSøkemodell(forrige, hendelse)` gir en ny, gyldig modell etter hver hendelse (`pågår`, `stoppetAv`, `tidMs`, `førsteGjennomførbar`). Den fortløpende modellen ender identisk med modellen bygget av hele resultatet (testet).
3. **Dekning i hvert øyeblikksbilde:** det som ikke er avgjort står som `SØK_PÅGÅR` (aldri som undersøkt); et søk som pågår er aldri `UTTØMT`; stoppet av en grense gir `GRENSE_KALL | GRENSE_TID | GRENSE_KANDIDATER` på de gjenstående parene, og tilstanden blir aldri «ingen gjennomførbar».
4. **Eksplisitte ressursgrenser** (`scenario.utvalg`, synlige i resultatet og i scenarioets `overstyrt`): `maksKall` 400 (nettverkskall; cache-treff teller ikke), `maksTidMs` 120 000, `maksKandidater` 48 (pakker), `samtidighet` 4; i tillegg budsjettene fra §16 (retninger 4, stopp 8, par 12 per retning, mål 4 ulike opplevelsespar). Grensene kontrolleres mellom oppslag og før hver pakke; **kallgrensen reserverer budsjett for alle pakker som er i gang** (§17.7), tidsgrensen har en dokumentert, målt maksimal overskridelse.
5. **Late oppslag:** opplevelser slås opp først når et par trenger stoppet (nærmest først), ikke 8 per retning på forhånd.
6. **Rettferdige runder + samtidighet:** inntil 4 retninger arbeider samtidig; en retning får ikke ligge mer enn 1 ferdig pakke foran den bakerste uferdige (uten dette løp en rask, dårlig retning fra de andre). Lunsjområdene (3) spørres samtidig.
7. **Hurtigbuffer per søk (`hurtigbuffer.js`):** kollektiv (fra, til, klartid, antall), gå (fra→til, 5 desimaler), steder (område 4 desimaler, radius), opplevelser (stopp-id). Bare faktum (`ok`/`tom`) lagres, aldri `feil`/`mangler`; svar er kopier; lever bare i ett søk (ingen foreldelse). Treff og bom måles per kilde.

### 17.2 Undersøkelse: caching av opplevelsessøk på stopp/område
- **Per stopp:** opplevelser er allerede cachet 24 t i appen (`hentOpplevelser`) og per søk i hurtigbufferen; i målingene har de 0 treff fordi hvert stopp slås opp høyst én gang, og de utgjør bare ca. 7 % av nettverkskallene (20–22 av 308–338) — liten gevinst.
- **Per område (nærliggende stopp):** **ikke gjort, og bør ikke gjøres.** I Ranheim-opptaket er listene for stopp innen 500 m bare 47 % identiske (snitt-Jaccard 0,76; 17 par lør, 15 par ons); et områdeoppslag ville endret svaret, ikke bare kostnaden.
- **Der kostnaden faktisk ligger** (nettverkskall i det endelige opptaket): kollektiv (Entur) ≈ 48 %, gå (Valhalla) ≈ 31 %, stedssøk (lunsj) ≈ 12 %, opplevelser ≈ 7 %. Hurtigbufferen sparer **260–313 nettverkskall per søk (ca. 45 % av 570–620 logiske kall)**: stedssøk har 69–73 % treff (samme område går igjen i mange par), gå 52–61 %, kollektiv 22–27 % (E1 start → stopp 1 gjentas bare når samme stopp 1 inngår i flere par), opplevelser 0 %.

### 17.3 Målt kostnad og tid (CI-run 46609831500, endelige standardgrenser; rutetid)
| dato | start | første pakke | første gjennomførbare | hele søket (48 pakker) | gjennomførbare | stoppet av |
|---|---|---|---|---|---|---|
| ons 9.12 | Mortensrud | 9,6 s | **16,6 s** (pakke 3, 52 kall) | 104 s, 310 kall | 7 | – |
| ons 9.12 | Ranheim | 15,1 s | **63,7 s** (pakke 10, 138 kall) | 126 s, 331 kall | 16 | – |
| lør 12.12 | Mortensrud | 3,9 s | **88,6 s** (pakke 37, 287 kall) | 101 s, 338 kall | 2 | – |
| lør 12.12 | Ranheim | 4,4 s | **70,0 s** (pakke 15, 151 kall) | 119 s, 323 kall | 18 | – |
| tir 15.12 | Mortensrud | 4,2 s | **20,9 s** (pakke 4, 64 kall) | 94 s, 310 kall | 7 | – |
| tir 15.12 | Ranheim | 9,6 s | **56,1 s** (pakke 15, 134 kall) | 102 s, 308 kall | 16 | – |
- **Kvalitet bevart:** samme antall gjennomførbare pakker per søk som det ubegrensede B3-søket (7/16/2/18/7/16); ingen ressursgrense nådd; dekningen er likevel `UFULLSTENDIG` (mulighetsrommet er 28 000–217 000 par).
- **Kostnad:** 308–338 nettverkskall per fullt søk (B3: 474 snitt) og **6,7 nettverkskall per pakke** (B3: 11,7; bufferen sparer i tillegg 260–313 kall per søk); 94–126 s totalt (B3, sekvensielt, samme søk: 100–276 s samlet kallvarighet — 2–3× lengre). Kallvarigheten per kall steg under samtidighet (ca. 0,45 → 1,2 s) fordi de offentlige kildene (Valhalla, Overpass) bremser parallelle forespørsler; tidsgevinsten er derfor ca. 2× og ikke 4×.
- **Tid til første gjennomførbare** er median ca. 60 s, men varierer fra 17 til 89 s: den ligger sent i rekkefølgen for Ranheim (pakke 10–15) og Mortensrud lørdag (pakke 37). **Første pakke (uansett utfall) kommer etter 4–15 s**, så en skjerm kan vise noe underveis; «første gjennomførbare» er ikke hurtig nok til å love innen ca. 20 s.

### 17.4 Hvordan grensene ble valgt (følsomhet, samme datoer og start)
| iterasjon | grenser | utfall |
|---|---|---|
| sekvensiell | 45 s / 250 kall / 24 kandidater | alle 6 stoppet av GRENSE_TID; 3 av 6 uten gjennomførbar (tilstand KUN_USIKRE_PAKKER, dekning viser GRENSE_TID) |
| samtidighet 3 | 45 s | 4 av 6 uten gjennomførbar |
| rettferdige runder | 60 s | 3 av 6 uten gjennomførbar; første gjennomførbare kom på 51–89 s |
| **endelig** | 120 s / 400 kall / 48 kandidater, samtidighet 4 | 6 av 6 med gjennomførbare; ingen grense nådd |
Strammere grenser **skjuler funn** (men sier det ærlig: aldri «ingen gjennomførbar»). De endelige grensene er derfor et sikkerhetsnett, ikke den normale stoppen; den normale stoppen er `målGjennomførbarePerRetning`. En interaktiv skjerm bør vise funn fortløpende og la brukeren avbryte, ikke vente på grensen.

### 17.5 Tester og mutasjonstest
`tests/pakker/progressivt.test.js` (31: strøm, første uten ferdig søk, avbrudd, øyeblikksdekning, grenser, nærmest-først, runder, hurtigbuffer, fortløpende søkemodell, Ranheim ons/lør gjengitt, sen-første-hverdag), `tests/tracerB4.test.js` (13, det ekte opptaket og sensitivitetskjøringene). **Mutasjonstest:** 16 mutanter (hver ressursgrense, avbrudd, runderegelen og forspranget, SØK_PÅGÅR-tildeling, late oppslag, bevist-via-stopp, cache: feil lagres, klartid mangler i nøkkelen, kopi ved treff, uttømt-regel for pågående søk, validatorregler, førsteGjennomførbare) — alle drept; fire overlevde først (kopi ved treff, validator, første gjennomførbare hopper over, rundenøkkel) og tester ble lagt til.

### 17.6 Begrensninger og anbefaling
1. **Første gjennomførbare er ikke alltid rask** (17–89 s). Pakkene tidlig i rekkefølgen er ofte usikre eller mangler lunsj. En bedre rekkefølge krever en billig forhåndsvurdering (f.eks. lunsjtilgang og avgangsfrekvens per retning) — det er en ny rangering og må godkjennes separat; ikke gjort.
2. **Samtidighet gir ca. 2×** fordi kildene bremser; høyere samtidighet er ikke testet og kan treffe rate-grenser (Overpass, Valhalla).
3. **Avbrudd stopper ikke pakker som er i gang** (høyst samtidighet − 1, ca. 6–12 kall hver).
   (Ressurskontrakten under samtidighet: §17.7.)
4. **Hurtigbufferen gjelder bare ett søk.** En appnivå-cache (10 min for steder, 24 t for opplevelser finnes allerede) ville spart mer mellom søk; ikke bygget.
5. **Dekning:** fortsatt `UFULLSTENDIG` i alle søk; skjermen må uttrykke omfang, ikke prosent (§16.4).
6. Retursøket (4 tidsvinduer sekvensielt per pakke) er ikke parallellisert (endrer kallmønsteret i `retur.js`); sannsynlig neste kostnadsgevinst.
7. Fortsatt rutetid; `tests/opplevelseskort.test.js` feiler fortsatt på uendret `main` (datoavhengig).

### 17.7 Ressurskontrakt under samtidighet (presisering etter gjennomgang)
Problemet: med `samtidighet 4` kunne flere pakker passere grensekontrollen før noen av dem hadde brukt kall, så `maksKall` kunne overskrides med flere pakker, ikke én. **Rettet:**
- **Kallgrensen reserveres for HELE forsøket.** Et forsøk (ett par: to opplevelsesoppslag + pakkebygging) reserverer budsjett FØR sitt første oppslag og frigir det i `finally` (også ved kildefeil, manglende kombinasjon, grensestopp og unntak). Et forsøk starter bare hvis `kall så langt + (reserverte forsøk + 1) × KALL_PER_PAKKE_MAKS ≤ maksKall`. (Første versjon reserverte først ved bygging, så retninger som var midt i oppslag ikke ble sett — påvist med et deterministisk test: ved `maksKall 60` var 4 oppslag i flukt; nå høyst 2.) `KALL_PER_PAKKE_MAKS = 25` er en konservativ reservasjon for hele forsøket (≥ største målte antall kall for ett forsøk inkl. oppslag: **23**, 288 pakker i det sekvensielle live-opptaket). **Kontrakt:** `nettverkskall ≤ maksKall`, forutsatt ≤ 25 kall per forsøk (ikke observert brutt). Prisen: søket stopper opptil `samtidighet × 25` kall før grensen.
- **Tidsgrensen kan ikke reserveres** (varigheten er ikke kjent på forhånd). **Kontrakt:** ingen ny pakke startes etter grensen; pakker som er i gang fullføres parallelt, så overskridelsen er høyst **varigheten av den lengste pakken som var i gang** (ikke summen). Testet med simulert klokke: overskridelse ≤ `samtidighet × lengste enkeltpakke`. **Merk to ulike mål:** *veggklokkeoverskridelse* (det som gjelder i drift, parallelt, ikke målt live) og *simulert summert kalltid* (testens klokke teller alle kall etter hverandre, så den er bare en overgrense) — de må ikke blandes. Live: lengste enkeltpakke sekvensielt 16 s; under samtidighet går kallene tregere (ca. 1,2 s mot 0,45 s), så en praktisk overskridelse på rundt 20–40 s er sannsynlig ved 120 s-grensen — **ikke målt live, fordi ingen av live-kjøringene nådde grensene**.
- **Dekningen:** ved stopp får de gjenstående parene `GRENSE_KALL`/`GRENSE_TID` (kun den første grensen som ble nådd), `SØK_PÅGÅR = 0`, status `UFULLSTENDIG`, tilstand aldri «ingen gjennomførbar»; summene stemmer (`dekningFeil`).
- **Tester** (`tests/pakker/progressivt.test.js`, samtidighet 4, fire retninger): **kappløp i oppslagsfasen** (≥ 3 opplevelsesoppslag i flukt når grensen nås, maksKall 80–110; ved 60 aldri mer enn 2 oppslag i flukt); sveip av maksKall 26–140 uten overskridelse; frigivelse ved kildefeil/uten kombinasjon (ingen lekket reservasjon); kallgrensen holdes for 6 grenser (30–220) mens ≥ 3 kollektivkall er i flukt; samme søk uten grense bruker mer enn `grense + 3×25` (så reservasjonen faktisk binder); tidsoverskridelsen er målt og avgrenset; begge grenser samtidig gir én årsak. **Mutasjonstest:** fjern reservasjonen, reserver bare for én forsøk, reserver ETTER oppslagene, glem frigivelsen, senk konstanten til 5 — alle drept (reservasjon for bare én pakke overlevde først; testgrensene 30/40 ble lagt til).

### 17.8 Kallkontrakten: målt forutsetning, ikke håndhevet grense — og brudd er synlig (søkemodell 1.2.0)
`KALL_PER_PAKKE_MAKS = 25` er en **målt** øvre grense per forsøk (maks observert 23), ikke en håndhevet. Kontrakten er derfor: **`nettverkskall ≤ maksKall`, forutsatt at hvert forsøk bruker høyst 25 kall.** En hard grense per forsøk er bevisst ikke bygget (ville kreve kall-attribusjon på tvers av asynkron kode, eller å avbryte midt i en pakke).
- **Brudd på forutsetningen er synlig:** telleren er monoton, så `kall > maksKall` betyr at et forsøk brukte mer enn reservasjonen. Resultatet og hver `pakke`-hendelse har `ressursbrudd` (`null` ellers): `{ kode: 'KALLGRENSE_OVERSKREDET', kall, maksKall, overskridelse, kallPerForsøkAntatt, forklaring }`. Grensen er inklusiv (nøyaktig `maksKall` er ikke et brudd).
- **Kontrollert stopp:** etter et brudd er `kall + 25 > maksKall`, så `reserver()` starter ingen nye forsøk; forsøk som allerede er i gang fullføres (høyst samtidighet − 1 pakker, testet). Dekningen er korrekt (GRENSE_KALL, SØK_PÅGÅR 0, UFULLSTENDIG, aldri «ingen gjennomførbar»).
- **Søkemodellen (1.2.0)** har `ressursbrudd`, og `validerSøkemodell` avviser et **stille brudd** (kall > maksKall uten `ressursbrudd`) og et `ressursbrudd` hvis tall ikke stemmer. En senere endring i pakkebyggingen som bruker flere kall enn 25 kan dermed ikke bryte kontrakten uten at det vises.
- **Test:** et tungt forsøk (retursøk over 30 vinduer, 30 kall > 25) med samtidighet 4 og `maksKall 100` gir `kall > 100`, `ressursbrudd` med riktig overskridelse og kontrollert stopp; overholdte kjøringer (sveip) har `ressursbrudd = null`. **Mutasjonstest:** brudd aldri meldt, `≥` i stedet for `>`, brudd utelatt i hendelse/sluttresultat, validatorens «stille brudd»- og «stemmer»-regler, `reserver()` uten kontroll — alle drept (`≥`-mutanten overlevde først; testen «grensen er inklusiv» ble lagt til). B3-opptaket (kjørt uten ressursgrenser) revalideres med eksplisitt ubegrenset `maksKall`.
