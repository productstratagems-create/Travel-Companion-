# C1 integrasjonstracer B4 → C1 — rapport

**Status:** bygget etter produkteiers uttrykkelige ordre («Bygg tracer»). **Bygget før brukerundersøkelsen er gjennomført og analysert** — det er altså ikke en integrasjonsbeslutning, og kriteriene i `docs/c1-integrasjonsbeslutning-grunnlag.md` §5 (punkt 1–4) er *ikke* oppfylt. Tracer er testinfrastruktur (`tests/c1/tracer/`); ingen UI-integrasjon, ingen endring i `src/`, `prototype/`, navigasjon, appens flyt, søkemodell, grenser eller datakilder. Ingen PR, ingen merge.

## Hva den gjør
`sporSøk(scenario, kilder)` konsumerer **faktiske** `søkPakker`-hendelser (`retninger` → `pakke` … → `ferdig`), legger hver til med `oppdaterSøkemodell`, kaller `visSøk` og kontrollerer kontrakten etter **hver** hendelse (`kontrollerSteg`):
- søkemodellen validerer (`validerSøkemodell`);
- `oversikt` = gruppene = gruppeoverskriftene, `totalt` = antall pakker; hvert tall i overskrift/brødtekst er et oversiktstall;
- «ennå» bare mens søket pågår; søkestatus stemmer med pågår/stoppet/ferdig; stoppårsak står i omfanget ved grensestopp;
- språk: ingen prosent, ingen «alle/ingen muligheter», «uttømt» bare ved uttømt dekning, ingen interne koder, aldri «ingen funnet» mens søket pågår;
- kategorikontrakt: årsaksklassen avgjør «Datakilde feilet» / «Mangler opplysninger» / «Usikkert»; reserveforklaringen står ikke ved siden av annen forklaring;
- stabilitet mellom hendelser: pakker forsvinner ikke, en pakkes presentasjon endres ikke, første gjennomførbare endres ikke, tiden går ikke bakover og modellens tid = hendelsens tid, ingen hendelse etter ferdig, `pågår` = false først ved ferdig-hendelsen.

## Spor (10 deterministiske, offline)
A gjennomførbare (progressiv) · B uttømt · C ufullstendig (budsjett) · D API-feil · E manglende lunsj · F ukjent gangrute · K kun usikre · G stoppet av kallgrensen · H stoppet av tidsgrensen (deterministisk klokke via `kilder.klokke`) · I stoppet av kandidatgrensen · J ressursbrudd.

## Resultater
- **Kontrakten holdt etter hver hendelse i alle spor** (ingen brudd).
- **Livsløpet dekket med faktiske hendelser:** pågår uten pakker · delresultat · delresultat med bekreftet · usikkert · mangler · kildefeil · ikke beregnet · ferdig uttømt · ferdig GJENNOMFØRBARE_FUNNET · KUN_USIKRE_PAKKER · API_FEIL · stoppet av alle tre grenser · ressursbrudd. Dekningen er en test (feiler hvis noe ikke dekkes).
- **Tracer kan feile:** 9 mutanter drept (ferdig-hendelse beholder `pågår`; pakker forsvinner; første gjennomførbare overskrives; modellens tid avviker; oversikt feil; «ennå» alltid; stoppstatus ignorert; kategori feil; «Søker …» borte). Første mutasjonsrunde lot to overleve (tid i modellen, ingen KUN_USIKRE-spor) → kontrollen «modellens tid = hendelsens tid» og spor K ble lagt til, og begge ble drept. Mutantene rørte `src/` midlertidig; `git diff -- src` er tom.
- **C1-suiten:** 172 tester grønne (165 + 7 tracer-tester).

## Hva dette viser og ikke viser
**Viser:** presentasjonsmodellen (tekst + kategorier + oversikt + status) er konsistent med faktiske `søkPakker`/`oppdaterSøkemodell`-hendelser gjennom hele livsløpet, ikke bare med de innspilte og konstruerte scenarioene.
**Viser ikke:** ekte Entur/Valhalla/Overpass/Geoapify (kan ikke nås herfra; spor er deterministiske); ytelse eller tid på ekte enhet; at DOM-laget håndterer levende hendelser (tracer går til `visSøk`, ikke `oppdater`); lange søk; samtidighet utover det scenarioene bruker; brukerforståelse (H1–H7 uprøvd).

## Neste
Evaluering av tracer er dette dokumentet; videre arbeid avhenger av undersøkelsen. Ingen full UI-integrasjon er påbegynt.
