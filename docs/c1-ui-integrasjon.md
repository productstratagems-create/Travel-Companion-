# Utflukt — full UI-integrasjon av opplevelsespakkene (rapport)

**Status:** bygget etter produkteiers ordre («Full UI integrasjon»), **vist for alle** (valgt av produkteier mot anbefalingen om skjult inngang), inngang under Innstillinger + lenke fra Utforsk (B0-beslutningen 30.11.). Datakilder: bare eksisterende B1–B4-kilder; søkemodell og grenser er uendret.
**Viktig forbehold:** brukerundersøkelsen er **ikke gjennomført**. Presentasjonsmodellen er altså ikke brukervalidert (H1–H7 uprøvd; særlig H3/H4: «usikker» → «umulig», «ingen bekreftet» → «finnes ikke»), og integrasjonskriteriene i `docs/c1-integrasjonsbeslutning-grunnlag.md` §5 er ikke oppfylt. Funksjonen er synlig for ekte brukere likevel.

## Hva som er bygget
| del | fil | merknad |
|---|---|---|
| kilder | `src/pakkeKilder.js` | `liveKilder` fra `scratchpad/tracerPakker.mjs` flyttet uten endring i hva som kalles (Entur, Valhalla, Geoapify/Overpass, opplevelseskildene); `AbortSignal`: avbrutt søk starter ingen nye kall |
| tekstmodell | `src/pakker/visningsmodell.js` | **flyttet** fra `prototype/pakker/` (én definisjon; prototypen gjenutfører den). Nytt: `avbruttAvBruker` (status «Søket stoppet av deg», årsak «Du stoppet søket før alt var undersøkt») |
| visning | `src/views/pakkerDom.js` | kortene portert fra prototypen (bundet av test: identisk HTML); ingen scenariovelger/avspilling/proveniens; skjermlesermeldingen er visuelt skjult live-område |
| søkestyring | `src/views/pakker.js` | `søkPakker` → `oppdaterSøkemodell` → `visSøk` → DOM; **søket starter ikke av seg selv** («Finn dagsturer»), Avbryt, «Søk på nytt», ærlig feilmelding; start = nærmeste stasjon (som Utforsk), dato = neste lørdag 10–20, B4-standardgrenser |
| stil | `src/style/pakker.css` | reglene fra prototypen med appens egne tokens |
| inngang | `index.html` (`#v-pakker`), `src/ui/nav.js` (`NAV_UNDER_INNSTILLINGER` + `show()` + `_enter`), `src/views/explore.js` (lenke øverst), `src/main.js` | ingen ny fane i bunnmenyen |

## Bevisst endrede tester (isolasjon fra C1 var en forutsetning, ikke lenger sann)
- `tests/pakker/arkitektur.test.js`: bare `src/views/pakker.js` og `src/views/pakkerDom.js` får importere pakkemodulene; `visningsmodell.js` lagt til i modullisten; `index.html` får bare beholderen `#v-pakker`.
- `tests/c1/isolasjon.test.js`: visningsmodellen bor i `src/pakker/`; prototypen har én tillatt src-import (den delte tekstmodellen); nav.js nevner utflukt bare som inngang; hashene oppdatert med begrunnelse; `scenarier.js` uendret.
- `tests/nav.test.js`: listen under innstillinger har nå `v-pakker`.

## Verifisering
- **Tester:** `tests/pakkeKilder.test.js` (3), `tests/c1/utflukt.test.js` (12; faktiske søkPakker-hendelser gjennom DOM: kicker/overskrift/tall = visSøk etter hver hendelse, «Så langt:», aria-busy, Avbryt, feil, kategorier etter årsaksklasse, stoppårsak, «Søk på nytt», kortene lik prototypens), `tests/utfluktInngang.test.js` (5), tracer (7). Reproduser først: avbrutt-testen avslørte at et avbrutt søk fortsatt sa «Søket pågår fortsatt» i omfanget → rettet i tekstmodellen.
- **Mutasjonstest (13 mutanter av integrasjonslaget + 9 fra tracer):** alle drept bortsett fra én ekvivalent (dobbel `start()` er allerede vernet av `kjører`). Fire svake tester ble styrket etter at mutantene overlevde (stoppårsak i eget avsnitt; gamle kort fjernes ved nytt søk; navigasjonstestene startet med synlig skjerm).
- **Sett på ferdig skjerm** i den ekte appen (vite dev, Chromium) med deterministiske kilder: `docs/utflukt-skjermbilder/` (11 PNG: U1–U4 lys/mørk-par: oppsett, midt i søket, ferdig, avbrutt; E1 datakilde feilet; E2 mangler opplysninger; R1 reflow 320). Funn fra å se skjermen: boksen «Siste melding til skjermleser» var synlig → skjult visuelt (testet). Reflow (emulert nettleserzoom: 188 og 320 CSS-px × DSF 4, tre scenarier): 6/6 uten horisontal scroll, utstikkende eller overlappende tekst; sr-only-teksten er utelatt fra målingen (klippet bort visuelt).
- **Hele suiten:** se sluttrapport; kjent datoavhengig feil i `tests/opplevelseskort.test.js` (feiler også på `main`).

