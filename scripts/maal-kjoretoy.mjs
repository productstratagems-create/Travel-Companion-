/* MÅLING av Enturs kjøretøyposisjoner (SIRI-VM) — fase 1 av «Bussen nærmer seg» (v1.218.739, docs/kjøretøydekning.md).
 *   node scripts/maal-kjoretoy.mjs [ut-mappe]
 * Spør om ALLE kjøretøy (ingen lineRef), og regner per kodeområde: antall, alder på siste oppdatering (p50/p90), andel med
 * forsinkelsesfelt, og andel `serviceJourney.id` som Journey Planner kjenner igjen (ID-samsvar). Sjekker også om CORS slipper
 * en nettleseropprinnelse inn. Kjøres i GitHub Actions — sandkassen når ikke api.entur.io. Ingen brukerflate leser dette. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ORIGIN as APP_ORIGIN } from '../src/origin.js';   // verten står bare i src/origin.js (tests/origin.test.js)

const KLIENT = 'productstratagems-travel-companion';
const V2 = 'https://api.entur.io/realtime/v2/vehicles/graphql', V1 = 'https://api.entur.io/realtime/v1/vehicles/graphql';
const JP = 'https://api.entur.io/journey-planner/v3/graphql';
const ORIGIN = new URL(APP_ORIGIN).origin;

/** Kodeområde ut av `RUT:Line:74` / `SKY:ServiceJourney:…`. Ren. */
export function kodeområde(v) {
  const kilde = (v && v.line && v.line.lineRef) || (v && v.serviceJourney && v.serviceJourney.id) || (v && v.vehicleId) || '';
  const m = /^([A-Za-z0-9]+):/.exec(kilde);
  return m ? m[1].toUpperCase() : 'UKJENT';
}
export function persentil(tall, p) {
  const a = tall.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return null;
  return a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
}
/** Ren: kjøretøyliste → per kodeområde {antall, alderSek p50/p90, medForsinkelse, utenAvgangsId}. */
export function statistikk(kjøretøy, nåMs) {
  const per = {};
  for (const v of kjøretøy || []) {
    const k = kodeområde(v), s = per[k] || (per[k] = { antall: 0, aldre: [], medForsinkelse: 0, utenAvgangsId: 0 });
    s.antall++;
    const t = v.lastUpdated ? new Date(v.lastUpdated).getTime() : NaN;
    if (Number.isFinite(t)) s.aldre.push(Math.max(0, Math.round((nåMs - t) / 1000)));
    if (v.delay != null) s.medForsinkelse++;
    if (!(v.serviceJourney && v.serviceJourney.id)) s.utenAvgangsId++;
  }
  return Object.fromEntries(Object.entries(per).sort((a, b) => b[1].antall - a[1].antall).map(([k, s]) => [k,
    { antall: s.antall, alderSekP50: persentil(s.aldre, 50), alderSekP90: persentil(s.aldre, 90), andelFriskere60s: s.aldre.length ? +(s.aldre.filter(x => x <= 60).length / s.aldre.length).toFixed(2) : null,
      medForsinkelse: s.medForsinkelse, utenAvgangsId: s.utenAvgangsId }]));
}

const post = (url, query) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': KLIENT }, body: JSON.stringify({ query }) });
const FELT = 'vehicleId lastUpdated bearing speed location{latitude longitude} line{lineRef} serviceJourney{id}';

async function hentAlle() {
  // Stige: v2 med delay → v2 uten → v1. Et ukjent felt gir HTTP 200 med {errors, data:null}, det er ikke «ingen kjøretøy».
  const trinn = [[V2, '{vehicles{' + FELT + ' occupancyStatus delay}}', 'v2+delay'], [V2, '{vehicles{' + FELT + '}}', 'v2'], [V1, '{vehicles{' + FELT + '}}', 'v1']];
  const feil = [];
  for (const [url, q, navn] of trinn) {
    const t0 = Date.now();
    try {
      const r = await post(url, q), tekst = await r.text();
      const j = JSON.parse(tekst);
      if (!r.ok || !j.data || j.errors) { feil.push(navn + ': ' + r.status + ' ' + JSON.stringify(j.errors || '').slice(0, 200)); continue; }
      return { trinn: navn, ms: Date.now() - t0, bytes: Buffer.byteLength(tekst), liste: j.data.vehicles || [], feil };
    } catch (e) { feil.push(navn + ': ' + String(e).slice(0, 120)); }
  }
  return { trinn: null, liste: [], feil };
}

async function idSamsvar(liste, maks = 40) {
  const per = {}; for (const v of liste) { const k = kodeområde(v); (per[k] = per[k] || []).push(v); }
  const ut = {};
  for (const [k, vs] of Object.entries(per)) {
    const prøve = vs.filter(v => v.serviceJourney && v.serviceJourney.id).slice(0, Math.ceil(maks / 8));
    let treff = 0, svar = 0;
    for (const v of prøve) {
      try {
        const r = await post(JP, '{serviceJourney(id:"' + v.serviceJourney.id + '"){id line{publicCode}}}'); const j = await r.json(); svar++;
        if (j && j.data && j.data.serviceJourney && j.data.serviceJourney.id) treff++;
      } catch { /* telles ikke som svar */ }
    }
    ut[k] = { prøvd: prøve.length, svar, kjent: treff };
  }
  return ut;
}

async function cors() {
  try {
    const r = await fetch(V2, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,et-client-name' } });
    return { status: r.status, allowOrigin: r.headers.get('access-control-allow-origin'), allowHeaders: r.headers.get('access-control-allow-headers') };
  } catch (e) { return { feil: String(e).slice(0, 120) }; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ut = process.argv[2] || 'kjoretoy-probe';
  fs.mkdirSync(ut, { recursive: true });
  const nå = Date.now(), alle = await hentAlle();
  const sammendrag = { tidspunkt: new Date(nå).toISOString(), trinn: alle.trinn, ms: alle.ms, bytes: alle.bytes, antallKjøretøy: alle.liste.length,
    feilPåStigen: alle.feil, perKodeområde: statistikk(alle.liste, nå), idSamsvar: alle.liste.length ? await idSamsvar(alle.liste) : {}, cors: await cors() };
  fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(sammendrag, null, 2));
  fs.writeFileSync(ut + '/utvalg.json', JSON.stringify(alle.liste.slice(0, 200), null, 2));
  console.log(JSON.stringify(sammendrag, null, 2));
  if (!alle.liste.length) { console.error('Ingen kjøretøy fra noe trinn: ' + alle.feil.join(' | ')); process.exit(1); }
}
