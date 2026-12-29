# Retningschips: hvordan hurtigvalgene etableres

Gjelder v1.218.519. Tallene er bundet til koden av `tests/retningsvalgDoc.test.js`: endres et tall i koden uten at det endres her, faller testen. Les dette før du endrer chippene i Reisekort, Auto-tavle eller Reise.

**Formålet:** chippene lar brukeren si hva hun er ute etter («inn mot byen», «hjem», «et bestemt sted»), så appen kan gi bedre reisevalg. De skal gi mening uavhengig av sted og skjerm, og de skal aldri forsvinne stille: stillhet leses som at alt er i orden.

## 1. Tre akser (ikke en rad)

| Akse | Spørsmålet | Chips | Hvor |
|---|---|---|---|
| **Formål** | Hvor vil jeg? | alle · mot sentrum · hjemover · andre retninger · målområder | Reisekort/Auto-tavle (`views/auto.js`), Reise (`views/reise`) — **én modell: `src/retningsvalg.js`** |
| **Horisont** | Hvor langt? | nært · regionalt · nasjonalt (+ kommune/landsdel) | Reisekort/Auto-tavle, Reise (`src/rekkevidde.js`) |
| **Modus** | Med hva? | alle · T-bane · buss · trikk · tog · båt | Hjem (`hjem/modell.js`); «ett bytte unna» i Reisekort |

Rute/Auto-rute (`board.js`) bruker overskrifter «mot sentrum» og «andre retninger», ikke chips; Hjems modus-chips er en annen akse. Ingen av dem flyttes over på modellen i denne runden.

## 2. Chip-tilstander (én regel, `retningsvalg()`)

| Regel | Hvor |
|---|---|
| «alle», «mot sentrum» og «hjemover» står **alltid**. «Andre retninger» og målområdene står når de har linjer herfra. | `src/retningsvalg.js` |
| En chip uten linjer er **tom**: dempet, med forklaring («ingen herfra går mot sentrum nå»). Den forsvinner ikke. | samme |
| En retning vi ikke vet retningen på (turens stoppliste mangler) er **ukjent**: filtreres aldri bort, står under «mot sentrum» og «andre», og telles i et notat. | samme + `retningDom` (`src/reiseoppgaver.js`) |
| Raden vises når valget skiller noe: noe går mot sentrum og noe annet, eller noe er ukjent, eller du har sagt hva hjemover er. | samme |
| Auto-tavle og Reise leser **samme** modell (paritetstest i `tests/retningsvalg.test.js`). | `auto.js`, `reise/inngang.js` |

## 3. Hvordan «mot sentrum» avgjøres (`src/api/centre.js`)

| Regel | Tall |
|---|---|
| Sentrum finnes bare i 77 steder (`SENTRA`: 18 byer + 20 nye byer + 28 tettsteder + 11 satellitter); utenfor er svaret «vet ikke» (ingen chip-innhold, aldri en gjetning). Standard radius | 40 km |
| Står du nærmere sentrum enn dette, betyr «mot sentrum» ingenting | 1,5 km |
| Turen må komme minst så mye nærmere sentrum enn der du står (nærmeste punkt på turen, ikke endestasjonen) | 1,2 km |
| **Reservesentrum** (v1.218.517): utenfor de 18 byene spør appen geokoderen etter kommunen du står i og bruker treffet som sentrum — bare når navnet stemmer og punktet ligger innen | 25 km |

`senterFor(p, reserve)` (`src/api/centre.js`): først `SENTRA`, så reservesentrum, ellers «vet ikke» (null, aldri en gjetning). Reserven hentes av `src/api/reserveSenter.js` som en **probe** (feil, ingen treff eller uventet form gir ingen reserve) og huskes per 0,01°. Navnet er likt på alle skjermer: «mot Oslo sentrum», «mot Skien sentrum» (reserve), «mot sentrum» (ukjent by). Uten kjent sentrum står målområdene **før** «mot sentrum», som står dempet med «sentrum er ikke kjent her — se retningene under».

## 4. Målområder (`src/maalomrader.js`)

