# Brukerkontekst — `src/userContext.js` (#809 steg 2, v1.218.330)

**Datagrunnlag, ikke funksjonalitet.** Én struktur for «hva appen vet om brukeren nå», bygget av signaler som alt finnes.
Ingen konsument ennå: ingen rangering, anbefaling eller visning leser den (testet i `tests/userContext.test.js`).

```
{ position:     { available, lat, lon, accuracyM, observedAt, ageMs, kind, usable },
  movement:     { state: 'unknown', fartMS, confidence: null },     // steg 3 gir tilstanden; her bare observert fart
  transit:      { state: 'onboard' | 'uncertain' | 'unknown', confidence: null },
  stopRelation: { state: 'unknown', stopId: null },                 // steg 5
  updatedAt, expiresAt }
```

## Regler
- **Ren og kortlivet:** ingen `state.js`/`geo.js`/DOM/nett (arkitekturvakt i `tests/arkitektur.test.js`: når bare `position.js` og `haversine.js`). Lagres aldri.
- **`unknown` er ikke «nei».** Ombord-svaret `vet-ikke` blir `unknown`, aldri «ikke ombord». `ombord` → `onboard`, `ombord-tvil` → `uncertain`.
- **Posisjonskvaliteter holdes adskilt:** `position.kind` er `posState().kind` uendret (avslatt, utilgjengelig, tidsavbrudd, leter, ikke-spurt, ukjent-alder, borte, gammel, unoyaktig …). `available` følger `posState().usable` og utløpet.
- **Utløp:** `expiresAt = observedAt + KONTEKST_UTLØP_MS`; på utløpet (`nå === expiresAt`) er konteksten utløpt. Utløpt eller ubrukelig posisjon gir en **tom kontekst** (alt `unknown`, årsaken i `position.kind`).
- **`KONTEKST_UTLØP_MS` = 60 s er en FORELØPIG, UMÅLT grense** (samme tall som `POS_STALE_MS`) — ikke empirisk validert (#395). Grenseverdiene (−1 ms, på, +1 ms) er testet.
- **Funn:** `posState` regner både `gammel` (60–300 s) og `unoyaktig` som `usable`; utløpsgrensen her er strengere (60 s).

## Ikke med i steg 2
Bevegelsesinferens (steg 3), gange/annen bevegelse (steg 4), forholdet til stopp (steg 5), skyggemodus (6), rangering (7).

## Steg 3 (v1.218.331): står stille / i bevegelse
`src/bevegelse.js` (`inferBevegelse`) gir `movement.state` = `stationary` | `moving` | `unknown`; `byggUserContext` tar valgfritt `spor` og `forrigeBevegelse`.
`moving` betyr bare «grunnlag for bevegelse», ikke «går». `unknown` (for få/gamle/dårlige/motstridende data) er et fullgodt svar.
Fortsatt **ingen konsument** (ikke `auto.js`, `geo.js`, `pickStop` eller rangering), ingen lagring; hysteresen får forrige resultat inn som parameter.

`movement` = `{ state, fartMS (observert Kalman, uendret), forflytningMps (observert forflytningsfart over vinduet), confidence, windowSeconds, evidenceCount, reason }`.

**Metode:** rens sporet (tid, duplikater, `acc` ≤ 50 m) → robust forflytning D (median over par tidlig→sen halvdel) → støy σ (rms av `acc`, gulv 5 m) → z = D / σD → moving når z ≥ 4,5 og fart ≥ 0,5 m/s; stationary når z ≤ 2 **og** gange kan utelukkes; i dødsonen i mellom videreføres en **bekreftet** forrige tilstand høyst `HOLD_MS` (10 s, hypotese) etter siste positive evidens (`bekreftetVed`, fornyes ikke av å holde) — deretter `unknown`. «Urolig» spor (median-steg > 3σ og lav rettlinjethet) og forflytning mot Kalman ≈ 0 ⇒ `unknown`.

**`confidence` er IKKE en sannsynlighet:** `min(dataFaktor, margin)` avrundet til 0,05; `dataFaktor = min(1, n/8)·min(1, spenn/20 s)`, `margin` = avstand fra beslutningsterskelen (0 ved terskel, 1 ved 2×). `unknown` ⇒ 0.

### KORRIGERT i v1.218.332 (steg 3a): hysterese uten utløp var en feil
v1.218.331 holdt forrige tilstand i dødsonen **uten tidsgrense**. En sjelden falsk «moving» (~0,2 % per vindu) **låste seg** fordi «stationary» ikke kunne bevises igjen ved sparsom/støyete data: med hysterese var falsk «moving» 4–32 % mot ~0,1–0,25 % per vindu. Min påstand «falsk moving < 1 %» (steg 3) var feil — kalibreringen brukte en svak LCG og få seeds.
Rettelse: `bekreftetVed` + `HOLD_MS`; kalibrering på nytt med **mulberry32 og 30 seeds**, målt **både per vindu og over lange sekvenser med hysterese**, og **varighet** av feilaktige tilstander. `Z_OPP` 3,5 → 4,5 og `HOLD_MS` 10 s (20 s ga 2,4 % falsk moving ved σ8/takt 1 s/30 s vindu; 10 s + Z 4,5 ga ~0 %). Begge er hypoteser kalibrert mot konstruert støy.

### Funn fra simuleringen (seedet, KONSTRUERT støy — ikke ekte GPS)
- **Dagens `posTrail` (12 fikser ≈ 11 s ved 1 Hz) er for kort**: ikke et riktig grunnlag for stillstand (se analysen i #809). `pushFix` håndhever ikke minimumsavstand i tid (`TRAIL_MIN_MS` gjelder bare `closingRate`), så vinduet varierer med målefrekvensen. `trail.js` sier «about a minute at one fix a second», men 12 fikser ved 1 Hz er 12 s. Beslutning om eget bevegelsesspor (steg 3b) er utsatt.
- 30 seeds, vindu 30/60 s, σ 3–20 m, takt 1–5 s: falsk «moving» < 1 % per vindu **og** med hysterese; gange 1,0–1,6 m/s gir «moving» ≥ 90 % (σ ≤ 10, takt ≤ 3, vindu 60 s); hver falsk episode varer høyst 2·`HOLD_MS`.
- **Etter at bevegelsen opphører** varer «moving» typisk ~43 s og høyst ~44–52 s (vinduet på 60 s må først renses for bevegelsen) — det er vindulengden, ikke hysteresen, som styrer.
- Stillstand gjenkjennes først ved ~45–60 s med tett takt (≈1 s) og σ ≲ 8 m; ved takt 5 s aldri (for få punkter) — `unknown` er da det ærlige svaret.
- **Kalman-farten (`fartNå`) er for urolig til å bevise ro** (over 1 m/s for en som står stille i over halvparten av tiden): brukes bare som veto mot «moving» når den er nær null.
- `SIGMA_GULV_M` er i praksis overlappet av «urolig»-vakten og V_OPP-kravet (mutanten felles ikke av en egen test); gulvet beholdes som forsvar.

**Ikke validert:** målefrekvens, støyfordeling i bykløfter/innendørs, strupet bakgrunnsmodus, tunneler, stillestående busser. Alle terskler (`Z_OPP`, `Z_NED`, `V_OPP`, `HOLD_MS`, `MIN_FIKSER`, `MIN_SPENN_MS`, `BEVEGELSE_MAKS_ACC_M`, …) er **hypoteser** kalibrert mot simuleringen. Faktisk GPS-fikstakt er ikke målt (egen diagnostikk via reiseloggen kommer før historikkens lengde låses).

## Steg 4 (#809): går eller kjører
`src/ferdsel.js` (`inferFerdsel`) gir `walking` | `vehicle` | `unknown` og er koblet inn som **skyggeverdi** i `userContext.movement` (`mode`, `modeConfidence`, `modeReason`); fortsatt **ingen konsument** (ikke `auto.js`, `geo.js`, `pickStop` eller rangering), ingen lagring. Gjelder bare når bevegelse er bekreftet (`moving`); stillstand gir `unknown`/`ro`.

**Metode:** samme `målSpor` som steg 3 (én definisjon av netto forflytning, Δt og σD, nå utskilt fra `inferBevegelse`). Fart med usikkerhetsbånd (vNed/vOpp = D ∓ 2·σD over Δt) og fartens 90-persentil fra fikserpar ≥ 10 s fra hverandre. `walking`: vNed ≥ 0,6, vOpp ≤ 2,6 og v90 ≤ 3,2 m/s. `vehicle`: vNed ≥ 4,5 m/s. Alt annet `unknown` (dødsone: en bekreftet forrige tilstand holdes høyst `HOLD_MS`). `confidence` er styrken på grunnlaget, ikke en sannsynlighet.

**RETTET (steg 5):** formuleringen «brukerens ombord-svar» var feil. `ombord()` (`src/api/ombord.js`) er en INFERENS (sporet mot kjøretøyets forventede posisjon), altså ekstern kontekst, ikke et brukersvar. Se steg 5 under.

### Konfusjonsmatrise (seedet, KONSTRUERT støy, 30 seeds × σ 3/5/8 m, 60 fikser à 1 s — ikke ekte GPS)
| scenario | resultat |
|---|---|
| gange 1,0 / 1,4 / 1,8 m/s, gange med lysstopp | walking 100 % ved σ ≤ 5; ved σ 8 mer unknown; **aldri vehicle** |
| sykkel 5,5 m/s, buss 8–10 m/s med stopp | vehicle 100 % (alle σ), **aldri walking** |
| løping 3,0 m/s, buss 4 m/s | **unknown** (bevisst), aldri walking eller vehicle |
| **buss i kø 1 m/s i rett linje** | **walking (KJENT GRENSE)** — kan ikke skilles fra gange med fart alene (bundet som test) |

**Grenser (må sies høyt):** terskler er hypoteser kalibrert mot simulering, ikke mot telefoner; stillestående buss og buss i kø ser ut som gange/stillstand; tunneler, strupet bakgrunnsmodus, `pos.timestamp` på iOS og Android er ikke målt. Det sikreste signalet for «ombord» er brukerens svar eller kjøretøyets posisjon (egen leveranse, ikke bygget).

### Måling av grunnlaget (drift-målingen, eksport versjon 3)
For å kunne kalibrere mot ekte turer registrerer drift-målingen nå også, per minutt og som histogrammer (ingen koordinater): **rettlinjethet** (netto/banelengde: < 0,3 · 0,3–0,6 · 0,6–0,85 · ≥ 0,85) og **fart-skifter** sakte ↔ rask (< 0,5 / > 2 m/s mellom aksepterte posisjoner; gangfart ligger i dødsonen og teller ikke). Sammen med eksisterende banelengde per minutt gir det fartsklasse, retning og stopp-og-start per netto-forflytningsbøtte. For å få data: slå på «appen husker», gå en tur, kjør buss/T-bane, og kopier målingen.


## Steg 5 (#809): ferdselsmåte som samarbeid — sensor, ekstern kontekst og brukerens bekreftelse
`src/ferdselVurdering.js` (ren, ingen UI, ingen konsument utenom `userContext`): `vurderFerdsel`, `sporEpisode` og `børSpørre`. Appen estimerer; brukeren kan bekrefte eller korrigere; og appen kan la være å spørre.

**Tre kilder:** `sensor` (`inferFerdsel`), `ekstern` (`ombord()`: kjøretøyets posisjon mot valgt avgang; fersk < 60 s og konfidens ≥ 0,6) og `bruker` (`{ type: 'bekreftet' | 'korrigert', mode, gittVed, sensorVedSvar, episodeVedSvar }`). Prioritet: gjeldende brukersvar > sikker ekstern > sensor > `unknown`. Er ekstern og sensor tydelig uenige, er svaret `unknown` (ingen gjetning; en buss i kø ser ut som gange i sensoren). Resultatet bærer `kilde` (`sensor` | `ekstern` | `bruker-bekreftet` | `bruker-korrigert` | `ingen`), begrunnelse, `gjelderTil`, `utløpt` og `konflikt` (en sikker ekstern er uenig med brukerens svar; til senere spørsmålslogikk).

**Rettledningen er ikke permanent** (produkteierens valg): et brukersvar gjelder til en NY tydelig tilstand er identifisert (`sporEpisode`: en annen tydelig sensortilstand holdt i 15 s) ELLER 20 min etter svaret, det som kommer først. Utløpt svar faller tilbake til sensor/ekstern, aldri til «ikke ombord». «Jeg sitter på» gjør ingen til «ombord» resten av dagen. Bekreftet (appen hadde rett) og korrigert (appen tok feil) har samme utløp, men bekreftet kan bare styrke et estimat.

**Når bør appen spørre (`børSpørre`, spør aldri selv; UI venter):** konkret hypotese (sensor ≥ 0,25), utilstrekkelig konfidens (< 0,8), svaret endrer atferd (`harBetydning` oppgis av kalleren; mangler den, spørres det ikke), ingen relevant bekreftelse gjelder, og pause: 10 min etter besvart og 20 min etter ignorert spørsmål.

**Ikke bygget (bevisst):** spørregrensesnittet, lagring av svar, og kobling til `auto.js`/rangering. `userContext.movement` har nå `mode`, `modeConfidence`, `modeReason`, `modeKilde`, `modeGjelderTil`, `modeUtløpt`, `modeKonflikt`, og tar `ferdselBruker` og `ferdselEpisode` som valgfri input.
**Ikke validert:** alle tall (20 min, 15 s, 0,5/0,6/0,8/0,9, pausene) er hypoteser. Ekte telefondata og brukeratferd mangler; spørsmålsfrekvensen må måles før noe vises.
**Tester:** `tests/ferdselVurdering.test.js` (21, inkl. et helt forløp gange → buss → gange med sensorestimat fra seedede spor), tre i `tests/userContext.test.js`. 24 mutanter, to overlevde først (grenser som ikke var testet) og ble drept.


## Operativ versjon 1 (denne leveransen): felles kontekst med tre konsumenter
**Hva er bygget.** `src/kontekst.js` er den ene forvalteren. `geo.js _handleFix` mater `mat(fiks)` (ingen ny watcher). Forvalteren holder et tidsavgrenset observasjonsspor (`trail.pushObs`: 60 s, maks 90 punkter, bare i minnet, ikke koordinater i diagnostikk; `posTrail` urørt), regner `byggUserContext` høyst hvert sekund med forrige bevegelse/ferdsel/episode (hysterese fra de eksisterende modulene), og varsler abonnenter (`abonner`) bare når en dimensjon skifter (`signatur`). `hent(nå)` regner mot `nå`, så utløp (60 s) gir tom kontekst (alt unknown).
**stopRelation** (`userContext.stoppRelasjon`): `ved` (≤ `STOPP_VED_M`=120, samme tall som `geo.AT_STOP_M`, som nå importerer det), `nærmer`/`forlater` (bare ved `moving`, via `trail.approach`), ellers `unknown`. Stoppet velges av kalleren (kontekst beskriver, bestemmer ikke).
**Konsumenter.**
- *Auto-tavle (og Reise, som deler `rankStops`):* `auto.stopWay` spør `kontekst.retningTil` først (på det lange sporet) og faller tilbake til dagens `approach(posTrail)` når konteksten er ukjent/utløpt (`null`). Band 0, `pickStop`-margin og `pinned` er uendret; stillestående/ved → «staar» (ingen retningsstøy); ombord → «vet-ikke».
- *Auto-reise:* `fartKtx` — sitter brukeren på noe ifølge konteksten (`ombord` fra `_ombordDom`, eller sensor `vehicle`) regnes det som «i fart» (gangtid skjules). Valgt reise/mål røres ikke; tap av GPS gir bare `null`.
- *Rute:* `geo.startPunkt()` = eksplisitt `walkFromLL` > gyldig kontekstposisjon > `homeLL`; `statLL` (fast startsted) beholdes av `board.js` som før. Kontekst overstyrer aldri manuelt valg.
**Avvik fra planen / kjente grenser.** (1) Rute bruker kontekst bare til startpunkt; gangrute/avgangsstedsinfo fra bevegelse er ikke bygget. (2) `fast startsted` er `statLL`, ikke utvidet. (3) `auto.js` har fortsatt en egen `AT_STOP_M` i `api/approach.js` (forskjellig fra geo.js sin, eldre; ikke rørt). (4) Posisjonskategoriene er `position.kind` fra `posState` uendret (gammel/unoyaktig/utilgjengelig finnes der); ingen ny omdøping. (5) `transit.confidence` er fortsatt `null`. (6) Terskler er uvalidert mot ekte GPS; sykkel/løping/buss i kø klassifiseres ikke. (7) Ukjent `ombord` før auto-skjermen har kjørt `_ombordDom` = `unknown`.
**Tester:** `tests/kontekst.test.js` (18: observasjonsspor, 12 scenarier, tre konsumenter, ro/prioritet) + `tests/arkitektur.test.js`. Mutasjon: 8 mutanter (rate-limit, signaturvarsling, ombord, Rute-prioritet, sporutløp, ved-stopp, stopWay-kobling) — alle felt; to overlevde først (rate-limit, redundant gyldighetsvakt): test med beregningsteller lagt til, den redundante vakten fjernet.
