#!/usr/bin/env node
/**
 * VALIDERING AV MØTEPLANLEGGEREN (v1.218.761). Verktøy, ikke appfunksjon: kjører appens EGEN motor (`planlegg`, `deltakerKomponenter`, `vurderKandidat`, `fetchTripFra`) på fire faste scenarier
 * og sammenligner appens forslag med et KONTROLLSETT av håndvalgte knutepunkter (merket «kontroll, ikke appens») for å måle beslutningskvalitet.
 *
 *   TZ=Europe/Oslo npx vite-node scripts/mote-validering.mjs --live [--dato 2027-01-06] [--ut /tmp/mote]    ekte Entur (krever nett: GitHub Actions, .github/workflows/mote-live.yml)
 *   TZ=Europe/Oslo npx vite-node scripts/mote-validering.mjs --mock [--ut /tmp/mote]                          KONSTRUERTE svar (fiktive) — bare for å vise at løypa og rapportformatet virker
 *
 * Koordinatene er OMTRENTLIGE stedspunkter (ikke stoppested-id-er). Resultatet merkes med «live» eller «mock»; mock-tall er ikke funn.
 */
import fs from 'node:fs';
import path from 'node:path';

if (typeof globalThis.localStorage === 'undefined') { const m = new Map(); globalThis.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; }

export const STEDER = {
  Mortensrud: [59.8814, 10.8363], Majorstuen: [59.9296, 10.7134], Grorud: [59.9617, 10.8815], Lysaker: [59.9115, 10.6417], Nordstrand: [59.8546, 10.8045],
  Sandvika: [59.8918, 10.5251], 'Lillestrøm': [59.9556, 11.0497], Hauketo: [59.8483, 10.8087], 'Kjelsås': [59.9627, 10.7667], Bekkestua: [59.9161, 10.5878],
};
export const SCENARIER = [
  { id: 1, navn: 'Mortensrud + Majorstuen', folk: ['Mortensrud', 'Majorstuen'] },
  { id: 2, navn: 'Grorud + Lysaker + Nordstrand', folk: ['Grorud', 'Lysaker', 'Nordstrand'] },
  { id: 3, navn: 'Sandvika + Lillestrøm', folk: ['Sandvika', 'Lillestrøm'] },
  { id: 4, navn: 'Hauketo + Kjelsås + Bekkestua', folk: ['Hauketo', 'Kjelsås', 'Bekkestua'] },
];
/** KONTROLLSETT (håndvalgt, omtrentlige punkter, IKKE appens kandidater): plausible knutepunkter i Oslo-området. */
export const KONTROLL = [
  ['Oslo S', 59.9109, 10.7528], ['Nationaltheatret', 59.9140, 10.7340], ['Majorstuen', 59.9296, 10.7134], ['Skøyen', 59.9220, 10.6790], ['Lysaker', 59.9115, 10.6417],
  ['Nydalen', 59.9490, 10.7660], ['Storo', 59.9484, 10.7740], ['Sandvika', 59.8918, 10.5251], ['Lillestrøm', 59.9556, 11.0497], ['Helsfyr', 59.9124, 10.8128], ['Carl Berners plass', 59.9265, 10.7762], ['Bryn', 59.9097, 10.8340],
].map(([navn, lat, lon]) => ({ id: 'kontroll:' + navn, navn, pos: { lat, lon } }));

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : d; };
const MODUS = process.argv.includes('--live') ? 'live' : 'mock';

/** MOCK: konstruerte Entur-svar (avstandsbasert), slik at hele løypa — inkl. appens egen fetchTripFra/tripGQL — kan prøves uten nett. */
function mockFetch(t0) {
  return async (url, opts) => {
    const body = String((opts && opts.body) || ''), h = [...body].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const ben = (mode, a, b, kode) => ({ mode, aimedStartTime: new Date(t0 + a * 60000).toISOString(), expectedStartTime: new Date(t0 + a * 60000).toISOString(), aimedEndTime: new Date(t0 + b * 60000).toISOString(), expectedEndTime: new Date(t0 + b * 60000).toISOString(),
      fromPlace: { name: 'Fra', latitude: 59.9, longitude: 10.7 }, toPlace: { name: 'Til', latitude: 59.91, longitude: 10.75 }, serviceJourney: mode === 'foot' ? null : { line: { publicCode: kode, presentation: { colour: '000000', textColour: 'ffffff' } } } });
    const tp = i => { const d = 8 + (h % 9) + i * 12, a = d + 18 + (h % 23); return { expectedStartTime: '', legs: [ben('foot', d - 4, d), ben('rail', d, a, 'L' + (1 + (h % 4)))] }; };
    return { ok: true, status: 200, json: async () => ({ data: { trip: { tripPatterns: [tp(0), tp(1), tp(2), tp(3)] } } }) };
  };
}

