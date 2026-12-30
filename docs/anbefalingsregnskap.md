# Anbefalingsregnskap — beslutningsgrunnlag (v1.218.602–603)

**Status i én setning:** Regnskapet er et *måleinstrument* som viser hva appen anbefalte og hva brukeren sannsynligvis gjorde. Det sier **ikke** om anbefalingene er gode, og det skal ikke brukes til å justere terskler, vekter eller rangering.

> **Tydelig forbehold (les før du bruker tallene):** De ~7 500 grønne testene viser at *implementasjonen oppfører seg som spesifisert i simulerte scenarioer*. Den ene posten fra en ekte appkjøring (i sandkassen, uten ekte tur) viser at *instrumenteringen virker teknisk*. Ingen av delene dokumenterer at anbefalingene er riktige eller at brukere får bedre reiser. Kalibrering av 90 s / 100 m / ±1-vekter / rangering er **ikke tillatt** før beslutningskvaliteten er evaluert (se §6).

## 1. Fire lag vi holder adskilt
| Lag | Hva det er | Hva det bygger på | Svakhet |
|---|---|---|---|
| **1. Presentert anbefaling** | Appen viste én avgang som «anbefalt» (≥ 10 s) | `velgAnbefalt` i `_tegnAutoTavle`; tur-id + avgangstid. Samme tur med endret realtid = *oppdatert*, ikke ny | Å ha stått på skjermen er ikke det samme som å ha blitt sett |
| **2. Sannsynlig brukerhandling** | Fulgt / annet alternativ | Ombord-tolkning (GPS-fart + tidsplan, kilde sikker/valgt/reise/tolket) | GPS-tolkning, ikke bevis; en ubemerket påstigning ser ut som «ukjent» |
| **3. Gjennomførbarhet** | Var anbefalingen mulig å rekke (`rekker`, gå-om-margin) | Gangtid (målt/anslått), avgang, posisjonskvalitet | Anslått gangtid og grå posisjon; sier noe om *anbefalingen*, ikke om brukeren |
| **4. Ukjent** | Vi kan ikke si | Manglende posisjon/ombord-signal | Er et svar, ikke en feil. Holdes utenfor negative tall |

«Valgt» (brukeren trykker/følger) er **ikke observerbart** i dag: det finnes ingen «velg»-handling.

## 2. Utfallskategorier (etter vurderingen av v1)
| Kategori | Betyr | Konfidens |
|---|---|---|
| `fulgt-sannsynlig` | Ombord-tolkningen så brukeren på anbefalt tur | høy (sikker/valgt/reise) · middels (tolket) |
| `annet-sannsynlig` | Ombord på en annen tur −3…+10 min rundt avgang | middels · lav (tolket) |
| `anbefalingen-ugjennomførbar` | **Observasjon om anbefalingen:** den ble umulig å rekke mens posisjonen var god, uten ombord-signal. Sier *ikke* at brukeren ikke gjennomførte reisen (hen kan ha rukket den, tatt et annet stopp eller kommet seg om bord uten at GPS fanget det) | lav |
| `ukjent` | Alt annet — GPS-bortfall, bakgrunn, gammel posisjon, ingen ombord-signal | ingen |
(Før v1.218.603 het den tredje kategorien «ikke-gjennomført-sannsynlig»; lagrede poster leses med det nye navnet.)

## 3. Hva som registreres
Tur-id, avgangstid, linje, fra-stopp, retning, kriterium (`t.optimaliser`), begrunnelse, gangtid (målt/anslått), gå-om-margin, gjennomførbarhet (siste), fase, første visning, varighet aktiv, antall oppdateringer, om erstattet av annen tur, om brukbar posisjon rundt avgangen. **Ingen koordinater/spor.** Lokalt (`t.anbefalingsregnskap`), maks 200 poster, 90 dagers lagring, «Slett regnskapet» i Innstillinger. Utfall logges også som én linje per utfall i reiseloggen (`regnskap`, uten posisjon).

