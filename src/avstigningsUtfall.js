/**
 * AVSTIGNINGSUTFALL (v1.218.636, docs/beslutningsmotor.md §5 steg 3): gikk du sannsynligvis av ved det anbefalte stoppet, et annet stopp, eller vet vi ikke?
 * Bestilt: «det må appen avgjøre basert på GPS-posisjonsmålinger og estimering av bevegelseshastighet» — kombinert med turens stopp, rutelinja, tiden og hva du gjør etterpå.
 *
 * Fem uavhengige signaler (hvert genereres fra sporet, ingen gjettes):
 *   fartsovergang  kjørefart (≥ FART_KJØRETØY_MIN) som ender i gangfart (median ≤ FART_GANG_MAKS, ≥ MIN_GÅ_FIKSER fikser). SISTE overgang teller: et opphold ved et mellomstopp og kjøring videre er ikke avstigning.
 *   stopp-nær      overgangen skjer nærmere et stopp på turen enn AVSTIGNING_MAKS_M (api/avstigning.js)
 *   forlot-ruta    sporet har forlatt rutelinja ved samme stopp (api/avstigning.js, modus `brudd`)
 *   tid            overgangen er innen ±TID_VINDU_MIN av stoppets anløpstid (bare når stoppet har `tid`)
 *   går-videre     du går ≥ GÅR_VIDERE_S etter overgangen, eller en ny tur starter innen NY_TUR_MAKS_MIN (bytte)
 * REGEL: ≥ 2 signaler, hvorav fartsovergang eller forlot-ruta, peker på samme stopp. Det er anbefalt → `fulgt-sannsynlig`; et annet → `annet-sannsynlig`. Ellers `ukjent` med grunn. Aldri fra ett signal alene.
 * «Ukjent» er normaltilfellet i tunnel/T-bane/bygd med få fikser — ikke en mislykket anbefaling. Alle tall er HYPOTESER, ikke målt på ekte turer. Resultatet har ingen koordinater.
 * Ren: tar spor og turens stopp, ingen state, DOM, lagring eller klokke. Ikke koblet til noen skjerm eller til regnskapet ennå.
 */
import { avstigningFraStopp, AVSTIGNING_MAKS_M } from './api/avstigning.js';
import { metresBetween } from './haversine.js';

// Ferdsel- og bevegelsesmodulene har bevisst ingen konsument i src (isolasjonstestene deres): tallene står her og er bundet til dem av tests/avstigningsUtfall.test.js.
export const FART_KJØRETØY_MIN = 4.5;       // m/s (≈ 16 km/h) = KJØRETØY_NED i ferdsel
export const FART_GANG_MAKS = 2.6;          // m/s = GANGE_OPP i ferdsel
export const ACC_MAKS_M = 50;               // = BEVEGELSE_MAKS_ACC_M i bevegelse
export const MIN_FIKSER_UTFALL = 6;                  // brukbare fikser i sporet
export const MIN_GÅ_FIKSER = 3;                      // fikser i gangfart etter overgangen
export const GÅR_VIDERE_S = 30;                      // hypotese
export const NY_TUR_MAKS_MIN = 10;                   // hypotese
export const TID_VINDU_MIN = 3;                      // hypotese
const MAKS_HULL_S = 120;                             // lengre hull mellom to fikser gir ingen fartsmåling

const ok = f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && Number.isFinite(f.at) && !(Number.isFinite(f.acc) && f.acc > ACC_MAKS_M);
const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const ukjent = grunn => ({ kategori: 'ukjent', stopp: null, konfidens: 'ingen', signaler: [], grunn, begrunnelse: 'Vi vet ikke hvor du gikk av (' + grunn + ').' });
const samme = (a, b) => !!a && !!b && (a.id && b.id ? a.id === b.id : !!a.name && a.name === b.name);

/**
 * OBSERVERT AVSTIGNING (v1.218.637): hvor gikk du av, uten å sammenligne med noen anbefaling? Samme fem signaler og samme regel som `avstigningsUtfall`; brukes til regnskapet når ingen avstigning var anbefalt.
 * @returns {{kategori:'observert'|'ukjent', stopp:{id,name,dist}|null, konfidens:'høy'|'middels'|'ingen', signaler:string[], grunn?:string, _T?:object}}
 */
