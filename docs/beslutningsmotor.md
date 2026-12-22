# Beslutningsmotoren — kartlegging (v1.218.632)

Bestilt etter strategiartefakten «Produktstrategi — Reisefølge» (P1: «én beslutningsmotor — rangering og gjennomførbarhet som én konsistent modell»). Dette er en kartlegging av hva som finnes, ikke et forslag om å endre noe. Alt under er lest fra koden; ingenting er målt mot ekte bruk.

**Hovedfunnet:** motoren finnes allerede som seks spørsmål som hver har ett navn, men de bor i ulike filer og noen er knyttet sammen bare av tester, ikke av én modul. De fleste «terskler» er hypoteser. Det er ingen enkelt `beslutning()` — og det trenger det ikke å være; det som mangler er én felles kontrakt og én plass der terskelene står side om side.

## 1. De seks spørsmålene motoren svarer på

| # | Spørsmål | Definisjon (ett navn) | Fil | Brukes av |
|---|---|---|---|---|
| 1 | **Hvilket stopp** er best herfra? | `rankStops` → `pickStop` → `velgHodeStopp` (bånd → vei → vane → viktighet) | `src/besteStopp.js` | tavla, Auto-tavle, Velg rute, Utflukt |
| 2 | **Rekker jeg den?** | `minsToLeave` + `reachCls` (`r-far/ok/soon/now/missed`) + `rekkeFor` (nabostopp, «rekk den lenger ned») | `src/geo.js`, `src/views/board.js` | alle avgangsrader, stripa, avgangsdetaljer, Underveis |
| 3 | **Hvilken avgang** anbefales? | `velgAnbefalt` (tidligst-framme · første-du-rekker · mest-margin) | `src/anbefaling.js` | Reisekort, Auto-kort, anbefalingskortet |
| 4 | **Hvilken reise** er tidligst framme? | `besteFraReiser`, `kombiRader`, `gangAlternativRader`, `hjemRaskest`/`besteHjem` | `src/reiseTil.js`, `src/gangAlternativ.js`, `src/hjemover.js`, `src/reiseoppgaver.js` | mot sentrum, hjemover, målområder |
| 5 | **Hvor går jeg av?** | `rangerAvstigning`, `sentrumAvstigning` (preferanse vs. vurdering, avvik bare når vesentlig bedre) | `src/avstigningsvalg.js` | hjem-/jobbover, mot sentrum |
| 6 | **Hva skjer nå om bord?** | `ombordTilstand`, `raskereHer`, `overgangsGrener` | `src/ombordTilstand.js`, `src/raskere.js`, `src/overgangsGrener.js` | Underveis, Reisekort om bord |

Rekkevidde (`rekkeviddeFor`, lokalt/regionalt/nasjonalt) og opsjonsmodellen (`src/opsjonsmodell.js`) er et lag utenpå 4, ikke et syvende spørsmål.

## 2. Hva som er riktig gjort (én definisjon, flere lesere)

- **«Rekker jeg den» har ett utgangspunkt:** `minsToLeave(dep, gangMin, nå)` leses av avgangsrader, stripa, detaljer og Underveis; `reachCls` gir bøttene. Auto-reise og tavla sier det samme.
- **«Tidligst framme» bruker samme klokke:** `framme()`/`legStart`/`legSlutt` i `src/etappetid.js` brukes av `reiseTil`, `hjemover` og `avstigningsvalg`. Ingen egen kopi av tidsregelen.
- **Anbefalt avgang er én funksjon** (`velgAnbefalt`) som tre skjermer leser.
- **Preferanse, referanse og vurdering holdes adskilt** i avstigning (strategiartefakten §8.3): `foretrukket` overskriver aldri vurderingen.
- **Arkitekturen er håndhevet:** reiseoppgavene og mulighetsoppdagelsen importerer ikke hverandre (`tests/arkitektur.test.js`).

## 3. Terskler: hva de er, og hvor de driver

Alle tall er lest fra koden. «Hypotese» betyr at koden eller dokumentet selv sier at tallet ikke er kalibrert.

