# Onboarding-evalueringsloop (levende dokument)

Bestilt (2026-12-12): en loop som kontinuerlig vurderer om det vi bygger bidrar til et helhetlig, **innebygd** onboardingkonsept — brukeren skal oppdage, forstå og få nytte, uten opplæringsskjermer eller overforklaring.

    Kartlegg → Evaluer → Identifiser friksjon → Foreslå → Verifiser → Evaluer på nytt

**Hva dette dokumentet er ikke:** en måling. Appen har ingen telemetri og sandkassen har ingen ekte brukere. Dommene under er *ekspertvurdering mot koden, testene og skjermbilder* (kognitiv gjennomgang). Reell validering er at noen bruker appen første gang, observert — be om det per runde.

**Bundet til koden:** `tests/onboardingEvaluering.test.js` krever en rad i inventaret for hver `v-*`-visning i `index.html` og hver skjerm i `MENY_SKJERMER`. Ny skjerm uten rad = rød test. Scenariotester: `tests/onboarding/reisene.test.js`.

## Prinsipper (fra bestillingen)
Onboarding er mikrotekst, tomtilstand og neste steg *der funksjonen bor*, aldri en separat skjerm. Introduser bare det som er relevant for situasjonen. «Fungerer teknisk» er ikke «brukeren finner den, forstår den og får verdi av den». Portvakt: PULL (`docs/produktretning.md`) — ikke bygg det ingen drar i.

Sjekkliste per funksjon: **finner** hun den uten å lete? **forstår** hun hva den gjør og hvorfor *her*? **verdi**: vet hun hva hun kan gjøre videre, og hører den til situasjonen hun er i? Introduserer den noe bare fordi det finnes → fjern.

## Brukerreisen (personas × faser)
| persona | møte | forstå | komme i gang | vane |
|---|---|---|---|---|
| **A. ny, GPS ja** | åpner lenke (SMS/Safari); startskjerm Reisekort (standard) | stedspanel + velkomstlinje «slik leser du tavla» (`ui/stedVelger.js`, én gang) | trykker en avgang; Velg rute / Auto-rute i menyen | Hjem fylles av vaner; profilspørsmål/faste stopp |
| **B. ny, GPS nei/avslått** | stedstjeneste-steg (`onboarding.js`) | forklart plattformsspesifikt | Velg rute (skriv fra/til) | — (ingen vaner uten posisjon) |
| **C. eksisterende, etter oppdatering** | ny meny (Hjem · Velg rute · Auto-rute · Reisekort), uendret startskjerm | **ingen hint om hva som er nytt** (F3) | bruker som før | oppdager Hjem/skjul bare ved å lete |
| **D. midt i en reise** | åpner på reisen (landingChoice: journey først) | pågående-stripe, Underveis | — | intervju ved avstigning |

## Funksjonsinventar
Dom: ✔ ok · ◐ delvis · ✘ svikter. Kolonner: funksjon · første møte · utløst av · neste steg · finner · forstår · verdi · evidens. (Runde 1, v1.218.483.)

| funksjon | første møte | utløst av | neste steg | finner | forstår | verdi | evidens |
|---|---|---|---|---|---|---|---|
| `v-hjem` Hjem | menyknapp 1; valgfri startskjerm | alltid (bør være oversikten) | trykk strekning → åpner rute | ✔ | ✔ tom for ny bruker (F1) og reiser viser bytte + transportmidler (v1.218.485) | ◐ fylles først etter turer | `tests/hjem`, `tests/onboarding/reisene.test.js` |
| `v-settings` Velg rute | menyknapp 2; «Velg rute» fra tom Hjem (F1) | du vet hvor du skal | fra/til → avganger | ✔ | ✔ | ✔ | `tests/dinRute.test.js` |
| `v-autorute` Auto-rute | menyknapp 3 | du står ved et stopp | «du er her · hvor skal du?» | ◐ navnet forklarer ikke forskjellen fra Velg rute (F4) | ✔ (v1.218.490: avganger du ikke rekker er foldet bort, som i Reisekort) | ✔ | `docs/onboarding-forslag.md` |
| `v-reisekort` Reisekort | menyknapp 4; standard startskjerm | du står ved et stopp | trykk avgang | ✔ | ◐ (F4) | ✔ | `tests/reisekort*.test.js` |
| `v-autokort` Auto-kort | valgfri i meny | som Reisekort | — | ✘ ligger bak menyvalg uten hint (F5) | ◐ | ◐ | `src/ui/reisekort.js` |
| `v-autotavle` Auto-tavle | valgfri i meny | stedet du er ved | rad → detaljer | ◐ (F5) | ✔ velkomstlinje | ✔ | `docs/auto-tavle-logikk.md` |
| `v-auto` Auto-reise | valgfri/legacy | reise pågår/gjettes | bekreft linje | ◐ | ✔ | ✔ | `tests/linjeSvar.test.js` |
| `v-reise` Reise (testere) | Innstillinger → startskjerm/meny | — | — | ✘ bevisst skjult (testere) | — | — | `docs/reise/` |
| `v-board` Rute/tavle | Velg rute → søk | fra/til satt | velg avgang | ✔ | ✔ | ✔ | `tests/board*.test.js` |
| `v-selected` Valgt avgang | trykk på rad | avgang valgt | «jeg er på vei» | ✔ | ✔ | ✔ | `tests/selected*.test.js` |
| `v-track` Underveis | menyknapp når reise pågår | reise startet | stopp foran / av | ✔ | ✔ | ✔ | `src/views/track.js` |
| `v-saved` Lagret | fra Hjem («Vis alt», reiseplan) | du har lagret noe | åpne reise | ◐ nås bare fra Hjem/valgfri meny | ◐ | ✔ | `tests/saved*.test.js` |
| `v-leisure` Fritid/Utforsk | valgfri meny | helg / «hva er i nærheten» | «reis dit» | ◐ (F5) | ✔ | ✔ | `src/views/leisure.js`, `explore.js` |
| `v-pakker` Utflukt | Innstillinger → Utflukt; lenke fra Utforsk | planlegger en dag ut | pakke → reiseplan | ✘ bare via Innstillinger (F5) | ✔ | ✔ | `docs/pakker.md` |
| `v-prefs` Innstillinger | ⚙ i menyen; profilknapp på Hjem | vil endre noe | endre → effekt | ✔ | ◐ «lær av meg»-valg uten hva-får-jeg (F6) | ◐ | `src/views/settings.js` |
| `v-prefs-test` Test og måling | Innstillinger (testere) | — | — | bevisst skjult | — | — | `docs/driftmaling.md` |
| `v-bytte` Bytte | valgfri meny | bytte underveis | — | ◐ (F5) | ✔ | ✔ | `src/views/ettBytteVisning.js` |

## Friksjonslogg
Alvor 1–3 (3 verst) × hvor ofte (1–3) / kostnad (1–3). Status: åpen · rettet (versjon) · parkert.

