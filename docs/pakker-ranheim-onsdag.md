# Ranheim onsdag — hvorfor stoppvalget endret seg (undersøkelse etter B2)

Spørsmålet (fra B2, `docs/pakker.md` §15.1): «Ranheim nordvest» var gjennomførbar alle tre lørdager, men ble ikke bygget onsdag 9.12. Er det forventet oppførsel eller en feil, og forsvinner relevante opplevelser? Data: CI-run 46589468831 (live, rutetid), lagret som `tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz`; reproduksjon: `tests/pakker/ranheimOnsdag.test.js` (14 tester). Verktøy: `scratchpad/tracerRanheim.mjs` (diagnose; rører ingen produksjonskode). Grensene 90/60/480 og lunsjgrensen 6 er **uendret** og brukt som de er.

## Funn
**Kort svar: ikke en datafeil og ikke «umulig på hverdager». Det er et utvalgsartefakt: onsdag ga utvalget ut et fjernt sted som første stopp, og taket på pakker brukte opp plassene på det.** Relevante lokale opplevelser (Strandsone Korsvika, Pilegrimsleden-Romboleden, Strandsone Hitratangen) forsvant derfor fra svaret, selv om de er like nåbare onsdag som lørdag.

Kjeden som avgjør stoppene, med det opptaket viser for nordvest:

| trinn | lørdag 5.12 | onsdag 9.12 |
|---|---|---|
| 1. Ett bytte: knutepunkt som vinner retningen (`ettByttePer`: flest områder, så flest steder) | **Strindheim** (2 områder, 14 steder) | **Trondheim S** (3 områder, 19 steder); Strindheim (2 områder, 14 steder) er nå nr. 2 |
| 2. Stedene (sortert lengst unna først) | alle 14 innen 5,1 km | 19 steder; **6 over 20 km** (Sund 33,7 km, Hopla, Rissa skysstasjon, Rylen, Esvikflata, Rørvik ferjekai), 13 lokale innen ca. 5 km |
| 3. `spredt(·,3)` = første, midterste, siste | Krutthusbakken · Ringve museum · Strindfjordvegen (alle lokale) | **Sund** · Ingemann Torps vei · Strindfjordvegen — det fjerneste stedet først |
| 4. Pakker (maks 2 per retning, maks 3 totalt) | Nordvest ga 2 pakker (V3 gjennomførbar 288 min, V1 usikker) | Nordvest ga 2 pakker, begge med Sund som stopp 1: **utreise 117 min → `BRUDD_UTREISE_FOR_LANG`**; vest (Rømme) utreise 91 min → brudd |

**Hvorfor knutepunktet endret seg:** rutetabellen onsdag gir Trondheim S tre områder i nordvest (inkl. de fjerne bygdene mot Fosen), mot to for Strindheim. Rangeringen er «flest områder, så flest steder», altså **et bredt knutepunkt vinner over et nært** — og det brede tar med fjerne steder. Dette er forventet etter dagens regel, men regelen er laget for «hvor kan jeg komme med ett bytte», ikke for «hvilke steder passer en dagstur».

**Forkastet og valgt (onsdag nordvest):** valgt: Sund, Ingemann Torps vei, Strindfjordvegen. Forkastet av `spredt`: 16 steder, bl.a. Lade gård, Lade idrettsanlegg, Ringve skole/museum, Østmarkveien, Olav Engelbrektssons allé, Jørgen B. Lysholms vei, Lade allé 80, Leangenbukta, Grilstadkleiva. Fullstendig liste: `ons.retninger[].alle/valgt/droppet` i opptaket og rapporten i CI-artefaktet.

**Forsvinner relevante muligheter? Ja, i dette utvalget.** Samme grenser (90/60/480), alle ordnede par blant 6 spredte steder i hver av de to første retningene (60 par per dato):

| | nordvest | vest |
|---|---|---|
| lørdag 5.12 | 18 gjennomførbare · 12 usikre · 0 brudd | – (ikke blant de to første) |
| **onsdag 9.12** | **12 gjennomførbare** (utreise 11–32 min, total 278–302 min) · 0 usikre · 18 brudd | **15 gjennomførbare** · 7 usikre · 8 brudd |

Standard utvalg onsdag ga **0 gjennomførbare** av 3 pakker. Onsdagens gjennomførbare nordvest-pakker bruker de samme opplevelsene som lørdag (Korsvika, Pilegrimsleden, Hitratangen), så **onsdag er ikke dårligere enn lørdag for Ranheim** — det er utvalget som sviktet. Opplevelser finnes også ved Sund (data mangler ikke); problemet er avstanden, ikke dataene.

**Forventet eller feil?** Delt:
- *Forventet etter dagens kode:* knutepunktvalget, `spredt`, taket 2/3 gjør nøyaktig det de er skrevet til.
- *Feil i produktforstand (designfeil, ikke regresjon):* (a) `spredt` tar første = lengst unna, så en enkelt fjern outlier styrer p1; (b) taket kutter pakker fra gode, nære par; (c) **klassifiseringen sier `IKKE_GJENNOMFØRBAR` over et utvalg, ikke over det mulige**. Det siste bryter beslutning 2: «ingen gjennomførbar pakke» skal bare sies når det er dokumentert, og her var det motsatt.