| Navn | Verdi | Fil | Hva den avgjør | Status |
|---|---|---|---|---|
| `AT_STOP_M` | 120 m | `src/geo.js`, `src/api/whereAmI.js` | «du er ved stoppet»: ingen gangbuffer, ingen rute | to kopier, **bundet av test** |
| `walkBuf` | 2 min (brukervalg) | `src/geo.js` | tillegg på gangtiden | brukerstyrt |
| `reachCls` | >120 · >5 · >1 · ≥0 | `src/geo.js` | fargebøttene | fast |
| `HJEM_SLAKK_MIN` | 10 min (`SLAKK_FORSLAG_MIN`) | `src/hjemover.js` | hva som regnes som «godt» hjemforslag | hypotese, samlet v1.218.633 |
| `KOMBI_SLAKK_MIN` | 10 min | `src/reiseTil.js` | kombinasjoner senere enn beste | hypotese, samlet v1.218.633 |
| `AVVIK_MIN` | = `HJEM_SLAKK_MIN` | `src/avstigningsvalg.js` | «vesentlig bedre» avstigning | avledet (bra), hypotese |
| `KOMBI_MIN_GEVINST_MIN` | 3 min | `src/anbefaling.js` | «X min raskere» sies først fra 3 | hypotese |
| `RASKERE_MIN` | 3 min | `src/raskere.js` | «raskere hvis du går av her» | hypotese, samlet v1.218.633 |
| `GÅ_HJEM_FORSPRANG_MIN` | 3 min | `src/hjemover.js` | gå hjem i stedet for buss | hypotese, samlet v1.218.633 |
| `SAMME_ANKOMST_MIN` | 5 min | `src/gangAlternativ.js` | «samme ankomst» for gå-lenger | hypotese |
| `LIK_FRAMME_MS` | 60 s | `src/anbefaling.js` | to ankomster er «like» | hypotese |
| `REKK_EKSTRA_MIN` / `REKK_MAKS_MIN` | 5 / 20 min | `src/rekkLengerNed.js` | «rekk den lenger ned» | hypotese |
| `GÅ_MAKS_MIN` | 45 min | `src/reiseTil.js` | lengste gange i reiseforslag | hypotese |
| `LISTE_RO_MS` / `LISTE_HOLD_M` / `LISTE_TOPP` | 90 s / 800 m / 5 | `src/views/auto.js` | når overskriften bytter stopp | hypotese (ro) |
| `PICK_HYSTERESE_MS` / `PICK_BEDRE_MS` / `PICK_MARGIN_M` | 20 s / 8 s / 40 m | `src/besteStopp.js` | stoppbytte i `pickStop` | hypotese |
| `VIKTIG_GANG_M` | 400 m | `src/api/stops.js` | «viktighet» innen gangavstand | hypotese |
| `SCOPE_GRENSER_M` | 15 / 120 km | `src/opsjonsmodell.js` (importert av `src/rekkevidde.js`) | lokalt/regionalt | én definisjon; hypotese |

**Mulige avvik (må sjekkes, ikke konstatert):**
1. **«Slakk»-tallene** `HJEM_SLAKK_MIN` og `KOMBI_SLAKK_MIN` er begge 10 min. Står én endring av dem uten den andre, får hjem og mot sentrum ulik definisjon av «godt nok forslag».
2. **Tre små «3-minutters»-terskler** (`KOMBI_MIN_GEVINST_MIN`, `RASKERE_MIN`, `GÅ_HJEM_FORSPRANG_MIN`) svarer på samme spørsmål («hvor mye bedre før vi sier det?») uten felles navn.
3. **Rekkevidde-grensene** er én definisjon (`SCOPE_GRENSER_M`, importert i `rekkevidde.js`) — kontrollert, ikke et avvik.
4. **To «hvem er best»-ruter for hjemover:** overskriften følger nå `besteHjem` (v1.218.631), mens `foretruketAvstigningHtml` og `rangerAvstigning` bestemmer hvor du går av. De er ulike spørsmål, men leses av samme rad; en test som låser at de ikke motsier hverandre mangler.

## 4. Hull mot strategiartefakten

| Artefaktens krav | Der vi er | Hull |
|---|---|---|
| **P1 Én beslutningsmotor** | seks spørsmål, ett navn hver | ingen felles kontrakt (inn: situasjon, ut: anbefaling + begrunnelse + «vet ikke») |
| **Sikkerhetsmargin** («1 min») | `marginTekst` (Reisekort) | bare i anbefalingskortet; radene har bøttene, ikke margin |
| **«Avvik fra preferanse må begrunnes»** | `avstigningTekst` | bare for hjem/jobb-avstigning |
| **«Si vet ikke»** | `posGrå`, `ukjent`, `boardTruncated`-logg | felles `sikkerhet` finnes nå for anbefalt avgang og avstigning (v1.218.634); de andre fire spørsmålene mangler den |
| **Måltall** (hvor ofte anbefalingen følges) | `anbefalingsregnskap` (se `docs/anbefalingsregnskap.md`) | regnskapet måler anbefalte avganger; ikke andre spørsmål (avstigning, nabostopp, hvor langt) |
| **Running mode** | ikke bygget | en «én handling»-visning finnes ikke; Underveis og Reisekort-kort er nærmest |
| **Kjøretøyposisjon** | `trainPosition.js` for tog | Entur-dekning mangler for Ruter/T-bane (artefaktens notat); ikke validert |

