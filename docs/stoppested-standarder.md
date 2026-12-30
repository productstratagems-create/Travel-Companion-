# Stoppesteder: eksisterende standarder og data før et eget symbolsystem (v1.218.792)

**Formål:** kartlegge hva som allerede er standardisert, hva Entur faktisk eksponerer og hva appen henter, FØR Reisefølge får et eget symbolsystem. Ingen kodeendringer, ingen egen klassifiseringsalgoritme, ingen nye ikoner. Avgrenset til Oslo.

**Lesestatus er merket på hver påstand:** **[lest]** = jeg har lest kilden, **[utdrag]** = bare søketreff/oppsummering, ikke kilden selv, **[målt]** = repoets egne rå svar fra Entur (2026-11-02, `docs/produktretning.md`), **[ikke nådd]** = kilden ligger på en vert nettverket blokkerer (ikke omgått). Ingenting er fylt inn fra hukommelsen.

## 1. Kilder og status
| Kilde | Status | Hva den gir |
|---|---|---|
| [Håndbok N801 v2, Nasjonale rutedata](https://www.jernbanedirektoratet.no/content/uploads/2023/11/handbok-n801-v2.pdf) (Jernbanedirektoratet) | **[lest]** kap. 4 | registerets innhold, eierskap, navneregler, utrustning, **modellering med Oslo-eksempler**, koordinatplassering |
| [Stops in NeTEx (Entur developer)](https://developer.entur.no/concepts/NeTEX/stops) | **[lest]** | hierarki og begreper |
| [Stop-place-v1-read OpenAPI](https://developer.entur.no/apis/stop-place-v1-read/latest/openapi.json) | **[lest delvis]** første ca. 40 000 av 460 000 tegn; enum-lister fra oppsummering | `stopPlaceType`, `transportModes`, `placeEquipments`, `accessibilityAssessment` |
| Repoets egne målinger mot Entur (2026-11-02) | **[målt]** | Jernbanetorget, tomme gangforbindelser |
| NeTEx profil Norge, «stops» v1.5, NSR-brukerguide, «To structure a stop» (Entur Confluence) | **[ikke nådd]** (`entur.atlassian.net`) | formell profil, kodelister, eksempler |
| Entur Linje-designsystem (`linje.entur.no`), `@entur/icons` | **[ikke nådd]**; brukt i appen via `linjemerke.js` | transportmiddelikoner, farger |
| N300 Trafikkskilt, N-V123 Kollektivveiledning, NVDB-produktspesifikasjoner (`vegvesen.no`) | **[utdrag]** (verten blokkert) | skiltnummer, knutepunktklasser |
| Ruter «Standard for bussinfrastruktur» v1.3 (`ruter.no`) | **[utdrag]** (verten blokkert) | holdeplasstyper, møblering, trikk+buss |
| OSM-import fra NSR (`wiki.openstreetmap.org`, forum) | **[utdrag]** | `ref:nsrq`, `ref:nsrs` |
| Bane NOR, fylkeskommuner | **ikke undersøkt utover søketreff**; ingen egne stoppestedssymboler funnet | — |

## 2. Hvordan stoppesteder og plattformer modelleres (spørsmål 1)
**[lest]** Entur/NeTEx: et **StopPlace** har alltid minst én **Quay** (stedet passasjerer går om bord/av). StopPlace kan ha en **parent** StopPlace (maks ett nivå) som samler transportmiddelspesifikke StopPlace til et **multimodalt** sted (`ParentSiteRef`). En Quay kan ha under-Quays (`parentQuayRef`, må ligge fysisk innenfor) og **BoardingPosition** (gjelder hovedsakelig tog). Flere StopPlace kan grupperes i **GroupOfStopPlaces**. Et StopPlace kan ha Levels med Entrances, AccessSpaces (venteområder), NavigationPaths og tilgjengelighetsutstyr.

**Oslo-eksempler, N801 §4.7 [lest]** (N801 sier eksemplene er basert på Oslo):
| Sted | Modellering |
|---|---|
| Vanlig stopp langs gate (én transporttype) | ett StopPlace med to Quays, én per retning |
| **Solli plass** (buss + trikk) | to StopPlace (buss, trikk), hver med to Quays (fire totalt), pluss en parent multimodal StopPlace via `ParentSiteRef` |
| **Mortensrud T-banestasjon** | to Quays for T-bane (hver retning), Quays for busslommene, en egen Quay for taxi, tre StopPlace (én per transporttype) pluss parent |
| **Nationaltheatret** (buss, trikk, T-bane, tog) | buss og trikk som Solli plass; T-bane: to Quays og ett StopPlace (Access Space ved behov); tog: fire Quays for spor 1–4, to ekstra Quays for plattformene som deler to spor hver (`parentQuayRef`), BoardingPosition A–G (eksemplet modellerer tre); ett StopPlace med Access Space samler Quays; parent samler alt i en `groupOfStopPlaces` |
| **Jernbanetorget** **[målt]** | buss: StopPlace 4000, Quay `NSR:Quay:7203` («plattform A»); trikk: StopPlace 4004, Quay `NSR:Quay:7210` («plattform B»); 5,7 m mellom kvaiene |

Skillet som betyr noe for visuell representasjon: **plattformen brukeren skal finne er en Quay**, mens «stedet» (knutepunktet) er en parent/gruppe. De er to forskjellige objekter med hver sin kode, posisjon og type.

## 3. Hva Entur-data inneholder (spørsmål 2, 5, 7)
| Egenskap | Finnes i Enturs modell/API? | Utfylt i Oslo? | Henter appen den? |
|---|---|---|---|
| **Stoppestedstype** `stopPlaceType` (`ONSTREET_BUS`, `ONSTREET_TRAM`, `BUS_STATION`, `COACH_STATION`, `TRAM_STATION`, `METRO_STATION`, `RAIL_STATION`, `AIRPORT`, `HARBOUR_PORT`, `FERRY_PORT`, `FERRY_STOP`, `LIFT_STATION`, `VEHICLE_RAIL_INTERCHANGE`, `TAXI_RANK`, `OTHER`; **[utdrag]**, ikke bekreftet mot schema) | ja; N801-profilen krever den når StopPlace har Quays | ikke målt | **nei** |
| Multimodalitet (parent StopPlace, GroupOfStopPlaces) | ja | ja, N801 viser Oslo-eksempler | delvis: `parent{id}` i `queries.js` og `stoppModi.js` (kun til å kjenne igjen samme sted) |
| Transportmiddel per Quay | ja (`lines{transportMode}`) | ja | ja (`quays.js`) |
| `transportSubmode`, `tariffZones` | ja | ikke målt | bare probe (`omrProbe.js`), `auto.js` leser submode |
| Overgangsfunksjon: `weighting`, `adjacentSites` | ja | Jernbanetorget: `adjacentSites` + `weighting: INTERCHANGE_ALLOWED` **[målt]**; verdilista er ikke funnet (kun eksempelverdien `PREFERRED_INTERCHANGE` i OpenAPI-oppsummeringen) | bare probe |
| Leskur/benk: `placeEquipments` på Quay, f.eks. `ShelterEquipment{enclosed, seats}` | ja (N801 §4.6 krever berikelse med universell utforming, billettautomater, leskur, benker, toaletter, hittegods) | **ikke målt** (kun Jernbanetorget sett, alle tilgjengelighetsfelt `UNKNOWN`) | **nei** |
| Trinnfri tilgang | ja (`accessibilityAssessment`) | Jernbanetorget: `stepFreeAccess: UNKNOWN` på alle kvaier **[målt]** | ja (`stoppested.js`) |
| **Innganger**, AccessSpace, PathLink, NavigationPath | modellert | **0 i hele landet** (58 007 StopPlace i NeTEx-eksporten) og tomme for Jernbanetorget/Oslo S **[målt]** | nei |
| Plattformkode `publicCode` | ja | ja | ja |
| Koordinat per Quay | ja | ja | ja |

**Hva koordinaten betyr (N801 §4.7.4 [lest]):** for buss og trikk ligger Quay-punktet der første taktile ledelinje krysser fortauskanten (ellers ved fremste dør); for T-bane midt på perrongen langs retningen, én Quay per spor/retning (begge spor betjenes ofte fra samme perrong). Konsekvens: **avstand og retning fra brukeren til plattformen kan regnes**. Plattformens egen orientering, utseende og hva som står rundt den kan ikke.

## 4. Knutepunkter: nasjonale, regionale, lokale, mindre (spørsmål 3 og 4)
- **Enturs register har ingen slik klasse.** `weighting` sier noe om byttbarhet mellom steder, ikke om nivå. N801 §4.3 sier bare at «visse geografiske knutepunkt … i større byer der flere modaliteter møtes» bare kan endres av nasjonalt selskap **[lest]**: en forvaltningsregel, ingen klasse.
- **Klassene finnes hos Statens vegvesen (NVDB-datakatalogen) [utdrag]:** *nasjonalt* (lokal, regional og landsdelsdekkende/ev. internasjonal reise; «et fåtall»), *regionalt* (lokal og regional reise, til nærmeste fylker), *lokalt* (innen kommune/fylke), og kategorien *annen viktig holdeplass / mindre knutepunkt* (overgang mellom to eller flere transportmidler). *Standard holdeplass* er definert som å **ikke** ha knutepunktfunksjon. Statsforvalterens veileder bruker de samme tre nivåene. NTP 2010–2019 nevner to nasjonale kollektivknutepunkt.
- **Ikke funnet:** noen liste over konkrete knutepunkter med klasse, og noen nøkkel mellom NVDB-klassene og NSR-ID. Å si at «Oslo S er nasjonalt» ville derfor være vårt eget utsagn, ikke et data­punkt (den nøyaktige NVDB-teksten er ikke lest).

## 5. Fysiske attributter (spørsmål 5)
Registerets krav (N801 §4.6 **[lest]**): universell utforming, billettautomater, leskur, benker, toaletter, hittegods, andre relevante attributter, delvis synkronisert fra NVDB. API-et har felt for leskur (`ShelterEquipment`) og tilgjengelighet. Utfyllingsgraden i Oslo er **ikke målt**; det eneste vi har sett er at tilgjengelighet er `UNKNOWN` på Jernbanetorget. Stolpe, skilt og fortau/plattformhøyde: ikke funnet som felt. Innganger: modellert, men tomme.

## 6. Symboler som kan gjenbrukes (spørsmål 6)
- **Transportmiddel og linje:** Enturs Linje (`@entur/icons`, `@entur/tokens`) og tilbyders egne farger. Appen bruker dem allerede: `src/ui/linjemerke.js` (`modusGlyf`, `LINJE_FARGE`, TravelTag-form; Linjes lisens EUPL-1.2 ifølge kommentaren i koden). **Gjenbrukes uendret.**
- **Skilt for holdeplass:** N300 har eget skilt for holdeplass buss (512) og sporvogn (513) i 2008-utkastet **[utdrag]**; revisjoner finnes (2022, 2026), gjeldende utgave og eventuelle endringer er **ikke bekreftet**. Å tegne dem krever at vi leser N300 først.
- **T-bane og tog:** ingen standardisert stoppestedssymbol funnet i det jeg har lest (Oslos T-banesymbol og Bane NORs/Vys merking er ikke undersøkt).
- **Ruter:** standard for bussinfrastruktur (holdeplasstyper, møblering, trikk+buss) og Sporveiens tekniske regler for trikk er referert **[utdrag]**; innholdet om utseende er ikke lest.

## 7. Hva appen henter i dag (spørsmål 7)
`src/api/quays.js`: Quay `id, publicCode, latitude, longitude, lines{transportMode}`. `src/api/stoppested.js`: navn, Quays `id publicCode`, `accessibilityAssessment{limitations{wheelchairAccess stepFreeAccess}}`. `src/api/queries.js`: `quay{… stopPlace{… parent{id}}}`. `src/api/omrProbe.js`: `weighting, transportMode, transportSubmode, tariffZones` (probe, ikke i bruk). **Aldri hentet:** `stopPlaceType`, `placeEquipments`/leskur, innganger, Quay `description`. `docs/kartregler.md` noterer allerede at bruk av `stopPlaceType`/`weighting` «krever probe mot ekte API».

## 8. Forslag: oversette standardene til en visuell grammatikk
Ikke et nytt ikonsett og ingen ny klassifisering: **fem uavhengige akser, hver tegnet bare fra sin egen kilde**, og aldri slått sammen til én «type».

| Akse | Kilde | Status | Visuelt uttrykk (forslag) |
|---|---|---|---|
| **Stoppestedets fysiske type** | `stopPlaceType` (+ N300 512/513 for skiltsymbol) | må hentes og måles | form/skilt: kantstopp, terminal, trikkeholdeplass, stasjon |
| **Funksjon i nettverket** | parent/multimodal StopPlace, `adjacentSites`, `weighting` | finnes; verdiene delvis kjent | «bytte mulig» (ikke avstand), vises på raden som gjelder |
| **Transportmidler som betjener stedet** | `lines{transportMode}`, Linje-ikoner og -farger | **finnes og brukes** | modusglyfer i Linjes farger (uendret) |
| **Regional betydning** | NVDB-knutepunktklasse (ikke Entur) | ikke koblet; ingen nøkkel funnet | utelatt til kilde og kobling er bevist («si hva du ikke vet») |
| **Den konkrete plattformen** | Quay `publicCode` + koordinat | **finnes og brukes** | kode, retning og gangavstand fra brukeren (N801-punktet er stoppunktet); ikke plattformens utseende |

**Regler som følger av dette:** (1) en akse uten data tegnes ikke; (2) en akse tegnes aldri på en annen akses data (f.eks. «knutepunkt» ut fra antall linjer); (3) det som er antatt merkes; (4) plattformens retning til brukeren er avledet fra koordinat, ikke fra bilde.

## 9. Forslag til videre arbeid (hvert et eget valg; ingenting er bygd)
1. **Probe via GitHub Actions** (v1.218.793, **bygd, ikke kjørt**): `scripts/maal-stoppested-norge.mjs` + workflow «Stoppested-probe». Henter enum-listene fra OpenAPI og alle StopPlace i landet via REST (GraphQL er stengt for oss), og måler stoppestedstype, leskur/utstyr, `weighting`, tilgjengelighet, innganger, `keyValues` og alle observerte felt, totalt og per fylke (fylke leses fra svaret; finnes ikke fylkesfeltet, havner alt i «ukjent» og vi må bla fylke for fylke i en ny runde). Fire Oslo-steder (Jernbanetorget buss/trikk, Oslo S) leses i detalj. Svarformen er ikke sett: oppsummeringen er tolerant og en råprøve lagres. Tallene føres inn her etter kjøring.
2. **Les det som ikke ble nådd** når tilgang finnes: Enturs «To structure a stop» og NeTEx-profilens stops v1.5, N300 (gjeldende 512/513), V123 og NVDB-spesifikasjonen (knutepunktklassene i originaltekst), Ruters bussinfrastruktur-standard (utseende på holdeplassmast/leskur).
3. **Undersøk om NVDB-knutepunktklassene finnes som data med NSR-nøkkel.** Uten nøkkel forblir regional betydning utelatt.
4. **Mål OSM-dekning** via `ref:nsrq` i Oslo (egen datakilde-vurdering, ikke innført).
5. **Deretter, og først da:** vurder hvor mye av Reisekortet som trenger noe utover tekst. Pull før build (`docs/produktretning.md`).

## 10. Rettelse til forrige notat
`docs/stoppested-visuell-gjenkjenning.md` (konsept og SVG-prototype, parkert og ikke levert) hadde egne «arketyper». Disse er ikke standardiserte; erstattes av aksene i §8, og «dokumentert/antatt/ukjent» skal følge kildestatusen over.

## Ikke verifisert i hele notatet
Alt merket [utdrag] og [ikke nådd]; om enum-listene stemmer mot Enturs schema; utfylling i Oslo; gjeldende N300-nummer; om Linje har egne ikoner for stoppested/plattform/leskur (ikke undersøkt); Bane NOR og fylkeskommunale standarder.
