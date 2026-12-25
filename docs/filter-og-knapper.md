# Filter og knapper: hva de gjør i bunnkort og kart (v1.218.698)

Regel: ett filter/én knapp har én betydning, og den gjelder likt i lista, anbefalingen, overskriften og kartet. Definisjonen av «retningene kortet viser» er `_synligeRetninger` / `_kortRetninger` (`src/views/auto.js`), testet i `tests/filterKartOgKort.test.js`.

Status: **✔** lest i koden og bundet av test · **◐** lest i koden, ikke testet · **✘** avvik, avgrenset (grunn) · **?** ikke sjekket.

| kontroll | bunnkort (liste/anbefaling/overskrift) | kart | status |
|---|---|---|---|
| **Hvordan**-knappen (buss-ikon, v702): panelet «Hvordan: transport» med transportmidler og linjer; **Hvorfor**-knappen (kopp-ikon): «Hvorfor: steder ved stoppet» | egne paneler | – | ✔ v702 |
| Transportmiddel-chips (`fmodus`) | skjuler rader og anbefaling | beina (alt før) **og nå** stoppsymboler/plattformlinjer | ✔ rettet v698 |
| Linje-chips (`flinje`) | skjuler rader | beina (alt før) **og nå** symboler; nøkkelen tegner på nytt (manglet) | ✔ rettet v698 |
| Retning-hurtigvalg (mot sentrum, hjemover, …) | filtrerer rader; «Viser bare: … · Vis alle» over lista (v701) | beina og symboler (`_iRetning`), nøkkel `|r` | ✔ |
| «Flere avganger» (`_atEkstra`) | flere rader | **nå** med i beina/symboler; nøkkel `|x` | ✔ rettet v698 |
| Sortering (`#auto-sort`) | rekkefølge | uendret (rekkefølge er ikke kartinnhold) | ◐ |
| Rekkevidde/område (regionalt/nasjonalt) | filtrerer rader på endestopp | **nå** samme regel per retning (`_passerRekkeDir`, i `_kortRetninger`); nøkkel `|rv` | ✔ rettet v699 (retninger uten kjent rekkevidde slippes gjennom, som i lista; tallene på knappene regnes fortsatt før filteret) |
| «7 ▾» (nabostopp) | åpner/lukker listen | kartet viser bare listede stopp (v697) | ◐ |
| ✦ opplevelser | underkort | opplevelsesmarkører i eget lag | ◐ |
| Fokus ◐ / «vis alt» ☰ | folder bort rader/filterlinja; kart filtreres til kortets stopp (v695–697) | | ✔ |
| Filter mens Fokus er på | filterlinja foldet; **nå** én dempet «Filter på · vis alt»-linje når noe er aktivt (`src/ui/fokusFilter.js`, i `FOKUS_ALDRI`) | samme retninger | ✔ rettet v699 |
| Kartbrytere (skjul/vis/kartknapp/utvid) | | skjul/vis/kartknapp deler `settKartSkjult` og tegner på nytt; utvid er formsyklus | ◐ lest i koden, ikke testet på enhet |
| «▸ N holdeplasser til … vis» (`#auto-map-flere`, `_visLike`) vs «7 ▾» (`_stopsShown`) | to brytere for beslektede ting (kartets like stopp / listas nabostopp) | i Reisekort tegnes bare listede stopp, så `_visLike` har liten kartvirkning | ✘ åpent: bør slås sammen — produktbeslutning |
| ↻, ⋮, «bruk GPS igjen / endre» | oppdaterer/endrer posisjon | kart følger posisjon | ◐ |
| Rangering av «beste stopp» (`_retningTelling`, `listeStoppKandidat`) | **nå** `_kortRetninger` (filtre + rekkevidde styrer) | – | ✔ rettet v699 |

Ikke verifisert herfra: ekte avganger, telefon, at tabellen er uttømmende (rader med ? og ✘ er det som gjenstår).
