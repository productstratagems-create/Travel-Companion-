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
