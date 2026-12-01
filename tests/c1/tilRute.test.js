import { describe, it, expect } from 'vitest';
import { tilRute, rutbareEtapper } from '../../src/pakker/tilRute.js';
import { lagScenarier } from './scenarier.js';

const gj = async () => { const S = await lagScenarier(); return JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); };
describe('tilRute: etappe → rutefelt', () => {
  it('alle kollektivledd (ut, mellom, retur) gir fra/til/stoppId/koordinater/tid fra SAMME etappe', async () => {
    const p = await gj(), ids = rutbareEtapper(p); expect(ids).toEqual(p.etapper.filter(e => e.type === 'kollektiv').map(e => e.id)); expect(ids.length).toBeGreaterThanOrEqual(3);
    for (const id of ids) { const e = p.etapper.find(x => x.id === id), r = tilRute(p, id); expect(r.fra.lat).toBe(e.fra.lat); expect(r.til.lon).toBe(e.til.lon); expect(r.til.id).toBe(e.til.stoppId || null); expect(r.ms).toBe(Date.parse(e.kollektiv && e.kollektiv.avgang || e.start)); expect(r.etappeId).toBe(id); }
    expect(tilRute(p, 'E2').fra.id).toBe('NSR:StopPlace:60260'); expect(tilRute(p, 'E2').til.id).toBe('NSR:StopPlace:4048');
  });
  it('startsted uten id i motoren får brukerens eget navn og id når koordinatene er de samme — ikke ellers', async () => {
    const p = await gj(), e1 = p.etapper.find(x => x.id === 'E1'), start = { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: e1.fra.lat, lon: e1.fra.lon };
    expect(tilRute(p, 'E1').fra.id).toBeNull(); const r = tilRute(p, 'E1', start); expect(r.fra).toMatchObject({ label: 'Ranheim stasjon', id: 'NSR:StopPlace:S0' });
    expect(tilRute(p, 'E1', { ...start, lat: start.lat + 0.01 }).fra.id).toBeNull();   // annet sted: ingen lånt id
    expect(tilRute(p, 'E2', start).fra.id).toBe('NSR:StopPlace:60260');                 // andre ledd rører ikke startstedet
  });
  it('ikke-kollektiv, ikke beregnet, ukjent id eller uten tid → null (ingen gjetning)', async () => {
    const p = await gj(); expect(tilRute(p, 'G1')).toBeNull(); expect(tilRute(p, 'X9')).toBeNull(); expect(tilRute(null, 'E1')).toBeNull();
    const q = JSON.parse(JSON.stringify(p)); q.etapper.find(e => e.id === 'E2').status = 'ikke beregnet'; expect(tilRute(q, 'E2')).toBeNull(); expect(rutbareEtapper(q)).not.toContain('E2');
    const t = JSON.parse(JSON.stringify(p)); const e = t.etapper.find(x => x.id === 'E2'); e.start = null; if (e.kollektiv) e.kollektiv.avgang = null; expect(tilRute(t, 'E2')).toBeNull();
  });
});
