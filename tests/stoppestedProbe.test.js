// v1.218.793 — probe av stoppestedsregisteret for hele Norge: ren oppsummering (mangler er aldri 0), tolerant svarform, høflig paginering, ingen cron/nøkler.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { oppsummer, stoppestederFraSvar, quaysAv, enumerasjoner, bla, kall, fylkeAv, andel, LITE_UTVALG, MAKS_KALL, SIDE, utstyrIn, fylkeNavn, FYLKER, kortSammendrag } from '../scripts/maal-stoppested-norge.mjs';

const wf = readFileSync('.github/workflows/stoppested-probe.yml', 'utf8');
const sp = (i, o = {}) => ({ id: 'NSR:StopPlace:' + i, stopPlaceType: 'onstreetBus', transportMode: 'bus', quays: [{ id: 'q' + i, publicCode: 'A' }, { id: 'q' + i + 'b', publicCode: '' }], ...o });
const mange = (n, f = i => ({})) => Array.from({ length: n }, (_, i) => sp(i, f(i)));

describe('oppsummer', () => {
  it('teller typer, kode-utfylling og quays; tom publicCode er «mangler»', () => {
    const r = oppsummer(mange(40));
    expect(r.antallStopPlace).toBe(40); expect(r.stopPlaceType).toEqual({ onstreetBus: 40 }); expect(r.quays.antall).toBe(80); expect(r.quays.medPublicCode).toBe(0.5); expect(r.quays.perStoppP50).toBe(2);
  });
  it('MANGLENDE felt er null, aldri 0: ingen quays gir null-andel, ikke 0', () => {
    const r = oppsummer(mange(40, () => ({ quays: [] })));
    expect(r.quays.antall).toBe(0); expect(r.quays.medPublicCode).toBeNull(); expect(r.quays.medLeskur).toBeNull();
  });
  it('lite utvalg (< LITE_UTVALG) gir antall men ingen prosent', () => {
    const r = oppsummer(mange(LITE_UTVALG - 1)); expect(r.liteUtvalg).toBe(true); expect(r.quays.medPublicCode).toBeNull(); expect(r.quays.antall).toBe((LITE_UTVALG - 1) * 2);
    expect(oppsummer(mange(LITE_UTVALG)).liteUtvalg).toBe(false);
  });
  it('leskur og utstyrstyper fra placeEquipments, nevner = alle quays', () => {
    const med = i => ({ quays: [{ id: 'a' + i, publicCode: '1', placeEquipments: { installedEquipmentRefOrInstalledEquipment: [{ ShelterEquipment: { enclosed: true, seats: 2 } }, { BenchEquipment: {} }] } }, { id: 'b' + i, publicCode: '2' }] });
    const r = oppsummer(mange(40, i => (i < 10 ? med(i) : {})));
    expect(r.quays.medLeskur).toBe(andel(10, 10 + 30 * 2 + 10)); expect(r.utstyrstyper.ShelterEquipment).toBe(10); expect(r.utstyrstyper.BenchEquipment).toBe(10);
  });
  it('tilgjengelighet og weighting: UNKNOWN telles som verdi, mangler telles som «mangler»', () => {
    const r = oppsummer(mange(40, i => ({ weighting: i < 5 ? 'INTERCHANGE_ALLOWED' : undefined, accessibilityAssessment: { limitations: { stepFreeAccess: 'UNKNOWN' } } })));
    expect(r.weighting.INTERCHANGE_ALLOWED).toBe(5); expect(r.weighting.mangler).toBe(35); expect(r.tilgjengelighet['stoppested.stepFreeAccess=UNKNOWN']).toBe(40);
  });
  it('innganger, gangforbindelser og keyValues-nøkler oppdages; felt oppdages uavhengig av dokumentasjon', () => {
    const r = oppsummer(mange(40, i => (i === 0 ? { entrances: [{}, {}], keyValues: [{ key: 'imported-id', values: ['x'] }], nyttFelt: 1 } : {})));
    expect(r.innganger).toBe(2); expect(r.keyValuesNøkler['imported-id']).toBe(1); expect(r.feltStopPlace.nyttFelt).toBe(1); expect(r.gangforbindelser).toBe(0);
  });
});
describe('tolerant svarform', () => {
  it('array, innpakket liste og enkelt-objekt tolkes; ukjent form gir null', () => {
    expect(stoppestederFraSvar([sp(1)])).toHaveLength(1); expect(stoppestederFraSvar({ stopPlace: [sp(1), sp(2)] })).toHaveLength(2);
    expect(stoppestederFraSvar(sp(1))).toHaveLength(1); expect(stoppestederFraSvar({ rar: 1 })).toBeNull(); expect(stoppestederFraSvar(null)).toBeNull();
  });
  it('quays som liste eller NeTEx quayRefOrQuay (med Quay-pakke)', () => {
    expect(quaysAv({ quays: [{ id: 1 }] })).toHaveLength(1); expect(quaysAv({ quays: { quayRefOrQuay: [{ Quay: { id: 1 } }, { id: 2 }] } })).toHaveLength(2); expect(quaysAv({})).toEqual([]);
  });
  it('enumerasjoner trekkes ut av et miniatyr-OpenAPI; fylkeAv gir «ukjent» uten kilde', () => {
    expect(enumerasjoner({ components: { schemas: { StopPlace: { properties: { stopPlaceType: { enum: ['onstreetBus', 'metroStation'] } } } } } })).toEqual({ 'schemas.StopPlace.properties.stopPlaceType': ['onstreetBus', 'metroStation'] });
    expect(fylkeAv(sp(1))).toBe('ukjent');
  });
});
describe('paginering og takt', () => {
  const svar = (rader, status = 200) => ({ ok: status === 200, status, json: async () => rader });
  it('blar til en side har færre rader enn side; sekvensielt, med pause mellom sider', async () => {
    let aktive = 0, maksAktive = 0; const urls = [];
    const f = vi.fn(async (u) => { aktive++; maksAktive = Math.max(maksAktive, aktive); urls.push(u); await Promise.resolve(); aktive--; const n = urls.length; return svar((n < 3 ? [0, 1] : [0]).map(i => sp(n * 10 + i))); });   // unike ids per side (v1.218.794: samme side to ganger er nå en feil)
    const sov = vi.fn(async () => {});
    const r = await bla(f, 'https://x/stop-places', { side: 2, sov });
    expect(r.stoppesteder).toHaveLength(5); expect(r.kall).toBe(3); expect(maksAktive).toBe(1); expect(sov).toHaveBeenCalledTimes(2); expect(urls[1]).toContain('skip=2');
  });
  it('hard grense stopper en løpsk løkke', async () => {
    let n = 0; const f = async () => svar([sp(++n * 10), sp(n * 10 + 1)]); const r = await bla(f, 'https://x', { side: 2, sov: async () => {}, maks: 5 });
    expect(r.kall).toBe(5); expect(r.feil).toBe('grense nådd'); expect(MAKS_KALL).toBeGreaterThan(100);
  });
  it('ukjent svarform gir «ikke tolket» og kaster ikke; HTTP-feil stopper', async () => {
    expect((await bla(async () => svar({ rar: 1 }), 'https://x', { sov: async () => {} })).feil).toBe('ikke tolket');
    expect((await bla(async () => svar([], 500), 'https://x', { sov: async () => {} })).feil).toBe('HTTP 500');
  });
  it('429 gir pause og nytt forsøk, ikke «siste side»', async () => {
    let n = 0; const sov = vi.fn(async () => {});
    const f = async () => (++n === 1 ? { ok: false, status: 429 } : svar(mange(1)));
    const r = await kall(f, 'https://x', { sov }); expect(r.ok).toBe(true); expect(sov).toHaveBeenCalledWith(10_000);
  });
});
describe('workflow', () => {
  it('manuell start, ingen cron, ingen skrivetilgang, ingen nøkler', () => {
    expect(wf).toContain('workflow_dispatch'); expect(wf).not.toMatch(/schedule:|cron:/); expect(wf).toContain('contents: read'); expect(wf).not.toMatch(/\$\{\{\s*secrets\./);
  });
});

describe('v1.218.794: paginering med skip/count, aldri samme side to ganger', () => {
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  const rad = i => ({ id: 'NSR:StopPlace:' + i, stopPlaceType: 'ONSTREET_BUS', quays: [] });
  // En server som bare kjenner `skip`/`count` og IGNORERER `page` (slik Entur gjør). Totalt 2500 rader.
  const server = (total, kjenner = ['skip']) => async (u) => {
    const q = new URL(u).searchParams; const count = +q.get('count'), skip = kjenner.includes('skip') ? +(q.get('skip') || 0) : 0;
    return ok(Array.from({ length: Math.max(0, Math.min(count, total - skip)) }, (_, i) => rad(skip + i)));
  };
  it('henter alle rader i landet med skip/count (ikke samme side på nytt)', async () => {
    const r = await bla(server(2500), 'https://x/stop-places', { sov: async () => {} });
    expect(r.feil).toBeNull(); expect(r.stoppesteder).toHaveLength(2500); expect(new Set(r.stoppesteder.map(x => x.id)).size).toBe(2500); expect(r.kall).toBe(3);
  });
  it('en server som ignorerer både page og skip gir en tydelig feil, ikke 400 × samme side', async () => {
    const r = await bla(server(2500, []), 'https://x/stop-places', { sov: async () => {} });
    expect(r.feil).toMatch(/paginering virker ikke/); expect(r.kall).toBeLessThanOrEqual(3); expect(r.stoppesteder.length).toBeLessThanOrEqual(SIDE);
  });
  it('når grensen nås uten slutt er det en feil, ikke null', async () => {
    const r = await bla(server(1e9), 'https://x/stop-places', { sov: async () => {}, maks: 3 });
    expect(r.feil).toBe('grense nådd'); expect(r.kall).toBe(3);
  });
  it('dedupliserer på id selv om en side overlapper', async () => {
    let n = 0; const f = async () => ok(++n === 1 ? [rad(1), rad(2)] : n === 2 ? [rad(2), rad(3)] : []);
    const r = await bla(f, 'https://x', { side: 2, sov: async () => {} });
    expect(r.stoppesteder.map(x => x.id)).toEqual(['NSR:StopPlace:1', 'NSR:StopPlace:2', 'NSR:StopPlace:3']);
  });
  it('filter legges på url-en (stopPlaceTypes) sammen med skip/count', async () => {
    const urls = []; await bla(async u => { urls.push(u); return ok([]); }, 'https://x/stop-places?stopPlaceTypes=METRO_STATION', { sov: async () => {} });
    expect(urls[0]).toContain('stopPlaceTypes=METRO_STATION'); expect(urls[0]).toContain('skip=0'); expect(urls[0]).toContain('count=' + SIDE); expect(urls[0]).not.toContain('page=');
  });
});
describe('v1.218.794: felt slik de faktisk heter i Enturs svar', () => {
  it('fylke fra topographicPlaceRef (to første siffer av kommunenummer); ukjent uten', () => {
    expect(fylkeAv({ topographicPlaceRef: { ref: 'KVE:TopographicPlace:0301' } })).toBe('03');
    expect(fylkeAv({ topographicPlaceRef: { ref: 'KVE:TopographicPlace:4601' } })).toBe('46');
    expect(fylkeAv({ topographicPlaceRef: 'KVE:TopographicPlace:1103' })).toBe('11');
    expect(fylkeAv({})).toBe('ukjent'); expect(fylkeAv({ topographicPlaceRef: { ref: 'noe' } })).toBe('ukjent');
  });
  it('keyList.keyValue[] telles som nøkler (ikke keyValues)', () => {
    const r = oppsummer(mange(40, i => (i === 0 ? { keyList: { keyValue: [{ key: 'imported-id', value: 'x' }, { key: 'GroupOfStopPlaces', value: 'y' }] } } : {})));
    expect(r.keyValuesNøkler['imported-id']).toBe(1); expect(r.keyValuesNøkler.GroupOfStopPlaces).toBe(1);
  });
  it('wrapper-nøkkelen installedEquipmentRefOrInstalledEquipment er IKKE en utstyrstype', () => {
    const med = i => ({ quays: [{ id: 'a' + i, placeEquipments: { installedEquipmentRefOrInstalledEquipment: [{ ShelterEquipment: { enclosed: true, seats: 3 } }] } }] });
    const r = oppsummer(mange(40, i => med(i)));
    expect(r.utstyrstyper).toEqual({ ShelterEquipment: 40 }); expect(r.leskur).toEqual({ lukket: 40, åpent: 0, ukjent: 0, medSeter: 40 });
  });
  it('compassBearing: andel med gyldig verdi, ugyldig telles for seg, åtte sektorer', () => {
    const q = (b) => ({ id: 'q' + Math.random(), compassBearing: b });
    const r = oppsummer(mange(40, i => ({ quays: [q(i === 0 ? 400 : i % 2 ? 90 : 270), { id: 'x' + i }] })));
    expect(r.kompass.antallMed).toBe(39); expect(r.kompass.ugyldig).toBe(1); expect(r.kompass.andelAvQuays).toBe(andel(39, 80)); expect(r.kompass.sektorer.Ø).toBe(20); expect(r.kompass.sektorer.V).toBe(19);
  });
  it('overordnet StopPlace uten quays/stopPlaceType tolkes når det har id', () => {
    expect(stoppestederFraSvar({ id: 'NSR:StopPlace:58366', name: { value: 'Jernbanetorget' } })).toHaveLength(1);
  });
});

describe('v1.218.795: leskur, ukjent utstyr, TAG-verdier, fylkesnavn og kompakt utskrift', () => {
  const qMed = (pe, i = 0) => ({ quays: [{ id: 'q' + i, placeEquipments: pe }] });
  it('leskur leses fra {type:"ShelterEquipment", enclosed, seats} (Enturs JSON)', () => {
    const r = oppsummer(mange(40, i => qMed({ installedEquipment: [{ type: 'ShelterEquipment', enclosed: i < 10, seats: i % 2 ? 2 : 0 }] }, i)));
    expect(r.leskur).toEqual({ lukket: 10, åpent: 30, ukjent: 0, medSeter: 20 }); expect(r.utstyrstyper).toEqual({ ShelterEquipment: 40 }); expect(r.quays.medLeskur).toBe(1);
  });
  it('leskur leses også fra {type, value:{enclosed, seats}} og uten enclosed (ukjent)', () => {
    const r = oppsummer([...mange(20, i => qMed([{ type: 'ShelterEquipment', value: { enclosed: true, seats: 1 } }], i)), ...mange(20, i => qMed([{ type: 'ShelterEquipment' }], 100 + i))]);
    expect(r.leskur).toEqual({ lukket: 20, åpent: 0, ukjent: 20, medSeter: 20 });
  });
  it('utstyrIn: wrapper-nøkkel er ikke type; type og nøkkel gir samme svar', () => {
    expect(utstyrIn({ installedEquipmentRefOrInstalledEquipment: [{ ShelterEquipment: { enclosed: true } }] }).map(x => x.type)).toEqual(['ShelterEquipment']);
    expect(utstyrIn([{ type: 'SanitaryEquipment' }]).map(x => x.type)).toEqual(['SanitaryEquipment']);
    expect(utstyrIn({ installedEquipment: [{ ref: 'NSR:InstalledEquipment:1' }] })).toEqual([]);
  });
  it('quays med placeEquipments uten gjenkjent type telles, med opptil tre rå eksempler', () => {
    const r = oppsummer(mange(40, i => qMed({ installedEquipment: [{ ref: 'NSR:InstalledEquipment:' + i }] }, i)));
    expect(r.utstyrUtenKjentType.antall).toBe(40); expect(r.utstyrUtenKjentType.eksempler).toHaveLength(3); expect(r.utstyrUtenKjentType.eksempler[0]).toContain('NSR:InstalledEquipment:0');
    expect(oppsummer(mange(40, i => qMed({}, i))).utstyrUtenKjentType.antall).toBe(0);
  });
  it('verdiene til TAG-n-name telles (ikke bare nøklene)', () => {
    const kl = (v) => ({ keyList: { keyValue: [{ key: 'TAG-0-name', value: v }, { key: 'TAG-0-comment', value: 'ikke denne' }] } });
    const r = oppsummer(mange(40, i => kl(i < 30 ? 'Nasjonalt knutepunkt' : 'Lokal holdeplass')));
    expect(r.tagVerdier).toEqual({ 'Nasjonalt knutepunkt': 30, 'Lokal holdeplass': 10 });
  });
  it('fylkesnavn for 2024-kodene; alt annet er utgått/ukjent kode', () => {
    expect(fylkeNavn('03')).toBe('Oslo'); expect(fylkeNavn('46')).toBe('Vestland'); expect(fylkeNavn('50')).toBe('Trøndelag'); expect(fylkeNavn('19')).toBe('utgått/ukjent kode 19'); expect(fylkeNavn('ukjent')).toBe('ukjent kommune'); expect(FYLKER).toEqual({ '03': 'Oslo', 11: 'Rogaland', 15: 'Møre og Romsdal', 18: 'Nordland', 31: 'Østfold', 32: 'Akershus', 33: 'Buskerud', 34: 'Innlandet', 39: 'Vestfold', 40: 'Telemark', 42: 'Agder', 46: 'Vestland', 50: 'Trøndelag', 55: 'Troms', 56: 'Finnmark' });
  });
  it('kortSammendrag: alle fylker og typer står i utskriften, og den holder taket', () => {
    const o = oppsummer(mange(40));
    const perFylke = Object.fromEntries(Object.keys(FYLKER).map(k => [k + ' ' + FYLKER[k], o]));
    const perType = Object.fromEntries(['METRO_STATION', 'TRAM_STATION', 'ONSTREET_TRAM', 'RAIL_STATION', 'BUS_STATION', 'FERRY_STOP', 'FERRY_PORT'].map(k => [k, { kall: 1, feil: null, ...o }]));
    const r = { tid: 't', kall: 59, feil: null, tolket: true, cors: '*', enumer: { a: [1] }, landet: oppsummer(mange(1000)), perFylke, perType, eksempler: { 'NSR:StopPlace:4000': { ...o, barn: [{ id: 'NSR:StopPlace:1', type: 'ONSTREET_BUS' }] } } };
    const ut = kortSammendrag(r);
    for (const k of Object.keys(FYLKER)) expect(ut).toContain(FYLKER[k] + ':'); for (const k of Object.keys(perType)) expect(ut).toContain(k + ':'); expect(ut).toContain('NSR:StopPlace:4000:'); expect(ut).toContain('barn NSR:StopPlace:1 ONSTREET_BUS');
    expect(ut.length).toBeLessThan(40_000); expect(ut).not.toContain('feltQuay');
    const stor = kortSammendrag({ ...r, perFylke: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => ['f' + i, o])) }, 5000);
    expect(stor.length).toBeLessThanOrEqual(5000); expect(stor).toContain('avkortet');
  });
  it('workflowens jobbsammendrag bruker den kompakte utskriften, ikke en kuttet JSON', () => {
    expect(wf).toMatch(/--kort stoppested-probe\/sammendrag\.json/); expect(wf).not.toMatch(/slice\(0,\s*60000\)/);
  });
});
