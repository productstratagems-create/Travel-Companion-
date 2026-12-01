# C1 — stoppunkt 1: tekstmodellen (ingen DOM)

Godkjent avgrensning: C1 skal bevise at pakkemodellen kan formidles ærlig og forståelig — ikke at vi har et ferdig produkt. Stoppunkt 1 = tekstmodell + språktester mot scenariene. **Ikke gjort (vurderes separat):** prototype/DOM (stoppunkt 2), brukervalidering og evidensdokument (stoppunkt 3), inngang/navigasjon, integrasjon. Ingen endring i `src/`, `index.html` eller navigasjon; ingen nye kilder, grenser eller AI.

## Levert
- `prototype/pakker/visningsmodell.js` — ren funksjon: søkemodell 1.2.0 → norske tekster (`visSøk`, `visTilstand`, `visOmfang`, `visPakke`). Importerer ingenting; ingen DOM/nett/lagring.
- `tests/c1/scenarier.js` — elleve scenarier som søkemodeller: S1–S3 (ekte CI-opptak: Ranheim ons, Mortensrud tir/lør), S4–S5 (ekte: Tretten, bare usikre / manglende datagrunnlag), S6 (konstruert: API-feil), S7 (ekte: stoppet av tidsgrensen), S8 (konstruert: ressursbrudd), S9 (ekte: helligdagsregel), S10 (konstruert: uttømt), S11 (konstruert: ingen funnet, men ufullstendig — den sentrale formuleringen), samt en progressiv sekvens.
- `tests/c1/visningsmodell.test.js` (60 tester), `tests/c1/isolasjon.test.js` (arkitektur: ingen import fra `src/`, ingen nett/DOM/lagring, appen peker ikke hit).
- `docs/c1-stoppunkt1-tekster.md` — den faktiske teksten for hvert scenario (generert), til vurdering.

## Språkreglene (alle er tester, mutasjonstestet)
1. Ingen prosent/dekningsgrad, ingen «alle muligheter», ingen «ingen muligheter»; «alle kombinasjonene i søket» kun ved uttømt dekning **og** uten API-feil/manglende data.
2. Konkret omfang: stoppesteder (oppslåtte), kombinasjoner undersøkt / avvist uten full vurdering / ikke undersøkt (store tall rundes nedover, «over 28 000»), og hvorfor resten ikke er undersøkt (budsjett, tidsgrense, oppslagsgrense, kildefeil).
3. «Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte» + omfang + stoppårsak; aldri umulighet ved API-feil eller manglende data (egne tekster).
4. Bekreftet og usikkert adskilt pr. pakke, med hva brukeren bør gjøre; helligdagsregel forklares; rutetid ≠ sanntid; oppholdstid er anslag.
5. Ingen interne koder, tekniske statusord eller ingeniørspråk; ufullstendig beregnede pakker viser ikke «0 min» eller «Samlet tid».
6. Pågående søk: «Søker …», «så langt», aldri «ingen funnet» underveis.

7. **«over X» bare når tallet er større enn X** (`rund`): eksakte grensepunkt skrives eksakt («100», «250», «1 000», «28 000»); «over 250» først ved 251.
8. **Bekreftelser gjelder én reiseetappe om gangen:** «Utreisen fra Tretten til Bådstø er beregnet med rutedata.» (tilsvarende «Reisen videre» og «Hjemreisen»); det som ikke er beregnet står eksplisitt: «Ikke beregnet: lunsjen, reisen videre og hjemreisen.» Ingen global «avganger og ankomst er hentet fra rutedata».
9. **Pakkene er gruppert og tellet riktig:** *bekreftet* · *mulige, men usikre* (komplett kjede, noe ukjent) · *kunne ikke vurderes ferdig* (data manglet, en kilde feilet eller kjeden ikke er ferdig — grunnen står på hver pakke, ikke i gruppeteksten) · *går ikke*. Overskriften teller bare gruppen den omtaler; de som ikke kunne vurderes står i egen setning med eget tall («20 forslag kunne ikke vurderes ferdig. Hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.» — nøytral: ingen felles årsak påstås). **Forklaring pr. pakke i denne gruppen** har tre former med denne kontrakten: (a) en konkret usikkerhet (`usikkert`, bare ekte usikkerhet) og (b) «Ikke beregnet: …» (`ikkeBeregnetTekst`) beskriver *ulike forhold* og **kan forekomme samtidig** (S9 har pakker med begge: ukjent åpningstid og en reiseetappe som ikke er beregnet); (c) `ikkeVurdertForklaring` «Vi fikk ikke vurdert hele dagen.» er en reserve som **utelukker begge** — den vises bare når verken (a) eller (b) finnes. Reserven forklarer at vurderingen er ufullstendig, er **ikke** en usikkerhet, og står aldri i `usikkert`; ingen forklaring klassifiseres som en annen (testet).. Gruppestørrelsene er testet lik `dekning.utfall` for alle scenarier. En avvist pakke sier at én avgjørende begrensning er nok og at resten av dagen da ikke er beregnet.

