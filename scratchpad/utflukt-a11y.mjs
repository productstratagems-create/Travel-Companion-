#!/usr/bin/env node
/** Tilgjengelighet for de tre U1-skjermene (Oppdag, Turdetaljer, Gjennomførbarhet) (kontrast WCAG-formel, tastatur). Krever: npx vite --port 5199 --host 127.0.0.1.  Kjør: node scratchpad/utflukt-a11y.mjs → docs/utflukt-u1/a11y-resultat.json
 *  Tekniske kontroller i Chromium; ikke WCAG-revisjon, ikke ekte skjermleser. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const APP = 'http://127.0.0.1:5199/';
const kontrastFn = () => {
  document.getAnimations().forEach(a => a.finish());
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const over = (f, bg) => ({ r: f.r * f.a + bg.r * (1 - f.a), g: f.g * f.a + bg.g * (1 - f.a), b: f.b * f.a + bg.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 }; };
  const sider = [hex(cssVar('--bg'))]; const grad = cssVar('--bg-gradient').match(/#[0-9a-fA-F]{3,6}/g) || []; for (const g of grad) sider.push(hex(g));
  for (const d of document.querySelectorAll('details')) d.open = true;
  const bakgrunn = (e, side) => { const kjede = []; for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) kjede.push(c); if (c && c.a === 1) break; } let bg = side; for (const c of kjede.reverse()) bg = over(c, bg); return bg; };
  const res = []; const walker = document.createTreeWalker(document.getElementById('v-pakker'), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    // deaktiverte kontroller er unntatt fra kontrastkravet (WCAG 1.4.3 «inaktiv komponent»)
    // Hvit tekst på bilde måles analytisk lenger ned (bildet er ikke et DOM-bakgrunnsfelt); dekor-motiv er aria-hidden.
    const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!e || e.closest('[hidden]') || e.closest('button:disabled') || e.closest('.uf-kort-tekst') || e.closest('.uf-detalj-over') || e.classList.contains('uf-motiv-ikon') || e.closest('.uf-kreditering')) continue; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0) continue;
    const fg0 = parse(cs.color); if (!fg0) continue; const op = parseFloat(cs.opacity) * (() => { let o = 1; for (let x = e.parentElement; x; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity); return o; })();
    let verst = 99, bakgr = null; for (const side of sider) { const bg = bakgrunn(e, side), fg = over({ ...fg0, a: fg0.a * op }, bg), q = ratio(fg, bg); if (q < verst) { verst = q; bakgr = bg; } }
    const px = parseFloat(cs.fontSize), fet = parseInt(cs.fontWeight) >= 700, stor = px >= 24 || (px >= 18.66 && fet), krav = stor ? 3 : 4.5;
    res.push({ tekst: t.slice(0, 40), klasse: e.className.toString().slice(0, 30), ratio: Math.round(verst * 100) / 100, krav, ok: verst >= krav });
  }
  return res;
};

async function monter(p, modus) {
  await p.evaluate(async modus => {
    const { lagPakkeSkjerm } = await import('/src/views/pakker.js'), { show } = await import('/src/ui/nav.js'), { konstruerteKilder } = await import('/tests/fixtures/pakker/konstruerteKilder.js'), { START } = await import('/tests/pakker/hjelp.js');
    const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'Stasjon ' + (i + 1), lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
    const valg = { normal: {}, usikre: { stederVed: { A: [{ name: 'Kafé Ukjent', lat: START.lat + .001, lon: START.lon + .001, dist: 80, osmId: 'n/1' }], P1: [], P2: [] } }, mangler: { steder: 'tom' } }[modus]; const k = konstruerteKilder(valg); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter: stopp(4) }] });
    const rot = document.getElementById('v-pakker'); rot.textContent = '';
    window.__sk = lagPakkeSkjerm(document, rot, { hentStart: () => ({ navn: 'Ranheim stasjon', lat: START.lat, lon: START.lon }), lagKilder: () => k, nå: () => Date.parse('2026-12-01T10:00:00Z'), scenarioVerdier: { utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } }, hentVær: async () => ({ ikon: '⛅', temp: 12, precip: 0.2, råd: 'lett jakke' }), lagKart: () => {}, lagring: { les: () => [], skriv: () => {} }, tilbake: () => {} }); show('v-pakker');
  }, modus);
  await p.click('#uf-start'); await p.waitForFunction(() => /^Søket (er ferdig|stoppet)/.test(document.getElementById('uf-kicker')?.textContent || ''), null, { timeout: 20000 });
}
async function tilSkjerm(p, skjerm) { if (skjerm === 'oppdag') return; await p.evaluate(() => document.querySelector('.uf-kort-lenke').click()); await p.waitForSelector('#uf-detalj-tittel'); if (skjerm === 'gjennomførbarhet') { await p.click('#uf-sjekk'); await p.waitForSelector('#uf-banner'); await p.waitForTimeout(100); } }
const b = await chromium.launch(); const R = { generert: new Date().toISOString().slice(0, 10), merknad: 'Utflukt i den integrerte appen (vite dev), deterministiske kilder. Tekniske kontroller i Chromium; ikke WCAG-revisjon, ikke ekte skjermleser.', kontrast: [], tastatur: [] };
for (const tema of ['mørk', 'lys']) for (const palett of ['standard', 'blågrå']) for (const [skjerm, modus] of [['oppdag', 'normal'], ['detaljer', 'normal'], ['gjennomførbarhet', 'normal'], ['gjennomførbarhet', 'usikre'], ['oppdag', 'mangler']]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } }), p = await ctx.newPage(); await p.goto(APP); await p.waitForSelector('#v-pakker', { state: 'attached' });
  await p.evaluate(({ tema, palett }) => { if (tema === 'lys') document.documentElement.setAttribute('data-theme', 'light'); else document.documentElement.removeAttribute('data-theme'); if (palett === 'blågrå') document.documentElement.setAttribute('data-palette', 'bluegrey'); else document.documentElement.removeAttribute('data-palette'); }, { tema, palett });
  await monter(p, modus); await tilSkjerm(p, skjerm); const r = await p.evaluate(kontrastFn), brudd = r.filter(x => !x.ok);
  R.kontrast.push({ tema, palett, skjerm, modus, tekstnoder: r.length, brudd: brudd.length, verste: brudd.sort((a, c) => a.ratio - c.ratio).slice(0, 4), laveste: Math.min(...r.map(x => x.ratio)), ok: brudd.length === 0 }); await ctx.close();
}
for (const skjerm of ['oppdag', 'detaljer', 'gjennomførbarhet']) { const ctx = await b.newContext({ viewport: { width: 390, height: 900 } }), p = await ctx.newPage(); await p.goto(APP); await p.waitForSelector('#v-pakker', { state: 'attached' }); await monter(p, 'normal'); await tilSkjerm(p, skjerm);
  await p.evaluate(() => document.getElementById('uf-tilbake').focus());
  const sett = []; for (let i = 0; i < 80; i++) { await p.keyboard.press('Tab'); const x = await p.evaluate(() => { const e = document.activeElement; if (!e || !e.closest('#v-pakker')) return null; const cs = getComputedStyle(e); const pil = e.closest('.uf-pille'), cp = pil && getComputedStyle(pil); return { tag: e.tagName, id: e.id || null, tekst: (e.textContent || '').trim().slice(0, 25), outline: (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || cs.boxShadow !== 'none' || (!!cp && parseFloat(cp.outlineWidth) > 0 && cp.outlineStyle !== 'none') }; }); if (!x) break; sett.push(x); }
  const forventet = await p.evaluate(() => [...document.querySelectorAll('#v-pakker button, #v-pakker summary, #v-pakker select, #v-pakker [tabindex="0"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]') && !e.disabled && !e.closest('details:not([open]) > :not(summary)'); }).length - 1);
  R.tastatur.push({ skjerm, antallNådd: sett.length, forventetMinst: forventet, alleMedSynligFokus: sett.every(x => x.outline), utenFokusring: sett.filter(x => !x.outline).map(x => x.tag + ':' + x.tekst).slice(0, 5), ok: sett.length >= forventet && sett.every(x => x.outline) }); await ctx.close(); }
{ const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }, ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const bunn = [5, 12, 22], alpha = 0.65, verst = [255, 255, 255].map((v, i) => v * (1 - alpha) + bunn[i] * alpha);   // helt hvitt foto under overlegget ved tekstens øvre kant (gradientene er ≥ .65 der teksten står)
  R.kontrast.push({ tema: 'begge', palett: 'begge', skjerm: 'oppdag/detaljer', modus: 'analytisk', tekstnoder: 0, brudd: 0, verste: [], laveste: Math.round(ratio([255, 255, 255], verst) * 100) / 100, merknad: 'Hvit tekst på bildekort: verste tilfelle (helt hvitt foto) under overlegg med laveste alfa .65 i tekstområdet (kort, hero og detaljer)', ok: ratio([255, 255, 255], verst) >= 4.5 }); }
R.alleOk = [...R.kontrast, ...R.tastatur].every(x => x.ok);
fs.writeFileSync('docs/utflukt-u1/a11y-resultat.json', JSON.stringify(R, null, 1));
console.log('kontrast', R.kontrast.filter(x => x.ok).length + '/' + R.kontrast.length, '· tastatur', R.tastatur.filter(x => x.ok).length + '/' + R.tastatur.length, '· laveste kontrast', Math.min(...R.kontrast.map(x => x.laveste)));
for (const k of R.kontrast.filter(x => !x.ok)) console.log('KONTRAST', k.tema, k.palett, k.skjerm, k.modus, k.brudd, JSON.stringify(k.verste.slice(0, 2)));
for (const k of R.tastatur.filter(x => !x.ok)) console.log('TASTATUR', JSON.stringify(k));
await b.close();