async function hovedprogram() {
  const dato = String(arg('dato', '2027-01-06')), ut = String(arg('ut', '/tmp/mote'));
  const [år, mnd, dag] = dato.split('-').map(Number);
  const { osloMs } = await import('../src/pakker/tid.js');
  const klar = osloMs(år, mnd, dag, 16, 0), frist = osloMs(år, mnd, dag, 17, 0);
  if (MODUS === 'mock') globalThis.fetch = mockFetch(klar);
  const { fetchTripFra } = await import('../src/api/entur.js');
  const { planlegg, søkDeltaker } = await import('../src/mote/motor.js');
  const { kandidaterForDeltakere, geografiskMidtpunkt } = await import('../src/mote/kandidater.js');
  const { fetchNearbyStops } = await import('../src/api/stops.js');
  const { deltakerKomponenter, vurderKandidat, STATUS } = await import('../src/mote/modell.js');
  const { reiseRader } = await import('../src/reiseTil.js');
  const kall = { n: 0, feil: 0 };
  const reiserRå = async (fra, til, ms, n) => { kall.n++; try { return await fetchTripFra(fra, til, ms, n); } catch (e) { kall.feil++; throw e; } };
  const res = { modus: MODUS, dato, klar, frist, scenarier: [], merknad: MODUS === 'mock' ? 'MOCK: konstruerte svar. Tallene er IKKE funn.' : 'LIVE: ekte Entur. Koordinater er omtrentlige.' };
  const rå = new Map();   // «fra|til» → søkesvar (så kontrollsettet og appen deler søk ved samme par, og rådata kan krysskontrolleres)
  const reiser = async (fra, til, ms, n) => { const k = [fra.lat, fra.lon, til.lat, til.lon, ms].join('|'); if (!rå.has(k)) rå.set(k, await reiserRå(fra, til, ms, n)); return rå.get(k); };
  const vurderAlle = async (kandidater, deltakere, fristMs) => {
    const ut = [];
    for (const kd of kandidater) {
      const k = await Promise.all(deltakere.map(async d => { const sd = await søkDeltaker(reiser, d.fra, kd.pos, { klarMs: klar, fristMs }); const tps = sd.tps; return { navn: d.navn, k: deltakerKomponenter(tps, { klarMs: klar, fristMs, fristSøk: sd.fristSøk, avstandM: sd.avstandM }), rader: tps ? reiseRader(tps, klar, null).slice(0, 3).map(r => ({ linjer: r.linjer.map(l => l.kode), gåOm: r.gåOm, ank: r.ank, bytter: r.bytter, gangMin: r.gangMin })) : null }; }));
      ut.push({ id: kd.id, navn: kd.navn, v: vurderKandidat(k.map(x => ({ navn: x.navn, k: x.k })), { fristMs }), rå: k.map(x => ({ navn: x.navn, rader: x.rader })) });
    }
    return ut;
  };
  for (const s of SCENARIER) {
    const deltakere = s.folk.map(n => ({ navn: n, fra: { lat: STEDER[n][0], lon: STEDER[n][1] } }));
    const kandidater = (await kandidaterForDeltakere(deltakere, { stoppNær: (la, lo) => fetchNearbyStops(la, lo) })).kandidater, sc = { ...s, midtpunkt: geografiskMidtpunkt(deltakere), appKandidater: kandidater.map(k => k.navn), moduser: {} };
    for (const [modus, fristMs] of [['senest 17:00', frist], ['så snart som mulig fra 16:00', null]]) {
      const før = kall.n;
      const app = await planlegg({ deltakere, kandidater, klarMs: klar, fristMs, reiser });
      const kontroll = await vurderAlle(KONTROLL, deltakere, fristMs);
      sc.moduser[modus] = { app: { alternativer: app.alternativer.map(a => ({ navn: a.navn, grunner: a.grunner, v: a.v })), vurderte: app.vurderte.map(v => ({ navn: v.navn, status: v.v.status })), kall: app.kall, utvidet: app.utvidet }, kontroll, kallTotalt: kall.n - før };
    }
    res.scenarier.push(sc);
  }
  res.kall = kall; res.rå = [...rå.entries()].length;
  fs.mkdirSync(ut, { recursive: true });
  fs.writeFileSync(path.join(ut, 'mote-resultat.json'), JSON.stringify(res, null, 2));
  const md = sammendrag(res); fs.writeFileSync(path.join(ut, 'mote-sammendrag.md'), md); console.log(md);
}

