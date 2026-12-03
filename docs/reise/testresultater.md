# Reise – testresultater og verifikasjon

## Hele testsettet

- **6 024 tester grønne, 15 hoppet over, 1 feil** (`tests/opplevelseskort.test.js`, datoavhengig og **feilet allerede på main**; ikke berørt av Reise). Bygg (`npm run build`) OK.
- Nye tester: **339 i 9 filer** under `tests/reise/` (`meny`, `situasjon`, `fase`, `visningsmodell`, `journeyValg`, `index`, `kart`, `navigasjon`, `arkitektur`).

| Område | Dekning (filer under `tests/reise/`) |
|---|---|
| Alle sju situasjoner + UNKNOWN | `situasjon` (utledning), `visningsmodell` (innhold), `index` (hele veien i DOM: gjenoppretting midt i en reise i hver fase) |
| Lovlige/ulovlige overganger | `situasjon` (tabell, nektet overgang, gjenoppretting, brukerhandlinger, dwell/flimmer) |
| Manglende eller utløpt GPS | `situasjon` (`rekker`), `visningsmodell` (aldri «rekker» uten god posisjon), `index` (grå posisjon endrer ikke situasjonen) |
| Usikker bevegelse; gange kontra kjøretøy | `situasjon` (bevegelse påvirker verken situasjon eller bekreftelse; `gangBekreftet` alltid false) |
| Usikker ombordstatus | `situasjon` + `visningsmodell` (`ombord-tvil` ≠ bekreftet; uten signal = «etter rutetid») |
| Bytte mellom transportmidler | `visningsmodell` (T-bane etter buss, knapp overgang, «bli sittende») |
| Forsinket/manglende sanntid | `situasjon` + `visningsmodell` (merke, aldri ny situasjon) |
| Valgt reise uten aktiv reise; hypotese ≠ valgt | `situasjon`, `visningsmodell`, `index` (state.jny og state.sel urørt til «Start reisen») |
| Aktivering/deaktivering av menypunktet; persistens etter omstart | `meny` (standard AV, på/av, `vi.resetModules()`-omstart, bryter i innstillinger, `ALL_KEYS`, «tett»-klasse) |
| Navigasjon og browser history | `navigasjon` (`navTo`, `show`, `history.pushState({v:'v-reise'})`, krok kalt, no-op uten montering) |
| Ro: ingen omberegning/kartbevegelse av GPS-usikkerhet | `index` (60 fikser: samme DOM-noder, ett kart-tema), `kart` (60 fikser: én innramming, prikken flyttes, geometri tegnes ikke på nytt), `index` (avganger hentes ikke per tikk/fiks) |
| Ingen egen GPS-watcher/timer | `index`, `arkitektur` |
| Eksisterende Rute, Auto-reise og Underveis | `navigasjon` (kan åpnes som før, Reise skjules), `journeyValg` (`doBoard` uten `opt` er uendret), `situasjon`-rene delen av Underveis dekkes av `fase` (likhet med gamle `computeState`) og hele den eksisterende suiten (6 024 grønne) |

## Endringer i eksisterende tester (bevisst, med begrunnelse)

| Test | Endring | Hvorfor |
|---|---|---|
| `tests/nav.test.js` | `NAV_ITEMS`/`NAV_UNDER_INNSTILLINGER` og `VIEWS` har `v-reise` | Reise er et nytt, valgfritt menypunkt (alltid nåbart under innstillinger) |
| `tests/navUnderveis.test.js` | `NAV_ITEMS.length` 5 → 6 | samme |
| `tests/utfluktMeny.test.js` | Utflukt står etter Auto-tavle, ikke lenger sist | Reise står sist |
| `tests/dinRute.test.js` | kildetekst-test av `doBoard`: signaturen er `doBoard(opt)` og `dir` kan gis | `doBoard` fikk en valgfri `opt`; stien uten `opt` er den samme (kjøretest i `tests/reise/journeyValg.test.js`) |
| `tests/alight.test.js`, `tests/folden.test.js` | `NAER_FRAMME_MINS` er definert i `src/reisefase.js` og importert i `track.js` | én definisjon delt mellom Underveis og Reise; verdien 5 er fortsatt navngitt ett sted og ikke skrevet på nytt |

Ingen forventet verdi er endret for å få en feil til å forsvinne uten begrunnelse; de tre «kildetekst»-testene (`dinRute`, `alight`, `folden`) låste den eksakte koden og er oppdatert til den nye formen med samme intensjon.

## Mutasjonstest

