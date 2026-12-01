#!/usr/bin/env node
/**
 * C1 stoppunkt 2: tekniske tilgjengelighetskontroller av prototypen (Playwright/chromium). IKKE en WCAG-revisjon og IKKE en test med ekte skjermleser.
 * Krever statisk server:  python3 -m http.server 8765 --bind 127.0.0.1      Kjør: node scratchpad/c1-a11y.mjs  → skriver docs/c1-skjermbilder/a11y-resultat.json
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url)); const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8765/prototype/pakker/index.html';
const url = (s, steg, tema, palett) => `${BASE}?scenario=${s}&hastighet=steg&steg=${steg}&tema=${encodeURIComponent(tema)}&palett=${encodeURIComponent(palett)}`;
const b = await chromium.launch(); const R = { generert: new Date().toISOString().slice(0, 10), merknad: 'Tekniske kontroller i Chromium. Ikke WCAG-revisjon, ikke ekte skjermleser.', overskrifter: [], live: [], tastatur: [], kontrast: [], reflow: [], cssDokumentskalering: [], tre: null };
const ny = async (bredde = 390, h = 900) => { const ctx = await b.newContext({ viewport: { width: bredde, height: h } }); const p = await ctx.newPage(); return { ctx, p }; };

/* 1. Overskriftsstruktur ------------------------------------------------------------------------------------------------ */
for (const [s, steg] of [['S1', 10], ['S1', 99], ['S4', 1], ['S6', 99], ['S11', 99]]) {
  const { ctx, p } = await ny(); await p.goto(url(s, steg, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift');
  const nivå = await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4')].map(h => +h.tagName[1])), mains = await p.evaluate(() => document.querySelectorAll('main').length);
  let hopp = 0, første = nivå[0]; for (let i = 1; i < nivå.length; i++) if (nivå[i] - nivå[i - 1] > 1) hopp++;
  R.overskrifter.push({ scenario: s, steg, antall: nivå.length, førsteNivå: første, hoppIOverskrifter: hopp, mainLandmarks: mains, ok: første === 1 && hopp === 0 && mains === 1 }); await ctx.close();
}

/* 2. Skjermleserstatus: én live-region, listen ikke live, få meldinger --------------------------------------------------- */
for (const s of ['S1', 'S3', 'S7', 'S6']) {
  const { ctx, p } = await ny(); await p.goto(url(s, 0, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift');
  await p.evaluate(() => { window.__logg = []; const o = new MutationObserver(() => window.__logg.push(document.getElementById('pk-status').textContent)); o.observe(document.getElementById('pk-status'), { childList: true, characterData: true, subtree: true }); });
  let antall = 0; while (antall < 150) { const ferdig = await p.evaluate(() => document.getElementById('pk-k-neste').disabled); if (ferdig) break; await p.click('#pk-k-neste'); antall++; }   // ett klikk om gangen: hver DOM-endring blir et eget observert øyeblikk
  const info = await p.evaluate(() => ({ logg: window.__logg, liveRegioner: document.querySelectorAll('[aria-live],[role=status],[role=alert],[role=log]').length, listeLive: !!document.getElementById('pk-resultater').closest('[aria-live]') || document.getElementById('pk-resultater').hasAttribute('aria-live'), busyEtter: document.getElementById('pk-resultater').getAttribute('aria-busy') }));
  R.live.push({ scenario: s, hendelser: antall, kunngjøringer: info.logg.length, lengsteTegn: Math.max(0, ...info.logg.map(x => x.length)), liveRegioner: info.liveRegioner, listeErLive: info.listeLive, ariaBusyVedFerdig: info.busyEtter, meldinger: info.logg,
    ok: info.liveRegioner === 1 && !info.listeLive && info.logg.length <= 8 && Math.max(0, ...info.logg.map(x => x.length)) < 220 }); await ctx.close();
}

/* 3. Tastatur: alt nåbart, synlig fokusring -------------------------------------------------------------------------------- */
for (const [s, steg] of [['S4', 1], ['S1', 10]]) {
  const { ctx, p } = await ny(); await p.goto(url(s, steg, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift');
  const mål = await p.evaluate(() => [...document.querySelectorAll('button:not([disabled]),select,summary,a[href],[tabindex="0"]')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); const start = e.tagName === 'SUMMARY' ? e.parentElement.parentElement : e.parentElement; return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden]') && !(start && start.closest('details:not([open])')); }).length);   // innhold i lukket details er ikke tabbart (riktig oppførsel)
  const nådd = new Set(); let utenRing = 0, sett = 0, ugyldigRekkefølge = 0, forrigeY = -1;
  await p.keyboard.press('Tab');
  for (let i = 0; i < 400; i++) {
    const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return { id: String([...document.querySelectorAll('*')].indexOf(e)), w: cs.outlineWidth, st: cs.outlineStyle, sh: cs.boxShadow, y: r.top + scrollY, synlig: r.width > 0 }; });
    if (!f) break; if (nådd.has(f.id)) break; nådd.add(f.id); sett++;
    const ring = (parseFloat(f.w) >= 2 && f.st !== 'none') || (f.sh && f.sh !== 'none'); if (!ring) utenRing++;
    if (f.y + 5 < forrigeY) ugyldigRekkefølge++; forrigeY = f.y; await p.keyboard.press('Tab');
  }
  R.tastatur.push({ scenario: s, steg, interaktiveSynlige: mål, fokusertViaTab: sett, utenSynligFokusring: utenRing, rekkefølgeHopp: ugyldigRekkefølge, ok: utenRing === 0 && ugyldigRekkefølge === 0 && sett >= Math.min(mål, 40) });
  await ctx.close();
}
{ const { ctx, p } = await ny(); await p.goto(url('S4', 1, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift');   // Enter/Space på knapper og summary
  const før = await p.evaluate(() => document.querySelector('.pk-kort details').open); await p.focus('.pk-kort summary'); await p.keyboard.press('Enter'); const etter = await p.evaluate(() => document.querySelector('.pk-kort details').open);
  await p.focus('[data-hastighet="1"]'); await p.keyboard.press('Space'); const trykket = await p.evaluate(() => document.querySelector('[data-hastighet="1"]').getAttribute('aria-pressed'));
  R.tastatur.push({ scenario: 'S4', steg: 1, summaryMedEnter: før !== etter, knappMedSpace: trykket === 'true', ok: før !== etter && trykket === 'true' }); await ctx.close(); }

/* 4. Kontrast (WCAG-formel), lys/mørk × standard/blågrå ---------------------------------------------------------------- */
const kontrastFn = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const over = (f, bg) => ({ r: f.r * f.a + bg.r * (1 - f.a), g: f.g * f.a + bg.g * (1 - f.a), b: f.b * f.a + bg.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 }; };
  const sider = [hex(cssVar('--bg'))]; const grad = cssVar('--bg-gradient').match(/#[0-9a-fA-F]{3,6}/g) || []; for (const g of grad) sider.push(hex(g));
  for (const d of document.querySelectorAll('details')) d.open = true;
  const bakgrunn = (e, side) => { const kjede = []; for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) kjede.push(c); if (c && c.a === 1) break; } let bg = side; for (const c of kjede.reverse()) bg = over(c, bg); return bg; };
  const res = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    // deaktiverte kontroller er unntatt fra kontrastkravet (WCAG 1.4.3 «inaktiv komponent»)
    const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!e || e.closest('[hidden]') || e.closest('button:disabled')) continue; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0) continue;
    const fg0 = parse(cs.color); if (!fg0) continue; const op = parseFloat(cs.opacity) * (() => { let o = 1; for (let x = e.parentElement; x; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity); return o; })();
    let verst = 99, bakgr = null; for (const side of sider) { const bg = bakgrunn(e, side), fg = over({ ...fg0, a: fg0.a * op }, bg), q = ratio(fg, bg); if (q < verst) { verst = q; bakgr = bg; } }
    const px = parseFloat(cs.fontSize), fet = parseInt(cs.fontWeight) >= 700, stor = px >= 24 || (px >= 18.66 && fet), krav = stor ? 3 : 4.5;
    res.push({ tekst: t.slice(0, 40), klasse: e.className.toString().slice(0, 30), ratio: Math.round(verst * 100) / 100, krav, ok: verst >= krav });
  }
  return res;
};
for (const tema of ['mørk', 'lys']) for (const palett of ['standard', 'blågrå']) for (const [s, steg] of [['S1', 10], ['S4', 1], ['S7', 99], ['S10', 99]]) {
  const { ctx, p } = await ny(); await p.goto(url(s, steg, tema, palett)); await p.waitForSelector('#pk-t-overskrift'); const r = await p.evaluate(kontrastFn);
  const brudd = r.filter(x => !x.ok); R.kontrast.push({ tema, palett, scenario: s, steg, tekstnoder: r.length, brudd: brudd.length, verste: brudd.sort((a, b) => a.ratio - b.ratio).slice(0, 4), lavesteRatio: Math.min(...r.map(x => x.ratio)), ok: brudd.length === 0 }); await ctx.close();
}

/* 5. Reflow / emulert nettleserzoom -------------------------------------------------------------------------------------
 * Playwright har ikke bruker-UI-zoom. En nettleser gjør ved sidezoom dette: CSS-viewporten blir smalere (bredde/zoom) og pikseltettheten høyere (DSF × zoom).
 * Vi gjør det samme: 200 % på 375 px → CSS-viewport 188 px, DSF 4 (1,5·… avrundet opp); WCAG 1.4.10 reflow → 320 CSS-px (tilsvarer 400 % på 1280 px), DSF 4.
 * Kontroller: ingen horisontal scroll, ingen element (utenfor den egne rullbare hendelsesloggen) som stikker ut av viewporten, ingen overlappende tekstblokker, og alle knapper/valg er innenfor viewporten.
 * GRENSER (sies i rapporten): emulert, bare Chromium, ikke «bare tekstforstørring», ikke ekte enhet. */
for (const [navn, bredde] of [['200 % på 375 px (188 CSS-px)', 188], ['WCAG-reflow (320 CSS-px, 400 % på 1280 px)', 320]]) for (const s of ['S1', 'S4', 'S6', 'S7', 'S10']) {
  const ctx = await b.newContext({ viewport: { width: bredde, height: 800 }, deviceScaleFactor: 4 }), p = await ctx.newPage();
  await p.goto(url(s, s === 'S1' ? 10 : 99, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift'); await p.waitForTimeout(150);
  const o = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth, synlig = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('details:not([open]) > :not(summary)'); };
    const ute = [...document.querySelectorAll('main *')].filter(e => synlig(e) && !e.closest('.pk-logg-rull') && !e.closest('select')).filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 1 || r.left < -1; }).map(e => e.tagName + '.' + e.className).slice(0, 5);
    const blokker = [...document.querySelectorAll('main p, main li, main h2, main h3, main h4, main summary, main button, main label')].filter(e => synlig(e) && !e.closest('.pk-logg-rull') && !e.querySelector('p,li,h2,h3,h4,button,summary,label'));
    const rek = blokker.map(e => ({ e, r: e.getBoundingClientRect() })), overlapp = [];
    for (let a = 0; a < rek.length; a++) for (let c = a + 1; c < rek.length; c++) { const x = rek[a].r, y = rek[c].r, w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 2) overlapp.push((rek[a].e.textContent.trim().slice(0, 25)) + ' × ' + (rek[c].e.textContent.trim().slice(0, 25))); }
    const knapper = [...document.querySelectorAll('main button, main select, main summary')].filter(synlig).map(e => e.getBoundingClientRect()), utenforKnapp = knapper.filter(r => r.left < -1 || r.right > vw + 1).length;
    return { vw, sw: document.documentElement.scrollWidth, ute, overlapp: overlapp.slice(0, 5), antallBlokker: blokker.length, knapper: knapper.length, utenforKnapp, dpr: window.devicePixelRatio };
  });
  R.reflow.push({ metode: navn, scenario: s, cssViewport: o.vw, deviceScaleFactor: o.dpr, scrollWidth: o.sw, horisontalScroll: o.sw > o.vw + 1, utenforViewport: o.ute, overlappendeTekst: o.overlapp, kontrollerTestet: o.knapper, kontrollerUtenforViewport: o.utenforKnapp, sjekketBlokker: o.antallBlokker, ok: o.sw <= o.vw + 1 && !o.ute.length && !o.overlapp.length && o.utenforKnapp === 0 }); await ctx.close(); }
