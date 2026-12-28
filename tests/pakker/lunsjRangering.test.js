// v1.218.744 — kjøkkenet i valget: dokumentert stengt/for tidlig forkastes, ukjent er nøytralt, og valget koster ingen ekstra gangrutekall.
import { describe, it, expect } from 'vitest';
import { planlegg } from '../../src/pakker/planlegg.js';
import { scenario, konstruerteKilder, STOPP, turrute, kafé } from './hjelp.js';

const valg = (sc, k, steder) => { const A = turrute('A', STOPP[0]), B = turrute('B', STOPP[1]);
  const lunsj = async () => ({ kandidater: steder.map(s => ({ sted: s, områder: [{ id: 'A', type: 'opplevelse', distM: s.dist ?? 100 }], kilder: [], rawHours: s.rawHours || null })), telling: [], feilOmråder: [] });
  return { p1: STOPP[0], p2: STOPP[1], A, B, lunsj }; };
async function kjør(steder) { const k = konstruerteKilder(), sc = scenario({}), r = await planlegg(sc, valg(sc, k, steder), { kollektiv: k.kollektiv, gå: k.gå }); return { r, k }; }
const grunner = r => r.lunsj.forsøk.map(f => f.grunn).filter(Boolean);

describe('kjøkkenet i valget', () => {
  it('åpen restaurant med stengt kjøkken forkastes, og stedet med ukjent kjøkken velges i stedet', async () => {
    const { r } = await kjør([kafé('Stengt kjøkken', STOPP[0], { dist: 50, kitchenHours: 'Mo-Su 03:00-04:00' }), kafé('Ukjent kjøkken', STOPP[0], { dist: 300 })]);
    expect(grunner(r)).toContain('KJØKKEN_STENGT_VED_ANKOMST'); expect(r.lunsj.valgt.navn).toBe('Ukjent kjøkken');
  });
  it('dokumentert åpent kjøkken kontrolleres først og velges', async () => {
    const { r } = await kjør([kafé('Nær, bare åpen', STOPP[0], { dist: 50 }), kafé('Fjernere, kjøkken åpent', STOPP[0], { dist: 400, kitchenHours: 'Mo-Su 00:00-23:59', lunch: true })]);
    expect(r.lunsj.valgt.navn).toBe('Fjernere, kjøkken åpent');
  });
  it('dekning telles uten navn eller koordinater', async () => {
    const { r } = await kjør([kafé('A', STOPP[0], { kitchenHours: 'Mo-Su 00:00-23:59' }), kafé('B', STOPP[0], {})]);
    expect(r.lunsj.dekning).toMatchObject({ kandidater: 2, felt: { kjøkkentid: 1 }, medNyttSignal: 1 }); expect(JSON.stringify(r.lunsj.dekning)).not.toMatch(/"A"|"B"|lat|lon/);
  });
  it('ingen ekstra gangrutekall av kjøkkenvalget: samme kall med og uten kjøkkendata på kandidatene', async () => {
    const med = await kjør([kafé('X', STOPP[0], { dist: 50, kitchenHours: 'Mo-Su 00:00-23:59' }), kafé('Y', STOPP[0], { dist: 100 })]);
    const uten = await kjør([kafé('X', STOPP[0], { dist: 50 }), kafé('Y', STOPP[0], { dist: 100 })]);
    expect(med.k.kall.gå.length).toBeLessThanOrEqual(uten.k.kall.gå.length);
  });
});
