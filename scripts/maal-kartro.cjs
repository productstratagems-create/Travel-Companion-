#!/usr/bin/env node
/**
 * Måler om Reisekort-kartet er urolig (v1.218.558, «Kartet er urolig»). Kjører den ekte appen (vite dev, port 5199) i Chromium med emulert posisjon, GPS-støy og ekte Entur,
 * og logger hver gang symbolene (`.rs-mark`, glyfer) eller kartets panorering endres de neste 40 sekundene.
 *   npx vite --port 5199 --strictPort &
 *   NODE_PATH=$(npm root -g) node scripts/maal-kartro.cjs <utmappe> [lat lon jitter_m]     # standard: 59.8440 10.8180 0
 * Rolig kart = «endringer: 1» (den første tegningen). Før v1.218.558 ga 60 m støy 9 endringer på 40 s.
 * Krever Playwright (global) og nett mot api.entur.io; flisene (Stadia) er ofte blokkert i sandkassen, og det påvirker ikke målingen.
 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, geolocation: { latitude: +(process.argv[3] || 59.8440), longitude: +(process.argv[4] || 10.8180), accuracy: 25 }, permissions: ['geolocation'], locale: 'nb-NO' });
  const p = await ctx.newPage();
  p.on('console', m => { if (/kart-omtegning|feil|error/i.test(m.text())) console.log('[console]', m.text().slice(0, 160)); });
  await p.goto('http://localhost:5199/index.html'); await p.waitForTimeout(4000);
  await p.screenshot({ path: process.argv[2] + '/start.png' });
  for (const t of ['Hopp over for nå']) { const b2 = p.getByText(t); if (await b2.count()) { await b2.first().click().catch(() => {}); await p.waitForTimeout(800); } }
  await p.evaluate(async () => { const m = await import('/src/ui/nav.js'); m.navTo('v-reisekort'); });
  await p.waitForTimeout(8000);
  await p.screenshot({ path: process.argv[2] + '/reisekort.png' });
  const lest = () => p.evaluate(() => { const mp = document.querySelector('#v-reisekort .leaflet-map-pane, #v-auto .leaflet-map-pane, .leaflet-map-pane'); const t = mp ? mp.style.transform : null; const z = document.querySelector('.leaflet-zoom-anim, .leaflet-container'); const mk = document.querySelector('.leaflet-marker-pane .rs-mark, .leaflet-marker-pane *'); const r = mk ? mk.getBoundingClientRect() : null; return { t, ankerY: r ? Math.round(r.top) : null, ankerX: r ? Math.round(r.left) : null, marks: document.querySelectorAll('.rs-mark').length, glyf: document.querySelectorAll('.rs-mark-glyf').length, tekst: [...document.querySelectorAll('.rs-mark-tekst')].map(x => x.textContent).join('|'), tiles: document.querySelectorAll('.leaflet-tile-loaded').length }; });
  const jit = +(process.argv[5] || 0); const base = { latitude: +(process.argv[3] || 59.8440), longitude: +(process.argv[4] || 10.8180) }; let jt = null; if (jit) jt = setInterval(() => { const d = () => (Math.random() - .5) * 2 * jit / 111000; ctx.setGeolocation({ latitude: base.latitude + d(), longitude: base.longitude + d() * 2, accuracy: 20 + Math.random() * 30 }).catch(() => {}); }, 1000);
  const logg = []; let sist = '';
  const t0 = Date.now();
  while (Date.now() - t0 < 40000) { const s = await lest(); const k = JSON.stringify(s); if (k !== sist) { logg.push([Date.now() - t0, k]); sist = k; } await p.waitForTimeout(150); }
  if (jt) clearInterval(jt);
  console.log('endringer:', logg.length); logg.forEach(l => console.log(l[0], l[1].slice(0, 200)));
  await p.screenshot({ path: process.argv[2] + '/slutt.png' });
  await b.close();
})().catch(e => { console.log('FEIL', e.message); process.exit(1); });
