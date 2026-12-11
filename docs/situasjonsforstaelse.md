# Situasjonsforståelse: kartlegging og målarkitektur (steg 1 av 3)

Gjelder v1.218.448; **del A (én «i fart», én «mot stoppet») er gjort i v1.218.450**, se `docs/brukertilstand.md` §29. Bestilt: en helhetlig gjennomgang av hvordan appen forstår brukerens situasjon (posisjon, bevegelse, transportmodus, om bord, linje/avgang, reiseintensjon) og bruker den i brukeropplevelsen. Dette dokumentet er **kartleggingen og målarkitekturen**. Ingen kode er endret. Modell og matching (steg 2) og presentasjonslaget (steg 3) venter på godkjenning, fordi flere av valgene under er produktbeslutninger.

Merking: **[Lest]** står i koden, **[Målt]** er målt, **[Hypotese]** er et tall eller en antakelse som ikke er validert mot ekte GPS. Ingenting her er prøvd på telefon eller med ekte turer.

## 1. Hovedfunn i én setning
Appen har allerede nesten alle byggesteinene, men **tre «helhetsmodeller» ved siden av hverandre, en inferensstabel som ingen skjerm leser, og skjermer som tolker samme GPS-observasjon hver sin vei**. Oppgaven er derfor mest å *koble og rydde*, ikke å bygge nytt.

## 2. Dataflyt i dag (fra observasjon til skjerm)

```
watchPosition (geo.js)
  └─ filter: ACC_GATE 40 m, fixJump, Kalman (kalman.js)
       ├─ state.homeLL / posAcc / posAt  ──► hvorErDu() (geo.js)  ─► alle skjermer (posisjon, kvalitet, grå, fart, stopp, ombord, valgt sted)
       ├─ posTrail (12 fikser) + posTrailLang (trail.js) ─► sporVindu 150 s
       │        ├─► ombordTilstand.tikk (hvert 3. s, fra scheduler) ─► api/ombord.js ombord() + ombordLaas ─► snapshot {dom, lås, påLinja}
       │        │        └─► auto.js, reise/inngang.js (leser)           board.js / selected.js / track.js leser IKKE
       │        └─► trail.approach() ─► auto.js «mot/fra stoppet»
       └─ kontekst.mat(fiks) (≤ 1 gang/s) ─► userContext → bevegelse → ferdsel → ferdselVurdering
                └─► LES KUN AV: auto.js (retningTil, iKjøretøy, meld) og geo.js (posisjon)

Reiseintensjon og -fremdrift (separat spor):
  state.jny (journey.js) ─► reisefase.faseFraLegs (KLOKKE) ─► track.js, reise/inngang.js, brukertilstand.js
  hensikt.js ─► kun auto.js          reise/situasjon.js (7 presentasjonssituasjoner) ─► kun Reise
  api/whereAmI.js (posisjon slår klokke) ─► kun track.js
```

## 3. Inventar

| Modul | Eier av | Hysterese / utløp | Lest av | Status |
|---|---|---|---|---|
| `position.js` | posisjonskvalitet (`posState`, `posGrå`): ok, unøyaktig, gammel, avslått, … | `POS_STALE_MS` 60 s; `ACC_GATE` 40 m | alle | i bruk |
| `geo.js` `hvorErDu()` | ett svar for «hvor du er»: `ll` (ro), `gps`, `valgt`, kvalitet, fart, `stopp`, `ombord`, `valgtAvvik`, `start` | ro-punkt 30 m/8 s; valgt sted 300 m/30 s; ankomst 100 m/30 s | alle skjermer | i bruk (v1.218.428–441) |
| `trail.js` | spor, `approach` (går du mot/fra), `sporVindu` | 12 fikser / 150 s | auto.js, whereAmI, userContext | i bruk |
| `api/ombord.js`, `ombordLaas.js`, `kandidatBasseng.js`, `ombordTilstand.js` | **matching mot turer**: `dom` ∈ {ombord, ombord-tvil, vet-ikke}, lås med `kilde` ∈ {sikker, gjettet, valgt, reise} | avvik ≤ 150 m, fart ≥ 10 km/t, ≥ 3 fikser, ≥ 20 s spenn, tidsslingre ±180 s, lås 3 min, brudd 60 s, tikk 3 s | auto.js, reise/inngang.js, brukertilstand.js | i bruk |
| `userContext.js` + `bevegelse.js` + `ferdsel.js` + `ferdselVurdering.js` + `kontekst.js` | stabel B: `movement.state` (stationary/moving/unknown), `movement.mode` (walking/vehicle/unknown, med episoder og brukersvar), `transit`, `stopRelation` | utløp 60 s, beregning ≤ 1/s, episode 15 s, korreksjon 20 min, hold-tider | **bare** `retningTil` og `iKjøretøy` i auto.js; ingen leser `movement`, `mode`, `transit` eller `stopRelation` | **delvis skygge** |
| `reisefase.js` | fase fra etappene (vent, om bord, bytte, framme, ferdig) **fra klokka** | `NAER_FRAMME_MINS` 5 | track.js, reise/inngang.js, brukertilstand.js | i bruk |
| `reise/situasjon.js` | 7 presentasjonssituasjoner med lovlige overganger | `DWELL_MS` 8 s | bare Reise | i bruk, isolert |
| `api/whereAmI.js` | «hvem dømte» (posisjon slår klokke) for neste stopp underveis | — | bare track.js | i bruk, isolert |
| `hensikt.js` | mål/hensikt for tavla | — | bare auto.js | i bruk, isolert |
| `brukertilstand.js` | tynn adapter (fase fra fakta) | — | **bare nav.js** | **foldet inn i `hvorErDu().reise` + `reisefase.reiseFakta` (v1.218.455); filen er slettet** |
| `board.js` (`_platformState`, `livePosition`) | «står TOGET ved perrongen» (operatørens ankomst, ellers kjøretøyets posisjon) | — | bare Rute | **ikke en kopi av brukertilstanden** — handler om kjøretøyet, ikke brukeren (feilklassifisert i den første kartleggingen; rettet v1.218.455) |

