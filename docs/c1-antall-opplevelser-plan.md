# Leveranse 3: antall opplevelser (1–3) og lunsj av/på — plan

Status: plan, ingen kode. Standard (2 opplevelser + lunsj) skal være **byte-identisk** med i dag; alle eksisterende tester er fasit for det.

## Funn (lest i koden)
- `scenario.js` har allerede `antallOpplevelser: 2` og `måltid: 'lunsj'` som faste verdier — innføringspunktet finnes.
- Kjeden er fast: `KJEDE.V1/V3` (`konstanter.js`), `planlegg.js` (E1,G1,O1,[lunsj],E2,G4,O2,G5,E3), `valider.js` (`kjede`-parameter), `resultatmodell.js` (`opplevelser` = nøyaktig to, roller A/B, `KJEDE[variant]`), `visningsmodell.js`/`turmodell.js` (`O1`,`O2`, «To opplevelser»), `sammensetning.js` (`parKombinasjon`), `pakke.js` (par `[i,j]`, `dekning.par.*`, `parTelling`).
- Dekningstellingen (`parTelling`, `n*(n-1)`) er bygd på par. Den må generaliseres til «ordnede n-tupler» uten å endre tallene for n = 2.

## Design (én definisjon, resten avledet)
1. **`kjedeFor({ antall, lunsj, variant })`** i `konstanter.js` — én funksjon som gir etappe-id-ene i rekkefølge. `KJEDE.V1/V3` blir `kjedeFor({antall:2, lunsj:true, variant})` (test binder dem). Id-er: `E1, G1, O1, …`; gange nummereres fortløpende; første kollektivhopp `E2`, andre `E4`, retur alltid `E3`; opplevelser `O1..O3`; måltid `M`.
2. **Lunsj av** = ingen `M`, ingen lunsjsøk (færre kall), kjeden uten måltidsleddet. **Lunsj på** = som i dag (V1 etter første opplevelse, V3 etter første hopp). Med 1 opplevelse finnes bare V1 (V3 krever stopp 2).
3. **Antall**: 1 → `E1,G1,O1,[G2,M,G3],E3` (retur fra stopp 1). 2 → som i dag. 3 → som 2, så `…,G5,E4,G6,O3,G7,E3`.
4. **Sammensetning**: `turKombinasjon(stopper, ved, n, {vindu, brukt})` — A, B, C ved ulike stopp, ulike navn, variasjonsvinduet (3) gjelder per posisjon; typegruppe-variasjonen sammenligner mot foregående valg. n = 2 delegerer til dagens `parKombinasjon` (uendret).
5. **Rekkefølge/budsjett**: `turRekkefølge(S, n)` (n = 2 → `parRekkefølge`); `maksParPerRetning`/`maksKall` gjelder uendret per bygget tur. Tre opplevelser koster flere kall (to hopp, tre opplevelsesoppslag): **måles**, ikke antas.
6. **Kontrakt**: `resultatmodell` får ny minor-versjon: `opplevelser` 1–3, roller A/B/C i rekkefølge, `antallOpplevelser`, `medLunsj`; gamle modeller (2 + lunsj) validerer fortsatt.
7. **Tekster/visning**: `visPakke`, `dagsforløp`, `turFra` («Én opplevelse (…)», «Tre opplevelser …», «uten lunsj»), sjekkliste uten matrad når lunsj er av; `turFra.matpauser` 0.
8. **UI (Oppdag)**: stepper 1–3 (standard 2) og lunsjbryter (standard på). Endring etter søk gir «Oppsettet er endret» som dato/start i dag (`nøkkel()`).

## Rekkefølge (tester først, mutasjon, mål)
- **3a motor**: `kjedeFor` + tester → `planlegg` generalisert → `valider`/`resultatmodell` → `sammensetning` → `pakke.js` (dekning). Regresjonsvakt: hele dagens suite uendret grønn. Nye fiksturer for 1, 3 og lunsj av, inkl. at feil i hopp 2 stopper kjeden presist.
- **3b tekster + UI**, skjermbilder lys/mørk 390 px.
- **3c måling**: kall og tid for 1/2/3 × lunsj på/av på fikstur (Ranheim-sporet); sagt høyt at ekte kostnad og gjennomførbarhet ikke kan måles herfra.

## Risiko og det vi ikke vet
- Dekningstellingen er der feil lettest sniker seg inn → egen test som binder tellingen for n = 2 mot dagens tall og for n = 1/3 mot en uavhengig opptelling.
- Tre opplevelser kan ofte ikke rekkes innen `maksTotalMin`/seneste hjemkomst; det er et realistisk utfall («ingen gjennomførbare»), ikke en feil, og skal sies slik.
- Ikke verifiserbart herfra: ekte Entur/Valhalla/Overpass; gjennomførbarhet på ekte data.