## 4. Datakvalitet: hva vi har sett og hva som må kontrolleres
- **Sett så langt:** én post fra en ekte appkjøring i sandkassen (emulert posisjon; ingen ekte tur): ~11 s aktiv, 2 oppdateringer, ingen koordinater. Det er **ikke nok til å si noe om kvalitet** — bare at instrumentet skriver.
- **Sjekkliste for gjennomgang av de første reelle postene** (manuelt, mot brukerens egen hukommelse/skjermbilder): (1) duplisering — samme anbefaling som flere poster? (2) «oppdatert» vs «ny» riktig — endret realtid skapte ikke ny post? (3) utfall som konkluderer for sterkt (særlig `anbefalingen-ugjennomførbar` og `annet-sannsynlig`) mot det brukeren vet at hen gjorde; (4) andel `ukjent`; (5) erstattede anbefalinger — ble anbefalingen byttet like før avgang (ro)? (6) poster med `gpsVedAvgang=false` — hvor ofte?

## 5. Alternativene: hva finnes allerede om de andre mulighetene (lest i koden)
- Ved anbefalingstidspunktet finnes i minnet: `velgAnbefalt(...)` returnerer `{ rad, grunn, alternativer }` (øvrige avganger brukeren rekker: avgang, gå-om, framme, gangtid, fra-stopp); lista «du ikke rekker» (`del.ikke`); bytte-/kombi-reiser (`_kombiFor`); flyplass/områder; og *hvorfor* anbefalt vant (`grunn`: tidligst framme / første du rekker / mest margin).
- **Hva som ikke bevares:** ingen av alternativene lagres. De forsvinner når lista tegnes på nytt (hvert sekund), og vi vet ikke hva de ble til etter hvert som brukeren beveget seg. Derfor er det **umulig å evaluere i ettertid** om anbefalingen var best. Ingenting bygges for dette nå (undersøkelse, ikke funksjon).

## 6. Hva som kreves for å kunne si noe om *kvalitet* (ikke bare bruk)
1. **Logg av alternativene:** rangert liste ved anbefaling og ved avgang (id, avgang, margin, estimert/faktisk framme) — nytt, ikke bygd.
2. **Fasit-prinsipp:** «best i ettertid» = tidligst faktisk framme blant avgangene brukeren *kunne nådd* — krever faktisk ankomst/avstigning (finnes bare delvis, via ombord-lås og avstigning).
3. **Volum og dekning:** minimum antall poster/uker og en akseptabel andel `ukjent` (hvis > ~50 % er grunnlaget for svakt); fordelt på kriterium, fase, målt/anslått gangtid.
4. **Manuell stikkprøve:** et utvalg anbefalinger vurdert mot virkelig tur (brukerens egen gjennomgang).
5. **Skille «fulgt» fra «best»:** å følge en anbefaling beviser ikke at den var best (kan ikke avgjøres uten punkt 1–2).
6. **Relasjonell reiseforståelse (produktstrategien §7):** «gå nå, du rekker bussen» må kunne evalueres mot faktisk utfall (kjøretøyets faktiske ankomst) — krever validert kjøretøyposisjon (dekning er ufullstendig; ingen Ruter-kjøretøy i målingen 19.12.2026).

### Gjennomgangen (etter noen ukers poster): fire dimensjoner som ligger fast
Beslutningsmotoren og regnskapet står urørt til da; ingen mer logging bygges «fordi det er mulig». Først etter gjennomgangen avgjøres om alternativene skal lagres.
1. **Treffsikkerhet** — hvor ofte fremstår anbefalingen som en reelt gjennomførbar reisemulighet?
2. **Beslutningskvalitet** — var anbefalingen det beste alternativet, eller bare et som fungerte? (krever alternativene, jf. punkt 1–2 over)
3. **Situasjonsforståelse** — hvor ofte misforstår appen brukerens posisjon, bevegelse, transportmodus eller tilstand?
4. **Blinde flekker** — hvor ofte mangler vi grunnlag til å vite om anbefalingen var god? En stor andel `ukjent` er ikke i seg selv et tegn på dårlige anbefalinger; det kan like gjerne bety at instrumenteringen ennå gir for lite observasjonsgrunnlag.
Overordnet mål: dokumentere at appen faktisk hjelper brukeren å ta bedre reisebeslutninger — ikke bare at den klarer å produsere anbefalinger.