## 4. Samme spørsmål, flere svar

| Spørsmål | Definisjoner i dag | Konsekvens |
|---|---|---|
| Er posisjonen brukbar? | `posState` (gammel 60–300 s regnes brukbar), `userContext` utløp 60 s, `ACC_GATE` 40 m, `grå` | to utløp: kontekst-stabelen er strengere enn resten **[Lest, docs/brukerkontekst.md]** |
| Er du i fart/kjøretøy? | `iFart` (Kalman ≥ 10 km/t, `OMBORD_MIN_FART_MS`) · `iKjøretøy` (ferdsel: vNed ≥ 4,5 m/s, episoder, brukersvar) · fartskrav i `ombord()` | `auto.js` `fartKtx` limer dem med `max(f, OMBORD_MIN_FART_MS)` — en lapp, ikke en felles definisjon **[Lest]** |
| Går du mot stoppet? | `trail.approach` · `kontekst.retningTil` (`stoppRelasjon`) · `whereAmI` (approach) | `stopWay` i auto.js prøver kontekst, faller tilbake til approach **[Lest]** |
| Er du om bord? | `ombordTilstand.dom` · `reise/inngang.ombordBekreftelse` · `reisefase` (klokke) · `whereAmI` · `ferdsel` «vehicle» | fem tolkninger; bare Reise og Underveis kombinerer klokke og GPS, hver på sin måte |
| Hvor i reisen? | `reisefase.faseFraLegs` · `reise/situasjon` (7) · `brukertilstand.fase` · `track.js` `cs.phase` | fire fase-begreper **[Lest]** |
| Hvor er du? | `hvorErDu()` | **ett svar** (løst) |

