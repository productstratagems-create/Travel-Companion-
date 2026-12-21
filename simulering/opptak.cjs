#!/usr/bin/env node
// Tar opp et scenario LIVE mot api.entur.io (ekte klokke, ekte tid) og lagrer simulering/opptak/<scenario.opptak>.json.gz.
// Bruk: npm run sim:opptak -- <scenario>   (tar like lang tid som scenarioet, 5–10 min). Krever nett mot api.entur.io og kjørende/startbar dev-server.
// Alt annet (geonorge, fliser, valhalla) blokkeres — som i replay. Opptaket er et øyeblikksbilde: tid og sted står i filnavnet.
const fs = require('fs'); const path = require('path'); const zlib = require('zlib'); const { spawn } = require('child_process'); const http = require('http');
const K = require('./kjor.cjs'); const R = require('./lib/ren.cjs'); const ROT = path.join(__dirname, '..');
const svarer = port => new Promise(res => { const q = http.get({ host: 'localhost', port, path: '/', timeout: 1500 }, r => { r.resume(); res(true); }); q.on('error', () => res(false)); q.on('timeout', () => { q.destroy(); res(false); }); });
(async () => {
  const navn = process.argv[2]; if (!navn) { console.log('Bruk: npm run sim:opptak -- <scenario>'); process.exit(1); }
  const s = K.løs(navn); const CFG = s.sted; const port = +(process.env.SIM_PORT || 5199); let vite = null;
  if (!(await svarer(port))) { vite = spawn(path.join(ROT, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort'], { cwd: ROT, stdio: 'ignore' }); for (let i = 0; i < 60 && !(await svarer(port)); i++) await new Promise(r => setTimeout(r, 500)); }
  const HER = CFG.HER, MÅL = CFG.MÅL, M_LAT = R.M_LAT, M_LON = R.mLon(HER.lat);
  const GANGM = Math.hypot((MÅL.lat - HER.lat) * M_LAT, (MÅL.lon - HER.lon) * M_LON), KURS = (Math.atan2((MÅL.lon - HER.lon) * M_LON, (MÅL.lat - HER.lat) * M_LAT) * 180 / Math.PI + 360) % 360;
  const brøk = f => ({ lat: HER.lat + (MÅL.lat - HER.lat) * f, lon: HER.lon + (MÅL.lon - HER.lon) * f });
  const verset = (s.kontroll && s.kontroll.verset) || { nordM: 0, østM: 0 }; const forsk = pt => ({ lat: pt.lat + verset.nordM / M_LAT, lon: pt.lon + verset.østM / M_LON });
  let RUTE = null; if (s.type === 'ombord') { RUTE = R.traséer(K.lastOpptak(s.ombord.formFra || s.opptak)).get(s.ombord.sj); if (!RUTE) throw new Error('ingen geometri for ' + s.ombord.sj); }
  const { prng } = await import(path.join(ROT, 'tests/fixtures/posisjon/bevegelse.js')); const { gauss } = prng(s.seed || 7);
  const { chromium } = K.lastPlaywright(); const b = await chromium.launch(); const kall = [], andre = new Set();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Oslo', permissions: ['geolocation'] });
    await ctx.route('**/*', async r => { const rq = r.request(), u = new URL(rq.url());
      if (u.hostname === 'localhost') return r.continue();
      if (u.hostname === 'api.entur.io') { const t = Date.now(); const res = await r.fetch(); const body = await res.text(); kall.push({ mottattMs: t, url: rq.url(), metode: rq.method(), body: rq.postData(), status: res.status(), svar: body }); return r.fulfill({ response: res, body }); }
      andre.add(u.hostname); return r.abort('failed'); });
    await ctx.addInitScript(`window.__probe = true; localStorage.setItem('default::t.fasteStoppAvvist','1');`);
    const p = await ctx.newPage(); await p.addInitScript(K.STUB); const t0 = Date.now();
    const emit = (pt, o = {}) => p.evaluate(a => window.__sim.emit(a), o.stille ? { lat: pt.lat, lon: pt.lon, acc: 10, ...o } : { lat: pt.lat + gauss() * 4 / M_LAT, lon: pt.lon + gauss() * 4 / M_LON, acc: 10, ...o });
    await p.goto('http://localhost:' + port + '/'); await p.waitForTimeout(5000); const hopp = p.getByText('Hopp over for nå'); if (await hopp.count()) await hopp.first().click().catch(() => {});
    await p.waitForTimeout(2000); await p.evaluate(async () => { const n = await import('/src/ui/nav.js'); n.navTo('v-reisekort'); }); await emit(forsk(HER), { speed: 0, stille: true }); await p.waitForTimeout(15000);
    const fx = { avstiger: null }; const ctxF = { HER, MÅL, GANGM, KURS, RUTE, forsk, M_LAT, M_LON, ombord: s.ombord, brøk };
    for (const [fase, varig] of K.PLAN(s)) { const STEG = fase.startsWith('O') && fase !== 'O0-stå' ? 2 : 5; if (fase === 'S2-grå-feil') await p.evaluate(() => window.__sim.err(2));
      for (let t = 0; t < varig; t += STEG) { const f = K.lagFiks(ctxF, fx, fase, t); if (f && f.pt) await emit(f.pt, f.o); await p.waitForTimeout(STEG * 1000); } }
    const raa = { opptakStartMs: t0, opptakIso: new Date(t0).toISOString(), scenario: navn, kall, andreVerter: [...andre] };
    const ut = path.join(__dirname, 'opptak', s.opptak + '.json.gz'); fs.writeFileSync(ut, zlib.gzipSync(Buffer.from(JSON.stringify(raa)), { level: 9 }));
    console.log('lagret', path.relative(ROT, ut), '|', kall.length, 'Entur-kall |', raa.opptakIso);
  } finally { await b.close(); if (vite) vite.kill(); }
})();
