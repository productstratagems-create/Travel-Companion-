# Reise – produktmodell

**Status: eksperimentell, valgfri.** Standard er AV: ingen eksisterende bruker ser Reise før hen slår den på i Innstillinger («Reise – ny samlet reisevisning», nøkkel `t.reiseIMeny`). Rute, Auto-reise, Underveis og alt annet er uendret og alltid tilgjengelig for sammenligning.

## Idéen

Én sammenhengende reiseopplevelse i stedet for tre funksjoner: fra å finne en reisemulighet, via gangturen til holdeplassen og selve transporten, til ankomst, uten å navigere mellom Rute, Auto-reise og Underveis. Visningen har **én felles struktur** og endrer prioritering, rekkefølge og visuell vekt etter hvilken **situasjon** reisen er i.

Passer visjonen i `AGENTS.md`: relevant (hver situasjon viser *sitt*), vis det du vet, romlig (kart og gange), si hva du ikke vet, og ro.

## Strukturen (de fem komponentene)

1. **Situasjonshode:** hva appen vet om reisen (situasjonsnavn), posisjonsstatus som *følge* («Du er her», «Posisjonen er ca. ±180 m», «Posisjonen er gammel – vi vet ikke om du rekker»), og datagrunnlag («sanntid» / «etter rutetid», bare for en aktiv reise). Statusbrikke «bekreftet / usikker / beregnet» der det er relevant.
2. **Neste handling:** alltid det tydeligste (størst tekst, egen fargetone: grønn = ok, oransje = varsel/haster, stiplet = vet ikke, blå = info) med handlingsknappene rett under.
3. **Kart:** ett gjennomgående kart. Fokus følger situasjonen; prikken flyttes, kartet rammes bare inn når *temaet* endres.
4. **Reiseforløp:** hele reisen kronologisk, aktiv etappe fremhevet («nå»), tidligere dempet, kommende synlige; fremdriftsstripe (journeyStrip) om bord.
5. **Alternativer:** andre avganger, dempet og uten å forstyrre hovedoppgaven.

Rekkefølge og vekt pr. situasjon (`REKKEFØLGE`/`VEKT` i `visningsmodell.js`; «hode» og «neste» står alltid først):

| Situasjon | Rekkefølge etter «neste» | Kart | Forløp | Alternativer |
|---|---|---|---|---|
| DISCOVER | alternativer, kart, forløp (snarveier) | middels | liten | **stor** |
| SELECTED | forløp, kart, alternativer | middels | **stor** | liten |
| APPROACHING | kart, forløp, alternativer | **stor** | middels | liten |
| ONBOARD | forløp, kart, alternativer | middels | **stor** | liten |
| TRANSFER | kart, forløp, alternativer | **stor** | middels | middels |
| ARRIVING | kart, forløp, alternativer | **stor** | middels | liten |
| COMPLETED | alternativer, kart, forløp | liten | liten | **stor** |

## De sju situasjonene

| Situasjon | Neste handling (eksempel) | Det viktigste som vises |
|---|---|---|
| **DISCOVER** | «Buss 300 mot Jernbanetorget om 7 min – Ca. 7 min å gå til Bogerud. Du rekker den – gå nå» | posisjon og kvalitet, nærmeste stopp og avganger, mot sentrum/hjemover som snarveier, søk etter reisemål (direkte avganger), «Velg denne» |
| **SELECTED** | «Buss 300 mot Jernbanetorget 09:05 – ca. 7 min å gå til Bogerud · spor B · ankommer 09:29» | hele ruten og stoppene, første avgang, gangtid, forventet ankomst, andre avganger; «Start reisen» / «Velg en annen». En valgt reise er **ikke** en aktiv reise |
| **APPROACHING** | «Gå til Bogerud» | gangtid, avgangstid, spor, om du rekker den (bare med god posisjon), hele reisen, andre avganger |
| **ONBOARD** | «Neste stopp: Ryen» (eller «Gå av på Helsfyr» uten stoppliste) | stopp igjen, hvor du går av, bytte, «Du er om bord / trolig om bord / Om bord etter rutetid», forløp med fremdrift |
| **TRANSFER** | «Bytt til T-bane 5 mot Vestli» | avgangstid, spor, gange mellom stoppene, overgangstid («Knapp overgang» advarer), alternativer-seksjon |
| **ARRIVING** | «Gå av på Jernbanetorget» | stopp igjen, minutter igjen, gjenstående gange, ankomsttid |
| **COMPLETED** | «Du er framme · 08:51» | «beregnet etter rutetid, ikke bekreftet» eller «Avstigning bekreftet», «Start en ny reise», reisemuligheter herfra |
| (UNKNOWN) | «Reisen er i gang, men vi vet ikke hvor du er i den» | aktiv reise uten tider: ingen falsk fase |

## Hva visningen sier at den ikke vet

- Grå/utløpt/avslått/manglende posisjon: aldri «rekker / rekker ikke» («Vi vet ikke hvor du er – sjekk gangtiden selv»), grå prikk på kartet.
- Om bord uten signal: «Om bord etter rutetid», aldri «Du er om bord». `ombord-tvil` gir «trolig». (Rettet v1.218.456: ombord-signalet ER koblet siden v1.218.361–362; «etter rutetid» står når signalet mangler.)
- Ferdig reise er «beregnet» til avstigning er bekreftet.
- Gange antas aldri av bevegelse (se `tilstandsmodell.md`).

## Suksesskriteriet

En eksisterende bruker kan aktivere Reise, åpne den og få hjelp gjennom hele reisen uten å bytte mellom Rute, Auto-reise og Underveis. Det som *ikke* er bygget (og derfor sender deg til Auto-reise) står i `arkitektur.md`: reisesøk med bytte til et vilkårlig mål.

