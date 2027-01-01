# Plangrunnlag: fra smart avgangstavle til oversikt over reisemuligheter

> Hoveddokumentet for retningen er `docs/strategi.md`.

Felles utgangspunkt for videre utvikling, lagt inn 2026-11-23 (v1.218.286).

**Kilde:** delt ChatGPT-samtale «Undersøk hurtigvalg mekanisme»
(https://chatgpt.com/share/6b0424a7-d504-83eb-ab75-7d0c00fb88c3), der en
gjennomgang av koden i dette repoet ble diskutert med produkteier. Innholdet
er gjengitt tro mot samtalen, men komprimert (gjentatte svar slått sammen).
Bak hver del står en **vurdering mot koden slik den er nå** — det samtalen
foreslår, og det som alt er bygget, er ikke alltid det samme (AGENTS.md: en
plan som ber om noe som finnes, sender oss til å bygge det to ganger).

---

## 1. Problemet samtalen startet med

Hvorfor kan et tog stå i avgangslista, men ikke bli et hurtigvalg?

Tre ulike feilbilder, som krever ulike løsninger:
1. toget blir aldri kandidat,
2. det blir kandidat, men filtreres bort,
3. det overlever filtreringen, men taper i rangeringen.

**Funn i `src/maalomrader.js` (`målområder()`):**

| Parameter | Regel |
|---|---|
| Retninger | minst 2 |
| Nærmeste relevante stopp | `OMR_NÆR_M` = 1 500 m |
| Avstand for retningsbestemmelse | 1 500–15 000 m (`OMR_FJERN_M`) |
| Retningsdeling | vinkelgap ≥ 45° (`OMR_HULL_GRADER`) |
| Maks antall områder | `OMR_MAKS` = 3 |

- En retning uten stopp med koordinater i avstandsbåndet faller ut (`if (!fjern) continue`).
- Går alt omtrent samme vei, lages ingen områder (`if (deler.length < 2) return []`).
- Områdene bygges bare av retninger som verken er «mot sentrum» eller «hjemover».

**Hovedinnsikt:** dagens mekanisme er en *geografisk grupperingsalgoritme*,
ikke en algoritme som finner brukerens *reisemuligheter*. Den er laget for å
dele opp «andre retninger», ikke for å kartlegge alle opsjonene.

> **Vurdering mot koden:** stemmer. I tillegg kommer to grenser samtalen
> ikke så: stoppsøket stopper på `NEAR_STOP_MAX_M` = 850 m så lenge det
> finnes busser nærmere (en stasjon på ~1 km blir aldri hentet — forsøkt
> utvidet i v1.218.275, tatt ut i v1.218.277), og nabostopp flettes inn bare
> innen `TAVLE_GANG_M` = 640 m fra stoppet i overskriften. Et tog kan altså
> mangle allerede i datagrunnlaget, ikke bare i grupperingen. Se
> `docs/auto-tavle-logikk.md` → «Kjente begrensninger».

## 2. Produktvalget

Spørsmålet var om hurtigvalgene skal vise *geografiske mål* (Holmlia, Ski,
Lillestrøm) eller *reisemuligheter* (tog nordover, tog sørover). Svaret:
**begge, gitt lokal kontekst og tjenestetilbudet ved holdeplassene** — «hva
er opsjonene brukeren har?»

En opsjon kan være:
- **et reisemål** — Ski, Lillestrøm, Oslo sentrum;
- **en reiseretning** — tog sørover/nordover;
- **et transporttilbud** — T-bane, tog, buss, trikk;
- **en konkret forbindelse** — en kombinasjon med bytte som gir tilgang til
  et område.

De utelukker ikke hverandre: en togforbindelse sørover er både en retning og
en vei til konkrete mål.

### Tre nivåer

| Nivå | Spørsmål | Eksempel |
|---|---|---|
| 1 Tilgjengelig tilbud | Hvilke linjer, transportmidler, holdeplasser og avganger finnes lokalt? | tog fra stasjonen, T-bane fra nærmeste T-stasjon, buss ved deg |
| 2 Reisemuligheter | Hvilke distinkte muligheter gir tilbudet? | tog sørover, T-bane mot sentrum, buss til knutepunkt, kombinasjon med bytte |
| 3 Hurtigvalg | Hvilke er relevante nok til å løftes fram? | «Mot sentrum», «Tog sørover», «Mot Ski», «Via Oslo S» |

En knapp representerer ikke en linje, men **en meningsfull opsjon brukeren
faktisk har**.

### Hva som avgjør hvilke opsjoner som tilbys

| Dimensjon | Spørsmål |
|---|---|
| Lokal tilgjengelighet | Hvilke holdeplasser og stasjoner er relevante fra posisjonen? |
| Tjenestetilbud | Hvilke transportmidler og linjer betjener dem? |
| Geografisk dekning | Hvilke retninger og områder kan man nå? |
| Reisemuligheter | Hvilke direkte- og bytteforbindelser finnes? |
| Tid | Hvilke avganger er aktuelle nå, eller innen et relevant tidsrom? |
| Relevans | Hvilke er forskjellige nok og nyttige nok til et hurtigvalg? |

**Holdeplassene er innganger til tilbud, ikke bare datakilder for retning.**
En togstasjon 800 m unna kan gi en helt annen mulighet enn bussholdeplassen
100 m unna.

## 3. Produkteiers presisering

> «Jeg ønsker å bevare den mer lokale beste måte inn til sentrum, og beste
> måte hjemover — kombinert med en mer utvidet mulighet for reise lokalt,
> regionalt og nasjonalt.»

To former for beslutningsstøtte som skal leve side om side:
1. **Situasjonsbestemte snarveier** — beste vei til sentrum og hjem herfra.
2. **Et bredere mulighetsrom** — hva kan jeg reise med lokalt, regionalt og
   nasjonalt?

De skal **ikke** tvinges inn i én felles retningsklassifisering: ulike
formål, datagrunnlag og kriterier for «best».

### 3.1 Snarveiene beholder særstillingen
- **Mot sentrum:** beste tilgjengelige reise mot et definert sentrumsmål, med
  mulighet for å gå til et bedre påstigningssted.
- **Hjemover:** beste reise til registrert hjemmemål, med bytter og
  alternative påstigningssteder.

Dette er optimaliserte reiseoppgaver, ikke geografiske kategorier. En ny
opsjonsgenerator skal ikke svekke dem.

> **Vurdering:** finnes langt på vei. «Mot sentrum» velger påstigning slik
> Entur gjør — tidligst framme (`besteFraReiser`, v1.218.278) — og viser
> byen («mot Oslo sentrum», v1.218.282). «Hjemover» bruker dine stopp eller
> morgenstoppet (`hjemStopp`/`hjemFraProfil`, v1.218.266) og viser bytte
> («bytt på X», v1.218.151). Overskriften flyttes bare til stopp i tavla
> (v1.218.283/284). **Gjenstår:** hjemover har ikke reisesøk-basert beste
> påstigning slik mot sentrum har.

### 3.2 Lokalt, regionalt, nasjonalt — én grunnmodell
Ikke tre algoritmer, men samme modell med ulik geografisk horisont og
relevanskriterier:
- **Lokalt:** nærliggende holdeplasser, linjer og knutepunkter (bydeler, nabokommuner).
- **Regionalt:** byer og regionale sentre (Ski, Drammen, Lillestrøm, Moss, Gardermoen).
- **Nasjonalt:** større knutepunkter i andre landsdeler (Lillehammer, Bergen, Trondheim, Kristiansand).

Nivåene defineres ikke bare av avstand: en direkte togforbindelse fra en
lokal stasjon til en fjern by er nasjonal selv om den starter lokalt. Skill
mellom *hvor reisen starter*, *hvilket tilbud som finnes*, *hvilke steder det
gir tilgang til* og *hvor langt ut i nettet muligheten rekker*.

> **Vurdering:** nytt. Ingen nivådeling finnes i dag.

## 4. Konsekvenser for dagens kode

| Dagens kode | Konsekvens |
|---|---|
| `retningGruppe()` | Beholdes for sentrumsklassifiseringen — ikke generell opsjonsklassifisering. |
| `retningHjemDom()` | Beholdes som egen hjemover-logikk. |
| `målområder()` | Beholdes eventuelt som én lokal grupperingsstrategi, ikke som motor. |
| `_oppdaterOmråder()` | Erstattes gradvis av en funksjon som bygger et bredere sett reisemuligheter. |
| `_iValg()` | Generell filtrering på opsjonsidentitet, ikke bare retning/område. |
| `_kombiFor()` | Gjenbrukes i reiseberegningen, men løsrives fra målområdene. |
| `fetchNearbyStops()` | Gir lokale påstigningssteder, men trenger et bredere tjeneste- og nettverksgrunnlag. |

Infrastrukturen finnes alt: identifisere avganger, lese stoppene videre på en
linje (`stopsAhead`), hente reiser med bytte (`fetchTripFraPos`), rangere
påstigningssteder (`sammenlignViktighet`, `båndFor`). **Det som mangler er et
mellomlag mellom transportdata og grensesnitt.**

## 5. Arkitekturen: en reisemulighetsmotor

```
Transportdata           posisjon · holdeplasser · linjer · avganger · rutetilbud · reisesøk
      ↓
Reisemulighetsmotor     oppdager, grupperer og beskriver tilgjengelige opsjoner
      ↓                        ↓
Personlige reiseoppgaver     Andre reisemuligheter
(mot sentrum · hjemover)     (lokalt · regionalt · nasjonalt)
      ↓
Presentasjon            hurtigvalg · avgangsliste · reiseforslag · kart
```

Mulig modulsett (skisse):

```
src/mobility/
  nearbyServices.js        tilbudet ved holdeplassene i nærheten
  opportunityDiscovery.js  finne mulighetene
  opportunityGrouping.js   gruppere dem
  opportunityRanking.js    rangere dem
  opportunityTypes.js      opsjonsmodellen
```

`auto.js` beholder visning og interaksjon; motoren finner og beskriver.

Opsjonsmodell (skisse — en opsjon kan realiseres på flere måter):

```js
{
  id: 'regional:ski', type: 'destination', scope: 'regional', label: 'Ski',
  access: [{ mode: 'rail', line: 'L2', boardingStop: 'Oslo S' }],
  destinations: ['Ski'], alternatives: [], availability: {}, relevance: {}
}
```

> **Vurdering mot AGENTS.md:** følg kodebasens egne regler når modulene
> lages — norske navn som ellers i koden, rene funksjoner med tester, én
> navngitt definisjon per faktum, og tall bundet til `docs/auto-tavle-logikk.md`.

## 6. Den største tekniske utfordringen: å oppdage muligheter

`stopsAhead()` leser stoppene på *én konkret avgang* — godt for «hvor går
denne linja», utilstrekkelig for «hvor kan jeg reise». Eksempler:
- et tog fra Oslo S til Trondheim er ikke synlig i den lokale tavla;
- en buss til et knutepunkt åpner et helt annet regionalt nett;
- en lokal stasjon kan ha få avganger nå, men stort tilbud gjennom dagen.

Motoren trenger derfor **to datakilder**:
- **A. Tilbudet her og nå** — hva du rekker, hvilke avganger, beste påstigning.
- **B. Tilbudet i rutenettet** — reisemål og forbindelser utover de neste
  avgangene, via knutepunkter.

Søkebudsjett: ikke ett reisesøk per tenkelig mål. Først oppdag og avgrens
kandidatene, så undersøk de mest relevante.

> **Vurdering:** A finnes (tavla, `slåSammenKall`, `knutepunkt`, reisesøket i
> `_kombiFor`). For B finnes delvis grunnlag: stoppinfo med døgntilbud
> (`fetchStoppLinjer`, `STOPP_INFO_MS`), og `hentStoppAvganger`. Entur nås nå
> fra sandkassen, så B kan prøves mot ekte data før det bygges. Budsjett og
> cache finnes (`budsjettTillater`, `HENT_BUDSJETT_PR_MIN`).

## 7. Brukeropplevelsen

Ikke alle funn som likeverdige knapper. Mulig organisering:

- **Dine snarveier** (personlig): Mot sentrum · Hjemover
- **Lokalt:** Mot Ski · Mot Holmlia · Lokale bussruter
- **Regionalt:** Drammen · Lillestrøm · Moss
- **Nasjonalt:** Lillehammer · Bergen · Trondheim

(Illustrasjon av informasjonsarkitektur, ikke beregnede opsjoner.)

Ikke vis «Bergen» bare fordi en teoretisk reise finnes. Skill mellom:
- tilgjengelig nå,
- tilgjengelig med litt venting,
- tilgjengelig via overgang,
- mulig i rutetilbudet, men ikke aktuelt nå.

Forskjellen mellom *hvor kan jeg reise?* og *hva kan jeg reise med nå?*

> **Vurdering mot godkjente mønstre:** alternativer hører hjemme *på raden de
> gjelder*, ikke i en boks over lista (AGENTS.md, 2026-11-20); hurtigvalg
> skal ikke flytte grunnlaget under fingeren (v1.218.283/284); knappene
> viser linjene de gjelder og byen (v1.218.282). En egen seksjon for
> regionalt/nasjonalt må prøves mot «Ro» — knappene som fører videre skal
> være synlige uten å skrolle.

## 8. Trinnvis gjennomføring (fra samtalen)

1. **Isoler sentrum og hjemover** — gjør dem selvstendige, sikre at de virker som før.
2. **Definer en felles opsjonsmodell** — la dagens målområder være én type reisemulighet.
3. **Bygg en lokal opsjonsoppdager** — nærliggende holdeplasser, tilbud og avganger; finn det dagens gruppering overser.
4. **Legg til regionale muligheter** — via tilgjengelige linjer og knutepunkter.
5. **Utvid til nasjonale** — nettverks- og reisesøk, tydelig skille mellom faktisk tilgjengelighet og generell mulighet.
6. **Koble til hurtigvalgene** — først når modellen er testet, endres presentasjonen.

**Viktigste anbefaling:** ikke gjør «lokalt, regionalt, nasjonalt» til tre
nye filtre i `filtrerRetning()` — det blander rekkevidde, reisehensikt og
avgangsretning. La motoren produsere et rikere sett opsjoner, mens «mot
sentrum» og «hjemover» forblir egne, optimaliserte tjenester.

Målbildet: fra **smart avgangstavle** til **situasjonsbevisst oversikt over
hva brukeren faktisk kan gjøre med kollektivtilbudet**.

---

## Status per tiltak (vurdert mot koden 2026-11-23)

| # | Tiltak | Status | Fase | Proven·Better·New | Belegg / merknad |
|---|---|---|---|---|---|
| 1 | Sentrum og hjemover som egne tjenester | **gjort (v1.218.287)** | før valg | Better | `src/reiseoppgaver.js`: én inngang hver (`motSentrum`, `hjemover`); felles beregning i `src/reiseberegning.js`; dagens oppførsel bundet av `tests/reiseoppgaver.test.js`. Hjemover mangler fortsatt reisesøk-basert påstigning (`beste: null`). |
| 2 | Felles opsjonsmodell | **kontrakt etablert (steg 2, trinn 1)** | før valg | New | `src/opsjonsmodell.js` + `docs/opsjonsmodell.md`, bundet av `tests/opsjonsmodell.test.js`. Ikke koblet til skjermen. |
| 3 | Lokal opsjonsoppdager | **demonstrert (steg 2, trinn 2–3)** | før valg | Better | `scratchpad/nettverksprobe.mjs`; resultater i `docs/nettverksdemonstrator.md`. Ingen produksjonsmodul ennå. |
| 4 | Regionale muligheter | **på skjermen (eksperiment, v1.218.308)** — «hvor langt» på Auto-tavla, før: demonstrert | før valg | New | Ledd 2 via knutepunkter: 332 regionale destinasjoner fra Mortensrud [Målt]. |
| 5 | Nasjonale muligheter | **på skjermen (eksperiment, v1.218.308)** — «hvor langt», før: delvis demonstrert | før valg | New | Skillet finnes i kontrakten (oppdaget / bekreftet / nå–senere). Fjerntog fra Oslo S og fly mangler i to ledd. |
| 6 | Koble til hurtigvalgene | nytt | før valg | Better | Må holde «Ro» og «alternativet på raden». |
| — | Alle Enturs transportmidler | **finnes** | — | Proven | Bestillingstaxi i tavla og reisesøket (v279–280); tabell i `docs/auto-tavle-logikk.md`. |

## Steg 1 — gjennomført (v1.218.287)

| Kriterium | Hvor |
|---|---|
| Én tydelig inngang for «mot sentrum» og én for «hjemover» | `motSentrum(retninger, ktx)` og `hjemover(retninger, ktx)` i `src/reiseoppgaver.js` |
| Tester som beskriver dagens oppførsel | `tests/reiseoppgaver.test.js`: flere avganger, ingen du rekker, annet stopp som beste påstigning, flere hjemreiser, tog og buss, Bergen og bygd |
| Felles beregning uten kjennskap til oppgavene | `src/reiseberegning.js`: `canCatch`, `catchable`, `stoppVidere` (testen sjekker at koden ikke nevner sentrum/hjem) |
| Ny oppdagelse endrer ikke de to | testen: flere retninger og målområder endrer ikke resultatet for mot/hjem |

`views/auto.js` bygger konteksten (tavlas stopp, gangtid, hjemover-stopp,
reisesøk) og viser resultatet; `retningGruppe`/`retningHjemDom` står igjen og
delegerer, så alle kall og tester er uendret.

## Steg 1b — grensen mellom snarveier og andre muligheter

| Leveranse | Innhold | Skjermen | Status |
|---|---|---|---|
| 1b.1 | «Dine snarveier» (`reiseoppgaver.js`: `SNARVEIER`, `iSnarvei`) og «andre muligheter» (`mulighetsoppdagelse.js`: `andreRetninger`, `områderFor`, `iOmråde`) som to kilder; `filtrerRetning` i presentasjonen setter dem sammen og eier ingen av domenene | uendret | **gjort (v1.218.288)** |
| 1b.2 | Arkitekturtest på faktiske, transitive import-er (`tests/arkitektur.test.js`); mønsteret i AGENTS.md | uendret | **gjort (v1.218.288)** |
| 1b.3 | Målområdene beregnes uavhengig av mot sentrum/hjemover (av alle retninger) | potensielt | venter — produktbeslutning |
| 1b.4 | Overlapp og presentasjon på skjermen | ja | venter |

**Kobling som ikke lot seg isolere uten å endre skjermen:** «andre retninger»
= verken mot sentrum eller hjemover, og målområdene bygges av dem. Den sendes
nå inn som parameter (`erSnarvei`) fra presentasjonen, så
mulighetsoppdagelsen vet ikke hva en snarvei er — men resultatet avhenger
fortsatt av snarveiene. Det er 1b.3.

## Steg 2 — opsjonskontrakt og nettverksdemonstrator (trinn 0–3)

| Trinn | Leveranse | Status |
|---|---|---|
| 0 | Arbeidsstatus kontrollert: grenen var lik main (v1.218.288), og 1b.3 og 1b.4 var ikke påbegynt | gjort |
| 1 | Opsjonskontrakt: `docs/opsjonsmodell.md`, `src/opsjonsmodell.js`, eksempler i `tests/fixtures/opsjonseksempler.js`, 26 tester, mutasjonstestet med 5 mutanter, og `tests/arkitektur.test.js` utvidet (modellen når ikke reiseoppgaver, mulighetsoppdagelse, views eller api) | gjort |
| 2 | Isolert demonstrator `scratchpad/nettverksprobe.mjs` | gjort |
| 3 | Scenarioer: Mortensrud dag og natt, Nesttun, Ranheim, Tretten, og særskilte målinger i `docs/nettverksdemonstrator.md` | gjort, alle demonstratormål for Mortensrud oppfylt |
| 4 | `src/nettverksutforsker.js` | **venter på vurdering**, se åpne valg i `docs/nettverksdemonstrator.md` |
| 5 | Integrering i Auto-tavla | utsatt |

## Åpne spørsmål å avgjøre før steg 2

1. **PULL:** hvem drar i regionalt/nasjonalt? `docs/produktretning.md` krever
   pull før Better/New. Er det daglig pendling (lokalt/regionalt) eller
   sjeldne reiser (nasjonalt) som er brukssituasjonen?
2. **Stasjoner lenger unna:** skal 850 m-grensen for stasjoner tas opp igjen
   (v1.218.275 ble tatt ut)? Uten det mangler tog i datakilde A.
3. **Hjemover:** skal hjemover få samme reisesøk-baserte beste påstigning som
   mot sentrum (steg 1 fullt ut)?
4. **Hvor på skjermen:** egne seksjoner for lokalt/regionalt/nasjonalt, eller
   rader i lista («alternativet på raden»)?
5. **Navn på opsjoner:** stoppnavn, byer eller retninger? (Delområdenavn fra
   SSB ble prøvd og forkastet 2026-11-23 — dårligere enn stoppnavn.)

## Mens vi venter på bruksdata (2026-12-21, v1.218.626)

Stansen fra «la regnskapet samle data fra reelle turer» står. Det som er gjort
og foreslått her rører ikke skjermen, ombord-logikken eller rangeringen.

### Anbefaling til de åpne spørsmålene (produkteiers å avgjøre — ingenting er besluttet)

| # | Spørsmål | Anbefaling | Begrunnelse |
|---|---|---|---|
| 1 | Hvem drar i regionalt/nasjonalt? | Lokalt og regionalt (daglig pendling) først; nasjonalt bare som «hvor langt» der det alt står | P og U er oppfylt for pendlere hver dag; nasjonale reiser er sjeldne og planlegges i andre apper (L svak). Se pull-kriteriet under. |
| 2 | 850 m-grensen for stasjoner | La stå ut; ta den opp igjen bare der regnskapet viser «ingen rekker» på stedet | v1.218.275 tok den ut av en grunn; ingen ny data tilsier å vende. |
| 3 | Hjemover med reisesøk-basert påstigning | Ja, men som egen skive etter datastansen | Samme form som mot sentrum, ingen ny skjermflate; likevel en atferdsendring som trenger godkjenning. |
| 4 | Hvor på skjermen | Rader i lista («alternativet på raden»), ikke egne seksjoner | Godkjent mønster 2026-11-20 (AGENTS.md); seksjoner ble opplevd som uforløste tillegg. |
| 5 | Navn på opsjoner | Stoppnavn | SSB-delområder ble prøvd og forkastet 2026-11-23. |

### Pull-kriterium for regional og nasjonal «hvor langt» — hva regnskapet må vise

Uten et kriterium vet vi ikke når «nok data» er nådd. Forslag (HYPOTESER; terskler
settes av produkteier før dataene leses, ikke etter):

1. **Bruk:** hvor mange ulike dager (ikke visninger) har «hvor langt» vært synlig
   mer enn 10 s på en skjerm der brukeren sto stille? Kriterium: ≥ 5 av 14 dager.
2. **Handling:** i hvor mange av dem ble en regional/nasjonal opsjon fulgt av en
   ombord-tolkning (`fulgt-sannsynlig`, kilde sikker/valgt/reise)? Kriterium: minst
   én per uke, ellers er det en visning ingen drar i.
3. **Dekning:** andelen `ukjent` under ~50 % (`docs/anbefalingsregnskap.md` §6), ellers
   sier punkt 2 ingenting.
4. **Avgjørelsen følger PULL:** oppfylles ikke 1–2, er tiltaket polering og
   investeres det ikke mer i; oppfylles de, går det til steg 2 trinn 4
   (`nettverksutforsker`).

Regnskapet logger i dag anbefalte avganger, ikke «hvor langt»-opsjoner. Punkt 1–2
kan derfor ikke måles før en logg av opsjonene bygges (`docs/anbefalingsregnskap.md`
§6 punkt 1) — det er en egen skive som trenger godkjenning.

### Verktøy klart for neste måling

`scratchpad/driftlesing.mjs` leser en `gps-drift`-eksport (v4) og gir tallene og
en dom per hypotese om gangrute-nøkkelen: `node scratchpad/driftlesing.mjs eksport.json`.
Prøvd mot en syntetisk eksport og avvist for v3; ikke prøvd mot ekte v4-data (finnes ikke ennå).

## Hjelpemodus: symbol + kort tekst på ikon-knappene (vurderes, ikke bygd)
Bakgrunn (2026-12-24): retning, transport og Fokus ble små ikon-knapper for å spare plass (◐ Fokus, ☰ Alt, ⇄ retning, ⛭ transport). Eieren vil vurdere en modus som viser symbol + kort tekst på alle ikon-knapper (◐ Fokus, ⇄ retning, ⛭ transport, ⚙, ↻, ⋮).
- **Pull-porten:** ingen pull funnet ennå. Spør friksjonsloggen: sliter noen med å forstå ikonene? Uten pull er dette polering.
- **Åpne valg:** innstilling vs. automatisk de første ukene vs. langt trykk; én navngitt definisjon (`ikonTekster`) som alle knapper leser, ikke tekst spredt per knapp.
- **Status:** vurderes.

## Avgangsdetaljer: forenkling (v1.218.815–816)
Levert: A (§391) og B–D (§392: sammendragslinje på reiseplanen, ryker-reserve bare ved stramt, «Lagre ▾»). Utsatt: felles `avgangsModell`/`reiseLinje` med Reisekortet (intern omskriving uten synlig effekt; tas når en funksjon krever den). Åpent: Fokus-pillen dekker REIS-raden i Fokusvisning.

- **Gåenavigasjon (v1.218.826/827):** `SVING_PÅ`-begrunnelsen (svinger hører hjemme i en startet navigasjon) er innfridd ved å åpne instruksjoner bare i 🚶 Gangruta. Gjenstår: kursdreining (krever kartbibliotek med rotasjon), ekte prøving av Valhallas manøvrefelt.
