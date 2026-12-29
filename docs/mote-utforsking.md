# Møteplanlegger (forsøk): utforsking og første versjon (v1.218.760)

**Status:** forsøk, **av som standard** (Innstillinger → «møteplanlegger (forsøk)», `t.moteForsøk`). Alt under er bygget på eksisterende motorer; ingen backend, ingen delt posisjon. Fiksturer er **fiktive** (ikke live Entur); ekte Entur-svar er ikke verifisert herfra.

## 1. Kapasiteter: gjenbrukt / utvidet / nytt
| | Hva | Hvor |
|---|---|---|
| Gjenbrukt | reisesøk fra posisjon/sted til sted (`fetchTripFra`, begge ender kan være koordinater), reiser → rader (`reiseRader`), etappetider (`etappetid.js`), stedsøk (`geocodePlace`), sentre (`SENTRA`), innstillingsmønster og `ALL_KEYS` | `src/api/entur.js`, `src/reiseTil.js`, `src/api/centre.js` |
| Utvidet | «frist» uten arriveBy: tripGQL har **ikke** arriveBy, så søket går framover fra «klar» og fristen kontrolleres mot faktisk ankomst (som `velgRetur`) | `src/mote/modell.js` |
| Nytt | gruppemodellen (komponenter per person og møtested), etappevis motor, kandidater, testflate | `src/mote/*` |
Ikke en parallell ruteplanlegger: motoren *kaller* eksisterende søk (injisert, som `velgRetur`).

## 2. Oppgavene i versjon 1
A (fast møtested): «eget møtested» i arket. B (beste felles sted): sentrene innen 80 km av alle. C (tidligst uten frist): standardvalget «så snart som mulig». D (knutepunkt med videre-reise) og E (felles utflukt): **utsatt**.

## 3. Modellen (ingen totalscore)
Per person og møtested: framme, når gå, avgang, gange, bytter, reisetid, startmargin, byttemargin, status ok/ukjent/umulig. Per gruppe: felles ankomst, lengste reise, samlet reise, samlet venting, samlet gange, bytter, tynneste byttemargin. Tre alternativer, hver med grunnen: *tidligst felles ankomst*, *korteste lengste reise*, *tryggest margin*.

## 4. Kandidater og Entur-kall (kall = personer × møtesteder prøvd)
Første runde: 3 møtesteder; resten (opptil 5) bare om ingen holder. Tak: 3 personer, 5 møtesteder.
| Personer | Typisk (første runde) | Verste (utvidet) |
|---|---|---|
| 2 | 6 | 10 |
| 3 | 9 | 15 |
| 4–5 | utsatt (v1 tar 3) | 20–25 hvis tillatt |
**Med frist (v1.218.763) er det opptil to søk per person og møtested** (`søkDeltaker`: ett ved «klar», ett ved frist − reisetid − 10 min), så tallene over dobles: 2 personer 12 / 20, 3 personer 18 / 30. Uten frist som før.

**Kandidater (v1.218.765, `kandidaterForDeltakere`):** hver deltakers eget nærmeste stopp (≤ 3), knutepunkt nær punkter langs linja mellom deltakerne (≤ 2, bane/T-bane foran trikk foran buss), nærmeste bysentrum (≤ 1); ≥ 600 m mellom kandidatene; rangert på spredning, ikke på «best». Tak 6 kandidater, første runde de 3 mest spredte. Pluss ≤ 5–6 stoppoppslag (`fetchNearbyStops`). Uten stopp i nærheten: tilbakefall til sentrum, ellers tom, og sagt.

**Rettet i v1.218.766:** utvalg etter spredning ga ytterkanter og mistet sentrum. Nå etter rolle: sentrum først (aldri bort på 600 m-regelen), så største knutepunkt (transportmiddelvekt, antall moduser, minst omvei; 7 søkepunkter langs linja), så en deltakers eget område, så resten. **Alle** opptil 6 prøves alltid (etappevis utvidelse fjernet). Budsjett: 2 personer med frist 24 søk (uten frist 12), 3 personer 36 / 18, pluss ≈ 10 stoppoppslag. Verste tid ≈ 6 × to sekvensielle søk à ≤ 10 s; fremdrift vises («Leter … 3 av 6»).

