# Kjøretøydekning — fase 1 av «Bussen nærmer seg» (v1.218.739)

Strategien (§7, relasjonell reiseforståelse) krever kjøretøyposisjon som er pålitelig nok til at brukeren tør å handle på den. Dekningen er ufullstendig (dokumentets måling 19.12: 2 389 kjøretøy fra 23 kodeområder, ingen Ruter, ingen T-bane/trikk), så «vet ikke» er normaltilfellet.

**Fase 1 (bygget):** `scripts/maal-kjoretoy.mjs` + `.github/workflows/kjoretoy-probe.yml` (kun manuell start, ingen secrets, bare lesing). Måler per kodeområde: antall, alder på siste oppdatering (p50/p90, andel under 60 s = appens ferskhetsgrense `MAX_AGE_MS`), andel med forsinkelsesfelt, manglende avgangs-ID, ID-samsvar mot Journey Planner (stikkprøve), og om CORS slipper nettleseropprinnelsen inn.

**Fase 2 (ikke bygget):** ren modell `src/bussForhold.js`. **Fase 3 (ikke bygget):** rad-tekst på avgangsraden. Begge planlegges mot ekte målinger.

Ikke verifisert: alt om Enturs ekte svar (stigen v2+delay → v2 → v1 er uprøvd; sandkassen når ikke api.entur.io).

## Målingen 28.12.2026 kl. 10:13 norsk tid (fase 1 kjørt)
3 486 kjøretøy fra 24 kodeområder (størst: SKY 1 070, TRO 310, AKT 294, ATB 237, NOR 229). **Ingen RUT, ingen T-bane/trikk.** Alder på siste oppdatering, median: ATB 3 s, KOL 5 s, MOR 13 s, VKT 2 s, INN 1 s, TEL 2 s, Vy 12–36 s; men SKY 952 s, TRO 992 s, BOR 1 387 s (andel yngre enn 60 s: 23–36 % mot 55–92 %). Forsinkelsesfelt på alle. ID-samsvar mot Journey Planner 5/5 i 23 områder, BOR 0/5 (stikkprøve på 5). CORS `*`. Feed 1,1 MB på 0,7 s (spørsmålet bruker trinn v2 + forsinkelse). **Én måling, ett tidspunkt (morgen).**

## Fase 2 (v1.218.741): `src/bussForhold.js`
Ren modell: `bussForhold({live, form, stopp, minTilAvgang, linjeHarPosisjon})` → `nærmer | ved | passert | ingen | skjult`. Avstand langs Enturs form; `skjult` = ingenting vises (området leverer ikke, uten form, posisjon ikke på formen, avgang for langt fram); `ingen` bare når linja ellers har fersk posisjon og avgangen er innen 10 min. Beslutning (produkteier): i områder uten data (Oslo) vises ingenting. Terskler i `src/terskler.js` (hypoteser). Fiksturene i `tests/bussForhold.test.js` er konstruerte med feltformen fra målingen — probe-artefaktet (`utvalg.json`) kunne ikke hentes fra sandkassen. Fase 3 (visning på anbefalt-kortet) er ikke bygget.

## Fase 3 (v1.218.742): visningen
`src/ui/bussTekst.js` (ren) gjør `bussForhold` om til én dempet linje under anbefalt-kortets rad (`.anb-buss`), bare på anbefalt-kortet. Avrunding: under 1 km til 50 m, 1–2 km til 100 m, over 2 km til 500 m. `skjult` (Oslo, uten form, avgang langt fram) = ingenting. Tilstandsbytte må holde i 3 s (`roligVerdi`), og roen nullstilles når anbefalt avgang byttes. `src/views/auto.js` abonnerer med `livePosFeed` bare på linja til den anbefalte avgangen. Ikke verifisert: ekte live posisjoner og linjeformer.

## Flere rader (v1.218.745)
Vanlige avgangsrader får en kort linje («Bussen 1,8 km unna» / «er ved stoppet» / «har passert») når avgangen går innen `BUSS_RADER_INNEN_MIN` (20 min) og Entur har fersk posisjon for akkurat den bussen. Til sammen høyst `BUSS_MAKS_LINJER` (4) ulike linjer abonneres på, anbefalt linje alltid med, så spørringene ikke vokser med tettheten. «Ingen posisjon» vises bare på anbefalt-kortet. Roen holdes per tur (3 s). Begge tall er hypoteser (`src/terskler.js`). Ikke verifisert: ekte posisjoner/former, og ny måling kveld/helg gjenstår.
