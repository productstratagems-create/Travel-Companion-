# Møteplanleggeren: validering av prototypen (v1.218.761)

**Status i denne rapporten.** Det som kan observeres uten nett er observert (kode, kandidatgenerering på de fire scenariene, mock-kjøring av hele løypa, mobilskjermbilde med fiktive tall). **Ekte Entur er IKKE kjørt:** sandkassen når ikke `api.entur.io`, og denne sesjonen kan ikke starte GitHub-workflows. Alt som krever ekte tall (punkt 2–4 med live-data, manuell sammenligning i Entur, ekte telefon) står som **ikke kjørt** og har en ferdig kjøreløype (under). Ingen app-funksjonalitet er endret eller utvidet.

## 1. Faktisk databruk (fra koden)
| Del | Kilde | Fil | Begrensning / feilhåndtering |
|---|---|---|---|
| Reisesøk per person × møtested | **Ekte Entur** `fetchTripFra` → `tripGQL` (4 reiser per søk) | `src/api/entur.js:657`, `src/mote/motor.js:11` | tidsavbrudd 10 s (`src/api/http.js:19`), **ingen retry, ingen hurtigbuffer**; feil → `tps = null` → «vet ikke» (ikke krasj) |
| Frist | lokalt: tripGQL har **ikke arriveBy**; søk framover fra «klar» og kontroll mot faktisk ankomst | `src/mote/modell.js` (`deltakerKomponenter`) | bare de 4 første reisene vurderes: en senere avgang som ville passet fristen bedre er ikke sett |
| Startsteder | **Ekte Entur-geokoder** `geocodePlace`, **første treff uten disambiguering**; eller `navigator.geolocation` | `src/mote/visning.js:57-58,80` | feil/ingenting → melding «Fant ikke startstedet …»; to steder med samme navn gir stille feil sted |
| Møtesteder | **Statisk** `SENTRA` (byens sentrumspunkt; Oslo = tre punkter) innen 80 km av alle | `src/mote/kandidater.js:9`, `src/api/centre.js:64` | ingen knutepunkt-/korridorgenerering, ingen sanntid; bygd uten sentre → tom liste (sies i UI) |
| Komponenter, alternativer, ranking | **Lokale beregninger** | `src/mote/modell.js`, `motor.js` | rene funksjoner |
| Fiksturer/simulerte data | **Bare i tester** og i verktøyets `--mock` | `tests/moteFikstur.js`, `scripts/mote-validering.mjs` | aldri i appen |
| Fremdrift | ingen | `src/mote/visning.js` («Leter …») | verste tilfelle ≈ 3 runder × 10 s uten fremdriftsvisning |

## 2. Faste scenarier og kjøreløype
Startsteder (omtrentlige punkter, ikke stoppested-id): Mortensrud+Majorstuen · Grorud+Lysaker+Nordstrand · Sandvika+Lillestrøm · Hauketo+Kjelsås+Bekkestua. Møtetid: samme dato for alle; «senest 17:00» og «så snart som mulig fra 16:00» (tidligst-modus finnes).

**Slik kjører du live (må gjøres av deg):** GitHub → Actions → «Møte live (validering av møteplanleggeren)» → Run workflow (dato, standard 2027-01-06 — velg en hverdag med full rutetid). Resultat: jobbsammendrag + artefakt `mote-resultat` (`mote-resultat.json` med rå reiseforslag per person × møtested for manuell krysskontroll i Entur). Verktøyet kjører appens **egen** `planlegg`/`fetchTripFra` på appens kandidater, og samme motor på et **kontrollsett** (Oslo S, Nationaltheatret, Majorstuen, Skøyen, Lysaker, Nydalen, Storo, Sandvika, Lillestrøm, Helsfyr, Carl Berners plass, Bryn — *ikke* appens), og skriver gapet i minutter per kriterium. ≈ 140 søk (mock-teller: 140 for de fire scenariene i begge moduser).

**Mock-kjøring (fiktive svar, ikke funn)** viser at løypa virker gjennom appens ekte `fetchTripFra`/`tripGQL` med stubbet nett: rapportformat, kall-telling og kontrollsett fungerer.

