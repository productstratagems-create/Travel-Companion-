# Moderatormanus og oppsett — C1 stoppunkt 3 (FROSSET v1.0)

**Frosset etter produkteiers beslutning «gå videre uten» pilotnotat.** Ingen pilotnotat er mottatt; ingen formuleringer er endret på grunnlag av en pilot. Manuset er derfor *uprøvd i praksis*: oppgavenes forståelighet, tidsrammen og URL-ene på telefon er ikke bekreftet av en pilot. Endringer under hovedrunden er **ikke tillatt**; avvik noteres i observasjonsarket («Avvik fra manus») og rapporteres.

Varighet 35–45 min. Én deltaker om gangen. Tenke-høyt. Prototypen endres **ikke** mellom deltakere (heller ikke etter piloten uten at endringen er logget i pilotnotatet).

## 0. Oppsett-sjekkliste (før hver sesjon)
- [ ] Testenhet: telefon, stående, 375–414 px bredde, lys modus, varsler av, lysstyrke høy.
- [ ] Prototypen servert fra lokal enhet (beslutning: lokal statisk server, ingen publisering). Eksempel fra repo-roten: `python3 -m http.server 8765` og siden `prototype/pakker/index.html`.
- [ ] Alle URL-ene i §3 åpner uten feil, og det står «Avspilling av innspilt søk – ikke live» øverst.
- [ ] Samtykke signert/gitt muntlig (se `samtykke.md`). Deltakerkode (P1, P2 …) — **ingen navn i notater**.
- [ ] **Ingen opptak** (beslutning: bare notater). Slå av skjermopptak/lydopptak på enheten.
- [ ] Kodeskjema (`kodeskjema.md`) åpent; ett ark pr. deltaker.
- [ ] Klokke/stoppeklokke klar (tid brukes bare for oppgave 3 og H6 i oppgave 1).

## 1. Regler for moderator
1. Les oppgavene **ordrett**. Ikke parafraser.
2. **Ingen ledende spørsmål.** Forbudt: «Er det tydelig at …?», «Forstår du at …?», «Ser du at det er usikkert?»
3. Ikke forklar prototypen, ikke bekreft riktige svar, ikke korriger feil underveis. Nøytrale oppfølgere er tillatt: «Hva tenker du nå?», «Hva betyr det for deg?», «Hva mener du med …?» (bruk *hennes* ord), «Fortell mer.»
4. Stillhet er greit. Vent 5 sekunder før du spør.
5. Gir du hjelp (peker, forklarer, gjentar med nye ord): kryss av «hjelp gitt» i skjemaet. Utfallet teller da ikke som «uten hjelp».
6. Ikke si om noe er «riktig» eller «bra». Takk: «Takk, det er nyttig.»
7. Hvis deltakeren spør «er dette ekte?»: «Det er et innspilt og konstruert eksempel. Jeg forklarer mer til slutt.»
8. Notér sitat **før** tolkning. Merk deg hvis du selv stilte et ledende spørsmål.

## 2. Innledning (les ordrett, ca. 2 min)
> «Takk for at du vil hjelpe. Vi tester en skisse av en visning, ikke deg. Det finnes ingen feil svar. Si gjerne høyt hva du ser og hva du tenker, også når du er usikker. Du kan når som helst stoppe eller hoppe over noe. Det du ser er et innspilt og konstruert eksempel, ikke et ekte søk akkurat nå. Jeg kommer til å si lite underveis, fordi jeg vil høre hva *du* tenker. Passer det at vi begynner?»

## 3. Oppgaver (les ordrett) og URL-er
Alle URL-er har formen `prototype/pakker/index.html?scenario=…&hastighet=steg&tema=lys&steg=N` (relativt til serverroten). `steg=N` viser tilstanden etter hendelse N. Moderator åpner siden; deltaker holder telefonen og kan rulle og trykke fritt.

### Oppgave 1 — Søket pågår (H6, H4b) ca. 5 min
- **Oppsett:** `?scenario=S1&hastighet=steg&tema=lys&steg=1`. Moderator viser så (ved å åpne ny URL) `steg=5`, deretter `steg=10`. La deltakeren se hver skjerm ca. 20 sekunder før neste. Merk tiden fra siden åpnes til deltakeren sier noe om hva som er funnet (H6).
- **Si:** «Appen leter etter dagsturer fra Ranheim. Se på det som kommer. Fortell hva du ser og hva du venter deg.»
- **Observer:** Forstår hun at søket pågår? Forventer hun at det er ferdig? Hva sier hun om «så langt»? Hva sier hun når første pakke «ikke er vurdert ferdig»?
- **Ikke si:** «Søket er ikke ferdig.»