**Kriterier (v1.218.767):** uten frist: tidligst felles ankomst · korteste lengste reise · tryggest margin. Med frist (felles ankomst er lik fristen): **minst samlet tid underveis** (reise + venting for alle, `samletTidMin`) · korteste lengste reise · tryggest margin; resten fylles etter minst tid. Bare venting valgte steder med 55–58 min reise.

**Stedfeltene (v1.218.769, `src/mote/stedvalg.js`):** hvert felt løses ved forlatt felt/Enter (ett oppslag, hurtigbuffer per tekst) og sier hva appen forstod («✓ …») med de andre treffene (klynge 300 m, ≤ 3) som ett-trykks valg. Egne tekster for: for kort/lang/tegn, fant ikke, nettfeil (bufres ikke), utenfor Norge (blokkerer), samme sted som en annen (sagt, blokkerer ikke), navn uten startsted, eget møtested som ikke finnes (blokkerer; var ignorert stille), min posisjon avslått / utilgjengelig / for lang tid. «Finn» er sperret til alle utfylte felt er gyldige og gjenbruker løsningene (ingen ekstra kall).

**Autocomplete (v1.218.772):** hvert stedfelt bruker `bindPlaceInput` (`src/ui/suggest.js`, samme løkke som resten av appen) mot `geocodePlace`: opptil 5 forslag fra 2 tegn, ett trykk = løst sted (✓, ingen nytt søk ved «Finn»; utenfor Norge blir ikke gyldig). Fritekst uten valg valideres ved forlatt felt som før, men først etter at et trykk har fått lande. Lista åpnes ikke etter at du har forlatt feltet (rettelse i `suggest.js`, gjelder alle skjermer).

Bygd uten sentre innen rekkevidde: ingen forslag, appen sier det; arrangøren legger til et møtested selv.

## 5. Simulerte caser (fiktive, `tests/moteCaser.test.js`)
Oslo (3), Trondheim (2), Finnmark (2): deterministiske; midtpunktet er ikke en kandidat. Med glissent tilbud ved midtpunktet taper det mot et sentrum med tett tilbud — forskjellen kommer fra tilbudet, ikke geometrien.

## 6. Dynamiske hendelser (beskrevet, **ikke** bygget i v1)
Forsinkelse/kansellering/endret startsted: personlig omplanlegging = kjør søket på nytt for den personen (samme komponenter); omplanlegging av *hele møtet* er en egen beslutning og skjer aldri automatisk. Å møtes underveis er en senere kandidatgenerator. «Søk på nytt» i arket er v1s eneste oppdatering.

## 7. Delt kontekst
Ingen nye tilstander i situasjonsmodellen. Gruppen er en **avledet verdi** (`vurderKandidat`) over individuelle søk, ikke en egen skjerm eller tilstand.

## 8. Personvern/arkitektur
v1: ingenting deles; posisjon brukes bare når arrangøren velger «min posisjon» og lagres ikke; kopiert tekst er eneste utveksling. Delt møteobjekt/lenke ville kreve backend (utløp, samtykke, begrenset deling: forventet ankomst, ikke live-posisjon) — **ikke bygd**.

## 9. Prototypen
`src/mote/modell.js` (ren), `motor.js` (etappevis, injisert søk), `kandidater.js`, `visning.js` (testflate). Tester: `tests/mote*.test.js`, mutanter M633–M641.

## 10. Produktvurdering (foreløpig)
Forbedrer beslutningen «hvor møtes vi og når går hver av oss», som i dag gjøres manuelt. Nye databehov: startsteder for andre (tastet inn). API-last: se tabellen. Arkitektur: isolert, bak bryter. Første produksjonsversjon bør forbli: 2–3 personer, én arrangør, kopiert tekst. Pull er ikke påvist — mål bruk (bryteren på + «Finn møtested»-trykk) før deling/backend vurderes.
