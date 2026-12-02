// Gangruta gjennom motoren: den målte ruta (forenklet) når fram til modellen og turmodellen; ingen rute når kilden ikke ga en.
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { turFra } from '../../src/pakker/turmodell.js';
import { scenario, START } from '../pakker/hjelp.js';
import { kilderMed } from './scenarier.js';

const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3, målGjennomførbarePerRetning: 100 };
async function bygg(gå) { const sc = scenario({ utvalg: UBEGR }), k = kilderMed(stoppN(4)), orig = k.gå; if (gå) k.gå = (...a) => gå(orig, ...a); const m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); expect(validerSøkemodell(m).feil).toEqual([]); const p = m.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'); expect(p).toBeTruthy(); return { p, t: turFra(p, visPakke(p)) }; }
const ruteMed = (fra, til, n = 60) => Array.from({ length: n }, (_, i) => [fra.lat + (til.lat - fra.lat) * (i / (n - 1)) + (i % 2) * 0.000001, fra.lon + (til.lon - fra.lon) * (i / (n - 1))]);

describe('gangrute i modell og turmodell', () => {
  it('målt rute: forenklet linje i modellen (gå.rute), og turmodellen gir hvert gange-ledd fra/til, rute, tid, kilde og kartapp-lenke', async () => {
    const { p, t } = await bygg(async (orig, fra, til) => { const r = await orig(fra, til); return { ...r, polylinje: ruteMed(fra, til) }; });
    const gå = p.etapper.filter(e => e.type === 'gå'); expect(gå.length).toBeGreaterThan(0); for (const g of gå) { expect(g.gå.rute.length).toBeGreaterThanOrEqual(2); expect(g.gå.rute.length).toBeLessThan(10); }   // 60 punkter forenklet
    const rader = t.tidslinje.filter(e => e.type === 'gange'); expect(rader.every(e => e.gange && e.gange.rute && e.gange.rute.length >= 2 && e.gange.lenke.type === 'gangrute' && e.gange.min > 0 && e.gange.kilde === 'valhalla')).toBe(true);
    const e0 = p.etapper.find(e => e.type === 'gå'); expect(rader[0].gange.fra).toMatchObject({ lat: e0.fra.lat, lon: e0.fra.lon }); expect(new URL(rader[0].gange.lenke.href).searchParams.get('travelmode')).toBe('walking');
  });
  it('ingen målt rute (kilden ga ingen linje): gå.rute er fraværende, ruten er null i turmodellen, og kartapp-lenken finnes likevel', async () => {
    const { p, t } = await bygg(async (orig, fra, til) => { const r = await orig(fra, til); return { ...r, polylinje: null }; });
    for (const g of p.etapper.filter(e => e.type === 'gå')) expect('rute' in g.gå).toBe(false); for (const e of t.tidslinje.filter(x => x.type === 'gange')) { expect(e.gange.rute).toBeNull(); expect(e.gange.lenke).toBeTruthy(); }
  });
  it('modellen validerer ikke en ødelagt rute (ikke tallpar, for kort)', async () => {
    const { p } = await bygg(async (orig, fra, til) => { const r = await orig(fra, til); return { ...r, polylinje: ruteMed(fra, til) }; });
    const sc = scenario({ utvalg: UBEGR }), res = await byggPakker(sc, kilderMed(stoppN(4))), m = tilSøkemodell(res, { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); const mp = JSON.parse(JSON.stringify({ ...m, pakker: [p] })); void mp;
    const klon = JSON.parse(JSON.stringify(p)), g = klon.etapper.find(e => e.type === 'gå'); for (const dårlig of [[[1, 2]], 'x', [['a', 'b'], [1, 2]]]) { g.gå.rute = dårlig; expect(validerSøkemodell({ ...m, pakker: [klon] }).feil.join(' ')).toMatch(/gå\.rute/); }
  });
});
