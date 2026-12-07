// «Går denne linja herfra?» (v1.218.392). Rapportert: T-bane 3 sto som tilbud ved bussstoppet Stenbråten.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { linjeGjelderStopp, avgangerFra } from '../src/views/auto.js';

const linjer = { 'NSR:StopPlace:Stenbraten': ['RUT:Line:73', 'RUT:Line:74'], 'NSR:StopPlace:Mortensrud': ['RUT:Line:3', 'RUT:Line:74'] };
const av = id => linjer[id];
const rad = (kode, id, stopp, ms) => ({ d: { lines: [{ code: kode, id }] }, rekk: { stopp: { id: stopp }, ms }, ms });

describe('linjeGjelderStopp', () => {
  it('avviser en linje stoppet ikke betjener; slipper gjennom når stoppets linjer er ukjente', () => {
    expect(linjeGjelderStopp('NSR:StopPlace:Stenbraten', 'RUT:Line:3', av)).toBe(false);
    expect(linjeGjelderStopp('NSR:StopPlace:Stenbraten', 'RUT:Line:74', av)).toBe(true);
    expect(linjeGjelderStopp('NSR:StopPlace:Ukjent', 'RUT:Line:3', av)).toBe(true);       // ukjent: foldes ikke bort
    expect(linjeGjelderStopp('NSR:StopPlace:Stenbraten', null, av)).toBe(true);            // linja uten id: ingen dom
    expect(linjeGjelderStopp('NSR:StopPlace:Stenbraten', 'RUT:Line:3', null)).toBe(true);
  });
  it('lappen ved Stenbråten viser 74, ikke T-bane 3', () => {
    const rader = [rad('3', 'RUT:Line:3', 'NSR:StopPlace:Stenbraten', 1000), rad('74', 'RUT:Line:74', 'NSR:StopPlace:Stenbraten', 2000)];
    expect(avgangerFra(rader, 'NSR:StopPlace:Stenbraten', av).map(a => a.kode)).toEqual(['74']);
  });
  it('alle tre kallstedene bruker samme funksjon', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect((a.match(/linjeGjelderStopp\(/g) || []).length).toBeGreaterThanOrEqual(4);   // definisjon + avgangerFra + _alt-valg + rekk
    expect(a).toMatch(/rk = null;/);
  });
});
