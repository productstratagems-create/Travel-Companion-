#!/usr/bin/env node
/**
 * Reise (v-reise) i den ekte appen (vite dev, http://127.0.0.1:5199/): skjermbilder av alle sju situasjoner, 390 px, lys og mørk. Sandkassen når ikke Entur/Valhalla; fakta (avganger og reise) settes deterministisk i siden.
 * Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/reise-skjermbilder.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');

const APP = 'http://127.0.0.1:5199/';
async function sett(p, sit) {
  await p.evaluate(async (sit) => {
    const nå = Date.now(), MIN = 60000, iso = m => new Date(nå + m * MIN).toISOString(), klokke = m => { const d = new Date(nå + m * MIN); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const { state } = await import('/src/state.js'), nav = await import('/src/ui/nav.js'), inn = await import('/src/views/reise/inngang.js');
    const { clearJny } = await import('/src/journey.js');
    nav.settReiseIMeny(true); nav.oppdaterNav();
    state.homeLL = { lat: 59.8393, lon: 10.8335 };   // ca. 300 m fra Bogerud
    state.posAt = nå - 3000; state.posAcc = 14; state.posAsked = true; state.gpsError = null; state.view = 'board';
    if (state.jny) clearJny(); state.jny = null;
    const sc = (navn, id, m, lat, lon) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
    const avgang = (m, kode, mot, mode, farge) => ({ expectedDepartureTime: iso(m), aimedDepartureTime: iso(m), destinationDisplay: { frontText: mot }, quay: { publicCode: 'B' }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sc('Bogerud', 'NSR:StopPlace:1', m, 59.8365, 10.8335), sc('Ryen', 'NSR:StopPlace:4', m + 6, 59.8991, 10.8001), sc('Helsfyr', 'NSR:StopPlace:2', m + 14, 59.9114, 10.7987), sc(mot, 'NSR:StopPlace:3', m + 24, 59.9111, 10.7528)] } });
    const kalls = [avgang(8, '300', 'Jernbanetorget', 'bus', 'e60000'), avgang(14, '300', 'Jernbanetorget', 'bus', 'e60000'), avgang(11, '67', 'Skøyen', 'bus', 'e60000'), avgang(19, '77', 'Majorstuen', 'bus', 'e60000')];
    const leg = (kode, farge, mode, mot, fra, til, d0, a0, q, gå, lat, lon) => ({ lineCode: kode, lineBg: '#' + farge, lineFg: '#fff', mode, frontText: mot, fromStation: fra, toStation: til, journeyId: 'SJ:' + kode, depTime: { time: iso(d0), clk: klokke(d0) }, arrTime: { time: iso(a0), clk: klokke(a0) }, quay: q, gåEtter: gå, blisittende: false, stops: [] });
    const legs = (t) => [leg('300', 'e60000', 'bus', 'Jernbanetorget', 'Bogerud', 'Helsfyr', t + 6, t + 20, 'B', 3), leg('5', 'ec700c', 'metro', 'Vestli', 'Helsfyr', 'Jernbanetorget', t + 25, t + 40, '2', null)];
    const jny = (t) => ({ dest: 'Jernbanetorget', from: 'Bogerud', boardedAt: nå, arrival: { time: iso(t + 40), clk: klokke(t + 40) }, _toLat: 59.9111, _toLon: 10.7528, legs: legs(t) });
    // t: forskyv reisen slik at «nå» treffer ønsket fase
    const fase = { APPROACHING: 0, ONBOARD: -10, TRANSFER: -22, ARRIVING: -37, COMPLETED: -46 };
    if (fase[sit] !== undefined) state.jny = jny(fase[sit]);
    nav.navTo('v-reise'); window._reise.start();
    await new Promise(r => setTimeout(r, 1800));   // avgangene hentes av appen selv (Entur-svaret er stubbet i noden)
    if (sit === 'SELECTED') { await new Promise(r => setTimeout(r, 300)); document.querySelector('#rs-alt .rs-rad').click(); }
  }, sit);
  await p.waitForTimeout(1500);
}

const b = await chromium.launch(), ut = {};
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, permissions: ['geolocation'], geolocation: { latitude: 59.8393, longitude: 10.8335, accuracy: 14 } }), p = await ctx.newPage();
await p.addInitScript(() => { try { localStorage.setItem('__activeProfile', 'default'); } catch {} });
  await p.route(/entur\.io|geocoder|valhalla|geonorge/, r => r.abort());   // deterministisk: ingen ekte nett
  // ...unntatt to stubbede Entur-svar (nærmeste stopp og avganger), slik at appens EGEN henting fyller visningen (registreres etter abort-regelen: sist registrert vinner).
  const iso0 = m => new Date(Date.now() + m * 60000).toISOString();
  const sc0 = (navn, id, m, lat, lon) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso0(m), expectedDepartureTime: iso0(m), aimedArrivalTime: iso0(m), expectedArrivalTime: iso0(m) });
  const avg0 = (m, kode, mot, mode, farge) => ({ expectedDepartureTime: iso0(m), aimedDepartureTime: iso0(m), destinationDisplay: { frontText: mot }, quay: { publicCode: 'B' }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sc0('Bogerud', 'NSR:StopPlace:1', m, 59.8365, 10.8335), sc0('Ryen', 'NSR:StopPlace:4', m + 6, 59.8991, 10.8001), sc0('Helsfyr', 'NSR:StopPlace:2', m + 14, 59.9114, 10.7987), sc0(mot, 'NSR:StopPlace:3', m + 24, 59.9111, 10.7528)] } });
  await p.route(/geocoder\/v1\/reverse/, r => r.fulfill({ json: { features: [{ properties: { name: 'Bogerud', id: 'NSR:StopPlace:1', category: ['onstreetBus'] }, geometry: { coordinates: [10.8335, 59.8365] } }] } }));
  await p.route(/journey-planner/, r => r.fulfill({ json: { data: { stopPlace: { name: 'Bogerud', estimatedCalls: [avg0(8, '300', 'Jernbanetorget', 'bus', 'e60000'), avg0(14, '300', 'Jernbanetorget', 'bus', 'e60000'), avg0(11, '67', 'Skøyen', 'bus', 'e60000'), avg0(19, '77', 'Majorstuen', 'bus', 'e60000'), avg0(12, '3', 'Stortinget', 'metro', 'ec700c')] } } } }));
await p.goto(APP); await p.waitForSelector('#v-reise', { state: 'attached' }); await p.waitForTimeout(1200);
await sett(p, 'DISCOVER');
const OUT = '/tmp/claude-0/-home-user/18688362-dda1-5039-af32-40c4f36222a7/scratchpad/kort';
fs.mkdirSync(OUT, { recursive: true });
await p.waitForTimeout(800);
const mål = () => p.evaluate(() => { const a = document.getElementById('rk-ark'), n = document.getElementById('app-nav'); const r = e => e && (b => ({ top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }))(e.getBoundingClientRect()); return { ark: r(a), nav: r(n), hode: r(document.getElementById('rs-hode')), kart: r(document.getElementById('rs-kart')), topp: r(document.getElementById('rk-topp')), klasse: document.getElementById('v-reise').className, h: getComputedStyle(document.getElementById('v-reise')).getPropertyValue('--rk-h') }; });
console.log('START', JSON.stringify(await mål()));
await p.screenshot({ path: OUT + '/discover-mork.png' });
// FLIMMER: prøv sampling i 3 s ved ulike høyder
for (const h of ['168', '250', '300', '420']) {
  await p.evaluate(async h => { (await import('/src/storage.js')).storage.set('t.reisekortH', h); }, h);
  await p.evaluate(async () => { const nav = await import('/src/ui/nav.js'); nav.navTo('v-board'); nav.navTo('v-reise'); window._reise.start(); });
  await p.waitForTimeout(600);
  const s = new Set(); for (let i = 0; i < 25; i++) { s.add(JSON.stringify((({ ark, topp }) => [ark && ark.h, topp && topp.h])(await mål()))); await p.waitForTimeout(120); }
  console.log('FLIMMER-SAMPLING h=' + h, [...s].join(' | '), (await mål()).klasse); await p.screenshot({ path: OUT + '/h' + h + '-mork.png' });
}
await p.evaluate(async () => (await import('/src/storage.js')).storage.set('t.reisekortH', '420'));
await p.evaluate(async () => { const nav = await import('/src/ui/nav.js'); nav.navTo('v-board'); nav.navTo('v-reise'); window._reise.start(); }); await p.waitForTimeout(900);
await p.screenshot({ path: OUT + '/halv-mork.png' });
// drag handle opp
const hb = await p.locator('#rk-handle').boundingBox(); await p.touchscreen.tap(10, 10).catch(() => {});
await p.mouse.move(hb.x + hb.width / 2, hb.y + 10); await p.mouse.down(); await p.mouse.move(hb.x + hb.width / 2, hb.y - 150, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
console.log('ETTER DRAG OPP', JSON.stringify(await mål())); await p.screenshot({ path: OUT + '/dratt-opp-mork.png' });
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/dratt-opp-lys.png' });
await b.close();