## Funn ved gjennomlesing av de genererte tekstene (rettet, med tester)
**Runde 5 (reviewer):** presisert kontrakten: konkret usikkerhet og «Ikke beregnet» kan forekomme samtidig; bare reservelinjen er gjensidig utelukkende med begge. Test låser regelen (S9 + håndlaget pakke).

**Runde 4 (reviewer):** reservelinjen «Vi fikk ikke vurdert hele dagen» lå i `usikkert`, men en ufullstendig vurdering er ikke en usikkerhet. Nå eget felt `ikkeVurdertForklaring`, bare når ingen annen forklaring finnes (ikke ved siden av en usikkerhet eller «Ikke beregnet»), og aldri i `usikkert`; punkt 9 oppdatert til dagens nøytrale gruppetekst. Ingen av de elleve genererte scenariene trenger reservelinjen (alle ikke-vurderte pakker har konkret forklaring); den er dekket av håndlagde tester.

**Runde 3 (reviewer):** gruppeteksten for «kunne ikke vurderes ferdig» tilskrev alle pakkene samme årsak («fordi data manglet eller en datakilde feilet»), men gruppen rommer også pakker med ufullstendig kjede uten slike årsaker. Nå en nøytral setning («Hva som mangler står under hvert forslag og i oversikten over søket») — de konkrete årsakene står på pakken («Ikke beregnet: …») og i omfangsteksten, og bare når dekningen har slike utfall. En ikke-vurdert pakke uten annen forklaring får reservelinjen «Vi fikk ikke vurdert hele dagen» (runde 4: i eget felt `ikkeVurdertForklaring`, ikke som usikkerhet). Testkommentar rettet til «elleve».

**Runde 2 (reviewer):** «over» på eksakte tall (`rund`); global bekreftelse av reisedata i delvis beregnede pakker (S4, S5, S6, S10); usikre pakker telt sammen med pakker der data manglet, slik at overskriften («1 pakke») ikke stemte med listen (21); avviste pakker uten forklaring på hvorfor resten ikke er beregnet; utdaterte «ti scenarier»-kommentarer.

**Runde 1:**
Rå forklaringstekster fra modellen lekket til brukeren («0 kandidat(er) fra 3 søkeområde(r) …»); «Lunsj på null»; manglende tekst for `TOMT_INGEN_AVGANG_ETTER_KLAR_TID`; usikre pakker talt sammen med pakker der data manglet; «Samlet tid 0 min» for pakker uten beregnet reise; små bokstaver i stedsnavn; gjentatt usikkerhet; «alle kombinasjonene er undersøkt» ved API-feil.

## Kjente begrensninger i tekstmodellen (til vurdering)
- Omfangsteksten har mange tall; om den er forståelig er en hypotese (H4) som bare brukertest kan avgjøre.
- Teksten er skrevet av meg og er **ikke** brukerevidens; ekspertlesing erstatter ikke validering.
- Stedsnavn (f.eks. startpunkt) vises slik modellen har dem, med stor forbokstav.
- Bare norsk bokmål; ingen tilgjengelighetsvurdering (skjermleser, kontrast) før DOM finnes.