## 5. Anbefalt rekkefølge hvis P1 skal bygges (ingenting er bestilt)

1. **Samle terskler — gjort (v1.218.633):** `src/terskler.js` har `SLAKK_FORSLAG_MIN` (10) og `GEVINST_SAGT_MIN` (3); `HJEM_SLAKK_MIN`, `KOMBI_SLAKK_MIN`, `AVVIK_MIN` og de tre «3-minuttene» er avledet derfra, bundet av `tests/terskler.test.js`. Tallene er uendret. Obs: de er nå bundet — vil du at én av dem skal avvike, må den få eget navn.
2. **Felles kontrakt — gjort (v1.218.634, additiv):** `src/svarKontrakt.js` (`svar`, `anbefaltSvar`, `avstigningSvar`; sikkerhet `kjent`/`anslått`/`ukjent`, standard `ukjent`), bundet av `tests/svarKontrakt.test.js`. Ingen skjerm leser den ennå. Opprinnelig forslag: **Felles kontrakt** for svaret (`{ valg, begrunnelse, margin, sikkerhet: 'kjent'|'anslått'|'ukjent' }`) — først i dokumentet, så i kode, bare for spørsmål 3 og 5 der begrunnelsen allerede finnes.
3. **Utvid regnskapet** — delvis gjort (v1.218.635): hver anbefalt-avgang-post i regnskapet bærer nå `info.sikkerhet` (`kjent`/`anslått`/`ukjent`, `sikkerhetFra` i `src/svarKontrakt.js`), så vi kan telle hvor ofte appen egentlig sier «vet ikke». `avgjørUtfall` og `sammendrag` er uendret. **Bygget, ikke koblet (v1.218.636):** `src/avstigningsUtfall.js` avgjør `fulgt-sannsynlig`/`annet-sannsynlig`/`ukjent` for avstigning fra GPS-spor, fart, turens stopp, rutelinje, tid og «går videre» (fem signaler; terskler er hypoteser). Regelen «≥2 signaler, hvorav fart eller rute» er delvis et forsvar: `stopp-nær` er alltid med når et stopp finnes, så to mutanter på terskelen er ekvivalente. **Koblet (v1.218.637):** når turlåsen slippes, leses sporet `AV_VENT_MS` (100 s) senere og en post lagres lokalt i `t.avstigningsregnskap` (`src/avstigningsregnskap.js`): hvor du sannsynligvis gikk av (stoppnavn, avstand, konfidens, signaler, ukjent+grunn) og om det er **enig** med den eksisterende `lærAvstigning`-metoden. Ingen koordinater; slettes med regnskapsknappen. **Koblet (v1.218.644):** når linja «Gå av ved X» faktisk vises (hjem/jobb med foretrukket avstigning, og mot sentrum), husker appen PER KOLLEKTIVETAPPE hvilket stopp mønsteret sa (`src/avstigningsanbefaling.js`, `t.avstigningsanbefalt`: turId, stoppnavn/id, tid; maks 40 / 48 timer; ingen koordinater). Ved avstigning slås turen opp, og regnskapsposten får `anbefalt` og `utfall` (`fulgt-sannsynlig`/`annet-sannsynlig`/`ukjent`, eller `null` = ingen anbefaling vist) via `avstigningsUtfall`; `sammendragAv` teller fulgt/annet/ukjent/uten anbefaling. Utvalget er det samme som linja viser (`besteMønster`). Bare status `avvik` og `foretrukket` regnes som anbefaling. Ekvivalent mutant: «gange tas med» (gange-etapper har aldri turId). **Ikke verifisert:** at tripPatterns' `serviceJourney.id` er identisk med turlåsens id mot det ekte API-et (bare bevist mot fiksturer); ved misforhold blir utfallet «ingen anbefaling», aldri et feil «fulgt». Tidligere gjenstående: — krever å avgjøre hvordan «gikk av der» leses fra `src/api/alight.js`/GPS, og et eget ja; og spørsmål 4 (reise).
4. Først deretter: Running mode oppå kontrakten.

## 6. Ikke kartlagt / ikke verifisert

- Hvor mange av tersklene som er bundet av tester (bare `AT_STOP_M` er bekreftet).
- Hvordan `src/views/reise/situasjon.js` (artefaktens DISCOVER … COMPLETED-modell) og `src/userContext.js` forholder seg til spørsmål 1–6; artefakten påstår at `userContext.js` ikke har konsument. Ikke sjekket her.
- Alt er lest, ikke kjørt: ingen ekte Entur, ingen skjerm.
