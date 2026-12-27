# Kjøretøydekning — fase 1 av «Bussen nærmer seg» (v1.218.739)

Strategien (§7, relasjonell reiseforståelse) krever kjøretøyposisjon som er pålitelig nok til at brukeren tør å handle på den. Dekningen er ufullstendig (dokumentets måling 19.12: 2 389 kjøretøy fra 23 kodeområder, ingen Ruter, ingen T-bane/trikk), så «vet ikke» er normaltilfellet.

**Fase 1 (bygget):** `scripts/maal-kjoretoy.mjs` + `.github/workflows/kjoretoy-probe.yml` (kun manuell start, ingen secrets, bare lesing). Måler per kodeområde: antall, alder på siste oppdatering (p50/p90, andel under 60 s = appens ferskhetsgrense `MAX_AGE_MS`), andel med forsinkelsesfelt, manglende avgangs-ID, ID-samsvar mot Journey Planner (stikkprøve), og om CORS slipper nettleseropprinnelsen inn.

**Fase 2 (ikke bygget):** ren modell `src/bussForhold.js`. **Fase 3 (ikke bygget):** rad-tekst på avgangsraden. Begge planlegges mot ekte målinger.

Ikke verifisert: alt om Enturs ekte svar (stigen v2+delay → v2 → v1 er uprøvd; sandkassen når ikke api.entur.io).