## 5. Funn (overlapp, motstrid og manglende koblinger)
1. **Skyggestabel.** `userContext`/`bevegelse`/`ferdsel`/`ferdselVurdering`/`kontekst` er ca. 500 linjer kode med egne tester som ingen skjerm leser utover to funksjoner. Tersklene er **hypoteser** kalibrert mot seedet simulering, ikke mot telefoner.
2. **To «i fart»-definisjoner** limt sammen med `max()` i `fartKtx`.
3. **Tre «mot stoppet»-regninger**, med fallback i stedet for én definisjon.
4. **Tre «helhetsmodeller»**: `userContext`/`kontekst` (stabel B), `brukertilstand` (adapter, to-linjers bruk), `hvorErDu` (fasade). Alle sier «ett svar for hele appen».
5. **Fase har to kilder** (klokke: `reisefase`; GPS: `ombordTilstand`) som bare Reise og Underveis kombinerer, og kombinerer ulikt.
6. **Rute (`board.js`), Avgangsdetaljer (`selected.js`) og Underveis (`track.js`) importerer ikke `ombordTilstand`** **[Lest, importgrafen]**. Rute har en egen perrong-sjekk (`_platformState`).
7. **Auto-tavle er bevisst blind** for reisen og låsen (`reiseSyn`, v1.218.172, dokumentert i `docs/ombord-tilstand.md`): tavla er «for deg til fots ved stoppene». Det står i konflikt med «alle skjermer bruker samme modell» og må avgjøres som produktbeslutning, ikke i kode.
8. **Tidskonstantene er spredt** uten felles policy: 60 s, 1 s, 3 s, 8 s, 15 s, 30 s, 90 s, 150 s, 3 min, 20 min. Hver er forsvarlig alene; ingen har en samlet tabell eller felles utløpsregel.
9. **Matching har sannsynlig/bekreftet på lås-nivå** (`kilde`: gjettet / sikker / valgt / reise) men ikke som en eksplisitt, synlig størrelse i den felles modellen; skjermene viser det ulikt (Reise: «bekreftet»/«usikker»; Auto: «ser ut som du er på»).
10. **Brukerens eksplisitte valg har forrang**, men på tre ulike steder: valgt sted (`hvorErDu`), avvist tur (`AVVIST_OMBORD`), ferdselssvar (`ferdselVurdering`). Ingen felles «brukervalg»-lagring eller felles utløpsregel.
11. **Unødvendig regning er ikke et målt problem nå.** Etter v1.218.436–438 er tegningen ca. 22 ms av 8 s i målingen (sandkasse, emulert); tikkene (1 s, 3 s) er billige. Ikke en prioritet.

## 6. Dekning mot de seks lagene du ba om

| Lag | I dag | Hull |
|---|---|---|
| 1 Posisjon og kvalitet | `hvorErDu` + `posState` | Skjermene tolker «grå» ulikt for rekker/rekker-ikke (ett sted nå for `ll`, men ikke alle terskler) |
| 2 Fysisk bevegelse | `bevegelse.js` (skygge) · `fartMS`/`iFart` (brukt) | Brukt og validert er bare fart; `moving/stationary` leses av ingen |
| 3 Transportmodus | `ferdsel.js` + `ferdselVurdering.js` (skygge, hypoteser) | Ikke koblet til UI; sykkel/bil finnes ikke som egne moduser (bare walking/vehicle/unknown) |
| 4 Om bord | `ombordTilstand` | Rute/Detaljer/Underveis leser den ikke |
| 5 Identifisert tur | lås + `påLinja` (`kilde` gjettet/sikker/valgt/reise) | Ikke løftet til felles felt med «sannsynlig/bekreftet»; plattform/spor bare i Auto/Reise |
| 6 Intensjon og fremdrift | `hensikt`, `state.jny`, `state.sel`, `reise/situasjon`, `reisefase` | Fire fase-begreper; intensjon bor i Auto og Reise, ikke felles |

## 7. Anbefalt målarkitektur
**Prinsipp:** ikke et nytt system ved siden av. `hvorErDu()` er allerede fasaden skjermene kjenner; stabel B og adapteren foldes inn i den, og bruker det som er testet.

Seks lag, hvert med **kilde** (`observert` / `utledet` / `valgt av bruker`), **sikkerhet** og **utløp**, i ett snapshot per tikk:

1. `posisjon` — `hvorErDu().ll/gps/kvalitet/grå` (uendret).
2. `bevegelse` — `bevegelse.js` (`stationary/moving/unknown`) kobles inn som lag 2 i stedet for å være skygge. `fartMS/iFart` utledes herfra, én definisjon.
3. `modus` — `ferdsel` + `ferdselVurdering` (walking/vehicle/unknown, brukersvar har forrang, utløp). Alt `unknown` ved lite grunnlag. `iKjøretøy` og `iFart` slås sammen til ett felt.
4. `ombord` — `ombordTilstand.dom` (ombord/ombord-tvil/vet-ikke), uendret matching.
5. `tur` — låst tur med `bekreftelse` ∈ {`sannsynlig`, `bekreftet`, `ukjent`} avledet fra `lås.kilde`: gjettet = sannsynlig; sikker/valgt/reise = bekreftet.
6. `intensjon` — `hensikt` + valgt reise/avgang (`state.sel`, `state.jny`) + fremdrift (`reisefase` for klokke, bekreftet av lag 4/5, `reise/situasjon` som presentasjonsnavn). **Bruker-valg slår alltid inferens.**

**Regler:** ukjent er aldri et nei; ombord krever mer enn fart og retning (matching mot trasé og tid, som i dag); bruker-valg og utløp følger én felles utløpstabell; ingen koordinater eller historikk lagres utover dagens korte, flyktige spor.

