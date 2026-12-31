/**
 * REGISTEROPPSLAGET: plattformkode og stopptype fra samme svar (v1.218.800 la til typen; navnet står: ett oppslag, én definisjon).
 * PLATTFORMKODE FRA STOPPESTEDSREGISTERET (v1.218.592). Journey Planner har ofte tom `publicCode` på bussholdeplasser (Utsikten: begge quays tomme),
 * mens registeret (NSR) har Ruters plattformnummer som `privateCode` («1», «2») — det Ruter-appen viser som «Plattform 1». Én henting per stopp
 * (REST read; GraphQL-endepunktet er stengt for oss), husket for økta. Ukjent ≠ ingen: uten svar står raden uten plattform, som før.
 */
import { enturFetch } from './http.js';
import { normaliserStoppType, stoppTypeEtikett } from '../stoppType.js';
import { plattformFaktaFraSvar } from '../plattformFakta.js';

const REST = 'https://api.entur.io/stop-places/v1/read/stop-places/';
const _kode = new Map();   // quayId → kode
const _spurt = new Map();  // stopId → Promise
const _fakta = new Map();  // quayId → { leskur, skilt } (v1.218.801: bare det registeret har oppgitt)
const _type = new Map();   // stopId → stopPlaceType (v1.218.800: samme svar, ingen ekstra forespørsel)

/** Stedets `stopPlaceType` ut av registerets JSON, normalisert (ENUM_NAVN), eller null. Ren. */
export function stoppTypeFraSvar(j) { return normaliserStoppType(j && j.stopPlaceType); }

/** Leskur/holdeplasskilt for plattformen hvis registeret har oppgitt noe (synkron; null ellers — ukjent er ikke «nei»). */
export function plattformFakta(quayId) { return (quayId && _fakta.get(quayId)) || null; }

/** Typen hvis kjent (synkron; null ellers — ikke spurt, ikke svart og «ingen type» er samme tavse svar). */
export function stoppType(stopId) { return (stopId && _type.get(stopId)) || null; }

/** quayId → kode, fra registerets JSON (privateCode.value, ellers publicCode). Ren. */
export function kaiKoderFraSvar(j) {
  const ut = new Map();
  let qs = j && j.quays && j.quays.quayRefOrQuay;
  if (qs && !Array.isArray(qs)) qs = [qs];
  (qs || []).forEach(w => {
    const q = w && (w.Quay || w);
    const kode = q && ((q.publicCode && String(q.publicCode)) || (q.privateCode && q.privateCode.value != null && String(q.privateCode.value)));
    if (q && q.id && kode) ut.set(q.id, kode);
  });
  return ut;
}

/** Koden hvis kjent (synkron; null ellers). */
export function kaiKode(quayId) { return (quayId && _kode.get(quayId)) || null; }

/**
 * SAMLET OMTEGNING (v1.218.808). Rapportert: «appen er hakkete og lite responsiv» etter at stopptype, leskur og retning kom (v800–807): hvert registersvar
 * kalte sin egen «tegn på nytt» (hele tavla / overskriften / avgangsdetaljene), så ved oppstart kom 7–8 fulle omtegninger på ett sekund. Nå samles de:
 * svar som kommer innen UTLØS_MS gir ÉN utløsning per distinkt funksjon (derfor må kallerne sende samme funksjon, ikke en ny pil hver gang), og et svar uten
 * noe synlig nytt (vanlig buss uten kode, leskur eller retning) gir ingen. Én definisjon av «vent og samle».
 */
export const UTLØS_MS = 150;
const _venter = new Map();   // stopId → Set(ferdig) mens svaret er på vei
let _klare = new Set(), _tidtaker = null;
function _planlegg(fnr) {
  for (const f of fnr) _klare.add(f);
  if (_tidtaker || !_klare.size) return;
  _tidtaker = setTimeout(() => { _tidtaker = null; const k = _klare; _klare = new Set(); for (const f of k) { try { f(); } catch { /* én skjerm som feiler stopper ikke de andre */ } } }, UTLØS_MS);
}
/** Henter koder for et stopp, én gang; kaller `ferdig` (samlet, én gang) når noe synlig nytt er kommet. Også en senere `ferdig` for et stopp som er på vei blir kalt. */
export function hentKaiKoder(stopId, ferdig) {
  if (!stopId) return Promise.resolve();
  if (_spurt.has(stopId)) { if (ferdig && _venter.has(stopId)) _venter.get(stopId).add(ferdig); return _spurt.get(stopId); }
  _venter.set(stopId, new Set(ferdig ? [ferdig] : []));
  const p = enturFetch(REST + encodeURIComponent(stopId), { headers: { Accept: 'application/json' } })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => {
      const m = kaiKoderFraSvar(j); m.forEach((v, k) => _kode.set(k, v));
      const t = stoppTypeFraSvar(j); if (t) _type.set(stopId, t);
      const fk = plattformFaktaFraSvar(j); fk.forEach((v, k) => _fakta.set(k, v));
      const synlig = m.size || fk.size || (t && stoppTypeEtikett(t));
      const fnr = _venter.get(stopId); _venter.delete(stopId);
      if (synlig && fnr) _planlegg(fnr);
    })
    .catch(() => { _venter.delete(stopId); });
  _spurt.set(stopId, p);
  return p;
}

/** Bare for tester. */
export function _nullstillKaiKoder() { _kode.clear(); _spurt.clear(); _type.clear(); _fakta.clear(); _venter.clear(); _klare = new Set(); if (_tidtaker) clearTimeout(_tidtaker); _tidtaker = null; }
