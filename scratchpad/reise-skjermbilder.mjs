#!/usr/bin/env node
/**
 * Reise (v-reise) i den ekte appen (vite dev, http://127.0.0.1:5199/): skjermbilder av alle sju situasjoner, 390 px, lys og mørk. Sandkassen når ikke Entur/Valhalla; fakta (avganger og reise) settes deterministisk i siden.
 * Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/reise-skjermbilder.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/', UT = 'docs/reise/skjermbilder'; fs.mkdirSync(UT, { recursive: true });
const SIT = ['DISCOVER', 'SELECTED', 'APPROACHING', 'ONBOARD', 'TRANSFER', 'ARRIVING', 'COMPLETED'];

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
    const jny = (t) => ({ dest: 'Jernbanetorget', from: 'Bogerud', boardedAt: nå, arrival: { time: iso(t + 40), clk: klokke(t + 40) }, _toLat: 59.9111, _toLon: 10.7528, legs: legs(t).map((l, i) => i === 0 ? { ...l, stops: [sc('Bogerud', 'NSR:StopPlace:1', t + 6, 59.8365, 10.8335), sc('Ryen', 'NSR:StopPlace:4', t + 12, 59.8991, 10.8001), sc('Helsfyr', 'NSR:StopPlace:2', t + 20, 59.9114, 10.7987)] } : l) });
    // t: forskyv reisen slik at «nå» treffer ønsket fase
    const fase = { APPROACHING: 0, ONBOARD: -10, TRANSFER: -22, ARRIVING: -37, COMPLETED: -46 };
    if (fase[sit] !== undefined) state.jny = jny(fase[sit]);
    nav.navTo('v-reise'); window._reise.start();
    await new Promise(r => setTimeout(r, 1800));   // avgangene hentes av appen selv (Entur-svaret er stubbet i noden)
    if (sit === 'SELECTED') { await new Promise(r => setTimeout(r, 300)); document.querySelector('#rs-alt .rs-rad').click(); }
  }, sit);
  await p.waitForTimeout(1500);
}

const b = await chromium.launch(), res = {};
for (const tema of ['mørk', 'lys']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: tema === 'lys' ? 'light' : 'dark', permissions: ['geolocation'], geolocation: { latitude: 59.8393, longitude: 10.8335, accuracy: 14 } }), p = await ctx.newPage(), feil = []; p.on('pageerror', e => feil.push(e.message));
  await p.addInitScript(t => { try { localStorage.setItem('__activeProfile', 'default'); } catch {} }, tema);
  await p.route(/entur\.io|geocoder|valhalla|geonorge/, r => r.abort());   // deterministisk: ingen ekte nett
  // ...unntatt to stubbede Entur-svar (nærmeste stopp og avganger), slik at appens EGEN henting fyller visningen (registreres etter abort-regelen: sist registrert vinner).
  const iso0 = m => new Date(Date.now() + m * 60000).toISOString();
  const sc0 = (navn, id, m, lat, lon) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso0(m), expectedDepartureTime: iso0(m), aimedArrivalTime: iso0(m), expectedArrivalTime: iso0(m) });
  const avg0 = (m, kode, mot, mode, farge) => ({ expectedDepartureTime: iso0(m), aimedDepartureTime: iso0(m), destinationDisplay: { frontText: mot }, quay: { publicCode: 'B' }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sc0('Bogerud', 'NSR:StopPlace:1', m, 59.8365, 10.8335), sc0('Ryen', 'NSR:StopPlace:4', m + 6, 59.8991, 10.8001), sc0('Helsfyr', 'NSR:StopPlace:2', m + 14, 59.9114, 10.7987), sc0(mot, 'NSR:StopPlace:3', m + 24, 59.9111, 10.7528)] } });
  await p.route(/geocoder\/v1\/reverse/, r => r.fulfill({ json: { features: [{ properties: { name: 'Bogerud', id: 'NSR:StopPlace:1', category: ['onstreetBus'] }, geometry: { coordinates: [10.8335, 59.8365] } }] } }));
  await p.route(/journey-planner/, r => r.fulfill({ json: { data: { stopPlace: { name: 'Bogerud', estimatedCalls: [avg0(8, '300', 'Jernbanetorget', 'bus', 'e60000'), avg0(14, '300', 'Jernbanetorget', 'bus', 'e60000'), avg0(11, '67', 'Skøyen', 'bus', 'e60000'), avg0(19, '77', 'Majorstuen', 'bus', 'e60000'), avg0(12, '3', 'Stortinget', 'metro', 'ec700c')] } } } }));
  await p.goto(APP); await p.waitForSelector('#v-reise', { state: 'attached' }); await p.waitForTimeout(1200);
  await p.evaluate(t => { if (t === 'lys') document.documentElement.setAttribute('data-theme', 'light'); else document.documentElement.removeAttribute('data-theme'); }, tema);
  for (const sit of SIT) {
    await sett(p, sit); await p.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} })); await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: `${UT}/${sit.toLowerCase()}-390-${tema}.png` });
    res[tema + '/' + sit] = await p.evaluate(() => { const R = e => e && (b => ({ t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }))(e.getBoundingClientRect()), cs = e => parseFloat(getComputedStyle(e).fontSize), neste = document.querySelector('#rs-neste'), nav = document.getElementById('app-nav'), rot = document.getElementById('rs-rot');
      const størst = [...document.querySelectorAll('#v-reise h2, #v-reise h3, #v-reise strong, #v-reise .rs-etikett')].reduce((a, e) => Math.max(a, cs(e)), 0);
      return { situasjon: rot && rot.dataset.situasjon, etikett: document.querySelector('.rs-etikett')?.textContent, neste: neste.querySelector('.rs-neste-tittel')?.textContent, under: neste.querySelector('.rs-neste-under')?.textContent, knapper: [...neste.querySelectorAll('.rs-knapp')].map(x => x.textContent), nesteFont: cs(neste.querySelector('.rs-neste-tittel')), størsteFontIVisningen: størst, nesteStørst: cs(neste.querySelector('.rs-neste-tittel')) >= størst, rekkefølge: [...rot.querySelectorAll(':scope > section')].sort((a, b) => +a.style.order - +b.style.order).map(s => s.id), menyPunkt: [...document.querySelectorAll('.app-nav-btn')].filter(x => !x.hidden).map(x => x.textContent.trim()), scrollW: document.documentElement.scrollWidth, vp: innerWidth, nesteSynligUtenSkroll: R(neste).b <= innerHeight - (nav ? R(nav).h : 0), kartH: R(document.getElementById('rs-kart')).h, kartLag: !!document.querySelector('#rs-kart .leaflet-container'), prikk: !!document.querySelector('#rs-kart .bruker-prikk') }; });
  }
  // Om bord med flaten helt åpen: stopp foran, overganger fra de nærmeste stoppene og turens bane på kartet.
  await p.setViewportSize({ width: 390, height: 844 }); await sett(p, 'ONBOARD'); await p.click('#rs-ark-handle'); await p.waitForTimeout(400); await p.screenshot({ path: `${UT}/onboard-halv-390-${tema}.png` });
  await p.click('#rs-ark-handle'); await p.waitForTimeout(500); await p.evaluate(() => { document.getElementById('rs-ark').scrollTop = 0; }); await p.screenshot({ path: `${UT}/onboard-full-390-${tema}.png` });
  // Finn på en lavere skjerm (390×667) i kompakt og halvt trinn: kartet skal fortsatt synes, og sammenligningen står først i halv.
  await p.setViewportSize({ width: 390, height: 667 }); await sett(p, 'DISCOVER'); await p.evaluate(() => { const b = document.querySelector('[data-handling=avvelg]'); if (b) b.click(); }); await p.waitForTimeout(600); await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: `${UT}/discover-667-${tema}.png` });
  await p.click('#rs-ark-handle'); await p.waitForTimeout(500); await p.screenshot({ path: `${UT}/discover-halv-667-${tema}.png` });
  res[tema + '/667'] = await p.evaluate(() => { const R = e => e && Math.round(e.getBoundingClientRect().height); return { kartH: R(document.getElementById('rs-kart')), arkH: R(document.getElementById('rs-ark')), vinduH: innerHeight }; });
  res[tema + '/jsFeil'] = feil; await ctx.close();
}
fs.writeFileSync(UT + '/resultat.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1)); await b.close();
