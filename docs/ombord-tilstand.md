# «Hvor er du i trafikken» – delt tilstand (v1.218.361, leveranse A)

Mål (produkteier): appen skal utnytte GPS-sporet de siste minuttene og matche det mot den mest sannsynlige linjen/turen fra Entur, og alle visninger (Auto-reise, Auto-tavle, Reise) skal ta beslutninger ut fra **samme** svar – uavhengig av hvilken visning som er åpen.

## Bygd i denne leveransen
1. **Delt kandidatbasseng** (`src/api/kandidatBasseng.js`): ett `Map` (turens id → `{call, sett}`) som **mates ved kilden** i `api/entur.js` (`hentStoppAvganger` og `fetchBoard`) – altså av alle visninger, ikke bare Auto-reise-skjermen. Ingen nye Entur-kall. Utløp 15 min (`BASSENG_MS`), tak 400. `views/auto.js` re-eksporterer funksjonene og bruker samme Map (`_kandidatBasseng = DELT_BASSENG`).
2. **Delt tilstand** (`src/ombordTilstand.js`): `beregn(nå)` (kjører alltid; Auto-reise-skjermen bruker den hver tegning, som før), `tikk(nå)` (sentralt fra `scheduler.js`, **høyst hvert 3. s og ikke dobbelt** når noen nettopp har beregnet; bare med posisjon og synlig side), `hent()`, `abonner(fn)` (varsler bare når dom, låst tur eller ved/neste endres). Modulen importerer ingen visning; beregneren registreres av `views/auto.js` (der låsen, trasé-hentingen og turopptaket bor). Svaret: `{ nå, dom:{kind, grunn, kandidater}, lås:{nøkkel, linje, front, kilde, k}|null, påLinja }`.
3. **Sporet = de siste minuttene** (`trail.sporVindu`, `SPOR_VINDU_MS` = 150 s): `posTrail` (12 fikser ≈ 11 s ved 1 Hz) er kortere enn `ombord()` sitt krav om ≥ 20 s spenn (`OMBORD_MIN_SPENN_MS`). Vinduet slår sammen glisset `posTrailLang` og tett `posTrail`. Brukes av dommen (`_ombordDom`) og av låsen/rangeringen (`_påLinjaMedLåsRå`).

## Målt
- **FØR** (konstruert 1 Hz-buss, `tests/ombordSporVindu.test.js`): `posTrail` alene → «vet-ikke · kort-spor». **ETTER:** «ombord», riktig linje; gange gir fortsatt «går», og en tur utenfor ruta gir ikke «ombord».
- **I den ekte appen** (`scratchpad/reise-ombord.mjs`; geolokasjon-emulering 18 m/s langs en stubbet rute, appen står i **Reise**, ikke Auto-reise): før vinduet «vet-ikke · kort-spor» i 150 s; med vinduet «ombord», lås «300 sikker», neste stopp «Ryen» etter ca. 15 s.

## Ikke gjort / kjente forhold
- **Leveranse B** (Reise og Auto-tavle bruker svaret): hypotesekort uten startet reise, GPS-«ved/neste» i «Stopp foran», og relevans i Auto-tavle. Reise fyller fortsatt `ombord:null` og refetcher nærmeste stopp hvert ~150 m selv om dommen sier «ombord» (målt: 38 Entur-kall på 150 s mens bussen kjørte) – rettes i B.
- Auto-reise-koden er ikke flyttet fysisk (≈60 hjelpere), bare delt via beregner-registreringen. Planen sa «flytt»; dette er et bevisst avvik for å holde atferden nøytral.
- Tersklene (`OMBORD_MAKS_AVVIK_M` 150 m, `OMBORD_MIN_FART_MS` 10 km/t, 20 s) er uendret og umålt mot ekte turer; **ekte GPS-støy, tunneler, iOS i bakgrunn og ekte Entur-trasé for alle operatører er ikke prøvd.**

## Leveranse B (v1.218.362): Reise bruker den delte tilstanden
- **Hypotese uten startet reise** (`inngang.hypoteseNå`, `følgTur`, `avvisHypotese`; `topp.fyllHypotese`, `#rs-hypotese`): «Du ser ut til å være på linje X mot Y» (én kandidat eller den låste turen), ved tvil «Du er på en av disse» med høyst 3 kandidater og **ingen forhåndsvalgt**; «Følg reisen» starter reisen via Autos `joinJourney` (mot vanemålet når turen går dit, ellers endestopp) og **blir i Reise**; × avviser alle kandidatene i den **delte** avvist-mengden (`ombordTilstand.AVVIST_OMBORD`, den samme som Auto-reise bruker).
- **GPS bekrefter fasen** (`ombordBekreftelse`): låst tur / dom «ombord» med turen øverst → `bekreftet`; blant flere kandidater → `usikker`; ellers rutetid, som før.
- **Stopp foran fra GPS** (`stoppForanGps`, `reiseForan`): når GPS sier du er på turen, regnes stoppene fra stoppet GPS sier er neste, og «du er ved X» vises; ellers rutetid, merket «Etter rutetid – vi har ikke bekreftet hvor du er». Turens egne kall fra låsen leses foran etappens stopp (en reise startet med `joinJourney` har etappestopp uten id).
- **Ro mot Entur:** Reise henter ikke nærmeste stopp på nytt mens GPS-hypotesen står.
- **Målt i den ekte appen** (`scratchpad/reise-ombord.mjs`, geolokasjon-emulering, appen i Reise): hypotesen etter ca. 15 s → «Følg reisen» (ekte klikk) → ONBOARD «bekreftet», «Stopp foran: Fra GPS-sporet ditt. Ryen · om 5 min …», bane og stopp på kartet.
- **Funnet underveis (rettet):** bunnflaten fanget pekeren på toppen (`setPointerCapture`) → `click` ble rettet til toppen i stedet for knappen. **Knapper i toppen i kompakt trinn (Velg denne, Start reisen, innganger, Følg reisen) fikk ikke klikket sitt** i Chromium. Nå fanges pekeren bare på handle.
- **Auto-tavle er bevisst IKKE endret.** `reiseSyn` (v1.218.172) sier at Auto-tavle er for deg til fots ved stoppene og ikke skal se reisen/låsen; reisen du sitter på eies av Auto-reise. Det er en tidligere produktbeslutning; planen om å la tavla følge turen er derfor ikke gjennomført. Dommen er tilgjengelig via `ombordTilstand.hent()` hvis dere vil at tavla skal bruke den på en bestemt måte (f.eks. en tilbudslinje).
- **Ikke verifisert:** ekte turer og ekte GPS-støy; at overgangslistene (`fetchArrBoard`) er riktige for alle operatører (Entur stubbet); det globale «underveis»-chippet (`updateOnboardChip`) overlapper «Avslutt reisen» nederst i Reise når en reise er startet.
