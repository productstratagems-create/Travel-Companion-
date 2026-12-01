# Wikidata i Utflukt: tom, feilet eller filtrert bort? (avklaring)

**Spørsmålet:** i opptakene fra Ranheim ga Wikidata 0 kandidater (ingen kultur, severdigheter, parker eller kirker). Var svaret *tomt*, *feilet* det, eller ble det *filtrert bort*?

**Svar: det feilet i CI (HTTP 403), og feilen ble svelget. Wikidata er verken tom eller filtrert bort.** I appen (nettleser) virker kilden, og med den er kandidatmengden omtrent dobbelt så stor og inneholder kirker, museer, parker, topper og kulturminner.

## Hva som ble målt (alt kan kjøres på nytt)
| steg | skript | resultat |
|---|---|---|
| 1. Ekte spørring og ekte parser mot ekte Wikidata, 32 Ranheim-stopp (B4-utvalget: 4 retninger × 8 stopp) | `scratchpad/wikidataProbe.mjs` → `docs/wikidata-probe-ranheim.json` | **32/32 HTTP 200**, median 0,3 s (maks 0,9 s; appens frist er 10 s). 1 363 rå treff, **238 etter parsing**, 31 av 32 stopp har minst ett. Ingen timeout, ingen 429. |
| 2. Hele kjeden (`hentOpplevelser` → `opplevelserVed` → synlighet/ikke mat → toppvalg) | `scratchpad/wikidataKjede.mjs` → `docs/wikidata-kjede-ranheim.json` | Kildestatus **ok for alle tre kilder på alle 32 stopp**. **49 distinkte attraksjoner** (mot 22–23 i opptaket), **18 med Wikidata som kilde** (15 bare Wikidata). Wikidata-kandidater overlever hele kjeden: topp-1 3 av 19, topp-2 9 av 28, topp-3 12 av 35. Typer: kirker (trinn 4), museum, botanisk hage, park, topper, kulturminner, gårder. |
| 3. Hvorfor 0 i opptaket? Samme spørring med ulik User-Agent | (kommandoer i økten; reproduserbart med `curl -A`) | **Mozilla-lik UA: 200, 20 treff. Standard UA fra Nodes `fetch` (`node`): 403. Tom UA: 403** med teksten «Please set a user-agent and respect our robot policy». Samme resultat med Nodes egen `fetch` (`NODE_USE_ENV_PROXY=1`): standard UA 403, nettleser-lik UA 200 med 20 treff. |

## Konklusjon og sikkerhet
- **Bevist:** Wikidata gir treff for Ranheim i dag; spørringen, parseren og kjeden fungerer; Wikidata-kandidater overlever filtrene; Nodes standard-`fetch` får 403 fra Wikidata.
- **Sterkt indisert, ikke observert direkte:** at CI-opptakene (B1–B4, Node) fikk 403 og at feilen ble svelget. Jeg har ikke CI-loggen eller kildestatusen fra den kjøringen (den ble ikke lagret i opptaket). Alternative CI-forklaringer (rate limit fra delte runner-IP-er) er ikke utelukket, men 403 på standard UA er reprodusert og forklarer 0 treff fullt ut.
- **Forklarer også hvorfor feilen var usynlig:** `hentOpplevelser` bruker `Promise.allSettled` og setter `status.wikidata = 'feil'`, men `pakkeKilder.opplevelser` (og CI-adapteren) behandler det bare som feil hvis *alle tre* kilder feiler. En Wikidata-feil gir derfor «ok» med færre kandidater, uten spor i opptaket.
- **I appen:** nettleseren setter User-Agent selv (et forbudt header-navn å overstyre), så produksjon sender en nettleser-UA og får svar. Ikke verifisert i en ekte nettleser mot ekte side herfra.

