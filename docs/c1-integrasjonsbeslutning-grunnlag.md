# C1 — beslutningsgrunnlag for integrasjon av presentasjonsmodellen (UTKAST)

**Status: utkast. Ingen integrasjonsbeslutning er tatt, og ingen tracer er bygget.** Brukerundersøkelsen er ikke gjennomført; avsnittene som avhenger av den er tomme med vilje. Dokumentet skal ferdigstilles *etter* analysen, ikke før.

## 1. Løpet og portene
| # | steg | port inn | leveranse |
|---|---|---|---|
| 1 | Gjennomfør brukerundersøkelsen (5 deltakere, frosset prototype, manus v1.0, ingen kodeendring) | produkteier gjennomfører | utfylte observasjonsark |
| 2 | Analyser funnene: tekstmodell / presentasjon / datagrunnlag | steg 1 ferdig | `docs/c1-stoppunkt3.md` (uten prosenter, forventninger sammenlignet mot observert) |
| 3 | Revider tekstmodell/presentasjonskontrakt | **bare** hvis funn tilsier det; godkjent av produkteier | endret kode + tester + dokumentasjon |
| 4 | Integrasjonsbeslutning | steg 2 (og 3 om aktuelt) | dette dokumentet, ferdigstilt |
| 5 | Integrasjonstracer B4 → C1 | beslutningen i steg 4 tillater det, uttrykkelig godkjent | avgrenset tracer, ingen full UI-integrasjon |
| 6 | Evaluer tracer over hele livsløpet | steg 5 | evalueringsrapport |

Ingen port åpnes av en tidligere leveranse alene. Ingen PR eller merge uten uttrykkelig ordre.

## 2. Hva er bevist i dag (teknisk — ikke brukerevidens)
- **Modellkonsistens:** tekstmodellen er konsistent over elleve scenarier (kategorier etter årsaksklasse, felles `oversikt`, ingen «ennå» i ferdige tilstander, ingen prosent/«alle muligheter»), testet og mutasjonstestet (stoppunkt 1 og runde 6).
- **Prototypen** spiller tilstander ærlig (registrert/beregnet/konstruert) og består tekniske kontroller (overskrifter, live-region, tastatur, kontrast, emulert reflow) — i Chromium, ikke ekte skjermleser, ikke WCAG-revisjon.
- **Isolasjon:** ingen endring i `src/`, appens flyt eller navigasjon.

## 3. Hva er IKKE bevist
- **Brukerforståelse** (H1–H7): ikke undersøkt. Forhåndsforventningene i `docs/c1-stoppunkt3/forventninger.md` er forventninger, ikke evidens.
- **Faktiske hendelser:** prototypen viser *innspilte* og *konstruerte* scenarier. At presentasjonsmodellen fungerer med levende `søkPakker`-hendelser og `oppdaterSøkemodell` gjennom hele livsløpet er **ikke vist** — det er tracerens ene oppgave.
- Mellomtilstander i opptakene er beregnet fra de registrerte pakkene; fullt søkeomfang underveis ble ikke registrert (sagt på skjermen).
- Live-data, andre nettlesere/enheter, ekte skjermleser, lang bruk, ytelse på reell telefon.
- Manuset for undersøkelsen er frosset **uten dokumentert pilot**.

## 4. Forventede risikoer som gjenstår (skal oppdateres med funn)
| risiko | kilde | status |
|---|---|---|
| «Usikker» → «umulig» (H3) / «ingen bekreftet» → «finnes ikke» (H4) | forventning, ikke funn | **åpen til undersøkelsen er analysert**; én alvorlig tolkning utløser revisjon før integrasjon |
| Dekningsforståelse svakere enn resultatforståelse | forventning | åpen |
| Fem forklaringsformer flyter sammen (H3b) | forventning | åpen |
| Informasjonsmengde (S1 ≈ 25 000 px) | ekspertlesing | åpen |
| Første gjennomførbare 15–89 s (opptak) | målt i opptak | kjent; avgjør presentasjon av venting |
| Moderator = produkteier (skjevhet) | protokoll | forbehold i rapporten |
| Utvalg fra eget nettverk | beslutning | forbehold i rapporten |
| Manus frosset uten pilot | beslutning | forbehold i rapporten |

