# Evaluering av stoppvalget (Auto-tavle uten mål)

Gjelder v1.218.442. Bundet til `tests/stoppvalgEvaluering.test.js`. Spørsmålet: velger appen faktisk beste stopp?

## Metode
Fasit er Enturs reisesøk fra samme posisjon til de samme målene (opptakene `tests/fixtures/entur/*.reisesok`). For hvert mål er reisen med tidligst ankomst fasit, og stoppet den starter fra er Enturs beste stopp. Appens valg uten mål gjenskapes fra opptakene med appens egen kode (`findNearestStation`-listen, `infoFraSvar`, `rankStops`), og det øverste stoppet er overskriften. **Regret** er minutter senere ankomst om du velger appens stopp i stedet, regnet bare når Enturs tre reiser per mål inneholder appens stopp.

## Resultat (5 scenarioer, 43 mål)
| | |
|---|---|
| treff (appens stopp = Enturs beste) | 39 av 43 (91 %) |
| dekket (appens stopp finnes blant Enturs reiser) | 41 av 43 |
| middelregret blant dekket | 1,3 min |
| appens valg = nærmeste stopp | i alle fem scenarioene |

De fire bommene er alle Ranheim: appen velger bussholdeplassen **Ranheim idrettsplass (121 m)**, Entur velger **Ranheim stasjon (477 m)** til fire av ti mål. To av dem er dekket, med regret 22 og 30 minutter; to er ikke dekket (Entur ga ingen reise via appens stopp).

## Hva dette viser, og ikke viser
- **Viser:** den harde grensen på 400 m (`VIKTIG_GANG_M`, `båndFor`) har en klippe. Stasjonen ligger 77 m utenfor, så avstanden avgjør, og avstand favoriserer bussholdeplassen. For mål der toget er veien, kostet det opptil en halv time. Forbehold: tallet er per mål, ikke per tur; én posisjon på ett tidspunkt.
- **Viser ikke:** om transportmiddelvektingen (`MODUS_VEKT`) og tilbudstellingen velger riktig. Alle fem posisjoner står innen 121 m fra et dominerende stopp (valget blir nærmeste uansett), og `stoppinfo` i opptakene mangler for de nærmeste stoppene på Ranheim, så viktighetsrangeringen kjører uten tilbud der. Benken kan derfor ikke skille «vekter riktig» fra «tilfeldigvis nærmest».
- **Ikke målt:** ro-reglene (margin 40 m, 90 s, 5 min), som hører til bevegelse, ikke til et øyeblikksbilde. Ikke målt mot ekte spor.

## Hva som mangler for å gå videre
Opptak der det riktige stoppet er et annet enn det nærmeste, med full `stoppinfo` for de nærmeste kandidatene: en posisjon 300–600 m fra en jernbanestasjon eller T-bane med en bussholdeplass nærmere, på ulike tider. Sandkassen når ikke Entur, så de må tas opp med opptaksskriptet (`opptakEntur.mjs`, ligger ikke i repoet) fra en maskin med nett. Før de finnes bør ingen vekt endres: en endring uten måling er en påstand.

## Kandidater til endring (ikke gjort)
1. Erstatt den harde grensen på 400 m med en glatt avveining (gangtid fra `walkMinsTo`, ikke luftlinje).
2. La tilbud telle bare det du rekker (`avgangerNå` teller i dag alt neste time).
3. Ordlyden «beste stopp herfra» (`whereLabel`) lover mer enn målingen dekker.