| Regel | Tall |
|---|---|
| Stopp nærmere enn dette teller ikke med i retningen | 1500 m |
| Stopp fjernere enn dette teller ikke med | 15000 m |
| Områdene deles ved hull mellom retninger på minst | 45° |
| Høyst så mange områder | 3 |

## 4b. Valgets minne og lærdom (`src/retningsminne.js`, v1.218.518)

| Regel | Tall |
|---|---|
| Et lagret retnings-/rekkeviddevalg gjelder så mange timer (v1.218.701: «husk valget» er fjernet); eldre, eller uten kjent alder, går tilbake til «alle» | 2 t |
| Loggen over valgte formål (lokalt, slettes med «slett alt appen husker») rommer høyst | 60 valg |
| Rekkefølgen læres først når det er minst så mange valg i samme 2-timers vindu (±1) og samme dagtype | 5 valg |
| …og ett formål har minst denne andelen av dem | 60 % |

Det lærte formålet står **først etter «alle»** — bare rekkefølge, **aldri et forhåndsvalg** (ro, ikke gjetting). Det aktive valget står alltid i foldlinja, og over avgangslista står «Viser bare: … · Vis alle» når et valg begrenser (v1.218.701; «husk valget» og «nullstill» er fjernet). Utenfor denne runden: formålsloggen mater ikke «beste stopp» eller profilspørsmålene ennå (valgt formål teller allerede i Reises stoppvalg via `retningTelling`).

## 4c. Forslag til hjem fra vanene (`src/hjemforslag.js`, v1.218.519)

«Hjemover» krever at appen vet hva hjem er (egen liste, ellers morgenstoppet fra profilen). Er hjem ikke satt, spør appen **«Er <stopp> hjemme?»** ut fra reisene du har bekreftet — et tilbud, aldri en antagelse. Bevis: reiser som **ender** ved stoppet på kvelden/natta (fra kl. 14) eller **starter** ved stoppet en hverdagsmorgen (kl. 04–12). «Nei» huskes (`t.hjemForslagAvvist`) og sender deg til innstillingene.

| Regel | Tall |
|---|---|
| Minst så mange bekreftede reiser må peke på samme stopp | 4 reiser |
| Vinneren må ha minst så mange ganger flere bevis enn nummer to (ellers tilbys begge) | 1,5 ganger |

## 5. Hva som er hypoteser, og hva som ikke kan prøves herfra

- Tallene over er hypoteser fra tidligere runder, ikke kalibrert mot ekte bruk.
- Sandkassen når ikke Entur eller geokoderen: hvorfor stopplisten mangler for enkelte avganger er ikke undersøkt mot ekte data.
- **Reservesentrum fra geokoderen er ikke prøvd mot ekte API** (sandkassen når ikke geokoderen): søket `/search?text=<kommune>&layers=locality&size=1` og at treffets koordinat er et fornuftig sentrum er antagelser, vernet av navnesjekk og 25 km-grensen.
- 2 t, 5 valg og 60 % er hypoteser; nedtoning av valg er per lagret valg (ett tidsstempel for retning og rekkevidde sammen).

## 6. Testmatrise (`tests/retningsvalg.test.js`)

Oslo (Mortensrud), Bergen (Nesttun), bygd uten sentrum (Tretten), målområder, med og uten hjem-stopp, manglende stoppliste, natt (00:28), og paritet Reise ↔ modell.


## Flere sentra, satellitter og Oslo som område (v1.218.539)

