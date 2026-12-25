/**
 * TJENESTEDØGNET ETTER MIDNATT (v1.218.424). Rapportert (Underveis kl. 00:01): «24T 56M til ankomst» for en tur som går 00:33 i natt. `serviceJourney(id){estimatedCalls{…}}` uten `date` gir
 * kallene for DAGENS tjenestedøgn; en tur etter midnatt hører til GÅRSDAGENS døgn, så kallene kom for neste natt: +24 t. Regelen: svarene må ligge nær «nå» (en reise du sporer er
 * innen noen timer); gjør de ikke det, spør på nytt med i går og i morgen og bruk det som stemmer. Ren der det går; `medTjenestedato` tar spørringen som parameter.
 */
const H = 3600e3;
export const VINDU_FØR_MS = 8 * H, VINDU_ETTER_MS = 16 * H;

const _tider = k => [k && k.expectedDepartureTime, k && k.aimedDepartureTime, k && k.expectedArrivalTime, k && k.aimedArrivalTime].filter(Boolean).map(t => Date.parse(t)).filter(Number.isFinite);

/** Ligger minst ett kall innen vinduet rundt nå? Ren. */
export function stemmerMedNå(kall, nå) {
  return (kall || []).some(k => _tider(k).some(t => t >= nå - VINDU_FØR_MS && t <= nå + VINDU_ETTER_MS));
}

const _oslo = ms => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
/** Datoene som prøves etter «ingen dato»: i går først (turer etter midnatt), så i morgen. Norsk kalenderdato. Ren. */
export function datoKandidater(nå) { return [_oslo(nå - 24 * H), _oslo(nå + 24 * H)]; }

/**
 * @param {(dato:string|null)=>Promise<Array|null>} hent spørringen; `null` = uten dato (som før)
 * @param {number} nå
 * @param {(dato:string)=>void} [rettet] kalles når en annen dato ble brukt
 */
export async function medTjenestedato(hent, nå, rettet) {
  const første = await hent(null);
  // TOMT SVAR ER OGSÅ «STEMMER IKKE» (v1.218.705): en tur etter midnatt finnes ikke i dagens døgn (logg 26. des 00:35: «kall i turen 0»); da prøves i går og i morgen. Feil/null (nett) gir ingen ekstra spørringer.
  if (!første || stemmerMedNå(første, nå)) return første;
  for (const dato of datoKandidater(nå)) {
    let kall = null;
    try { kall = await hent(dato); } catch { /* en dato Entur ikke tar: prøv neste */ }
    if (kall && kall.length && stemmerMedNå(kall, nå)) { if (rettet) rettet(dato); return kall; }
  }
  return første;   // ingenting stemmer bedre: som før
}
