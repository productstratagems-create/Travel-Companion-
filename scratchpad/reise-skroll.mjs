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
const cdp = await ctx.newCDPSession(p);
const sc = () => p.evaluate(() => document.getElementById('rs-ark').scrollTop);
const boks = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 60)), h: Math.round(r.height) }; }, sel);
const dra = async (x, y, dist) => { const t = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy, id: 1 }] }); await t('touchStart', y); for (let i = 1; i <= 12; i++) { await t('touchMove', y - (dist * i) / 12); await p.waitForTimeout(16); } await t('touchEnd', y - dist); await p.waitForTimeout(600); };
// åpne til full via handle, slik at flaten scroller
await p.click('#rs-ark-handle'); await p.click('#rs-ark-handle'); await p.waitForTimeout(500);
ut.trinn = await p.evaluate(() => document.getElementById('rs-ark').dataset.trinn);
ut.ark = await p.evaluate(() => { const a = document.getElementById('rs-ark'); return { scrollH: a.scrollHeight, clientH: a.clientHeight, touchAction: getComputedStyle(document.getElementById('rs-ark-topp')).touchAction }; });
for (const [navn, sel] of [['fra toppkortet (1. forsøk)', '#rs-neste .rs-kort-boks'], ['fra toppkortet', '#rs-neste .rs-kort-boks'], ['fra sammenligningen', '#rs-sammenlign .rs-sml-rad'], ['fra avgangslisten', '#rs-alt .rs-rad']]) {
  await p.evaluate(n => { document.getElementById('rs-ark').scrollTop = n === 'fra avgangslisten' ? 420 : 0; }, navn); await p.waitForTimeout(200); const f = await sc(), pos = await boks(sel); ut['punkt ' + navn] = await p.evaluate(([x, y]) => { let e = document.elementFromPoint(x, y); const kjede = []; for (; e && e !== document.body; e = e.parentElement) { const ta = getComputedStyle(e).touchAction, po = getComputedStyle(e).pointerEvents; if (ta !== 'auto' || po !== 'auto') kjede.push((e.id || e.className) + ':' + ta + ':' + po); } return kjede.join(' < '); }, [pos.x, pos.y]); await dra(pos.x, pos.y, 120); ut['skroll ' + navn] = { før: f, etter: await sc() };
}
for (const [x, y] of [[195, 184], [330, 160], [195, 140], [60, 184], [195, 300]]) { await p.evaluate(() => { document.getElementById('rs-ark').scrollTop = 0; }); await p.waitForTimeout(150); await dra(x, y, 100); ut['scroll x=' + x + ' y=' + y] = await sc(); }
ut.ombygging = await p.evaluate(async () => { const t = {}; const mo = new MutationObserver(ml => ml.forEach(m => { if (m.type === 'childList' && m.removedNodes.length) { const id = (m.target.id || m.target.className || m.target.tagName).toString().slice(0, 30); t[id] = (t[id] || 0) + m.removedNodes.length; } })); mo.observe(document.getElementById('rs-ark'), { childList: true, subtree: true }); await new Promise(r => setTimeout(r, 6000)); mo.disconnect(); return t; });
// hovedtråd: tegn()-tid og lange oppgaver (CPU 4x tregere)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
ut.tegn = await p.evaluate(async () => { const t = []; const lang = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => lang.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {} for (let i = 0; i < 20; i++) { const a = performance.now(); window._reise.tegn(false); t.push(performance.now() - a); await new Promise(r => setTimeout(r, 50)); } t.sort((x, y) => x - y); return { medianMs: Math.round(t[10] * 10) / 10, maksMs: Math.round(t[19] * 10) / 10, langeOppgaver: lang.length }; });
console.log(JSON.stringify(ut, null, 1)); await b.close();
