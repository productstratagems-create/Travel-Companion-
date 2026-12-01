# Utflukt: topp-N og variasjon i type — hva det gir (måling) og hva det koster

**Status:** bygget og slått på for Utflukt (vindu 3). Motorens standard er uendret (`utvalg.variasjonVindu: 1`), så B0–B4-tester og -opptak er upåvirket. Måleskript: `scratchpad/topNMaaling.mjs` (`npx vite-node scratchpad/topNMaaling.mjs --skriv`), rådata: `docs/opplevelsestrakt-variasjon.json`. Bakgrunn: `docs/opplevelsestrakt-ranheim.md`, `docs/wikidata-avklaring.md`.

## Regelen (forklarbar, ingen ny rangeringsmotor)
Ved hvert stopp-par velges opplevelse A og B blant de **N beste** ved stoppene (rangen er `velgVisning` sin, uendret):
1. en attraksjon som **ikke alt er brukt** i retningen (ellers toppvalget),
2. for B: en **annen typegruppe enn A** (kultur: kultur/severdighet/attraksjon; natur: alt annet),
3. beste rang.
Rekkefølgen er stabil (ingen tilfeldighet), B er aldri samme attraksjon som A, og pakkebudsjettene (12 par per retning, grenser for kall/tid/kandidater) er uendret. `variasjonVindu` 1 = dagens oppførsel; verdien valideres som positivt heltall.

## Måling (Ranheim, B4-utvalget: 4 retninger × 8 nærmeste stopp, 12 par per retning = **48 pakker i alle tilfeller**)
**Ekte kjede med nett (turrute + Miljødirektoratet + Wikidata):**
| vindu | distinkte attraksjoner | unike opplevelsespar | blandede pakker (natur + kultur) | kulturattraksjoner | m/Wikidata |
|---|---|---|---|---|---|
| 1 (i dag) | 12 | 12 | 4 | 1 | 1 |
| 2 | 18 | 24 | 21 | 6 | 6 |
| **3 (Utflukt)** | **19** | **24** | **26** | **6** | **7** |
| 5 | 21 | 26 | 26 | 7 | 9 |

**De innspilte kandidatlistene (CI, uten Wikidata):** 9 → 12 distinkte attraksjoner og unike par (vindu 2–5), ingen blanding (bare natur å velge mellom).

Lesing:
- I dag gir 48 pakker bare **12 ulike opplevelsespar**: den samme beste attraksjonen gjentas på tvers av stopp-par. Det er bortkastede kall. Vindu 3 dobler antall ulike par (24) uten å bygge flere pakker.
- Blandede pakker (natur + kultur) øker fra 4 til 26 av 48, fordi kirker, museer og kulturminner (rangert lavest) nå slipper til som opplevelse B.
- **Vindu 2 gir nesten det samme som 3** (18 mot 19 distinkte); 3 gir litt mer variasjon i typer. Mer enn 3 gir små tillegg.

## Kostnad og risiko
- **Antall pakker er det samme** (testet), men **flere ulike opplevelser gir flere ulike lunsjsøk-steder og færre cache-treff**. I den kontrollerte testen steg kallene 74 → 98 (+32 %). På ekte data er det ikke målt (målingen over teller attraksjoner, ikke kall); forvent en økning i lunsjoppslagene omtrent i takt med økningen i distinkte A-posisjoner. B4-grensene (400 kall, 120 s, 25 kall per pakke) gjelder fortsatt og stopper søket som før.
- **Kvalitet:** lavere rangerte attraksjoner (f.eks. enkelte kulturminner) slipper til. Rangen er uendret, men bredere utvalg betyr svakere gjennomsnitt. Ikke brukertestet.
- **Flere USIKRE turer:** kirker, museer og kulturminner har ofte ukjent åpningstid, og ukjent åpningstid gir USIKKER med vilje. Mer variasjon i type gir derfor trolig flere usikre og færre grønne turer.

## Hva som IKKE er målt
- **Gjennomførbarhet:** målingen teller attraksjoner i pakkene, ikke hvor mange som blir GJENNOMFØRBARE (lunsj, åpningstid og retur er ikke kontrollert her). Det krever et søk mot ekte Entur/Valhalla/Overpass.
- Én region og én dag; sier ingenting om småsteder og bygder. Tid til første gjennomførbare er ikke målt.

## Testet
`tests/pakker/variasjon.test.js` (13 tester, skrevet først): typegruppe og nøkkel, vindu 1 uendret, ubrukt først, annen type, ubrukt før annen type, B ≠ A, null og determinisme, scenario-validering, integrasjon (samme antall pakker, flere distinkte og blandede, kostnad begrenset til +50 %, «ubrukt»-minnet bygges opp, determinisme) og Utflukt-standard (vindu 3, kan overstyres). 12 mutanter: alle drept bortsett fra én ekvivalent (for vindu 1 gir variasjonsstien identisk resultat; den tidlige stien er en hurtigsti).
