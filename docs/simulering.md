# Simuleringen — den ekte appen mot opptatte data (v1.218.618)

**Hva den er.** Et sett som kjører *den ekte appen* (dev-server + Playwright) mot opptatte Entur-svar, med kontrollert klokke og stubbet GPS, og leser resultatet via `window.__obs` (v1.218.617) og skjermen. Den lar oss spille av et reiseforløp — stå, gå, mister posisjonen, kommer ombord, går av — og se hva appen *sier* på hvert trinn, gjentakbart.

**Hva den ikke er.** Ingen ekte telefon, ingen ekte GPS-støy, ingen ekte kjøretøyfeed. Se «Begrensninger».

## Bruk
    npm run sim                              # lister scenariene
    npm run sim -- mortensrud-gange          # ett scenario → simulering/ut/<navn>.json
    npm run sim -- alle --gjenta=2           # alle, to ganger hver; skriver om beslutningsdata er identiske
    npm run sim:opptak -- <scenario>         # tar opp scenarioets verden LIVE (5–10 min, krever api.entur.io)
Krever Playwright (global eller lokal) og `node_modules/.bin/vite`. Dev-serveren startes og stoppes av kommandoen (eller gjenbrukes på `SIM_PORT`, standard 5199).

## Hvordan det henger sammen
- `simulering/opptak/*.json.gz` — rå opptak av alle kall mot `api.entur.io` (tid og sted i filnavnet).
- `simulering/lib/ren.cjs` — rene deler (testet i `tests/simulering.test.js`): rebase av tid (hele uker bakover, samme ukedag/klokkeslett), oppslagsnøkkel uten tid, sekvens-replay, variantfilter, geometri.
- `simulering/kjor.cjs` — harness. `simulering/opptak.cjs` — opptaker. `simulering/scenarier.json` — scenariobiblioteket.
- **Determinisme:** `page.clock.install` + `pauseAt` + `runFor`; hver Entur-forespørsel merkes av appens egen klokke (`__simt`) så riktig opptak velges uavhengig av harnessens timing; harnessen venter til ingen forespørsler er underveis før hvert steg og før hvert øyeblikksbilde. Ukjente kall feiler høyt; ingenting slipper ut på nettet. (Uten ventingen delte parallelle kjøringer seg ved en overgang som lå på kanten av et steg.)
- **Sekvens-replay:** per kall velges det siste opptaket ≤ simulert tid (tavla utvikler seg slik den gjorde under opptaket; etter siste svar gjentas det siste).

## Hva som er verifisert / ikke
- **Verifisert (2–3 kjøringer per scenario, parallelt):** alle ti scenarier ga identiske beslutningsdata *og* identisk radliste (`--gjenta=N` rapporterer begge nivåer). S2-regelen (grå posisjon gir ingen dom) fanges av en mutant (kopi av `src/` uten grå-grinden: kort og «gå om» kommer tilbake). Ombord-kjeden: hypotese («ombord-tvil») etter 10–20 s → «ombord» 30 s → bekreftet tur og «Neste stopp» ca. 2 min inn i turen.
  - **Negativ kontroll nå gyldig og ikke vakuøs:** sporet er forskjøvet 1000 m øst, verden er opptatt der (152 kall, 52 traséer), avstand til alle traséer ≥ 359 m → appen sier «vet ikke», aldri «ombord». Gangspor langs T-bane-sporet gir aldri «ombord» (men en kort «ser ut som du er på 3»-hypotese, se Funn).
- **Ikke verifisert / begrensninger:**
  - **Verdenen er statisk** etter opptakstiden (≈ 9 min). Gange eller kjøring utenfor opptatt område gir ukjente kall (feiler høyt, loggføres).
  - **Opptakene er mandag morgen/natt.** Annet tidspunkt/døgn må tas opp (`sim:opptak`).
  - **Ombord er syntetisk:** sporet følger den samme trasé appen selv henter (sirkularitet). Støy: σ ≈ 4 m uten ekte feilmønstre (tunnel, hopp, iOS i bakgrunn).
  - **Negativ kontroll** (`mortensrud-ombord-kontroll`) gjelder bare når `kontroll.gyldig` er true i utdata: sporet er ≥ 300 m fra alle opptatte traséer *og* verden er opptatt på den posisjonen. En kontroll uten opptak på stedet er vakuøs (ingen data → trivielt «ikke ombord»).
  - **Avlysning/forsinkelse** er konstruert (merket KONSTRUERT) — live-opptakene hadde ingen avlysninger.
  - **Avstigning** bremser i et vilkårlig punkt langs ruta, ikke nødvendigvis ved et ekte stopp.
  - Ingen ekte telefon/GPS; Valhalla, fliser og Geonorge er ikke simulert.

## Funn fra første løp (ikke endret i appen — produktspørsmål)
- Etter avstigning (stopp + 117 m gange vekk) beholder appen låsen «tolket, bekreftet» og «Neste stopp: …» i hele observasjonsvinduet (≥ 90 s).
- Et gangspor langs T-bane-sporet får i 10–25 s «ser ut som du er på 3 mot Kolsås» (sannsynlig) selv om dommen er «vet ikke».
- 5–7 «rekker ikke»-rader per øyeblikk ligger i den lukkede gruppen og er usynlige i DOM; bruk `window.__obs().tavle`.
