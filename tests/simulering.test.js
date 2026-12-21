// Simuleringens rene deler (simulering/lib/ren.cjs) og scenariobiblioteket. Ingen nettleser, ingen nett.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const R = require('../simulering/lib/ren.cjs');
const K = require('../simulering/kjor.cjs');
const F = n => new URL('../simulering/' + n, import.meta.url);

describe('rebase: tid flyttes hele uker, ellers urørt', () => {
  const ref = Date.UTC(2026, 11, 21, 6, 0, 56, 82);   // mandag 07:00:56 norsk tid
  it('T0 er hele uker bakover og hele sekunder: samme ukedag og klokkeslett', () => {
    const t0 = R.simT0(ref); expect((ref - Math.floor(ref / 1000) * 1000)).toBe(82);
    expect(t0 % 1000).toBe(0); expect((Math.floor(ref / 1000) * 1000 - t0) / 86400000).toBe(21);
    expect(new Date(t0).getUTCDay()).toBe(new Date(ref).getUTCDay());
  });
  it('skift flytter alle ISO-tidsstempler likt og bevarer format, brøkdel og sone', () => {
    const v = { a: '2026-12-21T07:00:00+01:00', b: ['2026-12-21T06:00:00.250Z', 'ikke tid', 5], c: { d: '2026-12-21T06:30:00Z' } };
    const u = R.skift(v, -21 * 86400000);
    expect(u).toEqual({ a: '2026-11-30T07:00:00+01:00', b: ['2026-11-30T06:00:00.250Z', 'ikke tid', 5], c: { d: '2026-11-30T06:30:00Z' } });
    expect(v.a).toBe('2026-12-21T07:00:00+01:00');   // originalen røres ikke
  });
  it('rebaser skifter bare journey-planner-svar (REST-datoer er administrative)', () => {
    const raa = { opptakStartMs: ref, kall: [
      { url: 'https://api.entur.io/journey-planner/v3/graphql', metode: 'POST', body: '{"query":"{x}"}', status: 200, mottattMs: ref + 1500, svar: '{"t":"2026-12-21T06:05:00Z"}' },
      { url: 'https://api.entur.io/stop-places/v1/read/stop-places/X', metode: 'GET', body: null, status: 200, mottattMs: ref + 2000, svar: '{"created":"2020-01-01T00:00:00Z"}' }] };
    const r = R.rebaser(raa);
    expect(r.kall[0].svar).toBe('{"t":"2026-11-30T06:05:00Z"}'); expect(r.kall[1].svar).toBe('{"created":"2020-01-01T00:00:00Z"}');
    expect(r.kall[0].t - r.T0).toBe(raa.kall[0].mottattMs - Math.floor(ref / 1000) * 1000);   // relativ tid bevares
  });
});

describe('replay: tidsindeksert og ærlig om det ukjente', () => {
  const k = (t, svar, body = '{x}') => ({ nøkkel: R.nøkkel({ url: 'U', metode: 'POST', body: JSON.stringify({ query: body }) }), status: 200, svar, t });
  const rp = R.lagReplay({ kall: [k(100, 'A'), k(200, 'B'), k(300, 'C')] });
  const key = R.nøkkel({ url: 'U', metode: 'POST', body: JSON.stringify({ query: '{x}' }) });
  it('gir siste svar ≤ tid; før første → første; etter siste → siste', () => {
    expect(rp.velg(key, 250).svar).toBe('B'); expect(rp.velg(key, 50).svar).toBe('A'); expect(rp.velg(key, 9999).svar).toBe('C');
  });
  it('ukjent nøkkel gir null (feiler høyt i harnessen — aldri en gjetning)', () => { expect(rp.velg('POST U {y}', 1)).toBeNull(); });
  it('nøkkelen er uavhengig av tiden i spørringen', () => {
    const a = R.nøkkel({ url: 'U', metode: 'POST', body: JSON.stringify({ query: '{s(startTime:"2026-01-01T00:00:00Z")}' }) });
    const b = R.nøkkel({ url: 'U', metode: 'POST', body: JSON.stringify({ query: '{s(startTime:"2026-02-02T10:00:00Z")}' }) });
    expect(a).toBe(b);
  });
  it('nærmeste fotrute: bare innenfor 60 m og bare med samme mål', () => {
    const q = (la, lo, til) => 'POST U {trip(from:{coordinates:{latitude:' + la + ',longitude:' + lo + '}}to:{coordinates:{latitude:' + til + ',longitude:10.8}}modes:{directMode:foot})}';
    const r = R.lagReplay({ kall: [{ nøkkel: q(59.85, 10.83, 59.84), status: 200, svar: 'x', t: 1 }] });
    expect(r.nærmesteTrip(q(59.8503, 10.83, 59.84))).not.toBeNull();      // ≈ 33 m
    expect(r.nærmesteTrip(q(59.851, 10.83, 59.84))).toBeNull();           // ≈ 111 m
    expect(r.nærmesteTrip(q(59.85, 10.83, 59.80))).toBeNull();            // annet mål
  });
  it('variantfilter: avlyser/forsinker bare den valgte turen og bare fra fraMs; baseline urørt', () => {
    const body = JSON.stringify({ data: { stopPlace: { estimatedCalls: [{ serviceJourney: { id: 'S1' }, expectedDepartureTime: '2026-11-30T06:00:00Z' }, { serviceJourney: { id: 'S2' }, expectedDepartureTime: '2026-11-30T06:00:00Z' }] } } });
    const v = { type: 'innstilt', sj: 'S1', fraMs: 1000 };
    expect(R.variantFilter(body, v, 999)).toBe(body); expect(R.variantFilter(body, null, 5000)).toBe(body);
    const u = JSON.parse(R.variantFilter(body, v, 1000)).data.stopPlace.estimatedCalls; expect(u[0].cancellation).toBe(true); expect(u[1].cancellation).toBeUndefined();
    const f = JSON.parse(R.variantFilter(body, { type: 'forsinket', sj: 'S1', fraMs: 0, minutter: 10 }, 1)).data.stopPlace.estimatedCalls;
    expect(f[0].expectedDepartureTime).toBe('2026-11-30T06:10:00.000Z'); expect(f[1].expectedDepartureTime).toBe('2026-11-30T06:00:00Z');
  });
});