| id | friksjon (evidens) | alvor×ofte/kost | tiltak | status |
|---|---|---|---|---|
| F1 | Hjem for en ny bruker sa «dukker opp etter hvert» uten vei videre — blindvei (`views/hjem/index.js`) | 2×3/1 | tomtilstand med forklaring + knapp «Velg en rute» (navTo `v-settings`) | **rettet v1.218.483** |
| F2 | Innstillinger sa «Appen viser opptil tre valg» mens `MENY_MAKS`=5 (`index.html`) — to steder som skulle være enige | 1×2/1 | tallet leses fra `MENY_MAKS` | **rettet v1.218.483** |
| F3 | Eksisterende bruker møter ny meny/startskjerm etter oppdatering uten hint om hva som er endret | 2×3/2 | hypotese: én linje «Ny: Hjem …» én gang, bare for ikke-nye profiler (`erNyBruker`=false), forsvinner ved bruk | åpen — neste runde |
| F4 | «Velg rute» / «Auto-rute» / «Reisekort» er tre innganger til lignende ting; navnene forklarer ikke når man bruker hva | 2×3/3 | må løses som informasjonsarkitektur (færre/tydeligere navn eller undertekst i menyen) — krever beslutning | åpen |
| F5 | Auto-kort, Auto-tavle, Utflukt, Fritid, Bytte ligger bak menyvalg/Innstillinger; ingen situasjon peker dit | 2×2/2 | kontekstuell lenke der relevant (f.eks. Utforsk fra Hjem i helg; Utflukt fra Fritid — finnes én vei alt) | åpen |
| F6 | «Lær av meg»-funksjoner (profilspørsmål, faste stopp, linjesvar, vaner) forklarer ikke hva brukeren får igjen | 2×2/2 | én setning «hva får du» i hvert spørsmåls egen kontekst; ikke nye skjermer | åpen |
| F8 | Reise (testerskjermen) foreslår ikke reiser med bytte; Reisekort «hjemover»/«alle» gjorde det ikke heller (Reisekort v1.218.487, Reise v1.218.488) | 2×2/3 | bytte-rader i Reisekort og Reise | **rettet v1.218.488** |
| F9 | «Strekninger på Hjem» (og «Mest brukt») listet strekninger bruker aldri har reist (startet, ikke bekreftet) | 2×3/1 | `routeShortcuts` og Nylige teller bare bekreftet reise | **rettet v1.218.494** |
| F10 | «Beste stopp herfra» (overskrift) og anbefalt avgang pekte på ulike stopp; ankeret kunne ikke bytte til et bedre, lenger unna stopp | 3×3/2 | én regel: overskrift = anbefalt avgangs stopp; `pickStop` rettet | **rettet v1.218.495** |
| F11 | «Sjekk reisen frem i tid»: grensene (2/15/+15 min) kan ikke justeres i panelet | 1×2/1 | felter for min/maks bytte og reisetid i panelet | åpen |
| F12 | «Sjekk reisen frem i tid»: et svar med bare én etappe ble vist som «går» (kun siste etappe sjekket) | 1×3/1 | kjedesøk per etappe, krav om alle etapper, per-etappe-status | rettet 1.218.497 |
| F13 | Sjekk-panelet på Hjem/Lagret kunne ikke lukkes (ingen Lukk, ingen Esc) | 2×3/1 | Lukk ✕ 44 px, Esc, fokus inn/ut, trykk igjen lukker | rettet 1.218.499 |
| F14 | Hjem: ingen vei å fjerne en strekning/reise bruker ikke vil ha der (måtte via Innstillinger) | 2×3/2 | hold inne → Fjern fra Hjem / Avbryt + Angre | rettet 1.218.500 |
| F15 | Sjekk-panelet flyter ut av rammen på smal telefon | 3×3/1 | `minmax(0,1fr)` + `min-width:0`, målt 0 utenfor | rettet 1.218.500 |
| F16 | Velg rute: via-stopp ga tom liste uten forklaring | 3×3/2 | tomt via-svar → lett søk → via-kjede → ærlig beskjed | rettet 1.218.501 (ikke bevist mot ekte Entur) |
| F17 | Reiseplan: én reise med tre etapper fylte skjermen; mange reiser × mange etapper var uoversiktlig | 3×3/2 | foldbare reiser (neste åpen), fullførte samlet, søk fra 6, kompakte etapper | rettet 1.218.502 (gruppering på dag gjenstår) |
| F18 | «Dine reiser»: en reise måtte ha en dato eller gjentakelse; generiske reiser («en gang, ikke fast») fantes ikke og falt ned i Fullførte | 2×3/2 | generisk reise: ingen tid, aktualiser som enkeltreise eller sett på ukedager | rettet 1.218.503 |
| F19 | Generisk reise måtte lages i to steg (lagre konkret, så gjøre generisk) | 2×2/1 | «ta vare på som generisk» i avgangsdetaljer og sjekk-panelet | rettet 1.218.504 |
| F20 | Ordet «generisk» kan være fremmed for en ny bruker (title-tekst forklarer, ingen synlig forklaring på knappen) | 1×2/1 | vurder «ta vare på uten dato» som knappetekst etter bruk | åpen |
| F21 | Hjem-kortet viste gammel type/tid mens panelet var åpent etter en endring | 2×2/1 | oppdater bare kortet (`oppdaterKort`), ikke full tegning | rettet 1.218.505 |
| F22 | Hjem «Dine reiser»: ett trykk åpnet hele sjekk-panelet for det enkle spørsmålet «når kan jeg ta denne nå?» | 3×3/2 | trykk = første mulige reise (hurtigsvar), hold → Åpne og endre | rettet 1.218.510 |
| F23 | Hjem «Mest brukt» endret seg nesten aldri (livstidssummer, +5 for stjerne, ingen tid/sted) | 2×3/2 | nylig vektet + situasjon + «grunn»-linje | rettet 1.218.511 (tall er hypoteser) |
| F24 | Reisekort: «hvor langt»-filter tømte lista når stedene var ukjente, og sa «ingen avganger herfra går bare nært» (usant) | 3×3/2 | ukjent filtreres aldri bort; notat «vist uansett» | rettet 1.218.514 (årsak til manglende endestopp ikke undersøkt) |
| F25 | Reisekort: «mot sentrum» forsvant fra hurtigvalgene (T3 fra Mortensrud sto under «andre») uten forklaring | 3×3/2 | knappen står alltid; ukjent retning ≠ «andre»; vises under mot sentrum | rettet 1.218.515 (årsak til manglende stoppliste ikke funnet) |
| F26 | Chipreglene fantes i to kopier (Auto-tavle og Reise) og drev fra hverandre; gårsdagens rettelser nådde bare den ene | 3×2/2 | én modell `retningsvalg.js` + paritetstest | rettet 1.218.516 |
| F27 | «Mot sentrum» fantes bare i 18 byer; resten av landet fikk ingen retning å velge | 2×3/2 | reservesentrum fra geokoderen (≤ 25 km), områdene først uten sentrum | rettet 1.218.517 (reserven ikke prøvd mot ekte API) |
| F28 | Lagret retnings-/rekkeviddevalg overlevde økter uten å vises og kunne gi tom liste neste dag | 3×2/1 | 12 t levetid, «husk», «nullstill», lært rekkefølge | rettet 1.218.518 (tall er hypoteser) |
| F29 | «Hjemover» krevde et skjema i innstillingene før første bruk, selv der vanene viser hvor hjem er | 2×3/2 | bunnark «Er … hjemme?» fra vanene (ja/nei, huskes) | rettet 1.218.519 (tall er hypoteser) |
| F7 | Styring av «Mest brukt» (skjul/slett) finnes bare i Innstillinger og kan ikke oppdages fra Hjem | 1×2/2 | liten «Tilpass»-lenke i Mest brukt-overskriften → Innstillinger-seksjonen | åpen |

Prioritert neste: **F3 → F7 → F6 → F5 → F4** (F4 er størst og krever en beslutning fra deg om navn/inngang).

