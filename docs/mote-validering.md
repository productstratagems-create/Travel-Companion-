# Møteplanleggeren: validering av prototypen (v1.218.761)

**Status i denne rapporten.** Det som kan observeres uten nett er observert (kode, kandidatgenerering på de fire scenariene, mock-kjøring av hele løypa, mobilskjermbilde med fiktive tall). **Ekte Entur er IKKE kjørt:** sandkassen når ikke `api.entur.io`, og denne sesjonen kan ikke starte GitHub-workflows. Alt som krever ekte tall (punkt 2–4 med live-data, manuell sammenligning i Entur, ekte telefon) står som **ikke kjørt** og har en ferdig kjøreløype (under). Ingen app-funksjonalitet er endret eller utvidet.

## 1. Faktisk databruk (fra koden)
| Del | Kilde | Fil | Begrensning / feilhåndtering |
|---|---|---|---|
| Reisesøk per person × møtested | **Ekte Entur** `fetchTripFra` → `tripGQL` (4 reiser per søk) | `src/api/entur.js:657`, `src/mote/motor.js:11` | tidsavbrudd 10 s (`src/api/http.js:19`), **ingen retry, ingen hurtigbuffer**; feil → `tps = null` → «vet ikke» (ikke krasj) |
| Frist | lokalt: tripGQL har **ikke arriveBy**; søk framover fra «klar» og kontroll mot faktisk ankomst | `src/mote/modell.js` (`deltakerKomponenter`) | bare de 4 første reisene vurderes: en senere avgang som ville passet fristen bedre er ikke sett |
| Startsteder | **Ekte Entur-geokoder** `geocodePlace`, **første treff uten disambiguering**; eller `navigator.geolocation` | `src/mote/visning.js:57-58,80` | feil/ingenting → melding «Fant ikke startstedet …»; to steder med samme navn gir stille feil sted |
| Møtesteder | **Statisk** `SENTRA` (byens sentrumspunkt; Oslo = tre punkter) innen 80 km av alle | `src/mote/kandidater.js:9`, `src/api/centre.js:64` | ingen knutepunkt-/korridorgenerering, ingen sanntid; bygd uten sentre → tom liste (sies i UI) |
| Komponenter, alternativer, ranking | **Lokale beregninger** | `src/mote/modell.js`, `motor.js` | rene funksjoner |
| Fiksturer/simulerte data | **Bare i tester** og i verktøyets `--mock` | `tests/moteFikstur.js`, `scripts/mote-validering.mjs` | aldri i appen |
| Fremdrift | ingen | `src/mote/visning.js` («Leter …») | verste tilfelle ≈ 3 runder × 10 s uten fremdriftsvisning |

## 2. Faste scenarier og kjøreløype
Startsteder (omtrentlige punkter, ikke stoppested-id): Mortensrud+Majorstuen · Grorud+Lysaker+Nordstrand · Sandvika+Lillestrøm · Hauketo+Kjelsås+Bekkestua. Møtetid: samme dato for alle; «senest 17:00» og «så snart som mulig fra 16:00» (tidligst-modus finnes).

**Slik kjører du live (må gjøres av deg):** GitHub → Actions → «Møte live (validering av møteplanleggeren)» → Run workflow (dato, standard 2027-01-06 — velg en hverdag med full rutetid). Resultat: jobbsammendrag + artefakt `mote-resultat` (`mote-resultat.json` med rå reiseforslag per person × møtested for manuell krysskontroll i Entur). Verktøyet kjører appens **egen** `planlegg`/`fetchTripFra` på appens kandidater, og samme motor på et **kontrollsett** (Oslo S, Nationaltheatret, Majorstuen, Skøyen, Lysaker, Nydalen, Storo, Sandvika, Lillestrøm, Helsfyr, Carl Berners plass, Bryn — *ikke* appens), og skriver gapet i minutter per kriterium. ≈ 140 søk (mock-teller: 140 for de fire scenariene i begge moduser).

**Mock-kjøring (fiktive svar, ikke funn)** viser at løypa virker gjennom appens ekte `fetchTripFra`/`tripGQL` med stubbet nett: rapportformat, kall-telling og kontrollsett fungerer.

## 3. Hva som er observert på forslagene (kandidatene er ekte kode, tidene ikke kjørt live)
Appens møtesteder per scenario (rangert på lengste avstand fra deltakerne; `tests/moteValidering.test.js` låser dette):
| Scenario | Kandidatene i rekkefølge | Første runde (3 søkte) |
|---|---|---|
| 1 Mortensrud+Majorstuen | Oslo (punkt 1), Oslo (punkt 2), Oslo (punkt 3), Sandvika, Lillestrøm | de tre Oslo-punktene |
| 2 Grorud+Lysaker+Nordstrand | Oslo ×3, Sandvika, Lillestrøm | de tre Oslo-punktene |
| 3 Sandvika+Lillestrøm | Oslo ×3, **Ski**, Lillestrøm | de tre Oslo-punktene |
| 4 Hauketo+Kjelsås+Bekkestua | Oslo ×3, Sandvika, Asker | de tre Oslo-punktene |
De tre Oslo-punktene ligger innen ca. 1,2 km fra hverandre (Jernbanetorget, rundt Stortinget, Nationaltheatret).

