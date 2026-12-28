/**
 * TERSKLER SOM SVARER PÅ SAMME SPØRSMÅL (v1.218.633, docs/beslutningsmotor.md §3).
 * Rent tall, ingen import: alle beslutningsmodulene kan lese den uten å dra med seg hverandre (tests/arkitektur.test.js).
 * Hver verdi er en HYPOTESE, ikke kalibrert mot ekte bruk. Navnene i modulene står (HJEM_SLAKK_MIN osv.) men er avledet herfra — endres tallet, endres alle likt.
 */

/** «Hvor mye senere framme kan et forslag være og fortsatt være godt nok?» Hjemforslag (hjemover.js), bytte-rader (reiseTil.js) og «vesentlig bedre avstigning» (avstigningsvalg.js) leser den. */
export const SLAKK_FORSLAG_MIN = 10;

/** «Hvor mye bedre må det være før appen sier det?» Under dette er forskjellen støy: «X min raskere» (anbefaling.js/reiseTil.js), «raskere hvis du går av her» (raskere.js) og «gå hjem i stedet for buss» (hjemover.js). */
export const GEVINST_SAGT_MIN = 3;

/* «BUSSEN NÆRMER SEG» (v1.218.741, src/bussForhold.js, docs/kjøretøydekning.md). Alle tre er HYPOTESER, ikke kalibrert mot ekte bruk. */
/** Så nær stoppet langs linjeformen (m) regnes bussen som «ved stoppet»; lenger forbi enn dette er den «passert». */
export const BUSS_VED_STOPP_M = 50;
/** Så langt fra Enturs linjeform (m) kan en målt posisjon ligge og fortsatt settes på formen; lenger unna sier vi ingenting (samme tankegang som `snapDist` på tavla). */
export const BUSS_PÅ_FORM_M = 150;
/** «Ingen posisjon fra denne bussen» sies bare når avgangen er innen så mange minutter og linja ellers har fersk posisjon; lenger fram har bussen ikke startet, og vi tier. */
export const BUSS_INGEN_INNEN_MIN = 10;
/** Hypotese (v1.218.745): vanlige avgangsrader får busslinje bare når avgangen går innen så mange minutter, og bare for så mange ulike linjer (ingen spørring vokser med tettheten). */
export const BUSS_RADER_INNEN_MIN = 20;
export const BUSS_MAKS_LINJER = 4;
