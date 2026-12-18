/**
 * PLATTFORMKODE FRA STOPPESTEDSREGISTERET (v1.218.592). Journey Planner har ofte tom `publicCode` på bussholdeplasser (Utsikten: begge quays tomme),
 * mens registeret (NSR) har Ruters plattformnummer som `privateCode` («1», «2») — det Ruter-appen viser som «Plattform 1». Én henting per stopp
 * (REST read; GraphQL-endepunktet er stengt for oss), husket for økta. Ukjent ≠ ingen: uten svar står raden uten plattform, som før.
 */
import { enturFetch } from './http.js';

const REST = 'https://api.entur.io/stop-places/v1/read/stop-places/';
const _kode = new Map();   // quayId → kode
const _spurt = new Map();  // stopId → Promise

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
    .then(j => { const m = kaiKoderFraSvar(j); m.forEach((v, k) => _kode.set(k, v)); if (m.size && ferdig) ferdig(); })
    .catch(() => {});
  _spurt.set(stopId, p);
  return p;
}

/** Bare for tester. */
export function _nullstillKaiKoder() { _kode.clear(); _spurt.clear(); }
