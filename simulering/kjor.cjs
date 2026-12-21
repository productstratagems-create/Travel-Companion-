#!/usr/bin/env node
// Simuleringen: kjører den ekte appen (dev-server, Playwright) mot opptatte Entur-data, kontrollert klokke og stubbet GPS.
// Bruk:  npm run sim -- <scenario|alle>   (se docs/simulering.md).  Skriver simulering/ut/<scenario>.json (ikke i git).
const fs = require('fs'); const path = require('path'); const zlib = require('zlib'); const { spawn } = require('child_process'); const http = require('http');
const R = require('./lib/ren.cjs');
const ROT = path.join(__dirname, '..');

function lastPlaywright() {
  try { return require('playwright'); } catch { /* prøv globalt */ }
  try { return require(path.join(require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright')); } catch { /* */ }
  throw new Error('Playwright finnes ikke. Installer globalt (npm i -g playwright) eller sett NODE_PATH.');
}
const bib = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'scenarier.json'), 'utf8'));
/** Løser `som` (arv) og `sted` (referanse til annet scenario) til ett flatt scenario. */
function løs(navn, b = bib(), dybde = 0) {
  const s = b[navn]; if (!s || dybde > 5) throw new Error('ukjent scenario: ' + navn);
  let ut = s.som ? { ...løs(s.som, b, dybde + 1), ...s } : { ...s }; delete ut.som;
  if (s.som && s.ombord) ut.ombord = { ...løs(s.som, b, dybde + 1).ombord, ...s.ombord };
  if (typeof ut.sted === 'string') ut.sted = løs(ut.sted, b, dybde + 1).sted;
  return ut;
}
function lastOpptak(navn) {
  const f = path.join(__dirname, 'opptak', navn + '.json.gz'); if (!fs.existsSync(f)) throw new Error('mangler opptak: ' + f);
  return R.rebaser(JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8')));
}
const svarer = port => new Promise(res => { const q = http.get({ host: 'localhost', port, path: '/', timeout: 1500 }, r => { r.resume(); res(true); }); q.on('error', () => res(false)); q.on('timeout', () => { q.destroy(); res(false); }); });
async function startVite(port) {
  if (await svarer(port)) return { port, stopp: () => {} };
  const p = spawn(path.join(ROT, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort'], { cwd: ROT, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { if (await svarer(port)) return { port, stopp: () => p.kill() }; await new Promise(r => setTimeout(r, 500)); }
  p.kill(); throw new Error('dev-serveren startet ikke på port ' + port);
}

const IKKE_SIM = ['ws.geonorge.no', 'tiles.stadiamaps.com', 'valhalla1.openstreetmap.de'];
const STUB = () => { const w = new Map(); let id = 0; Object.defineProperty(navigator, 'geolocation', { value: { watchPosition(ok, err) { id++; w.set(id, { ok, err }); return id; }, clearWatch(i) { w.delete(i); }, getCurrentPosition() {} }, configurable: true });
  window.__sim = { emit(c) { const p = { coords: { latitude: c.lat, longitude: c.lon, accuracy: c.acc ?? 10, speed: c.speed ?? null, heading: c.heading ?? null }, timestamp: Date.now() }; w.forEach(x => x.ok(p)); return w.size; }, err(code) { w.forEach(x => x.err && x.err({ code, message: 'sim ' + code })); } }; };
const MERK_FETCH = () => { const f = window.fetch; window.fetch = function (inp, init) { try { const u = typeof inp === 'string' ? inp : inp.url; if (/^https:\/\/api\.entur\.io\//.test(u) && typeof inp === 'string') inp = u + (u.includes('?') ? '&' : '?') + '__simt=' + Date.now(); } catch (e) { /* */ } return f.call(this, inp, init); }; };

const OBS = CFG => import('/src/geo.js').then(async g => {
  const ps = await import('/src/position.js'), k = await import('/src/kontekst.js'), { state } = await import('/src/state.js');
  const nå = Date.now(), ps0 = ps.posState(g.posNå()), c = k.hent(nå), t = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null;
  const post = JSON.parse(localStorage.getItem('default::t.anbefalingsregnskap') || '[]');
  return { simNå: nå, pos: { kind: ps0.kind, grå: ps.posGrå(ps0), gpsError: state.gpsError, gangTil: g.gangTil({ lat: CFG.stopp.lat, lon: CFG.stopp.lon }) ? 'minutter' : null },
    kontekst: { bevegelse: c.movement && c.movement.state, modus: c.movement && c.movement.mode, retningMotMål: k.retningTil(CFG.mål, nå) },
    merkelapp: t(document.querySelector('#auto-where .set-label')), stoppnavn: t(document.querySelector('.auto-stop-label')), posNote: [...document.querySelectorAll('.auto-pos-note')].map(t),
    anb: [...document.querySelectorAll('.anb-kort')].map(e => t(e).slice(0, 170)),
    rader: [...document.querySelectorAll('.at-rad')].map(e => ({ linje: e.dataset.linje || null, ms: e.dataset.ms ? +e.dataset.ms : null, front: t(e.querySelector('.at-front')), innstilt: e.classList.contains('at-innstilt'), gaaOm: !!e.querySelector('.at-min-gaa'), aria: e.getAttribute('aria-label') })),
    nesteStopp: ((document.getElementById('v-auto') || document.body).innerText.match(/[^\n]*(neste stopp|stopp igjen|du er ombord|Du er på|av her|Gå av)[^\n]*/gi) || []).slice(0, 4),
    obs: window.__obs ? window.__obs() : 'mangler',
    regnskap: post.map(q => ({ turId: q.turId, avgangMs: q.avgangMs, gj: q.gjennomførbarhet, erstatning: q.erstatning, erstattetAv: q.erstattetAv })) };
});

const PLAN = s => s.type === 'ombord'
  ? [['O0-stå', s.ombord.startS, [30]], ['O1-reise', s.ombord.avstigAvstM ? Math.ceil(s.ombord.avstigAvstM / s.ombord.fart) : 200, s.ombord.avstigAvstM ? [10, 20, 30, 45, 60, 90, 105] : [10, 20, 30, 45, 60, 90, 120, 180]], ...(s.ombord.avstigAvstM ? [['O2-avstigning', 130, [10, 25, 40, 70, 100, 130]]] : [])]
  : [['S0-stå', 60, [55]], ['S1-gå', 150, [75, 150]], ['S2-grå-' + s.gråVei, 240, s.gråVei === 'feil' ? [10, 60, 150, 240] : [10, 60, 90, 150, 240]], ['S3-fersk', 60, [5, 60]]];


/** Felles for kjøring og opptak: hvilken fiks sendes i `fase` etter `t` sekunder. Ren bortsett fra `fx.avstiger` (siste ride-punkt). */
function lagFiks(c, fx, fase, t) {
  const { HER, GANGM, KURS, RUTE, forsk, M_LAT, M_LON, ombord: om, brøk } = c;
  if (fase === 'O0-stå') return { pt: forsk(HER), o: { speed: 0, stille: true }, info: { speed: 0 } };
  if (fase === 'O1-reise') { const q = R.langs(RUTE, HER, (t + 2) * om.fart); const pt = forsk(q); fx.avstiger = { q, avstM: (t + 2) * om.fart };
    return { pt, o: { speed: om.fart, heading: q.kurs }, info: { speed: om.fart, heading: Math.round(q.kurs), avsluttet: q.avsluttet }, minAvvik: Math.round(R.avstTilRute(RUTE, pt)) }; }
  if (fase === 'O2-avstigning') { // bremser (0–20 s), står (20–40 s), går vinkelrett vekk fra sporet (1,3 m/s)
    const q = fx.avstiger.q; const nord = Math.cos(q.kurs * Math.PI / 180), øst = Math.sin(q.kurs * Math.PI / 180); let fart, d;
    if (t < 20) { fart = om.fart * (1 - (t + 2) / 20); d = (om.fart + fart) / 2 * (t + 2); } else if (t < 40) { fart = 0; d = om.fart * 10; } else { fart = 1.3; d = om.fart * 10; }
    const q2 = R.langs(RUTE, HER, fx.avstiger.avstM + d); const side = t >= 40 ? (t - 38) * 1.3 : 0;
    return { pt: forsk({ lat: q2.lat + (-øst * side) / M_LAT, lon: q2.lon + (nord * side) / M_LON }), o: { speed: fart, heading: q2.kurs, stille: fart === 0 }, info: { speed: fart, sideM: Math.round(side) } }; }
  if (fase === 'S0-stå') return { pt: HER, o: { speed: 0, stille: true }, info: { speed: 0 } };
  if (fase === 'S1-gå') return { pt: brøk(Math.min(1, (t + 5) * 1.3 / GANGM)), o: { speed: 1.3, heading: KURS }, info: { speed: 1.3 } };
  if (fase === 'S3-fersk') return { pt: brøk(Math.min(1, (150 * 1.3) / GANGM)), o: { speed: 0, stille: true }, info: { speed: 0 } };
  return null; // S2-grå: ingen fikser
}

async function kjørEtt(navn, { port = +(process.env.SIM_PORT || 5199), katalogUt = path.join(__dirname, 'ut') } = {}) {
  const s = løs(navn); const o = lastOpptak(s.opptak); const rp = R.lagReplay(o); const T0 = o.T0; const CFG = s.sted;
  const alleTrasér = R.traséer(o); const HER = CFG.HER, MÅL = CFG.MÅL; const M_LAT = R.M_LAT, M_LON = R.mLon(HER.lat);
  const GANGM = Math.hypot((MÅL.lat - HER.lat) * M_LAT, (MÅL.lon - HER.lon) * M_LON), KURS = (Math.atan2((MÅL.lon - HER.lon) * M_LON, (MÅL.lat - HER.lat) * M_LAT) * 180 / Math.PI + 360) % 360;
  const brøk = f => ({ lat: HER.lat + (MÅL.lat - HER.lat) * f, lon: HER.lon + (MÅL.lon - HER.lon) * f });
  let RUTE = null, verset = { nordM: 0, østM: 0 }, kontrollInfo = null;
  if (s.type === 'ombord') {
    const formKilde = s.ombord.formFra ? R.traséer(lastOpptak(s.ombord.formFra)) : alleTrasér;
    RUTE = formKilde.get(s.ombord.sj); if (!RUTE) throw new Error('ingen geometri for ' + s.ombord.sj + ' i ' + (s.ombord.formFra || s.opptak));
    if (s.kontroll) {   // negativ kontroll: sporet forskyves bort fra ALLE opptatte traséer (verset oppgis, eller finnes automatisk)
      const spor = []; for (let t = 0; t <= 300; t += 2) { const q = R.langs(RUTE, HER, (t + 2) * s.ombord.fart); spor.push({ lat: q.lat, lon: q.lon }); } spor.push(HER);
      verset = s.kontroll.verset || R.finnKontrollVerset(alleTrasér, spor, s.kontroll.minM);
      if (!verset) throw new Error('KONTROLLEN ER UGYLDIG: ingen forskyvning gir ≥ ' + s.kontroll.minM + ' m til alle opptatte traséer');
      const motAlle = new Map([...alleTrasér, ...(s.kontroll.mot || []).flatMap(n => [...R.traséer(lastOpptak(n))])]);
      const minAv = Math.round(Math.min(...spor.filter((_, i) => i % 2 === 0).map(p => R.avstTilAlle(motAlle, { lat: p.lat + verset.nordM / R.M_LAT, lon: p.lon + verset.østM / R.mLon(p.lat) }))));
      kontrollInfo = { ...verset, minM: s.kontroll.minM, minAvstandAlleTraséerM: minAv, gyldig: minAv >= s.kontroll.minM, antallTraséer: motAlle.size };
    }
  }
  const { chromium } = lastPlaywright(); const vite = await startVite(port); const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Oslo', permissions: ['geolocation'] });
    const nett = { servert: 0, ikkeSim: new Set(), ukjent: [], nærmesteTrip: [], tid: { simt: 0, annet: 0 } }; let klokkeNå = T0; let underveis = 0;
    await ctx.route('**/*', async r => { underveis++; try { return await rute(r); } finally { underveis--; } });
    const rute = async r => { const rq = r.request(), u = new URL(rq.url());
      if (u.hostname === 'localhost') return r.continue();
      if (u.hostname === 'api.entur.io') {
        const m = /[?&]__simt=(\d+)/.exec(rq.url()); const url = rq.url().replace(/[?&]__simt=\d+/, ''); const key = R.nøkkel({ url, metode: rq.method(), body: rq.postData() });
        const tReq = m ? +m[1] : klokkeNå; nett.tid[m ? 'simt' : 'annet']++;
        let h = rp.velg(key, tReq); let nt = null; if (!h) { nt = rp.nærmesteTrip(key); if (nt) { nett.nærmesteTrip.push(Math.round(nt.d)); h = rp.velg(nt.k, tReq); } }
        if (!h && /geocoder\/v1\/reverse/.test(url)) { nett.ikkeSim.add('geocoder/reverse (tom, ikke i opptak)'); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"type":"FeatureCollection","features":[]}' }); }
        if (!h) { nett.ukjent.push(key.slice(0, 140)); return r.abort('failed'); }
        nett.servert++; const v = s.variant ? { ...s.variant, fraMs: T0 + s.variant.fraS * 1000 } : null;
        return r.fulfill({ status: h.status, contentType: 'application/json', body: R.variantFilter(h.svar, v, tReq) });
      }
      if (IKKE_SIM.includes(u.hostname)) { nett.ikkeSim.add(u.hostname); return r.abort('failed'); }
      nett.ukjent.push(u.hostname); return r.abort('failed'); };
    await ctx.addInitScript(`window.__probe = true; localStorage.setItem('default::t.fasteStoppAvvist','1');`);
    const p = await ctx.newPage(); const sidefeil = []; p.on('pageerror', e => sidefeil.push(e.message));
    await p.clock.install({ time: T0 }); await p.addInitScript(STUB); await p.addInitScript(MERK_FETCH);
    await p.goto('http://localhost:' + port + '/'); await p.clock.pauseAt(T0 + 5000); klokkeNå = T0 + 5000;
    const { prng } = await import(path.join(ROT, 'tests/fixtures/posisjon/bevegelse.js')); const { gauss } = prng(s.seed || 7);
    const run = async ms => { for (let t = 0; t < ms; t += 1000) { klokkeNå += 1000; await p.clock.runFor(1000); await p.waitForTimeout(130); for (let i = 0; i < 200 && underveis > 0; i++) await p.waitForTimeout(10); } await p.waitForTimeout(500); };
    const emit = (pt, o = {}) => p.evaluate(a => window.__sim.emit(a), o.stille ? { lat: pt.lat, lon: pt.lon, acc: 10, ...o } : { lat: pt.lat + gauss() * 4 / M_LAT, lon: pt.lon + gauss() * 4 / M_LON, acc: 10, ...o });
    const forsk = pt => ({ lat: pt.lat + verset.nordM / M_LAT, lon: pt.lon + verset.østM / M_LON });
    await run(3000); const hopp = p.getByText('Hopp over for nå'); if (await hopp.count()) await hopp.first().click().catch(() => {});
    await run(2000); await p.evaluate(async () => { const n = await import('/src/ui/nav.js'); n.navTo('v-reisekort'); });
    await emit(forsk(HER), { speed: 0, stille: true }); await run(15000);
    const ut = { navn, scenario: s, T0, snaps: [], kontroll: kontrollInfo, minAvvikRuteM: null };
    let sisteFiks = null; const fx = { avstiger: null };
    const snap = async (fase, tFase) => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(400); for (let j = 0; j < 200 && underveis > 0; j++) await p.waitForTimeout(10); } const o2 = await p.evaluate(OBS, CFG); ut.snaps.push({ fase, sekIFase: tFase, sisteFiks, ...o2 }); };
    const ctxF = { HER, MÅL, GANGM, KURS, RUTE, forsk, M_LAT, M_LON, ombord: s.ombord, brøk };
    for (const [fase, varig, punkter0] of PLAN(s)) {
      const punkter = [...punkter0]; const STEG = fase.startsWith('O') && fase !== 'O0-stå' ? 2 : 5; let t = 0;
      if (fase === 'S2-grå-feil') await p.evaluate(() => window.__sim.err(2));
      for (; t < varig; t += STEG) {
        const f = lagFiks(ctxF, fx, fase, t);
        if (f && f.pt) { sisteFiks = { ...f.pt, ...f.info, simT: klokkeNå - T0 }; if (f.minAvvik != null) ut.minAvvikRuteM = Math.min(ut.minAvvikRuteM ?? 1e9, f.minAvvik); await emit(f.pt, f.o); }
        await run(STEG * 1000);
        while (punkter.length && punkter[0] <= t + STEG) await snap(fase, punkter.shift());
      }
    }
    ut.nett = { servert: nett.servert, ikkeSimulert: [...nett.ikkeSim], ukjent: [...new Set(nett.ukjent)], nærmesteTripAvstandM: nett.nærmesteTrip, tid: nett.tid }; ut.sidefeil = sidefeil.slice(0, 3);
    fs.mkdirSync(katalogUt, { recursive: true }); fs.writeFileSync(path.join(katalogUt, navn + '.json'), JSON.stringify(ut, null, 1));
    return ut;
  } finally { await b.close(); vite.stopp(); }
}

/** Beslutningsdata uten tidsmetadata — brukes til å sammenligne kjøringer. */
const kjerne = (u, medRader = true) => JSON.stringify(u.snaps.map(x => [x.fase, x.sekIFase, x.pos, x.merkelapp, x.stoppnavn, x.posNote, x.anb, x.nesteStopp, medRader ? x.rader : null, medRader ? x.obs : (x.obs && [x.obs.ombord, x.obs.anbefaling]), x.regnskap.map(q => [q.gj, q.erstatning, q.avgangMs])]));
// To nivåer: «beslutning» (kort, dommer, ombord, regnskap) skal alltid være identisk; «fullt» (også radlista) bare når det ikke finnes ukjente kall.
module.exports = { løs, lastOpptak, kjørEtt, kjerne, bib, PLAN, lagFiks, lastPlaywright, STUB, OBS };

if (require.main === module) (async () => {
  const args = process.argv.slice(2); const b = bib(); const navn = args.filter(a => !a.startsWith('--')); const gjenta = +((args.find(a => a.startsWith('--gjenta=')) || '').split('=')[1] || 1);
  const liste = navn.includes('alle') || !navn.length ? Object.keys(b).filter(k => !k.startsWith('_')) : navn;
  if (!navn.length) { console.log('Scenarier:\n' + Object.keys(b).filter(k => !k.startsWith('_')).map(k => '  ' + k + ' — ' + b[k].beskrivelse).join('\n') + '\n\nBruk: npm run sim -- <scenario|alle> [--gjenta=N]'); return; }
  const crypto = require('crypto'); let feilet = 0;
  for (const n of liste) { const hash = [], hashB = []; let u;
    for (let i = 0; i < gjenta; i++) { try { u = await kjørEtt(n); hash.push(crypto.createHash('sha1').update(kjerne(u, true)).digest('hex').slice(0, 8)); hashB.push(crypto.createHash('sha1').update(kjerne(u, false)).digest('hex').slice(0, 8)); } catch (e) { console.log(n, 'FEILET:', e.message); feilet++; u = null; break; } }
    if (u) console.log(n.padEnd(28), 'trinn', u.snaps.length, '| servert', u.nett.servert, '| ukjente kall', u.nett.ukjent.length, '| sidefeil', u.sidefeil.length, gjenta > 1 ? '| beslutning identisk: ' + (new Set(hashB).size === 1 ? 'ja' : 'NEI') + ' | full (inkl. radlista): ' + (new Set(hash).size === 1 ? 'ja' : (u.nett.ukjent.length ? 'nei — ' + u.nett.ukjent.length + ' ukjente kall' : 'NEI')) : ''); }
  process.exit(feilet ? 1 : 0);
})();