32 mutanter av reglene som bærer korrektheten: overgangstabellen (DISCOVER→ONBOARD), dwell, «velg umiddelbart», `ombord-tvil` som bekreftet, bevegelse som gange, `rekker` uten grå-sjekk, valgt = aktiv, hypotese = valgt, ukjent fase gjettet, ulovlig overgang tillatt, framme-terskel og framme på ikke-siste etappe, vent-grense, «neste» ikke andre, «rekker» alltid, usikker sagt som sikker, nøkkel som følger nøyaktighet, «0 min å gå», innramming over brukerens kart, signatur med posisjon, tema som ikke nullstiller eierskap, programmatisk bevegelse som gir eierskap, DOM bygd hver tikk, avganger hentet hver tikk, oppfriskingsintervall 0, flytteterskel av, start som sender deg til Underveis, Reise på som standard, Reise alltid synlig, «tett»-regel av, `doBoard` som ignorerer `dir` og som endrer Rutes rute.
**Fem overlevde først** (innramming over bruker med ventende tema; eierskap ved nytt tema; avgangshenting hver tikk + oppfriskingsintervall; «tett»-regelen trådte aldri inn i testen). Testene er skjerpet (fire nye) og **alle 32 er nå drept**.

## Skjermbilder (`docs/reise/skjermbilder/`)

Alle sju situasjoner, 390 px, lys og mørk (`<situasjon>-390-<lys|mørk>.png`), tatt i den **ekte appen** (vite dev, Chromium) med Reise slått på via innstillingen. Faktaene settes deterministisk i siden (avganger og reise bygget relativt til «nå»); nettverk mot Entur/Valhalla/Geonorge er blokkert i skriptet (`scratchpad/reise-skjermbilder.mjs`) slik at bildene er repeterbare. Posisjonen kommer fra den vanlige GPS-stien (testkoordinat via Playwright). Målinger i `resultat.json`:

- Neste handling er den største teksten i visningen i **alle 14 bilder**, og er synlig uten å skrolle.
- Ingen horisontal skroll (`scrollWidth` = 390), ingen JS-feil.
- Seksjonsrekkefølgen følger tabellen i `produktmodell.md`; menyen viser «reise» (og «underveis» når en reise er i gang).

## Ikke verifisert herfra

- **Ekte GPS i bevegelse, en ekte reise** (buss/T-bane med bytte og avstigning): ingenting er prøvd på en telefon. Fasene og tidene er utledet fra rutetid; ombord-bekreftelse er ikke koblet.
- **Sanntid og forsinkelser** i en pågående reise (`state.lockedJourneyMeta`): testet med stubbet `liveness`-verdi, ikke mot en ekte forsinket avgang.
- **Kartfliser:** skjermbildene viser tomt kartlerret (fliser hentes ikke i skjermbildekjøringen); markører, prikk og innramming er testet i DOM og i bilder, men ikke utseendet mot ekte kart.
- **Mot Entur:** i en utforskende kjøring svarte Entur i sandkassen og DISCOVER viste ekte avganger (adapteren virket), men det er ikke gjort som et repeterbart, målt oppsett; testene bruker stubbede kilder.
- **iOS-PWA/menybredde:** seks menypunkt er sjekket på 390 px i Chromium, ikke på en ekte iPhone.
- **Dwell (8 s) og oppfriskingsintervall (60 s / 150 m)** er første anslag, ikke målt mot ekte bruk.

## Steg 1 (utvalget fra Auto-tavle og Auto-reise)

- Nye tester: `tests/reise/utvalg.test.js` (20), `utvalgDom.test.js` (10) og utvidelser i `visningsmodell.test.js` og `arkitektur.test.js`; Reise-testene er nå **378 i 11 filer**. Hele suiten: se PR.
- **Dekning:** knapperegler (står bare med begge sider eller hjemover-stopp; linjer bak; «+N»; tom knapp står ikke), delte nøkler (lesing skriver ikke; ugyldig/områdevalg leses som «alle»; skriving bare ved trykk; «hjemover» uten stopp lagres ikke), kartfilter (modus/linje/alt skjult), sortering (type først, snudd, bare når meningsfull), vanekort (grunn, framme, spor, gå-om, +N, tak = `DEST_BLOCK`, ingen boks uten vaner), gå-om bare med god posisjon, gangtidshysterese, 60 fikser gir ingen ombygging av knapper og kort, og at bare `inngang.js` rører lagring.
- **Mutasjon:** 22 mutanter. Tre overlevde først: en knapp uten linjer som likevel sto (testhull, lagt til), og to som viste seg å være overflødig kode (min egen `slice(0, 3)` og vakten mot tom vanelista: `destinations` har begge fra før; fjernet). Alle gjenværende er drept.
- **Funn underveis:** DOM-testen for ro avslørte at gangtiden endret seg av GPS-støy og bygde lista på nytt; rettet med `stabilGang`.
- **Skjermbilder:** `docs/reise/skjermbilder/discover-utvalg-{standard,filter}-390-{lys,mørk}.png` (retningsknapper, «Steder du har valgt før»-kort, sortering, filter-merknad, rader med spor/framme/gå-om); målinger i `resultat-utvalg.json` (ingen horisontal skroll, knapper 44 px, ingen JS-feil).
- **Ikke verifisert herfra:** at vanekortene treffer riktig ukedag/tid mot ekte historikk over tid, effekten på Auto-tavles oppstart når retningsvalget deles (Reise skriver bare ved trykk), og seks-på-rad-oppførsel av knappene på en ekte iPhone.

