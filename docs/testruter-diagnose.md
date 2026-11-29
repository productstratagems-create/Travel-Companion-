# Diagnoseruter mot ekte Entur (v1.218.337)

`diag-*`-rutene i `tests/testruter/ruter.js` (Mortensrud T → Tveita T, med og uten via Hellerud, på navn og på stopp-id, torsdag 08:05 / søndag 22:00 / onsdag 08:00) **måler ingen regler**. De rapporterer **HTTP-status, Enturs feilmelding, antall reiser og geokoderens treff per spørsmål** til `docs/testruter-diagnose.json` (ingen posisjonsdata). De spilles ikke av i `npm test` og tas ikke opp som fasit.

Bakgrunn: «Ruta kunne ikke hentes. Sjekk avreise og destinasjon.» (`views/board.js`) vises bare ved **HTTP 4xx** fra Entur — og skjedetrappen i `fetchTrip` (`api/entur.js`) kutter bare et avvist argument ved 200-svar med `errors`, ikke ved 4xx (`if (!r.ok) throw` kommer før svarkroppen leses).

## Kjør
- GitHub → Actions → **Testruter live (diagnose mot Entur)** → Run workflow (rute-id-er kan endres). Sammendraget i jobben viser JSON-en; den ligger også som artefakt `testruter-diagnose`.
- Lokalt med nett: `TESTRUTER_LIVE=1 TESTRUTER_ID=diag-mortensrud-tveita-navn npx vitest run tests/testruter.test.js` → `docs/testruter-diagnose.json`.

## Slik leses resultatet
| du ser | betyr |
|---|---|
| `slag: geokoder`, `treff` uten metroStation «Tveita» | stoppløsningen på «… T»-navn feiler (bind på stopp-id) |
| `slag: reise`, `status: 4xx`, `feilmeldinger` | Entur avviser søket — meldingen sier hvilket argument/hvorfor |
| `status: 429` | for mange forsøk (rate-limit) |
| `status: 200`, `harData: true`, `reiser: 0` | Entur har ingen reise akkurat da (tid/sporarbeid) |
| `medVia: true` feiler, uten via går | via-søket er for tungt; hovedsøket er uskadd |

**Ikke kjørt ennå:** Action er ikke kjørt (sandkassen når ikke Entur); selve rapportformatet er verifisert mot en stubbet 422-respons.

## Fasit fra brukerens logg (2026-11-29, Rute-fanen) og rettelse i v1.218.338
```
trip → NSR:StopPlace:58228 via NSR:StopPlace:58198 → NSR:StopPlace:59517
← 422
✗ trip HTTP 422
```
- Stoppløsningen er riktig (Mortensrud T = 58228, Hellerud = 58198, Tveita T = 59517): feilen er **ikke** navn/geokoder.
- **Via-søket får HTTP 422** fra Entur, ~15 s etter at det ble sendt (målt fra loggtidene): Entur gir opp på via-søket med full last (samme 422 som tidligere målt, `entur.js`). Stegene etterpå viste bare «Ruta kunne ikke hentes. Sjekk avreise og destinasjon.»
- Før v1.218.338 kastet `fetchTrip` `HTTP 422` før svarkroppen ble lest, prøvde ingenting annet, og viste en melding som pekte på feil sted.
- **Fra v1.218.338:** kroppen leses og logges (`← 422 — <Enturs melding>`); et via-søk med 400/413/422 får **ett lettere via-søk** (minimal, 5 reiser, uten `searchWindow` og valgfrie felt); feiler det også, vises **reisene uten via** med linjen «Entur klarte ikke via Hellerud akkurat nå (HTTP 422) — viser reiser uten via.»; 429 gir ett nytt forsøk etter 1,5 s (ikke via-fallback).
- **Ikke verifisert:** at det lette via-søket lykkes mot ekte Entur (stubbede svar i testene). Kjør Action «Testruter live» for fasit. Sidelasting av via-reiser (`fetchTripPage`) er ikke endret.
