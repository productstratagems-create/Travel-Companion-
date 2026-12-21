/**
 * TERSKLER SOM SVARER PÅ SAMME SPØRSMÅL (v1.218.633, docs/beslutningsmotor.md §3).
 * Rent tall, ingen import: alle beslutningsmodulene kan lese den uten å dra med seg hverandre (tests/arkitektur.test.js).
 * Hver verdi er en HYPOTESE, ikke kalibrert mot ekte bruk. Navnene i modulene står (HJEM_SLAKK_MIN osv.) men er avledet herfra — endres tallet, endres alle likt.
 */

/** «Hvor mye senere framme kan et forslag være og fortsatt være godt nok?» Hjemforslag (hjemover.js), bytte-rader (reiseTil.js) og «vesentlig bedre avstigning» (avstigningsvalg.js) leser den. */
export const SLAKK_FORSLAG_MIN = 10;

/** «Hvor mye bedre må det være før appen sier det?» Under dette er forskjellen støy: «X min raskere» (anbefaling.js/reiseTil.js), «raskere hvis du går av her» (raskere.js) og «gå hjem i stedet for buss» (hjemover.js). */
export const GEVINST_SAGT_MIN = 3;
