# Leveranse 3a: måling — motor for 1–3 opplevelser og lunsj av/på

KONSTRUERT fikstur (deterministiske kilder, 5 stopp i én retning, ubegrenset budsjett, `maksParPerRetning` 12). **Ikke live**: ekte Entur/Valhalla/Overpass nås ikke herfra, så kall og gjennomførbarhet på ekte data er ikke målt. Skriptet: `scratchpad/antall-maaling.test.js` (kjøres som vitest-fil).

| opplevelser | lunsj | pakker | kall totalt | kall/pakke | stedssøk | kollektiv | gange | gj.snitt total (min) | alle gjennomførbare |
|---|---|---|---|---|---|---|---|---|---|
| 1 | på | 5 | 56 | 11,2 | 10 | 25 | 15 | 195 | ja |
| 1 | av | 5 | 41 | 8,2 | 0 | 25 | 10 | 120 | ja |
| 2 | på | 12 | 73 | 6,1 | 10 | 37 | 20 | 285 | ja |
| 2 | av | 12 | 53 | 4,4 | 0 | 37 | 10 | 210 | ja |
| 3 | på | 12 | 69 | 5,8 | 8 | 40 | 16 | 375 | ja |
| 3 | av | 12 | 53 | 4,4 | 0 | 40 | 8 | 300 | ja |

## Hva tallene sier (og ikke sier)
- **Lunsj av sparer alle stedssøk** (0 mot 8–10) og 20–27 % av kallene.
- **Tre opplevelser koster ikke mer per pakke på fikstur** (5,8 mot 6,1) — min antakelse i planen («tre koster mer») var feil som måling: hurtigbufferen gjenbruker stopp, gangruter og oppslag, og færre lunsjområder søkes. Dette gjelder fiksturen; på ekte data med flere ulike stopp kan det bli annerledes. Kallreservasjonen per forsøk er derfor satt konservativt (3 → 38, 2 og 1 → 25) og er **ikke målt live**; overskridelse vises som `KALLGRENSE_OVERSKREDET`.
- **Varighet vokser med antallet**: 3 opplevelser med lunsj ≈ 6 t 15 min mot 4 t 45 min for 2. Mot `maksTotalMin` og seneste hjemkomst vil tre ofte falle ut på ekte data; det er et vanlig utfall, ikke en feil.
- At alle pakker er gjennomførbare her er fikstur-egenskap (rause tider), ikke en påstand om virkeligheten.

## Kontraktsendring (bevisst)
`modellVersjon` 1.0.0 → **1.1.0** (minor): 1–3 opplevelser (roller A/B/C i rekkefølge), `scenario.antallOpplevelser` og `scenario.måltid`. De to lagrede eksempelmodellene (`modell-eksempel-*.json`) er regenerert; diffen mot forrige versjon er nøyaktig versjonsfeltet og de to nye scenariofeltene (verifisert linje for linje). Modeller med 2 opplevelser og lunsj validerer uendret.

## Mutasjonstest (motor)
15 mutanter (feil kjede-id, V3 ved én opplevelse, retur fra feil stopp, lunsj ikke avslått, tredje hopp utelatt, dekning som n·(n−1), lunsjsøk ved «alltid», kallreservasjon, tre like attraksjoner, roller, kjede i modellen, unike-nøkkel). Fire overlevde først; tre ble drept med skjerpede tester, og én var ekvivalent (`turRekkefølge` k = 2 ga identisk rekkefølge som `parRekkefølge`) og ble fjernet ved å la én definisjon gjelde.
