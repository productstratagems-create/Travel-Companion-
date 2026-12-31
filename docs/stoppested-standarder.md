# Stoppesteder: eksisterende standarder og data før et eget symbolsystem (v1.218.792)

**Formål:** kartlegge hva som allerede er standardisert, hva Entur faktisk eksponerer og hva appen henter, FØR Reisefølge får et eget symbolsystem. Ingen kodeendringer, ingen egen klassifiseringsalgoritme, ingen nye ikoner. Avgrenset til Oslo.

**Lesestatus er merket på hver påstand:** **[lest]** = jeg har lest kilden, **[utdrag]** = bare søketreff/oppsummering, ikke kilden selv, **[målt]** = repoets egne rå svar fra Entur (2026-11-02, `docs/produktretning.md`), **[OpenAPI]** = lest i Enturs OpenAPI via probekjøringen 2026-12-30 (enum-lister, ordrett), **[landet]** = målt over alle 58 121 StopPlace og 102 007 quays via REST (probekjøring 2026-12-30, 59 kall à 1000, `skip`/`count`, ingen feil), **[ikke nådd]** = kilden ligger på en vert nettverket blokkerer (ikke omgått). Ingenting er fylt inn fra hukommelsen.

## 1. Kilder og status
| Kilde | Status | Hva den gir |
|---|---|---|
| [Håndbok N801 v2, Nasjonale rutedata](https://www.jernbanedirektoratet.no/content/uploads/2023/11/handbok-n801-v2.pdf) (Jernbanedirektoratet) | **[lest]** kap. 4 | registerets innhold, eierskap, navneregler, utrustning, **modellering med Oslo-eksempler**, koordinatplassering |
| [Stops in NeTEx (Entur developer)](https://developer.entur.no/concepts/NeTEX/stops) | **[lest]** | hierarki og begreper |
| [Stop-place-v1-read OpenAPI](https://developer.entur.no/apis/stop-place-v1-read/latest/openapi.json) | **[lest]** enum-listene (ordrett, hentet av probe 2026-12-30); `/stop-places` pagineres med `skip` + `count` (maks 1000), filtre `stopPlaceTypes`, `transportModes`, `topographicPlaceIds`, `ids`, `multimodal`, `modifiedSince` (parametertabellen er lest i oppsummering, ikke ordrett) | `stopPlaceType`, `transportModes`, `placeEquipments`, `accessibilityAssessment` |
| Repoets egne målinger mot Entur (2026-11-02) | **[målt]** | Jernbanetorget, tomme gangforbindelser |
| NeTEx profil Norge, «stops» v1.5, NSR-brukerguide, «To structure a stop» (Entur Confluence) | **[ikke nådd]** (`entur.atlassian.net`) | formell profil, kodelister, eksempler |
| Entur Linje-designsystem (`linje.entur.no`), `@entur/icons` | **[ikke nådd]**; brukt i appen via `linjemerke.js` | transportmiddelikoner, farger |
| N300 Trafikkskilt, N-V123 Kollektivveiledning, NVDB-produktspesifikasjoner (`vegvesen.no`) | **[utdrag]** (verten blokkert) | skiltnummer |
| NVDB datakatalog og data-API (`nvdbapiles.atlas.vegvesen.no`), vegobjekttype 42 «Kollektivknutepunkt» | **[målt]** 2026-12-30 (åpent, ingen nøkkel, header `X-Client`) | knutepunktnivå, NSR-nøkkel |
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
| **Stoppestedstype** `stopPlaceType` (`ONSTREET_BUS`, `ONSTREET_TRAM`, `BUS_STATION`, `COACH_STATION`, `TRAM_STATION`, `METRO_STATION`, `RAIL_STATION`, `AIRPORT`, `HARBOUR_PORT`, `FERRY_PORT`, `FERRY_STOP`, `LIFT_STATION`, `VEHICLE_RAIL_INTERCHANGE`, `TAXI_RANK`, `OTHER`; **[OpenAPI]**, bekreftet) | ja; N801-profilen krever den når StopPlace har Quays | **[landet]**: ONSTREET_BUS 54 812 (94,3 %), FERRY_STOP 668, RAIL_STATION 556, HARBOUR_PORT 442, BUS_STATION 224, ONSTREET_TRAM 148, METRO_STATION 101, AIRPORT 58, LIFT_STATION 6, OTHER 5; **1 101 (1,9 %) har ingen type** (overordnede steder). Ubrukt: TRAM_STATION, COACH_STATION, FERRY_PORT, VEHICLE_RAIL_INTERCHANGE, TAXI_RANK | **nei** |
| Multimodalitet (parent StopPlace, GroupOfStopPlaces) | ja | ja, N801 viser Oslo-eksempler | delvis: `parent{id}` i `queries.js` og `stoppModi.js` (kun til å kjenne igjen samme sted) |
| Transportmiddel per Quay | ja (`lines{transportMode}`) | ja | ja (`quays.js`) |
| `transportSubmode` (egne lister per modus, f.eks. `busSubmode`: LOCAL_BUS, REGIONAL_BUS, EXPRESS_BUS, NIGHT_BUS …; `tramSubmode`: CITY_TRAM, LOCAL_TRAM, REGIONAL_TRAM …; `metroSubmode`: METRO, TUBE, URBAN_RAILWAY; `railSubmode`: SUBURBAN_RAILWAY, REGIONAL_RAIL, LONG_DISTANCE … **[OpenAPI]**), `tariffZones` | ja | **[landet]**: `tariffZones` 98,7 %; `busSubmode` på 656 stopp (1,1 %), `waterSubmode` 110, `tramSubmode` 42, `railSubmode` 25, `metroSubmode` 9: undermodus er nesten ikke utfylt | bare probe (`omrProbe.js`), `auto.js` leser submode |
| Overgangsfunksjon: `weighting`, `adjacentSites` | ja | Jernbanetorget: `adjacentSites` + `weighting: INTERCHANGE_ALLOWED` **[målt]**; `weighting` har fire verdier: `NO_INTERCHANGE`, `INTERCHANGE_ALLOWED`, `RECOMMENDED_INTERCHANGE`, `PREFERRED_INTERCHANGE` **[OpenAPI]**; **[landet]**: `INTERCHANGE_ALLOWED` 57 699 (99,3 %), `PREFERRED_INTERCHANGE` 159, `RECOMMENDED_INTERCHANGE` 90, `NO_INTERCHANGE` 52, mangler 121: vekting skiller bare ca. 300 steder fra standardverdien. Overordnet sted (`parentSiteRef`) på 2 442 (4,2 %), `adjacentSites` på 132 (0,2 %) | bare probe |
| Leskur/benk: `placeEquipments` på Quay, f.eks. `ShelterEquipment{enclosed, seats}` | ja (N801 §4.6 krever berikelse med universell utforming, billettautomater, leskur, benker, toaletter, hittegods) | **[landet]**: `ShelterEquipment` på 8 320 quays (8,2 %), `SanitaryEquipment` 29, `TicketingEquipment` 23, `WaitingRoomEquipment` 13. **Leskur (kjøring 3, rettet lesing):** av 8 320 er 6 756 åpne, 1 565 lukket (3 uten opplysning), og 5 427 har seter. **De ca. 14 000 «ukjente» (13 982 quays) er skilt, ikke utstyr proben manglet:** `GeneralSign` med `signContentType: TRANSPORT_MODE` og `privateCode: 512`, altså samme nummer som N300-skiltet for holdeplass buss (§4). Skiltet står dermed på ca. 14 % av alle quays; om 513 (sporvogn) og andre koder finnes, er ikke talt (bare tre eksempler sett) | **nei** |
| Trinnfri tilgang (11 felt, bl.a. `stepFreeAccess`, `wheelchairAccess`, `tactileGuidanceAvailable`, `visualSignsAvailable`, `audibleSignalsAvailable`, `levelAccessIntoVehicle`; verdier TRUE/FALSE/UNKNOWN/PARTIAL **[OpenAPI]**) | ja (`accessibilityAssessment`) | **[landet]** (stoppested, `stepFreeAccess`): UNKNOWN 53 743 (92,5 %), FALSE 2 229 (3,8 %), TRUE 881 (1,5 %), PARTIAL 5. På quay-nivå har bare 3 868 quays (3,8 %) en vurdering. Jernbanetorget: `UNKNOWN` på alle kvaier **[målt]** | ja, to felt (`stoppested.js`) |
| **Plattformens retning `compassBearing`** (Quay) | ja | **[landet]**: på 55 850 quays (54,8 %), 1 167 ugyldige verdier (utenfor 0–359); jevnt fordelt over de åtte kompassektorene (N 8 354, NØ 5 925, Ø 6 891, SØ 6 597, S 8 563, SV 5 955, V 6 957, NV 6 608). Betydningen (kjøretøyets retning eller plattformens) er **ikke undersøkt** | **nei** |
| Quay `privateCode` / `publicCode` / `description` | ja | **[landet]**: `privateCode` 87 %, `publicCode` 4,9 %, `description` 2,8 % (samsvarer med `kaiKode.js`: Ruters plattformnummer ligger i `privateCode`) | `publicCode` ja; `privateCode` via `kaiKode.js` |
| **Innganger**, AccessSpace, PathLink, NavigationPath | modellert | **0 i hele landet** (58 007 StopPlace i NeTEx-eksporten) og tomme for Jernbanetorget/Oslo S **[målt]** | nei |
| Plattformkode `publicCode` | ja | ja | ja |
| Koordinat per Quay | ja | ja | ja |

**Hva koordinaten betyr (N801 §4.7.4 [lest]):** for buss og trikk ligger Quay-punktet der første taktile ledelinje krysser fortauskanten (ellers ved fremste dør); for T-bane midt på perrongen langs retningen, én Quay per spor/retning (begge spor betjenes ofte fra samme perrong). Konsekvens: **avstand og retning fra brukeren til plattformen kan regnes**. **Rettelse (v1.218.794):** et tidligere utkast sa at plattformens orientering ikke finnes. Quay har feltet `compassBearing` (på 55 % av quays i landet); hva det betyr og hvor utfylt det er i landet er ikke målt. Utseende og hva som står rundt plattformen finnes fortsatt ikke.

## 4. Knutepunkter: nasjonale, regionale, lokale, mindre (spørsmål 3 og 4)
- **Enturs register har ingen slik klasse.** `weighting` sier noe om byttbarhet mellom steder, ikke om nivå. N801 §4.3 sier bare at «visse geografiske knutepunkt … i større byer der flere modaliteter møtes» bare kan endres av nasjonalt selskap **[lest]**: en forvaltningsregel, ingen klasse.
- **Klassen finnes i NVDB, med nøkkel til NSR, men dataene er tynne [målt 2026-12-30].** Vegobjekttype 42 «Kollektivknutepunkt» har egenskapen `Nivå` (id 10588) med tre verdier: *Nasjonalt* («reise lokalt, regionalt og til andre landsdeler»), *Regionalt* («lokalt og regionalt, til de nærmeste fylkene»), *Lokalt* («innen samme kommune og/eller fylke»), og `NSR_Stopplace_ID` (id 10956). I tillegg omstigning til buss/trikk/tog/rutebåt/ferje/fly/drosje, venterom, toalett, billettsalg, sykkel- og bilparkering, punkt- og flategeometri. Hentet med `datakatalog/api/v1/vegobjekttyper/42` og `vegobjekter/api/v4/vegobjekter/42?inkluder=egenskaper,lokasjon` (header `X-Client`).
- **Omfang:** bare **273** knutepunkter i hele landet. **Nivå er satt på 141 (52 %)**: 14 nasjonale, 57 regionale, 70 lokale; 132 mangler nivå. **NSR-id er utfylt på 43 (16 %)** i tre former (bare tall 32, `NSR:StopPlace:N` 10, «N/A» 1). Både nivå og id: 6 av 14 nasjonale, 12 av 57 regionale, 24 av 70 lokale. Fordeling per fylke: Vestland 62, Trøndelag 49, Akershus 35, Innlandet 26, Rogaland 21, Møre og Romsdal 17, Østfold 16, Agder 13, Oslo 9, resten få; Nordland og Finnmark nesten ingen.
- **Innholdet speiler vegnettet, ikke reisenettet.** NVDB registrerer bare knutepunkter der busslinjer bytter på vegnettet (Håndbok 123; mangler kriteriene, registreres i stedet *Holdeplassutrustning*). De 14 nasjonale er Oslo S, Åndalsnes stasjon, Molde trafikkterminal og ferjeleie, Molde lufthavn Årø, Kristiansund lufthavn, Trondheim lufthavn, Måløy ferjekai og terminal, Stryn rutebilstasjon, Aksdal terminal, «E6 Rygge», «Gvammen» og «Århus». Bergen, Trondheim S, Stavanger og Tromsø er ikke nasjonale her.
- **Konklusjon:** nivået kan ikke være en landsdekkende «regional betydning». Å vise «nasjonalt» på noen steder og ingenting på andre ville lese som en dom over resten. Høyst en tilleggsopplysning der id er bevist (43 steder). Ingen navn- eller avstandskobling er forsøkt for de 230 uten id.
- **Enturs egne signaler** (antall linjer, modi og avganger per stopp) er ikke koblet til dette og er et eget valg.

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
| **Regional betydning** | NVDB-knutepunktklasse (ikke Entur) | **undersøkt 2026-12-30: nøkkel finnes (`NSR_Stopplace_ID`), men bare 43 av 273 knutepunkter har den og 141 har nivå** (§4) | **utelatt**: dekker ikke landet; kan ikke vises uten å dømme resten |
| **Den konkrete plattformen** | Quay `publicCode` + koordinat | **finnes og brukes** | kode, retning og gangavstand fra brukeren (N801-punktet er stoppunktet); ikke plattformens utseende |

**Regler som følger av dette:** (1) en akse uten data tegnes ikke; (2) en akse tegnes aldri på en annen akses data (f.eks. «knutepunkt» ut fra antall linjer); (3) det som er antatt merkes; (4) plattformens retning til brukeren er avledet fra koordinat, ikke fra bilde.

## 9. Forslag til videre arbeid (hvert et eget valg; ingenting er bygd)
1. **Probe via GitHub Actions** (v1.218.793; **første kjøring 2026-12-30 ga gyldige enum-lister og felt, men ugyldige landstall**: paginering brukte `page`, Entur bruker `skip`+`count`, så de samme 500 radene ble hentet 400 ganger; rettet i v1.218.794 med dupliseringsvakt og `skip`/`count`. **Kjøring 2 (2026-12-30) ga gyldige landstall**, men loggen kuttet fylker, typer og eksempler, og leskur-fordelingen var feil lest; rettet i v1.218.795 med kompakt utskrift. **Kjøring 3 (2026-12-30) leverte fylker, typer, eksempler og TAG-verdier**, se «Forskjeller mellom fylker» nedenfor): `scripts/maal-stoppested-norge.mjs` + workflow «Stoppested-probe». Henter enum-listene fra OpenAPI og alle StopPlace i landet via REST (GraphQL er stengt for oss), og måler stoppestedstype, leskur/utstyr, `weighting`, tilgjengelighet, innganger, `keyValues` og alle observerte felt, totalt og per fylke (fylke leses fra svaret; finnes ikke fylkesfeltet, havner alt i «ukjent» og vi må bla fylke for fylke i en ny runde). Fire Oslo-steder (Jernbanetorget buss/trikk, Oslo S) leses i detalj. Svarformen er ikke sett: oppsummeringen er tolerant og en råprøve lagres. Tallene føres inn her etter kjøring.
2. **Les det som ikke ble nådd** når tilgang finnes: Enturs «To structure a stop» og NeTEx-profilens stops v1.5, N300 (gjeldende 512/513), V123 og NVDB-spesifikasjonen (knutepunktklassene i originaltekst), Ruters bussinfrastruktur-standard (utseende på holdeplassmast/leskur).
3. **NVDB-knutepunktklassene undersøkt (2026-12-30): finnes med NSR-nøkkel, men tynt** (§4). Regional betydning forblir utelatt. Åpent hvis noen drar i det: navn-/avstandskobling for de 230 uten id, eller betydning avledet av egne signaler.
5. **Første bygde steg (v1.218.800): stopptype i overskriften på Auto-tavla** (`src/stoppType.js`): ett dempet ord for stasjon/kai/havn/lufthavn/trikk, aldri for vanlige bussholdeplasser og aldri når navnet allerede sier det. Neste, hver for seg og bare positivt: leskur (lukket/åpent/sete), skilt 512 og plattformens retning (der Entur har oppgitt dem), og typen på tavleradene.
6. **Leskur og holdeplasskilt (v1.218.801)** (`src/plattformFakta.js`): på avgangsdetaljene, en dempet rad under avgang/ankomst: «leskur, åpent, med sitteplass · holdeplasskilt», for plattformen du skal til. Bare positivt, hentet fra samme registeroppslag som plattformkode og stopptype; kode 512 er holdeplasskilt (513/514 telles ikke); aldri «ingen leskur». Stopptype står også på tavlerader fra et annet stopp (v1.218.802). **Gjenstår: plattformens retning** — bevisst ikke bygd: `compassBearing` er ikke undersøkt (kjøretøyets kjøreretning eller retningen plattformen vender?), og en pil som kan peke feil vei, lik «mot stoppet»-pilen, bryter «si hva du ikke vet». Bygges etter en måling mot ekte kjøreretning: **måling bygd (v1.218.803, `scripts/maal-retning.mjs`, workflow «Retning-probe»), resultat (2026-12-31, to kjøringer med like tall):** retningstallet er **kjøreretningen**, ikke retningen plattformen vender. Av 221 avklarte plattformer ligger 89,1 % i sektoren «samme» (77 % innenfor ±22,5°), tvers-høyre 4,5 %, tvers-venstre 5,0 %, motsatt 1,4 %. Per type: T-bane 59 av 60 avklart, 91,5 % samme; trikk 53 av 60, 94 % samme; buss 109 av 300 avklart, 85,3 % samme. **Begrensning:** 196 av 420 (191 av 300 busstopp) ga «uten neste stopp», årsaken er ikke målt; landet-tallet er dominert av Oslo (109 av 221), og hvert fylke utenom Oslo/Akershus/Trøndelag har under 30 avklarte (bare pekepinner, i samme retning). **Konklusjon:** en retningspil på plattformraden er forsvarlig, og må hete «bussen kjører mot …», ikke «plattformen vender mot»; ingen pil der registeret mangler tallet (45 % av plattformene, nesten ingen jernbane). Pilen er ikke bygd. **Årsak til «uten neste stopp» (v1.218.805):** proben teller nå seks årsaker per plattform (ingen avganger / turen mangler kall / plattformen ikke på turen / siste stopp / neste stopp under 30 m / ukjent plattform i JP); resultat ikke kjørt ennå. **Resultat (2026-12-31):** 185 av 201 manglende er «ingen avganger» (plattformen har ingen avgang de neste 24 timene: registeret har mange plattformer uten trafikk), 16 «turen mangler kall» (bare buss, mest Finnmark 8 og Buskerud 4), 2 «ukjent plattform i JP» (Oslo-trikk); ingen siste stopp, id-forskjell eller under 30 m. Hypotesen om manglende `date` forklarer altså høyst 16 av 201. Blant plattformer MED avganger (233) ga 216 en kurs (93 %). **Lav dekning er dermed døde plattformer, ikke en målefeil**; appen viser bare plattformer med avganger. Ikke målt: andelen av aktive plattformer som har retningstall (54,8 % er over alle). Kjøringene avviker litt (216 mot 221 avklarte) fordi avgangene avhenger av starttidspunktet. Metode: kompasskurs fra plattformen til neste stopp (over 30 m unna) på avgangenes turer som uavhengig fasit; d = retningstall − kurs i fire sektorer (samme / tvers-høyre / motsatt / tvers-venstre) og åtte kasser; seedet utvalg (20 busstopp per fylke, 60 trikk- og 60 T-baneplattformer); turer som spriker over 90° er «uavklart»; tolkning bare med ≥ 60 % i én sektor og minst 30 avklarte plattformer. Svakhet: kurs mot neste stopp er en grov kjøreretning.
4. **Betydning fra egne signaler: målt 2027-01-05-vinduet, kjørt 2026-12-31 (v1.218.798/799): skiller ikke godt nok, forblir utelatt.** `scripts/maal-stopp-trafikk.mjs` målte distinkte linjer, transportmåter og avganger (neste tirsdag 07–09 og 20–22, Oslo-tid, tak 100) for 42 NVDB-knutepunkter med NSR-id (fasit) og 300 seedede vanlige bussholdeplasser (20 per fylke).

   | felt | fasit over kontrollens p90 | kontroll over fasitens median | lesning |
   |---|---|---|---|
   | linjer | 55 % | 3 % | middels: nesten halvparten av knutepunktene ser ut som vanlige stopp |
   | transportmåter | 73 % | 0 % | **sirkulært**: kontrollen er bare `ONSTREET_BUS` (alltid 1 modus), så alt med to modi «vinner» |
   | avganger morgen | 13 % | 20 % | skiller ikke |
   | avganger kveld | 13 % | 25 % | skiller ikke |

   Fasit samlet: median 8 linjer (p10–p90 2–19), 2 modi, 8 avganger morgen; kontroll: 2 linjer (1–6), 1 modus, 3 avganger. Per nivå (små utvalg): nasjonalt 15 linjer (5 steder), regionalt 10 (11), lokalt 4 (23).
   - **Avganger måler byen, ikke stedet:** kontroll-Oslo har median 23 avganger om morgenen (tak nådd), mens fasitens Måløy ferjekai har 1 og Stryn rutebilstasjon 10. Et vanlig bussstopp i Oslo «slår» et nasjonalt knutepunkt i bygda.
   - **Fasiten er snever:** 42 steder, nesten bare Vestland og Trøndelag, mest ferjekaier, skysstasjoner og terminaler på vegnettet. Oslo S, Bergen, Stavanger og Tromsø er ikke med. To fasitsteder ga ingen svar (Molde lufthavn Årø, Hell stasjon) og Grong stasjon ga 0. Trondheim S (regionalt): 28 linjer, 100 avganger (tak).
   - **Konklusjon:** betydning kan ikke vises som utsagn om stedet; linjer skiller delvis, men ikke bevist. Akse 4 forblir **utelatt**. Åpent, bare hvis noen drar i det og med pull først: (a) en ren faktalinje «N linjer · buss og tog» på stopperaden (informasjon, aldri sammenlignet mellom steder); (b) en relativ måling mot nabostopp innen ca. 1 km; (c) en bredere fasit.
4. **Mål OSM-dekning** via `ref:nsrq` i Oslo (egen datakilde-vurdering, ikke innført).
5. **Deretter, og først da:** vurder hvor mye av Reisekortet som trenger noe utover tekst. Pull før build (`docs/produktretning.md`).

## 10. Rettelse til forrige notat
`docs/stoppested-visuell-gjenkjenning.md` (konsept og SVG-prototype, parkert og ikke levert) hadde egne «arketyper». Disse er ikke standardiserte; erstattes av aksene i §8, og «dokumentert/antatt/ukjent» skal følge kildestatusen over.

## Funn fra probekjøringen 2026-12-30 (også rettelser)
`keyList.keyValue[]` (ikke `keyValues`) er nøkkelfeltet; `topographicPlaceRef` er en kommunereferanse (`KVE:TopographicPlace:NNNN`, fylke = to første siffer), ikke et navn; CORS er åpent (`Access-Control-Allow-Origin: *`); REST-lista svarer uten nøkkel; innganger, tilgangsrom og gangforbindelser er 0 også i utvalget. Landstallene kom i kjøring 2 (se §9 punkt 1). `keyList` inneholder **ingen knutepunktklasse**: de vanligste nøklene er `imported-id` (54 149), `IS_PARENT_STOP_PLACE` (58 121), `VERSION_COMMENT` (36 671), `TAG-n-idReference/name/created/removed` (ca. 4 900 stopp har TAG-0), `iffCode`/`uicCode`/`jbvCode` (jernbane), `merged-id`; **verdiene til `TAG-n-name` er målt (kjøring 3) og er interne redigeringsmerker, ikke knutepunktklasser**: `adm_koordinat` 2 595, `adm_navn` 1 221, `adm_gruppering` 516, `atb_endringtp10` 229, `inn_stopp` 144, `adm_varsling` 117, `kol_koordinat` 110, `kol_navn` 87, `adm_modalitet` 72, `bnr_quality` 64, `svv_posisjon` 53 m.fl. Nasjonalt/regionalt/lokalt knutepunkt finnes altså **ikke** i NSR-feltene vi har lest; klassen må hentes fra NVDB. Innganger, tilgangsrom, gangforbindelser og polygon: 0 i hele landet.

## Forskjeller mellom fylker og typer (kjøring 3, [landet])
Registerets fyllegrad varierer mer enn noe annet i dataene. **Å anta «feltet finnes» eller «feltet mangler» for hele landet er feil begge veier.**

| fylke | stopp | plattformretning | leskur | `publicCode` | trinnfri kjent (stopp) |
|---|---|---|---|---|---|
| Oslo | 1 272 | 71 % | 4 % | 23 % | 33 |
| Rogaland | 3 211 | 93 % | 42 % | 43 % | 32 |
| Buskerud | 2 633 | 88 % | 9 % | 2 % | **2 209 (84 %)** |
| Akershus | 3 369 | 78 % | 5 % | 6 % | 286 |
| Østfold | 2 282 | 83 % | 3 % | 2 % | 28 |
| Møre og Romsdal | 3 953 | 68 % | 20 % | 1 % | 1 |
| Vestland | 9 136 | 29 % | 9 % | 2 % | 74 |
| Trøndelag | 5 930 | 33 % | 3 % | 2 % | 77 |
| Nordland | 4 126 | 57 % | 2 % | 1 % | 33 |
| Troms | 5 251 | **9 %** | 4 % | 1 % | **0** |
| Finnmark | 1 041 | 49 % | 5 % | 2 % | 178 |
| Innlandet / Vestfold / Telemark / Agder | 6 955 / 2 004 / 1 932 / 4 309 | 62 / 86 / 83 / 67 % | 4 / 4 / 3 / 10 % | 2 % | 58 / 15 / 13 / 33 |

Rogaland har leskur på 42 % og Nordland på 2 %: det er sannsynligvis forskjell i registrering, ikke i antall leskur. `privateCode` er lavt i Nordland (40 %), Agder (51 %) og Vestland (68 %). Koder fra før 2024 (01–25, til sammen ca. 500 stopp, mange `RAIL_STATION`) og 173 stopp uten kommunereferanse står for seg og er ikke fylkesfordelt.

**Per stoppestedtype:** `METRO_STATION` (101): `publicCode` 99 %, retning 94 %, 80 % har overordnet sted. `ONSTREET_TRAM` (148): retning 55 %, `publicCode` 23 %, 80 % har overordnet sted. `RAIL_STATION` (556): `publicCode` 87 %, **retning 0 %**, trinnfri tilgang kjent for 356 (64 %), 71 % har overordnet sted. `BUS_STATION` (224): `PREFERRED_INTERCHANGE` på 116 (52 %), leskur 18 %, retning 34 %. `FERRY_STOP` (668): retning 7 %, `publicCode` 5 %. `TRAM_STATION` og `FERRY_PORT`: 0 stopp. **Vekting betyr noe først på stasjonsnivå**: bare `BUS_STATION` har en tydelig andel `PREFERRED_INTERCHANGE`.

**Overordnede steder (Oslo-eksempler):** Jernbanetorget (`NSR:StopPlace:58366`) har ingen egen type, ingen quays og minst seks barn (fem `ONSTREET_BUS`, én `ONSTREET_TRAM`, samt flere); Oslo S (`59872`) har barna 337 (`RAIL_STATION`) og 2 (`ONSTREET_BUS`). Overordnet sted er altså en gruppe, ikke et sted med plattformer. 1 101 slike har ingen type (1,9 % nasjonalt, 14 % i Oslo).

## Ikke verifisert i hele notatet
Relativ trafikkmåling mot nabostopp og en bredere fasit (Oslo S m.fl. mangler) er ikke forsøkt; NVDB-knutepunktene er et øyeblikksbilde (kan fylles ut senere); hvilke av de 230 uten NSR-id som er samme sted som hvilke NSR-steder; Alt merket [utdrag] og [ikke nådd]; hvilke andre skiltkoder enn 512 som finnes; hva `compassBearing` betyr; om tallene per fylke speiler registerets fyllegrad eller virkeligheten (se «Forskjeller mellom fylker»); hva `compassBearing` betyr; utfylling i Oslo og per fylke; gjeldende N300-nummer; om Linje har egne ikoner for stoppested/plattform/leskur (ikke undersøkt); Bane NOR og fylkeskommunale standarder.
