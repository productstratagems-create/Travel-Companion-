# Bil-modus: hva appen vet og ikke vet (v1.218.652–653)

**Pull er ikke påvist.** Ingen har bedt om bilfunksjoner; bilister er en gruppe utenfor visjonen (kollektiv). Bygd som to små etapper på produkteiers bestilling, og etappe 1 teller «Ja» lokalt (`t.bilJa`) så pull kan måles.

## Etappe 1: «Kjører du bil?» (`src/bilModus.js`)
Fart uten kollektivtur → tilbud. Appen skiller ikke bil fra buss på fart alene (≈ 10 km/t er en hypotese), derfor bekrefter brukeren. Ja → tavla holdes tilbake (ingenting slettes). Slutt: 5 min stille, 3 t, eller knapp. Nei: ikke spørsmål på 30 min. Aldri mens kollektivtur er låst.

## Etappe 2: behovene (`src/bilForan.js`, `src/api/bilSteder.js`)
⛽ Drivstoff · 🔌 Lading · 🍽 Mat · ☕ Kaffe · 🛒 Dagligvare · 🛍 Shopping → de tre nærmeste stedene FORAN deg (±60° av kjøreretningen fra sporet; uten retning «rundt deg»). Radiusstige 3 → 10 → 25 km, stopp ved første treff. Luftlinje, ikke kjøretid; ingen «best»-dom. Trykk → kartapp med veibeskrivelse. Drivstoff/lading hentes via Overpass (`amenity=fuel|charging_station`) uten navnekrav, med reservenavn (merke/operatør/type); de står IKKE i `STEDSGRUPPER` (støy for fotgjengere).

## Vet ikke / ikke verifisert
Overpass nås ikke fra sandkassen: formen på treff for drivstoff/lading er ikke prøvd mot det ekte API-et. Luftlinje ≠ vei; «foran» følger ikke svinger/avkjørsler; retning fra GPS i tunnel/stopp. Sikkerhet under kjøring: store mål og ett trykk, men blikk på skjermen i bil er et produktvalg — passasjer eller stopp anbefales. Valget av behov og svaret huskes bare i økta.

## Når kilden feiler (v1.218.654)
Første ekte bruk (iPhone): «Kunne ikke hente steder nå» uten årsak. Årsaken er ikke målbar herfra (Overpass nås ikke) og «steder ved stoppet» har meldt det samme i felt før. Nå: meldingen sier hvorfor (tidsavbrudd / for mange forespørsler / nettverk) og har «Prøv igjen»; ved feil prøves appens vanlige stedssøk (`fetchNearbyPlaces`: Geoapify når nøkkel finnes + Overpass via appens nettverkshjelper) som reserve; begge årsakene logges (`bil-steder`). Feil caches ikke. Reservekilden dropper navnløse Overpass-treff (Geoapify gir merke/navn). Ikke verifisert: at reserven lykkes på telefonen; Geoapify-kategorinavn for drivstoff/lading.

## Kompakt visning (v1.218.655)
Etter første ekte bruk lå treffene under skjermbrettet, og gangtid sto igjen øverst mens kortet sa at den var på pause. Nå: «Du kjører» er én linje med «Jeg kjører ikke likevel», chipsene står i to rader à tre, treffene rett under (synlige uten rulling), og `#auto-where` (nærmeste stopp og gangtid), `#auto-her`, `#auto-neste`, `#auto-fast` og «vis alt»-pillen skjules av CSS mens `bil-modus` står på visningen. Ingenting slettes.