**Dimensjonene presisert:** treffsikkerhet = var reisemuligheten relevant og faktisk gjennomførbar; beslutningskvalitet = var dette et godt valg sammenlignet med alternativene; situasjonsforståelse = forstod appen hvor brukeren var, hva hen gjorde og hvilken reisesituasjon hen var i; **blinde flekker = hvilke relevante muligheter, forhold eller begrensninger appen oversaw** (ikke bare «manglende data»).

### To undersøkelsesobjekter — holdes adskilt (v1.218.606)
**Del A — gjennomgang av anbefalingene appen faktisk presenterte** (objekt: de presenterte anbefalingene). Hver klassifiseres i ett av fire:
1. **Riktig.**
2. **Riktig, men ikke den beste** — appen fant en brukbar mulighet, men overså en bedre.
3. **Feil på grunn av mangelfull situasjonsforståelse** (posisjon, bevegelse, modus, tilstand) — en *svakhet ved beslutningsmotoren*.
4. **Mangelfullt datagrunnlag** — en *begrensning i hva appen kunne vite*; straffes ikke.
Punkt 3 og 4 holdes strengt adskilt: ellers straffes motoren for forhold den ikke hadde forutsetninger for å forstå. Kategori 4 må kunne dokumenteres — hva som manglet og hvorfor — og er ikke en restkategori for ubehagelige resultater.

**Del B — separat undersøkelse av mulighetsrommet** (objekt: mulighetene appen *ikke* presenterte). Dette er **ikke** en femte klasse på en anbefaling, men en egen undersøkelse: fantes det gode reisemuligheter som aldri ble vist — og skyldes det en blind flekk i søk, utvalg eller filter, eller et bevisst valg? Metode (utkast): for utvalgte turer sammenlignes det appen viste med det som fantes (brukerens egne observasjoner fra turen, et reisesøk i Entur i ettertid). Del B vurderes ut fra informasjonen og brukerens situasjon på beslutningstidspunktet, ikke i etterpåklokskapens lys: en oversett mulighet er ikke nødvendigvis en tapt mulighet — den må ha vært relevant, gjennomførbar og bedre eller meningsfullt annerledes. Del B kan kreve at alternativene lagres; det avgjøres først etter gjennomgangen. Ingen ny logging bygges nå, og del B kan ikke gjøres med dagens regnskap alene.

**Tre styrende spørsmål:** (1) *Treffsikkerhet* — finner appen relevante muligheter ut fra brukerens faktiske situasjon? (2) *Beslutningskvalitet* — velger appen gode alternativer, eller bare alternativer som er lette å finne? (3) *Oppdagelsesevne* — finner appen muligheter brukeren sannsynligvis ikke ville oppdaget selv? Det tredje er kanskje det viktigste: en app som bare bekrefter det brukeren allerede vet har begrenset merverdi.

**Ambisjon:** ikke å få flest mulig anbefalinger klassifisert som riktige, men å undersøke om appen over tid viser en *selvstendig evne til å finne gode reisemuligheter*. Brukertilfredshet og anbefalingskvalitet korrelerer ikke nødvendigvis (en bruker kan være fornøyd uten å vite at et bedre alternativ fantes) — og vi konkluderer ikke at appen er god fordi den sjelden anbefaler feil.

## 7. Hva som kan og ikke kan utledes i dag
- **Kan:** hvor ofte appen anbefaler, hvor stabil anbefalingen er (erstatninger, oppdateringer), hvor ofte vi har ombord-signal rundt avgang, hvor ofte anbefalingen sannsynligvis ble fulgt/annet blant de *kjente* utfallene.
- **Kan ikke:** at brukeren valgte anbefalingen; at hen gjennomførte den; at den var bedre enn alternativene; at brukeren så den; at anbefalingen er «riktig». Simulerte scenarioer i testene dokumenterer logikken, ikke faktisk brukeradferd.