const kl = ms => new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' });
const ok = l => l.filter(x => x.v.status === 'ok');
/** Beste per kriterium i et sett, og gapet mellom appens beste og kontrollsettets beste (minutter; positivt = kontrollsettet er bedre). */
export function gap(app, kontroll) {
  const K = { tidligst: v => v.møteMs / 60000, lengste: v => v.lengsteReiseMin, samlet: v => v.samletReiseMin, venting: v => v.samletVentMin, bytter: v => v.bytterTotalt };
  const ut = {};
  for (const [n, f] of Object.entries(K)) {
    const a = ok(app).map(x => ({ navn: x.navn, t: f(x.v) })), k = ok(kontroll).map(x => ({ navn: x.navn, t: f(x.v) }));
    if (!a.length || !k.length) { ut[n] = null; continue; }
    const ba = a.reduce((x, y) => (y.t < x.t ? y : x)), bk = k.reduce((x, y) => (y.t < x.t ? y : x));
    ut[n] = { app: ba.navn + ' ' + Math.round(ba.t * 10) / 10, kontroll: bk.navn + ' ' + Math.round(bk.t * 10) / 10, gapMin: Math.round((ba.t - bk.t) * 10) / 10 };
  }
  return ut;
}
export function sammendrag(res) {
  const L = ['# Møteplanlegger — validering (' + res.modus + ', ' + res.dato + ')', '', '**' + res.merknad + '**', '', 'Søk: ' + res.kall.n + ' (feilet: ' + res.kall.feil + ').', ''];
  for (const s of res.scenarier) {
    L.push('## ' + s.id + '. ' + s.navn, '', 'Appens kandidater: ' + (s.appKandidater.join(', ') || '(ingen)'), '');
    for (const [m, d] of Object.entries(s.moduser)) {
      L.push('### ' + m, '', '| forslag | grunn | felles ankomst | lengste reise | samlet reise | samlet venting | bytter | tynneste margin |', '|---|---|---|---|---|---|---|---|');
      for (const a of d.app.alternativer) L.push('| ' + a.navn + ' | ' + a.grunner.join(', ') + ' | ' + kl(a.v.møteMs) + ' | ' + a.v.lengsteReiseMin + ' | ' + a.v.samletReiseMin + ' | ' + a.v.samletVentMin + ' | ' + a.v.bytterTotalt + ' | ' + (a.v.tynnesteMargin ?? '—') + ' |');
      if (!d.app.alternativer.length) L.push('| (ingen forslag) | | | | | | | |');
      L.push('', 'Individuelt (første forslag):');
      for (const a of d.app.alternativer.slice(0, 1)) for (const p of a.v.deltakere) L.push('- ' + p.navn + ': gå ' + kl(p.k.gåKl) + ', ' + (p.k.linjer || []).join('→') + ' ' + (p.k.avgKl ? kl(p.k.avgKl) : '') + ', framme ' + kl(p.k.ank) + ', reise ' + p.k.reiseMin + ' min, gange ' + p.k.gangMin + ', bytter ' + p.k.bytter + ', venter ' + p.ventMin + ' min');
      L.push('', 'Kontrollsett (IKKE appens kandidater), de som er gjennomførbare:', '', '| sted | felles ankomst | lengste | samlet | venting | bytter |', '|---|---|---|---|---|---|');
      for (const c of ok(d.kontroll)) L.push('| ' + c.navn + ' | ' + kl(c.v.møteMs) + ' | ' + c.v.lengsteReiseMin + ' | ' + c.v.samletReiseMin + ' | ' + c.v.samletVentMin + ' | ' + c.v.bytterTotalt + ' |');
      L.push('', 'Gap appens forslag → beste i kontrollsettet (min; positivt = kontrollsettet er bedre): ' + JSON.stringify(Object.fromEntries(Object.entries(gap(d.app.alternativer.map(a => ({ navn: a.navn, v: a.v })), d.kontroll)).map(([k, v]) => [k, v ? v.gapMin : null]))), '');
    }
  }
  return L.join('\n');
}
if (process.argv.includes('--live') || process.argv.includes('--mock')) hovedprogram().catch(e => { console.error('FEIL:', e && e.stack || e); process.exit(1); });