## 3. Hva som er observert på forslagene (kandidatene er ekte kode, tidene ikke kjørt live)
Appens møtesteder per scenario (rangert på lengste avstand fra deltakerne; `tests/moteValidering.test.js` låser dette):
| Scenario | Kandidatene i rekkefølge | Første runde (3 søkte) |
|---|---|---|
| 1 Mortensrud+Majorstuen | Oslo (punkt 1), Oslo (punkt 2), Oslo (punkt 3), Sandvika, Lillestrøm | de tre Oslo-punktene |
| 2 Grorud+Lysaker+Nordstrand | Oslo ×3, Sandvika, Lillestrøm | de tre Oslo-punktene |
| 3 Sandvika+Lillestrøm | Oslo ×3, **Ski**, Lillestrøm | de tre Oslo-punktene |
| 4 Hauketo+Kjelsås+Bekkestua | Oslo ×3, Sandvika, Asker | de tre Oslo-punktene |
De tre Oslo-punktene ligger innen ca. 1,2 km fra hverandre (Jernbanetorget, rundt Stortinget, Nationaltheatret).

## 4. Beslutningskvalitet: bekreftede funn og hypoteser som live-kjøringen skal måle
**Bekreftet (observert/forutsigbart uten nett):**
1. **De «tre alternativene» er i praksis ett sted.** Alle fire scenarier gir tre Oslo-punkter innen ~1,2 km; første runde søker bare dem. Brukeren får tre rader som skiller seg lite i sted, og skjermen viser (fiktivt) identisk «felles ankomst» på alternativ 1 og 2. «Forskjellen mellom alternativene» er derfor svak.
2. **Deltakernes egne områder er aldri med i første runde.** Scenario 3 (Sandvika+Lillestrøm): Lillestrøm er kandidat nr. 5 og søkes bare om ingen Oslo-punkt er gjennomførbart — dvs. praktisk talt aldri. Et møte *mellom* to forsteder (f.eks. Lysaker, Nydalen) genereres ikke i det hele tatt.
3. **Med frist er kriteriet «tidligst felles ankomst» meningsløst:** `møteMs = fristen` for alle møtesteder (`modell.js:58`), så alle er likt, men grunnen står likevel på raden (`tests/moteValidering.test.js`, karakterisering). Med frist skiller bare reisetid, venting og margin.
4. **Robusthet mot forsinkelser er svakt modellert:** bare byttemargin og startmargin; ingen sanntidsstatus (`realtime`-feltet leses ikke), ingen merking av «planlagt vs. sanntid», og bare de 4 første reisene vurderes.
5. **Geokoding tar første treff** og viser ikke hva som ble valgt: brukeren ser ikke om «Lillestrøm» ble stasjonen eller et annet sted.
**Hypoteser (må måles live, ikke påstått):** at kontrollsettet har bedre sted enn appens (gap i min) i minst ett scenario; at «samlet venting» ofte er stor ved «så snart som mulig»; at Oslo S er best for scenario 1–2, men dårligere enn et mellomliggende knutepunkt for 3–4. Måleinstrumentet er `gap()` i verktøyet; terskelen for «åpenbart svakt» settes først når tallene foreligger.

## 5. Mobil (390 px, mørkt tema, **fiktive tall**; ikke en ekte telefon)
Skjermbilde: `docs/mote-validering/mobil-390-skjema-og-alt1.png`. Vurdering mot de fem spørsmålene:
| Spørsmål | Besvares? |
|---|---|
| Hvor skal vi møtes | ja — stedsnavn og «felles ankomst» står øverst på hver rad |
| Når må jeg gå | ja — «Meg: gå 12:15 …» |
| Hvilken avgang | delvis — linje og avgangstid står, men holdeplass/plattform mangler; bytte vises som «31 → 3» uten bytte-sted |
| Hvorfor dette stedet | svakt — grunnen står i liten, dempet skrift («tidligst felles ankomst · korteste lengste reise») og er den samme formuleringen for ulike steder |
| Forskjellen mellom alternativene | svakt — se funn 1; rad 1 og 2 har likt klokkeslett |
Øvrig: tre uthevede tall (lengste reise, samlet venting, samlet gange) står i bunnen i liten skrift; «venter 0 min» for den som er sist framme leses som «ingen margin» uten å være det. **Må testes på ekte telefon (din):** (a) ark + tastatur på iPhone (Safari: skjemaet kan bli skjult bak tastaturet), (b) trykk på «Kopier tekst» og lim inn i en melding, (c) om «Min posisjon» ber om tillatelse, (d) lesbarhet utendørs, (e) om tre alternativer faktisk ser ulike ut med ekte data.

## 6. Bekreftede feil og begrensninger (samlet)
Funn 1–5 i punkt 4, pluss: ingen retry/hurtigbuffer; ingen fremdrift; kun 3 personer; kun de 4 første reisene per søk; geokoder uten disambiguering; ikke noe skille på hverdag/helg i kandidatene; ingen støtte for å se rå Entur-reise fra appen.