- **Steder (77):** de 18 gamle byene, 20 nye byer (A: Sandnes, Sarpsborg, Skien, Porsgrunn, Sandefjord, Larvik, Moss, Halden, Arendal, Kongsberg, Hønefoss, Elverum, Kongsvinger, Steinkjer, Stjørdal, Kristiansund, Narvik, Mo i Rana, Hammerfest, Kirkenes, radius 6–10 km), 28 tettsteder (B, radius 5 km) og 11 satellitter (Lillestrøm, Sandvika, Asker, Ski, Ås, Drøbak, Jessheim, Os, Straume, Knarvik, Ålgård, radius 5–7 km).
- **Satellitter:** `sentrumFor` velger nærmeste sentrum innenfor sin egen radius, så et stopp i Lillestrøm peker mot Lillestrøm sentrum, mens et stopp 12 km mot Oslo peker mot Oslo. Chipen sier hvilket («mot Lillestrøm sentrum»).
- **Oslo som område:** stedet kan ha flere ankerpunkter (`punkter`); `avstandTilSentrum` er minste avstand til et av dem. Oslo har tre langs Karl Johans gate (Jernbanetorget, Stortinget, Nationaltheatret). Virkning: sentrale vest-stopp (Solli plass, Aker brygge) er «i sentrum» og får ingen «mot sentrum»; resten er som før.
- **Koordinatene er bekreftet mot Entur 2026-12-16** med `node scripts/sjekk-sentra.mjs`: 76 av 77 steder har et treff med stedets navn innen 1 km (størst avvik: Bodø 0,93, Elverum 0,82, Fredrikstad 0,76, Mosjøen 0,76 km); «Os» er flertydig i geokoderen og er verifisert med søketeksten «Os, Bjørnafjorden» (Os kai 0,3 km). **Begrensning:** sjekken viser at et sted med navnet ligger nær punktet (ofte en stasjon eller terminal), ikke at punktet er det folk kaller «sentrum». Skriptet kan kjøres på nytt når listen endres; exit-kode 1 ved avvik > 1 km. Radiusene og Oslo-ankrene er hypoteser.

## Storby for satellitter og nabobyer (v1.218.540)

Satellitter og nabobyer i skyggen av en større by har en `storby` (24 koblinger i `SENTRA`): Oslo ← Lillestrøm, Sandvika, Asker, Ski, Ås, Drøbak, Jessheim; Bergen ← Os, Straume, Knarvik; Stavanger ← Ålgård, Sandnes, Bryne; Trondheim ← Stjørdal; Fredrikstad ← Sarpsborg; Skien ← Porsgrunn; Tønsberg ← Sandefjord, Larvik, Horten; Hamar ← Elverum, Brumunddal; Gjøvik ← Raufoss; Arendal ← Grimstad; Haugesund ← Kopervik. Storbyen ligger innen 40 km fra satellitten.

**Begge teller:** en retning er «mot» hvis den går mot det lokale sentrumet (regelen over) ELLER mot storbyen (samme regel, målt mot storbyens sentrum). «fra» og «vet ikke» avgjøres av det lokale sentrumet, så «fra» betyr bort fra begge. Målt regresjon i v1.218.539 (Strømmen, Skårer, Lørenskog, Høvik, Slependen: tog inn mot Oslo var «fra») er rettet. Chipen heter «mot Lillestrøm/Oslo sentrum».

## Flyplasser som reisemål (steg 1, v1.218.556)
«Mot flyplassen» er en personlig reiseoppgave med definert mål (som mot sentrum og hjemover). Steg 1 er bare data og regel — ingen skjerm:
- `src/api/flyplasser.js`: `FLYPLASSER` (47 flyplasser med rutetrafikk, hele landet), `nærmesteFlyplass(p)` (innen `FLY_MAKS_KM` = 150 km), `retningMotFlyplass`. Grenser: `AT_FLY_KM` = 2,0 km («framme»), `FLY_MIN_GEVINST_KM` = 1,2 km.
- **Én regel for «mot et punkt»:** `retningMotPunkt` (`src/api/centre.js`); `centreward` kaller den med sentrumsgrensene (uendret atferd), flyplass med sine egne. Ingen kopi.
- **Kontrollert mot Entur** med `scripts/sjekk-flyplasser.mjs` (47 av 47 innen 1 km etter at Honningsvåg og Farsund ble flyttet til Enturs stoppested). Kontrollen viser at et sted med navnet ligger nær punktet, ikke at punktet er terminalen. `stoppId` er fylt ut for 36 flyplasser (NSR-stoppested med «lufthavn»/«lufthamn»); BGO står uten fordi treffet var helikopterterminalen.
- Hypoteser: 150 km, 2,0 km og 1,2 km er ikke kalibrert mot ekte bruk; radius skalerer ikke med flyplassens størrelse.
Steg 2 er chipen «mot flyplassen»; steg 3 hele reiser og «være der kl. …».

