# Bil-modus: hva appen vet og ikke vet (v1.218.652–653)

**Pull er ikke påvist.** Ingen har bedt om bilfunksjoner; bilister er en gruppe utenfor visjonen (kollektiv). Bygd som to små etapper på produkteiers bestilling, og etappe 1 teller «Ja» lokalt (`t.bilJa`) så pull kan måles.

## Etappe 1: «Kjører du bil?» (`src/bilModus.js`)
Fart uten kollektivtur → tilbud. Appen skiller ikke bil fra buss på fart alene (≈ 10 km/t er en hypotese), derfor bekrefter brukeren. Ja → tavla holdes tilbake (ingenting slettes). Slutt: 5 min stille, 3 t, eller knapp. Nei: ikke spørsmål på 30 min. Aldri mens kollektivtur er låst.

## Etappe 2: behovene (`src/bilForan.js`, `src/api/bilSteder.js`)
⛽ Drivstoff · 🔌 Lading · 🍽 Mat · ☕ Kaffe · 🛒 Dagligvare · 🛍 Shopping → de tre nærmeste stedene FORAN deg (±60° av kjøreretningen fra sporet; uten retning «rundt deg»). Radiusstige 3 → 10 → 25 km, stopp ved første treff. Luftlinje, ikke kjøretid; ingen «best»-dom. Trykk → kartapp med veibeskrivelse. Drivstoff/lading hentes via Overpass (`amenity=fuel|charging_station`) uten navnekrav, med reservenavn (merke/operatør/type); de står IKKE i `STEDSGRUPPER` (støy for fotgjengere).

## Vet ikke / ikke verifisert
Overpass nås ikke fra sandkassen: formen på treff for drivstoff/lading er ikke prøvd mot det ekte API-et. Luftlinje ≠ vei; «foran» følger ikke svinger/avkjørsler; retning fra GPS i tunnel/stopp. Sikkerhet under kjøring: store mål og ett trykk, men blikk på skjermen i bil er et produktvalg — passasjer eller stopp anbefales. Valget av behov og svaret huskes bare i økta.