**Hva som foldes / fjernes etter kobling:** `kontekst.js`-forvalteren og `userContext.js` som egen fasade (innholdet blir lag 2–3 i snapshotet), `brukertilstand.js` (blir `fase`-feltet), `fartKtx`-limet i auto.js, `stopWay`-fallbacken (én «mot stoppet»), Rutes `_platformState` som felt. **Ingenting slettes uten bevis:** det foldes sammen (AGENTS.md).

## 8. Anbefalt fasering (hver del er en egen PR som venter på ditt «Merge»)
| Del | Innhold | Beslutning/risiko |
|---|---|---|
| **A. Én fart, én retning** | `iFart`/`iKjøretøy` slås sammen; «mot stoppet» får én definisjon; paritetstester mot dagens svar | Rører «rekker/rekker ikke». Lav risiko hvis paritet bevises. |
| **B. Lag 2–3 inn i snapshotet** | `movement` og `mode` blir felt i `hvorErDu()`/snapshot (lest, ikke bare skygge); felles utløpstabell | Tersklene er hypoteser: **må kalibreres på ekte spor** før noe UI avhenger av dem. |
| **C. `tur.bekreftelse`** | sannsynlig/bekreftet/ukjent som felt, brukt av alle skjermer som viser en linje | Liten kodeendring, synlig ordlyd. |
| **D. Skjermer leser snapshotet** | Rute og Avgangsdetaljer får «du sitter på»; Underveis bruker lag 4–5 i stedet for egen klokkefase | **Produktbeslutning:** hva skal Rute gjøre når du sitter på en tur? |
| **E. Auto-tavle og reiseSyn** | avgjør om tavla skal se reisen | **Produktbeslutning** (v1.218.172 sa nei). |
| **F. Opprydding** | fold `kontekst.js`/`userContext.js`/`brukertilstand.js`/limkode | Etter A–E. |

Etter hver del: test først (reproduser avviket), mutasjon, full suite og bygg, skjermtest med emulert GPS (stå ved stopp → gå → sitt på), ærlig forbehold om det som ikke kan prøves herfra.

## 9. Avgjort av produkteier (2026-12-11)
1. **Rute når du sitter på en tur: bare merke** (ingen skjulte rader, ingen navigasjon).
2. **Auto-tavla: også bare merke.** Det justerer v1.218.172 («tavla skal ikke se reisen») til: den ser turen, men utvalg og rader er uendret.
3. **Fase er et sett av fakta**, ikke en liste av gjensidig utelukkende tilstander.
4. **Moduser: gå, kjøre, ukjent holder** (ikke sykkel og bil).
Del C og D (felt `tur.bekreftelse` og merket) er gjort i v1.218.453, se `docs/brukertilstand.md` §32.

## 9b. Avklaringer som var åpne før del B–E (historikk)
1. **Rute når du sitter på en tur:** skjul avgangsrader, vis «du sitter på 3 mot Jernbanetorget», send til Underveis, eller bare merke? (Del D)
2. **Auto-tavle:** skal den fortsatt være blind for reisen? (Del E)
3. **Fase-begrep:** ett sett av fakta (anbefalt) eller en liste av gjensidig utelukkende tilstander? (Åpent spørsmål i `docs/brukertilstand.md` §7.)
4. **Moduser:** er walking/vehicle/unknown nok, eller skal sykkel og bil skilles? Datagrunnlaget (bare fart) bærer ikke sykkel/bil i dag.

## 10. Forbehold
- **Ekte GPS er ikke validert.** Alle terskler i `bevegelse`/`ferdsel`/`ombord` er hypoteser fra simulering og enkeltstående opptak. Sandkassen når ikke Entur.
- Importgrafen og lesetallene er lest fra koden i dag; kjøretidsatferd er ikke målt.
- «Skyggestabel» er en slutning fra importer: kjøretid kan bruke den indirekte via `geo.js`/`kontekst.posisjon()`; jeg har bare funnet de to funksjonene i auto.js og posisjonen i geo.js.

## 11. Alle tidskonstantene på ett sted (lest fra koden, v1.218.454)
Funn 8 i §5 var at tidene er spredt uten felles oversikt. Dette er oversikten; den endrer ingenting. Alle verdier med **H** er hypoteser (ikke målt mot ekte turer).