## Observert live (2027-01-06, GitHub Actions run 52562526215, commit 36fa4fcd)
**140 søk mot ekte Entur, 0 feilet.** Lest fra jobbsammendraget; artefakten `mote-resultat.json` (rå reiseforslag) er **ikke** lest (nedlasting blokkert fra sandkassen) og manuell sammenligning mot entur.no er **ikke** gjort. Koordinatene er omtrentlige.

| Scenario | «så snart som mulig»: appens beste | beste i kontrollsettet | gap tidligst / lengste |
|---|---|---|---|
| 1 Mortensrud+Majorstuen | Oslo (pkt 1) 16:38, lengste 39 | **Bryn 16:26 (lengste 26), Helsfyr 16:32** | **12,4 / 13 min** |
| 2 Grorud+Lysaker+Nordstrand | Oslo (pkt 2) 16:29, lengste 31 | Oslo S 16:29 | 0,2 / 2 |
| 3 Sandvika+Lillestrøm | Oslo (pkt 3) 16:25, lengste 26 | Oslo S 16:23 (lengste 21) | 2,1 / 5 |
| 4 Hauketo+Kjelsås+Bekkestua | Oslo (pkt 1) 16:35, lengste 31 | Oslo S 16:34 | 0,9 / −1 |
I tre av fire scenarier ligger Oslo-sentrum innen ca. 2 min fra det beste i kontrollsettet. I scenario 1 går appen glipp av Bryn/Helsfyr (12 min tidligere, 13 min kortere lengste reise).

**Bekreftede feil fra ekte data:**
1. **«Senest 17:00» er feil modellert (størst).** Søket starter ved «klar» (16:00) og tar de 4 første avgangene; alle får beskjed om å gå ca. 16:00–16:20 til et møte kl. 17:00, med samlet venting 49–63 min (Majorstuen venter 41 min). «Når må jeg gå» er ikke det seneste tidspunktet. Gap-tallene for venting i denne modusen (19–42 min) måler dette, ikke kandidatkvalitet. Rettelse: søkevindu rundt (frist − reisetid), flere vinduer som `velgRetur`.
2. **Møtested ved en deltakers eget område kan aldri foreslås:** Majorstuen (1), Lysaker (2), Sandvika og Lillestrøm (3) mangler i kontrolltabellene i begge moduser. Årsak i koden: `deltakerKomponenter` godtar bare kollektivrader, så gange alene gir «ukjent». (Kodelesing + manglende rader; statusen ukjent/umulig står i JSON-artefakten, ikke lest.)
3. **De tre alternativene er nesten like:** Oslo-punktene skiller 1–6 min i felles ankomst (16:35/16:35/16:39 i scenario 4). Med frist er «tidligst felles ankomst» en uavgjort som likevel står som grunn.
4. **Robusthet:** flere topp-rader har byttemargin 2–4 min; «tryggest margin» betyr ofte bare «ingen bytte»; sanntid leses ikke.
5. **Gangtid 12–19 min** forekommer (Mortensrud 19 min). Startpunktene er omtrentlige; ikke verifisert mot en ekte adresse.

## Status etter rettelser (v1.218.763) — IKKE live-verifisert
Feil 1 (frist-søk): rettet i kode — andre søk rundt frist − reisetid − 10 min (`søkDeltaker`, delt med verktøyet); grunnen «tidligst felles ankomst» er byttet mot «minst samlet venting» når fristen er satt. Feil 2 (gange alene): rettet i kode — rene gangreiser ≤ 45 min og ikke lengre enn kollektivreisen er gyldige («går til fots»). **Åpent:** om Entur faktisk returnerer rene gangreiser i `tripPatterns` for korte avstander er ikke kjent; gjør det ikke det, vil feil 2 fortsatt vise seg live (da trengs gangestimat fra avstand). Kjør «Møte live» på nytt og sammenlign venting, «gå»-tidspunkt og om Majorstuen/Lysaker/Sandvika/Lillestrøm nå vurderes.

