/**
 * SCORE FRA KODEN: startscore pr. sted, versjonert og sendt med appen, slik at stedene kan ha en felles score uten server. Kodefilen er den ENESTE felles kilden; den endres av produkteier via commit.
 * Format: { [stedNøkkel]: { navn, score } } der nøkkelen er `stedNøkkel(...)` fra stedScore.js (`q:Q123` eller `navn|lat4,lon4`), navn er til for lesbarhet, og score er et heltall ≥ 0.
 * Starter tom: ingen oppdiktede tall. Summeres med enhetens egen teller (`t.utfluktScore`) i `turScore`.
 */
export const STED_SCORE = Object.freeze({});
