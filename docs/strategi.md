# Produktstrategi — Reisefølge (hoveddokument)

> **Status:** hoveddokument for produktretningen. Kilde: Claude Doc «Produktstrategi — Reisefølge» (<https://claude.ai/artifact/QGwucTDmPSteuhY5aWyFeD>), øyeblikksbilde rev 12, lagt i repoet 2026-12-30. Teksten under er gjengitt uendret; utviklingens merknader står nederst, adskilt.
> Dokumentet er skrevet som en strategisk vurdering. Hva appen allerede har bygget av det, og hva som er avklart mot kildekoden, står i `docs/produktretning.md` og `docs/plangrunnlag.md`; visjonen og arbeidsmåten står i `AGENTS.md`.

---

# Travel Companion – grunnidé, posisjonering og strategisk retning

Min overordnede vurdering er at Travel Companion bør slutte å forsøke å være en bedre reiseplanlegger, og i stedet bli en app som hjelper folk å forstå, velge og gjennomføre reisemuligheter i situasjonen de faktisk befinner seg i.

Det er en vesentlig forskjell.

De etablerte reiseappene er først og fremst bygget rundt spørsmål som:

- Hvor skal du?
- Når vil du reise?
- Hvilken rute tar deg dit?
- Når går neste avgang?

Travel Companion har mulighet til å eie et annet spørsmål:

Hva er den beste reisemuligheten for meg akkurat nå, gitt hvor jeg er, hvor jeg er på vei, hva jeg holder på med og hva som skjer rundt meg?

Det er etter min mening den mest interessante produktmuligheten.

Og den har noen viktige konsekvenser for hva appen bør inneholde – og ikke inneholde.

## 1. Hva appen egentlig er – og hva den bør bli

Jeg ville formulert grunnideen slik:

Reisefølge er en situasjonsbevisst mobilitetsassistent som finner og presenterer relevante måter å komme seg videre på – uten at brukeren nødvendigvis må vite hvor hen skal, hvilken holdeplass hen bør bruke eller hvilken rute hen bør velge.

Det er tre sentrale deler av dette:

- Oppdage: Appen finner mulighetene som finnes i nærheten, ikke bare ruter til et forhåndsbestemt reisemål.
- Vurdere: Appen vurderer hvilke alternativer som faktisk er gjennomførbare og mest hensiktsmessige.
- Følge: Appen hjelper brukeren med å gjennomføre valget og tilpasser seg når situasjonen endrer seg.

Dette er mer interessant enn å konkurrere på hvem som har den beste reisesøkemotoren.

### Det viktigste skillet mot andre reiseapper

Se på Entur.

Entur tilbyr allerede:

- Reiseplanlegging på tvers av transportmidler.
- Avgangstavler for nærliggende holdeplasser.
- Posisjonsbaserte reisesøk.
- Sammenligning av reiseforslag.
- Reisevenn som følger en valgt reise og gir informasjon underveis.

Dette betyr at det ikke holder å si at Reisefølge kombinerer reiseplanlegging, posisjon og informasjon underveis. Det finnes allerede i markedet. Apps on Google Play +2

Den reelle muligheten ligger i å gjøre noe annet med informasjonen.

| Tradisjonell reiseapp | Reisefølge bør være |
|---|---|
| Hvor vil du reise? | Hva er mulig herfra? |
| Velg avreisested | Finn relevante avreisesteder |
| Velg en rute | Vurder reisemulighetene |
| Vis neste avgang | Fortell hvilken avgang du bør rekke |
| Følg en valgt reise | Forstå hva brukeren holder på med |
| Vis alternativer ved søk | Oppdag alternativer før brukeren spør |

Det siste punktet er spesielt viktig.

Reisefølge bør være en app som oppdager muligheter på brukerens vegne, ikke bare en app som besvarer reisesøk.

## 2. Hva jeg ser i den faktiske implementasjonen

Jeg har også sett på sentrale deler av koden i repositoryet, ikke bare beskrivelsen av produktet.

Det er flere interessante ting her.

### A. Oppdagelse av reisemuligheter

Dette er den viktigste inngangen. Brukeren skal kunne åpne appen uten å ha et reisemål klart og få oversikt over relevante muligheter.

### B. Beslutningsmotor

Appen har allerede arbeid med å sammenligne alternativer, avstander, gangtid, avgang og gjennomførbarhet. Dette bør bli selve produktets kjerne.

### C. Situasjonsforståelse

Koden har en egen reisemodell med DISCOVER, SELECTED, APPROACHING, ONBOARD, TRANSFER, ARRIVING og COMPLETED.

Det siste er særlig interessant.

src/views/reise/situasjon.js har en ganske gjennomtenkt modell for å skille mellom hva appen vet, hva den antar og hva brukeren faktisk har valgt.

Samtidig fant jeg et viktig gap:

src/userContext.js samler posisjon, bevegelse, transportmodus og forholdet til holdeplasser, men beskriver seg selv som en datagrunnlagsmodul uten konsument. Bevegelsesmodellen er også isolert fra den overordnede beslutningsmotoren.

Det betyr at dere har bygget en del av fundamentet for en situasjonsbevisst app, men at dette ennå ikke er det samme som en fullt integrert situasjonsbevisst produktopplevelse.

Det er her jeg ville konsentrert mye av videreutviklingen.

## 3. Hva som bør spisses

Jeg ville tatt fem strategiske beslutninger.

### 1. Gjør «reisemuligheter» til hovedproduktet

Dette er kanskje den viktigste beslutningen.

I stedet for at brukeren først må definere:

- Fra
- Til
- Tidspunkt
- Transportmiddel

bør appen begynne med hva som faktisk er tilgjengelig.

Eksempel:

HERFRA · NÅ

Hvor vil du videre?

Du trenger ikke vite nøyaktig hvor du skal.

Mot sentrum

Buss 3

Fra holdeplassen i nærheten

4 min

Gå 6 min · Ankomst om 24 min

Andre muligheter

T-bane 1

8 min

Buss 31

11 min

Illustrasjon av produktprinsippet, ikke sanntidsavganger.

Her er poenget at appen ikke bare viser avganger. Den organiserer mulighetene etter hva brukeren kan gjøre.

Jeg ville også rendyrket retningene:

- Mot sentrum.
- Hjemover.
- Videre herfra.
- Utforsk.

«Mot sentrum» og «Hjemover» er egne reiseoppgaver, ikke bare filtre på en avgangstavle.

### 2. Gjør beslutningsmotoren til produktets viktigste konkurransefortrinn

Dette er det jeg mener bør få mest utviklingskraft.

Appen bør ikke bare rangere reiser etter kortest reisetid.

Den bør forstå:

- Hvor langt brukeren må gå.
- Om brukeren rekker avgangen.
- Hvor mye sikkerhetsmargin brukeren har.
- Om en annen holdeplass gir en bedre mulighet.
- Om det lønner seg å gå til en annen linje.
- Om et bytte er realistisk.
- Om det finnes en enklere eller mer behagelig reise.
- Om et alternativ er usikkert på grunn av manglende data.

Det viktige er å skille mellom beste teoretiske reise og beste praktiske reisemulighet.

Eksempel:

Beste praktiske valg

Buss 3

Mot Kolsås

Gå til holdeplassen · 10 min

Gå om

3 min

Avgang

23:48

Ankomst

00:13

Sikkerhetsmargin

1 min

Hvorfor dette alternativet?

- Kortest samlet reisetid blant gjennomførbare alternativer.
- Du rekker avgangen med beregnet margin.
- Ingen bytte.

Eksempel på beslutningskort, ikke en faktisk avgang.

Her får brukeren et svar, ikke bare data.

### 3. La brukerens tilstand styre grensesnittet

Jeg ville videreført arbeidet med én aktiv reisekontekst og én samlet visning.

Ikke fem forskjellige funksjoner som brukeren må forstå og navigere mellom.

Grensesnittet bør følge situasjonen:

| Situasjon | Hva appen skal gjøre |
|---|---|
| Før reisen | Finne og anbefale muligheter |
| Valgt reise | Hjelpe brukeren med å komme seg av gårde |
| På vei til stoppet | Vise hvor man skal gå og om avgangen kan nås |
| Om bord | Vise hvor man skal av og hva som skjer videre |
| Bytte | Hjelpe brukeren til riktig sted og neste avgang |
| Nærmer seg | Forberede avstigning |
| Etter reisen | Bekrefte avslutning og finne neste mulighet |

Dette er en vesentlig bedre produktmodell enn å kombinere funksjoner fra Reisekort, Auto-kort, Rute og Underveis på samme skjerm.

Det er én reiseassistent med forskjellige arbeidsmoduser.

### 4. Gjør running mode til en reell produktmodus

Jeg synes ideen om Running mode, Comfort mode og Planning mode er interessant.

Men de bør ikke bli tre separate apper eller tre ulike navigasjonsverdener.

De bør representere tre ulike prioriteringer i beslutningsmotoren.

#### Running mode

Jeg må komme meg videre nå.

- Hva er neste mulighet?
- Rekker jeg den?
- Hvor skal jeg gå?
- Hva er neste handling?

Minst mulig informasjon, størst mulig tydelighet.

#### Comfort mode

Jeg vil ha en behagelig reise.

- Minst mulig gåing.
- Færrest mulig bytter.
- Mindre stress.
- Bedre sikkerhetsmargin.

#### Planning mode

Jeg vil undersøke og planlegge.

- Flere alternativer.
- Sammenligne ruter.
- Utforske andre reisemål.
- Se hele reiseforløpet.

Running mode er kanskje den mest interessante differensieringen. Mange apper kan vise en avgang. Færre gjør det enkelt å handle riktig når brukeren har dårlig tid, er på feil side av en holdeplass eller må velge mellom flere nærliggende avganger.

### 5. Gjør kontekstforståelsen til en usynlig intelligens

Appen bør etter hvert kunne forstå:

- Står brukeren stille?
- Går brukeren?
- Sykler eller kjører brukeren?
- Er brukeren om bord i kollektivtransport?
- Hvilken retning beveger brukeren seg?
- Er brukeren på vei mot et stopp eller bort fra det?
- Er brukeren i ferd med å avslutte en reise?

Men brukeren bør ikke måtte administrere disse opplysningene.

Dette skal være en motor i bakgrunnen, ikke en samling innstillinger og indikatorer.

Et viktig prinsipp: Appen må kunne si «vet ikke». Feilaktig sikkerhet er verre enn manglende informasjon.

## 4. Hva jeg ville tatt bort, nedprioritert eller gjemt

Her ville jeg vært ganske streng.

Et produkt som skal bli virkelig godt, må også tørre å gi avkall på funksjoner.

| Funksjon/område | Min anbefaling | Begrunnelse |
|---|---|---|
| Rute | Behold, men integrer | Skal være planleggingskapasitet, ikke en konkurrerende hovedvisning. |
| Auto-reise | Behold og videreutvikle | Viktig kilde til reisemuligheter og kontekst. |
| Auto-tavla | Integrer | Avgangsinformasjon skal være en del av beslutningsmotoren. |
| Reisekort | Integrer | Reiseforløpet skal være tilgjengelig når det er relevant. |
| Underveis | Integrer | Skal være en tilstand, ikke et separat produkt. |
| Utflukt | Nedprioriter som hovedfunksjon | Et annet brukerbehov. Kan beholdes som en sekundær opplevelse. |
| Reisekort / Auto-kort som separate konsepter | Fjern over tid | De representerer funksjonell oppdeling, ikke brukerens mentale modell. |
| Vær | Kontekstuell informasjon | Vis vær når det påvirker valg, komfort eller gjennomføring. |
| Kart | Behold, men nedton | Kartet skal hjelpe brukeren å forstå hvor man skal, ikke konkurrere med informasjonen. |
| Manuelle filtre | Reduser | Beslutningsmotoren bør gjøre mer av arbeidet. |

Jeg ville særlig vært oppmerksom på Utflukt.

Det er en interessant funksjon, men den kan fort trekke produktet mot å bli en generell opplevelses- og reiseplanlegger. Det er en helt annen konkurransearena.

Jeg ville ikke kastet arbeidet, men heller ikke latt det definere produktets identitet.

Det samme gjelder vær, reisekort, kart og diverse hjelpefunksjoner. De skal støtte hovedoppgaven.

Ikke bygg en app som samler flest mulige reiseverktøy. Bygg en app som løser én reiseoppgave vesentlig bedre enn andre.

## 5. Hvor ligger den faktiske muligheten i markedet?

Jeg ville sett på tre eksisterende produktkategorier:

### Reiseplanleggerne

Eksempel: Entur.

Sterke på rutenett, avganger, reiseforslag og billetter.

Konkurrer ikke på dette.

### Navigasjonsappene

Eksempel: Google Maps.

Sterke på kart, navigasjon, posisjon og veibeskrivelser.

Ikke prøv å bli en ny kartapp.

### Reisefølget

En situasjonsbevisst beslutningsassistent.

Sterk på å oppdage, vurdere og følge opp reisemuligheter.

### Ønsket posisjon

Jeg ville ikke hevdet at ingen andre apper gjør deler av dette. Entur har allerede kommet langt med Reisevenn og posisjonsbaserte avgangstavler.

Men jeg ser et interessant rom mellom reiseplanlegging, navigasjon og personlig situasjonsforståelse.

Det rommet kan Reisefølge forsøke å eie.

## 6. Hva er det som faktisk kan bli vanskelig å kopiere?

Ikke designet. Ikke avgangstavlen. Ikke kartet. Ikke værmeldingen.

Det er kombinasjonen av fire kapasiteter:

### Reisefølges beslutningsmotor

#### 1. Forstå brukeren

Posisjon, bevegelse, retning, transportmodus og aktiv reisekontekst.

#### 2. Forstå omgivelsene

Holdeplasser, linjer, avganger, gangforbindelser og alternative transportmuligheter.

#### 3. Vurdere mulighetene

Gjennomførbarhet, tidsmargin, gangtid, komfort, risiko og alternativer.

#### 4. Hjelpe brukeren videre

Én tydelig anbefaling, neste handling og kontinuerlig oppdatering når situasjonen endres.

Det er her jeg ville lagt den tekniske og produktmessige innovasjonen.

En viktig presisering: Dette blir ikke et konkurransefortrinn bare fordi dere har bygget en avansert GPS-modell. Det blir et konkurransefortrinn dersom den gir merkbart bedre beslutninger i faktiske reisesituasjoner.

## 7. Relasjonell reiseforståelse

Ja. Jeg synes faktisk dette kan være en ganske interessant del av strategien – og kanskje mer strategisk viktig enn det først høres ut som.

Men jeg ville formulert ideen litt annerledes:

Reisefølge skal ikke bare fortelle brukeren hvilken avgang som er best. Den skal hjelpe brukeren å forstå hvor den aktuelle avgangen befinner seg i forhold til brukeren – og hva det betyr for neste handling.

Det er en viktig forskjell.

### Fra avgangsinformasjon til situasjonsforståelse

En tradisjonell reiseapp forteller deg:

- Buss 31 går fra holdeplass X kl. 09.42.
- Du må gå 7 minutter.
- Bussen ankommer om 12 minutter.

Det du beskriver, er et steg videre:

- Bussen du skal ta befinner seg nå 1,8 km unna.
- Den er på vei mot holdeplassen din.
- Den forventes å ankomme om 6 minutter.
- Du er 7 minutters gange unna.
- Du må begynne å gå nå for å rekke den.

Det siste er mye mer verdifullt enn bare en oppdatert avgangstid.

### Hvorfor dette passer inn i strategien

Jeg ser tre nivåer i Reisefølge:

#### Nivå 1

Finne riktig reisemulighet

Hvilken holdeplass, linje og avgang er best for meg akkurat nå?

#### Nivå 2

Forstå den faktiske situasjonen

Hvor er transportmiddelet? Hvor er jeg? Beveger vi oss mot hverandre? Rekker jeg avgangen?

#### Nivå 3

Gjennomføre riktig handling

Når bør jeg gå? Hvilken vei? Hvilken side av holdeplassen? Hva gjør jeg hvis situasjonen endrer seg?

Det interessante er at dette knytter sammen flere av de tekniske investeringene dere allerede har gjort: GPS, bevegelsesforståelse, retning, holdeplassmatching, avgangsdata og beslutningsmotor.

Det er altså ikke nødvendigvis en ny funksjon. Det kan være en ny anvendelse av den situasjonsforståelsen dere bygger.

### Uber-analogien har én viktig forskjell

Hos Uber følger du et kjøretøy som er på vei til deg.

I kollektivtransport er situasjonen mer kompleks:

- Kjøretøyet følger en bestemt rute.
- Det kan være flere avganger på samme linje.
- Det kan være flere kjøretøy på samme strekning.
- Du må vite om kjøretøyet faktisk betjener din holdeplass.
- Det kan være forsinkelser, innstillinger eller endret kjøremønster.

Derfor er ikke «vis nærmeste buss på kartet» tilstrekkelig.

Reisefølge må kunne identifisere det konkrete transportmiddelet som er knyttet til anbefalingen, og forstå dets forhold til brukerens posisjon og planlagte påstigning.

Det er her den virkelige produktverdien ligger.

### Hvordan jeg ville sett for meg grensesnittet

Ikke nødvendigvis et stort kart. Jeg ville prioritert informasjonen som påvirker beslutningen.

Din neste reisemulighet

Rekker avgangen

31

Buss mot Snarøya

Fra Jernbanetorget · Plattform B

6 min

til avgang

Bussen er på vei mot deg

Sanntid

Bussens posisjon

Din posisjon

Begynn å gå nå

5 min

Du har omtrent 1 minutts margin dersom bussen holder forventet ankomsttid.

Illustrativt konsept – ikke sanntidsdata.

Det viktigste er at kartet understøtter beslutningen, ikke blir selve produktet.

### Men jeg ville vært forsiktig med én ting

Det er lett å bygge en funksjon som viser hvor bussen er. Det er vanskeligere å bygge en funksjon som forteller brukeren hva bussens posisjon betyr.

Eksempel:

| Observasjon | Hva Reisefølge bør gjøre |
|---|---|
| Bussen er langt unna og på vei mot deg | Vise at avgangen nærmer seg |
| Bussen er nær, men du har lang gangvei | Varsle om at du må gå nå |
| Bussen ligger etter forventet rute | Beregne om anbefalingen fortsatt er best |
| Bussen har passert holdeplassen | Fjerne eller erstatte anbefalingen |
| Posisjonen er usikker eller mangler | Ikke late som den vet |

Dette er forskjellen mellom en kartfunksjon og en beslutningsmotor.

### Min strategiske anbefaling

Jeg ville tatt dette inn i strategien, men ikke som et eget hovedområde kalt «Live tracking».

Jeg ville kalt det relasjonell reiseforståelse:

Reisefølge forstår ikke bare hvor brukeren er, eller hvor transportmiddelet er. Den forstår forholdet mellom dem.

Det åpner for noen ganske interessante muligheter:

- Før avreise: Hvilket transportmiddel bør jeg gå for å møte?
- På vei til holdeplassen: Er jeg fortsatt i rute til å rekke det?
- Ved holdeplassen: Er riktig buss faktisk på vei hit?
- Under reisen: Hvor befinner jeg meg i forhold til neste bytte eller mål?
- Ved avvik: Hvilken ny reisemulighet er best gitt det som faktisk skjer?

Og her er kanskje det viktigste poenget:

Reisefølge bør ikke bare optimalisere reisen ut fra rutetabellen. Den bør optimalisere den ut fra den virkelige verden mens reisen pågår.

Det er en langt tydeligere produktretning enn å bygge enda en app med avgangstavle, kart og reiseplanlegger.

Jeg ville likevel validert datagrunnlaget for kjøretøyposisjon og identifikasjon av konkret avgang før jeg bestilte utvikling. En slik funksjon er bare nyttig dersom den kan være pålitelig nok til at brukeren tør å handle på den.

### Tillegg: datavalidering av kjøretøyposisjon (notat fra utviklingsarbeidet, 19.12.2026)

Kontrollert mot Enturs offentlige API (lesetilgang), ikke i appen:

- Entur har en kjøretøyposisjons-API (realtime/v2/vehicles) med linje, konkret avgang (serviceJourneyId), posisjon, siste oppdatering og forsinkelse. Avgangs-ID-en er den samme som appen allerede bruker, så identifikasjon av den konkrete avgangen er teknisk mulig.
- Dekningen er ufullstendig: 2 389 kjøretøy fra 23 kodeområder (blant andre SKY 724, AKT 276, ATB 210, TRO 148, NOR 147, VOT 132, BRA 130, KOL 124). Ingen kjøretøy fra Ruter (RUT) i målingen; linje RUT:Line:74 ga ingen treff. Oslo-området er dermed bare delvis dekket, og T-bane og trikk er ikke med.
- Konsekvens: funksjonen kan ikke være alltid på. Regelen «Posisjonen er usikker eller mangler → ikke late som den vet» er normaltilfellet, ikke unntaket.
- Ikke validert ennå: oppdateringsfrekvens og ferskhet per kodeområde, nøyaktighet (kø, tunnel), om serviceJourneyId alltid stemmer med reiseplanleggerens ID, bruk fra nettleser (CORS) og bruksgrenser. Dette måles før utvikling bestilles.

Plassering i prioriteringen (tillegg): relasjonell reiseforståelse er ikke en egen arbeidspakke, men et bruksområde for P1 og P2 etter at datagrunnlaget er validert.

## 8. Personlig reiseforståelse og destinasjonsbevisste reisebeslutninger

### 8.1 Fra retningsfiltrering til forståelse av reisens hensikt

Travel Companion skal ikke begrense forståelsen av brukerens reise til å finne avganger som går i en valgt retning. Retningsvalg som «Mot sentrum» og «Hjemover» skal også kunne gi beslutningsmotoren informasjon om brukerens sannsynlige geografiske intensjon og hvilke reisemuligheter som derfor er relevante.

Når en bruker velger «Mot sentrum», angir vedkommende ikke nødvendigvis en konkret destinasjon. Valget uttrykker en geografisk intensjon. Appen bør kunne bruke denne intensjonen til å identifisere relevante sentrumsområder, knutepunkter, avstigningssteder og videre reisemuligheter.

Tilsvarende skal «Hjemover» og «Jobbover» kunne representere mer konkrete, personlige reisekontekster, basert på informasjon og preferanser brukeren selv har registrert.

Dette innebærer en videreutvikling av Reisekort fra å være en visning av avganger og alternative reiser til å bli en beslutningsflate som også vurderer hvor det er mest hensiktsmessig å gå av.

### 8.2 Destinasjonsbevisst avstigning

Beslutningsmotoren skal på sikt kunne vurdere ikke bare hvilken reise og avgang som er best, men også hvilket avstigningssted som samlet sett gir brukeren best tilgang til det aktuelle området og videre reisemuligheter.

Et avstigningssted kan vurderes ut fra flere forhold:

- Sentrumstilknytning: Geografisk nærhet til definerte sentrumsområder og relevante målpunkt.
- Kollektivtilgjengelighet: Tilgang til andre linjer, ruter, transportmidler og knutepunkter.
- Aktivitet og tilbud: Omfang og variasjon av handel, tjenester, servering, arbeidsplasser og andre relevante målpunkt i gangavstand.
- Gangtilgjengelighet: Faktisk gangavstand, gangtid og tilgjengelighet til relevante områder.
- Reiseeffektivitet: Samlet reisetid, omveier, bytter, gangtid og andre kostnader ved å velge avstigningsstedet.

Disse forholdene skal vurderes samlet. Et stort kollektivknutepunkt er ikke automatisk det beste avstigningsstedet, og det nærmeste stoppet er ikke nødvendigvis det mest hensiktsmessige.

Beslutningsmotoren skal kunne skille mellom et godt knutepunkt, et godt avstigningssted og et godt endepunkt. Disse kan være samme sted, men behøver ikke å være det.

Retningsvalget skal påvirke hvilke geografiske områder og egenskaper som prioriteres. «Mot sentrum» kan eksempelvis gi større vekt til sentralitet, aktivitet og tilgjengelighet, mens «Mot knutepunkt» kan prioritere videre kollektivforbindelser.

Dette skal ikke implementeres som en samling rigide regler. Det skal utvikles som en del av beslutningsmotorens samlede vurdering av reisemuligheter.

### 8.3 Personlige reisekontekster: Hjemover og Jobbover

Travel Companion skal kunne bygge på noen få, men verdifulle geografiske holdepunkter i brukerens hverdag.

To grunnleggende personlige reisekontekster er:

- Hjemover: Brukerens personlige kontekst for reiser mot hjemmet.
- Jobbover: Brukerens personlige kontekst for reiser mot arbeidsstedet.

Disse skal være likeverdige reisekontekster med felles struktur og felles prinsipper for opprettelse, administrasjon og bruk.

Hver kontekst kan inneholde:

1. En geografisk referanse for hjem eller arbeidssted.
2. Et foretrukket avstigningssted.
3. Eventuelle andre brukerdefinerte preferanser som er relevante for reisen.

Det er viktig å skille mellom tre forskjellige opplysninger:

- Geografisk referanse: Hvor ligger hjemmet eller arbeidsstedet?
- Brukerpreferanse: Hvor ønsker brukeren helst å gå av?
- Appens vurdering: Hvilket avstigningssted mener beslutningsmotoren samlet sett er best?

Disse opplysningene skal ikke overskrive hverandre. Brukerens foretrukne stoppested er en preferanse, ikke nødvendigvis den objektivt beste løsningen for enhver reise.

Appen skal kunne avvike fra preferansen når et annet alternativ gir vesentlig bedre reisekvalitet. Et slikt avvik bør kunne begrunnes på en forståelig måte.

### 8.4 Retningsvalg og personlige reisekontekster er forskjellige begreper

Reisekort skal kunne tilby chipper som «Hjemover», «Jobbover» og «Mot sentrum», men disse representerer ikke samme type informasjon.

- Hjemover og Jobbover er personlige reiseoppgaver med tilhørende geografiske referanser og brukerpreferanser.
- Mot sentrum er en generell geografisk reiseintensjon.
- Andre retningsvalg og reisemoduser kan på tilsvarende måte uttrykke en intensjon uten å være en konkret destinasjon.

Dette skillet skal også gjenspeiles i den underliggende modellen og beslutningslogikken.

Hjemover og Jobbover skal ikke bare være filtre som snevrer inn resultatlisten. De skal tilføre beslutningsmotoren relevant personlig kontekst.

Samtidig skal personlige preferanser ikke begrense den generelle mulighetsoppdagelsen. Appen skal fortsatt kunne identifisere og presentere relevante alternativer som brukeren ikke selv har definert på forhånd.

### 8.5 Brukeren skal eie og administrere sine personlige opplysninger

Personlige reisekontekster skal være eksplisitte, forståelige og fullt administrerbare.

Brukeren skal kunne:

- Opprette Hjemover og Jobbover.
- Se hvilke geografiske referanser og preferanser som er registrert.
- Endre hjemområde, arbeidsområde og foretrukket stoppested.
- Slette en enkeltopplysning uten å måtte slette hele reisekonteksten.
- Slette hele reisekonteksten når den ikke lenger er relevant.

Administrasjonen bør samles under Innstillinger, eksempelvis i en seksjon kalt «Mine reisemål».

Opprettelse skal kunne skje gjennom søk og eksplisitt valg av geografisk referanse og stoppested. Appen kan foreslå relevante avstigningssteder basert på gangavstand, kollektivtilgjengelighet og øvrig geografisk informasjon, men brukeren skal ha kontroll over hva som lagres som egen preferanse.

Et foretrukket stoppested skal kunne endres eller slettes uavhengig av den geografiske referansen. Dersom brukeren sletter preferansen, skal appen kunne beregne og foreslå avstigningssteder på nytt.

Personvern skal være et grunnleggende hensyn. Appen skal ikke lagre mer presis posisjonsinformasjon enn funksjonaliteten krever. Et geografisk område eller et valgt tilgangspunkt kan være tilstrekkelig der en eksakt adresse ikke er nødvendig.

### 8.6 Personlig kontekst skal styrke, ikke begrense, beslutningsmotoren

Personlige opplysninger skal fungere som kontekst og prioriteringssignaler i beslutningsmotoren.

Når brukeren velger Hjemover, skal appen kunne bruke hjemområdet og foretrukket avstigningssted til å rangere reisemuligheter. Når brukeren velger Jobbover, skal tilsvarende informasjon om arbeidsstedet benyttes.

Det skal likevel ikke være slik at appen automatisk velger en reise til det registrerte foretrukne stoppestedet dersom et annet alternativ samlet sett er bedre.

Eksempelvis kan en reise med et annet avstigningssted gi kortere samlet reisetid eller vesentlig bedre gangtilgjengelighet. Da bør appen kunne anbefale dette alternativet og forklare hvorfor det avviker fra brukerens preferanse.

Dette er en sentral del av produktets ambisjon: Å kombinere brukerens egen kunnskap om sine behov med appens selvstendige evne til å oppdage bedre reisemuligheter.

### 8.7 En felles geografisk og relasjonell forståelse

Hjem, arbeidssted, holdeplasser, knutepunkter, linjer, sentrumsområder, handelsområder og andre målpunkt bør etter hvert inngå i en sammenhengende geografisk og relasjonell forståelse.

Verdien ligger ikke bare i å kjenne til de enkelte stedene, men i å forstå relasjonene mellom dem:

- Hvilke holdeplasser gir tilgang til hvilke områder?
- Hvilke knutepunkter gir relevante videreforbindelser?
- Hvilke områder har et variert tilbud innen gangavstand?
- Hvilke avstigningssteder gir best tilgang til brukerens sannsynlige mål?
- Hvordan endres vurderingen med brukerens posisjon, bevegelse og transportmodus?

Dette kan gi beslutningsmotoren en stadig bedre forståelse av brukerens reisemuligheter uten at brukeren må angi en detaljert destinasjon for hver enkelt reise.

### 8.8 Produktmessig ambisjon

Travel Companion skal ikke bare finne en transportforbindelse mellom to punkter. Den skal hjelpe brukeren med å finne en hensiktsmessig måte å komme seg dit vedkommende sannsynligvis ønsker å dra.

Dette innebærer tre sammenhengende beslutninger:

1. Hvilket transportmiddel og hvilken reise er best?
2. Hvilken avgang er best ut fra brukerens situasjon?
3. Hvor er det best å gå av, vurdert ut fra reisens hensikt og brukerens videre muligheter?

Disse beslutningene må ses i sammenheng, men behøver ikke alltid å ha samme optimale løsning.

Produktets ambisjon er å utvikle en beslutningsmotor som både forstår brukerens personlige reisekontekst og oppdager relevante geografiske og transportmessige muligheter på egen hånd.

Travel Companion skal ikke bare hjelpe brukeren med å komme seg i riktig retning. Den skal hjelpe brukeren med å velge en bedre reise, til et bedre avstigningssted og med bedre tilgang til det som venter videre.

## 9. Min anbefalte prioritering

Jeg ville organisert videreutviklingen rundt fire arbeidspakker, i denne rekkefølgen.

### P1

Én beslutningsmotor

Integrer brukerens kontekst med eksisterende reisemuligheter. Gjør rangering og gjennomførbarhet til én konsistent modell.

Målet: Appen skal kunne anbefale hva brukeren bør gjøre herfra.

### P2

Running mode

Lag den mest rendyrkede gjennomføringsopplevelsen. Én anbefaling, én neste handling, minimalt med forstyrrelser.

Målet: Brukeren skal kunne handle uten å måtte tolke en avgangstavle.

### P3

Situasjonsbevisst oppdagelse

Gjør DISCOVER til en intelligent inngang som ikke krever et forhåndsdefinert reisemål.

Målet: Appen skal finne muligheter brukeren ikke nødvendigvis visste eksisterte.

### P4

Comfort og Planning

Utvid med alternative prioriteringer når kjerneopplevelsen fungerer.

Målet: Støtte ulike behov uten å fragmentere produktet.

### Hvordan ville jeg målt om dette faktisk fungerer?

Ikke først og fremst antall funksjoner, skjermvisninger eller API-kall.

Jeg ville etablert noen konkrete måltall:

- Hvor ofte finner appen en bedre reisemulighet enn brukerens første innfall?
- Hvor ofte velger brukeren anbefalingen?
- Hvor ofte er anbefalingen faktisk gjennomførbar?
- Hvor ofte leder appen brukeren til riktig holdeplass og riktig retning?
- Hvor ofte oppdager appen at brukerens situasjon har endret seg?
- Hvor mange handlinger må brukeren gjøre før reisen er i gang?

Den viktigste testen:

Kan en bruker åpne Reisefølge uten å ha bestemt seg for hvor eller hvordan hen skal reise, og likevel få et nyttig og gjennomførbart forslag?

Hvis svaret er ja, begynner dere å ha noe interessant.

## 10. Min endelige produktanbefaling

Jeg ville faktisk gått så langt som å endre hvordan dere beskriver appen internt.

Ikke:

- En kollektivapp.
- En reiseplanlegger.
- En avgangstavle.
- En navigasjonsapp.
- En samling reiseverktøy.

Men:

Reisefølge

Se mulighetene. Finn veien videre.

En personlig, situasjonsbevisst mobilitetsassistent som hjelper deg å finne den beste måten å komme deg videre på – akkurat der du er.

Jeg ville beholdt det opprinnelige smartphone-premisset: Brukeren skal kunne kaste et raskt blikk på skjermen og forstå hva som er mulig, hvor man skal gå og hva man bør gjøre.

Det er et godt produktprinsipp.

Men jeg vil trekke frem én ting som jeg mener er enda viktigere enn alt det andre:

Reisefølge skal ikke primært hjelpe folk med å reise fra A til B. Den skal hjelpe folk med å finne ut hva de kan gjøre fra der de er.

Det er en mye mer interessant produktidentitet.

Og det er også en retning som gjør at eksisterende arbeid med GPS, bevegelsesforståelse, stoppmodell, opsjonsmodell og reisekontekst får en felles hensikt, i stedet for å bli enkeltstående tekniske funksjoner.

Min anbefaling er derfor å ikke starte med en ny stor funksjonsrunde. Start med å definere og implementere den ene beslutningsmotoren som skal gjøre denne produktidentiteten sann. Deretter kan resten av appen organiseres rundt den.

---

## Merknader fra utviklingen (ikke del av strategidokumentet)

Disse er lagt til ved innlegging i repoet, 2026-12-30. De endrer ikke teksten over.

1. **«Beste» og AGENTS.md.** Strategien ber om et begrunnet svar («Hvorfor dette alternativet?»). `AGENTS.md` (godkjent mønster 2026-11-20) sier at alternativer på rader ikke skal ha dom om hva brukeren «trenger» — ikke «beste valg». Forenes slik: en anbefaling er tillatt når motoren faktisk har regnet den ut og begrunnelsen bare bruker det den har regnet (første du rekker, mest margin, tidligst framme), og den sier det. Første avgang skal ikke presenteres som anbefalt uten at motoren har vurdert den.
2. **Kjøretøyposisjon (del 7).** Tillegget i dokumentet gjelder Oslo-området: ingen Ruter-kjøretøy i Enturs posisjons-API, ingen T-bane eller trikk. «Bussen er på vei» kan derfor ikke være alltid på; «posisjonen mangler» er normaltilfellet der dekningen mangler (AGENTS.md: «Hele dekningsområdet», «Si hva du ikke vet»).
3. **Fase-modellen.** Del 3 («La brukerens tilstand styre grensesnittet») overlapper `kontekstFase` og de tre fasene i AGENTS.md. Én modell, ikke to (`docs/produktretning.md`, «Fasen, med ett navn»): tabellen i del 3 er en underinndeling av «underveis», ikke et konkurrerende sett.
4. **Avstigningsvurdering (del 8)** er ikke bygget; «Snarveiene og de andre mulighetene er to produkter» i AGENTS.md avgrenser hvor det hører hjemme (`src/mulighetsoppdagelse.js`, ikke i felles beregning).
5. **Fokus-skjermen:** første trinn mot strategien (ett «Neste du rekker»-kort med begrunnelse, resten som liste) er foreslått, ikke bygd. Se `docs/fokusvisning.md`.
6. **Digital–fysisk reiseforståelse (prinsipp foreslått 2026-12-30, ikke del av strategidokumentet).** Appen skal ikke bare vise hvilke reisemuligheter som finnes, men gjøre dem forståelige og gjenkjennelige i den virkelige verden: brukeren skal etter et blikk kunne legge bort telefonen og kjenne igjen riktig sted, riktig transportmiddel og riktig neste handling. Testen er ikke lenger bare «forstår hun skjermen på ett sekund?», men «kjenner hun igjen det hun møter?». Fire lag (område, stoppested, påstigningspunkt, transportmiddel); appen henter fram det laget situasjonen trenger. Tre typer visuell informasjon: *gjenkjennelse* (linje, skilt, plattform, kjøretøy; raskt tilgjengelig), *orientering* (hvor stoppet er, hvordan man kommer dit) og *kontekst* (hva som finnes rundt; kommer når den hjelper valget). Regler: ingen dekorative bilder; en illustrasjon merkes som illustrasjon; fysisk identifikasjon må være korrekt eller utelatt (feil bilde er verre enn tekst). **Forbehold:** plassering og utseende av plattform, skilt og stoppested finnes ikke i Entur-dataene appen bruker i dag, og kilden er ikke avklart eller validert (på samme måte som kjøretøyposisjon, del 7). Det som kan gjøres uten ny kilde er å samle det appen vet (linje, «mot X», plattform) der brukeren leter; første trinn er «se etter» i Fokus ved stoppet (v1.218.784).
