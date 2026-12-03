# Reise – tilstandsmodell

Implementert i `src/views/reise/situasjon.js` (ren, uten DOM, kart og tilstand; testet i `tests/reise/situasjon.test.js`).

## Situasjonene

`DISCOVER, SELECTED, APPROACHING, ONBOARD, TRANSFER, ARRIVING, COMPLETED` + `UNKNOWN` (aktiv reise uten grunnlag for fase; ikke en av de sju, men aldri en gjetning).

## Fakta holdes adskilt

| Faktum | Betydning | Effekt |
|---|---|---|
| `valgt` | brukeren valgte en avgang, men har ikke startet reisen | → SELECTED |
| `aktiv` | reisen er startet (`state.jny` finnes) | → resten; vinner over `valgt` |
| `hypotese` | appen gjetter et reisemål | **ingen** (en hypotese er aldri en valgt reise) |
| `fase` | `vent / ombord / bytte / framme / ferdig` fra klokke og etappetider (`src/reisefase.js`); ukjent/manglende → `null` | → APPROACHING / ONBOARD / TRANSFER / ARRIVING / COMPLETED, ellers UNKNOWN |
| `ombord` | `ombord / ombord-tvil / vet-ikke` | **bare bekreftelsen**: `bekreftet`, `usikker`, `rutetid`; aldri situasjonen |
| `bevegelse` | `moving` osv. | **ingen**: «moving» er ikke «går», og «går» er ikke «bekreftet gange» (`gangBekreftet` er alltid `false`) |
| `posisjon` | `posState()` | **bare** «rekker du den» (`rekker()`), aldri situasjonen |
| `sanntid` | `liveness()` | **bare** merket «sanntid» / «etter rutetid» |

`rekker()` bruker appens ene definisjon (`canCatch`) og gir `'vet-ikke'` for grå/utløpt/ubrukelig/manglende posisjon og for ukjent gangtid. Stillhet leses aldri som «rekker ikke».

## Lovlige overganger (`LOVLIG`)

```
DISCOVER    → SELECTED
SELECTED    → DISCOVER, APPROACHING
APPROACHING → DISCOVER, ONBOARD, UNKNOWN
ONBOARD     → TRANSFER, ARRIVING, COMPLETED, DISCOVER, UNKNOWN
TRANSFER    → ONBOARD, ARRIVING, COMPLETED, DISCOVER, UNKNOWN
ARRIVING    → COMPLETED, DISCOVER, UNKNOWN
COMPLETED   → DISCOVER
UNKNOWN     → DISCOVER, APPROACHING, ONBOARD, TRANSFER, ARRIVING, COMPLETED
```

Ulovlige (testet): DISCOVER→ONBOARD, SELECTED→ONBOARD, COMPLETED→ONBOARD, ARRIVING→ONBOARD, ONBOARD→APPROACHING, APPROACHING→TRANSFER, DISCOVER→COMPLETED, COMPLETED→ARRIVING. `avgjør()` nekter da overgangen, beholder forrige situasjon og svarer `grunn: 'ulovlig-overgang'` med `avvist`.

## Ro

- **Brukerhandlinger gjelder umiddelbart:** velg, velg bort, start reisen, avslutt, ny reise.
- **Datadrevne skifter** (APPROACHING→ONBOARD, ONBOARD→TRANSFER/ARRIVING/COMPLETED …) må holde uavbrutt i `DWELL_MS` (8 s) før de gjelder; flimmer gir ingen skifte, og kandidatens klokke nullstilles når målet endres.
- **Gjenoppretting:** ved innstegning i Reise (`gjenopprett`) godtas det som faktisk er, f.eks. en reise startet i Underveis, direkte uten lovlig-sjekk og dwell.
- **En posisjonsfiks kan aldri skifte situasjon.** Testet: 60 fikser (god, unøyaktig, grå, med og uten «moving») gir 0 situasjonsskifter og 0 DOM-ombygginger.

## Kjent begrensning (bevisst)

`userContext.js` er **ikke** tatt i bruk. `docs/fikstakt.md` dokumenterer at det ikke finnes noen god spor-kilde for `userContext.spor` (12 fikser ≈ 11 s er for lite for `bevegelse.js`; `posTrailLang` er for glissent), så `movement`/`mode` forblir i praksis `unknown`. Reise antar derfor aldri gange, og APPROACHING avgjøres av brukerens valg, klokke og posisjonskvalitet, ikke av bevegelse. Når en spor-kilde finnes (steg 3b i `docs/brukerkontekst.md`), kan `bevegelse` kobles inn **som bekreftelse** uten å endre modellen.
