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
