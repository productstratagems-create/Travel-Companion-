#!/usr/bin/env node
/**
 * Utflukt i den ekte appen (vite dev, http://127.0.0.1:5199): skjermbilder + reflow-kontroller. Deterministiske kilder injiseres (sandkassen når ikke Entur/Valhalla/Overpass/Geoapify).
 * Krever:  npx vite --port 5199 --host 127.0.0.1     Kjør: node scratchpad/utflukt-skjermbilder.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/';
const UT = 'docs/utflukt-skjermbilder';
fs.mkdirSync(UT, { recursive: true });

/** Kjører i siden: monterer en NY Utflukt-skjerm med deterministiske kilder i appens egen #v-pakker. */
async function oppsett(p, { tema, modus, ms = 25, scenario = {} }) {
  await p.evaluate(async ({ tema, modus, ms, scenario }) => {
    document.documentElement.setAttribute('data-theme', tema); if (tema === 'dark') document.documentElement.removeAttribute('data-theme');
    const { lagPakkeSkjerm } = await import('/src/views/pakker.js'), { show } = await import('/src/ui/nav.js'), { konstruerteKilder } = await import('/tests/fixtures/pakker/konstruerteKilder.js'), { START } = await import('/tests/pakker/hjelp.js');
    const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'Stasjon ' + (i + 1), lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
    const lag = o => { const k = konstruerteKilder(o); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter: stopp(4) }] });
      for (const n of ['kollektiv', 'gå', 'steder', 'opplevelser']) { const f = k[n]; k[n] = async (...a) => { await new Promise(r => setTimeout(r, ms)); return f(...a); }; } return k; };
    const valg = { normal: {}, feil: { kollektiv: 'feil' }, mangler: { steder: 'tom' }, usikre: {} }[modus] || {};
    const rot = document.getElementById('v-pakker'); rot.textContent = '';
    window.__sk = lagPakkeSkjerm(document, rot, { hentStart: () => ({ navn: 'Ranheim stasjon', lat: START.lat, lon: START.lon }), lagKilder: () => lag(valg), nå: () => Date.parse('2026-12-01T10:00:00Z'), scenarioVerdier: { utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 }, ...scenario }, tilbake: () => {} });
    show('v-pakker'); window.scrollTo(0, 0);
  }, { tema, modus, ms, scenario });
}
const vent = (p, f, t = 20000) => p.waitForFunction(f, null, { timeout: t });
async function bilde(p, fil, bredde) {
  const h = await p.evaluate(() => Math.min(document.documentElement.scrollHeight, 2600)); await p.setViewportSize({ width: bredde, height: h }); await p.waitForTimeout(120);
  await p.screenshot({ path: `${UT}/${fil}.png` }); try { (await import('node:child_process')).execFileSync('convert', [`${UT}/${fil}.png`, '+dither', '-colors', '64', `PNG8:${UT}/${fil}.png`]); } catch {}
}
const b = await chromium.launch(); const indeks = []; const feil = [];
async function ny(bredde, tema, modus, o = {}) {
  const ctx = await b.newContext({ viewport: { width: bredde, height: 844 }, deviceScaleFactor: o.dsf || 1.5 }), p = await ctx.newPage(); p.on('pageerror', e => feil.push(e.message));
  await p.goto(APP); await p.waitForSelector('#v-pakker', { state: 'attached' }); await oppsett(p, { tema, modus, ms: o.ms ?? 25, scenario: o.scenario }); return { ctx, p };
}
const TEMA = { lys: 'light', mørk: 'dark' };
// PAR: U1 oppsett (før start) · U2 midt i søket · U3 ferdig · U4 avbrutt av bruker
for (const [navn, tema] of Object.entries(TEMA)) {
  { const { ctx, p } = await ny(390, tema, 'normal'); await bilde(p, `U1-oppsett-390-${navn}`, 390); indeks.push({ fil: `U1-oppsett-390-${navn}.png`, par: 'U1', tema: navn, bredde: 390, viser: 'Utflukt før start: sier hvor og når, «Finn dagsturer»; søket starter ikke av seg selv' });
    await p.click('#pk-start'); await vent(p, () => document.querySelectorAll('.pk-kort').length >= 3 && document.getElementById('pk-t-status')?.textContent === 'Søket pågår'); await bilde(p, `U2-midt-390-${navn}`, 390); indeks.push({ fil: `U2-midt-390-${navn}.png`, par: 'U2', tema: navn, bredde: 390, viser: 'Midt i søket (faktiske hendelser): «Søket pågår», «Så langt», Avbryt-knapp, kort fortløpende' });
    await vent(p, () => /^Søket (er ferdig|stoppet)/.test(document.getElementById('pk-t-status')?.textContent || '')); await bilde(p, `U3-ferdig-390-${navn}`, 390); indeks.push({ fil: `U3-ferdig-390-${navn}.png`, par: 'U3', tema: navn, bredde: 390, viser: 'Ferdig søk: status over overskriften, oversikt over alle grupper, omfang' }); await ctx.close(); }
  { const { ctx, p } = await ny(375, tema, 'normal', { ms: 80 }); await p.click('#pk-start'); await vent(p, () => document.querySelectorAll('.pk-kort').length >= 1); await p.click('#pk-start'); await vent(p, () => document.getElementById('pk-t-status')?.textContent === 'Søket stoppet av deg'); await bilde(p, `U4-avbrutt-375-${navn}`, 375); indeks.push({ fil: `U4-avbrutt-375-${navn}.png`, par: 'U4', tema: navn, bredde: 375, viser: 'Brukeren avbrøt: «Søket stoppet av deg», delresultatet beholdes, omfanget sier at ikke alt er undersøkt' }); await ctx.close(); }
}
// ENKELTBILDER: datakilde feilet, mangler opplysninger
for (const [modus, fil, viser, br] of [['feil', 'E1-datakilde-feilet-414-mork', 'Kollektivkilden feilet: «Datakilde feilet», aldri «Usikkert»', 414], ['mangler', 'E2-mangler-375-lys', 'Ingen lunsjsteder funnet: «Mangler opplysninger», aldri «Usikkert»', 375]]) {
  const { ctx, p } = await ny(br, modus === 'feil' ? 'dark' : 'light', modus, { ms: 5 }); await p.click('#pk-start'); await vent(p, () => /^Søket (er ferdig|stoppet)/.test(document.getElementById('pk-t-status')?.textContent || '')); await bilde(p, fil, br); indeks.push({ fil: fil + '.png', par: null, tema: modus === 'feil' ? 'mørk' : 'lys', bredde: br, viser }); await ctx.close();
}
// REFLOW (emulert nettleserzoom: smal CSS-viewport × høy DSF): 200 % på 375 = 188 px og WCAG 320 px
const reflow = [];
for (const bredde of [188, 320]) for (const modus of ['normal', 'feil', 'mangler']) {
  const { ctx, p } = await ny(bredde, 'dark', modus, { ms: 3, dsf: 4 }); await p.click('#pk-start'); await vent(p, () => /^Søket (er ferdig|stoppet)/.test(document.getElementById('pk-t-status')?.textContent || ''));
  const o = await p.evaluate(() => { const vw = document.documentElement.clientWidth, syn = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('.pk-sr') && !e.closest('details:not([open]) > :not(summary)'); };
    const ute = [...document.querySelectorAll('#v-pakker *')].filter(e => syn(e)).filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 1 || r.left < -1; }).map(e => e.tagName + '.' + e.className).slice(0, 5);
    const bl = [...document.querySelectorAll('#v-pakker p, #v-pakker li, #v-pakker h2, #v-pakker h3, #v-pakker h4, #v-pakker summary, #v-pakker button')].filter(e => syn(e) && !e.querySelector('p,li,h2,h3,h4,button,summary')).map(e => ({ e, r: e.getBoundingClientRect() })), ov = [];
    for (let a = 0; a < bl.length; a++) for (let c = a + 1; c < bl.length; c++) { const x = bl[a].r, y = bl[c].r, w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 2) ov.push(bl[a].e.textContent.trim().slice(0, 25) + ' × ' + bl[c].e.textContent.trim().slice(0, 25)); }
    const kn = [...document.querySelectorAll('#v-pakker button, #v-pakker summary')].filter(syn).map(e => e.getBoundingClientRect()); return { vw, sw: document.documentElement.scrollWidth, ute, ov: ov.slice(0, 5), kn: kn.length, knUte: kn.filter(r => r.left < -1 || r.right > vw + 1).length, dpr: window.devicePixelRatio }; });
  reflow.push({ cssViewport: o.vw, deviceScaleFactor: o.dpr, modus, scrollWidth: o.sw, horisontalScroll: o.sw > o.vw + 1, utenforViewport: o.ute, overlappendeTekst: o.ov, kontrollerTestet: o.kn, kontrollerUtenforViewport: o.knUte, ok: o.sw <= o.vw + 1 && !o.ute.length && !o.ov.length && o.knUte === 0 });
  if (bredde === 320 && modus === 'normal') { await bilde(p, 'R1-reflow-320-mork', 320); indeks.push({ fil: 'R1-reflow-320-mork.png', par: null, tema: 'mørk', bredde: 320, viser: 'Reflow 320 CSS-px (emulert zoom)' }); }
  await ctx.close();
}
fs.writeFileSync(`${UT}/indeks.json`, JSON.stringify({ merknad: 'Utflukt i den ekte appen (vite dev) med deterministiske kilder; Chromium; emulert reflow. Ikke ekte API, ikke ekte enhet.', bilder: indeks, reflow, jsFeil: feil }, null, 1));
console.log('bilder', indeks.length, '· reflow', reflow.filter(r => r.ok).length + '/' + reflow.length, '· jsFeil', feil.length); for (const r of reflow.filter(r => !r.ok)) console.log('BRUDD', JSON.stringify(r).slice(0, 300)); if (feil.length) console.log(feil.slice(0, 3));
await b.close();
