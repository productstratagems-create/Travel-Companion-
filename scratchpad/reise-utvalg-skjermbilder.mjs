#!/usr/bin/env node
/** Reise steg 1 (utvalg fra Auto-tavle/Auto-reise) i den ekte appen: DISCOVER med retningsknapper, sortering, «dit du pleier nå», kartfilter-merknad. 390 px, lys og mørk. Krever vite dev på :5199. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/', UT = 'docs/reise/skjermbilder'; fs.mkdirSync(UT, { recursive: true });

async function sett(p, variant) {
  await p.evaluate(async (variant) => {
    const nå = Date.now(), MIN = 60000, iso = m => new Date(nå + m * MIN).toISOString();
    const { state } = await import('/src/state.js'), nav = await import('/src/ui/nav.js'), inn = await import('/src/views/reise/inngang.js'), { storage } = await import('/src/storage.js'), { groupDirections } = await import('/src/views/auto.js');
    nav.settReiseIMeny(true); nav.oppdaterNav();
    const her = { lat: 59.8493, lon: 10.8297 }; state.homeLL = { ...her }; state.posAt = nå - 3000; state.posAcc = 14; state.posAsked = true; state.gpsError = null; state.view = 'board'; state.jny = null;
    const sp = (navn, id, lat, lon, m) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
    const MOT = [['Ryen', 'NSR:StopPlace:R', 59.8991, 10.8001], ['Helsfyr', 'NSR:StopPlace:H', 59.9114, 10.7987], ['Majorstuen', 'NSR:StopPlace:M', 59.9298, 10.7137]], BORT = [['Skullerud', 'NSR:StopPlace:S', 59.8363, 10.8399], ['Bogerud', 'NSR:StopPlace:B', 59.82, 10.85]], VEST = [['Bergkrystallen', 'NSR:StopPlace:BK', 59.9, 10.9]];
    const avg = (m, kode, mode, mot, via, farge, q) => ({ expectedDepartureTime: iso(m), aimedDepartureTime: iso(m), destinationDisplay: { frontText: mot }, quay: { publicCode: q }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sp('Mortensrud', 'NSR:StopPlace:MO', her.lat, her.lon, m), ...via.map(([n, i, la, lo], k) => sp(n, i, la, lo, m + 4 * (k + 1)))] } });
    const kalls = [avg(9, '3', 'metro', 'Majorstuen', MOT, 'ec700c', '1'), avg(18, '3', 'metro', 'Majorstuen', MOT, 'ec700c', '1'), avg(14, '2', 'metro', 'Ellingsrudåsen', VEST, 'ec700c', '2'), avg(12, '77', 'bus', 'Skullerud', BORT, 'e60000', 'A'), avg(17, '74', 'bus', 'Skullerud', BORT, 'e60000', 'B')];
    const D = inn._discoverTilstand(); D.hentet = nå; D.fra = { ...her }; D.status = 'ok';
    const raw = groupDirections(kalls, nå), rader = raw.map(r => { const l = r.lines[0]; return { id: 'NSR:StopPlace:MO|' + r.frontText + '|' + l.code, linje: { code: l.code, bg: '#' + l.colour, fg: 'ffffff', mode: l.mode }, mot: r.frontText, nesteMs: r.nextMs, flereMs: (r.alleTider || r.times || []).slice(), call: r.call, raw: r }; });
    D.stopp = [{ id: 'NSR:StopPlace:MO', navn: 'Mortensrud', lat: her.lat, lon: her.lon, rader, raw }];
    for (const k of ['t.autoTavleRetning', 't.autoSort', 't.autoKartSkjult', 't.autoKartSkjulteLinjer']) storage.remove(k);
    storage.set('t.freqArr', JSON.stringify([{ name: 'Helsfyr', stopId: 'NSR:StopPlace:H', count: 4, lastUsed: Date.now(), lat: 59.9114, lon: 10.7987 }, { name: 'Majorstuen', stopId: 'NSR:StopPlace:M', count: 2, lastUsed: Date.now(), lat: 59.9298, lon: 10.7137 }]));
    if (variant === 'filter') { storage.set('t.autoTavleRetning', 'mot'); storage.set('t.autoKartSkjulteLinjer', JSON.stringify(['RUT:Line:74'])); storage.set('t.autoKartSkjult', JSON.stringify(['tram'])); }
    nav.navTo('v-reise'); window._reise.start();
  }, variant);
  await p.waitForTimeout(1500);
}
const b = await chromium.launch(), res = {};
for (const tema of ['mørk', 'lys']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: tema === 'lys' ? 'light' : 'dark', permissions: ['geolocation'], geolocation: { latitude: 59.8493, longitude: 10.8297, accuracy: 14 } }), p = await ctx.newPage(), feil = []; p.on('pageerror', e => feil.push(e.message));
  await p.route(/entur\.io|geocoder|valhalla|geonorge/, r => r.abort());
  await p.goto(APP); await p.waitForSelector('#v-reise', { state: 'attached' }); await p.waitForTimeout(1200);
  await p.evaluate(t => { if (t === 'lys') document.documentElement.setAttribute('data-theme', 'light'); else document.documentElement.removeAttribute('data-theme'); }, tema);
  for (const v of ['standard', 'filter']) {
    await sett(p, v); await p.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} })); await p.waitForTimeout(300);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: `${UT}/discover-utvalg-${v}-390-${tema}.png`, fullPage: true });
    if (v === 'standard') { await p.click('.rs-pil--neste'); await p.waitForTimeout(500); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: `${UT}/discover-karusell-kort2-390-${tema}.png`, clip: { x: 0, y: 0, width: 390, height: 640 } }); await p.click('.rs-pil--forrige'); await p.waitForTimeout(300); }
    res[tema + '/' + v] = await p.evaluate(() => ({ neste: document.querySelector('#rs-neste .rs-neste-tittel')?.textContent, kort: [...document.querySelectorAll('.rs-kort-knapp')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), tittel: [...document.querySelectorAll('#rs-alt > .rs-h3, .rs-pleier .rs-h3')].map(x => x.textContent), chips: [...document.querySelectorAll('.rs-chip')].map(x => x.textContent.replace(/\s+/g, ' ').trim() + (x.getAttribute('aria-pressed') === 'true' ? ' ✓' : '')), sorter: document.getElementById('rs-sorter')?.textContent, merknad: document.getElementById('rs-merknad')?.textContent, rader: [...document.querySelectorAll('#rs-alt .rs-rad')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), scrollW: document.documentElement.scrollWidth, chipH: Math.round(document.querySelector('.rs-chip')?.getBoundingClientRect().height || 0) }));
  }
  res[tema + '/jsFeil'] = feil; await ctx.close();
}
fs.writeFileSync(UT + '/resultat-utvalg.json', JSON.stringify(res, null, 1)); console.log('ok'); await b.close();
