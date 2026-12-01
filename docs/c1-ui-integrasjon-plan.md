# C1 — plan for full UI-integrasjon («utflukt») (UTKAST til godkjenning)

**Status: plan. Ingen kode skrevet.** Bestilt av produkteier («Full UI integrasjon»). Valgt inngang: under Innstillinger (`NAV_UNDER_INNSTILLINGER`, i tråd med B0-beslutningen 30.11.) + lenke fra Utforsk. Valgt synlighet: **vises for alle** — mot anbefalingen (skjult til undersøkelsen er analysert). Risiko registrert: H3/H4-misforståelser kan nå ekte brukere før de er undersøkt; integrasjonskriteriene i `docs/c1-integrasjonsbeslutning-grunnlag.md` §5 er ikke oppfylt. Datakilder: bare eksisterende B1–B4-kilder.

## Hva som skal bygges (og hva som flyttes)
1. **Kilder i appen** — `src/pakkeKilder.js`: flytter `liveKilder()` fra `scratchpad/tracerPakker.mjs` (importerer allerede `enturFetch`, `fetchNearbyPlaces`, `fetchWalkRoute`, `utforsk`, `hentOpplevelser`) til `src/`, med `AbortSignal` (avbryt) og ingen målelogikk. Ingen nye kilder; ingen endring i `src/pakker/*`.
2. **Søkestyring** — `src/views/pakker.js` (ny skjerm `v-pakker`): kjører `søkPakker` → `oppdaterSøkemodell` → `visSøk`, oppdaterer visningen ved hver hendelse, støtter start/avbryt, feil og stoppet søk. Reiseoppsett (start, dato, tidsramme) fra eksisterende tilstand (`state`/posisjon/`origin.js`) — se beslutninger under.
3. **Presentasjon** — porter DOM-laget fra prototypen (`dom.js`: kort, bokser «Bekreftet/Usikkert/Mangler opplysninger/Datakilde feilet/Ikke beregnet/Hvorfor den ikke går», status-kicker, omfang, live-region) til appens stilsystem (`src/style/*`, tokens/base finnes allerede). **Utelatt fra produktet:** scenariovelger, avspilling, proveniensmerker (registrert/beregnet/konstruert), innspilte data. Tekstmodellen (`visningsmodell.js`) flyttes til `src/` (ingen endring i innholdet) slik at appen ikke importerer fra `prototype/`; prototypen beholdes og importerer den ikke fra `src/` (isolasjonstestene tilpasses bevisst).
4. **Inngang** — ny rad «utflukt» i `NAV_UNDER_INNSTILLINGER` + lenke fra Utforsk (`v-leisure`), `index.html` (`v-pakker`), `main.js`/`navTo`/tilbake-håndtering. Ingen ny fane i bunnmenyen.
5. **Telling og samtykke** — følger eksisterende mønstre (`tellVist`, hva appen husker). Pakkesøk lagrer ingenting nytt uten samtykke; avklares ved bygging.

## Rekkefølge (hvert steg tester, committes og pushes; stopp ved avvik)
1. Flytt kilder + enhetstester med mocks (inkl. abort, feil, tom) — reproduser/mutasjonstest.
2. Flytt tekstmodellen til `src/`; hold hash-/innholdstestene (byte-lik innhold) og tracer-testene grønne.
3. Visning + søkestyring med **tracer-sporene** som testgrunnlag (levende hendelser gjennom DOM — det tracer ikke viste).
4. Inngang og navigasjon; eksisterende skjermer urørt (hele suiten grønn bortsett fra kjent `opplevelseskort`).
5. Se på ferdig skjerm: lys/mørk, 375/390/414, flere tilstander (mock-data; sandkassen når ikke Entur/Valhalla/Overpass/Geoapify), emulert reflow, tastatur/live-region/kontrast som i stoppunkt 2.
6. Dokumentasjon: `docs/pakker.md`, `docs/c1-ui-integrasjon.md` (hva som er bevist/ikke), oppdatert beslutningsgrunnlag.

## Hva som IKKE kan verifiseres herfra (sies høyt)
Ekte API-svar (Entur, Valhalla, Overpass, Geoapify, Wikidata) og ekte tid/ytelse på telefon. Kildeadapterne er prøvd mot ekte API i B1–B4-CI; i appen mot mock. Første ekte kjøring skjer hos deg — derfor foreslås en tydelig «prøv»-rutine og logging av feil (uten personopplysninger).

## Risikoer
- Brukerforståelse uprøvd (H1–H7) og vises likevel for alle.
- Kostnad: opptil 25 kall pr. pakke (B4-grense), samtidighet og tidsgrense styrer belastning mot Entur/Overpass/Geoapify; må vises som pågående og kunne avbrytes.
- Én stor ny skjerm i en stor kodebase (settings.js er 1 613 linjer; `main.js`-registrering): regresjonsrisiko mot navigasjon.
- Bundle-størrelse (`visningsmodell` + visning + kilder).

## Beslutninger jeg trenger før start
1. **Startpunkt og dato:** hva brukes som standard? (forslag: nåværende/valgt origin; neste lørdag, 10:00–seneste hjemkomst som i B4; kan endres)
2. **Søkegrenser i appen:** B4-standard (45 s tidsgrense?) eller strammere for mobil.
3. **Avbryt og start på nytt:** knapp for avbryt midt i søket (forslag: ja).
4. **Omfang nå:** bygg alle seks stegene i én leveranse, eller stopp etter steg 3 (ende-til-ende med mock) for din vurdering før inngang/navigasjon åpnes.
