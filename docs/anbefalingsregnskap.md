# Anbefalingsregnskap v1 (v1.218.602) — måleinstrument

Formål (produktstrategien): vite om Reisefølges anbefalinger faktisk er nyttige og gjennomførbare, før beslutningsmotoren optimaliseres. **Måleinstrument, ikke læringsmotor:** ingen terskel, vekt eller rangering leser regnskapet (bundet av `tests/anbefalingsregnskap.test.js`).

## 1. Eksisterende observasjonsgrunnlag (lest i koden)
- Anbefalingen oppstår på ÉN plass: `velgAnbefalt(del.rekker, lesOptimalisering())` i `_tegnAutoTavle` (`src/views/auto.js`). Observasjonsgrensen er rett etter at den og gangtiden er regnet, før visning — uten å flytte beslutningslogikk.
- Identitet: `anb.rad.call.serviceJourney.id` (turen) + avgangstid. Realtid endrer avgangstiden uten å endre turen → **samme anbefaling oppdatert**, ikke ny.
- Signaler som finnes: ombord-tolkning (`ombordTilstand`: sikker/valgt/reise/tolket), posisjonskvalitet (`posGrå`), kontekstfase (`kontekstFase`). Lagring: `storage` (`t.anbefalingsregnskap`), reiselogg: `logEvent`.

## 2. Hva som registreres (per anbefaling aktiv ≥ 10 s)
Tur-id, avgangstid, linje, fra-stopp, retning, kriterium (`t.optimaliser`), begrunnelse, gangtid (målt/anslått), «gå om»-margin, gjennomførbarhet (siste), fase (på vei/venter), første visning, varighet aktiv, antall oppdateringer, om erstattet av en annen tur, om brukbar posisjon rundt avgangen. **Ingen koordinater eller posisjonsspor.** Poster eldre enn 90 dager slettes; maks 200; «Slett regnskapet» i Innstillinger (og «slett alt appen husker»).

## 3. Utfall (avledet, aldri spurt): kategori + kilde + konfidens + begrunnelse
| Kategori | Når | Konfidens |
|---|---|---|
| sannsynligvis fulgt | ombord-tolkningen så deg på anbefalt tur | høy (sikker/valgt/reise), middels (tolket) |
| sannsynligvis valgt annet | ombord på en annen tur −3…+10 min rundt avgang | middels, lav ved tolket |
| sannsynligvis ikke gjennomført | anbefalingen ble ugjennomførbar mens posisjonen var god rundt avgang, og ingen ombord-signal | lav |
| ukjent | alt annet — GPS-bortfall, bakgrunn, gammel posisjon, eller bare ingen ombord-signal | ingen |
**Manglende data er aldri en mislykket anbefaling.** «Ukjent» holdes utenfor negative tall i oppsummeringen.

## 4. Hva som IKKE kan utledes
- At brukeren *valgte* anbefalingen (ingen «velg»-handling finnes; «valgt» er ikke observerbar i dag).
- At brukeren *gjennomførte* den (GPS-tolkning er en indikasjon, ikke et bevis; en ubemerket påstigning ser ut som «ukjent»).
- Om anbefalingen var *bedre enn alternativene* — det krever å logge de tilgjengelige alternativene og sammenligne reisetid/margin (neste analytiske nivå; ikke i v1).
- Om brukeren *så* anbefalingen (10 s synlig er ikke bevis; derfor logges varighet og erstatninger).
Simulerte scenarioer i testene dokumenterer logikken, ikke faktisk brukeradferd.

## 5. Eksempel på oppsummering (Innstillinger → «hva appen har lært»; også én linje per utfall i reiseloggen som `regnskap`)
«Siste 30 dager: 14 anbefalinger · 9 sannsynligvis fulgt · 2 andre valg · 3 ukjente.»

## 6. Målinger å undersøke før neste beslutning
1. Andel ukjent (hvis > ~50 % er datagrunnlaget for svakt til å si noe).
2. Fulgt / valgt annet — fordelt på kriterium (`tidligst-framme` vs. `første-du-rekker` vs. `mest-margin`), fase og målt/anslått gangtid.
3. Hvor ofte anbefalingen byttes (erstattet) før avgang og hvor mange oppdateringer en anbefaling får (stabilitet/ro).
4. Margin ved anbefaling vs. utfall (rakk/ikke).
5. For «valgt annet»: hva var alternativet (krever å logge alternativene — neste versjon).
Vurdering: **datagrunnlaget er ikke godt nok til å kalibrere beslutningsmotoren ennå** — utfallene er GPS-tolkninger uten fasit, og vi har ingen data på ekte turer. Først etter noen ukers bruk og en gjennomgang av andel ukjent og fordeling bør terskler og vekter vurderes, og da mot en uavhengig fasit (observerte turer).
