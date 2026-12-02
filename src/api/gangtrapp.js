/**
 * GANGTRAPPEN for opplevelsespakker. Valhalla (offentlig demo-server) er den dårligste lenken i kjeden: `fetchWalkRoute` svarer null for ALT (429, 5xx, tidsavbrudd,
 * nettfeil og «ingen sti nær stedet»), og én manglende gangrute stopper hele turen. Her skilles årsakene, og trappen er:
 *   1. Valhalla — maks 3 samtidige kall; ett gjentak (kort pause) ved 429/5xx/tidsavbrudd/nettfeil.
 *   2. «Ingen sti nær stedet» (HTTP 400, feilkode 171): samme kall med snap-radius (stedet ligger ikke ved en sti — tjern, topp). Gangen er da til nærmeste sti (`kilde: 'valhalla-radius'`).
 *   3. Entur gangrute (`entur(fra, til)` → punkter), som reserve for resten av appen (walkApproach/approach/gangTilStopp).
 *   4. Ellers `{ status: 'mangler', årsak }` — aldri en påstått avstand (ingen luftlinje).
 * Ren: `fetch`, `entur`, `sov` og `signal` injiseres. Svar: { status:'ok', polylinje, kilde } | { status:'mangler', årsak } med årsak ∈ RATE, INGEN_STI, TIDSAVBRUDD, NETT, ANNET, AVBRUTT.
 */
import { decodePolyline } from '../ui/polyline.js';
import { WALK_COSTING } from './route.js';

export const GANGRUTE_ÅRSAKER = Object.freeze(['RATE', 'INGEN_STI', 'TIDSAVBRUDD', 'NETT', 'ANNET', 'AVBRUTT']);
const URL_VALHALLA = 'https://valhalla1.openstreetmap.de/route', SNAP_RADIUS_M = 300;

export function lagGangtrapp({ fetch: f = (...a) => globalThis.fetch(...a), entur = null, signal = null, maksSamtidig = 3, ventMs = 700, sov = ms => new Promise(r => setTimeout(r, ms)), timeoutMs = 10_000, url = URL_VALHALLA } = {}) {
  // Samtidighetsgrense: køen slipper inn maks `maksSamtidig` kall om gangen.
  let aktive = 0; const kø = [];
  const medPlass = fn => new Promise((res, rej) => { const kjør = () => { aktive++; Promise.resolve().then(fn).then(res, rej).finally(() => { aktive--; const neste = kø.shift(); if (neste) neste(); }); }; if (aktive < maksSamtidig) kjør(); else kø.push(kjør); });

  const valhalla = (fra, til, radius) => medPlass(async () => {
    if (signal && signal.aborted) return { feil: 'AVBRUTT' };
    const loc = p => ({ lat: p.lat, lon: p.lon, ...(radius ? { radius } : {}) });
    try {
      const r = await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locations: [loc(fra), loc(til)], costing: 'pedestrian', costing_options: { pedestrian: WALK_COSTING } }), signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined });
      if (r.ok) { const d = await r.json().catch(() => null), shape = d && d.trip && d.trip.legs && d.trip.legs[0] && d.trip.legs[0].shape, pts = shape ? decodePolyline(shape, 6) : []; return pts.length >= 2 ? { pts } : { feil: 'ANNET' }; }
      if (r.status === 429) return { feil: 'RATE', gjenta: true };
      if (r.status >= 500) return { feil: 'ANNET', gjenta: true };
      const d = await r.json().catch(() => null);
      if (r.status === 400 && d && (d.error_code === 171 || /no suitable edges/i.test(String(d.error || '')))) return { feil: 'INGEN_STI' };
      return { feil: 'ANNET' };
    } catch (e) { return e && (e.name === 'TimeoutError' || e.name === 'AbortError') && !(signal && signal.aborted) ? { feil: 'TIDSAVBRUDD', gjenta: true } : { feil: signal && signal.aborted ? 'AVBRUTT' : 'NETT', gjenta: !(signal && signal.aborted) }; }
  });
  const ok = (pts, kilde) => ({ status: 'ok', polylinje: pts, kilde }), mangler = årsak => ({ status: 'mangler', årsak });

  return async function gå(fra, til) {
    let r = await valhalla(fra, til, 0);   // avbrutt signal gir { feil: 'AVBRUTT' } uten kall (sjekkes i valhalla())
    if (r.pts) return ok(r.pts, 'valhalla');
    if (r.gjenta && !(signal && signal.aborted)) { await sov(ventMs); r = await valhalla(fra, til, 0); if (r.pts) return ok(r.pts, 'valhalla'); }
    if (r.feil === 'INGEN_STI') { const s = await valhalla(fra, til, SNAP_RADIUS_M); if (s.pts) return ok(s.pts, 'valhalla-radius'); if (s.feil !== 'INGEN_STI') r = s; }
    if (entur && !(signal && signal.aborted)) { try { const pts = await entur(fra, til); if (Array.isArray(pts) && pts.length >= 2) return ok(pts, 'entur'); } catch { /* reserven feilet også */ } }
    return mangler(r.feil || 'ANNET');
  };
}