## Konsekvenser
1. **Alle B-live-opptakene (B1–B4, `pakker-live`-workflowen) mangler Wikidata.** Tallene de ga om antall pakker, kall og tid til første gjennomførbare, og påstanden «bare natur», gjelder derfor et snevrere datagrunnlag enn appen har. `docs/opplevelsestrakt-ranheim.md` er rettet med dette.
2. **Med Wikidata i spillet** er kandidatmengden i B4-utvalget omtrent dobbelt så stor, og kultur/park/topp kommer med. Det betyr også **flere USIKRE turer** (åpningstid ukjent for kirker, museer og kulturminner) og flere oppslag/mer tid å måle på nytt.
3. **Det svelgede feilsporet er en feil i seg selv:** brukeren kan miste en hel kildeklasse uten at noe sier det («si hva du ikke vet»).

## Utført: A og B (live-traceren; ingen endring i appen)
**A — User-Agent.** `scratchpad/tracerPakker.mjs` sender nå `User-Agent: pakker-live/1.0` på alle opplevelseskallene (`KLIENT_UA`, `hentHoder`, `lagHentere`). Et generisk produktnavn med versjon: Wikimedia godtar det (HTTP 200, 20 treff, testet), og det sendes ingen prosjekt-, bruker- eller kontaktopplysninger til eksterne tjenester. Appen er upåvirket (nettleseren sender selv UA). Ende-til-ende mot ekte nett: med ny UA er alle tre kilder `ok`; med gammel oppførsel (uten UA) gir Wikidata `feil`.

**B — kildestatus i opptakene.** `målt()` teller nå `ok/feil/mangler` pr. *underkilde* (turrute, miljodir, wikidata) fra opplevelser-svaret, og adapteren loggfører feilgrunner pr. vert (`lagHentere().feilgrunner()`, f.eks. `query.wikidata.org: HTTP 403 ×32`). Hvert startpunkt i opptaket får `kildestatus`, `feilgrunner` og `advarsler`; `tracerRanheim.mjs` lagrer `kilder` pr. stopp. **Rapportene (`rapportB2`, `sammendragMd`) åpner med en «ADVARSEL: kilder feilet»-seksjon og en kildetabell** når en kilde har feilet helt eller delvis, og traceren skriver advarselen til stderr (synlig i CI-loggen). Totalstatusen er uendret (en delvis feil gir fortsatt «ok» på totalen, det er nettopp derfor underkildene telles). Jobben feiler ikke på advarsel; det er en bevisst grense (forbigående feil skal ikke velte en 90-minutters kjøring).

**Testet:** `tests/tracerKilder.test.js` (11 tester: UA på hver forespørsel, 403 og nettverksfeil loggføres pr. vert, delvis feil synlig selv om totalen er ok, nullstilling, advarselstekst, advarselsseksjon før resultatene, ingen seksjon når alt er ok eller opptaket er eldre); 11 mutanter drept.

**Ikke gjort:** `pakker-live` er **ikke kjørt på nytt** (kjøring bruker GitHub Actions i opptil 90 min og kaller Entur, Valhalla, Overpass, Wikidata m.fl.; den nye kjøringen endrer målegrunnlaget for B-seriens tall, så resultatene må føres inn bevisst). Den må dispatches fra denne grenen for å få med rettelsen. De eksisterende opptakene er uendret og mangler fortsatt Wikidata og kildestatus.

## Forslag (A og B er gjort; C og D gjenstår, hver bør ha egen beslutning og test)
- **A. (gjort, uten ny kjøring)** Rett CI-adapteren (`scratchpad/tracerPakker.mjs`, `liveKilder`) til å sende en User-Agent som oppfyller Wikimedias policy, og la `pakker-live` kjøre på nytt. Endrer målegrunnlaget for B-seriens tall, så resultatene må føres inn på nytt.
- **B. (gjort)** Lagre kildestatus per stopp i opptakene** (turrute/miljodir/wikidata ok/feil), så en stille feil aldri igjen ser ut som «null treff».
- **C. Vis kildefeil i søkemodellen** (dekning: «Wikidata feilet for N stopp»), slik at en tom kildeklasse sies høyt i appen. Det er en kontraktsendring, så den krever egen plan.
- **D. Mål trakten på nytt** med Wikidata (flere typer, flere usikre) før topp-N og stoppbredde vurderes.
