/**
 * REGISTEROPPSLAGET: plattformkode og stopptype fra samme svar (v1.218.800 la til typen; navnet står: ett oppslag, én definisjon).
 * PLATTFORMKODE FRA STOPPESTEDSREGISTERET (v1.218.592). Journey Planner har ofte tom `publicCode` på bussholdeplasser (Utsikten: begge quays tomme),
 * mens registeret (NSR) har Ruters plattformnummer som `privateCode` («1», «2») — det Ruter-appen viser som «Plattform 1». Én henting per stopp
 * (REST read; GraphQL-endepunktet er stengt for oss), husket for økta. Ukjent ≠ ingen: uten svar står raden uten plattform, som før.
 */
import { enturFetch } from './http.js';
import { normaliserStoppType } from '../stoppType.js';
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

/** Henter koder for et stopp, én gang; kaller `ferdig` når nye koder er kommet. */
export function hentKaiKoder(stopId, ferdig) {
  if (!stopId || _spurt.has(stopId)) return _spurt.get(stopId) || Promise.resolve();
  const p = enturFetch(REST + encodeURIComponent(stopId), { headers: { Accept: 'application/json' } })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => { const m = kaiKoderFraSvar(j); m.forEach((v, k) => _kode.set(k, v)); const t = stoppTypeFraSvar(j); if (t) _type.set(stopId, t); const fk = plattformFaktaFraSvar(j); fk.forEach((v, k) => _fakta.set(k, v)); if ((m.size || t || fk.size) && ferdig) ferdig(); })
    .catch(() => {});
  _spurt.set(stopId, p);
  return p;
}

/** Bare for tester. */
export function _nullstillKaiKoder() { _kode.clear(); _spurt.clear(); _type.clear(); _fakta.clear(); }