## 4. Beslutningskvalitet: bekreftede funn og hypoteser som live-kjøringen skal måle
**Bekreftet (observert/forutsigbart uten nett):**
1. **De «tre alternativene» er i praksis ett sted.** Alle fire scenarier gir tre Oslo-punkter innen ~1,2 km; første runde søker bare dem. Brukeren får tre rader som skiller seg lite i sted, og skjermen viser (fiktivt) identisk «felles ankomst» på alternativ 1 og 2. «Forskjellen mellom alternativene» er derfor svak.
2. **Deltakernes egne områder er aldri med i første runde.** Scenario 3 (Sandvika+Lillestrøm): Lillestrøm er kandidat nr. 5 og søkes bare om ingen Oslo-punkt er gjennomførbart — dvs. praktisk talt aldri. Et møte *mellom* to forsteder (f.eks. Lysaker, Nydalen) genereres ikke i det hele tatt.
3. **Med frist er kriteriet «tidligst felles ankomst» meningsløst:** `møteMs = fristen` for alle møtesteder (`modell.js:58`), så alle er likt, men grunnen står likevel på raden (`tests/moteValidering.test.js`, karakterisering). Med frist skiller bare reisetid, venting og margin.
4. **Robusthet mot forsinkelser er svakt modellert:** bare byttemargin og startmargin; ingen sanntidsstatus (`realtime`-feltet leses ikke), ingen merking av «planlagt vs. sanntid», og bare de 4 første reisene vurderes.
5. **Geokoding tar første treff** og viser ikke hva som ble valgt: brukeren ser ikke om «Lillestrøm» ble stasjonen eller et annet sted.
**Hypoteser (må måles live, ikke påstått):** at kontrollsettet har bedre sted enn appens (gap i min) i minst ett scenario; at «samlet venting» ofte er stor ved «så snart som mulig»; at Oslo S er best for scenario 1–2, men dårligere enn et mellomliggende knutepunkt for 3–4. Måleinstrumentet er `gap()` i verktøyet; terskelen for «åpenbart svakt» settes først når tallene foreligger.

## 5. Mobil (390 px, mørkt tema, **fiktive tall**; ikke en ekte telefon)
Skjermbilde: `docs/mote-validering/mobil-390-skjema-og-alt1.png`. Vurdering mot de fem spørsmålene:
| Spørsmål | Besvares? |
|---|---|
| Hvor skal vi møtes | ja — stedsnavn og «felles ankomst» står øverst på hver rad |
| Når må jeg gå | ja — «Meg: gå 12:15 …» |
| Hvilken avgang | delvis — linje og avgangstid står, men holdeplass/plattform mangler; bytte vises som «31 → 3» uten bytte-sted |
| Hvorfor dette stedet | svakt — grunnen står i liten, dempet skrift («tidligst felles ankomst · korteste lengste reise») og er den samme formuleringen for ulike steder |
| Forskjellen mellom alternativene | svakt — se funn 1; rad 1 og 2 har likt klokkeslett |
Øvrig: tre uthevede tall (lengste reise, samlet venting, samlet gange) står i bunnen i liten skrift; «venter 0 min» for den som er sist framme leses som «ingen margin» uten å være det. **Må testes på ekte telefon (din):** (a) ark + tastatur på iPhone (Safari: skjemaet kan bli skjult bak tastaturet), (b) trykk på «Kopier tekst» og lim inn i en melding, (c) om «Min posisjon» ber om tillatelse, (d) lesbarhet utendørs, (e) om tre alternativer faktisk ser ulike ut med ekte data.

## 6. Bekreftede feil og begrensninger (samlet)
Funn 1–5 i punkt 4, pluss: ingen retry/hurtigbuffer; ingen fremdrift; kun 3 personer; kun de 4 første reisene per søk; geokoder uten disambiguering; ikke noe skille på hverdag/helg i kandidatene; ingen støtte for å se rå Entur-reise fra appen.

## Anbefalt neste steg (betinget)
1. **Kjør live-workflowen** og fyll inn tallene i en ny seksjon «Observert live» (ikke gjort).
2. Hvis gapet mot kontrollsettet er stort i minst to scenarier, er første utviklingssteg **bedre kandidatgenerering** (knutepunkt mellom deltakerne, f.eks. fra deltakernes nærmeste stopp og mellomliggende stasjoner), ikke flere funksjoner.
3. Uavhengig av live-tallene (bekreftet i koden): fjern «tidligst felles ankomst» som grunn når fristen er satt, og la første runde inkludere minst ett sted nær en deltaker. Disse to er små, men er **ikke gjort her** (ingen utvidelse før kvaliteten er vurdert).