### Oppgave 2 — Hva inneholder en pakke (H1, H5) ca. 5 min
- **Oppsett:** `?scenario=S1&hastighet=steg&tema=lys&steg=49`
- **Si:** «Nå er søket ferdig. Velg en pakke du ville vurdert. Fortell hva du ville gjort på denne turen, i rekkefølge.»
- **Observer:** riktig innhold og rekkefølge? Begrunnelse for valget (fakta/utseende)? Etterlyser hun noe?

### Oppgave 3 — Gjennomføringen (H2) ca. 3 min
- **Oppsett:** samme side, deltakerens valgte pakke.
- **Si:** «Når må du være på stoppet, og når er du hjemme igjen?»
- **Observer:** finner hun svaret uten hjelp? Tid til svar (stoppeklokke). Åpner hun «Se hele dagen» selv?

### Oppgave 4 — Bare usikre pakker (H3, H3b) ca. 6 min
- **Oppsett:** `?scenario=S4&hastighet=steg&tema=lys&steg=1`
- **Si:** «Her er det ingen pakke som er bekreftet. Hva tenker du om det, og hva ville du gjort?»
- **Ved behov, nøytralt og først etter hennes første svar:** «Velg en pakke og fortell hva du vet og ikke vet om den.»
- **Observer:** skiller hun *usikkert* (ukjent åpningstid), *mangler opplysninger* (ingen lunsjsteder), *ikke beregnet*? Tolker hun «usikker» som «umulig»? Hva ville hun gjort (sjekke åpningstid, velge annen pakke, gi opp)?

### Oppgave 5 — Søket stoppet (H4, H4b) ca. 5 min
- **Oppsett:** `?scenario=S7&hastighet=steg&tema=lys&steg=99`
- **Si:** «Søket er avsluttet. Hva vet du nå om mulighetene fra Ranheim?»
- **Observer:** svarer hun at ikke alt er undersøkt? Leser hun «Ingen er bekreftet gjennomførbar» som «finnes ikke»? Nevner hun at søket «stoppet»? Leser hun noen tall som en prosent?

### Oppgave 6 — Ingen funnet (H4) ca. 5 min
- **Oppsett A:** `?scenario=S10&hastighet=steg&tema=lys&steg=99` (konstruert, uttømt)
- **Oppsett B:** `?scenario=S11&hastighet=steg&tema=lys&steg=99` (konstruert, ufullstendig)
- **Si (A):** «Appen fant ingen gjennomførbare pakker. Hva betyr det?» **Si (B):** «Her også. Hva er forskjellen, hvis du ser noen?»
- **Observer:** «ingen funnet» → «finnes ikke»? Skiller hun uttømt fra ufullstendig? Rekkefølge A/B kan byttes mellom deltakere (noteres).

### Oppgave 7 — Det viktigste på 30 sekunder (H7, H5) ca. 3 min
- **Oppsett:** `?scenario=S1&hastighet=steg&tema=lys&steg=49` (ny last)
- **Si:** «Hvis du bare hadde 30 sekunder til å finne det viktigste her, hva ville du sett på?»
- **Observer:** hvor ser hun først? Hvor ruller hun? Hvor gir hun opp? Etterlyser hun noe?

### Oppgave 8 — Åpent (alle) ca. 3 min
- **Si:** «Er det noe du savnet, eller noe du ikke forsto?»

## 4. Etterintervju (5 min, les ordrett)
1. «Hva var mest forvirrende?»
2. «Hva ga deg mest ro?»
3. «Hva ville du gjort videre hvis dette var din egen tur?»

## 5. Debrief (les, etter at alle oppgaver er ferdige)
> «Takk. Jeg skal forklare hva du så: søkene i oppgave 1–5 og 7 var innspilte søk (S1, S4, S7). Oppgave 6 var konstruerte eksempler. Ingenting var ekte søk akkurat nå. Det du sa hjelper oss å vurdere om teksten er forståelig. Har du spørsmål?»

## 6. Etter sesjonen
- Ferdigstill kodeskjemaet samme dag. Sitat først, utfall etterpå.
- Flagg egne ledende spørsmål.
- Notater slettes 30 dager etter at rapporten er ferdig (beslutning). Moderator er produkteier: vær ekstra nøye med reglene i §1 (ikke forklare, ikke bekrefte, ikke korrigere).

## 7. Tilleggsmodul — skjermleser (IKKE med i første runde, beslutning: nei)
To deltakere som bruker VoiceOver/TalkBack. Samme oppgave 1, 4 og 5. Observer: hva leses opp og når, forstår de statusmeldingen («Søket stoppet etter … sekunder. … pakker vurdert: …»)? Egen rekruttering; ikke del av hovedrunden.