export function observertAvstigning({ stopp, spor, nyTurTid = null } = {}) {
  const st = (stopp || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!st.length) return ukjent('ingen-stopp');
  const f = (spor || []).filter(ok).sort((a, b) => a.at - b.at);
  if (f.length < MIN_FIKSER_UTFALL) return ukjent('for-få-fikser');

  // Fart per segment (fiks j-1 → j); null ved hull eller ingen tid.
  const v = f.map((p, j) => { if (!j) return null; const dt = (p.at - f[j - 1].at) / 1000; return dt > 0 && dt <= MAKS_HULL_S ? metresBetween(f[j - 1], p) / dt : null; });
  let sist = -1;
  v.forEach((x, j) => { if (x != null && x >= FART_KJØRETØY_MIN) sist = j; });
  const hale = sist >= 0 ? v.slice(sist + 1).filter(x => x != null) : [];
  const fart = sist >= 0 && hale.length >= MIN_GÅ_FIKSER && median(hale) <= FART_GANG_MAKS;
  const P = fart ? f[sist] : null;

  const brudd = avstigningFraStopp(st, f, 'brudd');
  let T = null;
  if (P) {
    let best = null;
    st.forEach(s => { const d = metresBetween(P, s); if (!best || d < best.dist) best = { ...s, dist: d }; });
    T = best && best.dist <= AVSTIGNING_MAKS_M ? best : null;
    if (T && brudd && !samme(brudd, T)) return ukjent('signalene-spriker');
  } else if (brudd) T = brudd;
  if (!T) return ukjent(fart ? 'ingen-stopp-nær' : 'ingen-overgang');

  const signaler = [];
  if (fart) signaler.push('fartsovergang');
  signaler.push('stopp-nær');
  if (brudd && samme(brudd, T)) signaler.push('forlot-ruta');
  if (P && Number.isFinite(T.tid) && Math.abs(P.at - T.tid) <= TID_VINDU_MIN * 60_000) signaler.push('tid');
  const slutt = f[f.length - 1].at, fra = P ? P.at : null;
  if (P && (slutt - fra) / 1000 >= GÅR_VIDERE_S) signaler.push('går-videre');
  else if (fra != null && Number.isFinite(nyTurTid) && nyTurTid >= fra && nyTurTid - fra <= NY_TUR_MAKS_MIN * 60_000) signaler.push('går-videre');

  const bærer = signaler.includes('fartsovergang') || signaler.includes('forlot-ruta');
  if (signaler.length < 2 || !bærer) return ukjent('for-få-signaler');
  return { kategori: 'observert', stopp: { id: T.id || null, name: T.name || null, dist: Math.round(T.dist) }, konfidens: signaler.length >= 3 ? 'høy' : 'middels', signaler, _T: T };
}

/**
 * @param {{stopp:Array<{id,name,lat,lon,tid?}>, spor:Array<{lat,lon,at,acc?}>, anbefalt:{id,name}|null, nyTurTid?:number|null}} inn  spor eldst først, `at`/`tid`/`nyTurTid` i ms
 * @returns {{kategori:'fulgt-sannsynlig'|'annet-sannsynlig'|'ukjent', stopp:{id,name,dist}|null, konfidens:'høy'|'middels'|'lav'|'ingen', signaler:string[], grunn?:string, begrunnelse:string}}
 */
export function avstigningsUtfall({ stopp, spor, anbefalt, nyTurTid = null } = {}) {
  if (!anbefalt || !(stopp || []).length) return ukjent('ingen-anbefaling-eller-stopp');
  const o = observertAvstigning({ stopp, spor, nyTurTid });
  if (o.kategori !== 'observert') return o;
  const fulgt = samme(o._T, anbefalt);
  const { _T, ...rest } = o;
  return {
    ...rest, kategori: fulgt ? 'fulgt-sannsynlig' : 'annet-sannsynlig',
    begrunnelse: 'Du gikk sannsynligvis av ved ' + (o.stopp.name || 'et stopp') + (fulgt ? '' : ', ikke ved ' + (anbefalt.name || 'anbefalt stopp')) + ' (' + o.signaler.join(', ') + ').',
  };
}
