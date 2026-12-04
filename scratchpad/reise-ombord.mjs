#!/usr/bin/env node
/**
 * Delt «hvor er du i trafikken»-tilstand, målt i den ekte appen (vite dev, http://127.0.0.1:5199/):
 * geolokasjon-emulering flytter telefonen langs en stubbet rute (18 m/s) mens appen står i REISE (ikke Auto-reise). Entur er stubbet (nærmeste stopp + avganger med turens estimatedCalls).
 * Måler: når dommen blir «ombord», hvilken linje, om lås/ved/neste finnes, og antall Entur-kall. Krever: npx vite --port 5199 --host 127.0.0.1
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/';
const A = { lat: 59.8365, lon: 10.8335 }, B = { lat: 59.8991, lon: 10.8001 }, C = { lat: 59.9114, lon: 10.7987 }, D = { lat: 59.9111, lon: 10.7528 };
const FART = 18, avst = (p, q) => Math.hypot((q.lat - p.lat) * 111_320, (q.lon - p.lon) * 55_800);
const T0 = Date.now() + 15_000;   // bussen er ved stopp A om 15 s
const tid = (m) => new Date(m).toISOString();
const tA = T0, tB = tA + avst(A, B) / FART * 1000, tC = tB + avst(B, C) / FART * 1000, tD = tC + avst(C, D) / FART * 1000;
const sc = (navn, id, p, ms) => ({ quay: { publicCode: '1', stopPlace: { id, name: navn, latitude: p.lat, longitude: p.lon } }, aimedDepartureTime: tid(ms), expectedDepartureTime: tid(ms), aimedArrivalTime: tid(ms), expectedArrivalTime: tid(ms) });
const kall = () => [{ expectedDepartureTime: tid(tA), aimedDepartureTime: tid(tA), destinationDisplay: { frontText: 'Jernbanetorget' }, quay: { publicCode: 'B' }, realtime: true,
  serviceJourney: { id: 'SJ:T1', line: { publicCode: '300', id: 'RUT:Line:300', transportMode: 'bus', presentation: { colour: 'e60000', textColour: 'ffffff' } }, estimatedCalls: [sc('Bogerud', 'NSR:StopPlace:1', A, tA), sc('Ryen', 'NSR:StopPlace:4', B, tB), sc('Helsfyr', 'NSR:StopPlace:2', C, tC), sc('Jernbanetorget', 'NSR:StopPlace:3', D, tD)] } }];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, permissions: ['geolocation'], geolocation: { latitude: A.lat, longitude: A.lon, accuracy: 10 } }), p = await ctx.newPage();
await p.addInitScript(() => { try { localStorage.setItem('__activeProfile', 'default'); } catch {} });
let enturKall = 0;
await p.route(/entur\.io|geocoder|valhalla|geonorge/, r => r.abort());
await p.route(/geocoder\/v1\/reverse/, r => { enturKall++; r.fulfill({ json: { features: [{ properties: { name: 'Bogerud', id: 'NSR:StopPlace:1', category: ['onstreetBus'] }, geometry: { coordinates: [A.lon, A.lat] } }] } }); });
await p.route(/journey-planner/, r => { enturKall++; r.fulfill({ json: { data: { stopPlace: { name: 'Bogerud', estimatedCalls: kall() } } } }); });
await p.goto(APP); await p.waitForSelector('#v-reise', { state: 'attached' }); await p.waitForTimeout(1200);
await p.evaluate(async () => { const nav = await import('/src/ui/nav.js'); nav.settReiseIMeny(true); nav.oppdaterNav(); nav.navTo('v-reise'); window._reise.start(); });
const les = () => p.evaluate(async () => { const T = await import('/src/ombordTilstand.js'), s = T.hent(); const { state } = await import('/src/state.js'); return s ? { vy: state.view, dom: s.dom.kind, grunn: s.dom.grunn, lås: s.lås && (s.lås.linje + ' ' + s.lås.kilde), ved: s.påLinja && s.påLinja.ved && s.påLinja.ved.name, neste: s.påLinja && s.påLinja.neste && s.påLinja.neste.name, fiks: (state.posTrail || []).length, lang: (state.posTrailLang || []).length } : null; });
const ut = { forløp: [] }; let først = null;
const ruteLinje = [A, B, C, D], pos = (m) => { let rest = m; for (let i = 0; i < ruteLinje.length - 1; i++) { const d = avst(ruteLinje[i], ruteLinje[i + 1]); if (rest <= d) { const f = rest / d; return { lat: ruteLinje[i].lat + f * (ruteLinje[i + 1].lat - ruteLinje[i].lat), lon: ruteLinje[i].lon + f * (ruteLinje[i + 1].lon - ruteLinje[i].lon) }; } rest -= d; } return D; };
const start = Date.now(); while (Date.now() < T0) await p.waitForTimeout(250);
let kallVedHypotese = null, fulgt = null, fulgtSkjerm = null;
for (let s = 0; s <= 150; s++) {
  const m = Math.max(0, (Date.now() - T0) / 1000 * FART), q = pos(m); await ctx.setGeolocation({ latitude: q.lat, longitude: q.lon, accuracy: 10 });
  await p.waitForTimeout(1000);
  if (kallVedHypotese === null && await p.evaluate(() => !document.getElementById('rs-hypotese').hidden)) kallVedHypotese = { s, entur: enturKall };
  if (kallVedHypotese && fulgt === null && s >= kallVedHypotese.s + 8) { await p.screenshot({ path: 'scratchpad/ombord-hypotese.png' }); await p.click('[data-følg]'); fulgt = s; ut.poll = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(300); ut.poll.push(await p.evaluate(async () => { const { state } = await import('/src/state.js'); return (state.jny ? 'jny:' + state.view : 'ingen:' + state.view) + (document.querySelector('.rs-melding') ? ' melding:' + document.querySelector('.rs-melding').textContent : ''); })); } }
  if (s % 15 === 0) { const x = await les(); ut.forløp.push({ s, ...x, reise: await p.evaluate(async () => { const { state } = await import('/src/state.js'); return { jny: !!state.jny, situasjon: window._reise.tilstand().situasjon, hypotesePå: !document.getElementById('rs-hypotese').hidden, foran: document.getElementById('rs-foran').hidden ? null : document.getElementById('rs-foran').innerText.replace(/\n+/g, ' | ').slice(0, 140) }; }) }); if (!først && x && x.dom === 'ombord') først = s; }
}
ut.hypoteseFørst = kallVedHypotese; ut.enturKallEtterHypotese = kallVedHypotese ? enturKall - kallVedHypotese.entur : null;
ut.hypoteseTekst = await p.evaluate(() => document.getElementById('rs-hypotese').innerText.replace(/\n+/g, ' | '));
await p.screenshot({ path: 'scratchpad/ombord-hypotese.png' });
ut.fulgtVedSekund = fulgt;
await p.click('#rs-ark-handle'); await p.click('#rs-ark-handle'); await p.waitForTimeout(500); await p.screenshot({ path: 'scratchpad/ombord-foran.png' });
ut.sekunderTilOmbord = først; ut.enturKall = enturKall; ut.sluttstatus = await les();
console.log(JSON.stringify(ut, null, 1)); await b.close();
