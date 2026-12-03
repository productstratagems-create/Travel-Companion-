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
- Om bord uten signal: «Om bord etter rutetid», aldri «Du er om bord». `ombord-tvil` gir «trolig». (Ombord-signalet er foreløpig ikke koblet, se `arkitektur.md`: det står alltid «etter rutetid».)
- Ferdig reise er «beregnet» til avstigning er bekreftet.
- Gange antas aldri av bevegelse (se `tilstandsmodell.md`).

## Suksesskriteriet

En eksisterende bruker kan aktivere Reise, åpne den og få hjelp gjennom hele reisen uten å bytte mellom Rute, Auto-reise og Underveis. Det som *ikke* er bygget (og derfor sender deg til Auto-reise) står i `arkitektur.md`: reisesøk med bytte til et vilkårlig mål.
