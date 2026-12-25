# Kart ↔ bunnkort: samsvar (v1.218.697)

Regel: kartet viser det bunnkortet viser — i Fokus og utenfor. Én definisjon av «stoppene kortet navngir»: `kortetsStopp` (`src/ui/kortStopp.js`). Testet i `tests/kortStopp.test.js`.

| kortet viser | kartet viser | status |
|---|---|---|
| Overskriftens stopp + gangtid («Mortensrud 10 min») | markør med lapp «navn · N min» (`walkMinsTo`, samme funksjon som overskriften) når det ikke er ankeret/anbefalt | rettet v697 |
| Anbefalt stopp + gangtid («fra Øgården 15 min») | alternativstopp med lapp og målt gangrute (som før, v554) | samsvarer |
| Anbefalt linje + avstigning («74 … Av Oslo S») | linja fra påstigning til avstigning i linjas farge, «av her · navn»; ikke når reise er valgt/retning åpen/om bord/bil | rettet v697 |
| Rader i lista (stopp med avganger) | symbol bare for stopp som er listet; ingen grå prikker for stopp kortet ikke nevner | rettet v697 |
| Ankerets avganger (linjene) | ankerets bein; i Fokus bare den anbefalte avgangen og bare når den går fra ankeret | v695/696 |
| Fokus: handlingsboks + overskrift | bare overskriftens og anbefalt stopp, gangruta, anbefalt linje; ankeret skjules når kortet ikke navngir det | rettet v697 |
| «Du har valgt» / posisjon | blå prikk (valgt sted eller GPS) | samsvarer |
| «Gå hit»-råd | gangrute + markør, uendret | samsvarer |
| Filtre (transportmiddel, linje, hurtigvalg, flere avganger) | samme retninger som lista (`_kortRetninger`) — se `docs/filter-og-knapper.md` | rettet v698 |
| Fokus + «vis alt» (☰) | hele lista (CSS `data-fokus-alt`) | **hele kartet** (`fokusFolder`, ikke `fokusPå`) | rettet v700 |
| Fly / bil / om bord | egne temaer, uendret | avgrenset |
| Rammen | deg + kortets stopp (Fokus); anbefalt linje rammes ikke inn (kartet zoomes ikke ut til Oslo S) | avgrenset |

Ikke verifisert herfra: ekte Entur-data (stoppene framover på anbefalt avgang), telefon, kartfliser. Linja tegnes uten kjent avstigning ikke (kortet sier «Av» bare når den er kjent).
