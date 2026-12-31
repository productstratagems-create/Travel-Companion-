// v1.218.798 — måling: skiller linjer/modi/avganger NVDBs knutepunkter fra vanlige holdeplasser? Ren oppsummering, fast vindu, seedet utvalg, ingen cron/nøkler.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normaliserNsrId, fasitFraNvdb, tilfeldig, kontrollUtvalg, vinduer, trafikkSpørring, tellStopp, slåSammen, oppsummerGruppe, separasjon, oppsummerTrafikk, kortTrafikk, kjør, MAKS_AVGANGER, PER_FYLKE } from '../scripts/maal-stopp-trafikk.mjs';

const wf = readFileSync('.github/workflows/stopp-trafikk-probe.yml', 'utf8');
const tall = (linjer, modi, m, k, tak = false) => ({ linjer: Array.from({ length: linjer }, (_, i) => 'L' + i), modi, morgen: m, kveld: k, tak });
const sp = (id, kommune) => ({ id, topographicPlaceRef: { ref: 'KVE:TopographicPlace:' + kommune } });

describe('fasit fra NVDB', () => {
  it('NSR-id normaliseres fra alle former; ugyldig er null', () => {
    expect(normaliserNsrId('1234')).toBe('NSR:StopPlace:1234'); expect(normaliserNsrId('NSR:StopPlace:99')).toBe('NSR:StopPlace:99'); expect(normaliserNsrId(' 7 ')).toBe('NSR:StopPlace:7');
    for (const v of ['N/A', '', null, undefined, 'abc', 'NSR:Quay:5']) expect(normaliserNsrId(v)).toBeNull();
  });
  it('bare knutepunkter med gyldig id kommer med; nivå mangler → «uten nivå»', () => {
    const o = (id, niv, navn) => ({ egenskaper: [{ id: 10956, verdi: id }, ...(niv ? [{ id: 10588, verdi: niv }] : []), { id: 1075, verdi: navn }] });
    expect(fasitFraNvdb({ objekter: [o('5', 'Nasjonalt', 'A'), o('N/A', 'Lokalt', 'B'), o('NSR:StopPlace:6', null, 'C')] })).toEqual([{ id: 'NSR:StopPlace:5', nivå: 'Nasjonalt', navn: 'A' }, { id: 'NSR:StopPlace:6', nivå: 'uten nivå', navn: 'C' }]);
    expect(fasitFraNvdb(null)).toEqual([]);
  });
});
describe('kontrollutvalg', () => {
  const alle = []; for (let i = 0; i < 300; i++) alle.push(sp('NSR:StopPlace:' + i, i % 3 === 0 ? '0301' : i % 3 === 1 ? '4601' : '5601'));
  alle.push(sp('NSR:StopPlace:900', '0101'), sp('NSR:StopPlace:901', 'xx'));
  it('er deterministisk, tar PER_FYLKE fra hvert kjent fylke, og hopper over utgåtte/ukjente koder', () => {
    const a = kontrollUtvalg(alle), b = kontrollUtvalg([...alle].reverse());
    expect(a).toEqual(b); expect(a).toHaveLength(3 * PER_FYLKE); expect(new Set(a.map(x => x.fylke))).toEqual(new Set(['03', '46', '56']));
    expect(a.map(x => x.id)).not.toContain('NSR:StopPlace:900'); expect(new Set(a.map(x => x.id)).size).toBe(a.length);
  });
  it('en annen seed gir et annet utvalg; tilfeldig() er stabil', () => {
    expect(kontrollUtvalg(alle, { seed: 1 })).not.toEqual(kontrollUtvalg(alle, { seed: 2 })); const r = tilfeldig(5), s = tilfeldig(5); expect([r(), r()]).toEqual([s(), s()]);
  });
});
describe('faste vindu (Oslo-tid, uavhengig av kjøretidspunkt)', () => {
  it('neste tirsdag fra i morgen, vinter +01:00', () => {
    expect(vinduer(new Date('2026-12-30T23:39:00Z'))).toMatchObject({ dato: '2027-01-05', morgen: '2027-01-05T07:00:00+01:00', kveld: '2027-01-05T20:00:00+01:00', sekunder: 7200 });
  });
  it('en tirsdag i dag gir NESTE tirsdag, ikke i dag', () => { expect(vinduer(new Date('2027-01-05T10:00:00Z')).dato).toBe('2027-01-12'); });
  it('sommertid gir +02:00, også over omstillingen (28. mars 2027)', () => {
    expect(vinduer(new Date('2027-06-01T10:00:00Z')).morgen).toBe('2027-06-08T07:00:00+02:00');
    expect(vinduer(new Date('2027-03-24T10:00:00Z'))).toMatchObject({ dato: '2027-03-30', morgen: '2027-03-30T07:00:00+02:00' });
    expect(vinduer(new Date('2027-03-20T10:00:00Z'))).toMatchObject({ dato: '2027-03-23', morgen: '2027-03-23T07:00:00+01:00' });
  });
  it('spørringen bruker begge vinduene, 7200 s og taket', () => {
    const q = trafikkSpørring('NSR:StopPlace:1', vinduer(new Date('2026-12-30T12:00:00Z')));
    expect(q).toContain('2027-01-05T07:00:00+01:00'); expect(q).toContain('2027-01-05T20:00:00+01:00'); expect(q).toContain('timeRange:7200'); expect(q).toContain('numberOfDepartures:' + MAKS_AVGANGER);
  });
});
describe('tall per stopp', () => {
  const svar = { data: { stopPlace: { id: 'x', quays: [{ lines: [{ id: 'A', transportMode: 'bus' }, { id: 'B', transportMode: 'bus' }] }, { lines: [{ id: 'A', transportMode: 'bus' }, { id: 'C', transportMode: 'rail' }] }], m: [{}, {}, {}], k: [{}] } } };
  it('linjer og modi er distinkte; avganger telles per vindu', () => {
    expect(tellStopp(svar)).toEqual({ linjer: ['A', 'B', 'C'], modi: ['bus', 'rail'], morgen: 3, kveld: 1, tak: false });
  });
  it('tak nådd flagges; ukjent sted er null (ikke 0)', () => {
    const full = { data: { stopPlace: { quays: [], m: Array.from({ length: MAKS_AVGANGER }, () => ({})), k: [] } } };
    expect(tellStopp(full).tak).toBe(true); expect(tellStopp({ data: { stopPlace: null } })).toBeNull(); expect(tellStopp(null)).toBeNull();
  });
  it('overordnet sted: barn telles én gang, linjer/modi som mengde, avganger summert', () => {
    const a = { id: 'a', tall: tall(2, ['bus'], 4, 1) }, b = { id: 'b', tall: tall(3, ['bus', 'tram'], 5, 2, true) };
    const r = slåSammen([a, b, { id: 'a', tall: tall(2, ['bus'], 4, 1) }, { id: 'c', tall: null }]);
    expect(r).toMatchObject({ morgen: 9, kveld: 3, tak: true }); expect(r.linjer).toHaveLength(3); expect(r.modi).toEqual(['bus', 'tram']);
    expect(slåSammen([{ id: 'c', tall: null }])).toBeNull();
  });
});
describe('regnestykket', () => {
  const kontroll = Array.from({ length: 20 }, (_, i) => tall(1 + (i % 3), ['bus'], 2 + (i % 5), 0));
  const høy = Array.from({ length: 10 }, (_, i) => tall(10 + i, ['bus', 'rail'], 40 + i, 10));
  it('gruppe: median/p10/p90; tom gruppe gir null, ikke 0', () => {
    const o = oppsummerGruppe(høy); expect(o.antall).toBe(10); expect(o.linjer.median).toBe(15); expect(o.modi.median).toBe(2);
    expect(oppsummerGruppe([]).linjer).toBeNull(); expect(oppsummerGruppe([null]).antall).toBe(0);
  });
  it('separasjon: fasit klart over kontroll gir 100 % / 0 %', () => {
    expect(separasjon(høy, kontroll, 'linjer')).toEqual({ fasitOverKontrollP90: 1, kontrollOverFasitMedian: 0, n: { fasit: 10, kontroll: 20 } });
  });
  it('separasjon: like grupper skiller ikke (lav andel over p90, høy andel over median)', () => {
    const r = separasjon(kontroll, kontroll, 'linjer'); expect(r.fasitOverKontrollP90).toBe(0); expect(r.kontrollOverFasitMedian).toBeLessThan(0.5);
  });
  it('separasjon: fasit LAVERE enn kontroll gir 0 over p90 og høy andel kontroll over fasitens median (retningen betyr noe)', () => {
    const r = separasjon(kontroll, høy, 'linjer'); expect(r.fasitOverKontrollP90).toBe(0); expect(r.kontrollOverFasitMedian).toBe(1);
  });
  it('separasjon uten data er null', () => { expect(separasjon([], kontroll, 'linjer')).toBeNull(); expect(separasjon(høy, [null], 'linjer')).toBeNull(); });
  it('hele oppsummeringen: nivå, fylke med navn, separasjon for alle fire felt', () => {
    const r = oppsummerTrafikk({ fasit: høy.map((t, i) => ({ nivå: i < 4 ? 'Nasjonalt' : 'Lokalt', tall: t })), kontroll: kontroll.map((t, i) => ({ fylke: i % 2 ? '03' : '46', tall: t })) });
    expect(Object.keys(r.fasitPerNivå).sort()).toEqual(['Lokalt', 'Nasjonalt']); expect(Object.keys(r.kontrollPerFylke)).toEqual(['03 Oslo', '46 Vestland']); expect(Object.keys(r.separasjon)).toEqual(['linjer', 'modi', 'morgen', 'kveld']);
  });
});
describe('utskrift og arbeidsflyt', () => {
  const fasit = [{ id: 'NSR:StopPlace:1', navn: 'Oslo S.', nivå: 'Nasjonalt', tall: tall(30, ['rail', 'bus'], 100, 20, true) }, { id: 'NSR:StopPlace:2', navn: 'X', nivå: 'Lokalt', tall: null }];
  const kontroll = Array.from({ length: 40 }, (_, i) => ({ fylke: '03', tall: tall(2, ['bus'], 4, 1) }));
  const r = { tid: 't', vindu: {}, feil: null, fasitAntall: 2, kontrollAntall: 40, utenSvar: 1, oppsummering: oppsummerTrafikk({ fasit, kontroll }), fasitRader: fasit };
  it('kort utskrift har separasjon, nivå, fylke og hver fasit-rad, og «ingen svar» sies', () => {
    const ut = kortTrafikk(r); expect(ut).toContain('## separasjon'); expect(ut).toContain('linjer: 100%'); expect(ut).toContain('Nasjonalt:'); expect(ut).toContain('03 Oslo:'); expect(ut).toContain('Oslo S.'); expect(ut).toContain('ingen svar'); expect(ut).toContain('tak nådd');
  });
  it('holder taket', () => { const s = kortTrafikk(r, 600); expect(s.length).toBeLessThanOrEqual(600); expect(s).toContain('avkortet'); });
  it('workflowen er manuell, uten cron og nøkler, og leser den kompakte utskriften', () => {
    expect(wf).toMatch(/workflow_dispatch/); expect(wf).not.toMatch(/schedule|cron/); expect(wf).not.toMatch(/\$\{\{\s*secrets\./); expect(wf).toMatch(/contents: read/); expect(wf).toMatch(/--kort stopp-trafikk-probe\/sammendrag\.json/);
  });
});

describe('kjør mot stubbet server (hele løpet)', () => {
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  const liste = Array.from({ length: 50 }, (_, i) => ({ id: 'NSR:StopPlace:' + (1000 + i), stopPlaceType: 'ONSTREET_BUS', topographicPlaceRef: { ref: 'KVE:TopographicPlace:0301' } }));
  const stub = async (url, opt) => {
    const u = String(url);
    if (u.includes('nvdbapiles')) return ok({ objekter: [{ egenskaper: [{ id: 10956, verdi: '77' }, { id: 10588, verdi: 'Nasjonalt' }, { id: 1075, verdi: 'Stor' }] }, { egenskaper: [{ id: 10956, verdi: '88' }, { id: 10588, verdi: 'Lokalt' }, { id: 1075, verdi: 'Forelder' }] }] });
    if (u.includes('/children')) return ok([{ id: 'NSR:StopPlace:881' }, { id: 'NSR:StopPlace:882' }]);
    if (u.includes('/stop-places?')) return ok(new URL(u).searchParams.get('skip') === '0' ? liste : []);
    const q = JSON.parse(opt.body).query, id = /stopPlace\(id:"([^"]+)"/.exec(q)[1];
    if (id === 'NSR:StopPlace:88') return ok({ data: { stopPlace: { id, quays: [], m: [], k: [] } } });
    const mange = id === 'NSR:StopPlace:77' ? 30 : id.startsWith('NSR:StopPlace:88') ? 3 : 2;
    return ok({ data: { stopPlace: { id, quays: [{ lines: Array.from({ length: mange }, (_, i) => ({ id: 'L' + id + i, transportMode: 'bus' })) }], m: Array.from({ length: mange }, () => ({})), k: [{}] } } });
  };
  it('fasit, kontroll, forelder med barn og separasjon henger sammen', async () => {
    const r = await kjør(stub, null, new Date('2026-12-30T12:00:00Z'), async () => {});
    expect(r.feil).toBeNull(); expect(r.fasitAntall).toBe(2); expect(r.kontrollAntall).toBe(20); expect(r.utenSvar).toBe(0);
    expect(r.fasitRader.find(x => x.navn === 'Forelder').tall.linjer).toHaveLength(6);   // to barn à 3 linjer, forelderen selv hadde ingen
    expect(r.oppsummering.separasjon.linjer.fasitOverKontrollP90).toBe(1);            // 30 og 6 linjer, begge over kontrollens 2
    expect(Object.keys(r.oppsummering.kontrollPerFylke)).toEqual(['03 Oslo']); expect(kortTrafikk(r)).toContain('Stor');
  });
  it('uten NVDB-fasit sies det som feil, ikke stille', async () => {
    const r = await kjør(async (u, o) => (String(u).includes('nvdbapiles') ? { ok: false, status: 500 } : stub(u, o)), null, new Date('2026-12-30T12:00:00Z'), async () => {});
    expect(r.feil).toMatch(/NVDB ga ingen fasit/);
  });
});