## Iterasjonslogg
| runde | versjon | gjort | vurdert på nytt |
|---|---|---|---|
| 1 | 1.218.483 | Instrument (dette dokumentet + bindingstest + scenariotester). Kartla persona × fase, 17 skjermer, 7 friksjoner. Rettet F1 og F2 (tester først, begge røde før rettelse). | Hjem: finner ✔ forstår ✔ (tom) verdi ◐ (avhenger av turer). |
| 2 | 1.218.484 | Loopen gjort permanent: regel i AGENTS.md, port (test), skill `/onboarding-sjekk`, PR-mal. | — (ingen ny brukerflate) |
| 3 | 1.218.485 | Hjem: reiseplan-kort viser bytte og alle transportmidler fra kjeden (rapportert med skjermbilde). | `v-hjem` forstår ◐→✔. |
| 4 | 1.218.486 | Kartsymbolet i Reise/Reisekort viser stoppnavn fra samme trinn som gåtid; revisjon av alle kart i kartregler.md. | `v-reisekort`/`v-reise` forstår ◐→✔. |
| 5 | 1.218.487 | Bytte-forslag for hjemover og «alle» i Reisekort/Auto-kort; slakere kriterium (F8). | `v-reisekort` verdi ◐→✔. |
| 6 | 1.218.488 | Bytte-rader i Reise (hjemover/mot sentrum/alle), samme regler som Reisekort (F8). | `v-reise` verdi ◐→✔. |
| 7 | 1.218.489 | Reise: bytte-reiser kan være «anbefalt»; søkefeltet søker med bytte (ingen «åpne Auto-reise»-blindvei). | `v-reise` verdi ✔. |
| 8 | 1.218.490 | Auto-rute: «avganger du ikke rekker» foldes bort som i Reisekort. | `v-autorute` forstår ◐→✔. |
| 9 | 1.218.491 | Avgangssted endret: ⚠ foran det nye stedet, tider for det nye stedet, forklaring foldet under trekanten. | `v-reisekort` forstår ◐→✔. |
| 10 | 1.218.492 | «Avgangssted endret» likt på alle skjermer (Rute, avgangsdetaljer, Auto-reise, Reisekort, Reise). | konsistens: lært ett sted, forstått alle. |
| 11 | 1.218.493 | Retningsvalget før anbefalt-kortet i Reisekort og Reise. | `v-reisekort`/`v-reise` forstår ◐→✔. |
| 12 | 1.218.494 | Hjem og skjul-lista: bare reiste strekninger (F9). | `v-hjem` forstår ◐→✔, verdi ✔. |
| 13 | 1.218.495 | «Beste stopp herfra» samkjørt med anbefalt avgang (F10). | `v-reisekort` forstår ◐→✔, verdi ✔. |
| 14 | 1.218.496 | Lagret: sjekk om en reise med bytter går frem i tid + reiseflyt-dokument. | `v-saved` verdi ✔, finner ◐ (F11). |
| 15 | 1.218.497 | Sjekk reisen: etappe for etappe, kjedet med bytte-margin; «annen reise» og «brudd» sies høyt. | `v-saved` verdi ✔ (finner ◐ F11). F12 rettet. |
| 16 | 1.218.498 | Hjem «Dine reiser»: trykk = sjekk fra nå; Avgang / Ankomst innen valgt tid. | `v-hjem` finner ✔, verdi ✔ (mal med ukedager gjenstår). |
| 17 | 1.218.499 | Panelet kan lukkes (✕/Esc/fokus); reisen kan gjentas på ukedager («spilleliste»). | `v-hjem`, `v-saved` ✔. F13 rettet. |
| 18 | 1.218.500 | Hjem: hold inne for å fjerne (+ Angre, hint); sjekk-panelet i ramme. | `v-hjem` finner ✔ (hint), verdi ✔. F14, F15 rettet. |
| 19 | 1.218.501 | Velg rute: via gir reiser (kjede) eller en ærlig forklaring, aldri stille tom liste. | `v-settings` verdi ✔. F16 rettet. |
| 20 | 1.218.502 | Reiseplan skalerer: foldbare reiser, fullførte samlet, søk. | `v-saved` verdi ✔. F17 rettet. |
| 21 | 1.218.503 | Generisk reise: Type-valg (Generisk/Gjentas) i panelet, aktualiser som enkeltreise. | `v-hjem`, `v-saved` ✔. F18 rettet. |
| 22 | 1.218.504 | Ny reise kan lagres som generisk (avgangsdetaljer, sjekk-panel). | `v-selected`, `v-saved` ✔; F19 rettet, F20 åpen. |
| 23 | 1.218.505 | Hjem-kortet oppdateres med en gang. | `v-hjem` ✔; F21 rettet. |
| 24 | 1.218.510 | Dine reiser: trykk = første mulige reise (fra posisjon + gangtid), hold = meny → panel. | `v-hjem` finner ✔, verdi ✔; F22 rettet. |
| 25 | 1.218.511 | Mest brukt: nylig vektet + situasjon, med grunn-linje. | `v-hjem` ✔; F23 rettet. |
| 26 | 1.218.512 | Mest brukt: tellinger fjernet fra kortene (bare grunn: passer nå, stjernemerket, starter nær deg). | `v-hjem` ✔. |
| 27 | 1.218.514 | Hvor langt: ukjent sted filtreres ikke bort; sann tom-melding. | `v-auto`/`v-reise` ✔; F24 rettet. |
| 28 | 1.218.515 | Mot sentrum står alltid; ukjent retning merkes i stedet for å havne i «andre». | `v-auto` ✔; F25 rettet. |
| 29 | 1.218.516 | Retningschips: én modell for Auto-tavle og Reise, alltid synlige, tom ≠ borte, ukjent filtreres ikke. | `v-auto`, `v-reise` ✔; F26 rettet. |
| 30 | 1.218.517 | Reservesentrum utenfor de 18 byene; områder før «mot sentrum» når sentrum er ukjent. | `v-auto`, `v-reise` ◐; F27 rettet (uprøvd mot API). |
| 31 | 1.218.518 | Kortlevd retningsvalg + husk/nullstill + lærende chip-rekkefølge. | `v-auto`, `v-reise` ✔; F28 rettet. |
| 32 | 1.218.519 | Foreslå hjem fra vanene (ark, ja/nei, nei huskes). | `v-auto`, `v-reise` ✔; F29 rettet. |
| 33 | 1.218.520 | Retningsfolden og «avganger du ikke rekker» festes øverst i Reisekort. | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 34 | 1.218.521 | Glipe over festet filterlinje dekket. | `v-auto` ✔; ingen ny friksjon. |
| 35 | 1.218.522 | Luft over festet filterlinje trekkes bort (måling + negativ margin). | `v-auto` ✔; ingen ny friksjon. |
| 36 | 1.218.523 | Kartmenyen for linjer skalerer (tak = synlig kartflate, flere kolonner). | `v-auto`, `v-board` ✔; ingen ny friksjon. |
| 37 | 1.218.524 | Hjem: «Fra → Til» likt i Mest brukt, Dine reiser og Nylige. | `v-hjem` ✔; F: to lesemåter rettet. |
| 38 | 1.218.525 | «Beste stopp» regnes ferdig før svaret endres (felles port). | `v-auto`, flater som bruker besteStoppNå ✔; ingen ny friksjon. |
| 39 | 1.218.526 | Knapper over festet linje kuttes ikke (lapp og negativ margin fjernet). | `v-auto` ✔; F: valgt-sted-knapper skjult rettet. |
| 40 | 1.218.527 | Luft under festet linje; 4 px dekning mot sticky-etterslep. | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 41 | 1.218.528 | Egen kant øverst i rullefeltet dekker glipen over festet linje. | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 42 | 1.218.529 | Statisk dekning fra topplinja mot glipen i Hjem-skjerm-appen. | `v-auto` ✔; ingen ny friksjon (iOS Hjem-skjerm uprøvd). |
| 43 | 1.218.530 | «Andre alternativer» festes under «N avganger du ikke rekker». | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 44 | 1.218.531 | Ingen gummibånd i Reisekort-lista (linja følger ikke med ved nedtrekk). | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 45 | 1.218.532 | Filterlinja og «ikke rekker» flyttet til den faste toppen (ingen sticky, ingen glipe). | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 46 | 1.218.533 | Trykk på reise = Auto-rute utfylt; hurtigsvaret i hold-menyen. | `v-hjem` ✔; ingen ny friksjon (uprøvd på telefon). |
| 47 | 1.218.534 | Nylige fylles av åpnede ruter (merket «åpnet»); Mest brukt urørt. | `v-hjem` ✔; F: Hjem sto stille uten bekreftede reiser rettet delvis. |
| 48 | 1.218.535 | Åpnede ruter teller i Mest brukt (frecency: antall × 0,4 × snitt-ferskhet av siste 10 åpninger). | `v-hjem` ✔; ingen ny friksjon (vekter uprøvd). |
| 49 | 1.218.536 | «Andre alternativer» snapper under den faste toppen (scroll-snap proximity). | `v-auto` ✔; ingen ny friksjon (iOS uprøvd). |
| 50 | 1.218.537 | Anbefalt-kortets margin og begrunnelse foldet (tonen synlig i summary). | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 51 | 1.218.538 | Avgangstiden («går HH:MM») fremhevet i radene. | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 52 | 1.218.539 | 77 sentra: nye byer/tettsteder, lokale satellitt-sentra, Oslo som område. | `v-auto`, `v-reise` ✔; ingen ny friksjon (koordinater uverifisert mot Entur). |
| 53 | 1.218.540 | Satellitter og nabobyer får storby: Oslo-retningen bevares for pendlere. | `v-auto`, `v-reise` ✔; ingen ny friksjon (koblinger uverifisert mot ekte data). |
| 54 | 1.218.541 | Sentrumspunktene sjekket mot Entur (76/77 innen 1 km; Os rettet i skriptet; 0 avvik). | Ingen brukerflate. |
| 55 | 1.218.542 | Gangtiden i selve anbefalingskortet (Reisekort-iterasjon 1). | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 56 | 1.218.543 | Margintallet i den lukkede folden (Reisekort-iterasjon 2). | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 57 | 1.218.544 | Klokkeslettet du må gå i anbefalingskortet (Reisekort-iterasjon 3). | `v-auto` ✔; friksjon: første plassering (under MIN) overlappet tekst, rettet; uprøvd på telefon. |
| 58 | 1.218.545 | Kartet støtter anbefalingen: kortets valg markert, andre stopps «gå om» tonet ned (Reisekort-iterasjon 4). | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 59 | 1.218.546 | Alternativer viser forskjell i gange mot anbefalt (Reisekort-iterasjon 5). | `v-auto` ✔; friksjon: «ca.» mangler på alternativers gangtid (anslått ≠ målt); uprøvd på telefon. |
| 60 | 1.218.547 | Gangtiden står én gang: bort fra topplinja når anbefalt-kortet har den (Reisekort-iterasjon 6). | `v-auto` ✔; ingen ny friksjon (uprøvd på telefon). |
| 61 | 1.218.548 | Responsen: lista og toppen skrives ikke på nytt når de er uendret — trykk over et tikk går ikke tapt (Reisekort-iterasjon 7). | `v-auto` ✔; friksjon F: mistede trykk ved tikk (rettet); rate uprøvd på telefon. |
| 62 | 1.218.549 | Kartvakten: kortets anbefaling i tegnenøkkelen — markeringen står ikke gammel (Reisekort-iterasjon 7b). | `v-auto` ✔; friksjon: brikketekster uten minuttledd ved valgt reise (observert, ikke rettet); uprøvd på telefon. |
| 63 | 1.218.550 | «ca.» på alternativenes gangtid når den er anslått (Reisekort-iterasjon 8). | `v-auto` ✔; lukker friksjon fra rad 59; uprøvd på telefon. |
| 64 | 1.218.551 | På holdeplassen: «ved <stopp>», «går om N min», uten gange (Reisekort-iterasjon 9). | `v-auto` ✔; friksjon: margin-fold sier fortsatt «Går du om …» ved stoppet (ikke endret); uprøvd på telefon. |
| 65 | 1.218.552 | Margin-folden ved stoppet: «Du står ved stoppet — avgangen går om N min» (Reisekort-iterasjon 10). | `v-auto` ✔; lukker friksjon fra rad 64; uprøvd på telefon. |
| 66 | 1.218.553 | Trykk på avgangsbrikke på kartet utheves raden i kortet (Reisekort-iterasjon 11). | `v-auto` ✔; friksjon: liten trykkflate på brikkene; uprøvd på telefon. |
| 67 | 1.218.554 | Kartets gangrute følger kortets anbefalte stopp, ikke ankeret/«øverste alternativ» (Reisekort-iterasjon 12). | `v-auto` ✔; friksjon: rutene kan ikke prøves mot ekte kart herfra; uprøvd på telefon. |
| 68 | 1.218.555 | Større trykkflate og minuttledd på kartbrikkene (Reisekort-iterasjon 13–14). | `v-auto` ✔; lukker friksjon fra rad 66 og 62; uprøvd på telefon. |
| 69 | 1.218.556 | Flyplass som reisemål, steg 1: data (47 flyplasser, kontrollert mot Entur) og felles «mot et punkt»-regel; ingen skjerm. | Ingen brukerflate. |
| 70 | 1.218.557 | Chipen «mot flyplassen» i Reisekort og Reise (står bare med flyplass innen 150 km; dempet og forklart uten linjer). | `v-auto`, `v-reise` ✔; friksjon: chiprada kan bli trang på smal skjerm (ikke sett); uprøvd på telefon. |
| 71 | 1.218.558 | Kartet er urolig: gangtid og kortets anbefaling går gjennom `roligVerdi` før de når kartnøkkelen (video fra telefon; reprodusert og målt i ekte app). | `v-auto` ✔; Ro: 9 → 1 endring på 40 s ved GPS-støy; uprøvd på iPhone. |
| 72 | 1.218.559 | Ved stoppet: 30 m = 0 min (ikke 1), så du rekker det som går om under ett minutt; kartet hopper over innstilte avganger. | `v-auto` ✔; friksjon: perrong-presisjon og grå posisjon under bakken gjenstår; uprøvd på telefon. |
| 73 | 1.218.560 | Inne på stasjonen: gangen til radens egen perrong og stasjonens størrelse som radius (Reisekort-iterasjon 17). | `v-auto` ✔; friksjon: perrongkoordinater uprøvd på stor stasjon; «stramt» venter på produktbeslutning. |
| 74 | 1.218.561 | Flyplass steg 3: hele reiser til flyplassen og «være ved flyplassen kl. …» (Reis senest …); «mot flyplassen» betyr at linja går dit. | `v-auto` ✔ (`v-reise`: reiser, ikke frist); friksjon: frist-feltet under en åpen filterfold; uprøvd på telefon. |
| 75 | 1.218.562 | Kartet hopper frem og tilbake: `pickStop` byttet stopp på «bedre band» (retningsstøy) fra tikk til tikk; nå dvelen 8 s. Reprodusert i ekte app: 30 → 3 endringer på 40 s. | `v-auto` ✔ Ro; uprøvd på iPhone. |
| 76 | 1.218.563 | Video 3 (kart hopper): reprodusert med gammel versjon (31 endringer/40 s), borte i v1.218.562+ (1). Måleskriptet utvidet. | Ingen brukerflate. |
| 77 | 1.218.564 | «Velg hvor du er»: valgt forslag/chip fyller søkefeltet og lukker tastaturet. | `v-auto` ✔ (stedkart); uprøvd på iPhone. |
| 78 | 1.218.565 | Flyplass: raden viser stoppet på linja som ligger nærmest flyplassen («av ved … · N m fra flyplassen»). | `v-auto` ✔; friksjon: ikke i avgangsdetaljer/kart/Reise; uprøvd på telefon. |
| 79 | 1.218.566 | Flyplass: stoppet nærmest flyplassen i avgangsdetaljene og som ✈/«av her» på kartet. | `v-auto`, `v-selected` ✔; friksjon: flyplassen utenfor lokalt utsnitt; uprøvd på iPhone. |
| 80 | 1.218.567 | Anbefalt-kort: «anbefalt» én gang; folden bare ved stram/usikker margin eller annen grunn enn «første du rekker». | `v-auto` ✔; uprøvd på iPhone, lys modus ikke sett. |
| 81 | 1.218.568 | Flyfrist: tidsvelgeren lukkes ikke lenger midt i valget (tegning utsettes til blur). | `v-auto` ✔; uprøvd på iPhone. |
| 82 | 1.218.569 | Flyplass: reiser med bytte vises (ikke filtrert mot avgangslista). | `v-auto`, `v-reise` ✔; uprøvd mot ekte Entur på telefon. |
| 83 | 1.218.570 | Flyfrist: dato + klokkeslett (datetime-local), frist skrevet ut, dato i svartekstene. | `v-auto` ✔; uprøvd på iPhone. |
| 84 | 1.218.571 | Transport-/linjefilter flyttet til kortet, globalt (også reiseforslag); oppsummering i summary. | `v-auto` ✔ (Reise leser, egen UI mangler); uprøvd på iPhone. |
| 85 | 1.218.572 | Filterdelen klippes ikke: høyere tak, bunn-fade, kompaktere innhold, linjenummer og «skjult av filteret». | `v-auto` ✔ (målt i Chromium); uprøvd på iPhone. |
| 86 | 1.218.573 | Transportmidler og linjer i egen fold med dempet/accent-summary; retningsfolden uten filter. | `v-auto` ✔ (målt i Chromium); uprøvd på iPhone. |
| 87 | 1.218.574 | Turen du sitter på fjernes fra «rekker/ikke rekker»-lista i Reisekort (merket øverst beholdes). | `v-auto` ✔; uprøvd på iPhone/ekte tur. |
| 88 | 1.218.575 | Reisekort: overganger ved neste stopp øverst når du sitter på en tur. | `v-auto` ✔ (skjermbilde med konstruert brett); uprøvd på ekte tur/iPhone. |
| 89 | 1.218.576 | Steder-laget S1: fold med gruppechips og markører rundt stoppet (Overpass, zoom 16). | `v-auto` ✔ (konstruert); uprøvd mot ekte Overpass/iPhone. |
| 90 | 1.218.577 | Steder: velgeren kan skjules i Innstillinger (laget av når skjult, valg huskes). | `v-settings` ✔; uprøvd på iPhone. |
| 91 | 1.218.578 | «Underveis» A: neste stopp og avstigning (mål/klokkeslett) under turmerket i Reisekort. | `v-auto` ✔; uprøvd på ekte tur/iPhone. |
| 92 | 1.218.579 | Steder: robust henting (per gruppe, 25 s, speil, årsak sies) og hint om skjul-valget i folden. | `v-auto`, `v-prefs` ✔ (målt valget i Playwright); uprøvd mot ekte Overpass/iPhone. |
| 93 | 1.218.580 | Stopp↔transportmiddel: avgangen hører til stoppet sitt eget kall sier (aldri ankeret); flerstopps-stopp via foreldre-id/posisjon. | `v-auto` ✔ (målt mot ekte Entur); uprøvd på iPhone. |
| 94 | 1.218.581 | Reisekort-lista: «fra <stopp> · N min å gå» på alle rader fra et annet stopp enn ankeret. | `v-auto` ✔; uprøvd på iPhone. |
| 95 | 1.218.582 | Brettet henter selv på nytt: backoff ved feil, stille oppfriskning ≥ 60 s, gjenopptakelse (synlig/online), én ekstra prøve på tomt; «vis alle» i filter-tomtilstand. | `v-auto` ✔ (målt mot ekte Entur med mock); uprøvd på iPhone. |
| 96 | 1.218.583 | Reisekort: kompakt overskrift (tittel skjult, mindre navn, etikett uten retning). | `v-auto` ✔ (målt −39 px); uprøvd på iPhone. |
| 97 | 1.218.584 | Reisekort: én filterrad med chips (retning, transport, steder, ikke rekker) i stedet for stablede folder. | `v-auto` ✔ (målt 151 → 90 px); uprøvd på iPhone. |
| 98 | 1.218.585 | Filterraden v2: én chip-rad, panel som flyter over, «ikke rekker» som seksjonsrad, titler på tommelsiden etter hånd. | `v-auto` ✔ (målt begge hender); uprøvd på iPhone. |
| 99 | 1.218.586 | Filterpanelet kan rulles; aktive linjer først. | `v-auto` ✔; uprøvd på iPhone. |
| 100 | 1.218.587 | Filterpanel: mer luft mot kanten, ✕ i stedet for «Ferdig». | `v-auto` ✔; uprøvd på iPhone. |
| 101 | 1.218.588 | Chip-raden kan rulles sideveis. | `v-auto` ✔; uprøvd på iPhone. |
| 102 | 1.218.589 | Chip-raden: sidepadding så kantfaden ikke ligger over chips i hvile. | `v-auto` ✔; uprøvd på iPhone. |
| 103 | 1.218.590 | Anbefalt: lik framme-tid gir kortest gange. | ingen brukerflate; uprøvd på iPhone. |
| 104 | 1.218.591 | Sene og nærmeste nabostopp teller i lista (Utsikten). | `v-auto` ✔ (ekte Entur, emulert posisjon); uprøvd på iPhone. |
| 105 | 1.218.592 | Plattform på bussrader fra registeret (privateCode). | `v-auto` ✔ (ekte Entur); uprøvd på iPhone. |
| 106 | 1.218.593 | ✓ Ja / ✕ Nei på «ser ut som du er på» (brukerens svar slår antakelsen). | `v-auto`/`v-board` ✔ (test); uprøvd på ekte tur. |
| 107 | 1.218.594 | Kartet følger bekreftet «jeg er ombord»: trasé, neste, avstigning. | `v-auto` ✔ (konstruert tur i ekte app); uprøvd på ekte tur. |
| 108 | 1.218.595 | Kortet løfter overganger når turen er bekreftet; toppen og stopplista skjules. | `v-auto` ✔ (konstruert tur); uprøvd på ekte tur. |
| 109 | 1.218.596 | «fra X» brytes ikke; «rekk den på samme stopp» fjernet. | `v-auto` ✔ (målt); uprøvd på iPhone. |
| 110 | 1.218.597 | Anbefalt-kortet sier rolig «på vei»/«venter» fra konteksten (ingen spørsmål). | `v-auto` ✔ (emulert gange); uprøvd på ekte tur. |
| 111 | 1.218.598 | Gjett som har holdt over tid blir «tolket» (færre ✓/✕). | `v-auto` ✔ (tester); uprøvd på ekte tur. |
| 112 | 1.218.599 | Filter (skjult linje, valgt retning) som forhåndsvekt ved tvil om tur. | `v-auto` ✔ (tester); uprøvd på ekte tur. |
| 113 | 1.218.600 | Automatisk avstigning: gangfart ved stopp turen har forlatt slipper ombord-modus. | `v-auto` ✔ (tester); uprøvd på ekte tur. |
| 114 | 1.218.601 | Avstigning bare ved holdeplass: stille og brudd slipper kun ved stopp. | `v-auto` ✔ (tester + ekte opptak); uprøvd på ny tur. |
| 115 | 1.218.602 | Anbefalingsregnskap v1: måleinstrument (Innstillinger-linje + slett), ingen nye handlinger. | `v-settings` ✔; uprøvd på ekte tur. |
| 116 | 1.218.603 | Anbefalingsregnskap: «ugjennomførbar» beskriver anbefalingen, ikke brukerens handling; beslutningsgrunnlag fullført. | `v-settings` ✔ (tekst); uprøvd på ekte tur. |
| 117 | 1.218.604 | Kun docs: gjennomgangsdimensjoner for anbefalingsregnskapet. | ingen brukerflate. |
| 118 | 1.218.605 | Kun docs: femdelt klassifisering for gjennomgangen. | ingen brukerflate. |
| 119 | 1.218.606 | Kun docs: gjennomgangen delt i del A (presenterte) og del B (mulighetsrommet). | ingen brukerflate. |
| 120 | 1.218.607 | Kun docs: to vaktregler for gjennomgangen (kategori 4 dokumenteres; del B på beslutningstidspunktet). | ingen brukerflate. |
| 121 | 1.218.608 | Jobbover: chip + Innstillinger-felt, likeverdig med hjemover; vises bare med jobbstopp. | `v-reisekort`, `v-settings`; uprøvd på ekte tur. |
| 122 | 1.218.609 | Mine reisemål: foretrukket avstigning som egen preferanse, slett hele konteksten (to trykk), tom liste skjuler profilreserven. | `v-settings` ✔ (tekst/DOM i test); uprøvd på ekte telefon. |
| 123 | 1.218.610 | Avstigning: foretrukket stopp vurderes mot de andre (≥ 10 min tidligere = avvik, begrunnet); bare hjemover. | `v-reisekort` (uprøvd mot ekte hjemreiser). |
| 124 | 1.218.611 | Kun opprydding: én definisjon av «framme» (reisetid.js), avstigningsvalg omdøpt. | ingen brukerflate. |
| 125 | 1.218.612 | Jobbover får avstigningsvurdering (én søkefunksjon for hjem og jobb). | `v-reisekort` (uprøvd på ekte jobbreiser). |

