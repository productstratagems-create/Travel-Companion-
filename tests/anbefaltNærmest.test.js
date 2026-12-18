import { describe, it, expect } from 'vitest';
import { velgAnbefalt } from '../src/anbefaling.js';
const N = Date.parse('2026-12-17T22:05:00+01:00');
const rad = (navn, gang, avg, ank) => ({ navn, gang, ms: N + avg * 60000, gåOm: avg - gang, rekker: avg - gang >= 0, innstilt: false, ank: { ms: N + ank * 60000 } });
describe('samme tur fra flere stopp: kortest gange vinner', () => {
  it('Utsikten (1 min) slår Lodalen (12 min) når framme er likt', () => {
    const lodalen = rad('Lodalen', 12, 14, 20), utsikten = rad('Utsikten', 1, 12, 20);
    expect(velgAnbefalt([lodalen, utsikten]).rad.navn).toBe('Utsikten');
  });
  it('tidligere framme vinner fortsatt over kortere gange', () => {
    expect(velgAnbefalt([rad('A', 10, 14, 18), rad('B', 1, 12, 25)]).rad.navn).toBe('A');
  });
  it('ett minutts forskjell i framme regnes som likt', () => {
    expect(velgAnbefalt([rad('A', 12, 14, 20), rad('B', 1, 12, 21)]).rad.navn).toBe('B');
  });
});
