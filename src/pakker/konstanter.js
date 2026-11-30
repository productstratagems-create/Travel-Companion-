/**
 * Felles konstanter for opplevelsespakker (B1). Ren modul, ingen nettverk.
 * Alt som er et valg og ikke en måling står her med begrunnelse, så det kan spores i resultatdataene.
 */
export const MIN = 60_000;

/** Søk eldre enn dette krever ny kontroll (samme som GRUNNLAG_GYLDIG_MS i src/opplevelser.js). */
export const SØK_GYLDIG_MS = 10 * MIN;

/** SCENARIOANTAKELSER (godkjent 30.11.): ikke målt, ikke bekreftet. De følger hver pakke og står i resultatdataene. */
export const ANTAKELSER = Object.freeze({
  merking: 'scenarioantakelser — ikke målt eller bekreftet',
  oppholdMin: Object.freeze({ 'turrute/utsikt': 60, 'museum/kultur': 90, park: 45, 'annet (standard)': 60 }),
  måltidMin: 60,
  gangtempo: 'middels',
  gangbufferMin: 2,
  maksGangMin: 15,
});

/**
 * REALISMEGRENSER, standardverdier med begrunnelse i B0-kjøringen (CI-run 46528272126, 12 pakker).
 * Observerte verdier — utreise (E1), ventetid per kollektivetappe, total varighet:
 *   brukbare kjeder:   utreise 53–74 min · ventetid 4–52 min · total 376–402 min
 *   urealistiske:      utreise 116 og 500 min · ventetid 77 og 119 min · total 501 og 1068 min
 * Standardene legger seg mellom de to gruppene, med margin over det som så brukbart ut:
 *   maksUtreiseMin 90  (74 observert brukbart; 116 for langt)
 *   maksVentMin    60  (52 observert brukbart; 77 for langt)
 *   maksTotalMin   480 (402 observert brukbart; 501 for langt; 8 t i en ramme på 10 t)
 * Standardene er VALGT, ikke målt: de kan overstyres per scenario, og overstyringen står i resultatet.
 */
export const STANDARD_GRENSER = Object.freeze({ maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 });
export const GRENSE_BEGRUNNELSE = Object.freeze({
  maksUtreiseMin: 'B0: brukbare kjeder 53–74 min; urealistiske 116 og 500 min. 90 gir margin over 74 og avviser 116.',
  maksVentMin: 'B0: brukbare kjeder 4–52 min venting per etappe; urealistiske 77 og 119 min. 60 gir margin over 52 og avviser 77.',
  maksTotalMin: 'B0: brukbare kjeder 376–402 min; urealistiske 501 og 1068 min. 480 (8 t) gir margin over 402 og avviser 501.',
});

/** Retursøkets begrensninger, skrevet inn i hvert resultat (ikke uttømmende, ikke optimalisert). */
export const RETURSØK_BEGRENSNING = Object.freeze({
  arriveBy: false,
  uttømmende: false,
  optimalisert: false,
  merknad: 'tripGQL støtter ikke arriveBy. Returen søkes framover fra klar tid + gangbuffer, i flere søkevinduer, og den FAKTISKE ankomsttiden kontrolleres mot seneste hjemkomst. Søkene ser bare reisene Entur returnerer (numTripPatterns per søk): det kan finnes en senere avgang som også rekker, en raskere vei eller et annet bytte vi ikke så. «Retur for sent» gjelder derfor de reisene søkene fant, ikke alle mulige.',
});

/** Forventet rekkefølge på etappene. V1: lunsj nær opplevelse A eller stopp 1. V3: lunsj nær stopp 2 (etter reisen dit). */
export const KJEDE = Object.freeze({
  V1: Object.freeze(['E1', 'G1', 'O1', 'G2', 'M', 'G3', 'E2', 'G4', 'O2', 'G5', 'E3']),
  V3: Object.freeze(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'M', 'G4', 'O2', 'G5', 'E3']),
});