describe('geometri: sporet følger ruta, og kontrollsporet holder avstand til alle', () => {
  // tre punkter rett nordover ≈ 1,1 km
  const rute = [{ lat: 60, lon: 10 }, { lat: 60.005, lon: 10 }, { lat: 60.01, lon: 10 }];
  it('polyline-dekoding (Googles eksempel)', () => {
    const d = R.dekod('_p~iF~ps|U_ulLnnqC_mqNvxq`@'); expect(d.length).toBe(3);
    expect(d[0]).toEqual({ lat: 38.5, lon: -120.2 }); expect(d[2]).toEqual({ lat: 43.252, lon: -126.453 });
  });
  it('langs: punktet ligger på ruta, avstanden stemmer, og slutten flagges', () => {
    const p = R.langs(rute, rute[0], 500); expect(R.avstTilRute(rute, p)).toBeLessThan(1);
    expect(Math.round((p.lat - 60) * R.M_LAT)).toBe(500); expect(p.avsluttet).toBe(false);
    expect(R.langs(rute, rute[0], 5000).avsluttet).toBe(true);
  });
  it('avstTilRute måler vinkelrett avstand', () => {
    expect(Math.round(R.avstTilRute(rute, { lat: 60.0025, lon: 10 + 200 / R.mLon(60.0025) }))).toBe(200);
  });
  it('kontrollverset gir ≥ minM til alle traséer — og null når det er umulig', () => {
    const alle = new Map([['a', rute], ['b', [{ lat: 60, lon: 10.01 }, { lat: 60.01, lon: 10.01 }]]]);
    const spor = [0, 0.002, 0.004, 0.006, 0.008].map(x => ({ lat: 60 + x, lon: 10 }));
    const v = R.finnKontrollVerset(alle, spor, 300, 4000, 250); expect(v).not.toBeNull();
    for (const p of spor) expect(R.avstTilAlle(alle, { lat: p.lat + v.nordM / R.M_LAT, lon: p.lon + v.østM / R.mLon(p.lat) })).toBeGreaterThanOrEqual(300);
    expect(R.finnKontrollVerset(alle, spor, 300, 250, 250)).toBeNull();     // for lite rom å flytte
  });
});

describe('scenariobiblioteket', () => {
  const b = K.bib(); const navn = Object.keys(b).filter(k => !k.startsWith('_'));
  it('hvert scenario løses til et komplett scenario med sted og et opptak som finnes', () => {
    expect(navn.length).toBeGreaterThanOrEqual(8);
    for (const n of navn) { const s = K.løs(n); expect(s.sted && s.sted.HER && s.sted.MÅL && s.sted.stopp && s.sted.mål, n).toBeTruthy(); expect(['gange', 'ombord'], n).toContain(s.type); expect(existsSync(F('opptak/' + s.opptak + '.json.gz')), n + ' opptak').toBe(true); }
  });
  it('opptakene kan leses, rebaseres og gir ingen tidsfelt-brudd (3 hele uker, hele sekunder)', () => {
    const sett = [...new Set(navn.map(n => K.løs(n).opptak))];
    for (const o of sett) { const raa = JSON.parse(gunzipSync(readFileSync(F('opptak/' + o + '.json.gz'))).toString('utf8')); const r = R.rebaser(raa);
      expect(r.kall.length, o).toBe(raa.kall.length); expect(r.T0 % 1000).toBe(0); expect((Math.floor(raa.opptakStartMs / 1000) * 1000 - r.T0) / 604800000).toBe(3); }
  });
  it('ombord-scenarier har geometri for sin tur i opptaket sitt (eller formFra)', () => {
    for (const n of navn.filter(k => K.løs(k).type === 'ombord')) { const s = K.løs(n); const t = R.traséer(K.lastOpptak(s.ombord.formFra || s.opptak)); expect(t.has(s.ombord.sj), n).toBe(true); expect(t.get(s.ombord.sj).length).toBeGreaterThan(50); }
  });
  it('konstruerte scenarier sier det i beskrivelsen', () => {
    for (const n of navn.filter(k => K.løs(k).variant)) expect(b[n].beskrivelse, n).toMatch(/KONSTRUERT/);
  });
});
