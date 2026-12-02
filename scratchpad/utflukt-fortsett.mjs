#!/usr/bin/env node
/**
 * U1 i den ekte appen (vite dev, http://127.0.0.1:5199): skjermbilder av Oppdag, Turdetaljer og Gjennomførbarhet + reflow og tilgjengelighet. Deterministiske kilder (sandkassen når ikke API).
 * «Fotoet» er et SIMULERT testbilde (Commons nås ikke herfra); uten det vises illustrert motiv. Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/utflukt-u1.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/', UT = 'docs/utflukt-fortsett'; fs.mkdirSync(UT, { recursive: true });
const FOTO = fs.existsSync('/tmp/testbilde.jpg') ? fs.readFileSync('/tmp/testbilde.jpg') : null;

async function ny(b, bredde, tema, o = {}) {
  const ctx = await b.newContext({ viewport: { width: bredde, height: 844 }, deviceScaleFactor: o.dsf || 1.5 }), p = await ctx.newPage(); const feil = []; p.on('pageerror', e => feil.push(e.message));
  if (FOTO && o.foto === true) await p.route('**/commons.wikimedia.org/wiki/Special:FilePath/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: FOTO }));
  await p.addInitScript(k => { window.__sted = k; }, o.sted || {});
  await p.goto(APP); await p.waitForSelector('#v-pakker', { state: 'attached' });
  await p.evaluate(async ({ tema, modus, ms, foto }) => {
    if (tema === 'lys') document.documentElement.setAttribute('data-theme', 'light'); else document.documentElement.removeAttribute('data-theme');
    const { lagPakkeSkjerm } = await import('/src/views/pakker.js'), { show } = await import('/src/ui/nav.js'), { konstruerteKilder } = await import('/tests/fixtures/pakker/konstruerteKilder.js'), { START } = await import('/tests/pakker/hjelp.js');
    const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: ['Ranheim stasjon', 'Skovgård', 'Charlottenlund', 'Strindfjordvegen'][i] || 'Stopp ' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01 * (i % 2), m: m0 + 500 * i }));
    const opp = { normal: {}, usikre: { stederVed: { A: [{ name: 'Asian Corner', lat: START.lat + .001, lon: START.lon + .001, dist: 80, osmId: 'n/1', rawHours: 'Mo-Su 08:00-22:00', ...(window.__sted || {}) }], P1: [], P2: [] } } }[modus] || {};
    const k = konstruerteKilder(opp); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter: stopp(4) }] });
    const orig = k.opplevelser; let n = 0; k.opplevelser = async (...a) => { const r = await orig(...a); if (foto && r.liste) r.liste = r.liste.map((o, i) => (i === 0 && foto && (n++ % 3 === 0) ? { ...o, bildeFil: 'Kyststi ved fjorden.jpg' } : o)); return r; };
    for (const nm of ['kollektiv', 'gå', 'steder', 'opplevelser']) { const f = k[nm]; k[nm] = async (...a) => { await new Promise(r => setTimeout(r, ms)); return f(...a); }; }
    const rot = document.getElementById('v-pakker'); rot.textContent = '';
    const { monterPakker } = await import('/src/views/pakker.js'); window.__sk = monterPakker({ tving: true, hentStart: () => ({ navn: 'Ranheim stasjon', lat: START.lat, lon: START.lon }), lagKilder: () => k, nå: () => Date.parse('2026-12-01T10:00:00Z'), scenarioVerdier: { utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } },
      hentVær: async () => ({ ikon: '⛅', temp: 12, precip: 0.2, råd: 'lett jakke' }), lagKart: async (el, tur, p) => { const { tegnTurKart } = await import('/src/views/utflukt/kart.js'); tegnTurKart(el, tur, p); }, lagring: { les: () => [], skriv: () => {} }, finnSteder: async q => [{ label: 'Trondheim S, Trondheim', lat: 63.436, lon: 10.399 }, { label: 'Storgata 1, Oslo', lat: 59.913, lon: 10.752 }, { label: 'Nidarosdomen, Trondheim', lat: 63.427, lon: 10.397 }], tilbake: () => {} }); show('v-pakker');
  }, { tema, modus: o.modus || 'normal', ms: o.ms ?? 8, foto: o.foto === true });
  return { ctx, p, feil };
}
const ferdig = p => p.waitForFunction(() => /^Søket (er ferdig|stoppet)/.test(document.getElementById('uf-kicker')?.textContent || ''), null, { timeout: 25000 });
async function bilde(p, fil, bredde, maks = 2400) { await p.waitForTimeout(250); const h = await p.evaluate(m => Math.min(document.documentElement.scrollHeight, m), maks); await p.setViewportSize({ width: bredde, height: h }); await p.waitForTimeout(150); await p.screenshot({ path: `${UT}/${fil}.png` }); try { (await import('node:child_process')).execFileSync('convert', [`${UT}/${fil}.png`, '+dither', '-colors', '96', `PNG8:${UT}/${fil}.png`]); } catch {} }
const b = await chromium.launch(), res = {};
for (const tema of ['mørk', 'lys']) {
  const { ctx, p, feil } = await ny(b, 390, tema, { modus: 'usikre', sted: { type: 'restaurant', cuisine: 'pizza', website: 'https://mammapizza.example/meny', phone: '+47 55 12 34 56', wheelchair: 'yes' } });
  await ctx.route('https://mammapizza.example/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Mamma Pizza</h1>' }));
  await p.click('#uf-start'); await ferdig(p);
  await p.evaluate(() => { const t = [...document.querySelectorAll('.uf-kort')].find(k => /lunsj/i.test(k.innerText)) || document.querySelector('.uf-kort'); (t.querySelector('.uf-kort-lenke') || t).click(); }); await p.waitForSelector('#uf-detalj-tittel');
  const tittel = await p.textContent('#uf-detalj-tittel'); await p.evaluate(() => document.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click()); await p.waitForSelector('#uf-ark');
  const [popup] = await Promise.all([ctx.waitForEvent('page'), p.click('#uf-ark a.uf-lenkeknapp--nettside')]); await popup.close();
  const lagret = await p.evaluate(() => { const r = (localStorage.getItem(Object.keys(localStorage).find(k => k.includes('utfluktFortsett')) || 'x')); const j = r ? JSON.parse(r) : null; return j ? { trinn: j.trinn, ark: j.ark, antallNøkler: Object.keys(j).sort().join(','), størrelseKB: Math.round(r.length / 100) / 10, harTurliste: 'turer' in j } : null; });
  await p.reload(); await p.waitForTimeout(2500);
  res[tema] = { lagret, etterOmlasting: await p.evaluate(() => ({ synligeSkjermer: ['v-pakker', 'v-auto', 'v-board'].filter(id => document.getElementById(id) && getComputedStyle(document.getElementById(id)).display !== 'none'), detaljTittel: document.getElementById('uf-detalj-tittel')?.textContent || null, ark: document.getElementById('uf-ark-tittel')?.textContent || null, lagretIgjen: (localStorage.getItem(Object.keys(localStorage).find(k => k.includes('utfluktFortsett')) || 'x')) !== null, visIReiser: document.querySelectorAll('.uf-tid-rute').length })) };
  res[tema].sammeTur = res[tema].etterOmlasting.detaljTittel === tittel;
  await p.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} })); await p.screenshot({ path: `${UT}/etter-omlasting-390-${tema}.png` });
  await p.evaluate(() => document.getElementById('uf-ark-lukk')?.click()); await p.click('#uf-tilbake'); await p.waitForSelector('#uf-start'); res[tema].tilbakeTilOppdag = await p.textContent('#uf-start');
  await p.reload(); await p.waitForTimeout(2000); res[tema].andreOmlasting = await p.evaluate(() => ({ synlige: ['v-pakker', 'v-auto', 'v-board'].filter(id => document.getElementById(id) && getComputedStyle(document.getElementById(id)).display !== 'none'), tur: !!document.getElementById('uf-detalj-tittel') }));
  res[tema].jsFeil = feil; await ctx.close();
}
fs.writeFileSync(UT + '/resultat.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1)); await b.close();
