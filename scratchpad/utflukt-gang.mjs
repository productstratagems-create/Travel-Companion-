#!/usr/bin/env node
/**
 * U1 i den ekte appen (vite dev, http://127.0.0.1:5199): skjermbilder av Oppdag, Turdetaljer og Gjennomførbarhet + reflow og tilgjengelighet. Deterministiske kilder (sandkassen når ikke API).
 * «Fotoet» er et SIMULERT testbilde (Commons nås ikke herfra); uten det vises illustrert motiv. Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/utflukt-u1.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/', UT = 'docs/utflukt-gang'; fs.mkdirSync(UT, { recursive: true });
const FOTO = fs.existsSync('/tmp/testbilde.jpg') ? fs.readFileSync('/tmp/testbilde.jpg') : null;

async function ny(b, bredde, tema, o = {}) {
  const ctx = await b.newContext({ viewport: { width: bredde, height: 844 }, deviceScaleFactor: o.dsf || 1.5 }), p = await ctx.newPage(); const feil = []; p.on('pageerror', e => feil.push(e.message));
  if (FOTO && o.foto === true) await p.route('**/commons.wikimedia.org/wiki/Special:FilePath/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: FOTO }));
  await p.goto(APP); await p.waitForSelector('#v-pakker', { state: 'attached' });
  await p.evaluate(async ({ tema, modus, ms, foto }) => {
    if (tema === 'lys') document.documentElement.setAttribute('data-theme', 'light'); else document.documentElement.removeAttribute('data-theme');
    const { lagPakkeSkjerm } = await import('/src/views/pakker.js'), { show } = await import('/src/ui/nav.js'), { konstruerteKilder } = await import('/tests/fixtures/pakker/konstruerteKilder.js'), { START } = await import('/tests/pakker/hjelp.js');
    const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: ['Ranheim stasjon', 'Skovgård', 'Charlottenlund', 'Strindfjordvegen'][i] || 'Stopp ' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01 * (i % 2), m: m0 + 500 * i }));
    const opp = { normal: {}, usikre: { stederVed: { A: [{ name: 'Kafé Ukjent', lat: START.lat + .001, lon: START.lon + .001, dist: 80, osmId: 'n/1' }], P1: [], P2: [] } } }[modus] || {};
    const k = konstruerteKilder(opp); const g0 = k.gå; k.gå = async (...x) => { const m = window.__gmodus; if (m === 'RATE' || m === 'INGEN_STI') return { status: 'mangler', årsak: m }; const r = await g0(...x); return m === 'radius' ? { ...r, kilde: 'valhalla-radius' } : r; }; k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter: stopp(4) }] });
    const orig = k.opplevelser; let n = 0; k.opplevelser = async (...a) => { const r = await orig(...a); if (foto && r.liste) r.liste = r.liste.map((o, i) => (i === 0 && foto && (n++ % 3 === 0) ? { ...o, bildeFil: 'Kyststi ved fjorden.jpg' } : o)); return r; };
    for (const nm of ['kollektiv', 'gå', 'steder', 'opplevelser']) { const f = k[nm]; k[nm] = async (...a) => { await new Promise(r => setTimeout(r, ms)); return f(...a); }; }
    const rot = document.getElementById('v-pakker'); rot.textContent = '';
    window.__sk = lagPakkeSkjerm(document, rot, { hentStart: () => ({ navn: 'Ranheim stasjon', lat: START.lat, lon: START.lon }), lagKilder: () => k, nå: () => Date.parse('2026-12-01T10:00:00Z'), scenarioVerdier: { utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } },
      hentVær: async () => ({ ikon: '⛅', temp: 12, precip: 0.2, råd: 'lett jakke' }), lagKart: async (el, tur, p) => { const { tegnTurKart } = await import('/src/views/utflukt/kart.js'); tegnTurKart(el, tur, p); }, lagring: { les: () => [], skriv: () => {} }, finnSteder: async q => [{ label: 'Trondheim S, Trondheim', lat: 63.436, lon: 10.399 }, { label: 'Storgata 1, Oslo', lat: 59.913, lon: 10.752 }, { label: 'Nidarosdomen, Trondheim', lat: 63.427, lon: 10.397 }], tilbake: () => {} }); show('v-pakker');
  }, { tema, modus: o.modus || 'normal', ms: o.ms ?? 8, foto: o.foto === true });
  return { ctx, p, feil };
}
const ferdig = p => p.waitForFunction(() => /^Søket (er ferdig|stoppet)/.test(document.getElementById('uf-kicker')?.textContent || ''), null, { timeout: 25000 });
async function bilde(p, fil, bredde, maks = 2400) { await p.waitForTimeout(250); const h = await p.evaluate(m => Math.min(document.documentElement.scrollHeight, m), maks); await p.setViewportSize({ width: bredde, height: h }); await p.waitForTimeout(150); await p.screenshot({ path: `${UT}/${fil}.png` }); try { (await import('node:child_process')).execFileSync('convert', [`${UT}/${fil}.png`, '+dither', '-colors', '96', `PNG8:${UT}/${fil}.png`]); } catch {} }
const b = await chromium.launch(), res = {};
for (const [modus, tema] of [['RATE', 'mørk'], ['INGEN_STI', 'lys'], ['radius', 'mørk']]) {
  const { ctx, p, feil } = await ny(b, 390, tema); await p.evaluate(m => { window.__gmodus = m; }, modus); await p.click('#uf-start'); await ferdig(p);
  await p.evaluate(() => document.querySelector('.uf-kort-lenke').click()); await p.waitForSelector('#uf-detalj-tittel'); await p.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} }));
  res[modus] = await p.evaluate(() => ({ status: document.querySelector('.uf-status-tekst')?.textContent, gange: [...document.querySelectorAll('.uf-tid-rad--gange .uf-tid-tekst')].map(e => e.textContent).slice(0, 2), scrollW: document.documentElement.scrollWidth }));
  await p.evaluate(() => document.querySelector('.uf-tid-rad--gange')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
  await p.screenshot({ path: `${UT}/gange-${modus}-390-${tema}.png` }); res[modus].jsFeil = feil; await ctx.close();
}
fs.writeFileSync(UT + '/resultat.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1)); await b.close();