| Konstant | Verdi | Fil | Hva den styrer |
|---|---|---|---|
| `ACC_GATE` | 40 m | position.js | fiks dårligere enn dette forkastes (bortsett fra den første) |
| `POS_STALE_MS` | 60 s | position.js | når posisjonen er «gammel» (grå); også farten sin levetid (`fartVed`, v1.218.452) |
| `KONTEKST_UTLØP_MS` | 60 s **H** | userContext.js | kontekstens utløp (= `POS_STALE_MS`) |
| `FRAMSKRIV_MAKS_MS` | 3 min | kalman.js | hvor lenge prikken framskrives («anslått ±N m»); gjelder ikke lenger farten |
| `BEREGN_MS` | 1 s | kontekst.js | kontekst beregnes høyst én gang per sekund |
| `TIKK_MS` | 3 s | ombordTilstand.js | om bord-dommen holdes ved like høyst hvert 3. s |
| `SPOR_VINDU_MS` | 150 s | trail.js | sporet «de siste minuttene» som matching leser |
| `OMBORD_MIN_SPENN_MS` | 20 s | api/ombord.js | korteste spor matching godtar |
| `OMBORD_FERSK_MS` | 20 s **H** | api/ombord.js | siste fiks må være så fersk for at «går» er en påstand |
| `OMBORD_TIDSSLINGRE_MS` | 3 min | api/ombord.js | rutetid-slingring når turen sammenlignes med sporet |
| `LÅS_BRUDD_MS` | 60 s | api/ombordLaas.js | avvik fra turen i så lang tid (kjent, lav fart) slipper låsen |
| `LÅS_STOPP_MS` | 3 min | api/ombordLaas.js | kjent stillstand så lenge slipper låsen |
| `HOLD_MS` | 10 s **H** | bevegelse.js | bekreftet bevegelsestilstand holdes høyst så lenge i dødsonen |
| `EPISODE_HOLD_MS` | 15 s **H** | ferdselVurdering.js | en annen tydelig modus må holde så lenge før ny episode |
| `KORREKSJON_TTL_MS` | 20 min | ferdselVurdering.js | brukerens ferdselssvar gjelder så lenge (eller til ny tydelig tilstand) |
| `FLYTT_MS` (ro-punktet) | 8 s | roPunkt.js | en tydelig flytting må vare så lenge før `ll` flytter seg |
| `FLYTT_VARIGHET_MS` | 30 s | valgtSted.js | flytting over terskelen før spørsmålet om valgt sted |
| `ANKOMST_VARIGHET_MS` | 30 s | valgtSted.js | ved det valgte stedet så lenge før fall tilbake til GPS |
| `DWELL_MS` | 8 s | reise/situasjon.js | datadrevet skifte av presentasjonssituasjon må holde |
| `LISTE_RO_MS` / `LISTE_MIN_MELLOM_MS` | 90 s / 5 min | views/auto.js | overskriften bytter stopp bare etter dette |
| `BILDE_MIN_MS` / `NY_TUR_MS` | 5 s / 10 min | api/turopptak.js | turopptakets bildetakt og turskille |

Hvorfor ingen felles kode-tabell ennå: konstantene eies av ulike lag med ulike grunner. Å samle dem i én fil uten å kjenne de riktige verdiene ville bare flyttet hypotesene. Kalibrering på ekte spor kommer først.

## 12. Del E og F: hva som faktisk gjensto (v1.218.455)
Etter A–D var det meste av E og F alt løst, eller viste seg å ikke være en duplikat:
- **E (Auto-tavla og reiseSyn):** avgjort i D («merke», `ui/turMerke.js`); ingen kode igjen å rydde.
- **`fartKtx` og `stopWay`-fallbacken:** borte i del A.
- **Rutes `_platformState`:** flyttes ikke — den svarer et annet spørsmål (toget, ikke brukeren).
- **`kontekst.js` / `userContext.js`:** er nå motoren bak `hvorErDu().bevegelse` (del B) og leses av stopWay/`iKjøretøy`; ikke lenger en parallell «helhetsmodell». Bevart. Ubrukte eksporter i modellene er nesten bare navngitte konstanter eksportert for tester og dokumentasjon, ikke død logikk; `børSpørre` (spørsmålet om ferdselsmåte) er ferdig forberedt uten grensesnitt og kastes ikke.
- **`brukertilstand.js` (F):** foldet inn. `reiseFakta` ligger i `reisefase.js`, og alle leser `hvorErDu().reise`. Funnet underveis: adapteren hadde en stille feil siden v1.218.428 (`hvorErDu` ikke importert, `ReferenceError` svelget i en `try/catch`), så posisjonsfaktaene var alltid tomme og om bord-dommen alltid null i produksjon. Det rammet ingenting synlig fordi nav.js bare brukte faktaene fra selve reisen. Nå er produksjonsstien testet.
