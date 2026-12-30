/* MÅLING av Valhalla (offentlig demoserver) som map matching-lag — v1.218.790, docs/valhalla-map-matching.md.
 *   node scripts/maal-valhalla-matching.mjs [ut-mappe]
 * Henter en kjent rute (/route, auto), legger støy på punktene og ber /trace_attributes (Meili) om å matche dem tilbake. Måler: finnes endepunktet, CORS,
 * latens (p50/p95) per sporlengde, andel punkter nær den kjente ruta etter matching (treff), og når 429 kommer. Syntetiske spor, ingen brukerdata.
 * Kjøres i GitHub Actions — sandkassen når ikke Valhalla. Ingen brukerflate leser dette. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ORIGIN as APP_ORIGIN } from '../src/origin.js';
import { decodePolyline } from '../src/ui/polyline.js';
import { metresBetween } from '../src/haversine.js';

const BASE = 'https://valhalla1.openstreetmap.de', ORIGIN = new URL(APP_ORIGIN).origin;
const FRA = { lat: 59.9111, lon: 10.7528 }, TIL = { lat: 59.9330, lon: 10.7810 };   // Oslo S → Grünerløkka (kjent veinett)

/** Persentil; null uten tall. Ren. */
export function persentil(tall, p) {
  const a = tall.filter(Number.isFinite).sort((x, y) => x - y);
  return a.length ? a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : null;
}
/** Andel matchede punkter innen `toleranseM` av den kjente linja; null uten punkter («ikke målt», aldri 0). Ren. */
export function treffAndel(matchet, fasit, toleranseM = 15) {
  if (!matchet || !matchet.length || !fasit || !fasit.length) return null;
  const nær = matchet.filter(p => fasit.some(f => metresBetween(p, f) <= toleranseM)).length;
  return +(nær / matchet.length).toFixed(3);
}
/** Ett kall → {ok, status, ms}. 429 og alt utenfor 2xx er IKKE suksess. Ren (fetch injiseres). */
export async function kall(f, url, body, nå = () => Date.now()) {
  const t0 = nå();
  try {
    const r = await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    return { ok: r.ok, status: r.status, ms: nå() - t0, cors: r.headers && r.headers.get ? r.headers.get('access-control-allow-origin') : null, json: r.ok ? await r.json().catch(() => null) : null };
  } catch (e) { return { ok: false, status: 0, ms: nå() - t0, feil: String(e && e.message || e) }; }
}
/** Sammendrag av kall for én sporlengde. Ren. */
export function sammendrag(kallene) {
  const ok = kallene.filter(k => k.ok);
  return { antall: kallene.length, ok: ok.length, rate429: kallene.filter(k => k.status === 429).length, feil: kallene.filter(k => !k.ok && k.status !== 429).length,
    msP50: persentil(ok.map(k => k.ms), 50), msP95: persentil(ok.map(k => k.ms), 95) };
}
const støy = (p, m) => { const r = () => (Math.random() * 2 - 1) * m; return { lat: p.lat + r() / 111_320, lon: p.lon + r() / (111_320 * Math.cos(p.lat * Math.PI / 180)) }; };
const prøv = (pts, n) => Array.from({ length: n }, (_, i) => pts[Math.round(i * (pts.length - 1) / Math.max(1, n - 1))]);

export async function kjør(f = (...a) => fetch(...a), ut = null) {
  const res = { tid: new Date().toISOString(), origin: ORIGIN };
  const rute = await kall(f, BASE + '/route', { locations: [FRA, TIL], costing: 'auto' });
  res.route = { status: rute.status, ms: rute.ms };
  const shape = rute.json && rute.json.trip && rute.json.trip.legs && rute.json.trip.legs[0] && rute.json.trip.legs[0].shape;
  if (!shape) { res.feil = 'fant ikke kjent rute; matching ikke målt'; return res; }
  const fasit = decodePolyline(shape, 6).map(p => (Array.isArray(p) ? { lat: p[0], lon: p[1] } : p));
  res.matching = {};
  for (const n of [10, 30, 60]) for (const sigma of [5, 25]) {
    const kallene = [], treff = [];
    for (let i = 0; i < 5; i++) {
      const spor = prøv(fasit, n).map(p => støy(p, sigma));
      const k = await kall(f, BASE + '/trace_attributes', { shape: spor.map(p => ({ lat: p.lat, lon: p.lon })), costing: 'auto', shape_match: 'map_snap', filters: { attributes: ['matched.point', 'matched.type'], action: 'include' } });
      kallene.push(k); res.cors = res.cors || k.cors || null;
      const mp = k.json && k.json.matched_points;
      if (mp) treff.push(treffAndel(mp.map(p => ({ lat: p.lat, lon: p.lon })), fasit));
    }
    res.matching[`${n}pkt_støy${sigma}m`] = { ...sammendrag(kallene), treffMedian: persentil(treff.filter(x => x != null), 50) };
  }
  // Rate limit: 30 raske kall; når kommer første 429?
  let første429 = null; for (let i = 1; i <= 30 && første429 == null; i++) { const k = await kall(f, BASE + '/trace_attributes', { shape: prøv(fasit, 10).map(p => ({ lat: p.lat, lon: p.lon })), costing: 'auto', shape_match: 'map_snap' }); if (k.status === 429) første429 = i; }
  res.første429Etter = første429;
  if (ut) { fs.mkdirSync(ut, { recursive: true }); fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(res, null, 2)); }
  return res;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) kjør(undefined, process.argv[2] || 'valhalla-matching-probe').then(r => console.log(JSON.stringify(r, null, 2)));
