# Retningschips: hvordan hurtigvalgene etableres

Gjelder v1.218.517. Tallene er bundet til koden av `tests/retningsvalgDoc.test.js`: endres et tall i koden uten at det endres her, faller testen. Les dette før du endrer chippene i Reisekort, Auto-tavle eller Reise.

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
| Sentrum finnes bare i 18 byer (`SENTRA`); utenfor er svaret «vet ikke» (ingen chip-innhold, aldri en gjetning). Standard radius | 40 km |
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

## 5. Hva som er hypoteser, og hva som ikke kan prøves herfra

- Tallene over er hypoteser fra tidligere runder, ikke kalibrert mot ekte bruk.
- Sandkassen når ikke Entur eller geokoderen: hvorfor stopplisten mangler for enkelte avganger er ikke undersøkt mot ekte data.
- **Reservesentrum fra geokoderen er ikke prøvd mot ekte API** (sandkassen når ikke geokoderen): søket `/search?text=<kommune>&layers=locality&size=1` og at treffets koordinat er et fornuftig sentrum er antagelser, vernet av navnesjekk og 25 km-grensen.
- Steg 3 (kortlevd valg, lærende rekkefølge) står i planen; dette dokumentet oppdateres i samme commit som det bygges.

## 6. Testmatrise (`tests/retningsvalg.test.js`)

Oslo (Mortensrud), Bergen (Nesttun), bygd uten sentrum (Tretten), målområder, med og uten hjem-stopp, manglende stoppliste, natt (00:28), og paritet Reise ↔ modell.