## 5. Beslutningskriterier for integrasjon (forslag — produkteier avgjør)
Integrasjonstracer tillates **bare hvis alt dette er oppfylt**:
1. Undersøkelsen er gjennomført og analysert, og funn er sortert etter lag.
2. Ingen alvorlig tolkning (H3/H4) står uløst: enten ikke observert, eller rettet i tekstmodell/presentasjon og kontrollert på ny (kan kreve ny runde).
3. H1, H2, H5 ≥ 4 av 5 (signal, ikke statistikk).
4. Alle endringer i tekstmodellen etter funn har tester som feilet først, og mutasjonstest av kjernereglene.
5. Produkteier har uttrykkelig godkjent tracer (ikke full UI-integrasjon).

Hvis 2 ikke er oppfylt: revider, kjør ny begrenset runde, og lag beslutningen på nytt.

## 6. Integrasjonstracer — BYGGET etter uttrykkelig ordre (se `docs/c1-tracer.md`); ikke en integrasjonsbeslutning
*Tracer ble bygget før undersøkelsen er gjennomført, på produkteiers ordre. Kriteriene i §5 er derfor fortsatt ikke oppfylt for noen videre integrasjon. Planen under er den opprinnelige.*
**Mål:** bevise at den godkjente tekst- og presentasjonsmodellen fungerer med *faktiske* hendelser fra `søkPakker` og `oppdaterSøkemodell`, ikke bare innspilte/konstruerte scenarier. Broen mellom isolert prototype og mulig produktfunksjon.

**Avgrensning:** ingen full UI-integrasjon, ingen navigasjon/inngang («Utflukt» er ikke besluttet), ingen nye datakilder, ingen endring i søkemodell eller grenser. Tracer = tynn kjede: `søkPakker` → `oppdaterSøkemodell` → `visSøk` → minimal visning.

**Livssyklus som skal kontrolleres** (hver med faktiske hendelser):
1. søket er startet, ingen pakker ennå («Søker …»),
2. første pakke (ikke vurdert ferdig),
3. delresultat («så langt», oversikt stemmer ved hvert steg),
4. usikkerhet/mangler/kildefeil (kategorier etter årsaksklasse),
5. stoppet søk (tidsgrense, oppslagsgrense, kandidatgrense; ressursbrudd),
6. ferdig søk (uttømt vs ufullstendig),
7. API-feil og manglende datagrunnlag.

**Kontroller (forslag):** modellen validerer (`validerSøkemodell`) ved hvert steg; tallkonsistens (`oversikt`) ved hvert steg; «ennå» bare mens `pågår`; ingen prosent; ingen status som hopper tilbake; ingen hendelse oppdiktet. **Reproduser først, mutasjonstest kjernereglene, se den ferdige skjermen** (AGENTS.md). Offline i sandkassen: deterministiske kilder; mot ekte Entur/Valhalla/Overpass kan det ikke verifiseres herfra, og sies høyt.

**Evaluering (steg 6):** rapport som sier hva som er bevist for hele livsløpet og hva som ikke er det (ekte nett, ytelse på enhet, lang bruk).

## 7. UI-integrasjon
Full UI-integrasjon («Utflukt») er bygget og synlig for alle etter produkteiers ordre, før undersøkelsen er analysert — se `docs/c1-ui-integrasjon.md`. Kriteriene i §5 er fortsatt ikke oppfylt; dette dokumentet er derfor *ikke* en godkjenning, bare registrering av risikoen.

## 8. Ikke gjort
Ingen undersøkelse og ingen analyse. Tracer er bygget som testinfrastruktur (`tests/c1/tracer/`) uten endring i `src/`/`prototype/`. Ingen PR/merge. Dokumentet endres først når steg 2 er levert.