| 126 | 1.218.613 | «Mot sentrum» viser avstigningssted og gange til sentrum. | `v-reisekort` (uprøvd på telefon). |
| 127 | 1.218.614 | Fasen hører til stoppet; «venter» krever ro og ikke kjøretøy (ingen ny tekst). | ingen brukerflate (færre påstander; uprøvd på ekte tur). |
| 128 | 1.218.615 | Grå posisjon: ingen «rekker»-dom, ingen anbefaling, «kan ikke si hva du rekker». | `v-reisekort` (uprøvd på telefon). |
| 129 | 1.218.616 | Anbefalingsregnskapet skiller grunnlag, gjennomførbarhet og erstatningsårsak (måling). | ingen brukerflate. |
| 130 | 1.218.617 | Observasjonsflate (`window.__obs`, bare med `__probe`) for simulering/test. | ingen brukerflate. |
| 131 | 1.218.618 | Simuleringen flyttet inn i repoet (`npm run sim`), gjentakbar, med gyldig negativ kontroll. | ingen brukerflate. |
| 132 | 1.218.619 | Første ekte GPS-logg bevart, støy målt, falsk avstigning ved Hellerud dokumentert (karakteriseringstest). | ingen brukerflate. |
| 133 | 1.218.620 | Falsk avstigning ved Hellerud rettet: avstigning krever rolig spor (ingen kjørefart siste 15 s). | ingen brukerflate. |
| 134 | 1.218.621 | Tunnel: «ved» fra dårlig/gammel fiks fjernet, rutetid svarer og merkes «etter rutetid». | finner: raden brukeren allerede ser · forstår: dempet merke · verdi: riktig neste stopp i tunnel. |
| 135 | 1.218.622 | «Etter rutetid»-merket flyttet til egen rad etter skjermsjekk (avkortet på 360/390 px). | finner: raden brukeren ser · forstår: «posisjon ukjent · etter rutetid» · verdi: ærlig tunnelstatus. |
| 136 | 1.218.623 | Ingen ny lås på tur som alt har forlatt stoppet (falsk «ombord» etter ankomst Mortensrud). | Onboarding: ingen brukerflate. |
| 137 | 1.218.624 | Tog som starter fra stillestand slipper ikke låsen (avstigningsregel). | Onboarding: ingen brukerflate. |
| 138 | 1.218.625 | Drift-måling v4: walkKey-bytte telles per skjerm, TILBAKE foran MÅL (diagnostikk). | Onboarding: ingen brukerflate. |
| 139 | 1.218.626 | Anbefalinger til åpne spørsmål, pull-kriterium og leseverktøy for drift-måling (dokumenter). | Onboarding: ingen brukerflate. |
| 140 | 1.218.627 | Nabostopp hentes med per-linje-tak og 60 avganger (flybussen fra Mortensrud T falt ut). | Onboarding: ingen ny brukerflate. |
| 141 | 1.218.628 | Om bord-kartet i Reisekort: ekte spor delt ved deg, steg-basert ramme, mellomstopp. | Onboarding: finner, forstår, verdi uten ny introduksjon. |
| 142 | 1.218.629 | Overgangsgrener: overgangene ved neste stopp tegnes som grener ut fra stoppet i retningen de kjører. | Onboarding: finner, forstår, verdi uten ny introduksjon. |
| 143 | 1.218.630 | Fart-zoom og fokusknapp (følg meg ⇄ hele resten av turen) på om bord-kartet. | Onboarding: finner, forstår, verdi uten ny introduksjon. |
| 144 | 1.218.631 | Hjemover-påstigning fra reisesøk, rolig gangrute (A→B→A-cache), diagnose av gangmål. | Onboarding: finner, forstår, verdi uten ny introduksjon. |
| 145 | 1.218.632 | Kartlegging av beslutningsmotoren (docs/beslutningsmotor.md). | Onboarding: ingen brukerflate. |
| 146 | 1.218.633 | Terskler samlet i src/terskler.js (SLAKK_FORSLAG_MIN, GEVINST_SAGT_MIN), uendrede tall. | Onboarding: ingen brukerflate. |
| 147 | 1.218.634 | Felles svar-kontrakt for anbefaling og avstigning (src/svarKontrakt.js), ikke koblet til skjermene. | Onboarding: ingen brukerflate. |
| 148 | 1.218.635 | Sikkerhet (kjent/anslått/ukjent) i anbefalingsregnskapets poster, ikke vist. | Onboarding: ingen brukerflate. |
| 149 | 1.218.636 | avstigningsUtfall: ren modul for om du gikk av ved anbefalt stopp (fart, stopp, rute, tid, går videre), ikke koblet. | Onboarding: ingen brukerflate. |
| 150 | 1.218.637 | Avstigningsregnskapet: lokal måling av hvor du gikk av (ingen koordinater), ikke vist. | Onboarding: ingen brukerflate. |
| 151 | 1.218.638 | Fokusvisning: forslag (Saab Night Panel-prinsippet) i docs/fokusvisning.md, ikke bygd. | Onboarding: ingen brukerflate. |
| 152 | 1.218.639 | Fokusvisning, skive 1: bryter (⋮-meny + Innstillinger), handlingsboksen «Din neste avgang» på Reisekort, «vis alt»-linje. | Onboarding: menypunkt og innstillingsrad med mikrotekst; «vis alt»-linja gjør foldet innhold synlig som valg; verdi: handlingen står alene øverst. |
| 153 | 1.218.640 | Fokusvisning, skive 2: Underveis og Avgangsdetaljer folder vær, planknapper og ekstra lister. | Onboarding: samme bryter og «vis alt»-linje som skive 1; ingen ny introduksjon; verdi: nedtellingen står alene. |
| 154 | 1.218.641 | Fokusvisning, skive 3: Rute og Reise folder filtre/sammenligning; Utflukt bevisst uten. | Onboarding: samme bryter og «vis alt»-linje; ingen ny introduksjon; verdi: færre valg når handlingen er klar. |
| 155 | 1.218.642 | Fokusvisning, skive 4: vekkelinja sier fra om innstilt, rekker ikke og plattform endret. | Onboarding: ingen ny introduksjon; linja forklarer seg selv og forsvinner; verdi: innstilt forsvinner ikke stille når lista er foldet. |
| 156 | 1.218.643 | Fokusvisning: sluttkontroll og samlet status i docs/fokusvisning.md. | Onboarding: ingen brukerflate. |
| 157 | 1.218.644 | Anbefalt avstigning lagres per tur (lokalt), så regnskapet kan svare «fulgte du den?». | Onboarding: ingen brukerflate. |
| 158 | 1.218.645 | Fokusvisning: kontekststyrt handlingskort (fase styrer hva som står; statusord bare ved avvik; «Av» i valgfasen). | Onboarding: ingen ny introduksjon; heroen sier handlingen og hver linje svarer på ett spørsmål; finner via ⋮-menyen som før. |
| 159 | 1.218.646 | Fokusvisning: ombord-kortet (gå av om N min, stopp, «Så» bytte/gange). | Onboarding: ingen ny introduksjon; ett tall og ett ord; finner via ⋮-menyen som før. |
| 160 | 1.218.647 | Fokusvisning: vekkelinje og «vis alt» flyter ikke oppå innhold; kortet står stille under drag. | Onboarding: ingen ny introduksjon; samme tekst, ny plass (i kortets topplinje). |
| 161 | 1.218.648 | Etter avstigning: bytte/siste strekk-kort; kortene skjules i «vis alt». | Onboarding: ingen introduksjon; kortet kommer når du har gått av. |
| 162 | 1.218.649 | Fra avstigning til framme: fem faser i etter-kortet. | Onboarding: ingen introduksjon; kortet kommer når du har gått av. |
| 163 | 1.218.650 | Side 3 «Hvor skal du nå?»: retningskort med ekte avganger etter side 2 (GPS, én gang). | Onboarding: ny side; finner/forstår/verdi vurdert; mål om tre sider er for mange. |
| 164 | 1.218.651 | Side 3: linjenummer i raden, stor forbokstav på tittel (friksjon funnet i første ekte bruk). | Onboarding: friksjon rettet — manglende linjenummer. |
| 165 | 1.218.652 | Bil-modus etappe 1: «Kjører du bil?» ved fart uten kollektivtur. | Onboarding: spørsmål i kontekst, ingen introduksjon; svar telles lokalt. |
| 166 | 1.218.653 | Bil-modus etappe 2: behovs-chips foran deg. | Onboarding: ingen introduksjon; kommer i bil-modus. |
| 167 | 1.218.654 | Bil-modus: feilmelding med årsak og «Prøv igjen». | Onboarding: friksjon (feil uten vei videre) rettet. |
| 168 | 1.218.655 | Bil-visningen kompakt; gangtid skjult. | Onboarding: friksjon (rulling, motstridende beskjed) rettet. |
| 169 | 1.218.656 | Kart med nåler i bil-modus. | Onboarding: ingen introduksjon; svarer visuelt på chip-valget. |
| 170 | 1.218.657 | Innstilling: tving bil-modus. | Onboarding: innstilling med hjelpetekst; ingen introduksjon. |
| 171 | 1.218.658 | Anbefalt-kortet kompakt. | Onboarding: friksjon (høyde, avkortet tittel) rettet. |
| 172 | 1.218.659 | Fokus-pillen opp i etikettraden. | Onboarding: friksjon (egen rad) rettet; kortere tekst. |
| 173 | 1.218.660 | Chip-raden: rulling bevares. | Onboarding: friksjon (utilgjengelig chip) rettet. |
| 174 | 1.218.661 | Chip-raden: uendret filterdel røres aldri; logglinje. | Onboarding: friksjon (utilgjengelig chip) rettet. |
| 175 | 1.218.662 | Chips tegnes igjen når raden er tømt; «vis alt» huskes per visning. | Onboarding: friksjon rettet. |
| 176 | 1.218.663 | Chip-raden settes tilbake etter nullstilling utenfra; logg. | Onboarding: friksjon rettet. |
| 177 | 1.218.664 | Filterdelen tømmes ikke lenger hvert sekund — rotårsak til hoppende chip-rad. | Onboarding: friksjon rettet. |
| 178 | 1.218.665 | Bil-steder: ugyldig Overpass-svar prøver reserveserver; feil forklares. | Onboarding: friksjon rettet. |
| 179 | 1.218.666 | Chip-trykk tegnes straks; rulling er fortsatt rolig. | Onboarding: friksjon rettet. |
| 180 | 1.218.667 | Anbefalt-kortet: fangst-regel for ukjente barn (flyplasslinja). | Onboarding: friksjon rettet. |
| 181 | 1.218.668 | Chip-rad: diagnostikk (logg) når filterdelen er tom. | Onboarding: ingen brukerflate. |
| 182 | 1.218.669 | Retning (ikon + ord) og transport (ikon) ved stoppnavnet; erstatter chip-raden. | Onboarding: finner/forstår/verdi vurdert; ingen introduksjon. |
| 183 | 1.218.670 | Rettelse: toppen skjøvet ned av safe-area-top på iPhone. | Onboarding: uendret fra 182; ingen ny brukerflate. |
| 184 | 1.218.671 | Rettelse: ikonpanelet lukket seg i samme trykk. | Onboarding: uendret fra 182; ingen ny brukerflate. |
| 185 | 1.218.672 | Retning, transport og Fokus som små knapper på én rad. | Onboarding: finner/forstår/verdi vurdert; ingen introduksjon. |
| 186 | 1.218.673 | Fokus-knappen som symbol (◐/☰). Friksjon å følge: forstår nye brukere symbolet uten tekst? | Onboarding: forstår-risiko notert; hjelpemodus vurderes. |
| 187 | 1.218.674 | Kartkreditering som ⓘ (trykk åpner, 8 s). | Onboarding: finner/forstår/verdi vurdert; ingen introduksjon. |
| 188 | 1.218.675 | Transport-panelet forklarer når det ikke er noe å velge. | Onboarding: forstår-friksjon lukket; ingen introduksjon. |
| 189 | 1.218.676 | Retningspanelet lukkes etter valg; rolig puls på ikonet. | Onboarding: forstår/verdi vurdert; ingen introduksjon. |
| 190 | 1.218.677 | Vekkelinja uten «rekker ikke lenger» (støy). | Onboarding: Ro-gevinst; ingen introduksjon. |
| 191 | 1.218.678 | «✦ ved <mål>»: opplevelser ved destinasjonen (trykk henter). | Onboarding: finner/forstår/verdi vurdert; bevisst uten introduksjon (easter egg); pull måles via logg. |
| 192 | 1.218.679 | Rettelse: «hvor går du av?» tom (tidsanker). | Onboarding: uendret; ingen ny brukerflate. |
| 193 | 1.218.680 | Rettelse: stoppliste mistet ider ved live-lasting. | Onboarding: uendret; ingen ny brukerflate. |
| 194 | 1.218.681 | Opplevelsesrader åpner detaljark. | Onboarding: finner via ›/understrek, forstår via arkets tittel, verdi: mer om stedet uten å forlate avgangen. |
| 195 | 1.218.682 | Opplevelsesark som underkort. | Onboarding: håndtaket viser at kortet kan dras; avgangen forblir synlig bak. |
| 196 | 1.218.683 | Smilefjes + tilsynsdato på spisesteder i ✦. | Onboarding: sirkelen er kjent fra skiltene; datoen sier hvor ferskt; ingen introduksjon. |
| 197 | 1.218.684 | ✦ på reiser med etapper + opplevelsesikoner på kartet. | Onboarding: ikonene kommer av seg selv når ✦ åpnes; type på ikonet; trykk åpner kortet. |
| 198 | 1.218.685 | ✦ ved hvert bytte. | Onboarding: knappen står under bytte-raden og navngir stoppet; ett panel om gangen. |
| 199 | 1.218.686 | ✦ ved avgangsstedet i Reisekort. | Onboarding: ✦ ved stoppnavnet, kjent fra avgangsdetaljene; underkort med liste → sted → tilbake. |
| 200 | 1.218.687 | Gnisten tegnet som SVG i stedet for tegnet ✦. | Onboarding: tydeligere merke, samme tekst og plassering. |
| 201 | 1.218.688 | Uendelig skroll i opplevelser-underkortet. | Onboarding: skroll til bunnen gir flere; sluttlinje sier når det er slutt. |
| 202 | 1.218.689 | «Vis flere» i panelet ved stoppet. | Onboarding: knapp under lista, sluttlinje når alt er vist. |
| 203 | 1.218.690 | Underkort ugjennomsiktig; radtekst bryter linja. | Onboarding: ingen brukerflate (rettelse av lesbarhet). |
| 204 | 1.218.691 | Toppen i Reisekort: segmentert verktøylinje, chips, pil mot stoppet. | Onboarding: samlet verktøylinje, pil viser retning romlig. |
| 205 | 1.218.692 | Topp-skisse A: navn alene, chips på faktalinja. | Onboarding: samme funksjoner, ryddigere plassering. |
| 206 | 1.218.693 | Kategori-ikon foran hver opplevelse. | Onboarding: ikon = kartmarkør, kategori i symbol og tekst. |
| 207 | 1.218.694 | Kartnål i stedet for stjerne for ukjent kategori. | Onboarding: ingen ny brukerflate (symbolbytte). |
| 208 | 1.218.695 | Kartet i Fokus filtrert til det anbefalte. | Onboarding: ingen ny brukerflate (Fokus-valget styrer kartet). |
| 209 | 1.218.696 | Kartet i Fokus: ingen linjer fra annet stopp enn kortets. | Onboarding: ingen ny brukerflate. |
| 210 | 1.218.697 | Kart = bunnkort: kortets stopp, linje og Fokus. | Onboarding: ingen ny brukerflate. |
| 211 | 1.218.698 | Filtre virker likt i bunnkort og kart. | Onboarding: ingen ny brukerflate. |
| 212 | 1.218.699 | «Filter på» i Fokus; filtre styrer beste stopp og kart. | Onboarding: mikrotekst «Filter på · vis alt» der filteret er skjult; finner: ja (står i Fokus), forstår: ja, verdi: ja. |
| 213 | 1.218.700 | Kartet viser alt når «vis alt» er trykket. | Onboarding: ingen ny brukerflate. |
| 214 | 1.218.701 | Aktivt retningsvalg synlig; «husk valget» fjernet; 2 t. | Onboarding: finner ja, forstår ja, verdi ja — mikrotekst «Viser bare: … · Vis alle». |
| 215 | 1.218.702 | To knapper: hvordan (buss) og hvorfor (kopp). | Onboarding: ikon + tittel «Hvordan: …»/«Hvorfor: …»; finner ja, forstår ja, verdi ja. |
| 216 | 1.218.703 | Hvit stripe under menyen ved oppstart. | Onboarding: ingen brukerflate. |
| 217 | 1.218.704 | Tomliste uten motsigelse og med én «Vis alle». | Onboarding: forstår ja (én sannhet); ingen ny brukerflate. |
| 218 | 1.218.705 | «Hvor går du av?» etter midnatt (tjenestedøgn, tomt svar). | Onboarding: ingen ny brukerflate. |
| 219 | 1.218.706 | Steder ved avstigningen for «hvorfor»-valget. | Onboarding: finner ja, forstår ja, verdi ja; linje der valget virker. |
| 220 | 1.218.707 | Hvorfor-panelet viser tall, status og «vis på kartet». | Onboarding: finner ja, forstår ja, verdi ja; svar der du trykker. |
| 221 | 1.218.708 | Overpass-kø, retry og lagret cache mot 429. | Onboarding: ingen ny brukerflate. |
| 222 | 1.218.709 | Geoapify som hovedkilde for steder ved stoppet. | Onboarding: ingen ny brukerflate. |
| 223 | 1.218.710 | Tjenestelogg i Innstillinger. | Onboarding: finner ja, forstår ja, verdi ja (feilsøking). |
| 224 | 1.218.711 | Takk til tjenestene (♥ i Innstillinger). | Onboarding: finner ja, forstår ja, verdi lav men ærlig (kreditering). |
| 225 | 1.218.712 | Takk til tjenestene i menyen, om appen, install- og personvernsiden. | Onboarding: finner ja, forstår ja, verdi lav men ærlig. |
| 226 | 1.218.713 | «Ved målet» i Reisekort-panelet (vær + steder + ark). | Onboarding: finner middels (☕), forstår ja, verdi ja. |
| 227 | 1.218.714 | Underveis «Fremme ved» med Reisekorts grupper. | Onboarding: finner ja, forstår ja (samme ord), verdi ja. |
| 228 | 1.218.715 | «Hva er det der?»-forhåndsvisningen i Innstillinger fjernet. | Onboarding: ingen ny flate (fjernet funksjon; arvtaker ☕ «Ved målet»). |
| 229 | 1.218.716 | «Ved målet» i avgangsdetaljene (steder + vær ved målet + ✦). | Onboarding: finner middels (krever valgt ☕-gruppe), forstår ja, verdi ja. |
| 230 | 1.218.718 | Automatisk reservekart når Stadia svarer «grense nådd». | Onboarding: ingen ny flate; kartet svikter ikke hvitt. |
| 231 | 1.218.719 | «Ved målet» trinn 1 (halvlinje på raden) og 3 (ark i Underveis). | Onboarding: finner middels (dukker opp av seg selv etter ☕), forstår ja, verdi ja. |
| 232 | 1.218.720 | «Gå om» over 3 timer vises som klokkeslett. | Onboarding: ingen ny flate (mikrotekst). |
| 233 | 1.218.721 | Én skrivemåte for timer («1 t 15 min») i Underveis og resten. | Onboarding: ingen ny flate (mikrotekst). |
| 234 | 1.218.722 | Rest-tallet «bar 19» fjernet fra «Ved målet». | Onboarding: ingen ny flate. |
| 235 | 1.218.723 | Tidsrom-standarden på «senere»-tekst og gangtider. | Onboarding: ingen ny flate. |
| 236 | 1.218.724 | Tidsrom-standarden i markørene (stripe-ikon, nedtelling). | Onboarding: ingen ny flate. |
| 237 | 1.218.725 | Trykk på anbefalt kort velger anbefalt avstigning. | Onboarding: ja — målet står valgt, uten ekstra spørsmål. |
| 238 | 1.218.726 | ☕-stedene fra ✦-løpet; grupper redusert til mat og kultur. | Onboarding: forstår — utfasede grupper forsvinner stille fra filteret. |
| 239 | 1.218.727 | Overskriften «beste stopp herfra» og anbefalt kort sier samme stopp. | Onboarding: forstår ja — ett navn; ingen ny flate. |
| 240 | 1.218.728 | Tidsrom-standarden i hele appen (varighetTekst, vakttest). | Onboarding: ingen ny flate. |
| 241 | 1.218.729 | Avstigningen hører til den anbefalte turen (ikke raskeste i søket). | Onboarding: ingen ny flate. |
| 242 | 1.218.730 | Avstigningen finnes på turen kortet gjelder (byttestopp merkes). | Onboarding: ingen ny flate. |
| 243 | 1.218.731 | Linjer tegnes bare fra Enturs geometri, ellers ingen strek. | Onboarding: ingen ny flate. |
| 244 | 1.218.732 | Kjøretøy på tavla plasseres bare etter Enturs data, ellers ingen markør. | Onboarding: ingen ny flate. |
| 245 | 1.218.733 | Gangrute og «PÅ» til avgangens eget stopp, ikke et nabostopp med likt navn. | Onboarding: ingen ny flate. |
| 246 | 1.218.734 | Kartets gangrute hører til kortets anbefalte stopp, ellers ingen. | Onboarding: ingen ny flate. |
| 247 | 1.218.735 | Busslinjer: kant per strek og lengre streker. | Onboarding: ingen ny flate. |
| 248 | 1.218.736 | Steder: ankomststed + langs turen, ikke beste stopp/GPS. | Onboarding: panelteksten sier hvor stedene gjelder. |
| 249 | 1.218.737 | Bunnkortets topp i tre soner: Fra, Reisen, Fokus. | Onboarding: Fokus-knapp med ord; «FRA»/«REISEN» merker sonene; «Vis alle» i Reisen-raden. |
| 250 | 1.218.738 | Veimeldinger fase 1: probe mot Vegvesen DATEX (workflow + skript, ingen UI). | Onboarding: ingen brukerflate |
| 251 | 1.218.739 | Bussen nærmer seg, fase 1: måling av kjøretøydekning (workflow + skript, ingen UI). | Onboarding: ingen brukerflate |
| 252 | 1.218.740 | Retnings-chip på kortene når «alle» er valgt. | Onboarding: samme ord som retningsknappene; vises bare med «alle». |
| 253 | 1.218.741 | Bussen nærmer seg, fase 2: ren modell (bussForhold). | Onboarding: ingen brukerflate |
| 254 | 1.218.742 | Bussen nærmer seg, fase 3: linje på anbefalt-kortet. | Onboarding: dempet linje i radens språk; ingen ny kontroll; vises bare der data finnes. |
| 255 | 1.218.743 | Lunsjgrunnlag: «hvorfor dette stedet» i spisestedarket fra eksisterende OSM-felt. | Onboarding: korte fakta i arket, ingen introduksjon; ærlig «Begrenset informasjon» ved tom data. |
| 256 | 1.218.744 | Lunsjvurdering v2: kjøkken mot hele stoppet, «Har lunsjtilbud», liten aktiv rangering. | Onboarding: samme korte fakta i arket, ærligere ordlyd; ingen ny kontroll. |
| 257 | 1.218.745 | Bussen nærmer seg på flere rader (kort linje, innen 20 min, maks 4 linjer). | Onboarding: dempet linje i radens språk; ingen ny kontroll; vises bare der data finnes. |
| 258 | 1.218.746 | «Neste du rekker» i stedet for «Anbefalt» med «alle» retninger. | Onboarding: tittelen sier hva kortet er; ingen ny kontroll. |
| 259 | 1.218.747 | Retnings-chipene på radene er lenker som velger retningen. | Onboarding: lenkelook, samme valg som menyen; ingen introduksjon. |
| 260 | 1.218.748 | Retnings-chippen uten understrek. | Onboarding: kant og aksentfarge sier trykkbar; ingen ny kontroll. |
| 261 | 1.218.749 | Retnings-chippen uten aksentfarget kant. | Onboarding: aksentfarget tekst sier trykkbar; ingen ny kontroll. |
| 262 | 1.218.750 | Linja til endestopp på kartet med «alle». | Onboarding: linja og lappen «endestopp» står på kartet; ingen introduksjon. |
| 263 | 1.218.751 | Avgangen som hovedtall; «gå nå/gå om» ikke lenger stor kommando, margin som fakta. | Onboarding: fakta i stedet for kommando; ingen introduksjon. |
| 264 | 1.218.752 | Avstigning som sier hva den ikke vet (jobbover/hjemover). | Onboarding: linja sier hva som mangler der «Av» ville stått; ingen introduksjon. |
| 265 | 1.218.753 | Rettelse: lista tegnes igjen for alle retninger. | Onboarding: ingen brukerflate (feilrettelse). |
| 266 | 1.218.754 | Fokus folder toppen; «Vis alt»-knapp med ord; retning som linje. | Onboarding: knapp med ord gjenoppretter; ingen introduksjon. |
| 267 | 1.218.755 | Fokus-knappene tilbake til ◐ og «Fokus». | Onboarding: ingen ny kontroll; kjente knapper. |
| 268 | 1.218.756 | Spor som filter i transportpanelet; ukjent spor beholdes. | Onboarding: piller i eksisterende panel; ingen introduksjon. |
| 269 | 1.218.757 | Kartknapp i Fokus: avgang ⇄ ankomst. | Onboarding: knapp i vanlig søyle med tekst; ingen introduksjon. |
| 270 | 1.218.758 | Fokus-kartet rammer anbefalt avgangssted. | Onboarding: kartet viser stedet kortet nevner; ingen ny kontroll. |
| 271 | 1.218.759 | Bil-behov: kaffe/dagligvare/shopping virker igjen. | Onboarding: ingen ny kontroll; chipsene virker igjen. |
| 272 | 1.218.760 | Møteplanlegger (forsøk), av som standard. | Onboarding: bak innstilling med forklaring; ingen introduksjon før den slås på. |
| 273 | 1.218.761 | Validering av møteplanleggeren (verktøy og rapport, ingen brukerflate). | Onboarding: ingen brukerflate |
| 274 | 1.218.762 | Møteplanleggeren: live-resultater i valideringsrapporten (ingen brukerflate). | Onboarding: ingen brukerflate |
| 275 | 1.218.763 | Møteplanleggeren: frist-søk og gange alene (rettelser; ingen ny kontroll). | Onboarding: ingen ny kontroll; flaten er uendret |
| 276 | 1.218.764 | Møteplanleggeren: gangtid anslått fra avstand (ingen ny kontroll). | Onboarding: ingen ny kontroll; flaten er uendret |
| 277 | 1.218.765 | Møteplanleggeren: kandidatgenerering (ingen ny kontroll; stedstype ved navnet). | Onboarding: ingen ny kontroll; flaten er uendret |
| 278 | 1.218.766 | Møteplanleggeren: utvalg etter rolle, alle steder prøves, fremdrift (ingen ny kontroll). | Onboarding: ingen ny kontroll; flaten er uendret |
| 279 | 1.218.767 | Møteplanleggeren: samlet tid underveis med frist (ingen ny kontroll; ett tall i bunnlinja). | Onboarding: ingen ny kontroll; flaten er uendret |
| 280 | 1.218.768 | Møteplanleggeren: siste live-resultat og oppsummering i valideringsrapporten (ingen brukerflate). | Onboarding: ingen brukerflate |
| 281 | 1.218.769 | Møteplanleggeren: validering av stedfeltene (status under feltet, valg ved flertydig treff, egne feiltekster). Finner/forstår/verdi: ja — feilen står der du skriver. | Onboarding: feilen står der du skriver; ingen egen introduksjon |
| 282 | 1.218.770 | Fokus med «alle»: ett kort per retning med retningschip nederst til høyre. Finner/forstår/verdi: ja — samme chip som vanlige kort. | Onboarding: samme chip som vanlige kort; ingen egen introduksjon |
| 283 | 1.218.771 | Fokus «alle»: taket på tre retningskort fjernet. Finner/forstår/verdi: ja — alle retninger står der. | Onboarding: ingen ny brukerflate; ett skjult tak fjernet |
| 284 | 1.218.772 | Møteplanleggeren: autocomplete på stedfeltene. Finner/forstår/verdi: ja — forslag dukker opp mens du skriver. | Onboarding: forslagene dukker opp der du skriver; ingen egen introduksjon |
| 285 | 1.218.773 | Fokus «alle»: kartet viser alle anbefalte reiser (en per retning). Finner/forstår/verdi: ja — kartet og kortene sier det samme. | Onboarding: kartet sier det samme som kortene; ingen egen introduksjon |
| 286 | 1.218.774 | Fokus-kartets avgang/ankomst-knapp: forrang og «ankomst ukjent»-lapp. Finner/forstår/verdi: ja — knappen svarer alltid. | Onboarding: knappen svarer alltid; ingen egen introduksjon |
| 287 | 1.218.775 | Fokus «ingen du rekker»: én forklarende linje per retning (for sent / ingenting går), modus ut av lista, skjult i «vis alt». Finner/forstår/verdi: ja — sier hva det betyr. | Onboarding: teksten forklarer seg selv; ingen egen introduksjon |
| 288 | 1.218.776 | Retningschipen flyttet fra nederst til øverst til høyre på kort og rader. Finner/forstår/verdi: ja — retningen sees først. | Onboarding: chipen er den samme, bare flyttet; ingen ny introduksjon |
| 289 | 1.218.777 | «Underveis»-stripa nederst over menylinja også i Reisekort/Auto, ikke i kortet. Finner/forstår/verdi: ja — alltid samme sted. | Onboarding: stripa er den samme, bare på ett fast sted; ingen ny introduksjon |
| 290 | 1.218.778 | Fokus «alle»: kortene sortert på minutter til avgang, stigende. Finner/forstår/verdi: ja — det som går først står først. | Onboarding: rekkefølgen forklarer seg selv; ingen ny introduksjon |
| 291 | 1.218.779 | «Går du av et annet sted?» for reiser med flere etapper: stoppene på siste etappe, ankomst fra samme etappe. Finner/forstår/verdi: ja — riktig liste. | Onboarding: valget står der det alltid har stått, nå med riktige stopp; ingen ny introduksjon |
| 292 | 1.218.780 | Dato sammen med klokkeslett for avgang/ankomst etter i dag (rader, Fokus, anbefalt-kort, stripe). Finner/forstår/verdi: ja — klokkeslett uten dag kunne leses som i dag. | Onboarding: dagen står der klokkeslettet står; ingen ny introduksjon |
| 293 | 1.218.781 | Fokus-kort: rekkefølge etter tiden kortet viser (endret avgangssted), gult tall får forklarende linje. Finner/forstår/verdi: ja — farge aldri alene. | Onboarding: fargen har nå en forklaring på kortet selv; ingen ny introduksjon |
| 294 | 1.218.782 | Produktstrategien lagt i repoet som hoveddokument (docs/strategi.md). Onboarding: ingen brukerflate |
| 295 | 1.218.783 | Fokus-kort: «hvorfor akkurat denne» (én setning, bare med alternativer, ikke ved stoppet). Finner/forstår/verdi: ja — står på kortet; aldri «beste». | Onboarding: ingen egen introduksjon, setningen står ved avgangen den forklarer |
| 296 | 1.218.784 | Fokus ved stoppet: linje, «mot X» og plattform på én linje. Finner/forstår/verdi: ja — alt du leter etter samlet. | Onboarding: ingen egen introduksjon, plattformen står ved linja |
| 297 | 1.218.785 | Regnskapet deler fulgt på Fokus på/av; én linje i Innstillinger når begge grupper har ≥5. Finner/forstår/verdi: ja for testeren — ellers skjult. | Onboarding: skjult til den har noe å si, ingen introduksjon |
| 298 | 1.218.786 | Bil-modus: rolig kart (deg + valgfrie nåler), ingen holdeplass/gangsti. Finner/forstår/verdi: ja — kartet viser ikke lenger det som ikke gjelder en som kjører. | Onboarding: ingen ny tekst, kartet slutter å vise noe feil |
| 299 | 1.218.787 | Kjøremodus huskes (lagres) og slutter av gange etter parkering, ikke av å stå stille. Finner/forstår/verdi: ja — svaret holder. | Onboarding: ingen ny tekst, modusen holder det brukeren har sagt |
| 300 | 1.218.788 | Bekreftet bil slår ombord-tolkningen (ingen «ser ut som du er på»). Finner/forstår/verdi: ja — det du sa gjelder. | Onboarding: ingen ny tekst, appen holder seg til det du sa |
| 301 | 1.218.789 | Prikken glir jevnt i kjøremodus (fremskriving med tak + glatting). Finner/forstår/verdi: ja — som i andre kartapper. | Onboarding: ingen ny tekst |
| 302 | 1.218.790 | Probe og utredning: Valhalla som map matching-lag. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 303 | 1.218.791 | Valhalla-probens tall i dokumentet. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 304 | 1.218.792 | Dokumentasjonsnotat: standarder og data for stoppesteder før eget symbolsystem. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 305 | 1.218.793 | Probe av stoppestedsregisteret for hele Norge (bygd, ikke kjørt). Ingen brukerflate. | Onboarding: ingen brukerflate |
| 306 | 1.218.794 | Stoppested-probe rettet (skip/count, dupliseringsvakt) og notat rettet. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 307 | 1.218.795 | Stoppested-probe: kompakt utskrift, leskur lest riktig, landstall i notatet. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 308 | 1.218.796 | Stoppested-probe kjøring 3 ført inn i notatet (fylker, typer, skilt 512, TAG-verdier). Ingen brukerflate. | Onboarding: ingen brukerflate |
| 309 | 1.218.797 | NVDB-knutepunktklasse undersøkt og ført inn i notatet. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 310 | 1.218.798 | Stopp-trafikk-probe bygd (måling av betydning fra egne signaler). Ingen brukerflate. | Onboarding: ingen brukerflate |
| 311 | 1.218.799 | Stopp-trafikk-probe kjørt og ført inn: egne tall skiller ikke godt nok. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 312 | 1.218.800 | Stopptype (jernbanestasjon, ferjekai …) ved stoppnavnet på Auto-tavla. | Onboarding: finner — står ved navnet; forstår — ett vanlig ord; verdi — stasjon/kai skilt fra vanlig holdeplass |
| 313 | 1.218.801 | Leskur og holdeplasskilt (512) som rad på avgangsdetaljene, bare det registeret har oppgitt. | Onboarding: finner — rett under avgangen; forstår — vanlige ord; verdi — vet hva du kommer til |
| 314 | 1.218.802 | Stopptype i «fra <stopp>»-merket på tavlerader fra et annet stopp. Retning ikke bygd. | Onboarding: finner — i «fra»-merket; forstår — ett ord; verdi — tog/ferje skilt fra buss |
| 315 | 1.218.803 | Retning-probe bygd (hva betyr compassBearing?). Ingen brukerflate. | Onboarding: ingen brukerflate |
| 316 | 1.218.804 | Retning-probe kjørt og ført inn: tallet er kjøreretningen. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 317 | 1.218.805 | Retning-probe: årsak til manglende kurs telt. Ingen brukerflate. | Onboarding: ingen brukerflate |
| 318 | 1.218.806 | Retning-probe: årsakene ført inn (døde plattformer, ikke målefeil). Ingen brukerflate. | Onboarding: ingen brukerflate |
| 319 | 1.218.807 | Kjøreretning på plattformen (ord, pil, neste stopp, relativt til gangretning) på avgangsdetaljene. | Onboarding: finner — under avgangen; forstår — ord og stedsnavn uten kompass; verdi — hvilken side du skal stå på |
| 320 | 1.218.808 | Registersvarene (stopptype/leskur/retning) samles til én omtegning; parsing 7× raskere. Ingen ny brukerflate. | Onboarding: ingen brukerflate |
| 321 | 1.218.809 | Rettet: tavlerad kastet for anbefalt-kort fra eget stopp (stopptype); vern-test for radformene. | Onboarding: ingen brukerflate |
| 322 | 1.218.810 | «Kjører du bil?» og «i fart» krever vedvarende, støyfiltrert fart (ny vedvarendeFart.js); simulert: gående 90–100 % falske før, 0 etter ved ±5–20 m. | Onboarding: finner/forstår/verdi — spørsmålet vises bare ved reell fart; teksten uendret |
| 323 | 1.218.811 | Fokus-kartknappen: fire trinn (deg → plattform → hele reisen → ankomst), ukjente hoppes over med lapp. | Onboarding: finner/forstår/verdi — samme plass som ⇥; tall + tekst; lapp ved hopp |
| 324 | 1.218.812 | Fokus-kartknappen: femte trinn, ankomststoppet i detalj (stopp + plattformer, ellers stopp alene). | Onboarding: finner/forstår/verdi — samme knapp; 5 + tekst; lapp ved hopp |
| 325 | 1.218.813 | Lengre måleperiode (150 s fra sporVindu) for vedvarende fart: 5 m/s oppdages stabilt ved ±10–20 m; vern mot hengende «i fart». | Onboarding: finner/forstår/verdi — uendret tekst, stabilt tilbud |
| 326 | 1.218.814 | Gangrute tegnes fra 40 m (RUTE_MIN_M) i stedet for 120 m (AT_STOP_M = «ved stoppet», uendret). | Onboarding: finner/forstår/verdi — samme strek og lapp |
| 327 | 1.218.815 | Avgangsdetaljer A: «rekker ikke · mangler N min»; «+ gå til» ikke doblet når reiseplanen er åpen. | Onboarding: finner/forstår/verdi — klarere tekst |
| 328 | 1.218.816 | Avgangsdetaljer B–D: reiseplan-sammendrag på folden, ryker-reserve foldet ved god tid, «Lagre ▾». | Onboarding: finner/forstår/verdi — folder med sammendrag/status |
| 329 | 1.218.817 | Fokus-knappen flyttet fra flytende pille til toppraden på Avgangsdetaljer. | Onboarding: finner/forstår/verdi — som på Reisekort |
| 330 | 1.218.818 | «Destination» erstattet av «målet ditt» (målNavn/MÅL_ORD); ankomstspor ikke ved mål. | Onboarding: finner/forstår/verdi — klarere ord |
| 331 | 1.218.819 | Lagre ▾ og «hvis byttet ryker» husker åpen tilstand (lukket seg ved hver gjentegning). | Onboarding: finner/forstår/verdi — nåbare knapper |
| 332 | 1.218.820 | Ankomst delt i avstigning (linjas tid/spor) og mål (etter gange). | Onboarding: finner/forstår/verdi — sted og tid hører sammen |
| 333 | 1.218.821 | Forrige/neste-piler bruker lista du trykket i (Auto-tavle/Reisekort). | Onboarding: finner/forstår/verdi — hopp uten å gå via lista |
| 334 | 1.218.822 | PÅ-lappen på kartet viser gangtiden (som Reisekorts stopplapp). | Onboarding: finner/forstår/verdi — gangtid ved stoppet |
| 335 | 1.218.823 | PÅ-lappen først, plattform i kortformen, glyf unna knappene, luft i overskriften. | Onboarding: finner/forstår/verdi — det du gjør nå først |
| 336 | 1.218.824 | Gangruta-knapp i kartets verktøysøyle: stort kart på gangen + stripe. | Onboarding: finner/forstår/verdi — gangen i detalj |
| 337 | 1.218.825 | ◎ i Avgangsdetaljer: gangen → stoppet → hele reisen, tittelen sier hva neste trykk gir. | Onboarding: finner/forstår/verdi — riktig utsnitt |
| 338 | 1.218.826 | Gåenavigasjon i Gangruta: pil, avstand og gatenavn ved sving, avvik, framme, vibrasjon. | Onboarding: finner/forstår/verdi — instruksjoner i en navigasjon du startet |
| 339 | 1.218.827 | Gåenavigasjon: følg meg (panInside), ➤-knapp, skjermen våken. | Onboarding: finner/forstår/verdi — kartet følger deg |
| 340 | 1.218.828 | Gangstripa står under statuslinja, uansett rulling. | Onboarding: finner/forstår/verdi — stripa kan leses |
| 341 | 1.218.829 | «Går du av et annet sted?»: vanlig mål som egen linje, ingen brudd på pilen. | Onboarding: finner/forstår/verdi — knappen leses i ett blikk |
| 342 | 1.218.830 | Felles symbolspråk: «av her · Navn» og målnavn på begge kart. | Onboarding: finner/forstår/verdi — ett språk på begge kart |
| 343 | 1.218.831 | Tavla-kartets målnål: navn eller «målet ditt», ikke «Destinasjon». | Onboarding: finner/forstår/verdi — samme ord på alle kart |
| 344 | 1.218.832 | Gåenavigasjon: trinn, retningskjegle, bekreftet avvik, «snu deg». | Onboarding: finner/forstår/verdi — varsel på riktig tidspunkt |
| 345 | 1.218.833 | Gåenavigasjon: valgfri stemme, framme avslutter, «alle svinger». | Onboarding: finner/forstår/verdi — telefonen kan være i lomma |
| 346 | 1.218.834 | Telefonens kompass i Gangruta: kjegle og «snu deg» følger telefonen, GPS-kurs når du går fort. | Onboarding: finner/forstår/verdi — retning også stille |
| 347 | 1.218.835 | Gatevisning i 3D (three.js, lastet ved behov): heading-up bånd med svingpiler og mål. | Onboarding: finner/forstår/verdi — se svingen foran deg |
| 349 | 1.218.836 | Strupet omruting i Gangruta: ruta stille på ruta, ny høyst hvert 20. s og 5 ganger. | Onboarding: finner/forstår/verdi — ruta står stille |
| 350 | 1.218.837 | Gangnavigasjonen hele turen: framme, ny rute uten å lukke, prikken følger deg, jevn kjegle. | Onboarding: finner/forstår/verdi — hjelpen står til du er framme |
| 351 | 1.218.838 | Kartet følger retningen din i Gangruta (🧭); kjegle og nordnål peker riktig på dreid kart. | Onboarding: finner/forstår/verdi — «til høyre» er til høyre på kartet |
| 352 | 1.218.839 | Gatenavnene står rett vei når kartet dreier i Gangruta; 🛣 viser ekte gater på skrå. | Onboarding: finner/forstår/verdi — kartet kan sammenlignes med gateskiltet |
| 353 | 1.218.840 | Velg kart i Innstillinger: Stadia eller Kartverket; reservekartet virker helt innzoomet. | Onboarding: finner/forstår/verdi — kartet bytter med én gang |
| 354 | 1.218.841 | Kartverket er standardkartet; Stadia velges i Innstillinger. | Onboarding: finner/forstår/verdi — bygninger og stier på veien til stoppet |
| 355 | 1.218.842 | 🛣 viser Kartverkets kart på skrå i Gangruta. | Onboarding: finner/forstår/verdi — bygningene foran deg kjennes igjen |
| 356 | 1.218.843 | Bilde av stoppet i Gangruta de siste 200 m (11 stopp til nå). | Onboarding: finner/forstår/verdi — bildet kommer selv, med «slik ser det ut», når du kan se etter det |
| 357 | 1.218.844 | Stoppbilder for 539 stopp; fotograf og lisens på turbildene i Utflukt. | Onboarding: finner/forstår/verdi — «bilde av stedet» der ingen har sett på bildet, «slik ser det ut» der noen har |
| 358 | 1.218.845 | Norges grunnkart i Gangruta: hvite gater og større gatenavn. | Onboarding: finner/forstår/verdi — kartet skifter selv når 🚶 åpnes |
| 359 | 1.218.846 | Gangtiden tar med bakkene; Gangruta viser «N m opp». | Onboarding: finner/forstår/verdi — står i stripa, rett etter minuttene det forklarer |
| 360 | 1.218.847 | Gangruta følger gangveier, og kartet viser deg og neste sving på mer av skjermen. | Onboarding: finner/forstår/verdi — skjer selv når 🚶 åpnes; ✕ fører tilbake |
| 361 | 1.218.848 | Kartet og prikken glir jevnt med deg om bord, i Underveis, i bil og i Gangruta i fart. | Onboarding: finner/forstår/verdi — skjer av seg selv; drar du i kartet, eier du det som før |
| 362 | 1.218.849 | Står du ved et stopp, er det det stoppet appen viser, ikke et den valgte tidligere. | Onboarding: finner/forstår/verdi — riktig stopp uten handling; eget valg røres ikke |