## Stoppvalget (samme som Auto)

- Nye tester: `tests/reise/stoppvalg.test.js` (12) og seks i `utvalgDom.test.js`; Reise-testene er nå **396 i 12 filer**.
- **Dekning:** geokoderens rekkefølge teller ikke (nærmeste vinner), vane foran nærmere, viktighet i samme bånd, bånd 0 avgjøres av avstand, stabilt valg (margin og bedre bånd), faste stopp, knutepunkt (naboer med nytt transportmiddel, tak, ikke fjerne stopp), geo.js-listen som kilde og geokoderen som reserve, hodebrikke, 60 fikser uten stoppskifte, meldingene (alt filtrert, ingen holdeplass).
- **Mutasjon:** 9 mutanter (rangering, faste stopp, pickStop-margin, knutepunkt, kilde, viktighetskall, «ingen holdeplass», filtermelding, hodebrikke). Én overlevde først (viktighetskallet var ikke testet); skjerpet og alle er drept.
- **Funn underveis:** testfiksturer som la to stopp over og under 100 m-grensen (`CLOSE_M`) utløste «bedre bånd» og dermed et legitimt stoppskifte; fiksturen er flyttet til samme bånd, og testen bruker nå ulike stoppnavn så et skifte er synlig.
- **Ikke verifisert herfra:** `state.nearestStations` på en ekte telefon over tid (GPS og trinnvis søkeradius), at rangeringen treffer samme stopp som Tavla i alle byer, og de ekte Entur-svarene for naboer (opptil fire kall per oppfrisking).

## Spor, tid og kart bak «Vis kart»

- Nye tester (14) i `visningsmodell.test.js` og `index.test.js`; Reise-testene er nå **410 i 12 filer**. Fire eldre assertions som søkte etter sporet inne i setningen eller radteksten er endret bevisst (sporet er flyttet til fakta-raden og til et eget radmerke).
- **Dekning:** fakta-raden i de fire situasjonene (spor/går/gå om; utelatt uten spor og uten god posisjon; ingen fakta om bord/framme), kartstandard per situasjon og `kanSkjules`, hodebrikkeregelen, kartknappen (ikke laget før trykk, vis/skjul uten nytt kart, nullstilling ved situasjonsskifte, synlig uten knapp i På vei, `aria-expanded`).
- **Mutasjon:** 10 mutanter (kartregel, hodebrikke, «spor ?», gå om uten rekker, nullstilling, kart alltid synlig, DOM-ignorering, radmerke), alle drept ved første forsøk.
- **Ikke verifisert herfra:** hvordan dette oppleves på en ekte telefon i bruk, og at Entur alltid fyller sporet (ellers utelates det).

## Karusell i toppkortet

- Nye tester: seks i `visningsmodell.test.js` (kandidater, rekkefølge, maks, uten god posisjon, nøkkel) og sju i `utvalgDom.test.js` (ARIA, teller, piler, tastatur, sveip, fast valg, 60 fikser, uten god posisjon); Reise-testene er nå **423 i 12 filer**. `arkitektur.test.js` lister den nye modulen `karusell.js`.
- **Mutasjon:** 10 mutanter (maks, rekker-filter, ett kort, sortering, pil-grenser, valgt kort glemmes, tastatur, klamping, husket valg, aldri tegnet), alle drept ved første forsøk.
- **Ikke verifisert herfra:** følelsen av sveipet (treghet, snap) på en ekte iPhone og i iOS-PWA, og om fem kort er riktig tall i bruk.
