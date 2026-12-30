// v1.218.793 — probe av stoppestedsregisteret for hele Norge: ren oppsummering (mangler er aldri 0), tolerant svarform, høflig paginering, ingen cron/nøkler.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { oppsummer, stoppestederFraSvar, quaysAv, enumerasjoner, bla, kall, fylkeAv, andel, LITE_UTVALG, MAKS_KALL } from '../scripts/maal-stoppested-norge.mjs';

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
    const f = vi.fn(async (u) => { aktive++; maksAktive = Math.max(maksAktive, aktive); urls.push(u); await Promise.resolve(); aktive--; return svar(urls.length < 3 ? mange(2) : mange(1)); });
    const sov = vi.fn(async () => {});
    const r = await bla(f, 'https://x/stop-places', { side: 2, sov });
    expect(r.stoppesteder).toHaveLength(5); expect(r.kall).toBe(3); expect(maksAktive).toBe(1); expect(sov).toHaveBeenCalledTimes(2); expect(urls[1]).toContain('page=1');
  });
  it('hard grense stopper en løpsk løkke', async () => {
    const f = async () => svar(mange(2)); const r = await bla(f, 'https://x', { side: 2, sov: async () => {}, maks: 5 });
    expect(r.kall).toBe(5); expect(MAKS_KALL).toBeGreaterThan(100);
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