## Flyplasser som reisemål (steg 2, v1.218.557): chipen «mot flyplassen»
- Chipen `fly` står i den ene modellen (`src/retningsvalg.js`), som Auto-tavle/Reisekort og Reise begge leser: rekkefølge «alle · mot sentrum · hjemover · **mot Gardermoen** · (områder) · andre retninger».
- **Står bare når en flyplass er innen radius** (`nærmesteFlyplass`, 150 km fra tavlas/stoppets posisjon). Uten flyplass i nærheten finnes ingen chip (ingen rad å forklare). Med flyplass står den alltid, dempet med forklaringen «ingen herfra går mot flyplassen nå» når ingenting går dit.
- Dommen er `flyDom` (`src/reiseoppgaver.js`): 'mot' | 'ukjent' (turens stoppliste mangler; filtreres aldri bort, som for sentrum) | null — regnet av den felles `retningMotPunkt` med flyplassens grenser (2,0 km «framme», 1,2 km gevinst). Teksten kommer fra `flyTekst` («mot Gardermoen», «mot Bodø lufthavn»).
- Overlapp (en linje kan være både mot sentrum og mot flyplassen) avgjøres i presentasjonen: ingen relasjon fjernes i datagrunnlaget. «Andre retninger» er uendret (verken mot sentrum eller hjemover).
- Valget lagres og er kortlevd som de andre (2 t). Hypoteser som i steg 1; chipen er ikke prøvd på telefon.

## Flyplass steg 3 (v1.218.561): hele reiser og «være ved flyplassen kl. …»
- **Hva «mot flyplassen» betyr (rettet etter måling i den ekte appen):** linja må GÅ TIL flyplassen — nærmeste stopp på turen innen `FLY_NÆR_KM` = 5 km fra den (i tillegg til gevinstregelen). Med bare «kommer nærmere» ble T-bane 3 og buss 76 fra Mortensrud «mot Gardermoen» (de nærmer seg ca. 10 km på vei mot Oslo; flyplassen ligger 35 km videre). Ved sentrum er «nærmere» nok (byen er målet).
- **Målet for reisesøket** er `flyMål(f)` (`src/api/flyplasser.js`): NSR-stoppested (alle 47 har nå id: kategorien «airport» innen 3 km, `scripts/sjekk-flyplasser.mjs --id`) ellers koordinat. Auto-tavle (`_kombiMål`) og Reise (`byttemål`) bruker den samme; bytte-radene får «til Gardermoen».
- **Frist:** feltet «Være ved Gardermoen kl. [HH:MM]» under chiprada når `fly` er valgt (økta, ikke lagret). `tripGQL` har ikke `arriveBy`: søket går FRAMOVER i fire vinduer (4, 2,5, 1,5 og 1 time før fristen, aldri før nå; `søkevinduer`), reisene filtreres på FAKTISK ankomst ≤ fristen (`senesteReiser`) og vises «senest først», høyst tre: «Reis senest kl. 12:48 — framme 13:49 · 4 min før». Husket 3 min per stopp og frist, budsjett via `budsjettTillater`.
- **Ukjent er ikke «nei»:** feiler alle søkene, står «Kunne ikke sjekke reisene nå»; ingen treff sier at søket ikke er uttømmende. **Ingen antakelser om innsjekk/sikkerhet/bagasje**: tiden brukeren skriver er tiden hun må være ved flyplassen; appen kjenner ikke flytiden.
- Hypoteser: 5 km, 3 timers vinduer og antall vinduer er ikke kalibrert mot ekte bruk; Reise (`views/reise/`) har reisesøket til flyplassen men ikke frist-feltet (første versjon).

