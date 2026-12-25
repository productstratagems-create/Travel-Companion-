# Filter og knapper: hva de gjør i bunnkort og kart (v1.218.698)

Regel: ett filter/én knapp har én betydning, og den gjelder likt i lista, anbefalingen, overskriften og kartet. Definisjonen av «retningene kortet viser» er `_synligeRetninger` / `_kortRetninger` (`src/views/auto.js`), testet i `tests/filterKartOgKort.test.js`.

Status: **✔** lest i koden og bundet av test · **◐** lest i koden, ikke testet · **✘** avvik, avgrenset (grunn) · **?** ikke sjekket.

| kontroll | bunnkort (liste/anbefaling/overskrift) | kart | status |
|---|---|---|---|
| Transportmiddel-chips (`fmodus`) | skjuler rader og anbefaling | beina (alt før) **og nå** stoppsymboler/plattformlinjer | ✔ rettet v698 |
| Linje-chips (`flinje`) | skjuler rader | beina (alt før) **og nå** symboler; nøkkelen tegner på nytt (manglet) | ✔ rettet v698 |
| Retning-hurtigvalg (mot sentrum, hjemover, …) | filtrerer rader | beina og symboler (`_iRetning`), nøkkel `|r` | ✔ |
| «Flere avganger» (`_atEkstra`) | flere rader | **nå** med i beina/symboler; nøkkel `|x` | ✔ rettet v698 |
| Sortering (`#auto-sort`) | rekkefølge | uendret (rekkefølge er ikke kartinnhold) | ◐ |
| Rekkevidde/område (regionalt/nasjonalt) | filtrerer rader på endestopp | ingen tilsvarende filter på kartet | ✘ avgrenset: kartet bygger på retninger, ikke endestopp |
| «7 ▾» (nabostopp) | åpner/lukker listen | kartet viser bare listede stopp (v697) | ◐ |
| ✦ opplevelser | underkort | opplevelsesmarkører i eget lag | ◐ |
| Fokus ◐ / «vis alt» ☰ | folder bort rader/filterlinja; kart filtreres til kortets stopp (v695–697) | | ✔ |
| Filter mens Fokus er på | filterlinja (`#auto-fast`) er foldet, men filteret gjelder fortsatt | samme | ✘ åpen avgjørelse: skjult filter som virker uten at du ser det |
| Kartbrytere (flere/skjul/vis/utvid/kartknapp) | | kart | ? ikke gjennomgått i denne runden |
| ↻, ⋮, «bruk GPS igjen / endre» | oppdaterer/endrer posisjon | kart følger posisjon | ◐ |
| Rangering av «beste stopp» (`_retningTelling`, `listeStoppKandidat`) | bruker `_iRetning(_dirs)` — uten transportmiddel/linjefilter | – | ✘ avgrenset: bestemmer hvilket stopp som er «best», ikke hva som vises; å la filtrene styre det er en produktbeslutning |

Ikke verifisert herfra: ekte avganger, telefon, at tabellen er uttømmende (rader med ? og ✘ er det som gjenstår).