## 8. Vurdering: kan vi begynne å kalibrere beslutningsmotoren?
**Nei.** Utfallene er GPS-tolkninger uten fasit, alternativene lagres ikke, og vi har ingen data fra ekte turer. Neste arbeid er en *undersøkelse av beslutningskvalitet* (kontroller de første reelle postene, beskriv hva vi vet, kartlegg alternativene, definer evalueringskriteriene) — ikke en ny funksjon og ikke justering av terskler/vekter.

## S1 — tre spørsmål, hver for seg (v1.218.616)
Regnskapet er et måleinstrument; S1 endrer **ingen** terskel, rangering eller tekst. Posten svarer nå på tre ulike spørsmål:
1. **Hadde appen grunnlag?** `grunnlag`: kriterium, `grunn` fra `velgAnbefalt`, antall alternativer, gangtidskilde (målt/anslått), posisjon (fersk/unøyaktig/grå), om ankomst var kjent.
2. **Var den gjennomførbar?** `gjennomførbarhet.start/sist` med fire verdier fra `gjennomførbarhet()` (src/anbefaling.js, komponerer `marginTekst`): `bekreftet` · `liten-margin` · `ikke` · `ukjent`. Grå posisjon er alltid `ukjent` (også med en gammel gangtid å regne på); manglende gangtid er `ukjent`, aldri `ikke`; anslått gangtid er aldri bekreftet og heller aldri `ikke`. «Ikke avvist av reglene» er ikke «bekreftet». **Innstilt** er avgangsstatus (`gjennomførbarhet.avgangsstatus`: går/innstilt), ikke gjennomførbarhet.
3. **Hvorfor ble den erstattet?** `erstatning.årsak` — bare det radene kan dokumentere ved tikket, i fast rekkefølge: `forrige-gikk` (klokka) · `forrige-innstilt` · `forrige-rekker-ikke` (rad i «rekker ikke», posisjon ikke grå) · `posisjon-ble-grå` · `forrige-ikke-i-lista` (årsaken er ikke kjent) · `annen-først-forrige-rekker-fortsatt` (motivet for rangeringen logges ikke og konstrueres ikke; `annetStopp` er fakta) · `ingen-ny-anbefaling` · `ukjent-årsak` (ingen radstatus å støtte seg på).
**Datagrunnlag, ærlig:** (a) en anbefalt rad rekker per konstruksjon ved visning, så `ikke` observeres bare ved erstatning (`forrige-rekker-ikke`), ikke i `gjennomførbarhet.sist`; (b) etter S2 gir grå posisjon ingen anbefaling, så «ukjent pga. grå» ses som erstatning `posisjon-ble-grå`; (c) *hvorfor* en annen avgang ble rangert først er ikke logget i dag — «bedre avgang» kan ikke sies. `gjennomførbarSist` (den gamle tautologien) beholdes for gamle poster; `avgjørUtfall` og `sammendragTekst` er urørt: kategorien `anbefalingen-ugjennomførbar` leser fortsatt ikke de nye feltene (neste skive, om dataene viser behov).

## Fokus på/av (v1.218.785)
Hver post lagrer nå `info.fokus` (var Fokus på da anbefalingen sto der). `sammendrag` gir `medFokus` og `utenFokus` ({antall, fulgt}) med SAMME «fulgt»-definisjon (`fulgt-sannsynlig`, bekreftet tur fra GPS/Ja/valgt — ikke «Reis»). Innstillinger viser én linje («Med Fokus: 9 av 12 sannsynligvis fulgt · uten: 3 av 8») først når begge gruppene har minst `FOKUS_MIN` = 5 poster. Eldre poster uten feltet telles i ingen gruppe. **Forbehold:** sier ikke at Fokus er årsaken (samme person velger Fokus ulikt); bare egen bruk; små tall; tolkning, ikke fasit. Ikke målt med vilje: «vis alt»-trykk og tid til handling.
