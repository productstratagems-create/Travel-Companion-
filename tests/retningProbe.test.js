// v1.218.803 — måling: hva betyr plattformens retningstall (compassBearing)? Kjøreretning mot neste stopp som uavhengig fasit.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kompassKurs, vinkelForskjell, minsteVinkel, kasse, sektor, kursSnitt, plattformerMedRetning, retningsSpørring, kurserFraSvar, årsakFraSvar, ÅRSAKER, vurderPlattform, oppsummerRetning, tolkning, utvalgFor, oppsummerAlt, kortRetning, kjør, MIN_UTVALG } from '../scripts/maal-retning.mjs';

const wf = readFileSync('.github/workflows/retning-probe.yml', 'utf8');
const O = { lat: 59.9, lon: 10.7 };
describe('kurs og vinkel', () => {
  it('kompasskurs mot nord, øst, sør og vest', () => {
    expect(Math.round(kompassKurs(O, { lat: 60.0, lon: 10.7 }))).toBe(0); expect(Math.round(kompassKurs(O, { lat: 59.9, lon: 10.8 }))).toBe(90);
    expect(Math.round(kompassKurs(O, { lat: 59.8, lon: 10.7 }))).toBe(180); expect(Math.round(kompassKurs(O, { lat: 59.9, lon: 10.6 }))).toBe(270);
  });
  it('forskjell går rundt 0/360 og er alltid i [0, 360)', () => {
    expect(vinkelForskjell(10, 350)).toBe(20); expect(vinkelForskjell(350, 10)).toBe(340); expect(vinkelForskjell(0, 0)).toBe(0); expect(vinkelForskjell(0, 360)).toBe(0);
    expect(minsteVinkel(350, 10)).toBe(20); expect(minsteVinkel(10, 350)).toBe(20); expect(minsteVinkel(0, 180)).toBe(180);
  });
  it('kasser à 45° med kasse 0 rundt 0 grader, og sektorer à 90°', () => {
    expect([0, 22, 23, 67, 68, 180, 337, 338, 359].map(kasse)).toEqual([0, 0, 1, 1, 2, 4, 7, 0, 0]);
    expect([0, 44, 45, 134, 135, 225, 315, 316, 359].map(sektor)).toEqual([0, 0, 1, 1, 2, 3, 0, 0, 0]);
    expect(sektor(90)).toBe(1); expect(sektor(180)).toBe(2); expect(sektor(270)).toBe(3);
  });
  it('kursSnitt over nord-grensen', () => { expect(Math.round(kursSnitt([350, 10]))).toBe(0); expect(Math.round(kursSnitt([80, 100]))).toBe(90); });
});
const quay = (id, b, lat = 59.9, lon = 10.7, ekstra = {}) => ({ id, compassBearing: b, centroid: { location: { latitude: lat, longitude: lon } }, ...ekstra });
describe('plattformer med retning', () => {
  it('bare gyldig retning og kjent punkt; liste og quayRefOrQuay; {value} og tekst', () => {
    const sp = { id: 'S', quays: [quay('A', 90), quay('B', 360), quay('C', -1), quay('D', null), quay('E', ''), { id: 'F', compassBearing: 10 }, quay('G', { value: '45' }), quay('H', '0')] };
    expect(plattformerMedRetning(sp).map(p => p.id)).toEqual(['A', 'G', 'H']);
    expect(plattformerMedRetning({ quays: { quayRefOrQuay: [{ Quay: quay('X', 5) }] } })[0]).toEqual({ id: 'X', bearing: 5, ll: { lat: 59.9, lon: 10.7 } });
    expect(plattformerMedRetning({ quays: [{ id: 'Y', compassBearing: 1, geometry: { coordinates: [10.7, 59.9] } }] })[0].ll).toEqual({ lat: 59.9, lon: 10.7 });
    expect(plattformerMedRetning(null)).toEqual([]);
  });
});
const tur = (id, ...stopp) => ({ serviceJourney: { id, estimatedCalls: stopp.map(([q, la, lo]) => ({ quay: { id: q, latitude: la, longitude: lo } })) } });
const svar = (...turer) => ({ data: { quay: { id: 'Q', estimatedCalls: turer } } });
describe('kurs ut av plattformen fra turene', () => {
  it('spørringen ber om plattformens id og punkt på alle kall', () => { expect(retningsSpørring('NSR:Quay:1')).toContain('quay(id:"NSR:Quay:1")'); expect(retningsSpørring('x')).toMatch(/estimatedCalls \{ quay \{ id latitude longitude \}/); });
  it('kurs mot første etterfølgende kall; kall før plattformen telles ikke; samme tur to ganger telles én gang', () => {
    const t = tur('T1', ['FØR', 59.9, 10.6], ['Q', 59.9, 10.7], ['NESTE', 59.9, 10.8]);
    const k = kurserFraSvar(svar(t, t), 'Q', O); expect(k).toHaveLength(1); expect(Math.round(k[0])).toBe(90);
  });
  it('hopper over etterfølgende kall under 30 m unna (samme sted); siste stopp gir ingen kurs; ingen svar er null', () => {
    const nær = tur('T', ['Q', 59.9, 10.7], ['NÆR', 59.9, 10.7002], ['LANGT', 60.0, 10.7]); expect(Math.round(kurserFraSvar(svar(nær), 'Q', O)[0])).toBe(0);
    expect(kurserFraSvar(svar(tur('S', ['A', 59.8, 10.7], ['Q', 59.9, 10.7])), 'Q', O)).toEqual([]);
    expect(kurserFraSvar(svar(tur('U', ['A', 59.9, 10.8])), 'Q', O)).toEqual([]);   // plattformen finnes ikke på turen
    for (const s of [null, {}, { data: {} }, { data: { quay: null } }]) expect(kurserFraSvar(s, 'Q', O)).toBeNull();
  });
});
describe('årsak til manglende kurs (v1.218.805)', () => {
  const å = s => årsakFraSvar(s, 'Q', O);
  it('én fikstur per årsak', () => {
    expect(å(null)).toBe('ukjent plattform i JP'); expect(å({ data: { quay: null } })).toBe('ukjent plattform i JP');
    expect(å({ data: { quay: { id: 'Q', estimatedCalls: [] } } })).toBe('ingen avganger');
    expect(å(svar({ serviceJourney: { id: 'T', estimatedCalls: [] } }))).toBe('turen mangler kall');
    expect(å(svar(tur('T', ['A', 59.9, 10.6], ['B', 59.9, 10.8])))).toBe('plattformen ikke på turen');
    expect(å(svar(tur('T', ['A', 59.9, 10.6], ['Q', 59.9, 10.7])))).toBe('siste stopp');
    expect(å(svar(tur('T', ['Q', 59.9, 10.7], ['N', 59.9, 10.7002])))).toBe('neste stopp under 30 m');
    expect(å(svar(tur('T', ['Q', 59.9, 10.7], ['N', 59.9, 10.8])))).toBeNull();
  });
  it('blanding: en tur med kurs gir ingen årsak; tomme turer ved siden av tellers ikke; siste stopp bare når alle er siste', () => {
    expect(å(svar({ serviceJourney: { id: 'E', estimatedCalls: [] } }, tur('T', ['Q', 59.9, 10.7], ['N', 59.9, 10.8])))).toBeNull();
    expect(å(svar({ serviceJourney: { id: 'E', estimatedCalls: [] }, }, tur('T', ['A', 59.9, 10.6], ['Q', 59.9, 10.7])))).toBe('siste stopp');
    expect(å(svar(tur('T1', ['A', 59.9, 10.6], ['Q', 59.9, 10.7]), tur('T2', ['Q', 59.9, 10.7], ['N', 59.9, 10.7002])))).toBe('neste stopp under 30 m');
    expect(ÅRSAKER).toHaveLength(6);
  });
  it('årsakene telles og summerer til «uten neste stopp» + «uten svar»', () => {
    const o = oppsummerRetning([{ status: 'uten neste stopp', årsak: 'siste stopp' }, { status: 'uten neste stopp', årsak: 'siste stopp' }, { status: 'uten svar', årsak: 'ukjent plattform i JP' }, { status: 'ok', kasse: 0, sektor: 0 }]);
    expect(o.årsaker).toEqual({ 'siste stopp': 2, 'ukjent plattform i JP': 1 }); expect(Object.values(o.årsaker).reduce((a, b) => a + b, 0)).toBe(o.utenNesteStopp + o.utenSvar);
  });
});
describe('vurdering per plattform', () => {
  it('avklart: kurs, d, kasse og sektor', () => { expect(vurderPlattform(100, [90, 90])).toMatchObject({ status: 'ok', kurs: 90, d: 10, kasse: 0, sektor: 0, turer: 2 }); expect(vurderPlattform(0, [90])).toMatchObject({ d: 270, sektor: 3 }); });
  it('kurser som spriker over 90° er uavklart; akkurat 90° er avklart; null og tom er egne svar', () => {
    expect(vurderPlattform(0, [0, 120]).status).toBe('uavklart'); expect(vurderPlattform(0, [0, 90]).status).toBe('ok'); expect(vurderPlattform(0, [350, 20]).status).toBe('ok');
    expect(vurderPlattform(0, null).status).toBe('uten svar'); expect(vurderPlattform(0, []).status).toBe('uten neste stopp');
  });
  it('snittet av to turer brukes, ikke den første', () => { expect(vurderPlattform(0, [80, 100]).kurs).toBe(90); });
});
const rader = (n, s) => Array.from({ length: n }, () => ({ status: 'ok', kasse: s * 2, sektor: s }));
describe('opptelling og tolkning', () => {
  it('teller status og fordeler andeler på ok', () => {
    const o = oppsummerRetning([...rader(6, 0), ...rader(2, 1), { status: 'uavklart' }, { status: 'uten neste stopp' }, { status: 'uten svar' }]);
    expect(o).toMatchObject({ antall: 11, ok: 8, uavklart: 1, utenNesteStopp: 1, utenSvar: 1 }); expect(o.andelSektorer).toEqual([0.75, 0.25, 0, 0]); expect(o.kasser[0]).toBe(6);
  });
  it('tolkning i alle utfall', () => {
    const t = (...d) => tolkning(oppsummerRetning(d.flatMap(([n, s]) => rader(n, s))));
    expect(t([40, 0], [10, 1])).toBe('samme'); expect(t([40, 2], [10, 0])).toBe('motsatt'); expect(t([40, 1], [10, 0])).toBe('tvers-høyre'); expect(t([40, 3], [10, 2])).toBe('tvers-venstre');
    expect(t([20, 1], [20, 3], [10, 0])).toBe('tvers-blandet'); expect(t([15, 0], [15, 1], [15, 2], [15, 3])).toBe('ingen klar sammenheng');
    expect(t([MIN_UTVALG - 1, 0])).toMatch(/^for få/); expect(t([MIN_UTVALG, 0])).toBe('samme');
    expect(t([18, 0], [12, 1])).toBe('samme');   // akkurat 60 %
    expect(t([17, 0], [13, 1])).toBe('ingen klar sammenheng');
  });
});
describe('utvalg', () => {
  const sp = (id, kommune, b) => ({ id, topographicPlaceRef: { ref: 'KVE:TopographicPlace:' + kommune }, quays: [quay(id + 'q', b)] });
  const bus = []; for (let i = 0; i < 100; i++) bus.push(sp('NSR:StopPlace:' + i, i % 2 ? '0301' : '4601', i % 5 === 0 ? null : 90));
  const tram = Array.from({ length: 100 }, (_, i) => sp('NSR:StopPlace:t' + i, '0301', 90));
  it('bare stopp med retning; per fylke-tak for buss, fast tak for trikk; deterministisk', () => {
    const a = utvalgFor({ ONSTREET_BUS: bus, ONSTREET_TRAM: tram }), b = utvalgFor({ ONSTREET_BUS: [...bus].reverse(), ONSTREET_TRAM: [...tram].reverse() });
    expect(a).toEqual(b); expect(a.filter(x => x.type === 'ONSTREET_BUS')).toHaveLength(40); expect(a.filter(x => x.type === 'ONSTREET_TRAM')).toHaveLength(60);
    expect(a.every(x => Number.isFinite(x.bearing))).toBe(true); expect(new Set(a.map(x => x.id)).size).toBe(a.length);
  });
});
describe('kjør mot stubbet server (hele løpet)', () => {
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  const sps = (pre, type) => Array.from({ length: 40 }, (_, i) => ({ id: 'NSR:StopPlace:' + pre + i, stopPlaceType: type, topographicPlaceRef: { ref: 'KVE:TopographicPlace:0301' }, quays: [quay('NSR:Quay:' + pre + i, 90, 59.9, 10.7)] }));
  const stub = async (url, opt) => {
    const u = String(url);
    if (u.includes('/stop-places?')) { const t = new URL(u).searchParams.get('stopPlaceTypes'); return ok(new URL(u).searchParams.get('skip') === '0' ? sps(t === 'ONSTREET_BUS' ? 'b' : t === 'ONSTREET_TRAM' ? 't' : 'm', t) : []); }
    const id = /quay\(id:"([^"]+)"/.exec(JSON.parse(opt.body).query)[1];
    return ok({ data: { quay: { id, estimatedCalls: [tur('T-' + id, [id, 59.9, 10.7], ['NESTE', 59.9, 10.8])] } } });   // kjører mot øst = 90, retningstallet er 90
  };
  it('retningstall lik kjøreretning gir «samme», og alt henger sammen', async () => {
    const r = await kjør(stub, null, new Date('2026-12-30T12:00:00Z'), async () => {});
    expect(r.feil).toBeNull(); expect(r.utvalgAntall).toBe(20 + 40 + 40);   // 20 per fylke (bare Oslo) + 40 + 40
    expect(r.oppsummering.landet.tolkning).toBe('samme'); expect(r.oppsummering.landet.ok).toBe(100); expect(Object.keys(r.oppsummering.perType).sort()).toEqual(['METRO_STATION', 'ONSTREET_BUS', 'ONSTREET_TRAM']);
    expect(Object.keys(r.oppsummering.perFylke)).toEqual(['Oslo']); expect(kortRetning(r)).toContain('samme');
  });
  it('stubbet kjøring: årsakene kommer med i oppsummeringen', async () => {
    const tom = async (u, o) => (String(u).includes('journey-planner') ? ok({ data: { quay: { id: 'x', estimatedCalls: [] } } }) : stub(u, o));
    const r = await kjør(tom, null, new Date('2026-12-30T12:00:00Z'), async () => {});
    expect(r.oppsummering.landet.årsaker).toEqual({ 'ingen avganger': 100 }); expect(kortRetning(r)).toContain('ingen avganger');
  });
  it('en server som svikter gir «uten svar», ikke krasj', async () => {
    const r = await kjør(async (u, o) => (String(u).includes('journey-planner') ? { ok: false, status: 500 } : stub(u, o)), null, new Date('2026-12-30T12:00:00Z'), async () => {});
    expect(r.oppsummering.landet.utenSvar).toBe(100); expect(r.oppsummering.landet.tolkning).toMatch(/^for få/);
  });
});
describe('workflow', () => {
  it('manuell, ingen nøkler, ingen tidsstyring, committer ingenting', () => {
    expect(wf).toMatch(/workflow_dispatch:/); expect(wf).not.toMatch(/\bcron\b|schedule:|secrets\.|\bpush:|git commit|git push/i); expect(wf).toMatch(/contents: read/); expect(wf).toContain('--kort');
  });
});