/* 5b. CSS-dokumentskalering (style.zoom = 2): IKKE nettleserzoom, bare en grov kontroll av at ingenting er avhengig av fast bredde ----- */
for (const s of ['S1', 'S4', 'S10']) { const { ctx, p } = await ny(375, 800); await p.goto(url(s, s === 'S1' ? 10 : 99, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift'); await p.evaluate(() => { document.documentElement.style.zoom = '2'; }); await p.waitForTimeout(150);
  const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })); R.cssDokumentskalering.push({ scenario: s, scrollWidth: o.sw, clientWidth: o.cw, merknad: 'CSS-dokumentskalering, ikke nettleserzoom', ok: o.sw <= o.cw + 1 }); await ctx.close(); }

/* 6. Tilgjengelighetstre (uttrekk) ------------------------------------------------------------------------------------ */
{ const { ctx, p } = await ny(); await p.goto(url('S4', 1, 'mørk', 'standard')); await p.waitForSelector('#pk-t-overskrift');
  let snap = null; try { snap = await p.locator('body').ariaSnapshot(); } catch (e) { snap = 'ariaSnapshot utilgjengelig: ' + e.message; }
  fs.mkdirSync('scratchpad/data', { recursive: true }); fs.writeFileSync('scratchpad/data/c1-a11y-tre-S4.txt', String(snap));
  const roller = {}; for (const m of String(snap).matchAll(/^\s*- (\w+)/gm)) roller[m[1]] = (roller[m[1]] || 0) + 1; R.tre = { fil: 'scratchpad/data/c1-a11y-tre-S4.txt', roller }; await ctx.close(); }

await b.close();
const alleOk = [...R.overskrifter, ...R.live, ...R.tastatur, ...R.kontrast, ...R.reflow, ...R.cssDokumentskalering].every(x => x.ok); R.alleOk = alleOk;
fs.mkdirSync('docs/c1-skjermbilder', { recursive: true }); fs.writeFileSync('docs/c1-skjermbilder/a11y-resultat.json', JSON.stringify(R, null, 1));
const sum = k => `${R[k].filter(x => x.ok).length}/${R[k].length}`;
console.log(`overskrifter ${sum('overskrifter')} · live ${sum('live')} · tastatur ${sum('tastatur')} · kontrast ${sum('kontrast')} · reflow ${sum('reflow')} · cssDokumentskalering ${sum('cssDokumentskalering')}`);
for (const k of R.kontrast.filter(x => !x.ok)) console.log('KONTRAST', k.tema, k.palett, k.scenario, k.brudd, JSON.stringify(k.verste.slice(0, 2)));
for (const k of [...R.overskrifter, ...R.live, ...R.tastatur, ...R.reflow, ...R.cssDokumentskalering].filter(x => !x.ok)) console.log('BRUDD', JSON.stringify(k).slice(0, 300));
