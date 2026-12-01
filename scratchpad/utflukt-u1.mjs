#!/usr/bin/env node
/**
 * U1 i den ekte appen (vite dev, http://127.0.0.1:5199): skjermbilder av Oppdag, Turdetaljer og Gjennomførbarhet + reflow og tilgjengelighet. Deterministiske kilder (sandkassen når ikke API).
 * «Fotoet» er et SIMULERT testbilde (Commons nås ikke herfra); uten det vises illustrert motiv. Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/utflukt-u1.mjs
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/', UT = 'docs/utflukt-u1'; fs.mkdirSync(UT, { recursive: true });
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
    const k = konstruerteKilder(opp); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter: stopp(4) }] });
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
const b = await chromium.launch(); const indeks = [], reflow = [], jsFeil = [];
const klikkKort = (p, status) => p.evaluate(s => { const k = document.querySelector(s ? `.uf-kort[data-status="${s}"] .uf-kort-lenke` : '.uf-kort-lenke'); k.click(); }, status || null);
for (const [navn, tema] of [['lys', 'lys'], ['mørk', 'mørk']]) {
  { const { ctx, p, feil } = await ny(b, 390, tema); await p.click('#uf-start'); await ferdig(p); await bilde(p, `O1-oppdag-390-${navn}`, 390); indeks.push({ fil: `O1-oppdag-390-${navn}.png`, skjerm: 'Oppdag (ferdig søk)', par: 'O1', tema: navn, bredde: 390 });
    await klikkKort(p); await p.waitForSelector('#uf-detalj-tittel'); await bilde(p, `D1-detaljer-390-${navn}`, 390); indeks.push({ fil: `D1-detaljer-390-${navn}.png`, skjerm: 'Turdetaljer (tidslinje)', par: 'D1', tema: navn, bredde: 390 });
    await p.click('#uf-sjekk'); await p.waitForSelector('#uf-banner'); await p.waitForTimeout(150); await bilde(p, `G1-gjennomforbarhet-390-${navn}`, 390); indeks.push({ fil: `G1-gjennomforbarhet-390-${navn}.png`, skjerm: 'Gjennomførbarhet (gjennomførbar)', par: 'G1', tema: navn, bredde: 390 }); jsFeil.push(...feil); await ctx.close(); }
}
{ const { ctx, p, feil } = await ny(b, 390, 'mørk', { foto: true }); await p.click('#uf-start'); await ferdig(p); await klikkKort(p); await p.waitForSelector('#uf-detalj-tittel'); await p.waitForTimeout(400); await bilde(p, 'D3-detaljer-foto-390-mørk', 390); indeks.push({ fil: 'D3-detaljer-foto-390-mørk.png', skjerm: 'Turdetaljer med foto (SIMULERT testbilde)', par: null, tema: 'mørk', bredde: 390 }); jsFeil.push(...feil); await ctx.close(); }
{ const { ctx, p, feil } = await ny(b, 375, 'mørk', { ms: 70 }); await p.click('#uf-start'); await p.waitForFunction(() => document.querySelectorAll('.uf-kort').length >= 2 && /pågår/.test(document.getElementById('uf-kicker')?.textContent || '')); await bilde(p, 'O2-oppdag-midt-375-mørk', 375); indeks.push({ fil: 'O2-oppdag-midt-375-mørk.png', skjerm: 'Oppdag (midt i søket)', par: null, tema: 'mørk', bredde: 375 }); jsFeil.push(...feil); await ctx.close(); }
{ const { ctx, p, feil } = await ny(b, 414, 'mørk'); await p.click('#uf-start'); await ferdig(p); await klikkKort(p); await p.waitForSelector('#uf-detalj-tittel'); await p.click('#uf-fane-kart'); await p.waitForTimeout(600); await bilde(p, 'D2-kart-414-mørk', 414); indeks.push({ fil: 'D2-kart-414-mørk.png', skjerm: 'Turdetaljer (kart; kartfliser lastes ikke i sandkassen)', par: null, tema: 'mørk', bredde: 414 }); jsFeil.push(...feil); await ctx.close(); }
{ const { ctx, p, feil } = await ny(b, 375, 'lys', { modus: 'usikre' }); await p.click('#uf-start'); await ferdig(p); await bilde(p, 'O3-oppdag-usikre-375-lys', 375); indeks.push({ fil: 'O3-oppdag-usikre-375-lys.png', skjerm: 'Oppdag (bare usikre turer)', par: null, tema: 'lys', bredde: 375 }); await klikkKort(p, 'usikker'); await p.click('#uf-sjekk'); await p.waitForSelector('#uf-banner'); await p.waitForTimeout(150); await bilde(p, 'G2-gjennomforbarhet-usikker-375-lys', 375); indeks.push({ fil: 'G2-gjennomforbarhet-usikker-375-lys.png', skjerm: 'Gjennomførbarhet (usikker: Start avslått)', par: null, tema: 'lys', bredde: 375 }); jsFeil.push(...feil); await ctx.close(); }
{ const { ctx, p, feil } = await ny(b, 390, 'mørk'); await p.click('#uf-fra'); await p.fill('#uf-sted-input', 'tron'); await p.waitForSelector('#uf-sted-sugg .sugg-btn'); await bilde(p, 'O4-startsted-390-mørk', 390, 1100); indeks.push({ fil: 'O4-startsted-390-mørk.png', skjerm: 'Oppdag: velg startsted (søkepanel med forslag)', par: null, tema: 'mørk', bredde: 390 }); jsFeil.push(...feil); await ctx.close(); }
{ const { ctx, p, feil } = await ny(b, 390, 'lys'); await p.click('#uf-start'); await ferdig(p); await p.fill('#uf-dato', '2027-06-15'); await p.dispatchEvent('#uf-dato', 'change'); await p.waitForSelector('#uf-utdatert:not([hidden])'); await bilde(p, 'O5-utdatert-390-lys', 390, 1500); indeks.push({ fil: 'O5-utdatert-390-lys.png', skjerm: 'Oppdag: endret dato (2027-06-15) etter søk: «Oppsettet er endret»', par: null, tema: 'lys', bredde: 390 }); jsFeil.push(...feil); await ctx.close(); }
// REFLOW: 188 og 320 CSS-px × DSF 4, alle tre skjermer
for (const bredde of [188, 320]) for (const skjerm of ['oppdag', 'detaljer', 'gjennomførbarhet']) {
  const { ctx, p, feil } = await ny(b, bredde, 'mørk', { ms: 3, dsf: 4 }); await p.click('#uf-start'); await ferdig(p);
  if (skjerm === 'oppdag') { await p.click('#uf-fra'); await p.fill('#uf-sted-input', 'tron'); await p.waitForSelector('#uf-sted-sugg .sugg-btn'); }
  if (skjerm !== 'oppdag') { await klikkKort(p); await p.waitForSelector('#uf-detalj-tittel'); } if (skjerm === 'gjennomførbarhet') { await p.click('#uf-sjekk'); await p.waitForSelector('#uf-banner'); }
  const o = await p.evaluate(() => { document.getAnimations().forEach(a => a.finish()); const vw = document.documentElement.clientWidth, syn = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('.pk-sr') && !e.closest('[hidden]') && !e.closest('.uf-filter') && !e.closest('details:not([open]) > :not(summary)'); };
    const ute = [...document.querySelectorAll('#v-pakker *')].filter(e => syn(e) && !e.closest('svg.uf-scene') && !e.closest('.leaflet-container') && !e.classList.contains('uf-foto')).filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 1 || r.left < -1; }).map(e => e.tagName + '.' + e.className).slice(0, 5);
    const bl = [...document.querySelectorAll('#v-pakker p, #v-pakker li, #v-pakker h2, #v-pakker h3, #v-pakker summary, #v-pakker button, #v-pakker strong')].filter(e => syn(e) && !e.querySelector('p,li,h2,h3,button,summary,strong') && !e.closest('.uf-kort-bilde')).map(e => ({ e, r: e.getBoundingClientRect() })), ov = [];
    for (let a = 0; a < bl.length; a++) for (let c = a + 1; c < bl.length; c++) { const x = bl[a].r, y = bl[c].r, w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 2 && !bl[a].e.contains(bl[c].e) && !bl[c].e.contains(bl[a].e)) ov.push(bl[a].e.textContent.trim().slice(0, 22) + ' × ' + bl[c].e.textContent.trim().slice(0, 22)); }
    return { vw, sw: document.documentElement.scrollWidth, ute, ov: ov.slice(0, 4), dpr: window.devicePixelRatio }; });
  reflow.push({ skjerm, cssViewport: o.vw, deviceScaleFactor: o.dpr, scrollWidth: o.sw, horisontalScroll: o.sw > o.vw + 1, utenforViewport: o.ute, overlappendeTekst: o.ov, ok: o.sw <= o.vw + 1 && !o.ute.length && !o.ov.length }); jsFeil.push(...feil); await ctx.close();
}
fs.writeFileSync(`${UT}/indeks.json`, JSON.stringify({ merknad: 'U1 i den ekte appen (vite dev) med deterministiske kilder. «Foto» = simulert testbilde (Commons nås ikke fra sandkassen). Kartfliser lastes ikke. Chromium, emulert reflow.', bilder: indeks, reflow, jsFeil }, null, 1));
console.log('bilder', indeks.length, '· reflow', reflow.filter(r => r.ok).length + '/' + reflow.length, '· jsFeil', jsFeil.length); for (const r of reflow.filter(r => !r.ok)) console.log('BRUDD', JSON.stringify(r).slice(0, 320)); if (jsFeil.length) console.log(jsFeil.slice(0, 3));
await b.close();
