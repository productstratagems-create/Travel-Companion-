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
const T = (scenario, steg, bredde, tema, o = {}) => ({ scenario, steg, bredde, tema, palett: o.palett || 'standard', kompakt: o.kompakt, apne: o.apne, zoom: o.zoom });
/** KURATERT utvalg. `viser` = hva bildet dokumenterer (indekseres i rapporten). */
export const KURATERT = [
  ['01-s1-forste-pakke-390-mork', T('S1', 1, 390, 'mørk'), 'Første pakke (S1, 15,1 s): ikke vurdert ferdig; ingen gjennomførbare; «Søket pågår» er merket beregnet.'],
  ['02-s1-mellomtilstand-390-mork', T('S1', 5, 390, 'mørk'), 'Mellomtilstand mens søket pågår (S1): «5 pakker funnet så langt», hendelseslogg med opptakets tidsstempler.'],
  ['03-s1-forste-gjennomforbare-390-mork', T('S1', 10, 390, 'mørk'), 'Første gjennomførbare pakke (S1, 63,7 s): bekreftet-gruppen får sitt første kort.'],
  ['04-s1-mellomtilstand-414-mork', T('S1', 30, 414, 'mørk'), 'Sent i søket (S1): flere pakker i flere grupper; fortsatt «så langt».'],
  ['05-s1-ferdig-390-mork', T('S1', 49, 390, 'mørk'), 'Ferdig søk (S1): sluttresultat fra opptaket med omfangsteksten (stoppesteder, kombinasjoner, hva som ikke er undersøkt).'],
  ['06-s1-ferdig-390-lys', T('S1', 49, 390, 'lys'), 'Samme som 05 i lys visning.'],
  ['07-s1-fire-grupper-390-mork', T('S1', 49, 390, 'mørk', { kompakt: '1', apne: 'avviste' }), 'ALLE FIRE pakkekategoriene (S1; første kort i hver): bekreftet, usikre, kunne ikke vurderes ferdig, går ikke.'],
  ['08-s1-fire-grupper-390-lys', T('S1', 49, 390, 'lys', { kompakt: '1', apne: 'avviste' }), 'Alle fire kategorier i lys visning.'],
  ['09-s2-forste-gjennomforbare-390-lys', T('S2', 4, 390, 'lys'), 'Første gjennomførbare tidlig (S2, 4. pakke).'],
  ['10-s2-ferdig-375-mork', T('S2', 49, 375, 'mørk'), 'Ferdig søk (S2) ved 375 px.'],
  ['11-s3-forste-pakke-375-lys', T('S3', 1, 375, 'lys'), 'Første pakke (S3): ingen gjennomførbare ennå — og de kommer ikke på lenge.'],
  ['12-s3-mellomtilstand-375-mork', T('S3', 20, 375, 'mørk'), 'S3 etter 20 pakker: fortsatt ingen bekreftet gjennomførbar (første kommer ved 88,6 s). «Så langt» er ikke et sluttresultat.'],
  ['13-s3-forste-gjennomforbare-414-mork', T('S3', 37, 414, 'mørk'), 'Første gjennomførbare pakke sent (S3, pakke 37, 88,6 s).'],
  ['14-s3-ferdig-390-lys', T('S3', 49, 390, 'lys'), 'Ferdig søk (S3) i lys visning.'],
  ['15-s7-mellomtilstand-390-mork', T('S7', 6, 390, 'mørk'), 'S7 (45 s-opptak): mellomtilstand uten gjennomførbare.'],
  ['16-s7-stoppet-375-mork', T('S7', 99, 375, 'mørk'), 'Søk STOPPET ufullstendig av tidsgrensen (S7): stoppårsak i klartekst, «ingen gjennomførbare i det vi undersøkte», ikke «ingen muligheter».'],
  ['17-s7-stoppet-414-lys', T('S7', 99, 414, 'lys'), 'S7 stoppet, lys visning, 414 px.'],
  ['18-s4-usikre-390-lys', T('S4', 1, 390, 'lys', { kompakt: '1', apne: 'avviste' }), 'S4 (sluttresultat): bare usikre; de som ikke kunne vurderes ferdig står i egen gruppe; avviste adskilt.'],
  ['19-s5-mangler-data-375-mork', T('S5', 1, 375, 'mørk'), 'S5: manglende datagrunnlag — aldri presentert som umulighet.'],
  ['20-s6-api-feil-390-mork', T('S6', 99, 390, 'mørk'), 'S6 (KONSTRUERT): API-feil, egen tekst og egen tilstand.'],
  ['21-s10-uttomt-390-lys', T('S10', 99, 390, 'lys', { apne: 'avviste' }), 'S10 (KONSTRUERT): uttømt dekning; avviste pakker med hvorfor og notat om resten av dagen.'],
  ['22-s11-ufullstendig-414-lys', T('S11', 99, 414, 'lys', { apne: 'avviste' }), 'S11 (KONSTRUERT): ingen funnet i det som ble undersøkt, men søket er ufullstendig.'],
  ['23-s8-ressursbrudd-390-mork', T('S8', 99, 390, 'mørk'), 'S8 (KONSTRUERT): ressursbrudd meldt som merknad i omfanget.'],
  ['24-s9-helligdag-375-lys', T('S9', 1, 375, 'lys', { kompakt: '1' }), 'S9: lunsjens åpningstid har en helligdagsregel (usikkerhet + «Ikke beregnet» sammen).'],
  ['25-s1-forste-gjennomforbare-390-blagra-mork', T('S1', 10, 390, 'mørk', { palett: 'blågrå' }), 'Blågrå palett (mørk): første gjennomførbare.'],
  ['26-s1-ferdig-390-blagra-lys', T('S1', 49, 390, 'lys', { palett: 'blågrå', kompakt: '1', apne: 'avviste' }), 'Blågrå palett (lys): alle fire kategorier.'],
  ['27-s1-zoom200-375-mork', T('S1', 10, 375, 'mørk', { zoom: 2 }), '200 % zoom ved 375 px: ingenting klippes horisontalt.'],
];
const url = t => `${BASE}?scenario=${t.scenario}&hastighet=steg&steg=${t.steg}&tema=${encodeURIComponent(t.tema)}&palett=${encodeURIComponent(t.palett)}${t.kompakt ? '&kompakt=1' : ''}${t.apne ? '&apne=' + t.apne : ''}`;
const MAKS_HOYDE = 1700;   // øvre del av siden (status, omfang, første grupper); resten regenereres med --alle
async function ta(b, t, fil) {
  const ctx = await b.newContext({ viewport: { width: t.bredde, height: 844 }, deviceScaleFactor: 1.5 }); const p = await ctx.newPage();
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