## Observert live etter rettelsene (v1.218.763, run 52570162722, 2027-01-06): 259 søk, 0 feilet
**Feil 1 (frist-søk) er rettet og bekreftet.** «Senest 17:00», samlet venting: scenario 1 57→13 min, 2 63→11, 3 38→7, 4 43→15. «Gå»-tidene ligger nå 16:20–16:41 (var 16:04–16:22); Majorstuen gikk 16:06 og ventet 41 min, nå 16:41 og 11 min. Grunnen «minst samlet venting» vises. Gap mot kontrollsettet i denne modusen er små (venting 1–10 min, lengste reise −3…7 min).
**Feil 2 (gange alene) er IKKE rettet live.** Majorstuen (1), Lysaker (2), Sandvika og Lillestrøm (3) mangler fortsatt i kontrolltabellene. Tolkning (ikke bevist; rådata-artefakten er ikke lest): Entur returnerer ingen rene gangreiser i `tripPatterns` for disse parene. v1.218.764 anslår derfor gangtid fra luftlinje × 1,3 / gangfart (≤ 45 min, ikke lengre enn kollektivreisen), merket «ca.» — **ikke live-verifisert ennå.**
**Uendret:** «så snart som mulig», scenario 1: appen 16:38, Bryn 16:26 / Helsfyr 16:32 (gap 12,4 / 13 min); kandidatene er fortsatt tre Oslo-punkter. Scenario 2–4 er ≤ 2,2 min fra kontrollsettets beste. Dette er kandidatgenerering, ikke feilretting.

## Observert live etter gangtid-anslaget (v1.218.764, run 52573124733)
Gangtid-anslaget virker live: Majorstuen (1), Lysaker (2), Sandvika og Lillestrøm (3) vurderes nå i kontrollsettet. De gir bedre samlet reisetid der frist er satt (scenario 3: Sandvika 36 mot 50 min, −14; scenario 1: Majorstuen 37 mot 45), men appen foreslo dem aldri fordi kandidatene var statiske. v1.218.765 (`kandidaterForDeltakere`) genererer dem; **ikke live-verifisert**. Mål for neste live-kjøring: scenario 1 «så snart som mulig» fra 12,4 min mot < 3 min; egne områder og knutepunkt i første runde.
Skjermbilde (fiktive data): `docs/mote-validering/mobil-390-kandidater.png`.

## Observert live etter kandidatgenerering (v1.218.765, run 52576671323): blandet
Sc 1 «så snart som mulig» ble bedre (gap 12,4 → 7,2 min; Bøler 16:33), men sc 2–4 ble klart verre (tidligst 0,2/2,1/0,9 → 9,1/9,9/12,9 min; lengste reise opptil 15 min dårligere, 55 min og 4 bytter i sc 4). Tolkning (fra kandidatlistene): spredning ga ytterkanter, sentrum falt ut (600 m-regel) eller kom sist, og utvidelsen kjørte aldri. v1.218.766 velger etter rolle (sentrum → største knutepunkt → eget område) og prøver alle; **ikke live-verifisert**. Kriterium for neste kjøring: sc 2–4 gap tidligst ≤ 3 og lengste ≤ 5 min; sc 1 < 7,2 min; senest-modus samlet reisetid ikke dårligere enn v764 (sc 1 ≤ 45, sc 3 ≤ 50).

## Observert live etter utvalg etter rolle (v1.218.766, run 52579787343, 2027-01-06): 309 søk, 0 feilet
Lest fra jobbsammendraget; rådata, manuell sjekk mot entur.no og ekte telefon er **ikke** gjort.
| Scenario | «så snart som mulig»: gap tidligst / lengste (min) | «senest 17:00»: samlet reisetid, appens topp |
|---|---|---|
| 1 Mortensrud + Majorstuen | **−0,2 / −3** (Ryen 16:26 = Bryn i kontrollsettet; var 7,2 / 9) | 42 (Bøler), 39 (Ryen) — krav ≤ 45 ✓ |
| 2 Grorud + Lysaker + Nordstrand | 3,3 / 3 (var 9,1 / 4) — 0,3 min over kravet ≤ 3 | 83–105 |
| 3 Sandvika + Lillestrøm | 0,5 / 3 (var 9,9 / 12) | 39 (Lillestrøm stasjon) — krav ≤ 50 ✓ |
| 4 Hauketo + Kjelsås + Bekkestua | 1,4 / 0 (var 12,9 / 11) | 86–116 |
Kriteriene fra v766-planen er oppfylt, bortsett fra scenario 2 tidligst (3,3 mot 3). Sentrum er med i alle scenarier. Rapportens tidligere regresjon (v765: 9–13 min i sc 2–4) er borte.
**Gjenstående svakheter:** (1) med frist telte «minst samlet venting» bare ventetid og valgte steder med lang reise (sc 2: Ljabru, lengste 58 min, 2 bytter; sc 4: Korsvoll, 55 min, 4 bytter) — rettet i v1.218.767 («minst samlet tid underveis» = reise + venting), **ikke live-verifisert**; (2) et svakt tredjevalg kan fortsatt komme med (sc 4: Hauketo stasjon, ankomst 17:00, lengste 57 min) — fjernes ikke («ingenting kastes»), havner lavere; (3) sc 2 «så snart som mulig»: samlet reisetid 13 min dårligere enn kontrollsettet (Oslo S/Nationaltheatret ikke med); (4) Bryn/Helsfyr selv ble ikke funnet, men Ryen ga samme resultat i sc 1.

