#!/usr/bin/env node
/**
 * C1 stoppunkt 2: skjermbilder av prototypen (Playwright/chromium). Krever en statisk server fra repo-roten:  python3 -m http.server 8765 --bind 127.0.0.1
 *   node scratchpad/c1-skjermbilder.mjs --kuratert   → skriver det kuraterte utvalget til docs/c1-skjermbilder/ + indeks.json
 *   node scratchpad/c1-skjermbilder.mjs --alle       → alle kombinasjoner til scratchpad/data/c1-alle/ (ikke committet)
 * deviceScaleFactor 1.5 (bildene ses av mennesker; holder kuratert utvalg under ca. 10 MB). Ingen nett utover localhost.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8765/prototype/pakker/index.html';
const T = (scenario, steg, bredde, tema, o = {}) => ({ scenario, steg, bredde, tema, palett: o.palett || 'standard', kompakt: o.kompakt, apne: o.apne, zoom: o.zoom, dsf: o.dsf });
/** Et PAR = samme scenario, steg, bredde, palett og visning — bare temaet (lys/mørk) er ulikt. */
const PAR = (nr, navn, scenario, steg, bredde, o, viser) => ['lys', 'mørk'].map(tema => [`${nr}-${navn}-${bredde}-${tema}`, { ...T(scenario, steg, bredde, tema, o), par: nr }, viser + (tema === 'lys' ? ' (lys)' : ' (mørk)')]);
/** KURATERT utvalg: 9 par (18 bilder) + enkeltbilder + reflow-par. `viser` = hva bildet dokumenterer (indekseres i rapporten). */
export const KURATERT = [
  ...PAR('P1', 's1-forste-pakke', 'S1', 1, 390, {}, 'Første pakke (S1, 15,1 s): ikke vurdert ferdig; ingen gjennomførbare; «Søket pågår» er merket beregnet'),
  ...PAR('P2', 's1-forste-gjennomforbare', 'S1', 10, 390, {}, 'Første gjennomførbare pakke (S1, 63,7 s)'),
  ...PAR('P3', 's1-ferdig', 'S1', 49, 390, {}, 'Ferdig søk (S1): søkestatus over overskriften, oversikt over alle fire grupper, omfangstekst'),
  ...PAR('P4', 's1-fire-grupper', 'S1', 49, 390, { kompakt: '1', apne: 'avviste' }, 'Alle fire pakkekategorier (S1; første kort i hver)'),
  ...PAR('P5', 's3-mellomtilstand', 'S3', 20, 375, {}, 'S3 etter 20 pakker: fortsatt ingen bekreftet gjennomførbar; «Søket pågår», «så langt»'),
  ...PAR('P6', 's7-stoppet', 'S7', 99, 375, {}, 'S7: søket STOPPET av tidsgrensen — status over overskriften, «Ingen er bekreftet gjennomførbar», alle gruppetall i brødteksten'),
  ...PAR('P7', 's4-usikre-mangler', 'S4', 1, 390, { kompakt: '1', apne: 'avviste' }, 'S4: «Usikkert» (ukjent åpningstid) skilt fra «Mangler opplysninger» (ingen lunsjsteder) og «Ikke vurdert»'),
  ...PAR('P8', 's10-uttomt', 'S10', 99, 414, { apne: 'avviste' }, 'S10 (KONSTRUERT): uttømt dekning; avviste pakker med hvorfor'),
  ...PAR('P9', 's11-ufullstendig', 'S11', 99, 414, { apne: 'avviste' }, 'S11 (KONSTRUERT): ingen funnet i det som ble undersøkt, men søket er ufullstendig'),
  ['E1-s2-forste-gjennomforbare-390-lys', T('S2', 4, 390, 'lys'), 'ENKELTBILDE: første gjennomførbare tidlig (S2, 4. pakke)'],
  ['E2-s3-forste-gjennomforbare-414-mork', T('S3', 37, 414, 'mørk'), 'ENKELTBILDE: første gjennomførbare sent (S3, pakke 37, 88,6 s)'],
  ['E3-s5-mangler-data-375-mork', T('S5', 1, 375, 'mørk'), 'ENKELTBILDE: S5 manglende datagrunnlag (mangler, ikke umulig)'],
  ['E4-s6-api-feil-390-mork', T('S6', 99, 390, 'mørk'), 'ENKELTBILDE: S6 (KONSTRUERT) API-feil'],
  ['E5-s8-ressursbrudd-390-mork', T('S8', 99, 390, 'mørk'), 'ENKELTBILDE: S8 (KONSTRUERT) ressursbrudd som merknad i omfanget'],
  ['E6-s9-helligdag-375-lys', T('S9', 1, 375, 'lys', { kompakt: '1' }), 'ENKELTBILDE: S9 helligdagsregel (usikkerhet og «Ikke beregnet» sammen)'],
  ['E7-s1-forste-gjennomforbare-390-blagra-mork', T('S1', 10, 390, 'mørk', { palett: 'blågrå' }), 'ENKELTBILDE: blågrå palett (mørk)'],
  ['E8-s1-ferdig-390-blagra-lys', T('S1', 49, 390, 'lys', { palett: 'blågrå', kompakt: '1', apne: 'avviste' }), 'ENKELTBILDE: blågrå palett (lys), alle fire kategorier'],
  ...PAR('R1', 's1-reflow', 'S1', 10, 320, { dsf: 2 }, 'REFLOW: 320 CSS-px bred visning (WCAG 1.4.10 tilsvarer 400 % på 1280 px); ingen horisontal scroll'),
];
const url = t => `${BASE}?scenario=${t.scenario}&hastighet=steg&steg=${t.steg}&tema=${encodeURIComponent(t.tema)}&palett=${encodeURIComponent(t.palett)}${t.kompakt ? '&kompakt=1' : ''}${t.apne ? '&apne=' + t.apne : ''}`;
const MAKS_HOYDE = 1700;   // øvre del av siden (status, omfang, første grupper); resten regenereres med --alle
async function ta(b, t, fil) {
  const ctx = await b.newContext({ viewport: { width: t.bredde, height: 844 }, deviceScaleFactor: t.dsf || 1.5 }); const p = await ctx.newPage();
  const feil = []; p.on('pageerror', e => feil.push(e.message)); p.on('console', m => { if (m.type() === 'error') feil.push(m.text()); });
  await p.goto(url(t)); await p.waitForSelector('#pk-t-overskrift'); await p.waitForTimeout(200);
  if (t.zoom) { await p.evaluate(z => { document.documentElement.style.zoom = String(z); }, t.zoom); await p.waitForTimeout(200); }
  const h = await p.evaluate(() => document.documentElement.scrollHeight), horisontal = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  // Viewporten settes til sidehøyden (maks MAKS_HOYDE): `background-attachment: fixed` gir hvite felt i fullPage-bilder under Chromium.
  await p.setViewportSize({ width: t.bredde, height: Math.min(h, t.kompakt ? 3600 : MAKS_HOYDE) }); await p.waitForTimeout(150);
  await p.screenshot({ path: fil, fullPage: false });
  if (process.argv.includes('--komprimer') || true) { const { execFileSync } = await import('node:child_process'); try { execFileSync('convert', [fil, '+dither', '-colors', '64', 'PNG8:' + fil]); } catch { /* ImageMagick mangler: behold full farge */ } }
  await ctx.close(); return { høyde: h, klippet: h > MAKS_HOYDE, horisontalScroll: horisontal, feil };
}
const modus = process.argv.includes('--alle') ? 'alle' : 'kuratert';
const b = await chromium.launch(); const indeks = [];
if (modus === 'kuratert') {
  fs.mkdirSync('docs/c1-skjermbilder', { recursive: true });
  for (const [navn, t, viser] of KURATERT) { const r = await ta(b, t, `docs/c1-skjermbilder/${navn}.png`); indeks.push({ fil: navn + '.png', ...t, viser, ...r }); console.log(navn, r.høyde, r.horisontalScroll ? 'HORISONTAL SCROLL' : '', r.feil.length ? r.feil : ''); }
  fs.writeFileSync('docs/c1-skjermbilder/indeks.json', JSON.stringify(indeks, null, 1));
} else {
  fs.mkdirSync('scratchpad/data/c1-alle', { recursive: true });
  for (const s of ['S1', 'S2', 'S3', 'S7', 'S4', 'S5', 'S9', 'S6', 'S8', 'S10', 'S11']) for (const br of [375, 390, 414]) for (const tema of ['lys', 'mørk']) { const t = T(s, 99, br, tema); await ta(b, t, `scratchpad/data/c1-alle/${s}-${br}-${tema}.png`); }
}
await b.close();