## Reproduksjon
`tests/pakker/ranheimOnsdag.test.js`:
- **A–G (opptak):** knutepunktrangering lør/ons; `spredt` reproduserer alle `valgt` i begge datoer; Sund først og 6 steder > 20 km; før-bildet (3 pakker, alle `BRUDD_UTREISE_FOR_LANG`, 117/117/91 min, klasse `IKKE_GJENNOMFØRBAR`); utvidet utvalg har 12 + 15 gjennomførbare; samme opplevelser lør/ons.
- **Mekanismen konstruert (deterministisk):** to fjerne steder først gir bare avviste pakker; lokale par gir gjennomførbare under samme grenser; `ettByttePer` velger ett knutepunkt etter «områder før steder»; taket 2 per retning / 3 totalt.
- **`it.fails` ØNSKET (ikke bygget):** «standard utvalg gir minst én ikke-avvist pakke når nære steder finnes». Feiler i dag (derfor `it.fails`); den begynner å feile som «unexpectedly passed» den dagen utvalget er rettet, og må da gjøres om til en vanlig test.
- **Mutasjonstest:** 3 mutanter (spredt → siste n, `maksPakker` 3 → 12, rangering områder/steder byttet) — alle drept; to overlevde først (ikke dekket av opptakstestene), og to tester ble lagt til.

## Det som ikke er verifisert
- Rutetid, to datoer, ett startpunkt. At utvidet utvalg gir gjennomførbare pakker betyr ikke at de er verdt å tilby, bare at ingen grense bryter.
- Hvorfor Trondheim S får tre områder onsdag er ikke undersøkt (avgangsmønster); regelen forklarer utfallet, ikke tabellen bak.
- Om andre startpunkter har samme outlier-mønster er ikke målt (Nesttun var gjennomførbar alle 4 dager med utvalget som var).

## Resultattilstander i fremtidig skjerm (beslutning 2) — designkrav, ikke bygget
Fire adskilte tilstander som aldri blandes, avledet av data (ikke av hva som mangler):
| tilstand | betyr | når den kan brukes |
|---|---|---|
| `INGEN_GJENNOMFØRBAR_PAKKE` | **dokumentert**: kandidatmengden er avgrenset og dekkende, og alle kjeder i den er bevist brutt | bare når `dekning` er «uttømt innen definert mengde» og ingen kjede er usikker/mangler data. **Aldri over et utvalg** (dette funnet) |
| `KUN_USIKRE_PAKKER` | minst én komplett kjede med ukjent ledd (åpningstid), ingen gjennomførbar | ofte |
| `MANGLENDE_DATAGRUNNLAG` | tomt svar/ingen lunsj som passer/gangrute mangler; kan ikke avgjøres | aldri presentert som umulighet |
| `API_FEIL` | kilde feilet; prøv igjen | aldri presentert som umulighet |
Dagens `analyse.startKlasse` slår de to siste sammen (`MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL`) og har ingen `dekning`; begge må endres før C1 (liten kodeendring i `analyse.js` og resultatmodellen, egen PR). Modellen bør få `dekning: { utvalg: 'spredt3', uttømt: false, kandidater, vurdert }` slik at «ingen pakke» ikke kan sies over et utvalg.

## Anbefaling (krever din godkjenning; ikke gjort her)
1. **Rett utvalget før C1, i en egen PR med kostnadsmåling:** (a) filtrer kandidatene med et rimelig utreisetak *før* utvalg (bruk `m`/første kollektivsøk, ikke et nytt tall — grensen 90 min gjelder allerede); (b) sorter nær → fjern, ikke fjern → nær, og ta spredning *innenfor* det som kan nås; (c) la `maksPakker` gjelde per retning i stedet for totalt, eller bygg fra flere knutepunkt per retning; (d) mål antall Entur-/Valhalla-kall mot dagens (diagnosen brukte ca. 60 par per dato i eksperimentet, som er for dyrt som produktoppførsel).
2. **Innfør `dekning` og de fire tilstandene** (§ over) som kontrakt før noen skjerm bygges; «ingen gjennomførbar pakke» tillates kun med uttømt dekning.
3. **Hverdager inn i testsettet:** minst én hverdag per startpunkt i CI-datoene og i fiksturer (B2 hadde én; denne undersøkelsen viser at den er den som avdekker utvalgsfeil).
4. Ikke endre 90/60/480 eller lunsjgrensen 6 (gjelder fortsatt; diagnosen viser at de ikke var årsaken — 90 min stengte bare ut de fjerne stedene).

**Neste steg:** jeg har ikke startet C1 eller noen kodeendring i `src/`. Vent på din godkjenning av punktene over.