## Hva som IKKE kan verifiseres herfra
- **Ekte API-svar og ytelse:** Entur, Valhalla, Overpass, Geoapify og Wikidata kan ikke nås fra sandkassen. Appen er sett med deterministiske kilder; første ekte kjøring skjer hos produkteier. Kildeadapterne er prøvd mot ekte API i B1–B4 (CI).
- **Ekte enhet:** batteri, nettverk på mobil, lang bruk, hvor lenge et søk faktisk tar (B4-opptak: første gjennomførbare 15–89 s).
- **Tilgjengelighet utover det testet:** live-område og reflow er testet; kontrast og tastaturtraversering for den integrerte skjermen er ikke kjørt på nytt (de ble kjørt for prototypen med samme CSS/tokens). Ingen ekte skjermleser.
- **Brukerforståelse** (H1–H7) — undersøkelsen er ikke gjort.

## Risikoer som gjenstår
- Misforståelser av «usikker»/«ingen funnet» kan nå ekte brukere før de er undersøkt.
- Belastning: opptil 25 kall pr. pakke mot Entur/Overpass/Geoapify; styres av B4-grensene, Avbryt og «starter ikke av seg selv», men er ikke målt i appen.
- Startpunkt er nærmeste stasjon (ikke posisjon); brukeren kan ikke ennå velge dato eller startsted i Utflukt.
- Nye kodefiler i en stor kodebase; navigasjonen er endret i tre eksisterende filer (nav.js, explore.js, main.js).

## Ikke gjort
Ingen PR, ingen merge. Ingen endring i søkemodell, grenser, datakilder eller andre skjermer enn den ene lenken i Utforsk og raden under Innstillinger.

## Pen Utflukt (etter første leveranse): dagsforløp, chips, tellerband, hero
Presentasjonsarbeid på produkteiers ønske («pen og interessant»). **Tekstmodellens ordlyd og kategorier er uendret; ingen nye data.**
- **Dagsforløp i hvert kort:** avreise → opplevelse → lunsj → opplevelse → hjemme, med ikon (🚆 🥾 🏞 🍽 🏠, `aria-hidden`), klokkeslett og tekstetikett. Et ledd som ikke er beregnet er tomt (stiplet strek, «–»), aldri et gjettet klokkeslett.
- **Nøkkeltall som chips**, oppsettet («Fra …», dato) som chips, første bekreftede kort som hero (større tittel, bare visuelt).
- **Tellerband mens søket pågår** («N vurdert · M bekreftet · X s»): faktiske tall fra `oversikt`, `aria-hidden`, skjult når søket er ferdig. Ingen spinner, ingen prosent.
- **Kort glir inn** (≈180 ms; av ved `prefers-reduced-motion`).
- **Eneste avvik fra «bare presentasjon»:** `visPakke` har et nytt, ikke-tekstlig felt `dagsforløp` (nøkkel, klokke|null, bekreftet, type), avledet fra samme etapper som `tidslinje` og bundet av test (klokkeslettene er identiske med tidslinjen og nøkkeltallene; ingen ny ordlyd). UI-etikettene «Avreise», «Lunsj», «Hjemme» og tellerordene ligger i `ETIKETTER`.
- **Tester først:** 4 + 4 nye tester feilet mot forrige kode. Kortene sammenlignes mot prototypens kort på *tekst* (utseendet er nytt): alle tekstnoder i prototypens kort står i appens, og appens eneste ekstra tekst er dagsforløpet. Mutasjonstest: 10 mutanter drept (én overlevde først: tellerbandet kunne vise «usikre» i stedet for «bekreftet» → testen gjort eksakt).
- **Tilgjengelighet for den integrerte skjermen (hullet fra forrige runde):** `scratchpad/utflukt-a11y.mjs` → `docs/utflukt-skjermbilder/a11y-resultat.json`. Kontrast (WCAG-formel) 12/12 (lys/mørk × standard/blågrå × tre tilstander; laveste 4,59:1), tastaturtraversering i DOM-rekkefølge med synlig fokus. Funn: appens egen `.nav-back` («← tilbake») har 4,23:1 i lys blågrå palett (< 4,5:1) — overstyrt bare inne i Utflukt; den globale stilen er urørt og har samme verdi på de andre skjermene (ikke rettet her). Reflow (emulert, 188 og 320 CSS-px): 6/6.
- **Ikke gjort / begrenset:** ikke brukertestet at det er mer forståelig (H1–H7 uprøvd); «omfang» (Hva er undersøkt) står fortsatt åpen og skyver første kort nedover (valgt for å ikke skjule dekningen mens H4 er uprøvd); opptakene har ikke `fakta`, så «hva som er spesielt» vises ikke (ingen oppdiktede beskrivelser); ingen kart eller bilder (ingen kilde); emoji gjengis ulikt på enheter (verifisert bare i Chromium).
