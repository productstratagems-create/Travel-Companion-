# Utflukt: hvor faller attraksjonene bort? (traktmåling, Ranheim)

**Mål:** finne ut hvor i kjeden attraksjoner forsvinner før de havner i en pakke, så vi vet hvor «flere attraksjoner» koster minst. **Ingen kode i appen er endret.** Måleskript: `scratchpad/opplevelsestrakt.mjs` (`npx vite-node scratchpad/opplevelsestrakt.mjs --skriv`), rådata: `docs/opplevelsestrakt-ranheim.json`.

## Metode (og hva som faktisk måles)
- **Data:** innspilte live-svar fra Ranheim, Trondheim (`live-ranheim-diagnose-2026-12-01`, to datoer: 5. og 9. des.) med rå kandidatlister per stopp, og pakkene fra de innspilte B4-kjøringene (`live-b4*`, `live-utvalg`).
- **Funksjoner:** de samme som pakkebyggeren bruker (`erSynlig`, `erMat`, `utenMat`, `velgVisning(…, 1, null)`, `trinnFor`). En pakke får *toppvalget* ved hvert stopp (`parKombinasjon`), ikke flere.
- **Enhet:** *distinkte attraksjoner* (kilde-id, ellers navn + avrundet posisjon). Den samme attraksjonen ligger ofte nær flere stopp og telles én gang. Dette er attraksjoner, ikke pakker.
- **B4-utvalget:** pakkesøket slår bare opp de **8 nærmeste stoppene i de 4 nærmeste retningene** (`utvalg.js`: `maksRetninger` 4, `maksStoppPerRetning` 8). Jeg har gjentatt målingen for akkurat de stoppene, slik at tallene kan sammenlignes med det pakkene faktisk kan se.
- **Selvkontroll i skriptet:** tallene må være monotone (topp-1 ≤ topp-2 ≤ … ≤ mengden) og delmengder av hverandre; ellers kaster skriptet.

## Trakten
> **OBS (rettet):** tallene i denne tabellen er fra opptak **uten Wikidata** (CI fikk 403). Se `docs/wikidata-avklaring.md` for hva som endrer seg: B4-utvalget har 49 distinkte attraksjoner i dag, ikke 22–23.

| trinn | 5. des. | 9. des. |
|---|---|---|
| **Alle stopp med oppslag** (136 / 236 stopp): rå treff inkl. duplikater | 429 | 588 |
| Distinkte attraksjoner i hele oppslaget | **130** | **161** |
| … etter synlighet og «ikke mat» | 130 | 161 |
| **B4 ser** (4 retninger × 8 nærmeste stopp) | **23** | **22** |
| … toppvalg per stopp (det pakkene bruker) | **12** | **13** |
| … hvis vi tok topp-2 / topp-3 / topp-5 per stopp | 17 / 20 / 23 | 17 / 19 / 22 |
| **Brukt i de innspilte pakkene** (alle kjøringer og datoer samlet) | **15 distinkte** (1 470 forekomster) | |

Kilder i hele oppslaget: **turrute 90–96, Miljødirektoratet 38–63, begge 2. Wikidata: 0.** Typer: ruter og friluftsområder (trinn 2) 77–85, regional turrute/sterkt reisemål (trinn 1) 48–72, nasjonal turrute (trinn 0) 4–5; **ingen kultur, severdigheter, parker eller kirker (trinn 4)**.

## Hva tallene sier
1. **Største tap er stoppbredden, ikke filtrene.** Filtrene (synlighet, ikke mat) fjerner ingenting. Fra 130–161 attraksjoner i oppslaget ser pakkesøket bare 22–23, fordi det bare slår opp 32 stopp. Å se flere stopp er den billigste veien til flere attraksjoner, men koster oppslag og tid (B4-grensene).
2. **Toppvalget halverer det som er igjen** (12–13 av 22–23). Innenfor de samme stoppene gir topp-2 17, topp-3 19–20 og topp-5 22–23. Det er en bedring på 40–70 % uten flere oppslag.
3. **Pakkene bruker 15 av 22–23** synlige attraksjoner i B4-utvalget. De 15 er 9 utfartsområder, 5 turruter og 1 nasjonal turrute. Alt er natur.
4. **Wikidata ga null treff i opptaket, men det er et målefeil, ikke virkeligheten.** Avklart i `docs/wikidata-avklaring.md`: CI (Node) får HTTP 403 fra Wikidata på standard User-Agent og feilen ble svelget; med nettleser-UA gir samme spørring 200 og 238 kandidater for de 32 B4-stoppene (kjeden totalt 49 distinkte attraksjoner mot 22–23 i opptaket). **Tallene over (22–23 → 12–13 → 15) gjelder derfor et datagrunnlag uten Wikidata, og kultur/severdigheter/parker mangler i dem av den grunnen.**

## Begrensninger (må leses sammen med tallene)
- **Én region (Ranheim) og to datoer.** Sier ingenting om andre byer, småsteder eller bygder; slike steder har trolig færre kandidater og kan oppføre seg annerledes.
- **Ulike tidspunkt:** diagnose-opptaket (kl. 06) og B4-kjøringene (08–09) er ikke samme kjøring. De 15 brukte er samlet over flere konfigurasjoner (sekvensiell, samtidig, runder, med/uten grenser), så de er en øvre mengde, ikke ett søk.
- **8 av 32 B4-stopp manglet oppslag** i diagnose-opptaket (24 av 32 med data); B4-tallene er derfor trolig litt for lave.
- **Pakker er ikke attraksjoner.** Flere attraksjoner betyr ikke automatisk flere gjennomførbare pakker: hvert par må fortsatt rekke lunsj, åpningstid og hjemreise (og kultur uten åpningstider blir USIKKER).
- **Ikke målt:** Wikidata-status, åpningstidsdekning per type, kvaliteten på topp-N (ev. støy), og tiden/kostnaden ved å se flere stopp.

## Hva dette betyr for «flere attraksjoner»
1. **Wikidata er avklart:** den virker og leverer kirker, museer, parker og topper (se `docs/wikidata-avklaring.md`); CI-opptaket manglet den på grunn av en 403. Mål trakten på nytt med Wikidata før topp-N og stoppbredde vurderes.
2. **Topp-N per stopp** og **variasjon i type** gir flere distinkte attraksjoner uten nye oppslag (12–13 → 17–20 i samme stopp).
3. **Flere stopp** gir flest (22–23 → 130–161), men koster mest i oppslag og tid.
4. Alt dette er forslag. Ingenting er endret, og hver endring bør ha sin egen reproduser-først-test og kostnadsmåling.
