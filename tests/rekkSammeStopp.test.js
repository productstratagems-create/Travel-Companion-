import { describe, it, expect } from 'vitest';
import { rekkLengerNed } from '../src/rekkLengerNed.js';
import { fraMerke } from '../src/ui/endretSted.js';
import { readFileSync } from 'node:fs';
const NÅ = Date.parse('2026-12-18T14:06:00+01:00');
const c = (id, navn, min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { latitude: 59.911, longitude: 10.75, stopPlace: { id, name: navn, latitude: 59.911, longitude: 10.75 } } });
describe('«lenger ned» er aldri samme stopp', () => {
  it('neste kall på samme navn (annen quay) gir ingen «rekk den på Jernbanetorget»', () => {
    const kall = [c('NSR:A', 'Jernbanetorget', 3), c('NSR:B', 'Jernbanetorget', 3), c('NSR:C', 'Bjørvika', 8)];
    const r = rekkLengerNed(kall, { id: 'NSR:A', navn: 'Jernbanetorget' }, null, () => 1, 1, NÅ);
    expect(r === null || r.stopp.navn !== 'Jernbanetorget').toBe(true);
  });
  it('et ekte neste stopp innen rekkevidde gis fortsatt', () => {
    const r = rekkLengerNed([c('NSR:A', 'A', 1), c('NSR:C', 'Bjørvika', 8)], { id: 'NSR:A', navn: 'A' }, null, () => 2, 2, NÅ);
    expect(r && r.stopp.navn).toBe('Bjørvika');
  });
});
describe('fraMerke bryter bare mellom grupper', () => {
  it('«fra X» og gangtid er egne udelelige spenn', () => {
    const h = fraMerke('Jernbanetorget', 1, true, 'gå kl. 14:08');
    expect(h).toContain('<span class="fra-navn">fra <b>Jernbanetorget</b></span>');
    expect(h).toContain('<span class="fra-gang">· ca. 1 min å gå</span>');
  });
  it('CSS: gruppene brytes ikke', () => {
    expect(readFileSync('src/style/settings.css', 'utf8')).toMatch(/\.at-fra-stopp \.fra-navn\{display:inline-flex;gap:\.3em;min-width:0;max-width:100%;white-space:nowrap\}/);
  });
});