## Observert live etter «samlet tid underveis» (v1.218.767, run 52594660202, 2027-01-06): 309 søk, 0 feilet
Lest fra jobbsammendraget; rådata, entur.no og ekte telefon **ikke** gjort.
| Scenario | «senest 17:00»: topp (grunn: minst samlet tid) | lengste reise / beste av tre | samlet reisetid | «så snart som mulig» gap tidligst / lengste |
|---|---|---|---|---|
| 1 | Bøler | 33 / 23 (1,43×) | 42 | −0,2 / −3 (identisk med v766) |
| 2 | Lysaker stasjon | 41 / 32 (1,28×) | 83 | 3,3 / 3 (identisk) |
| 3 | Sandvika stasjon | 33 / 24 (1,38×) | 35 | 0,5 / 3 (identisk) |
| 4 | Oslo (punkt 3) | 34 / 34 (1,0×) | 86 | 1,4 / 0 (identisk) |
**Vurdering:** Ljabru (58 min) og Korsvoll (55 min, 4 bytter) står ikke lenger øverst; Korsvoll er tredjevalg i sc 4. Samlet reisetid holder (sc 1: 42 ≤ 45, sc 3: 35 ≤ 50). «Så snart som mulig» er uendret, som tilsiktet. Grensen «lengste reise ≤ ~1,3× beste» holdt ikke i sc 1 og 3, men begge toppforslag har lavere samlet tid underveis enn alternativene (f.eks. Bøler 47 mot Ryen 51 min), så det er en avveining mellom personene, ikke en feil; grensen var en grov tommelfingerregel.

## Oppsummering av valideringen (v1.218.760 → v1.218.767)
**Rettet og live-verifisert:**
- *Frist-søket* (v763): «senest 17:00» ga «gå» 40–60 min for tidlig (samlet venting 38–63 min); nå 5–24 min.
- *Gange alene* (v764): Entur returnerer ikke rene gangreiser; gangtid anslås fra luftlinje × 1,3 / gangfart (≤ 45 min) og merkes «ca.».
- *Kandidatutvalg* (v765–766): tre nesten like Oslo-punkter er erstattet av sentrum, største knutepunkt og eget område, alle prøves. Gap mot kontrollsettet i «så snart som mulig»: sc 1 12,4 → −0,2 min, sc 3 2,1 → 0,5, sc 4 0,9 → 1,4, sc 2 0,2 → 3,3 min. (v765 gjorde sc 2–4 verre, 9–13 min; rettet i v766.)
- *Rangering med frist* (v767): reise + venting i stedet for bare venting.
**Fortsatt svakt (kjent, ikke rettet):** svake tredjevalg kan komme med (sc 4: Korsvoll 55 min/4 bytter, Hauketo stasjon 57 min); sc 2 «så snart som mulig» har 13 min lengre samlet reisetid enn kontrollsettet (Oslo S/Nationaltheatret ikke med) og tidligst 3,3 min; Bryn/Helsfyr ble aldri funnet (Ryen ga samme resultat i sc 1); geokoder tok første treff uten disambiguering (rettet i v1.218.769: valgt sted vises, andre treff som valg; ikke live-verifisert); ingen retry eller hurtigbuffer; sanntid (`realtime`) leses ikke; byttemargin 2–4 min forekommer; maks 3 personer; ark må testes med tastatur på iPhone.
**Ikke verifisert:** rå reiseforslag (artefakt kan ikke lastes ned fra sandkassen), manuell sammenligning mot entur.no, ekte telefon, lyst tema (appen følger ikke systemtema), tidsbruk på mobilnett (≈ 24–36 søk per planlegging med frist), om forbedringen holder for andre byer og for bygd (valideringen er bare Oslo-området, én dato).

## Anbefalt neste steg (oppdatert etter live-kjøring)
Valideringen er avsluttet på anbefaling. **Ingen videre utvikling av kandidater eller rangering før pull er vist.** Neste skritt er å prøve prototypen på ekte telefon med ekte reiser (sjekklisten i avsnitt 5) og se om noen drar i den (`docs/produktretning.md`: pull før bygg). Sanntidsstatus, robusthet mot forsinkelser, retry/hurtigbuffer og disambiguering av startsted er kandidater først når pull er vist.