## Steg 1: relevans fra Auto-tavle og Auto-reise (utvalget i DISCOVER)

Rapportert etter første leveranse: Reise manglet det som gjør Auto-tavle og Auto-reise relevante. DISCOVER har nå samme utvalg og hurtigvalg, med samme regler, og valgene deles med Auto-tavle.

- **Retningsknapper** (alle · mot sentrum · hjemover · andre retninger) med **linjene** bak hver knapp (høyst fire, resten «+N»; tallene er linjer, ikke antall avganger). Knappene står bare når valget betyr noe: noe går mot sentrum og noe annet gjør det ikke, eller du har sagt hva hjemover er. En knapp uten linjer herfra står ikke («alle» og «hjemover» alltid). Valgt retning lagres i Auto-tavlas nøkkel (`t.autoTavleRetning`) **bare når du trykker**; lesing skriver ingenting, og et områdevalg fra Auto-tavle leses som «alle» uten å overskrives. «Hjemover» uten hjemover-stopp lagres ikke (som i Tavla); lista forklarer i stedet at stopp settes i Innstillinger.
- **Kartets filter gjelder lista og sier det** («skjult i kartets filter: Buss, linje 74», eller «alt herfra er skjult i kartets filter»), så avganger ikke forsvinner i stillhet.
- **«Dit du pleier nå»** (eller «Steder du har valgt før» når ingenting er en vane): målkort fra vanene dine med mål, «framme hh:mm» og reisetid (fra turens egne kall, ikke reisesøk), grunn («ofte valgt herfra» / «du pleier hit torsdager rundt nå»), linjemerke, spor, «gå om n min / gå nå» og «+N andre veier». Høyst så mange kort som Auto-reise viser (`DEST_BLOCK`, 2). Trykk på et kort velger avgangen (→ SELECTED). Uten vaner står ingen tom boks.
- **Sortering** «T-bane først ⇅» (type først, så tid; delt `t.autoSort`), bare når den betyr noe.
- **Radene** har spor, «framme hh:mm» der målet er et sted du vanligvis reiser til, og «gå nå / gå om n min» (aldri uten god posisjon). Overskriften er «Andre reisealternativer» når kort står over, ellers «Reisealternativer».
- **Ro for gangtiden:** gangtiden (som kommer fra posisjonen) oppdateres først ved ≥ 2 min forskjell eller ≥ 40 m flytting, så GPS-støy ikke får «gå om 4 / 5 min» til å hoppe og lista til å bygges på nytt.

Ikke med (eget steg 2): «raskest hjem» og «beste holdeplass?» (reisesøk med bytte), «hvor langt» (rekkevidde), områdeknapper, ett bytte unna og klokkeslett-hurtigvalg (bevisst avskrudd i Auto).

## Løfte det som hjelper deg å velge avgang og gå (spor, tid, kart bak «Vis kart»)

Rapportert etter bruk: «Savner fra hvilket spor banen skal gå. Kartet har veldig lav nytte i dette viewet.» Resultat:

- **Fakta-rad i neste handling:** `SPOR 1 · GÅR 17:47 · GÅ OM 2 MIN` (eller `GÅ NÅ`) som egne, store felt i DISCOVER, SELECTED, APPROACHING og TRANSFER (neste etappes spor). Sporet utelates når det er ukjent (aldri «spor ?»), og «gå om» utelates uten god posisjon og kjent gangtid (aldri gjettet). Setningen under er kortere og gjentar ikke det som står i raden.
- **Sporet er et eget merke på hver avgangsrad** (`SPOR 1`), ikke tekst midt i en linje.
- **Kartet skjules bak «Vis kart»** i Finn en reise, Reise valgt og Reisen er ferdig; ingen kartflate (og ingen fliser) lages før du trykker. Valget nullstilles når situasjonen skifter. I På vei, Bytte og Nærmer seg er kartet synlig som før (gangruta er tema).
- **Én hodebrikke i Finn en reise** når posisjonen er god («Du er ved Mortensrud · ca. 6 min å gå»); «Du er her» vises bare når posisjonen er unøyaktig, gammel eller leter.

Vurdert og ikke gjort (ikke valgt): å skjule «Snarveier» (dobbelt opp med retningsknappene), søkefeltet bak et ikon og hjemover-knappen uten hjemover-stopp.

## Karusell i toppkortet (velg blant de beste avgangene)

Spørsmål fra bruk: bør toppkortet kunne sveipes mot venstre som en karusell? **Ja:** i Finn en reise er toppkortet nå en sveipbar karusell med beste avgang først og så de neste du rekker (én pr. linje og retning, høyst fem; uten god posisjon de tidligste, uten «gå om»/«rekker»). Hvert kort har samme fakta-rad (SPOR · GÅR · GÅ OM) og sin egen «Velg denne». Færre enn to kandidater gir det vanlige enkeltkortet; vanekortene og lista står som før.

- **Ett kort av gangen** (scroll-snap). For dem som ikke sveiper: pil-knapper (44 px, deaktivert i endene), tastaturpiler på sporet og en teller «2 av 4» (`aria-live`); `role="group"` / `aria-roledescription="karusell"`.
- **Valget står fast:** valgt kort huskes på radens id og rulles direkte til igjen når kortene bygges på nytt (nytt minutt, oppfriskning); posisjonsstøy bygger ikke karusellen på nytt, og sveip bygger ikke lista under på nytt. Forsvinner karusellen (færre enn to avganger), glemmes valget og den starter på kort 1 neste gang.
- **Ikke med:** karusell for vanekortene, i andre situasjoner, og automatisk bytte av kort. Tallet fem er et første anslag.