## Jobbover (v1.218.608): likeverdig reisekontekst ved siden av hjemover
- `src/reisekontekst.js` eier hjem og jobb som to like kontekster (produktstrategien kap. 8.3): lagring (`t.hjemoverStopp` uendret, ny `t.jobboverStopp`), profilreserve (profilens «hjem» og «jobb») og én regel `gårMot(fram, liste)`. `hjemover.js` er en tynn adapter.
- Chipen `jobb` («jobbover») står i den ene modellen (`src/retningsvalg.js`) **bare når brukeren har sagt hva jobb er** (egen liste eller profilsvaret), rett etter «hjemover»: «alle · mot sentrum · hjemover · **jobbover** · mot Gardermoen · (områder) · andre retninger». Uten jobbstopp er utvalget uendret.
- Ingen ny påstand om hva appen ikke vet: en retning uten kjent stoppliste regnes ikke som jobbover. Chipen er dempet med forklaring når ingen herfra når jobbstoppene.
- Foreløpig bare i Reisekort/Auto-tavle (Reise låner ikke valget). Ingen bytteforslag og ingen hele reiser til jobb i dette steget. Et lagret valg «jobb» uten jobbstopp faller tilbake til «alle».

## Mine reisemål (v1.218.609)
Innstillinger: «Mine reisemål» med hjemover og jobbover. Stedene er referansen; **foretrukket avstigning** er en egen preferanse (`t.reisemaalForetrukket`, bare id og navn) som foreløpig ikke påvirker utvalget eller anbefalingen. En lagret tom stedsliste er et bevisst valg og skjuler profilreserven. «Slett hele …» fjerner stedene og preferansen for den ene konteksten.

## Avstigningsvurdering (v1.218.610)
`src/avstigningsvalg.js`: foretrukket avstigning (Mine reisemål) vurderes mot hjemstoppene i hjemsøket. Avvik fra preferansen bare når et annet stopp er framme minst `AVVIK_MIN` = 10 min tidligere (hypotese; = `HJEM_SLAKK_MIN`), alltid begrunnet. Bare hjemover; jobbover mangler reisesøk.

Jobbover har fra v1.218.612 samme avstigningsvurdering som hjemover (`src/avstigningsvalg.js`), men bare når chipen er valgt og du har en foretrukket avstigning. Ingen bytteforslag eller hele reiser til jobb.


«Mot sentrum» viser fra v1.218.613 én dempet linje: «Går av ved X — N min gange til sentrum, framme HH:MM» (`sentrumAvstigning`, `src/avstigningsvalg.js`), avledet av turene til sentrumspunktet. Påvirker ikke rangeringen.

## Retnings-chip på kortet (v1.218.740)
Med «alle» valgt og retningsraden synlig står en liten etikett nederst til høyre på hvert avgangskort (og i anbefalt-kortets margin-rad foran ▾): hvilken retningsknapp avgangen hører til. Én id per avgang, `retningMerke` i `src/retningsvalg.js`, prioritet hjemover › jobbover › mot flyplassen › mot sentrum › målområde › andre retninger; ukjent retning gir ingen chip. Teksten er knappens egen (`_retningTekst`). Med en valgt retning vises den ikke. Bundet av `tests/retningMerke.test.js` (chippen ⇔ `filtrerRetning` slipper avgangen gjennom).

## Chippen er en lenke (v1.218.747)
Retnings-chippen på radene velger retningen, nøyaktig som knappen i menyen: begge kaller `_velgRetning(id)` i `src/views/auto.js` (valget lagres; «hjem» uten stopp åpner forslag/innstilling). Chippen er `span role="button"` med `data-retning-valg` (raden er selv en `<button>`, så den kan ikke nøstes), tastatur Enter/mellomrom, og trykket stopper raden og folden. En chip uten tilsvarende knapp i menyen er ren tekst. Ikke prøvd med ekte berøring på telefon.
Uten understrek (v1.218.748): kanten og aksentfargen sier at chippen er trykkbar.
Uten aksentfarget kant (v1.218.749): standardkanten; teksten i aksentfarge er markøren.

Fokus med «alle» retninger (v1.218.770): chipen står også i Fokus-kortene (nederst til høyre), samme komponent som på vanlige kort.
